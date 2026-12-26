import { NextResponse, type NextRequest } from "next/server";
import { accountsOn } from "@/lib/accounts";
import { mainAddress } from "@/lib/address";
import { checkSession, TOKEN_HEADER } from "@/lib/auth";

const PRIVATE = /^\/(app|onboarding|invite)(\/|$)/;
const SIGNED_OUT_ONLY = /^\/(login|signup|forgot)$/;

/** Runs before every page: checks the session, guards private pages, sets the script policy. */
export async function proxy(request: NextRequest) {
  const main = mainAddress(request.url, request.headers.get("host"));
  if (main) return NextResponse.redirect(main);
  const dev = process.env.NODE_ENV === "development";
  const nonce = btoa(crypto.randomUUID());
  const policy = [
    "default-src 'self'", `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    dev ? "style-src 'self' 'unsafe-inline'" : `style-src 'self' 'nonce-${nonce}'`, "style-src-attr 'unsafe-inline'",
    "img-src 'self' data: blob:", "font-src 'self'", `connect-src 'self'${dev ? " ws:" : ""}`,
    "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
  ].join("; ");

  const { pathname, search } = request.nextUrl, isPrivate = PRIVATE.test(pathname), needsAccounts = isPrivate || SIGNED_OUT_ONLY.test(pathname);
  if (needsAccounts && !accountsOn()) return NextResponse.redirect(new URL("/demo/overview", request.url));
  const { token, cookies } = needsAccounts ? await checkSession(request) : { token: null, cookies: [] };

  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", policy);
  headers.set("x-nonce", nonce);
  headers.delete(TOKEN_HEADER);
  if (token) headers.set(TOKEN_HEADER, token);
  let response = NextResponse.next({ request: { headers } });
  if (!token && isPrivate) {
    // Someone opening an invite is usually new here, so they start at sign-up.
    const to = new URL(pathname.startsWith("/invite") ? "/signup" : "/login", request.url);
    to.searchParams.set("next", pathname + search);
    response = NextResponse.redirect(to);
  } else if (token && !isPrivate) {
    response = NextResponse.redirect(new URL("/app/overview", request.url));
  }
  for (const c of cookies) response.headers.append("Set-Cookie", c);
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

export const config = { matcher: ["/((?!_next/|fonts/|favicon.ico).*)"] };
