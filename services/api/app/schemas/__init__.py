from datetime import date, datetime
from decimal import Decimal
from typing import Annotated, Any, Literal
from uuid import UUID
from zoneinfo import available_timezones

from pydantic import AfterValidator, BaseModel, BeforeValidator, ConfigDict, EmailStr, Field, PlainSerializer, StringConstraints

CENT = Decimal("0.01")


def _text_only(v: Any) -> Any:
    # A JSON number has already been through binary floating point somewhere.
    if isinstance(v, Decimal):
        return v
    if not isinstance(v, str) or not v.isascii() or len(v) > 20:
        raise ValueError('Send money as text, like "1250.00".')
    return v


def _zone(v: str) -> str:
    if v not in available_timezones():
        raise ValueError("Unknown time zone.")
    return v


Money = Annotated[
    Decimal, BeforeValidator(_text_only), Field(max_digits=14, decimal_places=2, allow_inf_nan=False),
    PlainSerializer(lambda v: f"{v.quantize(CENT):f}", return_type=str)]
NotNegative = Annotated[Money, Field(ge=0)]
Zone = Annotated[str, AfterValidator(_zone)]
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
Reason = Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)]
Industry = Literal["hvac", "plumbing", "electrical", "landscaping", "cleaning", "other"]
Province = Literal["AB", "BC", "MB", "NB", "NL", "NS", "NT", "NU", "ON", "PE", "QC", "SK", "YT"]
InviteRole = Literal["admin", "member", "viewer"]
AnyRole = Literal["owner", "admin", "member", "viewer"]


class In(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Out(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class OpeningIn(In):
    amount: Money
    as_of: date
    reason: Reason = ""


class OpeningOut(Out):
    id: UUID
    amount: Money
    as_of: date
    reason: str
    created_at: datetime


class BusinessIn(In):
    name: Name
    industry: Industry
    province: Province = "ON"
    timezone: Zone = "America/Toronto"
    fiscal_year_start_month: int = Field(1, ge=1, le=12)
    week_start_day: int = Field(1, ge=1, le=7, description="1 is Monday, 7 is Sunday")
    reserve_amount: NotNegative
    opening: OpeningIn


class BusinessPatch(In):
    name: Name | None = None
    industry: Industry | None = None
    province: Province | None = None
    timezone: Zone | None = None
    fiscal_year_start_month: int | None = Field(None, ge=1, le=12)
    week_start_day: int | None = Field(None, ge=1, le=7)
    reserve_amount: NotNegative | None = None
    reason: Reason = ""


class BusinessOut(Out):
    id: UUID
    name: str
    industry: str
    province: str
    currency: str
    timezone: str
    fiscal_year_start_month: int
    week_start_day: int
    reserve_amount: Money
    role: AnyRole
    today: date
    opening: OpeningOut
    over_reserve: Money


class BusinessRef(Out):
    id: UUID
    name: str
    role: AnyRole


class MeOut(Out):
    id: UUID
    email: str
    name: str
    businesses: list[BusinessRef]


class MemberOut(Out):
    user_id: UUID
    email: str
    name: str
    role: AnyRole
    you: bool


class RoleIn(In):
    role: AnyRole


class InviteIn(In):
    email: EmailStr
    role: InviteRole


class InviteOut(Out):
    id: UUID
    email: str
    role: str
    expires_at: datetime


class InviteCreated(InviteOut):
    link: str
    emailed: bool


class TokenIn(In):
    token: str = Field(min_length=20, max_length=100)


class InvitePreview(Out):
    business_name: str
    role: str
    inviter: str
    usable: bool
    email_matches: bool


class AuditOut(Out):
    id: int
    actor_id: UUID | None
    actor_name: str
    entity_type: str
    entity_id: str
    action: str
    field_name: str | None
    old_value: str | None
    new_value: str | None
    reason: str
    source: str
    created_at: datetime


class AuditPage(Out):
    events: list[AuditOut]
    next_before: int | None
