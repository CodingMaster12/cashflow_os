/** A made-up Ontario HVAC contractor. The same every time, so "Reset" really resets. */
import type { CashItem, Category, Data, Txn } from "./types";

export const TODAY = "2027-01-04", ACTOR = "You (demo)";
const CATS: [string, string, Category["direction"]][] = [
  ["receipts", "Customer receipts", "in"], ["materials", "Materials", "out"], ["subs", "Subcontractors", "out"], ["payroll", "Payroll", "out"], ["rent", "Rent", "out"], ["fuel", "Fuel and vehicle", "out"],
  ["insurance", "Insurance", "out"], ["utilities", "Utilities", "out"], ["software", "Software", "out"], ["taxes", "Taxes", "out"], ["debt", "Debt service", "out"], ["draw", "Owner draw", "out"], ["other", "Other", "both"]];

const item = (i: Partial<CashItem> & Pick<CashItem, "id" | "title" | "direction" | "kind" | "amount" | "date" | "categoryId">): CashItem => ({
  party: "", due: null, issued: null, status: "expected", confidence: "medium", repeat: "none", until: null, paid: 0, links: [], original: { amount: i.amount, date: i.date }, ...i });
const YEAR = "2027-12-31";
const items: CashItem[] = [
  item({ id: "furnace", title: "Furnace install", short: "Furnace", party: "Homeowner, Hamilton", direction: "in", kind: "invoice", amount: 1420000, date: "2027-01-20", due: "2027-01-15", issued: "2026-12-16", categoryId: "receipts" }),
  item({ id: "hst", title: "HST instalment", short: "HST", party: "Canada Revenue Agency", direction: "out", kind: "tax", amount: 510000, date: "2027-01-29", due: "2027-01-31", categoryId: "taxes" }),
  item({ id: "boiler", title: "Boiler retrofit", short: "Boiler", party: "Condo board, Burlington", direction: "in", kind: "invoice", amount: 960000, date: "2027-02-10", due: "2027-02-05", issued: "2027-01-04", status: "confirmed", confidence: "high", categoryId: "receipts" }),
  item({ id: "units", title: "Spring AC stock", short: "AC stock", party: "Equipment supplier", direction: "out", kind: "bill", amount: 1150000, date: "2027-02-24", due: "2027-02-26", confidence: "high", categoryId: "materials" }),
  item({ id: "rooftop", title: "Rooftop unit", short: "Rooftop", party: "Daycare, Guelph", direction: "in", kind: "invoice", amount: 780000, date: "2027-03-10", due: "2027-03-01", issued: "2027-01-04", confidence: "low", categoryId: "receipts" }),
  item({ id: "condenser", title: "Condenser repair", short: "Condenser", party: "Bakery, Dundas", direction: "in", kind: "invoice", amount: 234000, date: "2026-12-30", due: "2026-12-18", issued: "2026-11-18", categoryId: "receipts" }),
  item({ id: "calls", title: "Service calls", party: "Paid on the day", direction: "in", kind: "income", amount: 315000, date: "2027-01-08", repeat: "weekly", until: YEAR, categoryId: "receipts" }),
  item({ id: "pay", title: "Payroll", party: "Four staff", direction: "out", kind: "payroll", amount: 620000, date: "2027-01-08", repeat: "biweekly", until: YEAR, status: "confirmed", confidence: "high", categoryId: "payroll" }),
  item({ id: "parts", title: "Materials", party: "Parts counter", direction: "out", kind: "bill", amount: 190000, date: "2027-01-14", repeat: "biweekly", until: YEAR, categoryId: "materials" }),
  item({ id: "rent", title: "Shop rent", party: "Landlord", direction: "out", kind: "rent", amount: 240000, date: "2027-02-01", repeat: "monthly", until: YEAR, status: "confirmed", confidence: "high", categoryId: "rent" }),
  item({ id: "cover", title: "Insurance", party: "Insurer", direction: "out", kind: "bill", amount: 64000, date: "2027-01-15", repeat: "monthly", until: YEAR, status: "confirmed", confidence: "high", categoryId: "insurance" }),
  item({ id: "fuel", title: "Fuel and vans", direction: "out", kind: "bill", amount: 38000, date: "2027-01-08", repeat: "weekly", until: YEAR, categoryId: "fuel" }),
];
const rows: [string, string, number, string | null][] = [
  ["2026-11-27", "PAYROLL DEPOSIT 4 EMPLOYEES", -620000, "payroll"], ["2026-11-30", "E-TRANSFER SERVICE CALL 2281", 41800, "receipts"], ["2026-12-01", "SHOP RENT DECEMBER", -240000, "rent"], ["2026-12-02", "FUEL CARD 0417", -9640, "fuel"],
  ["2026-12-03", "PARTS COUNTER 1190", -71255, "materials"], ["2026-12-04", "CHEQUE DEPOSIT DUCTWORK", 685000, "receipts"], ["2026-12-07", "SCHEDULING SOFTWARE", -14900, "software"], ["2026-12-08", "E-TRANSFER SERVICE CALL 2290", 52500, "receipts"],
  ["2026-12-09", "FUEL CARD 0417", -11210, "fuel"], ["2026-12-10", "HYDRO BILL SHOP", -38615, "utilities"], ["2026-12-11", "PAYROLL DEPOSIT 4 EMPLOYEES", -620000, "payroll"], ["2026-12-14", "E-TRANSFER DEPOSIT", 184000, "receipts"],
  ["2026-12-15", "INSURANCE PREMIUM", -64000, "insurance"], ["2026-12-15", "PLUMBING SUPPLY COUNTER", -41267, null], ["2026-12-16", "FUEL CARD 0417", -10485, "fuel"], ["2026-12-17", "TRANSFER FROM SAVINGS", 500000, null], ["2026-12-18", "PAYPOINT 99-A TORONTO", -18830, null]];
const txns: Txn[] = rows.map(([date, description, amount, categoryId], n) => ({ id: `t${n + 1}`, date, description, amount, categoryId, source: "import", batchId: "b1", row: n + 2, reference: "", fix: {} }));

export const sample = (): Data => structuredClone<Data>({
  settings: { name: "Sample HVAC contractor", industry: "hvac", province: "ON", weekStart: 1, fiscalMonth: 1, reserve: 800000, opening: { amount: 2400000, asOf: "2027-01-03" } },
  openings: [{ amount: 2400000, asOf: "2027-01-03", reason: "First balance" }],
  categories: CATS.map(([id, name, direction]) => ({ id, name, direction, active: true })),
  rules: [{ id: "r1", contains: "FUEL CARD", categoryId: "fuel", on: true }, { id: "r2", contains: "PAYROLL", categoryId: "payroll", on: true }],
  txns, items, notes: [],
  scenarios: [
    { id: "cautious", name: "Customers pay late", type: "cautious", assume: { delayDays: 21, pct: {}, extras: [], reserve: null }, snapshots: [] },
    { id: "optimistic", name: "Busy spring", type: "optimistic", assume: { delayDays: 0, pct: { receipts: 10 }, extras: [], reserve: null }, snapshots: [] },
    { id: "van", name: "Buy a second van", type: "custom", assume: { delayDays: 0, pct: {}, extras: [{ id: "x1", title: "Van down payment", direction: "out", amount: 600000, date: "2027-02-15", repeat: "none" }, { id: "x2", title: "Van loan", direction: "out", amount: 74500, date: "2027-03-15", repeat: "monthly" }], reserve: null }, snapshots: [] }],
  batches: [{ id: "b1", filename: "chequing-nov-dec.csv", at: "2026-12-19T14:10:00Z", rows: 17, accepted: 17, duplicates: 0, header: [], rejected: [] }],
});

export const SAMPLE_CSV = `Date,Description,Withdrawals,Deposits,Reference
2026-12-18,PAYPOINT 99-A TORONTO,188.30,,
2026-12-21,E-TRANSFER SERVICE CALL 2304,,460.00,CA7731
2026-12-22,HOME DEPOT 7012 HAMILTON,412.67,,
2026-12-22,HOME DEPOT 7012 HAMILTON,412.67,,
2026-12-23,FUEL CARD 0417,98.20,,
31/02/2026,PARTS COUNTER 1190,75.00,,
2026-12-24,PAYROLL DEPOSIT 4 EMPLOYEES,"6,200.00",,
2026-12-29,CHEQUE DEPOSIT 118,,"3,975.50",118
2026-12-30,BANK FEE,,,
2027-01-04,E-TRANSFER SERVICE CALL 2311,,525.00,CA7802
`;
export const TEMPLATE_CSV = "date,description,amount,currency,account,reference\r\n2027-01-04,E-transfer from customer,1250.00,CAD,Chequing,\r\n2027-01-05,Parts supplier,-312.45,CAD,Chequing,\r\n";
