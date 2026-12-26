import { expect, it } from "vitest";
import { readDraft } from "./draft";
import { needs, standing } from "./needs";
import { nextPath } from "./next-path";
import { heights, priceRange, ranked, total, year } from "./score";
import { FIRST_WEIGHTS, PLACES } from "./stages";
import { FINDINGS, FIRST_PLAN, OPENINGS } from "./starter";
import type { Fix, Plan, Workspace } from "./types";

it("scores the starting research in the order the site promises", () => {
  expect(ranked(OPENINGS, FIRST_WEIGHTS).map(o => o.total)).toEqual([68, 63, 60, 58, 56, 55, 51, 49, 44]);
});
it("follows the weights", () => {
  const only = { profit: 0, demand: 0, room: 0, ease: 50, paying: 0 };
  expect(total(OPENINGS[0].scores, only)).toBe(OPENINGS[0].scores.ease * 10);
  expect(total(OPENINGS[0].scores, { ...only, ease: 0 })).toBe(0);
});
it("leaves dropped openings out", () => expect(ranked([{ ...OPENINGS[0], dropped: true }, OPENINGS[1]], FIRST_WEIGHTS)).toHaveLength(1));
it("keeps every island above water, even when all score the same", () => {
  for (const list of [[44, 68], [50, 50], [70]]) for (const h of heights(list)) { expect(h).toBeGreaterThan(.3); expect(h).toBeLessThanOrEqual(1.02); }
});
it("adds up a year, fees and all", () => {
  const y = year({ period: "year", hosting_cost: 240, ai_cost: 120 }, 100, 10);
  expect(y.sales).toBe(1000); expect(y.fees).toBeCloseTo(29 + 3 + 7); expect(y.left).toBeCloseTo(1000 - 39 - 360);
  expect(year({ period: "month", hosting_cost: 0, ai_cost: 0 }, 10, 1).sales).toBe(120);
});
it("always lets the slider reach the proposed price", () => {
  for (const p of [1, 7, 19, 149, 299, 5000]) { const { min, max, step } = priceRange(p); expect(min).toBeGreaterThan(0); expect(min).toBeLessThanOrEqual(p); expect(max).toBeGreaterThan(p); expect((p - min) % step).toBe(0); }
});
it("has a link for every finding and a place for every opening", () => {
  expect(FINDINGS.every(f => f.url.startsWith("https://"))).toBe(true);
  expect(new Set(OPENINGS.map(o => o.place)).size).toBe(PLACES.length);
  expect(FIRST_PLAN.price).toBeGreaterThan(0);
});

const [a] = OPENINGS;
const brief = { fields: ["fin"], hours: "2_to_5", budget: "nothing", knows: "", weights: FIRST_WEIGHTS, weekly_search: false, build_alone: false, monthly_limit: 0, chosen_opening: null } as unknown as NonNullable<Workspace["brief"]>;
const base = { id: "w", name: "W", role: "owner", brief, openings: OPENINGS, plans: [], build: [], fixes: [], steps: [], runs: [], findings: 24, against: 2, spent_cents: 0, helper_ready: true } as unknown as Workspace;
const plan = { opening_id: a.id, customer: "club", price: 149, period: "year", price_agreed_at: null, preview_url: null, live_agreed_at: null } as unknown as Plan;
const titles = (w: Partial<Workspace>) => needs({ ...base, ...w }).map(n => n.title);

it("lists only what is waiting for a person", () => {
  expect(titles({ helper_ready: false })).toEqual(["Connect a helper", "Choose what to build"]);
  const chosen = { brief: { ...brief, chosen_opening: a.id } };
  expect(titles(chosen)).toEqual([]);
  expect(titles({ ...chosen, plans: [plan] })).toEqual(["Ask ten people first", "Agree the price"]);
  const asked = [{ ...a, asked: 10, said_yes: 1 }];
  expect(titles({ ...chosen, openings: asked, plans: [{ ...plan, price_agreed_at: "2026-12-26T00:00:00Z", preview_url: "https://x" }] })).toEqual(["Think again about this one", "Try the preview"]);
  expect(titles({ ...chosen, plans: [{ ...plan, price_agreed_at: "x", preview_url: "https://x", live_agreed_at: "x" }], fixes: [{ opening_id: a.id, answer: null, done_at: null } as unknown as Fix] })).toEqual(["Answer one fix"]);
});
it("says where all six stages stand", () => { expect(standing(base)).toHaveLength(6); expect(standing(base)[2]).toBe("Club treasurer’s handover is first at 68."); });
it("ignores kept answers that do not make sense", () => {
  expect(readDraft(null)).toBeUndefined(); expect(readDraft("{")).toBeUndefined(); expect(readDraft('{"fields":["x"],"hours":"over_5","budget":"nothing"}')).toBeUndefined();
  expect(readDraft('{"fields":["fin","x"],"hours":"over_5","budget":"nothing","knows":"books"}')).toEqual({ fields: ["fin"], hours: "over_5", budget: "nothing", knows: "books" });
});
it("only sends people to this site’s own pages", () => { expect(nextPath("/invite/abc")).toBe("/invite/abc"); expect(nextPath("//evil.example")).toBe("/app"); expect(nextPath("https://evil.example")).toBe("/app"); });
