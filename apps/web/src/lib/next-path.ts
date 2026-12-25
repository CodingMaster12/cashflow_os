const OK = /^\/(app|onboarding|invite)(\/[\w-]+)*$/;

/** Only ever send people to our own pages, whatever the address bar says. */
export function nextPath(value: unknown): string {
  return typeof value === "string" && OK.test(value) ? value : "/app/overview";
}
