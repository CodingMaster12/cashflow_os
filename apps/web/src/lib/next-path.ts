const OK = /^\/(app|onboarding|invite)(\/[\w-]+)*$/;

/** Only ever send people to our own pages, whatever the address bar says. */
export function nextPath(value: unknown, site?: string): string {
  let v = typeof value === "string" ? value : "";
  if (site && v.startsWith(site)) v = v.slice(site.length);
  return OK.test(v) ? v : "/app/overview";
}
