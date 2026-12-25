import type { Metadata, Viewport } from "next";
import { preload } from "react-dom";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "CashFlow OS: a 13-week cash forecast for home-service crews", template: "%s | CashFlow OS" },
  description: "Turn your bank export, invoices and bills into a 13-week cash forecast. Made for Ontario plumbing, HVAC, electrical and landscaping businesses.",
};
// Every page carries a fresh script key (see proxy.ts), so none can be pre-built.
export const dynamic = "force-dynamic";
export const viewport: Viewport = { themeColor: "#0b1512" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  preload("/fonts/anybody.woff2", { as: "font", type: "font/woff2", crossOrigin: "" });
  return <html lang="en"><body>{children}</body></html>;
}
