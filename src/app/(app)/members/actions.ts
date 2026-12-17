"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { type ActionState, caught, formObject, invalid } from "@/lib/action";
import { requireAdmin } from "@/server/session";
import { createMember, memberSchema, updateMember } from "@/server/members";
import { savePhoto } from "@/server/storage";

export async function saveMember(_: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = formData.get("id") as string | null;
  const parsed = memberSchema.safeParse(formObject(formData));
  if (!parsed.success) return invalid(parsed.error);
  let memberId: string;
  try {
    const photoKey = await savePhoto(formData.get("photo") as File | null);
    const member = id
      ? await updateMember(id, parsed.data, photoKey, admin.id)
      : await createMember(parsed.data, photoKey, admin.id);
    memberId = member.id;
  } catch (e) {
    return caught(e);
  }
  revalidatePath("/members");
  redirect(`/members/${memberId}`);
}
