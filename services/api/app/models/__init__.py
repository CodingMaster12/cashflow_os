"""Table definitions. Rules, policies and triggers live in the migrations."""
from datetime import date, datetime
from decimal import Decimal
from uuid import UUID, uuid4

from sqlalchemy import BigInteger, Date, DateTime, ForeignKey, Identity, Index, MetaData, Numeric, SmallInteger, Text, func
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    metadata = MetaData(naming_convention={"ix": "%(table_name)s_%(column_0_name)s_idx", "uq": "%(table_name)s_%(column_0_name)s_key"})
    # Reading a row back during INSERT would need a policy the writer may not have yet.
    __mapper_args__ = {"eager_defaults": False}
    type_annotation_map = {str: Text, datetime: DateTime(timezone=True), Decimal: Numeric(14, 2), date: Date}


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
    __table_args__ = (Index("audit_events_business_idx", "business_id", id.desc()), {"schema": "app"})
