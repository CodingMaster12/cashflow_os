"""Puts back what one request did, by reading its audit entries in reverse.

Undoing writes new entries. It never removes the ones it reverses. Everything still runs as the
signed-in user, so row security decides what they may touch.
"""
from collections.abc import Sequence
from itertools import groupby
from uuid import UUID

from sqlalchemy import Table, Text, cast, delete, literal, select, text, update
from sqlalchemy.orm import aliased

from app.core.auth import Member
from app.core.errors import Problem
from app.models import (
    AuditEvent,
    CashItem,
    CashItemPayment,
    Category,
    CategoryRule,
    ForecastSnapshot,
    ImportBatch,
    ReviewNote,
    Scenario,
    Transaction,
    TransactionOverride,
)

CAN: dict[str, Table] = {
    m.__tablename__: m.__table__  # type: ignore[misc]
    for m in (CashItem, CashItemPayment, Category, CategoryRule, ForecastSnapshot, ImportBatch, ReviewNote, Scenario, Transaction, TransactionOverride)}
CAN_RESTORE = {
    "cash_item_payments": "transaction_id, business_id, cash_item_id, amount, typed_in", "transaction_overrides": "transaction_id, business_id, category_id, excluded, reason",
    "transactions": "id, business_id, day, description, amount, reference, category_id, fingerprint"}
CHANGED_SINCE = Problem(409, "changed_since", "Someone has changed this since, so it can no longer be undone.")


def undo(m: Member, change_id: UUID) -> None:
    E, later = AuditEvent, aliased(AuditEvent)
    mine = (E.business_id == m.business.id, E.change_id == change_id, E.actor_id == m.user.id)
    events = m.db.scalars(select(E).where(*mine).order_by(E.id.desc())).all()
    if not events or any(e.entity_type not in CAN or (e.action == "removed" and e.entity_type not in CAN_RESTORE) for e in events):
        raise Problem(409, "cannot_undo", "That cannot be undone.")
    if m.db.scalar(select(later.id).join(E, later.entity_id == E.entity_id).where(*mine, later.business_id == m.business.id, later.id > events[0].id).limit(1)):
        raise CHANGED_SINCE
    m.because("Undo")
    for (name, action), group in groupby(events, lambda e: (e.entity_type, e.action)):
        _reverse(m, CAN[name], action, list(group))


def _reverse(m: Member, table: Table, action: str, events: Sequence[AuditEvent]) -> None:
    key = next(iter(table.primary_key.columns))
    if action == "created":
        gone = m.db.execute(delete(table).where(key.in_([UUID(e.entity_id) for e in events]), table.c.business_id == m.business.id).returning(key)).all()
        if len(gone) != len(events):
            raise CHANGED_SINCE
        return
    for e in events:
        if action == "removed":
            columns = CAN_RESTORE[table.name]
            source = f"jsonb_populate_record(null::app.{table.name}, cast(:row as jsonb) || jsonb_build_object('business_id', cast(:biz as text)))"
            m.db.execute(text(f"insert into app.{table.name} ({columns}) select {columns} from {source}"), {"row": e.old_value, "biz": str(m.business.id)})  # noqa: S608
        else:
            column = table.c[str(e.field_name)]
            m.db.execute(
                update(table).where(key == UUID(e.entity_id), table.c.business_id == m.business.id)
                .values({column: cast(literal(e.old_value, Text), column.type)}))
