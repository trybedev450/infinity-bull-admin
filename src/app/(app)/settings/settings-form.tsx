"use client";

import { Input } from "@/components/ui/input";
import { Field, FormMessage, SubmitButton, useActionForm } from "@/components/form";
import { saveSettings } from "./actions";

export function SettingsForm({ graceDays, sessionTimeoutMinutes }: { graceDays: number; sessionTimeoutMinutes: number }) {
  const { state, pending, form } = useActionForm(saveSettings);
  return (
    <form {...form} className="grid max-w-xl gap-5">
      <FormMessage state={state} />
      <Field label="Grace period (days)" name="graceDays" state={state} hint="An unpaid entry shows as Due from its scheduled date until this many days after it, then Overdue.">
        <Input id="graceDays" name="graceDays" type="number" min={0} max={365} defaultValue={graceDays} className="w-32" />
      </Field>
      <Field label="Session timeout (minutes idle)" name="sessionTimeoutMinutes" state={state} hint="Admins are signed out after this long without activity.">
        <Input id="sessionTimeoutMinutes" name="sessionTimeoutMinutes" type="number" min={5} max={1440} defaultValue={sessionTimeoutMinutes} className="w-32" />
      </Field>
      <div>
        <SubmitButton pending={pending}>Save settings</SubmitButton>
      </div>
    </form>
  );
}
