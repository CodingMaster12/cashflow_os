"use client";
import type { Finding, Workspace } from "@/lib/types";
import { mayEdit } from "@/lib/may";
import { FindingList } from "./FindingList";
import { Mark } from "./Mark";

export const Findings = ({ w, findings }: { w: Workspace; findings: Finding[] }) => (
  <FindingList findings={findings} openings={w.openings} href={id => `/app/openings/${id}`} end={mayEdit(w) ? f => <Mark w={w.id} id={f.id} wrong={f.wrong} /> : undefined} />
);
