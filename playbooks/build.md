# Build

Build the first version of the plan, a few parts at a time, in a private copy.

## Before you start

- The price has to be agreed. The site will not hand out this work before that.
- The app lives in **its own GitHub repository**, owned by the person. If this session has no such repository, hand the work back and ask them to make one: `fail RUN_ID "Make an empty private repository on GitHub for the app and add it to this environment."`
- If the note says to put the agreed preview live, do only that. Check that `plan.live_agreed_at` is set and that `plan.preview_url` is what you are about to release. If either is not so, hand it back.

## Parts you can copy from this repository

| Part | Where |
| --- | --- |
| Sign-in, email codes, password reset | `apps/web/src/lib/auth.ts`, `apps/web/src/app/actions/auth.ts`, `apps/web/src/components/AuthForms.tsx`, `apps/web/src/proxy.ts` |
| Teams, roles, invites | `services/api/app/api/team.py`, `apps/web/src/components/People.tsx` |
| Change history and undo | `services/api/app/services/undo.py`, `apps/web/src/lib/audit.ts` |
| Each customer sees only their own data | row rules in `services/api/migrations`, `services/api/tests/test_isolation.py` |
| Bank CSV reader | `apps/web/src/parts/bank-file.ts` and its tests |

## How to work

1. Build in the order of `plan.features` where `group` is `first`. Finish one part, with tests, before the next.
2. Give the app its own name and look. Do not copy Landfall's pages.
3. Store as little about people as the feature needs. Never put real customer data in tests.
4. Keep to free plans while there are no paying customers. If a part needs a paid service, leave it as `next` and say so.
5. Push to a branch and let it deploy as a preview. Do not merge to the live branch.
6. Run the checks below on the preview, and report what happened, including failures.

Checks to run and list: automatic tests, one customer cannot open another's data, works by keyboard alone, fits a 360 pixel wide screen, no page logs an error.

## What to send

Send the whole list each time, not only what changed.

```json
{
  "summary": "The monthly check works. The handover book is next. One test fails on the import page.",
  "build": {
    "parts": [{ "title": "Bank file import", "detail": "Copied, and renamed for clubs", "state": "reused" }],
    "checks": [{ "title": "One club cannot open another’s books", "detail": "Tried from 3 accounts, refused each time", "state": "done" }],
    "preview_url": "https://…"
  }
}
```

`state` is `reused`, `done`, `now`, `next` or `failed`. Leave `preview_url` out until there is something to try. A new address takes back an earlier yes, because the person agreed to a different page.
