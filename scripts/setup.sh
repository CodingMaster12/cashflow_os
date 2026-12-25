#!/usr/bin/env bash
# Writes local settings with fresh random secrets. Safe to run again: it never
# replaces a file that already exists.
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077
secret() { openssl rand -hex "$1"; }
if [ -f .env ]; then echo ".env already exists, leaving it alone"; else
  owner=$(secret 16) api=$(secret 16)
  cat > .env <<ENV
POSTGRES_PASSWORD=$(secret 16)
OWNER_DB_PASSWORD=$owner
AUTH_DB_PASSWORD=$(secret 16)
API_DB_PASSWORD=$api
AUTH_SECRET=$(secret 32)
SITE_URL=http://localhost:3000
NEON_AUTH_BASE_URL=http://localhost:54321/neondb/auth
DATABASE_URL=postgresql+psycopg://cashflow_api:$api@localhost:54322/cashflow
MIGRATION_DATABASE_URL=postgresql+psycopg://neondb_owner:$owner@localhost:54322/cashflow
SMTP_HOST=localhost
SMTP_PORT=54325
MAIL_FROM="CashFlow OS <hello@cashflow.local>"
ENV
  echo "wrote .env"
fi
if [ -f apps/web/.env.local ]; then echo "apps/web/.env.local already exists, leaving it alone"; else
  cat > apps/web/.env.local <<ENV
SITE_URL=http://localhost:3000
API_URL=http://localhost:8000
NEON_AUTH_BASE_URL=http://localhost:54321/neondb/auth
NEON_AUTH_COOKIE_SECRET=$(secret 32)
ENV
  echo "wrote apps/web/.env.local"
fi
