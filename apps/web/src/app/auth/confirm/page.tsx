import type { Metadata } from "next";
import { Confirm } from "@/components/AuthForms";
import { Scene } from "@/components/Scene";

export const metadata: Metadata = { title: "Confirm", robots: { index: false }, referrer: "no-referrer" };

export default async function Page({ searchParams }: PageProps<"/auth/confirm">) {
  const q = await searchParams, one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
  return <Scene><Confirm token={one(q.token_hash)} type={one(q.type)} next={one(q.next)} /></Scene>;
}
