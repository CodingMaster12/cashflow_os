/*
  The stage: one WebGL2 canvas behind the page.
  - Water is a 1D wave simulation. Everything above it prints ink on colour; everything below, colour on ink.
  - Objects (person, house, invoice) are 3D shapes sampled once per halftone dot, so the print is live.
  - Each dot has its own position and speed, so the pointer can knock dots loose into the water.
*/
const N = 192;
const SQ2 = Math.SQRT2;

const QUAD = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;

const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uSurf; uniform vec2 uRes; uniform float uTime, uPitch;
float surf(float x){ float f = clamp(x / uRes.x, 0., 1.) * ${N - 1}.; int i = int(floor(f));
  return mix(texelFetch(uSurf, ivec2(i, 0), 0).r, texelFetch(uSurf, ivec2(min(i + 1, ${N - 1}), 0), 0).r, fract(f)); }
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), u.x), u.y); }
vec2 curl(vec2 p){ const float e = .35; return vec2(vnoise(p + vec2(0, e)) - vnoise(p - vec2(0, e)), vnoise(p - vec2(e, 0)) - vnoise(p + vec2(e, 0))) / (2. * e); }
vec2 cellHome(ivec2 c){ float a = uPitch * ${SQ2.toFixed(6)}; return vec2((float(c.x) + .5 * float(c.y & 1)) * a, float(c.y) * a * .5); }
`;

/* One pixel of this pass is one dot of the print: r = darkness, g = coverage. */
const TONE = COMMON + `
uniform int uA, uB; uniform float uMix; uniform vec3 uObjA, uObjB; uniform vec2 uGaze; uniform float uCut;
out vec4 o;
int S;
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float smin(float a, float b, float k){ float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
float ell(vec3 p, vec3 r){ float k0 = length(p / r), k1 = length(p / (r * r)); return k0 * (k0 - 1.) / k1; }
float cap(vec3 p, vec3 a, vec3 b, float r){ vec3 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0., 1.)) - r; }
float box(vec3 p, vec3 b, float r){ vec3 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - r; }
vec2 U(vec2 a, vec2 b){ return a.x < b.x ? a : b; }

/* x = distance, y = lightness of the material */
vec2 person(vec3 p){
  p.y -= .012 * sin(uTime * 1.6);
  // Head, hat and glasses turn toward the pointer; the body follows a little.
  vec3 h = p; h.y += .55; h.xz *= rot(uGaze.x * .75); h.yz *= rot(uGaze.y * .32); h.y -= .55;
  vec3 b = p; b.xz *= rot(uGaze.x * .16 + .12);
  vec2 r = vec2(1e3, 0.);
  vec3 m = vec3(abs(h.x), h.y, h.z);

  float head = ell(h - vec3(0, .02, 0), vec3(.45, .58, .50));
  head = smin(head, ell(h - vec3(0, -.33, .10), vec3(.35, .27, .37)), .18);
  head = smin(head, cap(h, vec3(0, .06, .46), vec3(0, -.13, .60), .062), .09);
  head = smin(head, ell(h - vec3(0, -.155, .56), vec3(.115, .06, .08)), .05);
  head = smin(head, ell(m - vec3(.25, -.13, .33), vec3(.14, .11, .13)), .12);
  head = min(head, ell(m - vec3(.465, -.05, -.02), vec3(.07, .15, .10)));
  float neck = cap(h, vec3(0, -.45, -.06), vec3(0, -1.0, -.12), .235);
  head = smin(head, neck, .12);
  float mouth = 1. - smoothstep(.012, .03, abs(h.y + .315 - .25 * m.x * m.x)) * 1.;
  mouth *= step(m.x, .15);
  float skin = 1.12; skin = mix(skin, .30, mouth * step(.3, h.z));
  r = U(r, vec2(head, skin));

  // Safety glasses: a wrapped dark lens
  float lens = max(abs(ell(h - vec3(0, .02, .0), vec3(.50, .66, .56))) - .02, box(h - vec3(0, .075, .4), vec3(.46, .115, .4), .06));
  r = U(r, vec2(lens, -1.));

  // Hard hat
  vec3 q = h - vec3(0, .20, -.02);
  float dome = max(ell(q, vec3(.585, .56, .66)), -q.y);
  dome = smin(dome, max(max(abs(q.x) - .055, ell(q, vec3(.63, .625, .715))), -q.y - .0), .05);
  dome = smin(dome, max(max(abs(m.x - .215) - .028, ell(q, vec3(.62, .60, .69))), -q.y), .03);
  float brim = ell(q - vec3(0, .0, .16), vec3(.66, .045, .80));
  r = U(r, vec2(min(dome, brim), 1.05));

  // Torso, vest, arms
  float torso = smin(ell(b - vec3(0, -1.95, -.12), vec3(.92, 1.15, .50)), cap(b, vec3(-.68, -1.22, -.12), vec3(.68, -1.22, -.12), .30), .32);
  torso = smin(torso, ell(b - vec3(0, -3.0, -.1), vec3(.80, 1.0, .46)), .3);
  float bx = abs(b.x), vest = step(bx, .74 + .1 * (b.y + 1.2)) * step(.10 + max(0., -(b.y + 1.02)) * .16 + max(0., b.y + 1.55) * .55, bx);
  float tape = max(step(abs(bx - .47), .075), step(abs(b.y + 2.12), .10)) * vest;
  float cloth = mix(.26, .74, vest); cloth = mix(cloth, 1.25, tape);
  r = U(r, vec2(torso, cloth));
  vec3 el = vec3(1.28, -2.05, .10), hd = vec3(1.06, -1.50, .86);
  float slv = cap(b, vec3(.86, -1.28, -.12), mix(vec3(.86, -1.28, -.12), el, .62), .245);
  r = U(r, vec2(slv, .26));
  r = U(r, vec2(smin(cap(b, vec3(.98, -1.5, -.08), el, .17), cap(b, el, hd, .135), .1), .78));
  r = U(r, vec2(ell(b - hd - vec3(.02, .04, .04), vec3(.17, .19, .17)), .34));
  r = U(r, vec2(cap(b, vec3(-.86, -1.28, -.12), vec3(-1.10, -1.86, -.08), .245), .26));
  r = U(r, vec2(cap(b, vec3(-1.06, -1.8, -.08), vec3(-1.16, -2.9, .22), .155), .78));

  // Pipe wrench
  vec3 w = b - hd - vec3(.03, 0, .06); w.xy *= rot(-.24); w.yz *= rot(.12);
  float wr = box(w - vec3(0, .32, 0), vec3(.070, .95, .055), .03);
  wr = min(wr, box(w - vec3(.03, 1.33, 0), vec3(.155, .13, .085), .03));
  wr = min(wr, box(w - vec3(.20, 1.62, 0), vec3(.21, .075, .085), .03));
  wr = min(wr, box(w - vec3(-.08, 1.50, 0), vec3(.055, .20, .075), .02));
  wr = min(wr, box(w - vec3(.17, 1.44, 0), vec3(.15, .05, .085), .02));
  r = U(r, vec2(wr, .50));
  return r;
}

float pipeFlow(float s, float v){ return smoothstep(.55, .95, sin(s * 7. - uTime * v)); }
vec2 house(vec3 p){
  p.yz *= rot(-.30); p.xz *= rot(.62 + uGaze.x * .35 + sin(uTime * .25) * .08);
  vec2 r = vec2(1e3, 0.);
  vec3 h = p - vec3(0, .35, 0);
  float body = box(h, vec3(1.0, .62, .78), .02);
  vec2 wn = vec2(abs(abs(h.x) - .60) - .17, abs(h.y - .10) - .19);
  float win = step(max(wn.x, wn.y), 0.) * step(.7, h.z) + step(max(abs(abs(h.z) - .36) - .17, abs(h.y - .10) - .19), 0.) * step(.93, abs(h.x));
  float bar = step(min(abs(abs(h.x) - .60), abs(h.y - .10)), .022) * step(.7, h.z);
  float door = step(max(abs(h.x) - .15, abs(h.y + .28) - .34), 0.) * step(.7, h.z);
  r = U(r, vec2(body, mix(mix(.50, 1.35, win * (1. - bar)), .06, door)));
  vec3 f = h - vec3(0, .62, 0); f.z = abs(f.z);
  float roof = max(dot(vec3(f.x, f.y, f.z) - vec3(0, .62, 0), normalize(vec3(0, .92, .66))), max(abs(f.x) - 1.14, -f.y - .06));
  roof = max(roof, -(dot(f - vec3(0, .50, 0), normalize(vec3(0, .92, .66)))));
  float gable = max(max(dot(f - vec3(0, .55, 0), normalize(vec3(0, .92, .66))), abs(f.x) - .99), -f.y);
  float course = step(.18, fract(f.z * 6.5));
  r = U(r, vec2(gable, .50)); r = U(r, vec2(roof, mix(.30, .95, course)));
  r = U(r, vec2(box(h - vec3(.56, 1.18, -.25), vec3(.13, .34, .13), .02), .7));
  r = U(r, vec2(box(p - vec3(0, -.32, 0), vec3(1.55, .035, 1.25), .02), .34));
  // Pipes under the slab, with pulses running along them
  float y0 = -.36, R = .085;
  float a = cap(p, vec3(-.62, y0, .3), vec3(-.62, -1.05, .3), R), b = cap(p, vec3(-.62, -1.05, .3), vec3(-2.1, -1.05, .3), R);
  float c = cap(p, vec3(.05, y0, .3), vec3(.05, -1.45, .3), R), d = cap(p, vec3(.05, -1.45, .3), vec3(2.0, -1.45, .3), R);
  float e = cap(p, vec3(.66, y0, .3), vec3(.66, -.92, .3), R), g = cap(p, vec3(.66, -.92, .3), vec3(2.0, -.92, .3), R);
  r = U(r, vec2(min(a, b), .34 + 1.1 * pipeFlow(b < a ? p.x + 1.2 : -p.y - .62 - 1.05 + 1.2 + .43, 5.)));
  r = U(r, vec2(min(c, d), .34 + 1.1 * pipeFlow(d < c ? p.x : -p.y - 1.4, 4.)));
  r = U(r, vec2(min(e, g), .34 + 1.1 * pipeFlow(g < e ? p.x : -p.y - .26, 4.4)));
  float fl = min(min(length(p - vec3(-.62, -1.05, .3)), length(p - vec3(.05, -1.45, .3))), length(p - vec3(.66, -.92, .3))) - .125;
  r = U(r, vec2(fl, .9));
  return r;
}

vec2 invoice(vec3 p){
  p.xz *= rot(-.42 + uGaze.x * .5 + sin(uTime * .5) * .07); p.yz *= rot(.20 + uGaze.y * .25); p.xy *= rot(.10);
  p.z += .16 * sin(p.y * 1.5 + uTime * .9) + .10 * p.x * p.x;
  float d = box(p, vec3(1.12, 1.5, .022), .012);
  float front = step(0., p.z), m = 1.12;
  float line = 0.; vec2 q = p.xy;
  line = max(line, step(abs(q.y - 1.18), .10) * step(abs(q.x + .55), .36));
  line = max(line, step(abs(q.y - 1.18), .035) * step(abs(q.x - .72), .20));
  for (int i = 0; i < 5; i++){ float y = .72 - float(i) * .25; float w = .34 + .16 * hash(vec2(float(i), 3.));
    line = max(line, step(abs(q.y - y), .035) * step(abs(q.x + .90 - w), w)); line = max(line, step(abs(q.y - y), .035) * step(abs(q.x - .76), .15)); }
  line = max(line, step(abs(q.y + .60), .014) * step(abs(q.x), .92));
  line = max(line, step(abs(q.y + .82), .085) * step(abs(q.x - .56), .36));
  // A question mark stamped where the date should be
  vec2 s = q - vec2(-.45, -.90); float ring = step(abs(length(s) - .33), .035) 
    + step(abs(length(s - vec2(0, .09)) - .105), .034) * (1. - step(s.x, 0.) * step(s.y, .09))
    + step(abs(s.x), .034) * step(abs(s.y + .06), .055) + step(length(s - vec2(0, -.185)), .046);
  line = max(line, min(ring, 1.));
  return vec2(d * .75, mix(1.05, .02, line * front));
}
vec2 map(vec3 p){ return S == 1 ? person(p) : S == 2 ? house(p) : invoice(p); }

vec2 shade(int id, vec3 obj, vec2 px){
  if (id == 0 || obj.z <= 0.) return vec2(0.);
  S = id;
  vec2 q = (px - obj.xy) / obj.z; q.y = -q.y;
  vec4 bb = id == 1 ? vec4(-1.75, 1.95, -3.6, 1.05) : id == 2 ? vec4(-2.4, 2.4, -2.0, 2.0) : vec4(-1.7, 1.7, -1.9, 1.9);
  if (q.x < bb.x || q.x > bb.y || q.y < bb.z || q.y > bb.w) return vec2(0.);
  vec3 ro = vec3(q * .0, 8.), rd = normalize(vec3(q, 0.) - ro);
  float t = 5.4; vec2 h; bool hit = false;
  for (int i = 0; i < 64; i++){ h = map(ro + rd * t); if (h.x < .004){ hit = true; break; } t += h.x * .9; if (t > 11.) break; }
  if (!hit) return vec2(0.);
  vec3 p = ro + rd * t; vec2 e = vec2(1, -1) * .006;
  vec3 n = normalize(e.xyy * map(p + e.xyy).x + e.yyx * map(p + e.yyx).x + e.yxy * map(p + e.yxy).x + e.xxx * map(p + e.xxx).x);
  vec3 L = normalize(vec3(-.62, .62, .70)); float dif = max(dot(n, L), 0.);
  float sh = 1.; if (id != 3) for (float s = .07; s < 1.0; s += .11){ sh = min(sh, clamp(6. * map(p + n * .02 + L * s).x / s, 0., 1.)); }
  float fres = pow(1. - max(dot(n, -rd), 0.), 3.);
  float lum;
  if (h.y < 0.) lum = .02 + .95 * max(smoothstep(.93, .97, dot(reflect(rd, n), normalize(vec3(-.5, .55, .75)))), smoothstep(.05, .03, abs(abs(p.x * .8 + p.y * .6 - .02) - .11)) * step(.2, p.z) * .8);
  else lum = h.y * (.26 + .84 * dif * mix(id == 1 ? .62 : .35, 1., sh)) - .5 * fres;
  if (id == 1) lum *= smoothstep(-3.55, -2.4, p.y) * .4 + .6;
  float fade = id == 1 ? smoothstep(uCut - .9, uCut, q.y) : 1.;
  return vec2(clamp(1. - lum, 0., 1.), fade);
}
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy); vec2 px = cellHome(c); float r = hash(vec2(c) + .5);
  bool b = r * .8 + .1 < uMix;
  vec2 t = b ? shade(uB, uObjB, px) : shade(uA, uObjA, px);
  o = vec4(t, 0., 1.);
}`;

const SIM = COMMON + `
uniform sampler2D uTone, uS0, uS1;
uniform vec4 uPtr; uniform float uPresence, uDt, uRadius, uMix, uMixV, uForce; uniform vec3 uSplash;
layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1;
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy); vec2 home = cellHome(c);
  vec4 a = texelFetch(uS0, c, 0), b = texelFetch(uS1, c, 0); vec2 tn = texelFetch(uTone, c, 0).rg;
  float rnd = hash(vec2(c) + .5), rn2 = hash(vec2(c) + 17.5);
  vec2 off = a.xy, vel = a.zw; float loose = b.x, sz = b.y;
  vec2 pos = home + off;
  bool under = home.y > surf(home.x);
  float want = tn.g * (under ? .10 + .92 * (1. - tn.r) : .06 + .96 * tn.r);
  sz += (want - sz) * min(1., uDt * mix(22., 1.6, clamp(loose, 0., 1.)));

  vec2 d = pos - uPtr.xy; float r2 = dot(d, d), f = exp(-r2 / (uRadius * uRadius)) * uPresence;
  float sp = length(uPtr.zw);
  if (f > .22 + .25 * rnd) loose = max(loose, .75 + .6 * rnd);
  vel += normalize(d + 1e-3) * f * (240. + 900. * rn2) * uForce * uDt * 6.;
  vel += uPtr.zw * f * .16 * uForce;
  vel += vec2(-d.y, d.x) / (sqrt(r2) + 20.) * f * 700. * uDt * uForce;
  float sd = length(pos - uSplash.xy), sf = exp(-sd * sd / 24000.) * uSplash.z;
  if (sf > .2){ loose = max(loose, 1. + .5 * rnd); vel += normalize(pos - uSplash.xy + vec2(0, 30)) * sf * (300. + 900. * rn2) * uForce; }

  float near = 1. - smoothstep(0., .13, abs((rnd * .8 + .1) - uMix));
  float k = near * clamp(abs(uMixV) * 1.6, 0., 1.);
  loose = max(loose, k * .9); vel += (curl(pos * .006 + uTime * .2) * 900. + vec2(0., -120.)) * k * uDt * 4. * uForce;

  float s = surf(pos.x), L = clamp(loose, 0., 1.);
  if (pos.y < s) vel.y += 1250. * L * uDt;
  else {
    float depth = pos.y - s;
    vel *= exp(-3.6 * L * uDt);
    vel += (curl(pos * .0045 + vec2(uTime * .10, rnd * .6)) * 420. + vec2(sin(uTime * .5 + rnd * 6.28) * 50., (18. + 150. * rn2 * rn2 - depth) * 2.4)) * L * uDt;
  }
  loose = max(0., loose - uDt / (1.5 + 1.5 * rn2));
  float g = 1. - L; g *= g;
  vel += -off * 95. * g * uDt; vel *= exp(-(1.2 + 12. * g) * uDt);
  off += vel * uDt;
  if (g > .98 && dot(off, off) < .02 && dot(vel, vel) < 1.) { off = vec2(0.); vel = vec2(0.); }
  o0 = vec4(clamp(off, -1500., 1500.), clamp(vel, -2500., 2500.)); o1 = vec4(loose, sz, 0., 1.);
}`;

const BG = COMMON + `
uniform sampler2D uTone, uS1, uText;
uniform vec3 uInk, uOld, uNew; uniform vec3 uFlood; uniform float uDpr, uTextY, uTextOn, uLinesOn; uniform vec2 uGrid;
uniform vec4 uLines; uniform vec3 uSel; uniform vec2 uSelY; uniform float uCalm;
out vec4 o;
vec2 toCell(vec2 px){ float a = uPitch * ${SQ2.toFixed(6)}; return (px / vec2(a, a * .5) + .5) / uGrid; }
float dots(vec2 p, float a, float r){ vec2 q = mat2(.7071, -.7071, .7071, .7071) * p / a; return length(fract(q) - .5) * a - r; }
void main(){
  vec2 px = vec2(gl_FragCoord.x, uRes.y * uDpr - gl_FragCoord.y) / uDpr; float aa = .7 / uDpr;
  float s = surf(px.x), sx = (surf(px.x + 1.) - surf(px.x - 1.)) * .5, depth = (px.y - s) / sqrt(1. + sx * sx);
  // A change of state prints across the page as growing dots.
  const float A = 15.; vec2 q = mat2(.7071, -.7071, .7071, .7071) * px / A; vec2 cc = (floor(q) + .5) * A; cc = mat2(.7071, .7071, -.7071, .7071) * cc;
  float rad = clamp((uFlood.z - length(cc - uFlood.xy)) / 260., 0., 1.) * A * .74;
  vec3 ground = mix(uOld, uNew, 1. - smoothstep(-aa, aa, length(px - cc) - rad));
  float w = smoothstep(-aa, aa, depth);
  vec3 col = mix(ground, uInk, w);

  // Light in the water
  float n = vnoise(vec2(px.x * .010 + uTime * .16, px.y * .026 - uTime * .10)) * .6 + vnoise(vec2(px.x * .024 - uTime * .22, px.y * .050)) * .4;
  float fall = exp(-max(depth, 0.) / 85.);
  float rr = clamp((n - .40) * 3.2, 0., 1.) * fall * 2.9 + .55 * exp(-max(depth, 0.) / 420.) * step(.46, n);
  rr *= smoothstep(uCalm, uCalm - 50., px.y);
  float dt = 1. - smoothstep(-aa, aa, dots(px, 7.5, rr));
  col = mix(col, ground, dt * w * smoothstep(7., 12., depth) * step(.35, rr));
  float ln = smoothstep(1.5, .5, abs(depth - 7.)) * smoothstep(.34, .5, vnoise(vec2(px.x * .013 - uTime * .25, 2.)));
  col = mix(col, ground, ln);

  // Selected week
  float sel = uSel.z * step(uSel.x, px.x) * step(px.x, uSel.y) * step(uSelY.x, px.y) * step(px.y, uSelY.y);
  col = mix(col, ground, sel * w * (1. - smoothstep(-aa, aa, dots(px, 7.5, 1.55))));
  col = mix(col, uInk, sel * (1. - w) * (1. - smoothstep(-aa, aa, dots(px, 7.5, .85))));

  // Headline: bent below the surface
  float wet = w * clamp(depth / 26., 0., 1.);
  vec2 tp = px + vec2(sin(px.y * .060 + uTime * 2.1) * 5.5 + sin(px.y * .021 - uTime * 1.3) * 5., sin(px.x * .02 + uTime * 1.4) * 2.) * wet;
  tp.y -= uTextY; float tx = 0.;
  if (tp.y > 0. && tp.y < uRes.y) tx = texture(uText, tp / uRes).a * uTextOn;
  float keep = 1. - smoothstep(.35, .75, texture(uTone, toCell(px)).g * (1. - clamp(texture(uS1, toCell(px)).x * 2.2, 0., 1.)));
  col = mix(col, mix(uInk, ground, w), tx * keep);

  // Reserve and zero lines
  float dash = step(.42, fract(px.x / 14.)), inX = step(uLines.z, px.x) * step(px.x, uLines.w);
  float l1 = smoothstep(1.6, .7, abs(px.y - uLines.x)) * dash, l2 = smoothstep(1.2, .4, abs(px.y - uLines.y));
  col = mix(col, mix(uInk, ground, w), max(l1, l2 * .8) * inX * uLinesOn);
  o = vec4(col, 1.);
}`;

const DOTV = COMMON + `
uniform sampler2D uS0, uS1; uniform float uDpr; uniform int uCols; uniform vec3 uInk, uOld, uNew, uFlood;
flat out vec3 vCol; flat out float vR;
void main(){
  ivec2 c = ivec2(gl_VertexID % uCols, gl_VertexID / uCols); float sz = texelFetch(uS1, c, 0).y;
  if (sz < .05){ gl_Position = vec4(3., 3., 0., 1.); gl_PointSize = 0.; vR = 0.; vCol = vec3(0.); return; }
  vec2 p = cellHome(c) + texelFetch(uS0, c, 0).xy;
  float r = sqrt(sz) * uPitch * .74; vR = r * uDpr; gl_PointSize = 2. * vR + 1.5;
  vec3 ground = uFlood.z > length(p - uFlood.xy) + 130. ? uNew : uOld;
  vCol = p.y > surf(p.x) ? ground : uInk;
  gl_Position = vec4(p / uRes * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
}`;
const DOTF = `#version 300 es
precision highp float; flat in vec3 vCol; flat in float vR; out vec4 o;
void main(){ float d = length(gl_PointCoord - .5) * (2. * vR + 1.5); float a = 1. - smoothstep(vR - .6, vR + .6, d); if (a < .02) discard; o = vec4(vCol * a, a); }`;

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);

export function createStage(canvas, opts) {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
  if (!gl) return null;
  if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) return null;

  const compile = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || "shader failed");
    return s;
  };
  const program = (vs, fs) => {
    const p = gl.createProgram(); gl.attachShader(p, compile(gl.VERTEX_SHADER, vs)); gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "link failed");
    const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i); u[info.name] = gl.getUniformLocation(p, info.name); }
    return { p, u };
  };
  let P;
  try { P = { tone: program(QUAD, TONE), sim: program(QUAD, SIM), bg: program(QUAD, BG), dot: program(DOTV, DOTF) }; }
  catch (err) { console.error(err); return null; }

  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  const tex = (w, h, internal, format, type, filter, data = null) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, data);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  };
  const target = texs => {
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    texs.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
    gl.drawBuffers(texs.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    return f;
  };

  const surfData = new Float32Array(N), base = new Float32Array(N), wave = new Float32Array(N), waveV = new Float32Array(N);
  const surfTex = tex(N, 1, gl.R32F, gl.RED, gl.FLOAT, gl.NEAREST, surfData);
  let textTex = tex(1, 1, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR, new Uint8Array(4));
  let maxDpr = 2, W = 0, H = 0, dpr = 1, cols = 0, rows = 0, pitch = 4, grid = null, flip = 0, seeded = false;

  function buildGrid() {
    if (grid) { for (const t of [grid.tone, ...grid.s.flat()]) gl.deleteTexture(t); for (const f of [grid.toneF, ...grid.f]) gl.deleteFramebuffer(f); }
    pitch = Math.max(3.2, Math.sqrt(W * H / 92000)) * (opts.dot || 1);
    const a = pitch * SQ2; cols = Math.ceil(W / a) + 1; rows = Math.ceil(2 * H / a) + 1;
    const T = (int, type) => tex(cols, rows, int, gl.RGBA, type, gl.LINEAR);
    const tone = T(gl.RGBA8, gl.UNSIGNED_BYTE);
    const s = [0, 1].map(() => [T(gl.RGBA16F, gl.HALF_FLOAT), T(gl.RGBA16F, gl.HALF_FLOAT)]);
    grid = { tone, toneF: target([tone]), s, f: s.map(target) };
    for (const f of grid.f) { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
  }
  function resize() {
    const w = window.innerWidth, h = window.innerHeight, d = Math.min(window.devicePixelRatio || 1, maxDpr);
    if (w === W && Math.abs(h - H) < 1 && d === dpr && grid) return;
    W = w; H = h; dpr = d; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); buildGrid(); seeded = false;
  }

  const state = {
    ink: rgb("#0b1512"), old: rgb("#ff5a3c"), new: rgb("#ff5a3c"), flood: [0, 0, 9999], flooding: false,
    a: 0, b: 0, mix: 0, objA: [0, 0, 0], objB: [0, 0, 0], textY: 0, textOn: 0, lines: [0, 0, 0, 0], linesOn: 0, sel: [0, 0, 0],
    level: () => H * .6, force: 1, chop: 1, cut: -2.4, selY: [0, 0], calm: 1e5,
  };
  const ptr = { x: -999, y: -999, vx: 0, vy: 0, on: 0, want: 0 }, gaze = [0, 0], splash = [0, 0, 0];
  let last = 0, time = 0, mixPrev = 0;

  function bind(prog, unit, name, t) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(prog.u[name] ?? null, unit); }
  function use(prog) {
    gl.useProgram(prog.p); bind(prog, 0, "uSurf", surfTex);
    gl.uniform2f(prog.u.uRes ?? null, W, H); gl.uniform1f(prog.u.uTime ?? null, time); gl.uniform1f(prog.u.uPitch ?? null, pitch);
  }
  function colours(prog) {
    gl.uniform3fv(prog.u.uInk ?? null, state.ink); gl.uniform3fv(prog.u.uOld ?? null, state.old); gl.uniform3fv(prog.u.uNew ?? null, state.new); gl.uniform3fv(prog.u.uFlood ?? null, state.flood);
  }

  function water(dt) {
    const still = opts.still;
    for (let i = 0; i < N; i++) {
      const x = i / (N - 1) * W, t = state.level(x, H, W);
      base[i] = seeded && !still ? base[i] + (t - base[i]) * Math.min(1, dt * 5.5) : t;
    }
    seeded = true;
    if (!still) {
      const sub = 3, h = dt / sub;
      for (let k = 0; k < sub; k++) {
        for (let i = 0; i < N; i++) { const l = wave[Math.max(0, i - 1)], r = wave[Math.min(N - 1, i + 1)]; waveV[i] += ((l + r - 2 * wave[i]) * 1500 - wave[i] * 14) * h; waveV[i] *= 1 - 1.5 * h; }
        for (let i = 0; i < N; i++) wave[i] = Math.max(-120, Math.min(120, wave[i] + waveV[i] * h));
      }
      const c = ptr.x / W * (N - 1), sp = Math.min(1600, Math.hypot(ptr.vx, ptr.vy));
      if (ptr.on > .1 && sp > 20) for (let i = Math.max(0, Math.floor(c - 9)); i <= Math.min(N - 1, c + 9); i++) {
        const near = Math.exp(-((ptr.y - base[i] - wave[i]) ** 2) / 9000), g = Math.exp(-((i - c) ** 2) / 14);
        waveV[i] += (ptr.vy * .45 - Math.abs(ptr.vx) * .28) * near * g * dt * 9 * state.force;
      }
    }
    for (let i = 0; i < N; i++) {
      const x = i / (N - 1) * W;
      surfData[i] = base[i] + wave[i] + (still ? 0 : (Math.sin(x * .0085 + time * 1.15) * 4.2 + Math.sin(x * .019 - time * 1.7) * 2.1) * state.chop);
    }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, surfTex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, N, 1, gl.RED, gl.FLOAT, surfData);
  }

  function frame(now) {
    const dt = Math.min(1 / 30, Math.max(1 / 240, (now - last) / 1000 || 1 / 60)); last = now; time += opts.still ? 0 : dt;
    ptr.on += (ptr.want - ptr.on) * Math.min(1, dt * 10); ptr.vx *= Math.exp(-dt * 9); ptr.vy *= Math.exp(-dt * 9);
    const cx = state.a === 1 && state.mix < .5 ? state.objA[0] : state.mix < .5 ? state.objA[0] : state.objB[0], cy = state.mix < .5 ? state.objA[1] : state.objB[1];
    const gx = ptr.want ? Math.max(-1, Math.min(1, (ptr.x - cx) / (W * .45))) : Math.sin(time * .45) * .35, gy = ptr.want ? Math.max(-1, Math.min(1, (ptr.y - cy) / (H * .5))) : 0;
    gaze[0] += (gx - gaze[0]) * Math.min(1, dt * 4); gaze[1] += (gy - gaze[1]) * Math.min(1, dt * 4);
    const mixV = (state.mix - mixPrev) / dt; mixPrev = state.mix;
    if (state.flooding) { state.flood[2] += dt * (500 + state.flood[2] * 1.9); if (state.flood[2] > Math.hypot(W, H) + 420) { state.old = state.new; state.flooding = false; } }
    water(dt);

    gl.disable(gl.BLEND); gl.viewport(0, 0, cols, rows);
    let p = P.tone; use(p); gl.bindFramebuffer(gl.FRAMEBUFFER, grid.toneF);
    gl.uniform1i(p.u.uA, state.a); gl.uniform1i(p.u.uB, state.b); gl.uniform1f(p.u.uMix, state.mix); gl.uniform3fv(p.u.uObjA, state.objA); gl.uniform3fv(p.u.uObjB, state.objB); gl.uniform2fv(p.u.uGaze, gaze); gl.uniform1f(p.u.uCut, state.cut);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    for (let k = 0; k < (opts.still ? 1 : 1); k++) {
      p = P.sim; use(p); gl.bindFramebuffer(gl.FRAMEBUFFER, grid.f[1 - flip]);
      bind(p, 1, "uTone", grid.tone); bind(p, 2, "uS0", grid.s[flip][0]); bind(p, 3, "uS1", grid.s[flip][1]);
      gl.uniform4f(p.u.uPtr, ptr.x, ptr.y, ptr.vx, ptr.vy); gl.uniform1f(p.u.uPresence, opts.still ? 0 : ptr.on); gl.uniform1f(p.u.uDt, opts.still ? .2 : dt);
      gl.uniform1f(p.u.uRadius, Math.max(46, Math.min(W, H) * .085)); gl.uniform1f(p.u.uMix, state.mix); gl.uniform1f(p.u.uMixV, opts.still ? 0 : mixV); gl.uniform1f(p.u.uForce, state.force); gl.uniform3fv(p.u.uSplash, splash);
      gl.drawArrays(gl.TRIANGLES, 0, 3); flip = 1 - flip;
    }
    splash[2] = 0;

    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
    p = P.bg; use(p); colours(p); bind(p, 1, "uTone", grid.tone); bind(p, 2, "uS1", grid.s[flip][1]); bind(p, 3, "uText", textTex);
    gl.uniform1f(p.u.uDpr, dpr); gl.uniform1f(p.u.uTextY, state.textY); gl.uniform1f(p.u.uTextOn, state.textOn); gl.uniform1f(p.u.uLinesOn, state.linesOn); gl.uniform4fv(p.u.uLines, state.lines); gl.uniform3fv(p.u.uSel, state.sel); gl.uniform2fv(p.u.uSelY, state.selY); gl.uniform1f(p.u.uCalm, state.calm); gl.uniform2f(p.u.uGrid, cols, rows);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    p = P.dot; use(p); colours(p); bind(p, 1, "uS0", grid.s[flip][0]); bind(p, 2, "uS1", grid.s[flip][1]); gl.uniform1f(p.u.uDpr, dpr); gl.uniform1i(p.u.uCols, cols);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.POINTS, 0, cols * rows);
  }

  const kick = (x, amount) => { const c = x / W * (N - 1); for (let i = 0; i < N; i++) waveV[i] += amount * Math.exp(-((i - c) ** 2) / 18); };
  resize();
  return {
    state, resize, frame, kick,
    size: () => ({ W, H, dots: cols * rows }),
    surfaceAt(x) { const f = Math.max(0, Math.min(1, x / W)) * (N - 1), i = Math.floor(f); return surfData[i] + (surfData[Math.min(N - 1, i + 1)] - surfData[i]) * (f - i); },
    pointer(x, y, on) { const now = performance.now(), dt = Math.max(.008, (now - (ptr.t || 0)) / 1000); if (ptr.want && dt < .2) { ptr.vx = ptr.vx * .6 + (x - ptr.x) / dt * .4; ptr.vy = ptr.vy * .6 + (y - ptr.y) / dt * .4; } ptr.x = x; ptr.y = y; ptr.t = now; ptr.want = on ? 1 : 0; },
    leave() { ptr.want = 0; },
    splash(x, y) { splash[0] = x; splash[1] = y; splash[2] = 1; kick(x, 420 * state.force); },
    ground(hex, x = W / 2, y = H / 2) {
      const next = rgb(hex); if (next.join() === state.new.join()) return;
      if (opts.still) { state.old = state.new = next; state.flood = [0, 0, 99999]; return; }
      if (state.flooding) state.old = state.new;
      state.new = next; state.flood = [x, y, -120]; state.flooding = true;
    },
    text(source) {
      gl.deleteTexture(textTex); textTex = tex(1, 1, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR, new Uint8Array(4));
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    },
    quality(step) { maxDpr = step === 1 ? 1.25 : 1; opts.dot = 1 + step * .25; W = 0; resize(); },
    redot(scale) { opts.dot = scale; buildGrid(); },
    set still(v) { opts.still = v; },
    destroy() { gl.getExtension("WEBGL_lose_context")?.loseContext(); canvas.remove(); },
  };
}
