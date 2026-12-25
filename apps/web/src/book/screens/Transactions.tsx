"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Field, Select } from "@/components/ui";
import { catName, Dialog, Finish, Head, signed, Tag, toCents } from "../bits";
import { newId } from "../commands";
import { type RowFilter, useBook, useRows, useSaver } from "../context";
import { long } from "../dates";
import { categoryOf } from "../engine";
import type { Txn } from "../types";

const SHOW = { all: "Everything", none: "No category", imported: "Imported", manual: "Added by hand", excluded: "Excluded" } as const;

function Edit({ t, onClose }: { t: Txn; onClose: () => void }) {
  const { data, canEdit } = useBook(), { busy, error, send } = useSaver(onClose), [cat, setCat] = useState(categoryOf(t) ?? ""), [always, setAlways] = useState(false), [out, setOut] = useState(!!t.fix.excluded), [err, setErr] = useState(""), batch = data.batches.find(b => b.id === t.batchId);
  const guess = t.description.replace(/[\d#-]{3,}.*$/, "").trim().toUpperCase() || t.description.toUpperCase();
  const save = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget), reason = String(f.get("reason") ?? "").trim(), words = String(f.get("contains") ?? "").trim().toUpperCase();
    if (out && !t.fix.excluded && !reason) return setErr("Say why it should not count. It goes in the audit log.");
    if (always && words.length < 3) return setErr("Use at least 3 letters for the rule.");
    if (cat === (categoryOf(t) ?? "") && out === !!t.fix.excluded && !always) return onClose();
    setErr("");
    void send({ do: "txn.fix", txn: t, categoryId: cat || null, excluded: out, reason: reason || (out ? t.fix.reason ?? "" : ""), rule: always ? words : null });
  };
  const changed = t.fix.categoryId || t.fix.excluded;
  return (
    <Dialog title={t.description} onClose={onClose}>
      <dl className="text-[15px]">{[["Amount", signed(t.amount)], ["Date", long(t.date)], ["Came from", batch ? `${batch.filename}, line ${t.row}` : "Added by hand"], ["Category in the file", catName(data, t.categoryId)]].map(([k, v]) => <div key={k} className="flex justify-between gap-5 border-t border-line py-2"><dt className="text-soft">{k}</dt><dd className="font-semibold text-right break-words">{v}</dd></div>)}</dl>
      {changed && <p className="note flex flex-wrap items-center justify-between gap-3">You changed this row{t.fix.reason ? `: ${t.fix.reason}` : "."}{canEdit && <button className="link !py-0" disabled={busy} onClick={() => void send({ do: "txn.reset", txn: t })}>Reset to original</button>}</p>}
      {!canEdit && categoryOf(t) !== t.categoryId && <p>Filed under {catName(data, categoryOf(t))}.</p>}
      {canEdit && <form onSubmit={save} noValidate className="grid gap-4">
        <Select label="Category" value={cat} onChange={e => setCat(e.target.value)} options={{ ...(cat ? {} : { "": "Choose one" }), ...Object.fromEntries(data.categories.filter(c => c.active || c.id === cat).map(c => [c.id, c.name])) }} />
        {cat && <label className="flex gap-3 items-center font-semibold min-h-11"><input type="checkbox" className="size-5 accent-ink" checked={always} onChange={e => setAlways(e.target.checked)} />Do this for matching rows from now on</label>}
        {always && <Field label="When the description contains" name="contains" defaultValue={guess} hint="Also fills in matching rows that have no category yet." />}
        <label className="flex gap-3 items-center font-semibold min-h-11"><input type="checkbox" className="size-5 accent-ink" checked={out} onChange={e => setOut(e.target.checked)} />Leave this out of the forecast</label>
        <Field label="Reason" name="reason" maxLength={500} hint="Needed when you leave a row out. A transfer between your own accounts, for example." error={err || undefined} />
        <Finish busy={busy} error={error}>Save</Finish>
      </form>}
      <p className="hint">The bank row itself never changes. Your correction sits on top.</p>
    </Dialog>
  );
}
function Add({ onClose }: { onClose: () => void }) {
  const { data, today } = useBook(), { busy, error, send } = useSaver(onClose), [err, setErr] = useState<Record<string, string>>({});
  return (
    <Dialog title="Add a transaction" onClose={onClose}>
      <form noValidate className="grid gap-4" onSubmit={e => {
        e.preventDefault();
        const f = new FormData(e.currentTarget), g = (n: string) => String(f.get(n) ?? "").trim(), v = toCents(g("amount")), bad: Record<string, string> = {};
        if (!g("description")) bad.description = "Say what it was."; if (!v || v < 0) bad.amount = "Enter an amount above zero."; if (!g("date") || g("date") > today) bad.date = "Pick today or an earlier date.";
        setErr(bad); if (Object.keys(bad).length) return;
        const amount = g("dir") === "in" ? v! : -v!;
        void send({ do: "txn.add", txn: { id: newId(), date: g("date"), description: g("description"), amount, source: "manual", batchId: null, row: null, reference: "", categoryId: g("category") || null, fix: {} } });
      }}>
        <Field label="What was it?" name="description" maxLength={300} error={err.description} />
        <div className="pair"><Field label="Amount" name="amount" money error={err.amount} /><Select label="Direction" name="dir" options={{ out: "Money out", in: "Money in" }} /></div>
        <div className="pair"><Field label="Date" name="date" type="date" max={today} defaultValue={today} error={err.date} /><Select label="Category" name="category" options={{ "": "No category", ...Object.fromEntries(data.categories.filter(c => c.active).map(c => [c.id, c.name])) }} /></div>
        <Finish busy={busy} error={error}>Add it</Finish>
      </form>
    </Dialog>
  );
}

export function Transactions() {
  const { data, base, canEdit, run } = useBook(), q = useSearchParams().get("show"), [show, setShow] = useState<string>(q && q in SHOW ? q : "all"), [text, setText] = useState(""), [cat, setCat] = useState(""), [dir, setDir] = useState(""), [from, setFrom] = useState(""), [to, setTo] = useState(""), [n, setN] = useState(50);
  const [open, setOpen] = useState<Txn | null>(null), [adding, setAdding] = useState(false);
  const page = useRows({ text, show: show as RowFilter["show"], categoryId: cat, direction: dir as RowFilter["direction"], from, to }, n), list = page.rows;
  const cats = data.categories.filter(c => c.active);
  return (
    <>
      <Head title="Transactions" sub="What actually happened, from your bank file or added by hand.">{canEdit && <button className="btn sm" onClick={() => setAdding(true)}>Add a transaction</button>}</Head>
      <div className="tools"><Field label="Search" type="search" value={text} onChange={e => setText(e.target.value)} placeholder="Description or reference" /><Select label="Show" options={SHOW} value={show} onChange={e => setShow(e.target.value)} /><Select label="Category" value={cat} onChange={e => setCat(e.target.value)} options={{ "": "Any", ...Object.fromEntries(data.categories.map(c => [c.id, c.name])) }} /><Select label="Direction" value={dir} onChange={e => setDir(e.target.value)} options={{ "": "In and out", in: "Money in", out: "Money out" }} /><Field label="From" type="date" value={from} onChange={e => setFrom(e.target.value)} /><Field label="To" type="date" value={to} onChange={e => setTo(e.target.value)} /></div>
      <p className="hint pb-1" role="status">{page.waiting ? "Getting your rows…" : page.failed ? "We could not get the latest rows. Check your connection, then reload the page." : `${page.count} ${page.count === 1 ? "row" : "rows"}, ${signed(page.net)} net`}</p>
      {page.waiting ? <div className="grid gap-3" aria-hidden="true"><div className="bone h-14" /><div className="bone h-14" /><div className="bone h-14" /></div> : list.length ? <table className="rows stack" aria-busy={page.stale}><thead><tr><th>Date</th><th>Description</th><th>Category</th><th className="r">Amount</th></tr></thead><tbody>
        {list.map(t => <tr key={t.id} className={t.fix.excluded ? "off" : ""}>
          <td className="whitespace-nowrap text-soft">{long(t.date)}</td>
          <td className="full max-md:order-first"><button className="font-semibold text-left underline underline-offset-3 cursor-pointer break-words" onClick={() => setOpen(t)}>{t.description}</button>{t.fix.excluded ? <> <Tag tone="a">Excluded</Tag></> : t.fix.categoryId ? <> <Tag>Changed</Tag></> : null}{t.source === "manual" && <> <Tag>By hand</Tag></>}</td>
          <td className="full max-md:order-last">{!canEdit ? catName(data, categoryOf(t)) : <div className="field"><select aria-label={`Category for ${t.description}`} value={categoryOf(t) ?? ""} onChange={e => void run({ do: "txn.fix", txn: t, categoryId: e.target.value, excluded: !!t.fix.excluded, reason: t.fix.reason ?? "", rule: null })}>
            {!categoryOf(t) && <option value="">Choose a category</option>}{cats.concat(data.categories.filter(c => !c.active && c.id === categoryOf(t))).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>}</td>
          <td className="r">{signed(t.amount)}</td></tr>)}
      </tbody></table> : !page.failed && !(text || cat || dir || from || to || show !== "all") ? <div className="drop"><p className="font-bold text-lg">No bank rows yet.</p>{canEdit && <Link className="btn sm" href={`${base}/imports`}>Import a bank CSV</Link>}</div> : <div className="drop"><p className="font-bold text-lg">No rows match.</p><button className="btn sm" onClick={() => { setText(""); setCat(""); setDir(""); setFrom(""); setTo(""); setShow("all"); }}>Clear filters</button></div>}
      {page.count > n && n < 2000 && <button className="btn sm line mt-4" disabled={page.stale} onClick={() => setN(Math.min(2000, n + 100))}>Show more</button>}
      {open && <Edit t={open} onClose={() => setOpen(null)} />}{adding && <Add onClose={() => setAdding(false)} />}
    </>
  );
}
