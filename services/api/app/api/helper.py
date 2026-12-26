"""The door for the helper: take the next piece of work, send back what was found.

It has its own key and only these two routes. Everything it sends is checked here, and the
database refuses it anything that needs a person's yes.
"""
from datetime import UTC, datetime, timedelta
from typing import cast
from uuid import UUID, uuid4

from fastapi import APIRouter
from sqlalchemy import Table, delete, func, insert, select, update
from sqlalchemy.dialects.postgresql import insert as insert_or_skip

from app.core.auth import HelperDep, Member
from app.core.errors import Problem, not_found
from app.models import Brief, BuildItem, Finding, Fix, Opening, Run, StepCount
from app.models import Plan as PlanRow
from app.schemas import BriefOut, FindingNew, HelperWork, OpeningNew, PlanOut, Results, RunOut, Saved
from app.services import show
from app.services.queue import ask

router = APIRouter(prefix="/helper")
LOST_AFTER = timedelta(hours=6)
WEEK = timedelta(days=7)
TABLE = cast(Table, Finding.__table__)
MAY_SEND = {
    "research": {"findings"}, "identify": {"findings", "openings"}, "evaluate": {"findings", "scores"}, "strategize": {"plan"},
    "build": {"build"}, "optimize": {"findings", "fixes", "fixed", "steps"}}


def next_run(m: Member, b: Brief) -> tuple[Run | None, str]:
    spent = show.spent_cents(m)
    if spent and spent >= b.monthly_limit * 100:
        return None, "This month's spending limit is reached. Work starts again next month, or when someone raises the limit."
    now, mine = datetime.now(UTC), Run.workspace_id == m.workspace.id
    # Work that was taken and never finished is handed out again.
    m.db.execute(update(Run).where(mine, Run.state == "working", Run.started_at < now - LOST_AFTER).values(state="queued", started_at=None))
    waiting = select(Run).where(mine, Run.state == "queued").order_by(Run.created_at).limit(1).with_for_update(skip_locked=True)
    run = m.db.scalars(waiting).one_or_none()
    if run is None and b.weekly_search and not m.db.scalar(select(Run.id).where(mine, Run.stage == "research", Run.state.in_(("queued", "working"))).limit(1)):
        last = m.db.scalar(select(func.max(Run.created_at)).where(mine, Run.stage == "research", Run.state != "cancelled")) or b.created_at
        if last < now - WEEK:
            ask(m, "research", None, "Weekly check of prices, rivals and complaints.")
            run = m.db.scalars(waiting).one_or_none()
    if run is None:
        return None, "Nothing is waiting."
    run.state, run.started_at = "working", now
    m.db.flush()
    return run, ""


@router.post("/next")
def take_next(m: HelperDep) -> HelperWork:
    b = show.brief(m)
    if b is None:
        raise Problem(409, "no_brief", "Nobody has said where to look yet.")
    run, why = next_run(m, b)
    target = (run.opening_id if run else None) or b.chosen_opening
    plan = show.plan(m, target) if target else None
    return HelperWork(
        run=RunOut.model_validate(run) if run else None, why_nothing=why, workspace=m.workspace.name, brief=BriefOut.model_validate(b),
        openings=show.openings(m), findings=show.findings(m), plan=PlanOut.model_validate(plan) if plan else None,
        build=[i for i in show.build(m) if i.opening_id == target], fixes=[f for f in show.fixes(m) if f.opening_id == target])


def add_findings(m: Member, run: Run, new: list[FindingNew], opening_id: UUID | None = None) -> int:
    known = {o.id for o in show.openings(m)}
    saved = 0
    for f in new:
        at = opening_id or f.opening_id
        if at is not None and at not in known:
            raise Problem(422, "unknown_opening", "A finding points at an opening that is not in this workspace.")
        if f.read_on > datetime.now(UTC).date() + timedelta(days=1):
            raise Problem(422, "future_date", "A finding says it was read on a day that has not happened yet.")
        row = {**f.model_dump(exclude={"opening_id"}), "id": uuid4(), "business_id": m.workspace.id, "opening_id": at, "run_id": run.id}
        new_one = insert_or_skip(TABLE).values(row).on_conflict_do_nothing(index_elements=["business_id", "url", "claim"]).returning(TABLE.c.id)
        saved += len(m.db.execute(new_one).all())
    return saved


def add_openings(m: Member, run: Run, new: list[OpeningNew]) -> tuple[int, int]:
    here = show.openings(m)
    titles, taken = {o.title.lower() for o in here}, {o.place for o in here if not o.dropped}
    openings = findings = 0
    for o in new:
        if o.title.lower() in titles:
            continue
        titles.add(o.title.lower())
        place = next((p for p in range(9) if p not in taken), None)
        taken.add(place)
        row = uuid4()
        m.db.execute(insert(Opening).values(id=row, workspace_id=m.workspace.id, place=place, **o.model_dump(exclude={"findings"})))
        findings += add_findings(m, run, o.findings, row)
        openings += 1
    return openings, findings


@router.post("/runs/{run_id}/results")
def send_results(run_id: UUID, body: Results, m: HelperDep) -> Saved:
    run = m.db.scalars(select(Run).where(Run.id == run_id, Run.workspace_id == m.workspace.id).with_for_update()).one_or_none()
    if run is None:
        raise not_found()
    if run.state != "working":
        raise Problem(409, "not_working", "This work is finished, was cancelled or has not been taken yet.")
    sent = {k for k in ("findings", "openings", "scores", "plan", "build", "fixes", "fixed", "steps") if getattr(body, k)}
    if sent - MAY_SEND[run.stage]:
        raise Problem(422, "wrong_stage", f"The {run.stage} stage cannot save {', '.join(sorted(sent - MAY_SEND[run.stage]))}.")
    if not sent and not body.failed and run.stage in ("strategize", "build"):
        raise Problem(422, "nothing_sent", f"The {run.stage} stage has to send its result, or say it failed.")

    findings = add_findings(m, run, body.findings)
    openings, more = add_openings(m, run, body.openings)
    for s in body.scores:
        o = show.opening(m, s.opening_id)
        o.scores, o.why, o.wrong = s.scores.model_dump(), s.why.model_dump(), s.wrong
    if run.opening_id is not None:
        about = {"workspace_id": m.workspace.id, "opening_id": run.opening_id}
        plan = show.plan(m, run.opening_id)
        if body.plan:
            values = body.plan.model_dump()
            if plan is None:
                m.db.execute(insert(PlanRow).values(id=uuid4(), **about, **values))
            else:
                # An agreed price stays as agreed, whatever the new draft says.
                for k, v in values.items():
                    if not (plan.price_agreed_at and k in ("price", "period")):
                        setattr(plan, k, v)
        if body.build:
            if plan is None or plan.price_agreed_at is None:
                raise Problem(409, "no_price", "Nobody has agreed the price yet, so there is nothing to build.")
            m.db.execute(delete(BuildItem).where(BuildItem.workspace_id == m.workspace.id, BuildItem.opening_id == run.opening_id))
            m.db.execute(insert(BuildItem), [
                {"id": uuid4(), **about, "kind": kind, "position": n, **i.model_dump()}
                for kind, items in (("part", body.build.parts), ("check", body.build.checks)) for n, i in enumerate(items)])
            if body.build.preview_url and body.build.preview_url != plan.preview_url:
                plan.preview_url, plan.live_agreed_at = body.build.preview_url, None  # A new preview needs a new yes.
        for fix in body.fixes:
            m.db.execute(insert(Fix).values(id=uuid4(), **about, **fix.model_dump()))
        if body.fixed:
            agreed = (Fix.workspace_id == m.workspace.id, Fix.opening_id == run.opening_id, Fix.id.in_(body.fixed), Fix.answer == "yes", Fix.done_at.is_(None))
            done = m.db.execute(update(Fix).where(*agreed).values(done_at=datetime.now(UTC)).returning(Fix.id)).all()
            if len(done) != len(set(body.fixed)):
                raise Problem(409, "not_agreed", "One of those fixes has not been agreed to.")
        if body.steps:
            day = datetime.now(UTC).date()
            m.db.execute(delete(StepCount).where(StepCount.workspace_id == m.workspace.id, StepCount.opening_id == run.opening_id, StepCount.counted_on == day))
            m.db.execute(insert(StepCount), [{"id": uuid4(), **about, "counted_on": day, "position": n, **s.model_dump()} for n, s in enumerate(body.steps)])
    run.state, run.summary, run.cost_cents, run.finished_at = "failed" if body.failed else "done", body.summary, body.cost_cents, datetime.now(UTC)
    m.db.flush()
    sent_findings = len(body.findings) + sum(len(o.findings) for o in body.openings)
    return Saved(findings=findings + more, openings=openings, skipped=sent_findings - findings - more + len(body.openings) - openings)
