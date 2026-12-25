import type { Metadata } from "next";
import { logOut } from "@/app/actions/auth";
import { Mark } from "@/components/ui";
import { Onboarding } from "@/components/Onboarding";
import { getMe } from "@/lib/api";

export const metadata: Metadata = { title: "Set up your business" };

export default async function Page() {
  const me = await getMe();
  return (
    <>
      <header className="nav"><Mark href={me.businesses.length ? "/app/overview" : "/"} /><form action={logOut} className="pointer-events-auto"><button className="link">Log out</button></form></header>
      <Onboarding />
    </>
  );
}
