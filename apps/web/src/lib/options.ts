export const INDUSTRIES = { hvac: "HVAC", plumbing: "Plumbing", electrical: "Electrical", landscaping: "Landscaping", cleaning: "Cleaning", other: "Something else" } as const;
export const PROVINCES = {
  AB: "Alberta", BC: "British Columbia", MB: "Manitoba", NB: "New Brunswick", NL: "Newfoundland and Labrador", NS: "Nova Scotia", NT: "Northwest Territories",
  NU: "Nunavut", ON: "Ontario", PE: "Prince Edward Island", QC: "Quebec", SK: "Saskatchewan", YT: "Yukon",
} as const;
/** The usual zone for each province. Settings can change it for the exceptions. */
export const ZONE_FOR: Record<string, string> = {
  AB: "America/Edmonton", BC: "America/Vancouver", MB: "America/Winnipeg", NB: "America/Moncton", NL: "America/St_Johns", NS: "America/Halifax", NT: "America/Yellowknife",
  NU: "America/Iqaluit", ON: "America/Toronto", PE: "America/Halifax", QC: "America/Toronto", SK: "America/Regina", YT: "America/Whitehorse",
};
export const ZONES = {
  "America/St_Johns": "Newfoundland", "America/Halifax": "Atlantic", "America/Moncton": "Atlantic (Moncton)", "America/Toronto": "Eastern", "America/Iqaluit": "Eastern (Iqaluit)",
  "America/Winnipeg": "Central", "America/Thunder_Bay": "Eastern (Thunder Bay)", "America/Regina": "Saskatchewan", "America/Edmonton": "Mountain", "America/Yellowknife": "Mountain (Yellowknife)",
  "America/Whitehorse": "Yukon", "America/Vancouver": "Pacific",
} as const;
export const DAYS = { 1: "Monday", 2: "Tuesday", 3: "Wednesday", 4: "Thursday", 5: "Friday", 6: "Saturday", 7: "Sunday" } as const;
export const MONTHS = { 1: "January", 2: "February", 3: "March", 4: "April", 5: "May", 6: "June", 7: "July", 8: "August", 9: "September", 10: "October", 11: "November", 12: "December" } as const;
export const ROLES = {
  owner: "Everything, including other owners", admin: "Settings, opening cash and inviting staff", member: "Adds and edits records", viewer: "Looks, but cannot change anything",
} as const;
export const STATE_WORD = { healthy: "Above reserve", tight: "Below reserve", short: "Overdrawn" } as const;
export const STATE_COLOUR = { healthy: "#1fc492", tight: "#ffc21a", short: "#ff5a3c" } as const;
export type Tone = keyof typeof STATE_WORD;
/** Compares money kept as text by its sign only. */
export const toneOf = (cash: string, overReserve: string): Tone => (cash.startsWith("-") ? "short" : overReserve.startsWith("-") ? "tight" : "healthy");
export const title = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
