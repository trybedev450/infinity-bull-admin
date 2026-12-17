# Infinity Bull Admin — Phase 1

Internal admin application for members, packages, purchases, schedules and manual payment records.
It records data only: it never moves money, and no entry becomes Paid without an admin.

**Stack:** Next.js 16 (App Router, TypeScript) · PostgreSQL + Prisma 7 · Better Auth · shadcn/ui · Tailwind 4 · Vitest

## Run locally

Requires Node 22+.

```bash
npm install
npm run db:dev            # starts a local Postgres (Prisma dev server) in the background
npx prisma migrate deploy # creates the tables
npm run create-admin -- "Your Name" you@example.com   # prompts for a password (min 10 chars)
npm run seed-demo         # optional: sample members, packages, purchases and entries
npm run dev               # http://localhost:3000
```

Copy `.env.example` to `.env` and fill it in. `.env` holds the local settings (database URL, auth secret). R2 and Resend are optional locally:
without R2, photos are saved in `./uploads`; without Resend, password-reset links are printed in the server log.

## Tests

```bash
npm run db:test   # once: starts and migrates a separate test database (wiped by the tests)
npm test          # unit tests for date/status rules + integration tests for the acceptance checks
npm run typecheck
npm run lint
```

## Deploy (Vercel + Neon + Cloudflare R2 + Resend)

1. Create a Neon Postgres database. Copy its pooled connection string.
2. Create an R2 bucket and an API token with read/write access to it.
3. Create a Resend API key and verify the sending domain.
4. Import the repository into Vercel and set these environment variables:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | Neon connection string |
| `BETTER_AUTH_SECRET` | output of `openssl rand -base64 32` |
| `BETTER_AUTH_URL` | the site URL, e.g. `https://admin.example.com` |
| `APP_TIMEZONE` | business time zone for "today", e.g. `Asia/Kolkata` (default `UTC`) |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` | from step 2 |
| `RESEND_API_KEY`, `EMAIL_FROM` | from step 3 |

5. Run migrations against Neon once, and after every schema change: `DATABASE_URL=... npx prisma migrate deploy`.
6. Create the first admin: `DATABASE_URL=... npm run create-admin -- "Name" email@example.com`. Add other admins from **Admin Users**.
7. For a demo database only: `DATABASE_URL=... npm run seed-demo` loads sample data (it refuses if members already exist).

Without R2, photo upload on Vercel shows "not set up yet"; without Resend, reset links appear in the Vercel function logs.

Neon keeps automated backups with point-in-time restore (PRD §18.3).

## Where things live

| Path | What |
| --- | --- |
| `prisma/schema.prisma` | Database schema. The migration also adds the "one active template per level" index and search indexes. |
| `src/lib/schedule.ts` | Entry date calculation and Upcoming / Due / Overdue rules (pure, unit-tested) |
| `src/server/purchases.ts` | Purchases, settings copy, Draft generation, activation, status changes |
| `src/server/entries.ts` | Manual payment updates with history |
| `src/server/members.ts` | Member registration, Membership IDs, referrer loop check |
| `src/server/sequences.ts` | Race-safe `INF` / `PUR` numbering per year |
| `src/server/audit.ts` | Append-only audit log |
| `src/server/session.ts` | `requireAdmin()`: every page and action calls it (session, active admin, idle timeout) |
| `src/app/(app)/…` | Screens, one folder per navigation item; `actions.ts` holds each screen's server actions |
| `tests/` | `schedule.test.ts` (rules), `rules.int.test.ts` (acceptance checks against the test DB) |

## Changing the schema

Edit `prisma/schema.prisma`, then `npx prisma migrate dev --name <change>`. If the local Prisma dev server
refuses the shadow database, create the migration with `--create-only` against a scratch database and apply
with `npx prisma migrate deploy`.

## Phase 1 decisions

The Phase 1 technical specification lists the defaults chosen where the PRD is silent (grace period 7 days,
Cancelled purchases are final, recorded amount may differ from scheduled, and so on). They are editable
in Settings where marked, or in code where noted above.
