import { describe, expect, test } from "vitest";
import { sample, TODAY } from "@/demo/sample";
import { money, signed, STATUS } from "./bits";
import { apply, type Command, newId, Refused, say } from "./commands";
import { cashToday, forecast, outlook } from "./engine";
import type { Data, Txn } from "./types";

const d = sample(), item = d.items.find(i => i.kind === "invoice" && i.repeat === "none" && i.date >= TODAY && !i.paid)!, words = (data: Data, c: Command) => say(data, c, { money, signed, status: STATUS });
const row: Txn = { id: newId(), date: TODAY, description: "FUEL CARD 0001", amount: -5000, source: "manual", batchId: null, row: null, reference: "", categoryId: null, fix: {} };
/** The same business as an account sees it: bank rows and the forecast stay on the server. */
const account = (): Data => ({ ...sample(), txns: [], server: { cash: cashToday(d, TODAY), lastBankDay: "", uncategorised: 0, base: forecast(d, TODAY), scenarios: {} } });

test("a change never touches the copy it started from", () => {
  const before = JSON.stringify(d);
  apply(d, { do: "item.edit", id: item.id, set: { date: "2027-02-01" }, reason: "" }, TODAY);
  apply(d, { do: "txn.add", txn: row }, TODAY);
  expect(JSON.stringify(d)).toBe(before);
});

test("paying in full, then taking it back, is where it started", () => {
  const pay = { txnId: newId(), amount: item.amount, date: TODAY, text: item.title, typedIn: true }, paid = apply(d, { do: "item.pay", id: item.id, payment: pay }, TODAY);
  expect(paid.items.find(i => i.id === item.id)).toMatchObject({ status: "paid", paid: item.amount });
  expect(forecast(paid, TODAY).end).toBe(forecast(d, TODAY).end); // Counted once, as cash instead of as expected.
  const back = apply(paid, { do: "item.unpay", id: item.id, txnId: pay.txnId }, TODAY);
  expect(forecast(back, TODAY)).toMatchObject({ cash: cashToday(d, TODAY), end: forecast(d, TODAY).end });
});

describe("the guess an account shows while saving", () => {
  test("drops the server's forecast and keeps its cash right", () => {
    const a = account(), added = apply(a, { do: "txn.add", txn: row }, TODAY), out = apply(added, { do: "txn.fix", txn: row, categoryId: null, excluded: true, reason: "x", rule: null }, TODAY);
    expect([a, added, out].map(x => cashToday(x, TODAY) - cashToday(a, TODAY))).toEqual([0, -5000, 0]);
    expect(outlook(added, TODAY).cash).toBe(cashToday(a, TODAY) - 5000);
    expect(outlook(a, TODAY)).toBe(a.server!.base);
  });
  test("agrees with the demo about every item change", () => {
    const pay = { txnId: newId(), amount: 100, date: TODAY, text: "", typedIn: true };
    for (const c of [{ do: "item.edit", id: item.id, set: { amount: item.amount + 1, date: "2027-02-01" }, reason: "x" }, { do: "item.edit", id: item.id, set: { status: "cancelled" }, reason: "" }, { do: "item.pay", id: item.id, payment: pay }] satisfies Command[]) expect(outlook(apply(account(), c, TODAY), TODAY)).toEqual(forecast(apply(d, c, TODAY), TODAY));
  });
});

test("a file with a matched row cannot leave", () => {
  const id = newId(), batch = { id, filename: "a.csv", at: TODAY, rows: 1, accepted: 1, duplicates: 0, header: [], rejected: [] };
  const loaded = apply(d, { do: "import", batch, rows: [{ row: 2, date: TODAY, description: "E-TRANSFER", amount: item.amount, reference: "", print: "" }, { row: 3, date: TODAY, description: "SKIP", amount: 1, reference: "", print: "" }], skip: [3], keep: [] }, TODAY), txn = loaded.txns.at(-1)!;
  expect(loaded.txns.length).toBe(d.txns.length + 1);
  const paid = apply(loaded, { do: "item.pay", id: item.id, payment: { txnId: txn.id, amount: item.amount, date: TODAY, text: "", typedIn: false } }, TODAY);
  expect(() => apply(paid, { do: "import.remove", id }, TODAY)).toThrow(Refused);
  expect(apply(loaded, { do: "import.remove", id }, TODAY).txns).toEqual(d.txns);
});

test("changes are named plainly", () => {
  expect(words(d, { do: "item.edit", id: item.id, set: { title: item.title, date: "2027-02-01" }, reason: "" })).toMatch(/^moved .+ to Feb 1$/);
  expect(words(d, { do: "item.edit", id: item.id, set: { amount: 100, status: "confirmed" }, reason: "x" })).toMatch(/: amount from \$.+ to \$1, status to confirmed$/);
  expect(words(d, { do: "txn.fix", txn: row, categoryId: "fuel", excluded: false, reason: "", rule: null })).toMatch(/^filed FUEL CARD 0001 under Fuel/);
  expect(() => words(d, { do: "scenario.remove", id: "gone" })).toThrow(Refused);
});
