"use client";
import { useState } from "react";
import { download, Head, money, Tag } from "../bits";
import { useBook } from "../context";
import { plain, SAMPLE_NOTE, toCsv } from "../csv";
import { long, short } from "../dates";
import { Drill } from "../Drill";
import { isEmpty, outlook, withMoved } from "../engine";
import { Pool, type Moving } from "../Pool";
import { floats, headline } from "./Overview";

export function Forecast() {
  const { data, today, sample, canEdit } = useBook(), [moving, setMoving] = useState<Moving>(null), [picked, setPicked] = useState<number | null>(null);
  const f = outlook(withMoved(data, moving), today), week = picked ?? f.low.n;
  const save = () => download(`forecast-${today}.csv`, toCsv([...(sample ? [[SAMPLE_NOTE]] : []), [`13-week cash forecast for ${data.settings.name}, as of ${today}. Estimates only. CAD.`], ["Week", "From", "To", "Opening cash", "Confirmed in", "Expected in", "Confirmed out", "Expected out", "Closing cash", "Reserve"],
    ...f.weeks.map(w => [w.n, w.start, w.end, plain(w.opening), plain(w.confirmedIn), plain(w.expectedIn), plain(w.confirmedOut), plain(w.expectedOut), plain(w.closing), plain(f.reserve)]), [], ["Week", "Date", "Item", "Type", "Status", "Amount"], ...f.weeks.flatMap(w => w.lines.map(l => [w.n, l.date, l.title, l.kind, l.status, plain(l.amount)]))]));
  return (
    <>
      <Head title="13-week forecast" sub={`${headline(f)}. ${isEmpty(f) ? "Nothing is expected in or out yet. " : ""}As of ${long(today)}.`}><button className="btn sm" onClick={save}>Export CSV</button><button className="btn sm line" onClick={() => print()}>Print or save as PDF</button></Head>
      <p className="only-print mb-3">{sample ? "Sample data, not real company financials. " : `${data.settings.name}. `}Estimates for planning only.</p>
      <Pool f={f} week={week} onWeek={setPicked} items={floats(data.items, today, f.weeks[12].end)} moving={moving} onMoving={m => { setMoving(m); if (!m) setPicked(null); }} label="Closing cash each week" />
      {canEdit && floats(data.items, today, f.weeks[12].end).length > 0 && <p className="hint pt-2">Drag a tag to a different week, or focus it and use the arrow keys.</p>}
      <div className="mt-7"><Drill w={f.weeks[week - 1]} reserve={f.reserve} /></div>
      <h3 className="mt-9">Every week</h3>
      <div className="scroll" tabIndex={0} role="region" aria-label="Weekly figures"><table className="rows min-w-[760px]"><thead><tr><th>Week</th><th>From</th><th className="r">Opening</th><th className="r">Confirmed in</th><th className="r">Expected in</th><th className="r">Confirmed out</th><th className="r">Expected out</th><th className="r">Closing</th></tr></thead><tbody>
        {f.weeks.map(w => <tr key={w.n} data-w={w.n} className={w.n === week ? "on" : ""} onClick={() => setPicked(w.n)}><td><button className="font-bold underline underline-offset-3 cursor-pointer min-w-8 text-left">{w.n}</button></td><td className="whitespace-nowrap">{short(w.start)}</td><td className="r">{money(w.opening)}</td><td className="r">{money(w.confirmedIn)}</td><td className="r">{money(w.expectedIn)}</td><td className="r">{money(w.confirmedOut)}</td><td className="r">{money(w.expectedOut)}</td><td className="r"><b>{money(w.closing)}</b>{w.closing < 0 ? <> <Tag tone="r">Overdrawn</Tag></> : w.closing < f.reserve ? <> <Tag tone="a">Low</Tag></> : null}</td></tr>)}
        <tr><td colSpan={3}><b>13 weeks</b></td><td className="r" colSpan={2}>{money(f.totalIn)} in</td><td className="r" colSpan={2}>{money(f.totalOut)} out</td><td className="r"><b>{money(f.end)}</b></td></tr>
      </tbody></table></div>
      <p className="hint pt-4">Closing = opening + money in − money out. Next week opens where this one closes.</p>
    </>
  );
}
