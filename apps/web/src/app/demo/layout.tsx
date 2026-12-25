import type { Metadata } from "next";
import { DemoBook } from "@/demo/DemoBook";
import { accountsOn } from "@/lib/accounts";

export const metadata: Metadata = { title: { default: "Demo", template: "%s | CashFlow OS demo" }, robots: { index: false } };

export default function Layout({ children }: LayoutProps<"/demo">) {
  return <DemoBook accounts={accountsOn()}>{children}</DemoBook>;
}
