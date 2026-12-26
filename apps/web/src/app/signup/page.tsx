import type { Metadata } from "next";
import { SignUp } from "@/components/AuthForms";
import { Door } from "@/components/Public";
import { nextPath } from "@/lib/next-path";

export const metadata: Metadata = { title: "Create an account" };

export default async function Page({ searchParams }: PageProps<"/signup">) {
  return <Door><SignUp next={nextPath((await searchParams).next)} /></Door>;
}
