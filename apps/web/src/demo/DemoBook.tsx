"use client";
import Link from "next/link";
import { useSyncExternalStore, type ReactNode } from "react";
import { money, signed, STATUS } from "@/book/bits";
import { apply, type Command, reasonOf, Refused, say } from "@/book/commands";
import { type Book, BookProvider, type Done } from "@/book/context";
import { Shell } from "@/book/Shell";
import type { AuditEvent, Data } from "@/book/types";
import { ACTOR, sample, SAMPLE_CSV, TODAY } from "./sample";

/** The demo lives in this browser only. Nothing here is ever sent anywhere. */
const KEY = "cashflow-demo-2";
type State = { data: Data; audit: AuditEvent[]; past: { data: Data; text: string }[]; toast: Book["toast"] };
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
async function run(c: Command, quiet?: boolean): Promise<Done> {
  try {
    const text = say(state.data, c, { money, signed, status: STATUS }), data = apply(state.data, c, TODAY);
    set({ data, audit: [event(text, reasonOf(c)), ...state.audit], past: [...state.past.slice(-19), { data: state.data, text }], toast: { id: ++toastId, text, undo: true } });
    return { ok: true };
  } catch (e) {
    if (!(e instanceof Refused)) throw e;
    if (!quiet) set({ ...state, toast: { id: ++toastId, text: e.message, undo: false, bad: true } }, false);
    return { ok: false, error: e.message };
  }
}
/** Undo adds an entry. It never removes the one it reverses. */
function undo() {
  const last = state.past.at(-1);
  if (last) set({ data: last.data, audit: [event(`undid: ${last.text}`), ...state.audit], past: state.past.slice(0, -1), toast: { id: ++toastId, text: "Undone", undo: false } });
}
const hush = (id: number) => { if (state.toast?.id === id) set({ ...state, toast: null }, false); };
export const resetDemo = () => set({ ...fresh(), toast: { id: ++toastId, text: "Sample data is back to the start", undo: false } });

export function DemoBook({ children, accounts }: { children: ReactNode; accounts: boolean }) {
  const { data, audit, toast } = useDemo();
  return (
    <BookProvider value={{ data, today: TODAY, base: "/demo", canEdit: true, sample: true, sampleCsv: SAMPLE_CSV, activity: audit.slice(0, 6).map(e => ({ id: e.id, text: `${e.actor} ${e.text}` })), run, toast, undo, hush }}>
      <Shell top={<><b className="break-words">{data.settings.name}</b><span className="samp">Sample data, not real company financials</span><span className="sp" />{accounts && <Link className="font-semibold underline underline-offset-3 py-2.5" href="/signup">Make it yours</Link>}</>}>{children}</Shell>
    </BookProvider>
  );
}
