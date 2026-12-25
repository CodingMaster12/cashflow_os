// Sample HVAC contractor. All money is whole cents. Weeks start Monday, Jan 4 2027.
const START = Date.UTC(2027, 0, 4), DAY = 864e5;
export const WEEKS = 13, OPENING = 2400000, RESERVE = 800000;
export const weekDate = w => new Date(START + (w - 1) * 7 * DAY);
export const fmtDate = d => d.toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "UTC" });
export const money = (c, sign = false) => (c < 0 ? "−" : sign && c > 0 ? "+" : "") + "$" + Math.abs(Math.round(c / 100)).toLocaleString("en-CA");

export const BIG = [
  { id: "furnace", name: "Furnace install", short: "Furnace", who: "Homeowner, Hamilton", amount: 1420000, week: 3, kind: "Invoice" },
  { id: "hst", name: "HST instalment", short: "HST", who: "Your own estimate", amount: -510000, week: 4, kind: "Your estimate" },
  { id: "boiler", name: "Boiler retrofit", short: "Boiler", who: "Condo board, Burlington", amount: 960000, week: 6, kind: "Invoice" },
  { id: "units", name: "Spring AC stock", short: "AC stock", who: "Equipment supplier", amount: -1150000, week: 8, kind: "Bill" },
  { id: "rooftop", name: "Rooftop unit", short: "Rooftop", who: "Daycare, Guelph", amount: 780000, week: 10, kind: "Invoice" },
];
const every = (from, step) => w => w >= from && (w - from) % step === 0;
const on = (...ws) => w => ws.includes(w);
export const RECURRING = [
  { name: "Service calls", amount: 315000, hits: every(1, 1), kind: "Recurring" },
  { name: "Payroll", amount: -620000, hits: every(1, 2), kind: "Recurring" },
  { name: "Materials", amount: -190000, hits: every(2, 2), kind: "Recurring" },
  { name: "Rent", amount: -240000, hits: on(5, 9, 13), kind: "Recurring" },
  { name: "Insurance", amount: -64000, hits: on(2, 7, 11), kind: "Recurring" },
  { name: "Fuel and vans", amount: -38000, hits: every(1, 1), kind: "Recurring" },
];
export function forecast(moves = {}, { delay = 0 } = {}) {
  let cash = OPENING; const rows = [];
  for (let w = 1; w <= WEEKS; w++) {
    const items = [
      ...BIG.filter(b => (moves[b.id] ?? b.week) + (b.kind === "Invoice" ? delay : 0) === w).map(b => ({ ...b, moved: (moves[b.id] ?? b.week) !== b.week })),
      ...RECURRING.filter(r => r.hits(w)),
    ];
    const inn = items.reduce((s, i) => s + Math.max(0, i.amount), 0), out = items.reduce((s, i) => s - Math.min(0, i.amount), 0);
    rows.push({ w, date: weekDate(w), opening: cash, inn, out, closing: cash + inn - out, items }); cash += inn - out;
  }
  const low = rows.reduce((a, b) => (b.closing < a.closing ? b : a));
  return { rows, low, end: cash, below: rows.filter(r => r.closing < RESERVE), state: low.closing < 0 ? "short" : low.closing < RESERVE ? "tight" : "healthy" };
}
export const STATE_WORD = { healthy: "Above reserve", tight: "Below reserve", short: "Overdrawn" };
