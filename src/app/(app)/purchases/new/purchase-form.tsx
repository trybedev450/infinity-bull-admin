"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FormMessage, NativeSelect, SubmitButton, useActionForm } from "@/components/form";
import { MemberPicker, type MemberOption } from "@/components/member-picker";
import { createPurchaseAction } from "../actions";

type PackageOption = { id: string; name: string; value: string; hasSchedule: boolean };

export function PurchaseForm({ member, packages, today }: { member: MemberOption | null; packages: PackageOption[]; today: string }) {
  const { state, pending, form } = useActionForm(createPurchaseAction);
  const [pkgId, setPkgId] = useState("");
  const [confirmNow, setConfirmNow] = useState(false);
  const pkg = packages.find((p) => p.id === pkgId);

  return (
    <form {...form} className="grid max-w-3xl gap-5">
      <FormMessage state={state} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Member" name="memberId" state={state} required className="sm:col-span-2">
          <MemberPicker name="memberId" defaultValue={member} required />
        </Field>
        <Field label="Package" name="packageId" state={state} required>
          <NativeSelect
            id="packageId" name="packageId" defaultValue="" required
            onChange={(e) => setPkgId(e.target.value)}
          >
            <option value="">Choose a package</option>
            {packages.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </NativeSelect>
        </Field>
        <Field label="Package value (USD)" name="packageValue" state={state} hint="Filled in from the package. Change it only for this purchase.">
          <Input key={pkgId} id="packageValue" name="packageValue" inputMode="decimal" defaultValue={pkg?.value ?? ""} placeholder="0.00" />
        </Field>
        {pkg && !pkg.hasSchedule && (
          <p className="rounded-md bg-amber-500/10 px-3 py-2 text-sm text-amber-700 sm:col-span-2 dark:text-amber-400">
            This package has no active Level 1 schedule template. The purchase can be confirmed, but entries are generated only after a template is added.
          </p>
        )}
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" name="confirmNow" defaultChecked={false} onChange={(e) => setConfirmNow(e.target.checked)} className="size-4" />
          Confirm now (generates Draft schedule entries)
        </label>
        {confirmNow && (
          <Field label="Confirmation date" name="confirmationDate" state={state} required>
            <Input id="confirmationDate" name="confirmationDate" type="date" defaultValue={today} required />
          </Field>
        )}
        <Field label="Remarks" name="remarks" state={state} className="sm:col-span-2">
          <Textarea id="remarks" name="remarks" rows={2} />
        </Field>
      </div>
      <div>
        <SubmitButton pending={pending}>Record purchase</SubmitButton>
      </div>
    </form>
  );
}
