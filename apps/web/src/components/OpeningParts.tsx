import type { ReactNode } from "react";
import { CRITERIA, FIELDS } from "@/lib/stages";
import type { Ranked } from "@/lib/score";
import type { Finding, Opening } from "@/lib/types";
import { FindingRow, Meter, Score } from "./bits";

/** The short version, next to the chart. */
export const OpeningSide = ({ o, children }: { o: Ranked; children: ReactNode }) => (
  <div className="sheet" aria-live="polite"><p className="small k">{FIELDS[o.field]}</p><h2 className="h2">{o.title}</h2><Score n={o.total} />
    <dl className="dl gap"><dt>For</dt><dd>{o.who}</dd><dt>Today</dt><dd>{o.today}</dd><dt>The small difference</dt><dd>{o.difference}</dd></dl>{children}</div>
);

/** The case for and against one opening. */
export const OpeningCase = ({ o, findings, end }: { o: Opening; findings: Finding[]; end?: (f: Finding) => ReactNode }) => (
  <div className="stack">
    <section><h2 className="h2">What we found</h2>{findings.length ? <ul className="lst">{findings.map(f => <FindingRow key={f.id} f={f} end={end?.(f)} />)}</ul> : <p>No findings are tied to this yet.</p>}</section>
    <section><h2 className="h2">What would prove this wrong</h2><ul className="lst">{o.wrong.map(x => <li key={x}>{x}</li>)}</ul></section>
    {o.test && <section><h2 className="h2">Cheapest test first</h2><p className="lead">{o.test}</p></section>}
  </div>
);

export const OpeningWhy = ({ o, total }: { o: Opening; total: number }) => (
  <aside className="sheet stick"><Score n={total} /><ul className="why gap">{CRITERIA.map(([k, n]) => <li key={k}><div><b>{n}</b> <span className="small">{o.scores[k]} of 10</span><Meter of100={o.scores[k] * 10} /></div><span>{o.why[k]}</span></li>)}</ul>
    <dl className="dl ruled"><dt>For</dt><dd>{o.who}</dd><dt>Today</dt><dd>{o.today}</dd></dl></aside>
);
