"""Tests run against a real Postgres, in a throwaway database, as the same restricted role production uses."""
import os
import time
from collections.abc import Iterator
from pathlib import Path
from types import SimpleNamespace
from uuid import UUID, uuid4

import jwt
import pytest
from alembic import command
from alembic.config import Config
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, make_url, text

from app.core import auth
from app.core.config import migration_url, settings

NAME = f"landfall_test_{os.getpid()}"
OWNER = make_url(migration_url())
KEY = Ed25519PrivateKey.generate()


@pytest.fixture(scope="session", autouse=True)
def database() -> Iterator[None]:
    admin = create_engine(OWNER, isolation_level="AUTOCOMMIT")
    with admin.connect() as c:
        c.execute(text(f"create database {NAME}"))
    cfg = Config(str(Path(__file__).parents[1] / "alembic.ini"))
    cfg.attributes["url"] = OWNER.set(database=NAME)
    command.upgrade(cfg, "head")
    s = settings()
    s.database_url = make_url(s.database_url).set(database=NAME).render_as_string(hide_password=False)
    s.smtp_host = ""
    auth.key_source = lambda: SimpleNamespace(get_signing_key_from_jwt=lambda _: SimpleNamespace(key=KEY.public_key()))  # type: ignore[assignment,return-value]
    yield
    from app.core.db import engine
    engine().dispose()
    with admin.connect() as c:
        c.execute(text(f"drop database {NAME}"))  # Not "with (force)": that is refused while autovacuum is in there.


@pytest.fixture(scope="session")
def client(database: None) -> Iterator[TestClient]:
    from app.main import app
    with TestClient(app, raise_server_exceptions=False) as c:
        yield c


def token(uid: UUID, email: str, key: Ed25519PrivateKey = KEY, **over: object) -> str:
    claims = {"sub": str(uid), "email": email, "emailVerified": True, "banned": False, "role": "authenticated", "aud": settings().issuer, "iss": settings().issuer, "exp": int(time.time()) + 600}
    return jwt.encode({**claims, **over}, key, algorithm="EdDSA")


class Person:
    def __init__(self, client: TestClient, name: str) -> None:
        self.id, self.email, self.client = uuid4(), f"{name}-{uuid4().hex[:8]}@example.com", client
        self.headers = {"authorization": f"Bearer {token(self.id, self.email, name=name)}"}

    def __call__(self, method: str, path: str, body: object = None):  # type: ignore[no-untyped-def]
        return self.client.request(method, path, json=body, headers=self.headers)

    def start(self, name: str = "Quiet Harbour") -> str:
        r = self("POST", "/workspaces", {"name": name, "brief": {"fields": ["fin", "edu", "act"], "hours": "2_to_5", "budget": "nothing"}})
        assert r.status_code == 201, r.text
        return str(r.json()["id"])

    def join(self, boss: "Person", here: str, role: str) -> "Person":
        link = boss("POST", f"/workspaces/{here}/invites", {"email": self.email, "role": role}).json()["link"]
        assert self("POST", "/invites/accept", {"token": link.rsplit("/", 1)[1]}).status_code == 200
        return self


@pytest.fixture
def person(client: TestClient):  # type: ignore[no-untyped-def]
    return lambda name="Sam": Person(client, name)


class Desk:
    """A workspace, the person who owns it, and the helper working for it."""
    def __init__(self, boss: Person) -> None:
        self.boss, self.id, self.client = boss, boss.start(), boss.client
        self.key = self("POST", "/helper-keys", {})["key"]

    def __call__(self, method: str = "GET", path: str = "", body: object = None, who: Person | None = None, ok: bool = True):  # type: ignore[no-untyped-def]
        r = (who or self.boss)(method, f"/workspaces/{self.id}{path}", body)
        if not ok:
            return r.status_code, r.json()["error"]["code"]
        assert r.status_code < 300, r.text
        return r.json() if r.content else None

    def helper(self, path: str, body: object = None, key: str | None = None):  # type: ignore[no-untyped-def]
        return self.client.post(f"/helper{path}", json=body, headers={"authorization": f"Bearer {key or self.key}"})

    def take(self) -> dict:  # type: ignore[type-arg]
        r = self.helper("/next")
        assert r.status_code == 200, r.text
        return r.json()  # type: ignore[no-any-return]

    def send(self, run: str, **results: object):  # type: ignore[no-untyped-def]
        return self.helper(f"/runs/{run}/results", {"summary": "Done.", **results})

    def opening(self, title: str = "Club treasurer’s handover") -> dict:  # type: ignore[type-arg]
        return next(o for o in self()["openings"] if o["title"] == title)

    def agreed(self) -> str:
        """An opening that has been chosen and priced, with its build waiting."""
        a = str(self.opening()["id"])
        self("POST", f"/openings/{a}/choose")
        self("PUT", f"/openings/{a}/price", {"price": 149, "agree": True})
        return a


@pytest.fixture
def desk(person) -> Desk:  # type: ignore[no-untyped-def]
    return Desk(person("Dana"))
