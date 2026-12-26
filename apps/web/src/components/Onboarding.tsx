"use client";
import { useEffect, useRef, useState } from "react";
import { createBusiness } from "@/app/actions/business";
import { DAYS, INDUSTRIES, MONTHS, PROVINCES, STATE_WORD, type Tone, ZONE_FOR } from "@/lib/options";
import { todayIn } from "@/lib/dates";
import { readMoney, showMoney } from "@/lib/money";
import { Field, Say, Select, Submit, useForm } from "./ui";
import { Water } from "./Water";

const STEP_OF: Record<string, number> = { name: 0, industry: 0, province: 0, cash: 1, as_of: 1, reserve: 2 };

export function Onboarding() {
  const { state, pending, form } = useForm(createBusiness);
  const [step, setStep] = useState(0), [v, setV] = useState({ name: "", cash: "", reserve: "", as_of: null as string | null }), [tried, setTried] = useState(-1);
  const [zone, setZone] = useState(ZONE_FOR.ON), [max, setMax] = useState(""), head = useRef<HTMLHeadingElement>(null), first = useRef(true), [seen, setSeen] = useState(state);
  const put = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.value });
  // The server judges "today" by the business's own time zone, which can still be on yesterday's date.
  useEffect(() => { setMax(todayIn(zone)); }, [zone]); // eslint-disable-line react-hooks/set-state-in-effect
  const asOf = v.as_of ?? max;
  useEffect(() => { if (first.current) first.current = false; else head.current?.focus(); }, [step]);
  if (seen !== state) {
    setSeen(state);
    const bad = Object.keys(state.fields ?? {}).map(k => STEP_OF[k.replace("opening.", "").replace("amount", "cash")] ?? 0);
    if (bad.length) setStep(Math.min(...bad));
  }

  const cash = readMoney(v.cash), reserve = readMoney(v.reserve), keep = reserve && !reserve.startsWith("-") ? reserve : null;
  // Heights for the picture only. The saved figures are the text above, never these numbers.
  const c = Number(cash ?? 0), r = step > 1 || v.reserve ? Number(keep ?? 0) : 0, top = Math.max(c, r, 1) * 1.25;
  const tone: Tone = cash === null ? "tight" : c < 0 ? "short" : c < r ? "tight" : "healthy";
  const local: Record<string, string | undefined> = {
    name: v.name.trim() ? undefined : "Enter your business name.",
    cash: cash ? undefined : "Enter an amount, like 24,000. Use a minus if you are overdrawn.",
    as_of: !asOf ? "Pick the date of that balance." : asOf > max ? "Pick today or an earlier date." : undefined,
    reserve: keep ? undefined : "Enter an amount, or 0 if you do not keep one.",
  };
  const problem = (k: string) => (tried >= STEP_OF[k] ? local[k] : undefined) ?? state.fields?.[k];
  const stuck = Object.keys(local).some(k => STEP_OF[k] === step && local[k]);

  return (
    <>
      <Water tone={tone} level={cash === null ? .05 : c / top} cash={cash ? { at: 0, label: `Cash ${showMoney(cash)}` } : undefined}
        reserve={keep && r > 0 ? { at: r / top, label: `Reserve ${showMoney(keep)}` } : undefined} />
      <main className="scenebox">
        <form {...form} className="card" onSubmit={e => {
          setTried(Math.max(tried, step));
          if (stuck || step < 2) { e.preventDefault(); if (!stuck) setStep(step + 1); } else form.onSubmit(e);
        }}>
          <p className="hint">Step {step + 1} of 3</p>
          <section hidden={step !== 0} className="grid gap-4">
            <h1 ref={step === 0 ? head : null} tabIndex={-1} className="outline-none">What do you run?</h1>
            <Field label="Business name" name="name" value={v.name} onChange={put("name")} maxLength={120} autoComplete="organization" error={problem("name")} />
            <fieldset className="field"><legend className="mb-2">Trade</legend><div className="pickset">
              {Object.entries(INDUSTRIES).map(([k, t]) => <label key={k}><input type="radio" name="industry" value={k} defaultChecked={k === "hvac"} /><span>{t}</span></label>)}
            </div></fieldset>
            <Select label="Province" name="province" options={PROVINCES} defaultValue="ON" onChange={e => setZone(ZONE_FOR[e.target.value])} />
            <details><summary className="cursor-pointer font-semibold py-2">Week and fiscal year</summary><div className="pair pt-2">
              <Select label="Your week starts" name="week_start_day" options={DAYS} defaultValue="1" />
              <Select label="Fiscal year starts" name="fiscal_year_start_month" options={MONTHS} defaultValue="1" />
            </div></details>
          </section>
          <section hidden={step !== 1} className="grid gap-4">
            <h1 ref={step === 1 ? head : null} tabIndex={-1} className="outline-none">How much is in the bank?</h1>
            <Field label="Cash across your business accounts" name="cash" money="big" value={v.cash} onChange={put("cash")} placeholder="24,000" error={problem("cash")} hint="Copy it from your bank’s website. We never ask for your bank login." />
            <Field label="Balance on" name="as_of" type="date" value={asOf} max={max} onChange={put("as_of")} error={problem("as_of") ?? state.fields?.["opening.as_of"]} />
          </section>
          <section hidden={step !== 2} className="grid gap-4">
            <h1 ref={step === 2 ? head : null} tabIndex={-1} className="outline-none">What should you never dip below?</h1>
            <Field label="Your reserve" name="reserve" money="big" value={v.reserve} onChange={put("reserve")} placeholder="8,000" error={problem("reserve")} hint="Many owners start with one payroll. We warn you when cash is headed under this line." />
            {cash && keep && <p className="font-bold" aria-live="polite">{STATE_WORD[tone]} today.</p>}
          </section>
          <Say state={state} />
          <div className="grid grid-flow-col auto-cols-fr gap-3">
            {step > 0 && <button type="button" className="btn line" onClick={() => setStep(step - 1)}>Back</button>}
            <Submit pending={pending} busy="Setting up…">{step < 2 ? "Continue" : "Finish setup"}</Submit>
          </div>
        </form>
      </main>
    </>
  );
}
