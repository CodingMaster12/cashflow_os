import type { Metadata } from "next";
import { Head } from "@/components/bits";
import { Findings } from "@/components/Findings";
import { Page } from "@/components/Page";
import { Work } from "@/components/Work";
import { api, getWorkspace } from "@/lib/api";
import { count } from "@/lib/stages";
import type { Finding } from "@/lib/types";

export const metadata: Metadata = { title: "Research" };

export default async function Research() {
  const { w } = await getWorkspace(), findings = await api<Finding[]>(`/workspaces/${w.id}/findings`);
  return (
    <Page tint="aqua">
      <Head a={`${count(w.findings, "finding")},`} b="each with its link" lead="A finding is one claim from one page. Open the link and check it before you spend money on it."><Work w={w} stage="research" /></Head>
      <Findings w={w} findings={findings} />
    </Page>
  );
}
