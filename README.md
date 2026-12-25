# CashFlow OS

A 13-week cash forecast for Ontario trades businesses. It turns a bank CSV, invoices and bills into one question answered each week: do you stay above your reserve?

Built so far:

| Part | State |
| --- | --- |
| Landing page | Done |
| Demo (`/demo`) | All nine screens work on made-up data kept in the visitor's browser |
| Forecast engine | Done in Python (for real businesses) and TypeScript (for the demo), checked against the same cases |
| Accounts, business setup, team invites, audit log | Done |
| Saving imports, invoices, bills, payments, categories, rules, scenarios and notes to an account, with undo | Done. A database set up before this needs migration `0002` before the new code goes live |
| Invite and sign-up emails from your own address | Not built yet. Invites give a link to copy |

Live at https://cashflow-os-pied.vercel.app. Merging to `main` updates it.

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

Then start the site as above, in Chrome, Edge or Firefox: Safari refuses secure cookies on a plain `http://localhost` address. Emails arrive in the local mailbox at http://localhost:54324.

The local sign-in service (`infra/auth`) stands in for Neon's. It runs the same open-source library, so you need no Neon account to work on this, and tests never touch real users.

If you ran an older version of this project, delete `.env` and `apps/web/.env.local` before running `scripts/setup.sh`. The local database starts empty.

## Put accounts online

The database and sign-in run on [Neon](https://neon.com). `.env.example` explains each setting.

1. Set up the database. As the owner, run `uv run alembic upgrade head` in `services/api` against Neon's direct address. On a new project, first create the API's role: `create role cashflow_api login password '...' nosuperuser nocreatedb nocreaterole nobypassrls;`
2. In the Neon Console, reset the password of `cashflow_api` and copy its pooled address. It can be pasted as Neon shows it.
3. Host `services/api`. On Vercel, make a project with that folder as its root; `vercel.json` holds the rest. It needs `DATABASE_URL`, `NEON_AUTH_BASE_URL` and `SITE_URL`. Never give it the owner's address.
4. Give the site `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET`, `API_URL` and `SITE_URL`. Accounts stay off until the first three are set.
5. In Neon's Auth settings, require email verification by code, add the site's address as a trusted domain, turn off localhost, and connect your own email sender. Neon's shared sender is for testing only.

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

- `apps/web`: Next.js. `src/landing` is the canvas scene. `src/book` holds the screens, shared by the demo (`src/demo`, saves to the browser) and real accounts (`src/account`, saves to the API). Every change is one typed command in `src/book/commands.ts`.
- `services/api`: FastAPI and Postgres. Each table refuses rows from other businesses, using row-level security and a database role that cannot bypass it. The audit log is written by database triggers, and the API has no permission to edit it. Undo reads that log, and refuses if someone has changed the same record since.
- Sign-in: Neon Auth. The session sits in cookies that page scripts cannot read. `src/proxy.ts` checks it on every private page and passes a 15-minute token to the API, which verifies the signature and refuses unconfirmed emails.
- `infra`: local database and stand-in sign-in service.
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
- A repeating item is dropped from the forecast once its day passes. If its bank row has not been imported yet, today's cash is too high until it is. If its row is imported on the day itself, it counts twice until the next day.
- No rate limiting beyond the sign-in service's own, and no account deletion yet.
- Real sign-up emails need your own email provider connected in Neon.
- The forecast is an estimate for planning, not accounting, tax, lending, legal or investment advice.
