# Evaluate

Score openings from what is known now. The person sets the weights, so score each line on its own and never aim for a total.

| Score | 0 to 3 | 4 to 6 | 7 to 10 |
| --- | --- | --- | --- |
| `profit` | Costs eat the price | Some left over | Most of the price is left |
| `demand` | Rare or a one-off | Regular, or many people now and then | Many people, often |
| `room` | A good cheap product exists | Products exist and fit badly | Nobody serves this group |
| `ease` | Needs approvals, hardware or a partner | A few hard parts | Small and safe with parts we have |
| `paying` | Expects it free | Pays for something near it | Pays for this kind of tool today |

- A score above 7 needs a finding with trust 2 or 3 behind it.
- A finding marked `wrong` counts for nothing.
- Change a score only when a finding gives a reason. Say which in `why`.
- `wrong` lists one to six things that would prove the idea bad. Keep the ones that still stand.
- Re-score every opening that is not dropped, or only `run.opening_id` if it is set. Leave out the ones that did not change.

## What to send

```json
{
  "summary": "Room for the referee desk fell from 4 to 3 because a free tool added payouts.",
  "scores": [
    {
      "opening_id": "id from work.json",
      "scores": { "profit": 5, "demand": 5, "room": 3, "ease": 6, "paying": 5 },
      "why": { "profit": "…", "demand": "…", "room": "…", "ease": "…", "paying": "…" },
      "wrong": ["…"]
    }
  ]
}
```

New facts found on the way can go in `findings`, as in [research](research.md).
