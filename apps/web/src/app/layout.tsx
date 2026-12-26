import type { Metadata, Viewport } from "next";
import { preload } from "react-dom";
import { Toast } from "@/components/ui";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Landfall: find a gap in the market, then build on it", template: "%s | Landfall" },
  description: "Landfall reads what people pay for and complain about, scores the openings, plans one and builds a subscription app on the one you choose.",
};
// Every page carries a fresh script key (see proxy.ts), so none can be pre-built.
export const dynamic = "force-dynamic";
export const viewport: Viewport = { themeColor: "#ffe0dc" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  for (const f of ["sofia-sans-xc", "sofia-sans"]) preload(`/fonts/${f}.woff2`, { as: "font", type: "font/woff2", crossOrigin: "" });
  return <html lang="en" data-scroll-behavior="smooth"><body><a className="skip" href="#main">Skip to content</a>{children}<Toast /></body></html>;
}
