import { describe } from "@/lib/audit";
import type { AuditEvent, Member } from "@/lib/api";
import { showMoment } from "@/lib/dates";

export function Feed({ events, team, zone }: { events: AuditEvent[]; team: Member[]; zone: string }) {
  const who = (id: string) => { const m = team.find(t => t.user_id === id); return m ? m.name || m.email : "a former teammate"; };
  return <ol className="feed">{events.map(e => <li key={e.id}><span className="break-words">{describe(e, who)}</span><time dateTime={e.created_at}>{showMoment(e.created_at, zone)}</time>{e.reason && <q>{e.reason}</q>}</li>)}</ol>;
}
