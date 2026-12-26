import type { Metadata } from "next";
import { Plans } from "@/components/Plans";
import { Foot, Top } from "@/components/Public";

export const metadata: Metadata = { title: "Prices" };
const ASKED = [
  ["Will I make money?", "Nobody can promise that. Most small apps earn little. Landfall shows its evidence, sets a cheap test first and tells you when to stop."],
  ["Who does the work?", "A helper you connect. It is a Claude Code session on your own Claude plan, running on a schedule. It gets a key that can add research and drafts, and nothing else."],
  ["Who owns the app?", "You do. The code sits in your own GitHub account and keeps running if you leave."],
  ["How much work is it for me?", "Plan for two to five hours a week at the start, mostly talking to customers. Later, the Today page lists the few decisions waiting for you."],
  ["What does it never do?", "It never spends money, emails customers or puts anything live without your yes."],
];

export default function Page() {
  return (
    <div data-tint="sky">
      <Top flat />
      <main id="main" className="band first"><div className="in"><Plans as="h1" />
        <div className="two far"><h2 className="h">Before <b>you ask</b></h2><ul className="lst">{ASKED.map(([q, a]) => <li key={q}><h3 className="h2 less">{q}</h3><p>{a}</p></li>)}</ul></div></div></main>
      <Foot />
    </div>
  );
}
