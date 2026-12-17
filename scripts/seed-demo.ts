// Loads sample data for a client demo, through the same server functions the screens use
// (so IDs, schedules, history and the audit log are all real).
//   npm run seed-demo
// Dates are counted back from today, so the demo always shows Paid, Due, Overdue and Upcoming entries.
// Refuses to run if the database already has members. Needs at least one admin (npm run create-admin).
import "dotenv/config";
import { db } from "../src/lib/db";
import { addDays, addMonths, toDateString, today } from "../src/lib/dates";
import { updateEntry } from "../src/server/entries";
import { createMember } from "../src/server/members";
import { savePackage, saveTemplate } from "../src/server/packages";
import { activateDrafts, changePurchaseStatus, createPurchase } from "../src/server/purchases";

const t = today();
const monthsAgo = (n: number) => toDateString(addMonths(t, -n));
const daysAgo = (n: number) => toDateString(addDays(t, -n));

async function main() {
  if ((await db.member.count()) > 0) throw new Error("This database already has members; sample data was not loaded.");
  const admin = await db.user.findFirst({ orderBy: { createdAt: "asc" } });
  if (!admin) throw new Error("Create an admin first: npm run create-admin");
  const by = admin.id;

  // Members (with referrers).
  const m = async (fullName: string, state: string, country: string, referrerId?: string, extra: object = {}) =>
    createMember({ fullName, state, country, status: "ACTIVE", referrerId, ...extra }, null, by);
  const ravi = await m("Ravi Menon", "Kerala", "India", undefined, { walletName: "Binance", walletAddress: "0x4f2a…demo01" });
  const sara = await m("Sara Thomas", "Karnataka", "India", ravi.id);
  const omar = await m("Omar Al Farsi", "Dubai", "United Arab Emirates", ravi.id, { walletName: "Trust Wallet", walletAddress: "0x9b1c…demo02" });
  const nisha = await m("Nisha Patel", "Gujarat", "India", sara.id);
  const daniel = await m("Daniel Lee", "Selangor", "Malaysia", omar.id);
  const fatima = await m("Fatima Khan", "Punjab", "Pakistan", sara.id);
  const arjun = await m("Arjun Nair", "Kerala", "India", nisha.id);
  await m("John Mathew", "Tamil Nadu", "India", ravi.id, { status: "INACTIVE", remarks: "Asked to pause membership." });
  await m("Leena George", "Kerala", "India", undefined, { status: "SUSPENDED", remarks: "Documents under review." });

  // Packages with Level 1 schedule templates.
  const pkg = async (name: string, value: string, entryAmount: string, offset: number, offsetUnit: "DAYS" | "WEEKS" | "MONTHS",
    interval: number, intervalUnit: "DAYS" | "WEEKS" | "MONTHS", totalEntries: number, eligibilityNotes?: string) => {
    const p = (await savePackage(null, { name, value, status: "ACTIVE", eligibilityNotes }, by))!;
    await saveTemplate(p.id, null, {
      level: 1, name: `${name} – Level 1`, entryAmount, startOffsetValue: offset, startOffsetUnit: offsetUnit,
      intervalValue: interval, intervalUnit, totalEntries, status: "ACTIVE",
    }, by);
    return p;
  };
  const starter = await pkg("Starter", "500.00", "100.00", 1, "MONTHS", 1, "MONTHS", 6, "Open to all active members.");
  const growth = await pkg("Growth", "2500.00", "250.00", 3, "MONTHS", 1, "MONTHS", 12, "Members with at least one confirmed purchase.");
  const weekly = await pkg("Weekly Plus", "1000.00", "150.00", 2, "WEEKS", 1, "WEEKS", 8);
  await savePackage(null, { name: "Legacy Plan", value: "750.00", status: "INACTIVE", remarks: "No longer offered." }, by);

  const confirmed = async (memberId: string, packageId: string, date: string) => {
    const p = await createPurchase({ memberId, packageId, confirmNow: "on", confirmationDate: date }, by);
    await activateDrafts(p.id, by);
    return p;
  };
  const entries = (purchaseId: string) => db.scheduleEntry.findMany({ where: { purchaseId }, orderBy: { entryNo: "asc" } });
  let ref = 1000;
  const pay = async (entryId: string, paidDate: string) =>
    updateEntry(entryId, { state: "PAID", paidDate, paymentRef: `TX-${ref++}` }, by);

  // 1. Ravi, Starter, 6 months ago: 3 paid, 2 overdue, 1 due today.
  const p1 = await confirmed(ravi.id, starter.id, monthsAgo(6));
  const e1 = await entries(p1.id);
  for (const e of e1.slice(0, 3)) await pay(e.id, toDateString(addDays(e.scheduledDate, 1)));

  // 2. Ravi again, Weekly Plus, 17 days ago: first entry due 3 days ago, rest upcoming.
  await confirmed(ravi.id, weekly.id, daysAgo(17));

  // 3. Sara, Growth, last month: all upcoming.
  await confirmed(sara.id, growth.id, monthsAgo(1));

  // 4. Omar, Starter, 4 months ago: one paid, then put On Hold.
  const p4 = await confirmed(omar.id, starter.id, monthsAgo(4));
  await pay((await entries(p4.id))[0].id, monthsAgo(3));
  await changePurchaseStatus(p4.id, { status: "ON_HOLD", remarks: "Member requested a pause." }, by);

  // 5. Nisha, Growth, waiting for confirmation.
  await createPurchase({ memberId: nisha.id, packageId: growth.id, remarks: "Awaiting payment proof." }, by);

  // 6. Daniel, Starter, confirmed 3 months ago, one paid, then cancelled.
  const p6 = await confirmed(daniel.id, starter.id, monthsAgo(3));
  await pay((await entries(p6.id))[0].id, monthsAgo(2));
  await changePurchaseStatus(p6.id, { status: "CANCELLED", remarks: "Cancelled at member's request." }, by);

  // 7. Fatima, Weekly Plus, confirmed today: Draft entries waiting for review.
  await createPurchase({ memberId: fatima.id, packageId: weekly.id, confirmNow: "on", confirmationDate: toDateString(t) }, by);

  // 8. Arjun, Starter, 2 months ago: first entry paid.
  const p8 = await confirmed(arjun.id, starter.id, monthsAgo(2));
  await pay((await entries(p8.id))[0].id, monthsAgo(1));

  console.log(`Loaded sample data: ${await db.member.count()} members, ${await db.package.count()} packages, ` +
    `${await db.packagePurchase.count()} purchases, ${await db.scheduleEntry.count()} entries.`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
