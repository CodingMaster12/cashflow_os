"use server";
import { redirect } from "next/navigation";
import { supabase } from "@/lib/auth";
import { cookies } from "next/headers";
import type { FormState } from "@/lib/form-state";
import { text } from "@/lib/forms";
import { nextPath } from "@/lib/next-path";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BUSY = "Too many tries. Wait a minute, then try again.";
const explain = (e: { status?: number; code?: string }): string =>
  e.status === 429 ? BUSY
    : e.code === "weak_password" ? "Pick a longer password: at least 10 characters."
      : e.code === "same_password" ? "That is already your password. Pick a different one."
        : "Sign-in is not responding. Try again in a minute.";

function passwordProblem(p: string) {
  if (p.length < 10) return "Use at least 10 characters.";
  if (new TextEncoder().encode(p).length > 72) return "Use 72 characters or fewer.";
}

export async function signUp(_: FormState, f: FormData): Promise<FormState> {
  const email = text(f, "email"), password = String(f.get("password") ?? ""), name = text(f, "name").slice(0, 80);
  const fields: Record<string, string> = {};
  if (!name) fields.name = "Enter your name.";
  if (!EMAIL.test(email)) fields.email = "Enter an email address, like you@company.ca.";
  const bad = passwordProblem(password);
  if (bad) fields.password = bad;
  if (Object.keys(fields).length) return { fields };
  const { error } = await (await supabase()).auth.signUp({ email, password, options: { data: { name }, emailRedirectTo: process.env.SITE_URL + nextPath(f.get("next")) } });
  // An address that already has an account gets the same answer, so nobody can test who uses this.
  if (error && error.code !== "user_already_exists") return { error: explain(error) };
  return { sent: email };
}

export async function resend(_: FormState, f: FormData): Promise<FormState> {
  const email = text(f, "email");
  const { error } = await (await supabase()).auth.resend({ type: "signup", email, options: { emailRedirectTo: process.env.SITE_URL + nextPath(f.get("next")) } });
  return error?.status === 429 ? { sent: email, error: BUSY } : { sent: email, ok: "Sent again. It can take a minute to arrive." };
}

export async function logIn(_: FormState, f: FormData): Promise<FormState> {
  const email = text(f, "email"), password = String(f.get("password") ?? "");
  if (!EMAIL.test(email) || !password) return { error: "Enter your email and password." };
  const { error } = await (await supabase()).auth.signInWithPassword({ email, password });
  if (error?.code === "email_not_confirmed") return { sent: email };
  if (error) return { error: error.code === "invalid_credentials" ? "That email and password do not match." : explain(error) };
  redirect(nextPath(f.get("next")));
}

export async function forgot(_: FormState, f: FormData): Promise<FormState> {
  const email = text(f, "email");
  if (!EMAIL.test(email)) return { fields: { email: "Enter an email address, like you@company.ca." } };
  const { error } = await (await supabase()).auth.resetPasswordForEmail(email);
  if (error && error.status !== 429) return { error: explain(error) };
  return { sent: email };
}

export async function confirmLink(_: FormState, f: FormData): Promise<FormState> {
  const type = text(f, "type") === "recovery" ? "recovery" : "email";
  const { error } = await (await supabase()).auth.verifyOtp({ type, token_hash: text(f, "token_hash") });
  if (error) return { error: "This link has expired or was already used." };
  redirect(type === "recovery" ? "/reset-password" : nextPath(f.get("next"), process.env.SITE_URL));
}

export async function setPassword(_: FormState, f: FormData): Promise<FormState> {
  const password = String(f.get("password") ?? ""), bad = passwordProblem(password);
  if (bad) return { fields: { password: bad } };
  const auth = (await supabase()).auth, { error } = await auth.updateUser({ password });
  if (error) return { error: explain(error) };
  await auth.signOut({ scope: "others" }); // Anyone else who was signed in as you is now out.
  redirect("/app/overview");
}

export async function logOut() {
  await (await supabase()).auth.signOut({ scope: "local" });
  (await cookies()).delete("biz");
  redirect("/login");
}
