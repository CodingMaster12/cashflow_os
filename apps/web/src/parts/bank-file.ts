/**
 * Reads a bank's CSV export. Landfall itself does not use it yet: it is one of the finished parts the
 * first app starts from (see playbooks/build.md), kept here so its tests keep running.
 */
export type RejectedRow = { row: number; reason: string; cells: string[] };
/** A row that is already saved. `manual` means a person typed it in. */
export type SavedRow = { date: string; description: string; amount: number; reference: string; source: "import" | "manual" };

const day = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / 864e5;
const realDate = (y: number, m: number, d: number) => {
  const t = new Date(Date.UTC(y, m - 1, d));
  return y >= 1990 && y <= 2100 && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : null;
};

export const MAX_BYTES = 5 * 1024 * 1024, MAX_ROWS = 10000;
export type DateOrder = "ymd" | "mdy" | "dmy";
export type Mapping = { date: number; description: number; amount: number; debit: number; credit: number; reference: number; order: DateOrder | null };
export type ParsedRow = { row: number; date: string; description: string; amount: number; reference: string; print: string };
export class FileProblem extends Error {}

/** Reads quoted fields, doubled quotes and line breaks inside quotes. */
export function split(text: string): { header: string[]; rows: { n: number; cells: string[] }[] } {
  const src = text.replace(/^\uFEFF/, ""), first = src.slice(0, src.search(/\r|\n|$/)), count = (c: string) => first.split(c).length;
  const sep = [",", ";", "\t"].reduce((a, b) => (count(b) > count(a) ? b : a)), rows: { n: number; cells: string[] }[] = [];
  let cells: string[] = [], cell = "", quoted = false, n = 1, startLine = 1;
  const endRow = () => { cells.push(cell); if (cells.some(c => c.trim())) rows.push({ n: startLine, cells: cells.map(c => c.trim()) }); cells = []; cell = ""; startLine = n; };
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) { if (c === '"') { if (src[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else { if (c === "\n") n++; cell += c; } }
    else if (c === '"' && !cell.trim()) { quoted = true; cell = ""; }
    else if (c === sep) { cells.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && src[i + 1] === "\n") i++; n++; endRow(); }
    else cell += c;
  }
  if (quoted) throw new FileProblem(`A quote opened on line ${startLine} is never closed, so the rest of the file cannot be read.`);
  if (cell || cells.length) endRow();
  if (rows.length < 2) throw new FileProblem("This file has no rows under its header.");
  if (rows.length - 1 > MAX_ROWS) throw new FileProblem(`This file has ${rows.length - 1} rows. The limit is ${MAX_ROWS.toLocaleString("en-CA")}. Export a shorter date range.`);
  return { header: rows[0].cells, rows: rows.slice(1) };
}

export function decode(bytes: ArrayBuffer): string {
  if (bytes.byteLength > MAX_BYTES) throw new FileProblem("This file is over 5 MB. Export a shorter date range.");
  let text: string;
  try { text = new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch { throw new FileProblem("This file is not saved as UTF-8 text. Export it again as “CSV UTF-8”."); }
  if (text.includes("\0") || text.startsWith("%PDF") || text.startsWith("PK")) throw new FileProblem("This is not a CSV file. In your bank’s export options, choose CSV.");
  return text;
}

/** "(1,250.00)", "-1250", "$1 250.00" and "1250.00-" become whole cents. Unclear text returns null. */
export function cents(raw: string): number | null {
  let t = raw.trim().replace(/[−–]/g, "-").replace(/\s|\$|CAD/gi, ""), sign = 1;
  if (/^\(.*\)$/.test(t)) { sign = -1; t = t.slice(1, -1); }
  if (t.endsWith("-")) { sign = -sign; t = t.slice(0, -1); } else if (t.startsWith("-")) { sign = -sign; t = t.slice(1); } else if (t.startsWith("+")) t = t.slice(1);
  const m = /^(\d{1,3}(?:,\d{3})+|\d{1,12})?(?:\.(\d{1,2}))?$/.exec(t);
  if (!t || !m || (!m[1] && !m[2])) return null;
  const v = Number((m[1] ?? "0").replace(/,/g, "") + (m[2] ?? "").padEnd(2, "0"));
  return v ? sign * v : 0;
}

const MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
export function readDate(raw: string, order: DateOrder | null): string | null {
  const t = raw.trim().replace(/[T ]\d{1,2}:\d{2}.*$/, "");
  let m = /^(\d{4})[-/.]?(\d{2})[-/.]?(\d{2})$/.exec(t);
  if (m) return realDate(+m[1], +m[2], +m[3]);
  const word = /^(?:(\d{1,2})[- ]([a-z]{3})[a-z]*\.?|([a-z]{3})[a-z]*\.? (\d{1,2})),?[- ](\d{4})$/i.exec(t);
  if (word) return realDate(+word[5], MONTHS.indexOf((word[2] ?? word[3]).toLowerCase()) + 1, +(word[1] ?? word[4]));
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(t);
  if (!m || !order || order === "ymd") return null;
  return order === "mdy" ? realDate(+m[3], +m[1], +m[2]) : realDate(+m[3], +m[2], +m[1]);
}

/** Says which date orders fit every readable date. More than one means a person has to choose. */
export function dateOrders(values: string[]): DateOrder[] {
  const slashed = values.filter(v => /^\d{1,2}[-/.]\d{1,2}[-/.]\d{4}/.test(v.trim()));
  if (!slashed.length) return ["ymd"];
  const score = (o: DateOrder) => slashed.filter(v => readDate(v, o)).length, a = score("mdy"), b = score("dmy");
  return !a && !b ? ["ymd"] : a === b ? ["mdy", "dmy"] : a > b ? ["mdy"] : ["dmy"];
}

export function guess(header: string[], rows: { cells: string[] }[]): Mapping {
  const at = (re: RegExp) => header.findIndex(h => re.test(h)), date = at(/^(transaction |posted |posting )?date|date$/i);
  const debit = at(/debit|withdraw|money out|paid out/i), credit = at(/credit|deposit|money in|paid in/i), split = debit >= 0 && credit >= 0 && debit !== credit;
  const orders = date >= 0 ? dateOrders(rows.map(r => r.cells[date] ?? "")) : [];
  return { date, description: at(/desc|details|payee|memo|narrative|transaction$/i), amount: split ? -1 : at(/amount|value|cad/i), debit: split ? debit : -1, credit: split ? credit : -1, reference: at(/ref|cheque|check|confirmation/i), order: orders.length === 1 ? orders[0] : null };
}

export const fingerprint = (date: string, description: string, amount: number, reference: string) => [date, description.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(), amount, reference.trim().toLowerCase()].join("|");

export function read(rows: { n: number; cells: string[] }[], m: Mapping): { good: ParsedRow[]; rejected: RejectedRow[] } {
  const good: ParsedRow[] = [], rejected: RejectedRow[] = [];
  for (const { n, cells } of rows) {
    const no = (reason: string) => rejected.push({ row: n, reason, cells }), cell = (i: number) => (i >= 0 ? cells[i] ?? "" : "");
    const date = readDate(cell(m.date), m.order), description = cell(m.description).slice(0, 300);
    if (!cell(m.date)) { no("No date"); continue; }
    if (!date) { no("That date is not real, or is in a different format"); continue; }
    if (!description) { no("No description"); continue; }
    let amount: number | null;
    if (m.debit >= 0) {
      const d = cell(m.debit), c = cell(m.credit), dv = d ? cents(d) : 0, cv = c ? cents(c) : 0;
      if (!d && !c) { no("No amount"); continue; }
      if (dv && cv) { no("Money in and money out are both filled"); continue; }
      amount = dv === null || cv === null ? null : cv ? Math.abs(cv) : dv ? -Math.abs(dv) : 0;
    } else { if (!cell(m.amount)) { no("No amount"); continue; } amount = cents(cell(m.amount)); }
    if (amount === null) { no("The amount is not a number we can read"); continue; }
    if (amount === 0) { no("The amount is zero"); continue; }
    const reference = cell(m.reference);
    good.push({ row: n, date, description, amount, reference, print: fingerprint(date, description, amount, reference) });
  }
  return { good, rejected };
}

/** Rows already saved, repeated in the same file, or the bank's copy of something typed in by hand. */
export function duplicates(good: ParsedRow[], saved: SavedRow[]): Map<number, string> {
  const seen = new Set(saved.map(t => fingerprint(t.date, t.description, t.amount, t.reference))), byHand = saved.filter(t => t.source === "manual"), out = new Map<number, string>();
  for (const r of good) {
    const twin = byHand.findIndex(t => t.amount === r.amount && Math.abs(day(t.date) - day(r.date)) <= 5);
    if (seen.has(r.print)) out.set(r.row, "Looks like a duplicate.");
    else if (twin >= 0) out.set(r.row, `You added “${byHand.splice(twin, 1)[0].description}” by hand for the same amount.`);
    seen.add(r.print);
  }
  return out;
}

export const TEMPLATE_CSV = "date,description,amount,currency,account,reference\r\n2027-01-04,E-transfer from customer,1250.00,CAD,Chequing,\r\n2027-01-05,Parts supplier,-312.45,CAD,Chequing,\r\n";

/** Quotes fields, and stops a cell that starts like a formula from running in a spreadsheet. */
export const toCsv = (rows: (string | number)[][]) =>
  rows.map(r => r.map(c => { const s = String(c), safe = /^[=+@\t\r]|^-(?![\d.]+$)/.test(s) ? `'${s}` : s; return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe; }).join(",")).join("\r\n") + "\r\n";
export const plain = (c: number) => `${c < 0 ? "-" : ""}${Math.floor(Math.abs(c) / 100)}.${String(Math.abs(c) % 100).padStart(2, "0")}`;
