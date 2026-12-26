"use client";
import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { ranked } from "@/lib/score";
import { FIRST_WEIGHTS } from "@/lib/stages";
import { OPENINGS } from "@/lib/starter";
import { COLOURS, Score } from "./bits";
import { Chart } from "./Chart";

const LIST = ranked(OPENINGS, FIRST_WEIGHTS);

export function Nine() {
  const [id, pick] = useState(LIST[0].id), o = LIST.find(i => i.id === id)!;
  return (
    <>
      <div className="nine" role="group" aria-label="Openings by rank">{LIST.map((r, n) => <button key={r.id} type="button" aria-pressed={r.id === id} aria-label={`${n + 1}: ${r.title}`} onClick={() => pick(r.id)} style={{ "--c": COLOURS[[1, 0, 2][n % 3]] } as CSSProperties}>{n + 1}</button>)}</div>
      <div className="split wide-right">
        <div aria-live="polite"><Score n={o.total} /><h3 className="h2 gap">{o.title}</h3><p className="lead">{o.difference}</p><dl className="dl gap"><dt>For</dt><dd>{o.who}</dd><dt>Today</dt><dd>{o.today}</dd></dl><Link className="txt" href={`/chart?see=${o.id}`}>See the evidence</Link></div>
        <Chart openings={LIST} picked={id} onPick={pick} label="Openings drawn as islands. Taller means a higher score." />
      </div>
    </>
  );
}
