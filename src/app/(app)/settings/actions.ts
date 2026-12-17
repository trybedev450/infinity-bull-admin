"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { type ActionState, formObject, invalid } from "@/lib/action";
import { db } from "@/lib/db";
import { audit } from "@/server/audit";
import { requireAdmin } from "@/server/session";
import { getSettings } from "@/server/settings";

const schema = z.object({
  graceDays: z.coerce.number({ error: "Required" }).int("Whole number").min(0, "0 or more").max(365, "At most 365"),
  sessionTimeoutMinutes: z.coerce.number({ error: "Required" }).int("Whole number").min(5, "At least 5").max(1440, "At most 1440"),
});

export async function saveSettings(_: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const parsed = schema.safeParse(formObject(formData));
  if (!parsed.success) return invalid(parsed.error);
  const before = await getSettings();
  const changed = (Object.keys(parsed.data) as (keyof typeof before)[]).filter((k) => before[k] !== parsed.data[k]);
  if (!changed.length) return { ok: true, message: "No changes." };
  await db.$transaction(async (tx) => {
    for (const k of changed) {
      await tx.appSetting.upsert({ where: { key: k }, create: { key: k, value: String(parsed.data[k]) }, update: { value: String(parsed.data[k]) } });
    }
    await audit(tx, {
      action: "settings.update", module: "Settings", recordType: "settings", adminId: admin.id,
      previousValue: Object.fromEntries(changed.map((k) => [k, before[k]])),
      newValue: Object.fromEntries(changed.map((k) => [k, parsed.data[k]])),
    });
  });
  revalidatePath("/", "layout");
  return { ok: true, message: "Settings saved." };
}
