import os

from alembic import context
from sqlalchemy import create_engine, text

from app.core.config import migration_url
from app.models import Base

url = context.config.attributes.get("url") or os.environ.get("MIGRATION_DATABASE_URL") or migration_url()
engine = create_engine(url)


def ours(obj: object, name: str | None, kind: str, reflected: bool, other: object) -> bool:
    return getattr(obj, "schema", None) == "app" if kind == "table" else True


with engine.connect() as conn:
    conn.execute(text("create schema if not exists app"))
    conn.commit()
    context.configure(connection=conn, target_metadata=Base.metadata, include_schemas=True, include_object=ours, version_table_schema="app")
    with context.begin_transaction():
        context.run_migrations()
