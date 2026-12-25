"use client";
import { KINDS, money, signed, Tag } from "./bits";
import { short } from "./dates";
import type { Week } from "./types";

/** Everything behind one week's number, from opening to closing. */
export function Drill({ w, reserve }: { w: Week; reserve: number }) {
  return (
    <section aria-live="polite"><h3>Week {w.n}, {short(w.start)} to {short(w.end)}</h3>
      <table className="rows drill"><tbody>
        <tr><td><b>Opening cash</b></td><td className="r">{money(w.opening)}</td></tr>
        {w.lines.map((l, i) => <tr key={i}><td><b className="font-semibold">{l.title}</b>{l.changed && <Tag>{l.status === "scenario" ? "Scenario" : "Changed"}</Tag>}<br /><span className="text-soft text-sm">{short(l.date)}, {l.kind === "extra" ? "added by this scenario" : KINDS[l.kind].toLowerCase()}{l.kind === "tax" && ", your own estimate"}{l.repeat !== "none" && ", repeating"}{l.status !== "scenario" && `, ${l.status}`}</span></td><td className="r">{signed(l.amount)}</td></tr>)}
        {!w.lines.length && <tr><td className="text-soft">Nothing expected this week</td><td className="r">$0</td></tr>}
        <tr><td><b>Closing cash</b><br /><span className="text-soft text-sm">{w.closing < 0 ? "Overdrawn" : w.closing < reserve ? `${money(reserve - w.closing)} under your reserve` : `${money(w.closing - reserve)} above your reserve`}. Estimate.</span></td><td className="r"><b>{money(w.closing)}</b></td></tr>
      </tbody></table>
    </section>
  );
}
