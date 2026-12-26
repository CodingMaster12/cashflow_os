"use client";
import Link from "next/link";
import { useState } from "react";
import { ranked } from "@/lib/score";
import { FIRST_WEIGHTS } from "@/lib/stages";
import { FINDINGS, OPENINGS } from "@/lib/starter";
import { Chart } from "./Chart";
import { FindingList } from "./FindingList";
import { OpeningCase, OpeningSide } from "./OpeningParts";

const LIST = ranked(OPENINGS, FIRST_WEIGHTS);

export function PublicChart({ see }: { see?: string }) {
  const [id, pick] = useState(LIST.some(o => o.id === see) ? see! : LIST[0].id), o = LIST.find(i => i.id === id)!;
  return (
    <>
      <div className="split"><Chart openings={LIST} picked={id} onPick={pick} label="Openings drawn as islands. Choose one to read about it." />
        <OpeningSide o={o}><Link className="btn s" href="/signup">Start with this one</Link></OpeningSide></div>
      <div className="far"><OpeningCase o={o} findings={FINDINGS.filter(f => f.opening_id === id)} /></div>
      <section id="findings" className="far"><h2 className="h inline">All {FINDINGS.length} findings, <b>each with its link</b></h2><div className="gap"><FindingList findings={FINDINGS} openings={OPENINGS} href={x => `/chart?see=${x}`} /></div></section>
    </>
  );
}
