import type { Metadata } from "next";
import Link from "next/link";
import { Bars, Head } from "@/components/bits";
import { Page } from "@/components/Page";
import { getWorkspace } from "@/lib/api";
import { needs, standing } from "@/lib/needs";
import { STAGES, words } from "@/lib/stages";

export const metadata: Metadata = { title: "Today" };

export default async function Today() {
  const { w } = await getWorkspace(), list = needs(w), lines = standing(w), n = list.length;
  return (
    <Page tint="blush">
      <Head a={n ? `${words(n)} ${n === 1 ? "thing" : "things"}` : "Nothing"} b={n > 1 ? "need you" : "needs you"} lead={n ? "The rest can wait, or runs without you." : "You are up to date. Anything that needs a decision shows up here."} />
      {n > 0 && <ul className="lst">{list.map(i => <li key={i.title} className="need"><div><h2 className="h2">{i.title}</h2><p>{i.detail}</p></div><Link className="btn s" href={i.href}>{i.button}</Link></li>)}</ul>}
      <h2 className="h mid inline">Where <b>things stand</b></h2>
      <ol className="rows">{STAGES.map(([k, name], i) => <li key={k}><Bars n={i} /><div><h3 className="h2">{name}</h3><p>{lines[i]}</p></div><Link className="txt" href={`/app/${k}`}>Open<span className="skip"> {name}</span></Link></li>)}</ol>
    </Page>
  );
}
