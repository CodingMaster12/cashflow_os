"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Select } from "@/components/ui";
import { download, Head, signed, Tag } from "../bits";
import { newId } from "../commands";
import { useBook, useDuplicates } from "../context";
import { type DateOrder, decode, FileProblem, guess, type Mapping, read, split, TEMPLATE_CSV, toCsv } from "../csv";
import { long } from "../dates";
import type { Batch } from "../types";

type File_ = { id: string; name: string; header: string[]; rows: { n: number; cells: string[] }[] };
const rejects = (b: Pick<Batch, "filename" | "header" | "rejected">) => download(`rejected-${b.filename.replace(/\.\w+$/, "")}.csv`, toCsv([["Line", "Reason", ...b.header], ...b.rejected.map(r => [r.row, r.reason, ...r.cells])]));

export function Imports() {
  const { data, today, base, sampleCsv, canEdit, run, far } = useBook(), [file, setFile] = useState<File_ | null>(null), [map, setMap] = useState<Mapping | null>(null), [keep, setKeep] = useState<Set<number>>(new Set()), [bad, setBad] = useState(""), [over, setOver] = useState(false), [done, setDone] = useState<Batch | null>(null), [busy, setBusy] = useState(false), [sure, setSure] = useState("");
  const open = (name: string, text: () => string) => { setBad(""); setDone(null); setKeep(new Set()); try { const p = split(text()); setFile({ id: newId(), name, ...p }); setMap(guess(p.header, p.rows)); } catch (e) { setFile(null); setBad(e instanceof FileProblem ? e.message : "We could not read that file."); } };
  const take = async (f?: File) => { if (!f) return; const bytes = f.size > 5 * 1024 * 1024 ? new ArrayBuffer(f.size) : await f.arrayBuffer(); open(f.name, () => decode(bytes)); };
  const split2 = !!map && map.debit >= 0, ready = !!map && map.date >= 0 && map.description >= 0 && (split2 ? map.credit >= 0 : map.amount >= 0) && map.order !== null;
  const out = useMemo(() => (file && map && ready ? read(file.rows, map) : null), [file, map, ready]);
  const { dup, waiting, failed } = useDuplicates(out?.good ?? null, `${file?.id} ${JSON.stringify(map)}`);
  const cols = file ? Object.fromEntries([["-1", "Choose a column"], ...file.header.map((h, i) => [String(i), h || `Column ${i + 1}`])]) : {}, set = (k: keyof Mapping) => (e: React.ChangeEvent<HTMLSelectElement>) => { setKeep(new Set()); setMap({ ...map!, [k]: +e.target.value }); };
  const going = out ? out.good.filter(r => !dup.has(r.row) || keep.has(r.row)) : [], byLine = new Map([...(out?.good ?? []).map(r => [r.row, r] as const)]), why = new Map((out?.rejected ?? []).map(r => [r.row, r.reason]));
  const early = going.filter(r => r.date <= data.settings.opening.asOf).length;
  const save = async () => {
    const b: Batch = { id: file!.id, filename: file!.name, at: today, rows: file!.rows.length, accepted: going.length, duplicates: dup.size - keep.size, header: file!.header, rejected: out!.rejected };
    setBusy(true);
    const r = await run({ do: "import", batch: b, rows: out!.good, skip: [...dup.keys()].filter(n => !keep.has(n)), keep: [...keep] });
    setBusy(false);
    if (r.ok) { setDone({ ...b, accepted: r.accepted ?? b.accepted, duplicates: r.duplicates ?? b.duplicates }); setFile(null); }
  };
  const fetchRejects = async (b: Batch) => { try { rejects(far ? { filename: b.filename, ...await far.rejected(b.id) } : b); } catch { setBad("We could not get those rows. Try again in a minute."); } };
  return (
    <>
      <Head title={file ? "Check the file before it goes in" : "Import a bank CSV"} sub={file ? `${file.name}. Nothing is saved until you import.` : "Download a CSV from your bank’s website and drop it here. We never ask for your bank login."} />
      {bad && <p className="note bad mb-4" role="alert">{bad}</p>}
      {done && <p className="note ok mb-4" role="status">{done.accepted} {done.accepted === 1 ? "row is" : "rows are"} in. {done.duplicates > 0 && `${done.duplicates} likely ${done.duplicates === 1 ? "duplicate" : "duplicates"} skipped. `}<Link className="underline underline-offset-3" href={`${base}/transactions?show=none`}>Sort the ones with no category</Link></p>}
      {!file && <>
        {!canEdit ? <p>You can look at past imports. Owners, admins and members can add new ones.</p> : <div className={`drop${over ? " over" : ""}`} onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={e => { e.preventDefault(); setOver(false); void take(e.dataTransfer.files[0]); }}>
          <p className="font-display font-black text-2xl">Drop a CSV here</p>
          <div className="flex flex-wrap justify-center gap-3"><label className="btn sm focus-within:outline-3 focus-within:outline-offset-3">Choose a file<input type="file" accept=".csv,text/csv,text/plain" className="sr-only" onChange={e => { void take(e.target.files?.[0]); e.target.value = ""; }} /></label>{sampleCsv && <button className="btn sm line" onClick={() => open("sample-chequing.csv", () => sampleCsv)}>Try the sample file</button>}</div>
          <p className="hint">Up to 5 MB or 10,000 rows. {far ? "Your browser reads the file, and only its rows are sent. " : "In this demo, the file stays in your browser. "}<button className="underline cursor-pointer" onClick={() => download("cashflow-template.csv", TEMPLATE_CSV)}>Get a blank template</button></p>
        </div>}
        <h3 className="mt-9">Past imports</h3>{!data.batches.length ? <p>None yet.</p> : <div className="scroll" tabIndex={0} role="region" aria-label="Past imports"><table className="rows min-w-[600px]"><thead><tr><th>File</th><th>When</th><th className="r">Saved</th><th className="r">Skipped</th><th className="r">Rejected</th>{canEdit && <th className="r">Remove</th>}</tr></thead><tbody>
          {data.batches.map(b => <tr key={b.id}><td><b>{b.filename}</b></td><td className="text-soft">{long(b.at.slice(0, 10))}</td><td className="r">{b.accepted} of {b.rows}</td><td className="r">{b.duplicates}</td><td className="r">{(b.bad ?? b.rejected.length) ? <button className="link !py-0" onClick={() => void fetchRejects(b)}>{b.bad ?? b.rejected.length} rejected, download</button> : "0"}</td>
            {canEdit && <td className="r">{sure === b.id ? <span className="inline-flex gap-4"><button className="link !py-0" disabled={busy} onClick={async () => { setBusy(true); await run({ do: "import.remove", id: b.id }); setBusy(false); setSure(""); }}>{busy ? "Removing…" : `Yes, remove ${b.accepted} ${b.accepted === 1 ? "row" : "rows"}`}</button><button className="link !py-0" onClick={() => setSure("")}>Keep</button></span> : <button className="link !py-0" onClick={() => setSure(b.id)}>Remove<span className="sr-only"> {b.filename}</span></button>}</td>}</tr>)}
        </tbody></table></div>}</>}
      {file && map && <>
        <div className="maps"><Select label="Date" options={cols} value={map.date} onChange={set("date")} /><Select label="Description" options={cols} value={map.description} onChange={set("description")} />
          <Select label="Amounts are in" options={{ one: "One column", two: "Two columns: out and in" }} value={split2 ? "two" : "one"} onChange={e => { setKeep(new Set()); setMap(e.target.value === "two" ? { ...map, amount: -1, debit: 0, credit: -1 } : { ...map, amount: -1, debit: -1, credit: -1 }); }} />
          {split2 ? <><Select label="Money out" options={cols} value={map.debit} onChange={e => setMap({ ...map, debit: Math.max(0, +e.target.value) })} /><Select label="Money in" options={cols} value={map.credit} onChange={set("credit")} /></> : <Select label="Amount" options={cols} value={map.amount} onChange={set("amount")} hint="Minus means money out." />}
          <Select label="Reference (optional)" options={{ ...cols, "-1": "None" }} value={map.reference} onChange={set("reference")} />
          <Select label="Dates look like" options={{ ...(map.order ? {} : { "": "Choose one" }), ymd: "2027-01-31 or Jan 31, 2027", mdy: "Month first: 01/31/2027", dmy: "Day first: 31/01/2027" }} value={map.order ?? ""} onChange={e => { setKeep(new Set()); setMap({ ...map, order: e.target.value as DateOrder }); }} /></div>
        {map.order === null && <p className="note mb-4">Dates like {file.rows[0].cells[map.date] ?? "01/02/2027"} could be read two ways. Tell us which comes first.</p>}
        {!ready && map.order !== null && <p className="note mb-4">Match the date, description and amount columns to carry on.</p>}
        {out && failed && <p className="note bad mb-4" role="alert">We could not check for duplicates, so nothing can be imported yet. Check your connection, then choose the file again.</p>}
        {out && <>
          <div className="flex flex-wrap items-center justify-between gap-4 py-3"><p role="status">{waiting ? <b>Checking for duplicates…</b> : <><b>{going.length} {going.length === 1 ? "row" : "rows"} will import.</b> {dup.size - keep.size} likely {dup.size - keep.size === 1 ? "duplicate" : "duplicates"} skipped, {out.rejected.length} rejected.</>}</p><div className="flex flex-wrap gap-2">{out.rejected.length > 0 && <button className="btn sm line" onClick={() => rejects({ filename: file.name, header: file.header, rejected: out.rejected })}>Download rejected</button>}<button className="btn sm line" onClick={() => setFile(null)}>Cancel</button><button className="btn sm" disabled={!going.length || waiting || failed || busy} onClick={() => void save()}>{busy ? "Importing…" : `Import ${going.length} ${going.length === 1 ? "row" : "rows"}`}</button></div></div>
          {early > 0 && !waiting && <p className="note mb-4">{early} {early === 1 ? "row is" : "rows are"} from {long(data.settings.opening.asOf)} or before, when your opening cash was counted. {early === 1 ? "It is" : "They are"} saved for your records and {early === 1 ? "does" : "do"} not change today’s cash.</p>}
          <table className="rows stack"><thead><tr><th>Line</th><th>Date</th><th>Description</th><th className="r">Amount</th><th className="r">Result</th></tr></thead><tbody>
            {file.rows.filter((r, i) => i < 20 || why.has(r.n) || dup.has(r.n)).slice(0, 120).map(r => { const g = byLine.get(r.n), d = dup.get(r.n); return (
              <tr key={r.n} className={why.has(r.n) ? "rej" : d ? "dup" : ""}><td className="max-md:hidden">{r.n}</td><td className="whitespace-nowrap">{g ? long(g.date) : r.cells[map.date]}</td><td className="full break-words max-md:order-first">{r.cells[map.description]}</td><td className="r">{g ? signed(g.amount) : "?"}</td>
                <td className="r full !whitespace-normal">{why.has(r.n) ? <span className="err">{why.get(r.n)}</span> : d ? <label className="inline-flex items-center gap-2 font-semibold min-h-8"><input type="checkbox" className="size-5 accent-ink" checked={keep.has(r.n)} onChange={e => { const k = new Set(keep); if (e.target.checked) k.add(r.n); else k.delete(r.n); setKeep(k); }} />{d} Import anyway</label> : <Tag tone="g">Ready</Tag>}</td></tr>); })}
          </tbody></table>
          {file.rows.length > 20 && <p className="hint pt-3">Showing the first 20 rows, plus any with a problem. The file has {file.rows.length}.</p>}
        </>}
        {!out && <button className="btn sm line !ml-0" onClick={() => setFile(null)}>Cancel</button>}
      </>}
    </>
  );
}
