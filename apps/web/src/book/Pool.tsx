"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { addDays, diffDays, short } from "./dates";
import { money, signed } from "./bits";
import { left } from "./engine";
import { useBook } from "./context";
import type { CashItem, Forecast } from "./types";

const W = 1000, N = 13;
export type Moving = { id: string; date: string } | null;

/** Smooth curve that never bulges past the real figures. */
function curve(ys: number[]): string {
  const x = (i: number) => (i === 0 ? 0 : (i - .5) / N * W), d = ys.slice(1).map((b, i) => (b - ys[i]) / (x(i + 1) - x(i)));
  const m = ys.map((_, i) => (i === 0 || i === ys.length - 1 || d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i])));
  return ys.slice(1).reduce((s, y, i) => { const h = (x(i + 1) - x(i)) / 3; return `${s}C${(x(i) + h).toFixed(1)},${(ys[i] + m[i] * h).toFixed(1)} ${(x(i + 1) - h).toFixed(1)},${(y - m[i + 1] * h).toFixed(1)} ${x(i + 1).toFixed(1)},${y.toFixed(1)}`; }, `M0,${ys[0].toFixed(1)}`) + `L${W},${ys.at(-1)!.toFixed(1)}`;
}

type Props = { f: Forecast; week: number; onWeek: (n: number) => void; items?: CashItem[]; moving?: Moving; onMoving?: (m: Moving) => void; compare?: { name: string; f: Forecast; dash: string }[]; label: string };
export function Pool({ f, week, onWeek, items = [], moving, onMoving, compare = [], label }: Props) {
  const { run, today, canEdit } = useBook(), box = useRef<HTMLDivElement>(null), water = useRef<SVGPathElement>(null), lines = useRef<(SVGPathElement | null)[]>([]), shown = useRef<number[][]>([]), [size, setSize] = useState({ w: 0, h: 330 });
  useEffect(() => { const o = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height })); o.observe(box.current!); return () => o.disconnect(); }, []);
  const H = size.h, small = size.w < 620, tw = small ? 78 : 104, th = small ? 42 : 48;
  const all = [f, ...compare.map(c => c.f)].flatMap(x => [x.cash, x.reserve, ...x.weeks.map(w => w.closing)]);
  // Leave room above the highest water for a stack of tags: two on a wide screen, three on a phone.
  const min = Math.min(0, ...all), room = Math.min(.55, (items.length ? 54 + (small ? 3 : 2) * (th + 6) : 66) / H);
  const hi = (Math.max(...all, 100) - room * min * 1.25) / (1 - 1.1 * room), lo = min * 1.25 - hi * .1, y = (c: number) => (hi - c) / (hi - lo) * H;
  const series = [f, ...compare.map(c => c.f)].map(x => [x.cash, ...x.weeks.map(w => w.closing)].map(y)), key = JSON.stringify(series.map(s => s.map(Math.round)));

  // The water eases to its new level, so a change is something you see happen.
  useEffect(() => {
    const goal: number[][] = JSON.parse(key), still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    const draw = () => {
      let far = 0;
      shown.current = goal.map((s, k) => s.map((v, i) => { const was = shown.current[k]?.[i] ?? (still ? v : H), next = still || Math.abs(v - was) < .3 ? v : was + (v - was) * .15; far = Math.max(far, Math.abs(v - next)); return next; }));
      water.current?.setAttribute("d", `${curve(shown.current[0])}V${H}H0Z`);
      shown.current.slice(1).forEach((s, i) => lines.current[i]?.setAttribute("d", curve(s)));
      if (far > 0) frame = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [key, H]);

  const start = f.weeks[0].start, weekAt = (d: string) => Math.max(1, Math.min(N, Math.floor(diffDays(start, d) / 7) + 1));
  const placed = useMemo(() => {
    const seen: { x: number; y: number }[] = [];
    return items.map(i => ({ i, n: weekAt(moving?.id === i.id ? moving.date : i.date) })).sort((a, b) => a.n - b.n).map(({ i, n }) => {
      const mid = (n - .5) / N * size.w, x = Math.max(tw / 2 + 4, Math.min(size.w - tw / 2 - 4, mid)), surface = y(f.weeks[n - 1].closing);
      let top = surface - 16 - th;
      for (let hit; (hit = seen.find(o => Math.abs(o.x - x) < tw + 6 && top < o.y + th + 6 && top + th + 6 > o.y)); ) top = hit.y - th - 6;
      top = Math.max(38, top); seen.push({ x, y: top });
      return { i, n, x, top, pole: Math.max(0, surface - top - th) };
    }).sort((a, b) => (a.i.id < b.i.id ? -1 : 1)); // A fixed order: moving a held tag in the page would drop the pointer.
  }, [items, moving, size, key]); // eslint-disable-line react-hooks/exhaustive-deps

  const dateIn = (i: CashItem, n: number) => { const d = addDays(i.date, (n - weekAt(i.date)) * 7); return d < today ? today : d; };
  const commit = (i: CashItem, date: string) => { onMoving?.(null); if (date !== i.date) void run({ do: "item.edit", id: i.id, set: { date }, reason: "" }); };
  // Arrow keys move it at once and save when the pressing stops, so nine presses are one change.
  const at = useRef(0), typed = useRef<{ i: CashItem; date: string; t: ReturnType<typeof setTimeout> } | null>(null);
  const settle = () => { const k = typed.current; if (!k) return; clearTimeout(k.t); typed.current = null; commit(k.i, k.date); };
  return (
    <div className="pool">
      <p className="cap"><span className="vial" aria-hidden="true"><i /></span>{label}</p>
      <div ref={box} className="relative overflow-x-clip h-[clamp(350px,42vh,420px)]">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="!absolute inset-0 !h-full" aria-hidden="true">
          <defs><pattern id="pd" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="4" cy="4" r="1.3" fill="var(--st)" /></pattern><clipPath id="pc"><rect x={(week - 1) / N * W} width={W / N} y="0" height={H} /></clipPath></defs>
          <path ref={water} fill="var(--ink)" /><rect x={(week - 1) / N * W} width={W / N} y="0" height={H} fill="url(#pd)" opacity=".8" />
          <line x1="0" x2={W} y1={y(f.reserve)} y2={y(f.reserve)} stroke="var(--paper)" strokeWidth="2" strokeDasharray="8 6" vectorEffect="non-scaling-stroke" />
          {min < 0 && <line x1="0" x2={W} y1={y(0)} y2={y(0)} stroke="var(--paper)" strokeWidth="2" vectorEffect="non-scaling-stroke" />}
          {compare.map((c, i) => <path key={c.name} ref={e => { lines.current[i] = e; }} fill="none" stroke="var(--paper)" strokeWidth="3.5" strokeDasharray={c.dash} vectorEffect="non-scaling-stroke" style={{ paintOrder: "stroke", filter: "drop-shadow(0 0 1px #0b1512)" }} />)}
        </svg>
        <span className="mark-line" style={{ top: y(f.reserve) }}>Reserve {money(f.reserve)}</span>
        {min < 0 && <span className="mark-line" style={{ top: y(0) }}>$0</span>}
        {size.w > 0 && placed.map(({ i, n, x, top, pole }) => {
          const drag = moving?.id === i.id, amount = signed((i.direction === "in" ? 1 : -1) * left(i)), show = drag ? moving!.date : i.date;
          const style = { width: tw, height: th, transform: `translate(${x - tw / 2}px, ${top}px)`, "--pole": `${pole}px`, "--at": `${(n - .5) / N * size.w - x + tw / 2}px` } as React.CSSProperties;
          const face = <><b>{amount}</b><span>{small ? i.short ?? i.title : drag ? short(show) : i.short ?? i.title}</span></>;
          if (!canEdit) return <div key={i.id} className="float !cursor-default" style={style}>{face}<span className="sr-only">, expected {short(show)}</span></div>;
          return (
            <button key={i.id} type="button" role="slider" aria-valuemin={1} aria-valuemax={N} aria-valuenow={n} aria-valuetext={`Week ${n}, ${short(show)}`} aria-label={`${i.title}, ${amount}. Expected week`} className={`float${drag ? " held" : ""}${i.date !== i.original.date ? " moved" : ""}`}
              style={style}
              onPointerDown={e => { settle(); e.currentTarget.setPointerCapture(e.pointerId); at.current = box.current!.getBoundingClientRect().left; onMoving?.({ id: i.id, date: i.date }); }}
              onPointerMove={e => { if (!drag) return; const w = Math.max(1, Math.min(N, Math.floor((e.clientX - at.current) / size.w * N) + 1)); if (w !== n) onMoving?.({ id: i.id, date: dateIn(i, w) }); }}
              onPointerUp={() => { if (drag) commit(i, moving!.date); }} onPointerCancel={() => onMoving?.(null)}
              onKeyDown={e => { const s = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key]; if (!s) return; e.preventDefault(); const date = dateIn(i, Math.max(1, Math.min(N, n + s))); clearTimeout(typed.current?.t); typed.current = { i, date, t: setTimeout(settle, 450) }; onMoving?.({ id: i.id, date }); }} onBlur={settle}>
              {face}
            </button>
          );
        })}
      </div>
      <div className="weeks" role="group" aria-label="Choose a week">
        {f.weeks.map(w => <button key={w.n} type="button" aria-pressed={w.n === week} aria-label={`Week ${w.n}, from ${short(w.start)}, closes at ${money(w.closing)}`} onClick={() => onWeek(w.n)}><b>{w.n}</b><span>{short(w.start)}</span></button>)}
      </div>
    </div>
  );
}
