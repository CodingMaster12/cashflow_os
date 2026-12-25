"use client";
import Link from "next/link";
import { startTransition, useActionState, useId, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from "react";
import type { FormState } from "@/lib/form-state";

/** Runs a server action without wiping what the person typed when something needs fixing. */
export function useForm(action: (s: FormState, f: FormData) => Promise<FormState>) {
  const [state, send, pending] = useActionState(action, {});
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => send(data));
  };
  return { state, pending, send, form: { action: send, onSubmit, noValidate: true } };
}

type FieldProps = { label: string; hint?: ReactNode; error?: string; money?: boolean | "big"; end?: ReactNode } & InputHTMLAttributes<HTMLInputElement>;
export function Field({ label, hint, error, money, end, ...input }: FieldProps) {
  const id = useId();
  const box = <input id={id} aria-invalid={error ? true : undefined} aria-describedby={error || hint ? `${id}-h` : undefined} {...(money ? { inputMode: "decimal" as const, autoComplete: "off" } : {})} {...input} />;
  return (
    <div className="field">
      <span><label htmlFor={id}>{label}</label>{end}</span>
      {money ? <div className={money === "big" ? "money big" : "money"}>{box}</div> : box}
      {(error || hint) && <small id={`${id}-h`} className={error ? "err" : undefined}>{error ?? hint}</small>}
    </div>
  );
}

export function Password({ label = "Password", hint, error, fresh }: { label?: string; hint?: string; error?: string; fresh?: boolean }) {
  const [shown, setShown] = useState(false);
  return (
    <Field label={label} hint={hint} error={error} name="password" type={shown ? "text" : "password"} autoComplete={fresh ? "new-password" : "current-password"} required
      end={<button type="button" className="underline underline-offset-2 cursor-pointer" aria-pressed={shown} onClick={() => setShown(!shown)}>{shown ? "Hide" : "Show"}<span className="sr-only"> password</span></button>} />
  );
}

export function Select({ label, options, hint, ...rest }: { label: string; options: Record<string, string>; hint?: string } & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return (
    <div className="field"><label htmlFor={id}>{label}</label>
      <select id={id} aria-describedby={hint ? `${id}-h` : undefined} {...rest}>{Object.entries(options).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
      {hint && <small id={`${id}-h`}>{hint}</small>}
    </div>
  );
}

export function Submit({ children, pending, busy = "Saving…", line, small }: { children: ReactNode; pending: boolean; busy?: string; line?: boolean; small?: boolean }) {
  return <button className={`btn${line ? " line" : ""}${small ? " sm" : ""}`} disabled={pending}>{pending ? busy : children}</button>;
}

/** The one place a form reports back. Screen readers hear it as it appears. */
export function Say({ state }: { state: FormState }) {
  return (
    <div role="status" aria-live="polite" className="contents">
      {state.error && <p className="note bad">{state.error}</p>}
      {state.ok && !state.error && <p className="note ok">{state.ok}</p>}
    </div>
  );
}

export function Mark({ href = "/" }: { href?: string }) {
  return <Link className="mark no-underline" href={href}><span className="vial" aria-hidden="true"><i /></span>CashFlow OS</Link>;
}
