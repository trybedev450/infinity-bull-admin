import "server-only";
import { z } from "zod";
import { db, type Tx } from "@/lib/db";
import { UserError } from "@/lib/action";
import { formatRef } from "@/lib/refs";
import { audit, diff } from "./audit";
import { nextSequence } from "./sequences";

export const memberSchema = z.object({
  fullName: z.string().min(1, "Required").max(200),
  state: z.string().min(1, "Required").max(100),
  country: z.string().min(1, "Required").max(100),
  referrerId: z.string().optional(),
  walletAddress: z.string().max(200).optional(),
  walletName: z.string().max(100).optional(),
  status: z.enum(["ACTIVE", "INACTIVE", "SUSPENDED"]).default("ACTIVE"),
  remarks: z.string().max(2000).optional(),
});
export type MemberInput = z.infer<typeof memberSchema>;

/** Registers a member and issues the next Membership ID for the registration year. */
export async function createMember(input: MemberInput, photoKey: string | null, adminId: string) {
  return db.$transaction(async (tx) => {
    if (input.referrerId && !(await tx.member.findUnique({ where: { id: input.referrerId } }))) {
      throw new UserError("The selected referrer no longer exists.");
    }
    const registeredAt = new Date();
    const year = registeredAt.getUTCFullYear();
    const seq = await nextSequence(tx, "INF", year);
    const member = await tx.member.create({
      data: {
        ...input,
        referrerId: input.referrerId ?? null,
        membershipId: formatRef("INF", seq, year),
        idYear: year,
        idSeq: seq,
        photoKey,
        registeredAt,
      },
    });
    await audit(tx, {
      action: "member.create", module: "Members", recordType: "member", recordId: member.id,
      recordRef: member.membershipId, adminId, newValue: { ...input, photoKey },
    });
    return member;
  });
}

/** True if making `referrerId` the referrer of `memberId` would create a loop. */
async function createsLoop(tx: Tx, memberId: string, referrerId: string): Promise<boolean> {
  if (memberId === referrerId) return true;
  // Walk up from the proposed referrer; reaching the member means a loop.
  const rows = await tx.$queryRaw<{ found: boolean }[]>`
    WITH RECURSIVE chain AS (
      SELECT id, "referrerId", 1 AS depth FROM "members" WHERE id = ${referrerId}
      UNION ALL
      SELECT m.id, m."referrerId", c.depth + 1 FROM "members" m
      JOIN chain c ON m.id = c."referrerId" WHERE c.depth < 10000
    )
    SELECT EXISTS (SELECT 1 FROM chain WHERE id = ${memberId}) AS found`;
  return rows[0]?.found ?? false;
}

/** Updates a member. Referrer and status changes get their own audit entries (PRD §6.4, §15.1). */
export async function updateMember(id: string, input: MemberInput, photoKey: string | null, adminId: string) {
  return db.$transaction(async (tx) => {
    const before = await tx.member.findUnique({ where: { id } });
    if (!before) throw new UserError("Member not found.");
    const referrerId = input.referrerId ?? null;
    if (referrerId && referrerId !== before.referrerId && (await createsLoop(tx, id, referrerId))) {
      throw new UserError(
        referrerId === id ? "A member cannot refer themselves." : "That referrer is already in this member's downline; the change would create a loop.",
      );
    }
    const next = { ...input, referrerId, photoKey: photoKey ?? before.photoKey };
    const { previous, next: changed, changed: any } = diff(before as unknown as Record<string, unknown>, next);
    if (!any) return before;
    const member = await tx.member.update({ where: { id }, data: next });

    const ref = { module: "Members", recordType: "member", recordId: id, recordRef: before.membershipId, adminId };
    if ("status" in changed) {
      await audit(tx, { ...ref, action: "member.status_change", previousValue: { status: before.status }, newValue: { status: input.status } });
    }
    if ("referrerId" in changed) {
      await audit(tx, { ...ref, action: "member.referrer_change", previousValue: { referrerId: before.referrerId }, newValue: { referrerId } });
    }
    const rest = Object.keys(changed).filter((k) => k !== "status" && k !== "referrerId");
    if (rest.length) {
      await audit(tx, {
        ...ref, action: "member.update",
        previousValue: Object.fromEntries(rest.map((k) => [k, previous[k]])),
        newValue: Object.fromEntries(rest.map((k) => [k, changed[k]])),
      });
    }
    return member;
  });
}
