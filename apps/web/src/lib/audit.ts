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
type Row = Record<string, string | null>;
/** Money inside a stored row must stay text, so quote it before parsing. */
const row = (v: string | null): Row => JSON.parse((v ?? "{}").replace(/("(?:\w+_)?amount": )(-?[\d.]+)/g, '$1"$2"'));
const cash = (v: string | null | undefined) => showMoney(v ?? "0.00"), size = (v: string | null | undefined) => cash(v?.replace("-", ""));
const day = (v: string | null | undefined) => (v ? showDay(v) : "no date");

/** What changed on a cash item, one phrase per field. Fields missing here are named without their values. */
const ITEM: Record<string, (from: string | null, to: string | null) => string> = {
  amount: (a, b) => `amount from ${cash(a)} to ${cash(b)}`, expected_on: (a, b) => `date from ${day(a)} to ${day(b)}`, status: (a, b) => `status from ${a} to ${b}`, title: (a, b) => `name from ${a} to ${b}`, confidence: (a, b) => `confidence from ${a} to ${b}`,
  due_on: (_, b) => (b ? `due date to ${day(b)}` : "removed the due date"), issued_on: (_, b) => (b ? `issue date to ${day(b)}` : "removed the issue date"), repeat_until: (_, b) => (b ? `end date to ${day(b)}` : "removed the end date"),
};
const SCENARIO: Record<string, string> = { delay_days: "when invoices are paid", percents: "the percentages", extras: "the added items", reserve_amount: "the reserve" };

export type Names = { person: (id: string) => string; category: (id: string | null | undefined) => string };
/** Reads after a name: "Dana" + "added Furnace". Null means the entry only repeats what another one says. */
function one(e: AuditEvent, { person, category }: Names): string | null {
  const f = e.field_name ?? "", it = e.label, n = row(e.action === "created" ? e.new_value : null), o = row(e.action === "removed" ? e.old_value : null);
  switch (`${e.entity_type}.${e.action}`) {
    case "businesses.created": return `set up ${n.name}`;
    case "businesses.changed": return `changed ${NAMES[f] ?? f} from ${show(f, e.old_value)} to ${show(f, e.new_value)}`;
    case "opening_balances.created": return `set opening cash to ${cash(n.amount)} as of ${day(n.as_of)}`;
    case "memberships.created": return `joined as ${n.role}`;
    case "memberships.changed": return `changed ${person(e.entity_id)} from ${e.old_value} to ${e.new_value}`;
    case "memberships.removed": return e.entity_id === e.actor_id ? "left" : `removed ${person(e.entity_id)}`;
    case "invites.created": return `invited ${n.email} as ${n.role}`;
    case "invites.changed": return f === "revoked_at" ? "cancelled an invite" : "accepted an invite";
    case "categories.created": return `added the category ${it}`;
    case "categories.changed": return `${e.new_value === "true" ? "brought back" : "hid"} the category ${it}`;
    case "categories.removed": return `removed the category ${it}`;
    case "category_rules.created": return `made a rule: “${it}” goes to ${category(n.category_id)}`;
    case "category_rules.changed": return f === "enabled" ? `turned ${e.new_value === "true" ? "on" : "off"} the rule for “${it}”` : `changed the rule for “${it}” to ${category(e.new_value)}`;
    case "category_rules.removed": return `removed the rule for “${it}”`;
    case "import_batches.created": return `imported ${n.accepted_count} ${n.accepted_count === "1" || Number(n.accepted_count) === 1 ? "row" : "rows"} from ${it}`;
    case "import_batches.removed": return `removed ${it} and its rows`;
    case "transactions.created": return `added ${it}, ${cash(n.amount)} on ${day(n.day)}`;
    case "transactions.removed": return `removed ${it}, ${cash(o.amount)} on ${day(o.day)}`;
    case "transaction_overrides.created": return [String(n.excluded) === "true" && `left ${it} out of the forecast`, n.category_id && `filed ${it} under ${category(n.category_id)}`].filter(Boolean).join(" and ") || null;
    case "transaction_overrides.changed": return f === "excluded" ? (e.new_value === "true" ? `left ${it} out of the forecast` : `counted ${it} in the forecast again`) : f === "category_id" ? (e.new_value ? `filed ${it} under ${category(e.new_value)}` : `put ${it} back in its first category`) : null;
    case "transaction_overrides.removed": return `reset ${it} to its original values`;
    case "cash_items.created": return `added ${it}, ${cash(n.amount)} ${n.direction} on ${day(n.expected_on)}`;
    case "cash_items.removed": return `removed ${it}`;
    case "cash_item_payments.created": return `recorded ${size(n.amount)} for ${it}`;
    case "cash_item_payments.removed": return `took back the ${size(o.amount)} payment on ${it}`;
    case "scenarios.created": return `created scenario ${it}`;
    case "scenarios.changed": return f === "name" ? `renamed scenario ${e.old_value} to ${e.new_value}` : f === "removed_at" ? `${e.new_value ? "deleted" : "brought back"} scenario ${it}` : `changed ${SCENARIO[f] ?? f} in ${it}`;
    case "scenarios.removed": return `removed scenario ${it}`;
    case "forecast_snapshots.created": return `saved version ${n.version} of ${it}`;
    case "forecast_snapshots.removed": return `removed version ${o.version} of ${it}`;
    case "review_notes.created": return "saved a review note";
    case "review_notes.removed": return "removed a review note";
    default: return `${e.action} ${e.entity_type.replace(/_/g, " ")}`;
  }
}

export type Told = { id: number; who: string; text: string; reason: string; at: string };
/** One press of a button can write many entries. They read as one or two lines, newest first, and the raw entries stay in the export. */
export function tell(events: AuditEvent[], names: Names): Told[] {
  const out: Told[] = [];
  for (let i = 0; i < events.length; ) {
    const first = events[i], group = [first];
    while (first.change_id && events[i + group.length]?.change_id === first.change_id) group.push(events[i + group.length]);
    i += group.length;
    const add = (e: AuditEvent, text: string | null) => { if (text) out.push({ id: e.id, who: e.actor_name, text, reason: e.reason, at: e.created_at }); };
    const paid = group.some(e => e.entity_type === "cash_item_payments"), items = group.filter(e => e.entity_type === "cash_items" && e.action === "changed" && !(paid && e.field_name === "status"));
    const filed = group.filter(e => e.entity_type === "transaction_overrides"), many = new Set(filed.map(e => e.entity_id)).size > 1, ruled = group.some(e => e.entity_type === "category_rules");
    // The row someone opened is written first. The rest were filled in by its rule.
    const main = filed.at(-1)?.entity_id;
    for (const e of group) {
      if (paid && e.entity_type === "transactions") continue;
      if (items.includes(e)) { if (e === items[0]) add(e, items.length === 1 && e.field_name === "expected_on" ? `moved ${e.label} from ${day(e.old_value)} to ${day(e.new_value)}` : `changed ${e.label}: ${items.map(x => ITEM[x.field_name ?? ""]?.(x.old_value, x.new_value) ?? (x.field_name ?? "").replace(/_id$|_/g, " ").trim()).join(", ")}`); continue; }
      if (e.entity_type === "cash_items" && e.action === "changed") continue;
      if (many && ruled && e.entity_type === "transaction_overrides" && e.entity_id !== main) { if (e === filed[0]) { const n = new Set(filed.map(x => x.entity_id)).size - 1; add(e, `filed ${n} matching ${n === 1 ? "row" : "rows"}`); } continue; }
      add(e, one(e, names));
    }
  }
  return out;
}
/** Turns the lists the API sends into names. */
export const namesFrom = (team: { user_id: string; name: string; email: string }[], categories: { id: string; name: string }[]): Names => ({
  person: id => { const m = team.find(t => t.user_id === id); return m ? m.name || m.email : "a former teammate"; },
  category: id => categories.find(c => c.id === id)?.name ?? "a category",
});
