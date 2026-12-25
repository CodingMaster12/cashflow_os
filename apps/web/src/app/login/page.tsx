import type { Metadata } from "next";
import { LogIn } from "@/components/AuthForms";
import { Scene } from "@/components/Scene";
import { nextPath } from "@/lib/next-path";

export const metadata: Metadata = { title: "Log in" };

export default async function Page({ searchParams }: PageProps<"/login">) {
  return <Scene><LogIn next={nextPath((await searchParams).next)} /></Scene>;
}
