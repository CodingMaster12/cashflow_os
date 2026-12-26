# Identify

Pair a business that already sells with a group it serves badly, and name one small difference.

## What makes an opening

- **A business that works today.** Name one or two products people pay for, with their prices.
- **A group it serves badly.** Narrow enough to find 20 of them this week. "Parents" is too wide. "Booster clubs that change treasurer every year" is right.
- **One small difference.** Something a small first version can do, that this group would notice on the first day. "Cheaper" and "uses AI" are not differences.
- **Two or more findings.** At least one complaint or demand finding, and at least one price or rival.

Leave out anything that needs a licence, holds customers' money, gives medical or legal advice, or is aimed at children under 13 directly. Those can be good businesses, but not cheap or low effort ones.

Do not repeat an opening in `work.json`, including ones marked `dropped`. A person dropped those on purpose. One to three new openings is a full run. None is fine if nothing is good enough: send only a summary, and any findings worth keeping.

Score each one as [evaluate](evaluate.md) says.

## What to send

```json
{
  "summary": "Two new openings. A third idea fell through because a free product already covers it.",
  "openings": [
    {
      "title": "Three to five words",
      "field": "act",
      "who": "Exactly which group",
      "today": "What they use now, with prices",
      "difference": "The one small difference, in one sentence",
      "scores": { "profit": 5, "demand": 6, "room": 6, "ease": 7, "paying": 6 },
      "why": { "profit": "…", "demand": "…", "room": "…", "ease": "…", "paying": "…" },
      "wrong": ["What would prove this wrong"],
      "test": "Ask 10 of them … Carry on only if 4 say they would pay $…",
      "findings": [
        { "field": "act", "kind": "complaint", "claim": "…", "source": "…", "url": "https://…", "trust": 2, "read_on": "2026-12-26" },
        { "field": "act", "kind": "price", "claim": "…", "source": "…", "url": "https://…", "trust": 3, "read_on": "2026-12-26" }
      ]
    }
  ]
}
```
