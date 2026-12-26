"use client";
import { markFinding } from "@/app/actions/work";
import { useAct } from "./ui";

/** Takes a finding out of the count without deleting it. */
export function Mark({ w, id, wrong }: { w: string; id: string; wrong: boolean }) {
  const { pending, act } = useAct();
  return <button className="mini" disabled={pending} onClick={() => act(() => markFinding(w, id, !wrong), wrong ? "Counted again." : "Marked as wrong. It no longer counts.")}>{wrong ? "Count it again" : "This is wrong"}</button>;
}
