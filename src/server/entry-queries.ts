import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { today } from "@/lib/dates";
import { shownStatusDateRange, type ShownStatus } from "@/lib/schedule";
import { getSettings } from "./settings";

export const SHOWN_STATUSES = ["Upcoming", "Due", "Overdue", "Paid", "On Hold", "Cancelled"] as const;
export type TrackedStatus = (typeof SHOWN_STATUSES)[number];

/** Database filter for entries the admin sees with a given status. Drafts are never included. */
export async function whereShownStatus(status: TrackedStatus | undefined): Promise<Prisma.ScheduleEntryWhereInput> {
  if (!status) return { state: { not: "DRAFT" } };
  if (status === "Paid") return { state: "PAID" };
  if (status === "On Hold") return { state: "ON_HOLD" };
  if (status === "Cancelled") return { state: "CANCELLED" };
  const { graceDays } = await getSettings();
  return { state: "OPEN", scheduledDate: shownStatusDateRange(status, today(), graceDays) };
}

/** Count of entries per shown status, with optional extra filters (e.g. level). */
export async function countByShownStatus(extra: Prisma.ScheduleEntryWhereInput = {}): Promise<Record<TrackedStatus, number>> {
  const counts = await Promise.all(
    SHOWN_STATUSES.map(async (s) => db.scheduleEntry.count({ where: { AND: [await whereShownStatus(s), extra] } })),
  );
  return Object.fromEntries(SHOWN_STATUSES.map((s, i) => [s, counts[i]])) as Record<TrackedStatus, number>;
}

export function isTrackedStatus(v: string | undefined): v is TrackedStatus {
  return !!v && (SHOWN_STATUSES as readonly string[]).includes(v);
}

export type { ShownStatus };
