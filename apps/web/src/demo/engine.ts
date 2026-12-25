/**
 * The demo's forecast. It follows the same rules, and passes the same shared cases
 * (packages/forecast-cases/cases.json), as the Python engine that is authoritative for real businesses.
 */
import { addDays, diffDays, occurrences, weekOf } from "./dates";
import type { Assumptions, CashItem, Data, Forecast, Line, Tone, Txn, Week } from "./types";

export const WEEKS = 13;
export const NONE: Assumptions = { delayDays: 0, pct: {}, extras: [], reserve: null };
export const categoryOf = (t: Txn) => t.fix.categoryId ?? t.categoryId;
export const isOpen = (i: CashItem) => i.status === "expected" || i.status === "confirmed";
/** An open one-off item whose date has passed. We do not know when it will move, so it is not counted. */
export const isLate = (i: CashItem, today: string) => isOpen(i) && i.repeat === "none" && i.date < today;
export const left = (i: CashItem) => i.amount - i.paid;
/** Half a cent rounds away from zero, once, on the finished line. */
export const scale = (cents: number, pct: number) => { const v = Math.abs(cents) * (10000 + Math.round(pct * 100)); return Math.sign(cents) * Math.floor((v + 5000) / 10000); };

export function cashToday(d: Data, today: string) {
  const { amount, asOf } = d.settings.opening;
  return d.txns.reduce((sum, t) => (t.date > asOf && t.date <= today && !t.fix.excluded ? sum + t.amount : sum), amount);
}

export function forecast(d: Data, today: string, assume: Assumptions = NONE): Forecast {
  const start = weekOf(today, d.settings.weekStart), end = addDays(start, WEEKS * 7 - 1), reserve = assume.reserve ?? d.settings.reserve, lines: Line[] = [];
  const add = (l: Line) => { if (l.amount !== 0 && l.date >= today && l.date <= end) lines.push(l); };
  for (const i of d.items) {
    if (!isOpen(i) || isLate(i, today)) continue;
    const sign = i.direction === "in" ? 1 : -1, pct = assume.pct[i.categoryId] ?? 0, delay = i.kind === "invoice" ? assume.delayDays : 0;
    // Looks back by the delay so a payment pushed into the window is not lost.
    for (const date of occurrences(i.date, i.repeat, i.until, addDays(today, -Math.max(0, delay)), addDays(end, Math.max(0, -delay)))) {
      const moved = addDays(date, delay), when = moved < today ? today : moved;
      add({ itemId: i.id, title: i.title, party: i.party, kind: i.kind, date: when, amount: scale(sign * left(i), pct), status: i.status, confidence: i.confidence, categoryId: i.categoryId, repeat: i.repeat, changed: delay !== 0 || pct !== 0 || i.date !== i.original.date || i.amount !== i.original.amount });
    }
  }
  for (const x of assume.extras) for (const date of occurrences(x.date, x.repeat, null, today, end)) add({ itemId: x.id, title: x.title, party: "", kind: "extra", date, amount: (x.direction === "in" ? 1 : -1) * x.amount, status: "scenario", confidence: "low", categoryId: "", repeat: x.repeat, changed: true });
  lines.sort((a, b) => a.date.localeCompare(b.date) || Math.abs(b.amount) - Math.abs(a.amount));

  const cash = cashToday(d, today), weeks: Week[] = [];
  let opening = cash;
  for (let n = 1; n <= WEEKS; n++) {
    const from = addDays(start, (n - 1) * 7), to = addDays(from, 6), mine = lines.filter(l => l.date >= from && l.date <= to);
    const sum = (ok: (l: Line) => boolean) => mine.reduce((s, l) => (ok(l) ? s + Math.abs(l.amount) : s), 0);
    const w = {
      n, start: from, end: to, opening, lines: mine, confirmedIn: sum(l => l.amount > 0 && l.status === "confirmed"), expectedIn: sum(l => l.amount > 0 && l.status !== "confirmed"),
      confirmedOut: sum(l => l.amount < 0 && l.status === "confirmed"), expectedOut: sum(l => l.amount < 0 && l.status !== "confirmed"),
    };
    const closing = opening + w.confirmedIn + w.expectedIn - w.confirmedOut - w.expectedOut;
    weeks.push({ ...w, closing });
    opening = closing;
  }
  const low = weeks.reduce((a, b) => (b.closing < a.closing ? b : a)), tone: Tone = low.closing < 0 ? "short" : low.closing < reserve ? "tight" : "healthy";
  return {
    weeks, low, end: opening, cash, reserve, tone, below: weeks.filter(w => w.closing < reserve), late: d.items.filter(i => isLate(i, today)),
    totalIn: weeks.reduce((s, w) => s + w.confirmedIn + w.expectedIn, 0), totalOut: weeks.reduce((s, w) => s + w.confirmedOut + w.expectedOut, 0),
  };
}

export type Insight = { id: string; level: "act" | "watch" | "fine"; title: string; why: string; link: string; action: string };
type Say = { money: (c: number) => string; day: (d: string) => string };

/** Findings are plain rules over the forecast. Each one says which numbers it came from. */
export function insights(d: Data, f: Forecast, today: string, { money, day }: Say): Insight[] {
  const out: Insight[] = [], first = f.below[0];
  if (first) {
    const top = f.weeks.slice(0, first.n).flatMap(w => w.lines).filter(l => l.amount < 0).sort((a, b) => a.amount - b.amount).slice(0, 3);
    out.push({ id: "low", level: "act", title: first.closing < 0 ? `Week ${first.n} ends ${money(-first.closing)} overdrawn` : `Week ${first.n} ends ${money(f.reserve - first.closing)} under your reserve`,
      why: `The biggest payments before then are ${top.map(l => `${l.title} (${money(-l.amount)}, ${day(l.date)})`).join(", ")}.`, link: "forecast", action: "Open the forecast" });
  } else out.push({ id: "low", level: "fine", title: "No week dips under your reserve", why: `The lowest close is ${money(f.low.closing)} in week ${f.low.n}. Your reserve is ${money(f.reserve)}.`, link: "forecast", action: "Open the forecast" });

  const lateIn = f.late.filter(i => i.direction === "in"), lateOut = f.late.filter(i => i.direction === "out");
  if (lateIn.length) out.push({ id: "late-in", level: "act", title: `${money(lateIn.reduce((s, i) => s + left(i), 0))} is late and not in your forecast`, why: `${lateIn.map(i => `${i.title}, expected ${day(i.date)}`).join("; ")}. Pick a new date to count it again.`, link: "cash-items", action: "Set a new date" });
  if (lateOut.length) out.push({ id: "late-out", level: "act", title: `${money(lateOut.reduce((s, i) => s + left(i), 0))} in bills is past its date and not in your forecast`, why: `${lateOut.map(i => i.title).join(", ")}. Mark it paid or pick a new date, or your cash will look higher than it is.`, link: "cash-items", action: "Fix these bills" });

  const invoices = d.items.filter(i => isOpen(i) && i.kind === "invoice" && !isLate(i, today)), owed = invoices.reduce((s, i) => s + left(i), 0), by = new Map<string, number>();
  for (const i of invoices) by.set(i.party || i.title, (by.get(i.party || i.title) ?? 0) + left(i));
  const [who, share] = [...by].sort((a, b) => b[1] - a[1])[0] ?? ["", 0];
  if (invoices.length > 1 && share * 100 >= owed * 35) out.push({ id: "one", level: "watch", title: `${Math.round(share / owed * 100)}% of what you are owed is from one customer`, why: `${who} owes ${money(share)} of ${money(owed)} in open invoices. If they pay late, you feel it.`, link: "scenarios", action: "Test a late payment" });
  const shaky = invoices.filter(i => i.confidence === "low");
  if (shaky.length) out.push({ id: "shaky", level: "watch", title: `${shaky.length} expected ${shaky.length === 1 ? "receipt is" : "receipts are"} marked low confidence`, why: `${shaky.map(i => `${i.title} (${money(left(i))})`).join(", ")}. The forecast counts the full amount.`, link: "cash-items", action: "Review" });

  const all = f.weeks.flatMap(w => w.lines), big = (s: number) => all.filter(l => l.amount * s > 0).sort((a, b) => (b.amount - a.amount) * s)[0], bi = big(1), bo = big(-1);
  if (bi && bo) out.push({ id: "big", level: "watch", title: `Your two biggest movements are ${money(bi.amount)} in and ${money(-bo.amount)} out`, why: `${bi.title} on ${day(bi.date)}, and ${bo.title} on ${day(bo.date)}.`, link: "forecast", action: "See them" });
  const bare = d.txns.filter(t => !categoryOf(t) && !t.fix.excluded).length;
  if (bare) out.push({ id: "bare", level: "watch", title: `${bare} bank ${bare === 1 ? "row has" : "rows have"} no category`, why: "Categories do not change your cash. They make scenarios and reports right.", link: "transactions?show=none", action: "Sort them" });
  const last = d.txns.filter(t => t.source === "import").reduce((m, t) => (t.date > m ? t.date : m), ""), age = last ? diffDays(last, today) : 0;
  if (!last) out.push({ id: "stale", level: "watch", title: "No bank file yet", why: "Your cash figure is only the opening balance you typed.", link: "imports", action: "Import a bank CSV" });
  else if (age > 7) out.push({ id: "stale", level: "watch", title: `Your last bank row is ${age} days old`, why: `It is dated ${day(last)}. Import a newer file to be sure of today’s cash.`, link: "imports", action: "Import a bank CSV" });
  const rank = { act: 0, watch: 1, fine: 2 };
  return out.sort((a, b) => rank[a.level] - rank[b.level]);
}
