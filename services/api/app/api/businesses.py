from datetime import date, datetime
from typing import Annotated
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Query
from sqlalchemy import select

from app.core.auth import AdminDep, CallerDep, Member, ViewerDep
from app.core.errors import Problem
from app.models import AuditEvent, Business, Membership, OpeningBalance
from app.schemas import AuditOut, AuditPage, BusinessIn, BusinessOut, BusinessPatch, BusinessRef, MeOut, OpeningIn, OpeningOut

router = APIRouter()


def today_in(zone: str) -> date:
    return datetime.now(ZoneInfo(zone)).date()


def check_as_of(day: date, zone: str) -> None:
    if day > today_in(zone):
        raise Problem(422, "future_date", "Opening cash needs a date that has already happened.")
    if day.year < 2000:
        raise Problem(422, "old_date", "Check the year on the opening cash date.")


def show(m: Member) -> BusinessOut:
    m.db.refresh(m.business)
    opening = m.db.scalars(select(OpeningBalance).where(OpeningBalance.business_id == m.business.id).order_by(OpeningBalance.created_at.desc()).limit(1)).one()
    fields = {c.name: getattr(m.business, c.name) for c in Business.__table__.columns}
    return BusinessOut(
        **fields, role=m.role,  # type: ignore[arg-type]
        today=today_in(m.business.timezone), opening=OpeningOut.model_validate(opening),
        over_reserve=opening.amount - m.business.reserve_amount)


@router.get("/me")
def me(who: CallerDep) -> MeOut:
    rows = who.db.execute(
        select(Business.id, Business.name, Membership.role).join(Membership, Membership.business_id == Business.id)
        .where(Membership.user_id == who.user.id).order_by(Business.name, Business.id)).all()
    return MeOut(id=who.user.id, email=who.user.email, name=who.user.name, businesses=[BusinessRef(id=r.id, name=r.name, role=r.role) for r in rows])


@router.post("/auth/businesses", status_code=201)
def create_business(body: BusinessIn, who: CallerDep) -> BusinessOut:
    check_as_of(body.opening.as_of, body.timezone)
    business = Business(**body.model_dump(exclude={"opening"}), created_by=who.user.id)
    who.db.add(business)
    who.db.flush()
    who.db.add(Membership(business_id=business.id, user_id=who.user.id, role="owner"))
    who.db.flush()
    who.db.add(OpeningBalance(business_id=business.id, created_by=who.user.id, **body.opening.model_dump()))
    who.db.flush()
    return show(Member(who.db, who.user, who.change, business, "owner"))


@router.get("/businesses/{business_id}")
def read_business(m: ViewerDep) -> BusinessOut:
    return show(m)


@router.patch("/businesses/{business_id}")
def edit_business(body: BusinessPatch, m: AdminDep) -> BusinessOut:
    m.because(body.reason)
    for k, v in body.model_dump(exclude={"reason"}, exclude_none=True).items():
        setattr(m.business, k, v)
    m.db.flush()
    return show(m)


@router.get("/businesses/{business_id}/opening-balances")
def list_opening(m: ViewerDep) -> list[OpeningOut]:
    rows = m.db.scalars(select(OpeningBalance).where(OpeningBalance.business_id == m.business.id).order_by(OpeningBalance.created_at.desc()).limit(100))
    return [OpeningOut.model_validate(r) for r in rows]


@router.post("/businesses/{business_id}/opening-balances", status_code=201)
def set_opening(body: OpeningIn, m: AdminDep) -> BusinessOut:
    check_as_of(body.as_of, m.business.timezone)
    if not body.reason:
        raise Problem(422, "reason_needed", "Say why the opening cash is changing. It goes in the audit log.")
    m.db.add(OpeningBalance(business_id=m.business.id, created_by=m.user.id, **body.model_dump()))
    m.db.flush()
    return show(m)


@router.get("/businesses/{business_id}/audit-log")
def audit_log(m: ViewerDep, before: int | None = None, limit: Annotated[int, Query(ge=1, le=1000)] = 50) -> AuditPage:
    q = select(AuditEvent).where(AuditEvent.business_id == m.business.id).order_by(AuditEvent.id.desc()).limit(limit + 1)
    rows = list(m.db.scalars(q.where(AuditEvent.id < before) if before else q))
    return AuditPage(events=[AuditOut.model_validate(r) for r in rows[:limit]], next_before=rows[limit - 1].id if len(rows) > limit else None)
