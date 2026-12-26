# Strategize

Write the plan for `run.opening_id`: the first version, the price, the buyer and how they find it.

## How to decide

- **Promise.** One sentence the buyer would repeat to a friend.
- **First version.** The fewest features that let one customer get the whole benefit once. Six is plenty. Everything else goes under `later`. Things people will ask for that would sink it go under `never`.
- **`ready` is true only for parts that already work in this repository:** sign-in with email codes, teams and roles, invites, change history with undo, each customer seeing only their own data, and reading a bank's CSV file.
- **Price.** Start from what this group pays today. Charge the way they budget: clubs by the year, solo businesses by the month. Say in `price_note` what you compared it with. Whole US dollars.
- **Costs.** Yearly hosting and AI costs for the first 100 customers. The free Vercel plan is for non-commercial use, so a paying product needs a paid plan. Include it.
- **Channels.** Two to six ways the first ten customers find it, cheapest first. Name the real place or group. `strength` is 1 to 5. No paid ads until people have paid.
- **Buyer.** Who pays, what their week is like and when they look for help. Mark guesses as guesses.

If a plan is already there, keep what still holds. An agreed price stays as agreed whatever you send, so say in the summary if you would now choose another.

## What to send

```json
{
  "summary": "First version has six parts, three of them ready. $149 a year against $299 for the two main rivals.",
  "plan": {
    "promise": "…",
    "customer": "club",
    "buyer": "…",
    "price": 149,
    "period": "year",
    "price_note": "…",
    "features": [{ "group": "first", "name": "…", "detail": "…", "ready": true }],
    "channels": [{ "name": "…", "detail": "…", "cost": "Free", "strength": 4 }],
    "hosting_cost": 240,
    "ai_cost": 120
  }
}
```
