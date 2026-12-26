"""Table definitions. Rules, policies and triggers live in the migrations."""
from datetime import date, datetime
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import BigInteger, Date, DateTime, ForeignKey, Identity, Index, MetaData, SmallInteger, Text, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    metadata = MetaData(naming_convention={"ix": "%(table_name)s_%(column_0_name)s_idx", "uq": "%(table_name)s_%(column_0_name)s_key"})
    # Reading a row back during INSERT would need a policy the writer may not have yet.
    __mapper_args__ = {"eager_defaults": False}
    type_annotation_map = {str: Text, datetime: DateTime(timezone=True), date: Date, dict[str, int]: JSONB, dict[str, str]: JSONB, list[Any]: JSONB, list[str]: JSONB}


def key() -> Mapped[UUID]:
    return mapped_column(primary_key=True, default=uuid4)


def workspace() -> Mapped[UUID]:
    # The column keeps the name it had in the first version of this product.
    return mapped_column("business_id", ForeignKey("app.businesses.id", ondelete="CASCADE"))


def small(default: str | None = None) -> Mapped[int]:
    return mapped_column(SmallInteger, server_default=default)


def made() -> Mapped[datetime]:
    return mapped_column(server_default=func.clock_timestamp())


def stamp() -> Mapped[datetime]:
    return mapped_column(server_default=func.now())


HERE = {"schema": "app"}


class User(Base):
    __tablename__ = "users"
    __table_args__ = HERE
    id: Mapped[UUID] = mapped_column(primary_key=True)
    email: Mapped[str]
    name: Mapped[str] = mapped_column(server_default="")
    created_at: Mapped[datetime] = stamp()
    updated_at: Mapped[datetime] = stamp()


class Workspace(Base):
    __tablename__ = "businesses"
    __table_args__ = HERE
    id: Mapped[UUID] = key()
    name: Mapped[str]
    created_by: Mapped[UUID] = mapped_column(ForeignKey("app.users.id"), index=True)
    created_at: Mapped[datetime] = stamp()
    updated_at: Mapped[datetime] = stamp()


class Membership(Base):
    __tablename__ = "memberships"
    __table_args__ = HERE
    workspace_id: Mapped[UUID] = mapped_column("business_id", ForeignKey("app.businesses.id", ondelete="CASCADE"), primary_key=True)
    user_id: Mapped[UUID] = mapped_column(ForeignKey("app.users.id"), primary_key=True, index=True)
    role: Mapped[str]
    created_at: Mapped[datetime] = stamp()
    updated_at: Mapped[datetime] = stamp()


class Invite(Base):
    __tablename__ = "invites"
    __table_args__ = HERE
    id: Mapped[UUID] = key()
    workspace_id: Mapped[UUID] = workspace()
    email: Mapped[str]
    role: Mapped[str]
    # The API may write this column but has no permission to read it.
    token_hash: Mapped[str] = mapped_column(unique=True, deferred=True, deferred_raiseload=True)
    invited_by: Mapped[UUID] = mapped_column(ForeignKey("app.users.id"), index=True)
    expires_at: Mapped[datetime]
    accepted_at: Mapped[datetime | None]
    revoked_at: Mapped[datetime | None]
    created_at: Mapped[datetime] = stamp()


class AuditEvent(Base):
    __tablename__ = "audit_events"
    id: Mapped[int] = mapped_column(BigInteger, Identity(always=True), primary_key=True)
    workspace_id: Mapped[UUID] = workspace()
    actor_id: Mapped[UUID | None]
    actor_name: Mapped[str]
    entity_type: Mapped[str]
    entity_id: Mapped[str]
    action: Mapped[str]
    field_name: Mapped[str | None]
    old_value: Mapped[str | None]
    new_value: Mapped[str | None]
    reason: Mapped[str] = mapped_column(server_default="")
    source: Mapped[str] = mapped_column(server_default="app")
    created_at: Mapped[datetime] = made()
    change_id: Mapped[UUID | None]
    label: Mapped[str] = mapped_column(server_default="")
    __table_args__ = (Index("audit_events_business_idx", "business_id", id.desc()), HERE)


class Opening(Base):
    """A group that today's products serve badly, and the one small difference that would serve it."""
    __tablename__ = "openings"
    __table_args__ = HERE
    id: Mapped[UUID] = key()
    workspace_id: Mapped[UUID] = workspace()
    title: Mapped[str]
    field: Mapped[str]
    who: Mapped[str]
    today: Mapped[str]
    difference: Mapped[str]
    scores: Mapped[dict[str, int]]
    why: Mapped[dict[str, str]]
    wrong: Mapped[list[str]] = mapped_column(server_default="[]")
    test: Mapped[str] = mapped_column(server_default="")
    place: Mapped[int | None] = mapped_column(SmallInteger)
    dropped: Mapped[bool] = mapped_column(server_default="false")
    asked: Mapped[int] = small("0")
    said_yes: Mapped[int] = small("0")
    starter: Mapped[bool] = mapped_column(server_default="false")
    created_at: Mapped[datetime] = made()
    updated_at: Mapped[datetime] = stamp()


class Brief(Base):
    """Where to look and what the helper may do alone. One for each workspace."""
    __tablename__ = "briefs"
    __table_args__ = HERE
    workspace_id: Mapped[UUID] = mapped_column("business_id", ForeignKey("app.businesses.id", ondelete="CASCADE"), primary_key=True)
    fields: Mapped[list[str]]
    hours: Mapped[str]
    budget: Mapped[str]
    knows: Mapped[str] = mapped_column(server_default="")
    weights: Mapped[dict[str, int]] = mapped_column(server_default="{}")
    weekly_search: Mapped[bool] = mapped_column(server_default="true")
    build_alone: Mapped[bool] = mapped_column(server_default="true")
    monthly_limit: Mapped[int] = small("0")
    chosen_opening: Mapped[UUID | None]
    created_at: Mapped[datetime] = made()
    updated_at: Mapped[datetime] = stamp()


class Run(Base):
    """One piece of work for the helper."""
    __tablename__ = "runs"
    __table_args__ = HERE
    id: Mapped[UUID] = key()
    workspace_id: Mapped[UUID] = workspace()
    stage: Mapped[str]
    opening_id: Mapped[UUID | None]
    note: Mapped[str] = mapped_column(server_default="")
    state: Mapped[str] = mapped_column(server_default="queued")
    summary: Mapped[str] = mapped_column(server_default="")
    cost_cents: Mapped[int] = mapped_column(server_default="0")
    created_by: Mapped[UUID] = mapped_column(ForeignKey("app.users.id"), index=True)
    created_at: Mapped[datetime] = made()
    started_at: Mapped[datetime | None]
    finished_at: Mapped[datetime | None]


class Finding(Base):
    __tablename__ = "findings"
    __table_args__ = HERE
    id: Mapped[UUID] = key()
    workspace_id: Mapped[UUID] = workspace()
    opening_id: Mapped[UUID | None]
    field: Mapped[str]
    kind: Mapped[str]
    claim: Mapped[str]
    source: Mapped[str]
    url: Mapped[str]
    trust: Mapped[int] = small()
    read_on: Mapped[date]
    wrong: Mapped[bool] = mapped_column(server_default="false")
    run_id: Mapped[UUID | None]
    starter: Mapped[bool] = mapped_column(server_default="false")
    created_at: Mapped[datetime] = made()


class Plan(Base):
    __tablename__ = "plans"
    __table_args__ = HERE
    id: Mapped[UUID] = key()
    workspace_id: Mapped[UUID] = workspace()
    opening_id: Mapped[UUID]
    promise: Mapped[str]
    customer: Mapped[str]
    buyer: Mapped[str]
    price: Mapped[int] = small()
    period: Mapped[str]
    price_note: Mapped[str] = mapped_column(server_default="")
    features: Mapped[list[Any]]
    channels: Mapped[list[Any]]
    hosting_cost: Mapped[int] = mapped_column(server_default="0")
    ai_cost: Mapped[int] = mapped_column(server_default="0")
    price_agreed_at: Mapped[datetime | None]
    preview_url: Mapped[str | None]
    live_agreed_at: Mapped[datetime | None]
    starter: Mapped[bool] = mapped_column(server_default="false")
    created_at: Mapped[datetime] = made()
    updated_at: Mapped[datetime] = stamp()


class BuildItem(Base):
    __tablename__ = "build_items"
    __table_args__ = HERE
    id: Mapped[UUID] = key()
    workspace_id: Mapped[UUID] = workspace()
    opening_id: Mapped[UUID]
    kind: Mapped[str]
    position: Mapped[int] = small()
    title: Mapped[str]
    detail: Mapped[str] = mapped_column(server_default="")
    state: Mapped[str]
    created_at: Mapped[datetime] = made()


class Fix(Base):
    __tablename__ = "fixes"
    __table_args__ = HERE
    id: Mapped[UUID] = key()
    workspace_id: Mapped[UUID] = workspace()
    opening_id: Mapped[UUID]
    title: Mapped[str]
    seen: Mapped[str]
    fix: Mapped[str]
    size: Mapped[str]
    risk: Mapped[str]
    answer: Mapped[str | None]
    done_at: Mapped[datetime | None]
    created_at: Mapped[datetime] = made()


class StepCount(Base):
    __tablename__ = "step_counts"
    __table_args__ = HERE
    id: Mapped[UUID] = key()
    workspace_id: Mapped[UUID] = workspace()
    opening_id: Mapped[UUID]
    counted_on: Mapped[date]
    position: Mapped[int] = small()
    title: Mapped[str]
    people: Mapped[int]


class HelperKey(Base):
    __tablename__ = "helper_keys"
    __table_args__ = HERE
    id: Mapped[UUID] = key()
    workspace_id: Mapped[UUID] = workspace()
    title: Mapped[str]
    token_hash: Mapped[str] = mapped_column(unique=True, deferred=True, deferred_raiseload=True)
    created_by: Mapped[UUID] = mapped_column(ForeignKey("app.users.id"), index=True)
    created_at: Mapped[datetime] = made()
    last_used_at: Mapped[datetime | None]
    revoked_at: Mapped[datetime | None]
