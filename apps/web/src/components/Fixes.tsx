"use client";
import { answerFix } from "@/app/actions/work";
import { showDay } from "@/lib/dates";
import { mayEdit, mayManage } from "@/lib/may";
import { title } from "@/lib/stages";
import type { Fix, Workspace } from "@/lib/types";
import { useAct } from "./ui";

export function Fixes({ w, fixes }: { w: Workspace; fixes: Fix[] }) {
  const { pending, act } = useAct(), say = (f: Fix, a: "yes" | "later" | null, ok: string) => () => act(() => answerFix(w.id, f.id, a), ok);
  return (
    <ul className="lst">{fixes.map(f => <li key={f.id}><h2 className="h2">{f.title}</h2><p>{f.seen}</p><p><b>Fix:</b> {f.fix}</p>
      <div className="row gap">{f.done_at ? <b>Live since {showDay(f.done_at)}.</b> : f.answer
        ? <><b>{f.answer === "yes" ? "Agreed. Your helper puts it live." : "Left for now."}</b>{mayEdit(w) && <button className="txt" disabled={pending} onClick={say(f, null, "Answer taken back.")}>Undo</button>}</>
        : <>{mayManage(w) && <button className="btn s" disabled={pending} onClick={say(f, "yes", "Agreed.")}>Agree and put live</button>}{mayEdit(w) && <button className="txt" disabled={pending} onClick={say(f, "later", "Left for now.")}>Not now</button>}<span className="small">{title(f.size)} change, {f.risk} risk</span></>}</div></li>)}</ul>
  );
}
