import type { Metadata } from "next";
import { DemoShell } from "@/demo/Shell";
import { accountsOn } from "@/lib/accounts";

export const metadata: Metadata = { title: { default: "Demo", template: "%s | CashFlow OS demo" }, robots: { index: false } };

export default function Layout({ children }: LayoutProps<"/demo">) {
  return <DemoShell accounts={accountsOn()}>{children}</DemoShell>;
}
