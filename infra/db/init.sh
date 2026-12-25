#!/bin/sh
# Runs once, when the local database is first created. Sets up the same roles as Neon.
set -eu
psql -v ON_ERROR_STOP=1 -U postgres -d "$POSTGRES_DB" -v owner_pw="$OWNER_DB_PASSWORD" -v auth_pw="$AUTH_DB_PASSWORD" -v api_pw="$API_DB_PASSWORD" <<'SQL'
-- Runs migrations. Like Neon's owner it is not a superuser.
create role neondb_owner login createdb createrole bypassrls password :'owner_pw';
alter database :"DBNAME" owner to neondb_owner;
-- The sign-in service, in its own schema.
create role neon_auth login password :'auth_pw';
create schema neon_auth authorization neon_auth;
-- What the API signs in as: it owns nothing and cannot skip row security.
create role cashflow_api login password :'api_pw' nosuperuser nocreatedb nocreaterole nobypassrls;
SQL
