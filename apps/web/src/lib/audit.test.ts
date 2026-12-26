import { expect, it } from "vitest";
import { sentence, tell } from "./audit";
import { FIRST_WEIGHTS } from "./stages";
import type { AuditEvent, Member } from "./types";

const ME = "u1", CHANGE = "c1";
const team = [{ user_id: ME, name: "Dana", email: "dana@example.com" }, { user_id: "u2", name: "", email: "sam@example.com" }] as Member[];
let id = 100;
const e = (o: Partial<AuditEvent>): AuditEvent => ({ id: id--, actor_id: ME, actor_name: "Dana", entity_type: "openings", entity_id: "x", action: "changed", field_name: null, old_value: null, new_value: null, reason: "", source: "app", created_at: "2026-12-26T12:00:00Z", change_id: null, label: "", ...o });
const say = (...events: Partial<AuditEvent>[]) => tell(events.map(e), team, ME).map(sentence);

it("reads as sentences", () => {
  expect(say({ entity_type: "briefs", field_name: "chosen_opening", new_value: "x", label: "Condo books" })).toEqual(["Dana chose Condo books"]);
  expect(say({ entity_type: "plans", field_name: "price", old_value: "149", new_value: "99", label: "Condo books" })).toEqual(["Dana changed the price of Condo books from $149 to $99"]);
  expect(say({ entity_type: "briefs", field_name: "weights", old_value: JSON.stringify(FIRST_WEIGHTS), new_value: JSON.stringify({ ...FIRST_WEIGHTS, room: 45 }) })).toEqual(["Dana changed what matters: room 20 to 45"]);
  expect(say({ entity_type: "memberships", entity_id: "u2", field_name: "role", old_value: "member", new_value: "admin" })).toEqual(["Dana changed sam@example.com from member to admin"]);
  expect(say({ entity_type: "findings", action: "created", source: "helper", actor_id: null, actor_name: "Your helper", label: "Rival raised its price" })).toEqual(["Your helper found: Rival raised its price"]);
});
it("leaves out entries that only repeat another", () => expect(say({ entity_type: "runs", field_name: "state", new_value: "working", label: "build" }, { entity_type: "plans", field_name: "features" })).toEqual([]));
it("still reads entries from the first version of this site", () => expect(say({ entity_type: "cash_items", action: "created", label: "Van repair" })).toEqual(["Dana created cash items, Van repair"]));
it("offers one undo for one press, and only for your own changes", () => {
  const both = [{ field_name: "asked", new_value: "4", change_id: CHANGE, label: "A" }, { field_name: "said_yes", new_value: "2", change_id: CHANGE, label: "A" }].map(e);
  expect(tell(both, team, ME).map(t => t.undo)).toEqual([null, CHANGE]);
  expect(tell(both.map(b => ({ ...b, actor_id: "u2" })), team, ME).every(t => t.undo === null)).toBe(true);
  expect(tell(both.map(b => ({ ...b, source: "helper" })), team, ME).every(t => t.undo === null)).toBe(true);
});
it("does not offer to undo people or keys", () => expect(tell([e({ entity_type: "helper_keys", action: "created", change_id: CHANGE, label: "Key 1" })], team, ME)[0].undo).toBeNull());
