import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { logOut } from "@/app/actions/auth";
import { BriefStart } from "@/components/Brief";
import { Door } from "@/components/Public";
import { api, getRef } from "@/lib/api";
import type { Workspace } from "@/lib/types";

export const metadata: Metadata = { title: "Where to look" };

export default async function Page({ searchParams }: PageProps<"/onboarding">) {
  const { ref } = await getRef(), another = (await searchParams).new !== undefined;
  const w = ref && !another ? await api<Workspace>(`/workspaces/${ref.id}`) : null, mayAnswer = !w || w.role === "owner" || w.role === "admin";
  if (w?.brief) redirect("/app");
  return (
    <Door>
      <h1 className="h">Tell it <b>where to look</b></h1>
      {mayAnswer
        ? <><p className="lead">Four answers. You can change them later in Settings.</p><BriefStart another={another} /></>
        : <p className="lead">{w!.name} is not set up yet. An owner or admin answers four questions first, then you can read everything here.</p>}
      <form action={logOut}><button className="txt">Log out</button></form>
    </Door>
  );
}
