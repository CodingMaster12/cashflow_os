"use client";
import { useEffect, useRef } from "react";
import type { Island } from "@/art/engrave";
import { heights, type Ranked } from "@/lib/score";
import { PLACES } from "@/lib/stages";

type Props = { openings: Ranked[]; picked: string; onPick: (id: string) => void; label: string };

/** Openings as islands: where each sits is fixed, how high it stands is its score. */
export function Chart({ openings, picked, onPick, label }: Props) {
  const box = useRef<HTMLDivElement>(null), land = useRef<{ stop(): void; set(h: number[]): void; hot(k: number): void } | null>(null);
  const on = openings.filter(o => o.place !== null).sort((a, b) => a.place! - b.place!), high = heights(on.map(o => o.total));
  // The shader always draws nine places. An empty one stays under water.
  const levels = PLACES.map((_, place) => { const n = on.findIndex(o => o.place === place); return n < 0 ? 0 : high[n]; });
  const now = useRef({ on, levels, onPick }), key = levels.join();
  useEffect(() => { now.current = { on, levels, onPick }; });
  useEffect(() => {
    const canvas = document.createElement("canvas");
    let gone = false;
    canvas.ariaHidden = "true";
    box.current!.prepend(canvas);
    import("@/art/engrave").then(({ terrain }) => {
      if (gone) return;
      const islands: Island[] = PLACES.map(([x, y, r], n) => ({ x, y, r, h: now.current.levels[n] }));
      land.current = terrain(canvas, islands, { onPick: place => { const o = now.current.on.find(i => i.place === place); if (o) now.current.onPick(o.id); } });
    }).catch(() => canvas.classList.add("no-gl"));
    return () => { gone = true; land.current?.stop(); land.current = null; canvas.remove(); };
  }, []);
  useEffect(() => { land.current?.set(key.split(",").map(Number)); }, [key]);
  return (
    <div className="chart" role="group" aria-label={label} ref={box}>
      {on.map(o => <button key={o.id} type="button" className="pin" aria-pressed={o.id === picked} onClick={() => onPick(o.id)} style={{ left: `${PLACES[o.place!][0] * 100}%`, top: `${PLACES[o.place!][1] * 100}%` }}><b>{o.total}</b>{o.title}</button>)}
    </div>
  );
}
