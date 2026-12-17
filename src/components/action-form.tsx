"use client";

import { useActionState } from "react";
import { FormMessage } from "@/components/form";
import { type ActionState, initialState } from "@/lib/action";
import { cn } from "@/lib/utils";

/**
 * A small button-style form bound to a server action that shows the action's message.
 * For forms where admins type data, use useActionForm instead (it keeps input on errors).
 */
export function ActionForm({ action, children, className }: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  children: React.ReactNode;
  className?: string;
}) {
  const [state, formAction] = useActionState(action, initialState);
  return (
    <form action={formAction} className={cn("grid gap-3", className)}>
      <FormMessage state={state} />
      {children}
    </form>
  );
}
