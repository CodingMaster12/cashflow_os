from datetime import date, timedelta

import pytest


def test_money_survives_to_the_cent(person):
    p = person()
    biz = p.start(reserve_amount="0.10", opening={"amount": "999999999999.99", "as_of": "2026-01-05"})
    b = p("GET", f"/businesses/{biz}").json()
    assert (b["opening"]["amount"], b["reserve_amount"], b["currency"]) == ("999999999999.99", "0.10", "CAD")
    assert p.start(opening={"amount": "-1250.5", "as_of": "2026-01-05"})  # An overdrawn account is a real starting point.


@pytest.mark.parametrize("amount", [24000.10, 100, "1.005", "1e400", "NaN", "Infinity", "", "$5", "1,000.00", "1000000000000.00", None, "١٢"])
def test_bad_money_is_refused(person, amount):
    r = person()("POST", "/auth/businesses", {"name": "A", "industry": "hvac", "reserve_amount": "0", "opening": {"amount": amount, "as_of": "2026-01-05"}})
    assert r.status_code == 422 and "opening.amount" in r.json()["error"]["fields"]


@pytest.mark.parametrize("over", [{"reserve_amount": "-1.00"}, {"name": "   "}, {"industry": "bank"}, {"timezone": "Mars/Base"}, {"week_start_day": 8}, {"currency": "USD"}, {"created_by": "x"},
                                  {"opening": {"amount": "1.00", "as_of": str(date.today() + timedelta(days=3))}}])
def test_bad_settings_are_refused(person, over):
    base = {"name": "A", "industry": "hvac", "reserve_amount": "1.00", "opening": {"amount": "1.00", "as_of": "2026-01-05"}}
    assert person()("POST", "/auth/businesses", {**base, **over}).status_code == 422


def test_changes_are_audited_with_old_and_new_values(person):
    p = person("Dana")
    biz = p.start()
    p("PATCH", f"/businesses/{biz}", {"reserve_amount": "9500.00", "name": "North Air", "reason": "Winter payroll"})
    events = p("GET", f"/businesses/{biz}/audit-log").json()["events"]
    assert [e["entity_type"] for e in events[-3:]] == ["opening_balances", "memberships", "businesses"]
    changed = [e for e in events if e["action"] == "changed"]
    assert len(changed) == 1  # The name was sent but did not change.
    e = changed[0]
    assert (e["field_name"], e["old_value"], e["new_value"], e["reason"], e["actor_name"]) == ("reserve_amount", "8000.00", "9500.00", "Winter payroll", "Dana")


def test_opening_cash_correction_keeps_the_old_value(person):
    p = person()
    biz = p.start()
    url = f"/businesses/{biz}/opening-balances"
    assert p("POST", url, {"amount": "21500.00", "as_of": "2026-01-06"}).json()["error"]["code"] == "reason_needed"
    assert p("POST", url, {"amount": "21500.00", "as_of": "2026-01-04", "reason": "Missed a cheque"}).json()["opening"]["amount"] == "21500.00"
    assert [r["amount"] for r in p("GET", url).json()] == ["21500.00", "24000.00"]


def test_audit_log_pages_without_gaps(person):
    p = person()
    biz = p.start()
    for i in range(55):
        p("PATCH", f"/businesses/{biz}", {"reserve_amount": f"{i}.00"})
    first = p("GET", f"/businesses/{biz}/audit-log").json()
    second = p("GET", f"/businesses/{biz}/audit-log?before={first['next_before']}").json()
    ids = [e["id"] for e in first["events"] + second["events"]]
    assert len(ids) == len(set(ids)) == 58 and ids == sorted(ids, reverse=True) and second["next_before"] is None


def test_errors_have_one_shape_and_big_bodies_are_refused(person):
    p = person()
    r = p("GET", "/nope")
    assert set(r.json()["error"]) == {"code", "message", "request_id"} and r.headers["x-request-id"] == r.json()["error"]["request_id"]
    assert p("POST", "/auth/businesses", {"name": "x" * 70000}).status_code == 413
