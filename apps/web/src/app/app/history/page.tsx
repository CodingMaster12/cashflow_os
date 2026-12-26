import type { Metadata } from "next";
import Link from "next/link";
import { Head } from "@/components/bits";
import { Page } from "@/components/Page";
import { When } from "@/components/ui";
import { UndoButton } from "@/components/UndoButton";
import { api, getWorkspace } from "@/lib/api";
import { tell } from "@/lib/audit";
import { mayEdit } from "@/lib/may";
import type { AuditPage, Member } from "@/lib/types";

export const metadata: Metadata = { title: "History" };

export default async function History({ searchParams }: PageProps<"/app/history">) {
  const { me, w } = await getWorkspace(), raw = (await searchParams).before, before = typeof raw === "string" && /^\d{1,15}$/.test(raw) ? `&before=${raw}` : "";
  const [page, team] = await Promise.all([api<AuditPage>(`/workspaces/${w.id}/audit-log?limit=100${before}`), api<Member[]>(`/workspaces/${w.id}/members`)]);
  const list = tell(page.events, team, me.id);
  return (
    <Page tint="white">
      <Head a="Every change," b="with a name on it" lead="Yours, your team’s and your helper’s. You can undo your own as long as nobody changed the same thing since." />
      {list.length ? <ol className="lst log">{list.map(t => <li key={`${t.id}${t.text}`}><p><b>{t.who}</b> {t.text}{t.helper && <span className="kind">Helper</span>}{t.reason && <q>{t.reason}</q>}</p><span className="small"><When at={t.at} /></span>{t.undo && mayEdit(w) && <UndoButton w={w.id} change={t.undo} what={t.text} />}</li>)}</ol> : <p className="lead empty">Nothing older than this.</p>}
      <div className="row gap">{before && <Link className="txt" href="/app/history">Newest</Link>}{page.next_before && <Link className="txt" href={`/app/history?before=${page.next_before}`}>Older</Link>}</div>
    </Page>
  );
}
