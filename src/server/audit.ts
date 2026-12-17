import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { Tx } from "@/lib/db";

export type AuditInput = {
  action: string;
  module: string;
  recordType?: string;
  recordId?: string;
  recordRef?: string;
  adminId?: string | null;
  previousValue?: unknown;
  newValue?: unknown;
  remarks?: string;
};

/** JSON-safe copy (Decimal and Date become strings). */
function toJson(value: unknown): Prisma.InputJsonValue | undefined {
  if (value === undefined || value === null) return undefined;
  return JSON.parse(JSON.stringify(value));
}

/** Writes one append-only audit row. Call inside the same transaction as the change. */
export async function audit(tx: Tx, input: AuditInput) {
  await tx.auditLog.create({
    data: {
      action: input.action,
      module: input.module,
      recordType: input.recordType,
      recordId: input.recordId,
      recordRef: input.recordRef,
      adminId: input.adminId ?? null,
      previousValue: toJson(input.previousValue),
      newValue: toJson(input.newValue),
      remarks: input.remarks,
    },
  });
}

/** Only the fields whose values differ, as { previous, next } objects for the audit log. */
export function diff<T extends Record<string, unknown>>(before: T, after: Partial<T>) {
  const previous: Record<string, unknown> = {};
  const next: Record<string, unknown> = {};
  for (const key of Object.keys(after)) {
    const a = before[key];
    const b = after[key];
    if (JSON.stringify(a ?? null) !== JSON.stringify(b ?? null)) {
      previous[key] = a ?? null;
      next[key] = b ?? null;
    }
  }
  return { previous, next, changed: Object.keys(next).length > 0 };
}
