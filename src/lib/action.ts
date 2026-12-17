import { z } from "zod";

/** What every server action returns to its form. */
export type ActionState = {
  ok?: boolean;
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string[] | undefined>;
};

export const initialState: ActionState = {};

/** Validation error result from a failed zod parse. */
export function invalid(error: z.ZodError): ActionState {
  return { error: "Please correct the highlighted fields.", fieldErrors: z.flattenError(error).fieldErrors as ActionState["fieldErrors"] };
}

/** Thrown inside actions for a rule violation the admin should read. */
export class UserError extends Error {}

/** Turns a thrown UserError into a form message; rethrows anything else (including redirects). */
export function caught(e: unknown): ActionState {
  if (e instanceof UserError) return { error: e.message };
  throw e;
}

/** FormData → plain object of strings (empty strings become undefined). */
export function formObject(formData: FormData): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {};
  for (const [k, v] of formData.entries()) {
    if (typeof v === "string") out[k] = v.trim() === "" ? undefined : v.trim();
  }
  return out;
}
