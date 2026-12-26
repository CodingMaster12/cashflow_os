"""The choices a person makes at each stage. Anything that needs a yes happens here and nowhere else."""
from datetime import UTC, datetime
from uuid import UUID

from fastapi import APIRouter
from sqlalchemy import select

from app.api.workspaces import AT, ready
from app.core.auth import EditorDep, Member, ViewerDep
from app.core.errors import Problem, not_found
from app.models import Finding, Fix, Plan, Run
from app.schemas import FindingOut, FindingPatch, FixPatch, LiveIn, OpeningPatch, PriceIn, RunIn, WorkspaceOut
from app.services import show
from app.services.queue import ask

router = APIRouter()


def planned(m: Member, opening_id: UUID) -> Plan:
    show.opening(m, opening_id)
    p = show.plan(m, opening_id)
    if p is None:
        raise Problem(409, "no_plan", "This opening has no plan yet.")
    return p


@router.get(AT + "/findings")
def list_findings(m: ViewerDep) -> list[FindingOut]:
    """The newest 500. Older ones stay saved and still count."""
    return show.findings(m)


@router.patch(AT + "/findings/{finding_id}")
def mark_finding(finding_id: UUID, body: FindingPatch, m: EditorDep) -> FindingOut:
    row = m.db.scalars(select(Finding).where(Finding.id == finding_id, Finding.workspace_id == m.workspace.id)).one_or_none()
    if row is None:
        raise not_found()
    row.wrong = body.wrong
    m.db.flush()
    return FindingOut.model_validate(row)


@router.patch(AT + "/openings/{opening_id}")
def change_opening(opening_id: UUID, body: OpeningPatch, m: EditorDep) -> WorkspaceOut:
    row = show.opening(m, opening_id)
    if body.dropped and ready(m).chosen_opening == row.id:
        raise Problem(409, "is_chosen", "This is the one you chose. Choose another before dropping it.")
    for k, v in body.model_dump(exclude_none=True).items():
        setattr(row, k, v)
    if row.said_yes > row.asked:
        raise Problem(422, "too_many_yes", "More people said yes than you asked. Check the two numbers.")
    return show.workspace(m)


@router.post(AT + "/openings/{opening_id}/choose")
def choose(opening_id: UUID, m: EditorDep) -> WorkspaceOut:
    row, b = show.opening(m, opening_id), ready(m)
    if row.dropped:
        raise Problem(409, "is_dropped", "You dropped this one. Bring it back first.")
    b.chosen_opening = row.id
    m.db.flush()
    if show.plan(m, row.id) is None:
        ask(m, "strategize", row.id)
    return show.workspace(m)


@router.put(AT + "/openings/{opening_id}/price")
def agree_price(opening_id: UUID, body: PriceIn, m: EditorDep) -> WorkspaceOut:
    p, b = planned(m, opening_id), ready(m)
    if body.agree and b.chosen_opening != opening_id:
        raise Problem(409, "not_chosen", "Choose this opening before you agree its price.")
    # Going live rests on the agreed price, so changing the price takes that yes back too.
    p.price, p.price_agreed_at, p.live_agreed_at = body.price, datetime.now(UTC) if body.agree else None, None
    m.db.flush()
    if body.agree and b.build_alone:
        ask(m, "build", opening_id)
    return show.workspace(m)


@router.put(AT + "/openings/{opening_id}/live")
def agree_live(opening_id: UUID, body: LiveIn, m: EditorDep) -> WorkspaceOut:
    m.needs("admin")
    p = planned(m, opening_id)
    if p.price_agreed_at is None or p.preview_url is None:
        raise Problem(409, "not_ready", "There is no finished preview to put live yet.")
    if p.preview_url != body.preview_url:
        raise Problem(409, "preview_changed", "The preview has changed since you opened this page. Look at the new one first.")
    bad = [i.title for i in show.build(m) if i.opening_id == opening_id and i.kind == "check" and i.state == "failed"]
    if body.agree and bad:
        raise Problem(409, "check_failed", f"A check failed: {bad[0]}. That has to pass first.")
    p.live_agreed_at = datetime.now(UTC) if body.agree else None
    m.db.flush()
    if body.agree:
        ask(m, "build", opening_id, "Put the agreed preview live.")
    return show.workspace(m)


@router.patch(AT + "/fixes/{fix_id}")
def answer_fix(fix_id: UUID, body: FixPatch, m: EditorDep) -> WorkspaceOut:
    row = m.db.scalars(select(Fix).where(Fix.id == fix_id, Fix.workspace_id == m.workspace.id)).one_or_none()
    if row is None:
        raise not_found()
    if row.done_at is not None:
        raise Problem(409, "already_live", "This fix is already live.")
    if body.answer == "yes":
        m.needs("admin")
    row.answer = body.answer
    m.db.flush()
    if body.answer == "yes":
        ask(m, "optimize", row.opening_id)
    return show.workspace(m)


@router.post(AT + "/runs", status_code=201)
def start_run(body: RunIn, m: EditorDep) -> WorkspaceOut:
    b, target = ready(m), None
    if body.stage in ("strategize", "build", "optimize"):
        target = body.opening_id or b.chosen_opening
        if target is None or target != b.chosen_opening:
            raise Problem(409, "not_chosen", "Choose an opening first.")
        p = show.plan(m, target)
        if body.stage == "build" and (p is None or p.price_agreed_at is None):
            raise Problem(409, "no_price", "Agree the price first. The build starts from it.")
        if body.stage == "optimize" and (p is None or p.live_agreed_at is None):
            raise Problem(409, "not_live", "Nothing is live yet, so there is nothing to improve.")
    elif body.opening_id is not None:
        target = show.opening(m, body.opening_id).id
    ask(m, body.stage, target, body.note)
    return show.workspace(m)


@router.delete(AT + "/runs/{run_id}")
def cancel_run(run_id: UUID, m: EditorDep) -> WorkspaceOut:
    row = m.db.scalars(select(Run).where(Run.id == run_id, Run.workspace_id == m.workspace.id)).one_or_none()
    if row is None:
        raise not_found()
    if row.state not in ("queued", "working"):
        raise Problem(409, "finished", "That one has already finished.")
    row.state = "cancelled"
    return show.workspace(m)
