"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { api, getMe } from "@/lib/api";
import type { FormState } from "@/lib/form-state";
import { failed, text } from "@/lib/forms";
import { openWorkspace } from "@/lib/open-workspace";
import type { InviteCreated } from "@/lib/types";
import { uuid } from "@/lib/uuid";

const at = (w: string) => `/workspaces/${uuid(w)}`;

export async function invitePerson(w: string, _: FormState, f: FormData): Promise<FormState> {
  let made: InviteCreated;
  try { made = await api<InviteCreated>(`${at(w)}/invites`, { method: "POST", body: { email: text(f, "email"), role: text(f, "role") } }); } catch (e) { return failed(e); }
  revalidatePath("/app/settings");
  return { ok: made.emailed ? `Invite emailed to ${made.email}.` : `Invite ready for ${made.email}. We could not email it, so send them this link.`, link: made.link };
}

export async function changeRole(w: string, _: FormState, f: FormData): Promise<FormState> {
  try { await api(`${at(w)}/members/${encodeURIComponent(text(f, "user"))}`, { method: "PATCH", body: { role: text(f, "role") } }); } catch (e) { return failed(e); }
  revalidatePath("/app", "layout");
  return { ok: "Role changed." };
}

export async function removePerson(w: string, _: FormState, f: FormData): Promise<FormState> {
  const me = await getMe(), user = text(f, "user");
  try { await api(`${at(w)}/members/${encodeURIComponent(user)}`, { method: "DELETE" }); } catch (e) { return failed(e); }
  if (user === me.id) redirect("/app");
  revalidatePath("/app", "layout");
  return { ok: "Removed." };
}

export async function cancelInvite(w: string, _: FormState, f: FormData): Promise<FormState> {
  try { await api(`${at(w)}/invites/${encodeURIComponent(text(f, "invite"))}`, { method: "DELETE" }); } catch (e) { return failed(e); }
  revalidatePath("/app", "layout");
  return { ok: "Invite cancelled." };
}

export async function acceptInvite(_: FormState, f: FormData): Promise<FormState> {
  try { await openWorkspace((await api<{ id: string }>("/invites/accept", { method: "POST", body: { token: text(f, "token") } })).id); } catch (e) { return failed(e); }
  redirect("/app");
}
