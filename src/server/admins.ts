import "server-only";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { db } from "@/lib/db";
import { UserError } from "@/lib/action";
import { audit } from "./audit";

export async function createAdminUser(input: { name: string; email: string; password: string }, actorId: string | null) {
  const email = input.email.toLowerCase();
  if (await db.user.findUnique({ where: { email } })) throw new UserError("An admin with this email already exists.");
  const hash = await hashPassword(input.password);
  const id = randomUUID();
  return db.$transaction(async (tx) => {
    const user = await tx.user.create({ data: { id, name: input.name, email, emailVerified: true } });
    await tx.account.create({
      data: { id: randomUUID(), accountId: id, providerId: "credential", userId: id, password: hash },
    });
    await audit(tx, {
      action: "admin.create", module: "Admin Users", recordType: "admin", recordId: id, recordRef: email,
      adminId: actorId, newValue: { name: user.name, email },
    });
    return user;
  });
}

export async function setAdminActive(targetId: string, isActive: boolean, actorId: string) {
  if (targetId === actorId && !isActive) throw new UserError("You cannot deactivate your own account.");
  const target = await db.user.findUnique({ where: { id: targetId } });
  if (!target) throw new UserError("Admin not found.");
  if (target.isActive === isActive) return;
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: targetId }, data: { isActive } });
    if (!isActive) await tx.session.deleteMany({ where: { userId: targetId } });
    await audit(tx, {
      action: isActive ? "admin.reactivate" : "admin.deactivate", module: "Admin Users",
      recordType: "admin", recordId: targetId, recordRef: target.email, adminId: actorId,
      previousValue: { isActive: target.isActive }, newValue: { isActive },
    });
  });
}
