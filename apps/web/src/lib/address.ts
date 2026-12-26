/**
 * Vercel serves the live site at several addresses, but sign-in only accepts the main one.
 * Returns where to send someone who arrived at another, or null when they are in the right place.
 */
export function mainAddress(url: string, host: string | null, env: Partial<Record<string, string>> = process.env): URL | null {
  if (env.VERCEL_ENV !== "production" || !env.SITE_URL || !host) return null;
  const main = new URL(env.SITE_URL);
  if (host.toLowerCase() === main.host) return null;
  const { pathname, search } = new URL(url);
  main.pathname = pathname;
  main.search = search;
  return main;
}
