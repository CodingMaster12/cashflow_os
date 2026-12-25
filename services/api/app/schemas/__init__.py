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
    PlainSerializer(lambda v: f"{v.quantize(CENT):f}", return_type=str, when_used="json")]
NotNegative = Annotated[Money, Field(ge=0)]
Zone = Annotated[str, AfterValidator(_zone)]
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
Reason = Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)]
Industry = Literal["hvac", "plumbing", "electrical", "landscaping", "cleaning", "other"]
Province = Literal["AB", "BC", "MB", "NB", "NL", "NS", "NT", "NU", "ON", "PE", "QC", "SK", "YT"]
InviteRole = Literal["admin", "member", "viewer"]
AnyRole = Literal["owner", "admin", "member", "viewer"]
Positive = Annotated[Money, Field(gt=0)]
Day = Annotated[date, Field(ge=date(1990, 1, 1), le=date(2100, 12, 31))]
Direction = Literal["in", "out"]
Repeat = Literal["none", "weekly", "biweekly", "monthly", "quarterly", "annual"]
Kind = Literal["invoice", "bill", "payroll", "tax", "rent", "loan", "income", "other"]
Status = Literal["draft", "expected", "confirmed", "paid", "cancelled"]
OpenStatus = Literal["draft", "expected", "confirmed", "cancelled"]
Confidence = Literal["high", "medium", "low"]
ScenarioType = Literal["cautious", "optimistic", "custom"]


def words(low: int, high: int) -> StringConstraints:
    return StringConstraints(strip_whitespace=True, min_length=low, max_length=high)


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
    change_id: UUID | None
    label: str


class AuditPage(Out):
    events: list[AuditOut]
    next_before: int | None


# Everything a forecast is built from.

class Changed(Out):
    """What one request did. Send change_id to /undo to put it back."""
    change_id: UUID


class CategoryIn(In):
    id: UUID
    name: Annotated[str, words(1, 60)]
    direction: Literal["in", "out", "both"]


class CategoryPatch(In):
    active: bool


class CategoryOut(Out):
    id: UUID
    name: str
    direction: str
    system_key: str | None
    active: bool
    rows: int


class RulePatch(In):
    enabled: bool


class RuleOut(Out):
    id: UUID
    contains: str
    category_id: UUID
    enabled: bool


class TransactionIn(In):
    id: UUID
    day: Day
    description: Annotated[str, words(1, 300)]
    amount: Money = Field(description="Money in is positive, money out is negative")
    category_id: UUID | None = None


class OverrideIn(In):
    category_id: UUID | None
    excluded: bool
    reason: Reason = ""
    rule: Annotated[str, words(3, 120)] | None = Field(None, description="Also file every matching row this way from now on")


class TransactionOut(Out):
    id: UUID
    batch_id: UUID | None
    source_row: int | None
    day: date
    description: str
    amount: Money
    reference: str
    category_id: UUID | None = Field(description="What the file or a rule gave this row. A correction never replaces it.")
    fixed_category_id: UUID | None
    excluded: bool
    fix_reason: str


class TransactionPage(Out):
    rows: list[TransactionOut]
    count: int
    net: Money


class ImportRow(In):
    row: int = Field(ge=1, le=1_000_000)
    day: Day
    description: Annotated[str, words(1, 300)]
    amount: Money
    reference: Annotated[str, words(0, 100)] = ""


class RejectedRow(In):
    row: int = Field(ge=1, le=1_000_000)
    reason: Annotated[str, words(1, 200)]
    cells: list[Annotated[str, StringConstraints(max_length=300)]] = Field(max_length=60)


class PreviewIn(In):
    rows: list[ImportRow] = Field(max_length=10_000)


class Duplicate(Out):
    row: int
    why: str


class ImportIn(PreviewIn):
    id: UUID
    filename: Annotated[str, words(1, 200)]
    header: list[Annotated[str, StringConstraints(max_length=300)]] = Field(max_length=60)
    keep: list[int] = Field(max_length=10_000, description="Likely duplicates someone looked at and wants anyway")
    rejected: list[RejectedRow] = Field(max_length=10_000)


class BatchOut(Out):
    id: UUID
    filename: str
    row_count: int
    accepted_count: int
    duplicate_count: int
    rejected_count: int
    created_at: datetime


class ImportDone(BatchOut):
    change_id: UUID


class BatchRows(Out):
    header: list[str]
    rejected: list[RejectedRow]


class ItemBody(In):
    title: Annotated[str, words(1, 120)]
    party: Annotated[str, words(0, 120)] = ""
    direction: Direction
    kind: Kind
    amount: Positive
    expected_on: Day
    due_on: Day | None = None
    issued_on: Day | None = None
    status: OpenStatus
    confidence: Confidence
    category_id: UUID
    repeat: Repeat = "none"
    repeat_until: Day | None = None


class ItemIn(ItemBody):
    id: UUID


class ItemPatch(In):
    title: Annotated[str, words(1, 120)] | None = None
    party: Annotated[str, words(0, 120)] | None = None
    direction: Direction | None = None
    kind: Kind | None = None
    amount: Positive | None = None
    expected_on: Day | None = None
    due_on: Day | None = None
    issued_on: Day | None = None
    status: OpenStatus | None = None
    confidence: Confidence | None = None
    category_id: UUID | None = None
    repeat: Repeat | None = None
    repeat_until: Day | None = None
    reason: Reason = ""


class PaymentIn(In):
    """Either a bank row that is already here, or a new one typed in by hand."""
    transaction_id: UUID
    amount: Positive | None = None
    day: Day | None = None


class PaymentOut(Out):
    transaction_id: UUID
    amount: Money
    day: date
    description: str
    typed_in: bool


class ItemOut(Out):
    id: UUID
    title: str
    party: str
    direction: Direction
    kind: Kind
    amount: Money
    expected_on: date
    due_on: date | None
    issued_on: date | None
    status: Status
    confidence: Confidence
    category_id: UUID
    repeat: Repeat
    repeat_until: date | None
    original_amount: Money
    original_on: date
    payments: list[PaymentOut]


class ScenarioExtra(In):
    id: UUID
    title: Annotated[str, words(1, 80)]
    direction: Direction
    amount: Positive
    day: Day
    repeat: Repeat = "none"


class AssumptionsIn(In):
    delay_days: int = Field(0, ge=-60, le=180)
    percents: dict[UUID, Annotated[int, Field(ge=-100, le=500)]] = Field(default_factory=dict, max_length=200)
    extras: list[ScenarioExtra] = Field(default_factory=list, max_length=30)
    reserve_amount: NotNegative | None = None


class ScenarioIn(AssumptionsIn):
    id: UUID
    name: Annotated[str, words(1, 60)]
    scenario_type: ScenarioType = "custom"


class ScenarioPatch(In):
    name: Annotated[str, words(1, 60)]


class LineOut(Out):
    source: str = Field(description="The id of the cash item, or of the scenario's own extra")
    day: date
    amount: Money
    confirmed: bool


class WeekOut(Out):
    number: int
    start: date
    opening: Money
    confirmed_in: Money
    expected_in: Money
    confirmed_out: Money
    expected_out: Money
    closing: Money
    lines: list[LineOut]


class ForecastOut(Out):
    cash: Money
    reserve: Money
    weeks: list[WeekOut]
    late: list[UUID]


class SnapshotIn(In):
    id: UUID


class SnapshotOut(Out):
    id: UUID
    version: int
    as_of: date
    low_amount: Money
    low_week: int
    end_amount: Money
    weeks_below: int


class ScenarioOut(Out):
    id: UUID
    name: str
    scenario_type: ScenarioType
    delay_days: int
    percents: dict[UUID, int]
    extras: list[ScenarioExtra]
    reserve_amount: Money | None
    snapshots: list[SnapshotOut]
    forecast: ForecastOut


class NoteIn(In):
    id: UUID
    body: Annotated[str, words(1, 1000)]


class NoteOut(Out):
    id: UUID
    body: str
    created_at: datetime


class BookOut(Out):
    """Everything the app's screens need except the bank rows, which are read a page at a time."""
    today: date
    categories: list[CategoryOut]
    rules: list[RuleOut]
    items: list[ItemOut]
    scenarios: list[ScenarioOut]
    batches: list[BatchOut]
    notes: list[NoteOut]
    forecast: ForecastOut
    last_bank_day: date | None
    uncategorised: int


class UndoIn(In):
    change_id: UUID
