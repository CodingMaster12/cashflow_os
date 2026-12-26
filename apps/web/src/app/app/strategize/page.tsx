import type { Metadata } from "next";
import Link from "next/link";
import { Dots, Head } from "@/components/bits";
import { NoChoice } from "@/components/NoChoice";
import { Page } from "@/components/Page";
import { PricePanel } from "@/components/PricePanel";
import { Tally } from "@/components/Tally";
import { Work } from "@/components/Work";
import { getWorkspace } from "@/lib/api";

export const metadata: Metadata = { title: "Strategize" };
const GROUPS = [["first", "First version"], ["later", "After first customers"], ["never", "Leave out"]] as const;

export default async function Strategize() {
  const { w } = await getWorkspace(), o = w.openings.find(i => i.id === w.brief.chosen_opening), plan = w.plans.find(p => p.opening_id === o?.id);
  if (!o) return <NoChoice tint="lilac" then="The plan is written for one opening: its features, its price, who buys it and how they find it." />;
  if (!plan) return <Page tint="lilac"><Head a="The plan is" b="not written yet" lead={`Your helper writes it for ${o.title}. You can start the test below without waiting.`}><Work w={w} stage="strategize" /></Head><Tally w={w} o={o} /></Page>;
  return (
    <Page tint="lilac">
      <Head a="The plan for the" b={o.title} lead={plan.promise}><Work w={w} stage="strategize" />{plan.price_agreed_at && <Link className="btn" href="/app/build">See the build</Link>}</Head>
      <div className="split"><div className="stack">
        <Tally w={w} o={o} />
        <section className="lists three flush">{GROUPS.map(([k, n]) => { const mine = plan.features.filter(f => f.group === k); return mine.length > 0 && <div key={k}><h2 className="h2">{n}</h2><ul className="feat">{mine.map(f => <li key={f.name}><b>{f.name}</b>{f.ready && <span className="kind">Already built</span>}<br /><span className="small">{f.detail}</span></li>)}</ul></div>; })}</section>
        <section><h2 className="h mid inline">Who buys, <b>and how they find it</b></h2><p className="lead">{plan.buyer}</p>
          <ul className="lst gap">{plan.channels.map(c => <li key={c.name} className="need"><div><h3 className="h2 less">{c.name}</h3><p>{c.detail}</p></div><div className="end"><Dots n={c.strength} of={5} label={`Strength ${c.strength} of 5`} /><br /><span className="small">{c.cost}</span></div></li>)}</ul></section>
      </div><PricePanel key={plan.price} w={w} plan={plan} /></div>
    </Page>
  );
}
