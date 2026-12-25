import "server-only";
import { createNeonAuth } from "@neon/auth/next/server";

/** proxy.ts sets this for our own pages, and always drops whatever a browser sent under the same name. */
export const TOKEN_HEADER = "x-cashflow-token";

let made: ReturnType<typeof createNeonAuth> | undefined;
/** Neon's sign-in service. Sessions sit in cookies that page scripts cannot read. */
export const auth = () => (made ??= createNeonAuth({
  baseUrl: process.env.NEON_AUTH_BASE_URL!, cookies: { secret: process.env.NEON_AUTH_COOKIE_SECRET! }, logLevel: "error",
}));

/** Asks the service itself on every request, never a saved copy, so a session ended elsewhere stops working at once. */
export async function checkSession(request: Request): Promise<{ token: string | null; cookies: string[] }> {
  const cookie = request.headers.get("cookie") ?? "";
  if (!cookie.includes("neon-auth.session_token=")) return { token: null, cookies: [] };
  const url = new URL("/api/auth/get-session?disableCookieCache=true", request.url);
  const r = await auth().handler().GET(new Request(url, { headers: { cookie } }), { params: Promise.resolve({ path: ["get-session"] }) });
  const signedIn = r.ok && Boolean((await r.json().catch(() => null))?.session);
  return { token: signedIn ? r.headers.get("set-auth-jwt") : null, cookies: r.headers.getSetCookie() };
}
