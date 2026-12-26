from datetime import UTC, datetime
from secrets import token_urlsafe
from typing import Annotated, Any
from uuid import UUID, uuid4

from fastapi import APIRouter, Query
from sqlalchemy import insert, select

from app.core.auth import KEY_START, AdminDep, CallerDep, EditorDep, Member, ViewerDep, digest
from app.core.errors import Problem, not_found
from app.models import AuditEvent, Brief, HelperKey, Membership, Workspace
from app.schemas import (
    AuditOut,
    AuditPage,
    BriefIn,
    HelperKeyCreated,
    HelperKeyIn,
    HelperKeyOut,
    LimitsIn,
    MeOut,
    UndoIn,
    Weights,
    WorkspaceIn,
    WorkspaceOut,
    WorkspacePatch,
    WorkspaceRef,
)
from app.services import show
from app.services.starter import plant
from app.services.undo import undo

router = APIRouter()
AT = "/workspaces/{workspace_id}"


@router.get("/me")
def me(who: CallerDep) -> MeOut:
    rows = who.db.execute(
        select(Workspace.id, Workspace.name, Membership.role).join(Membership, Membership.workspace_id == Workspace.id)
        .where(Membership.user_id == who.user.id).order_by(Workspace.name, Workspace.id)).all()
    return MeOut(id=who.user.id, email=who.user.email, name=who.user.name, workspaces=[WorkspaceRef(id=r.id, name=r.name, role=r.role) for r in rows])


def first_brief(m: Member, body: BriefIn) -> None:
    m.db.execute(insert(Brief).values(workspace_id=m.workspace.id, **body.model_dump()))
    plant(m)


@router.post("/workspaces", status_code=201)
def create(body: WorkspaceIn, who: CallerDep) -> WorkspaceOut:
    workspace = Workspace(name=body.name, created_by=who.user.id)
    who.db.add(workspace)
    who.db.flush()
    who.db.add(Membership(workspace_id=workspace.id, user_id=who.user.id, role="owner"))
    who.db.flush()
    m = Member(who.db, who.user, who.change, workspace, "owner")
    first_brief(m, body.brief)
    return show.workspace(m)


@router.get(AT)
def read(m: ViewerDep) -> WorkspaceOut:
    return show.workspace(m)


@router.patch(AT)
def rename(body: WorkspacePatch, m: AdminDep) -> WorkspaceOut:
    m.workspace.name = body.name
    return show.workspace(m)


@router.put(AT + "/brief")
def set_brief(body: BriefIn, m: AdminDep) -> WorkspaceOut:
    """Where to look. The first answer also brings in the starting research."""
    b = show.brief(m)
    if b is None:
        first_brief(m, body)
    else:
        for k, v in body.model_dump().items():
            setattr(b, k, v)
    return show.workspace(m)


def ready(m: Member) -> Brief:
    b = show.brief(m)
    if b is None:
        raise Problem(409, "no_brief", "Answer the four questions first.")
    return b


@router.put(AT + "/weights")
def set_weights(body: Weights, m: EditorDep) -> WorkspaceOut:
    ready(m).weights = body.model_dump()
    return show.workspace(m)


@router.put(AT + "/limits")
def set_limits(body: LimitsIn, m: AdminDep) -> WorkspaceOut:
    b = ready(m)
    b.weekly_search, b.build_alone, b.monthly_limit = body.weekly_search, body.build_alone, body.monthly_limit
    return show.workspace(m)


@router.get(AT + "/helper-keys")
def list_keys(m: AdminDep) -> list[HelperKeyOut]:
    rows = m.db.scalars(select(HelperKey).where(HelperKey.workspace_id == m.workspace.id, HelperKey.revoked_at.is_(None)).order_by(HelperKey.created_at.desc()))
    return [HelperKeyOut.model_validate(r) for r in rows]


@router.post(AT + "/helper-keys", status_code=201)
def make_key(body: HelperKeyIn, m: AdminDep) -> HelperKeyCreated:
    """The key is shown once. Only a fingerprint of it is kept."""
    if len(list_keys(m)) >= 5:
        raise Problem(409, "too_many_keys", "Turn off a key you no longer use first.")
    key, new = KEY_START + token_urlsafe(32), uuid4()
    m.db.execute(insert(HelperKey).values(id=new, workspace_id=m.workspace.id, title=body.title, token_hash=digest(key), created_by=m.user.id))
    return HelperKeyCreated(id=new, title=body.title, created_at=datetime.now(UTC), last_used_at=None, key=key)


@router.delete(AT + "/helper-keys/{key_id}", status_code=204)
def stop_key(key_id: UUID, m: AdminDep) -> None:
    row = m.db.scalars(select(HelperKey).where(HelperKey.id == key_id, HelperKey.workspace_id == m.workspace.id)).one_or_none()
    if row is None:
        raise not_found()
    if row.revoked_at is None:
        row.revoked_at = datetime.now(UTC)
        m.db.flush()


@router.get(AT + "/audit-log")
def audit_log(m: ViewerDep, before: int | None = None, limit: Annotated[int, Query(ge=1, le=1000)] = 50) -> AuditPage:
    q = select(AuditEvent).where(AuditEvent.workspace_id == m.workspace.id).order_by(AuditEvent.id.desc()).limit(limit + 1)
    rows = list(m.db.scalars(q.where(AuditEvent.id < before) if before else q))
    return AuditPage(events=[AuditOut.model_validate(r) for r in rows[:limit]], next_before=rows[limit - 1].id if len(rows) > limit else None)


@router.post(AT + "/undo")
def undo_change(body: UndoIn, m: EditorDep) -> WorkspaceOut:
    undo(m, body.change_id)
    return show.workspace(m)


@router.get(AT + "/export")
def export(m: ViewerDep) -> dict[str, Any]:
    """Everything Landfall holds about this workspace, for a person to keep."""
    return {"workspace": show.workspace(m).model_dump(mode="json"), "findings": [f.model_dump(mode="json") for f in show.findings(m)],
            "history": [e.model_dump(mode="json") for e in audit_log(m, limit=1000).events]}
