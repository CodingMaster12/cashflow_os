"use client";
import { useEffect, useRef } from "react";
import { createStage, type Stage } from "@/landing/stage.js";
import { STATE_COLOUR, type Tone } from "@/lib/options";

type Mark = { at: number; label: string };
type Props = { tone: Tone; level?: number; cash?: Mark; reserve?: Mark; person?: boolean };

/** Share of the screen height, 0 at the bottom and 1 at the top, turned into a position. */
const yOf = (at: number, h: number) => h * (.9 - Math.max(-.04, Math.min(1, at)) * .72);

/** Frames the dots need to come to rest in a still picture. */
const SETTLE = 12;

/** The full-screen water behind sign-in and setup. Decoration only: the form says everything it shows. */
export function Water(props: Props) {
  const now = useRef(props), stage = useRef<Stage | null>(null), tags = useRef<HTMLDivElement>(null);
  useEffect(() => { now.current = props; });
  useEffect(() => {
    const calm = matchMedia("(prefers-reduced-motion: reduce)"), stop = new AbortController(), on = { signal: stop.signal, passive: true };
    const canvas = document.createElement("canvas");
    canvas.id = "stage"; canvas.setAttribute("aria-hidden", "true"); document.body.prepend(canvas);
    let s: Stage | null = null;
    try { s = createStage(canvas, { still: calm.matches, dot: 1 }); } catch (e) { console.error(e); }
    if (!s) { canvas.remove(); document.body.classList.add("no-gl"); return () => { document.body.classList.remove("no-gl"); }; }
    stage.current = s; s.resize();
    let frame = 0, prev = 0, slow = 16, step = 0, shown = "", drawn = 0;
    const born = performance.now();
    const loop = (t: number) => {
      frame = requestAnimationFrame(loop);
      if (document.hidden || (calm.matches && t - prev < 100)) return;
      const gap = t - prev; prev = t;
      if (!calm.matches && gap < 400 && t - born > 3000) { slow = slow * .97 + gap * .03; if (slow > 30 && step < 2) { slow = 16; s.quality(++step); } }
      const { W, H } = s.size(), p = now.current, small = W < 760;
      if (calm.matches) {
        // A still picture: let the dots settle, then rest until something changes.
        const key = JSON.stringify([p, W, H]);
        if (key !== shown) { shown = key; drawn = 0; }
        if (drawn++ >= SETTLE) return;
      } else shown = "";
      const y = p.level === undefined ? H * (small ? .3 : .6) : yOf(p.level, H), r = p.reserve ? yOf(p.reserve.at, H) : H * 2;
      const unit = small ? Math.min(H * .098, W * .17) : Math.min(H * .22, W * .14);
      s.state.level = () => y; s.state.calm = 1e5; s.state.cut = small ? -1.95 : -2.4;
      s.state.a = p.person ? 1 : 0; s.state.b = 0; s.state.mix = 0; s.state.objA = [W * (small ? .7 : .76), y - unit * 1.3, unit];
      s.state.lines = [r, H * 2, 0, W]; s.state.linesOn = p.reserve ? 1 : 0;
      s.frame(t);
      const el = tags.current?.children;
      if (el) for (const [i, top] of [s.surfaceAt(W * .92), r].entries()) if (el[i]) (el[i] as HTMLElement).style.top = `${top}px`;
    };
    frame = requestAnimationFrame(loop);
    addEventListener("resize", () => s.resize(), on);
    addEventListener("pointermove", e => s.pointer(e.clientX, e.clientY, true), on);
    addEventListener("pointerup", e => { if (e.pointerType === "touch") s.leave(); }, on);
    addEventListener("pointerdown", e => { if (!(e.target as Element).closest(".card,a,button")) s.splash(e.clientX, e.clientY); }, on);
    document.documentElement.addEventListener("pointerleave", () => s.leave(), on);
    calm.addEventListener("change", () => { s.still = calm.matches; }, on);
    return () => { stop.abort(); cancelAnimationFrame(frame); stage.current = null; s.destroy(); };
  }, []);
  const { tone, level } = props;
  useEffect(() => {
    document.body.dataset.state = tone;
    document.documentElement.style.setProperty("--ground", STATE_COLOUR[tone]);
    stage.current?.ground(STATE_COLOUR[tone], innerWidth * .8, innerHeight * .5);
    return () => { delete document.body.dataset.state; document.documentElement.style.removeProperty("--ground"); };
  }, [tone]);
  useEffect(() => { if (level !== undefined) stage.current?.kick(innerWidth * .8, 260); }, [level]);
  return (
    <div ref={tags} aria-hidden="true">
      {[props.cash, props.reserve].map((m, i) => <span key={i} className="lvl" hidden={!m}>{m?.label}</span>)}
    </div>
  );
}
