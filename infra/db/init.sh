#!/bin/sh
# Runs once, when the local database is first created.
set -eu
psql -v ON_ERROR_STOP=1 -U postgres -d "$POSTGRES_DB" -v auth_pw="$AUTH_DB_PASSWORD" -v api_pw="$API_DB_PASSWORD" <<'SQL'
create role supabase_auth_admin login noinherit createrole password :'auth_pw';
create schema auth authorization supabase_auth_admin;
alter role supabase_auth_admin set search_path = auth;
-- Auth's own migrations expect Supabase's standard roles to exist.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
-- What the API signs in as: it owns nothing and cannot skip row security.
create role cashflow_api login password :'api_pw' nosuperuser nocreatedb nocreaterole nobypassrls;
revoke create on schema public from public;
SQL
