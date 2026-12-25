"use client";
import { createContext, useContext, useEffect, useState } from "react";
import type { Command } from "./commands";
import { duplicates, type ParsedRow } from "./csv";
import { categoryOf, left, outlook } from "./engine";
import type { CashItem, Data, RejectedRow, Txn } from "./types";

export type RowFilter = { text: string; show: "all" | "none" | "imported" | "manual" | "excluded"; categoryId: string; direction: "" | "in" | "out"; from: string; to: string };
export type RowPage = { rows: Txn[]; count: number; net: number };
export type Done = { ok: true; accepted?: number; duplicates?: number } | { ok: false; error: string };
/** The parts of a real business that are too big to keep in the browser. The demo has none of these. */
export type Far = {
  rows: (f: RowFilter, limit: number) => Promise<RowPage>;
  matches: (itemId: string) => Promise<Txn[]>;
  duplicates: (rows: ParsedRow[]) => Promise<Map<number, string>>;
  rejected: (batchId: string) => Promise<{ header: string[]; rejected: RejectedRow[] }>;
};
export type Book = {
  data: Data; today: string; base: "/demo" | "/app"; canEdit: boolean;
  /** Made-up numbers, which every screen and export has to say. */
  sample: boolean; sampleCsv?: string;
  activity: { id: number; text: string }[];
  /** `quiet` leaves a refusal to whoever asked, such as an open form. */
  run: (c: Command, quiet?: boolean) => Promise<Done>;
  toast: { id: number; text: string; undo: boolean; bad?: boolean; busy?: boolean } | null; undo: () => void; hush: (id: number) => void;
  far?: Far;
};

const Here = createContext<Book | null>(null);
export const BookProvider = Here.Provider;
export function useBook(): Book {
  const b = useContext(Here);
  if (!b) throw new Error("This screen needs a book around it.");
  return b;
}
export const useForecast = () => { const b = useBook(); return { ...b, f: outlook(b.data, b.today) }; };

/** For forms: keeps the form open, with what was typed, until the change is really saved. */
export function useSaver(onDone: () => void) {
  const { run } = useBook(), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const send = async (c: Command) => { setBusy(true); setError(""); const r = await run(c, true); setBusy(false); if (r.ok) onDone(); else setError(r.error); };
  return { busy, error, send };
}

const byDay = (a: Txn, b: Txn) => b.date.localeCompare(a.date) || (b.row ?? 0) - (a.row ?? 0);
export function findRows(d: Data, f: RowFilter, limit: number): RowPage {
  const text = f.text.trim().toLowerCase(), list = d.txns.filter(t => (!text || `${t.description} ${t.reference}`.toLowerCase().includes(text)) && (!f.categoryId || categoryOf(t) === f.categoryId) && (!f.direction || (f.direction === "in") === t.amount > 0)
    && (!f.from || t.date >= f.from) && (!f.to || t.date <= f.to)
    && (f.show === "all" || (f.show === "none" ? !categoryOf(t) && !t.fix.excluded : f.show === "excluded" ? !!t.fix.excluded : t.source === (f.show === "imported" ? "import" : "manual")))).sort(byDay);
  return { rows: list.slice(0, limit), count: list.length, net: list.reduce((s, t) => s + (t.fix.excluded ? 0 : t.amount), 0) };
}

/** Something that has to be fetched, remembered with what was asked so an old answer never shows under a new question. */
function useFar<T>(key: string, ask: (() => Promise<T>) | null, wait = 0) {
  const [got, setGot] = useState<{ key: string; value?: T; failed?: boolean } | null>(null);
  useEffect(() => {
    if (!ask) return;
    let off = false;
    const t = setTimeout(() => ask().then(value => { if (!off) setGot({ key, value }); }, () => { if (!off) setGot(g => ({ key, value: g?.value, failed: true })); }), wait);
    return () => { off = true; clearTimeout(t); };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps -- the key says everything the question depends on
  return { value: got?.value, fresh: got?.key === key, failed: got?.key === key && !!got.failed, patch: (change: (v: T) => T) => setGot(g => (g?.value ? { ...g, value: change(g.value) } : g)) };
}

/** `turn` goes up when saved data arrives, so the list is asked for again. */
export function useRows(filter: RowFilter, limit: number): RowPage & { waiting: boolean; stale: boolean; failed: boolean } {
  const { data, far } = useBook(), [seen, setSeen] = useState(data), [turn, setTurn] = useState(0);
  const got = useFar(JSON.stringify([filter, limit, turn]), far ? () => far.rows(filter, limit) : null, filter.text ? 250 : 0);
  if (far && seen !== data) {
    setSeen(data);
    // A change shows at once in the rows on screen, then the server's own list replaces them.
    if (data.txns.length) got.patch(p => ({ ...p, rows: p.rows.map(r => data.txns.find(t => t.id === r.id) ?? r) })); else setTurn(turn + 1);
  }
  if (!far) return { ...findRows(data, filter, limit), waiting: false, stale: false, failed: false };
  return { ...(got.value ?? { rows: [], count: 0, net: 0 }), waiting: !got.value && !got.failed, stale: !got.fresh, failed: got.failed };
}

/** Bank rows that could be this item's payment, closest amount first. */
export function useMatches(item: CashItem): Txn[] | null {
  const { data, far } = useBook(), got = useFar(item.id, far ? () => far.matches(item.id) : null);
  if (far) return got.value ?? (got.failed ? [] : null);
  const rest = left(item), taken = new Set(data.items.flatMap(i => i.payments.map(p => p.txnId)));
  return data.txns.filter(t => (item.direction === "in" ? t.amount > 0 : t.amount < 0) && !taken.has(t.id) && !t.fix.excluded && Math.abs(t.amount) <= rest)
    .sort((a, b) => Math.abs(Math.abs(a.amount) - rest) - Math.abs(Math.abs(b.amount) - rest) || b.date.localeCompare(a.date)).slice(0, 12);
}

const NONE = new Map<number, string>();
export function useDuplicates(good: ParsedRow[] | null, key: string): { dup: Map<number, string>; waiting: boolean; failed: boolean } {
  const { data, far } = useBook(), got = useFar(good ? key : "", far && good ? () => far.duplicates(good) : null, 150);
  if (!good) return { dup: NONE, waiting: false, failed: false };
  if (!far) return { dup: duplicates(good, data.txns), waiting: false, failed: false };
  return { dup: (got.fresh && got.value) || NONE, waiting: !got.fresh, failed: got.failed };
}
