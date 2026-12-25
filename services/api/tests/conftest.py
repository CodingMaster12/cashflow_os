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

NAME = f"cashflow_test_{os.getpid()}"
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

    def start(self, **over: object) -> str:
        r = self("POST", "/auth/businesses", {"name": "North Air", "industry": "hvac", "reserve_amount": "8000.00", "opening": {"amount": "24000.00", "as_of": "2026-01-05"}, **over})
        assert r.status_code == 201, r.text
        return str(r.json()["id"])

    def join(self, boss: "Person", biz: str, role: str) -> "Person":
        link = boss("POST", f"/businesses/{biz}/invites", {"email": self.email, "role": role}).json()["link"]
        assert self("POST", "/invites/accept", {"token": link.rsplit("/", 1)[1]}).status_code == 200
        return self


@pytest.fixture
def person(client: TestClient):  # type: ignore[no-untyped-def]
    return lambda name="Sam": Person(client, name)
