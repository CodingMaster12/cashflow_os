# Landfall

Landfall helps one person find a small software business worth building, then build and run it. It reads what people pay for and complain about in fintech, education and physical activity, scores the openings, plans one, builds it and keeps fixing it. A person decides what to build, the price and anything that goes live.

Live at https://cashflow-os-pied.vercel.app. Merging to `main` updates it.

## What works today

| Stage | What the site does | Who does the work |
| --- | --- | --- |
| Research | Keeps every finding with its link, source and date. Filter, search, mark one as wrong | Your helper finds new ones. 24 are there from the start |
| Identify | Draws openings as islands on a chart, with the case for and against each | Your helper adds new ones. Nine are there from the start |
| Evaluate | Scores five ways and re-orders as you change what matters | You set the weights |
| Strategize | Features, price, buyer and channels, a yearly sum, and a tally for the first test | Your helper writes it. You agree the price |
| Build | Parts, checks and a preview link. Nothing goes live without a yes | Your helper builds in the app's own repository |
| Optimize | Proposed fixes, where people stop, money spent | Your helper proposes. You agree |

Around them: accounts with email codes and password reset, teams with four roles, invites, a history of every change with undo, and a download of everything in a workspace.

**Not built:** charging customers, an automatic helper that runs without your own Claude plan, email from your own address, and account deletion. The prices on the site are proposals and nobody is charged.

## The helper

The site keeps the list of work. A helper does it: a scheduled Claude Code session on your own Claude plan, so research costs nothing extra. It follows `playbooks/` and talks to the site through `tools/landfall.py`, which needs only Python.

1. In the site, open Settings and make a helper key.
2. In [Claude Code on the web](https://claude.ai/code), make an environment for this repository. Add the two lines from Settings, `LANDFALL_URL` and `LANDFALL_KEY`, to its environment variables, and allow it to reach that address and the sites it should read.
3. Make a scheduled task with this text: `Read playbooks/README.md and do the next piece of work on the Landfall list.`

A key works for one workspace and can be turned off at any time. It can add research and drafts. The database itself refuses it an agreed price, a yes to going live, an answer to a fix, and any change to people or limits, so a web page that tricks the helper cannot do those either.

## Run the site

Needs Node 22. No database, no Docker, no keys.

```bash
cd apps/web && npm ci
```

```bash
npm run dev
```

Open http://localhost:3000. With no sign-in service set, the account pages send people to the public chart.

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

## Put it online

The database and sign-in run on [Neon](https://neon.com), the site and API on [Vercel](https://vercel.com). `.env.example` explains each setting.

1. Set up the database. As the owner, run `uv run alembic upgrade head` in `services/api` against Neon's direct address. Nothing does this for you, so do it **before** new code that needs it goes live. On a new project, first create the API's role: `create role cashflow_api login password '...' nosuperuser nocreatedb nocreaterole nobypassrls;`
2. In the Neon Console, reset the password of `cashflow_api` and copy its pooled address. It can be pasted as Neon shows it.
3. Host `services/api`. On Vercel, make a project with that folder as its root; `vercel.json` holds the rest. It needs `DATABASE_URL`, `NEON_AUTH_BASE_URL` and `SITE_URL`. Never give it the owner's address.
4. Give the site `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET`, `API_URL` and `SITE_URL`. Accounts stay off until the first three are set.
5. In Neon's Auth settings, require email verification by code, add the site's address as a trusted domain, turn off localhost, and connect your own email sender. Neon's shared sender is for testing only.

Vercel gives a project several addresses, and Neon accepts sign-in from the trusted one only. `apps/web/src/lib/address.ts` sends visitors on the others to `SITE_URL`.

Vercel's free plan is for non-commercial use. Move to a paid plan before charging anyone.

## Tests

| What | Command | Folder |
| --- | --- | --- |
| Scoring, sums, wording, the bank file reader | `npm test` | `apps/web` |
| Lint and types | `npm run lint && npm run types` | `apps/web` |
| Public pages in a real browser | `npx playwright test public` (site running) | `apps/web` |
| Accounts and all six stages in a real browser, with the helper's own tool | `npx playwright test accounts` (everything running) | `apps/web` |
| API, privacy between workspaces, what the helper may not do | `uv run pytest` (database running) | `services/api` |

After changing the API's requests or answers, refresh its description and the site's types:

```bash
cd services/api && uv run python -c "import json; from app.main import app; print(json.dumps(app.openapi(), indent=1))" > openapi.json && cd ../../apps/web && npx openapi-typescript ../../services/api/openapi.json -o src/lib/api-types.ts
```

## How it fits together

- `apps/web`: Next.js. `src/art` is the drawing engine: WebGL that cuts each picture into engraved lines and draws the chart's islands. It loads after the page can be read, stops when off screen and holds still for people who ask for less motion. `src/lib/score.ts` is the only place a score is added up.
- `services/api`: FastAPI and Postgres. Each table refuses rows from other workspaces, using row-level security and a database role that cannot bypass it. The history is written by database triggers, and the API has no permission to edit it. Undo reads that history, and refuses if someone has changed the same thing since.
- `services/api/app/starter.json`: the first research, read on 26 December 2026. New workspaces get a copy, and the public chart shows it. `apps/web/src/lib/starter.json` is the same file, and a test keeps them equal.
- `apps/web/src/parts`: finished parts for the first app, kept here so their tests keep running.
- `playbooks`, `tools`: what the helper reads and runs.
- `infra`: local database and stand-in sign-in service.

This repository began as CashFlow OS, a cash forecast. The database, its role (`cashflow_api`), the `businesses` table that now holds workspaces, and the live address keep their old names, because renaming them would break the running site for no gain. The old forecast tables are still in the database and nothing uses them. The old code is in the history, up to commit `8179f30`.

## Known limits

- The first findings were read through search summaries. Open a link and check it before you spend money on it.
- Scores are judgements, and the yearly sum is not a forecast. Most small apps earn little.
- No rate limiting beyond the sign-in service's own.
- Real sign-up emails need your own email provider connected in Neon.
