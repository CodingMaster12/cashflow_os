"use client";
import Link from "next/link";
import { useState } from "react";
import { Head, money, signed, Tag, useForecast } from "../bits";
import { Drill } from "../Drill";
import { diffDays, long, short } from "../dates";
import { categoryOf, forecast, insights, isOpen, left } from "../engine";
import { PayDialog, ItemDialog } from "../ItemDialogs";
import { Pool, type Moving } from "../Pool";
import { TODAY } from "../sample";
import { useDemo } from "../store";
import type { CashItem } from "../types";

export const headline = (f: ReturnType<typeof forecast>) => (f.tone === "healthy" ? "You stay above your reserve for 13 weeks" : f.tone === "tight" ? `Week ${f.below[0].n} dips under your reserve` : `Week ${f.weeks.find(w => w.closing < 0)!.n} runs out of cash`);
/** The one-off items big enough to be worth dragging. */
export const floats = (items: CashItem[], end: string) => items.filter(i => isOpen(i) && i.repeat === "none" && i.date >= TODAY && i.date <= end).sort((a, b) => left(b) - left(a)).slice(0, 5);

export function Overview() {
  const { data } = useForecast(), { audit } = useDemo(), [moving, setMoving] = useState<Moving>(null), [picked, setPicked] = useState<number | null>(null), [pay, setPay] = useState<CashItem | null>(null), [edit, setEdit] = useState<CashItem | null>(null);
  const live = moving ? { ...data, items: data.items.map(i => (i.id === moving.id ? { ...i, date: moving.date } : i)) } : data, f = forecast(live, TODAY), week = picked ?? f.low.n;
  const bill = f.weeks.flatMap(w => w.lines).filter(l => l.amount <= -500000 && l.kind !== "payroll")[0], risk = insights(live, f, TODAY, { money, day: short }).find(i => i.id === "low")!;
  const max = Math.max(...f.weeks.flatMap(w => [w.confirmedIn + w.expectedIn, w.confirmedOut + w.expectedOut]), 1), last = data.txns.filter(t => t.source === "import").reduce((m, t) => (t.date > m ? t.date : m), ""), batch = data.batches[0], bare = data.txns.filter(t => !categoryOf(t) && !t.fix.excluded).length;
  return (
    <>
      <Head title={headline(f)} sub={`Forecast as of ${long(TODAY)}. Bank rows are actual; everything after today is an estimate.`} />
      {f.late.map(i => <div key={i.id} className="note mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-1"><span>{i.title} ({money(left(i))}) was expected {long(i.date)}. It is not in your forecast until you give it a new date.</span><span className="flex gap-5"><button className="link !py-1" onClick={() => setEdit(i)}>Set a new date</button><button className="link !py-1" onClick={() => setPay(i)}>{i.direction === "in" ? "It was paid" : "I paid it"}</button></span></div>)}
      <dl className="figs !mt-0">
        <div><dt>Cash today</dt><dd>{money(f.cash)}</dd><dd className="under">Actual, {short(TODAY)}</dd></div>
        <div><dt>Lowest point</dt><dd>{money(f.low.closing)}</dd><dd className="under">Estimate, week {f.low.n}</dd></div>
        <div><dt>End of week 13</dt><dd>{money(f.end)}</dd><dd className="under">Estimate, {short(f.weeks[12].end)}</dd></div>
        <div><dt>Next large bill</dt><dd>{bill ? money(-bill.amount) : "None"}</dd><dd className="under">{bill ? `${bill.title}, ${short(bill.date)}` : "Nothing over $5,000 in 13 weeks"}</dd></div>
      </dl>
      <Pool f={f} week={week} onWeek={setPicked} items={floats(data.items, f.weeks[12].end)} moving={moving} onMoving={m => { setMoving(m); if (!m) setPicked(null); }} label={{ healthy: "Above reserve", tight: "Below reserve", short: "Overdrawn" }[f.tone]} />
      <p className="hint pt-2">Drag a tag to a different week, or focus it and use the arrow keys. Every move can be undone.</p>
      <div className="duo">
        <Drill w={f.weeks[week - 1]} reserve={f.reserve} />
        <div className="grid gap-7 content-start">
          <section><h3>{risk.level === "fine" ? "Biggest risk" : "Watch this"}</h3><p className="font-bold">{risk.title}</p><p className="text-soft">{risk.why}</p><p className="pt-2"><Link className="font-bold underline underline-offset-3" href="/demo/insights">All insights</Link></p></section>
          <section><h3>How fresh is this?</h3><dl className="text-[15px]">{[["Last bank row", last ? `${long(last)} (${diffDays(last, TODAY)} days ago)` : "None yet"], ["Last import", batch ? `${batch.filename}, ${long(batch.at.slice(0, 10))}` : "None yet"], ["Rows without a category", String(bare)], ["Items not confirmed", String(data.items.filter(i => i.status === "expected").length)]].map(([k, v]) => <div key={k} className="flex justify-between gap-5 border-t border-line py-2"><dt className="text-soft">{k}</dt><dd className="text-right font-semibold break-words">{v}</dd></div>)}</dl></section>
        </div>
      </div>
      <div className="duo">
        <section><h3>In and out each week</h3><table className="rows"><thead><tr><th>Week</th><th>In (solid), out (striped)</th><th className="r">Net</th></tr></thead><tbody>
          {f.weeks.map(w => { const i = w.confirmedIn + w.expectedIn, o = w.confirmedOut + w.expectedOut; return <tr key={w.n}><td>{w.n}<span className="sr-only">, in {money(i)}, out {money(o)}</span></td><td className="w-full"><span className="flow" style={{ width: `${i / max * 100}%` }} /><span className="flow o mt-1" style={{ width: `${o / max * 100}%` }} /></td><td className="r">{signed(i - o)}</td></tr>; })}
        </tbody></table></section>
        <section><h3>Recent activity</h3><ol className="feed">{audit.slice(0, 6).map(e => <li key={e.id}><span>{e.actor} {e.text}</span></li>)}</ol><p className="pt-2"><Link className="font-bold underline underline-offset-3" href="/demo/audit-log">See the full audit log</Link></p></section>
      </div>
      <p className="hint pt-8">{f.weeks.flatMap(w => w.lines).filter(l => l.changed).length > 0 && <><Tag>Date changed</Tag> marks anything you moved. </>}Estimates for planning. Not accounting, tax, lending, legal or investment advice.</p>
      {pay && <PayDialog item={pay} onClose={() => setPay(null)} />}{edit && <ItemDialog item={edit} onClose={() => setEdit(null)} />}
    </>
  );
}
