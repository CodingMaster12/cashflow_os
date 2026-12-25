import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CashItems } from "@/book/screens/CashItems";
import { Forecast } from "@/book/screens/Forecast";
import { Imports } from "@/book/screens/Imports";
import { Insights } from "@/book/screens/Insights";
import { Overview } from "@/book/screens/Overview";
import { Scenarios } from "@/book/screens/Scenarios";
import { Transactions } from "@/book/screens/Transactions";

/** Settings and the audit log have pages of their own, because they need more than the book. */
const SCREENS = { overview: ["Overview", Overview], forecast: ["Forecast", Forecast], transactions: ["Transactions", Transactions], "cash-items": ["Cash items", CashItems], scenarios: ["Scenarios", Scenarios], insights: ["Insights", Insights], imports: ["Imports", Imports] } as const;
const find = (k: string) => (Object.hasOwn(SCREENS, k) ? SCREENS[k as keyof typeof SCREENS] : null);

export async function generateMetadata({ params }: PageProps<"/app/[screen]">): Promise<Metadata> {
  return { title: find((await params).screen)?.[0] };
}
export default async function Page({ params }: PageProps<"/app/[screen]">) {
  const found = find((await params).screen);
  if (!found) notFound();
  const Screen = found[1];
  return <Screen />;
}
