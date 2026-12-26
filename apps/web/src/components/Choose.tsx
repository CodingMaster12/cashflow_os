"use client";
import Link from "next/link";
import { changeOpening, chooseOpening } from "@/app/actions/work";
import type { Ready } from "@/lib/api";
import { mayEdit } from "@/lib/may";
import type { Opening } from "@/lib/types";
import { useAct } from "./ui";

export function Choose({ w, o }: { w: Ready; o: Opening }) {
  const { pending, act } = useAct();
  if (o.id === w.brief.chosen_opening) return <Link className="btn" href="/app/strategize">Open its plan</Link>;
  if (!mayEdit(w)) return null;
  if (o.dropped) return <button className="btn" disabled={pending} onClick={() => act(() => changeOpening(w.id, o.id, { dropped: false }), "Back on the list.")}>Bring it back</button>;
  return <div className="work"><button className="btn" disabled={pending} onClick={() => act(() => chooseOpening(w.id, o.id), "Chosen. Its plan comes next.")}>Choose this one</button><button className="txt" disabled={pending} onClick={() => act(() => changeOpening(w.id, o.id, { dropped: true }), "Dropped. You can bring it back.")}>Drop it</button></div>;
}
