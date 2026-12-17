// Calendar-date helpers. Schedule dates are stored as Postgres DATE values, which
// Prisma returns as Date objects at 00:00 UTC. All arithmetic here is done in UTC so
// the server's own time zone never shifts a date.

export type PeriodUnit = "DAYS" | "WEEKS" | "MONTHS";

/** "2027-01-31" → Date at 00:00 UTC. Throws on an invalid string. */
export function parseDate(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error(`Invalid date: ${value}`);
  const d = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || toDateString(d) !== value) throw new Error(`Invalid date: ${value}`);
  return d;
}

/** Date → "2027-01-31" (UTC calendar date). */
export function toDateString(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(d: Date, days: number): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + days));
}

/** Adds months; a day the target month lacks moves to its last day (31 Jan + 1 month = 28/29 Feb). */
export function addMonths(d: Date, months: number): Date {
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(d.getUTCDate(), lastDay)));
}

export function addPeriod(d: Date, value: number, unit: PeriodUnit): Date {
  switch (unit) {
    case "DAYS":
      return addDays(d, value);
    case "WEEKS":
      return addDays(d, value * 7);
    case "MONTHS":
      return addMonths(d, value);
  }
}

/** Today's calendar date in the business time zone (APP_TIMEZONE, default UTC). */
export function today(timeZone = process.env.APP_TIMEZONE || "UTC"): Date {
  const s = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  return parseDate(s);
}

export function formatDate(d: Date | null | undefined): string {
  if (!d) return "—";
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
}

export function formatDateTime(d: Date | null | undefined): string {
  if (!d) return "—";
  return d.toLocaleString("en-GB", {
    day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
    timeZone: process.env.APP_TIMEZONE || "UTC",
  });
}
