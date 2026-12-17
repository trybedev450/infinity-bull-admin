"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { type ActionState, caught, formObject, invalid } from "@/lib/action";
import { requireAdmin } from "@/server/session";
import { packageSchema, savePackage, saveTemplate, templateSchema } from "@/server/packages";

export async function savePackageAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = (formData.get("id") as string | null) || null;
  const parsed = packageSchema.safeParse(formObject(formData));
  if (!parsed.success) return invalid(parsed.error);
  let pkgId: string;
  try {
    pkgId = (await savePackage(id, parsed.data, admin.id)).id;
  } catch (e) {
    return caught(e);
  }
  revalidatePath("/packages");
  if (id) return { ok: true, message: "Package saved." };
  redirect(`/packages/${pkgId}`);
}

export async function saveTemplateAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const packageId = String(formData.get("packageId"));
  const id = (formData.get("id") as string | null) || null;
  const parsed = templateSchema.safeParse(formObject(formData));
  if (!parsed.success) return invalid(parsed.error);
  try {
    await saveTemplate(packageId, id, parsed.data, admin.id);
  } catch (e) {
    return caught(e);
  }
  revalidatePath(`/packages/${packageId}`);
  redirect(`/packages/${packageId}`);
}
