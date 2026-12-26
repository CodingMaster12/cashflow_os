/** The words and fixed choices every page shares. */
export const STAGES = [
  ["research", "Research", "Reads prices, reviews, rules and complaints in three fields, and keeps the link to each one."],
  ["identify", "Identify", "Pairs a business that already sells with a group it serves badly, and names one small difference."],
  ["evaluate", "Evaluate", "Scores each opening five ways. You set what matters most and the order changes as you do."],
  ["strategize", "Strategize", "Writes the first version’s features, the price, the buyer and how the first customers find it."],
  ["build", "Build", "Starts from parts that already work, adds what is new, tests it and shows you before it goes live."],
  ["optimize", "Optimize", "Watches for errors and drop-offs, proposes fixes and waits for your yes on anything that matters."],
] as const;
export type Stage = (typeof STAGES)[number][0];

export const FIELDS = { fin: "Fintech", edu: "Education", act: "Physical activity" } as const;
export type FieldKey = keyof typeof FIELDS;
export const KINDS = { price: "Price", complaint: "Complaint", demand: "Demand", rule: "Rule", rival: "Rival", against: "Evidence against" } as const;
export const HOURS = { under_2: "Under 2", "2_to_5": "2 to 5", over_5: "More than 5" } as const;
export const BUDGETS = { nothing: "Nothing", up_to_20: "Up to $20", up_to_100: "Up to $100" } as const;
export const TRUST = ["", "A blog or a seller", "A review site or the press", "First-hand source"] as const;

export const CRITERIA = [
  ["profit", "Profit", "What is left after costs at the likely price"],
  ["demand", "Demand", "How many people have the problem, and how often"],
  ["room", "Room", "How badly today’s products serve this group"],
  ["ease", "Ease", "How small and safe the first version is"],
  ["paying", "Paying", "Whether this group already pays for software"],
] as const;
export type Criterion = (typeof CRITERIA)[number][0];
export type Points = Record<Criterion, number>;
export const FIRST_WEIGHTS: Points = { profit: 20, demand: 25, room: 20, ease: 15, paying: 20 };

/** Where each of the nine islands sits on the chart: across, down and how wide, as parts of the whole. */
export const PLACES = [[.235, .37, .235], [.54, .27, .2], [.79, .4, .195], [.15, .72, .18], [.415, .62, .19], [.63, .72, .18], [.885, .73, .165], [.34, .87, .15], [.74, .89, .14]] as const;

export const ROLES = {
  owner: "Everything, including other owners", admin: "Settings, helper keys, inviting staff and what goes live", member: "Chooses, prices and marks findings", viewer: "Looks, but cannot change anything",
} as const;

/** What a person decides from ten conversations before anything is built. */
export const TEST_SIZE = 10, TEST_PASS = 4;

export const PLANS = [
  ["Lookout", "$0", "Read and compare", ["Every published opening and its sources", "Set your own scoring", "1 private search a month"]],
  ["Keeper", "$19", "Search and plan", ["12 private searches a month", "Any field, not only the first three", "Full strategy and price model", "Weekly re-check of your openings"]],
  ["Builder", "$79", "Build and run", ["Everything in Keeper", "One app built and looked after", "Tests, fixes and a weekly note", "Your code, in your own GitHub"]],
] as const;

export const title = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** "one fix", "3 fixes". */
export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const NUMBERS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];
export const words = (n: number) => NUMBERS[n] ?? String(n);
export const dollars = (n: number) => (n < 0 ? "−$" : "$") + Math.abs(Math.round(n)).toLocaleString("en-CA");
