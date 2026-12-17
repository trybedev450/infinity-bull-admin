"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { type ActionState, caught, formObject, invalid } from "@/lib/action";
import { db } from "@/lib/db";
import { requireAdmin } from "@/server/session";
import { createAdminUser, setAdminActive } from "@/server/admins";
import { audit } from "@/server/audit";

const schema = z.object({
  name: z.string().min(1, "Required").max(120),
  email: z.email("Enter a valid email"),
  password: z.string().min(10, "At least 10 characters"),
});

export async function addAdmin(_: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const parsed = schema.safeParse(formObject(formData));
  if (!parsed.success) return invalid(parsed.error);
  try {
    await createAdminUser(parsed.data, admin.id);
  } catch (e) {
    return caught(e);
  }
  revalidatePath("/admins");
  return { ok: true, message: `Admin ${parsed.data.email} added. Share the password with them securely.` };
}

export async function toggleAdmin(formData: FormData) {
  const admin = await requireAdmin();
  const id = String(formData.get("id"));
  const active = formData.get("active") === "true";
  try {
    await setAdminActive(id, active, admin.id);
  } catch (e) {
    caught(e);
  }
  revalidatePath("/admins");
}

export async function sendAdminReset(formData: FormData) {
  const admin = await requireAdmin();
  const id = String(formData.get("id"));
  const target = await db.user.findUnique({ where: { id } });
  if (!target) return;
  await auth.api.requestPasswordReset({ body: { email: target.email, redirectTo: "/reset-password" } });
  await db.$transaction((tx) =>
    audit(tx, { action: "admin.password_reset_sent", module: "Admin Users", recordType: "admin", recordId: id, recordRef: target.email, adminId: admin.id }),
  );
}
