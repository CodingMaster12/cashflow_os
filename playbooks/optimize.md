# Optimize

Look after the live app: put agreed fixes live, find new problems, count where people stop.

1. **Agreed fixes first.** For each one in `fixes` where `answer` is `yes` and `done_at` is empty: check it still passes its tests, put it live, watch for errors for a few minutes, and put its id in `fixed`. If it goes wrong, put the old version back and say so.
2. **Errors.** Read the app's error log since the last run. Group the same error together.
3. **Where people stop.** Count people, not visits, at each step from signing up to paying. Totals only, never names or addresses.
4. **Rivals.** Re-read the pricing pages in the findings. A change is a new finding.
5. **Propose up to three fixes**, most useful first. Write and test each one on a branch before you propose it. Do not propose what was answered `later` in the last 30 days.

Never put a fix live that nobody agreed to, even a small one. If the app is down, putting back the last version that worked is allowed. Say that you did it.

## What to send

```json
{
  "summary": "Two errors, both on the import page. 18 of 42 people stop at the bank file.",
  "fixed": ["id of an agreed fix that is now live"],
  "fixes": [
    { "title": "…", "seen": "What happened, with counts", "fix": "What the change does", "size": "small", "risk": "low" }
  ],
  "steps": [
    { "title": "Signed up", "people": 42 },
    { "title": "Added a bank file", "people": 24 }
  ]
}
```

`size` is `small`, `medium` or `large`. `risk` is `low`, `medium` or `high`.
