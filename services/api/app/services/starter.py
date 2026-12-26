"""The research every workspace starts with. Real findings with real links, read on the date in the file."""
import json
from datetime import date
from functools import lru_cache
from pathlib import Path
from typing import Any
from uuid import uuid4

from sqlalchemy import insert

from app.core.auth import Member
from app.models import Finding, Opening, Plan

FILE = Path(__file__).parents[1] / "starter.json"


@lru_cache
def starter() -> dict[str, Any]:
    data: dict[str, Any] = json.loads(FILE.read_text())
    return data


def plant(m: Member) -> None:
    data, here = starter(), {"workspace_id": m.workspace.id, "starter": True}
    read_on = date.fromisoformat(data["read_on"])
    ids = {o["key"]: uuid4() for o in data["openings"]}
    field = {o["key"]: o["field"] for o in data["openings"]}
    m.db.execute(insert(Opening), [{"id": ids[o["key"]], **here, **{k: v for k, v in o.items() if k != "key"}} for o in data["openings"]])
    m.db.execute(insert(Finding), [
        {"id": uuid4(), **here, "opening_id": ids[f["opening"]], "field": field[f["opening"]], "read_on": read_on, **{k: v for k, v in f.items() if k != "opening"}}
        for f in data["findings"]])
    plan = {k: v for k, v in data["plan"].items() if k != "opening"}
    m.db.execute(insert(Plan), [{"id": uuid4(), **here, "opening_id": ids[data["plan"]["opening"]], **plan}])
