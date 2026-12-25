"use client";
import { useState } from "react";
import { Field, Select } from "@/components/ui";
import { showMoney } from "@/lib/money";
import { Dialog, KINDS, money, REPEATS, STATUS, toCents } from "./bits";
import { plain } from "./csv";
import { long } from "./dates";
import { left } from "./engine";
import { TODAY } from "./sample";
import { act, newId, useDemo } from "./store";
import type { CashItem, Direction, Kind, Repeat, Status } from "./types";

const DEFAULT: Record<Kind, [Direction, string]> = { invoice: ["in", "receipts"], income: ["in", "receipts"], bill: ["out", "materials"], payroll: ["out", "payroll"], tax: ["out", "taxes"], rent: ["out", "rent"], loan: ["out", "debt"], other: ["out", "other"] };
const text = (c: number) => showMoney(plain(c), { plain: true });

export function ItemDialog({ item, kind = "invoice", onClose }: { item?: CashItem; kind?: Kind; onClose: () => void }) {
  const { data } = useDemo(), [k, setK] = useState<Kind>(item?.kind ?? kind), [dir, setDir] = useState<Direction>(item?.direction ?? DEFAULT[kind][0]), [cat, setCat] = useState(item?.categoryId ?? DEFAULT[kind][1]);
  const [repeat, setRepeat] = useState<Repeat>(item?.repeat ?? "none"), [err, setErr] = useState<Record<string, string>>({});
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
    const next = { title: g("title"), party: g("party"), kind: k, direction: dir, amount: amount!, date: g("date"), due: g("due") || null, issued: g("issued") || null, status: g("status") as Status, confidence: g("confidence") as CashItem["confidence"], categoryId: cat, repeat, until: repeat === "none" ? null : g("until") };
    if (item) {
      const said = [next.amount !== item.amount && `amount from ${money(item.amount)} to ${money(next.amount)}`, next.date !== item.date && `date from ${long(item.date)} to ${long(next.date)}`, next.status !== item.status && `status to ${STATUS[next.status].toLowerCase()}`].filter(Boolean).join(", ");
      act(`changed ${item.title}${said ? `: ${said}` : ""}`, d => { Object.assign(d.items.find(i => i.id === item.id)!, next); }, g("reason"));
    } else act(`added ${next.title}, ${money(next.amount)} ${dir} on ${long(next.date)}`, d => { d.items.push({ ...next, id: newId(), paid: 0, links: [], original: { amount: next.amount, date: next.date } }); });
    onClose();
  };
  const moved = item && (item.date !== item.original.date || item.amount !== item.original.amount), cats = data.categories.filter(c => c.active && c.direction !== (dir === "in" ? "out" : "in") || c.id === cat);
  return (
    <Dialog title={item ? item.title : "Add to your forecast"} onClose={onClose}>
      {moved && <p className="note flex flex-wrap items-center justify-between gap-3">First entered as {money(item.original.amount)} on {long(item.original.date)}.
        <button type="button" className="link !py-0" onClick={() => { act(`reset ${item.title} to ${money(item.original.amount)} on ${long(item.original.date)}`, d => { const i = d.items.find(x => x.id === item.id)!; i.amount = Math.max(i.original.amount, i.paid); i.date = i.original.date; }); onClose(); }}>Reset to original</button></p>}
      <form onSubmit={save} noValidate className="grid gap-4">
        <div className="pair"><Select label="What is it?" options={KINDS} value={k} onChange={e => { const v = e.target.value as Kind; setK(v); setDir(DEFAULT[v][0]); setCat(DEFAULT[v][1]); }} />
          <fieldset className="field"><legend className="mb-[5px]">Direction</legend><div className="pickset">{(["in", "out"] as const).map(d => <label key={d}><input type="radio" name="dir" checked={dir === d} onChange={() => { setDir(d); setCat(d === "in" ? "receipts" : "other"); }} /><span>{d === "in" ? "Money in" : "Money out"}</span></label>)}</div></fieldset></div>
        <div className="pair"><Field label="Name" name="title" defaultValue={item?.title} maxLength={120} error={err.title} /><Field label={dir === "in" ? "Customer" : "Paid to"} name="party" defaultValue={item?.party} maxLength={120} /></div>
        <div className="pair"><Field label={k === "tax" ? "Amount (your own estimate)" : k === "payroll" ? "Total leaving the bank" : "Amount"} name="amount" money defaultValue={item && text(item.amount)} error={err.amount} /><Field label="Cash moves on" name="date" type="date" defaultValue={item?.date ?? TODAY} error={err.date} /></div>
        {(k === "invoice" || k === "bill" || k === "tax") && <div className="pair"><Field label="Issued" name="issued" type="date" defaultValue={item?.issued ?? ""} /><Field label="Due" name="due" type="date" defaultValue={item?.due ?? ""} hint="For your records. The forecast uses the date cash moves." /></div>}
        <div className="pair"><Select label="Repeats" options={REPEATS} value={repeat} onChange={e => setRepeat(e.target.value as Repeat)} />{repeat !== "none" && <Field label="Until" name="until" type="date" defaultValue={item?.until ?? "2027-12-31"} error={err.until} />}</div>
        <div className="pair"><Select label="Status" name="status" defaultValue={item?.status ?? "expected"} options={item?.status === "paid" ? STATUS : { draft: "Draft (not counted)", expected: "Expected", confirmed: "Confirmed", cancelled: "Cancelled (not counted)" }} />
          <Select label="How sure are you?" name="confidence" defaultValue={item?.confidence ?? "medium"} options={{ high: "High", medium: "Medium", low: "Low" }} hint="A label only. The full amount is always counted." /></div>
        <Select label="Category" value={cat} onChange={e => setCat(e.target.value)} options={Object.fromEntries(cats.map(c => [c.id, c.name]))} />
        {item && <Field label="Reason for the change" name="reason" maxLength={500} error={err.reason} hint={err.reason ? undefined : "Needed only when the amount changes."} />}
        <button className="btn sm justify-self-start !ml-0">{item ? "Save changes" : "Add it"}</button>
      </form>
    </Dialog>
  );
}

export function PayDialog({ item, onClose }: { item: CashItem; onClose: () => void }) {
  const { data } = useDemo(), inn = item.direction === "in", rest = left(item), taken = new Set(data.items.flatMap(i => i.links));
  const matches = data.txns.filter(t => (inn ? t.amount > 0 : t.amount < 0) && !taken.has(t.id) && Math.abs(t.amount) <= rest).sort((a, b) => Math.abs(Math.abs(a.amount) - rest) - Math.abs(Math.abs(b.amount) - rest) || b.date.localeCompare(a.date)).slice(0, 12);
  const [from, setFrom] = useState("new"), [err, setErr] = useState("");
  const save = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget), found = matches.find(t => t.id === from), amount = found ? Math.abs(found.amount) : toCents(String(f.get("amount") ?? "")), date = String(f.get("date") ?? "");
    if (amount === null || amount <= 0 || amount > rest) return setErr(`Enter an amount up to ${money(rest)}.`);
    if (!found && (!date || date > TODAY)) return setErr("Pick today or an earlier date.");
    act(`recorded ${money(amount)} ${inn ? "received for" : "paid for"} ${item.title}`, d => {
      const i = d.items.find(x => x.id === item.id)!, id = found?.id ?? newId();
      if (!found) d.txns.push({ id, date, description: item.title, amount: inn ? amount : -amount, source: "manual", batchId: null, row: null, reference: "", categoryId: item.categoryId, fix: {} });
      i.links.push(id); i.paid += amount; if (i.paid === i.amount) i.status = "paid";
    });
    onClose();
  };
  return (
    <Dialog title={inn ? "Record a payment" : "Record that you paid"} onClose={onClose}>
      <p>{item.title}: {money(rest)} still {inn ? "owed to you" : "to pay"}. Once recorded, it leaves the forecast, so it is never counted twice.</p>
      <form onSubmit={save} noValidate className="grid gap-4">
        <Select label="Which bank row was it?" value={from} onChange={e => setFrom(e.target.value)} options={{ new: "It is not in my bank rows yet", ...Object.fromEntries(matches.map(t => [t.id, `${long(t.date)}, ${t.description}, ${money(Math.abs(t.amount))}`])) }} />
        {from === "new" && <div className="pair"><Field label="Amount" name="amount" money defaultValue={text(rest)} /><Field label="Date" name="date" type="date" max={TODAY} defaultValue={TODAY} /></div>}
        {err && <p className="note bad" role="alert">{err}</p>}
        <button className="btn sm justify-self-start !ml-0">Record it</button>
      </form>
    </Dialog>
  );
}
