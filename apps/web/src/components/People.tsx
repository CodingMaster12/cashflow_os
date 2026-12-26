"use client";
import { useState } from "react";
import { cancelInvite, changeRole, invitePerson, removePerson } from "@/app/actions/team";
import { rename } from "@/app/actions/work";
import { mayManage } from "@/lib/may";
import { ROLES, title } from "@/lib/stages";
import type { Invite, Member, Workspace } from "@/lib/types";
import { Copy } from "./Copy";
import { Field, Say, Select, Submit, useForm } from "./ui";

export function NameForm({ w }: { w: Workspace }) {
  const { state, pending, form } = useForm(rename.bind(null, w.id));
  return <form {...form} className="form"><Field label="Name of this workspace" name="name" defaultValue={w.name} maxLength={120} disabled={!mayManage(w)} error={state.fields?.name} /><Say state={state} />{mayManage(w) && <div><Submit small pending={pending}>Save name</Submit></div>}</form>;
}

function Person({ p, w }: { p: Member; w: Workspace }) {
  const change = useForm(changeRole.bind(null, w.id)), remove = useForm(removePerson.bind(null, w.id)), [sure, setSure] = useState(false);
  const may = w.role === "owner" || (w.role === "admin" && (p.role === "member" || p.role === "viewer")), roles = w.role === "owner" ? ["owner", "admin", "member", "viewer"] : ["member", "viewer"], name = p.name || p.email, error = change.state.error ?? remove.state.error;
  return (
    <li className="set"><span className="long"><b>{name}</b>{p.you && " (you)"}<br /><span className="small">{p.email}</span></span>
      <span className="row">
        {may
          ? <form {...change.form}><input type="hidden" name="user" value={p.user_id} /><span className="fld"><select name="role" aria-label={`Role for ${name}`} key={p.role} defaultValue={p.role} disabled={change.pending} onChange={e => e.currentTarget.form?.requestSubmit()}>{roles.map(r => <option key={r} value={r}>{title(r)}</option>)}</select></span></form>
          : <b>{title(p.role)}</b>}
        {(may || p.you) && (sure
          ? <form {...remove.form} className="row"><input type="hidden" name="user" value={p.user_id} /><Submit small pending={remove.pending} busy="Removing…">{p.you ? "Yes, leave" : "Yes, remove"}</Submit><button type="button" className="txt" onClick={() => setSure(false)}>Keep</button></form>
          : <button className="txt" onClick={() => setSure(true)}>{p.you ? "Leave" : "Remove"}<span className="skip"> {name}</span></button>)}
      </span>
      {error && <p className="err" role="alert">{error}</p>}
    </li>
  );
}

function OpenInvite({ i, w }: { i: Invite; w: Workspace }) {
  const { state, pending, form } = useForm(cancelInvite.bind(null, w.id));
  return <li className="set"><span className="long">{i.email}<br /><span className="small">Invited as {i.role}</span></span><form {...form}><input type="hidden" name="invite" value={i.id} /><button className="txt" disabled={pending}>Cancel<span className="skip"> invite for {i.email}</span></button></form>{state.error && <p className="err" role="alert">{state.error}</p>}</li>;
}

export function People({ w, team, invites }: { w: Workspace; team: Member[]; invites: Invite[] }) {
  const { state, pending, form } = useForm(invitePerson.bind(null, w.id)), [pick, setPick] = useState<keyof typeof ROLES>("member");
  const options: Record<string, string> = w.role === "owner" ? { admin: "Admin", member: "Member", viewer: "Viewer" } : { member: "Member", viewer: "Viewer" };
  return (
    <section><h2 className="h2">People</h2><ul>{team.map(p => <Person key={p.user_id} p={p} w={w} />)}{invites.map(i => <OpenInvite key={i.id} i={i} w={w} />)}</ul>
      {mayManage(w) && <form {...form} className="form gap" aria-label="Invite someone">
        <div className="f2"><Field label="Invite by email" name="email" type="email" autoComplete="off" error={state.fields?.email} /><Select label="Role" name="role" options={options} value={pick} onChange={e => setPick(e.target.value as keyof typeof ROLES)} hint={ROLES[pick]} /></div>
        <Say state={state} />
        {state.link && <div><p className="small">Shown once. It only works for that email address.</p><Copy label="Invite link" text={state.link} /></div>}
        <div><Submit small pending={pending} busy="Inviting…">Send invite</Submit></div></form>}
    </section>
  );
}
