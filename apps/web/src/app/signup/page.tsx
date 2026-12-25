import type { Metadata } from "next";
import { SignUp } from "@/components/AuthForms";
import { Scene } from "@/components/Scene";
import { nextPath } from "@/lib/next-path";

export const metadata: Metadata = { title: "Create an account" };

export default async function Page({ searchParams }: PageProps<"/signup">) {
  return <Scene><SignUp next={nextPath((await searchParams).next)} /></Scene>;
}
