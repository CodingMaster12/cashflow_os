/** Money here is whole cents, signed: in is positive, out is negative. Dates are "YYYY-MM-DD" text. */
export type Direction = "in" | "out";
export type Repeat = "none" | "weekly" | "biweekly" | "monthly" | "quarterly" | "annual";
export type Kind = "invoice" | "bill" | "payroll" | "tax" | "rent" | "loan" | "income" | "other";
export type Status = "draft" | "expected" | "confirmed" | "paid" | "cancelled";
export type Category = { id: string; name: string; direction: Direction | "both"; active: boolean;
  /** Set on the starting categories, so "a new invoice is a customer receipt" works whatever the id is. */
  key?: string | null; rows?: number };
export type Rule = { id: string; contains: string; categoryId: string; on: boolean };

export type Txn = {
  id: string; date: string; description: string; amount: number; source: "import" | "manual"; batchId: string | null; row: number | null; reference: string;
  /** What the file or a rule gave this row. Corrections go in `fix` and never replace it. */
  categoryId: string | null; fix: { categoryId?: string; excluded?: true; reason?: string };
};
/** The bank row that settled an item. `typedIn` means recording the payment also added that row. */
export type Payment = { txnId: string; amount: number; date: string; text: string; typedIn: boolean };
export type CashItem = {
  id: string; title: string; short?: string; party: string; direction: Direction; kind: Kind; amount: number; date: string; due: string | null; issued: string | null;
  status: Status; confidence: "high" | "medium" | "low"; categoryId: string; repeat: Repeat; until: string | null; paid: number; payments: Payment[];
  original: { amount: number; date: string };
};
export type Extra = { id: string; title: string; direction: Direction; amount: number; date: string; repeat: Repeat };
export type Assumptions = { delayDays: number; pct: Record<string, number>; extras: Extra[]; reserve: number | null };
export type Snapshot = { id: string; at: string; version: number; low: number; lowWeek: number; end: number; weeksBelow: number };
export type Scenario = { id: string; name: string; type: "cautious" | "optimistic" | "custom"; assume: Assumptions; snapshots: Snapshot[] };
export type RejectedRow = { row: number; reason: string; cells: string[] };
export type Batch = { id: string; filename: string; at: string; rows: number; accepted: number; duplicates: number; header: string[]; rejected: RejectedRow[];
  /** How many were rejected, when the rows themselves are still on the server. */
  bad?: number };
export type AuditEvent = { id: number; at: string; actor: string; text: string; reason?: string };
export type Settings = { name: string; industry: string; province: string; weekStart: number; fiscalMonth: number; reserve: number; opening: { amount: number; asOf: string } };
export type Data = {
  settings: Settings; openings: { amount: number; asOf: string; reason: string }[]; categories: Category[]; rules: Rule[]; txns: Txn[]; items: CashItem[]; scenarios: Scenario[]; batches: Batch[];
  notes: { id: string; at: string; text: string }[];
  /** Filled in for real businesses only, where the server adds up the bank rows and works out the forecasts. */
  server?: Server;
};
export type Server = { cash: number; lastBankDay: string; uncategorised: number; base?: Forecast; scenarios?: Record<string, Forecast> };

export type Line = { itemId: string; title: string; party: string; kind: Kind | "extra"; date: string; amount: number; status: Status | "scenario"; confidence: CashItem["confidence"]; categoryId: string; repeat: Repeat; changed: boolean };
export type Week = { n: number; start: string; end: string; opening: number; confirmedIn: number; expectedIn: number; confirmedOut: number; expectedOut: number; closing: number; lines: Line[] };
export type Tone = "healthy" | "tight" | "short";
export type Forecast = { weeks: Week[]; low: Week; end: number; totalIn: number; totalOut: number; below: Week[]; reserve: number; tone: Tone; late: CashItem[]; cash: number };
