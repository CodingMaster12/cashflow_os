from functools import lru_cache

from sqlalchemy import Engine, create_engine, text

from app.core.config import settings


@lru_cache
def engine() -> Engine:
    # Prepared statements are off so this also works behind Supabase's transaction pooler.
    made = create_engine(settings().database_url, pool_pre_ping=True, pool_size=5, max_overflow=5, connect_args={"prepare_threshold": None})
    with made.connect() as conn:
        unsafe = conn.scalar(text("""
            select r.rolsuper or r.rolbypassrls or exists (
              select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'app' and c.relowner = r.oid)
            from pg_roles r where r.rolname = current_user"""))
    if unsafe:
        raise RuntimeError("DATABASE_URL uses a role that can skip row security. Use cashflow_api.")
    return made
