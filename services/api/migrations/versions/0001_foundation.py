"""Accounts, businesses, members, invites, opening cash and the audit log.

Everything lives in the "app" schema, which Supabase's public data API does not
expose. The API connects as cashflow_api, which owns nothing, so row security
applies to every statement it runs. The signed-in user is passed in the
app.user_id setting for the length of one transaction.
"""
from alembic import op

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None

UP = r"""
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'cashflow_api') then
    create role cashflow_api nologin nosuperuser nocreatedb nocreaterole nobypassrls;
  end if;
end $$;

create table app.users (
  id uuid primary key,
  email text not null check (length(email) between 3 and 320),
  name text not null default '' check (length(name) <= 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table app.businesses (
  id uuid primary key,
  name text not null check (length(btrim(name)) between 1 and 120),
  industry text not null check (industry in ('hvac','plumbing','electrical','landscaping','cleaning','other')),
  province text not null check (province in ('AB','BC','MB','NB','NL','NS','NT','NU','ON','PE','QC','SK','YT')),
  currency text not null default 'CAD' check (currency = 'CAD'),
  timezone text not null,
  fiscal_year_start_month smallint not null default 1 check (fiscal_year_start_month between 1 and 12),
  week_start_day smallint not null default 1 check (week_start_day between 1 and 7),
  reserve_amount numeric(14,2) not null default 0 check (reserve_amount >= 0),
  created_by uuid not null references app.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index businesses_created_by_idx on app.businesses (created_by);

create table app.memberships (
  business_id uuid not null references app.businesses(id) on delete cascade,
  user_id uuid not null references app.users(id),
  role text not null check (role in ('owner','admin','member','viewer')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (business_id, user_id)
);
create index memberships_user_id_idx on app.memberships (user_id);

create table app.invites (
  id uuid primary key,
  business_id uuid not null references app.businesses(id) on delete cascade,
  email text not null check (length(email) between 3 and 320),
  role text not null check (role in ('admin','member','viewer')),
  token_hash text not null unique,
  invited_by uuid not null references app.users(id),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create index invites_business_id_idx on app.invites (business_id);
create index invites_invited_by_idx on app.invites (invited_by);

-- Corrections add a row. The newest row is the one in force; older rows stay.
create table app.opening_balances (
  id uuid primary key,
  business_id uuid not null references app.businesses(id) on delete cascade,
  amount numeric(14,2) not null,
  as_of date not null,
  reason text not null default '' check (length(reason) <= 500),
  created_by uuid not null references app.users(id),
  created_at timestamptz not null default clock_timestamp()
);
create index opening_balances_business_idx on app.opening_balances (business_id, created_at desc);
create index opening_balances_created_by_idx on app.opening_balances (created_by);

create table app.audit_events (
  id bigint generated always as identity primary key,
  business_id uuid not null references app.businesses(id) on delete cascade,
  actor_id uuid,
  actor_name text not null,
  entity_type text not null,
  entity_id text not null,
  action text not null check (action in ('created','changed','removed')),
  field_name text,
  old_value text,
  new_value text,
  reason text not null default '',
  source text not null default 'app',
  created_at timestamptz not null default clock_timestamp()
);
create index audit_events_business_idx on app.audit_events (business_id, id desc);

create function app.user_id() returns uuid language sql stable set search_path = '' as
$$ select nullif(current_setting('app.user_id', true), '')::uuid $$;

-- Businesses where the signed-in user holds at least this role. It runs as the
-- owner because a policy on memberships cannot read memberships itself.
create function app.my_businesses(min_role text) returns uuid[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(m.business_id), '{}') from app.memberships m
  where m.user_id = app.user_id()
    and array_position(array['viewer','member','admin','owner'], m.role)
      >= array_position(array['viewer','member','admin','owner'], min_role)
$$;

-- True only for a business this user has just created and nobody has joined.
create function app.is_unclaimed(p_business uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from app.businesses b where b.id = p_business and b.created_by = app.user_id())
     and not exists (select 1 from app.memberships m where m.business_id = p_business)
     and not exists (select 1 from app.audit_events a where a.business_id = p_business and a.entity_type = 'memberships')
$$;

create function app.touch() returns trigger language plpgsql set search_path = '' as
$$ begin new.updated_at := now(); return new; end $$;

create function app.keep_an_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.role = 'owner' and (tg_op = 'DELETE' or new.role <> 'owner') then
    -- The lock stops two owners leaving at the same moment.
    perform 1 from app.businesses where id = old.business_id for update;
    if found and not exists (select 1 from app.memberships where business_id = old.business_id and role = 'owner' and user_id <> old.user_id) then
      raise exception 'last_owner' using errcode = 'P0001';
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;

-- The only writer of the audit log. One event per created or removed row, and
-- one per changed field.
create function app.audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  hidden constant text[] := array['token_hash','created_at','updated_at','created_by','invited_by','business_id'];
  o jsonb := case when tg_op = 'INSERT' then '{}'::jsonb else to_jsonb(old) - hidden end;
  n jsonb := case when tg_op = 'DELETE' then '{}'::jsonb else to_jsonb(new) - hidden end;
  r jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  biz uuid := case when tg_table_name = 'businesses' then r->>'id' else r->>'business_id' end;
  entity text := coalesce(r->>'id', r->>'user_id');
  why text := coalesce(nullif(current_setting('app.reason', true), ''), r->>'reason', '');
  who text;
  k text;
begin
  if not exists (select 1 from app.businesses where id = biz) then return null; end if;
  select coalesce(nullif(u.name, ''), u.email) into who from app.users u where u.id = app.user_id();
  if tg_op = 'UPDATE' then
    for k in select key from jsonb_each(n) where value is distinct from o->key order by key loop
      insert into app.audit_events (business_id, actor_id, actor_name, entity_type, entity_id, action, field_name, old_value, new_value, reason)
      values (biz, app.user_id(), coalesce(who, 'System'), tg_table_name, entity, 'changed', k, o->>k, n->>k, why);
    end loop;
  else
    insert into app.audit_events (business_id, actor_id, actor_name, entity_type, entity_id, action, old_value, new_value, reason)
    values (biz, app.user_id(), coalesce(who, 'System'), tg_table_name, entity,
      case tg_op when 'INSERT' then 'created' else 'removed' end,
      case when tg_op = 'DELETE' then o::text end, case when tg_op = 'INSERT' then n::text end, why);
  end if;
  return null;
end $$;

-- An invite is opened by someone who is not a member yet, so these two run as
-- the owner. Both need the secret from the link.
create function app.find_invite(p_hash text)
returns table (business_name text, role text, inviter text, usable boolean, email_matches boolean)
language sql stable security definer set search_path = '' as $$
  select b.name, i.role, coalesce(nullif(u.name, ''), u.email),
    i.accepted_at is null and i.revoked_at is null and i.expires_at > now(),
    lower(i.email) = (select lower(me.email) from app.users me where me.id = app.user_id())
  from app.invites i join app.businesses b on b.id = i.business_id join app.users u on u.id = i.invited_by
  where i.token_hash = p_hash and app.user_id() is not null
$$;

create function app.accept_invite(p_hash text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare inv app.invites;
begin
  select * into inv from app.invites where token_hash = p_hash for update;
  if not found or inv.accepted_at is not null or inv.revoked_at is not null or inv.expires_at <= now() then
    raise exception 'invite_unusable' using errcode = 'P0001';
  end if;
  if not exists (select 1 from app.users where id = app.user_id() and lower(email) = lower(inv.email)) then
    raise exception 'invite_wrong_email' using errcode = 'P0001';
  end if;
  insert into app.memberships (business_id, user_id, role) values (inv.business_id, app.user_id(), inv.role) on conflict do nothing;
  update app.invites set accepted_at = now() where id = inv.id;
  return inv.business_id;
end $$;

create trigger touch before update on app.users for each row execute function app.touch();
create trigger touch before update on app.businesses for each row execute function app.touch();
create trigger touch before update on app.memberships for each row execute function app.touch();
create trigger keep_an_owner before update or delete on app.memberships for each row execute function app.keep_an_owner();
create trigger audit after insert or update on app.businesses for each row execute function app.audit();
create trigger audit after insert or update or delete on app.memberships for each row execute function app.audit();
create trigger audit after insert or update on app.invites for each row execute function app.audit();
create trigger audit after insert on app.opening_balances for each row execute function app.audit();

alter table app.users enable row level security;
alter table app.businesses enable row level security;
alter table app.memberships enable row level security;
alter table app.invites enable row level security;
alter table app.opening_balances enable row level security;
alter table app.audit_events enable row level security;

create policy read_self_and_colleagues on app.users for select to cashflow_api
  using (id = (select app.user_id()) or id in (select m.user_id from app.memberships m));
create policy add_self on app.users for insert to cashflow_api with check (id = (select app.user_id()));
create policy edit_self on app.users for update to cashflow_api
  using (id = (select app.user_id())) with check (id = (select app.user_id()));

create policy read_mine on app.businesses for select to cashflow_api
  using (id = any ((select app.my_businesses('viewer'))::uuid[]));
create policy start_one on app.businesses for insert to cashflow_api with check (created_by = (select app.user_id()));
create policy admins_edit on app.businesses for update to cashflow_api
  using (id = any ((select app.my_businesses('admin'))::uuid[]))
  with check (id = any ((select app.my_businesses('admin'))::uuid[]));

create policy read_team on app.memberships for select to cashflow_api
  using (business_id = any ((select app.my_businesses('viewer'))::uuid[]));
create policy first_owner on app.memberships for insert to cashflow_api
  with check (user_id = (select app.user_id()) and role = 'owner' and app.is_unclaimed(business_id));
create policy change_roles on app.memberships for update to cashflow_api
  using (business_id = any ((select app.my_businesses('owner'))::uuid[])
    or (role in ('member','viewer') and business_id = any ((select app.my_businesses('admin'))::uuid[])))
  with check (business_id = any ((select app.my_businesses('owner'))::uuid[])
    or (role in ('member','viewer') and business_id = any ((select app.my_businesses('admin'))::uuid[])));
create policy remove_or_leave on app.memberships for delete to cashflow_api
  using (user_id = (select app.user_id())
    or business_id = any ((select app.my_businesses('owner'))::uuid[])
    or (role in ('member','viewer') and business_id = any ((select app.my_businesses('admin'))::uuid[])));

create policy admins_read on app.invites for select to cashflow_api
  using (business_id = any ((select app.my_businesses('admin'))::uuid[]));
create policy admins_invite on app.invites for insert to cashflow_api
  with check (invited_by = (select app.user_id()) and (business_id = any ((select app.my_businesses('owner'))::uuid[])
    or (role in ('member','viewer') and business_id = any ((select app.my_businesses('admin'))::uuid[]))));
create policy admins_revoke on app.invites for update to cashflow_api
  using (business_id = any ((select app.my_businesses('admin'))::uuid[]))
  with check (business_id = any ((select app.my_businesses('admin'))::uuid[]));

create policy read_mine on app.opening_balances for select to cashflow_api
  using (business_id = any ((select app.my_businesses('viewer'))::uuid[]));
create policy admins_set on app.opening_balances for insert to cashflow_api
  with check (created_by = (select app.user_id()) and business_id = any ((select app.my_businesses('admin'))::uuid[]));

create policy read_mine on app.audit_events for select to cashflow_api
  using (business_id = any ((select app.my_businesses('viewer'))::uuid[]));

revoke all on schema app from public;
revoke all on all functions in schema app from public;
grant usage on schema app to cashflow_api;
grant select on app.users, app.businesses, app.memberships, app.opening_balances, app.audit_events to cashflow_api;
grant insert (id, email, name), update (email, name) on app.users to cashflow_api;
grant insert (id, name, industry, province, timezone, fiscal_year_start_month, week_start_day, reserve_amount, created_by),
  update (name, industry, province, timezone, fiscal_year_start_month, week_start_day, reserve_amount) on app.businesses to cashflow_api;
grant insert (business_id, user_id, role), update (role), delete on app.memberships to cashflow_api;
grant select (id, business_id, email, role, invited_by, expires_at, accepted_at, revoked_at, created_at),
  insert (id, business_id, email, role, token_hash, invited_by, expires_at), update (revoked_at) on app.invites to cashflow_api;
grant insert (id, business_id, amount, as_of, reason, created_by) on app.opening_balances to cashflow_api;
grant execute on function app.user_id(), app.my_businesses(text), app.is_unclaimed(uuid), app.find_invite(text), app.accept_invite(text) to cashflow_api;
"""


def upgrade() -> None:
    op.get_bind().exec_driver_sql(UP)


def downgrade() -> None:
    raise NotImplementedError("Restore a backup instead: this would delete every business.")
