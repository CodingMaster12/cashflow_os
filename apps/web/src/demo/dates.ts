import type { Repeat } from "./types";

const DAY = 864e5, ms = (d: string) => Date.parse(`${d}T00:00:00Z`), iso = (t: number) => new Date(t).toISOString().slice(0, 10);
export const addDays = (d: string, n: number) => iso(ms(d) + n * DAY);
export const diffDays = (a: string, b: string) => Math.round((ms(b) - ms(a)) / DAY);
/** weekStart: 1 is Monday, 7 is Sunday. */
export const weekOf = (d: string, weekStart: number) => addDays(d, -((new Date(ms(d)).getUTCDay() - (weekStart % 7) + 7) % 7));
export const realDate = (y: number, m: number, d: number) => { const t = new Date(Date.UTC(y, m - 1, d)); return y >= 1990 && y <= 2100 && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? iso(t.getTime()) : null; };
export const short = (d: string) => new Date(ms(d)).toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "UTC" });
export const long = (d: string) => new Date(ms(d)).toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

/** The nth date of a repeating rule, always counted from the first so the 31st never drifts. */
function nth(start: string, repeat: Repeat, n: number): string {
  if (repeat === "weekly" || repeat === "biweekly") return addDays(start, n * (repeat === "weekly" ? 7 : 14));
  const [y, m, d] = start.split("-").map(Number), months = m - 1 + n * (repeat === "monthly" ? 1 : repeat === "quarterly" ? 3 : 12);
  const last = new Date(Date.UTC(y, months + 1, 0)).getUTCDate();
  return iso(Date.UTC(y, months, Math.min(d, last)));
}
export function occurrences(start: string, repeat: Repeat, until: string | null, from: string, to: string): string[] {
  if (repeat === "none") return start >= from && start <= to ? [start] : [];
  const out: string[] = [], stop = until && until < to ? until : to;
  for (let n = 0; n < 2000; n++) { const d = nth(start, repeat, n); if (d > stop) break; if (d >= from) out.push(d); }
  return out;
}
