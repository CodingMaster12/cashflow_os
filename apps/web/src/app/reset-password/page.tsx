import type { Metadata } from "next";
import { NewPassword } from "@/components/AuthForms";
import { Scene } from "@/components/Scene";

export const metadata: Metadata = { title: "Choose a new password" };

export default function Page() {
  return <Scene tone="tight"><NewPassword /></Scene>;
}
