import type { Metadata } from "next";
import { Head } from "@/components/bits";
import { Fixes } from "@/components/Fixes";
import { NoChoice } from "@/components/NoChoice";
import { Page } from "@/components/Page";
import { Work } from "@/components/Work";
import { getWorkspace } from "@/lib/api";
import { showDay } from "@/lib/dates";
import { dollars, words } from "@/lib/stages";

export const metadata: Metadata = { title: "Optimize" };

export default async function Optimize() {
  const { w } = await getWorkspace(), o = w.openings.find(i => i.id === w.brief.chosen_opening), plan = w.plans.find(p => p.opening_id === o?.id);
  if (!o) return <NoChoice tint="mint" then="Fixes start once an app is live and people are using it." />;
  const fixes = w.fixes.filter(f => f.opening_id === o.id), open = fixes.filter(f => !f.answer && !f.done_at).length, steps = w.steps.filter(s => s.opening_id === o.id), most = Math.max(1, ...steps.map(s => s.people)), live = plan?.live_agreed_at;
  return (
    <Page tint="mint">
      {live || fixes.length ? <Head a={`${words(open)} ${open === 1 ? "fix" : "fixes"}`} b={open === 0 ? "waiting" : open === 1 ? "is ready for your yes" : "are ready for your yes"} lead="Each is tested on a private copy. Nothing changes for customers until you agree."><Work w={w} stage="optimize" off={!live} /></Head>
        : <Head a="Nothing is live," b="so nothing to fix" lead="Once your app is live, your helper looks for errors and for the step where people give up. It writes the fix, tests it and asks you here." />}
      <div className="split">
        {fixes.length ? <Fixes w={w} fixes={fixes} /> : <section><h2 className="h2">What it will watch</h2><ul className="lst"><li>Errors people run into, with the page and the time.</li><li>How many people reach each step, from signing up to paying.</li><li>What rivals charge, checked against the plan.</li></ul></section>}
        <aside className="stack less"><div className="sheet"><h2 className="h2">Where people stop</h2>{steps.length ? <><ul className="fun">{steps.map(s => <li key={s.title}><span className="k">{s.title}</span><div className="meter"><i style={{ width: `${s.people / most * 100}%` }} /></div><b>{s.people}</b></li>)}</ul><p className="small">Counted {showDay(steps[0].counted_on)}</p></> : <p>No counts yet. They come from the app itself once it is live.</p>}</div>
          <div className="sheet"><h2 className="h2">Spent this month</h2><p><b>{w.spent_cents ? `$${(w.spent_cents / 100).toFixed(2)}` : "Nothing"}</b> of a {dollars(w.brief.monthly_limit)} limit.</p><p className="small">Work done on your own Claude plan costs nothing extra here.</p></div></aside>
      </div>
    </Page>
  );
}
