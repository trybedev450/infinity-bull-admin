import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/lib/db";
import { sendEmail } from "@/server/email";

// Admin authentication (PRD §3.2). There is no public sign-up: admins are created
// from the Admin Users screen or the `npm run create-admin` script.
// Site address: BETTER_AUTH_URL when set, else the production address Vercel provides.
// Also trusted: Vercel's own addresses for this deployment and any listed in TRUSTED_ORIGINS
// (comma-separated, e.g. the *.vercel.app address when a custom domain is the main one).
const vercelHost = (h?: string) => (h ? `https://${h}` : undefined);
const baseURL = process.env.BETTER_AUTH_URL || vercelHost(process.env.VERCEL_PROJECT_PRODUCTION_URL);
const trustedOrigins = [
  vercelHost(process.env.VERCEL_PROJECT_PRODUCTION_URL),
  vercelHost(process.env.VERCEL_URL),
  vercelHost(process.env.VERCEL_BRANCH_URL),
  ...(process.env.TRUSTED_ORIGINS ?? "").split(",").map((o) => o.trim()),
].filter((o): o is string => !!o);

export const auth = betterAuth({
  baseURL,
  trustedOrigins,
  database: prismaAdapter(db, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    minPasswordLength: 10,
    revokeSessionsOnPasswordReset: true,
    resetPasswordTokenExpiresIn: 60 * 60, // 1 hour
    sendResetPassword: async ({ user, url }) => {
      await sendEmail(
        user.email,
        "Reset your Infinity Bull admin password",
        `Open this link within 1 hour to choose a new password:\n\n${url}\n\nIf you did not ask for this, ignore this email.`,
      );
    },
  },
  user: {
    additionalFields: {
      isActive: { type: "boolean", defaultValue: true, input: false },
    },
  },
  session: {
    // Absolute limit. The idle timeout from Settings is enforced in requireAdmin().
    expiresIn: 60 * 60 * 24 * 7,
  },
  databaseHooks: {
    session: {
      create: {
        // Deactivated admins cannot sign in.
        before: async (session) => {
          const user = await db.user.findUnique({ where: { id: session.userId } });
          if (!user?.isActive) return false;
        },
        // Login activity record (PRD §3.2).
        after: async (session) => {
          await db.$transaction([
            db.user.update({ where: { id: session.userId }, data: { lastLoginAt: new Date() } }),
            db.auditLog.create({
              data: { action: "auth.login", module: "Auth", recordType: "admin", recordId: session.userId, adminId: session.userId },
            }),
          ]);
        },
      },
    },
  },
  plugins: [nextCookies()],
});
