import type { Metadata } from "next";
import { Forgot } from "@/components/AuthForms";
import { Scene } from "@/components/Scene";

export const metadata: Metadata = { title: "Reset your password" };

export default function Page() {
  return <Scene tone="tight"><Forgot /></Scene>;
}
