import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { accountsOn } from "@/lib/accounts";
import { cookieOptions } from "@/lib/cookies";

const PRIVATE = /^\/(app|onboarding|invite|reset-password)(\/|$)/;
const NEEDS_ACCOUNTS = /^\/(app|onboarding|invite|reset-password|login|signup|forgot|auth)(\/|$)/;
const SIGNED_OUT_ONLY = /^\/(login|signup|forgot)$/;

/** Runs before every page: keeps the session fresh, guards private pages, sets the script policy. */
export async function proxy(request: NextRequest) {
  const dev = process.env.NODE_ENV === "development";
  const nonce = btoa(crypto.randomUUID());
  const policy = [
    "default-src 'self'", `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    dev ? "style-src 'self' 'unsafe-inline'" : `style-src 'self' 'nonce-${nonce}'`, "style-src-attr 'unsafe-inline'",
    "img-src 'self' data: blob:", "font-src 'self'", `connect-src 'self'${dev ? " ws:" : ""}`,
    "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
  ].join("; ");
  const set = new Map<string, { value: string; options: object }>();
  let extra: Record<string, string> = {};

  const { pathname, search } = request.nextUrl, on = accountsOn();
  if (!on && NEEDS_ACCOUNTS.test(pathname)) return NextResponse.redirect(new URL("/demo/overview", request.url));
  const supabase = on ? createServerClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
    cookieOptions,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list, headers) => {
        for (const { name, value, options } of list) { request.cookies.set(name, value); set.set(name, { value, options }); }
        extra = { ...extra, ...headers };
      },
    },
  }) : null;
  // Checks the token's signature, and renews it first if it is about to run out.
  const signedIn = Boolean((await supabase?.auth.getClaims())?.data?.claims);

  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", policy);
  headers.set("x-nonce", nonce);
  let response = NextResponse.next({ request: { headers } });
  if (!signedIn && PRIVATE.test(pathname)) {
    // Someone opening an invite is usually new here, so they start at sign-up.
    const to = new URL(pathname.startsWith("/invite") ? "/signup" : "/login", request.url);
    if (!pathname.startsWith("/reset")) to.searchParams.set("next", pathname + search);
    response = NextResponse.redirect(to);
  } else if (signedIn && SIGNED_OUT_ONLY.test(pathname)) {
    response = NextResponse.redirect(new URL("/app/overview", request.url));
  }
  for (const [name, { value, options }] of set) response.cookies.set(name, value, options);
  for (const [k, v] of Object.entries(extra)) response.headers.set(k, v);
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

export const config = { matcher: ["/((?!_next/|fonts/|favicon.ico).*)"] };
