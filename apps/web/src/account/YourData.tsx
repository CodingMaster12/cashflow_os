"use client";
import { useState } from "react";
import { download } from "@/book/bits";
import { useBook } from "@/book/context";
import { toCsv } from "@/book/csv";
import type { Business } from "@/lib/api";
import type { components } from "@/lib/api-types";
import { records } from "./far";

type S = components["schemas"];
export function YourData({ biz }: { biz: Business }) {
  const { data, today } = useBook(), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const allRows = async () => {
    const rows: S["TransactionOut"][] = [];
    for (;;) { const p = await records<S["TransactionPage"]>(biz.id, "rows", { limit: "2000", offset: String(rows.length) }); rows.push(...p.rows); if (!p.rows.length || rows.length >= p.count) return rows; }
  };
  const allEvents = async () => {
    const events: S["AuditOut"][] = [];
    for (let before = ""; ;) { const p = await records<S["AuditPage"]>(biz.id, "log", { limit: "1000", ...(before && { before }) }); events.push(...p.events); if (!p.next_before) return events; before = String(p.next_before); }
  };
  const go = (work: () => Promise<void>) => async () => { setBusy(true); setError(""); try { await work(); } catch { setError("We could not get everything, so no file was made. Try again in a minute."); } setBusy(false); };
  const everything = go(async () => {
    const [book, transactions, audit_log] = [await records<S["BookOut"]>(biz.id, "book"), await allRows(), await allEvents()];
    download(`cashflow-${today}.json`, JSON.stringify({ exported_on: today, business: biz, ...book, transactions, audit_log }, null, 2), "application/json");
  });
  const names = new Map(data.categories.map(c => [c.id, c.name]));
  const csv = go(async () => download(`transactions-${today}.csv`, toCsv([["Date", "Description", "Reference", "Amount", "Category", "Counted", "Reason", "Source"], ...(await allRows()).map(t => [t.day, t.description, t.reference, t.amount, names.get(t.fixed_category_id ?? t.category_id ?? "") ?? "", t.excluded ? "no" : "yes", t.fix_reason, t.batch_id ? "bank file" : "by hand"])])));
  return (
    <section className="panel"><div><h3>Your data</h3><p className="hint">It is yours. Take a copy whenever you like.</p></div>
      <div className="flex flex-wrap gap-2 content-start"><button className="btn sm !ml-0" disabled={busy} onClick={everything}>{busy ? "Collecting…" : "Download everything"}</button><button className="btn sm line" disabled={busy} onClick={csv}>Transactions as CSV</button>
        {error && <p className="note bad w-full" role="alert">{error}</p>}</div></section>
  );
}
