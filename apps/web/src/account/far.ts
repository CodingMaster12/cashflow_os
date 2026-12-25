import { findDuplicates } from "@/app/actions/book";
import type { Far } from "@/book/context";
import type { components } from "@/lib/api-types";
import { cents, toTxn } from "./data";

type S = components["schemas"];
export async function records<T>(biz: string, what: string, more: Record<string, string> = {}): Promise<T> {
  const r = await fetch(`/app/records?${new URLSearchParams({ biz, what, ...more })}`, { signal: AbortSignal.timeout(20000) });
  if (r.redirected) location.reload(); // Signed out somewhere else: the reload lands on the login page.
  if (!r.ok || r.redirected) throw new Error("No answer");
  return r.json();
}
export const farFor = (biz: string): Far => ({
  async rows(f, limit) {
    const q = { q: f.text.trim(), show: f.show, category_id: f.categoryId, direction: f.direction, since: f.from, until: f.to, limit: String(limit) };
    const p = await records<S["TransactionPage"]>(biz, "rows", Object.fromEntries(Object.entries(q).filter(([, v]) => v)));
    return { rows: p.rows.map(toTxn), count: p.count, net: cents(p.net) };
  },
  matches: async id => (await records<S["TransactionOut"][]>(biz, "matches", { id })).map(toTxn),
  duplicates: async rows => new Map(await findDuplicates(biz, rows)),
  rejected: id => records<S["BatchRows"]>(biz, "rejected", { id }),
});
