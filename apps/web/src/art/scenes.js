// The pictures. Everything is drawn here from shapes; there are no image files.
import { Pen, INK } from "./engrave.js";

const seeded = (n) => () => ((n = (n * 16807) % 2147483647) - 1) / 2147483646;
const P = (...pts) => "M" + pts.map((p) => p.map((v) => v.toFixed(1)).join(" ")).join("L") + "Z";
const C = { rock: "#8cc4c6", deep: "#4a8895", cream: "#fff3dc", pink: "#ffc9bd", coral: "#f0644a", red: "#d8402b", amber: "#ffc35a", mint: "#a9dcb9", leaf: "#5da88a", white: "#fffdf7", dusk: "#c7b9e8", sand: "#ffe2b4" };

/** Puts a little world of its own coordinates at x,y. */
const at = (pen, x, y, s, f) => { pen.both((c) => { c.save(); c.translate(x, y); c.scale(s, s); }); f(); pen.both((c) => c.restore()); };

function cliff(pen, w, h, hz, right, top) {
  const r = seeded(7), base = h + 10, edge = [];
  // The drop: a broken line from the plateau to the water.
  const steps = 13;
  for (let i = 0; i <= steps; i++) {
    const q = i / steps, y = top + (base - top) * q, x = right * (.7 + .42 * Math.pow(q, .85)) + (r() - .5) * right * .1;
    edge.push([x, y]); if (i < steps) edge.push([x + right * .03 * r(), y + (base - top) / steps * .62]);
  }
  pen.fill(P([-5, top + 14], [right * .2, top - 4], [right * .5, top + 3], ...edge, [-5, base]), C.rock, [0, top, right * .7, base, .3, .62], 1.15);
  // Columns of rock: each has a face turned to the sun, a side in shade and a broken foot.
  const lim = (y) => { const q = Math.max(0, Math.min(1, (y - top) / (base - top))); return right * (.7 + .42 * Math.pow(q, .85)); };
  for (let row = 0; row < 7; row++) {
    const y0 = top + 16 + (base - top) * row / 6.4, H = (base - top) / 5.2;
    for (let i = 0; i < 7; i++) {
      const f = (i + (row % 2) * .5 + r() * .3) / 7, y = y0 + (r() - .5) * H * .7, x = lim(y) * f, s = lim(y) / 7 * (.7 + r() * .5), l = H * (.7 + r() * .8);
      if (x + s > lim(y + l * .3) * .99) continue;
      const a = [x, y], b = [x + s * .62, y - s * .16], c = [x + s * .62, y + l * .82], d = [x + s * .3, y + l], e = [x - s * .04, y + l * .7];
      pen.fill(P(b, [x + s, y + s * .26], [x + s * .96, y + l * .6], c), C.deep, [x, y, x, y + l, .34, .5], .95);
      const sun = f > .46 || r() > .84;
      pen.fill(P(a, b, c, d, e), sun ? (r() > .72 ? C.pink : C.cream) : C.rock, sun ? [x, y, x, y + l, .03, .36] : [x, y, x, y + l, .2, .5], 1.42);
    }
  }
  for (let i = 0; i < 16; i++) {
    const q = r() * .9, y = top + 26 + (base - top) * q, x = lim(y) * (.1 + .72 * r()), s = right * (.035 + .03 * r());
    let d = `M${x - s} ${y}`; for (let k = 0; k < 4; k++) d += `q${s * .25} ${-s * (.7 + r() * .8)} ${s * .5} 0`;
    pen.fill(d + "Z", r() > .4 ? C.mint : C.leaf, [x, y - s, x, y, 0, .4], .3);
  }
  // Turf on top
  let d = `M-5 ${top + 22}L-5 ${top}`; for (let x = 0; x <= right * .74; x += right * .06) d += `Q${x + right * .03} ${top - 9 - r() * 8} ${x + right * .06} ${top + (r() - .5) * 5}`;
  pen.fill(d + `L${right * .7} ${top + 18}Q${right * .4} ${top + 30} -5 ${top + 26}Z`, C.mint, [0, top - 8, 0, top + 26, .02, .5], .15);
}

function lighthouse(pen, x, y, s) {
  at(pen, x, y, s, () => {
    const T = -172;
    pen.fill("M-23 0L-15 -132L15 -132L23 0Z", C.white, [-20, 0, 12, 0, .62, 0], Math.PI / 2);
    for (const [a, b] of [[-26, -50], [-76, -100]]) { const k = (v) => 23 + v * 8 / 132; pen.fill(P([-k(a), a], [k(a), a], [k(b), b], [-k(b), b]), C.coral, [-20, 0, 12, 0, .66, .02], Math.PI / 2); }
    pen.fill("M-6 0V-17a6 6 0 0 1 12 0V0Z", INK); pen.fill("M-4 -58h8v11h-8zM-4 -112h8v10h-8z", C.amber);
    pen.fill("M-22 -132H22V-138H-22Z", INK); pen.line("M-21 -138V-149M-10 -138V-149M0 -138V-149M10 -138V-149M21 -138V-149M-22 -149H22", INK, 1.7);
    pen.fill("M-12 -138H12V-161H-12Z", "#fff6cf"); pen.fill("M-5 -141h10v-17h-10z", C.amber);
    pen.line("M-12 -138V-161M-4 -138V-161M4 -138V-161M12 -138V-161", INK, 1.6);
    pen.fill(`M-15 -161H15Q12 ${T} 0 ${T - 4}Q-12 ${T} -15 -161Z`, C.red, [-14, 0, 10, 0, .7, .05], Math.PI / 2); pen.line(`M0 ${T - 4}V${T - 14}`, INK, 2);
  });
  return [x, y - 150 * s];
}

function cottage(pen, x, y, s) {
  at(pen, x, y, s, () => {
    pen.fill("M0 0V-36H78V0Z", C.cream, [0, 0, 70, 0, .5, .04], Math.PI / 2); pen.fill("M-6 -34L10 -62H68L84 -34Z", C.coral, [0, -60, 40, -34, .1, .5], .05);
    pen.fill("M52 -58V-76H62V-52Z", C.deep, .3, 0); for (const q of [10, 32, 56]) { pen.fill(`M${q} -26h12v14h-12z`, C.amber); pen.line(`M${q} -26h12v14h-12zM${q + 6} -26v14`, INK, 1.5); }
  });
}

function pine(pen, x, y, s, lean = 1) {
  at(pen, x, y, s, () => {
    pen.line(`M0 0C${2 * lean} -26 ${-4 * lean} -44 ${8 * lean} -76M${2 * lean} -48Q${10 * lean} -58 ${26 * lean} -66`, INK, 4);
    for (const [a, b, c, d] of [[8, -86, 40, 13], [30, -73, 26, 9], [-14, -76, 25, 9], [10, -98, 24, 9]]) {
      const q = a * lean; pen.fill(`M${q - c} ${b + 4}Q${q - c * .8} ${b - d} ${q - c * .2} ${b - d * .8}Q${q + c * .5} ${b - d * 1.3} ${q + c} ${b + 3}Q${q + c * .3} ${b + d * .7} ${q - c} ${b + 4}Z`, C.leaf, [q, b - d, q, b + d, .08, .72], .1);
    }
  });
}

const mound = (pen, W, H, tint = C.sand) => {
  pen.fill(`M${-W} 6Q${-W * .84} ${-H * .3} ${-W * .5} ${-H * .55}Q${-W * .2} ${-H * 1.05} ${W * .1} ${-H}Q${W * .5} ${-H * .9} ${W * .7} ${-H * .4}Q${W * .9} ${-H * .2} ${W} 6Z`, tint, [-W, 0, W * .6, 0, .6, .08], .5);
  pen.fill(`M${-W * .5} ${-H * .55}Q${-W * .2} ${-H * 1.05} ${W * .1} ${-H}Q${W * .5} ${-H * .9} ${W * .7} ${-H * .4}Q${W * .3} ${-H * .5} ${W * .1} ${-H * .62}Q${-W * .2} ${-H * .5} ${-W * .5} ${-H * .55}Z`, C.mint, [-W * .4, 0, W * .5, 0, .5, .05], .2);
};
// Each island holds one of the businesses the research found.
const ISLES = {
  hall(pen) { mound(pen, 88, 26); pen.fill("M-34 -24V-58H34V-24Z", C.white, [-34, 0, 26, 0, .5, .02], Math.PI / 2); pen.fill("M-42 -56L0 -84L42 -56Z", C.coral, [-40, 0, 36, 0, .55, .04], .3);
    for (const x of [-26, -10, 6, 22]) pen.fill(`M${x - 3} -26V-54h6V-26Z`, C.cream, 0).line(`M${x - 3} -26V-54M${x + 3} -26V-54`, INK, 1.4); pen.fill("M-40 -24H40V-29H-40Z", INK); pen.line("M0 -84V-106", INK, 2); pen.fill("M0 -106L22 -100L0 -93Z", C.amber, 0); },
  school(pen) { mound(pen, 84, 24); pen.fill("M-40 -22V-52H40V-22Z", C.pink, [-40, 0, 30, 0, .5, .03], Math.PI / 2); pen.fill("M-46 -50L-30 -68H30L46 -50Z", C.deep, [-40, 0, 40, 0, .5, .1], .1);
    pen.fill("M-9 -60V-86H9V-60Z", C.white, [-9, 0, 8, 0, .5, 0], Math.PI / 2); pen.fill("M-13 -84L0 -101L13 -84Z", C.red, .2, 1); pen.fill("M-4 -70a4 4 0 1 0 8 0a4 4 0 1 0 -8 0Z", C.amber);
    for (const x of [-30, -14, 8, 24]) pen.fill(`M${x} -44h9v12h-9z`, C.amber).line(`M${x} -44h9v12h-9zM${x + 4.5} -44v12`, INK, 1.2); },
  dock(pen) { mound(pen, 60, 18); pen.fill("M-22 -16V-44H22V-16Z", C.white, [-22, 0, 18, 0, .5, .02], Math.PI / 2); pen.fill("M-28 -43L-18 -58H18L28 -43Z", "#7cc4d6", [-20, 0, 24, 0, .5, .05], .1); pen.fill("M-6 -16V-32H6V-16Z", INK);
    pen.fill("M40 -4H118V-9H40Z", C.sand, .2, 0); pen.line("M52 -5V12M74 -5V12M96 -5V12M114 -5V12", INK, 2.6); pen.line("M104 -9V-34H124", INK, 3); pen.line("M98 -9V-28M98 -22H104M98 -16H104", INK, 1.6);
    for (const y of [16, 24]) for (let x = 44; x < 150; x += 10) pen.fill(`M${x} ${y}a3 3 0 1 0 6 0a3 3 0 1 0 -6 0Z`, (x / 10 | 0) % 2 ? C.red : C.white); },
  stall(pen) { mound(pen, 80, 22); pen.line("M-32 -20V-56M32 -20V-56", INK, 3); pen.fill("M-34 -20V-34H34V-20Z", C.sand, [-34, 0, 30, 0, .5, .05], 0);
    for (let i = 0; i < 6; i++) { const x = -42 + i * 14; pen.fill(`M${x * .8} -72L${(x + 14) * .8} -72L${x + 14} -54Q${x + 7} -46 ${x} -54Z`, i % 2 ? C.white : C.coral, i % 2 ? .04 : .12, 1.4); }
    for (const [x, c] of [[-26, C.red], [-14, C.amber], [-2, C.leaf], [10, C.dusk], [22, C.amber]]) pen.fill(`M${x - 5} -34a5 5 0 0 1 10 0Z`, c); },
};

function boat(pen, x, y, s) {
  at(pen, x, y, s, () => {
    pen.line("M-6 -34V-128", INK, 3.4); pen.line("M-6 -122L-70 -26M-6 -122L64 -30", INK, 1.2);
    pen.fill("M-2 -118Q48 -84 52 -44L-2 -40Z", C.white, [0, 0, 48, 0, .34, .02], 1.1); pen.fill("M-2 -118Q20 -102 34 -84L-2 -80Z", C.coral, [0, 0, 34, 0, .4, .02], 1.1);
    pen.fill("M-11 -108Q-44 -76 -56 -42L-11 -40Z", C.cream, [-50, 0, -8, 0, .55, .12], 1.9); pen.fill("M-6 -128L14 -134L-6 -140Z", C.red);
    pen.fill("M-40 -20V-40H-14V-20Z", C.white, [-40, 0, -14, 0, .5, .05], Math.PI / 2); pen.fill("M-43 -39H-11V-44H-43Z", C.deep); pen.fill("M-34 -34h11v9h-11z", C.amber);
    pen.fill("M-76 -22Q-30 -14 74 -24Q66 2 46 8H-52Q-70 0 -76 -22Z", C.red, [0, -20, 0, 8, .12, .6], .03); pen.fill("M-76 -22Q-30 -14 74 -24L73 -18Q-30 -8 -74 -16Z", C.white);
    // The one person aboard, lowering a line to test the depth.
    pen.fill("M52 -28V-46Q52 -54 58 -54Q64 -54 64 -46V-26Z", C.deep, .3, 1.5); pen.fill("M53 -60a5.5 5.5 0 1 0 11 0a5.5 5.5 0 1 0 -11 0Z", "#8a5a44"); pen.fill("M50 -62Q58 -71 67 -62Z", C.amber); pen.line("M61 -46L76 -40V26", INK, 1.4); pen.line("M61 -46L76 -40", C.deep, 4);
  });
}

function scope(pen, x, y, s) {
  // A brass telescope on a rock, pointed at the places the light finds.
  at(pen, x, y, s, () => {
    pen.fill("M-190 130L-150 40L-96 22L-70 -14L-10 -26L40 -14L96 -40L190 -30V140Z", C.rock, [-190, 0, 160, 0, .66, .3], 1);
    pen.fill("M-96 22L-70 -14L-10 -26L-30 30L-80 60Z", C.cream, [-90, 0, 0, 0, .1, .4], 1.2); pen.fill("M40 -14L96 -40L130 -34L90 30L50 36Z", C.pink, [40, 0, 130, 0, .4, .08], 1.2); pen.fill("M-150 40L-110 30L-90 90L-150 110Z", C.deep, .5, .8);
    pen.line("M4 -78L-26 -20M4 -78L10 -18M4 -78L40 -14", INK, 6); pen.fill("M-3 -92h14v18h-14z", INK);
    pen.both((c) => { c.save(); c.translate(4, -92); c.rotate(.2); });
    pen.fill("M-104 -14H-34V14H-104Z", C.amber, [0, -14, 0, 14, .02, .6], 0); pen.fill("M-34 -11H26V11H-34Z", C.sand, [0, -11, 0, 11, .02, .6], 0); pen.fill("M26 -8H58V8H26Z", C.amber, [0, -8, 0, 8, .02, .6], 0);
    pen.fill("M-112 -17H-102V17H-112ZM-37 -14H-30V14H-37ZM22 -11H29V11H22ZM56 -10H64V10H56Z", INK); pen.both((c) => c.restore());
  });
}

export function dawn(w, h, k) {
  const small = w < 760 || w < h * .95, u = Math.max(.5, Math.min(w / 1440, h / 820) * (small ? 1.25 : 1)), hz = h * (small ? .74 : .725);
  const cliffW = small ? w * .34 : Math.min(w * .27, 430), top = small ? h * .52 : h * .455;
  const back = new Pen(w, h, k), isles = new Pen(w, h, k), near = new Pen(w, h, k), ship = new Pen(w, h, k);
  // Far shore
  const r = seeded(21); let d = `M${w * .3} ${hz + 2}`, e = `M${w * .55} ${hz + 2}`;
  for (let i = 0; i <= 14; i++) { d += `L${w * (.3 + .05 * i)} ${hz - h * (.012 + .05 * r() * Math.sin(i / 14 * Math.PI))}`; e += `L${w * (.55 + .036 * i)} ${hz - h * (.01 + .085 * r() * Math.pow(i / 14, .8))}`; }
  back.fill(d + `L${w} ${hz + 2}Z`, "#f6cdd6", .16, .3); back.fill(e + `L${w + 5} ${hz + 2}Z`, C.dusk, [w * .5, hz, w, hz, .3, .12], .6);
  const spots = [], list = small ? [["hall", .56, .8, "Club treasurers", "A"], ["stall", .84, .66, "Market sellers", "B"]] : [["school", .39, .72, "School funding receipts", "E"], ["stall", .615, .8, "Market sellers", "B"], ["dock", .735, .8, "Solo swim teachers", "G"], ["hall", .875, 1.05, "Club treasurers", "A"]];
  for (const [n, x, s, label, id] of list) { at(isles, w * x, hz + 1, u * s * 1.12, () => ISLES[n](isles)); spots.push({ x: w * x, y: hz - 42 * u * s, label, id, top: hz - 122 * u * s }); }
  cliff(near, w, h, hz, cliffW, top);
  const pl = u * (small ? .72 : 1.12);
  pine(near, cliffW * .1, top + 4, pl * 1.1); cottage(near, cliffW * .2, top + 5, pl * .95); if (!small) pine(near, cliffW * .74, top + 6, pl * .62, 1);
  const lamp = lighthouse(near, cliffW * (small ? .66 : .58), top + 5, pl * 1.12);
  if (!small) scope(near, w - 128 * u, h - 74 * u, u * .98);
  boat(ship, w * (small ? .5 : .5), hz + h * (small ? .1 : .115), u * (small ? .72 : .92));
  return { layers: [back, isles, ship, near], fog: [.35, 1, .12, 0], horizon: hz, sun: [w * (small ? .7 : .855), h * (small ? .6 : .235), (small ? 38 : 64) * u * 1.05], lamp, spots, spot: Math.max(92, 152 * u) };
}
export const dawnMoves = ({ t, px, py, h }) => [[-px * 8, 0], [-px * 15, 0], [Math.sin(t * .35) * 7 - px * 24, Math.sin(t * 1.15) * 2.6 + h * .001], [-px * 5, -py * 2]];

/** The lamp itself: rings of cut glass. */
export function lens(w, h, k) {
  const room = new Pen(w, h, k), glass = new Pen(w, h, k), cx = w * .5, cy = h * .5, s = Math.min(w, h) / 520;
  room.fill(`M0 0H${w}V${h}H0Z`, "#cfeeea", [0, 0, w, h, .06, .3], .5);
  for (let i = -1; i < 5; i++) { const x = w * (i / 4) + 10 * s; room.fill(P([x, 0], [x + w * .2, 0], [x + w * .2, h], [x, h]), i % 2 ? "#ffe9c9" : "#ffdcd6", [x, 0, x + w * .2, 0, .16, .02], Math.PI / 2); room.line(`M${x} 0V${h}`, INK, 5 * s); }
  room.fill(`M0 ${h * .86}H${w}V${h}H0Z`, C.deep, [0, h * .86, 0, h, .3, .62], 0); room.fill(P([0, h * .835], [w, h * .835], [w, h * .865], [0, h * .865]), C.coral, [0, h * .83, 0, h * .87, 0, .5], 0);
  at(glass, cx, cy, s, () => {
    glass.fill("M-70 214H70L92 248H-92Z", INK); glass.fill("M-46 176H46V216H-46Z", C.amber, [-46, 0, 40, 0, .6, .03], Math.PI / 2);
    glass.fill("M-150 -132Q-128 -214 0 -222Q128 -214 150 -132V120Q128 190 0 196Q-128 190 -150 120Z", "#8fd0d2", [-150, 0, 120, 0, .5, .08], 1.2);
    // Prisms above and below, then the bull's-eye.
    for (let i = 0; i < 5; i++) for (const q of [-1, 1]) { const y = q * (118 + i * 19), W = 136 - i * i * 3.4; glass.fill(`M${-W} ${y}Q0 ${y + q * 20} ${W} ${y}L${W - 7} ${y + q * 12}Q0 ${y + q * 33} ${-W + 7} ${y + q * 12}Z`, i % 2 ? "#e6fbf6" : "#fff7dd", [-W, 0, W, 0, .5, .02], .1); }
    const ring = (R, w0) => `M${R} 0A${R} ${R} 0 1 1 ${-R} 0A${R} ${R} 0 1 1 ${R} 0ZM${R - w0} 0A${R - w0} ${R - w0} 0 1 0 ${-(R - w0)} 0A${R - w0} ${R - w0} 0 1 0 ${R - w0} 0Z`;
    glass.fill("M108 0A108 108 0 1 1 -108 0A108 108 0 1 1 108 0Z", INK);
    [[106, 15, "#fff7dd"], [88, 14, "#bfe9e6"], [71, 13, "#fff7dd"], [55, 12, "#ffd9a0"]].forEach(([R, q, c], i) => glass.fill(ring(R, q), c, [-R, -R, R, R, .5, .02], .7 + i * .5));
    glass.fill("M40 0A40 40 0 1 1 -40 0A40 40 0 1 1 40 0Z", C.amber, [-40, -40, 40, 40, .42, 0], .8); glass.fill("M22 -6A22 22 0 1 1 -22 -6A22 22 0 1 1 22 -6Z", "#fffbe0");
  });
  return { layers: [room, glass], fog: [0, 0], sea: false, horizon: h, lamp: [cx, cy], spots: [{ x: w * .8, y: h * .3 }, { x: w * .2, y: h * .6 }, { x: w * .72, y: h * .74 }], spot: 110 * s, cone: .0, colours: { beamC: "#fffbe0" } };
}

/** A hull on the slipway: the build stage. */
export function slip(w, h, k) {
  const small = w < 700, s = Math.min(w / 1000, h / 520) * (small ? 1.35 : 1), hz = h * .62, back = new Pen(w, h, k), yard = new Pen(w, h, k), kit = new Pen(w, h, k);
  back.fill(`M0 ${hz + 2}L0 ${hz - 40 * s}Q${w * .12} ${hz - 84 * s} ${w * .24} ${hz - 34 * s}Q${w * .4} ${hz - 12 * s} ${w * .5} ${hz + 2}Z`, C.dusk, .22, .4);
  back.fill(`M${w} ${hz + 2}V${hz - 70 * s}Q${w * .86} ${hz - 96 * s} ${w * .74} ${hz - 24 * s}L${w * .66} ${hz + 2}Z`, "#f6cdd6", .2, .6);
  yard.fill(`M0 ${h}V${h * .84}Q${w * .3} ${h * .76} ${w * .52} ${h * .8}L${w} ${h * .9}V${h}Z`, C.sand, [0, h * .78, 0, h, .06, .5], .12);
  const x = w * .5, y = h * .79;
  at(kit, x, y, s, () => {
    kit.line("M-330 34L340 92", INK, 9); kit.line("M-330 20L340 76", C.coral, 8);
    for (const q of [-230, -120, 0, 120, 210]) kit.fill(P([q - 18, q * .085 + 44], [q + 20, q * .085 + 46], [q + 12, q * .085 + 10], [q - 10, q * .085 + 10]), C.sand, .3, 1.4);
    // Planked half, open ribs on the other half
    for (let i = 0; i < 9; i++) { const q = 10 + i * 26, b = 1 - i * .055; kit.line(`M${q} 14Q${q + 6} ${-60 * b} ${q + 18 + i * 4} ${-150 * b - i * 3}`, INK, 8); kit.line(`M${q} 14Q${q + 6} ${-60 * b} ${q + 18 + i * 4} ${-150 * b - i * 3}`, C.amber, 5); }
    kit.fill("M-300 -168Q-190 -140 24 -142L14 18H-180Q-270 -30 -300 -168Z", C.white, [0, -160, 0, 20, .02, .3], .04);
    kit.fill("M-276 -92Q-170 -66 18 -68L14 18H-180Q-250 -20 -276 -92Z", C.red, [0, -90, 0, 20, .06, .6], .04);
    kit.line("M-294 -140Q-190 -114 22 -116M-286 -116Q-180 -90 20 -92M-262 -58Q-160 -36 16 -40M-236 -26Q-150 -8 14 -12", INK, 1.8);
    kit.line("M24 -142Q160 -150 284 -176M20 -92Q150 -96 262 -120M16 -40Q130 -42 226 -58M-180 18H190", INK, 5); kit.line("M24 -142Q160 -150 284 -176", C.sand, 3);
    // Scaffold and ladder
    kit.line("M-60 40V-230M60 40V-230M180 56V-230M-80 -160H204M-80 -224H204", INK, 5); kit.fill("M-86 -166H206V-158H-86Z", C.amber, .2, 0);
    kit.line("M214 60L176 -166M236 60L198 -166", INK, 4); for (let i = 0; i < 9; i++) kit.line(`M${212 - i * 4.2} ${44 - i * 24}h22`, INK, 3);
    // A builder checking the line
    kit.fill("M96 -166V-196Q97 -208 107 -208Q117 -208 118 -196V-166Z", C.deep, .25, 1.4); kit.fill("M98 -218a9 9 0 1 0 18 0a9 9 0 1 0 -18 0Z", "#b98260"); kit.fill("M95 -221Q107 -237 119 -221L124 -220H95Z", C.amber); kit.line("M101 -196L78 -182", C.deep, 6); kit.line("M78 -182L58 -176", INK, 3);
    kit.line("M-300 -168V-206", INK, 4); kit.fill("M-300 -206L-264 -196L-300 -184Z", C.coral, .1, .4);
  });
  return { layers: [back, yard, kit], fog: [.2, 0, 0], horizon: hz, sun: [w * .2, h * .27, 50 * s], lamp: [w * .2, h * .27], spots: [{ x: w * .42, y: h * .55 }, { x: w * .64, y: h * .5 }, { x: w * .34, y: h * .7 }], spot: 150 * s, cone: 0, colours: { skyA: "#e4dcfa", skyB: "#ffe7de" } };
}
