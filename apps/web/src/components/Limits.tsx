"use client";
import { useState } from "react";
import { setLimits } from "@/app/actions/work";
import { mayManage } from "@/lib/may";
import type { Brief, Workspace } from "@/lib/types";
import { Dial, useAct } from "./ui";

const ALONE = [["weekly_search", "Search and re-score every week"], ["build_alone", "Start building once a price is agreed"]] as const;
const NEVER = ["Put a change live", "Email a customer", "Spend money"];

export function Limits({ w, brief }: { w: Workspace; brief: Brief }) {
  const [now, setNow] = useState({ weekly_search: brief.weekly_search, build_alone: brief.build_alone, monthly_limit: brief.monthly_limit }), [saved, setSaved] = useState(now), { pending, act } = useAct(), off = !mayManage(w);
  const save = (next: typeof now) => {
    if (next.monthly_limit === saved.monthly_limit && next.weekly_search === saved.weekly_search && next.build_alone === saved.build_alone) return;
    setNow(next); setSaved(next);
    act(() => setLimits(w.id, next), "Saved.", failed => { if (failed) { setNow(saved); setSaved(saved); } });
  };
  return (
    <>
      <section><h2 className="h2">What it may do alone</h2>
        {ALONE.map(([k, n]) => <div key={k} className="set"><b>{n}</b><div className="seg" role="group" aria-label={n}>{[[false, "Ask me"], [true, "Do it, tell me"]].map(([v, t]) => <button key={String(v)} type="button" disabled={off || pending} aria-pressed={now[k] === v} onClick={() => save({ ...now, [k]: v })}>{t}</button>)}</div></div>)}
        {NEVER.map(n => <div key={n} className="set"><b>{n}</b><span className="small">Always asks</span></div>)}</section>
      <section><h2 className="h2">Most to spend on AI</h2><Dial label="A month" min={0} max={100} step={5} value={Math.min(now.monthly_limit, 100)} shown={`$${now.monthly_limit}`} disabled={off} onChange={v => setNow({ ...now, monthly_limit: v })} onDone={() => save(now)} hint="At $0 the helper only takes work that costs nothing extra. At the limit, work waits until next month." /></section>
    </>
  );
}
