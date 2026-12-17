"use client";

import { Input } from "@/components/ui/input";
import { Field, FormMessage, SubmitButton, useActionForm } from "@/components/form";
import { addAdmin } from "./actions";

export function AddAdminForm() {
  const { state, pending, form } = useActionForm(addAdmin);
  return (
    // Changing the wrapper's key after a successful add clears the fields.
    <div key={state.ok ? state.message : "form"}>
    <form {...form} className="grid gap-4">
      <FormMessage state={state} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Name" name="name" state={state} required>
          <Input id="name" name="name" required />
        </Field>
        <Field label="Email" name="email" state={state} required>
          <Input id="email" name="email" type="email" required />
        </Field>
        <Field label="Initial password" name="password" state={state} required hint="At least 10 characters.">
          <Input id="password" name="password" type="password" autoComplete="new-password" required />
        </Field>
      </div>
      <div>
        <SubmitButton pending={pending}>Add admin</SubmitButton>
      </div>
    </form>
    </div>
  );
}
