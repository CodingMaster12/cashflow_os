"""Who is calling, and what they may do.

The token proves who the user is. Roles are never read from it: they come from
the memberships table on every request, so a removed member loses access at once.
"""
import hashlib
from collections.abc import Iterator
from dataclasses import dataclass
from functools import lru_cache
from typing import Annotated, Any, Literal
from uuid import UUID, uuid4

import jwt
from fastapi import Depends, Request
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.db import engine
from app.core.errors import Problem, forbidden, not_found
from app.models import Membership, User, Workspace

Role = Literal["owner", "admin", "member", "viewer"]
RANK: dict[str, int] = {"viewer": 0, "member": 1, "admin": 2, "owner": 3}


@lru_cache
def key_source() -> jwt.PyJWKClient:
    return jwt.PyJWKClient(settings().jwks_url, cache_keys=True, lifespan=600, timeout=5)


def read_token(token: str) -> dict[str, Any]:
    try:
        key = key_source().get_signing_key_from_jwt(token)
        claims: dict[str, Any] = jwt.decode(
            token, key.key, algorithms=["EdDSA"], audience=settings().issuer, issuer=settings().issuer,
            options={"require": ["exp", "sub", "aud", "iss"]}, leeway=10)
    except jwt.PyJWKClientConnectionError as e:
        raise Problem(503, "sign_in_unavailable", "Sign-in is unavailable right now. Try again in a minute.") from e
    except jwt.PyJWTError as e:
        raise Problem(401, "signed_out", "Please sign in again.") from e
    # Invites are matched by email, so an address nobody has confirmed must never count.
    if claims.get("role") != "authenticated" or claims.get("emailVerified") is not True or claims.get("banned") or not claims.get("email"):
        raise Problem(401, "signed_out", "Please sign in again.")
    return claims


@dataclass
class Caller:
    """The signed-in user and one database transaction that can only see their data."""
    db: Session
    user: User
    change: UUID
    """Marks everything this request changes, so it can be undone together."""

    def because(self, reason: str) -> None:
        self.db.execute(text("select set_config('app.reason', :r, true)"), {"r": reason})


def caller(request: Request) -> Iterator[Caller]:
    scheme, _, token = request.headers.get("authorization", "").partition(" ")
    if scheme.lower() != "bearer" or not token:
        raise Problem(401, "signed_out", "Please sign in again.")
    claims = read_token(token)
    uid, email = UUID(claims["sub"]), str(claims["email"])
    with Session(engine(), expire_on_commit=False) as db, db.begin():
        change = uuid4()
        db.execute(text("select set_config('app.user_id', :u, true), set_config('app.change', :c, true)"), {"u": str(uid), "c": str(change)})
        user = db.get(User, uid)
        if user is None:
            # A name typed at sign-up is only a label; it never grants anything.
            name = str(claims.get("name") or "").strip()[:80]
            db.execute(text("insert into app.users (id, email, name) values (:i, :e, :n) on conflict (id) do nothing"), {"i": uid, "e": email, "n": name})
            user = db.get_one(User, uid)
        elif user.email != email:
            user.email = email
            db.flush()
        yield Caller(db, user, change)


CallerDep = Annotated[Caller, Depends(caller, scope="function")]


@dataclass
class Member(Caller):
    workspace: Workspace
    role: str

    def needs(self, role: Role) -> None:
        if RANK[self.role] < RANK[role]:
            raise forbidden()


def membership(db: Session, workspace_id: UUID, user_id: UUID) -> tuple[Workspace, str]:
    row = db.execute(
        select(Workspace, Membership.role).join(Membership, Membership.workspace_id == Workspace.id)
        .where(Workspace.id == workspace_id, Membership.user_id == user_id)).one_or_none()
    if row is None:
        raise not_found()
    return row[0], row[1]


def member(workspace_id: UUID, who: CallerDep) -> Member:
    return Member(who.db, who.user, who.change, *membership(who.db, workspace_id, who.user.id))


def admin(m: Annotated[Member, Depends(member)]) -> Member:
    m.needs("admin")
    return m


def editor(m: Annotated[Member, Depends(member)]) -> Member:
    m.needs("member")
    return m


ViewerDep = Annotated[Member, Depends(member)]
EditorDep = Annotated[Member, Depends(editor)]
AdminDep = Annotated[Member, Depends(admin)]


def digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


KEY_START = "lf_"


def helper(request: Request) -> Iterator[Member]:
    """A program with a key. It sees one workspace, and the database refuses it anything that needs a person's yes."""
    scheme, _, key = request.headers.get("authorization", "").partition(" ")
    refused = Problem(401, "bad_key", "This helper key does not work. Make a new one in Settings.")
    if scheme.lower() != "bearer" or not key.startswith(KEY_START) or len(key) > 100:
        raise refused
    with Session(engine(), expire_on_commit=False) as db, db.begin():
        found = db.execute(text("select business_id, user_id from app.use_helper_key(:h)"), {"h": digest(key)}).one_or_none()
        if found is None:
            raise refused
        change = uuid4()
        db.execute(text("select set_config('app.user_id', :u, true), set_config('app.change', :c, true), set_config('app.helper', 'on', true)"),
                   {"u": str(found.user_id), "c": str(change)})
        yield Member(db, db.get_one(User, found.user_id), change, *membership(db, found.business_id, found.user_id))


HelperDep = Annotated[Member, Depends(helper, scope="function")]
