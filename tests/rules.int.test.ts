// Integration tests for the Phase 1 acceptance checks, against the test database.
// Run `npm run db:test` once to start and migrate it.
import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { toDateString } from "@/lib/dates";
import { createAdminUser } from "@/server/admins";
import { updateEntry } from "@/server/entries";
import { createMember, updateMember } from "@/server/members";
import { savePackage, saveTemplate } from "@/server/packages";
import { activateDrafts, changePurchaseStatus, createPurchase, generateDrafts } from "@/server/purchases";
import { nextSequence } from "@/server/sequences";

let adminId: string;
const member = (fullName: string, referrerId?: string) => ({ fullName, state: "Kerala", country: "India", status: "ACTIVE" as const, referrerId });

async function packageWithTemplate(name: string, value = "1000.00", entryAmount = "100.00", totalEntries = 3) {
  const pkg = (await savePackage(null, { name, value, status: "ACTIVE" }, adminId))!;
  await saveTemplate(pkg.id, null, {
    level: 1, name: `${name} L1`, entryAmount, startOffsetValue: 5, startOffsetUnit: "MONTHS",
    intervalValue: 1, intervalUnit: "MONTHS", totalEntries, status: "ACTIVE",
  }, adminId);
  return pkg;
}

async function confirmedPurchase(memberId: string, packageId: string, date = "2027-01-10") {
  const p = await createPurchase({ memberId, packageId, confirmNow: "on", confirmationDate: date }, adminId);
  await activateDrafts(p.id, adminId);
  return p;
}

const entriesOf = (purchaseId: string) => db.scheduleEntry.findMany({ where: { purchaseId }, orderBy: { entryNo: "asc" } });

beforeAll(async () => {
  // Wipe the test database.
  await db.$executeRawUnsafe(`TRUNCATE "audit_log","schedule_entry_history","schedule_entries","package_purchases","schedule_templates",
    "packages","members","sequence_counters","app_settings","sessions","accounts","verifications","admin_users" CASCADE`);
  adminId = (await createAdminUser({ name: "Test Admin", email: "test@example.test", password: "test-password-123" }, null)).id;
});

describe("Membership IDs", () => {
  it("issues different IDs to members created at the same moment", async () => {
    const created = await Promise.all(Array.from({ length: 10 }, (_, i) => createMember(member(`Concurrent ${i}`), null, adminId)));
    const ids = created.map((m) => m.membershipId);
    expect(new Set(ids).size).toBe(10);
    for (const id of ids) expect(id).toMatch(/^INF \d{4}\/\d{2}$/);
  });

  it("starts each year's sequence at 1", async () => {
    const n = await db.$transaction((tx) => nextSequence(tx, "INF", 2099));
    expect(n).toBe(1);
    expect(await db.$transaction((tx) => nextSequence(tx, "INF", 2099))).toBe(2);
  });
});

describe("Referrers", () => {
  it("rejects self-referral and loops", async () => {
    const a = await createMember(member("Loop A"), null, adminId);
    const b = await createMember(member("Loop B", a.id), null, adminId);
    const c = await createMember(member("Loop C", b.id), null, adminId);
    await expect(updateMember(a.id, member("Loop A", a.id), null, adminId)).rejects.toThrow(/cannot refer themselves/);
    await expect(updateMember(a.id, member("Loop A", c.id), null, adminId)).rejects.toThrow(/loop/);
  });

  it("logs status and referrer changes separately", async () => {
    const ref = await createMember(member("Referrer"), null, adminId);
    const m = await createMember(member("Changer"), null, adminId);
    await updateMember(m.id, { ...member("Changer", ref.id), status: "SUSPENDED" }, null, adminId);
    const actions = (await db.auditLog.findMany({ where: { recordId: m.id } })).map((a) => a.action).sort();
    expect(actions).toEqual(["member.create", "member.referrer_change", "member.status_change"]);
  });
});

describe("Purchases and entry generation", () => {
  it("generates Draft entries on confirmation, matching the worked example", async () => {
    const m = await createMember(member("Dates"), null, adminId);
    const pkg = await packageWithTemplate("Example");
    const p = await createPurchase({ memberId: m.id, packageId: pkg.id, confirmNow: "on", confirmationDate: "2027-01-10" }, adminId);
    const drafts = await entriesOf(p.id);
    expect(drafts.map((e) => e.state)).toEqual(["DRAFT", "DRAFT", "DRAFT"]);
    expect(drafts.map((e) => toDateString(e.scheduledDate))).toEqual(["2027-06-10", "2027-07-10", "2027-08-10"]);
    expect(drafts[2].entryRef).toBe(`${p.purchaseRef}-L1-03`);

    // Correcting the date and regenerating replaces the drafts.
    await generateDrafts(p.id, "2027-01-31", adminId);
    expect((await entriesOf(p.id)).map((e) => toDateString(e.scheduledDate))).toEqual(["2027-06-30", "2027-07-31", "2027-08-31"]);

    await activateDrafts(p.id, adminId);
    expect((await entriesOf(p.id)).every((e) => e.state === "OPEN")).toBe(true);
    await expect(generateDrafts(p.id, undefined, adminId)).rejects.toThrow(/already active/);
  });

  it("keeps purchases independent and unaffected by later package or template edits", async () => {
    const m = await createMember(member("Multi"), null, adminId);
    const pkg = await packageWithTemplate("Snapshot", "500.00", "50.00", 2);
    const p1 = await confirmedPurchase(m.id, pkg.id);
    const p2 = await confirmedPurchase(m.id, pkg.id);

    const tpl = await db.scheduleTemplate.findFirstOrThrow({ where: { packageId: pkg.id } });
    await savePackage(pkg.id, { name: "Snapshot", value: "999.00", status: "ACTIVE" }, adminId);
    await saveTemplate(pkg.id, tpl.id, {
      level: 1, name: "changed", entryAmount: "77.00", startOffsetValue: 1, startOffsetUnit: "DAYS",
      intervalValue: 1, intervalUnit: "DAYS", totalEntries: 9, status: "ACTIVE",
    }, adminId);

    for (const p of [p1, p2]) {
      const fresh = await db.packagePurchase.findUniqueOrThrow({ where: { id: p.id } });
      expect(fresh.packageValue.toFixed(2)).toBe("500.00");
      const es = await entriesOf(p.id);
      expect(es).toHaveLength(2);
      expect(es.every((e) => e.scheduledAmount.toFixed(2) === "50.00")).toBe(true);
    }
    // A change to one purchase leaves the other alone.
    await changePurchaseStatus(p1.id, { status: "CANCELLED" }, adminId);
    expect((await entriesOf(p2.id)).every((e) => e.state === "OPEN")).toBe(true);
  });

  it("only allows one active template per package and level", async () => {
    const pkg = await packageWithTemplate("OneActive");
    await expect(
      saveTemplate(pkg.id, null, {
        level: 1, name: "second", entryAmount: "1.00", startOffsetValue: 0, startOffsetUnit: "DAYS",
        intervalValue: 1, intervalUnit: "DAYS", totalEntries: 1, status: "ACTIVE",
      }, adminId),
    ).rejects.toThrow(/already has an active template/);
  });
});

describe("Purchase status changes and their entries", () => {
  it("On Hold holds Open entries, confirming releases them, Paid stays Paid", async () => {
    const m = await createMember(member("Hold"), null, adminId);
    const pkg = await packageWithTemplate("HoldPkg");
    const p = await confirmedPurchase(m.id, pkg.id);
    const [first] = await entriesOf(p.id);
    await updateEntry(first.id, { state: "PAID", paidDate: "2027-06-11", paymentRef: "TX1" }, adminId);

    await changePurchaseStatus(p.id, { status: "ON_HOLD" }, adminId);
    expect((await entriesOf(p.id)).map((e) => e.state)).toEqual(["PAID", "ON_HOLD", "ON_HOLD"]);

    await changePurchaseStatus(p.id, { status: "CONFIRMED" }, adminId);
    expect((await entriesOf(p.id)).map((e) => e.state)).toEqual(["PAID", "OPEN", "OPEN"]);
  });

  it("an entry put On Hold by an admin stays On Hold when the purchase is released", async () => {
    const m = await createMember(member("ManualHold"), null, adminId);
    const pkg = await packageWithTemplate("ManualHoldPkg");
    const p = await confirmedPurchase(m.id, pkg.id);
    const [first] = await entriesOf(p.id);
    await updateEntry(first.id, { state: "ON_HOLD" }, adminId);
    await changePurchaseStatus(p.id, { status: "ON_HOLD" }, adminId);
    await changePurchaseStatus(p.id, { status: "CONFIRMED" }, adminId);
    expect((await entriesOf(p.id)).map((e) => e.state)).toEqual(["ON_HOLD", "OPEN", "OPEN"]);
  });

  it("Cancelled cancels unpaid entries, keeps Paid, and is final", async () => {
    const m = await createMember(member("Cancel"), null, adminId);
    const pkg = await packageWithTemplate("CancelPkg");
    const p = await confirmedPurchase(m.id, pkg.id);
    const [first] = await entriesOf(p.id);
    await updateEntry(first.id, { state: "PAID", paidDate: "2027-06-10" }, adminId);
    await changePurchaseStatus(p.id, { status: "CANCELLED" }, adminId);
    const es = await entriesOf(p.id);
    expect(es.map((e) => e.state)).toEqual(["PAID", "CANCELLED", "CANCELLED"]);
    expect(es).toHaveLength(3); // nothing deleted
    await expect(changePurchaseStatus(p.id, { status: "CONFIRMED" }, adminId)).rejects.toThrow(/final/);
    await expect(updateEntry(es[1].id, { state: "OPEN" }, adminId)).rejects.toThrow(/cancelled purchase/);
  });
});

describe("Manual payment updates", () => {
  it("requires a payment date, defaults the recorded amount, and keeps full history", async () => {
    const m = await createMember(member("Pay"), null, adminId);
    const pkg = await packageWithTemplate("PayPkg");
    const p = await confirmedPurchase(m.id, pkg.id);
    const [e] = await entriesOf(p.id);

    await updateEntry(e.id, { state: "PAID", paidDate: "2027-06-12", paymentRef: "TX-9" }, adminId);
    let fresh = await db.scheduleEntry.findUniqueOrThrow({ where: { id: e.id } });
    expect(fresh.recordedAmount?.toFixed(2)).toBe("100.00");

    // Correction back to Open clears the payment fields but history keeps them.
    await updateEntry(e.id, { state: "OPEN" }, adminId);
    fresh = await db.scheduleEntry.findUniqueOrThrow({ where: { id: e.id } });
    expect(fresh.paidDate).toBeNull();
    const history = await db.scheduleEntryHistory.findMany({ where: { entryId: e.id }, orderBy: { createdAt: "asc" } });
    expect(history.map((h) => `${h.fromState}->${h.toState}`)).toEqual(["DRAFT->OPEN", "OPEN->PAID", "PAID->OPEN"]);
    expect(history[1].paymentRef).toBe("TX-9");
    expect(await db.auditLog.count({ where: { recordId: e.id } })).toBe(2);
  });

  it("no entry is Paid without an admin action", async () => {
    const autoPaid = await db.scheduleEntryHistory.count({ where: { toState: "PAID", adminId: null } });
    expect(autoPaid).toBe(0);
  });
});

describe("Audit log", () => {
  it("records every change with the admin and previous and new values", async () => {
    const rows = await db.auditLog.findMany({ where: { action: { in: ["purchase.status_change", "member.status_change", "entry.payment_update"] } } });
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) {
      expect(r.adminId).toBe(adminId);
      expect(r.previousValue).not.toBeNull();
      expect(r.newValue).not.toBeNull();
    }
  });
});
