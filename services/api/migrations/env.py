from alembic import context
from sqlalchemy import create_engine, text

from app.core.config import migration_url
from app.models import Base

url = context.config.attributes.get("url") or migration_url()
engine = create_engine(url)


# Tables of the cash forecast this product used to be. They hold people's data, so they stay until someone decides otherwise.
BEFORE = {"opening_balances", "categories", "category_rules", "import_batches", "transactions", "transaction_overrides", "cash_items", "cash_item_payments",
          "scenarios", "forecast_snapshots", "review_notes"}


def ours(obj: object, name: str | None, kind: str, reflected: bool, other: object) -> bool:
    return getattr(obj, "schema", None) == "app" and name not in BEFORE if kind == "table" else True


with engine.connect() as conn:
    conn.execute(text("create schema if not exists app"))
    conn.commit()
    context.configure(connection=conn, target_metadata=Base.metadata, include_schemas=True, include_object=ours, version_table_schema="app")
    with context.begin_transaction():
        context.run_migrations()
