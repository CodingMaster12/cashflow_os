import type { Metadata } from "next";
import Link from "next/link";
import { Feed } from "@/components/Feed";
import { api, getBusiness, type AuditPage, type Member } from "@/lib/api";

export const metadata: Metadata = { title: "Audit log" };

export default async function Page({ searchParams }: PageProps<"/app/audit-log">) {
  const { biz } = await getBusiness(), q = (await searchParams).before, before = typeof q === "string" && /^\d{1,15}$/.test(q) ? q : "";
  const [log, team] = await Promise.all([api<AuditPage>(`/businesses/${biz.id}/audit-log${before && `?before=${before}`}`), api<Member[]>(`/businesses/${biz.id}/members`)]);
  return (
    <>
      <h2>Audit log</h2>
      <p className="sub mb-5">Who changed what, and when. Nobody can edit or delete these entries in the app, owners included.</p>
      {log.events.length ? <Feed events={log.events} team={team} zone={biz.timezone} /> : <p>No older entries.</p>}
      <p className="flex gap-6 pt-4 font-bold">
        {before && <Link className="underline underline-offset-3" href="/app/audit-log">Newest</Link>}
        {log.next_before && <Link className="underline underline-offset-3" href={`/app/audit-log?before=${log.next_before}`}>Older entries</Link>}
      </p>
    </>
  );
}
