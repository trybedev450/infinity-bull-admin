"use server";

import { revalidatePath } from "next/cache";
import { type ActionState, caught, formObject, invalid } from "@/lib/action";
import { requireAdmin } from "@/server/session";
import { entryUpdateSchema, updateEntry } from "@/server/entries";

export async function updateEntryAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = String(formData.get("id"));
  const parsed = entryUpdateSchema.safeParse(formObject(formData));
  if (!parsed.success) return invalid(parsed.error);
  try {
    const e = await updateEntry(id, parsed.data, admin.id);
    revalidatePath(`/schedule/${id}`);
    revalidatePath("/schedule");
    revalidatePath(`/purchases/${e.purchaseId}`);
    revalidatePath(`/members/${e.memberId}`);
  } catch (e) {
    return caught(e);
  }
  return { ok: true, message: "Entry updated." };
}
