import { ranked } from "./score";
import { count, dollars, TEST_PASS, TEST_SIZE, words } from "./stages";
import type { Workspace } from "./types";

export type Need = { title: string; detail: string; href: string; button: string };

/** What is waiting for a person right now, most urgent first. Everything else can run without them. */
export function needs(w: Workspace): Need[] {
  const out: Need[] = [], b = w.brief;
  if (!b) return out;
  const chosen = w.openings.find(o => o.id === b.chosen_opening), plan = w.plans.find(p => p.opening_id === chosen?.id), best = ranked(w.openings, b.weights)[0];
  const open = w.fixes.filter(f => f.opening_id === chosen?.id && !f.answer && !f.done_at).length;
  if (w.helper_ready === false) out.push({ title: "Connect a helper", detail: "It does the searching, writing and building. Until then, only what is already here can be read.", href: "/app/settings#helper", button: "Connect one" });
  if (!chosen) {
    if (best) out.push({ title: "Choose what to build", detail: `${best.title} leads with ${best.total} out of 100.`, href: "/app/evaluate", button: "Compare them" });
    return out;
  }
  if (plan) {
    if (chosen.asked < TEST_SIZE && !plan.live_agreed_at) out.push({ title: "Ask ten people first", detail: `${words(chosen.asked)} asked so far. It costs nothing and can save months.`, href: "/app/strategize#test", button: "Keep the tally" });
    else if (chosen.said_yes < TEST_PASS && !plan.live_agreed_at) out.push({ title: "Think again about this one", detail: `${chosen.said_yes} of ${chosen.asked} people would pay. The test asked for ${TEST_PASS}.`, href: "/app/evaluate", button: "Compare the others" });
    if (!plan.price_agreed_at) out.push({ title: "Agree the price", detail: `${dollars(plan.price)} a ${plan.period} is proposed. The build starts from it.`, href: "/app/strategize#price", button: "Look at the price" });
    if (plan.preview_url && !plan.live_agreed_at) out.push({ title: "Try the preview", detail: "It goes live only when you say so.", href: "/app/build", button: "Open the build" });
  }
  if (open) out.push({ title: open === 1 ? "Answer one fix" : `Answer ${words(open).toLowerCase()} fixes`, detail: "Each was tested on a private copy.", href: "/app/optimize", button: open === 1 ? "See the fix" : "See the fixes" });
  return out;
}

/** One line for each stage, saying where it stands. */
export function standing(w: Workspace): string[] {
  const b = w.brief!, list = ranked(w.openings, b.weights), chosen = w.openings.find(o => o.id === b.chosen_opening), plan = w.plans.find(p => p.opening_id === chosen?.id);
  const parts = w.build.filter(i => i.opening_id === chosen?.id && i.kind === "part"), made = parts.filter(i => i.state === "done" || i.state === "reused").length, fixes = w.fixes.filter(f => f.opening_id === chosen?.id && !f.done_at).length;
  return [
    `${count(w.findings, "finding")}, ${w.against} against the ideas.`,
    `${count(list.length, "opening")} on the list.`,
    list[0] ? `${list[0].title} is first at ${list[0].total}.` : "Nothing to score yet.",
    !chosen ? "Waits for your choice." : !plan ? "The plan is being written." : plan.price_agreed_at ? `Priced at ${dollars(plan.price)} a ${plan.period}.` : "The plan is ready. The price is not agreed.",
    parts.length ? `${made} of ${parts.length} parts are in place.` : plan?.price_agreed_at ? "Ready to start." : "Waits for an agreed price.",
    plan?.live_agreed_at ? (fixes ? `${count(fixes, "fix", "fixes")} drafted.` : "Nothing to fix.") : "Starts once something is live.",
  ];
}
