# CashFlow OS

A 13-week cash forecast for Ontario trades businesses. It turns a bank CSV, invoices and bills into one question answered each week: do you stay above your reserve?

Built so far:

| Part | State |
| --- | --- |
| Landing page | Done |
| Demo (`/demo`) | All nine screens work on made-up data kept in the visitor's browser |
| Forecast engine | Done in Python (for real businesses) and TypeScript (for the demo), checked against the same cases |
| Accounts, business setup, team invites, audit log | Work locally. Off unless a sign-in service is configured |
| Saving imports, invoices, forecasts and scenarios to an account | Not built. Waiting on the choice of hosted database |

## Run the site and the demo

Needs Node 22. No database, no Docker, no keys.

```bash
cd apps/web && npm ci
```

```bash
npm run dev
```

Open http://localhost:3000. With no sign-in service set, the account pages send people to the demo.

To pack the landing page and demo into one file you can open or share, run `npm run build`, then `node preview/build.mjs preview.html`.

## Run it with accounts

Needs Docker, Python 3.13 and [uv](https://docs.astral.sh/uv/). `scripts/setup.sh` writes local secrets to files Git ignores.

```bash
./scripts/setup.sh && docker compose up -d
```

```bash
cd services/api && uv sync && uv run alembic upgrade head && uv run uvicorn app.main:app --port 8000
```

Then start the site as above. Emails arrive in the local mailbox at http://localhost:54324.

## Tests

| What | Command | Folder |
| --- | --- | --- |
| Forecast, CSV and money rules | `npm test` | `apps/web` |
| Lint and types | `npm run lint && npm run types` | `apps/web` |
| Demo in a real browser | `npx playwright test demo` (site running) | `apps/web` |
| Accounts in a real browser | `npx playwright test accounts` (everything running) | `apps/web` |
| API, privacy between businesses, forecast | `uv run pytest` (database running) | `services/api` |

`packages/forecast-cases/cases.json` holds forecast cases with answers worked out by hand. Change a forecast rule there first, then in both engines.

## How it fits together

- `apps/web`: Next.js. `src/landing` is the canvas scene, `src/demo` the demo, `src/app/app` the signed-in app.
- `services/api`: FastAPI and Postgres. Each table refuses rows from other businesses, using row-level security and a database role that cannot bypass it. The audit log is written by database triggers, and the API has no permission to edit it.
- `infra`: local database, sign-in service and mailbox.
- `mockup`: the approved design study.

## Forecast rules

- Closing cash = opening cash + money in − money out. The next week opens where the last one closed.
- An unpaid item past its date is left out and flagged until someone gives it a new date.
- Paid, draft and cancelled items are never counted. A part-paid item counts only what is left.
- A monthly item on the 31st uses the last day of shorter months.
- Scenarios are copies on top of manual changes. They never alter the forecast or bank rows.
- Percentages round once per line, half a cent away from zero. Money is never stored as a float.

## Known limits

- The demo's "today" is fixed at January 4, 2027, so its numbers match the landing page.
- Demo changes stay in one browser. Clearing site data removes them.
- No rate limiting beyond the sign-in service's own, and no account deletion yet.
- Real sign-up emails need an email provider.
- The forecast is an estimate for planning, not accounting, tax, lending, legal or investment advice.
