import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Audit } from "@/demo/screens/Audit";
import { CashItems } from "@/demo/screens/CashItems";
import { Forecast } from "@/demo/screens/Forecast";
import { Imports } from "@/demo/screens/Imports";
import { Insights } from "@/demo/screens/Insights";
import { Overview } from "@/demo/screens/Overview";
import { Scenarios } from "@/demo/screens/Scenarios";
import { Settings } from "@/demo/screens/Settings";
import { Transactions } from "@/demo/screens/Transactions";

const SCREENS = { overview: ["Overview", Overview], forecast: ["Forecast", Forecast], transactions: ["Transactions", Transactions], "cash-items": ["Cash items", CashItems], scenarios: ["Scenarios", Scenarios], insights: ["Insights", Insights], imports: ["Imports", Imports], settings: ["Settings", Settings], "audit-log": ["Audit log", Audit] } as const;
const find = (k: string) => (Object.hasOwn(SCREENS, k) ? SCREENS[k as keyof typeof SCREENS] : null);

export async function generateMetadata({ params }: PageProps<"/demo/[screen]">): Promise<Metadata> {
  return { title: find((await params).screen)?.[0] };
}
export default async function Page({ params }: PageProps<"/demo/[screen]">) {
  const found = find((await params).screen);
  if (!found) notFound();
  const Screen = found[1];
  return <Screen />;
}
