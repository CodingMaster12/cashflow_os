import hashlib
import secrets
from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

from fastapi import APIRouter
from sqlalchemy import func, insert, select, text
from sqlalchemy.orm import Session

from app.adapters.mail import send_invite
from app.core.auth import AdminDep, CallerDep, Member, ViewerDep
from app.core.config import settings
from app.core.errors import Problem, forbidden, not_found
from app.models import Business, Invite, Membership, User
from app.schemas import BusinessRef, InviteCreated, InviteIn, InviteOut, InvitePreview, MemberOut, RoleIn, TokenIn

router = APIRouter()


def digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def team(m: Member) -> list[MemberOut]:
    rows = m.db.execute(
        select(User.id, User.email, User.name, Membership.role).join(Membership, Membership.user_id == User.id)
        .where(Membership.business_id == m.business.id).order_by(Membership.created_at, User.id)).all()
    return [MemberOut(user_id=r.id, email=r.email, name=r.name, role=r.role, you=r.id == m.user.id) for r in rows]


def find(db: Session, business_id: UUID, user_id: UUID) -> Membership:
    row = db.get(Membership, (business_id, user_id))
    if row is None:
        raise not_found()
    return row


@router.get("/businesses/{business_id}/members")
def list_members(m: ViewerDep) -> list[MemberOut]:
    return team(m)


@router.patch("/businesses/{business_id}/members/{user_id}")
def change_role(user_id: UUID, body: RoleIn, m: AdminDep) -> list[MemberOut]:
    row = find(m.db, m.business.id, user_id)
    if m.role != "owner" and {row.role, body.role} & {"owner", "admin"}:
        raise forbidden("Only an owner can change owners and admins.")
    row.role = body.role
    m.db.flush()
    return team(m)


@router.delete("/businesses/{business_id}/members/{user_id}", status_code=204)
def remove_member(user_id: UUID, m: ViewerDep) -> None:
    row = find(m.db, m.business.id, user_id)
    if user_id != m.user.id:
        m.needs("admin")
        if m.role != "owner" and row.role in ("owner", "admin"):
            raise forbidden("Only an owner can remove owners and admins.")
    m.db.delete(row)
    m.db.flush()


@router.get("/businesses/{business_id}/invites")
def list_invites(m: AdminDep) -> list[InviteOut]:
    rows = m.db.scalars(
        select(Invite).where(Invite.business_id == m.business.id, Invite.accepted_at.is_(None), Invite.revoked_at.is_(None), Invite.expires_at > func.now())
        .order_by(Invite.created_at.desc()))
    return [InviteOut.model_validate(r) for r in rows]


@router.post("/businesses/{business_id}/invites", status_code=201)
def invite(body: InviteIn, m: AdminDep) -> InviteCreated:
    if body.role == "admin" and m.role != "owner":
        raise forbidden("Only an owner can invite an admin.")
    email = body.email.lower()
    if any(p.email.lower() == email for p in team(m)):
        raise Problem(409, "already_member", "That person is already on the team.")
    open_invites = m.db.scalars(select(Invite).where(Invite.business_id == m.business.id, Invite.accepted_at.is_(None), Invite.revoked_at.is_(None))).all()
    if len([i for i in open_invites if i.expires_at > datetime.now(UTC)]) >= 50:
        raise Problem(429, "too_many_invites", "Cancel some open invites before sending more.")
    for old in open_invites:
        if old.email == email:
            old.revoked_at = datetime.now(UTC)
    token = secrets.token_urlsafe(32)
    expires = datetime.now(UTC) + timedelta(days=7)
    new_id = uuid4()
    # Names only the columns this role may write; whether it was accepted is the database's to say.
    m.db.execute(insert(Invite).values(id=new_id, business_id=m.business.id, email=email, role=body.role, token_hash=digest(token), invited_by=m.user.id, expires_at=expires))
    link = f"{settings().site_url.rstrip('/')}/invite/{token}"
    out = InviteCreated(id=new_id, email=email, role=body.role, expires_at=expires, link=link, emailed=False)
    m.db.commit()  # Save first, so nobody is ever emailed a link that does not exist.
    out.emailed = send_invite(email, m.business.name, m.user.name or m.user.email, link)
    return out


@router.delete("/businesses/{business_id}/invites/{invite_id}", status_code=204)
def cancel_invite(invite_id: UUID, m: AdminDep) -> None:
    row = m.db.scalars(select(Invite).where(Invite.id == invite_id, Invite.business_id == m.business.id)).one_or_none()
    if row is None:
        raise not_found()
    if row.accepted_at is None and row.revoked_at is None:
        row.revoked_at = datetime.now(UTC)
        m.db.flush()


# The secret travels in the body, not the address, so it never lands in a log.
@router.post("/invites/lookup")
def look_up_invite(body: TokenIn, who: CallerDep) -> InvitePreview:
    row = who.db.execute(text("select * from app.find_invite(:h)"), {"h": digest(body.token)}).mappings().one_or_none()
    if row is None:
        raise Problem(410, "invite_unusable", "This invite has expired, was cancelled or has already been used.")
    return InvitePreview(**row)


@router.post("/invites/accept")
def accept_invite(body: TokenIn, who: CallerDep) -> BusinessRef:
    business_id = who.db.scalar(text("select app.accept_invite(:h)"), {"h": digest(body.token)})
    row = who.db.execute(
        select(Business.id, Business.name, Membership.role).join(Membership, Membership.business_id == Business.id)
        .where(Business.id == business_id, Membership.user_id == who.user.id)).one()
    return BusinessRef(id=row.id, name=row.name, role=row.role)
