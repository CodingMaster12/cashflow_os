"use client";
import { useState } from "react";
import { makeKey, stopKey } from "@/app/actions/work";
import type { HelperKey } from "@/lib/types";
import { Copy } from "./Copy";
import { useAct, When } from "./ui";

export const PROMPT = "Read playbooks/README.md and do the next piece of work on the Landfall list.";

/** Makes a key for the helper and says exactly where it goes. */
export function HelperPanel({ w, keys, address }: { w: string; keys: HelperKey[]; address: string }) {
  const [fresh, setFresh] = useState(""), { pending, act } = useAct();
  const make = () => act(async () => { const r = await makeKey(w); if (r.key) setFresh(r.key); return r; });
  return (
    <section id="helper"><h2 className="h2">Your helper</h2><p>It searches, scores, writes plans and builds. It runs as a Claude Code session on your own Claude plan, so there is no extra bill from this site. Its key can add research and drafts to this workspace. It cannot agree a price, put anything live, read other workspaces or change who has access.</p>
      {keys.map(k => <div key={k.id} className="set"><div><b>{k.title}</b><br /><span className="small">{k.last_used_at ? <>Last used <When at={k.last_used_at} /></> : "Not used yet"}</span></div><button className="txt" disabled={pending} onClick={() => act(() => stopKey(w, k.id), "Key turned off.")}>Turn off<span className="skip"> {k.title}</span></button></div>)}
      {fresh && <div className="sheet told-key" role="status"><p className="k">Copy both lines now. The key is not shown again.</p><Copy label="Settings for the helper" text={`LANDFALL_URL=${address}\nLANDFALL_KEY=${fresh}`} /></div>}
      <div className="row gap"><button className="btn s" disabled={pending} onClick={make}>{keys.length ? "Make another key" : "Make a key"}</button></div>
      <details open={Boolean(fresh)}><summary>How to connect it</summary><ol className="steps">
        <li>Open <a href="https://claude.ai/code" target="_blank" rel="noopener noreferrer">claude.ai/code</a> and make an environment for this site’s GitHub repository. Paste the two lines into its environment variables.</li>
        <li>In the same environment, allow web access to the address in the first line and to the sites it should read.</li>
        <li>Make a scheduled task there, once a day or once a week, with this text:<Copy label="Text for the scheduled task" text={PROMPT} /></li></ol></details>
    </section>
  );
}
