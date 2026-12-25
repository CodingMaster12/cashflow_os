import { AccountBook } from "@/account/AccountBook";
import type { RawBook } from "@/account/data";
import { Top } from "@/components/Shell";
import { api, getBusiness, type AuditPage, type Member } from "@/lib/api";
import { namesFrom, tell } from "@/lib/audit";

/** Everything the screens share is read once here, and again after each change. */
export default async function Layout({ children }: LayoutProps<"/app">) {
  const { me, biz } = await getBusiness(), at = `/businesses/${biz.id}`;
  const [book, log, team] = await Promise.all([api<RawBook>(`${at}/book`), api<AuditPage>(`${at}/audit-log?limit=30`), api<Member[]>(`${at}/members`)]);
  const activity = tell(log.events, namesFrom(team, book.categories)).slice(0, 6).map(e => ({ id: e.id, text: `${e.who} ${e.text}` }));
  return <AccountBook key={biz.id} biz={biz} book={book} activity={activity} top={<Top me={me} biz={biz} />}>{children}</AccountBook>;
}
