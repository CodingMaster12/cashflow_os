"""What the API accepts and returns. The site's types are generated from these."""
from datetime import date, datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import AfterValidator, BaseModel, ConfigDict, EmailStr, Field, StringConstraints, model_validator

Field3 = Literal["fin", "edu", "act"]
Stage = Literal["research", "identify", "evaluate", "strategize", "build", "optimize"]
Kind = Literal["price", "complaint", "demand", "rule", "rival", "against"]
Hours = Literal["under_2", "2_to_5", "over_5"]
Budget = Literal["nothing", "up_to_20", "up_to_100"]
Period = Literal["month", "year"]
RunState = Literal["queued", "working", "done", "failed", "cancelled"]
ItemState = Literal["reused", "done", "now", "next", "failed"]
Answer = Literal["yes", "later"]
InviteRole = Literal["admin", "member", "viewer"]
AnyRole = Literal["owner", "admin", "member", "viewer"]


def words(low: int, high: int) -> StringConstraints:
    return StringConstraints(strip_whitespace=True, min_length=low, max_length=high)


def _each_once(v: list[Field3]) -> list[Field3]:
    return sorted(set(v), key=["fin", "edu", "act"].index)


Name = Annotated[str, words(1, 120)]
Fields = Annotated[list[Field3], Field(min_length=1, max_length=3), AfterValidator(_each_once)]
Link = Annotated[str, StringConstraints(strip_whitespace=True, pattern=r'^https://[^\s<>"]+$', max_length=600)]
Point = Annotated[int, Field(ge=0, le=10)]
Weight = Annotated[int, Field(ge=0, le=100)]
Line = Annotated[str, words(1, 300)]


class In(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Out(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# People and workspaces

class BriefIn(In):
    fields: Fields
    hours: Hours
    budget: Budget
    knows: Annotated[str, words(0, 300)] = ""


class WorkspaceIn(In):
    name: Name
    brief: BriefIn


class WorkspacePatch(In):
    name: Name


class Weights(In):
    profit: Weight
    demand: Weight
    room: Weight
    ease: Weight
    paying: Weight

    @model_validator(mode="after")
    def something_counts(self) -> "Weights":
        if not any(self.model_dump().values()):
            raise ValueError("Give at least one of these some weight.")
        return self


class LimitsIn(In):
    weekly_search: bool
    build_alone: bool
    monthly_limit: int = Field(ge=0, le=500, description="Dollars. 0 means only work that costs nothing.")


class BriefOut(Out):
    fields: list[Field3]
    hours: Hours
    budget: Budget
    knows: str
    weights: Weights
    weekly_search: bool
    build_alone: bool
    monthly_limit: int
    chosen_opening: UUID | None


class WorkspaceRef(Out):
    id: UUID
    name: str
    role: AnyRole


class MeOut(Out):
    id: UUID
    email: str
    name: str
    workspaces: list[WorkspaceRef]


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


class UndoIn(In):
    change_id: UUID


# The six stages

class Scores(In):
    profit: Point
    demand: Point
    room: Point
    ease: Point
    paying: Point


class Why(In):
    profit: Line
    demand: Line
    room: Line
    ease: Line
    paying: Line


class OpeningOut(Out):
    id: UUID
    title: str
    field: Field3
    who: str
    today: str
    difference: str
    scores: Scores
    why: Why
    wrong: list[str]
    test: str
    place: int | None
    dropped: bool
    asked: int
    said_yes: int
    starter: bool


class OpeningPatch(In):
    dropped: bool | None = None
    asked: int | None = Field(None, ge=0, le=1000)
    said_yes: int | None = Field(None, ge=0, le=1000)


class FindingOut(Out):
    id: UUID
    opening_id: UUID | None
    field: Field3
    kind: Kind
    claim: str
    source: str
    url: str
    trust: int
    read_on: date
    wrong: bool


class FindingPatch(In):
    wrong: bool


class Feature(In):
    group: Literal["first", "later", "never"]
    name: Annotated[str, words(1, 80)]
    detail: Annotated[str, words(1, 200)]
    ready: bool = Field(False, description="True only if working code for it already exists")


class Channel(In):
    name: Annotated[str, words(1, 80)]
    detail: Annotated[str, words(1, 300)]
    cost: Annotated[str, words(1, 40)]
    strength: int = Field(ge=1, le=5)


class PlanIn(In):
    promise: Line
    customer: Annotated[str, words(1, 40)] = Field(description="What one customer is called, such as club")
    buyer: Annotated[str, words(1, 800)]
    price: int = Field(ge=1, le=5000, description="Whole US dollars")
    period: Period
    price_note: Annotated[str, words(0, 400)] = ""
    features: list[Feature] = Field(min_length=1, max_length=30)
    channels: list[Channel] = Field(min_length=1, max_length=10)
    hosting_cost: int = Field(0, ge=0, le=100_000, description="Dollars a year")
    ai_cost: int = Field(0, ge=0, le=100_000, description="Dollars a year")


class PlanOut(Out):
    opening_id: UUID
    promise: str
    customer: str
    buyer: str
    price: int
    period: Period
    price_note: str
    features: list[Feature]
    channels: list[Channel]
    hosting_cost: int
    ai_cost: int
    price_agreed_at: datetime | None
    preview_url: str | None
    live_agreed_at: datetime | None


class PriceIn(In):
    price: int = Field(ge=1, le=5000)
    agree: bool


class LiveIn(In):
    agree: bool
    preview_url: Link = Field(description="The preview the person looked at. If it has changed since, the yes is refused.")


class BuildItemOut(Out):
    opening_id: UUID
    kind: Literal["part", "check"]
    position: int
    title: str
    detail: str
    state: ItemState


class FixOut(Out):
    id: UUID
    opening_id: UUID
    title: str
    seen: str
    fix: str
    size: Literal["small", "medium", "large"]
    risk: Literal["low", "medium", "high"]
    answer: Answer | None
    done_at: datetime | None


class FixPatch(In):
    answer: Answer | None


class StepOut(Out):
    opening_id: UUID
    counted_on: date
    title: str
    people: int


class RunIn(In):
    stage: Stage
    opening_id: UUID | None = None
    note: Annotated[str, words(0, 500)] = ""


class RunOut(Out):
    id: UUID
    stage: Stage
    opening_id: UUID | None
    note: str
    state: RunState
    summary: str
    cost_cents: int
    created_at: datetime
    finished_at: datetime | None


class WorkspaceOut(Out):
    """Everything the pages share, apart from the findings themselves."""
    id: UUID
    name: str
    role: AnyRole
    brief: BriefOut | None
    openings: list[OpeningOut]
    plans: list[PlanOut]
    build: list[BuildItemOut]
    fixes: list[FixOut]
    steps: list[StepOut]
    runs: list[RunOut]
    findings: int
    against: int
    spent_cents: int
    helper_ready: bool | None = Field(description="Whether a helper key exists. Null for people who may not know.")


class HelperKeyIn(In):
    title: Annotated[str, words(1, 60)] = "Research helper"


class HelperKeyOut(Out):
    id: UUID
    title: str
    created_at: datetime
    last_used_at: datetime | None


class HelperKeyCreated(HelperKeyOut):
    key: str


# What the helper sends back. Nothing here can give a person's yes.

class FindingNew(In):
    field: Field3
    kind: Kind
    claim: Annotated[str, words(1, 400)]
    source: Annotated[str, words(1, 120)]
    url: Link
    trust: int = Field(ge=1, le=3, description="3 first-hand, 2 review site or press, 1 blog or seller")
    read_on: date
    opening_id: UUID | None = None


class OpeningNew(In):
    title: Annotated[str, words(1, 80)]
    field: Field3
    who: Annotated[str, words(1, 200)]
    today: Line
    difference: Annotated[str, words(1, 400)]
    scores: Scores
    why: Why
    wrong: list[Line] = Field(min_length=1, max_length=6, description="What would prove this wrong")
    test: Annotated[str, words(1, 400)] = Field(description="The cheapest test to run first")
    findings: list[FindingNew] = Field(min_length=2, max_length=20)


class Rescore(In):
    opening_id: UUID
    scores: Scores
    why: Why
    wrong: list[Line] = Field(min_length=1, max_length=6)


class BuildPart(In):
    title: Annotated[str, words(1, 120)]
    detail: Annotated[str, words(0, 300)] = ""
    state: ItemState


class BuildIn(In):
    parts: list[BuildPart] = Field(min_length=1, max_length=40)
    checks: list[BuildPart] = Field(max_length=20)
    preview_url: Link | None = None


class FixNew(In):
    title: Annotated[str, words(1, 120)]
    seen: Annotated[str, words(1, 400)]
    fix: Annotated[str, words(1, 400)]
    size: Literal["small", "medium", "large"]
    risk: Literal["low", "medium", "high"]


class StepNew(In):
    title: Annotated[str, words(1, 60)]
    people: int = Field(ge=0, le=10_000_000)


class Results(In):
    summary: Annotated[str, words(1, 1000)]
    failed: bool = False
    cost_cents: int = Field(0, ge=0, le=1_000_000, description="Real money spent on this run. 0 on your own Claude plan.")
    findings: list[FindingNew] = Field(default_factory=list, max_length=60)
    openings: list[OpeningNew] = Field(default_factory=list, max_length=9)
    scores: list[Rescore] = Field(default_factory=list, max_length=30)
    plan: PlanIn | None = None
    build: BuildIn | None = None
    fixes: list[FixNew] = Field(default_factory=list, max_length=20)
    fixed: list[UUID] = Field(default_factory=list, max_length=50, description="Agreed fixes that are now live")
    steps: list[StepNew] = Field(default_factory=list, max_length=20)


class Saved(Out):
    findings: int
    openings: int
    skipped: int = Field(description="Already known, so not saved twice")


class HelperWork(Out):
    run: RunOut | None
    why_nothing: str
    workspace: str
    brief: BriefOut
    openings: list[OpeningOut]
    findings: list[FindingOut]
    plan: PlanOut | None
    build: list[BuildItemOut]
    fixes: list[FixOut]
