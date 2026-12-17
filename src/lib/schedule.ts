// Schedule rules from the Phase 1 spec ("Business rules → Entry dates / Entry status").
// Pure functions: no database access, covered by unit tests.
import { addDays, addPeriod, type PeriodUnit } from "./dates";

export type TemplateRule = {
  startOffsetValue: number;
  startOffsetUnit: PeriodUnit;
  intervalValue: number;
  intervalUnit: PeriodUnit;
  totalEntries: number;
};

/**
 * First entry = confirmation date + start offset.
 * Entry n = first entry + (n − 1) × interval. Every date is counted from a fixed anchor,
 * never from the previous entry, so month-end dates do not drift (31 Jan → 28 Feb → 31 Mar).
 * When both the offset and the interval are in months, the anchor is the confirmation
 * date itself, so a first entry clamped to 30 Jun still gives 31 Jul, 31 Aug.
 */
export function entryDates(confirmationDate: Date, rule: TemplateRule): Date[] {
  if (rule.startOffsetUnit === "MONTHS" && rule.intervalUnit === "MONTHS") {
    return Array.from({ length: rule.totalEntries }, (_, i) =>
      addPeriod(confirmationDate, rule.startOffsetValue + i * rule.intervalValue, "MONTHS"),
    );
  }
  const first = addPeriod(confirmationDate, rule.startOffsetValue, rule.startOffsetUnit);
  return Array.from({ length: rule.totalEntries }, (_, i) =>
    addPeriod(first, i * rule.intervalValue, rule.intervalUnit),
  );
}

export type EntryState = "DRAFT" | "OPEN" | "PAID" | "ON_HOLD" | "CANCELLED";
export type ShownStatus = "Draft" | "Upcoming" | "Due" | "Overdue" | "Paid" | "On Hold" | "Cancelled";

/**
 * What the admin sees. Only OPEN entries are classified by date; every other state is
 * shown as stored. Nothing here ever produces "Paid".
 *   Upcoming: today is before the scheduled date
 *   Due:      today is on or after the scheduled date, up to graceDays after it
 *   Overdue:  more than graceDays after the scheduled date
 */
export function shownStatus(state: EntryState, scheduledDate: Date, today: Date, graceDays: number): ShownStatus {
  switch (state) {
    case "DRAFT":
      return "Draft";
    case "PAID":
      return "Paid";
    case "ON_HOLD":
      return "On Hold";
    case "CANCELLED":
      return "Cancelled";
    case "OPEN":
      if (today < scheduledDate) return "Upcoming";
      if (today <= addDays(scheduledDate, graceDays)) return "Due";
      return "Overdue";
  }
}

/** Date window for filtering OPEN entries by shown status in a database query. */
export function shownStatusDateRange(status: "Upcoming" | "Due" | "Overdue", today: Date, graceDays: number) {
  const graceStart = addDays(today, -graceDays); // scheduled on/after this → still within grace
  switch (status) {
    case "Upcoming":
      return { gt: today };
    case "Due":
      return { lte: today, gte: graceStart };
    case "Overdue":
      return { lt: graceStart };
  }
}
