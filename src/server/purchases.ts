import "server-only";
import { z } from "zod";
import { Prisma, type PurchaseStatus } from "@/generated/prisma/client";
import { db, type Tx } from "@/lib/db";
import { UserError } from "@/lib/action";
import { parseDate, toDateString } from "@/lib/dates";
import { parseMoney } from "@/lib/money";
import { formatEntryRef, formatRef } from "@/lib/refs";
import { entryDates, type TemplateRule } from "@/lib/schedule";
import { audit } from "./audit";
import { nextSequence } from "./sequences";

// Purchases and their schedule entries. Rules: Phase 1 spec, "Business rules → Purchases,
// Entry dates, Draft review and activation, Purchase status changes and their entries".

const isoDate = z.string().refine((v) => {
  try {
    parseDate(v);
    return true;
  } catch {
    return false;
  }
}, "Enter a valid date");

const money = z.string().refine((v) => parseMoney(v) !== null && Number(v) > 0, "Enter an amount greater than 0, up to 2 decimals");

export const purchaseSchema = z.object({
  memberId: z.string({ error: "Choose a member" }).min(1, "Choose a member"),
  packageId: z.string({ error: "Choose a package" }).min(1, "Choose a package"),
  packageValue: money.optional(),
  remarks: z.string().max(2000).optional(),
  confirmNow: z.literal("on").optional(),
  confirmationDate: isoDate.optional(),
});

export const purchaseDetailsSchema = z.object({
  packageValue: money,
  confirmationDate: isoDate.optional(),
  remarks: z.string().max(2000).optional(),
});

export const statusChangeSchema = z.object({
  status: z.enum(["PENDING_CONFIRMATION", "CONFIRMED", "CANCELLED", "ON_HOLD"]),
  confirmationDate: isoDate.optional(),
  remarks: z.string().max(2000).optional(),
});

/** The copy of the Level 1 template stored on a purchase at confirmation. */
export type ScheduleSnapshot = TemplateRule & {
  templateId: string;
  name: string;
  level: number;
  entryAmount: string;
  currency: string;
  takenAt: string;
};

const ALLOWED: Record<PurchaseStatus, PurchaseStatus[]> = {
  PENDING_CONFIRMATION: ["CONFIRMED", "ON_HOLD", "CANCELLED"],
  CONFIRMED: ["ON_HOLD", "CANCELLED"],
  ON_HOLD: ["CONFIRMED", "CANCELLED"],
  CANCELLED: [], // final
};

export function allowedTransitions(status: PurchaseStatus): PurchaseStatus[] {
  return ALLOWED[status];
}

const AUDIT = { module: "Purchases", recordType: "purchase" } as const;

// ───────────────────────── Create and edit ─────────────────────────

export async function createPurchase(input: z.infer<typeof purchaseSchema>, adminId: string) {
  if (input.confirmNow && !input.confirmationDate) throw new UserError("Enter the confirmation date, or untick “Confirm now”.");
  return db.$transaction(async (tx) => {
    const member = await tx.member.findUnique({ where: { id: input.memberId } });
    if (!member) throw new UserError("Member not found.");
    const pkg = await tx.package.findUnique({ where: { id: input.packageId } });
    if (!pkg) throw new UserError("Package not found.");
    if (pkg.status !== "ACTIVE") throw new UserError("This package is inactive. Activate it before recording purchases.");

    const year = new Date().getUTCFullYear();
    const seq = await nextSequence(tx, "PUR", year);
    const purchase = await tx.packagePurchase.create({
      data: {
        purchaseRef: formatRef("PUR", seq, year),
        refYear: year,
        refSeq: seq,
        memberId: member.id,
        packageId: pkg.id,
        packageValue: input.packageValue ? new Prisma.Decimal(input.packageValue) : pkg.value,
        currency: pkg.currency,
        remarks: input.remarks,
      },
    });
    await audit(tx, {
      ...AUDIT, action: "purchase.create", recordId: purchase.id, recordRef: purchase.purchaseRef, adminId,
      newValue: { member: member.membershipId, package: pkg.name, packageValue: purchase.packageValue, remarks: input.remarks },
    });
    if (input.confirmNow && input.confirmationDate) {
      await applyStatusChange(tx, purchase.id, { status: "CONFIRMED", confirmationDate: input.confirmationDate }, adminId);
    }
    return purchase;
  });
}

/** Edits value, confirmation date and remarks. Never regenerates entries. */
export async function updatePurchaseDetails(id: string, input: z.infer<typeof purchaseDetailsSchema>, adminId: string) {
  return db.$transaction(async (tx) => {
    const before = await tx.packagePurchase.findUnique({ where: { id } });
    if (!before) throw new UserError("Purchase not found.");
    if (before.status === "CANCELLED") throw new UserError("Cancelled purchases cannot be edited.");
    // The confirmation date is first set by confirming the purchase; here it can only be corrected.
    const confirmationDate = before.confirmationDate && input.confirmationDate ? parseDate(input.confirmationDate) : before.confirmationDate;
    const next = { packageValue: new Prisma.Decimal(input.packageValue), confirmationDate, remarks: input.remarks ?? null };
    const prev = { packageValue: before.packageValue.toFixed(2), confirmationDate: before.confirmationDate && toDateString(before.confirmationDate), remarks: before.remarks };
    const now = { packageValue: next.packageValue.toFixed(2), confirmationDate: confirmationDate && toDateString(confirmationDate), remarks: next.remarks };
    if (JSON.stringify(prev) === JSON.stringify(now)) return before;
    const updated = await tx.packagePurchase.update({ where: { id }, data: next });
    await audit(tx, {
      ...AUDIT, action: "purchase.update", recordId: id, recordRef: before.purchaseRef, adminId, previousValue: prev, newValue: now,
      remarks: prev.confirmationDate !== now.confirmationDate ? "Confirmation date changed; existing entries were not regenerated." : undefined,
    });
    return updated;
  });
}

// ───────────────────────── Entry generation ─────────────────────────

async function takeSnapshot(tx: Tx, packageId: string): Promise<ScheduleSnapshot | null> {
  const t = await tx.scheduleTemplate.findFirst({ where: { packageId, level: 1, status: "ACTIVE" } });
  if (!t) return null;
  return {
    templateId: t.id, name: t.name, level: t.level, entryAmount: t.entryAmount.toFixed(2), currency: t.currency,
    startOffsetValue: t.startOffsetValue, startOffsetUnit: t.startOffsetUnit, intervalValue: t.intervalValue,
    intervalUnit: t.intervalUnit, totalEntries: t.totalEntries, takenAt: new Date().toISOString(),
  };
}

/** Replaces any Draft entries with freshly calculated ones. Drafts were never active, so they are not kept. */
async function writeDrafts(tx: Tx, purchaseId: string): Promise<number> {
  const p = await tx.packagePurchase.findUniqueOrThrow({ where: { id: purchaseId } });
  if (!p.confirmationDate || !p.scheduleSnapshot) return 0;
  const snap = p.scheduleSnapshot as unknown as ScheduleSnapshot;
  await tx.scheduleEntry.deleteMany({ where: { purchaseId, state: "DRAFT" } });
  const dates = entryDates(p.confirmationDate, snap);
  await tx.scheduleEntry.createMany({
    data: dates.map((scheduledDate, i) => ({
      entryRef: formatEntryRef(p.purchaseRef, snap.level, i + 1),
      purchaseId,
      memberId: p.memberId,
      level: snap.level,
      entryNo: i + 1,
      scheduledDate,
      scheduledAmount: new Prisma.Decimal(snap.entryAmount),
      currency: snap.currency,
      state: "DRAFT" as const,
    })),
  });
  return dates.length;
}

/**
 * Generates (or regenerates) Draft entries for a confirmed purchase. Allowed only while
 * no entry has been activated. Optionally corrects the confirmation date first.
 * A purchase confirmed before its package had a template takes the copy now.
 */
export async function generateDrafts(purchaseId: string, confirmationDate: string | undefined, adminId: string) {
  return db.$transaction(async (tx) => {
    const p = await tx.packagePurchase.findUnique({ where: { id: purchaseId } });
    if (!p) throw new UserError("Purchase not found.");
    if (p.status !== "CONFIRMED") throw new UserError("Entries can only be generated for a confirmed purchase.");
    if (await tx.scheduleEntry.count({ where: { purchaseId, state: { not: "DRAFT" } } })) {
      throw new UserError("Entries are already active. Correct individual entries instead.");
    }
    const data: Prisma.PackagePurchaseUpdateInput = {};
    if (confirmationDate) data.confirmationDate = parseDate(confirmationDate);
    if (!p.scheduleSnapshot) {
      const snap = await takeSnapshot(tx, p.packageId);
      if (!snap) throw new UserError("This package has no active Level 1 schedule template.");
      data.scheduleSnapshot = snap as unknown as Prisma.InputJsonValue;
    }
    await tx.packagePurchase.update({ where: { id: purchaseId }, data });
    const count = await writeDrafts(tx, purchaseId);
    await audit(tx, {
      ...AUDIT, action: "purchase.entries_generated", recordId: purchaseId, recordRef: p.purchaseRef, adminId,
      previousValue: confirmationDate ? { confirmationDate: p.confirmationDate && toDateString(p.confirmationDate) } : undefined,
      newValue: { draftEntries: count, ...(confirmationDate && { confirmationDate }) },
    });
    return count;
  });
}

/** Draft → Open for every Draft entry of a confirmed purchase. */
export async function activateDrafts(purchaseId: string, adminId: string) {
  return db.$transaction(async (tx) => {
    const p = await tx.packagePurchase.findUnique({ where: { id: purchaseId } });
    if (!p) throw new UserError("Purchase not found.");
    if (p.status !== "CONFIRMED") throw new UserError("Only a confirmed purchase can have its entries activated.");
    const drafts = await tx.scheduleEntry.findMany({ where: { purchaseId, state: "DRAFT" }, select: { id: true } });
    if (drafts.length === 0) throw new UserError("There are no Draft entries to activate.");
    await tx.scheduleEntry.updateMany({ where: { purchaseId, state: "DRAFT" }, data: { state: "OPEN" } });
    await tx.scheduleEntryHistory.createMany({
      data: drafts.map((e) => ({ entryId: e.id, fromState: "DRAFT" as const, toState: "OPEN" as const, adminId, remarks: "Activated" })),
    });
    await audit(tx, { ...AUDIT, action: "purchase.entries_activated", recordId: purchaseId, recordRef: p.purchaseRef, adminId, newValue: { activatedEntries: drafts.length } });
    return drafts.length;
  });
}

// ───────────────────────── Status changes ─────────────────────────

type Effect = { toCancel: number; toHold: number; toRelease: number; paidKept: number; generates: number | null };

/** What a status change would do to the purchase's entries. Shown to the admin before they apply it. */
export async function statusChangeEffects(purchaseId: string): Promise<Partial<Record<PurchaseStatus, Effect>>> {
  const p = await db.packagePurchase.findUniqueOrThrow({ where: { id: purchaseId } });
  const groups = await db.scheduleEntry.groupBy({ by: ["state", "heldByPurchase"], where: { purchaseId }, _count: true });
  const n = (state: string, held?: boolean) =>
    groups.filter((g) => g.state === state && (held === undefined || g.heldByPurchase === held)).reduce((s, g) => s + g._count, 0);
  const paidKept = n("PAID");
  const out: Partial<Record<PurchaseStatus, Effect>> = {};
  for (const to of ALLOWED[p.status]) {
    const e: Effect = { toCancel: 0, toHold: 0, toRelease: 0, paidKept, generates: null };
    if (to === "CANCELLED") e.toCancel = n("OPEN") + n("ON_HOLD") + n("DRAFT");
    if (to === "ON_HOLD") e.toHold = n("OPEN");
    if (to === "CONFIRMED") {
      e.toRelease = n("ON_HOLD", true);
      if (!p.confirmationDate) {
        const snap = await takeSnapshot(db as unknown as Tx, p.packageId);
        e.generates = snap ? snap.totalEntries : 0;
      }
    }
    out[to] = e;
  }
  return out;
}

async function moveEntries(
  tx: Tx, purchaseId: string, from: ("OPEN" | "ON_HOLD" | "DRAFT")[], to: "CANCELLED" | "ON_HOLD" | "OPEN",
  opts: { heldByPurchase?: boolean; onlyHeldByPurchase?: boolean; adminId: string; remarks: string },
) {
  const entries = await tx.scheduleEntry.findMany({
    where: { purchaseId, state: { in: from }, ...(opts.onlyHeldByPurchase && { heldByPurchase: true }) },
    select: { id: true, state: true },
  });
  if (!entries.length) return 0;
  await tx.scheduleEntry.updateMany({
    where: { id: { in: entries.map((e) => e.id) } },
    data: { state: to, heldByPurchase: opts.heldByPurchase ?? false },
  });
  await tx.scheduleEntryHistory.createMany({
    data: entries.map((e) => ({ entryId: e.id, fromState: e.state, toState: to, adminId: opts.adminId, remarks: opts.remarks })),
  });
  return entries.length;
}

async function applyStatusChange(tx: Tx, purchaseId: string, input: z.infer<typeof statusChangeSchema>, adminId: string) {
  const p = await tx.packagePurchase.findUnique({ where: { id: purchaseId } });
  if (!p) throw new UserError("Purchase not found.");
  const to = input.status;
  if (!ALLOWED[p.status].includes(to)) {
    throw new UserError(p.status === "CANCELLED" ? "A cancelled purchase is final and cannot be changed." : `A purchase cannot move from ${p.status} to ${to}.`);
  }
  const remarks = `Purchase ${p.purchaseRef} set to ${to.replace("_", " ").toLowerCase()}`;
  const result: Record<string, unknown> = { status: to };
  const data: Prisma.PackagePurchaseUpdateInput = { status: to };

  if (to === "CONFIRMED" && !p.confirmationDate) {
    // First confirmation: needs a date, takes the settings copy and generates Draft entries.
    if (!input.confirmationDate) throw new UserError("Enter the confirmation date.");
    data.confirmationDate = parseDate(input.confirmationDate);
    const snap = await takeSnapshot(tx, p.packageId);
    if (snap) data.scheduleSnapshot = snap as unknown as Prisma.InputJsonValue;
    result.confirmationDate = input.confirmationDate;
    result.scheduleCopied = !!snap;
  }
  await tx.packagePurchase.update({ where: { id: purchaseId }, data });

  if (to === "CONFIRMED" && data.confirmationDate) {
    result.draftEntries = await writeDrafts(tx, purchaseId);
  } else if (to === "CONFIRMED") {
    result.entriesReleased = await moveEntries(tx, purchaseId, ["ON_HOLD"], "OPEN", { onlyHeldByPurchase: true, adminId, remarks });
  } else if (to === "ON_HOLD") {
    result.entriesHeld = await moveEntries(tx, purchaseId, ["OPEN"], "ON_HOLD", { heldByPurchase: true, adminId, remarks });
  } else if (to === "CANCELLED") {
    result.entriesCancelled = await moveEntries(tx, purchaseId, ["OPEN", "ON_HOLD", "DRAFT"], "CANCELLED", { adminId, remarks });
  }

  await audit(tx, {
    ...AUDIT, action: "purchase.status_change", recordId: purchaseId, recordRef: p.purchaseRef, adminId,
    previousValue: { status: p.status }, newValue: result, remarks: input.remarks,
  });
  return result;
}

export async function changePurchaseStatus(purchaseId: string, input: z.infer<typeof statusChangeSchema>, adminId: string) {
  return db.$transaction((tx) => applyStatusChange(tx, purchaseId, input, adminId));
}
