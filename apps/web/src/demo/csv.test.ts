import { expect, it } from "vitest";
import { cents, dateOrders, decode, duplicates, fingerprint, guess, read, readDate, split, toCsv } from "./csv";
import { sample, SAMPLE_CSV } from "./sample";

const load = (text: string, over = {}) => { const { header, rows } = split(text); return read(rows, { ...guess(header, rows), ...over }); };

it("reads signed amounts and separate in and out columns the same way", () => {
  const a = load("Date,Description,Amount\n2027-01-04,Parts,-12.50\n2027-01-05,Deposit,\"1,200.00\"\n"), b = load("Date,Description,Debit,Credit\n2027-01-04,Parts,12.50,\n2027-01-05,Deposit,,\"1,200.00\"\n");
  expect(a.good.map(r => r.amount)).toEqual([-1250, 120000]); expect(b.good).toEqual(a.good);
});
it("reads the ways banks write money", () => {
  expect(["(1,250.00)", "-5", "$1 250.00", "12.5", "7.00-", ".99", "+3"].map(cents)).toEqual([-125000, -500, 125000, 1250, -700, 99, 300]);
  expect(["", "abc", "1.234", "1,23", "--5", "1e3", "."].map(cents)).toEqual([null, null, null, null, null, null, null]);
});
it("never guesses an ambiguous date", () => {
  expect(dateOrders(["01/02/2027", "03/04/2027"])).toEqual(["mdy", "dmy"]); expect(dateOrders(["01/02/2027", "25/04/2027"])).toEqual(["dmy"]);
  expect(dateOrders(["2027-01-04", "31/02/2027"])).toEqual(["ymd"]); // One impossible date must not make the rest ambiguous.
  expect(readDate("01/02/2027", null)).toBeNull(); expect(guess(["Date", "Description", "Amount"], [{ cells: ["01/02/2027", "x", "1"] }]).order).toBeNull();
  expect([readDate("Jan 4, 2027", null), readDate("4-Jan-2027", null), readDate("20270104", null), readDate("2027-02-30", null)]).toEqual(["2027-01-04", "2027-01-04", "2027-01-04", null]);
});
it("finds the bad rows and both kinds of duplicate in the sample file", () => {
  const { good, rejected } = load(SAMPLE_CSV), saved = new Set(sample().txns.map(t => fingerprint(t.date, t.description, t.amount, t.reference)));
  expect(rejected.map(r => [r.row, r.reason])).toEqual([[7, "That date is not real, or is in a different format"], [10, "No amount"]]);
  expect([...duplicates(good, saved)]).toEqual([2, 5]); expect(good).toHaveLength(8);
});
it("refuses files it cannot trust", () => {
  expect(() => decode(new Uint8Array([0xff, 0xfe, 0x41]).buffer)).toThrow(/UTF-8/); expect(() => decode(new TextEncoder().encode("%PDF-1.7").buffer)).toThrow(/not a CSV/);
  expect(() => split('a,b\n"x,1')).toThrow(/never closed/); expect(() => split("a,b\n")).toThrow(/no rows/);
});
it("keeps quoted line breaks and row numbers", () => expect(split('a;b\r\n"x\ny; ""z""";1\r\n\r\nq;2').rows).toEqual([{ n: 2, cells: ['x\ny; "z"', "1"] }, { n: 5, cells: ["q", "2"] }]));
it("exports text that cannot run as a formula", () => expect(toCsv([["=SUM(A1)", "-12.50", "-cmd", 'a "b", c']])).toBe(`'=SUM(A1),-12.50,'-cmd,"a ""b"", c"\r\n`));
