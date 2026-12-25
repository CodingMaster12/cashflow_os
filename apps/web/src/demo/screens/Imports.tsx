"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Select } from "@/components/ui";
import { download, Head, signed, Tag, useForecast } from "../bits";
import { type DateOrder, decode, duplicates, FileProblem, fingerprint, guess, type Mapping, read, split, toCsv } from "../csv";
import { long } from "../dates";
import { SAMPLE_CSV, TEMPLATE_CSV, TODAY } from "../sample";
import { act, newId } from "../store";
import type { Batch } from "../types";

type File_ = { name: string; header: string[]; rows: { n: number; cells: string[] }[] };
const rejects = (b: Pick<Batch, "filename" | "header" | "rejected">) => download(`rejected-${b.filename.replace(/\.\w+$/, "")}.csv`, toCsv([["Line", "Reason", ...b.header], ...b.rejected.map(r => [r.row, r.reason, ...r.cells])]));

export function Imports() {
  const { data } = useForecast(), [file, setFile] = useState<File_ | null>(null), [map, setMap] = useState<Mapping | null>(null), [keep, setKeep] = useState<Set<number>>(new Set()), [bad, setBad] = useState(""), [over, setOver] = useState(false), [done, setDone] = useState<Batch | null>(null);
  const open = (name: string, text: () => string) => { setBad(""); setDone(null); setKeep(new Set()); try { const p = split(text()); setFile({ name, ...p }); setMap(guess(p.header, p.rows)); } catch (e) { setFile(null); setBad(e instanceof FileProblem ? e.message : "We could not read that file."); } };
  const take = async (f?: File) => { if (!f) return; const bytes = f.size > 5 * 1024 * 1024 ? new ArrayBuffer(f.size) : await f.arrayBuffer(); open(f.name, () => decode(bytes)); };
  const split2 = !!map && map.debit >= 0, ready = !!map && map.date >= 0 && map.description >= 0 && (split2 ? map.credit >= 0 : map.amount >= 0) && map.order !== null;
  const out = useMemo(() => { if (!file || !map || !ready) return null; const r = read(file.rows, map); return { ...r, dup: duplicates(r.good, new Set(data.txns.map(t => fingerprint(t.date, t.description, t.amount, t.reference)))) }; }, [file, map, ready, data.txns]);
  const cols = file ? Object.fromEntries([["-1", "Choose a column"], ...file.header.map((h, i) => [String(i), h || `Column ${i + 1}`])]) : {}, set = (k: keyof Mapping) => (e: React.ChangeEvent<HTMLSelectElement>) => { setKeep(new Set()); setMap({ ...map!, [k]: +e.target.value }); };
  const going = out ? out.good.filter(r => !out.dup.has(r.row) || keep.has(r.row)) : [], byLine = new Map([...(out?.good ?? []).map(r => [r.row, r] as const)]), why = new Map((out?.rejected ?? []).map(r => [r.row, r.reason]));
  const save = () => {
    const id = newId(), b: Batch = { id, filename: file!.name, at: `${TODAY}T09:00`, rows: file!.rows.length, accepted: going.length, duplicates: out!.dup.size - keep.size, header: file!.header, rejected: out!.rejected };
    act(`imported ${going.length} rows from ${file!.name}`, d => {
      const rules = d.rules.filter(r => r.on);
      d.batches.unshift(b);
      for (const r of going) d.txns.push({ id: newId(), date: r.date, description: r.description, amount: r.amount, reference: r.reference, source: "import", batchId: id, row: r.row, categoryId: rules.find(x => r.description.toUpperCase().includes(x.contains))?.categoryId ?? null, fix: {} });
    });
    setDone(b); setFile(null);
  };
  return (
    <>
      <Head title={file ? "Check the file before it goes in" : "Import a bank CSV"} sub={file ? `${file.name}. Nothing is saved until you import.` : "Download a CSV from your bank’s website and drop it here. We never ask for your bank login."} />
      {bad && <p className="note bad mb-4" role="alert">{bad}</p>}
      {done && <p className="note ok mb-4" role="status">{done.accepted} rows are in. {done.duplicates > 0 && `${done.duplicates} likely ${done.duplicates === 1 ? "duplicate" : "duplicates"} skipped. `}<Link className="underline underline-offset-3" href="/demo/transactions?show=none">Sort the ones with no category</Link></p>}
      {!file && <>
        <div className={`drop${over ? " over" : ""}`} onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={e => { e.preventDefault(); setOver(false); void take(e.dataTransfer.files[0]); }}>
          <p className="font-display font-black text-2xl">Drop a CSV here</p>
          <div className="flex flex-wrap justify-center gap-3"><label className="btn sm focus-within:outline-3 focus-within:outline-offset-3">Choose a file<input type="file" accept=".csv,text/csv,text/plain" className="sr-only" onChange={e => { void take(e.target.files?.[0]); e.target.value = ""; }} /></label><button className="btn sm line" onClick={() => open("sample-chequing.csv", () => SAMPLE_CSV)}>Try the sample file</button></div>
          <p className="hint">Up to 5 MB or 10,000 rows. In this demo, the file stays in your browser. <button className="underline cursor-pointer" onClick={() => download("cashflow-template.csv", TEMPLATE_CSV)}>Get a blank template</button></p>
        </div>
        <h3 className="mt-9">Past imports</h3><div className="scroll" tabIndex={0} role="region" aria-label="Past imports"><table className="rows min-w-[600px]"><thead><tr><th>File</th><th>When</th><th className="r">Saved</th><th className="r">Skipped</th><th className="r">Rejected</th></tr></thead><tbody>
          {data.batches.map(b => <tr key={b.id}><td><b>{b.filename}</b></td><td className="text-soft">{long(b.at.slice(0, 10))}</td><td className="r">{b.accepted} of {b.rows}</td><td className="r">{b.duplicates}</td><td className="r">{b.rejected.length ? <button className="link !py-0" onClick={() => rejects(b)}>{b.rejected.length} rejected, download</button> : "0"}</td></tr>)}
        </tbody></table></div></>}
      {file && map && <>
        <div className="maps"><Select label="Date" options={cols} value={map.date} onChange={set("date")} /><Select label="Description" options={cols} value={map.description} onChange={set("description")} />
          <Select label="Amounts are in" options={{ one: "One column", two: "Two columns: out and in" }} value={split2 ? "two" : "one"} onChange={e => { setKeep(new Set()); setMap(e.target.value === "two" ? { ...map, amount: -1, debit: 0, credit: -1 } : { ...map, amount: -1, debit: -1, credit: -1 }); }} />
          {split2 ? <><Select label="Money out" options={cols} value={map.debit} onChange={e => setMap({ ...map, debit: Math.max(0, +e.target.value) })} /><Select label="Money in" options={cols} value={map.credit} onChange={set("credit")} /></> : <Select label="Amount" options={cols} value={map.amount} onChange={set("amount")} hint="Minus means money out." />}
          <Select label="Reference (optional)" options={{ ...cols, "-1": "None" }} value={map.reference} onChange={set("reference")} />
          <Select label="Dates look like" options={{ ...(map.order ? {} : { "": "Choose one" }), ymd: "2027-01-31 or Jan 31, 2027", mdy: "Month first: 01/31/2027", dmy: "Day first: 31/01/2027" }} value={map.order ?? ""} onChange={e => { setKeep(new Set()); setMap({ ...map, order: e.target.value as DateOrder }); }} /></div>
        {map.order === null && <p className="note mb-4">Dates like {file.rows[0].cells[map.date] ?? "01/02/2027"} could be read two ways. Tell us which comes first.</p>}
        {!ready && map.order !== null && <p className="note mb-4">Match the date, description and amount columns to carry on.</p>}
        {out && <>
          <div className="flex flex-wrap items-center justify-between gap-4 py-3"><p role="status"><b>{going.length} {going.length === 1 ? "row" : "rows"} will import.</b> {out.dup.size - keep.size} likely {out.dup.size - keep.size === 1 ? "duplicate" : "duplicates"} skipped, {out.rejected.length} rejected.</p><div className="flex flex-wrap gap-2">{out.rejected.length > 0 && <button className="btn sm line" onClick={() => rejects({ filename: file.name, header: file.header, rejected: out.rejected })}>Download rejected</button>}<button className="btn sm line" onClick={() => setFile(null)}>Cancel</button><button className="btn sm" disabled={!going.length} onClick={save}>Import {going.length} rows</button></div></div>
          <table className="rows stack"><thead><tr><th>Line</th><th>Date</th><th>Description</th><th className="r">Amount</th><th className="r">Result</th></tr></thead><tbody>
            {file.rows.filter((r, i) => i < 20 || why.has(r.n) || out.dup.has(r.n)).slice(0, 120).map(r => { const g = byLine.get(r.n), d = out.dup.has(r.n); return (
              <tr key={r.n} className={why.has(r.n) ? "rej" : d ? "dup" : ""}><td className="max-md:hidden">{r.n}</td><td className="whitespace-nowrap">{g ? long(g.date) : r.cells[map.date]}</td><td className="full break-words max-md:order-first">{r.cells[map.description]}</td><td className="r">{g ? signed(g.amount) : "?"}</td>
                <td className="r full !whitespace-normal">{why.has(r.n) ? <span className="err">{why.get(r.n)}</span> : d ? <label className="inline-flex items-center gap-2 font-semibold min-h-8"><input type="checkbox" className="size-5 accent-ink" checked={keep.has(r.n)} onChange={e => { const k = new Set(keep); if (e.target.checked) k.add(r.n); else k.delete(r.n); setKeep(k); }} />Looks like a duplicate. Import anyway</label> : <Tag tone="g">Ready</Tag>}</td></tr>); })}
          </tbody></table>
          {file.rows.length > 20 && <p className="hint pt-3">Showing the first 20 rows, plus any with a problem. The file has {file.rows.length}.</p>}
        </>}
        {!out && <button className="btn sm line !ml-0" onClick={() => setFile(null)}>Cancel</button>}
      </>}
    </>
  );
}
