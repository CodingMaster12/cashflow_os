"use client";
import { acceptInvite } from "@/app/actions/business";
import { Say, Submit, useForm } from "./ui";

export function Join({ token }: { token: string }) {
  const { state, pending, form } = useForm(acceptInvite);
  return <form {...form} className="grid gap-4"><input type="hidden" name="token" value={token} /><Say state={state} /><Submit pending={pending} busy="Joining…">Join the team</Submit></form>;
}
