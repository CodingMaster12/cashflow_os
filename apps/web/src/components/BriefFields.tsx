import { BUDGETS, FIELDS, HOURS } from "@/lib/stages";
import type { Brief } from "@/lib/types";
import { Field, Select } from "./ui";

type Answers = Pick<Brief, "fields" | "hours" | "budget" | "knows">;
export const BLANK: Answers = { fields: ["fin", "edu", "act"], hours: "2_to_5", budget: "nothing", knows: "" };

/** The four questions that steer every search. */
export function BriefFields({ from = BLANK, errors = {}, disabled }: { from?: Answers; errors?: Record<string, string>; disabled?: boolean }) {
  return (
    <fieldset className="form bare" disabled={disabled}>
      <div className="fld" role="group" aria-labelledby="brief-fields"><span id="brief-fields">Fields to search</span>
        <div className="picks">{Object.entries(FIELDS).map(([k, n]) => <label key={k} className="pick"><input type="checkbox" name="fields" value={k} defaultChecked={from.fields.includes(k as Answers["fields"][number])} />{n}</label>)}</div>
        {errors.fields && <small className="err" role="alert">{errors.fields}</small>}</div>
      <div className="f2"><Select label="Hours you can give each week" name="hours" options={HOURS} defaultValue={from.hours} /><Select label="Most you will spend a month" name="budget" options={BUDGETS} defaultValue={from.budget} /></div>
      <Field label="What you know well (optional)" name="knows" maxLength={300} placeholder="Coaching, bookkeeping, a local club" defaultValue={from.knows} error={errors.knows} />
    </fieldset>
  );
}
