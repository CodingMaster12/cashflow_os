const DAY = 864e5;
const utc = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

export const showDay = (iso: string) =>
  new Date(utc(iso)).toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
export const daysBetween = (from: string, to: string) => Math.round((utc(to) - utc(from)) / DAY);
export const showMoment = (iso: string, timeZone: string) =>
  new Date(iso).toLocaleString("en-CA", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone });

/** The date it is right now in a time zone, as 2026-12-25. */
export const todayIn = (timeZone: string, now = new Date()) => now.toLocaleDateString("en-CA", { timeZone });
