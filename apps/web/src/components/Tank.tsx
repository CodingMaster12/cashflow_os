"use client";
import { useEffect, useRef } from "react";
import { STATE_WORD, type Tone } from "@/lib/options";

const N = 72, W = 1000, H = 300;

/** Cash as a water level against the reserve line. Moving a pointer through it makes waves. */
export function Tank({ cash, reserve, cashLabel, reserveLabel, tone }: { cash: number; reserve: number; cashLabel: string; reserveLabel: string; tone: Tone }) {
  const svg = useRef<SVGSVGElement>(null), path = useRef<SVGPathElement>(null);
  const top = Math.max(cash, reserve, 1) * 1.45, y = (v: number) => H - 26 - Math.max(-.05, v / top) * (H - 26), level = y(cash);
  useEffect(() => {
    const el = svg.current!, still = matchMedia("(prefers-reduced-motion: reduce)"), h = new Float32Array(N), v = new Float32Array(N);
    let frame = 0, t0 = performance.now(), rise = still.matches ? 0 : H - level, last = 0;
    const draw = (t: number) => {
      const dt = Math.min(.033, (t - t0) / 1000); t0 = t;
      for (let k = 0; k < 2; k++) {
        for (let i = 0; i < N; i++) v[i] += ((h[Math.max(0, i - 1)] + h[Math.min(N - 1, i + 1)] - 2 * h[i]) * 900 - h[i] * 16 - v[i] * 1.6) * dt / 2;
        for (let i = 0; i < N; i++) h[i] = Math.max(-40, Math.min(40, h[i] + v[i] * dt / 2));
      }
      rise *= Math.exp(-dt * 3.2);
      let d = "";
      for (let i = 0; i < N; i++) { const x = i / (N - 1) * W; d += `${i ? "L" : "M"}${x.toFixed(1)},${(level + rise + h[i] + (still.matches ? 0 : Math.sin(x * .011 + t * .0012) * 3)).toFixed(1)}`; }
      path.current?.setAttribute("d", `${d}V${H}H0Z`);
      if (!still.matches) frame = requestAnimationFrame(draw);
    };
    draw(t0);
    const move = (e: PointerEvent) => {
      if (still.matches) return;
      const b = el.getBoundingClientRect(), i = Math.round((e.clientX - b.left) / b.width * (N - 1)), py = (e.clientY - b.top) / b.height * H, near = Math.exp(-((py - level) ** 2) / 5000);
      const push = Math.max(-140, Math.min(140, (e.clientY - last) * 9 + Math.abs(e.movementX) * 5)); last = e.clientY;
      for (let k = -4; k <= 4; k++) if (i + k >= 0 && i + k < N) v[i + k] += push * near * Math.exp(-k * k / 5);
    };
    const watch = new IntersectionObserver(([x]) => { cancelAnimationFrame(frame); if (x.isIntersecting) { t0 = performance.now(); frame = requestAnimationFrame(draw); } });
    watch.observe(el); el.addEventListener("pointermove", move);
    return () => { cancelAnimationFrame(frame); watch.disconnect(); el.removeEventListener("pointermove", move); };
  }, [level]);
  const pct = (v: number) => `${v / H * 100}%`;
  return (
    <figure className="pool m-0 relative" data-state={tone}>
      <figcaption className="sr-only">{STATE_WORD[tone]}. {cashLabel}. {reserveLabel}.</figcaption>
      <svg ref={svg} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
        <defs><pattern id="dots" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="4.5" cy="4.5" r="1.5" fill="var(--st)" /></pattern></defs>
        <path ref={path} fill="var(--ink)" d={`M0,${level}H${W}V${H}H0Z`} />
        <rect x="0" y={Math.max(0, level + 34)} width={W} height="70" fill="url(#dots)" opacity=".5" />
        <line x1="0" x2={W} y1={y(reserve)} y2={y(reserve)} stroke={reserve > cash ? "var(--ink)" : "var(--st)"} strokeWidth="2" strokeDasharray="8 7" vectorEffect="non-scaling-stroke" />
      </svg>
      <span aria-hidden="true" className="absolute right-4 -translate-y-1/2 rounded-lg border-2 border-ink px-2.5 py-0.5 font-bold text-[15px]" style={{ top: pct(level), background: "var(--st)" }}>{cashLabel}</span>
      {reserve > 0 && <span aria-hidden="true" className="absolute left-4 -translate-y-1/2 rounded-lg border-2 border-ink px-2.5 py-0.5 font-bold text-[15px]" style={{ top: pct(y(reserve)), background: "var(--st)" }}>{reserveLabel}</span>}
    </figure>
  );
}
