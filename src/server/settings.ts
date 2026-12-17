import "server-only";
import { db } from "@/lib/db";

export const SETTING_DEFAULTS = {
  graceDays: "7",
  sessionTimeoutMinutes: "30",
} as const;

export type SettingKey = keyof typeof SETTING_DEFAULTS;

export async function getSettings(): Promise<Record<SettingKey, number>> {
  const rows = await db.appSetting.findMany();
  const map = new Map(rows.map((r) => [r.key, r.value]));
  return {
    graceDays: Number(map.get("graceDays") ?? SETTING_DEFAULTS.graceDays),
    sessionTimeoutMinutes: Number(map.get("sessionTimeoutMinutes") ?? SETTING_DEFAULTS.sessionTimeoutMinutes),
  };
}
