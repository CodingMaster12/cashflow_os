"use server";
import { revalidatePath } from "next/cache";
import type { Command } from "@/book/commands";
import { type ParsedRow, plain } from "@/book/csv";
import { api, ApiError } from "@/lib/api";
import type { components } from "@/lib/api-types";
import { uuid } from "@/lib/uuid";

type S = components["schemas"];
export type Saved = { ok: true; change: string; accepted?: number; duplicates?: number } | { ok: false; error: string };

const row = (r: ParsedRow): S["ImportRow"] => ({ row: r.row, day: r.date, description: r.description, amount: plain(r.amount), reference: r.reference.slice(0, 100) });
const clip = (cells: string[]) => cells.slice(0, 60).map(c => c.slice(0, 300));
const assume = (a: Extract<Command, { do: "scenario.set" }>["assume"]): S["AssumptionsIn"] => ({
  delay_days: a.delayDays, percents: a.pct, reserve_amount: a.reserve === null ? null : plain(a.reserve), extras: a.extras.map(x => ({ id: x.id, title: x.title, direction: x.direction, amount: plain(x.amount), day: x.date, repeat: x.repeat })),
});
const NAMES = { title: "title", party: "party", kind: "kind", direction: "direction", date: "expected_on", due: "due_on", issued: "issued_on", status: "status", confidence: "confidence", categoryId: "category_id", repeat: "repeat", until: "repeat_until" } as const;
const item = (i: object) => Object.fromEntries(Object.entries(i).map(([k, v]) => (k === "amount" ? ["amount", plain(v)] : [NAMES[k as keyof typeof NAMES] ?? k, v])));

/** Which request makes a change. The API checks who is asking and every value again; this only translates. */
function request(c: Command): [method: string, path: string, body?: unknown] {
  switch (c.do) {
    case "item.add": return ["POST", "/cash-items", { id: c.id, ...item(c.item) }];
    case "item.edit": return ["PATCH", `/cash-items/${uuid(c.id)}`, { ...item(c.set), reason: c.reason }];
    case "item.pay": return ["POST", `/cash-items/${uuid(c.id)}/payments`, c.payment.typedIn ? { transaction_id: c.payment.txnId, amount: plain(c.payment.amount), day: c.payment.date } : { transaction_id: c.payment.txnId }];
    case "item.unpay": return ["DELETE", `/cash-items/${uuid(c.id)}/payments/${uuid(c.txnId)}`];
    case "txn.add": return ["POST", "/transactions", { id: c.txn.id, day: c.txn.date, description: c.txn.description, amount: plain(c.txn.amount), category_id: c.txn.categoryId }];
    case "txn.fix": return ["PUT", `/transactions/${uuid(c.txn.id)}/override`, { category_id: c.categoryId, excluded: c.excluded, reason: c.reason, rule: c.rule }];
    case "txn.reset": return ["DELETE", `/transactions/${uuid(c.txn.id)}/override`];
    case "import": return ["POST", "/imports", { id: c.batch.id, filename: c.batch.filename.slice(0, 200), header: clip(c.batch.header), rows: c.rows.map(row), keep: c.keep, rejected: c.batch.rejected.map(r => ({ ...r, cells: clip(r.cells) })) }];
    case "import.remove": return ["DELETE", `/imports/${uuid(c.id)}`];
    case "category.add": return ["POST", "/categories", { id: c.id, name: c.name, direction: c.direction }];
    case "category.show": return ["PATCH", `/categories/${uuid(c.id)}`, { active: c.active }];
    case "rule.on": return ["PATCH", `/rules/${uuid(c.id)}`, { enabled: c.on }];
    case "scenario.add": return ["POST", "/scenarios", { id: c.id, name: c.name, scenario_type: c.type, ...assume(c.assume) }];
    case "scenario.rename": return ["PATCH", `/scenarios/${uuid(c.id)}`, { name: c.name }];
    case "scenario.set": return ["PUT", `/scenarios/${uuid(c.id)}/assumptions`, assume(c.assume)];
    case "scenario.remove": return ["DELETE", `/scenarios/${uuid(c.id)}`];
    case "scenario.save": return ["POST", `/scenarios/${uuid(c.id)}/snapshots`, { id: c.snapshotId }];
    case "note": return ["POST", "/notes", { id: c.id, body: c.text }];
    default: throw new ApiError(422, "unknown", "That cannot be saved from here.");
  }
}

async function send(biz: string, [method, path, body]: ReturnType<typeof request>): Promise<Saved> {
  try {
    const r = await api<S["Changed"] & Partial<S["ImportDone"]>>(`/businesses/${uuid(biz)}${path}`, { method, body });
    return { ok: true, change: r.change_id, accepted: r.accepted_count, duplicates: r.duplicate_count };
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
    return { ok: false, error: Object.values(e.fields)[0] ?? e.message };
  } finally {
    revalidatePath("/app", "layout"); // After a refusal too: it usually means the screen was out of date.
  }
}
/** The business is named by the page, not the cookie, so a second tab on another business cannot misdirect a change. */
export const saveChange = async (biz: string, c: Command) => send(biz, request(c));
export const undoChange = async (biz: string, change: string) => send(biz, ["POST", "/undo", { change_id: change }]);

export async function findDuplicates(biz: string, rows: ParsedRow[]): Promise<[number, string][]> {
  return (await api<S["Duplicate"][]>(`/businesses/${uuid(biz)}/imports/preview`, { method: "POST", body: { rows: rows.map(row) } })).map(d => [d.row, d.why]);
}
