import type { Brief } from "./types";
import { BUDGETS, FIELDS, HOURS } from "./stages";

/** Answers given on the front page wait in this browser tab until the account exists. */
const KEY = "landfall:brief";
type Answers = Pick<Brief, "fields" | "hours" | "budget" | "knows">;

export function keepDraft(f: FormData) {
  try { sessionStorage.setItem(KEY, JSON.stringify({ fields: f.getAll("fields"), hours: f.get("hours"), budget: f.get("budget"), knows: f.get("knows") })); } catch { /* Private windows can refuse. They answer again. */ }
}
export const rawDraft = () => { try { return sessionStorage.getItem(KEY); } catch { return null; } };
export function readDraft(raw: string | null): Answers | undefined {
  try {
    const d = JSON.parse(raw ?? "null") as Partial<Answers> | null, fields = (d?.fields ?? []).filter(k => k in FIELDS);
    return d && fields.length && d.hours! in HOURS && d.budget! in BUDGETS ? { fields, hours: d.hours!, budget: d.budget!, knows: String(d.knows ?? "").slice(0, 300) } : undefined;
  } catch { return undefined; }
}
