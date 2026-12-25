import { ApiError } from "./api";
export type { FormState } from "./form-state";
import type { FormState } from "./form-state";

export const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

/** Turns an API refusal into something a form can show. Everything else keeps travelling up. */
export function failed(e: unknown): FormState {
  if (e instanceof ApiError) return { error: e.message, fields: e.fields };
  throw e;
}
