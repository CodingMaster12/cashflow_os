import type { AuditEvent } from "./api";
import { showDay } from "./dates";
import { showMoney } from "./money";
import { DAYS, INDUSTRIES, MONTHS, PROVINCES, ZONES } from "./options";

const NAMES: Record<string, string> = {
  name: "the business name", industry: "the trade", province: "the province", timezone: "the time zone", currency: "the currency",
  week_start_day: "the start of the week", fiscal_year_start_month: "the start of the fiscal year", reserve_amount: "the reserve",
};
const LISTS: Record<string, Record<string, string>> = { industry: INDUSTRIES, province: PROVINCES, timezone: ZONES, week_start_day: DAYS, fiscal_year_start_month: MONTHS };
const show = (field: string, v: string | null) => (v === null ? "nothing" : field.endsWith("_amount") ? showMoney(v) : LISTS[field]?.[v] ?? v);
/** Money inside a stored row must stay text, so quote it before parsing. */
const row = (v: string | null): Record<string, string | null> => JSON.parse((v ?? "{}").replace(/("(?:amount|reserve_amount)": )(-?[\d.]+)/g, '$1"$2"'));

/** One plain sentence per event. `who` turns a user id into a name. */
export function describe(e: AuditEvent, who: (id: string) => string): string {
  const a = e.actor_name, f = e.field_name ?? "", kind = `${e.entity_type}.${e.action}`;
  switch (kind) {
    case "businesses.created": return `${a} set up ${row(e.new_value).name}`;
    case "businesses.changed": return `${a} changed ${NAMES[f] ?? f} from ${show(f, e.old_value)} to ${show(f, e.new_value)}`;
    case "opening_balances.created": { const n = row(e.new_value); return `${a} set opening cash to ${showMoney(n.amount ?? "0.00")} as of ${showDay(n.as_of ?? "")}`; }
    case "memberships.created": return `${a} joined as ${row(e.new_value).role}`;
    case "memberships.changed": return `${a} changed ${who(e.entity_id)} from ${e.old_value} to ${e.new_value}`;
    case "memberships.removed": return e.entity_id === e.actor_id ? `${a} left` : `${a} removed ${who(e.entity_id)}`;
    case "invites.created": { const n = row(e.new_value); return `${a} invited ${n.email} as ${n.role}`; }
    case "invites.changed": return f === "revoked_at" ? `${a} cancelled an invite` : `${a} accepted an invite`;
    default: return `${a} ${e.action} ${e.entity_type.replace(/_/g, " ")}`;
  }
}
