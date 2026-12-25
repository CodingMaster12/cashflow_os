import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { components } from "./api-types";
import { supabase } from "./auth";

type S = components["schemas"];
export type Business = S["BusinessOut"];
export type Me = S["MeOut"];
export type Member = S["MemberOut"];
export type Invite = S["InviteOut"];
export type InviteCreated = S["InviteCreated"];
export type InvitePreview = S["InvitePreview"];
export type Opening = S["OpeningOut"];
export type AuditEvent = S["AuditOut"];
export type AuditPage = S["AuditPage"];

export class ApiError extends Error {
  constructor(readonly status: number, readonly code: string, message: string, readonly fields: Record<string, string> = {}, readonly requestId = "") { super(message); }
}

/** Calls the API as the signed-in user. The token goes server to server and never reaches the browser. */
export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = (await (await supabase()).auth.getSession()).data.session?.access_token;
  if (!token) redirect("/login");
  let r: Response;
  try {
    r = await fetch(process.env.API_URL + path, {
      method: init.method ?? "GET", cache: "no-store", signal: AbortSignal.timeout(15000),
      headers: { authorization: `Bearer ${token}`, ...(init.body === undefined ? {} : { "content-type": "application/json" }) },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
  } catch {
    throw new ApiError(503, "unreachable", "We could not reach the server. Nothing was saved. Try again in a minute.");
  }
  if (r.status === 204) return undefined as T;
  const data = await r.json().catch(() => null);
  if (!r.ok) {
    const e = data?.error ?? {};
    throw new ApiError(r.status, e.code ?? "server_error", e.message ?? "Something went wrong. Nothing was saved.", e.fields, e.request_id);
  }
  return data as T;
}

export const getMe = cache(() => api<Me>("/me"));

/** The business on screen: the last one chosen, if this person still belongs to it. */
export const getBusiness = cache(async () => {
  const me = await getMe();
  if (!me.businesses.length) redirect("/onboarding");
  const chosen = (await cookies()).get("biz")?.value;
  const ref = me.businesses.find(b => b.id === chosen) ?? me.businesses[0];
  return { me, biz: await api<Business>(`/businesses/${ref.id}`) };
});
