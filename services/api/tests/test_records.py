"""Saving a forecast: bank rows, corrections, imports, cash items, scenarios and undo."""
from datetime import date, timedelta
from decimal import Decimal
from uuid import UUID, uuid4
from zoneinfo import ZoneInfo

import pytest
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError
from sqlalchemy.orm import Session

from app.api.businesses import today_in
from app.core.db import engine

TODAY = today_in("America/Toronto")
assert ZoneInfo("America/Toronto")


def on(days: int) -> str:
    return str(TODAY + timedelta(days=days))


class Shop:
    """One business and shortcuts for what its people do."""

    def __init__(self, boss, **over):
        self.boss = boss
        self.id = boss.start(**{"opening": {"amount": "10000.00", "as_of": on(-30)}, "reserve_amount": "2000.00", **over})
        self.category = {c["system_key"]: c["id"] for c in self.book()["categories"]}

    def __call__(self, method, path, body=None, who=None, ok=True):
        r = (who or self.boss)(method, f"/businesses/{self.id}{path}", body)
        assert not ok or r.status_code < 300, r.text
        return r.json() if ok else (r.status_code, r.json()["error"]["code"])

    def book(self):
        return self("GET", "/book")

    def item(self, **over):
        body = {"id": str(uuid4()), "title": "Furnace", "direction": "in", "kind": "invoice", "amount": "2500.00", "expected_on": on(7), "status": "expected", "confidence": "medium", "category_id": self.category["receipts"], **over}
        self("POST", "/cash-items", body)
        return body["id"]

    def row(self, amount="-100.00", day=-1, description="PARTS COUNTER", **over):
        body = {"id": str(uuid4()), "day": on(day), "description": description, "amount": amount, **over}
        self("POST", "/transactions", body)
        return body["id"]

    def load(self, rows, keep=(), rejected=(), ok=True, **over):
        rows = [r if isinstance(r, dict) else {"row": n + 2, "day": on(r[0]), "description": r[1], "amount": r[2]} for n, r in enumerate(rows)]
        return self("POST", "/imports", {"id": str(uuid4()), "filename": "bank.csv", "header": ["Date"], "rows": rows, "keep": list(keep), "rejected": list(rejected), **over}, ok=ok)

    def rows(self, query=""):
        return self("GET", f"/transactions{query}")

    def end(self):
        return self.book()["forecast"]["weeks"][-1]["closing"]


@pytest.fixture
def shop(person):
    return Shop(person("Dana"))


FILE = [(-3, "FUEL CARD 0417", "-98.20"), (-2, "HOME DEPOT", "-412.67"), (-2, "E-TRANSFER 2304", "460.00")]


def test_a_new_business_starts_with_its_categories_and_nothing_else(shop):
    b = shop.book()
    assert len(b["categories"]) == 13 and [b[k] for k in ("items", "rules", "scenarios", "batches", "notes")] == [[], [], [], [], []]
    assert {w["closing"] for w in b["forecast"]["weeks"]} == {"10000.00"} and b["last_bank_day"] is None
    assert not [e for e in shop("GET", "/audit-log")["events"] if e["entity_type"] == "categories"]


def test_forecast_is_opening_plus_in_minus_out(shop):
    shop.item()
    shop.item(direction="out", kind="bill", amount="3000.00", category_id=shop.category["materials"])
    f = shop.book()["forecast"]
    assert (f["cash"], f["weeks"][-1]["closing"]) == ("10000.00", "9500.00")
    for a, b in zip(f["weeks"], f["weeks"][1:], strict=False):
        assert a["closing"] == b["opening"]
    for w in f["weeks"]:
        assert Decimal(w["opening"]) + Decimal(w["confirmed_in"]) + Decimal(w["expected_in"]) - Decimal(w["confirmed_out"]) - Decimal(w["expected_out"]) == Decimal(w["closing"])


def test_only_rows_after_the_opening_balance_and_up_to_today_move_cash(shop):
    shop.load([(-31, "BEFORE", "-1.00"), (-30, "SAME DAY", "-10.00"), (-29, "AFTER", "-100.00"), (0, "TODAY", "-1000.00"), (1, "TOMORROW", "-5000.00")])
    assert shop.book()["forecast"]["cash"] == "8900.00"


def test_paying_an_invoice_never_counts_it_twice(shop):
    item = shop.item()
    assert shop.end() == "12500.00"
    shop.load([(-1, "E-TRANSFER 77", "2500.00")])
    assert shop.end() == "15000.00"  # Both count until someone says they are the same money.
    match = shop("GET", f"/cash-items/{item}/matches")
    assert [r["description"] for r in match] == ["E-TRANSFER 77"]
    shop("POST", f"/cash-items/{item}/payments", {"transaction_id": match[0]["id"]})
    saved = shop.book()["items"][0]
    assert shop.end() == "12500.00" and saved["status"] == "paid" and saved["payments"][0]["amount"] == "2500.00"
    other = shop.item(title="Boiler")
    assert shop("GET", f"/cash-items/{other}/matches") == []
    assert shop("POST", f"/cash-items/{other}/payments", {"transaction_id": match[0]["id"]}, ok=False) == (409, "already_used")
    shop("DELETE", f"/cash-items/{item}/payments/{match[0]['id']}")
    assert shop.end() == "17500.00" and shop.rows()["count"] == 1  # The bank row stays: the bank says it happened.


def test_part_payment_typed_in_by_hand(shop):
    item, pay = shop.item(), str(uuid4())
    assert shop("POST", f"/cash-items/{item}/payments", {"transaction_id": pay, "amount": "2500.01", "day": on(0)}, ok=False) == (422, "too_much")
    assert shop("POST", f"/cash-items/{item}/payments", {"transaction_id": pay, "amount": "1000.00", "day": on(1)}, ok=False) == (422, "future_date")
    shop("POST", f"/cash-items/{item}/payments", {"transaction_id": pay, "amount": "1000.00", "day": on(0)})
    assert (shop.book()["forecast"]["cash"], shop.end(), shop.book()["items"][0]["status"]) == ("11000.00", "12500.00", "expected")
    assert shop("PATCH", f"/cash-items/{item}", {"amount": "999.00", "reason": "x"}, ok=False) == (422, "under_paid")
    assert shop("PATCH", f"/cash-items/{item}", {"direction": "out"}, ok=False) == (409, "has_payments")
    # The bank's own copy of that payment turns up later, and is caught.
    assert shop.load([(0, "MOBILE DEPOSIT", "1000.00")], ok=False) == (409, "nothing_new")
    shop("DELETE", f"/cash-items/{item}/payments/{pay}")
    assert (shop.rows()["count"], shop.end()) == (0, "12500.00")


def test_late_items_are_left_out_until_redated(shop):
    late = shop.item(expected_on=on(-2))
    assert shop.book()["forecast"]["late"] == [late] and shop.end() == "10000.00"
    shop("PATCH", f"/cash-items/{late}", {"expected_on": on(3)})
    b = shop.book()
    assert b["forecast"]["late"] == [] and shop.end() == "12500.00" and b["items"][0]["original_on"] == on(-2)


def test_item_rules(shop):
    bad = {"id": str(uuid4()), "title": "Rent", "direction": "out", "kind": "rent", "amount": "10.00", "expected_on": on(1), "status": "expected", "confidence": "high", "category_id": shop.category["rent"]}
    for over in ({"repeat": "monthly"}, {"repeat": "monthly", "repeat_until": on(0)}, {"repeat_until": on(9)}, {"amount": "0.00"}, {"amount": "-5.00"}, {"amount": 5}, {"status": "paid"}, {"title": " "}, {"category_id": str(uuid4())}, {"expected_on": "2026-02-30"}, {"original_amount": "1.00"}):
        assert shop("POST", "/cash-items", {**bad, **over}, ok=False)[0] == 422, over
    item = shop.item()
    assert shop("PATCH", f"/cash-items/{item}", {"amount": "2600.00"}, ok=False) == (422, "reason_needed")
    assert shop("PATCH", f"/cash-items/{item}", {"title": None}, ok=False) == (422, "empty")
    shop("PATCH", f"/cash-items/{item}", {"amount": "2600.00", "reason": "Added a vent"})
    e = shop("GET", "/audit-log")["events"][0]
    assert (e["label"], e["field_name"], e["old_value"], e["new_value"], e["reason"], e["actor_name"]) == ("Furnace", "amount", "2500.00", "2600.00", "Added a vent", "Dana")
    shop("PATCH", f"/cash-items/{item}", {"status": "cancelled"})
    assert shop.end() == "10000.00"


def test_import_saves_all_or_nothing_and_the_same_file_adds_nothing(shop):
    rejected = [{"row": 9, "reason": "No amount", "cells": ["2026-12-30", "BANK FEE", ""]}]
    done = shop.load(FILE, rejected=rejected)
    assert [done[k] for k in ("row_count", "accepted_count", "duplicate_count", "rejected_count")] == [4, 3, 0, 1]
    assert shop.load(FILE, ok=False) == (409, "nothing_new") and shop.rows()["count"] == 3
    assert shop("GET", f"/imports/{done['id']}/rejected") == {"header": ["Date"], "rejected": rejected}
    preview = shop("POST", "/imports/preview", {"rows": [{"row": 5, "day": on(-2), "description": "home  depot", "amount": "-412.67"}, {"row": 6, "day": on(-2), "description": "NEW", "amount": "-1.00"}]})
    assert [d["row"] for d in preview] == [5]
    again = shop.load([*FILE, (-1, "NEW ROW", "-5.00")], keep=[3])  # Someone looked at line 3 and says it really happened twice.
    assert (again["accepted_count"], again["duplicate_count"]) == (2, 2)
    bad = [{"row": 2, "day": on(-1), "description": "OK", "amount": "-5.00"}, {"row": 3, "day": "nope", "description": "BAD", "amount": "-5.00"}]
    assert shop.load(bad, ok=False)[0] == 422
    assert shop.rows()["count"] == 5 and shop.book()["last_bank_day"] == on(-1)


def test_two_equal_rows_in_one_file_need_a_person_to_say_so(shop):
    twice = [(-1, "COFFEE", "-4.00"), (-1, "COFFEE", "-4.00")]
    assert shop.load(twice)["accepted_count"] == 1
    assert shop.load(twice, keep=[2, 3])["accepted_count"] == 2


def test_removing_an_import_takes_every_row_with_it(shop):
    done = shop.load(FILE)
    row = shop.rows()["rows"][0]
    shop("PUT", f"/transactions/{row['id']}/override", {"category_id": shop.category["other"], "excluded": False})
    item = shop.item(amount="460.00")
    shop("POST", f"/cash-items/{item}/payments", {"transaction_id": next(r["id"] for r in shop.rows()["rows"] if r["amount"] == "460.00")})
    assert shop("DELETE", f"/imports/{done['id']}", ok=False) == (409, "in_use")
    shop("DELETE", f"/cash-items/{item}/payments/{shop.book()['items'][0]['payments'][0]['transaction_id']}")
    gone = shop("DELETE", f"/imports/{done['id']}")
    assert shop.rows()["count"] == 0 and shop.book()["batches"] == []
    assert shop("POST", "/undo", {"change_id": gone["change_id"]}, ok=False) == (409, "cannot_undo")


def test_a_correction_sits_on_top_and_can_be_reset(shop):
    shop.load([(-1, "TRANSFER FROM SAVINGS", "5000.00")])
    row = shop.rows()["rows"][0]
    url = f"/transactions/{row['id']}/override"
    assert shop.book()["forecast"]["cash"] == "15000.00"
    assert shop("PUT", url, {"category_id": None, "excluded": True}, ok=False) == (422, "reason_needed")
    shop("PUT", url, {"category_id": None, "excluded": True, "reason": "My own money"})
    fixed = shop.rows()["rows"][0]
    assert shop.book()["forecast"]["cash"] == "10000.00" and (fixed["excluded"], fixed["amount"], fixed["fix_reason"]) == (True, "5000.00", "My own money")
    assert shop.rows("?show=excluded")["count"] == 1 and shop.rows()["net"] == "0.00"
    shop("DELETE", url)
    assert shop.book()["forecast"]["cash"] == "15000.00"
    assert [(e["entity_type"], e["action"]) for e in shop("GET", "/audit-log")["events"][:2]] == [("transaction_overrides", "removed"), ("transaction_overrides", "created")]


def test_rules_file_old_and_new_rows(shop):
    shop.load(FILE)
    fuel, other = (next(r for r in shop.rows()["rows"] if x in r["description"]) for x in ("FUEL", "DEPOT"))
    more = shop.row(description="Fuel card 0418")
    shop("PUT", f"/transactions/{fuel['id']}/override", {"category_id": shop.category["fuel"], "excluded": False, "rule": "fuel card"})
    filed = {r["id"]: r["fixed_category_id"] for r in shop.rows()["rows"]}
    assert filed[fuel["id"]] == filed[more] == shop.category["fuel"] and filed[other["id"]] is None
    shop.load([(0, "FUEL CARD 0999", "-20.00")])
    assert shop.rows("?q=0999")["rows"][0]["category_id"] == shop.category["fuel"]
    b = shop.book()
    assert b["uncategorised"] == 2 and next(c for c in b["categories"] if c["system_key"] == "fuel")["rows"] == 3
    shop("PATCH", f"/rules/{b['rules'][0]['id']}", {"enabled": False})
    shop.load([(0, "FUEL CARD 1000", "-21.00")])
    assert shop.rows("?q=1000")["rows"][0]["category_id"] is None


def test_filters_and_pages(shop):
    shop.load([*FILE, (-1, "100%_SURE", "-7.00")])
    count = lambda q: shop.rows(q)["count"]  # noqa: E731
    assert [count(q) for q in ("?direction=in", "?show=manual", "?show=imported", "?q=home", "?q=%25_", "?show=none", f"?since={on(-2)}&until={on(-2)}")] == [1, 0, 4, 1, 1, 4, 2]
    a, b = shop.rows("?limit=2")["rows"], shop.rows("?limit=2&offset=2")["rows"]
    assert len({r["id"] for r in a + b}) == 4 and shop.rows("?limit=2")["count"] == 4 and shop.rows()["net"] == "-57.87"


def test_scenarios_stay_apart_from_the_base(shop):
    shop.item()
    before, sid = shop.book(), str(uuid4())
    van = {"id": str(uuid4()), "title": "Van", "direction": "out", "amount": "600.00", "day": on(5)}
    shop("POST", "/scenarios", {"id": sid, "name": "Slow", "delay_days": 14, "percents": {shop.category["receipts"]: 10, shop.category["rent"]: 0}, "extras": [van], "reserve_amount": "12000.00"})
    after = shop.book()
    s = after["scenarios"][0]
    assert {k: after[k] for k in ("forecast", "items")} == {k: before[k] for k in ("forecast", "items")}
    assert s["forecast"]["weeks"][-1]["closing"] == "12150.00" and s["forecast"]["reserve"] == "12000.00" and list(s["percents"]) == [shop.category["receipts"]]
    lines = [line for w in s["forecast"]["weeks"] for line in w["lines"]]
    assert {(x["source"], x["day"]) for x in lines} == {(van["id"], on(5)), (after["items"][0]["id"], on(21))}
    shop("POST", f"/scenarios/{sid}/snapshots", {"id": str(uuid4())})
    shop("PUT", f"/scenarios/{sid}/assumptions", {})
    s = shop.book()["scenarios"][0]
    assert s["forecast"] == before["forecast"] and (s["snapshots"][0]["version"], s["snapshots"][0]["low_amount"]) == (1, "9400.00")  # A saved version keeps its numbers.
    assert shop("PUT", f"/scenarios/{sid}/assumptions", {"percents": {str(uuid4()): 5}}, ok=False) == (422, "no_category")
    gone = shop("DELETE", f"/scenarios/{sid}")
    assert shop.book()["scenarios"] == [] and shop("PATCH", f"/scenarios/{sid}", {"name": "x"}, ok=False)[0] == 404
    shop("POST", "/undo", {"change_id": gone["change_id"]})
    assert len(shop.book()["scenarios"][0]["snapshots"]) == 1


def test_undo_puts_everything_back_and_logs_it(shop):
    item = shop.item()
    shop.load(FILE)
    row = next(r for r in shop.rows()["rows"] if "FUEL" in r["description"])["id"]
    strip = lambda b: {k: b[k] for k in b if k != "forecast"} | {"closing": [w["closing"] for w in b["forecast"]["weeks"]]}  # noqa: E731
    pay = {"transaction_id": str(uuid4()), "amount": "2500.00", "day": on(0)}
    steps = [
        ("PATCH", f"/cash-items/{item}", {"expected_on": on(20), "amount": "2400.00", "due_on": on(1), "reason": "x"}), ("POST", f"/cash-items/{item}/payments", pay),
        ("PUT", f"/transactions/{row}/override", {"category_id": shop.category["fuel"], "excluded": True, "reason": "x", "rule": "home"}),
        ("POST", "/transactions", {"id": str(uuid4()), "day": on(-1), "description": "Coffee", "amount": "-4.00"}), ("POST", "/categories", {"id": str(uuid4()), "name": "Tools", "direction": "out"}),
        ("PATCH", f"/categories/{shop.category['fuel']}", {"active": False}), ("POST", "/notes", {"id": str(uuid4()), "body": "Call the bakery"}),
        ("POST", "/scenarios", {"id": str(uuid4()), "name": "Slow", "delay_days": 9})]
    for step in steps:
        before = shop.book(), shop.rows()
        did = shop(*step)
        assert (shop.book(), shop.rows()) != before, step
        log = len(shop("GET", "/audit-log?limit=1000")["events"])
        shop("POST", "/undo", {"change_id": did["change_id"]})
        now = shop.book(), shop.rows()
        assert (strip(now[0]), now[1]) == (strip(before[0]), before[1]), step
        assert len(shop("GET", "/audit-log?limit=1000")["events"]) > log  # Undo adds entries. It never removes one.
        assert shop("POST", "/undo", {"change_id": did["change_id"]}, ok=False)[0] == 409
    # Taking a payment back can itself be undone, and so can a scenario's changes.
    shop("POST", f"/cash-items/{item}/payments", pay)
    before = shop.book()
    did = shop("DELETE", f"/cash-items/{item}/payments/{pay['transaction_id']}")
    shop("POST", "/undo", {"change_id": did["change_id"]})
    assert strip(shop.book()) == strip(before)
    sid = str(uuid4())
    shop("POST", "/scenarios", {"id": sid, "name": "Slow", "percents": {shop.category["receipts"]: 5}})
    before = shop.book()
    did = shop("PUT", f"/scenarios/{sid}/assumptions", {"delay_days": 3, "reserve_amount": "5.00", "extras": [{"id": str(uuid4()), "title": "Van", "direction": "out", "amount": "1.10", "day": on(3)}]})
    shop("POST", "/undo", {"change_id": did["change_id"]})
    assert shop.book() == before


def test_undo_an_import(shop):
    did = shop.load(FILE)
    shop("POST", "/undo", {"change_id": did["change_id"]})
    assert shop.rows()["count"] == 0 and shop.load(FILE)["accepted_count"] == 3


def test_undo_refuses_other_peoples_changes_and_stale_ones(shop, person):
    staff = person("Ana").join(shop.boss, shop.id, "member")
    item = shop.item()
    did = shop("PATCH", f"/cash-items/{item}", {"title": "Boiler"})
    assert shop("POST", "/undo", {"change_id": did["change_id"]}, who=staff, ok=False) == (409, "cannot_undo")
    shop("PATCH", f"/cash-items/{item}", {"title": "Heat pump"}, who=staff)
    assert shop("POST", "/undo", {"change_id": did["change_id"]}, ok=False) == (409, "changed_since")
    reserve = shop("PATCH", "", {"reserve_amount": "1.00"}) and shop("GET", "/audit-log")["events"][0]
    assert shop("POST", "/undo", {"change_id": reserve["change_id"]}, ok=False) == (409, "cannot_undo")


def test_viewers_only_look_and_members_only_touch_records(shop, person):
    item, row = shop.item(), shop.row()
    writes = [
        ("POST", "/cash-items", {}), ("PATCH", f"/cash-items/{item}", {}), ("POST", f"/cash-items/{item}/payments", {}), ("DELETE", f"/cash-items/{item}/payments/{row}", None), ("POST", "/transactions", {}),
        ("PUT", f"/transactions/{row}/override", {}), ("DELETE", f"/transactions/{row}/override", None), ("POST", "/imports", {}), ("POST", "/imports/preview", {}), ("DELETE", f"/imports/{uuid4()}", None),
        ("POST", "/categories", {}), ("PATCH", f"/categories/{shop.category['rent']}", {}), ("PATCH", f"/rules/{uuid4()}", {}), ("POST", "/notes", {}), ("POST", "/scenarios", {}), ("PATCH", f"/scenarios/{uuid4()}", {}),
        ("PUT", f"/scenarios/{uuid4()}/assumptions", {}), ("DELETE", f"/scenarios/{uuid4()}", None), ("POST", f"/scenarios/{uuid4()}/snapshots", {}), ("POST", "/undo", {})]
    viewer, member = person("Vic").join(shop.boss, shop.id, "viewer"), person("Mel").join(shop.boss, shop.id, "member")
    for w in writes:
        assert shop(*w, who=viewer, ok=False) == (403, "forbidden"), w
    assert viewer("GET", f"/businesses/{shop.id}/book").json()["items"][0]["id"] == item and viewer("GET", f"/businesses/{shop.id}/transactions").json()["count"] == 1
    assert member("PATCH", f"/businesses/{shop.id}/cash-items/{item}", {"title": "Boiler"}).status_code == 200


TABLES = ["categories", "category_rules", "import_batches", "transactions", "transaction_overrides", "cash_items", "cash_item_payments", "scenarios", "forecast_snapshots", "review_notes"]


@pytest.fixture
def full(shop):
    """A business with at least one row in every table."""
    shop.load(FILE)
    shop("PUT", f"/transactions/{shop.rows()['rows'][-1]['id']}/override", {"category_id": shop.category["fuel"], "excluded": False, "rule": "fuel"})
    shop("POST", f"/cash-items/{shop.item()}/payments", {"transaction_id": str(uuid4()), "amount": "1.00", "day": on(0)})
    sid = str(uuid4())
    shop("POST", "/scenarios", {"id": sid, "name": "Slow"})
    shop("POST", f"/scenarios/{sid}/snapshots", {"id": str(uuid4())})
    shop("POST", "/notes", {"id": str(uuid4()), "body": "x"})
    return shop


def run(uid: UUID, sql: str, **p: object) -> int:
    with Session(engine()) as db:
        db.execute(text("select set_config('app.user_id', :u, true)"), {"u": str(uid)})
        return db.execute(text(sql), p).rowcount  # type: ignore[attr-defined,no-any-return]


def test_the_database_hides_and_protects_every_new_table(full, person):
    outsider, viewer = person("Mallory"), person("Vic").join(full.boss, full.id, "viewer")
    outsider.start()
    editable = {"categories": "active = false", "category_rules": "enabled = false", "transaction_overrides": "reason = 'x'", "cash_items": "title = 'x'", "scenarios": "name = 'x'"}
    for t in TABLES:
        mine = f"from app.{t} where business_id = :b"
        assert run(full.boss.id, f"select 1 {mine}", b=full.id) > 0 and run(viewer.id, f"select 1 {mine}", b=full.id) > 0, t
        assert run(outsider.id, f"select 1 {mine}", b=full.id) == 0, t
        for who in (outsider, viewer):
            assert run(who.id, f"delete {mine}", b=full.id) == 0, t
            if t in editable:
                assert run(who.id, f"update app.{t} set {editable[t]} where business_id = :b", b=full.id) == 0, t
            with pytest.raises(DBAPIError) as e:
                run(who.id, "insert into app.review_notes (id, business_id, body) values (gen_random_uuid(), :b, 'x')", b=full.id)
            assert e.value.orig.sqlstate == "42501"
    with Session(engine()) as db:
        assert {r[0] for r in db.execute(text("select relname from pg_class where relnamespace = 'app'::regnamespace and relkind = 'r' and not relrowsecurity"))} <= {"alembic_version"}


@pytest.mark.parametrize("sql", ["update app.transactions set amount = 1", "update app.transactions set description = 'x'", "update app.cash_items set original_amount = 1", "update app.import_batches set accepted_count = 9", "update app.forecast_snapshots set low_amount = 1", "select app.add_first_categories(gen_random_uuid())"])
def test_nobody_can_rewrite_what_the_bank_said(full, sql):
    with pytest.raises(DBAPIError) as e:
        run(full.boss.id, sql)
    assert e.value.orig.sqlstate == "42501"


def test_an_imported_row_cannot_be_deleted_on_its_own(full):
    assert run(full.boss.id, "delete from app.transactions where batch_id is not null") == 0


def test_a_row_can_never_point_into_another_business(shop, person):
    other = Shop(person())
    theirs, item = other.row(amount="2500.00"), shop.item()
    assert shop("POST", "/transactions", {"id": str(uuid4()), "day": on(-1), "description": "x", "amount": "1.00", "category_id": other.category["rent"]}, ok=False) == (422, "no_category")
    assert shop("POST", f"/cash-items/{item}/payments", {"transaction_id": theirs}, ok=False)[0] == 404
    assert shop("PUT", f"/transactions/{theirs}/override", {"category_id": None, "excluded": True, "reason": "x"}, ok=False)[0] == 404
    with pytest.raises(DBAPIError) as e:  # And beneath the API, by someone who belongs to both.
        run(shop.boss.id, "insert into app.cash_item_payments (transaction_id, business_id, cash_item_id, amount) values (:t, :b, :i, 1)", t=theirs, b=shop.id, i=item)
    assert e.value.orig.sqlstate == "23503"


def test_a_big_file_fits_and_an_enormous_one_is_refused(shop):
    rows = [{"row": n + 2, "day": on(-(n % 25)), "description": f"ROW {n} WITH A FAIRLY LONG DESCRIPTION", "amount": f"-{n + 1}.05"} for n in range(5000)]
    assert shop.load(rows)["accepted_count"] == 5000
    assert shop.rows("?limit=1")["count"] == 5000
    assert shop("POST", "/imports", {"filename": "x" * (4 * 1024 * 1024)}, ok=False)[0] == 413


def test_sending_the_same_thing_twice_saves_it_once(shop):
    note = {"id": str(uuid4()), "body": "Once"}
    shop("POST", "/notes", note)
    assert shop("POST", "/notes", note, ok=False) == (409, "already_there") and len(shop.book()["notes"]) == 1
    assert shop("POST", "/categories", {"id": str(uuid4()), "name": "rent", "direction": "out"}, ok=False) == (409, "same_name")
    assert date.fromisoformat(shop.book()["today"]) == TODAY
