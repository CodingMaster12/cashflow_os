"use client";
import Link from "next/link";
import { cancelRun, startRun } from "@/app/actions/work";
import { mayEdit } from "@/lib/may";
import type { Stage } from "@/lib/stages";
import type { Workspace } from "@/lib/types";
import { useAct, When } from "./ui";

const ASK: Record<Stage, [button: string, waiting: string]> = {
  research: ["Search again", "A search is waiting for your helper."],
  identify: ["Look for openings", "A look for openings is waiting for your helper."],
  evaluate: ["Score again", "A re-score is waiting for your helper."],
  strategize: ["Write the plan again", "The plan is waiting for your helper."],
  build: ["Carry on building", "The build is waiting for your helper."],
  optimize: ["Check for fixes", "A check is waiting for your helper."],
};

/** Asks the helper for one piece of work, and says where the last one got to. */
export function Work({ w, stage, off }: { w: Workspace; stage: Stage; off?: boolean }) {
  const { pending, act } = useAct(), runs = w.runs.filter(r => r.stage === stage), open = runs.find(r => r.state === "queued" || r.state === "working"), last = runs.find(r => r.state === "done" || r.state === "failed");
  if (!mayEdit(w)) return null;
  return (
    <div className="work">
      {open
        ? <><p className="k">{open.state === "working" ? "Your helper is on it now." : ASK[stage][1]}</p><button className="txt" disabled={pending} onClick={() => act(() => cancelRun(w.id, open.id), "Cancelled.")}>Cancel</button></>
        : !off && <button className="btn alt" disabled={pending} onClick={() => act(() => startRun(w.id, stage), "Added to your helper’s list.")}>{ASK[stage][0]}</button>}
      {open && w.helper_ready === false && <p className="small">No helper is connected, so nothing will pick this up. <Link href="/app/settings#helper">Connect one</Link></p>}
      {last?.finished_at && <p className="small">{last.state === "failed" ? "Last try failed" : "Last finished"} <When at={last.finished_at} />{last.summary && `: ${last.summary}`}</p>}
    </div>
  );
}
