"""Runs the shared cases, whose answers were worked out by hand."""

import json
from datetime import date
from decimal import Decimal
from pathlib import Path
from typing import Any

import pytest

from app.forecast import Actual, Assumptions, Extra, Item, forecast

CASES = Path(__file__).parents[3] / "packages/forecast-cases/cases.json"


def dollars(cents: int) -> Decimal:
    return Decimal(cents).scaleb(-2)


def day(text: str) -> date:
    return date.fromisoformat(text)


@pytest.mark.parametrize("case", json.loads(CASES.read_text()), ids=lambda c: c["name"])
def test_shared_case(case: dict[str, Any]) -> None:
    assume = case["assume"]
    result = forecast(
        today=day(case["today"]),
        week_start=case["weekStart"],
        reserve=dollars(case["reserve"]),
        opening=dollars(case["opening"]["amount"]),
        opening_as_of=day(case["opening"]["asOf"]),
        actuals=[Actual(day(t["date"]), dollars(t["amount"]), t["excluded"]) for t in case["txns"]],
        items=[
            Item(
                i["id"],
                i["direction"],
                i["kind"],
                dollars(i["amount"]),
                day(i["date"]),
                i["status"],
                i["categoryId"],
                i["repeat"],
                day(i["until"]) if i["until"] else None,
                dollars(i["paid"]),
            )
            for i in case["items"]
        ],
        assume=Assumptions(
            assume["delayDays"],
            {k: Decimal(v) for k, v in assume["pct"].items()},
            [Extra(x["direction"], dollars(x["amount"]), day(x["date"]), x["repeat"]) for x in assume["extras"]],
        ),
    )
    assert [w.closing for w in result.weeks] == [dollars(c) for c in case["expect"]["closing"]]
    assert list(result.late) == case["expect"]["late"]
    for before, after in zip(result.weeks, result.weeks[1:], strict=False):
        assert after.opening == before.closing
