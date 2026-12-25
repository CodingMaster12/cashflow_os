"use client";
import Link from "next/link";
import { confirmLink, forgot, logIn, resend, setPassword, signUp } from "@/app/actions/auth";
import { Field, Password, Say, Submit, useForm } from "./ui";

const to = (path: string, next: string) => (next === "/app/overview" ? path : `${path}?next=${encodeURIComponent(next)}`);

function CheckInbox({ email, next }: { email: string; next: string }) {
  const { state, pending, form } = useForm(resend);
  return (
    <>
      <h1>Check your email</h1>
      <p>We sent a link to <b className="break-all">{email}</b>. Open it to finish signing up. It works for an hour.</p>
      <form {...form} className="contents">
        <input type="hidden" name="email" value={email} /><input type="hidden" name="next" value={next} />
        <Say state={state} />
        <Submit pending={pending} busy="Sending…" line>Send it again</Submit>
      </form>
      <p className="hint">Nothing there? Look in spam. If you already have an account, <Link href={to("/login", next)}>log in</Link> instead.</p>
    </>
  );
}

export function SignUp({ next }: { next: string }) {
  const { state, pending, form } = useForm(signUp);
  if (state.sent) return <CheckInbox email={state.sent} next={next} />;
  return (
    <>
      <h1>{next.startsWith("/invite") ? "Make an account to join" : "Start with an account"}</h1>
      <form {...form} className="grid gap-4">
        <input type="hidden" name="next" value={next} />
        <Field label="Your name" name="name" autoComplete="name" maxLength={80} error={state.fields?.name} hint="Shown to your team and in the audit log." />
        <Field label="Email" name="email" type="email" autoComplete="email" error={state.fields?.email} hint={next.startsWith("/invite") ? "Use the address your invite was sent to." : undefined} />
        <Password fresh hint="At least 10 characters." error={state.fields?.password} />
        <Say state={state} />
        <Submit pending={pending} busy="Creating…">Create account</Submit>
      </form>
      <p>Have an account? <Link href={to("/login", next)}>Log in</Link></p>
    </>
  );
}

export function LogIn({ next }: { next: string }) {
  const { state, pending, form } = useForm(logIn);
  if (state.sent) return <CheckInbox email={state.sent} next={next} />;
  return (
    <>
      <h1>Log in</h1>
      <form {...form} className="grid gap-4">
        <input type="hidden" name="next" value={next} />
        <Field label="Email" name="email" type="email" autoComplete="email" />
        <Password />
        <Say state={state} />
        <Submit pending={pending} busy="Logging in…">Log in</Submit>
      </form>
      <p className="flex flex-wrap justify-between gap-x-6 gap-y-2"><Link href="/forgot">Forgot your password?</Link><Link href={to("/signup", next)}>Create an account</Link></p>
    </>
  );
}

export function Forgot() {
  const { state, pending, form } = useForm(forgot);
  if (state.sent) return <><h1>Check your email</h1><p>If <b className="break-all">{state.sent}</b> has an account, a reset link is on its way. It works for an hour.</p><p><Link href="/login">Back to log in</Link></p></>;
  return (
    <>
      <h1>Reset your password</h1>
      <form {...form} className="grid gap-4">
        <Field label="Email" name="email" type="email" autoComplete="email" error={state.fields?.email} />
        <Say state={state} />
        <Submit pending={pending} busy="Sending…">Email me a link</Submit>
      </form>
      <p><Link href="/login">Back to log in</Link></p>
    </>
  );
}

/** A button, not an automatic redirect: mail scanners open links, and each link only works once. */
export function Confirm({ token, type, next }: { token: string; type: string; next: string }) {
  const { state, pending, form } = useForm(confirmLink), reset = type === "recovery";
  if (state.error) return <><h1>That link is used up</h1><p>{state.error}</p><Link className="btn" href={reset ? "/forgot" : "/login"}>{reset ? "Get a new link" : "Log in to get a new link"}</Link></>;
  return (
    <>
      <h1>{reset ? "Set a new password" : "One more click"}</h1>
      <p>{reset ? "Continue to choose a new password." : "Confirm this is your email address and you are in."}</p>
      <form {...form} className="contents">
        <input type="hidden" name="token_hash" value={token} /><input type="hidden" name="type" value={type} /><input type="hidden" name="next" value={next} />
        <Submit pending={pending} busy="Checking…">{reset ? "Continue" : "Confirm email"}</Submit>
      </form>
    </>
  );
}

export function NewPassword() {
  const { state, pending, form } = useForm(setPassword);
  return (
    <>
      <h1>Choose a new password</h1>
      <form {...form} className="grid gap-4">
        <Password label="New password" fresh hint="At least 10 characters. Your other devices will be logged out." error={state.fields?.password} />
        <Say state={state} />
        <Submit pending={pending}>Save password</Submit>
      </form>
    </>
  );
}
