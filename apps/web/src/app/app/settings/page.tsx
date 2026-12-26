import type { Metadata } from "next";
import Link from "next/link";
import { logOut } from "@/app/actions/auth";
import { switchWorkspace } from "@/app/actions/work";
import { Head } from "@/components/bits";
import { BriefEdit } from "@/components/Brief";
import { HelperPanel } from "@/components/HelperPanel";
import { Limits } from "@/components/Limits";
import { Page } from "@/components/Page";
import { NameForm, People } from "@/components/People";
import { api, getWorkspace } from "@/lib/api";
import { mayManage } from "@/lib/may";
import { title } from "@/lib/stages";
import type { HelperKey, Invite, Member } from "@/lib/types";

export const metadata: Metadata = { title: "Settings" };

export default async function Settings() {
  const { me, w } = await getWorkspace(), admin = mayManage(w), at = `/workspaces/${w.id}`;
  const [team, invites, keys] = await Promise.all([api<Member[]>(`${at}/members`), admin ? api<Invite[]>(`${at}/invites`) : [], admin ? api<HelperKey[]>(`${at}/helper-keys`) : []]);
  return (
    <Page tint="butter">
      <Head a="You set" b="the limits" lead={admin ? "Landfall stops and asks whenever it reaches one of these." : `You are a ${w.role} here. An owner or admin can change these.`} />
      <div className="split even">
        <div className="stack">
          <Limits key={JSON.stringify([w.brief.weekly_search, w.brief.build_alone, w.brief.monthly_limit])} w={w} brief={w.brief} />
          <section><h2 className="h2">Where to look</h2><BriefEdit w={w.id} brief={w.brief} canEdit={admin} /></section>
          <section><h2 className="h2">Not connected</h2><div className="set"><div><b>Payments</b><br /><span className="small">Nothing here can charge anyone. Adding Stripe comes with the first app you put live, and only when you say so.</span></div></div></section>
        </div>
        <div className="stack">
          {admin && <HelperPanel w={w.id} keys={keys} address={process.env.API_URL ?? ""} />}
          <People w={w} team={team} invites={invites} />
          <section><h2 className="h2">This workspace</h2><NameForm w={w} />
            {me.workspaces.length > 1 && <ul className="gap">{me.workspaces.map(o => <li key={o.id} className="set"><span className="long"><b>{o.name}</b><br /><span className="small">{title(o.role)}</span></span>{o.id === w.id ? <span className="small">Open now</span> : <form action={switchWorkspace}><input type="hidden" name="id" value={o.id} /><button className="txt">Open<span className="skip"> {o.name}</span></button></form>}</li>)}</ul>}
            <div className="row gap"><Link className="txt" href="/onboarding?new=1">Start another workspace</Link></div></section>
          <section><h2 className="h2">Your account</h2><p className="long">{me.name && <><b>{me.name}</b><br /></>}{me.email}</p><div className="row gap"><a className="btn alt s" href="/app/export" download>Download this workspace</a><form action={logOut}><button className="txt">Log out</button></form></div></section>
        </div>
      </div>
    </Page>
  );
}
