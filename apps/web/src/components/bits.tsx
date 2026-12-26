import type { CSSProperties, ReactNode } from "react";
import { showDay } from "@/lib/dates";
import { CRITERIA, KINDS, TRUST, type Points } from "@/lib/stages";
import type { Finding } from "@/lib/types";

const ROMAN = ["I", "II", "III", "IV", "V", "VI"];
export const COLOURS = ["var(--ink)", "var(--red)", "#e39a1c"];
/** A stage number drawn as thick bars, like cuts in a woodblock. */
export const Bars = ({ n }: { n: number }) => (
  <div className="bars" style={{ "--c": COLOURS[n % 3] } as CSSProperties} aria-hidden="true">{[...ROMAN[n]].map((x, i) => <i key={i} className={x === "V" ? "v" : undefined} style={{ "--i": i } as CSSProperties} />)}</div>
);

export const Dots = ({ n, of = 3, label }: { n: number; of?: number; label: string }) => (
  <span className="trust" role="img" aria-label={label} title={label}>{Array.from({ length: of }, (_, i) => <i key={i} className={i < n ? "y" : undefined} />)}</span>
);

/** One claim with where it came from. Text from the web is only ever shown as text. */
export function FindingRow({ f, about, end }: { f: Finding; about?: ReactNode; end?: ReactNode }) {
  return (
    <li className={`find${f.wrong ? " struck" : ""}`}>
      <span><span className={`kind ${f.kind}`}>{KINDS[f.kind]}</span></span>
      <div><p>{f.claim}</p>{(about || end) && <div className="row small">{about}{end}</div>}</div>
      <div className="small"><Dots n={f.trust} label={TRUST[f.trust]} /><br /><a href={f.url} target="_blank" rel="noopener noreferrer nofollow">{f.source}</a><br />Read {showDay(f.read_on)}</div>
    </li>
  );
}

export const Five = ({ scores }: { scores: Points }) => (
  <div className="five">{CRITERIA.map(([k, n]) => <span key={k} title={`${n}: ${scores[k]} of 10`}>{n}<i style={{ "--p": scores[k] * 10 } as CSSProperties} /><span className="skip">{scores[k]} of 10</span></span>)}</div>
);

export const Meter = ({ of100 }: { of100: number }) => <div className="meter" aria-hidden="true"><i style={{ width: `${of100}%` }} /></div>;

export const Score = ({ n }: { n: number }) => <div className="score">{n}<small>out of 100</small></div>;

/** The top of every page in the app. */
export const Head = ({ a, b, lead, children }: { a: string; b: string; lead: ReactNode; children?: ReactNode }) => (
  <div className="head"><div><h1 className="h">{a} <b>{b}</b></h1><p className="lead">{lead}</p></div>{children && <div>{children}</div>}</div>
);
