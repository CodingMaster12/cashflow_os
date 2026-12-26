import data from "./starter.json";
import type { Finding, Opening, Plan } from "./types";

/** The research everyone can read before signing up. The API gives each new workspace the same rows. */
export const READ_ON = data.read_on;
export const OPENINGS: Opening[] = data.openings.map(({ key, field, ...o }) => ({ ...o, id: key, field: field as Opening["field"], dropped: false, asked: 0, said_yes: 0, starter: true }));
export const FINDINGS: Finding[] = data.findings.map(({ opening, kind, ...f }, n) => ({
  ...f, id: `f${n}`, kind: kind as Finding["kind"], opening_id: opening, field: OPENINGS.find(o => o.id === opening)!.field, read_on: READ_ON, wrong: false,
}));
export const FIRST_PLAN: Pick<Plan, "price" | "period"> = { price: data.plan.price, period: data.plan.period as Plan["period"] };
