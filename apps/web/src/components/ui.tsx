"use client";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { startTransition, useActionState, useEffect, useId, useRef, useState, useSyncExternalStore, useTransition, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from "react";
import { showMoment } from "@/lib/dates";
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

const SAY = "landfall:say";
/** Shows a short message at the foot of the page. */
export const say = (text: string) => dispatchEvent(new CustomEvent(SAY, { detail: text }));
export function Toast() {
  const [text, setText] = useState(""), [on, setOn] = useState(false), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    const hear = (e: Event) => { setText((e as CustomEvent<string>).detail); setOn(true); clearTimeout(timer.current); timer.current = setTimeout(() => setOn(false), 5000); };
    addEventListener(SAY, hear);
    return () => { removeEventListener(SAY, hear); clearTimeout(timer.current); };
  }, []);
  return <div className={`toast${on ? " on" : ""}`} role="status" aria-live="polite">{text}</div>;
}

/** For buttons that change something: waits, then says what happened. */
export function useAct() {
  const [pending, start] = useTransition();
  const act = (work: () => Promise<{ error?: string }>, ok = "", then?: (failed: boolean) => void) => start(async () => {
    let r: { error?: string };
    try { r = await work(); } catch (e) { unstable_rethrow(e); r = { error: "We could not reach the server. Nothing was saved." }; }
    if (r.error || ok) say(r.error ?? ok);
    then?.(Boolean(r.error));
  });
  return { pending, act };
}

type FieldProps = { label: string; hint?: ReactNode; error?: string; end?: ReactNode } & InputHTMLAttributes<HTMLInputElement>;
export function Field({ label, hint, error, end, ...input }: FieldProps) {
  const id = useId();
  return (
    <div className="fld">
      <span><label htmlFor={id}>{label}</label>{end}</span>
      <input id={id} aria-invalid={error ? true : undefined} aria-describedby={error || hint ? `${id}-h` : undefined} {...input} />
      {(error || hint) && <small id={`${id}-h`} className={error ? "err" : undefined}>{error ?? hint}</small>}
    </div>
  );
}

export function Password({ label = "Password", hint, error, fresh }: { label?: string; hint?: string; error?: string; fresh?: boolean }) {
  const [shown, setShown] = useState(false);
  return (
    <Field label={label} hint={hint} error={error} name="password" type={shown ? "text" : "password"} autoComplete={fresh ? "new-password" : "current-password"} required
      end={<button type="button" className="mini" aria-pressed={shown} onClick={() => setShown(!shown)}>{shown ? "Hide" : "Show"}<span className="skip"> password</span></button>} />
  );
}

export function Select({ label, options, hint, ...rest }: { label: string; options: Record<string, string>; hint?: string } & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return (
    <div className="fld"><span><label htmlFor={id}>{label}</label></span>
      <select id={id} aria-describedby={hint ? `${id}-h` : undefined} {...rest}>{Object.entries(options).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
      {hint && <small id={`${id}-h`}>{hint}</small>}
    </div>
  );
}

export function Submit({ children, pending, busy = "Saving…", alt, small }: { children: ReactNode; pending: boolean; busy?: string; alt?: boolean; small?: boolean }) {
  return <button className={`btn${alt ? " alt" : ""}${small ? " s" : ""}`} disabled={pending}>{pending ? busy : children}</button>;
}

/** The one place a form reports back. Screen readers hear it as it appears. */
export function Say({ state }: { state: FormState }) {
  return (
    <div role="status" aria-live="polite" className="plain">
      {state.error && <p className="told bad">{state.error}</p>}
      {state.ok && !state.error && <p className="told ok">{state.ok}</p>}
    </div>
  );
}

const never = () => () => {};
/** A moment in the reader's own time zone. The server does not know it, so it first sends UTC. */
export function When({ at }: { at: string }) {
  return <time dateTime={at}>{useSyncExternalStore(never, () => showMoment(at), () => `${showMoment(at, "UTC")} UTC`)}</time>;
}

/** A slider with its value, drawn so the filled part shows how far along it is. */
export function Dial({ label, hint, value, min, max, step = 1, shown, onChange, onDone, disabled }: { label: string; hint?: string; value: number; min: number; max: number; step?: number; shown?: string; onChange: (v: number) => void; onDone?: () => void; disabled?: boolean }) {
  const id = useId();
  return (
    <div className="dial">
      <div><label htmlFor={id}>{label}</label><output htmlFor={id}>{shown ?? value}</output></div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} disabled={disabled} aria-valuetext={shown} aria-describedby={hint ? `${id}-h` : undefined} style={{ "--v": `${(value - min) / (max - min || 1) * 100}%` } as React.CSSProperties}
        onChange={e => onChange(Number(e.target.value))} onPointerUp={onDone} onKeyUp={onDone} onBlur={onDone} />
      {hint && <span className="small" id={`${id}-h`}>{hint}</span>}
    </div>
  );
}

export const Logo = ({ href = "/" }: { href?: string }) => <Link className="logo" href={href}>Landfall</Link>;
