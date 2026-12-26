"""What people choose, what the helper may send, and the yes it can never give itself."""
import json
from datetime import UTC, datetime, timedelta
from pathlib import Path
from uuid import uuid4

import pytest
from sqlalchemy import create_engine, text
from sqlalchemy.exc import DBAPIError
from sqlalchemy.orm import Session

from app.core.db import engine
from app.services.starter import FILE
from tests.conftest import NAME, OWNER, Desk

TODAY = datetime.now(UTC).date().isoformat()
POINTS = {"profit": 5, "demand": 6, "room": 7, "ease": 8, "paying": 4}
WHY = {k: f"Because {k}." for k in POINTS}
PREVIEW = "https://preview.example.com/one"


def finding(n: int = 1, **over: object) -> dict[str, object]:
    return {"field": "fin", "kind": "price", "claim": f"It costs ${n} a month.", "source": "Rival's own price page", "url": f"https://rival.example/{n}", "trust": 3, "read_on": TODAY, **over}


def opening(title: str = "Choir folder library", **over: object) -> dict[str, object]:
    return {"title": title, "field": "edu", "who": "Choir librarians", "today": "A spreadsheet.", "difference": "Knows who has which copy.", "scores": POINTS, "why": WHY,
            "wrong": ["A rival adds it for free."], "test": "Ask ten librarians.", "findings": [finding(11), finding(12)], **over}


PLAN = {"promise": "Every copy back by June.", "customer": "choir", "buyer": "The librarian.", "price": 60, "period": "year", "features": [{"group": "first", "name": "Lending list", "detail": "Who has what"}],
        "channels": [{"name": "Choir festivals", "detail": "Ask at two", "cost": "Free", "strength": 3}]}
BUILD = {"parts": [{"title": "Sign-in", "state": "reused"}, {"title": "Handover file", "state": "now"}], "checks": [{"title": "Nothing leaks between clubs", "state": "done"}]}


def as_owner(sql: str, **p: object) -> None:
    """Moves time along, which nobody can do through the API."""
    e = create_engine(OWNER.set(database=NAME))
    with e.begin() as c:
        c.execute(text(sql), p)
    e.dispose()


def built(desk: Desk) -> str:
    a = desk.agreed()
    assert desk.send(desk.take()["run"]["id"], build={**BUILD, "preview_url": PREVIEW}).status_code == 200
    return a


# Starting

def test_everyone_starts_with_the_same_real_research(desk):
    w, data = desk(), json.loads(FILE.read_text())
    assert (w["findings"], len(w["openings"]), len(w["plans"])) == (len(data["findings"]), 9, 1)
    assert w["against"] == sum(f["kind"] == "against" for f in data["findings"]) > 0
    assert sorted(o["place"] for o in w["openings"]) == list(range(9))
    assert w["brief"]["chosen_opening"] is None and w["runs"] == [] and w["build"] == []
    rows = desk("GET", "/findings")
    assert all(f["url"].startswith("https://") and f["opening_id"] for f in rows)
    assert not [e for e in desk("GET", "/audit-log")["events"] if e["entity_type"] in ("openings", "findings", "plans")]  # Not news.


def test_the_site_shows_the_research_the_api_plants():
    site = Path(__file__).parents[3] / "apps/web/src/lib/starter.json"
    assert json.loads(site.read_text()) == json.loads(FILE.read_text())


def test_a_workspace_from_the_old_product_is_asked_first(person):
    boss = person()
    here = boss.start()
    as_owner("delete from app.findings where business_id = :b", b=here)
    as_owner("delete from app.plans where business_id = :b", b=here)
    as_owner("delete from app.briefs where business_id = :b", b=here)
    as_owner("delete from app.openings where business_id = :b", b=here)
    old = boss("GET", f"/workspaces/{here}").json()
    assert old["brief"] is None and old["openings"] == []
    assert boss("POST", f"/workspaces/{here}/runs", {"stage": "research"}).json()["error"]["code"] == "no_brief"
    new = boss("PUT", f"/workspaces/{here}/brief", {"fields": ["act", "edu", "act"], "hours": "under_2", "budget": "nothing", "knows": "Swimming"}).json()
    assert new["brief"]["fields"] == ["edu", "act"] and len(new["openings"]) == 9
    again = boss("PUT", f"/workspaces/{here}/brief", {"fields": ["fin"], "hours": "under_2", "budget": "nothing"}).json()
    assert again["brief"]["fields"] == ["fin"] and len(again["openings"]) == 9


@pytest.mark.parametrize("bad", [{"fields": []}, {"fields": ["law"]}, {"hours": "all"}, {"knows": "x" * 301}, {"extra": 1}])
def test_a_bad_brief_is_refused(desk, bad):
    assert desk("PUT", "/brief", {"fields": ["fin"], "hours": "under_2", "budget": "nothing", **bad}, ok=False) == (422, "invalid")


# Choices

def test_from_choice_to_live(desk):
    a = desk.opening()["id"]
    assert desk("POST", "/runs", {"stage": "build"}, ok=False) == (409, "not_chosen")
    assert desk("PUT", f"/openings/{a}/price", {"price": 149, "agree": True}, ok=False) == (409, "not_chosen")
    assert desk("POST", f"/openings/{a}/choose")["brief"]["chosen_opening"] == a
    assert desk("POST", "/runs", {"stage": "build"}, ok=False) == (409, "no_price")
    w = desk("PUT", f"/openings/{a}/price", {"price": 159, "agree": True})
    assert w["plans"][0]["price"] == 159 and w["plans"][0]["price_agreed_at"] and [r["stage"] for r in w["runs"]] == ["build"]
    assert desk("PUT", f"/openings/{a}/live", {"agree": True, "preview_url": PREVIEW}, ok=False) == (409, "not_ready")
    job = desk.take()
    assert job["run"]["stage"] == "build" and job["plan"]["price"] == 159
    assert desk.send(job["run"]["id"], build={**BUILD, "preview_url": PREVIEW}).status_code == 200
    assert desk("PUT", f"/openings/{a}/live", {"agree": True, "preview_url": "https://preview.example.com/old"}, ok=False) == (409, "preview_changed")
    w = desk("PUT", f"/openings/{a}/live", {"agree": True, "preview_url": PREVIEW})
    assert w["plans"][0]["live_agreed_at"] and [(i["kind"], i["title"]) for i in w["build"]] == [("part", "Sign-in"), ("part", "Handover file"), ("check", "Nothing leaks between clubs")]
    assert w["runs"][0]["note"].startswith("Put the agreed preview live")


def test_choosing_an_opening_without_a_plan_asks_for_one(desk):
    w = desk("POST", f"/openings/{desk.opening('Market stall tax book')['id']}/choose")
    assert [(r["stage"], r["state"]) for r in w["runs"]] == [("strategize", "queued")]
    run = desk.take()["run"]["id"]
    assert desk.send(run, plan=PLAN).json() == {"findings": 0, "openings": 0, "skipped": 0}
    assert next(p for p in desk()["plans"] if p["customer"] == "choir")["price_agreed_at"] is None


def test_the_build_waits_when_it_may_not_start_alone(desk):
    desk("PUT", "/limits", {"weekly_search": True, "build_alone": False, "monthly_limit": 0})
    desk.agreed()
    assert desk()["runs"] == []
    assert desk("POST", "/runs", {"stage": "build"})["runs"][0]["stage"] == "build"
    assert len(desk("POST", "/runs", {"stage": "build"})["runs"]) == 1  # A double click queues one.


def test_a_failed_check_blocks_going_live(desk):
    a = desk.agreed()
    desk.send(desk.take()["run"]["id"], build={**BUILD, "checks": [{"title": "Money sums match", "state": "failed"}], "preview_url": PREVIEW})
    assert desk("PUT", f"/openings/{a}/live", {"agree": True, "preview_url": PREVIEW}, ok=False) == (409, "check_failed")


def test_changing_the_price_takes_back_the_live_yes(desk):
    a = built(desk)
    desk("PUT", f"/openings/{a}/live", {"agree": True, "preview_url": PREVIEW})
    p = desk("PUT", f"/openings/{a}/price", {"price": 99, "agree": True})["plans"][0]
    assert p["price"] == 99 and p["live_agreed_at"] is None


def test_dropping_and_the_ten_person_test(desk):
    a, b = desk.opening()["id"], desk.opening("Market stall tax book")["id"]
    desk("POST", f"/openings/{a}/choose")
    assert desk("PATCH", f"/openings/{a}", {"dropped": True}, ok=False) == (409, "is_chosen")
    desk("PATCH", f"/openings/{b}", {"dropped": True})
    assert desk("POST", f"/openings/{b}/choose", ok=False) == (409, "is_dropped")
    assert desk("PATCH", f"/openings/{a}", {"asked": 3, "said_yes": 4}, ok=False) == (422, "too_many_yes")
    desk("PATCH", f"/openings/{a}", {"asked": 10, "said_yes": 4})
    assert (desk.opening()["asked"], desk.opening()["said_yes"]) == (10, 4)


def test_weights_and_wrong_findings(desk):
    assert desk("PUT", "/weights", {k: 0 for k in POINTS}, ok=False) == (422, "invalid")
    assert desk("PUT", "/weights", {**{k: 0 for k in POINTS}, "demand": 50})["brief"]["weights"]["demand"] == 50
    f, before = desk("GET", "/findings")[0], desk()["findings"]
    assert desk("PATCH", f"/findings/{f['id']}", {"wrong": True})["wrong"] and desk()["findings"] == before - 1


def test_viewers_look_and_members_choose(desk, person):
    viewer, member = person("Vic").join(desk.boss, desk.id, "viewer"), person("Mel").join(desk.boss, desk.id, "member")
    a = desk.opening()["id"]
    writes = [("POST", f"/openings/{a}/choose", None), ("PUT", f"/openings/{a}/price", {"price": 1, "agree": True}), ("PATCH", f"/openings/{a}", {"dropped": True}), ("PUT", "/weights", POINTS),
              ("POST", "/runs", {"stage": "research"}), ("POST", "/undo", {"change_id": str(uuid4())}), ("PUT", f"/openings/{a}/live", {"agree": True, "preview_url": PREVIEW})]
    for w in writes:
        assert desk(*w, who=viewer, ok=False) == (403, "forbidden"), w
    assert desk("GET", "/findings", who=viewer) and desk(who=viewer)["helper_ready"] is None and desk()["helper_ready"] is True
    desk("POST", f"/openings/{a}/choose", who=member)
    desk("PUT", f"/openings/{a}/price", {"price": 149, "agree": True}, who=member)
    desk.send(desk.take()["run"]["id"], build={**BUILD, "preview_url": PREVIEW})
    assert desk("PUT", f"/openings/{a}/live", {"agree": True, "preview_url": PREVIEW}, who=member, ok=False) == (403, "forbidden")
    assert desk("PUT", "/limits", {"weekly_search": True, "build_alone": True, "monthly_limit": 400}, who=member, ok=False) == (403, "forbidden")
    with Session(engine()) as db, pytest.raises(DBAPIError) as e:  # And beneath the API.
        db.execute(text("select set_config('app.user_id', :u, true)"), {"u": str(member.id)})
        db.execute(text("update app.briefs set monthly_limit = 400 where business_id = :b"), {"b": desk.id})
    assert "people_only" in str(e.value.orig)


# The helper

def test_a_key_opens_one_door(desk, person):
    other = Desk(person("Olu"))
    assert desk.helper("/next", key="lf_" + "x" * 43).status_code == 401
    assert desk.client.post("/helper/next", headers=desk.boss.headers).status_code == 401  # A person's own token is not a helper key.
    assert desk.client.get(f"/workspaces/{desk.id}", headers={"authorization": f"Bearer {desk.key}"}).status_code == 401  # And the key is not a person.
    desk("POST", "/runs", {"stage": "research"})
    mine = desk.take()["run"]["id"]
    assert other.take()["run"] is None and other.send(mine).status_code == 404
    listed = desk("GET", "/helper-keys")
    assert listed[0]["last_used_at"] and "key" not in listed[0] and desk.key not in json.dumps(desk("GET", "/audit-log"))
    desk("DELETE", f"/helper-keys/{listed[0]['id']}")
    assert desk.helper("/next").status_code == 401 and desk()["helper_ready"] is False


def test_a_key_dies_with_its_makers_role(desk, person):
    admin = person("Ari").join(desk.boss, desk.id, "admin")
    key = desk("POST", "/helper-keys", {}, who=admin)["key"]
    assert desk.helper("/next", key=key).status_code == 200
    desk("PATCH", f"/members/{admin.id}", {"role": "viewer"})
    assert desk.helper("/next", key=key).status_code == 401


def test_findings_need_links_and_are_never_saved_twice(desk):
    desk("POST", "/runs", {"stage": "research", "note": "Prices"})
    job = desk.take()
    run = job["run"]["id"]
    assert job["run"]["note"] == "Prices" and len(job["openings"]) == 9 and desk.take()["run"] is None
    for bad in ({"url": "http://plain.example"}, {"url": "javascript:alert(1)"}, {"url": ""}, {"trust": 9}, {"claim": " "}, {"kind": "rumour"}):
        assert desk.send(run, findings=[finding(**bad)]).status_code == 422, bad
    assert desk.send(run, findings=[finding(read_on=(datetime.now(UTC).date() + timedelta(days=3)).isoformat())]).json()["error"]["code"] == "future_date"
    assert desk.send(run, findings=[finding(opening_id=str(uuid4()))]).json()["error"]["code"] == "unknown_opening"
    assert desk.send(run, openings=[opening()]).json()["error"]["code"] == "wrong_stage"
    known = desk("GET", "/findings")[-1]
    old = {k: known[k] for k in ("field", "kind", "claim", "source", "url", "trust", "read_on")}
    assert desk.send(run, findings=[finding(1), finding(2, kind="against"), old]).json() == {"findings": 2, "openings": 0, "skipped": 1}
    assert desk.send(run, findings=[finding(3)]).json()["error"]["code"] == "not_working"
    w = desk()
    assert w["runs"][0]["state"] == "done" and w["runs"][0]["summary"] == "Done."
    news = [e for e in desk("GET", "/audit-log")["events"] if e["entity_type"] == "findings"]
    assert {(e["source"], e["actor_name"], e["label"]) for e in news} == {("helper", "Your helper", "It costs $1 a month."), ("helper", "Your helper", "It costs $2 a month.")}


def test_new_openings_find_a_free_place(desk):
    b = desk.opening("Market stall tax book")
    desk("PATCH", f"/openings/{b['id']}", {"dropped": True})
    desk("POST", "/runs", {"stage": "identify"})
    run = desk.take()["run"]["id"]
    assert desk.send(run, openings=[opening(findings=[finding(1)])]).status_code == 422  # One source is not enough.
    got = desk.send(run, openings=[opening(), opening("Fencing club kit loans", findings=[finding(21), finding(22)]), opening("club treasurer’s HANDOVER")]).json()
    assert got == {"findings": 4, "openings": 2, "skipped": 3}
    assert desk.opening("Choir folder library")["place"] == b["place"] and desk.opening("Fencing club kit loans")["place"] is None


def test_rescoring(desk):
    desk("POST", "/runs", {"stage": "evaluate"})
    a = desk.opening()["id"]
    assert desk.send(desk.take()["run"]["id"], scores=[{"opening_id": a, "scores": POINTS, "why": WHY, "wrong": ["Nobody pays."]}]).status_code == 200
    assert desk.opening()["scores"] == POINTS and desk.opening()["wrong"] == ["Nobody pays."]


def test_an_agreed_price_survives_a_new_plan(desk):
    a = desk.agreed()
    desk("DELETE", f"/runs/{desk()['runs'][0]['id']}")
    desk("POST", "/runs", {"stage": "strategize"})
    assert desk.send(desk.take()["run"]["id"], plan=PLAN).status_code == 200
    p = next(p for p in desk()["plans"] if p["opening_id"] == a)
    assert (p["price"], p["period"], p["promise"]) == (149, "year", PLAN["promise"]) and p["price_agreed_at"]


def test_a_new_preview_needs_a_new_yes(desk):
    a = built(desk)
    desk("PUT", f"/openings/{a}/live", {"agree": True, "preview_url": PREVIEW})
    assert desk.send(desk.take()["run"]["id"], build={**BUILD, "preview_url": PREVIEW}).status_code == 200
    assert desk()["plans"][0]["live_agreed_at"]  # The same one is still agreed.
    desk("POST", "/runs", {"stage": "build"})
    desk.send(desk.take()["run"]["id"], build={**BUILD, "preview_url": "https://preview.example.com/two"})
    assert desk()["plans"][0]["live_agreed_at"] is None


def test_fixes_wait_for_a_yes(desk):
    a = built(desk)
    assert desk("POST", "/runs", {"stage": "optimize"}, ok=False) == (409, "not_live")
    desk("PUT", f"/openings/{a}/live", {"agree": True, "preview_url": PREVIEW})
    desk.send(desk.take()["run"]["id"], build=BUILD)
    desk("POST", "/runs", {"stage": "optimize"})
    fix = {"title": "Say which bank file to pick", "seen": "9 of 20 stop here.", "fix": "Name the button at each bank.", "size": "small", "risk": "low"}
    steps = [{"title": "Opened it", "people": 20}, {"title": "Added a bank file", "people": 11}]
    assert desk.send(desk.take()["run"]["id"], fixes=[fix], steps=steps).status_code == 200
    w = desk()
    one = w["fixes"][0]["id"]
    assert [s["people"] for s in w["steps"]] == [20, 11] and w["fixes"][0]["answer"] is None
    desk("POST", "/runs", {"stage": "optimize"})
    run = desk.take()["run"]["id"]
    assert desk.send(run, fixed=[one]).json()["error"]["code"] == "not_agreed"
    assert desk("PATCH", f"/fixes/{one}", {"answer": "yes"})["fixes"][0]["answer"] == "yes"
    assert desk.send(run, fixed=[one]).status_code == 200
    assert desk()["fixes"][0]["done_at"] and desk("PATCH", f"/fixes/{one}", {"answer": "later"}, ok=False) == (409, "already_live")


@pytest.mark.parametrize("sql", [
    "update app.plans set price_agreed_at = now() where business_id = :b", "update app.briefs set monthly_limit = 500 where business_id = :b", "update app.openings set dropped = true where business_id = :b",
    "update app.openings set asked = 10, said_yes = 10 where business_id = :b", "update app.briefs set chosen_opening = null where business_id = :b",
    "insert into app.helper_keys (id, business_id, title, token_hash, created_by) values (gen_random_uuid(), :b, 'x', 'h', app.user_id())"])
def test_the_database_itself_refuses_the_helper_a_yes(desk, sql):
    desk("POST", f"/openings/{desk.opening()['id']}/choose")
    with Session(engine()) as db, pytest.raises(DBAPIError) as e:
        db.execute(text("select set_config('app.user_id', :u, true), set_config('app.helper', 'on', true)"), {"u": str(desk.boss.id)})
        db.execute(text(sql), {"b": desk.id})
    assert "people_only" in str(e.value.orig)


def test_the_helper_cannot_lower_an_agreed_price(desk):
    desk.agreed()
    with Session(engine()) as db, pytest.raises(DBAPIError) as e:
        db.execute(text("select set_config('app.user_id', :u, true), set_config('app.helper', 'on', true)"), {"u": str(desk.boss.id)})
        db.execute(text("update app.plans set price = 1 where business_id = :b"), {"b": desk.id})
    assert "people_only" in str(e.value.orig)


def test_the_monthly_limit_stops_work_that_costs_money(desk):
    desk("POST", "/runs", {"stage": "research"})
    desk.send(desk.take()["run"]["id"], cost_cents=250)
    desk("POST", "/runs", {"stage": "research"})
    stopped = desk.take()
    assert stopped["run"] is None and "limit" in stopped["why_nothing"] and desk()["spent_cents"] == 250
    desk("PUT", "/limits", {"weekly_search": True, "build_alone": True, "monthly_limit": 3})
    assert desk.take()["run"]["stage"] == "research"


def test_the_weekly_search_starts_itself(desk):
    assert desk.take()["why_nothing"] == "Nothing is waiting."
    as_owner("update app.briefs set created_at = now() - interval '8 days' where business_id = :b", b=desk.id)
    desk("PUT", "/limits", {"weekly_search": False, "build_alone": True, "monthly_limit": 0})
    assert desk.take()["run"] is None
    desk("PUT", "/limits", {"weekly_search": True, "build_alone": True, "monthly_limit": 0})
    job = desk.take()
    assert job["run"]["note"].startswith("Weekly")
    desk.send(job["run"]["id"])
    assert desk.take()["run"] is None


def test_lost_and_cancelled_work(desk):
    desk("POST", "/runs", {"stage": "research"})
    run = desk.take()["run"]["id"]
    as_owner("update app.runs set started_at = now() - interval '7 hours' where id = :r", r=run)
    assert desk.take()["run"]["id"] == run
    desk("DELETE", f"/runs/{run}")
    assert desk.send(run).json()["error"]["code"] == "not_working" and desk("DELETE", f"/runs/{run}", ok=False) == (409, "finished")


def test_a_failed_run_says_so(desk):
    desk("POST", f"/openings/{desk.opening('Market stall tax book')['id']}/choose")
    run = desk.take()["run"]["id"]
    assert desk.send(run).json()["error"]["code"] == "nothing_sent"
    assert desk.send(run, failed=True).status_code == 200 and desk()["runs"][0]["state"] == "failed"


# History

def last_change(desk: Desk) -> str:
    return next(str(e["change_id"]) for e in desk("GET", "/audit-log")["events"] if e["source"] == "app")


def test_undo_puts_a_choice_back(desk):
    a = desk.opening()["id"]
    desk("PATCH", f"/openings/{a}", {"dropped": True})
    desk("POST", "/undo", {"change_id": last_change(desk)})
    assert desk.opening()["dropped"] is False
    desk("PUT", "/weights", {**POINTS, "profit": 90})
    assert desk("POST", "/undo", {"change_id": last_change(desk)})["brief"]["weights"]["profit"] == 20
    desk("POST", f"/openings/{a}/choose")
    w = desk("PUT", f"/openings/{a}/price", {"price": 99, "agree": True})
    assert w["runs"][0]["state"] == "queued"
    w = desk("POST", "/undo", {"change_id": last_change(desk)})
    assert (w["plans"][0]["price"], w["plans"][0]["price_agreed_at"], w["runs"][0]["state"]) == (149, None, "cancelled")


def test_what_cannot_be_undone(desk, person):
    a = desk.agreed()
    change = last_change(desk)
    desk.take()
    assert desk("POST", "/undo", {"change_id": change}, ok=False) == (409, "already_started") and desk()["plans"][0]["price_agreed_at"]
    desk("PATCH", f"/openings/{a}", {"asked": 1})
    first = last_change(desk)
    desk("PATCH", f"/openings/{a}", {"asked": 2})
    assert desk("POST", "/undo", {"change_id": first}, ok=False) == (409, "changed_since")
    member = person("Mel").join(desk.boss, desk.id, "member")
    assert desk("POST", "/undo", {"change_id": last_change(desk)}, who=member, ok=False) == (409, "cannot_undo")  # Only your own.
    desk("PATCH", "", {"name": "New"})
    assert desk("POST", "/undo", {"change_id": last_change(desk)}, ok=False) == (409, "cannot_undo")


def test_export_holds_everything(desk):
    got = desk("GET", "/export")
    assert len(got["findings"]) == got["workspace"]["findings"] and got["history"] and "token" not in json.dumps(got) and desk.key not in json.dumps(got)


def test_every_table_is_locked(desk):
    with Session(engine()) as db:
        open_tables = {r[0] for r in db.execute(text("select relname from pg_class where relnamespace = 'app'::regnamespace and relkind = 'r' and not relrowsecurity"))}
    assert open_tables <= {"alembic_version"}


def test_the_models_match_the_database():
    from alembic.autogenerate import compare_metadata
    from alembic.migration import MigrationContext

    from app.models import Base
    ours = {t.name for t in Base.metadata.tables.values()}
    e = create_engine(OWNER.set(database=NAME))
    with e.connect() as c:
        keep = lambda o, name, kind, *_: (o.schema == "app" and name in ours) if kind == "table" else True  # noqa: E731
        diff = compare_metadata(MigrationContext.configure(c, opts={"include_schemas": True, "include_object": keep}), Base.metadata)
    e.dispose()
    # Links that span two columns, and checks, live only in the migration.
    odd = {f"{d[0]} {d[2]}.{d[3].name}" if d[0].endswith("column") else d[0] for d in diff if isinstance(d, tuple) and d[0] in ("add_table", "add_column", "remove_column")}
    # What the cash forecast kept about a business. Nothing reads these now.
    assert odd == {f"remove_column businesses.{c}" for c in ("industry", "province", "timezone", "currency", "reserve_amount", "week_start_day", "fiscal_year_start_month")}
