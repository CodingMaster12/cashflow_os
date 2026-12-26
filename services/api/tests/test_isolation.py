"""One workspace must never see or touch another, through the API or beneath it."""
import re
import time
from uuid import UUID, uuid4

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError
from sqlalchemy.orm import Session

from app.core.config import Settings, settings
from app.core.db import engine
from app.main import app
from tests.conftest import token


def test_every_workspace_route_refuses_an_outsider(person):
    here, outsider = person().start(), person("Mallory")
    outsider.start()
    body = {
        "members/": {"role": "viewer"}, "/invites": {"email": "a@example.com", "role": "viewer"}, "/brief": {"fields": ["fin"], "hours": "under_2", "budget": "nothing"},
        "/weights": {"profit": 1, "demand": 1, "room": 1, "ease": 1, "paying": 1}, "/limits": {"weekly_search": True, "build_alone": True, "monthly_limit": 0},
        "/helper-keys": {"title": "x"}, "/undo": {"change_id": str(uuid4())}, "/findings/": {"wrong": True}, "/openings/": {"dropped": True}, "/price": {"price": 1, "agree": True},
        "/live": {"agree": True, "preview_url": "https://a.example"}, "/fixes/": {"answer": "later"}, "/runs": {"stage": "research"}, "{workspace_id}": {"name": "Mine now"}}
    seen = 0
    # Reads the live route list, so a route added later is covered without editing this test.
    for path, methods in app.openapi()["paths"].items():
        if not path.startswith("/workspaces/{workspace_id}"):
            continue
        tail = path.rsplit("/", 1)[1]
        for method in methods:
            url = re.sub(r"{\w+}", lambda _: str(uuid4()), path.replace("{workspace_id}", here))
            send = None
            if method in ("post", "patch", "put"):
                send = next((v for k, v in body.items() if (path.endswith(k) if not k.endswith("/") else k in path and tail.startswith("{"))), None)
            r = outsider(method.upper(), url, send)
            assert r.status_code == 404, f"{method} {path} answered {r.status_code}"
            seen += 1
    assert seen >= 26


def test_outsider_gets_the_same_answer_for_real_and_made_up_ids(person):
    real, outsider = person().start(), person()
    a, b = outsider("GET", f"/workspaces/{real}").json()["error"], outsider("GET", f"/workspaces/{uuid4()}").json()["error"]
    assert (a["code"], a["message"]) == (b["code"], b["message"])


@pytest.mark.parametrize("sql", [
    "select 1 from app.businesses where id = :b", "select 1 from app.memberships where business_id = :b", "select id from app.invites where business_id = :b",
    "select 1 from app.openings where business_id = :b", "select 1 from app.findings where business_id = :b", "select 1 from app.briefs where business_id = :b",
    "select 1 from app.plans where business_id = :b", "select id from app.helper_keys where business_id = :b", "select 1 from app.audit_events where business_id = :b", "select 1 from app.users where id = :owner",
    "update app.businesses set name = 'x' where id = :b returning 1", "update app.memberships set role = 'viewer' where business_id = :b returning 1",
    "delete from app.memberships where business_id = :b returning 1", "update app.invites set revoked_at = now() where business_id = :b returning id"])
def test_database_hides_other_workspaces_even_without_a_where_mistake(person, sql):
    owner, outsider = person(), person()
    here = owner.start()
    owner("POST", f"/workspaces/{here}/invites", {"email": "a@example.com", "role": "viewer"})
    owner("POST", f"/workspaces/{here}/helper-keys", {})
    outsider.start()

    def rows(uid: UUID) -> int:
        with Session(engine()) as db:
            db.execute(text("select set_config('app.user_id', :u, true)"), {"u": str(uid)})
            return len(db.execute(text(sql), {"b": here, "owner": owner.id} if ":owner" in sql else {"b": here}).all())
    assert rows(outsider.id) == 0
    if sql.startswith("select"):
        assert rows(owner.id) > 0  # The same query does work for the owner.


@pytest.mark.parametrize("sql", [
    "insert into app.memberships (business_id, user_id, role) values (:b, :me, 'owner')",
    "insert into app.runs (id, business_id, stage, created_by) values (gen_random_uuid(), :b, 'research', :me)",
    "insert into app.helper_keys (id, business_id, title, token_hash, created_by) values (gen_random_uuid(), :b, 'x', 'h', :me)",
    "select token_hash from app.helper_keys where business_id = :b and :me <> ''", "update app.findings set claim = 'x' where business_id = :b and :me <> ''",
    "delete from app.findings where business_id = :b and :me <> ''", "update app.runs set stage = 'build' where business_id = :b and :me <> ''",
    "insert into app.invites (id, business_id, email, role, token_hash, invited_by, expires_at) values (gen_random_uuid(), :b, 'a@b.co', 'viewer', 'h', :me, now())",
    "insert into app.audit_events (business_id, actor_name, entity_type, entity_id, action) values (:b, 'x', 'x', :me, 'created')",
    "delete from app.audit_events where business_id = :b and :me <> ''", "update app.audit_events set reason = '' where business_id = :b and :me <> ''",
    "delete from app.businesses where id = :b and :me <> ''", "select token_hash from app.invites where business_id = :b and :me <> ''"])
def test_database_refuses_forged_writes(person, sql):
    here, outsider = person().start(), person()
    outsider.start()
    with Session(engine()) as db, pytest.raises(DBAPIError) as e:
        db.execute(text("select set_config('app.user_id', :u, true)"), {"u": str(outsider.id)})
        db.execute(text(sql), {"b": here, "me": str(outsider.id)})
    assert e.value.orig.sqlstate == "42501"


def test_no_user_means_no_rows(person):
    person().start()
    with Session(engine()) as db:
        assert db.scalar(text("select count(*) from app.businesses")) == 0
        assert db.scalar(text("select current_setting('app.user_id', true)")) in (None, "")  # Nothing left over from the last request.


def test_owner_who_left_cannot_walk_back_in(person):
    first, second = person(), person("Ana")
    here = first.start()
    second.join(first, here, "admin")
    assert first("PATCH", f"/workspaces/{here}/members/{second.id}", {"role": "owner"}).status_code == 200
    assert first("DELETE", f"/workspaces/{here}/members/{first.id}").status_code == 204
    assert first("GET", f"/workspaces/{here}").status_code == 404
    with Session(engine()) as db, pytest.raises(DBAPIError):
        db.execute(text("select set_config('app.user_id', :u, true)"), {"u": str(first.id)})
        db.execute(text("insert into app.memberships (business_id, user_id, role) values (:b, :u, 'owner')"), {"b": here, "u": first.id})


def test_bad_tokens_are_refused(client):
    uid, mail = uuid4(), "a@example.com"
    good = jwt.decode(token(uid, mail), options={"verify_signature": False})
    bad = [token(uid, mail, key=Ed25519PrivateKey.generate()), token(uid, mail, exp=int(time.time()) - 60), token(uid, mail, aud="other"),
           token(uid, mail, iss="https://evil.example"), token(uid, mail, role="anon"), token(uid, mail, emailVerified=False), token(uid, mail, emailVerified="true"),
           token(uid, mail, banned=True), jwt.encode(good, "a-shared-secret-that-is-long-enough", algorithm="HS256"), "junk",
           "eyJhbGciOiJub25lIn0.eyJzdWIiOiJ4In0."]
    for t in bad:
        assert client.get("/me", headers={"authorization": f"Bearer {t}"}).status_code == 401
    assert client.get("/me").status_code == 401


def test_neon_token_details():
    s = settings().model_copy(update={"neon_auth_base_url": "https://ep-x.neonauth.example/neondb/auth/"})
    assert s.issuer == "https://ep-x.neonauth.example"
    assert s.jwks_url == "https://ep-x.neonauth.example/neondb/auth/.well-known/jwks.json"


@pytest.mark.parametrize("start", ["postgres://", "postgresql://", "postgresql+psycopg://", " postgresql://"])
def test_neon_address_can_be_pasted_as_is(start):
    rest = "cashflow_api:pw@ep-x-pooler.example/neondb?sslmode=require&channel_binding=require"
    assert Settings(database_url=start + rest, neon_auth_base_url="https://x.example", site_url="https://x.example").database_url == "postgresql+psycopg://" + rest


def test_no_public_docs_page(client):
    assert [client.get(p).status_code for p in ("/docs", "/redoc", "/openapi.json")] == [404] * 3
