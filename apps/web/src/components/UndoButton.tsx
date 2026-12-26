"use client";
import { undoChange } from "@/app/actions/work";
import { useAct } from "./ui";

export function UndoButton({ w, change, what }: { w: string; change: string; what: string }) {
  const { pending, act } = useAct();
  return <button className="txt" disabled={pending} onClick={() => act(() => undoChange(w, change), "Undone.")}>Undo<span className="skip"> what you did: {what}</span></button>;
}
