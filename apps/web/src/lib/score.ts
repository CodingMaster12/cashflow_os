import type { Opening, Plan } from "./types";
import { CRITERIA, type Points } from "./stages";

/** Out of 100: each score counts as much as its weight says. */
export function total(scores: Points, weights: Points): number {
  const all = CRITERIA.reduce((n, [k]) => n + weights[k], 0);
  return all ? Math.round(CRITERIA.reduce((n, [k]) => n + scores[k] * weights[k], 0) / all * 10) : 0;
}

export type Ranked = Opening & { total: number };
/** Best first. Equal scores keep the order they arrived in, and dropped ones are left out. */
export const ranked = (openings: Opening[], weights: Points): Ranked[] =>
  openings.filter(o => !o.dropped).map((o, n) => ({ ...o, total: total(o.scores, weights), n })).sort((a, b) => b.total - a.total || a.n - b.n);

/** How high each island stands. The spread is stretched, so a few points' difference can be seen. */
export function heights(totals: number[]): number[] {
  const lo = Math.min(...totals), hi = Math.max(...totals);
  return totals.map(v => .42 + (hi === lo ? .3 : (v - lo) / (hi - lo) * .6));
}

/** A year at a price and a number of customers. A sum, not a forecast. Dollars. */
export function year(plan: Pick<Plan, "period" | "hosting_cost" | "ai_cost">, price: number, customers: number) {
  const payments = customers * (plan.period === "month" ? 12 : 1), sales = payments * price;
  // Stripe's listed US rates in December 2026: 2.9% + 30 cents a payment, and 0.7% for subscriptions.
  const fees = sales * .029 + payments * .3 + sales * .007;
  return { sales, fees, left: sales - fees - plan.hosting_cost - plan.ai_cost };
}

/** A range to slide a price through. The proposed price is always one of its steps, or the browser would move it. */
export function priceRange(price: number): { min: number; max: number; step: number } {
  const step = price >= 100 ? 5 : 1;
  return { min: price - Math.floor(price * 2 / 3 / step) * step, max: price + Math.ceil(price / step) * step, step };
}
