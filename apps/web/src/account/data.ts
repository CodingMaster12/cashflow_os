/** Turns what the API sends into what the shared screens read. Money goes from text to whole cents, exactly. */
import { addDays } from "@/book/dates";
import { finish } from "@/book/engine";
import type { Assumptions, Data, Forecast, Kind, Line, Txn, Week } from "@/book/types";
import type { components } from "@/lib/api-types";
import type { Business } from "@/lib/api";

type S = components["schemas"];
export type RawBook = S["BookOut"];
export const cents = (v: string) => Math.round(Number(v) * 100);

export const toTxn = (t: S["TransactionOut"]): Txn => ({
  id: t.id, date: t.day, description: t.description, amount: cents(t.amount), source: t.batch_id ? "import" : "manual", batchId: t.batch_id, row: t.source_row, reference: t.reference, categoryId: t.category_id,
  fix: { ...(t.fixed_category_id ? { categoryId: t.fixed_category_id } : {}), ...(t.excluded ? { excluded: true as const } : {}), ...(t.fix_reason ? { reason: t.fix_reason } : {}) },
});

type Named = Pick<Line, "title" | "party" | "kind" | "confidence" | "categoryId" | "repeat" | "changed"> & { extra: boolean };
function toForecast(raw: S["ForecastOut"], who: Map<string, Named>, late: Data["items"], assume?: Assumptions): Forecast {
  const weeks: Week[] = raw.weeks.map(w => ({
    n: w.number, start: w.start, end: addDays(w.start, 6), opening: cents(w.opening), confirmedIn: cents(w.confirmed_in), expectedIn: cents(w.expected_in), confirmedOut: cents(w.confirmed_out), expectedOut: cents(w.expected_out), closing: cents(w.closing),
    lines: w.lines.map(l => {
      const { extra, ...x } = who.get(l.source)!, touched = !!assume && (extra || !!assume.pct[x.categoryId] || (x.kind === "invoice" && assume.delayDays !== 0));
      return { ...x, itemId: l.source, date: l.day, amount: cents(l.amount), status: extra ? "scenario" : l.confirmed ? "confirmed" : "expected", changed: x.changed || touched };
    }),
  }));
  return finish(weeks, cents(raw.cash), cents(raw.reserve), late);
}

export function toData(b: RawBook, biz: Business): Data {
  const items: Data["items"] = b.items.map(i => ({
    id: i.id, title: i.title, party: i.party, direction: i.direction, kind: i.kind, amount: cents(i.amount), date: i.expected_on, due: i.due_on, issued: i.issued_on, status: i.status, confidence: i.confidence, categoryId: i.category_id, repeat: i.repeat, until: i.repeat_until,
    payments: i.payments.map(p => ({ txnId: p.transaction_id, amount: cents(p.amount), date: p.day, text: p.description, typedIn: p.typed_in })), paid: i.payments.reduce((s, p) => s + cents(p.amount), 0), original: { amount: cents(i.original_amount), date: i.original_on },
  }));
  const named = new Map<string, Named>(items.map(i => [i.id, { title: i.title, party: i.party, kind: i.kind as Kind, confidence: i.confidence, categoryId: i.categoryId, repeat: i.repeat, changed: i.date !== i.original.date || i.amount !== i.original.amount, extra: false }]));
  const late = (f: S["ForecastOut"]) => items.filter(i => f.late.includes(i.id));
  const scenarios = b.scenarios.map(s => ({
    id: s.id, name: s.name, type: s.scenario_type, assume: { delayDays: s.delay_days, pct: s.percents, reserve: s.reserve_amount === null ? null : cents(s.reserve_amount), extras: s.extras.map(x => ({ id: x.id, title: x.title, direction: x.direction, amount: cents(x.amount), date: x.day, repeat: x.repeat ?? "none" })) },
    snapshots: s.snapshots.map(v => ({ id: v.id, at: v.as_of, version: v.version, low: cents(v.low_amount), lowWeek: v.low_week, end: cents(v.end_amount), weeksBelow: v.weeks_below })),
  }));
  return {
    settings: { name: biz.name, industry: biz.industry, province: biz.province, weekStart: biz.week_start_day, fiscalMonth: biz.fiscal_year_start_month, reserve: cents(biz.reserve_amount), opening: { amount: cents(biz.opening.amount), asOf: biz.opening.as_of } },
    openings: [], txns: [], items, scenarios,
    categories: b.categories.map(c => ({ id: c.id, name: c.name, direction: c.direction as Data["categories"][number]["direction"], active: c.active, key: c.system_key, rows: c.rows })),
    rules: b.rules.map(r => ({ id: r.id, contains: r.contains, categoryId: r.category_id, on: r.enabled })),
    batches: b.batches.map(x => ({ id: x.id, filename: x.filename, at: dayIn(x.created_at, biz.timezone), rows: x.row_count, accepted: x.accepted_count, duplicates: x.duplicate_count, header: [], rejected: [], bad: x.rejected_count })),
    notes: b.notes.map(n => ({ id: n.id, at: dayIn(n.created_at, biz.timezone), text: n.body })),
    server: {
      cash: cents(b.forecast.cash), lastBankDay: b.last_bank_day ?? "", uncategorised: b.uncategorised, base: toForecast(b.forecast, named, late(b.forecast)),
      scenarios: Object.fromEntries(b.scenarios.map((s, n) => [s.id, toForecast(s.forecast, new Map([...named, ...scenarios[n].assume.extras.map(x => [x.id, { title: x.title, party: "", kind: "extra", confidence: "low", categoryId: "", repeat: x.repeat, changed: true, extra: true }] as const)]), late(s.forecast), scenarios[n].assume)])),
    },
  };
}
/** The calendar day of a moment, where the business is. */
const dayIn = (at: string, timeZone: string) => new Date(at).toLocaleDateString("en-CA", { timeZone });
