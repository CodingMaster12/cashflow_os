import Link from "next/link";
import { Head } from "./bits";
import { Page } from "./Page";

/** For the last three stages, before an opening is chosen. */
export const NoChoice = ({ tint, then }: { tint: "lilac" | "sky" | "mint"; then: string }) => (
  <Page tint={tint}><Head a="Choose an opening" b="first" lead={then} /><div className="row"><Link className="btn" href="/app/evaluate">Compare the openings</Link></div></Page>
);
