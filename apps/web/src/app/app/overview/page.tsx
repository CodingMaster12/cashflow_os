import type { Metadata } from "next";
import Link from "next/link";
import { Feed } from "@/components/Feed";
import { Tank } from "@/components/Tank";
import { api, getBusiness, type AuditPage, type Member } from "@/lib/api";
import { daysBetween, showDay } from "@/lib/dates";
import { showMoney } from "@/lib/money";
import { toneOf } from "@/lib/options";

export const metadata: Metadata = { title: "Overview" };

export default async function Page() {
  const { biz } = await getBusiness();
  const [log, team] = await Promise.all([api<AuditPage>(`/businesses/${biz.id}/audit-log`), api<Member[]>(`/businesses/${biz.id}/members`)]);
  const { amount, as_of } = biz.opening, tone = toneOf(amount, biz.over_reserve), gap = showMoney(biz.over_reserve.replace("-", "")), age = daysBetween(as_of, biz.today);
  const canEdit = biz.role === "owner" || biz.role === "admin";
  return (
    <>
      <h2>{tone === "short" ? `You are ${showMoney(amount.replace("-", ""))} overdrawn` : tone === "tight" ? `You are ${gap} under your reserve` : biz.over_reserve === "0.00" ? "You are right at your reserve" : `You have ${gap} above your reserve`}</h2>
      <p className="sub mb-5">Actual cash you entered, as of {showDay(as_of)}. Not a forecast.</p>
      {age > 7 && <p className="note mb-5">Your cash figure is {age} days old. {canEdit ? <Link href="/app/settings#cash" className="underline underline-offset-3">Update it</Link> : "Ask an owner or admin to update it."}</p>}
      <Tank cash={Number(amount)} reserve={Number(biz.reserve_amount)} cashLabel={`Cash ${showMoney(amount)}`} reserveLabel={`Reserve ${showMoney(biz.reserve_amount)}`} tone={tone} />
      <section className="mt-9"><h3>Recent activity</h3><Feed events={log.events.slice(0, 6)} team={team} zone={biz.timezone} /><p className="pt-2"><Link href="/app/audit-log" className="font-bold underline underline-offset-3">See the full audit log</Link></p></section>
    </>
  );
}
