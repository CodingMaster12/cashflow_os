"""Landfall: findings, openings, plans, builds, fixes, and a helper that does the research.

Only adds. The tables of the cash forecast stay as they are, so the site that is live keeps
working until this one replaces it. A workspace is still a row in app.businesses.

The helper is a program with a key. It works as the person who made the key, but the database
itself refuses it anything that needs a person's yes: see app.people_only().
"""
from alembic import op

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None

UP = r"""
alter table app.businesses alter column industry set default 'other', alter column province set default 'ON', alter column timezone set default 'America/Toronto';

create table app.openings (
  id uuid primary key,
  business_id uuid not null references app.businesses(id) on delete cascade,
  title text not null check (length(btrim(title)) between 1 and 80),
  field text not null check (field in ('fin','edu','act')),
  who text not null check (length(who) between 1 and 200),
  today text not null check (length(today) between 1 and 300),
  difference text not null check (length(difference) between 1 and 400),
  scores jsonb not null check (jsonb_typeof(scores) = 'object'),
  why jsonb not null check (jsonb_typeof(why) = 'object'),
  wrong jsonb not null default '[]' check (jsonb_typeof(wrong) = 'array'),
  test text not null default '' check (length(test) <= 400),
  place smallint check (place between 0 and 8),
  dropped boolean not null default false,
  asked smallint not null default 0 check (asked between 0 and 1000),
  said_yes smallint not null default 0 check (said_yes between 0 and 1000),
  starter boolean not null default false,
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default now(),
  check (said_yes <= asked),
  unique (business_id, id)
);
create unique index openings_title_idx on app.openings (business_id, lower(title));

create table app.briefs (
  business_id uuid primary key references app.businesses(id) on delete cascade,
  fields jsonb not null check (jsonb_typeof(fields) = 'array' and jsonb_array_length(fields) > 0),
  hours text not null check (hours in ('under_2','2_to_5','over_5')),
  budget text not null check (budget in ('nothing','up_to_20','up_to_100')),
  knows text not null default '' check (length(knows) <= 300),
  weights jsonb not null default '{"profit": 20, "demand": 25, "room": 20, "ease": 15, "paying": 20}' check (jsonb_typeof(weights) = 'object'),
  weekly_search boolean not null default true,
  build_alone boolean not null default true,
  monthly_limit smallint not null default 0 check (monthly_limit between 0 and 500),
  chosen_opening uuid,
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default now(),
  foreign key (business_id, chosen_opening) references app.openings (business_id, id)
);
create index briefs_chosen_idx on app.briefs (business_id, chosen_opening);

create table app.runs (
  id uuid primary key,
  business_id uuid not null references app.businesses(id) on delete cascade,
  stage text not null check (stage in ('research','identify','evaluate','strategize','build','optimize')),
  opening_id uuid,
  note text not null default '' check (length(note) <= 500),
  state text not null default 'queued' check (state in ('queued','working','done','failed','cancelled')),
  summary text not null default '' check (length(summary) <= 1000),
  cost_cents integer not null default 0 check (cost_cents between 0 and 1000000),
  created_by uuid not null references app.users(id),
  created_at timestamptz not null default clock_timestamp(),
  started_at timestamptz,
  finished_at timestamptz,
  unique (business_id, id),
  foreign key (business_id, opening_id) references app.openings (business_id, id)
);
create index runs_business_idx on app.runs (business_id, created_at desc);
create index runs_opening_idx on app.runs (business_id, opening_id);
create index runs_created_by_idx on app.runs (created_by);
-- Asking twice for the same thing changes nothing, so a double click cannot queue two.
create unique index runs_open_idx on app.runs (business_id, stage) where state in ('queued','working');

create table app.findings (
  id uuid primary key,
  business_id uuid not null references app.businesses(id) on delete cascade,
  opening_id uuid,
  field text not null check (field in ('fin','edu','act')),
  kind text not null check (kind in ('price','complaint','demand','rule','rival','against')),
  claim text not null check (length(btrim(claim)) between 1 and 400),
  source text not null check (length(btrim(source)) between 1 and 120),
  -- No link, no finding.
  url text not null check (url ~ '^https://[^\s<>"]+$' and length(url) <= 600),
  trust smallint not null check (trust between 1 and 3),
  read_on date not null,
  wrong boolean not null default false,
  run_id uuid,
  starter boolean not null default false,
  created_at timestamptz not null default clock_timestamp(),
  unique (business_id, url, claim),
  foreign key (business_id, opening_id) references app.openings (business_id, id),
  foreign key (business_id, run_id) references app.runs (business_id, id)
);
create index findings_business_idx on app.findings (business_id, created_at desc);
create index findings_opening_idx on app.findings (business_id, opening_id);
create index findings_run_idx on app.findings (business_id, run_id);

create table app.plans (
  id uuid primary key,
  business_id uuid not null references app.businesses(id) on delete cascade,
  opening_id uuid not null,
  promise text not null check (length(promise) between 1 and 300),
  customer text not null check (length(customer) between 1 and 40),
  buyer text not null check (length(buyer) between 1 and 800),
  price smallint not null check (price between 1 and 5000),
  period text not null check (period in ('month','year')),
  price_note text not null default '' check (length(price_note) <= 400),
  features jsonb not null check (jsonb_typeof(features) = 'array'),
  channels jsonb not null check (jsonb_typeof(channels) = 'array'),
  hosting_cost integer not null default 0 check (hosting_cost between 0 and 100000),
  ai_cost integer not null default 0 check (ai_cost between 0 and 100000),
  price_agreed_at timestamptz,
  preview_url text check (preview_url ~ '^https://[^\s<>"]+$' and length(preview_url) <= 600),
  live_agreed_at timestamptz,
  starter boolean not null default false,
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default now(),
  check (live_agreed_at is null or (preview_url is not null and price_agreed_at is not null)),
  unique (business_id, opening_id),
  foreign key (business_id, opening_id) references app.openings (business_id, id)
);

-- What the build is made of, and what is checked before it may go live.
create table app.build_items (
  id uuid primary key,
  business_id uuid not null references app.businesses(id) on delete cascade,
  opening_id uuid not null,
  kind text not null check (kind in ('part','check')),
  position smallint not null check (position between 0 and 99),
  title text not null check (length(btrim(title)) between 1 and 120),
  detail text not null default '' check (length(detail) <= 300),
  state text not null check (state in ('reused','done','now','next','failed')),
  created_at timestamptz not null default clock_timestamp(),
  unique (business_id, opening_id, kind, position),
  foreign key (business_id, opening_id) references app.openings (business_id, id)
);

create table app.fixes (
  id uuid primary key,
  business_id uuid not null references app.businesses(id) on delete cascade,
  opening_id uuid not null,
  title text not null check (length(btrim(title)) between 1 and 120),
  seen text not null check (length(seen) between 1 and 400),
  fix text not null check (length(fix) between 1 and 400),
  size text not null check (size in ('small','medium','large')),
  risk text not null check (risk in ('low','medium','high')),
  answer text check (answer in ('yes','later')),
  done_at timestamptz,
  created_at timestamptz not null default clock_timestamp(),
  check (done_at is null or answer = 'yes'),
  foreign key (business_id, opening_id) references app.openings (business_id, id)
);
create index fixes_opening_idx on app.fixes (business_id, opening_id, created_at desc);

-- How many people reached each step of the app that was built. One set per day.
create table app.step_counts (
  id uuid primary key,
  business_id uuid not null references app.businesses(id) on delete cascade,
  opening_id uuid not null,
  counted_on date not null,
  position smallint not null check (position between 0 and 19),
  title text not null check (length(btrim(title)) between 1 and 60),
  people integer not null check (people >= 0),
  unique (business_id, opening_id, counted_on, position),
  foreign key (business_id, opening_id) references app.openings (business_id, id)
);

create table app.helper_keys (
  id uuid primary key,
  business_id uuid not null references app.businesses(id) on delete cascade,
  title text not null check (length(btrim(title)) between 1 and 60),
  token_hash text not null unique,
  created_by uuid not null references app.users(id),
  created_at timestamptz not null default clock_timestamp(),
  last_used_at timestamptz,
  revoked_at timestamptz
);
create index helper_keys_business_idx on app.helper_keys (business_id);
create index helper_keys_created_by_idx on app.helper_keys (created_by);

create function app.is_helper() returns boolean language sql stable set search_path = '' as
$$ select coalesce(current_setting('app.helper', true), '') = 'on' $$;

-- Finds who a key belongs to. It runs as the owner because nobody is signed in yet.
create function app.use_helper_key(p_hash text) returns table (business_id uuid, user_id uuid)
language sql volatile security definer set search_path = '' as $$
  update app.helper_keys k set last_used_at = now()
  where k.token_hash = p_hash and k.revoked_at is null
    and exists (select 1 from app.memberships m where m.business_id = k.business_id and m.user_id = k.created_by and m.role in ('owner','admin'))
  returning k.business_id, k.created_by
$$;

-- Rules that hold whatever the API does. A yes comes from a person, never from the helper.
create function app.people_only() returns trigger language plpgsql set search_path = '' as $$
declare
  o jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else '{}'::jsonb end;
  n jsonb := to_jsonb(new);
begin
  if app.is_helper() then
    if tg_table_name in ('briefs','helper_keys') then raise exception 'people_only' using errcode = 'P0001'; end if;
    if tg_table_name = 'plans' and (
        -- It may take a yes away, when the thing agreed to has changed. It may never give one.
        ((n->>'price_agreed_at') is not null and n->>'price_agreed_at' is distinct from o->>'price_agreed_at')
        or ((n->>'live_agreed_at') is not null and (n->>'live_agreed_at' is distinct from o->>'live_agreed_at' or n->>'preview_url' is distinct from o->>'preview_url'))
        or ((o->>'price_agreed_at') is not null and (n->>'price' is distinct from o->>'price' or n->>'period' is distinct from o->>'period'))) then
      raise exception 'people_only' using errcode = 'P0001'; end if;
    if tg_table_name = 'fixes' and (n->>'answer' is distinct from o->>'answer') then raise exception 'people_only' using errcode = 'P0001'; end if;
    if tg_table_name = 'openings' and tg_op = 'UPDATE' and (n->>'dropped', n->>'asked', n->>'said_yes') is distinct from (o->>'dropped', o->>'asked', o->>'said_yes') then
      raise exception 'people_only' using errcode = 'P0001'; end if;
  elsif tg_table_name = 'briefs' and tg_op = 'UPDATE' and app.user_id() is not null and not (new.business_id = any (app.my_businesses('admin')))
      and (n - array['weights','chosen_opening','updated_at']) is distinct from (o - array['weights','chosen_opening','updated_at']) then
    raise exception 'people_only' using errcode = 'P0001';
  end if;
  return new;
end $$;

create or replace function app.audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  hidden constant text[] := array['token_hash','created_at','updated_at','created_by','invited_by','business_id','header','rejected','last_used_at'];
  o jsonb := case when tg_op = 'INSERT' then '{}'::jsonb else to_jsonb(old) - hidden end;
  n jsonb := case when tg_op = 'DELETE' then '{}'::jsonb else to_jsonb(new) - hidden end;
  r jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  biz uuid := case when tg_table_name = 'businesses' then r->>'id' else r->>'business_id' end;
  entity text := coalesce(r->>'id', r->>'user_id', r->>'transaction_id', r->>'business_id');
  why text := coalesce(nullif(current_setting('app.reason', true), ''), r->>'reason', '');
  helping boolean := app.is_helper();
  who text;
  called text;
  k text;
begin
  if not exists (select 1 from app.businesses where id = biz) then return null; end if;
  if helping then who := 'Your helper'; else select coalesce(nullif(u.name, ''), u.email) into who from app.users u where u.id = app.user_id(); end if;
  called := case tg_table_name
    when 'transaction_overrides' then (select t.description from app.transactions t where t.id = (r->>'transaction_id')::uuid)
    when 'cash_item_payments' then (select i.title from app.cash_items i where i.id = (r->>'cash_item_id')::uuid)
    when 'forecast_snapshots' then (select s.name from app.scenarios s where s.id = (r->>'scenario_id')::uuid)
    when 'plans' then (select x.title from app.openings x where x.id = (r->>'opening_id')::uuid)
    when 'briefs' then (select x.title from app.openings x where x.id = (r->>'chosen_opening')::uuid)
    when 'runs' then r->>'stage'
    else coalesce(r->>'title', r->>'description', r->>'filename', r->>'contains', r->>'claim', r->>'name') end;
  if tg_op = 'UPDATE' then
    for k in select key from jsonb_each(n) where value is distinct from o->key order by key loop
      insert into app.audit_events (business_id, actor_id, actor_name, entity_type, entity_id, action, field_name, old_value, new_value, reason, label, source)
      values (biz, app.user_id(), coalesce(who, 'System'), tg_table_name, entity, 'changed', k, o->>k, n->>k, why, coalesce(called, ''), case when helping then 'helper' else 'app' end);
    end loop;
  else
    insert into app.audit_events (business_id, actor_id, actor_name, entity_type, entity_id, action, old_value, new_value, reason, label, source)
    values (biz, app.user_id(), coalesce(who, 'System'), tg_table_name, entity,
      case tg_op when 'INSERT' then 'created' else 'removed' end,
      case when tg_op = 'DELETE' then o::text end, case when tg_op = 'INSERT' then n::text end, why, coalesce(called, ''), case when helping then 'helper' else 'app' end);
  end if;
  return null;
end $$;

create trigger touch before update on app.openings for each row execute function app.touch();
create trigger touch before update on app.briefs for each row execute function app.touch();
create trigger touch before update on app.plans for each row execute function app.touch();
create trigger people_only before insert or update on app.briefs for each row execute function app.people_only();
create trigger people_only before insert or update on app.plans for each row execute function app.people_only();
create trigger people_only before insert or update on app.fixes for each row execute function app.people_only();
create trigger people_only before update on app.openings for each row execute function app.people_only();
create trigger people_only before insert or update of business_id, title, token_hash, created_by, revoked_at on app.helper_keys for each row execute function app.people_only();

create trigger audit after insert or update on app.briefs for each row execute function app.audit();
create trigger audit after insert or update on app.runs for each row execute function app.audit();
create trigger audit after insert or update on app.fixes for each row execute function app.audit();
create trigger audit_new after insert on app.helper_keys for each row execute function app.audit();
create trigger audit_gone after update of revoked_at on app.helper_keys for each row execute function app.audit();
-- The research everyone starts with is not news, so only what comes later is logged.
create trigger audit_new after insert on app.openings for each row when (not new.starter) execute function app.audit();
create trigger audit_new after insert on app.findings for each row when (not new.starter) execute function app.audit();
create trigger audit_new after insert on app.plans for each row when (not new.starter) execute function app.audit();
create trigger audit after update on app.openings for each row execute function app.audit();
create trigger audit after update on app.findings for each row execute function app.audit();
create trigger audit after update on app.plans for each row execute function app.audit();

-- Everyone in a workspace reads. Members and up write.
do $$ declare
  t text;
  may_read constant text := '(business_id = any ((select app.my_businesses(''viewer''))::uuid[]))';
  may_write constant text := '(business_id = any ((select app.my_businesses(''member''))::uuid[]))';
begin
  foreach t in array array['openings','briefs','runs','findings','plans','build_items','fixes','step_counts'] loop
    execute 'alter table app.' || t || ' enable row level security';
    execute 'create policy read_mine on app.' || t || ' for select to cashflow_api using ' || may_read;
    if t <> 'briefs' then
      execute 'create policy members_add on app.' || t || ' for insert to cashflow_api with check ' || may_write;
    end if;
    execute 'create policy members_edit on app.' || t || ' for update to cashflow_api using ' || may_write || ' with check ' || may_write;
  end loop;
  foreach t in array array['build_items','step_counts'] loop
    execute 'create policy members_replace on app.' || t || ' for delete to cashflow_api using ' || may_write;
  end loop;
end $$;
create policy admins_set on app.briefs for insert to cashflow_api with check (business_id = any ((select app.my_businesses('admin'))::uuid[]));
alter table app.helper_keys enable row level security;
create policy admins_read on app.helper_keys for select to cashflow_api using (business_id = any ((select app.my_businesses('admin'))::uuid[]));
create policy admins_add on app.helper_keys for insert to cashflow_api
  with check (created_by = (select app.user_id()) and business_id = any ((select app.my_businesses('admin'))::uuid[]));
create policy admins_revoke on app.helper_keys for update to cashflow_api
  using (business_id = any ((select app.my_businesses('admin'))::uuid[])) with check (business_id = any ((select app.my_businesses('admin'))::uuid[]));

revoke all on function app.is_helper(), app.use_helper_key(text), app.people_only() from public;
grant execute on function app.is_helper(), app.use_helper_key(text) to cashflow_api;
grant select on app.openings, app.briefs, app.runs, app.findings, app.plans, app.build_items, app.fixes, app.step_counts to cashflow_api;
grant delete on app.build_items, app.step_counts to cashflow_api;
grant insert (id, business_id, title, field, who, today, difference, scores, why, wrong, test, place, starter),
  update (scores, why, wrong, test, dropped, asked, said_yes) on app.openings to cashflow_api;
grant insert (business_id, fields, hours, budget, knows),
  update (fields, hours, budget, knows, weights, weekly_search, build_alone, monthly_limit, chosen_opening) on app.briefs to cashflow_api;
grant insert (id, business_id, stage, opening_id, note, created_by), update (state, summary, cost_cents, started_at, finished_at) on app.runs to cashflow_api;
grant insert (id, business_id, opening_id, field, kind, claim, source, url, trust, read_on, run_id, starter), update (wrong) on app.findings to cashflow_api;
grant insert (id, business_id, opening_id, promise, customer, buyer, price, period, price_note, features, channels, hosting_cost, ai_cost, starter),
  update (promise, customer, buyer, price, period, price_note, features, channels, hosting_cost, ai_cost, price_agreed_at, preview_url, live_agreed_at) on app.plans to cashflow_api;
grant insert (id, business_id, opening_id, kind, position, title, detail, state) on app.build_items to cashflow_api;
grant insert (id, business_id, opening_id, title, seen, fix, size, risk), update (answer, done_at) on app.fixes to cashflow_api;
grant insert (id, business_id, opening_id, counted_on, position, title, people) on app.step_counts to cashflow_api;
grant select (id, business_id, title, created_by, created_at, last_used_at, revoked_at),
  insert (id, business_id, title, token_hash, created_by), update (revoked_at) on app.helper_keys to cashflow_api;
"""


def upgrade() -> None:
    op.get_bind().exec_driver_sql(UP)


def downgrade() -> None:
    raise NotImplementedError("Restore a backup instead: this would delete every finding and plan.")
