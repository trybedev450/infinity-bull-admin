"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { type ActionState, caught, formObject, invalid } from "@/lib/action";
import { requireAdmin } from "@/server/session";
import {
  activateDrafts, changePurchaseStatus, createPurchase, generateDrafts,
  purchaseDetailsSchema, purchaseSchema, statusChangeSchema, updatePurchaseDetails,
} from "@/server/purchases";

function refresh(id: string) {
  revalidatePath(`/purchases/${id}`);
  revalidatePath("/purchases");
  revalidatePath("/schedule");
}

export async function createPurchaseAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const parsed = purchaseSchema.safeParse(formObject(formData));
  if (!parsed.success) return invalid(parsed.error);
  let id: string;
  try {
    id = (await createPurchase(parsed.data, admin.id)).id;
  } catch (e) {
    return caught(e);
  }
  refresh(id);
  redirect(`/purchases/${id}`);
}

export async function updateDetailsAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = String(formData.get("id"));
  const parsed = purchaseDetailsSchema.safeParse(formObject(formData));
  if (!parsed.success) return invalid(parsed.error);
  try {
    await updatePurchaseDetails(id, parsed.data, admin.id);
  } catch (e) {
    return caught(e);
  }
  refresh(id);
  return { ok: true, message: "Purchase details saved." };
}

export async function changeStatusAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = String(formData.get("id"));
  const parsed = statusChangeSchema.safeParse(formObject(formData));
  if (!parsed.success) return invalid(parsed.error);
  try {
    await changePurchaseStatus(id, parsed.data, admin.id);
  } catch (e) {
    return caught(e);
  }
  refresh(id);
  return { ok: true, message: "Status updated." };
}

export async function generateDraftsAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = String(formData.get("id"));
  const { confirmationDate } = formObject(formData);
  let count: number;
  try {
    count = await generateDrafts(id, confirmationDate, admin.id);
  } catch (e) {
    return caught(e);
  }
  refresh(id);
  return { ok: true, message: `${count} Draft entries generated. Review them, then activate.` };
}

export async function activateDraftsAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = String(formData.get("id"));
  let count: number;
  try {
    count = await activateDrafts(id, admin.id);
  } catch (e) {
    return caught(e);
  }
  refresh(id);
  return { ok: true, message: `${count} entries activated.` };
}
