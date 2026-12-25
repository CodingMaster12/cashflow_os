import { expect, test } from "vitest";
import type { AuditEvent } from "./api";
import { namesFrom, tell } from "./audit";

let id = 1000;
const e = (change_id: string | null, entity_type: string, action: string, more: Partial<AuditEvent> = {}): AuditEvent => ({ id: id--, actor_id: "u1", actor_name: "Dana", entity_type, entity_id: "x", action, field_name: null, old_value: null, new_value: null, reason: "", source: "app", created_at: "2027-01-04T15:00:00Z", change_id, label: "", ...more });
const names = namesFrom([{ user_id: "u2", name: "", email: "vic@example.com" }], [{ id: "c1", name: "Fuel" }]), said = (...events: AuditEvent[]) => tell(events, names).map(t => t.text);

test("one press reads as one line, however many entries it wrote", () => {
  expect(said(e("a", "cash_items", "changed", { field_name: "status", old_value: "expected", new_value: "paid", label: "Furnace" }), e("a", "cash_item_payments", "created", { label: "Furnace", new_value: '{"amount": 2500.00}' }), e("a", "transactions", "created", { label: "Furnace", new_value: '{"amount": 2500.00, "day": "2027-01-04"}' }))).toEqual(["recorded $2,500 for Furnace"]);
  const fix = (row: string) => e("b", "transaction_overrides", "created", { entity_id: row, label: `ROW ${row}`, new_value: '{"category_id": "c1", "excluded": false}' });
  expect(said(fix("3"), fix("2"), e("b", "category_rules", "created", { label: "ROW", new_value: '{"category_id": "c1"}' }), fix("1"))).toEqual(["filed 2 matching rows", "made a rule: “ROW” goes to Fuel", "filed ROW 1 under Fuel"]);
});

test("item changes keep their values and cents", () => {
  const change = (field_name: string, old_value: string, new_value: string, change = "a") => e(change, "cash_items", "changed", { label: "Van", field_name, old_value, new_value });
  expect(said(change("expected_on", "2027-01-05", "2027-01-12"))).toEqual(["moved Van from Jan 5, 2027 to Jan 12, 2027"]);
  expect(said(change("amount", "9007199254740993.10", "5.00", "b"), change("category_id", "c1", "c2", "b"))).toEqual(["changed Van: amount from $9,007,199,254,740,993.10 to $5, category"]);
});

test("older entries without a change id still read as before", () => {
  expect(said(e(null, "businesses", "changed", { field_name: "reserve_amount", old_value: "8000.00", new_value: "30000.00" }), e(null, "memberships", "removed", { entity_id: "u2" }), e(null, "opening_balances", "created", { new_value: '{"amount": -12.30, "as_of": "2027-01-04"}' })))
    .toEqual(["changed the reserve from $8,000 to $30,000", "removed vic@example.com", "set opening cash to −$12.30 as of Jan 4, 2027"]);
});
