"use client";
import Link from "next/link";
import { useLayoutEffect } from "react";
import { mount } from "./landing.js";

export function Landing({ accounts }: { accounts: boolean }) {
  // A layout effect stops the loop before its elements leave the page.
  useLayoutEffect(() => mount(), []);
  return (
    <div id="site">
  <header className="nav">
    <a className="mark" href="#site" aria-label="CashFlow OS, back to top"><span className="vial" aria-hidden="true"><i></i></span>CashFlow OS</a>
    <nav aria-label="Main"><a className="max-md:!hidden" href="#pipes" data-jump="pipes">How it works</a><a className="max-md:!hidden" href="#tank" data-jump="tank">Try it</a><Link href="/demo/overview">Open the demo</Link>{accounts && <><Link href="/login">Log in</Link><Link className="max-md:!hidden" href="/signup">Sign up</Link></>}</nav>
  </header>

  <main>
    <section className="hero" id="hero">
      <h1 id="headline"><span>Don’t</span> <span>run</span><br /><span>dry.</span></h1>
      <div className="hero-foot">
        <p>CashFlow OS turns your bank export, invoices and bills into a 13-week cash forecast. Made for Ontario plumbing, HVAC, electrical and landscaping crews.</p>
        <a className="btn" href="#tank" data-jump="tank">Move an invoice</a>
      </div>
    </section>

    <section className="scene" id="pipes">
      <div className="pin"><div className="say">
        <h2>Your bank balance is today’s number. Payroll is Friday’s.</h2>
        <p>CashFlow OS puts every dollar you expect, and every dollar you owe, on the week it should move. Bank CSV in, 13 weeks out.</p>
      </div></div>
    </section>

    <section className="scene" id="guess">
      <div className="pin"><div className="say">
        <h2>The invoice is real. The date is a guess.</h2>
        <p>Customers pay late. Change the date and see which week takes the hit, before you order the new equipment.</p>
      </div></div>
    </section>

    <section className="tank" id="tank" aria-labelledby="verdict">
      <div className="tank-head">
        <div><h2 id="verdict" aria-live="polite"></h2><p className="word"><span className="vial" aria-hidden="true"><i></i></span><span id="word"></span></p></div>
        <div className="tank-tools">
          <button className="btn" id="late">Pay the furnace invoice 3 weeks late</button>
          <button className="btn line" id="reset">Reset</button>
        </div>
      </div>
      <div className="tank-body">
        <div className="plot" id="plot"><span className="rule" id="reserveTag">Reserve $8,000</span><span className="rule" id="zeroTag">$0</span><svg id="flat" aria-hidden="true"></svg><div id="buoys"></div></div>
        <aside className="slip" id="slip" aria-live="polite"></aside>
        <div className="axis" id="axis" role="group" aria-label="Choose a week to see its numbers"></div>
      </div>
      <p className="fine">Sample data, not real company financials. Every future figure is an estimate. Drag a tag, or focus one and use the arrow keys.</p>
    </section>

    <section className="close" id="close">
      <div className="say">
        <h2>See week nine from week one.</h2>
        <ul>
          <li><b>Works from a CSV.</b> It never asks for your bank login.</li>
          <li><b>Every number opens.</b> Click one to see the invoices, bills and dates behind it.</li>
          <li><b>Your originals stay put.</b> Edits sit on top, and one click undoes them.</li>
          <li><b>It can’t move money.</b> No payments, no loans, no advice.</li>
        </ul>
        <div className="flex flex-wrap gap-3"><Link className="btn" href="/demo/overview">Open the full demo</Link>{accounts && <Link className="btn" href="/signup">Set up your business</Link>}</div>
      </div>
      <footer><span>CashFlow OS</span><p>Estimates for operational planning. Not accounting, tax, lending, legal or investment advice.</p></footer>
    </section>
  </main>
    </div>
  );
}
