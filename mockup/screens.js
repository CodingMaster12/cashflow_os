// Four calmer app screens. They share the sample forecast with the site, so a moved invoice shows up here too.
import { WEEKS, RESERVE, OPENING, forecast, money, fmtDate, STATE_WORD } from "./data.js";
const PAGES = ["Overview", "Forecast", "Transactions", "Cash items", "Scenarios", "Insights", "Imports", "Settings"], READY = ["Overview", "Forecast", "Scenarios", "Imports"];
const ST = { healthy: "var(--jade)", tight: "var(--amber)", short: "var(--red)" };
let page = "Overview", week = null, delay = 3, dupe = "skip", moves = {}, host = null;
const vial = `<span class="vial" aria-hidden="true"><i></i></span>`;

function pool(sets, on) {
  const W = 1000, H = 320, hi = 3900000, lo = -900000, x = i => i / WEEKS * W, y = c => 20 + (hi - c) / (hi - lo) * (H - 56);
  const path = rows => { const v = [OPENING, ...rows.map(r => r.closing)]; let d = `M0,${y(v[0])}`; for (let i = 1; i < v.length; i++) { const a = x(i - 1) , b = x(i - .5) + (i === WEEKS ? W / 26 : 0); const p = i === 1 ? 0 : x(i - 1.5), q = i === WEEKS ? W : x(i - .5); const m = (p + q) / 2; d += `C${m},${y(v[i - 1])} ${m},${y(v[i])} ${q},${y(v[i])}`; } return d; };
  const main = path(sets[0].rows);
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Closing cash by week. Lowest ${money(sets[0].low.closing)} in week ${sets[0].low.w}. Reserve ${money(RESERVE)}.">
  <defs><pattern id="pd" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="4" cy="4" r="1.3" fill="var(--st)"/></pattern><linearGradient id="pf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#000"/></linearGradient><mask id="pm"><rect width="${W}" height="${H}" fill="url(#pf)"/></mask></defs>
  <path d="${main}V${H}H0Z" fill="var(--ink)"/><path d="${main}V${H}H0Z" fill="url(#pd)" mask="url(#pm)" transform="translate(0 9)"/>
  ${sets.slice(1).map(s => `<path d="${path(s.rows)}" fill="none" stroke="var(--paper)" stroke-width="3" stroke-dasharray="${s.dash}" vector-effect="non-scaling-stroke"/>`).join("")}
  <path d="M0,${y(RESERVE)}H${W}" stroke="var(--red)" stroke-width="2.5" stroke-dasharray="8 6" vector-effect="non-scaling-stroke"/>
  ${sets[0].rows.map((r, i) => `<rect class="hit" data-w="${r.w}" data-on="${+(r.w === on)}" x="${x(i)}" y="0" width="${W / WEEKS}" height="${H}"/>`).join("")}</svg>`;
}
const weekNames = rows => `<div style="display:grid;grid-template-columns:repeat(13,minmax(0,1fr));background:var(--ink);color:var(--st);text-align:center;font-weight:700;font-size:14px;padding:0 0 10px">${rows.map(r => `<span>${r.w}</span>`).join("")}</div>`;
const drill = r => `<h3>Week ${r.w}, from ${fmtDate(r.date)}</h3><table class="rows"><thead><tr><th>Item</th><th>Source</th><th class="r">Amount</th></tr></thead><tbody><tr><td>Opening cash</td><td>Week ${r.w - 1 || "start"}</td><td class="r">${money(r.opening)}</td></tr>${r.items.map(i => `<tr><td>${i.name}</td><td><span class="tag ${i.moved ? "a" : ""}">${i.moved ? "Date changed" : i.kind}</span></td><td class="r">${money(i.amount, true)}</td></tr>`).join("")}<tr><td><b>Closing cash</b></td><td>Estimate</td><td class="r"><b>${money(r.closing)}</b></td></tr></tbody></table>`;

function compare(f) {
    const late = forecast(moves, { delay }), stock = forecast({ ...moves, units: 12 }), rows = [["Base", f], [`Customers pay ${delay} weeks late`, late], ["Buy AC stock in week 12", stock]];
    return `<div class="pool"><p class="cap">Water: base. Dashed: paid late. Dotted: AC stock later.</p>${pool([f, { ...late, dash: "12 7" }, { ...stock, dash: "2 6" }], 0)}${weekNames(f.rows)}</div>
    <div class="scroll" style="margin-top:22px"><table class="rows"><thead><tr><th>Illustrative scenario</th><th class="r">Lowest cash</th><th class="r">Week</th><th class="r">Weeks below reserve</th><th class="r">End of week 13</th></tr></thead><tbody>${rows.map(([n, s]) => `<tr><td><b>${n}</b> <span class="tag ${{ healthy: "g", tight: "a", short: "r" }[s.state]}">${STATE_WORD[s.state]}</span></td><td class="r">${money(s.low.closing)}</td><td class="r">${s.low.w}</td><td class="r">${s.below.length}</td><td class="r">${money(s.end)}</td></tr>`).join("")}</tbody></table></div>`;
}
const screens = {
  Overview(f) {
    const w = week ?? f.low.w, bill = f.rows.flatMap(r => r.items.filter(i => i.amount <= -1000000).map(i => ({ ...i, r })))[0], max = Math.max(...f.rows.map(r => Math.max(r.inn, r.out)));
    return `<h2>${f.state === "healthy" ? "You stay above your reserve for 13 weeks" : f.state === "tight" ? `Week ${f.below[0].w} dips under your reserve` : `Week ${f.low.w} goes overdrawn`}</h2><p class="sub">Forecast as of Jan 4, 2027. Past weeks are actual bank rows; everything after today is an estimate.</p>
    <dl class="figs"><div><dt>Cash today</dt><dd>${money(OPENING)}</dd><small>Actual, Jan 4</small></div><div><dt>Lowest point</dt><dd>${money(f.low.closing)}</dd><small>Estimate, week ${f.low.w}</small></div><div><dt>End of week 13</dt><dd>${money(f.end)}</dd><small>Estimate, Apr 4</small></div><div><dt>Next large bill</dt><dd>${money(bill.amount)}</dd><small>${bill.name}, ${fmtDate(bill.r.date)}</small></div></dl>
    <div class="pool"><p class="cap">${vial}${STATE_WORD[f.state]}. Dashed line is your ${money(RESERVE)} reserve.</p>${pool([f], w)}${weekNames(f.rows)}</div>
    <div class="duo"><div>${drill(f.rows[w - 1])}</div><div><h3>In and out each week</h3><table class="rows"><thead><tr><th>Week</th><th>In (solid), out (striped)</th></tr></thead><tbody>${f.rows.map(r => `<tr><td style="padding:5px 12px 5px 0">${r.w}</td><td style="padding:5px 0"><span class="flow" style="width:${r.inn / max * 100}%"></span><span class="flow o" style="width:${r.out / max * 100}%;margin-top:3px"></span></td></tr>`).join("")}</tbody></table></div></div>`;
  },
  Forecast(f) {
    const w = week ?? f.low.w;
    return `<h2>13-week forecast</h2><p class="sub">Opening cash, plus what comes in, minus what goes out. Click a week to see what is behind it.</p><div class="duo" style="grid-template-columns:minmax(0,1.5fr) minmax(0,1fr)"><div class="scroll"><table class="rows"><thead><tr><th>Week</th><th class="r">Opening</th><th class="r">In</th><th class="r">Out</th><th class="r">Closing</th><th class="r">Status</th></tr></thead><tbody>${f.rows.map(r => { const s = r.closing < 0 ? "r" : r.closing < RESERVE ? "a" : ""; return `<tr data-w="${r.w}" tabindex="0" class="${r.w === w ? "on" : ""}"><td><b>${r.w}</b> ${fmtDate(r.date)}</td><td class="r">${money(r.opening)}</td><td class="r">${money(r.inn)}</td><td class="r">${money(-r.out)}</td><td class="r"><b>${money(r.closing)}</b></td><td class="r"><span class="tag ${s}">${s === "r" ? "Overdrawn" : s ? "Below" : "OK"}</span></td></tr>`; }).join("")}</tbody></table></div><div>${drill(f.rows[w - 1])}</div></div>`;
  },
  Scenarios(f) {
    return `<h2>What if customers pay late?</h2><p class="sub">Each scenario is a separate copy. Your base forecast and bank rows never change.</p><label class="field" style="max-width:420px;margin:18px 0" for="delay"><span id="delayText">Invoices paid ${delay} weeks late</span><input class="rng" id="delay" type="range" min="0" max="6" value="${delay}"></label><div id="scen">${compare(f)}</div>`;
  },
  Imports() {
    const sel = (l, v) => `<label class="field">${l}<select id="map-${l}">${["Date", "Description", "Withdrawals", "Deposits", "Balance", "Not used"].map(o => `<option ${o === v ? "selected" : ""}>${o}</option>`).join("")}</select></label>`;
    const n = dupe === "skip" ? 3 : 4;
    return `<h2>Check the bank file before it goes in</h2><p class="sub">december-chequing.csv. Match your bank’s columns, then look over the rows. Nothing is saved until you import.</p><div class="maps">${sel("Date", "Date")}${sel("Details", "Description")}${sel("Money out", "Withdrawals")}${sel("Money in", "Deposits")}</div>
    <div class="scroll"><table class="rows"><thead><tr><th>Row</th><th>Date</th><th>Details</th><th class="r">Amount</th><th style="padding-left:20px">Check</th></tr></thead><tbody>
    <tr><td>1</td><td>2026-12-14</td><td>E-TRANSFER DEPOSIT</td><td class="r">+$1,840.00</td><td style="padding-left:20px"><span class="tag">Ready</span></td></tr>
    <tr><td>2</td><td>2026-12-15</td><td>PLUMBING SUPPLY COUNTER</td><td class="r">−$412.67</td><td style="padding-left:20px"><span class="tag">Ready</span></td></tr>
    <tr class="dup"><td>3</td><td>2026-12-15</td><td>PLUMBING SUPPLY COUNTER</td><td class="r">−$412.67</td><td style="padding-left:20px"><span class="tag a">Looks like row 2</span> <button class="btn sm ${dupe === "skip" ? "" : "line"}" data-dupe="skip" aria-pressed="${dupe === "skip"}">Skip</button> <button class="btn sm ${dupe === "keep" ? "" : "line"}" data-dupe="keep" aria-pressed="${dupe === "keep"}">Keep both</button></td></tr>
    <tr class="rej"><td>4</td><td>31/02/2026</td><td>FUEL CARD</td><td class="r">−$96.20</td><td style="padding-left:20px"><span class="tag r">That date doesn’t exist</span></td></tr>
    <tr><td>5</td><td>2026-12-18</td><td>PAYROLL</td><td class="r">−$6,200.00</td><td style="padding-left:20px"><span class="tag">Ready</span></td></tr></tbody></table></div>
    <p style="margin:20px 0;max-width:60ch"><b>${n} rows will import.</b> ${dupe === "skip" ? "1 duplicate skipped, " : ""}1 row rejected.</p>`;
  },
};
export function renderApp(el, m) {
  host = el; moves = m; const f = forecast(moves); el.style.setProperty("--st", ST[f.state]); el.dataset.state = f.state;
  el.innerHTML = `<div class="shell"><aside class="rail"><span class="mark">${vial}CashFlow OS</span><div>${PAGES.map(p => `<button data-p="${p}" ${p === page ? 'aria-current="page"' : ""} ${READY.includes(p) ? "" : "disabled"}>${p}</button>`).join("")}</div><small>Greyed pages aren’t in this mockup. They get the same look.</small></aside><div class="work"><div class="top"><b>Sample HVAC contractor</b><span>Week of Jan 4, 2027</span><span class="sp"></span><span class="samp">Sample data, not real company financials</span>${page === "Imports" ? "" : `<button class="btn sm" data-p="Imports">Import bank CSV</button>`}</div>${screens[page](f)}</div></div>`;
  if (!el.dataset.wired) {
    el.dataset.wired = 1;
    el.addEventListener("click", e => { const t = e.target.closest("[data-p],[data-w],[data-dupe]"); if (!t || t.disabled) return; if (t.dataset.p) { page = t.dataset.p; week = null; scrollTo(0, 0); } if (t.dataset.w) week = +t.dataset.w; if (t.dataset.dupe) dupe = t.dataset.dupe; renderApp(host, moves); });
    el.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.dataset?.w) { week = +e.target.dataset.w; renderApp(host, moves); } });
    el.addEventListener("input", e => { if (e.target.id === "delay") { delay = +e.target.value; host.querySelector("#delayText").textContent = `Invoices paid ${delay} weeks late`; host.querySelector("#scen").innerHTML = compare(forecast(moves)); } });
  }
}
