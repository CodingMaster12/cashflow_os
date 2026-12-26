import Link from "next/link";
import type { ReactNode } from "react";
import { Art } from "./Art";
import { Logo } from "./ui";

export const Top = ({ flat }: { flat?: boolean }) => (
  <header className={`top${flat ? " flat" : ""}`}><Logo /><nav aria-label="Main"><Link href="/chart">The chart</Link><Link href="/pricing">Prices</Link><Link className="keep" href="/login">Log in</Link></nav></header>
);

export const Foot = () => (
  <footer className="foot"><div className="in"><Logo /><nav aria-label="Footer"><Link href="/chart">The chart</Link><Link href="/pricing">Prices</Link><Link href="/login">Log in</Link><Link href="/signup">Start a search</Link></nav>
    <p className="note">Every finding links to its source. Scores are judgements made from them. Nothing here is financial advice, and no opening is sure to earn money.</p></div></footer>
);

/** Sign-in pages: the lighthouse on one side, one task on the other. */
export const Door = ({ children }: { children: ReactNode }) => (
  <div className="door"><figure data-follow=""><Art scene="dawn" label="A lighthouse at dawn" /></figure><div><Logo /><main id="main">{children}</main></div></div>
);
