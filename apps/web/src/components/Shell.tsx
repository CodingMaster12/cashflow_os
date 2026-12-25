"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logOut } from "@/app/actions/auth";
import { switchBusiness } from "@/app/actions/business";
import type { Business, Me } from "@/lib/api";
import { Mark } from "./ui";

/** Only finished pages are listed. Each build step adds its own. */
const PAGES = [["/app/overview", "Overview"], ["/app/settings", "Settings"], ["/app/audit-log", "Audit log"]] as const;

export function Rail() {
  const path = usePathname();
  return <aside className="rail"><Mark href="/app/overview" /><nav aria-label="Main">{PAGES.map(([to, name]) => <Link key={to} href={to} aria-current={path === to ? "page" : undefined}>{name}</Link>)}</nav></aside>;
}

export function Top({ me, biz }: { me: Me; biz: Business }) {
  return (
    <header className="top">
      {me.businesses.length > 1
        ? <form action={switchBusiness}><label className="field"><span className="sr-only">Business</span>
          <select name="id" key={biz.id} defaultValue={biz.id} onChange={e => e.currentTarget.form?.requestSubmit()}>{me.businesses.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label></form>
        : <b className="break-words">{biz.name}</b>}
      <span className="sp" />
      <Link href="/onboarding" className="font-semibold underline underline-offset-3 py-2.5">Add a business</Link>
      <span className="text-soft hidden md:inline">{me.name || me.email}</span>
      <form action={logOut}><button className="link">Log out</button></form>
    </header>
  );
}
