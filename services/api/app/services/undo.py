"""Puts back what one request changed, by reading its history in reverse.

Undoing writes new entries. It never removes the ones it reverses. Everything still runs as the
signed-in user, so row security decides what they may touch.
"""
from uuid import UUID

from sqlalchemy import Table, Text, cast, literal, select, update
from sqlalchemy.orm import aliased

from app.core.auth import Member
from app.core.errors import Problem
from app.models import AuditEvent, Brief, Finding, Fix, Opening, Plan, Run

CAN: dict[str, Table] = {m.__tablename__: m.__table__ for m in (Brief, Finding, Fix, Opening, Plan)}  # type: ignore[misc]
CHANGED_SINCE = Problem(409, "changed_since", "Someone has changed this since, so it can no longer be undone.")


def undo(m: Member, change_id: UUID) -> None:
    E, later = AuditEvent, aliased(AuditEvent)
    mine = (E.workspace_id == m.workspace.id, E.change_id == change_id, E.actor_id == m.user.id, E.source == "app")
    events = m.db.scalars(select(E).where(*mine).order_by(E.id.desc())).all()
    if not events or not all((e.entity_type in CAN and e.action == "changed") or (e.entity_type, e.action) == ("runs", "created") for e in events):
        raise Problem(409, "cannot_undo", "That cannot be undone.")
    since = select(later.id).join(E, (later.entity_id == E.entity_id) & (later.entity_type == E.entity_type) & later.field_name.is_not_distinct_from(E.field_name))
    if m.db.scalar(since.where(*mine, later.workspace_id == m.workspace.id, later.id > events[0].id).limit(1)):
        raise CHANGED_SINCE
    m.because("Undo")
    changes: dict[tuple[str, str], dict[str, str | None]] = {}
    for e in events:
        if e.entity_type == "runs":
            # Work it queued is called off, unless the helper has already started.
            waiting = (Run.id == UUID(e.entity_id), Run.workspace_id == m.workspace.id, Run.state == "queued")
            if not m.db.execute(update(Run).where(*waiting).values(state="cancelled").returning(Run.id)).all():
                raise Problem(409, "already_started", "Your helper has already started on this, so it can no longer be undone.")
        else:
            changes.setdefault((e.entity_type, e.entity_id), {})[str(e.field_name)] = e.old_value
    # One statement for each row, because some of its columns are only valid together.
    for (name, entity), old in changes.items():
        table = CAN[name]
        m.db.execute(update(table).where(next(iter(table.primary_key.columns)) == UUID(entity), table.c.business_id == m.workspace.id)
                     .values({table.c[k]: cast(literal(v, Text), table.c[k].type) for k, v in old.items()}))
