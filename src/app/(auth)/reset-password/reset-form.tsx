"use client";

import { Input } from "@/components/ui/input";
import { Field, FormMessage, SubmitButton, useActionForm } from "@/components/form";
import { resetPassword } from "../actions";

export function ResetForm({ token }: { token: string }) {
  const { state, pending, form } = useActionForm(resetPassword);
  return (
    <form {...form} className="grid gap-4">
      <input type="hidden" name="token" value={token} />
      <FormMessage state={state} />
      <Field label="New password" name="password" hint="At least 10 characters.">
        <Input id="password" name="password" type="password" autoComplete="new-password" required />
      </Field>
      <Field label="Confirm new password" name="confirm">
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required />
      </Field>
      <SubmitButton pending={pending} className="w-full">Set new password</SubmitButton>
    </form>
  );
}
