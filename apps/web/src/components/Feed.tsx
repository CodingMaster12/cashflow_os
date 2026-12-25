"use client";
import { useBook } from "@/book/context";
import type { AuditEvent, Member } from "@/lib/api";
import { namesFrom, tell } from "@/lib/audit";
import { showMoment } from "@/lib/dates";

export function Feed({ events, team, zone }: { events: AuditEvent[]; team: Member[]; zone: string }) {
  const { data } = useBook();
  return <ol className="feed">{tell(events, namesFrom(team, data.categories)).map(e => <li key={e.id}><span className="break-words">{e.who} {e.text}</span><time dateTime={e.at}>{showMoment(e.at, zone)}</time>{e.reason && <q>{e.reason}</q>}</li>)}</ol>;
}
