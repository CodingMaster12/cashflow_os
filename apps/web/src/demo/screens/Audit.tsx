"use client";
import { useState } from "react";
import { Field } from "@/components/ui";
import { download, Head } from "../bits";
import { toCsv } from "../csv";
import { long } from "../dates";
import { TODAY } from "../sample";
import { useDemo } from "../store";

export function Audit() {
  const { audit } = useDemo(), [q, setQ] = useState(""), list = audit.filter(e => `${e.actor} ${e.text} ${e.reason ?? ""}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <Head title="Audit log" sub="Who changed what, and when. Undoing something adds an entry; it never removes one."><button className="btn sm line" onClick={() => download(`audit-${TODAY}.csv`, toCsv([["Sample data - not real company financials"], ["When", "Who", "What", "Reason"], ...audit.map(e => [e.at, e.actor, e.text, e.reason ?? ""])]))}>Export CSV</button></Head>
      <div className="tools"><Field label="Search the log" type="search" value={q} onChange={e => setQ(e.target.value)} /></div>
      <ol className="feed">{list.map(e => <li key={e.id}><span className="break-words">{e.actor} {e.text}</span><time>{long(e.at.slice(0, 10))}, {e.at.slice(11)}</time>{e.reason && <q>{e.reason}</q>}</li>)}</ol>
      {!list.length && <p className="py-4">No entries match.</p>}
    </>
  );
}
