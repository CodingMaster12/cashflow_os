"use client";
import Link from "next/link";
import { logOut } from "@/app/actions/auth";
import { switchBusiness } from "@/app/actions/business";
import type { Business, Me } from "@/lib/api";

/** The part of the top bar that is about who is signed in. */
export function Top({ me, biz }: { me: Me; biz: Business }) {
  return (
    <>
      {me.businesses.length > 1
        ? <form action={switchBusiness}><label className="field"><span className="sr-only">Business</span>
          <select name="id" key={biz.id} defaultValue={biz.id} onChange={e => e.currentTarget.form?.requestSubmit()}>{me.businesses.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label></form>
        : <b className="break-words">{biz.name}</b>}
      <span className="sp" />
      <Link href="/onboarding" className="font-semibold underline underline-offset-3 py-2.5">Add a business</Link>
      <span className="text-soft hidden md:inline">{me.name || me.email}</span>
      <form action={logOut}><button className="link">Log out</button></form>
    </>
  );
}
