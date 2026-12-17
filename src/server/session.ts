import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSettings } from "./settings";

export type Admin = { id: string; name: string; email: string };

/**
 * Returns the signed-in, active admin or redirects to /login.
 * Call at the start of every page and every server action (server actions can be
 * invoked directly, so each one checks for itself).
 * Also enforces the idle timeout from Settings: a session unused for longer is revoked.
 */
export async function requireAdmin(): Promise<Admin> {
  const h = await headers();
  const result = await auth.api.getSession({ headers: h });
  if (!result) redirect("/login");

  const { session, user } = result;
  const dbUser = await db.user.findUnique({ where: { id: user.id }, select: { isActive: true } });
  if (!dbUser?.isActive) {
    await db.session.deleteMany({ where: { userId: user.id } });
    redirect("/login");
  }

  const { sessionTimeoutMinutes } = await getSettings();
  const stored = await db.session.findUnique({ where: { id: session.id }, select: { updatedAt: true } });
  const idleMs = Date.now() - (stored?.updatedAt ?? session.updatedAt).getTime();
  if (idleMs > sessionTimeoutMinutes * 60_000) {
    await db.session.deleteMany({ where: { id: session.id } });
    redirect("/login?expired=1");
  }
  // Record activity at most once a minute.
  if (idleMs > 60_000) {
    await db.session.update({ where: { id: session.id }, data: { updatedAt: new Date() } });
  }

  return { id: user.id, name: user.name, email: user.email };
}
