"use client";
import { useState } from "react";
import { Field, Select } from "@/components/ui";
import { DAYS, INDUSTRIES, MONTHS, PROVINCES } from "@/lib/options";
import { download, Head, money, text, toCents } from "@/book/bits";
import { useBook } from "@/book/context";
import { SAMPLE_NOTE } from "@/book/csv";
import { long } from "@/book/dates";
import { Records } from "@/book/Records";
import { resetDemo, useDemo } from "./DemoBook";
import { TODAY } from "./sample";


export function Settings() {
  const { data, run } = useBook(), { audit } = useDemo(), s = data.settings, [err, setErr] = useState<Record<string, string>>({}), [sure, setSure] = useState(false);
  const submit = (go: (g: (n: string) => string, form: HTMLFormElement) => { [k: string]: string | undefined } | void) => (e: React.FormEvent<HTMLFormElement>) => { e.preventDefault(); const form = e.currentTarget, f = new FormData(form); setErr((go(n => String(f.get(n) ?? "").trim(), form) ?? {}) as Record<string, string>); };
  return (
    <>
      <Head title="Settings" sub="Every change is recorded in the audit log." />
      <section className="panel"><div><h3>Opening cash</h3><p className="hint">Your real bank balance at the end of a day. Everything else is counted from it.</p></div><div className="grid gap-5"><p><b className="font-display text-3xl">{money(s.opening.amount)}</b><br />at the end of {long(s.opening.asOf)}</p>
        <form noValidate key={s.opening.amount + s.opening.asOf} onSubmit={submit((g, form) => { const v = toCents(g("cash")); if (v === null) return { cash: "Enter an amount, like 24,000." }; if (!g("asOf") || g("asOf") > TODAY) return { asOf: "Pick today or an earlier date." }; if (!g("why")) return { why: "Say why it is changing." }; void run({ do: "opening", amount: v, asOf: g("asOf"), reason: g("why") }); form.reset(); })}>
          <div className="pair"><Field label="New balance" name="cash" money error={err.cash} /><Field label="At the end of" name="asOf" type="date" max={TODAY} defaultValue={s.opening.asOf} error={err.asOf} /></div><Field label="Why is it changing?" name="why" error={err.why} maxLength={500} /><div><button className="btn sm !ml-0">Update opening cash</button></div></form>
        {data.openings.length > 1 && <div><h4 className="font-bold">Earlier figures</h4><ul className="feed">{data.openings.slice(1).map((o, i) => <li key={i}><span>{money(o.amount)} at the end of {long(o.asOf)}</span><q>{o.reason}</q></li>)}</ul></div>}</div></section>
      <section className="panel"><div><h3>Reserve</h3><p className="hint">The line you do not want to go below.</p></div>
        <form noValidate key={s.reserve} onSubmit={submit(g => { const v = toCents(g("reserve")); if (v === null || v < 0) return { reserve: "Enter an amount, or 0." }; if (v !== s.reserve) void run({ do: "settings", set: { reserve: v }, said: `changed the reserve from ${money(s.reserve)} to ${money(v)}` }); })}><Field label="Reserve" name="reserve" money defaultValue={text(s.reserve)} error={err.reserve} /><div><button className="btn sm !ml-0">Save reserve</button></div></form></section>
      <section className="panel"><div><h3>Business</h3><p className="hint">The week start decides which week a payment lands in.</p></div>
        <form noValidate key={JSON.stringify([s.name, s.industry, s.province, s.weekStart, s.fiscalMonth])} onSubmit={submit(g => { if (!g("name")) return { name: "Enter a name." }; void run({ do: "settings", set: { name: g("name"), industry: g("industry"), province: g("province"), weekStart: +g("week"), fiscalMonth: +g("month") }, said: "changed the business details" }); })}>
          <Field label="Name" name="name" defaultValue={s.name} maxLength={120} error={err.name} /><div className="pair"><Select label="Trade" name="industry" options={INDUSTRIES} defaultValue={s.industry} /><Select label="Province" name="province" options={PROVINCES} defaultValue={s.province} /><Select label="Week starts" name="week" options={DAYS} defaultValue={String(s.weekStart)} /><Select label="Fiscal year starts" name="month" options={MONTHS} defaultValue={String(s.fiscalMonth)} /></div><div><button className="btn sm !ml-0">Save business</button></div></form></section>
      <Records />
      <section className="panel"><div><h3>People</h3><p className="hint">Owner, admin, member and viewer.</p></div><p>Inviting staff needs a real account, so it is not part of this demo.</p></section>
      <section className="panel"><div><h3>Your data</h3><p className="hint">This demo lives in your browser only.</p></div><div className="flex flex-wrap gap-2 content-start"><button className="btn sm !ml-0" onClick={() => download(`cashflow-sample-${TODAY}.json`, JSON.stringify({ notice: SAMPLE_NOTE, ...data, audit }, null, 2), "application/json")}>Download everything</button>
        {sure ? <><button className="btn sm" onClick={() => { resetDemo(); setSure(false); }}>Yes, start over</button><button className="btn sm line" onClick={() => setSure(false)}>Keep my changes</button></> : <button className="btn sm line" onClick={() => setSure(true)}>Reset the demo</button>}</div></section>
    </>
  );
}
