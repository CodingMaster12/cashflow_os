import type { Metadata } from "next";
import Link from "next/link";
import { logOut } from "@/app/actions/auth";
import { Join } from "@/components/Join";
import { Door } from "@/components/Public";
import { api, ApiError, getMe } from "@/lib/api";
import type { InvitePreview } from "@/lib/types";

export const metadata: Metadata = { title: "Your invite", robots: { index: false }, referrer: "no-referrer" };

export default async function Page({ params }: PageProps<"/invite/[token]">) {
  const { token } = await params;
  let invite: InvitePreview | null = null;
  try {
    invite = await api<InvitePreview>("/invites/lookup", { method: "POST", body: { token } });
  } catch (e) {
    if (!(e instanceof ApiError) || ![410, 422].includes(e.status)) throw e;
  }
  if (!invite?.usable) return <Door><h1 className="h">This invite is closed</h1><p>It expired, was cancelled or has already been used. Ask for a new one.</p><Link className="btn" href="/app">Go to Landfall</Link></Door>;
  if (!invite.email_matches) {
    return <Door><h1 className="h">Different email</h1><p>You are logged in as <b className="long">{(await getMe()).email}</b>, but this invite went to another address. Log out, then open the link again.</p><form action={logOut}><button className="btn">Log out</button></form></Door>;
  }
  return <Door><h1 className="h">Join {invite.business_name}</h1><p>{invite.inviter} invited you as {/^[aeiou]/.test(invite.role) ? "an" : "a"} {invite.role}.</p><Join token={token} /></Door>;
}
