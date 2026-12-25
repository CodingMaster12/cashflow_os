"""Bank rows and their corrections, imports, and the cash items a forecast is built from."""
from collections.abc import Sequence
from datetime import date
from itertools import batched
from typing import Annotated, Any, Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, Query
from sqlalchemy import Select, func, insert, or_, select, text
from sqlalchemy.dialects.postgresql import insert as upsert

from app.api.book import check_categories, make_room, own
from app.api.businesses import today_in
from app.core.auth import EditorDep, Member, ViewerDep
from app.core.errors import Problem
from app.models import CashItem, CashItemPayment, CategoryRule, ImportBatch, Transaction, TransactionOverride
from app.schemas import (
    BatchRows,
    Changed,
    Duplicate,
    ImportDone,
    ImportIn,
    ItemIn,
    ItemPatch,
    OverrideIn,
    PaymentIn,
    PreviewIn,
    TransactionIn,
    TransactionOut,
    TransactionPage,
)
from app.services.book import COUNTS, FILED
from app.services.imports import find_duplicates, fingerprint

router = APIRouter(prefix="/businesses/{business_id}")
T, Fix = Transaction, TransactionOverride
MOST_ROWS = 50_000


def rows_of(m: Member) -> Select[*tuple[Any, ...]]:
    return select(
        T.id, T.batch_id, T.source_row, T.day, T.description, T.amount, T.reference, T.category_id, Fix.category_id.label("fixed_category_id"),
        func.coalesce(Fix.excluded, False).label("excluded"), func.coalesce(Fix.reason, "").label("fix_reason"),
    ).select_from(T).outerjoin(Fix, Fix.transaction_id == T.id).where(T.business_id == m.business.id)


@router.get("/transactions")
def list_transactions(
    m: ViewerDep, q: Annotated[str, Query(max_length=100)] = "", show: Literal["all", "none", "imported", "manual", "excluded"] = "all",
    category_id: UUID | None = None, direction: Literal["in", "out"] | None = None, since: date | None = None, until: date | None = None,
    offset: Annotated[int, Query(ge=0, le=MOST_ROWS)] = 0, limit: Annotated[int, Query(ge=1, le=2000)] = 50,
) -> TransactionPage:
    found = rows_of(m)
    if q.strip():
        found = found.where(or_(T.description.icontains(q.strip(), autoescape=True), T.reference.icontains(q.strip(), autoescape=True)))
    if category_id:
        found = found.where(FILED == category_id)
    if direction:
        found = found.where(T.amount > 0 if direction == "in" else T.amount < 0)
    if since:
        found = found.where(T.day >= since)
    if until:
        found = found.where(T.day <= until)
    if show == "none":
        found = found.where(FILED.is_(None), COUNTS)
    elif show == "excluded":
        found = found.where(~COUNTS)
    elif show != "all":
        found = found.where(T.batch_id.is_not(None) if show == "imported" else T.batch_id.is_(None))
    every = found.subquery()
    count, net = m.db.execute(select(func.count(), func.coalesce(func.sum(every.c.amount).filter(~every.c.excluded), 0)).select_from(every)).one()
    page = m.db.execute(found.order_by(T.day.desc(), T.source_row.desc().nulls_last(), T.id).offset(offset).limit(limit))
    return TransactionPage(rows=[TransactionOut.model_validate(r) for r in page], count=count, net=net)


@router.post("/transactions", status_code=201)
def add_transaction(body: TransactionIn, m: EditorDep) -> Changed:
    make_room(m, T, MOST_ROWS)
    if not body.amount:
        raise Problem(422, "zero", "Enter an amount other than zero.")
    if body.day > today_in(m.business.timezone):
        raise Problem(422, "future_date", "Pick today or an earlier date.")
    check_categories(m, {body.category_id} if body.category_id else set())
    m.db.execute(insert(T).values(business_id=m.business.id, fingerprint=fingerprint(body.day, body.description, body.amount, ""), **body.model_dump()))
    return Changed(change_id=m.change)


@router.put("/transactions/{transaction_id}/override")
def correct(transaction_id: UUID, body: OverrideIn, m: EditorDep) -> Changed:
    """A correction sits on top of the bank row. The row itself never changes."""
    row, words = own(m, T, transaction_id), body.rule and body.rule.upper()
    if body.excluded and not body.reason:
        raise Problem(422, "reason_needed", "Say why it should not count. It goes in the audit log.")
    if words and not body.category_id:
        raise Problem(422, "no_category", "Pick a category for the rule.")
    check_categories(m, {body.category_id} if body.category_id else set())
    m.because(body.reason)
    category = body.category_id if body.category_id != row.category_id else None
    if category or body.excluded:
        _override(m, [row.id], category, body.excluded, body.reason)
    else:
        _reset(m, row.id)
    if words and body.category_id:
        make_room(m, CategoryRule, 500)
        rule = upsert(CategoryRule).values(id=uuid4(), business_id=m.business.id, contains=words, category_id=body.category_id)
        m.db.execute(rule.on_conflict_do_update(index_elements=["business_id", "contains"], set_={"category_id": body.category_id, "enabled": True}))
        bare = m.db.scalars(
            select(T.id).outerjoin(Fix, Fix.transaction_id == T.id)
            .where(T.business_id == m.business.id, T.id != row.id, FILED.is_(None), COUNTS, func.upper(T.description).contains(words, autoescape=True))).all()
        if bare:
            _override(m, bare, body.category_id, False, "")
    return Changed(change_id=m.change)


def _override(m: Member, ids: Sequence[UUID], category: UUID | None, excluded: bool, reason: str) -> None:
    for some in batched(ids, 5000, strict=False):
        new = upsert(Fix).values([{"transaction_id": i, "business_id": m.business.id, "category_id": category, "excluded": excluded, "reason": reason} for i in some])
        m.db.execute(new.on_conflict_do_update(index_elements=["transaction_id"], set_={k: new.excluded[k] for k in ("category_id", "excluded", "reason")}))


def _reset(m: Member, transaction_id: UUID) -> None:
    found = m.db.get(Fix, transaction_id)
    if found:
        m.db.delete(found)
        m.db.flush()


@router.delete("/transactions/{transaction_id}/override")
def reset(transaction_id: UUID, m: EditorDep) -> Changed:
    _reset(m, own(m, T, transaction_id).id)
    return Changed(change_id=m.change)


@router.post("/imports/preview")
def preview_import(body: PreviewIn, m: EditorDep) -> list[Duplicate]:
    return find_duplicates(m, body.rows)


@router.post("/imports", status_code=201)
def confirm_import(body: ImportIn, m: EditorDep) -> ImportDone:
    """All of it is saved or none of it is. Duplicates are looked for again here, in case someone else just imported the same file."""
    if len({r.row for r in body.rows}) != len(body.rows) or not all(r.amount for r in body.rows):
        raise Problem(422, "bad_rows", "Some rows repeat or have no amount. Choose the file again.")
    m.db.execute(text("select pg_advisory_xact_lock(hashtextextended(:b, 1))"), {"b": str(m.business.id)})
    make_room(m, ImportBatch, 2000)
    repeats = {d.row for d in find_duplicates(m, body.rows)} - set(body.keep)
    going = [r for r in body.rows if r.row not in repeats]
    if not going:
        raise Problem(409, "nothing_new", "Every row in this file is already here, so nothing was imported.")
    make_room(m, T, MOST_ROWS, len(going))
    rules = m.db.execute(
        select(CategoryRule.contains, CategoryRule.category_id).where(CategoryRule.business_id == m.business.id, CategoryRule.enabled)
        .order_by(CategoryRule.created_at.desc())).all()
    m.db.execute(insert(ImportBatch).values(
        id=body.id, business_id=m.business.id, filename=body.filename, row_count=len(body.rows) + len(body.rejected),
        accepted_count=len(going), duplicate_count=len(repeats),
        rejected_count=len(body.rejected), header=body.header, rejected=[r.model_dump() for r in body.rejected[:1000]]))
    m.db.execute(insert(T), [{
        "id": uuid4(), "business_id": m.business.id, "batch_id": body.id, "source_row": r.row, "day": r.day, "description": r.description, "amount": r.amount,
        "reference": r.reference, "fingerprint": fingerprint(r.day, r.description, r.amount, r.reference),
        "category_id": next((x.category_id for x in rules if x.contains in r.description.upper()), None)} for r in going])
    made = own(m, ImportBatch, body.id)
    return ImportDone(change_id=m.change, **{k: getattr(made, k) for k in ImportDone.model_fields if k != "change_id"})


@router.get("/imports/{batch_id}/rejected")
def rejected_rows(batch_id: UUID, m: ViewerDep) -> BatchRows:
    return BatchRows.model_validate(own(m, ImportBatch, batch_id))


@router.delete("/imports/{batch_id}")
def remove_import(batch_id: UUID, m: EditorDep) -> Changed:
    """Takes a whole file back out, with any corrections made to its rows."""
    batch = own(m, ImportBatch, batch_id)
    if m.db.scalar(select(CashItemPayment.transaction_id).join(T, T.id == CashItemPayment.transaction_id).where(T.batch_id == batch.id).limit(1)):
        raise Problem(409, "in_use", "A row in this file is matched to a payment. Take that payment back first, under Cash items.")
    m.db.delete(batch)
    m.db.flush()
    return Changed(change_id=m.change)


@router.post("/cash-items", status_code=201)
def add_item(body: ItemIn, m: EditorDep) -> Changed:
    make_room(m, CashItem, 5000)
    check_item(m, body.model_dump())
    m.db.execute(insert(CashItem).values(business_id=m.business.id, original_amount=body.amount, original_on=body.expected_on, **body.model_dump()))
    return Changed(change_id=m.change)


def check_item(m: Member, item: dict[str, Any]) -> None:
    if item["repeat"] == "none" and item["repeat_until"]:
        raise Problem(422, "repeat", "Something that does not repeat has no end date.")
    if item["repeat"] != "none" and (not item["repeat_until"] or item["repeat_until"] < item["expected_on"]):
        raise Problem(422, "repeat", "Pick when it stops, on or after the first date.")
    check_categories(m, {item["category_id"]})


@router.patch("/cash-items/{item_id}")
def edit_item(item_id: UUID, body: ItemPatch, m: EditorDep) -> Changed:
    row = own(m, CashItem, item_id, lock=True)
    given = body.model_dump(exclude_unset=True, exclude={"reason"})
    if any(v is None for k, v in given.items() if k not in ("due_on", "issued_on", "repeat_until")):
        raise Problem(422, "empty", "Check the highlighted fields.")
    if given.get("amount", row.amount) != row.amount and not body.reason:
        raise Problem(422, "reason_needed", "Say why the amount changed. It goes in the audit log.")
    paid = paid_on(m, row.id)
    now = {k: given.get(k, getattr(row, k)) for k in ItemPatch.model_fields if k != "reason"}
    if paid and (now["direction"] != row.direction or now["repeat"] != "none"):
        raise Problem(409, "has_payments", "It has payments recorded, so its direction and repeat are fixed.")
    if now["amount"] < paid:
        raise Problem(422, "under_paid", "More than that is already paid.")
    check_item(m, now)
    if row.status == "paid" and given.get("status", "paid") == "paid" and now["amount"] > paid:
        now["status"] = "confirmed"  # A bigger amount means there is something left to pay again.
    if paid and paid == now["amount"]:
        now["status"] = "paid"
    m.because(body.reason)
    for k, v in now.items():
        setattr(row, k, v)
    m.db.flush()
    return Changed(change_id=m.change)


def paid_on(m: Member, item_id: UUID) -> Any:
    return m.db.scalar(select(func.coalesce(func.sum(CashItemPayment.amount), 0)).where(CashItemPayment.cash_item_id == item_id))


@router.get("/cash-items/{item_id}/matches")
def find_matches(item_id: UUID, m: ViewerDep) -> list[TransactionOut]:
    """Bank rows that could be this item's payment, closest amount first."""
    item = own(m, CashItem, item_id)
    left, size = item.amount - paid_on(m, item.id), func.abs(T.amount)
    found = rows_of(m).where(
        T.amount > 0 if item.direction == "in" else T.amount < 0, size <= left, COUNTS,
        ~select(CashItemPayment.transaction_id).where(CashItemPayment.transaction_id == T.id).exists())
    return [TransactionOut.model_validate(r) for r in m.db.execute(found.order_by(func.abs(size - left), T.day.desc(), T.id).limit(12))]


@router.post("/cash-items/{item_id}/payments", status_code=201)
def pay(item_id: UUID, body: PaymentIn, m: EditorDep) -> Changed:
    """Links an item to the bank row that settled it, so the same money is never counted twice."""
    item = own(m, CashItem, item_id, lock=True)
    if item.status not in ("expected", "confirmed") or item.repeat != "none":
        raise Problem(409, "not_open", "Only an open, one-off item can be paid.")
    left = item.amount - paid_on(m, item.id)
    typed_in = bool(body.amount and body.day)
    if body.amount and body.day:
        if body.amount > left:
            raise Problem(422, "too_much", "That is more than is left on this item.")
        amount = body.amount
        signed = amount if item.direction == "in" else -amount
        add_transaction(TransactionIn(id=body.transaction_id, day=body.day, description=item.title, amount=signed, category_id=item.category_id), m)
    else:
        row = own(m, T, body.transaction_id)
        amount = abs(row.amount)
        if (row.amount > 0) != (item.direction == "in") or amount > left:
            raise Problem(409, "no_match", "That bank row does not fit this item.")
        if m.db.get(CashItemPayment, row.id):
            raise Problem(409, "already_used", "That bank row already settles another item.")
    m.db.execute(insert(CashItemPayment).values(transaction_id=body.transaction_id, business_id=m.business.id, cash_item_id=item.id, amount=amount, typed_in=typed_in))
    if amount == left:
        item.status = "paid"
        m.db.flush()
    return Changed(change_id=m.change)


@router.delete("/cash-items/{item_id}/payments/{transaction_id}")
def take_back(item_id: UUID, transaction_id: UUID, m: EditorDep) -> Changed:
    """Unlinks the two. The bank row stays, because the bank says it happened. One typed in by hand goes too."""
    item, link = own(m, CashItem, item_id, lock=True), own(m, CashItemPayment, transaction_id)
    if link.cash_item_id != item.id:
        raise Problem(404, "not_found", "That payment is not on this item.")
    typed_in = link.typed_in
    m.db.delete(link)
    if item.status == "paid":
        item.status = "confirmed"
    m.db.flush()
    if typed_in:
        _reset(m, transaction_id)
        m.db.delete(own(m, T, transaction_id))
        m.db.flush()
    return Changed(change_id=m.change)
