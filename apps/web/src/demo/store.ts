"use client";
import { useSyncExternalStore } from "react";
import { ACTOR, sample, TODAY } from "./sample";
import type { AuditEvent, Data } from "./types";

/** The demo lives in this browser only. Nothing here is ever sent anywhere. */
const KEY = "cashflow-demo-1";
type State = { data: Data; audit: AuditEvent[]; past: { data: Data; text: string }[]; toast: { id: number; text: string; undo: boolean } | null };
const fresh = (): State => ({ data: sample(), audit: [{ id: 1, at: `${TODAY}T09:00`, actor: "CashFlow OS", text: "loaded the sample business" }], past: [], toast: null });
const first = fresh();
let state = first, loaded = false;
const heard = new Set<() => void>();
const stamp = () => { const t = new Date(); return `${TODAY}T${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")}`; };

function set(next: State, save = true) {
  state = next;
  if (save) try { localStorage.setItem(KEY, JSON.stringify({ data: state.data, audit: state.audit.slice(0, 500) })); } catch {}
  heard.forEach(f => f());
}
function subscribe(f: () => void) {
  heard.add(f);
  if (!loaded) {
    loaded = true;
    try { const s = JSON.parse(localStorage.getItem(KEY) ?? "null"); if (s?.data?.settings && Array.isArray(s.audit)) queueMicrotask(() => set({ ...first, data: s.data, audit: s.audit }, false)); } catch {}
  }
  return () => { heard.delete(f); };
}
export const useDemo = () => useSyncExternalStore(subscribe, () => state, () => first);

let toastId = 0;
const event = (text: string, reason?: string): AuditEvent => ({ id: (state.audit[0]?.id ?? 0) + 1, at: stamp(), actor: ACTOR, text, ...(reason ? { reason } : {}) });
/** Every change goes through here, so every change is logged and can be undone. */
export function act(text: string, change: (d: Data) => void, reason?: string) {
  const data = structuredClone(state.data);
  change(data);
  set({ data, audit: [event(text, reason), ...state.audit], past: [...state.past.slice(-19), { data: state.data, text }], toast: { id: ++toastId, text, undo: true } });
}
/** Undo adds an entry. It never removes the one it reverses. */
export function undo() {
  const last = state.past.at(-1);
  if (last) set({ data: last.data, audit: [event(`undid: ${last.text}`), ...state.audit], past: state.past.slice(0, -1), toast: { id: ++toastId, text: "Undone", undo: false } });
}
export const hush = (id: number) => { if (state.toast?.id === id) set({ ...state, toast: null }, false); };
export const resetDemo = () => set({ ...fresh(), toast: { id: ++toastId, text: "Sample data is back to the start", undo: false } });
export const newId = () => crypto.randomUUID().slice(0, 8);
