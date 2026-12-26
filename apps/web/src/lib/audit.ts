import { CRITERIA, dollars, title } from "./stages";
import type { AuditEvent, Member } from "./types";

type Row = Record<string, unknown>;
const row = (v: string | null): Row => JSON.parse(v ?? "{}") as Row;
const LIMITS: Record<string, string> = { weekly_search: "the weekly search", build_alone: "building without asking" };
const RUNS: Record<string, string> = { research: "a search", identify: "a look for openings", evaluate: "a re-score", strategize: "a plan", build: "a build", optimize: "a check for fixes" };

/** Reads after a name: "Dana" + "chose Club treasurer’s handover". Null means another entry already says it. */
function one(e: AuditEvent, person: (id: string) => string): string | null {
  const f = e.field_name ?? "", it = e.label, to = e.new_value, n = row(e.action === "created" ? to : null), on = to === "true";
  switch (`${e.entity_type}.${e.action}`) {
    case "businesses.created": return `opened this workspace, ${n.name}`;
    case "businesses.changed": return f === "name" ? `renamed the workspace from ${e.old_value} to ${to}` : `changed ${f.replace(/_/g, " ")}`;
    case "memberships.created": return `joined as ${n.role}`;
    case "memberships.changed": return `changed ${person(e.entity_id)} from ${e.old_value} to ${to}`;
    case "memberships.removed": return e.entity_id === e.actor_id ? "left" : `removed ${person(e.entity_id)}`;
    case "invites.created": return `invited ${n.email} as ${n.role}`;
    case "invites.changed": return f === "revoked_at" ? "cancelled an invite" : "accepted an invite";
    case "helper_keys.created": return `made a helper key, ${it}`;
    case "helper_keys.changed": return `turned off the helper key ${it}`;
    case "briefs.created": return "said where to look";
    case "briefs.changed":
      if (f === "chosen_opening") return to ? `chose ${it}` : "took back the choice of what to build";
      if (f === "weights") { const a = row(e.old_value), b = row(to); return `changed what matters: ${CRITERIA.filter(([k]) => a[k] !== b[k]).map(([k, name]) => `${name.toLowerCase()} ${a[k]} to ${b[k]}`).join(", ")}`; }
      if (f === "monthly_limit") return `set the most to spend to ${dollars(Number(to))} a month`;
      return LIMITS[f] ? `turned ${on ? "on" : "off"} ${LIMITS[f]}` : `changed where to look: ${f}`;
    case "openings.created": return `found an opening, ${it}`;
    case "openings.changed": return f === "dropped" ? `${on ? "dropped" : "brought back"} ${it}` : f === "asked" ? `asked ${to} people about ${it}` : f === "said_yes" ? `counted ${to} who would pay for ${it}` : f === "scores" ? `re-scored ${it}` : null;
    case "findings.created": return `found: ${it}`;
    case "findings.changed": return `${on ? "marked as wrong" : "took back the wrong mark"}: ${it}`;
    case "plans.created": return `wrote a plan for ${it}`;
    case "plans.changed":
      if (f === "price_agreed_at") return to ? `agreed the price of ${it}` : `took back the price of ${it}`;
      if (f === "live_agreed_at") return to ? `agreed to put ${it} live` : `took back the yes to put ${it} live`;
      if (f === "price") return `changed the price of ${it} from ${dollars(Number(e.old_value))} to ${dollars(Number(to))}`;
      return f === "preview_url" ? `sent a new preview of ${it}` : null;
    case "fixes.created": return `proposed a fix: ${it}`;
    case "fixes.changed": return f === "done_at" ? `put a fix live: ${it}` : to === "yes" ? `agreed to a fix: ${it}` : to === "later" ? `left a fix for later: ${it}` : `took back the answer on a fix: ${it}`;
    case "runs.created": return `asked for ${RUNS[it] ?? "work"}`;
    case "runs.changed": return f !== "state" ? null : to === "done" ? `finished ${RUNS[it] ?? "work"}` : to === "failed" ? `could not finish ${RUNS[it] ?? "work"}` : to === "cancelled" ? `cancelled ${RUNS[it] ?? "work"}` : null;
    // Entries from the cash forecast this product used to be.
    default: return `${e.action} ${e.entity_type.replace(/_/g, " ")}${it ? `, ${it}` : ""}`;
  }
}

const UNDOABLE = new Set(["briefs", "openings", "findings", "plans", "fixes"]);
export type Told = { id: number; who: string; text: string; at: string; helper: boolean; reason: string; undo: string | null };

/** One press of a button can write many entries. They read as a few lines, newest first. */
export function tell(events: AuditEvent[], team: Member[], me: string): Told[] {
  const person = (id: string) => { const m = team.find(t => t.user_id === id); return m ? m.name || m.email : "a former teammate"; };
  const out: Told[] = [];
  for (let i = 0; i < events.length;) {
    const group = [events[i]];
    while (group[0].change_id && events[i + group.length]?.change_id === group[0].change_id) group.push(events[i + group.length]);
    i += group.length;
    const mine = group.every(e => e.actor_id === me && e.source === "app" && ((UNDOABLE.has(e.entity_type) && e.action === "changed") || (e.entity_type === "runs" && e.action === "created")));
    const lines = group.flatMap(e => { const text = one(e, person); return text ? [{ e, text }] : []; });
    lines.forEach(({ e, text }, n) => out.push({ id: e.id, who: e.actor_name, text, at: e.created_at, helper: e.source === "helper", reason: e.reason, undo: mine && n === lines.length - 1 ? e.change_id : null }));
  }
  return out;
}
export const sentence = (t: Told) => title(`${t.who} ${t.text}`);
