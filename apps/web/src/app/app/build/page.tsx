import type { Metadata } from "next";
import { Art } from "@/components/Art";
import { Head } from "@/components/bits";
import { GoLive } from "@/components/GoLive";
import { NoChoice } from "@/components/NoChoice";
import { Page } from "@/components/Page";
import { Work } from "@/components/Work";
import { getWorkspace } from "@/lib/api";
import { words } from "@/lib/stages";
import type { BuildItem } from "@/lib/types";

export const metadata: Metadata = { title: "Build" };
const STATE: Record<BuildItem["state"], string> = { reused: "Reused", done: "New", now: "Building", next: "Next", failed: "Failed" };
const CHECK: Record<BuildItem["state"], string> = { ...STATE, reused: "Passed", done: "Passed", now: "Running", next: "Not run yet" };

export default async function Build() {
  const { w } = await getWorkspace(), o = w.openings.find(i => i.id === w.brief.chosen_opening), plan = w.plans.find(p => p.opening_id === o?.id);
  if (!o) return <NoChoice tint="sky" then="The build starts from a chosen opening, a written plan and a price you agreed." />;
  const mine = w.build.filter(i => i.opening_id === o.id), checks = mine.filter(i => i.kind === "check"), started = mine.some(i => i.kind === "part");
  // Before anything is built, the plan's first version is the list of parts.
  const parts = started ? mine.filter(i => i.kind === "part") : (plan?.features ?? []).filter(f => f.group === "first").map(f => ({ title: f.name, detail: f.detail, state: f.ready ? "reused" as const : "next" as const })), made = parts.filter(i => i.state === "reused" || i.state === "done").length;
  return (
    <Page tint="sky">
      {started
        ? <Head a={`${words(made)} of ${words(parts.length).toLowerCase()} parts`} b="are in place" lead={plan?.preview_url ? "You can try the preview now. Only people with its link can open it." : "The preview appears here when there is something to try."}><Work w={w} stage="build" /></Head>
        : <Head a="Nothing is" b="built yet" lead={!plan ? "The plan comes first." : !plan.price_agreed_at ? "The build starts once you agree the price." : `${words(made)} of the first version’s parts can be reused from the code this site already runs on.`}><Work w={w} stage="build" off={!plan?.price_agreed_at} /></Head>}
      <div className="split even">
        <section><h2 className="h2">{started ? "Parts" : "Parts of the first version"}</h2>{parts.length ? <ul>{parts.map(p => <li key={p.title} className={`plank ${p.state}`}><i aria-hidden="true" /><div><b>{p.title}</b>{p.detail && <><br /><span className="small">{p.detail}</span></>}</div><span className="small">{started || p.state === "next" ? STATE[p.state] : "Can be reused"}</span></li>)}</ul> : <p>They are listed here once the plan is written.</p>}</section>
        <section><h2 className="h2">Before it goes live</h2>{plan?.preview_url && <div className="set"><div><b>Preview</b><br /><span className="small">Opens in a new tab.</span></div><a className="btn alt s" href={plan.preview_url} target="_blank" rel="noopener noreferrer">Try it</a></div>}
          {checks.map(c => <div key={c.title} className="set"><div><b>{c.title}</b><br /><span className="small">{c.detail}</span></div><span className={`kind${c.state === "failed" ? " against" : ""}`}>{CHECK[c.state]}</span></div>)}
          {!checks.length && <p className="set">Automatic tests, privacy checks and small-screen checks are listed here as they run.</p>}
          {plan && <GoLive w={w} plan={plan} failed={checks.some(c => c.state === "failed")} />}</section>
      </div>
      <div className="slip framed"><Art scene="slip" label="A boat half built on a slipway" /></div>
    </Page>
  );
}
