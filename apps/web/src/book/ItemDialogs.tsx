"use client";
import { useState } from "react";
import { Field, Select } from "@/components/ui";
import { Dialog, Finish, KINDS, money, REPEATS, STATUS, text, toCents } from "./bits";
import { newId, type ItemFields } from "./commands";
import { useBook, useMatches, useSaver } from "./context";
import { diffDays, long } from "./dates";
import { left } from "./engine";
import type { CashItem, Data, Direction, Kind, Repeat, Status } from "./types";

const DEFAULT: Record<Kind, [Direction, string]> = { invoice: ["in", "receipts"], income: ["in", "receipts"], bill: ["out", "materials"], payroll: ["out", "payroll"], tax: ["out", "taxes"], rent: ["out", "rent"], loan: ["out", "debt"], other: ["out", "other"] };
/** The starting category for a kind, or the first one still in use for that direction. */
const usual = (d: Data, key: string, dir: Direction) => (d.categories.find(c => c.key === key && c.active) ?? d.categories.find(c => c.active && (c.direction === dir || c.direction === "both")) ?? d.categories[0])?.id ?? "";
/** A repeating item runs to the end of this year, or of next year once this one is nearly over. */
const yearEnd = (today: string) => { const y = +today.slice(0, 4), end = `${y}-12-31`; return diffDays(today, end) > 180 ? end : `${y + 1}-12-31`; };

export function ItemDialog({ item, kind = "invoice", onClose }: { item?: CashItem; kind?: Kind; onClose: () => void }) {
  const { data, today, canEdit } = useBook(), { busy, error, send } = useSaver(onClose), [k, setK] = useState<Kind>(item?.kind ?? kind), [dir, setDir] = useState<Direction>(item?.direction ?? DEFAULT[kind][0]), [cat, setCat] = useState(item?.categoryId ?? usual(data, DEFAULT[kind][1], DEFAULT[kind][0]));
  const [repeat, setRepeat] = useState<Repeat>(item?.repeat ?? "none"), [err, setErr] = useState<Record<string, string>>({}), started = !!item?.paid;
  const save = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget), g = (n: string) => String(f.get(n) ?? "").trim(), amount = toCents(g("amount")), bad: Record<string, string> = {};
    if (!g("title")) bad.title = "Give it a name.";
    if (amount === null || amount <= 0) bad.amount = "Enter an amount above zero, like 1,250.";
    else if (item && amount < item.paid) bad.amount = `${money(item.paid)} is already paid, so it cannot be less.`;
    if (!g("date")) bad.date = "Pick the date you expect the cash to move.";
    if (repeat !== "none" && !g("until")) bad.until = "Pick when it stops."; else if (repeat !== "none" && g("until") < g("date")) bad.until = "This is before the first date.";
    if (item && amount !== item.amount && !g("reason")) bad.reason = "Say why the amount changed. It goes in the audit log.";
    setErr(bad);
    if (Object.keys(bad).length) return;
    const dated = k === "invoice" || k === "bill" || k === "tax";
    const next: ItemFields = { title: g("title"), party: g("party"), kind: k, direction: dir, amount: amount!, date: g("date"), due: dated ? g("due") || null : item?.due ?? null, issued: dated ? g("issued") || null : item?.issued ?? null, status: item?.status === "paid" ? "paid" : g("status") as Status, confidence: g("confidence") as CashItem["confidence"], categoryId: cat, repeat, until: repeat === "none" ? null : g("until") };
    if (!item) return void send({ do: "item.add", id: newId(), item: next });
    const set = Object.fromEntries(Object.entries(next).filter(([key, v]) => v !== item[key as keyof ItemFields])) as Partial<ItemFields>;
    if (Object.keys(set).length) void send({ do: "item.edit", id: item.id, set, reason: g("reason") }); else onClose();
  };
  const moved = item && (item.date !== item.original.date || item.amount !== item.original.amount), cats = data.categories.filter(c => c.active && c.direction !== (dir === "in" ? "out" : "in") || c.id === cat);
  return (
    <Dialog title={item ? item.title : "Add to your forecast"} onClose={onClose}>
      {moved && <p className="note flex flex-wrap items-center justify-between gap-3">First entered as {money(item.original.amount)} on {long(item.original.date)}.
        {canEdit && <button type="button" className="link !py-0" disabled={busy} onClick={() => void send({ do: "item.edit", id: item.id, set: { amount: Math.max(item.original.amount, item.paid), date: item.original.date }, reason: "Reset to original", back: true })}>Reset to original</button>}</p>}
      {started && <section><h3 className="!mb-1">Payments</h3><ul className="feed">{item.payments.map(p => <li key={p.txnId}><span>{money(p.amount)} on {long(p.date)}<br /><span className="text-soft text-sm">{p.typedIn ? "Typed in here" : p.text}</span></span>{canEdit && <button type="button" className="link !py-1" disabled={busy} onClick={() => void send({ do: "item.unpay", id: item.id, txnId: p.txnId })}>Take back<span className="sr-only"> the {money(p.amount)} payment</span></button>}</li>)}</ul></section>}
      <form onSubmit={save} noValidate><fieldset disabled={!canEdit} className="grid gap-4">
        <div className="pair"><Select label="What is it?" options={KINDS} value={k} onChange={e => { const v = e.target.value as Kind; setK(v); if (started) return; setDir(DEFAULT[v][0]); setCat(usual(data, DEFAULT[v][1], DEFAULT[v][0])); }} />
          <fieldset className="field" disabled={started}><legend className="mb-[5px]">Direction</legend><div className="pickset">{(["in", "out"] as const).map(d => <label key={d}><input type="radio" name="dir" checked={dir === d} onChange={() => { setDir(d); setCat(usual(data, d === "in" ? "receipts" : "other", d)); }} /><span>{d === "in" ? "Money in" : "Money out"}</span></label>)}</div></fieldset></div>
        <div className="pair"><Field label="Name" name="title" defaultValue={item?.title} maxLength={120} error={err.title} /><Field label={dir === "in" ? "Customer" : "Paid to"} name="party" defaultValue={item?.party} maxLength={120} /></div>
        <div className="pair"><Field label={k === "tax" ? "Amount (your own estimate)" : k === "payroll" ? "Total leaving the bank" : "Amount"} name="amount" money defaultValue={item && text(item.amount)} error={err.amount} /><Field label="Cash moves on" name="date" type="date" defaultValue={item?.date ?? today} error={err.date} /></div>
        {(k === "invoice" || k === "bill" || k === "tax") && <div className="pair"><Field label="Issued" name="issued" type="date" defaultValue={item?.issued ?? ""} /><Field label="Due" name="due" type="date" defaultValue={item?.due ?? ""} hint="For your records. The forecast uses the date cash moves." /></div>}
        <div className="pair"><Select label="Repeats" options={REPEATS} value={repeat} disabled={started} onChange={e => setRepeat(e.target.value as Repeat)} />{repeat !== "none" && <Field label="Until" name="until" type="date" defaultValue={item?.until ?? yearEnd(today)} error={err.until} />}</div>
        <div className="pair"><Select label="Status" name="status" disabled={item?.status === "paid"} defaultValue={item?.status ?? "expected"} options={item?.status === "paid" ? { paid: dir === "in" ? "Received" : "Paid" } : { draft: "Draft (not counted)", expected: STATUS.expected, confirmed: STATUS.confirmed, cancelled: "Cancelled (not counted)" }} />
          <Select label="How sure are you?" name="confidence" defaultValue={item?.confidence ?? "medium"} options={{ high: "High", medium: "Medium", low: "Low" }} hint="A label only. The full amount is always counted." /></div>
        <Select label="Category" value={cat} onChange={e => setCat(e.target.value)} options={Object.fromEntries(cats.map(c => [c.id, c.name]))} />
        {canEdit && <>{item && <Field label="Reason for the change" name="reason" maxLength={500} error={err.reason} hint={err.reason ? undefined : "Needed only when the amount changes."} />}
          <Finish busy={busy} error={error}>{item ? "Save changes" : "Add it"}</Finish></>}
      </fieldset></form>
    </Dialog>
  );
}

export function PayDialog({ item, onClose }: { item: CashItem; onClose: () => void }) {
  const { today } = useBook(), { busy, error, send } = useSaver(onClose), matches = useMatches(item), inn = item.direction === "in", rest = left(item), [from, setFrom] = useState("new"), [err, setErr] = useState("");
  const save = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget), found = matches?.find(t => t.id === from), amount = found ? Math.abs(found.amount) : toCents(String(f.get("amount") ?? "")), date = found?.date ?? String(f.get("date") ?? "");
    if (amount === null || amount <= 0 || amount > rest) return setErr(`Enter an amount up to ${money(rest)}.`);
    if (!date || date > today) return setErr("Pick today or an earlier date.");
    setErr("");
    void send({ do: "item.pay", id: item.id, payment: { txnId: found?.id ?? newId(), amount, date, text: found?.description ?? item.title, typedIn: !found } });
  };
  return (
    <Dialog title={inn ? "Record a payment" : "Record that you paid"} onClose={onClose}>
      <p>{item.title}: {money(rest)} still {inn ? "owed to you" : "to pay"}. Once recorded, it leaves the forecast, so it is never counted twice.</p>
      <form onSubmit={save} noValidate className="grid gap-4">
        <Select label="Which bank row was it?" value={from} onChange={e => setFrom(e.target.value)} options={{ new: "It is not in my bank rows yet", ...Object.fromEntries((matches ?? []).map(t => [t.id, `${long(t.date)}, ${t.description}, ${money(Math.abs(t.amount))}`])) }} hint={matches ? undefined : "Looking for matching rows…"} />
        {from === "new" && <div className="pair"><Field label="Amount" name="amount" money defaultValue={text(rest)} /><Field label="Date" name="date" type="date" max={today} defaultValue={today} /></div>}
        <Finish busy={busy} error={err || error}>Record it</Finish>
      </form>
    </Dialog>
  );
}
