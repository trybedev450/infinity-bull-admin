"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FormMessage, NativeSelect, SubmitButton, useActionForm } from "@/components/form";
import { formatDate, parseDate, type PeriodUnit } from "@/lib/dates";
import { entryDates } from "@/lib/schedule";
import { saveTemplateAction } from "./actions";

export type TemplateValues = {
  id: string; level: number; name: string; entryAmount: string;
  startOffsetValue: number; startOffsetUnit: PeriodUnit; intervalValue: number; intervalUnit: PeriodUnit;
  totalEntries: number; status: string; eligibilityNotes: string | null; remarks: string | null;
};

function UnitSelect({ name, defaultValue, onChange }: { name: string; defaultValue: string; onChange: (v: PeriodUnit) => void }) {
  return (
    <NativeSelect name={name} defaultValue={defaultValue} className="w-32" onChange={(e) => onChange(e.target.value as PeriodUnit)}>
      <option value="DAYS">days</option>
      <option value="WEEKS">weeks</option>
      <option value="MONTHS">months</option>
    </NativeSelect>
  );
}

export function TemplateForm({ packageId, template, today }: { packageId: string; template?: TemplateValues; today: string }) {
  const { state, pending, form } = useActionForm(saveTemplateAction);
  const [rule, setRule] = useState({
    startOffsetValue: template?.startOffsetValue ?? 1,
    startOffsetUnit: template?.startOffsetUnit ?? ("MONTHS" as PeriodUnit),
    intervalValue: template?.intervalValue ?? 1,
    intervalUnit: template?.intervalUnit ?? ("MONTHS" as PeriodUnit),
    totalEntries: template?.totalEntries ?? 12,
  });
  const set = (patch: Partial<typeof rule>) => setRule((r) => ({ ...r, ...patch }));
  const valid = rule.startOffsetValue >= 0 && rule.intervalValue >= 1 && rule.totalEntries >= 1 && rule.totalEntries <= 10_000;
  const preview = valid ? entryDates(parseDate(today), rule) : [];

  return (
    <form {...form} className="grid max-w-3xl gap-5">
      <input type="hidden" name="packageId" value={packageId} />
      {template && <input type="hidden" name="id" value={template.id} />}
      <FormMessage state={state} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Schedule name" name="name" state={state} required>
          <Input id="name" name="name" defaultValue={template?.name} required />
        </Field>
        <Field label="Level" name="level" state={state} hint="Phase 1 generates Level 1 entries only.">
          <NativeSelect id="level" name="level" defaultValue={String(template?.level ?? 1)}>
            <option value="1">Level 1</option>
            <option value="2">Level 2</option>
            <option value="3">Level 3</option>
          </NativeSelect>
        </Field>
        <Field label="Entry amount (USD)" name="entryAmount" state={state} required>
          <Input id="entryAmount" name="entryAmount" inputMode="decimal" defaultValue={template?.entryAmount} placeholder="0.00" required />
        </Field>
        <Field label="Total number of entries" name="totalEntries" state={state} required>
          <Input id="totalEntries" name="totalEntries" type="number" min={1} defaultValue={rule.totalEntries} onChange={(e) => set({ totalEntries: Number(e.target.value) })} required />
        </Field>
        <Field label="First entry: after confirmation" name="startOffsetValue" state={state} required hint="Confirmation date + this period.">
          <div className="flex gap-2">
            <Input id="startOffsetValue" name="startOffsetValue" type="number" min={0} defaultValue={rule.startOffsetValue} onChange={(e) => set({ startOffsetValue: Number(e.target.value) })} required />
            <UnitSelect name="startOffsetUnit" defaultValue={rule.startOffsetUnit} onChange={(v) => set({ startOffsetUnit: v })} />
          </div>
        </Field>
        <Field label="Then every" name="intervalValue" state={state} required>
          <div className="flex gap-2">
            <Input id="intervalValue" name="intervalValue" type="number" min={1} defaultValue={rule.intervalValue} onChange={(e) => set({ intervalValue: Number(e.target.value) })} required />
            <UnitSelect name="intervalUnit" defaultValue={rule.intervalUnit} onChange={(v) => set({ intervalUnit: v })} />
          </div>
        </Field>
        <div className="rounded-lg border bg-muted/40 p-3 text-sm sm:col-span-2">
          <div className="mb-1 font-medium">Preview if confirmed today ({formatDate(parseDate(today))})</div>
          {preview.length === 0 ? (
            <span className="text-muted-foreground">Enter valid values to see the dates.</span>
          ) : (
            <span className="text-muted-foreground">
              {preview.slice(0, 4).map((d) => formatDate(d)).join(", ")}
              {preview.length > 5 && " … "}
              {preview.length > 4 && formatDate(preview.at(-1))}
              {" "}({preview.length} {preview.length === 1 ? "entry" : "entries"})
            </span>
          )}
        </div>
        <Field label="Status" name="status" state={state} hint="Only one active template per level.">
          <NativeSelect id="status" name="status" defaultValue={template?.status ?? "ACTIVE"}>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </NativeSelect>
        </Field>
        <div />
        <Field label="Eligibility conditions" name="eligibilityNotes" state={state} hint="Notes for admins. Not enforced by the system in Phase 1." className="sm:col-span-2">
          <Textarea id="eligibilityNotes" name="eligibilityNotes" defaultValue={template?.eligibilityNotes ?? ""} rows={2} />
        </Field>
        <Field label="Remarks" name="remarks" state={state} className="sm:col-span-2">
          <Textarea id="remarks" name="remarks" defaultValue={template?.remarks ?? ""} rows={2} />
        </Field>
      </div>
      <div className="flex gap-2">
        <SubmitButton pending={pending}>{template ? "Save template" : "Create template"}</SubmitButton>
        <Button variant="outline" asChild><Link href={`/packages/${packageId}`}>Cancel</Link></Button>
      </div>
    </form>
  );
}
