# Research

Find new facts about what small groups pay for, what they complain about and what is changing.

## Where to look

Only the fields in `brief.fields`: `fin` is money and bookkeeping, `edu` is education, `act` is physical activity. `brief.knows` says what the person knows well, so start near it. If the run has a note, do that first.

1. **Check what is there.** Open the pages behind findings older than 60 days that tie to an opening still on the list. If a price or a fact changed, add a new finding with today's date and say what it was before.
2. **Prices and rivals.** Read pricing pages first-hand. Note the price, the unit and what the cheapest plan leaves out.
3. **Complaints.** Look for the same complaint from different people in review sites, forums and app stores. One angry review is not a pattern.
4. **Demand.** Counts from official bodies, registries and published surveys. Prefer the original over an article about it.
5. **Rules.** New laws, deadlines and forms that force a group to do something by a date.
6. **Against.** At least one in five findings should argue against an opening on the list. If you looked and found nothing, say so in the summary.

Between 5 and 15 good findings make a full run. Fewer true ones beat more weak ones.

## What to send

```json
{
  "summary": "Read 14 pages. MoneyMinder now costs $299 a year, up from $279. One review site would not load.",
  "findings": [
    {
      "opening_id": null,
      "field": "fin",
      "kind": "price",
      "claim": "One sentence that is true on its own, with the number and the unit.",
      "source": "Name of the site or body",
      "url": "https://the-exact-page",
      "trust": 3,
      "read_on": "2026-12-26"
    }
  ]
}
```

- `kind`: `price`, `complaint`, `demand`, `rule`, `rival` or `against`.
- `trust`: 3 for the first-hand page, 2 for a review site or the press, 1 for a blog or anyone selling something.
- `opening_id`: the id from `work.json` when the finding is about that opening. Otherwise `null`.
- `url`: the page you read, starting with `https://`. Not a search page. If you only saw a search summary, open the page. If it will not open, use trust 1 and say so in the claim.
