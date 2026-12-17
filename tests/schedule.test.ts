import { describe, expect, it } from "vitest";
import { addMonths, parseDate, toDateString } from "@/lib/dates";
import { formatEntryRef, formatRef } from "@/lib/refs";
import { entryDates, shownStatus } from "@/lib/schedule";

const d = parseDate;
const s = (dates: Date[]) => dates.map(toDateString);

describe("entry dates (spec: Business rules → Entry dates)", () => {
  it("matches the worked example: 10 Jan 2027 + 5 months, monthly, 3 entries", () => {
    const dates = entryDates(d("2027-01-10"), { startOffsetValue: 5, startOffsetUnit: "MONTHS", intervalValue: 1, intervalUnit: "MONTHS", totalEntries: 3 });
    expect(s(dates)).toEqual(["2027-06-10", "2027-07-10", "2027-08-10"]);
  });

  it("moves a missing month-end day to the last day of the month", () => {
    expect(toDateString(addMonths(d("2027-01-31"), 1))).toBe("2027-02-28");
    expect(toDateString(addMonths(d("2028-01-31"), 1))).toBe("2028-02-29"); // leap year
  });

  it("counts every entry from the first one, so month-end dates do not drift", () => {
    const dates = entryDates(d("2027-01-31"), { startOffsetValue: 0, startOffsetUnit: "DAYS", intervalValue: 1, intervalUnit: "MONTHS", totalEntries: 4 });
    expect(s(dates)).toEqual(["2027-01-31", "2027-02-28", "2027-03-31", "2027-04-30"]);
  });

  it("keeps the confirmation day of month when the first entry was clamped", () => {
    const dates = entryDates(d("2027-01-31"), { startOffsetValue: 5, startOffsetUnit: "MONTHS", intervalValue: 1, intervalUnit: "MONTHS", totalEntries: 3 });
    expect(s(dates)).toEqual(["2027-06-30", "2027-07-31", "2027-08-31"]);
  });

  it("supports day and week units", () => {
    expect(s(entryDates(d("2027-01-01"), { startOffsetValue: 10, startOffsetUnit: "DAYS", intervalValue: 2, intervalUnit: "WEEKS", totalEntries: 3 })))
      .toEqual(["2027-01-11", "2027-01-25", "2027-02-08"]);
  });
});

describe("shown status (spec: Business rules → Entry status)", () => {
  const scheduled = d("2027-03-10");
  const grace = 7;
  it("Upcoming before the scheduled date", () => expect(shownStatus("OPEN", scheduled, d("2027-03-09"), grace)).toBe("Upcoming"));
  it("Due on the scheduled date", () => expect(shownStatus("OPEN", scheduled, d("2027-03-10"), grace)).toBe("Due"));
  it("Due on the last day of the grace period", () => expect(shownStatus("OPEN", scheduled, d("2027-03-17"), grace)).toBe("Due"));
  it("Overdue after the grace period", () => expect(shownStatus("OPEN", scheduled, d("2027-03-18"), grace)).toBe("Overdue"));
  it("with 0 grace days, Overdue the day after", () => expect(shownStatus("OPEN", scheduled, d("2027-03-11"), 0)).toBe("Overdue"));
  it("never shows Paid unless the stored state is Paid", () => {
    for (const day of ["2027-01-01", "2027-03-10", "2030-01-01"]) {
      expect(shownStatus("OPEN", scheduled, d(day), grace)).not.toBe("Paid");
    }
    expect(shownStatus("PAID", scheduled, d("2027-01-01"), grace)).toBe("Paid");
  });
  it("shows On Hold, Cancelled and Draft as stored, whatever the date", () => {
    expect(shownStatus("ON_HOLD", scheduled, d("2030-01-01"), grace)).toBe("On Hold");
    expect(shownStatus("CANCELLED", scheduled, d("2030-01-01"), grace)).toBe("Cancelled");
    expect(shownStatus("DRAFT", scheduled, d("2030-01-01"), grace)).toBe("Draft");
  });
});

describe("reference formats", () => {
  it("pads to 4 digits and grows past 9,999", () => {
    expect(formatRef("INF", 1, 2026)).toBe("INF 0001/26");
    expect(formatRef("INF", 10000, 2026)).toBe("INF 10000/26");
    expect(formatRef("PUR", 42, 2027)).toBe("PUR 0042/27");
  });
  it("builds entry references", () => expect(formatEntryRef("PUR 0001/27", 1, 3)).toBe("PUR 0001/27-L1-03"));
});

describe("date parsing", () => {
  it("rejects impossible dates", () => {
    expect(() => parseDate("2027-02-30")).toThrow();
    expect(() => parseDate("10/01/2027")).toThrow();
  });
});
