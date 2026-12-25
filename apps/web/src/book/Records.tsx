"use client";
import { useState } from "react";
import { Field, Select } from "@/components/ui";
import { catName } from "./bits";
import { newId } from "./commands";
import { useBook } from "./context";
import { categoryOf } from "./engine";
import type { Category } from "./types";

const ORDER = [["A date or amount you changed by hand", "Always wins"], ["An item you marked confirmed", ""], ["The expected date on an invoice or bill", ""], ["A repeating rule", ""], ["A scenario’s changes", "On top of all of the above, in that scenario only"], ["A default category", "Used when nothing else is set"]];

/** The settings about records, the same in the demo and in an account. */
export function Records() {
  const { data, canEdit, run } = useBook(), [err, setErr] = useState("");
  const add = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget, f = new FormData(form), name = String(f.get("cat") ?? "").trim();
    const wrong = !name ? "Enter a name." : data.categories.some(c => c.name.toLowerCase() === name.toLowerCase()) ? "You already have that one." : "";
    setErr(wrong);
    if (wrong) return;
    const r = await run({ do: "category.add", id: newId(), name, direction: f.get("dir") as Category["direction"] }, true);
    if (r.ok) form.reset(); else setErr(r.error);
  };
  return (
    <>
      <section className="panel"><div><h3>Categories</h3><p className="hint">Hide the ones you do not use. Old rows keep them.</p></div><div className="grid gap-4">
        <ul className="feed">{data.categories.map(c => { const n = c.rows ?? data.txns.filter(t => categoryOf(t) === c.id).length; return <li key={c.id}><span className={c.active ? "" : "text-soft"}><b className="font-semibold">{c.name}</b>{!c.active && " (hidden)"}<br /><span className="text-soft text-sm">{{ in: "Money in", out: "Money out", both: "In or out" }[c.direction]}, {n} {n === 1 ? "row" : "rows"}</span></span>{canEdit && <button className="link" onClick={() => void run({ do: "category.show", id: c.id, active: !c.active })}>{c.active ? "Hide" : "Show"}<span className="sr-only"> {c.name}</span></button>}</li>; })}</ul>
        {canEdit && <form noValidate onSubmit={add}><div className="pair"><Field label="New category" name="cat" maxLength={60} error={err || undefined} /><Select label="Used for" name="dir" options={{ out: "Money out", in: "Money in", both: "Both" }} /></div><div><button className="btn sm !ml-0">Add category</button></div></form>}</div></section>
      <section className="panel"><div><h3>Filing rules</h3><p className="hint">Applied to new imports. {canEdit && "Add one from any transaction."}</p></div>
        {data.rules.length ? <ul className="feed">{data.rules.map(r => <li key={r.id}><span className={r.on ? "" : "text-soft"}>“{r.contains}” goes to <b>{catName(data, r.categoryId)}</b>{!r.on && " (off)"}</span>{canEdit && <button className="link" onClick={() => void run({ do: "rule.on", id: r.id, on: !r.on })}>Turn {r.on ? "off" : "on"}<span className="sr-only"> rule for {r.contains}</span></button>}</li>)}</ul> : <p>No rules yet.</p>}</section>
      <section className="panel"><div><h3>Which value wins</h3><p className="hint">When two sources disagree, the higher one is used. This order is fixed.</p></div><ol className="feed">{ORDER.map(([a, b], i) => <li key={a}><span><b>{i + 1}.</b> {a}</span>{b && <span className="text-soft text-[15px]">{b}</span>}</li>)}</ol></section>
    </>
  );
}
