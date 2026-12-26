"use client";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { saveBrief, startSearch } from "@/app/actions/work";
import { keepDraft, rawDraft, readDraft } from "@/lib/draft";
import type { Brief } from "@/lib/types";
import { BriefFields } from "./BriefFields";
import { Say, Submit, useForm } from "./ui";

/** On the front page: keeps the answers, then asks for an account. */
export function BriefDraft() {
  const go = useRouter(), [errors, setErrors] = useState({});
  return (
    <form className="form" noValidate onSubmit={e => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      if (!f.getAll("fields").length) { setErrors({ fields: "Pick at least one field." }); return; }
      keepDraft(f); go.push("/signup");
    }}><BriefFields errors={errors} /><div><button className="btn">Start a search</button></div></form>
  );
}

const never = () => () => {};
/** The last step of signing up. */
export function BriefStart({ another }: { another: boolean }) {
  const { state, pending, form } = useForm(startSearch), draft = useSyncExternalStore(never, rawDraft, () => null);
  return (
    <form {...form} className="form">
      {another && <input type="hidden" name="new" value="1" />}
      <BriefFields key={draft ?? ""} from={readDraft(draft)} errors={state.fields} />
      <Say state={state} />
      <div><Submit pending={pending} busy="Opening…">Open my workspace</Submit></div>
    </form>
  );
}

export function BriefEdit({ w, brief, canEdit }: { w: string; brief: Brief; canEdit: boolean }) {
  const { state, pending, form } = useForm(saveBrief.bind(null, w));
  return <form {...form} className="form"><BriefFields from={brief} errors={state.fields} disabled={!canEdit} /><Say state={state} />{canEdit && <div><Submit small pending={pending}>Save where to look</Submit></div>}</form>;
}
