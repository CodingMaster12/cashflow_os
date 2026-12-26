"use client";
import Link from "next/link";
import { useState } from "react";
import { changeOpening } from "@/app/actions/work";
import type { Ready } from "@/lib/api";
import { mayEdit } from "@/lib/may";
import { ranked } from "@/lib/score";
import { FIELDS } from "@/lib/stages";
import { Chart } from "./Chart";
import { OpeningSide } from "./OpeningParts";
import { useAct } from "./ui";

export function Identify({ w }: { w: Ready }) {
  const list = ranked(w.openings, w.brief.weights), dropped = w.openings.filter(o => o.dropped), [id, pick] = useState(w.brief.chosen_opening ?? list[0]?.id), { pending, act } = useAct();
  const o = list.find(i => i.id === id) ?? list[0];
  return (
    <>
      {o ? <div className="split"><Chart openings={list} picked={o.id} onPick={pick} label="Openings drawn as islands. Choose one to read about it." />
        <OpeningSide o={o}><Link className="btn s" href={`/app/openings/${o.id}`}>See the evidence</Link></OpeningSide></div> : <p className="lead empty">Every opening is dropped. Bring one back below, or ask for new ones.</p>}
      <div className="lists three">{Object.entries(FIELDS).map(([k, n]) => { const mine = list.filter(i => i.field === k); return mine.length > 0 && <div key={k}><h2 className="h2">{n}</h2><ul>{mine.map(i => <li key={i.id}><Link className="k" href={`/app/openings/${i.id}`}>{i.title}</Link><br /><span className="small">{i.who}</span></li>)}</ul></div>; })}</div>
      {dropped.length > 0 && <section className="far"><h2 className="h2">Dropped</h2><ul className="lst">{dropped.map(i => <li key={i.id} className="need"><Link className="k" href={`/app/openings/${i.id}`}>{i.title}</Link>{mayEdit(w) && <button className="txt" disabled={pending} onClick={() => act(() => changeOpening(w.id, i.id, { dropped: false }), "Back on the list.")}>Bring it back</button>}</li>)}</ul></section>}
    </>
  );
}
