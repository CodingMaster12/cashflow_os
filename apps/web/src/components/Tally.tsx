"use client";
import { changeOpening } from "@/app/actions/work";
import { mayEdit } from "@/lib/may";
import { TEST_PASS, TEST_SIZE } from "@/lib/stages";
import type { Opening, Workspace } from "@/lib/types";
import { useAct } from "./ui";

/** The cheapest test, kept as a tally while the founder talks to people. */
export function Tally({ w, o }: { w: Workspace; o: Opening }) {
  const { pending, act } = useAct(), { asked, said_yes: yes } = o, set = (a: number, y: number) => act(() => changeOpening(w.id, o.id, { asked: a, said_yes: y }));
  const word = asked < TEST_SIZE ? `Ask ${TEST_SIZE - asked} more before you build.` : yes >= TEST_PASS ? "That passes the test. Carry on." : "That does not pass. Look at another opening before you spend more time.";
  return (
    <section id="test" className="tally"><h2 className="h2">Cheapest test first</h2><p className="lead">{o.test || `Ask ${TEST_SIZE} people. Carry on only if ${TEST_PASS} would pay.`}</p>
      <div className="marks" role="img" aria-label={`${asked} asked, ${yes} would pay`}>{Array.from({ length: Math.max(TEST_SIZE, Math.min(asked, 30)) }, (_, i) => <i key={i} className={i < yes ? "y" : i < asked ? "n" : undefined} />)}</div>
      <p><b>{asked} asked, {yes} would pay.</b> {word}</p>
      {mayEdit(w) && <div className="row gap"><button className="btn s" disabled={pending} onClick={() => set(asked + 1, yes + 1)}>One would pay</button><button className="btn alt s" disabled={pending} onClick={() => set(asked + 1, yes)}>One would not</button>{asked > 0 && <button className="txt" disabled={pending} onClick={() => set(0, 0)}>Start again</button>}</div>}
    </section>
  );
}
