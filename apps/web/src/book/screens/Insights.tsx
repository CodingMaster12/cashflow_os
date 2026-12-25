"use client";
import Link from "next/link";
import { Head, money } from "../bits";
import { newId } from "../commands";
import { useForecast } from "../context";
import { long, short } from "../dates";
import { insights } from "../engine";

const WORD = { act: "Do something", watch: "Keep an eye on it", fine: "Good" };
export function Insights() {
  const { data, f, today, base, canEdit, run } = useForecast(), list = insights(data, f, today, { money, day: short });
  return (
    <>
      <Head title="Insights" sub="Plain checks on your own numbers, worst first. No guesses and no AI." />
      {list.map(i => <article key={i.id} className="find" data-level={i.level}><i aria-hidden="true" /><div><p className="text-sm font-semibold text-soft">{WORD[i.level]}</p><h3 className="!mb-1 !leading-tight">{i.title}</h3><p>{i.why}</p></div><Link className="btn sm line act justify-self-start" href={`${base}/${i.link}`}>{i.action}</Link></article>)}
      <section className="mt-9 max-w-[720px]"><h3>Weekly review notes</h3>
        {canEdit && <form className="grid gap-3" onSubmit={async e => { e.preventDefault(); const el = e.currentTarget, v = String(new FormData(el).get("note")).trim(); if (v && (await run({ do: "note", id: newId(), text: v })).ok) el.reset(); }}>
          <label className="field"><span>What did you decide this week?</span><textarea name="note" rows={3} maxLength={1000} className="border-2 border-ink rounded-xl bg-white p-3 font-medium" placeholder="Called the bakery about the condenser invoice. They will pay on the 15th." /></label><button className="btn sm justify-self-start !ml-0">Save note</button>
        </form>}
        {!data.notes.length && !canEdit && <p>No notes yet.</p>}
        <ul className="feed mt-4">{data.notes.map(n => <li key={n.id}><span className="whitespace-pre-wrap break-words">{n.text}</span><time>{long(n.at)}</time></li>)}</ul></section>
    </>
  );
}
