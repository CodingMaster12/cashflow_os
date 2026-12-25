"use client";
import { useState } from "react";
import { Field, Select } from "@/components/ui";
import { showMoney } from "@/lib/money";
import { Dialog, Head, money, REPEATS, signed, Tag, toCents, useForecast } from "../bits";
import { plain } from "../csv";
import { long } from "../dates";
import { Drill } from "../Drill";
import { forecast, NONE } from "../engine";
import { Pool } from "../Pool";
import { TODAY } from "../sample";
import { act, newId } from "../store";
import type { Assumptions, Direction, Repeat, Scenario } from "../types";

const DASH = ["10 7", "2 6", "18 6 3 6", "5 4"];
export function Scenarios() {
  const { data, f: base } = useForecast(), [id, setId] = useState(data.scenarios[0]?.id ?? ""), [week, setWeek] = useState<number | null>(null), [adding, setAdding] = useState(false), [draft, setDraft] = useState<{ id: string; a: Assumptions } | null>(null);
  const s = data.scenarios.find(x => x.id === id) ?? data.scenarios[0], a = s ? (draft?.id === s.id ? draft.a : s.assume) : NONE, f = forecast(data, TODAY, a);
  const save = (next: Assumptions, said: string) => { setDraft(null); if (JSON.stringify(next) !== JSON.stringify(s.assume)) act(`set ${s.name}: ${said}`, d => { d.scenarios.find(x => x.id === s.id)!.assume = next; }); };
  const add = (name: string, from?: Scenario) => { const nid = newId(); act(from ? `copied ${from.name}` : `created scenario ${name}`, d => { d.scenarios.push({ id: nid, name, type: from?.type ?? "custom", assume: structuredClone(from?.assume ?? NONE), snapshots: [] }); }); setId(nid); };
  const used = data.categories.filter(c => c.active && data.items.some(i => i.categoryId === c.id)), all = [{ id: "base", name: "Base forecast", f: base }, ...data.scenarios.map(x => ({ id: x.id, name: x.name, f: forecast(data, TODAY, x.id === s?.id ? a : x.assume) }))];
  const slide = (next: Assumptions) => setDraft({ id: s.id, a: next });
  return (
    <>
      <Head title="What if?" sub="Each scenario is a separate copy. Your forecast and bank rows never change."><button className="btn sm" onClick={() => add(`Scenario ${data.scenarios.length + 1}`)}>New scenario</button></Head>
      {s ? <>
        <div className="pills mb-5" role="group" aria-label="Scenario">{data.scenarios.map(x => <button key={x.id} aria-pressed={x.id === s.id} onClick={() => { setId(x.id); setDraft(null); setWeek(null); }}>{x.name}</button>)}</div>
        <Pool f={base} compare={[{ name: s.name, f, dash: DASH[0] }]} week={week ?? f.low.n} onWeek={setWeek} label={`Water: your forecast. Dashed line: ${s.name}.`} />
        <p className="py-4 text-lg font-bold" role="status">{f.low.closing === base.low.closing ? `The lowest point stays at ${money(base.low.closing)}.` : `The lowest point goes from ${money(base.low.closing)} to ${money(f.low.closing)}, in week ${f.low.n}.`} {f.below.length ? `${f.below.length} ${f.below.length === 1 ? "week" : "weeks"} under the reserve.` : "No weeks under the reserve."}</p>
        <div className="duo !mt-2">
          <section className="grid gap-5 content-start"><h3 className="!mb-0">What changes</h3>
            <div className="pair items-end"><Field label="Name" key={s.id + s.name} defaultValue={s.name} maxLength={60} onBlur={e => { const v = e.target.value.trim(); if (v && v !== s.name) act(`renamed ${s.name} to ${v}`, d => { d.scenarios.find(x => x.id === s.id)!.name = v; }); }} />
              <Field label="Reserve for this scenario" key={`${s.id}r${s.assume.reserve}`} money defaultValue={s.assume.reserve === null ? "" : showMoney(plain(s.assume.reserve), { plain: true })} placeholder={showMoney(plain(data.settings.reserve), { plain: true })} onBlur={e => { const v = e.target.value.trim() ? toCents(e.target.value) : null; if (v === null ? !e.target.value.trim() : v >= 0) save({ ...a, reserve: v }, v === null ? "your usual reserve" : `reserve ${money(v)}`); else e.target.value = ""; }} /></div>
            <label className="field"><span>Invoices are paid <b>{a.delayDays === 0 ? "on time" : `${Math.abs(a.delayDays)} days ${a.delayDays > 0 ? "late" : "early"}`}</b></span>
              <input type="range" className="rng" min={-14} max={60} value={a.delayDays} aria-valuetext={`${a.delayDays} days late`} onChange={e => slide({ ...a, delayDays: +e.target.value })} onPointerUp={() => save(a, `invoices ${a.delayDays} days later`)} onKeyUp={() => save(a, `invoices ${a.delayDays} days later`)} onBlur={() => save(a, `invoices ${a.delayDays} days later`)} /></label>
            {used.map(c => { const v = a.pct[c.id] ?? 0, done = () => save({ ...a, pct: Object.fromEntries(Object.entries(a.pct).filter(([, p]) => p)) }, `${c.name} ${v > 0 ? "+" : ""}${v}%`); return (
              <label key={c.id} className="field"><span>{c.name} <b>{v > 0 ? "+" : v < 0 ? "−" : ""}{Math.abs(v)}%</b></span><input type="range" className="rng" min={-50} max={50} step={5} value={v} aria-valuetext={`${v} percent`} onChange={e => slide({ ...a, pct: { ...a.pct, [c.id]: +e.target.value } })} onPointerUp={done} onKeyUp={done} onBlur={done} /></label>); })}
            <div><h4 className="font-bold">Added to this scenario only</h4><ul className="feed">{a.extras.map(x => <li key={x.id}><span>{x.title}, {signed((x.direction === "in" ? 1 : -1) * x.amount)}<br /><span className="text-soft text-sm">{long(x.date)}, {REPEATS[x.repeat].toLowerCase()}</span></span><button className="link !py-1" onClick={() => save({ ...a, extras: a.extras.filter(y => y.id !== x.id) }, `removed ${x.title}`)}>Remove<span className="sr-only"> {x.title}</span></button></li>)}</ul><button className="btn sm line !ml-0 mt-2" onClick={() => setAdding(true)}>Add a purchase or sale</button></div>
            <div className="flex flex-wrap gap-x-6"><button className="link" onClick={() => save(NONE, "back to the base forecast")}>Reset to base</button><button className="link" onClick={() => add(`${s.name} copy`, s)}>Duplicate</button><button className="link" onClick={() => { act(`deleted scenario ${s.name}`, d => { d.scenarios = d.scenarios.filter(x => x.id !== s.id); }); setId(""); }}>Delete</button></div>
          </section>
          <div className="grid gap-8 content-start"><Drill w={f.weeks[(week ?? f.low.n) - 1]} reserve={f.reserve} />
            <section><h3>Saved versions</h3><button className="btn sm line !ml-0" onClick={() => act(`saved version ${s.snapshots.length + 1} of ${s.name}`, d => { const x = d.scenarios.find(y => y.id === s.id)!; x.snapshots.unshift({ id: newId(), at: TODAY, version: x.snapshots.length + 1, low: f.low.closing, lowWeek: f.low.n, end: f.end, weeksBelow: f.below.length }); })}>Save this version</button>
              <ul className="feed mt-3">{s.snapshots.map(v => <li key={v.id}><span>Version {v.version}, {long(v.at)}</span><span className="text-soft">Low {money(v.low)} in week {v.lowWeek}, end {money(v.end)}</span></li>)}</ul></section></div>
        </div>
      </> : <div className="drop"><p className="font-bold text-lg">No scenarios yet.</p><button className="btn sm" onClick={() => add("Customers pay late")}>Make one</button></div>}
      <h3 className="mt-10">Side by side</h3>
      <div className="scroll" tabIndex={0} role="region" aria-label="Scenario comparison"><table className="rows min-w-[720px]"><thead><tr><th>Illustrative scenario</th><th className="r">Lowest cash</th><th className="r">In week</th><th className="r">Weeks under reserve</th><th className="r">Total in</th><th className="r">Total out</th><th className="r">End of week 13</th></tr></thead><tbody>
        {all.map(x => <tr key={x.id} className={x.id === s?.id ? "on" : ""}><td><b>{x.name}</b> {x.f.tone !== "healthy" && <Tag tone={x.f.tone === "short" ? "r" : "a"}>{x.f.tone === "short" ? "Overdrawn" : "Low"}</Tag>}</td><td className="r">{money(x.f.low.closing)}</td><td className="r">{x.f.low.n}</td><td className="r">{x.f.below.length}</td><td className="r">{money(x.f.totalIn)}</td><td className="r">{money(x.f.totalOut)}</td><td className="r">{money(x.f.end)}</td></tr>)}
      </tbody></table></div>
      <p className="hint pt-4">Scenarios show what your own assumptions would do. They are not predictions.</p>
      {adding && <Extra onClose={() => setAdding(false)} onAdd={x => save({ ...a, extras: [...a.extras, x] }, `added ${x.title}, ${money(x.amount)}`)} />}
    </>
  );
}
function Extra({ onClose, onAdd }: { onClose: () => void; onAdd: (x: Assumptions["extras"][number]) => void }) {
  const [err, setErr] = useState("");
  return (
    <Dialog title="Add to this scenario" onClose={onClose}>
      <form noValidate className="grid gap-4" onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget), g = (n: string) => String(f.get(n) ?? "").trim(), v = toCents(g("amount")); if (!g("title") || !v || v < 0 || !g("date")) return setErr("Fill in a name, an amount above zero and a date."); onAdd({ id: newId(), title: g("title"), direction: g("dir") as Direction, amount: v, date: g("date"), repeat: g("repeat") as Repeat }); onClose(); }}>
        <div className="pair"><Field label="Name" name="title" placeholder="New van" maxLength={80} /><Select label="Direction" name="dir" options={{ out: "Money out", in: "Money in" }} /></div>
        <div className="pair"><Field label="Amount" name="amount" money /><Field label="Date" name="date" type="date" min={TODAY} defaultValue={TODAY} /></div>
        <Select label="Repeats" name="repeat" options={REPEATS} />{err && <p className="note bad" role="alert">{err}</p>}<button className="btn sm justify-self-start !ml-0">Add it</button>
      </form>
    </Dialog>
  );
}
