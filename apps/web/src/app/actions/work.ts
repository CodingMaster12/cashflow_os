"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { api, getMe, getRef } from "@/lib/api";
import type { FormState } from "@/lib/form-state";
import { failed, text } from "@/lib/forms";
import type { Stage } from "@/lib/stages";
import { openWorkspace } from "@/lib/open-workspace";
import type { HelperKeyCreated, Workspace } from "@/lib/types";
import { uuid } from "@/lib/uuid";

// Every change names its workspace (`w`), so a second tab on another one cannot misdirect it.
// The API checks each value and the person's role again.
export type Done = { error?: string };
const at = (w: string) => `/workspaces/${uuid(w)}`;

async function send(path: string, method: string, body?: unknown): Promise<Done> {
  try { await api(path, { method, body }); } catch (e) { return { error: failed(e).error }; }
  revalidatePath("/app", "layout");
  return {};
}

export async function switchWorkspace(f: FormData) {
  const id = text(f, "id");
  if ((await getMe()).workspaces.some(w => w.id === id)) await openWorkspace(id);
  redirect("/app");
}

const briefFrom = (f: FormData) => ({ fields: f.getAll("fields").map(String), hours: text(f, "hours"), budget: text(f, "budget"), knows: text(f, "knows") });

/** The four questions. They open a new workspace, or finish one that never had them answered. */
export async function startSearch(_: FormState, f: FormData): Promise<FormState> {
  const brief = briefFrom(f);
  if (!brief.fields.length) return { fields: { fields: "Pick at least one field." } };
  try {
    const { me, ref } = await getRef(), waiting = !f.get("new") && ref;
    const w = waiting
      ? await api<Workspace>(`/workspaces/${ref.id}/brief`, { method: "PUT", body: brief })
      : await api<Workspace>("/workspaces", { method: "POST", body: { name: `${me.name.split(" ")[0] || "My"}${me.name ? "’s" : ""} search`.slice(0, 120), brief } });
    await openWorkspace(w.id);
  } catch (e) { return failed(e); }
  redirect("/app");
}

export async function saveBrief(w: string, _: FormState, f: FormData): Promise<FormState> {
  const brief = briefFrom(f);
  if (!brief.fields.length) return { fields: { fields: "Pick at least one field." } };
  const r = await send(`${at(w)}/brief`, "PUT", brief);
  return r.error ? r : { ok: "Saved. The next search uses this." };
}

export async function rename(w: string, _: FormState, f: FormData): Promise<FormState> {
  if (!text(f, "name")) return { fields: { name: "Give it a name." } };
  const r = await send(at(w), "PATCH", { name: text(f, "name") });
  return r.error ? r : { ok: "Saved." };
}

export async function setWeights(w: string, weights: Record<string, number>) { return send(`${at(w)}/weights`, "PUT", weights); }
export async function setLimits(w: string, limits: { weekly_search: boolean; build_alone: boolean; monthly_limit: number }) { return send(`${at(w)}/limits`, "PUT", limits); }
export async function changeOpening(w: string, id: string, change: { dropped?: boolean; asked?: number; said_yes?: number }) { return send(`${at(w)}/openings/${uuid(id)}`, "PATCH", change); }
export async function chooseOpening(w: string, id: string) { return send(`${at(w)}/openings/${uuid(id)}/choose`, "POST"); }
export async function agreePrice(w: string, id: string, price: number) { return send(`${at(w)}/openings/${uuid(id)}/price`, "PUT", { price, agree: true }); }
export async function agreeLive(w: string, id: string, agree: boolean, preview_url: string) { return send(`${at(w)}/openings/${uuid(id)}/live`, "PUT", { agree, preview_url }); }
export async function markFinding(w: string, id: string, wrong: boolean) { return send(`${at(w)}/findings/${uuid(id)}`, "PATCH", { wrong }); }
export async function answerFix(w: string, id: string, answer: "yes" | "later" | null) { return send(`${at(w)}/fixes/${uuid(id)}`, "PATCH", { answer }); }
export async function startRun(w: string, stage: Stage, note = "") { return send(`${at(w)}/runs`, "POST", { stage, note }); }
export async function cancelRun(w: string, id: string) { return send(`${at(w)}/runs/${uuid(id)}`, "DELETE"); }
export async function undoChange(w: string, change: string) { return send(`${at(w)}/undo`, "POST", { change_id: uuid(change) }); }
export async function stopKey(w: string, id: string) { return send(`${at(w)}/helper-keys/${uuid(id)}`, "DELETE"); }

/** The key goes to the person who asked, once. After this only its fingerprint exists. */
export async function makeKey(w: string): Promise<Done & { key?: string }> {
  try {
    const { key } = await api<HelperKeyCreated>(`${at(w)}/helper-keys`, { method: "POST", body: {} });
    revalidatePath("/app", "layout");
    return { key };
  } catch (e) { return { error: failed(e).error }; }
}
