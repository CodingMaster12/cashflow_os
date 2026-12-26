import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { TOKEN_HEADER } from "./auth";
import type { Me, Workspace } from "./types";

export class ApiError extends Error {
  constructor(readonly status: number, readonly code: string, message: string, readonly fields: Record<string, string> = {}, readonly requestId = "") { super(message); }
}

/** Calls the API as the signed-in user. The token goes server to server and never reaches the browser. */
export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = (await headers()).get(TOKEN_HEADER);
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

/** The workspace on screen: the last one chosen, if this person still belongs to it. */
export const getRef = cache(async () => {
  const me = await getMe(), chosen = (await cookies()).get("workspace")?.value;
  return { me, ref: me.workspaces.find(w => w.id === chosen) ?? me.workspaces[0] };
});

export type Ready = Workspace & { brief: NonNullable<Workspace["brief"]> };
export const getWorkspace = cache(async (): Promise<{ me: Me; w: Ready }> => {
  const { me, ref } = await getRef();
  if (!ref) redirect("/onboarding");
  const w = await api<Workspace>(`/workspaces/${ref.id}`);
  // Set up before Landfall existed, or never finished.
  if (!w.brief) redirect("/onboarding");
  return { me, w: w as Ready };
});
