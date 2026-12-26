import type { Metadata } from "next";
import { Forgot } from "@/components/AuthForms";
import { Door } from "@/components/Public";

export const metadata: Metadata = { title: "Reset your password" };

export default function Page() {
  return <Door><Forgot /></Door>;
}
