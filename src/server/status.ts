import "server-only";
import { today } from "@/lib/dates";
import { shownStatus, type EntryState, type ShownStatus } from "@/lib/schedule";
import { getSettings } from "./settings";

/** Returns a function that turns a stored entry into the status the admin sees. */
export async function entryStatusResolver(): Promise<(e: { state: EntryState; scheduledDate: Date }) => ShownStatus> {
  const { graceDays } = await getSettings();
  const now = today();
  return (e) => shownStatus(e.state, e.scheduledDate, now, graceDays);
}
