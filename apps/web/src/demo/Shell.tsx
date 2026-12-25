"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, type CSSProperties, type ReactNode } from "react";
import { Mark } from "@/components/ui";
import { STATE_COLOUR } from "@/lib/options";
import { useForecast } from "./bits";
import { hush, undo, useDemo } from "./store";

const PAGES = { overview: "Overview", forecast: "Forecast", transactions: "Transactions", "cash-items": "Cash items", scenarios: "Scenarios", insights: "Insights", imports: "Imports", settings: "Settings", "audit-log": "Audit log" };
export function DemoShell({ children, accounts }: { children: ReactNode; accounts: boolean }) {
  const { data, f } = useForecast(), { toast } = useDemo(), path = usePathname(), id = toast?.id;
  useEffect(() => { document.querySelector(".rail [aria-current]")?.scrollIntoView({ block: "nearest", inline: "center" }); }, [path]);
  useEffect(() => { if (id === undefined) return; const t = setTimeout(() => hush(id), 7000); return () => clearTimeout(t); }, [id]);
  return (
    <div className="shell bg-page" data-state={f.tone} style={{ "--st": STATE_COLOUR[f.tone] } as CSSProperties}>
      <a href="#main" className="sr-only focus:not-sr-only">Skip to content</a>
      <aside className="rail"><Mark /><nav aria-label="Main">{Object.entries(PAGES).map(([k, t]) => <Link key={k} href={`/demo/${k}`} aria-current={path === `/demo/${k}` ? "page" : undefined}>{t}</Link>)}</nav></aside>
      <div className="work w-full"><header className="top"><b className="break-words">{data.settings.name}</b><span className="samp">Sample data, not real company financials</span><span className="sp" />{accounts && <Link className="font-semibold underline underline-offset-3 py-2.5" href="/signup">Make it yours</Link>}<Link className="btn sm" href="/demo/imports">Import bank CSV</Link></header><main id="main">{children}</main></div>
      <div role="status">{toast && <div className="toast no-print" key={toast.id}><span className="break-words min-w-0">{toast.text.charAt(0).toUpperCase() + toast.text.slice(1)}</span>{toast.undo && <button onClick={undo}>Undo</button>}</div>}</div>
    </div>
  );
}
