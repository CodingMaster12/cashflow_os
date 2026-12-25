"use client";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { readMoney, showMoney } from "@/lib/money";
import { plain } from "./csv";
import type { Data, Status } from "./types";

export const money = (c: number) => showMoney(plain(c));
export const signed = (c: number) => (c > 0 ? "+" : "") + money(c);
export const text = (c: number) => showMoney(plain(c), { plain: true });
export const toCents = (text: string) => { const m = readMoney(text); return m === null ? null : Number(m.replace(".", "")) || 0; };
export const catName = (d: Data, id: string | null) => d.categories.find(c => c.id === id)?.name ?? "No category";
export const KINDS = { invoice: "Invoice", bill: "Bill", payroll: "Payroll", tax: "Tax", rent: "Rent", loan: "Loan payment", income: "Regular income", other: "One-off" } as const;
export const REPEATS = { none: "Does not repeat", weekly: "Every week", biweekly: "Every 2 weeks", monthly: "Every month", quarterly: "Every 3 months", annual: "Every year" } as const;
export const STATUS: Record<Status, string> = { draft: "Draft", expected: "Expected", confirmed: "Confirmed", paid: "Paid", cancelled: "Cancelled" };

export function download(name: string, text: string, type = "text/csv") {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` })), a = document.createElement("a");
  a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** The browser's own dialog: it traps focus, closes on Escape and returns focus afterwards. */
export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null), id = useId();
  useEffect(() => { const d = ref.current!; d.showModal(); return () => d.close(); }, []);
  return (
    <dialog ref={ref} className="sheet" aria-labelledby={id} onCancel={e => { e.preventDefault(); onClose(); }} onPointerDown={e => { if (e.target === ref.current) onClose(); }}>
      <div className="sheet-in"><div className="flex items-center justify-between gap-4"><h2 id={id} className="!m-0 !text-[28px]">{title}</h2><button type="button" className="link !py-1" onClick={onClose}>Close</button></div>{children}</div>
    </dialog>
  );
}
export const Tag = ({ tone, children }: { tone?: "a" | "r" | "g"; children: ReactNode }) => <span className={`tag ${tone ?? ""}`}>{children}</span>;
export const Head = ({ title, sub, children }: { title: string; sub?: ReactNode; children?: ReactNode }) => (
  <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3 mb-5"><div className="min-w-0"><h2>{title}</h2>{sub && <p className="sub">{sub}</p>}</div>{children && <div className="flex flex-wrap gap-2 no-print">{children}</div>}</div>
);
/** A form's last row: what went wrong, if anything, and the button. */
export const Finish = ({ busy, error, children }: { busy: boolean; error?: string; children: ReactNode }) => <>{error && <p className="note bad" role="alert">{error}</p>}<button className="btn sm justify-self-start !ml-0" disabled={busy}>{busy ? "Saving…" : children}</button></>;
