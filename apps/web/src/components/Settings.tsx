"use client";
import { useState } from "react";
import { cancelInvite, changeRole, invitePerson, removePerson, saveOpening, saveReserve, saveSettings } from "@/app/actions/business";
import type { Business, Invite, Member } from "@/lib/api";
import { showMoney } from "@/lib/money";
import { DAYS, INDUSTRIES, MONTHS, PROVINCES, ROLES, title, ZONE_FOR, ZONES } from "@/lib/options";
import { Field, Say, Select, Submit, useForm } from "./ui";

export function OpeningForm({ biz }: { biz: Business }) {
  const { state, pending, form } = useForm(saveOpening.bind(null, biz.id));
  return (
    <form {...form}>
      <div className="pair"><Field label="New balance" name="cash" money error={state.fields?.cash ?? state.fields?.amount} /><Field label="Balance on" name="as_of" type="date" defaultValue={biz.today} max={biz.today} error={state.fields?.as_of} /></div>
      <Field label="Why is it changing?" name="reason" maxLength={500} placeholder="Weekly check against the bank" error={state.fields?.reason} />
      <Say state={state} /><div><Submit small pending={pending}>Update opening cash</Submit></div>
    </form>
  );
}

export function ReserveForm({ biz }: { biz: Business }) {
  const { state, pending, form } = useForm(saveReserve.bind(null, biz.id));
  return (
    <form {...form}>
      <div className="pair"><Field label="Reserve" name="reserve" money defaultValue={showMoney(biz.reserve_amount, { plain: true })} error={state.fields?.reserve ?? state.fields?.reserve_amount} /><Field label="Reason (optional)" name="reason" maxLength={500} /></div>
      <Say state={state} /><div><Submit small pending={pending}>Save reserve</Submit></div>
    </form>
  );
}

export function BusinessForm({ biz }: { biz: Business }) {
  const { state, pending, form } = useForm(saveSettings.bind(null, biz.id)), [zone, setZone] = useState(biz.timezone);
  return (
    <form {...form}>
      <Field label="Name" name="name" defaultValue={biz.name} maxLength={120} error={state.fields?.name} />
      <div className="pair">
        <Select label="Trade" name="industry" options={INDUSTRIES} defaultValue={biz.industry} />
        <Select label="Province" name="province" options={PROVINCES} defaultValue={biz.province} onChange={e => setZone(ZONE_FOR[e.target.value])} />
        <Select label="Time zone" name="timezone" options={{ [zone]: zone, ...ZONES }} value={zone} onChange={e => setZone(e.target.value)} />
        <Select label="Week starts" name="week_start_day" options={DAYS} defaultValue={String(biz.week_start_day)} />
        <Select label="Fiscal year starts" name="fiscal_year_start_month" options={MONTHS} defaultValue={String(biz.fiscal_year_start_month)} />
      </div>
      <Say state={state} /><div><Submit small pending={pending}>Save business</Submit></div>
    </form>
  );
}

function Person({ p, biz }: { p: Member; biz: Business }) {
  const { role } = biz, change = useForm(changeRole.bind(null, biz.id)), remove = useForm(removePerson.bind(null, biz.id)), [sure, setSure] = useState(false);
  const mayEdit = role === "owner" || (role === "admin" && (p.role === "member" || p.role === "viewer")), roles = role === "owner" ? ["owner", "admin", "member", "viewer"] : ["member", "viewer"];
  const name = p.name || p.email;
  return (
    <li className="!grid-cols-1 md:!grid-cols-[minmax(0,1fr)_auto] items-center">
      <span className="break-words"><b>{name}</b>{p.you && " (you)"}<br /><span className="text-soft text-[15px]">{p.email}</span></span>
      <span className="flex flex-wrap items-center gap-3">
        {mayEdit
          ? <form {...change.form} className="!block"><input type="hidden" name="user" value={p.user_id} /><label className="field"><span className="sr-only">Role for {name}</span>
            <select name="role" key={p.role} defaultValue={p.role} disabled={change.pending} onChange={e => e.currentTarget.form?.requestSubmit()}>{roles.map(r => <option key={r} value={r}>{title(r)}</option>)}</select></label></form>
          : <span className="font-semibold">{title(p.role)}</span>}
        {(mayEdit || p.you) && (sure
          ? <form {...remove.form} className="!flex gap-2"><input type="hidden" name="user" value={p.user_id} /><Submit small pending={remove.pending} busy="Removing…">{p.you ? "Yes, leave" : `Yes, remove`}</Submit><button type="button" className="btn sm line" onClick={() => setSure(false)}>Keep</button></form>
          : <button className="link" onClick={() => setSure(true)}>{p.you ? "Leave" : "Remove"}<span className="sr-only"> {name}</span></button>)}
      </span>
      <div className="empty:hidden md:col-span-2"><Say state={{ error: change.state.error ?? remove.state.error }} /></div>
    </li>
  );
}

function OpenInvite({ i, biz }: { i: Invite; biz: Business }) {
  const { state, pending, form } = useForm(cancelInvite.bind(null, biz.id));
  return <li><span className="break-words">{i.email}<br /><span className="text-soft text-[15px]">Invited as {i.role}</span></span><form {...form} className="!block"><input type="hidden" name="invite" value={i.id} /><button className="link" disabled={pending}>Cancel<span className="sr-only"> invite for {i.email}</span></button></form>{state.error && <p className="err">{state.error}</p>}</li>;
}

export function People({ biz, team, invites }: { biz: Business; team: Member[]; invites: Invite[] }) {
  const { role } = biz, { state, pending, form } = useForm(invitePerson.bind(null, biz.id)), [copied, setCopied] = useState(""), [pick, setPick] = useState<keyof typeof ROLES>("member");
  const options: Record<string, string> = role === "owner" ? { admin: "Admin", member: "Member", viewer: "Viewer" } : { member: "Member", viewer: "Viewer" };
  return (
    <div className="grid gap-6">
      <ul className="feed">{team.map(p => <Person key={p.user_id} p={p} biz={biz} />)}</ul>
      {invites.length > 0 && <div><h4 className="font-bold mb-1">Waiting to join</h4><ul className="feed">{invites.map(i => <OpenInvite key={i.id} i={i} biz={biz} />)}</ul></div>}
      {(role === "owner" || role === "admin") && (
        <form {...form}>
          <h4 className="font-bold">Invite someone</h4>
          <div className="pair"><Field label="Their email" name="email" type="email" autoComplete="off" error={state.fields?.email} /><Select label="Role" name="role" options={options} value={pick} onChange={e => setPick(e.target.value as keyof typeof ROLES)} hint={ROLES[pick]} /></div>
          <Say state={state} />
          {state.link && <div className="field"><label htmlFor="invite-link">Invite link</label><div className="flex gap-2"><input id="invite-link" readOnly value={state.link} onFocus={e => e.target.select()} />
            <button type="button" className="btn sm" onClick={async () => { try { await navigator.clipboard.writeText(state.link!); setCopied(state.link!); } catch { document.querySelector<HTMLInputElement>("#invite-link")?.select(); } }}>{copied === state.link ? "Copied" : "Copy"}</button></div><small>Shown once. It only works for that email address.</small></div>}
          <div><Submit small pending={pending} busy="Inviting…">Send invite</Submit></div>
        </form>
      )}
    </div>
  );
}
