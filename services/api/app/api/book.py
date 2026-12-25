"""The whole book in one read, scenarios, categories, notes and undo."""
from datetime import UTC, datetime
from typing import Any
from uuid import UUID

from fastapi import APIRouter
from sqlalchemy import func, insert, inspect, select

from app.core.auth import EditorDep, Member, ViewerDep
from app.core.errors import Problem, not_found
from app.models import Base, Category, CategoryRule, ForecastSnapshot, ReviewNote, Scenario
from app.schemas import (
    AssumptionsIn,
    BookOut,
    CategoryIn,
    CategoryPatch,
    Changed,
    NoteIn,
    RulePatch,
    ScenarioIn,
    ScenarioPatch,
    SnapshotIn,
    UndoIn,
)
from app.services.book import Books, read_book
from app.services.undo import undo

router = APIRouter(prefix="/businesses/{business_id}")


def own[M: Base](m: Member, model: type[M], row_id: UUID, lock: bool = False) -> M:
    q = select(model).where(inspect(model).primary_key[0] == row_id, model.__table__.c.business_id == m.business.id)
    row = m.db.scalars(q.with_for_update() if lock else q).one_or_none()
    if row is None:
        raise not_found()
    return row


def make_room(m: Member, model: type[Base], most: int, adding: int = 1) -> None:
    """A ceiling far above real use, so one account cannot fill the database."""
    have = m.db.scalar(select(func.count()).select_from(model).where(model.__table__.c.business_id == m.business.id)) or 0
    if have + adding > most:
        raise Problem(409, "full", f"This business has reached its limit of {most:,}.")


def check_categories(m: Member, ids: set[UUID]) -> None:
    if ids and len(m.db.scalars(select(Category.id).where(Category.business_id == m.business.id, Category.id.in_(ids))).all()) != len(ids):
        raise Problem(422, "no_category", "Pick one of your categories.")


@router.get("/book")
def read(m: ViewerDep) -> BookOut:
    return read_book(m)


@router.post("/undo")
def undo_change(body: UndoIn, m: EditorDep) -> Changed:
    undo(m, body.change_id)
    return Changed(change_id=m.change)


@router.post("/categories", status_code=201)
def add_category(body: CategoryIn, m: EditorDep) -> Changed:
    make_room(m, Category, 200)
    if m.db.scalar(select(Category.id).where(Category.business_id == m.business.id, func.lower(Category.name) == body.name.lower())):
        raise Problem(409, "same_name", "You already have that one.")
    m.db.execute(insert(Category).values(business_id=m.business.id, **body.model_dump()))
    return Changed(change_id=m.change)


@router.patch("/categories/{category_id}")
def edit_category(category_id: UUID, body: CategoryPatch, m: EditorDep) -> Changed:
    own(m, Category, category_id).active = body.active
    m.db.flush()
    return Changed(change_id=m.change)


@router.patch("/rules/{rule_id}")
def edit_rule(rule_id: UUID, body: RulePatch, m: EditorDep) -> Changed:
    own(m, CategoryRule, rule_id).enabled = body.enabled
    m.db.flush()
    return Changed(change_id=m.change)


@router.post("/notes", status_code=201)
def add_note(body: NoteIn, m: EditorDep) -> Changed:
    make_room(m, ReviewNote, 5000)
    m.db.execute(insert(ReviewNote).values(business_id=m.business.id, **body.model_dump()))
    return Changed(change_id=m.change)


def assumptions(m: Member, body: AssumptionsIn) -> dict[str, Any]:
    check_categories(m, set(body.percents))
    given = body.model_dump(mode="json", include=set(AssumptionsIn.model_fields))
    given["percents"] = {k: v for k, v in given["percents"].items() if v}
    return {**given, "reserve_amount": body.reserve_amount}


def live_scenario(m: Member, scenario_id: UUID) -> Scenario:
    row = own(m, Scenario, scenario_id, lock=True)
    if row.removed_at:
        raise not_found()
    return row


@router.post("/scenarios", status_code=201)
def add_scenario(body: ScenarioIn, m: EditorDep) -> Changed:
    if len(m.db.scalars(select(Scenario.id).where(Scenario.business_id == m.business.id, Scenario.removed_at.is_(None))).all()) >= 20:
        raise Problem(409, "full", "You can keep 20 scenarios. Delete one first.")
    make_room(m, Scenario, 1000)
    m.db.execute(insert(Scenario).values(id=body.id, business_id=m.business.id, name=body.name, scenario_type=body.scenario_type, **assumptions(m, body)))
    return Changed(change_id=m.change)


@router.patch("/scenarios/{scenario_id}")
def rename_scenario(scenario_id: UUID, body: ScenarioPatch, m: EditorDep) -> Changed:
    live_scenario(m, scenario_id).name = body.name
    m.db.flush()
    return Changed(change_id=m.change)


@router.put("/scenarios/{scenario_id}/assumptions")
def set_assumptions(scenario_id: UUID, body: AssumptionsIn, m: EditorDep) -> Changed:
    row = live_scenario(m, scenario_id)
    for k, v in assumptions(m, body).items():
        setattr(row, k, v)
    m.db.flush()
    return Changed(change_id=m.change)


@router.delete("/scenarios/{scenario_id}")
def remove_scenario(scenario_id: UUID, m: EditorDep) -> Changed:
    live_scenario(m, scenario_id).removed_at = datetime.now(UTC)
    m.db.flush()
    return Changed(change_id=m.change)


@router.post("/scenarios/{scenario_id}/snapshots", status_code=201)
def save_snapshot(scenario_id: UUID, body: SnapshotIn, m: EditorDep) -> Changed:
    row, books = live_scenario(m, scenario_id), Books(m)
    f = books.forecast(row)
    version = (m.db.scalar(select(func.max(ForecastSnapshot.version)).where(ForecastSnapshot.scenario_id == row.id)) or 0) + 1
    if version > 100:
        raise Problem(409, "full", "This scenario has 100 saved versions, which is the limit.")
    m.db.execute(insert(ForecastSnapshot).values(
        id=body.id, business_id=m.business.id, scenario_id=row.id, version=version, as_of=books.today, low_amount=f.low.closing, low_week=f.low.number,
        end_amount=f.weeks[-1].closing, weeks_below=sum(w.closing < f.reserve for w in f.weeks)))
    return Changed(change_id=m.change)
