"use client";

import Link from "next/link";
import { Input } from "@/components/ui/input";
import { Field, FormMessage, SubmitButton, useActionForm } from "@/components/form";
import { signIn } from "../actions";

export function LoginForm({ notice }: { notice?: string }) {
  const { state, pending, form } = useActionForm(signIn);
  return (
    <form {...form} className="grid gap-4">
      {notice && !state.error && <p className="rounded-md bg-muted px-3 py-2 text-sm">{notice}</p>}
      <FormMessage state={state} />
      <Field label="Email" name="email">
        <Input id="email" name="email" type="email" autoComplete="email" required autoFocus />
      </Field>
      <Field label="Password" name="password">
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
      </Field>
      <SubmitButton pending={pending} className="w-full">Sign in</SubmitButton>
      <Link href="/forgot-password" className="text-center text-sm text-muted-foreground hover:text-foreground">
        Forgot password?
      </Link>
    </form>
  );
}
