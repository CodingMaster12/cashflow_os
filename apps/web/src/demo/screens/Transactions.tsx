"use client";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Field, Select } from "@/components/ui";
import { catName, Dialog, Head, signed, Tag, toCents, useForecast } from "../bits";
import { long } from "../dates";
import { categoryOf } from "../engine";
import { TODAY } from "../sample";
import { act, newId } from "../store";
import type { Txn } from "../types";

const SHOW = { all: "Everything", none: "No category", imported: "Imported", manual: "Added by hand", excluded: "Excluded" } as const;

function Edit({ t, onClose }: { t: Txn; onClose: () => void }) {
  const { data } = useForecast(), [cat, setCat] = useState(categoryOf(t) ?? ""), [always, setAlways] = useState(false), [out, setOut] = useState(!!t.fix.excluded), [err, setErr] = useState(""), batch = data.batches.find(b => b.id === t.batchId);
  const guess = t.description.replace(/[\d#-]{3,}.*$/, "").trim().toUpperCase() || t.description.toUpperCase();
  const save = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget), reason = String(f.get("reason") ?? "").trim(), words = String(f.get("contains") ?? "").trim().toUpperCase();
    if (out && !t.fix.excluded && !reason) return setErr("Say why it should not count. It goes in the audit log.");
    if (always && words.length < 3) return setErr("Use at least 3 letters for the rule.");
    const bits = [cat !== (categoryOf(t) ?? "") && `category to ${catName(data, cat)}`, out !== !!t.fix.excluded && (out ? "excluded it from the forecast" : "included it in the forecast"), always && `made a rule for “${words}”`].filter(Boolean);
    if (!bits.length) return onClose();
    act(`changed ${t.description}: ${bits.join(", ")}`, d => {
      const x = d.txns.find(y => y.id === t.id)!;
      if (cat && cat !== x.categoryId) x.fix.categoryId = cat; else delete x.fix.categoryId;
      if (out) x.fix.excluded = true; else delete x.fix.excluded;
      if (reason) x.fix.reason = reason;
      if (always) { d.rules.unshift({ id: newId(), contains: words, categoryId: cat, on: true }); for (const y of d.txns) if (!categoryOf(y) && y.description.toUpperCase().includes(words)) y.fix.categoryId = cat; }
    }, reason);
    onClose();
  };
  const changed = t.fix.categoryId || t.fix.excluded;
  return (
    <Dialog title={t.description} onClose={onClose}>
      <dl className="text-[15px]">{[["Amount", signed(t.amount)], ["Date", long(t.date)], ["Came from", batch ? `${batch.filename}, line ${t.row}` : "Added by hand"], ["Category in the file", catName(data, t.categoryId)]].map(([k, v]) => <div key={k} className="flex justify-between gap-5 border-t border-line py-2"><dt className="text-soft">{k}</dt><dd className="font-semibold text-right break-words">{v}</dd></div>)}</dl>
      {changed && <p className="note flex flex-wrap items-center justify-between gap-3">You changed this row{t.fix.reason ? `: ${t.fix.reason}` : "."}<button className="link !py-0" onClick={() => { act(`reset ${t.description} to its original values`, d => { d.txns.find(y => y.id === t.id)!.fix = {}; }); onClose(); }}>Reset to original</button></p>}
      <form onSubmit={save} noValidate className="grid gap-4">
        <Select label="Category" value={cat} onChange={e => setCat(e.target.value)} options={{ ...(cat ? {} : { "": "Choose one" }), ...Object.fromEntries(data.categories.filter(c => c.active || c.id === cat).map(c => [c.id, c.name])) }} />
        {cat && <label className="flex gap-3 items-center font-semibold min-h-11"><input type="checkbox" className="size-5 accent-ink" checked={always} onChange={e => setAlways(e.target.checked)} />Do this for matching rows from now on</label>}
        {always && <Field label="When the description contains" name="contains" defaultValue={guess} hint="Also fills in matching rows that have no category yet." />}
        <label className="flex gap-3 items-center font-semibold min-h-11"><input type="checkbox" className="size-5 accent-ink" checked={out} onChange={e => setOut(e.target.checked)} />Leave this out of the forecast</label>
        <Field label="Reason" name="reason" maxLength={500} hint="Needed when you leave a row out. A transfer between your own accounts, for example." error={err || undefined} />
        <button className="btn sm justify-self-start !ml-0">Save</button>
      </form>
      <p className="hint">The bank row itself never changes. Your correction sits on top.</p>
    </Dialog>
  );
}
function Add({ onClose }: { onClose: () => void }) {
  const { data } = useForecast(), [err, setErr] = useState<Record<string, string>>({});
  return (
    <Dialog title="Add a transaction" onClose={onClose}>
      <form noValidate className="grid gap-4" onSubmit={e => {
        e.preventDefault();
        const f = new FormData(e.currentTarget), g = (n: string) => String(f.get(n) ?? "").trim(), v = toCents(g("amount")), bad: Record<string, string> = {};
        if (!g("description")) bad.description = "Say what it was."; if (!v || v < 0) bad.amount = "Enter an amount above zero."; if (!g("date") || g("date") > TODAY) bad.date = "Pick today or an earlier date.";
        setErr(bad); if (Object.keys(bad).length) return;
        const amount = g("dir") === "in" ? v! : -v!;
        act(`added ${g("description")}, ${signed(amount)}`, d => { d.txns.push({ id: newId(), date: g("date"), description: g("description"), amount, source: "manual", batchId: null, row: null, reference: "", categoryId: g("category") || null, fix: {} }); }); onClose();
      }}>
        <Field label="What was it?" name="description" maxLength={300} error={err.description} />
        <div className="pair"><Field label="Amount" name="amount" money error={err.amount} /><Select label="Direction" name="dir" options={{ out: "Money out", in: "Money in" }} /></div>
        <div className="pair"><Field label="Date" name="date" type="date" max={TODAY} defaultValue={TODAY} error={err.date} /><Select label="Category" name="category" options={{ "": "No category", ...Object.fromEntries(data.categories.filter(c => c.active).map(c => [c.id, c.name])) }} /></div>
        <button className="btn sm justify-self-start !ml-0">Add it</button>
      </form>
    </Dialog>
  );
}

export function Transactions() {
  const { data } = useForecast(), q = useSearchParams().get("show"), [show, setShow] = useState<string>(q && q in SHOW ? q : "all"), [text, setText] = useState(""), [cat, setCat] = useState(""), [dir, setDir] = useState(""), [from, setFrom] = useState(""), [to, setTo] = useState(""), [n, setN] = useState(50);
  const [open, setOpen] = useState<Txn | null>(null), [adding, setAdding] = useState(false);
  const list = data.txns.filter(t => (!text || `${t.description} ${t.reference}`.toLowerCase().includes(text.toLowerCase())) && (!cat || categoryOf(t) === cat) && (!dir || (dir === "in") === t.amount > 0) && (!from || t.date >= from) && (!to || t.date <= to)
    && (show === "all" || (show === "none" ? !categoryOf(t) && !t.fix.excluded : show === "excluded" ? !!t.fix.excluded : t.source === (show === "imported" ? "import" : "manual")))).sort((a, b) => b.date.localeCompare(a.date) || (b.row ?? 0) - (a.row ?? 0));
  const cats = data.categories.filter(c => c.active);
  return (
    <>
      <Head title="Transactions" sub="What actually happened, from your bank file or added by hand."><button className="btn sm" onClick={() => setAdding(true)}>Add a transaction</button></Head>
      <div className="tools"><Field label="Search" type="search" value={text} onChange={e => setText(e.target.value)} placeholder="Description or reference" /><Select label="Show" options={SHOW} value={show} onChange={e => setShow(e.target.value)} /><Select label="Category" value={cat} onChange={e => setCat(e.target.value)} options={{ "": "Any", ...Object.fromEntries(data.categories.map(c => [c.id, c.name])) }} /><Select label="Direction" value={dir} onChange={e => setDir(e.target.value)} options={{ "": "In and out", in: "Money in", out: "Money out" }} /><Field label="From" type="date" value={from} onChange={e => setFrom(e.target.value)} /><Field label="To" type="date" value={to} onChange={e => setTo(e.target.value)} /></div>
      <p className="hint pb-1" role="status">{list.length} {list.length === 1 ? "row" : "rows"}, {signed(list.reduce((s, t) => s + (t.fix.excluded ? 0 : t.amount), 0))} net</p>
      {list.length ? <table className="rows stack"><thead><tr><th>Date</th><th>Description</th><th>Category</th><th className="r">Amount</th></tr></thead><tbody>
        {list.slice(0, n).map(t => <tr key={t.id} className={t.fix.excluded ? "off" : ""}>
          <td className="whitespace-nowrap text-soft">{long(t.date)}</td>
          <td className="full max-md:order-first"><button className="font-semibold text-left underline underline-offset-3 cursor-pointer break-words" onClick={() => setOpen(t)}>{t.description}</button>{t.fix.excluded ? <> <Tag tone="a">Excluded</Tag></> : t.fix.categoryId ? <> <Tag>Changed</Tag></> : null}{t.source === "manual" && <> <Tag>By hand</Tag></>}</td>
          <td className="full max-md:order-last"><div className="field"><select aria-label={`Category for ${t.description}`} value={categoryOf(t) ?? ""} onChange={e => { const v = e.target.value; act(`filed ${t.description} under ${catName(data, v)}`, d => { const x = d.txns.find(y => y.id === t.id)!; if (v === x.categoryId) delete x.fix.categoryId; else x.fix.categoryId = v; }); }}>
            {!categoryOf(t) && <option value="">Choose a category</option>}{cats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div></td>
          <td className="r">{signed(t.amount)}</td></tr>)}
      </tbody></table> : <div className="drop"><p className="font-bold text-lg">No rows match.</p><button className="btn sm" onClick={() => { setText(""); setCat(""); setDir(""); setFrom(""); setTo(""); setShow("all"); }}>Clear filters</button></div>}
      {list.length > n && <button className="btn sm line mt-4" onClick={() => setN(n + 100)}>Show more</button>}
      {open && <Edit t={open} onClose={() => setOpen(null)} />}{adding && <Add onClose={() => setAdding(false)} />}
    </>
  );
}
