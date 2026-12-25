"""Reads one business's records and works out its forecast."""
from collections.abc import Sequence
from datetime import date
from decimal import Decimal
from uuid import UUID

from sqlalchemy import case, func, select

from app.api.businesses import today_in
from app.core.auth import Member
from app.forecast import ZERO, Assumptions, Extra, Forecast, Item, forecast
from app.models import CashItem, CashItemPayment, Category, CategoryRule, ForecastSnapshot, ImportBatch, OpeningBalance, ReviewNote, Scenario, Transaction, TransactionOverride
from app.schemas import BatchOut, BookOut, CategoryOut, ForecastOut, ItemOut, NoteOut, PaymentOut, RuleOut, ScenarioOut, SnapshotOut

T, Fix = Transaction, TransactionOverride
FILED = func.coalesce(Fix.category_id, T.category_id)
COUNTS = func.coalesce(Fix.excluded, False).is_(False)


class Books:
    """The base records, read once, then any number of forecasts from them."""

    def __init__(self, m: Member) -> None:
        self.m, self.today = m, today_in(m.business.timezone)
        biz = m.business.id
        paid = m.db.execute(
            select(CashItemPayment.cash_item_id, CashItemPayment.transaction_id, CashItemPayment.amount, CashItemPayment.typed_in, T.day, T.description)
            .join(T, T.id == CashItemPayment.transaction_id).where(CashItemPayment.business_id == biz).order_by(T.day))
        self.payments: dict[UUID, list[PaymentOut]] = {}
        for p in paid:
            self.payments.setdefault(p.cash_item_id, []).append(PaymentOut.model_validate(p))
        closed = CashItem.status.in_(("paid", "cancelled"))
        items = m.db.scalars(select(CashItem).where(CashItem.business_id == biz, ~closed).order_by(CashItem.expected_on, CashItem.id)).all()
        done = m.db.scalars(select(CashItem).where(CashItem.business_id == biz, closed).order_by(CashItem.updated_at.desc()).limit(200)).all()
        self.items: Sequence[CashItem] = [*items, *done]
        self.cash = self._cash()

    def _cash(self) -> Decimal:
        """The balance someone typed in, plus every bank row dated after it. Added up by the database, to the cent."""
        opening = self.m.db.scalars(select(OpeningBalance).where(OpeningBalance.business_id == self.m.business.id).order_by(OpeningBalance.created_at.desc()).limit(1)).one()
        moved = self.m.db.scalar(
            select(func.sum(T.amount)).outerjoin(Fix, Fix.transaction_id == T.id)
            .where(T.business_id == self.m.business.id, T.day > opening.as_of, T.day <= self.today, COUNTS))
        return opening.amount + (moved or ZERO)

    def paid(self, item: CashItem) -> Decimal:
        return sum((p.amount for p in self.payments.get(item.id, [])), ZERO)

    def forecast(self, scenario: Scenario | None = None) -> Forecast:
        assume = None
        if scenario:
            assume = Assumptions(
                scenario.delay_days, {k: Decimal(v) for k, v in scenario.percents.items()},
                [Extra(x["direction"], Decimal(x["amount"]), date.fromisoformat(x["day"]), x["repeat"], x["id"]) for x in scenario.extras], scenario.reserve_amount)
        return forecast(
            today=self.today, week_start=self.m.business.week_start_day, reserve=self.m.business.reserve_amount, opening=self.cash, opening_as_of=self.today,
            actuals=(), assume=assume,
            items=[
                Item(str(i.id), i.direction, i.kind, i.amount, i.expected_on, i.status, str(i.category_id), i.repeat, i.repeat_until, self.paid(i))  # type: ignore[arg-type]
                for i in self.items])


def read_book(m: Member) -> BookOut:
    books, biz, db = Books(m), m.business.id, m.db
    filed = select(FILED, func.count()).select_from(T).outerjoin(Fix, Fix.transaction_id == T.id).where(T.business_id == biz).group_by(FILED)
    rows = {category: count for category, count in db.execute(filed)}
    last, bare = db.execute(
        select(func.max(case((T.batch_id.is_not(None), T.day))), func.count().filter(FILED.is_(None), COUNTS))
        .select_from(T).outerjoin(Fix, Fix.transaction_id == T.id).where(T.business_id == biz)).one()
    snaps: dict[UUID, list[SnapshotOut]] = {}
    for s in db.scalars(select(ForecastSnapshot).where(ForecastSnapshot.business_id == biz).order_by(ForecastSnapshot.version.desc())):
        snaps.setdefault(s.scenario_id, []).append(SnapshotOut.model_validate(s))
    scenarios = db.scalars(select(Scenario).where(Scenario.business_id == biz, Scenario.removed_at.is_(None)).order_by(Scenario.created_at, Scenario.id))
    return BookOut(
        today=books.today, last_bank_day=last, uncategorised=bare, forecast=ForecastOut.model_validate(books.forecast()),
        categories=[
            CategoryOut(id=c.id, name=c.name, direction=c.direction, system_key=c.system_key, active=c.active, rows=rows.get(c.id, 0))
            for c in db.scalars(select(Category).where(Category.business_id == biz).order_by(Category.created_at, Category.id))],
        rules=[RuleOut.model_validate(r) for r in db.scalars(select(CategoryRule).where(CategoryRule.business_id == biz).order_by(CategoryRule.created_at.desc()))],
        items=[
            ItemOut.model_validate({**{k: getattr(i, k) for k in ItemOut.model_fields if k != "payments"}, "payments": books.payments.get(i.id, [])})
            for i in books.items],
        scenarios=[
            ScenarioOut(
                id=s.id, name=s.name, scenario_type=s.scenario_type, delay_days=s.delay_days, percents=s.percents, extras=s.extras,  # type: ignore[arg-type]
                reserve_amount=s.reserve_amount, snapshots=snaps.get(s.id, []), forecast=ForecastOut.model_validate(books.forecast(s))) for s in scenarios],
        batches=[BatchOut.model_validate(b) for b in db.scalars(select(ImportBatch).where(ImportBatch.business_id == biz).order_by(ImportBatch.created_at.desc()).limit(100))],
        notes=[NoteOut.model_validate(n) for n in db.scalars(select(ReviewNote).where(ReviewNote.business_id == biz).order_by(ReviewNote.created_at.desc()).limit(100))])
