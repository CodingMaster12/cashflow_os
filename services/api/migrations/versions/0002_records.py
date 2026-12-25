"""What a forecast is built from: categories, bank rows, cash items, scenarios and notes.

A bank row can never be edited: the API has no UPDATE permission on it. Corrections sit in
transaction_overrides, and resetting one deletes that row while the audit log keeps it.
References carry the business id too, so a row can never point into another business.
"""
from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None

UP = r"""
create table app.categories (
  id uuid primary key,
  business_id uuid not null references app.businesses(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 60),
  direction text not null check (direction in ('in','out','both')),
  system_key text,
  active boolean not null default true,
  created_at timestamptz not null default clock_timestamp(),
  unique (business_id, id)
);
create unique index categories_name_idx on app.categories (business_id, lower(name));

create table app.category_rules (
  id uuid primary key,
  business_id uuid not null references app.businesses(id) on delete cascade,
  contains text not null check (length(contains) between 3 and 120 and contains = upper(contains)),
  category_id uuid not null,
  enabled boolean not null default true,
  created_at timestamptz not null default clock_timestamp(),
  unique (business_id, contains),
  foreign key (business_id, category_id) references app.categories (business_id, id)
);
create index category_rules_category_idx on app.category_rules (business_id, category_id);

create table app.import_batches (
  id uuid primary key,
  business_id uuid not null references app.businesses(id) on delete cascade,
  filename text not null check (length(filename) between 1 and 200),
  row_count integer not null check (row_count >= 0),
  accepted_count integer not null check (accepted_count >= 0),
  duplicate_count integer not null check (duplicate_count >= 0),
  rejected_count integer not null check (rejected_count >= 0),
  header jsonb not null default '[]',
  rejected jsonb not null default '[]',
  created_at timestamptz not null default clock_timestamp(),
  unique (business_id, id)
);
create index import_batches_business_idx on app.import_batches (business_id, created_at desc);

create table app.transactions (
  id uuid primary key,
  business_id uuid not null references app.businesses(id) on delete cascade,
  batch_id uuid,
  source_row integer,
  day date not null check (day between '1990-01-01' and '2100-12-31'),
  description text not null check (length(btrim(description)) between 1 and 300),
  amount numeric(14,2) not null check (amount <> 0),
  reference text not null default '' check (length(reference) <= 100),
  category_id uuid,
  fingerprint text not null,
  created_at timestamptz not null default clock_timestamp(),
  check ((batch_id is null) = (source_row is null)),
  unique (business_id, id),
  foreign key (business_id, batch_id) references app.import_batches (business_id, id) on delete cascade,
  foreign key (business_id, category_id) references app.categories (business_id, id)
);
create index transactions_day_idx on app.transactions (business_id, day desc, source_row desc);
create index transactions_fingerprint_idx on app.transactions (business_id, fingerprint);
create index transactions_batch_idx on app.transactions (business_id, batch_id);
create index transactions_category_idx on app.transactions (business_id, category_id);

create table app.transaction_overrides (
  transaction_id uuid primary key,
  business_id uuid not null references app.businesses(id) on delete cascade,
  category_id uuid,
  excluded boolean not null default false,
  reason text not null default '' check (length(reason) <= 500),
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default now(),
  check (category_id is not null or excluded),
  check (not excluded or reason <> ''),
  foreign key (business_id, transaction_id) references app.transactions (business_id, id) on delete cascade,
  foreign key (business_id, category_id) references app.categories (business_id, id)
);
create index transaction_overrides_transaction_idx on app.transaction_overrides (business_id, transaction_id);
create index transaction_overrides_category_idx on app.transaction_overrides (business_id, category_id);

create table app.cash_items (
  id uuid primary key,
  business_id uuid not null references app.businesses(id) on delete cascade,
  title text not null check (length(btrim(title)) between 1 and 120),
  party text not null default '' check (length(party) <= 120),
  direction text not null check (direction in ('in','out')),
  kind text not null check (kind in ('invoice','bill','payroll','tax','rent','loan','income','other')),
  amount numeric(14,2) not null check (amount > 0),
  expected_on date not null check (expected_on between '1990-01-01' and '2100-12-31'),
  due_on date,
  issued_on date,
  status text not null check (status in ('draft','expected','confirmed','paid','cancelled')),
  confidence text not null check (confidence in ('high','medium','low')),
  category_id uuid not null,
  repeat text not null default 'none' check (repeat in ('none','weekly','biweekly','monthly','quarterly','annual')),
  repeat_until date,
  original_amount numeric(14,2) not null check (original_amount > 0),
  original_on date not null,
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default now(),
  check ((repeat = 'none') = (repeat_until is null)),
  check (repeat_until >= expected_on),
  unique (business_id, id),
  foreign key (business_id, category_id) references app.categories (business_id, id)
);
create index cash_items_day_idx on app.cash_items (business_id, expected_on);
create index cash_items_category_idx on app.cash_items (business_id, category_id);

-- One bank row can settle one item, which is what stops cash being counted twice.
create table app.cash_item_payments (
  transaction_id uuid primary key,
  business_id uuid not null references app.businesses(id) on delete cascade,
  cash_item_id uuid not null,
  amount numeric(14,2) not null check (amount > 0),
  -- True when recording the payment also typed in the bank row, so taking it back removes both.
  typed_in boolean not null default false,
  created_at timestamptz not null default clock_timestamp(),
  foreign key (business_id, transaction_id) references app.transactions (business_id, id),
  foreign key (business_id, cash_item_id) references app.cash_items (business_id, id)
);
create index cash_item_payments_transaction_idx on app.cash_item_payments (business_id, transaction_id);
create index cash_item_payments_item_idx on app.cash_item_payments (business_id, cash_item_id);

create table app.scenarios (
  id uuid primary key,
  business_id uuid not null references app.businesses(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 60),
  scenario_type text not null check (scenario_type in ('cautious','optimistic','custom')),
  delay_days smallint not null default 0 check (delay_days between -60 and 180),
  reserve_amount numeric(14,2) check (reserve_amount >= 0),
  percents jsonb not null default '{}',
  extras jsonb not null default '[]',
  removed_at timestamptz,
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default now(),
  unique (business_id, id)
);
create index scenarios_business_idx on app.scenarios (business_id, created_at);

create table app.forecast_snapshots (
  id uuid primary key,
  business_id uuid not null references app.businesses(id) on delete cascade,
  scenario_id uuid not null,
  version integer not null,
  as_of date not null,
  low_amount numeric(14,2) not null,
  low_week smallint not null,
  end_amount numeric(14,2) not null,
  weeks_below smallint not null,
  created_at timestamptz not null default clock_timestamp(),
  unique (scenario_id, version),
  foreign key (business_id, scenario_id) references app.scenarios (business_id, id) on delete cascade
);
create index forecast_snapshots_scenario_idx on app.forecast_snapshots (business_id, scenario_id);

create table app.review_notes (
  id uuid primary key,
  business_id uuid not null references app.businesses(id) on delete cascade,
  body text not null check (length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default clock_timestamp()
);
create index review_notes_business_idx on app.review_notes (business_id, created_at desc);

-- change_id ties together everything one request did, which is what Undo reverses.
-- label keeps the name a thing had at the time, so old entries still read well.
alter table app.audit_events
  add column change_id uuid default nullif(current_setting('app.change', true), '')::uuid,
  add column label text not null default '';
create index audit_events_change_idx on app.audit_events (change_id);
create index audit_events_entity_idx on app.audit_events (business_id, entity_id, id);

create or replace function app.audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  hidden constant text[] := array['token_hash','created_at','updated_at','created_by','invited_by','business_id','header','rejected'];
  o jsonb := case when tg_op = 'INSERT' then '{}'::jsonb else to_jsonb(old) - hidden end;
  n jsonb := case when tg_op = 'DELETE' then '{}'::jsonb else to_jsonb(new) - hidden end;
  r jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  biz uuid := case when tg_table_name = 'businesses' then r->>'id' else r->>'business_id' end;
  entity text := coalesce(r->>'id', r->>'user_id', r->>'transaction_id');
  why text := coalesce(nullif(current_setting('app.reason', true), ''), r->>'reason', '');
  who text;
  called text;
  k text;
begin
  if not exists (select 1 from app.businesses where id = biz) then return null; end if;
  select coalesce(nullif(u.name, ''), u.email) into who from app.users u where u.id = app.user_id();
  called := case tg_table_name
    when 'transaction_overrides' then (select t.description from app.transactions t where t.id = (r->>'transaction_id')::uuid)
    when 'cash_item_payments' then (select i.title from app.cash_items i where i.id = (r->>'cash_item_id')::uuid)
    when 'forecast_snapshots' then (select s.name from app.scenarios s where s.id = (r->>'scenario_id')::uuid)
    else coalesce(r->>'title', r->>'description', r->>'filename', r->>'contains', r->>'name') end;
  if tg_op = 'UPDATE' then
    for k in select key from jsonb_each(n) where value is distinct from o->key order by key loop
      insert into app.audit_events (business_id, actor_id, actor_name, entity_type, entity_id, action, field_name, old_value, new_value, reason, label)
      values (biz, app.user_id(), coalesce(who, 'System'), tg_table_name, entity, 'changed', k, o->>k, n->>k, why, coalesce(called, ''));
    end loop;
  else
    insert into app.audit_events (business_id, actor_id, actor_name, entity_type, entity_id, action, old_value, new_value, reason, label)
    values (biz, app.user_id(), coalesce(who, 'System'), tg_table_name, entity,
      case tg_op when 'INSERT' then 'created' else 'removed' end,
      case when tg_op = 'DELETE' then o::text end, case when tg_op = 'INSERT' then n::text end, why, coalesce(called, ''));
  end if;
  return null;
end $$;

create function app.add_first_categories(p_business uuid) returns void
language sql security definer set search_path = '' as $$
  insert into app.categories (id, business_id, name, direction, system_key)
  select gen_random_uuid(), p_business, v.name, v.direction, v.key from (values
    ('receipts','Customer receipts','in'), ('materials','Materials','out'), ('subs','Subcontractors','out'), ('payroll','Payroll','out'), ('rent','Rent','out'),
    ('fuel','Fuel and vehicle','out'), ('insurance','Insurance','out'), ('utilities','Utilities','out'), ('software','Software','out'), ('taxes','Taxes','out'),
    ('debt','Debt service','out'), ('draw','Owner draw','out'), ('other','Other','both')) as v (key, name, direction)
$$;
create function app.new_business() returns trigger language plpgsql security definer set search_path = '' as
$$ begin perform app.add_first_categories(new.id); return null; end $$;
create trigger first_categories after insert on app.businesses for each row execute function app.new_business();
select app.add_first_categories(id) from app.businesses;

create trigger touch before update on app.transaction_overrides for each row execute function app.touch();
create trigger touch before update on app.cash_items for each row execute function app.touch();
create trigger touch before update on app.scenarios for each row execute function app.touch();

create trigger audit_new after insert on app.categories for each row when (new.system_key is null) execute function app.audit();
create trigger audit after update or delete on app.categories for each row execute function app.audit();
create trigger audit after insert or update or delete on app.category_rules for each row execute function app.audit();
create trigger audit after insert or delete on app.import_batches for each row execute function app.audit();
-- Imported rows are covered by one entry for their file.
create trigger audit_new after insert on app.transactions for each row when (new.batch_id is null) execute function app.audit();
create trigger audit_gone after delete on app.transactions for each row when (old.batch_id is null) execute function app.audit();
create trigger audit after insert or update or delete on app.transaction_overrides for each row execute function app.audit();
create trigger audit after insert or update or delete on app.cash_items for each row execute function app.audit();
create trigger audit after insert or delete on app.cash_item_payments for each row execute function app.audit();
create trigger audit after insert or update or delete on app.scenarios for each row execute function app.audit();
create trigger audit after insert or delete on app.forecast_snapshots for each row execute function app.audit();
create trigger audit after insert or delete on app.review_notes for each row execute function app.audit();

-- Everyone in a business reads. Members and up write.
do $$ declare
  t text;
  may_read constant text := '(business_id = any ((select app.my_businesses(''viewer''))::uuid[]))';
  may_write constant text := '(business_id = any ((select app.my_businesses(''member''))::uuid[]))';
begin
  foreach t in array array['categories','category_rules','import_batches','transactions','transaction_overrides','cash_items','cash_item_payments','scenarios','forecast_snapshots','review_notes'] loop
    execute 'alter table app.' || t || ' enable row level security';
    execute 'create policy read_mine on app.' || t || ' for select to cashflow_api using ' || may_read;
    execute 'create policy members_add on app.' || t || ' for insert to cashflow_api with check ' || may_write;
    if t in ('categories','category_rules','transaction_overrides','cash_items','scenarios') then
      execute 'create policy members_edit on app.' || t || ' for update to cashflow_api using ' || may_write || ' with check ' || may_write;
    end if;
    if t <> 'transactions' then
      execute 'create policy members_remove on app.' || t || ' for delete to cashflow_api using ' || may_write;
    end if;
  end loop;
end $$;
-- An imported row leaves only with its whole file.
create policy members_remove on app.transactions for delete to cashflow_api
  using (batch_id is null and business_id = any ((select app.my_businesses('member'))::uuid[]));

revoke all on function app.add_first_categories(uuid), app.new_business() from public;
grant select, delete on app.categories, app.category_rules, app.import_batches, app.transactions, app.transaction_overrides, app.cash_items,
  app.cash_item_payments, app.scenarios, app.forecast_snapshots, app.review_notes to cashflow_api;
grant insert (id, business_id, name, direction), update (active) on app.categories to cashflow_api;
grant insert (id, business_id, contains, category_id), update (category_id, enabled) on app.category_rules to cashflow_api;
grant insert (id, business_id, filename, row_count, accepted_count, duplicate_count, rejected_count, header, rejected) on app.import_batches to cashflow_api;
grant insert (id, business_id, batch_id, source_row, day, description, amount, reference, category_id, fingerprint) on app.transactions to cashflow_api;
grant insert (transaction_id, business_id, category_id, excluded, reason), update (category_id, excluded, reason) on app.transaction_overrides to cashflow_api;
grant insert (id, business_id, title, party, direction, kind, amount, expected_on, due_on, issued_on, status, confidence, category_id, repeat, repeat_until, original_amount, original_on),
  update (title, party, direction, kind, amount, expected_on, due_on, issued_on, status, confidence, category_id, repeat, repeat_until) on app.cash_items to cashflow_api;
grant insert (transaction_id, business_id, cash_item_id, amount, typed_in) on app.cash_item_payments to cashflow_api;
grant insert (id, business_id, name, scenario_type, delay_days, reserve_amount, percents, extras),
  update (name, delay_days, reserve_amount, percents, extras, removed_at) on app.scenarios to cashflow_api;
grant insert (id, business_id, scenario_id, version, as_of, low_amount, low_week, end_amount, weeks_below) on app.forecast_snapshots to cashflow_api;
grant insert (id, business_id, body) on app.review_notes to cashflow_api;
"""


def upgrade() -> None:
    op.get_bind().exec_driver_sql(UP)


def downgrade() -> None:
    raise NotImplementedError("Restore a backup instead: this would delete every bank row and forecast.")
