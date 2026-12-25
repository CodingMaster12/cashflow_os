import type { Metadata } from "next";
import { YourData } from "@/account/YourData";
import { Records } from "@/book/Records";
import { BusinessForm, OpeningForm, People, ReserveForm } from "@/components/Settings";
import { api, getBusiness, type Invite, type Member, type Opening } from "@/lib/api";
import { showDay } from "@/lib/dates";
import { showMoney } from "@/lib/money";
import { DAYS, INDUSTRIES, MONTHS, PROVINCES } from "@/lib/options";

export const metadata: Metadata = { title: "Settings" };

export default async function Page() {
  const { biz } = await getBusiness(), canEdit = biz.role === "owner" || biz.role === "admin";
  const [team, invites, history] = await Promise.all([
    api<Member[]>(`/businesses/${biz.id}/members`), canEdit ? api<Invite[]>(`/businesses/${biz.id}/invites`) : [], api<Opening[]>(`/businesses/${biz.id}/opening-balances`)]);
  const facts = [["Name", biz.name], ["Trade", INDUSTRIES[biz.industry as keyof typeof INDUSTRIES]], ["Province", PROVINCES[biz.province as keyof typeof PROVINCES]],
    ["Week starts", DAYS[biz.week_start_day as keyof typeof DAYS]], ["Fiscal year starts", MONTHS[biz.fiscal_year_start_month as keyof typeof MONTHS]], ["Currency", biz.currency]];
  return (
    <>
      <h2>Settings</h2>
      <p className="sub mb-6">{canEdit ? "Every change is recorded in the audit log." : `You are ${biz.role === "member" ? "a member" : "a viewer"} here. Owners and admins can change these.`}</p>
      <section className="panel" id="cash"><div><h3>Opening cash</h3><p className="hint">Your real bank balance at the end of a day. Bank rows after that day are added to it. All amounts are in Canadian dollars.</p></div>
        <div className="grid gap-5"><p><b className="font-display text-3xl">{showMoney(biz.opening.amount)}</b><br />as of {showDay(biz.opening.as_of)}</p>
          {canEdit && <OpeningForm key={biz.opening.id} biz={biz} />}
          {history.length > 1 && <div><h4 className="font-bold mb-1">Earlier figures</h4><ul className="feed">{history.slice(1).map(h => <li key={h.id}><span>{showMoney(h.amount)} as of {showDay(h.as_of)}</span>{h.reason && <q>{h.reason}</q>}</li>)}</ul></div>}</div></section>
      <section className="panel"><div><h3>Reserve</h3><p className="hint">The line you do not want to go below.</p></div>
        {canEdit ? <ReserveForm key={biz.reserve_amount} biz={biz} /> : <p><b className="font-display text-3xl">{showMoney(biz.reserve_amount)}</b></p>}</section>
      <section className="panel"><div><h3>Business</h3><p className="hint">The time zone and week start decide which week a payment lands in.</p></div>
        {canEdit ? <BusinessForm key={JSON.stringify(facts) + biz.timezone} biz={biz} /> : <dl>{facts.map(([k, v]) => <div key={k} className="flex justify-between gap-5 border-t border-line py-2.5"><dt className="text-soft">{k}</dt><dd className="font-semibold">{v}</dd></div>)}</dl>}</section>
      <Records />
      <section className="panel"><div><h3>People</h3><p className="hint">Each person has their own login.</p></div><People biz={biz} team={team} invites={invites} /></section>
      <YourData biz={biz} />
    </>
  );
}
