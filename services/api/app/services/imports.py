"""Spots rows that are probably here already."""
import hashlib
import re
from collections.abc import Sequence
from datetime import date, timedelta
from decimal import Decimal

from sqlalchemy import select

from app.core.auth import Member
from app.models import Transaction
from app.schemas import Duplicate, ImportRow

NEAR = timedelta(days=5)


def fingerprint(day: date, description: str, amount: Decimal, reference: str) -> str:
    said = re.sub(r"[^a-z0-9]+", " ", description.lower()).strip()
    return hashlib.sha256(f"{day}|{said}|{amount:.2f}|{reference.strip().lower()}".encode()).hexdigest()[:32]


def find_duplicates(m: Member, rows: Sequence[ImportRow]) -> list[Duplicate]:
    """The same row again, or the bank's copy of a payment someone already typed in by hand."""
    if not rows:
        return []
    first, last = min(r.day for r in rows), max(r.day for r in rows)
    saved = m.db.execute(
        select(Transaction.fingerprint, Transaction.batch_id, Transaction.day, Transaction.description, Transaction.amount)
        .where(Transaction.business_id == m.business.id, Transaction.day.between(first - NEAR, last + NEAR)).order_by(Transaction.day)).all()
    seen, by_hand = {t.fingerprint for t in saved}, [t for t in saved if t.batch_id is None]
    out: list[Duplicate] = []
    for r in rows:
        mark = fingerprint(r.day, r.description, r.amount, r.reference)
        if mark in seen:
            out.append(Duplicate(row=r.row, why="Looks like a duplicate."))
        # Each typed-in payment can explain one bank row, so a second equal one still comes in.
        elif twin := next((t for t in by_hand if t.amount == r.amount and abs(t.day - r.day) <= NEAR), None):
            by_hand.remove(twin)
            out.append(Duplicate(row=r.row, why=f"You added “{twin.description}” by hand for the same amount."))
        seen.add(mark)
    return out
