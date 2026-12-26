"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { Spot } from "@/art/engrave";
import { Art } from "./Art";
import { Top } from "./Public";

function Letters({ text, from }: { text: string; from: number }) {
  const starts = text.split(" ").map((_, i, all) => from + all.slice(0, i).join("").length);
  return <span aria-hidden="true">{text.split(" ").map((w, i) => <span key={i}>{i > 0 && " "}<i>{[...w].map((c, n) => <span key={n} style={{ "--n": starts[i] + n } as CSSProperties}>{c}</span>)}</i></span>)}</span>;
}

/** The front page's first screen. The light finds islands, and letters thin out as the cursor nears them. */
export function Hero() {
  const hero = useRef<HTMLDivElement>(null), tag = useRef<HTMLAnchorElement>(null), [spot, setSpot] = useState<Spot | null>(null);
  useEffect(() => {
    // Placed once its words are in, so its own width can keep it inside the picture and off the button.
    if (!spot) return;
    const t = tag.current!, h = hero.current!, room = h.clientWidth, half = t.offsetWidth / 2 + 12, top = (spot.top ?? 0) - 12;
    const box = h.getBoundingClientRect(), r = h.querySelector(".btn")!.getBoundingClientRect(), l = r.left - box.left, end = r.right - box.left;
    let x = spot.x;
    if (top > r.top - box.top - 8 && top - t.offsetHeight < r.bottom - box.top + 8 && x + half > l && x - half < end) x = x < (l + end) / 2 ? l - half : end + half;
    x = Math.max(half, Math.min(room - half, x));
    t.style.left = `${x}px`; t.style.top = `${top}px`;
    t.style.setProperty("--stem", `${Math.max(16 - half, Math.min(half - 16, spot.x - x))}px`);
  }, [spot]);
  useEffect(() => {
    const h = hero.current!, letters = [...h.querySelectorAll<HTMLElement>(".big i span")];
    if (!matchMedia("(hover:hover) and (prefers-reduced-motion:no-preference)").matches) return;
    let at: number[][] = [];
    const measure = () => { const b = h.getBoundingClientRect(); at = letters.map(l => { const r = l.getBoundingClientRect(); return [r.left + r.width / 2 - b.left, r.top + r.height / 2 - b.top]; }); };
    const move = (e: PointerEvent) => {
      const b = h.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
      letters.forEach((l, i) => { if (!at[i]) return; const k = Math.max(0, 1 - Math.hypot(at[i][0] - x, at[i][1] - y) / 230); l.style.fontWeight = String(Math.round(900 - k * 520)); l.style.transform = k ? `translateY(${-k * 9}px)` : ""; });
    };
    const later = setTimeout(measure, 1400);
    addEventListener("resize", measure); h.addEventListener("pointermove", move, { passive: true });
    return () => { clearTimeout(later); removeEventListener("resize", measure); h.removeEventListener("pointermove", move); };
  }, []);
  return (
    <div className="hero" ref={hero} data-follow="">
      <Top />
      <Art scene="dawn" label="A lighthouse at dawn. Its light finds small islands in the mist." onLight={(k, p) => { if (k < 0) tag.current?.classList.remove("on"); else if (p) { tag.current?.classList.add("on"); setSpot(p); } }} />
      <Link className="tag" ref={tag} href={`/chart?see=${spot?.id ?? "A"}`}>{spot?.label ?? "Club treasurers"}</Link>
      <main id="main" className="words"><h1 className="big" aria-label="Find the gap. Then build on it."><Letters text="FIND THE GAP" from={0} /><b><Letters text="THEN BUILD ON IT" from={10} /></b></h1>
        <p className="lead">Landfall reads what people pay for and complain about, scores the openings, and builds a subscription app on the one you choose.</p><Link className="btn" href="/signup">Start a search</Link></main>
      <Link className="side l" href="/chart">The chart</Link><Link className="side r" href="/pricing">Prices</Link>
    </div>
  );
}
