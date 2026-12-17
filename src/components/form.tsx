"use client";

import { startTransition, useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { type ActionState, initialState } from "@/lib/action";

/**
 * Binds a form to a server action WITHOUT React's automatic reset after submit, so a
 * failed save keeps what the admin typed. Spread `form` onto the <form> element and pass `pending` to SubmitButton.
 */
export function useActionForm(action: (state: ActionState, formData: FormData) => Promise<ActionState>) {
  const [state, formAction, pending] = useActionState(action, initialState);
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    startTransition(() => formAction(fd));
  };
  return { state, pending, form: { onSubmit } };
}

export function SubmitButton({ children, className, variant, name, value, pending: pendingProp }: {
  children: React.ReactNode;
  className?: string;
  variant?: React.ComponentProps<typeof Button>["variant"];
  name?: string;
  value?: string;
  pending?: boolean;
}) {
  const status = useFormStatus();
  const pending = pendingProp || status.pending;
  return (
    <Button type="submit" disabled={pending} className={className} variant={variant} name={name} value={value}>
      {pending ? "Saving…" : children}
    </Button>
  );
}

export function Field({ label, name, state, hint, required, children, className }: {
  label: string;
  name: string;
  state?: ActionState;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  const errors = state?.fieldErrors?.[name];
  return (
    <div className={cn("grid gap-1.5", className)}>
      <Label htmlFor={name}>
        {label}
        {required && <span className="text-destructive">*</span>}
      </Label>
      {children}
      {hint && !errors && <p className="text-xs text-muted-foreground">{hint}</p>}
      {errors?.map((e) => (
        <p key={e} className="text-xs text-destructive">{e}</p>
      ))}
    </div>
  );
}

export function FormMessage({ state }: { state: ActionState }) {
  if (state.error) return <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{state.error}</p>;
  if (state.message) return <p className="rounded-md bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-400">{state.message}</p>;
  return null;
}

/** Styled native <select>: works with FormData and server actions without extra wiring. */
export function NativeSelect({ className, ...props }: React.ComponentProps<"select">) {
  return (
    <select
      className={cn(
        "h-8 w-full rounded-lg border border-input bg-transparent px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30",
        className,
      )}
      {...props}
    />
  );
}
