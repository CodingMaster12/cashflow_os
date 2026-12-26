"use client";
import Link from "next/link";
import { confirmEmail, forgot, logIn, resend, resetPassword, signUp } from "@/app/actions/auth";
import { Field, Password, Say, Submit, useForm } from "./ui";

const to = (path: string, next: string) => (next === "/app" ? path : `${path}?next=${encodeURIComponent(next)}`);

const Code = ({ error }: { error?: string }) => <Field label="6-digit code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={12} autoFocus error={error} />;

function CheckInbox({ email, next }: { email: string; next: string }) {
  const { state, pending, form } = useForm(confirmEmail), again = useForm(resend);
  return (
    <>
      <h1 className="h">Check your email</h1>
      <p>We sent a code to <b className="long">{email}</b>. It works for 5 minutes.</p>
      <form {...form} className="form">
        <input type="hidden" name="email" value={email} /><input type="hidden" name="next" value={next} />
        <Code error={state.fields?.code} />
        <Say state={state} />
        <Submit pending={pending} busy="Checking…">Confirm email</Submit>
      </form>
      <form {...again.form} className="plain">
        <input type="hidden" name="email" value={email} />
        <Say state={again.state} />
        <Submit pending={again.pending} busy="Sending…" alt>Send a new code</Submit>
      </form>
      <p className="small">Nothing there? Look in spam. If you already have an account, <Link href={to("/login", next)}>log in</Link> instead.</p>
    </>
  );
}

export function SignUp({ next }: { next: string }) {
  const { state, pending, form } = useForm(signUp);
  if (state.sent) return <CheckInbox email={state.sent} next={next} />;
  return (
    <>
      <h1 className="h">{next.startsWith("/invite") ? "Make an account to join" : "Start with an account"}</h1>
      <form {...form} className="form">
        <input type="hidden" name="next" value={next} />
        <Field label="Your name" name="name" autoComplete="name" maxLength={80} error={state.fields?.name} hint="Shown to your team and in the history." />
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
      <h1 className="h">Log in</h1>
      <form {...form} className="form">
        <input type="hidden" name="next" value={next} />
        <Field label="Email" name="email" type="email" autoComplete="email" />
        <Password />
        <Say state={state} />
        <Submit pending={pending} busy="Logging in…">Log in</Submit>
      </form>
      <p className="row apart"><Link href="/forgot">Forgot your password?</Link><Link href={to("/signup", next)}>Create an account</Link></p>
    </>
  );
}

export function Forgot() {
  const { state, pending, form } = useForm(forgot);
  if (state.sent) return <NewPassword email={state.sent} />;
  return (
    <>
      <h1 className="h">Reset your password</h1>
      <form {...form} className="form">
        <Field label="Email" name="email" type="email" autoComplete="email" error={state.fields?.email} />
        <Say state={state} />
        <Submit pending={pending} busy="Sending…">Email me a code</Submit>
      </form>
      <p><Link href="/login">Back to log in</Link></p>
    </>
  );
}

function NewPassword({ email }: { email: string }) {
  const { state, pending, form } = useForm(resetPassword), again = useForm(forgot);
  return (
    <>
      <h1 className="h">Choose a new password</h1>
      <p>If <b className="long">{email}</b> has an account, a code is on its way. It works for 5 minutes.</p>
      <form {...form} className="form">
        <input type="hidden" name="email" value={email} />
        <Code error={state.fields?.code} />
        <Password label="New password" fresh hint="At least 10 characters. Your other devices will be logged out." error={state.fields?.password} />
        <Say state={state} />
        <Submit pending={pending}>Save password</Submit>
      </form>
      <form {...again.form} className="plain">
        <input type="hidden" name="email" value={email} />
        <Say state={again.state.sent ? { ok: "Sent again. It can take a minute to arrive." } : again.state} />
        <Submit pending={again.pending} busy="Sending…" alt>Send a new code</Submit>
      </form>
      <p><Link href="/login">Back to log in</Link></p>
    </>
  );
}
