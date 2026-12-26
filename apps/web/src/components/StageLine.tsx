"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { STAGES } from "@/lib/stages";

const Boat = () => (
  <svg viewBox="0 0 34 28" aria-hidden="true"><path d="M16 20V2" stroke="#12384a" strokeWidth="2" /><path d="M18 3q10 6 11 15H18z" fill="#fffdf8" stroke="#12384a" strokeWidth="1.5" /><path d="M14 6Q8 11 6 18h8z" fill="#ffc35a" stroke="#12384a" strokeWidth="1.5" /><path d="M3 20h28q-3 7-8 7H10q-5 0-7-7z" fill="#c8361f" /></svg>
);

/** The six stages. In the app it is the menu, and the boat sails to wherever you are. On the front page it follows the scroll. */
export function StageLine({ travel }: { travel?: boolean }) {
  const path = usePathname(), [going, setGoing] = useState({ from: "", to: -1 }), here = travel ? -1 : STAGES.findIndex(([k]) => path === `/app/${k}` || (k === "identify" && path.startsWith("/app/openings/"))), nav = useRef<HTMLElement>(null);
  // The boat leaves as soon as a stage is pressed, before its page arrives.
  const on = going.from === path ? going.to : here;
  useEffect(() => {
    const bar = nav.current!, mark = bar.querySelector<HTMLElement>(".on");
    if (mark && bar.scrollWidth > bar.clientWidth) bar.scrollLeft = mark.offsetLeft - bar.clientWidth / 2 + mark.offsetWidth / 2;
  }, [on]);
  useEffect(() => {
    if (!travel) return;
    // Lights up the stage whose row is in the middle of the screen.
    const marks = [...nav.current!.querySelectorAll("li")], rows = STAGES.map(([k]) => document.getElementById(k)!);
    const watch = new IntersectionObserver(seen => seen.forEach(e => marks[rows.indexOf(e.target as HTMLElement)].classList.toggle("on", e.isIntersecting)), { rootMargin: "-42% 0px -52%" });
    rows.forEach(r => watch.observe(r));
    return () => watch.disconnect();
  }, [travel]);
  return (
    <nav className={`stages${travel ? " travel" : ""}`} aria-label="The six stages" ref={nav}>
      <ol>{STAGES.map(([k, n], i) => <li key={k} className={i === on ? "on" : undefined}>{travel ? <a href={`#${k}`}>{n}</a> : <Link href={`/app/${k}`} aria-current={i === here ? "page" : undefined} onNavigate={() => setGoing({ from: path, to: i })}>{n}</Link>}</li>)}</ol>
      {(travel || on >= 0) && <span className="sail" style={{ "--at": (Math.max(on, 0) + .5) / 6 } as CSSProperties}><Boat /></span>}
    </nav>
  );
}
