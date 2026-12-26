import { api, getRef } from "@/lib/api";

/** Everything in the open workspace, as one file. */
export async function GET() {
  const { ref } = await getRef();
  if (!ref) return new Response("There is no workspace to download yet.", { status: 404 });
  const all = await api<unknown>(`/workspaces/${ref.id}/export`);
  return new Response(JSON.stringify(all, null, 2), { headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="landfall-${new Date().toISOString().slice(0, 10)}.json"`, "Cache-Control": "no-store" } });
}
