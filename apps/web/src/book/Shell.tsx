"use client";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, type CSSProperties, type ReactNode } from "react";
import { Mark } from "@/components/ui";
import { STATE_COLOUR } from "@/lib/options";
import { useForecast } from "./context";

const PAGES = { overview: "Overview", forecast: "Forecast", transactions: "Transactions", "cash-items": "Cash items", scenarios: "Scenarios", insights: "Insights", imports: "Imports", settings: "Settings", "audit-log": "Audit log" };
/** Marks the page someone just pressed, before it arrives. */
function Going() { const { pending } = useLinkStatus(); return pending ? <i className="going" aria-hidden="true" /> : null; }
/** The frame around every screen. `top` is what differs: the demo says it is one, an account shows who is signed in. */
export function Shell({ top, children }: { top: ReactNode; children: ReactNode }) {
  const { f, base, canEdit, toast, undo, hush } = useForecast(), path = usePathname(), id = toast?.id, slow = toast?.bad ? 12000 : 7000;
  useEffect(() => { document.querySelector(".rail [aria-current]")?.scrollIntoView({ block: "nearest", inline: "center" }); }, [path]);
  useEffect(() => { if (id === undefined) return; const t = setTimeout(() => hush(id), slow); return () => clearTimeout(t); }, [id, slow]); // eslint-disable-line react-hooks/exhaustive-deps -- the notice's id is what restarts the clock
  return (
    <div className="shell bg-page" data-state={f.tone} style={{ "--st": STATE_COLOUR[f.tone] } as CSSProperties}>
      <a href="#main" className="sr-only focus:not-sr-only">Skip to content</a>
      <aside className="rail"><Mark href={base === "/app" ? "/app/overview" : undefined} /><nav aria-label="Main">{Object.entries(PAGES).map(([k, t]) => <Link key={k} href={`${base}/${k}`} aria-current={path === `${base}/${k}` ? "page" : undefined}><Going />{t}</Link>)}</nav></aside>
      <div className="work w-full"><header className="top">{top}{canEdit && <Link className="btn sm" href={`${base}/imports`}>Import bank CSV</Link>}</header><main id="main">{children}</main></div>
      <div role="status">{toast && <div className="toast no-print" key={toast.id}><span className="break-words min-w-0">{toast.text.charAt(0).toUpperCase() + toast.text.slice(1)}</span>{toast.undo && <button onClick={undo} disabled={toast.busy}>{toast.busy ? "Undoing…" : "Undo"}</button>}</div>}</div>
    </div>
  );
}
