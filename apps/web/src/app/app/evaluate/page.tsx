import type { Metadata } from "next";
import { Head } from "@/components/bits";
import { Evaluate } from "@/components/Evaluate";
import { Page } from "@/components/Page";
import { Work } from "@/components/Work";
import { getWorkspace } from "@/lib/api";

export const metadata: Metadata = { title: "Evaluate" };

export default async function Evaluating() {
  const { w } = await getWorkspace();
  return (
    <Page tint="blush">
      <Head a="Say what matters." b="Watch the order change." lead="Pull a line to give it more weight. Scores update as you move it."><Work w={w} stage="evaluate" /></Head>
      <Evaluate w={w} />
    </Page>
  );
}
