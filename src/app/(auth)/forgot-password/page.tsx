"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Field, FormMessage, SubmitButton, useActionForm } from "@/components/form";
import { requestReset } from "../actions";

export default function ForgotPasswordPage() {
  const { state, pending, form } = useActionForm(requestReset);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Reset password</CardTitle>
      </CardHeader>
      <CardContent>
        <form {...form} className="grid gap-4">
          <FormMessage state={state} />
          <Field label="Email" name="email">
            <Input id="email" name="email" type="email" required autoFocus />
          </Field>
          <SubmitButton pending={pending} className="w-full">Send reset link</SubmitButton>
          <Link href="/login" className="text-center text-sm text-muted-foreground hover:text-foreground">Back to sign in</Link>
        </form>
      </CardContent>
    </Card>
  );
}
