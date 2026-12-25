import { describe, expect, it } from "vitest";
import { forecast as landing } from "@/landing/data.js";
import { readMoney, showMoney } from "@/lib/money";
import { nextPath } from "@/lib/next-path";
import { occurrences, weekOf } from "./dates";
import { forecast, insights, NONE, scale } from "./engine";
import { sample, TODAY } from "./sample";
import cases from "../../../../packages/forecast-cases/cases.json";
import type { Assumptions, CashItem, Data } from "./types";

const base = (items: Partial<CashItem>[], over: Partial<Data["settings"]> = {}): Data => ({
  ...sample(), txns: [], settings: { ...sample().settings, opening: { amount: 1000000, asOf: "2027-01-03" }, ...over },
  items: items.map((i, n) => ({ ...sample().items[0], id: `i${n}`, repeat: "none", until: null, paid: 0, date: "2027-01-12", original: { amount: i.amount ?? 0, date: i.date ?? "2027-01-12" }, ...i }) as CashItem) });
const run = (d: Data, a = NONE) => { const f = forecast(d, TODAY, a); f.weeks.forEach((w, n) => { expect(w.closing).toBe(w.opening + w.confirmedIn + w.expectedIn - w.confirmedOut - w.expectedOut); if (n) expect(w.opening).toBe(f.weeks[n - 1].closing); }); return f; };

describe("forecast rules from the spec", () => {
  it("$10,000 + $2,500 − $3,000 = $9,500", () => expect(run(base([{ amount: 250000 }, { amount: 300000, direction: "out" }])).weeks[1].closing).toBe(950000));
  it("counts a $1,200 invoice once, and not at all once it is paid", () => {
    const d = base([{ amount: 120000 }]), hits = (f: ReturnType<typeof run>) => f.weeks.flatMap(w => w.lines.map(l => [w.n, l.amount]));
    expect(hits(run(d))).toEqual([[2, 120000]]);
    d.items[0].status = "paid";
    d.txns = [{ id: "t", date: TODAY, description: "x", amount: 120000, source: "import", batchId: null, row: null, reference: "", categoryId: null, fix: {} }];
    expect(hits(run(d))).toEqual([]); expect(run(d).end).toBe(1120000);
    d.txns[0].fix.excluded = true; expect(run(d).end).toBe(1000000);
  });
  it("counts only what is left of a part-paid invoice", () => expect(run(base([{ amount: 120000, paid: 50000 }])).end).toBe(1070000));
  it("repeats a $500 monthly bill three times in 13 weeks", () => expect(run(base([{ amount: 50000, direction: "out", repeat: "monthly", date: "2027-01-31" }])).weeks.flatMap(w => w.lines.map(l => l.date))).toEqual(["2027-01-31", "2027-02-28", "2027-03-31"]));
  it("ignores cancelled and draft items", () => expect(run(base([{ amount: 1, status: "cancelled" }, { amount: 1, status: "draft" }])).end).toBe(1000000));
  it("delays an invoice by 14 days without touching the base", () => {
    const d = base([{ amount: 120000 }]), before = JSON.stringify(d);
    expect(run(d, { ...NONE, delayDays: 14 }).weeks[3].expectedIn).toBe(120000); expect(run(d).weeks[1].expectedIn).toBe(120000); expect(JSON.stringify(d)).toBe(before);
  });
  it("keeps negative cash", () => expect(run(base([{ amount: 1500000, direction: "out" }])).low.closing).toBe(-500000));
  it("moves an item when the week starts on a different day", () => { const at = (weekStart: number) => run(base([{ amount: 1, date: "2027-01-10" }], { weekStart })).weeks.find(w => w.lines.length)!.n; expect([at(1), at(7)]).toEqual([1, 2]); });
  it("leaves late items out and reports them", () => { const f = run(base([{ amount: 5, date: "2027-01-03" }])); expect([f.end, f.late.length]).toEqual([1000000, 1]); });
  it("rounds a percentage once, half a cent away from zero", () => expect([scale(105, 10), scale(-105, 10), scale(333, -50), scale(100, 0)]).toEqual([116, -116, 167, 100]));
});

it("shows the same sample numbers as the landing page", () => {
  const f = run(sample()), l = landing({}) as { rows: { closing: number }[] };
  expect(f.weeks.map(w => w.closing)).toEqual(l.rows.map(r => r.closing)); expect([f.low.n, f.low.closing, f.tone]).toEqual([13, 1109000, "healthy"]);
});
it("finds the low week, the late invoice and the shaky one", () => {
  const d = sample(); d.items[0].date = "2027-03-10";
  expect(insights(d, forecast(d, TODAY), TODAY, { money: String, day: String }).map(i => i.id)).toEqual(["low", "late-in", "one", "shaky", "big", "bare", "stale"]);
});
it("handles leap days and every week start", () => {
  expect(occurrences("2028-02-29", "annual", null, "2028-01-01", "2030-12-31")).toEqual(["2028-02-29", "2029-02-28", "2030-02-28"]);
  expect([1, 7, 4].map(s => weekOf("2027-01-04", s))).toEqual(["2027-01-04", "2027-01-03", "2026-12-31"]);
});
it("reads and shows money without arithmetic", () => {
  expect(["24,000", "$24,000.5", "-12", "−0.00", "007"].map(readMoney)).toEqual(["24000.00", "24000.50", "-12.00", "0.00", "7.00"]);
  expect(["1,00", "1.005", "abc", "", "1e5", "24 000"].map(readMoney)).toEqual([null, null, null, null, null, null]);
  expect(["24000.00", "-1250.50", "999999999999.99"].map(v => showMoney(v))).toEqual(["$24,000", "−$1,250.50", "$999,999,999,999.99"]);
});
it("only ever sends people to our own pages", () => {
  for (const bad of ["//evil.com", "https://evil.com/app", "/\\evil.com", "/app/../x", "/app?x=1", undefined, ["/app"]]) expect(nextPath(bad, "http://localhost:3000")).toBe("/app/overview");
  expect(nextPath("http://localhost:3000/invite/ab-_1", "http://localhost:3000")).toBe("/invite/ab-_1");
});

describe("cases shared with the Python engine", () => {
  for (const c of cases as Case[]) it(c.name, () => {
    const d = { ...sample(), settings: { ...sample().settings, weekStart: c.weekStart, reserve: c.reserve, opening: c.opening }, items: c.items.map(i => ({ ...sample().items[0], ...i, original: { amount: i.amount, date: i.date } })) as CashItem[],
      txns: c.txns.map((t, n) => ({ id: `t${n}`, description: "", source: "import" as const, batchId: null, row: null, reference: "", categoryId: null, date: t.date, amount: t.amount, fix: t.excluded ? { excluded: true as const } : {} })) };
    const f = forecast(d, c.today, { ...c.assume, extras: c.assume.extras.map((x, n) => ({ ...x, id: `x${n}`, title: "" })) } as Assumptions);
    expect({ closing: f.weeks.map(w => w.closing), late: f.late.map(i => i.id) }).toEqual(c.expect);
  });
});
type Case = { name: string; today: string; weekStart: number; reserve: number; opening: { amount: number; asOf: string }; txns: { date: string; amount: number; excluded: boolean }[]; items: Pick<CashItem, "id" | "amount" | "date">[]; assume: Omit<Assumptions, "extras"> & { extras: object[] }; expect: { closing: number[]; late: string[] } };
