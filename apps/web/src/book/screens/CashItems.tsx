"use client";
import { useState } from "react";
import { catName, Head, KINDS, money, REPEATS, signed, STATUS, Tag } from "../bits";
import { useBook } from "../context";
import { long } from "../dates";
import { isLate, isOpen, left } from "../engine";
import { ItemDialog, PayDialog } from "../ItemDialogs";
import type { CashItem } from "../types";

const VIEWS = { all: "Open", in: "Money in", out: "Money out", late: "Past its date", repeat: "Repeating", closed: "Paid or cancelled" } as const;
const FITS: Record<keyof typeof VIEWS, (i: CashItem, today: string) => boolean> = {
  all: i => i.status !== "paid" && i.status !== "cancelled", in: i => FITS.all(i, "") && i.direction === "in", out: i => FITS.all(i, "") && i.direction === "out", late: isLate, repeat: i => FITS.all(i, "") && i.repeat !== "none", closed: i => !FITS.all(i, "") };

export function CashItems() {
  const { data, today, canEdit } = useBook(), [view, setView] = useState<keyof typeof VIEWS>("all"), [open, setOpen] = useState<CashItem | "new" | null>(null), [pay, setPay] = useState<CashItem | null>(null);
  const list = data.items.filter(i => FITS[view](i, today)).sort((a, b) => a.date.localeCompare(b.date));
  return (
    <>
      <Head title="Cash items" sub="Everything you expect to come in or go out. This is what the forecast is built from.">{canEdit && <button className="btn sm" onClick={() => setOpen("new")}>Add an item</button>}</Head>
      <div className="pills mb-5" role="group" aria-label="Filter">{Object.entries(VIEWS).map(([k, t]) => <button key={k} aria-pressed={view === k} onClick={() => setView(k as keyof typeof VIEWS)}>{t} {data.items.filter(i => FITS[k as keyof typeof VIEWS](i, today)).length}</button>)}</div>
      {list.length ? <table className="rows stack"><thead><tr><th>Item</th><th>Cash moves on</th><th>Status</th><th className="r">Amount</th>{canEdit && <th className="r">Do</th>}</tr></thead><tbody>
        {list.map(i => { const late = isLate(i, today); return (
          <tr key={i.id}><td><button className="font-bold text-left underline underline-offset-3 cursor-pointer" onClick={() => setOpen(i)}>{i.title}</button><br /><span className="text-soft text-sm">{KINDS[i.kind]}{i.party && `, ${i.party}`}, {catName(data, i.categoryId).toLowerCase()}</span></td>
            <td className="full">{long(i.date)}{i.repeat !== "none" && <span className="text-soft">, {REPEATS[i.repeat].toLowerCase()}</span>}{i.date !== i.original.date && <><br /><span className="text-soft text-sm">First set for {long(i.original.date)}</span></>}</td>
            <td><Tag tone={late ? "r" : i.status === "confirmed" || i.status === "paid" ? "g" : undefined}>{late ? "Past its date" : i.status === "paid" ? (i.direction === "in" ? "Received" : "Paid") : STATUS[i.status]}</Tag>{isOpen(i) && <span className="text-soft text-sm block pt-1">{i.confidence} confidence</span>}</td>
            <td className="r">{signed((i.direction === "in" ? 1 : -1) * i.amount)}{i.paid > 0 && i.status !== "paid" && <><br /><span className="text-soft text-sm">{money(left(i))} left</span></>}</td>
            <td className="r">{canEdit && isOpen(i) && i.repeat === "none" && <button className="link !py-1" onClick={() => setPay(i)}>{i.direction === "in" ? "Got paid" : "Paid it"}<span className="sr-only"> {i.title}</span></button>}</td></tr>); })}
      </tbody></table> : <div className="drop"><p className="font-bold text-lg">{view === "late" ? "Nothing is past its date." : "Nothing here yet."}</p>{canEdit && view !== "late" && view !== "closed" && <button className="btn sm" onClick={() => setOpen("new")}>Add an item</button>}</div>}
      <p className="hint pt-5">Draft, cancelled and past-date items are not counted. We do not calculate payroll deductions or taxes: those amounts are yours.</p>
      {open && <ItemDialog item={open === "new" ? undefined : open} kind={view === "out" ? "bill" : "invoice"} onClose={() => setOpen(null)} />}{pay && <PayDialog item={pay} onClose={() => setPay(null)} />}
    </>
  );
}
