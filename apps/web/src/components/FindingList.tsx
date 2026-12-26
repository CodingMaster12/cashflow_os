"use client";
import Link from "next/link";
import { useDeferredValue, useState, type ReactNode } from "react";
import { FIELDS, KINDS } from "@/lib/stages";
import type { Finding } from "@/lib/types";
import { FindingRow } from "./bits";

type Props = { findings: Finding[]; openings: { id: string; title: string }[]; href: (id: string) => string; end?: (f: Finding) => ReactNode };

/** Every finding, with filters. The whole list is already here, so filtering is instant. */
export function FindingList({ findings, openings, href, end }: Props) {
  const [field, setField] = useState("all"), [kind, setKind] = useState("all"), [q, setQ] = useState(""), look = useDeferredValue(q.trim().toLowerCase());
  const name = new Map(openings.map(o => [o.id, o.title]));
  const list = findings.filter(f => (field === "all" || f.field === field) && (kind === "all" || f.kind === kind) && (!look || `${f.claim} ${f.source} ${name.get(f.opening_id ?? "") ?? ""}`.toLowerCase().includes(look)));
  return (
    <>
      <div className="row filters">
        <div className="picks" role="group" aria-label="Field">{Object.entries({ all: "All fields", ...FIELDS }).map(([k, n]) => <button key={k} type="button" className="pick" aria-pressed={field === k} onClick={() => setField(k)}>{n}</button>)}</div>
        <div className="fld"><select aria-label="Kind of finding" value={kind} onChange={e => setKind(e.target.value)}><option value="all">Every kind</option>{Object.entries(KINDS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></div>
        <div className="fld grow"><input type="search" aria-label="Search the findings" placeholder="Search the findings" value={q} onChange={e => setQ(e.target.value)} /></div>
      </div>
      <p className="small" role="status">Showing {list.length} of {findings.length}</p>
      {list.length ? <ul className="lst">{list.map(f => <FindingRow key={f.id} f={f} about={f.opening_id && name.has(f.opening_id) && <Link href={href(f.opening_id)}>{name.get(f.opening_id)}</Link>} end={end?.(f)} />)}</ul> : <p className="lead empty">Nothing matches. Try another word or field.</p>}
    </>
  );
}
