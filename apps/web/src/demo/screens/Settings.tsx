"use client";
import { useState } from "react";
import { Field, Select } from "@/components/ui";
import { showMoney } from "@/lib/money";
import { DAYS, INDUSTRIES, MONTHS, PROVINCES } from "@/lib/options";
import { catName, download, Head, money, toCents, useForecast } from "../bits";
import { plain } from "../csv";
import { long } from "../dates";
import { categoryOf } from "../engine";
import { TODAY } from "../sample";
import { act, newId, resetDemo, useDemo } from "../store";
import type { Category } from "../types";

const ORDER = [["A date or amount you changed by hand", "Always wins"], ["An item you marked confirmed", ""], ["The expected date on an invoice or bill", ""], ["A repeating rule", ""], ["A scenario’s changes", "On top of all of the above, in that scenario only"], ["A default category", "Used when nothing else is set"]];
const txt = (c: number) => showMoney(plain(c), { plain: true });

export function Settings() {
  const { data } = useForecast(), { audit } = useDemo(), s = data.settings, [err, setErr] = useState<Record<string, string>>({}), [sure, setSure] = useState(false);
  const submit = (go: (g: (n: string) => string, form: HTMLFormElement) => { [k: string]: string | undefined } | void) => (e: React.FormEvent<HTMLFormElement>) => { e.preventDefault(); const form = e.currentTarget, f = new FormData(form); setErr((go(n => String(f.get(n) ?? "").trim(), form) ?? {}) as Record<string, string>); };
  return (
    <>
      <Head title="Settings" sub="Every change is recorded in the audit log." />
      <section className="panel"><div><h3>Opening cash</h3><p className="hint">Your real bank balance at the end of a day. Everything else is counted from it.</p></div><div className="grid gap-5"><p><b className="font-display text-3xl">{money(s.opening.amount)}</b><br />at the end of {long(s.opening.asOf)}</p>
        <form noValidate key={s.opening.amount + s.opening.asOf} onSubmit={submit((g, form) => { const v = toCents(g("cash")); if (v === null) return { cash: "Enter an amount, like 24,000." }; if (!g("asOf") || g("asOf") > TODAY) return { asOf: "Pick today or an earlier date." }; if (!g("why")) return { why: "Say why it is changing." }; act(`set opening cash to ${money(v)} at the end of ${long(g("asOf"))}`, d => { d.settings.opening = { amount: v, asOf: g("asOf") }; d.openings.unshift({ amount: v, asOf: g("asOf"), reason: g("why") }); }, g("why")); form.reset(); })}>
          <div className="pair"><Field label="New balance" name="cash" money error={err.cash} /><Field label="At the end of" name="asOf" type="date" max={TODAY} defaultValue={s.opening.asOf} error={err.asOf} /></div><Field label="Why is it changing?" name="why" error={err.why} maxLength={500} /><div><button className="btn sm !ml-0">Update opening cash</button></div></form>
        {data.openings.length > 1 && <div><h4 className="font-bold">Earlier figures</h4><ul className="feed">{data.openings.slice(1).map((o, i) => <li key={i}><span>{money(o.amount)} at the end of {long(o.asOf)}</span><q>{o.reason}</q></li>)}</ul></div>}</div></section>
      <section className="panel"><div><h3>Reserve</h3><p className="hint">The line you do not want to go below.</p></div>
        <form noValidate key={s.reserve} onSubmit={submit(g => { const v = toCents(g("reserve")); if (v === null || v < 0) return { reserve: "Enter an amount, or 0." }; if (v !== s.reserve) act(`changed the reserve from ${money(s.reserve)} to ${money(v)}`, d => { d.settings.reserve = v; }); })}><Field label="Reserve" name="reserve" money defaultValue={txt(s.reserve)} error={err.reserve} /><div><button className="btn sm !ml-0">Save reserve</button></div></form></section>
      <section className="panel"><div><h3>Business</h3><p className="hint">The week start decides which week a payment lands in.</p></div>
        <form noValidate key={JSON.stringify([s.name, s.industry, s.province, s.weekStart, s.fiscalMonth])} onSubmit={submit(g => { if (!g("name")) return { name: "Enter a name." }; act("changed the business details", d => { Object.assign(d.settings, { name: g("name"), industry: g("industry"), province: g("province"), weekStart: +g("week"), fiscalMonth: +g("month") }); }); })}>
          <Field label="Name" name="name" defaultValue={s.name} maxLength={120} error={err.name} /><div className="pair"><Select label="Trade" name="industry" options={INDUSTRIES} defaultValue={s.industry} /><Select label="Province" name="province" options={PROVINCES} defaultValue={s.province} /><Select label="Week starts" name="week" options={DAYS} defaultValue={String(s.weekStart)} /><Select label="Fiscal year starts" name="month" options={MONTHS} defaultValue={String(s.fiscalMonth)} /></div><div><button className="btn sm !ml-0">Save business</button></div></form></section>
      <section className="panel"><div><h3>Categories</h3><p className="hint">Hide the ones you do not use. Old rows keep them.</p></div><div className="grid gap-4">
        <ul className="feed">{data.categories.map(c => { const n = data.txns.filter(t => categoryOf(t) === c.id).length; return <li key={c.id}><span className={c.active ? "" : "text-soft"}><b className="font-semibold">{c.name}</b><br /><span className="text-soft text-sm">{{ in: "Money in", out: "Money out", both: "In or out" }[c.direction]}, {n} {n === 1 ? "row" : "rows"}</span></span><button className="link" onClick={() => act(`${c.active ? "hid" : "brought back"} the category ${c.name}`, d => { d.categories.find(x => x.id === c.id)!.active = !c.active; })}>{c.active ? "Hide" : "Show"}<span className="sr-only"> {c.name}</span></button></li>; })}</ul>
        <form noValidate onSubmit={submit((g, form) => { if (!g("cat")) return { cat: "Enter a name." }; if (data.categories.some(c => c.name.toLowerCase() === g("cat").toLowerCase())) return { cat: "You already have that one." }; act(`added the category ${g("cat")}`, d => { d.categories.push({ id: newId(), name: g("cat"), direction: g("dir") as Category["direction"], active: true }); }); form.reset(); })}><div className="pair"><Field label="New category" name="cat" maxLength={60} error={err.cat} /><Select label="Used for" name="dir" options={{ out: "Money out", in: "Money in", both: "Both" }} /></div><div><button className="btn sm !ml-0">Add category</button></div></form></div></section>
      <section className="panel"><div><h3>Filing rules</h3><p className="hint">Applied to new imports. Add one from any transaction.</p></div>
        {data.rules.length ? <ul className="feed">{data.rules.map(r => <li key={r.id}><span className={r.on ? "" : "text-soft"}>“{r.contains}” goes to <b>{catName(data, r.categoryId)}</b>{!r.on && " (off)"}</span><button className="link" onClick={() => act(`turned ${r.on ? "off" : "on"} the rule for “${r.contains}”`, d => { d.rules.find(x => x.id === r.id)!.on = !r.on; })}>Turn {r.on ? "off" : "on"}<span className="sr-only"> rule for {r.contains}</span></button></li>)}</ul> : <p>No rules yet.</p>}</section>
      <section className="panel"><div><h3>Which value wins</h3><p className="hint">When two sources disagree, the higher one is used. This order is fixed.</p></div><ol className="feed list-decimal">{ORDER.map(([a, b], i) => <li key={a}><span><b>{i + 1}.</b> {a}</span>{b && <span className="text-soft text-[15px]">{b}</span>}</li>)}</ol></section>
      <section className="panel"><div><h3>People</h3><p className="hint">Owner, admin, member and viewer.</p></div><p>Inviting staff needs a real account, so it is not part of this demo.</p></section>
      <section className="panel"><div><h3>Your data</h3><p className="hint">This demo lives in your browser only.</p></div><div className="flex flex-wrap gap-2 content-start"><button className="btn sm !ml-0" onClick={() => download(`cashflow-sample-${TODAY}.json`, JSON.stringify({ notice: "Sample data - not real company financials", ...data, audit }, null, 2), "application/json")}>Download everything</button>
        {sure ? <><button className="btn sm" onClick={() => { resetDemo(); setSure(false); }}>Yes, start over</button><button className="btn sm line" onClick={() => setSure(false)}>Keep my changes</button></> : <button className="btn sm line" onClick={() => setSure(true)}>Reset the demo</button>}</div></section>
    </>
  );
}
