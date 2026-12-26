import { expect, it } from "vitest";
import { cents, dateOrders, decode, duplicates, guess, read, readDate, split, toCsv } from "./bank-file";

const SAMPLE = `Date,Description,Amount
2027-01-04,BUS TO REGIONALS,-680.00
2027-01-04,CONCERT TICKETS,1240.00
2027-01-05,SHEET MUSIC,-112.40
2027-01-05,SHEET MUSIC,-112.40
31/31/2027,BAD DATE,-5.00
2027-01-06,NO AMOUNT,
2027-01-08,UNIFORM DEPOSIT,-300.00
`;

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
it("finds the bad rows and both kinds of duplicate", () => {
  const { good, rejected } = load(SAMPLE);
  expect(rejected.map(r => [r.row, r.reason])).toEqual([[6, "That date is not real, or is in a different format"], [7, "No amount"]]);
  const saved = [{ date: "2027-01-04", description: "Bus to Regionals", amount: -68000, reference: "", source: "import" as const }, { date: "2027-01-06", description: "Uniform deposit, Kim", amount: -30000, reference: "", source: "manual" as const }];
  expect([...duplicates(good, saved)]).toEqual([[2, "Looks like a duplicate."], [5, "Looks like a duplicate."], [8, "You added “Uniform deposit, Kim” by hand for the same amount."]]);
});
it("refuses files it cannot trust", () => {
  expect(() => decode(new Uint8Array([0xff, 0xfe, 0x41]).buffer)).toThrow(/UTF-8/); expect(() => decode(new TextEncoder().encode("%PDF-1.7").buffer)).toThrow(/not a CSV/);
  expect(() => split('a,b\n"x,1')).toThrow(/never closed/); expect(() => split("a,b\n")).toThrow(/no rows/);
});
it("keeps quoted line breaks and row numbers", () => expect(split('a;b\r\n"x\ny; ""z""";1\r\n\r\nq;2').rows).toEqual([{ n: 2, cells: ['x\ny; "z"', "1"] }, { n: 5, cells: ["q", "2"] }]));
it("exports text that cannot run as a formula", () => expect(toCsv([["=SUM(A1)", "-12.50", "-cmd", 'a "b", c']])).toBe(`'=SUM(A1),-12.50,'-cmd,"a ""b"", c"\r\n`));
