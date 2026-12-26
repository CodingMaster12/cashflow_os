"use client";
import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { setWeights } from "@/app/actions/work";
import type { Ready } from "@/lib/api";
import { mayEdit } from "@/lib/may";
import { ranked } from "@/lib/score";
import { CRITERIA, FIELDS, FIRST_WEIGHTS, type Points } from "@/lib/stages";
import { Five } from "./bits";
import { Dial, useAct } from "./ui";

const same = (a: Points, b: Points) => CRITERIA.every(([k]) => a[k] === b[k]);

export function Evaluate({ w }: { w: Ready }) {
  const [weights, setW] = useState<Points>(w.brief.weights), sent = useRef<Points>(w.brief.weights), { act } = useAct(), list = ranked(w.openings, weights), rows = useRef<HTMLOListElement>(null), tops = useRef(new Map<string, number>());
  const none = CRITERIA.every(([k]) => !weights[k]);
  // Rows glide to their new places instead of jumping.
  useLayoutEffect(() => {
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    for (const li of rows.current!.children as HTMLCollectionOf<HTMLElement>) {
      const id = li.dataset.id!, was = tops.current.get(id), top = li.offsetTop;
      if (!calm && was !== undefined && was !== top) li.animate([{ transform: `translateY(${was - top}px)` }, { transform: "none" }], { duration: 480, easing: "cubic-bezier(.2,.9,.2,1)" });
      tops.current.set(id, top);
    }
  });
  const save = (next: Points) => {
    if (!mayEdit(w) || same(next, sent.current) || CRITERIA.every(([k]) => !next[k])) return;
    const before = sent.current;
    sent.current = next;
    act(() => setWeights(w.id, next), "", failed => { if (failed) sent.current = before; });
  };
  return (
    <div className="split left-side">
      <div className="sheet stick"><h2 className="h2">Weights</h2>
        {CRITERIA.map(([k, n, d]) => <Dial key={k} label={n} hint={d} min={0} max={50} step={5} value={weights[k]} onChange={v => setW({ ...weights, [k]: v })} onDone={() => save(weights)} />)}
        {none ? <p className="err" role="alert">Give at least one of these some weight.</p> : !same(weights, FIRST_WEIGHTS) && <button className="txt" onClick={() => { setW(FIRST_WEIGHTS); save(FIRST_WEIGHTS); }}>Put the weights back</button>}
        {!mayEdit(w) && <p className="small">You can try these, but a viewer’s changes are not saved.</p>}</div>
      <div><ol className="rank" ref={rows}>{list.map((o, n) => <li key={o.id} data-id={o.id}><span className="n">{n + 1}</span><div><Link href={`/app/openings/${o.id}`}>{o.title}</Link><div className="small">{FIELDS[o.field]}{o.id === w.brief.chosen_opening && <span className="kind chosen">Chosen</span>}</div></div><Five scores={o.scores} /><span className="t">{o.total}</span></li>)}</ol>
        <p className="note gap">Scores run from 0 to 10 and are judgements made from the findings. Room means space left by today’s products. Ease means a small, safe first version.</p></div>
    </div>
  );
}
