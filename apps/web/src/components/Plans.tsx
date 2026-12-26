import Link from "next/link";
import { PLANS } from "@/lib/stages";

/** What each plan would cost. Nothing here charges anyone. */
export const Plans = ({ as: H }: { as: "h1" | "h2" }) => (
  <>
    <H className="h inline">Pay when <b>you are ready to build</b></H>
    <ul className="plans">{PLANS.map(([name, price, who, items]) => <li key={name}><h3 className="h2">{name}</h3><div className="cost">{price}<small> a month</small></div><p className="k">{who}</p><ul>{items.map(i => <li key={i}>{i}</li>)}</ul></li>)}</ul>
    <div className="row gap"><Link className="btn" href="/signup">Start free</Link><p className="note">Proposed prices, in US dollars. Nobody is charged today, and every account can use everything. Hosting and card fees for the app you build are separate and shown before you agree to them.</p></div>
  </>
);
