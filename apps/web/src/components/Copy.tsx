"use client";
import { useRef } from "react";
import { say } from "./ui";

export function Copy({ text, label }: { text: string; label: string }) {
  const box = useRef<HTMLPreElement>(null);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); say("Copied."); } catch { getSelection()?.selectAllChildren(box.current!); say("Press copy on your keyboard. It is selected."); }
  };
  return <div className="copy"><pre ref={box} tabIndex={0} aria-label={label}>{text}</pre><button type="button" className="btn alt s" onClick={copy}>Copy<span className="skip"> {label.toLowerCase()}</span></button></div>;
}
