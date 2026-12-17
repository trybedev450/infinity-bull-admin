"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FormMessage, NativeSelect, SubmitButton, useActionForm } from "@/components/form";
import { purchaseStatusLabel } from "@/lib/labels";
import { changeStatusAction, updateDetailsAction } from "../actions";

type Status = keyof typeof purchaseStatusLabel;
type Effect = { toCancel: number; toHold: number; toRelease: number; paidKept: number; generates: number | null };

function describe(to: Status, e: Effect, hasDate: boolean): string[] {
  const lines: string[] = [];
  if (to === "CONFIRMED" && !hasDate) {
    lines.push(e.generates ? `${e.generates} Draft entries will be generated from the package's Level 1 template for you to review.` : "The package has no active Level 1 template, so no entries will be generated yet.");
  }
  if (e.toRelease) lines.push(`${e.toRelease} entries put On Hold by this purchase will return to Open.`);
  if (e.toHold) lines.push(`${e.toHold} Open entries will become On Hold.`);
  if (e.toCancel) lines.push(`${e.toCancel} unpaid entries will become Cancelled.`);
  if (e.paidKept && to !== "CONFIRMED") lines.push(`${e.paidKept} Paid entries stay Paid.`);
  if (to === "CANCELLED") lines.push("Cancelled is final: the purchase cannot be changed afterwards.");
  if (!lines.length) lines.push("No schedule entries change.");
  return lines;
}

export function StatusPanel({ id, status, hasDate, effects, today }: {
  id: string;
  status: Status;
  hasDate: boolean;
  effects: Partial<Record<Status, Effect>>;
  today: string;
}) {
  const { state, pending, form } = useActionForm(changeStatusAction);
  const options = Object.keys(effects) as Status[];
  const [to, setTo] = useState<Status | "">("");
  if (!options.length) return <p className="text-sm text-muted-foreground">This purchase is {purchaseStatusLabel[status]}; no further status changes are possible.</p>;
  const effect = to ? effects[to] : undefined;
  return (
    <form {...form} className="grid gap-3">
      <input type="hidden" name="id" value={id} />
      <FormMessage state={state} />
      <Field label="Change status to" name="status" state={state}>
        <NativeSelect id="status" name="status" defaultValue="" onChange={(e) => setTo(e.target.value as Status)} required>
          <option value="">Choose…</option>
          {options.map((s) => <option key={s} value={s}>{purchaseStatusLabel[s]}</option>)}
        </NativeSelect>
      </Field>
      {to === "CONFIRMED" && !hasDate && (
        <Field label="Confirmation date" name="confirmationDate" state={state} required>
          <Input id="confirmationDate" name="confirmationDate" type="date" defaultValue={today} required />
        </Field>
      )}
      {to && effect && (
        <div className="rounded-lg border bg-muted/40 p-3 text-sm">
          <div className="mb-1 font-medium">What will change</div>
          <ul className="list-disc space-y-0.5 pl-5 text-muted-foreground">
            {describe(to, effect, hasDate).map((l) => <li key={l}>{l}</li>)}
          </ul>
        </div>
      )}
      <Field label="Remarks" name="remarks" state={state}>
        <Textarea id="remarks" name="remarks" rows={2} placeholder="Reason for the change (optional)" />
      </Field>
      <div>
        <SubmitButton pending={pending} variant={to === "CANCELLED" ? "destructive" : "default"}>Apply change</SubmitButton>
      </div>
    </form>
  );
}

export function DetailsForm({ id, packageValue, confirmationDate, remarks, canEditDate }: {
  id: string;
  packageValue: string;
  confirmationDate: string | null;
  remarks: string | null;
  canEditDate: boolean;
}) {
  const { state, pending, form } = useActionForm(updateDetailsAction);
  return (
    <form {...form} className="grid gap-3">
      <input type="hidden" name="id" value={id} />
      <FormMessage state={state} />
      <Field label="Package value (USD)" name="packageValue" state={state} required>
        <Input id="packageValue" name="packageValue" inputMode="decimal" defaultValue={packageValue} required />
      </Field>
      {canEditDate && confirmationDate && (
        <Field label="Confirmation date" name="confirmationDate" state={state} hint="Correcting it here does not move existing entries.">
          <Input id="confirmationDate" name="confirmationDate" type="date" defaultValue={confirmationDate} />
        </Field>
      )}
      <Field label="Remarks" name="remarks" state={state}>
        <Textarea id="remarks" name="remarks" rows={2} defaultValue={remarks ?? ""} />
      </Field>
      <div>
        <SubmitButton pending={pending} variant="outline">Save details</SubmitButton>
      </div>
    </form>
  );
}
