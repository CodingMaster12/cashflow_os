"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import type { FormState } from "@/lib/form-state";
import { text } from "@/lib/forms";
import { nextPath } from "@/lib/next-path";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BUSY = "Too many tries. Wait a minute, then try again.";
const explain = (e: { status?: number; code?: string }): string =>
  e.status === 429 ? BUSY
    : e.code === "weak_password" ? "Pick a longer password: at least 10 characters."
      : "Sign-in is not responding. Try again in a minute.";
const wrongCode = (e: { status?: number; code?: string }): string =>
  e.status === 400 || e.status === 403 ? "That code is wrong or has expired. Check the newest email, or send a new code." : explain(e);

const passwordProblem = (p: string) => (p.length < 10 ? "Use at least 10 characters." : p.length > 128 ? "Use 128 characters or fewer." : undefined);
/** People paste codes with spaces in them. */
const code = (f: FormData) => text(f, "code").replace(/[\s-]/g, "");
const codeProblem = (c: string) => (/^\d{6}$/.test(c) ? undefined : "Enter the 6 digits from the email.");

export async function signUp(_: FormState, f: FormData): Promise<FormState> {
  const email = text(f, "email"), password = String(f.get("password") ?? ""), name = text(f, "name").slice(0, 80);
  const fields: Record<string, string> = {};
  if (!name) fields.name = "Enter your name.";
  if (!EMAIL.test(email)) fields.email = "Enter an email address, like you@example.com.";
  const bad = passwordProblem(password);
  if (bad) fields.password = bad;
  if (Object.keys(fields).length) return { fields };
  const { error } = await auth().signUp.email({ email, password, name });
  // An address that already has an account gets the same answer, so nobody can test who uses this.
  if (error && error.code !== "user_already_exists") return { error: explain(error) };
  return { sent: email };
}

export async function resend(_: FormState, f: FormData): Promise<FormState> {
  const { error } = await auth().emailOtp.sendVerificationOtp({ email: text(f, "email"), type: "email-verification" });
  return error ? { error: explain(error) } : { ok: "Sent again. It can take a minute to arrive." };
}

export async function confirmEmail(_: FormState, f: FormData): Promise<FormState> {
  const otp = code(f), bad = codeProblem(otp);
  if (bad) return { fields: { code: bad } };
  const { data, error } = await auth().emailOtp.verifyEmail({ email: text(f, "email"), otp });
  if (error) return { error: wrongCode(error) };
  const next = nextPath(f.get("next"));
  redirect(data?.token ? next : `/login?next=${encodeURIComponent(next)}`);
}

export async function logIn(_: FormState, f: FormData): Promise<FormState> {
  const email = text(f, "email"), password = String(f.get("password") ?? "");
  if (!EMAIL.test(email) || !password) return { error: "Enter your email and password." };
  const { error } = await auth().signIn.email({ email, password });
  if (error?.code === "email_not_confirmed") {
    await auth().emailOtp.sendVerificationOtp({ email, type: "email-verification" });
    return { sent: email };
  }
  if (error) return { error: error.code === "invalid_credentials" ? "That email and password do not match." : explain(error) };
  redirect(nextPath(f.get("next")));
}

export async function forgot(_: FormState, f: FormData): Promise<FormState> {
  const email = text(f, "email");
  if (!EMAIL.test(email)) return { fields: { email: "Enter an email address, like you@example.com." } };
  const { error } = await auth().emailOtp.sendVerificationOtp({ email, type: "forget-password" });
  return error ? { error: explain(error) } : { sent: email };
}

/** The service signs out every device when a password is reset, so this one then signs in again. */
export async function resetPassword(_: FormState, f: FormData): Promise<FormState> {
  const email = text(f, "email"), password = String(f.get("password") ?? ""), otp = code(f), fields: Record<string, string> = {};
  const badCode = codeProblem(otp), badPassword = passwordProblem(password);
  if (badCode) fields.code = badCode;
  if (badPassword) fields.password = badPassword;
  if (Object.keys(fields).length) return { fields };
  const { error } = await auth().emailOtp.resetPassword({ email, otp, password });
  if (error) return { error: error.code === "weak_password" ? explain(error) : wrongCode(error) };
  const again = await auth().signIn.email({ email, password });
  redirect(again.error ? "/login" : "/app");
}

export async function logOut() {
  await auth().signOut();
  const jar = await cookies();
  // If the service could not be reached, this browser is still logged out.
  for (const { name } of jar.getAll()) if (name === "workspace" || name.startsWith("__Secure-neon-auth")) jar.set(name, "", { path: "/", maxAge: 0, secure: name !== "workspace", httpOnly: true });
  redirect("/login");
}
