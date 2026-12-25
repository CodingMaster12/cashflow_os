"use server";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { api, getBusiness, getMe, type Business, type InviteCreated } from "@/lib/api";
import { cookieOptions } from "@/lib/cookies";
import type { FormState } from "@/lib/form-state";
import { failed, text } from "@/lib/forms";
import { readMoney } from "@/lib/money";
import { ZONE_FOR } from "@/lib/options";

const NOT_MONEY = "Enter an amount, like 24,000 or 24,000.50.";
const choose = async (id: string) => { (await cookies()).set("biz", id, { ...cookieOptions, maxAge: 31536000 }); };

export async function createBusiness(_: FormState, f: FormData): Promise<FormState> {
  const cash = readMoney(text(f, "cash")), reserve = readMoney(text(f, "reserve")), fields: Record<string, string> = {};
  if (!text(f, "name")) fields.name = "Enter your business name.";
  if (!cash) fields.cash = NOT_MONEY;
  if (!reserve || reserve.startsWith("-")) fields.reserve = NOT_MONEY;
  if (!text(f, "as_of")) fields.as_of = "Pick the date of that balance.";
  if (Object.keys(fields).length) return { fields, error: "Check the highlighted answers." };
  try {
    const b = await api<Business>("/auth/businesses", { method: "POST", body: {
      name: text(f, "name"), industry: text(f, "industry"), province: text(f, "province"), timezone: ZONE_FOR[text(f, "province")],
      week_start_day: Number(text(f, "week_start_day")), fiscal_year_start_month: Number(text(f, "fiscal_year_start_month")),
      reserve_amount: reserve, opening: { amount: cash, as_of: text(f, "as_of") },
    } });
    await choose(b.id);
  } catch (e) { return failed(e); }
  redirect("/app/overview");
}

export async function switchBusiness(f: FormData) {
  const id = text(f, "id");
  if ((await getMe()).businesses.some(b => b.id === id)) await choose(id);
  revalidatePath("/app", "layout");
}

export async function saveSettings(_: FormState, f: FormData): Promise<FormState> {
  const { biz } = await getBusiness();
  try {
    await api(`/businesses/${biz.id}`, { method: "PATCH", body: {
      name: text(f, "name"), industry: text(f, "industry"), province: text(f, "province"), timezone: text(f, "timezone"),
      week_start_day: Number(text(f, "week_start_day")), fiscal_year_start_month: Number(text(f, "fiscal_year_start_month")),
    } });
  } catch (e) { return failed(e); }
  revalidatePath("/app", "layout");
  return { ok: "Saved." };
}

export async function saveReserve(_: FormState, f: FormData): Promise<FormState> {
  const { biz } = await getBusiness(), reserve = readMoney(text(f, "reserve"));
  if (!reserve || reserve.startsWith("-")) return { fields: { reserve: NOT_MONEY } };
  try { await api(`/businesses/${biz.id}`, { method: "PATCH", body: { reserve_amount: reserve, reason: text(f, "reason") } }); } catch (e) { return failed(e); }
  revalidatePath("/app", "layout");
  return { ok: "Reserve saved." };
}

export async function saveOpening(_: FormState, f: FormData): Promise<FormState> {
  const { biz } = await getBusiness(), cash = readMoney(text(f, "cash")), fields: Record<string, string> = {};
  if (!cash) fields.cash = NOT_MONEY;
  if (!text(f, "as_of")) fields.as_of = "Pick the date of that balance.";
  if (!text(f, "reason")) fields.reason = "Say why it is changing. It goes in the audit log.";
  if (Object.keys(fields).length) return { fields };
  try { await api(`/businesses/${biz.id}/opening-balances`, { method: "POST", body: { amount: cash, as_of: text(f, "as_of"), reason: text(f, "reason") } }); } catch (e) { return failed(e); }
  revalidatePath("/app", "layout");
  return { ok: "Opening cash updated. The old figure is kept below." };
}

export async function invitePerson(_: FormState, f: FormData): Promise<FormState> {
  const { biz } = await getBusiness();
  let made: InviteCreated;
  try { made = await api<InviteCreated>(`/businesses/${biz.id}/invites`, { method: "POST", body: { email: text(f, "email"), role: text(f, "role") } }); } catch (e) { return failed(e); }
  revalidatePath("/app/settings");
  return { ok: made.emailed ? `Invite emailed to ${made.email}.` : `Invite ready for ${made.email}. We could not email it, so send them this link.`, link: made.link };
}

export async function changeRole(_: FormState, f: FormData): Promise<FormState> {
  const { biz } = await getBusiness();
  try { await api(`/businesses/${biz.id}/members/${encodeURIComponent(text(f, "user"))}`, { method: "PATCH", body: { role: text(f, "role") } }); } catch (e) { return failed(e); }
  revalidatePath("/app", "layout");
  return { ok: "Role changed." };
}

export async function removePerson(_: FormState, f: FormData): Promise<FormState> {
  const { biz, me } = await getBusiness(), user = text(f, "user");
  try { await api(`/businesses/${biz.id}/members/${encodeURIComponent(user)}`, { method: "DELETE" }); } catch (e) { return failed(e); }
  if (user === me.id) redirect("/app/overview");
  revalidatePath("/app", "layout");
  return { ok: "Removed." };
}

export async function cancelInvite(_: FormState, f: FormData): Promise<FormState> {
  const { biz } = await getBusiness();
  try { await api(`/businesses/${biz.id}/invites/${encodeURIComponent(text(f, "invite"))}`, { method: "DELETE" }); } catch (e) { return failed(e); }
  revalidatePath("/app", "layout");
  return { ok: "Invite cancelled." };
}

export async function acceptInvite(_: FormState, f: FormData): Promise<FormState> {
  try { await choose((await api<{ id: string }>("/invites/accept", { method: "POST", body: { token: text(f, "token") } })).id); } catch (e) { return failed(e); }
  redirect("/app/overview");
}
