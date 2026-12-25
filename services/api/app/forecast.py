"""The 13-week cash forecast.

Pure functions over exact decimals: no database, clock or network. The browser demo has its own
copy in TypeScript, and both must pass packages/forecast-cases/cases.json.
"""

from calendar import monthrange
from collections.abc import Iterator, Mapping, Sequence
from dataclasses import dataclass, field
from datetime import date, timedelta
from decimal import ROUND_HALF_UP, Decimal
from typing import Literal

WEEKS = 13
CENT = Decimal("0.01")
ZERO = Decimal("0.00")
Direction = Literal["in", "out"]
Repeat = Literal["none", "weekly", "biweekly", "monthly", "quarterly", "annual"]
Status = Literal["draft", "expected", "confirmed", "paid", "cancelled"]
MONTHS = {"monthly": 1, "quarterly": 3, "annual": 12}


@dataclass(frozen=True)
class Actual:
    """A bank row. Money in is positive, money out is negative."""

    day: date
    amount: Decimal
    excluded: bool = False


@dataclass(frozen=True)
class Item:
    id: str
    direction: Direction
    kind: str
    amount: Decimal
    day: date
    status: Status
    category: str
    repeat: Repeat = "none"
    until: date | None = None
    paid: Decimal = ZERO


@dataclass(frozen=True)
class Extra:
    direction: Direction
    amount: Decimal
    day: date
    repeat: Repeat = "none"
    id: str = "scenario"


@dataclass(frozen=True)
class Assumptions:
    """What a scenario changes. The defaults change nothing."""

    delay_days: int = 0
    percent: Mapping[str, Decimal] = field(default_factory=dict)
    extras: Sequence[Extra] = ()
    reserve: Decimal | None = None


@dataclass(frozen=True)
class Line:
    source: str
    day: date
    amount: Decimal
    confirmed: bool


@dataclass(frozen=True)
class Week:
    number: int
    start: date
    opening: Decimal
    confirmed_in: Decimal
    expected_in: Decimal
    confirmed_out: Decimal
    expected_out: Decimal
    closing: Decimal
    lines: tuple[Line, ...]


@dataclass(frozen=True)
class Forecast:
    cash: Decimal
    reserve: Decimal
    weeks: tuple[Week, ...]
    late: tuple[str, ...]
    """Open one-off items whose date has passed. They are reported, never counted."""

    @property
    def low(self) -> Week:
        return min(self.weeks, key=lambda w: w.closing)


def week_of(day: date, week_start: int) -> date:
    """The first day of this day's week. week_start is ISO: 1 is Monday, 7 is Sunday."""
    return day - timedelta(days=(day.isoweekday() - week_start) % 7)


def _nth(start: date, repeat: Repeat, n: int) -> date:
    """Always counted from the first date, so a bill on the 31st never drifts to the 28th."""
    if repeat in ("weekly", "biweekly"):
        return start + timedelta(days=n * (7 if repeat == "weekly" else 14))
    months = start.month - 1 + n * MONTHS[repeat]
    year, month = start.year + months // 12, months % 12 + 1
    return date(year, month, min(start.day, monthrange(year, month)[1]))


def occurrences(start: date, repeat: Repeat, until: date | None, first: date, last: date) -> Iterator[date]:
    if repeat == "none":
        if first <= start <= last:
            yield start
        return
    stop, n = min(until or last, last), 0
    while (day := _nth(start, repeat, n)) <= stop:
        if day >= first:
            yield day
        n += 1


def scale(amount: Decimal, percent: Decimal) -> Decimal:
    """Half a cent rounds away from zero, once, on the finished line."""
    return (amount * (100 + percent) / 100).quantize(CENT, ROUND_HALF_UP)


def forecast(
    *,
    today: date,
    week_start: int,
    reserve: Decimal,
    opening: Decimal,
    opening_as_of: date,
    actuals: Sequence[Actual],
    items: Sequence[Item],
    assume: Assumptions | None = None,
) -> Forecast:
    assume = assume or Assumptions()
    start = week_of(today, week_start)
    end = start + timedelta(days=WEEKS * 7 - 1)
    lines: list[Line] = []
    late: list[str] = []

    def add(line: Line) -> None:
        if line.amount and today <= line.day <= end:
            lines.append(line)

    for item in items:
        if item.status not in ("expected", "confirmed"):
            continue
        if item.repeat == "none" and item.day < today:
            late.append(item.id)
            continue
        delay = timedelta(days=assume.delay_days if item.kind == "invoice" else 0)
        left = item.amount - item.paid
        amount = scale(left if item.direction == "in" else -left, assume.percent.get(item.category, ZERO))
        # Looks back by the delay, so a payment pushed into the window is not lost.
        first, last = today - max(delay, timedelta()), end - min(delay, timedelta())
        for day in occurrences(item.day, item.repeat, item.until, first, last):
            add(Line(item.id, max(today, day + delay), amount, item.status == "confirmed"))
    for extra in assume.extras:
        signed = extra.amount if extra.direction == "in" else -extra.amount
        for day in occurrences(extra.day, extra.repeat, None, today, end):
            add(Line(extra.id, day, signed, False))
    lines.sort(key=lambda line: (line.day, -abs(line.amount)))

    cash = opening + sum((a.amount for a in actuals if opening_as_of < a.day <= today and not a.excluded), ZERO)
    weeks: list[Week] = []
    running = cash
    for n in range(WEEKS):
        first = start + timedelta(days=n * 7)
        mine = tuple(line for line in lines if first <= line.day < first + timedelta(days=7))

        def total(money_in: bool, confirmed: bool, of: tuple[Line, ...] = mine) -> Decimal:
            return sum(
                (abs(x.amount) for x in of if (x.amount > 0, x.confirmed) == (money_in, confirmed)),
                ZERO,
            )

        sure_in, maybe_in = total(True, True), total(True, False)
        sure_out, maybe_out = total(False, True), total(False, False)
        closing = running + sure_in + maybe_in - sure_out - maybe_out
        weeks.append(Week(n + 1, first, running, sure_in, maybe_in, sure_out, maybe_out, closing, mine))
        running = closing
    return Forecast(cash, reserve if assume.reserve is None else assume.reserve, tuple(weeks), tuple(late))
