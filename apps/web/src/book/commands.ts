/**
 * Everything a person can change, as plain data. The demo applies a command to its own copy. A real business
 * sends it to the API, and applies it here only as a guess to show while the answer is on its way.
 */
import type { ParsedRow } from "./csv";
import { long, short } from "./dates";
import { categoryOf, outlook, preview } from "./engine";
import type { Assumptions, Batch, CashItem, Category, Data, Payment, Rule, Scenario, Settings, Status, Txn } from "./types";

export type ItemFields = Pick<CashItem, "title" | "party" | "kind" | "direction" | "amount" | "date" | "due" | "issued" | "status" | "confidence" | "categoryId" | "repeat" | "until">;
export type Command =
  | { do: "item.add"; id: string; item: ItemFields }
  | { do: "item.edit"; id: string; set: Partial<ItemFields>; reason: string; back?: boolean }
  | { do: "item.pay"; id: string; payment: Payment }
  | { do: "item.unpay"; id: string; txnId: string }
  | { do: "txn.add"; txn: Txn }
  | { do: "txn.fix"; txn: Txn; categoryId: string | null; excluded: boolean; reason: string; rule: string | null }
  | { do: "txn.reset"; txn: Txn }
  | { do: "import"; batch: Batch; rows: ParsedRow[]; skip: number[]; keep: number[] }
  | { do: "import.remove"; id: string }
  | { do: "category.add"; id: string; name: string; direction: Category["direction"] }
  | { do: "category.show"; id: string; active: boolean }
  | { do: "rule.on"; id: string; on: boolean }
  | { do: "scenario.add"; id: string; name: string; type: Scenario["type"]; assume: Assumptions; from?: string }
  | { do: "scenario.rename"; id: string; name: string }
  | { do: "scenario.set"; id: string; assume: Assumptions; said: string }
  | { do: "scenario.remove"; id: string }
  | { do: "scenario.save"; id: string; snapshotId: string }
  | { do: "note"; id: string; text: string }
  | { do: "settings"; set: Partial<Settings>; said: string }
  | { do: "opening"; amount: number; asOf: string; reason: string };

/** Why the change was made, for the ones that ask. */
export const reasonOf = (c: Command) => ("reason" in c ? c.reason : "");
export class Refused extends Error {}
type Show = { money: (c: number) => string; signed: (c: number) => string; status: Record<Status, string> };
const get = <T extends { id: string }>(list: T[], id: string): T => { const x = list.find(y => y.id === id); if (!x) throw new Refused("That is not here any more. Reload the page."); return x; };

/** One plain sentence per change, for the notice and the demo's log. Asked before the change is made. */
export function say(d: Data, c: Command, { money, signed, status }: Show): string {
  const cat = (id: string | null) => d.categories.find(x => x.id === id)?.name ?? "No category";
  switch (c.do) {
    case "item.add": return `added ${c.item.title}, ${money(c.item.amount)} ${c.item.direction} on ${long(c.item.date)}`;
    case "item.edit": {
      const i = get(d.items, c.id), keys = (Object.keys(c.set) as (keyof ItemFields)[]).filter(k => c.set[k] !== i[k]), { amount, date, status: now } = c.set;
      if (c.back) return `reset ${i.title} to ${money(amount ?? i.amount)} on ${long(date ?? i.date)}`;
      if (keys.join() === "date") return `moved ${i.title} from ${short(i.date)} to ${short(date!)}`;
      const said = [keys.includes("amount") && `amount from ${money(i.amount)} to ${money(amount!)}`, keys.includes("date") && `date from ${long(i.date)} to ${long(date!)}`, keys.includes("status") && `status to ${status[now!].toLowerCase()}`].filter(Boolean).join(", ");
      return `changed ${i.title}${said ? `: ${said}` : ""}`;
    }
    case "item.pay": { const i = get(d.items, c.id); return `recorded ${money(c.payment.amount)} ${i.direction === "in" ? "received for" : "paid for"} ${i.title}`; }
    case "item.unpay": { const i = get(d.items, c.id); return `took back the ${money(i.payments.find(p => p.txnId === c.txnId)?.amount ?? 0)} payment on ${i.title}`; }
    case "txn.add": return `added ${c.txn.description}, ${signed(c.txn.amount)}`;
    case "txn.fix": {
      const t = c.txn, bits = [c.excluded !== !!t.fix.excluded && (c.excluded ? "excluded it from the forecast" : "included it in the forecast"), c.rule && `made a rule for “${c.rule}”`].filter(Boolean);
      if (!bits.length) return `filed ${t.description} under ${cat(c.categoryId)}`;
      return `changed ${t.description}: ${[c.categoryId !== categoryOf(t) && `category to ${cat(c.categoryId)}`, ...bits].filter(Boolean).join(", ")}`;
    }
    case "txn.reset": return `reset ${c.txn.description} to its original values`;
    case "import": return `imported ${c.batch.accepted} ${c.batch.accepted === 1 ? "row" : "rows"} from ${c.batch.filename}`;
    case "import.remove": return `removed ${get(d.batches, c.id).filename} and its rows`;
    case "category.add": return `added the category ${c.name}`;
    case "category.show": return `${c.active ? "brought back" : "hid"} the category ${cat(c.id)}`;
    case "rule.on": return `turned ${c.on ? "on" : "off"} the rule for “${get(d.rules, c.id).contains}”`;
    case "scenario.add": return c.from ? `copied ${c.from}` : `created scenario ${c.name}`;
    case "scenario.rename": return `renamed ${get(d.scenarios, c.id).name} to ${c.name}`;
    case "scenario.set": return `set ${get(d.scenarios, c.id).name}: ${c.said}`;
    case "scenario.remove": return `deleted scenario ${get(d.scenarios, c.id).name}`;
    case "scenario.save": { const s = get(d.scenarios, c.id); return `saved version ${s.snapshots.length + 1} of ${s.name}`; }
    case "note": return "saved a review note";
    case "settings": return c.said;
    case "opening": return `set opening cash to ${money(c.amount)} at the end of ${long(c.asOf)}`;
  }
}

export function apply(before: Data, c: Command, today: string): Data {
  const d = structuredClone(preview(before)), rows = d.txns;
  /** Keeps the server's cash figure right when a bank row starts or stops counting. */
  const moves = (t: Pick<Txn, "date" | "amount">, sign: 1 | -1) => { if (d.server && t.date > d.settings.opening.asOf && t.date <= today) d.server.cash += sign * t.amount; };
  const settle = (i: CashItem) => { if (i.paid && i.paid === i.amount) i.status = "paid"; else if (i.status === "paid") i.status = "confirmed"; };
  const row = (t: Txn) => { let x = rows.find(y => y.id === t.id); if (!x) rows.push(x = structuredClone(t)); return x; };
  switch (c.do) {
    case "item.add": d.items.push({ ...c.item, id: c.id, paid: 0, payments: [], original: { amount: c.item.amount, date: c.item.date } }); break;
    case "item.edit": { const i = get(d.items, c.id); Object.assign(i, c.set); if (i.paid) settle(i); break; }
    case "item.pay": {
      const i = get(d.items, c.id), p = c.payment, amount = i.direction === "in" ? p.amount : -p.amount;
      if (p.typedIn) { rows.push({ id: p.txnId, date: p.date, description: i.title, amount, source: "manual", batchId: null, row: null, reference: "", categoryId: i.categoryId, fix: {} }); moves({ date: p.date, amount }, 1); }
      i.payments.push(p); i.paid += p.amount; settle(i);
      break;
    }
    case "item.unpay": {
      const i = get(d.items, c.id), p = i.payments.find(x => x.txnId === c.txnId);
      if (!p) throw new Refused("That payment is already gone.");
      if (p.typedIn) { d.txns = rows.filter(t => t.id !== p.txnId); moves({ date: p.date, amount: i.direction === "in" ? p.amount : -p.amount }, -1); }
      i.payments = i.payments.filter(x => x !== p); i.paid -= p.amount; settle(i);
      break;
    }
    case "txn.add": rows.push(c.txn); moves(c.txn, 1); break;
    case "txn.fix": {
      const t = row(c.txn);
      if (c.excluded !== !!t.fix.excluded) moves(t, c.excluded ? -1 : 1);
      t.fix = { ...(c.categoryId && c.categoryId !== t.categoryId ? { categoryId: c.categoryId } : {}), ...(c.excluded ? { excluded: true as const } : {}) };
      if (c.reason && Object.keys(t.fix).length) t.fix.reason = c.reason;
      if (c.rule && c.categoryId) {
        d.rules = [{ id: newId(), contains: c.rule, categoryId: c.categoryId, on: true } satisfies Rule, ...d.rules.filter(r => r.contains !== c.rule)];
        for (const y of rows) if (!categoryOf(y) && !y.fix.excluded && y.description.toUpperCase().includes(c.rule)) y.fix.categoryId = c.categoryId;
      }
      break;
    }
    case "txn.reset": { const t = row(c.txn); if (t.fix.excluded) moves(t, 1); t.fix = {}; break; }
    case "import": {
      const rules = d.rules.filter(r => r.on), skip = new Set(c.skip);
      d.batches.unshift(c.batch);
      for (const r of c.rows) if (!skip.has(r.row)) rows.push({ id: newId(), date: r.date, description: r.description, amount: r.amount, reference: r.reference, source: "import", batchId: c.batch.id, row: r.row, categoryId: rules.find(x => r.description.toUpperCase().includes(x.contains))?.categoryId ?? null, fix: {} });
      break;
    }
    case "import.remove": {
      const gone = new Set(rows.filter(t => t.batchId === c.id).map(t => t.id));
      if (d.items.some(i => i.payments.some(p => gone.has(p.txnId)))) throw new Refused("A row in this file is matched to a payment. Take that payment back first, under Cash items.");
      d.txns = rows.filter(t => !gone.has(t.id)); d.batches = d.batches.filter(b => b.id !== c.id);
      break;
    }
    case "category.add": d.categories.push({ id: c.id, name: c.name, direction: c.direction, active: true }); break;
    case "category.show": get(d.categories, c.id).active = c.active; break;
    case "rule.on": get(d.rules, c.id).on = c.on; break;
    case "scenario.add": d.scenarios.push({ id: c.id, name: c.name, type: c.type, assume: c.assume, snapshots: [] }); break;
    case "scenario.rename": get(d.scenarios, c.id).name = c.name; break;
    case "scenario.set": get(d.scenarios, c.id).assume = c.assume; break;
    case "scenario.remove": d.scenarios = d.scenarios.filter(s => s.id !== c.id); break;
    case "scenario.save": {
      const s = get(d.scenarios, c.id), f = outlook(before, today, s);
      s.snapshots.unshift({ id: c.snapshotId, at: today, version: s.snapshots.length + 1, low: f.low.closing, lowWeek: f.low.n, end: f.end, weeksBelow: f.below.length });
      break;
    }
    case "note": d.notes.unshift({ id: c.id, at: today, text: c.text }); break;
    case "settings": Object.assign(d.settings, c.set); break;
    case "opening": d.settings.opening = { amount: c.amount, asOf: c.asOf }; d.openings.unshift({ amount: c.amount, asOf: c.asOf, reason: c.reason }); break;
  }
  return d;
}
export const newId = () => crypto.randomUUID();
