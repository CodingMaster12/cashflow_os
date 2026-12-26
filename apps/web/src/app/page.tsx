import Link from "next/link";
import type { CSSProperties } from "react";
import { Art } from "@/components/Art";
import { Bars, FindingRow } from "@/components/bits";
import { BriefDraft } from "@/components/Brief";
import { Hero } from "@/components/Hero";
import { Nine } from "@/components/Nine";
import { Plans } from "@/components/Plans";
import { Foot } from "@/components/Public";
import { StageLine } from "@/components/StageLine";
import { STAGES } from "@/lib/stages";
import { FINDINGS } from "@/lib/starter";

const Band = ({ bg, children }: { bg: string; children: React.ReactNode }) => <section className="band" style={{ "--bg": `var(--${bg})` } as CSSProperties}><div className="in">{children}</div></section>;
const ALONE = ["Reads and re-checks sources every week", "Scores, compares and writes plans", "Writes code and tests in a private copy", "Finds errors and drafts the fixes"];
const ASKS = ["Which opening to build", "The price and the name", "Anything that goes live or emails a customer", "Any spending, even a dollar"];

export default function Page() {
  return (
    <>
      <Hero />
      <StageLine travel />
      <Band bg="aqua"><div className="two"><h2 className="h cutin">Building is easy now. <b>Choosing is not.</b></h2>
        <div className="letter"><p>Anyone can have an app made in a weekend. Earning from it is another matter. <a href="https://www.shno.co/marketing-statistics/micro-saas-launch-statistics" target="_blank" rel="noopener noreferrer">One set of 2026 figures</a> puts about 70% of very small software businesses under $1,000 a month.</p>
          <p>So Landfall starts by looking. It reads prices, reviews, rules and complaints in fintech, education and physical activity. It keeps a link to every claim, including the ones that argue against an idea.</p>
          <p>Then it scores each opening, writes the plan and builds the one you pick. You approve the choice, the price and anything that goes live.</p>
          <p className="note">No tool can promise income. This one shows its evidence and says what would prove it wrong.</p></div></div></Band>
      <Band bg="butter"><div className="two middle"><figure className="pic"><Art scene="lens" label="The cut glass lens of the lighthouse" /></figure>
        <div><h2 className="h cutin">Every claim <b>keeps its link</b></h2><p className="lead gap">Three dots mean a first-hand source. One means a blog or a seller, so trust it less.</p><ul className="lst">{[0, 3, 8].map(n => <FindingRow key={n} f={FINDINGS[n]} />)}</ul><Link className="txt" href="/chart#findings">Read all {FINDINGS.length} findings</Link></div></div></Band>
      <Band bg="white"><h2 className="h cutin inline">Six stages, <b>one after another</b></h2>
        <ol className="rows gap">{STAGES.map(([k, n, d], i) => <li key={k} id={k}><Bars n={i} /><div><h3 className="h2">{n}</h3><p>{d}</p></div></li>)}</ol></Band>
      <Band bg="lilac"><h2 className="h cutin inline">Nine openings, <b>one in front</b></h2><Nine /></Band>
      <Band bg="mint"><h2 className="h cutin">It does the rowing. <b>You hold the map.</b></h2>
        <div className="lists"><div><h3 className="h2">Landfall does this alone</h3><ul>{ALONE.map(x => <li key={x}>{x}</li>)}</ul></div><div><h3 className="h2">You say yes first</h3><ul>{ASKS.map(x => <li key={x}>{x}</li>)}</ul></div></div>
        <p className="note gap">The work is done by a helper you connect: a Claude Code session on your own plan, running on a schedule you set. Until you connect one, you can read and score the openings that are already here.</p></Band>
      <Band bg="sky"><Plans as="h2" /></Band>
      <div className="slip"><Art scene="slip" label="A boat half built on a slipway, with one builder on the scaffold" /></div>
      <Band bg="blush"><div className="two"><div><h2 className="h cutin">Tell it <b>where to look</b></h2><p className="lead gap">Four answers are enough for the first search. You can change them later.</p></div><BriefDraft /></div></Band>
      <Foot />
    </>
  );
}
