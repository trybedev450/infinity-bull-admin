"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FormMessage, NativeSelect, SubmitButton, useActionForm } from "@/components/form";
import { updateEntryAction } from "../actions";

export function EntryForm({ entry, today }: {
  entry: { id: string; state: string; paidDate: string | null; paymentRef: string | null; recordedAmount: string | null; scheduledAmount: string; remarks: string | null };
  today: string;
}) {
  const { state, pending, form } = useActionForm(updateEntryAction);
  const [status, setStatus] = useState(entry.state);
  const paid = status === "PAID";
  return (
    <form {...form} className="grid gap-4">
      <input type="hidden" name="id" value={entry.id} />
      <FormMessage state={state} />
      <Field label="Payment status" name="state" state={state}>
        <NativeSelect id="state" name="state" defaultValue={entry.state} onChange={(e) => setStatus(e.target.value)}>
          <option value="OPEN">Open (shown as Upcoming / Due / Overdue by date)</option>
          <option value="PAID">Paid</option>
          <option value="ON_HOLD">On Hold</option>
          <option value="CANCELLED">Cancelled</option>
        </NativeSelect>
      </Field>
      {paid && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Actual payment date" name="paidDate" state={state} required>
            <Input id="paidDate" name="paidDate" type="date" defaultValue={entry.paidDate ?? today} required />
          </Field>
          <Field label="Recorded amount (USD)" name="recordedAmount" state={state} hint={`Scheduled: ${entry.scheduledAmount}`}>
            <Input id="recordedAmount" name="recordedAmount" inputMode="decimal" defaultValue={entry.recordedAmount ?? entry.scheduledAmount} />
          </Field>
          <Field label="Payment reference" name="paymentRef" state={state} className="sm:col-span-2">
            <Input id="paymentRef" name="paymentRef" defaultValue={entry.paymentRef ?? ""} placeholder="e.g. transaction hash or receipt number" />
          </Field>
        </div>
      )}
      {!paid && entry.state === "PAID" && (
        <p className="rounded-md bg-amber-500/10 px-3 py-2 text-sm text-amber-700 dark:text-amber-400">
          This is a correction: the payment date, amount and reference will be cleared. The history below keeps them.
        </p>
      )}
      <Field label="Remarks" name="remarks" state={state}>
        <Textarea id="remarks" name="remarks" rows={2} defaultValue={entry.remarks ?? ""} />
      </Field>
      <div>
        <SubmitButton pending={pending}>Save</SubmitButton>
      </div>
    </form>
  );
}
