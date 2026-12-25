"use client";
import Link from "next/link";
import { useState } from "react";
import { Tank } from "@/components/Tank";
import { Head, money, signed, Tag } from "../bits";
import { useForecast } from "../context";
import { Drill } from "../Drill";
import { diffDays, long, short } from "../dates";
import { facts, insights, isEmpty, isOpen, left, outlook, withMoved } from "../engine";
import { PayDialog, ItemDialog } from "../ItemDialogs";
import { Pool, type Moving } from "../Pool";
import type { CashItem, Forecast, Kind } from "../types";

export const headline = (f: Forecast) => (isEmpty(f) ? (f.cash < 0 ? `You are ${money(-f.cash)} overdrawn` : f.cash < f.reserve ? `You are ${money(f.reserve - f.cash)} under your reserve` : f.cash === f.reserve ? "You are right at your reserve" : `You have ${money(f.cash - f.reserve)} above your reserve`) : f.tone === "healthy" ? "You stay above your reserve for 13 weeks" : f.tone === "tight" ? `Week ${f.below[0].n} dips under your reserve` : `Week ${f.weeks.find(w => w.closing < 0)!.n} runs out of cash`);
/** The one-off items big enough to be worth dragging. */
export const floats = (items: CashItem[], today: string, end: string) => items.filter(i => isOpen(i) && i.repeat === "none" && i.date >= today && i.date <= end).sort((a, b) => left(b) - left(a)).slice(0, 5);

export function Overview() {
  const { data, today, base, canEdit, activity } = useForecast(), [moving, setMoving] = useState<Moving>(null), [picked, setPicked] = useState<number | null>(null), [pay, setPay] = useState<CashItem | null>(null), [edit, setEdit] = useState<CashItem | null>(null), [adding, setAdding] = useState<Kind | null>(null);
  const live = withMoved(data, moving), f = outlook(live, today), { last, bare } = facts(data), empty = isEmpty(f) && !f.late.length, { asOf } = data.settings.opening, week = picked ?? f.low.n;
  const bill = f.weeks.flatMap(w => w.lines).filter(l => l.amount <= -500000 && l.kind !== "payroll")[0], risk = insights(live, f, today, { money, day: short }).find(i => i.id === "low")!;
  const max = Math.max(...f.weeks.flatMap(w => [w.confirmedIn + w.expectedIn, w.confirmedOut + w.expectedOut]), 1), batch = data.batches[0];
  const recent = <section><h3>Recent activity</h3><ol className="feed">{activity.slice(0, 6).map(e => <li key={e.id}><span className="break-words">{e.text}</span></li>)}</ol><p className="pt-2"><Link className="font-bold underline underline-offset-3" href={`${base}/audit-log`}>See the full audit log</Link></p></section>;
  const cashFrom = last > asOf ? `Actual, bank rows to ${short(last)}` : `Actual, your balance on ${short(asOf)}`;
  if (empty) return (
    <>
      <Head title={headline(f)} sub={`${cashFrom}. There is no forecast yet, because nothing is expected in or out.`} />
      <Tank cash={f.cash / 100} reserve={f.reserve / 100} cashLabel={`Cash ${money(f.cash)}`} reserveLabel={`Reserve ${money(f.reserve)}`} tone={f.tone} />
      <div className="duo">
        <section><h3>{canEdit ? "Build your 13 weeks" : "Nothing here yet"}</h3>
          {canEdit ? <ol className="feed">{([["Add what customers owe you", "Each unpaid invoice, with the day you really expect the money.", <button key="a" className="btn sm line" onClick={() => setAdding("invoice")}>Add an invoice</button>], ["Add payroll, rent and bills", "Enter a repeating one once, and it lands in every week it falls due.", <button key="b" className="btn sm line" onClick={() => setAdding("payroll")}>Add payroll</button>], ["Bring in your bank rows", "A CSV from your bank’s website. We never ask for your bank login.", <Link key="c" className="btn sm line" href={`${base}/imports`}>Import a CSV</Link>]] as const).map(([t, why, go], i) => <li key={t} className="items-center"><span><b>{i + 1}. {t}</b><br /><span className="text-soft text-[15px]">{why}</span></span>{go}</li>)}</ol>
            : <p>An owner, admin or member can add invoices, bills and bank rows. You will see the forecast here once they do.</p>}</section>
        {recent}
      </div>
      {adding && <ItemDialog kind={adding} onClose={() => setAdding(null)} />}
    </>
  );
  return (
    <>
      <Head title={headline(f)} sub={`Forecast as of ${long(today)}. Bank rows are actual; everything after today is an estimate.`} />
      {f.late.map(i => <div key={i.id} className="note mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-1"><span>{i.title} ({money(left(i))}) was expected {long(i.date)}. It is not in your forecast until you give it a new date.</span>{canEdit && <span className="flex gap-5"><button className="link !py-1" onClick={() => setEdit(i)}>Set a new date</button><button className="link !py-1" onClick={() => setPay(i)}>{i.direction === "in" ? "It was paid" : "I paid it"}</button></span>}</div>)}
      <dl className="figs !mt-0">
        <div><dt>Cash today</dt><dd>{money(f.cash)}</dd><dd className="under">{cashFrom}</dd></div>
        <div><dt>Lowest point</dt><dd>{money(f.low.closing)}</dd><dd className="under">Estimate, week {f.low.n}</dd></div>
        <div><dt>End of week 13</dt><dd>{money(f.end)}</dd><dd className="under">Estimate, {short(f.weeks[12].end)}</dd></div>
        <div><dt>Next large bill</dt><dd>{bill ? money(-bill.amount) : "None"}</dd><dd className="under">{bill ? `${bill.title}, ${short(bill.date)}` : "Nothing over $5,000 in 13 weeks"}</dd></div>
      </dl>
      <Pool f={f} week={week} onWeek={setPicked} items={floats(data.items, today, f.weeks[12].end)} moving={moving} onMoving={m => { setMoving(m); if (!m) setPicked(null); }} label={{ healthy: "Above reserve", tight: "Below reserve", short: "Overdrawn" }[f.tone]} />
      {canEdit && <p className="hint pt-2">Drag a tag to a different week, or focus it and use the arrow keys. Every move can be undone.</p>}
      <div className="duo">
        <Drill w={f.weeks[week - 1]} reserve={f.reserve} />
        <div className="grid gap-7 content-start">
          <section><h3>{risk.level === "fine" ? "Biggest risk" : "Watch this"}</h3><p className="font-bold">{risk.title}</p><p className="text-soft">{risk.why}</p><p className="pt-2"><Link className="font-bold underline underline-offset-3" href={`${base}/insights`}>All insights</Link></p></section>
          <section><h3>How fresh is this?</h3><dl className="text-[15px]">{[["Last bank row", last ? `${long(last)} (${((n: number) => (n === 0 ? "today" : n === 1 ? "yesterday" : `${n} days ago`))(diffDays(last, today))})` : "None yet"], ["Last import", batch ? `${batch.filename}, ${long(batch.at.slice(0, 10))}` : "None yet"], ["Rows without a category", String(bare)], ["Items not confirmed", String(data.items.filter(i => i.status === "expected").length)]].map(([k, v]) => <div key={k} className="flex justify-between gap-5 border-t border-line py-2"><dt className="text-soft">{k}</dt><dd className="text-right font-semibold break-words">{v}</dd></div>)}</dl></section>
        </div>
      </div>
      <div className="duo">
        <section><h3>In and out each week</h3><table className="rows"><thead><tr><th>Week</th><th>In (solid), out (striped)</th><th className="r">Net</th></tr></thead><tbody>
          {f.weeks.map(w => { const i = w.confirmedIn + w.expectedIn, o = w.confirmedOut + w.expectedOut; return <tr key={w.n}><td>{w.n}<span className="sr-only">, in {money(i)}, out {money(o)}</span></td><td className="w-full"><span className="flow" style={{ width: `${i / max * 100}%` }} /><span className="flow o mt-1" style={{ width: `${o / max * 100}%` }} /></td><td className="r">{signed(i - o)}</td></tr>; })}
        </tbody></table></section>
        {recent}
      </div>
      <p className="hint pt-8">{f.weeks.flatMap(w => w.lines).filter(l => l.changed).length > 0 && <><Tag>Date changed</Tag> marks anything you moved. </>}Estimates for planning. Not accounting, tax, lending, legal or investment advice.</p>
      {pay && <PayDialog item={pay} onClose={() => setPay(null)} />}{edit && <ItemDialog item={edit} onClose={() => setEdit(null)} />}
    </>
  );
}
