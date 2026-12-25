import { createStage } from "./stage.js";
import { WEEKS, OPENING, RESERVE, BIG, forecast, money, fmtDate, STATE_WORD } from "./data.js";
import { renderApp } from "./screens.js";
import { renderStyle } from "./sheet.js";

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const still = matchMedia("(prefers-reduced-motion: reduce)"), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const PALETTES = { Jade: "#1fc492", Sky: "#62b6ff", Lime: "#c3e83c", Paper: "#eceee4" };
const COLOUR = { healthy: PALETTES.Jade, tight: "#ffc21a", short: "#ff5a3c" };
const HEADS = ["Don’t run dry.", "Know your low week.", "Cash has a tide."];
const root = document.documentElement;
const moves = {}; let fc = forecast(moves), week = fc.low.w, shown = null;

/* ---------- stage ---------- */
let stage = null, intro = false;
try { stage = createStage($("#stage"), { still: still.matches, dot: 1 }); } catch (e) { console.error(e); }
document.body.classList.toggle("no-gl", !stage);

function paint(state, x, y) {
  if (intro) return;
  if (shown === state + COLOUR[state]) return; shown = state + COLOUR[state];
  document.body.dataset.state = state; root.style.setProperty("--ground", COLOUR[state]);
  stage?.ground(COLOUR[state], x, y);
}

/* ---------- headline texture ---------- */
const h1 = $("#headline");
function drawHeadline() {
  if (!stage) return;
  const { W, H } = stage.size(), d = Math.min(devicePixelRatio || 1, 2), c = document.createElement("canvas"); c.width = Math.round(W * d); c.height = Math.round(H * d);
  const g = c.getContext("2d"), cs = getComputedStyle(h1); g.scale(d, d); g.fillStyle = "#fff"; g.textBaseline = "alphabetic";
  g.font = `900 ${cs.fontSize} Anybody`; if ("letterSpacing" in g) g.letterSpacing = cs.letterSpacing;
  const top = $("#hero").getBoundingClientRect().top, fm = g.measureText("Hg"), asc = fm.fontBoundingBoxAscent, desc = fm.fontBoundingBoxDescent;
  for (const s of h1.querySelectorAll("span")) for (const r of s.getClientRects()) { g.fillText(s.textContent, r.left, r.top - top + (r.height - asc - desc) / 2 + asc); }
  stage.text(c);
}

/* ---------- tank ---------- */
const plot = $("#plot"), HI = 4700000, LO = -900000;
let box = { left: 0, top: 0, width: 1, height: 1 };
const measure = () => { const r = plot.getBoundingClientRect(); box = { left: r.left, top: r.top, width: r.width, height: r.height }; };
const colX = w => box.left + (w - .5) * box.width / WEEKS, valY = c => box.top + (HI - c) / (HI - LO) * box.height;
let slopes = [], ys = [];
function curve() {
  const v = [OPENING, ...fc.rows.map(r => r.closing)], n = v.length, d = v.slice(1).map((b, i) => b - v[i]);
  const m = v.map((_, i) => (i === 0 || i === n - 1 ? 0 : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]))); ys = v; slopes = m;
}
function cashAt(x) {
  const t = clamp((x - box.left) / (box.width / WEEKS) + .5, 0, WEEKS), i = Math.min(WEEKS - 1, Math.floor(t)), f = t - i, f2 = f * f, f3 = f2 * f;
  return (2 * f3 - 3 * f2 + 1) * ys[i] + (f3 - 2 * f2 + f) * slopes[i] + (-2 * f3 + 3 * f2) * ys[i + 1] + (f3 - f2) * slopes[i + 1];
}

$("#buoys").innerHTML = BIG.map(b => `<button class="buoy" id="b-${b.id}" data-id="${b.id}" role="slider" aria-valuemin="1" aria-valuemax="13"><b>${money(b.amount, true)}</b><span class="n">${b.name}</span><span class="s">${b.short}</span></button>`).join("");
const buoys = BIG.map(b => ({ ...b, el: $("#b-" + b.id), x: null, drag: false }));

function update(from) {
  fc = forecast(moves); curve();
  const lo = fc.low, wk = `week ${lo.w}`;
  $("#verdict").textContent = fc.state === "healthy" ? `Your low is ${money(lo.closing)}, in ${wk}.`
    : fc.state === "tight" ? `Week ${lo.w} dips to ${money(lo.closing)}.` : `Week ${lo.w} goes ${money(-lo.closing)} overdrawn.`;
  $("#word").textContent = STATE_WORD[fc.state];
  $("#axis").innerHTML = fc.rows.map(r => `<button data-w="${r.w}" aria-pressed="${r.w === week}" aria-label="Week ${r.w}, ${fmtDate(r.date)}, closing ${money(r.closing)}"><b>${r.w}</b><span>${fmtDate(r.date)}</span><em>${r.closing < 0 ? "−" : ""}${Math.abs(r.closing / 1e5).toFixed(1)}k</em></button>`).join("");
  slip();
  for (const b of buoys) { const w = moves[b.id] ?? b.week; b.el.setAttribute("aria-valuenow", w); b.el.setAttribute("aria-valuetext", `Week ${w}, ${fmtDate(fc.rows[w - 1].date)}`); b.el.setAttribute("aria-label", `${b.name}, ${money(b.amount, true)}. Expected week`); b.el.classList.toggle("moved", w !== b.week); }
  $("#late").textContent = (moves.furnace ?? 3) >= 12 ? "Pay the furnace invoice on time" : "Pay the furnace invoice 3 weeks late".replace("3 weeks late", moves.furnace > 3 ? "3 weeks later still" : "3 weeks late");
  paint(fc.state, from?.x, from?.y); if (!$("#app").hidden) renderApp($("#app"), moves);
}
function slip() {
  const r = fc.rows[week - 1];
  $("#slip").innerHTML = `<h3>Week ${r.w} <span>from ${fmtDate(r.date)}</span></h3><dl><div><dt>Opening cash</dt><dd>${money(r.opening)}</dd></div>${r.items.map(i => `<div class="i"><dt>${i.name} <small>${i.moved ? "Date changed" : i.kind}</small></dt><dd>${money(i.amount, true)}</dd></div>`).join("")}<div class="t"><dt>Closing cash</dt><dd>${money(r.closing)}</dd></div></dl><p>${r.closing < 0 ? "Below zero." : r.closing < RESERVE ? `${money(RESERVE - r.closing)} under reserve.` : `${money(r.closing - RESERVE)} over reserve.`} Estimate.</p>`;
}
function pick(w) { week = w; $$("#axis button").forEach(b => b.setAttribute("aria-pressed", +b.dataset.w === w)); slip(); stage?.kick(colX(w), 160); }
$("#axis").addEventListener("click", e => { const b = e.target.closest("button"); if (b) pick(+b.dataset.w); });
const setWeek = (b, w, at) => { w = clamp(w, 1, WEEKS); if (w === (moves[b.id] ?? b.week)) return; if (w === b.week) delete moves[b.id]; else moves[b.id] = w; update(at); };
for (const b of buoys) {
  b.el.addEventListener("pointerdown", e => { b.drag = true; b.px = e.clientX; b.el.setPointerCapture(e.pointerId); b.el.classList.add("held"); });
  b.el.addEventListener("pointermove", e => { if (!b.drag) return; b.px = e.clientX; setWeek(b, Math.round((e.clientX - box.left) / (box.width / WEEKS) + .5), { x: e.clientX, y: e.clientY }); });
  for (const t of ["pointerup", "pointercancel"]) b.el.addEventListener(t, () => { if (!b.drag) return; b.drag = false; b.el.classList.remove("held"); stage?.kick(colX(moves[b.id] ?? b.week), 320); pick(fc.low.w); });
  b.el.addEventListener("keydown", e => { const s = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key]; if (!s) return; e.preventDefault(); const w = (moves[b.id] ?? b.week) + s; setWeek(b, w, { x: colX(w), y: box.top }); pick(fc.low.w); });
}
$("#late").addEventListener("click", () => { const b = buoys[0], w = moves.furnace ?? 3; setWeek(b, w >= 12 ? 3 : w + 3, { x: colX(w), y: box.top + 80 }); pick(fc.low.w); });
$("#reset").addEventListener("click", () => { for (const k in moves) delete moves[k]; update(); pick(fc.low.w); });

/* ---------- scroll story ---------- */
const PERSON = 1, HOUSE = 2, INVOICE = 3; let born = null, tall = false;
function layout(now) {
  const { W, H } = stage.size(), top = id => $(id).getBoundingClientRect().top, y = -top("#hero"), s = stage.state;
  tall = W < 760; const unit = Math.min(H * .232, W * (tall ? .19 : .150));
  measure();
  const tk = top("#tank"), rise = smooth(0, .58, y / H), drain = smooth(.95, .2, tk / H);
  const age = born === null ? 0 : (now - born) / 1000, fill = still.matches ? 1 : smooth(.15, 2.3, age), hero = mix(H * 1.04, H * (tall ? .53 : .605), fill);
  s.cut = tall ? -1.95 : -2.4; s.selY = [box.top, box.top + box.height];
  s.calm = drain > .5 ? box.top + box.height : y < H ? $(".hero-foot").getBoundingClientRect().top - 6 : 1e5;
  s.level = x => { const a = mix(hero, -H * .14, rise); return drain > 0 ? mix(a, valY(cashAt(x)), drain) : a; };
  document.body.classList.toggle("wet", hero < H * .70);
  document.body.classList.toggle("under", stage.surfaceAt(W * .2) < 34);
  s.textY = -y; s.textOn = y < H * 1.3 ? 1 : 0;
  s.linesOn = drain; s.lines = [valY(RESERVE), valY(0), box.left, box.left + box.width];
  s.sel = drain > .98 ? [box.left + (week - 1) * box.width / WEEKS, box.left + week * box.width / WEEKS, 1] : [0, 0, 0];

  // Which object the dots are printing, and where
  const ox = W * (tall ? .5 : .735), oy = H * (tall ? .30 : .50), big = Math.min(H * .215, W * (tall ? .19 : .118));
  const person = [W * (tall ? .785 : .812), hero - unit * 1.36 - y * 1.0, unit];
  const g = top("#guess"), c = top("#close");
  const seg = [[PERSON, HOUSE, smooth(.34, .86, y / H)], [HOUSE, INVOICE, smooth(.72, .24, g / H)], [INVOICE, 0, smooth(1.15, .75, tk / H)], [0, HOUSE, smooth(.62, .2, c / H)]];
  let k = 0; while (k < 3 && seg[k][2] >= 1) k++;
  const place = id => id === PERSON ? person : id === HOUSE ? (k === 3 ? [ox, oy + Math.max(0, c) * .8 , big] : [ox, oy + Math.max(0, top("#pipes")) * .35, big]) : id === INVOICE ? [ox, oy, big * 1.05] : [0, 0, 0];
  s.a = seg[k][0]; s.b = seg[k][1]; s.mix = seg[k][2]; s.objA = place(s.a); s.objB = place(s.b);
}
// Browsers without WebGL get a still drawing of the same forecast.
function flatWater() {
  const el = $("#flat"); el.setAttribute("viewBox", `0 0 ${box.width} ${box.height}`);
  let d = ""; for (let i = 0; i <= 120; i++) { const x = box.width * i / 120; d += `${i ? "L" : "M"}${x.toFixed(1)},${(valY(cashAt(box.left + x)) - box.top).toFixed(1)}`; }
  const y = valY(RESERVE) - box.top, z = valY(0) - box.top;
  el.innerHTML = `<path d="${d}V${box.height}H0Z" fill="var(--ink)"/><path d="M0,${y}H${box.width}M0,${z}H${box.width}" stroke="var(--paper)" stroke-width="2" stroke-dasharray="7 7"/>`;
}
function float(now) {
  if (!stage && box.width > 1) flatWater();
  $("#reserveTag").style.transform = `translateY(${valY(RESERVE) - box.top}px)`; $("#zeroTag").style.transform = `translateY(${valY(0) - box.top}px)`;
  const vis = box.top < innerHeight && box.top + box.height > 0; if (!vis) return;
  const placed = [];
  for (const b of buoys) {
    const tx = b.drag ? clamp(b.px, box.left, box.left + box.width) : colX(moves[b.id] ?? b.week);
    b.x = b.x === null || still.matches ? tx : b.x + (tx - b.x) * (b.drag ? .5 : .16);
  }
  for (const b of [...buoys].sort((p, q) => p.x - q.x)) {
    const w = b.el.offsetWidth, h = b.el.offsetHeight; if (!w) continue;
    const cx = clamp(b.x, box.left + w / 2, box.left + box.width - w / 2), sy = stage ? stage.surfaceAt(b.x) : valY(cashAt(b.x));
    let y = sy - 22 - h, on = null;
    // Tags never cover each other: a clash floats the later one higher.
    for (const o of placed) if (Math.abs(o.cx - cx) < w + 8 && y < o.y + h + 8 && y + h + 8 > o.y) { y = o.y - h - 8; on = Math.abs(b.x - o.cx) < w / 2 ? o : null; }
    placed.push({ cx, y }); const lift = sy - h - y;
    b.lift = b.lift === undefined || still.matches ? lift : b.lift + (lift - b.lift) * .18;
    b.el.style.setProperty("--pole", (on ? 8 : b.lift + 4) + "px"); b.el.style.setProperty("--at", b.x - cx + w / 2 + "px");
    b.el.style.transform = `translate(${cx - box.left - w / 2}px, ${sy - box.top - b.lift - h}px)`;
  }
}
let running = true, prev = 0, slow = 0, step = 0;
// On a slow machine, print fewer, larger dots and drop the extra sharpness.
function adapt(now) {
  const d = now - prev; prev = now; if (still.matches || d > 400 || now - born < 3000) return;
  slow = slow * .97 + d * .03; if (slow > 30 && step < 2 && !location.search.includes("full")) { step++; slow = 16; stage.quality(step); tune.dot = Math.round(100 * (1 + step * .25)); $("#t-dot").value = tune.dot; $("#o-dot").textContent = tune.dot + "%"; drawHeadline(); }
}
function loop(now) {
  if (running && $("#site").hidden === false) {
    if (stage) { adapt(now); layout(now); stage.frame(now); }
    else measure(); 
    float(now);
  }
  requestAnimationFrame(loop);
}
document.addEventListener("visibilitychange", () => { running = !document.hidden; });
addEventListener("pointermove", e => { if (e.pointerType !== "touch" || e.isPrimary) stage?.pointer(e.clientX, e.clientY, true); }, { passive: true });
root.addEventListener("pointerleave", () => stage?.leave());
addEventListener("pointerup", e => { if (e.pointerType === "touch") stage?.leave(); });
addEventListener("pointerdown", e => { if (!e.target.closest("button,a,input,.tune,.slip")) stage?.splash(e.clientX, e.clientY); });
const remeasure = () => { measure(); stage?.resize(); drawHeadline(); };
addEventListener("resize", remeasure);
let lastY = 0;
addEventListener("scroll", () => { const d = scrollY - lastY; if (Math.abs(d) > 6 || scrollY < 80) { document.body.classList.toggle("away", d > 0 && scrollY > innerHeight * .5); lastY = scrollY; } }, { passive: true });
still.addEventListener("change", () => { if (stage) stage.still = still.matches; });

/* ---------- views ---------- */
function go() {
  const v = ["app", "style"].includes(location.hash.slice(1)) ? location.hash.slice(1) : "site", was = document.body.dataset.view;
  document.body.dataset.view = v; for (const id of ["site", "app", "style"]) $("#" + id).hidden = id !== v; $("#stage").hidden = v !== "site"; $("#tuneBtn").hidden = v !== "site"; if (v !== "site") $("#tune").hidden = true;
  $$("[data-go]").forEach(a => a.toggleAttribute("aria-current", a.dataset.go === v));
  if (v === "app") renderApp($("#app"), moves); if (v === "style") renderStyle($("#style"), COLOUR);
  if (v !== was) { scrollTo(0, 0); if (v === "site") remeasure(); }
}
addEventListener("hashchange", go);
const jump = id => { const el = $("#" + id), y = el.getBoundingClientRect().top + scrollY + (id === "pipes" ? innerHeight * .1 : 0); scrollTo({ top: y, behavior: still.matches ? "auto" : "smooth" }); };
document.addEventListener("click", e => { const a = e.target.closest("[data-jump]"); if (a) { e.preventDefault(); jump(a.dataset.jump); } const m = e.target.closest(".mark[href='#site']"); if (m) { e.preventDefault(); scrollTo({ top: 0, behavior: still.matches ? "auto" : "smooth" }); } });

/* ---------- tune ---------- */
const tune = { colour: "Jade", dot: 100, force: 100, chop: 100, headline: HEADS[0] };
$("#tuneBtn").addEventListener("click", () => { const t = $("#tune"); t.hidden = !t.hidden; $("#tuneBtn").setAttribute("aria-expanded", !t.hidden); });
$("#palettes").innerHTML = Object.entries(PALETTES).map(([n, c]) => `<button data-c="${n}" aria-pressed="${n === "Jade"}"><i style="background:${c}"></i>${n}</button>`).join("");
$("#heads").innerHTML = HEADS.map((h, i) => `<button data-h="${i}" aria-pressed="${!i}">${h}</button>`).join("");
$("#palettes").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; tune.colour = b.dataset.c; COLOUR.healthy = PALETTES[tune.colour]; $$("#palettes button").forEach(x => x.setAttribute("aria-pressed", x === b)); paint(fc.state, e.clientX || undefined, e.clientY || undefined); });
$("#heads").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; tune.headline = HEADS[+b.dataset.h]; $$("#heads button").forEach(x => x.setAttribute("aria-pressed", x === b)); const w = tune.headline.split(" "), last = w.length > 3 ? 2 : 1; const br = w.length - last; h1.innerHTML = w.map((t, i) => (i === br ? "<br>" : i ? " " : "") + `<span>${t}</span>`).join(""); h1.dataset.long = +(b.dataset.h !== "0"); drawHeadline(); });
for (const k of ["dot", "force", "chop"]) { const i = $("#t-" + k), o = $("#o-" + k), set = () => { tune[k] = +i.value; o.textContent = i.value + "%"; if (!stage) return; if (k === "dot") stage.redot(i.value / 100); else stage.state[k] = i.value / 100; }; o.textContent = i.value + "%"; i.addEventListener("input", set); }
$("#copy").addEventListener("click", async () => { const t = `Mockup settings: healthy colour ${tune.colour}, dot size ${tune.dot}%, dot break ${tune.force}%, water ${tune.chop}%, headline "${tune.headline}"`; try { await navigator.clipboard.writeText(t); $("#copied").textContent = "Copied. Paste it to Claude."; } catch { $("#copied").textContent = t; } });

/* ---------- start ---------- */
// The page opens dry and red, then fills: the whole colour system in two seconds.
go(); curve();
function begin() {
  born = performance.now();
  if (still.matches || !stage) { update(); if (stage) stage.state.old = stage.state.new; }
  else {
    intro = true; update(); intro = false;
    setTimeout(() => paint("tight", innerWidth * .1, innerHeight), 300);
    setTimeout(() => paint(fc.state, innerWidth * .8, innerHeight), 1200);
  }
  pick(fc.low.w); remeasure(); requestAnimationFrame(loop);
}
document.fonts.load("900 100px Anybody").then(begin, begin);
window.__mock = { stage, tune, get fc() { return fc; } };
