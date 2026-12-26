"use client";
import { useState } from "react";
import { agreePrice } from "@/app/actions/work";
import { mayEdit } from "@/lib/may";
import { priceRange, year } from "@/lib/score";
import { count, dollars } from "@/lib/stages";
import type { Plan, Workspace } from "@/lib/types";
import { Dial, useAct } from "./ui";

export function PricePanel({ w, plan }: { w: Workspace; plan: Plan }) {
  const [price, setPrice] = useState(plan.price), [many, setMany] = useState(100), { pending, act } = useAct(), { min, max, step } = priceRange(plan.price), y = year(plan, price, many), settled = plan.price_agreed_at && price === plan.price;
  return (
    <aside className="sheet stick" id="price"><h2 className="h2">Price</h2><div className="cost-big">{dollars(price)}</div><p className="k gap">a {plan.customer}, a {plan.period}</p>{plan.price_note && <p className="small">{plan.price_note}</p>}
      <Dial label={`Price a ${plan.period}`} min={min} max={max} step={step} value={price} shown={dollars(price)} onChange={setPrice} />
      <Dial label={`Paying ${plan.customer}s`} min={10} max={500} step={10} value={many} onChange={setMany} />
      <dl className="sum"><dt>{count(many, plan.customer)} at {dollars(price)}</dt><dd>{dollars(y.sales)}</dd><dt>Card and billing fees</dt><dd>{dollars(-y.fees)}</dd><dt>Hosting</dt><dd>{dollars(-plan.hosting_cost)}</dd><dt>AI checks and fixes</dt><dd>{dollars(-plan.ai_cost)}</dd><dt className="tot">Left in a year</dt><dd className="tot">{dollars(y.left)}</dd></dl>
      {mayEdit(w) && <button className="btn s" disabled={pending || Boolean(settled)} onClick={() => act(() => agreePrice(w.id, plan.opening_id, price), `Agreed: ${dollars(price)} a ${plan.period}.`)}>{settled ? "Price agreed" : "Agree this price"}</button>}
      {plan.live_agreed_at && !settled && <p className="small gap">A new price takes back your yes to going live, so you will be asked again.</p>}
      <p className="note gap">A sum, not a forecast. Yearly hosting and AI costs are estimates.</p></aside>
  );
}
