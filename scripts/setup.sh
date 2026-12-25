#!/usr/bin/env bash
# Writes local settings with fresh random secrets. Safe to run again: it never
# replaces a file that already exists.
set -euo pipefail
cd "$(dirname "$0")/.."
if [ -f .env ]; then echo ".env already exists, leaving it alone"; else
  umask 077
  python3 - > .env <<'PY'
import base64, json, secrets, subprocess, uuid
def run(args, data): return subprocess.run(["openssl", *args], input=data, capture_output=True, check=True).stdout
pem = run(["ecparam", "-name", "prime256v1", "-genkey", "-noout"], b"")
text = run(["ec", "-text", "-noout"], pem).decode()
def block(name):
    out = ""
    take = False
    for line in text.splitlines():
        if line.startswith(name): take = True; continue
        if take and not line.startswith(" "): break
        if take: out += line.strip().replace(":", "")
    return bytes.fromhex(out)
b64 = lambda b: base64.urlsafe_b64encode(b).rstrip(b"=").decode()
priv, pub = block("priv"), block("pub")
d = priv[-32:].rjust(32, b"\0")
key = {"kty": "EC", "crv": "P-256", "alg": "ES256", "use": "sig", "key_ops": ["sign", "verify"], "kid": str(uuid.uuid4()), "x": b64(pub[1:33]), "y": b64(pub[33:65]), "d": b64(d)}
pg, auth, api = (secrets.token_hex(16) for _ in range(3))
print(f"""POSTGRES_PASSWORD={pg}
AUTH_DB_PASSWORD={auth}
API_DB_PASSWORD={api}
JWT_SECRET={secrets.token_hex(32)}
JWT_KEYS='{json.dumps([key], separators=(",", ":"))}'
SITE_URL=http://localhost:3000
SUPABASE_URL=http://localhost:54321
DATABASE_URL=postgresql+psycopg://cashflow_api:{api}@localhost:54322/cashflow
MIGRATION_DATABASE_URL=postgresql+psycopg://postgres:{pg}@localhost:54322/cashflow
SMTP_HOST=localhost
SMTP_PORT=54325
MAIL_FROM="CashFlow OS <hello@cashflow.local>\"""")
PY
  echo "wrote .env"
fi
if [ -f apps/web/.env.local ]; then echo "apps/web/.env.local already exists, leaving it alone"; else
  cat > apps/web/.env.local <<'X'
SITE_URL=http://localhost:3000
API_URL=http://localhost:8000
SUPABASE_URL=http://localhost:54321
SUPABASE_PUBLISHABLE_KEY=local-only
X
  echo "wrote apps/web/.env.local"
fi
