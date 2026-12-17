"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { type ActionState, formObject } from "@/lib/action";

export async function signIn(_: ActionState, formData: FormData): Promise<ActionState> {
  const { email, password } = formObject(formData);
  if (!email || !password) return { error: "Enter your email and password." };
  try {
    await auth.api.signInEmail({ body: { email, password }, headers: await headers() });
  } catch {
    return { error: "Email or password is incorrect, or the account is deactivated." };
  }
  redirect("/");
}

export async function signOut() {
  const h = await headers();
  const session = await auth.api.getSession({ headers: h });
  if (session) {
    await db.auditLog.create({
      data: { action: "auth.logout", module: "Auth", recordType: "admin", recordId: session.user.id, adminId: session.user.id },
    });
  }
  await auth.api.signOut({ headers: h });
  redirect("/login");
}

export async function requestReset(_: ActionState, formData: FormData): Promise<ActionState> {
  const { email } = formObject(formData);
  if (!email || !z.email().safeParse(email).success) return { error: "Enter a valid email address." };
  try {
    await auth.api.requestPasswordReset({ body: { email, redirectTo: "/reset-password" } });
  } catch (e) {
    console.error(e);
  }
  // Same answer whether or not the account exists.
  return { ok: true, message: "If an admin account uses that email, a reset link is on its way." };
}

export async function resetPassword(_: ActionState, formData: FormData): Promise<ActionState> {
  const { token, password, confirm } = formObject(formData);
  if (!token) return { error: "This reset link is invalid. Request a new one." };
  if (!password || password.length < 10) return { error: "Use at least 10 characters." };
  if (password !== confirm) return { error: "The two passwords do not match." };
  try {
    await auth.api.resetPassword({ body: { newPassword: password, token } });
  } catch {
    return { error: "This reset link has expired or was already used. Request a new one." };
  }
  redirect("/login?reset=1");
}
