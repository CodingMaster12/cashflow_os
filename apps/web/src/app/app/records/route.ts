import type { NextRequest } from "next/server";
import { api, ApiError } from "@/lib/api";
import { uuid } from "@/lib/uuid";

const PATHS = { rows: () => "/transactions", matches: (id: string) => `/cash-items/${uuid(id)}/matches`, rejected: (id: string) => `/imports/${uuid(id)}/rejected`, book: () => "/book", log: () => "/audit-log" };

/** Reads that are too big to send with every page. The API decides what this person may see. */
export async function GET(request: NextRequest) {
  const q = new URLSearchParams(request.nextUrl.searchParams), what = q.get("what") ?? "", biz = q.get("biz"), id = q.get("id") ?? "";
  for (const k of ["what", "biz", "id"]) q.delete(k);
  try {
    if (!Object.hasOwn(PATHS, what)) throw new ApiError(404, "not_found", "Nothing here.");
    return Response.json(await api(`/businesses/${uuid(biz)}${PATHS[what as keyof typeof PATHS](id)}?${q}`), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof ApiError) return Response.json({ error: e.message }, { status: e.status });
    if (e instanceof Error && e.message === "Not an id") return Response.json({ error: e.message }, { status: 400 });
    throw e;
  }
}
