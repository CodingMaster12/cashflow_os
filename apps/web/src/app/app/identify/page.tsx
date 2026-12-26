import type { Metadata } from "next";
import { Head } from "@/components/bits";
import { Identify } from "@/components/Identify";
import { Page } from "@/components/Page";
import { Work } from "@/components/Work";
import { getWorkspace } from "@/lib/api";
import { words } from "@/lib/stages";

export const metadata: Metadata = { title: "Identify" };

export default async function Identifying() {
  const { w } = await getWorkspace(), n = w.openings.filter(o => !o.dropped).length;
  return (
    <Page tint="butter">
      <Head a={`${words(n)} ${n === 1 ? "opening" : "openings"}`} b="on one chart" lead="Each island is a group that today’s products serve badly. The taller it stands, the better it scores."><Work w={w} stage="identify" /></Head>
      <Identify w={w} />
    </Page>
  );
}
