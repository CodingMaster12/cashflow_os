import type { Metadata } from "next";
import { LogIn } from "@/components/AuthForms";
import { Door } from "@/components/Public";
import { nextPath } from "@/lib/next-path";

export const metadata: Metadata = { title: "Log in" };

export default async function Page({ searchParams }: PageProps<"/login">) {
  return <Door><LogIn next={nextPath((await searchParams).next)} /></Door>;
}
