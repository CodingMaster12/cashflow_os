import type { Metadata } from "next";
import { Head } from "@/components/bits";
import { Foot, Top } from "@/components/Public";
import { PublicChart } from "@/components/PublicChart";
import { showDay } from "@/lib/dates";
import { READ_ON } from "@/lib/starter";

export const metadata: Metadata = { title: "The chart", description: "Nine groups that today’s products serve badly, scored five ways, with a link behind every claim." };

export default async function Page({ searchParams }: PageProps<"/chart">) {
  const { see } = await searchParams;
  return (
    <div data-tint="butter">
      <Top flat />
      <main id="main" className="page"><Head a="Nine openings" b="on one chart" lead={`Each island is a group that today’s products serve badly. The taller it stands, the better it scores. Read on ${showDay(READ_ON)}, mostly through search summaries, so open a link and check it before you spend money on it.`} />
        <PublicChart key={String(see)} see={typeof see === "string" ? see : undefined} /></main>
      <Foot />
    </div>
  );
}
