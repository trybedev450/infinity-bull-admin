"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FormMessage, NativeSelect, SubmitButton, useActionForm } from "@/components/form";
import { MemberPicker, type MemberOption } from "@/components/member-picker";
import { saveMember } from "./actions";

export type MemberFormValues = {
  id: string;
  membershipId: string;
  fullName: string;
  state: string;
  country: string;
  walletAddress: string | null;
  walletName: string | null;
  status: string;
  remarks: string | null;
  referrer: MemberOption | null;
};

export function MemberForm({ member }: { member?: MemberFormValues }) {
  const { state, pending, form } = useActionForm(saveMember);
  return (
    <form {...form} className="grid max-w-3xl gap-5">
      {member && <input type="hidden" name="id" value={member.id} />}
      <FormMessage state={state} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Full name" name="fullName" state={state} required className="sm:col-span-2">
          <Input id="fullName" name="fullName" defaultValue={member?.fullName} required />
        </Field>
        <Field label="State" name="state" state={state} required>
          <Input id="state" name="state" defaultValue={member?.state} required />
        </Field>
        <Field label="Country" name="country" state={state} required>
          <Input id="country" name="country" defaultValue={member?.country} required />
        </Field>
        <Field label="Referred by" name="referrerId" state={state} hint="Optional. Search an existing member by name or Membership ID." className="sm:col-span-2">
          <MemberPicker name="referrerId" defaultValue={member?.referrer} excludeId={member?.id} />
        </Field>
        <Field label="Wallet address" name="walletAddress" state={state}>
          <Input id="walletAddress" name="walletAddress" defaultValue={member?.walletAddress ?? ""} />
        </Field>
        <Field label="Wallet name" name="walletName" state={state}>
          <Input id="walletName" name="walletName" defaultValue={member?.walletName ?? ""} />
        </Field>
        <Field label="Status" name="status" state={state}>
          <NativeSelect id="status" name="status" defaultValue={member?.status ?? "ACTIVE"}>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
            <option value="SUSPENDED">Suspended</option>
          </NativeSelect>
        </Field>
        <Field label="Profile photo" name="photo" state={state} hint={member ? "Leave empty to keep the current photo." : "JPG, PNG or WebP, up to 4 MB."}>
          <Input id="photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp" />
        </Field>
        <Field label="Remarks" name="remarks" state={state} className="sm:col-span-2">
          <Textarea id="remarks" name="remarks" defaultValue={member?.remarks ?? ""} rows={3} />
        </Field>
      </div>
      <div className="flex gap-2">
        <SubmitButton pending={pending}>{member ? "Save changes" : "Register member"}</SubmitButton>
        <Button variant="outline" asChild>
          <Link href={member ? `/members/${member.id}` : "/members"}>Cancel</Link>
        </Button>
      </div>
    </form>
  );
}
