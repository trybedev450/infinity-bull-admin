import "server-only";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { UserError } from "@/lib/action";
import { parseDate, toDateString } from "@/lib/dates";
import { parseMoney } from "@/lib/money";
import { audit } from "./audit";

// Manual payment updates on one entry (PRD §8.5). Every change adds a history row and an
// audit row. Nothing here runs automatically: an entry becomes Paid only through this.

export const entryUpdateSchema = z
  .object({
    state: z.enum(["OPEN", "PAID", "ON_HOLD", "CANCELLED"]),
    paidDate: z.string().optional(),
    paymentRef: z.string().max(200).optional(),
    recordedAmount: z.string().optional(),
    remarks: z.string().max(2000).optional(),
  })
  .superRefine((v, ctx) => {
    if (v.state === "PAID" && !v.paidDate) ctx.addIssue({ code: "custom", path: ["paidDate"], message: "Required when marking Paid" });
    if (v.paidDate) {
      try {
        parseDate(v.paidDate);
      } catch {
        ctx.addIssue({ code: "custom", path: ["paidDate"], message: "Enter a valid date" });
      }
    }
    if (v.recordedAmount && (parseMoney(v.recordedAmount) === null || Number(v.recordedAmount) <= 0)) {
      ctx.addIssue({ code: "custom", path: ["recordedAmount"], message: "Enter an amount greater than 0, up to 2 decimals" });
    }
  });

export async function updateEntry(entryId: string, input: z.infer<typeof entryUpdateSchema>, adminId: string) {
  return db.$transaction(async (tx) => {
    const e = await tx.scheduleEntry.findUnique({ where: { id: entryId }, include: { purchase: { select: { status: true } } } });
    if (!e) throw new UserError("Entry not found.");
    if (e.state === "DRAFT") throw new UserError("Draft entries are reviewed and activated from the purchase page.");
    if (e.purchase.status === "CANCELLED") throw new UserError("This entry belongs to a cancelled purchase and can no longer be changed.");

    const paid = input.state === "PAID";
    const next = {
      state: input.state,
      // Payment details belong to a Paid entry; leaving Paid (a correction) clears them. History keeps the old values.
      paidDate: paid && input.paidDate ? parseDate(input.paidDate) : null,
      paymentRef: paid ? (input.paymentRef ?? null) : null,
      recordedAmount: paid ? new Prisma.Decimal(input.recordedAmount ?? e.scheduledAmount.toFixed(2)) : null,
      remarks: input.remarks ?? null,
      heldByPurchase: input.state === "ON_HOLD" ? e.heldByPurchase && e.state === "ON_HOLD" : false,
    };
    const view = (x: typeof next | typeof e) => ({
      state: x.state,
      paidDate: x.paidDate ? toDateString(x.paidDate) : null,
      paymentRef: x.paymentRef,
      recordedAmount: x.recordedAmount ? x.recordedAmount.toFixed(2) : null,
      remarks: x.remarks,
    });
    const before = view(e);
    const after = view(next);
    if (JSON.stringify(before) === JSON.stringify(after)) return e;

    const updated = await tx.scheduleEntry.update({ where: { id: entryId }, data: next });
    await tx.scheduleEntryHistory.create({
      data: {
        entryId, fromState: e.state, toState: next.state, paidDate: next.paidDate, paymentRef: next.paymentRef,
        recordedAmount: next.recordedAmount, remarks: next.remarks, adminId,
      },
    });
    await audit(tx, {
      action: paid || e.state === "PAID" ? "entry.payment_update" : "entry.update",
      module: "Schedule Tracking", recordType: "schedule_entry", recordId: entryId, recordRef: e.entryRef, adminId,
      previousValue: before, newValue: after,
    });
    return updated;
  });
}
