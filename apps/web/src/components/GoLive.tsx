"use client";
import { agreeLive } from "@/app/actions/work";
import { mayManage } from "@/lib/may";
import type { Plan, Workspace } from "@/lib/types";
import { useAct } from "./ui";

/** The one button that puts anything in front of customers. */
export function GoLive({ w, plan, failed }: { w: Workspace; plan: Plan; failed: boolean }) {
  const { pending, act } = useAct(), url = plan.preview_url;
  if (plan.live_agreed_at) return <div className="set"><div><b>You said yes</b><br /><span className="small">Your helper puts the agreed preview live.</span></div>{mayManage(w) && <button className="txt" disabled={pending} onClick={() => act(() => agreeLive(w.id, plan.opening_id, false, url!), "Taken back. Nothing new goes live.")}>Take it back</button>}</div>;
  const why = !url ? "Asked for once there is a preview to try." : failed ? "A check failed. That has to pass first." : !plan.price_agreed_at ? "Agree the price first." : !mayManage(w) ? "An owner or admin decides this." : "Try the preview first. Nothing is public until you press this.";
  return <div className="set"><div><b>Your yes</b><br /><span className="small">{why}</span></div>{url && !failed && plan.price_agreed_at && mayManage(w) && <button className="btn s" disabled={pending} onClick={() => act(() => agreeLive(w.id, plan.opening_id, true, url), "Agreed. Your helper puts it live.")}>Put it live</button>}</div>;
}
