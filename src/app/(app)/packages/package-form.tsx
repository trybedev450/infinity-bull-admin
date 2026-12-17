"use client";

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FormMessage, NativeSelect, SubmitButton, useActionForm } from "@/components/form";
import { savePackageAction } from "./actions";

export type PackageValues = {
  id: string; name: string; description: string | null; value: string; status: string;
  eligibilityNotes: string | null; remarks: string | null;
};

export function PackageForm({ pkg }: { pkg?: PackageValues }) {
  const { state, pending, form } = useActionForm(savePackageAction);
  return (
    <form {...form} className="grid max-w-3xl gap-5">
      {pkg && <input type="hidden" name="id" value={pkg.id} />}
      <FormMessage state={state} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Package name" name="name" state={state} required>
          <Input id="name" name="name" defaultValue={pkg?.name} required />
        </Field>
        <Field label="Package value (USD)" name="value" state={state} required hint={pkg ? "Changing it affects new purchases only." : undefined}>
          <Input id="value" name="value" inputMode="decimal" defaultValue={pkg?.value} placeholder="0.00" required />
        </Field>
        <Field label="Description" name="description" state={state} className="sm:col-span-2">
          <Textarea id="description" name="description" defaultValue={pkg?.description ?? ""} rows={2} />
        </Field>
        <Field label="Status" name="status" state={state}>
          <NativeSelect id="status" name="status" defaultValue={pkg?.status ?? "ACTIVE"}>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </NativeSelect>
        </Field>
        <div />
        <Field label="Eligibility conditions" name="eligibilityNotes" state={state} hint="Notes for admins. Not enforced by the system in Phase 1." className="sm:col-span-2">
          <Textarea id="eligibilityNotes" name="eligibilityNotes" defaultValue={pkg?.eligibilityNotes ?? ""} rows={2} />
        </Field>
        <Field label="Remarks" name="remarks" state={state} className="sm:col-span-2">
          <Textarea id="remarks" name="remarks" defaultValue={pkg?.remarks ?? ""} rows={2} />
        </Field>
      </div>
      <div>
        <SubmitButton pending={pending}>{pkg ? "Save package" : "Create package"}</SubmitButton>
      </div>
    </form>
  );
}
