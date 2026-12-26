"""Reads a workspace the way the pages need it."""
from collections.abc import Sequence
from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import func, select

from app.core.auth import RANK, Member
from app.core.errors import not_found
from app.models import Brief, BuildItem, Finding, Fix, HelperKey, Opening, Plan, Run, StepCount
from app.schemas import BriefOut, BuildItemOut, FindingOut, FixOut, OpeningOut, PlanOut, RunOut, StepOut, WorkspaceOut

MOST_FINDINGS = 500


def brief(m: Member) -> Brief | None:
    return m.db.get(Brief, m.workspace.id, populate_existing=True)


def opening(m: Member, opening_id: UUID) -> Opening:
    row = m.db.scalars(select(Opening).where(Opening.id == opening_id, Opening.workspace_id == m.workspace.id)).one_or_none()
    if row is None:
        raise not_found()
    return row


def plan(m: Member, opening_id: UUID) -> Plan | None:
    return m.db.scalars(select(Plan).where(Plan.opening_id == opening_id, Plan.workspace_id == m.workspace.id)).one_or_none()


def openings(m: Member) -> list[OpeningOut]:
    return [OpeningOut.model_validate(r) for r in m.db.scalars(select(Opening).where(Opening.workspace_id == m.workspace.id).order_by(Opening.created_at, Opening.place))]


def findings(m: Member) -> list[FindingOut]:
    rows = m.db.scalars(select(Finding).where(Finding.workspace_id == m.workspace.id).order_by(Finding.read_on.desc(), Finding.created_at.desc(), Finding.id).limit(MOST_FINDINGS))
    return [FindingOut.model_validate(r) for r in rows]


def build(m: Member) -> list[BuildItemOut]:
    rows = m.db.scalars(select(BuildItem).where(BuildItem.workspace_id == m.workspace.id).order_by(BuildItem.opening_id, BuildItem.kind.desc(), BuildItem.position))
    return [BuildItemOut.model_validate(r) for r in rows]


def fixes(m: Member) -> list[FixOut]:
    rows = m.db.scalars(select(Fix).where(Fix.workspace_id == m.workspace.id).order_by(Fix.done_at.is_not(None), Fix.created_at.desc()).limit(100))
    return [FixOut.model_validate(r) for r in rows]


def steps(m: Member) -> list[StepOut]:
    """The newest day counted for each opening."""
    last = select(StepCount.opening_id, func.max(StepCount.counted_on).label("day")).where(StepCount.workspace_id == m.workspace.id).group_by(StepCount.opening_id).subquery()
    rows: Sequence[StepCount] = m.db.scalars(
        select(StepCount).join(last, (last.c.opening_id == StepCount.opening_id) & (last.c.day == StepCount.counted_on))
        .where(StepCount.workspace_id == m.workspace.id).order_by(StepCount.opening_id, StepCount.position)).all()
    return [StepOut.model_validate(r) for r in rows]


def spent_cents(m: Member) -> int:
    month = datetime.now(UTC).replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    return int(m.db.scalar(select(func.coalesce(func.sum(Run.cost_cents), 0)).where(Run.workspace_id == m.workspace.id, Run.finished_at >= month)) or 0)


def workspace(m: Member) -> WorkspaceOut:
    m.db.flush()
    m.db.expire_all()
    b = brief(m)
    good = (Finding.workspace_id == m.workspace.id, Finding.wrong.is_(False))
    ready = None
    if RANK[m.role] >= RANK["admin"]:
        ready = m.db.scalar(select(HelperKey.id).where(HelperKey.workspace_id == m.workspace.id, HelperKey.revoked_at.is_(None)).limit(1)) is not None
    return WorkspaceOut(
        id=m.workspace.id, name=m.workspace.name, role=m.role,  # type: ignore[arg-type]
        brief=BriefOut.model_validate(b, from_attributes=True) if b else None, openings=openings(m),
        plans=[PlanOut.model_validate(p) for p in m.db.scalars(select(Plan).where(Plan.workspace_id == m.workspace.id))],
        build=build(m), fixes=fixes(m), steps=steps(m),
        runs=[RunOut.model_validate(r) for r in m.db.scalars(select(Run).where(Run.workspace_id == m.workspace.id).order_by(Run.created_at.desc()).limit(20))],
        findings=m.db.scalar(select(func.count()).where(*good)) or 0, against=m.db.scalar(select(func.count()).where(*good, Finding.kind == "against")) or 0,
        spent_cents=spent_cents(m), helper_ready=ready)
