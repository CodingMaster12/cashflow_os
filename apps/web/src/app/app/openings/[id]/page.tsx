import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Head } from "@/components/bits";
import { Choose } from "@/components/Choose";
import { Mark } from "@/components/Mark";
import { OpeningCase, OpeningWhy } from "@/components/OpeningParts";
import { Page } from "@/components/Page";
import { api, getWorkspace } from "@/lib/api";
import { mayEdit } from "@/lib/may";
import { total } from "@/lib/score";
import type { Finding } from "@/lib/types";

type Props = PageProps<"/app/openings/[id]">;
const find = async (params: Props["params"]) => { const { id } = await params, { w } = await getWorkspace(); return { w, o: w.openings.find(i => i.id === id) }; };

export async function generateMetadata({ params }: Props): Promise<Metadata> { return { title: (await find(params)).o?.title }; }

export default async function OneOpening({ params }: Props) {
  const { w, o } = await find(params);
  if (!o) notFound();
  const findings = (await api<Finding[]>(`/workspaces/${w.id}/findings`)).filter(f => f.opening_id === o.id), cut = o.title.lastIndexOf(" ");
  return (
    <Page tint="butter">
      <Head a={o.title.slice(0, Math.max(cut, 0))} b={o.title.slice(cut + 1)} lead={o.difference}><Choose w={w} o={o} /></Head>
      <div className="split"><OpeningCase o={o} findings={findings} end={mayEdit(w) ? f => <Mark w={w.id} id={f.id} wrong={f.wrong} /> : undefined} /><OpeningWhy o={o} total={total(o.scores, w.brief.weights)} /></div>
    </Page>
  );
}
