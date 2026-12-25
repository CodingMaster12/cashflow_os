"""Table definitions. Rules, policies and triggers live in the migrations."""
from datetime import date, datetime
from decimal import Decimal
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import BigInteger, Date, DateTime, ForeignKey, Identity, Index, MetaData, Numeric, SmallInteger, Text, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    metadata = MetaData(naming_convention={"ix": "%(table_name)s_%(column_0_name)s_idx", "uq": "%(table_name)s_%(column_0_name)s_key"})
    # Reading a row back during INSERT would need a policy the writer may not have yet.
    __mapper_args__ = {"eager_defaults": False}
    type_annotation_map = {str: Text, datetime: DateTime(timezone=True), Decimal: Numeric(14, 2), date: Date, dict[str, Any]: JSONB, list[Any]: JSONB}


Json = dict[str, Any]
Rows = list[Any]


def stamp() -> Mapped[datetime]:
    return mapped_column(server_default=func.now())


class User(Base):
    __tablename__ = "users"
    __table_args__ = {"schema": "app"}
    id: Mapped[UUID] = mapped_column(primary_key=True)
    email: Mapped[str]
    name: Mapped[str] = mapped_column(server_default="")
    created_at: Mapped[datetime] = stamp()
    updated_at: Mapped[datetime] = stamp()


class Business(Base):
    __tablename__ = "businesses"
    __table_args__ = {"schema": "app"}
    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    name: Mapped[str]
    industry: Mapped[str]
    province: Mapped[str]
    currency: Mapped[str] = mapped_column(server_default="CAD")
    timezone: Mapped[str]
    fiscal_year_start_month: Mapped[int] = mapped_column(SmallInteger, server_default="1")
    week_start_day: Mapped[int] = mapped_column(SmallInteger, server_default="1")
    reserve_amount: Mapped[Decimal] = mapped_column(server_default="0")
    created_by: Mapped[UUID] = mapped_column(ForeignKey("app.users.id"), index=True)
    created_at: Mapped[datetime] = stamp()
    updated_at: Mapped[datetime] = stamp()


class Membership(Base):
    __tablename__ = "memberships"
    __table_args__ = {"schema": "app"}
    business_id: Mapped[UUID] = mapped_column(ForeignKey("app.businesses.id", ondelete="CASCADE"), primary_key=True)
    user_id: Mapped[UUID] = mapped_column(ForeignKey("app.users.id"), primary_key=True, index=True)
    role: Mapped[str]
    created_at: Mapped[datetime] = stamp()
    updated_at: Mapped[datetime] = stamp()


class Invite(Base):
    __tablename__ = "invites"
    __table_args__ = {"schema": "app"}
    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    business_id: Mapped[UUID] = mapped_column(ForeignKey("app.businesses.id", ondelete="CASCADE"), index=True)
    email: Mapped[str]
    role: Mapped[str]
    # The API may write this column but has no permission to read it.
    token_hash: Mapped[str] = mapped_column(unique=True, deferred=True, deferred_raiseload=True)
    invited_by: Mapped[UUID] = mapped_column(ForeignKey("app.users.id"), index=True)
    expires_at: Mapped[datetime]
    accepted_at: Mapped[datetime | None]
    revoked_at: Mapped[datetime | None]
    created_at: Mapped[datetime] = stamp()


class OpeningBalance(Base):
    __tablename__ = "opening_balances"
    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    business_id: Mapped[UUID] = mapped_column(ForeignKey("app.businesses.id", ondelete="CASCADE"))
    amount: Mapped[Decimal]
    as_of: Mapped[date]
    reason: Mapped[str] = mapped_column(server_default="")
    created_by: Mapped[UUID] = mapped_column(ForeignKey("app.users.id"), index=True)
    created_at: Mapped[datetime] = mapped_column(server_default=func.clock_timestamp())
    __table_args__ = (Index("opening_balances_business_idx", "business_id", created_at.desc()), {"schema": "app"})


class AuditEvent(Base):
    __tablename__ = "audit_events"
    id: Mapped[int] = mapped_column(BigInteger, Identity(always=True), primary_key=True)
    business_id: Mapped[UUID] = mapped_column(ForeignKey("app.businesses.id", ondelete="CASCADE"))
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
    created_at: Mapped[datetime] = mapped_column(server_default=func.clock_timestamp())
    change_id: Mapped[UUID | None]
    label: Mapped[str] = mapped_column(server_default="")
    __table_args__ = (Index("audit_events_business_idx", "business_id", id.desc()), {"schema": "app"})


def made() -> Mapped[datetime]:
    return mapped_column(server_default=func.clock_timestamp())


def business() -> Mapped[UUID]:
    return mapped_column(ForeignKey("app.businesses.id", ondelete="CASCADE"))


class Category(Base):
    __tablename__ = "categories"
    __table_args__ = {"schema": "app"}
    id: Mapped[UUID] = mapped_column(primary_key=True)
    business_id: Mapped[UUID] = business()
    name: Mapped[str]
    direction: Mapped[str]
    system_key: Mapped[str | None]
    active: Mapped[bool] = mapped_column(server_default="true")
    created_at: Mapped[datetime] = made()


class CategoryRule(Base):
    __tablename__ = "category_rules"
    __table_args__ = {"schema": "app"}
    id: Mapped[UUID] = mapped_column(primary_key=True)
    business_id: Mapped[UUID] = business()
    contains: Mapped[str]
    category_id: Mapped[UUID]
    enabled: Mapped[bool] = mapped_column(server_default="true")
    created_at: Mapped[datetime] = made()


class ImportBatch(Base):
    __tablename__ = "import_batches"
    __table_args__ = {"schema": "app"}
    id: Mapped[UUID] = mapped_column(primary_key=True)
    business_id: Mapped[UUID] = business()
    filename: Mapped[str]
    row_count: Mapped[int]
    accepted_count: Mapped[int]
    duplicate_count: Mapped[int]
    rejected_count: Mapped[int]
    # Read only when someone downloads them.
    header: Mapped[Rows] = mapped_column(deferred=True)
    rejected: Mapped[Rows] = mapped_column(deferred=True)
    created_at: Mapped[datetime] = made()


class Transaction(Base):
    """A bank row, or one typed in by hand. Never updated."""
    __tablename__ = "transactions"
    __table_args__ = {"schema": "app"}
    id: Mapped[UUID] = mapped_column(primary_key=True)
    business_id: Mapped[UUID] = business()
    batch_id: Mapped[UUID | None]
    source_row: Mapped[int | None]
    day: Mapped[date]
    description: Mapped[str]
    amount: Mapped[Decimal]
    reference: Mapped[str] = mapped_column(server_default="")
    category_id: Mapped[UUID | None]
    fingerprint: Mapped[str]
    created_at: Mapped[datetime] = made()


class TransactionOverride(Base):
    __tablename__ = "transaction_overrides"
    __table_args__ = {"schema": "app"}
    transaction_id: Mapped[UUID] = mapped_column(primary_key=True)
    business_id: Mapped[UUID] = business()
    category_id: Mapped[UUID | None]
    excluded: Mapped[bool] = mapped_column(server_default="false")
    reason: Mapped[str] = mapped_column(server_default="")
    created_at: Mapped[datetime] = made()
    updated_at: Mapped[datetime] = stamp()


class CashItem(Base):
    __tablename__ = "cash_items"
    __table_args__ = {"schema": "app"}
    id: Mapped[UUID] = mapped_column(primary_key=True)
    business_id: Mapped[UUID] = business()
    title: Mapped[str]
    party: Mapped[str] = mapped_column(server_default="")
    direction: Mapped[str]
    kind: Mapped[str]
    amount: Mapped[Decimal]
    expected_on: Mapped[date]
    due_on: Mapped[date | None]
    issued_on: Mapped[date | None]
    status: Mapped[str]
    confidence: Mapped[str]
    category_id: Mapped[UUID]
    repeat: Mapped[str] = mapped_column(server_default="none")
    repeat_until: Mapped[date | None]
    original_amount: Mapped[Decimal]
    original_on: Mapped[date]
    created_at: Mapped[datetime] = made()
    updated_at: Mapped[datetime] = stamp()


class CashItemPayment(Base):
    __tablename__ = "cash_item_payments"
    __table_args__ = {"schema": "app"}
    transaction_id: Mapped[UUID] = mapped_column(primary_key=True)
    business_id: Mapped[UUID] = business()
    cash_item_id: Mapped[UUID]
    amount: Mapped[Decimal]
    typed_in: Mapped[bool] = mapped_column(server_default="false")
    created_at: Mapped[datetime] = made()


class Scenario(Base):
    __tablename__ = "scenarios"
    __table_args__ = {"schema": "app"}
    id: Mapped[UUID] = mapped_column(primary_key=True)
    business_id: Mapped[UUID] = business()
    name: Mapped[str]
    scenario_type: Mapped[str]
    delay_days: Mapped[int] = mapped_column(SmallInteger, server_default="0")
    reserve_amount: Mapped[Decimal | None]
    percents: Mapped[Json]
    extras: Mapped[Rows]
    removed_at: Mapped[datetime | None]
    created_at: Mapped[datetime] = made()
    updated_at: Mapped[datetime] = stamp()


class ForecastSnapshot(Base):
    __tablename__ = "forecast_snapshots"
    __table_args__ = {"schema": "app"}
    id: Mapped[UUID] = mapped_column(primary_key=True)
    business_id: Mapped[UUID] = business()
    scenario_id: Mapped[UUID]
    version: Mapped[int]
    as_of: Mapped[date]
    low_amount: Mapped[Decimal]
    low_week: Mapped[int] = mapped_column(SmallInteger)
    end_amount: Mapped[Decimal]
    weeks_below: Mapped[int] = mapped_column(SmallInteger)
    created_at: Mapped[datetime] = made()


class ReviewNote(Base):
    __tablename__ = "review_notes"
    __table_args__ = {"schema": "app"}
    id: Mapped[UUID] = mapped_column(primary_key=True)
    business_id: Mapped[UUID] = business()
    body: Mapped[str]
    created_at: Mapped[datetime] = made()
