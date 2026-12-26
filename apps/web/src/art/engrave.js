// A small printmaking engine. Scenes are drawn as flat colour plus an "ink map"
// (how dense the cut lines are and which way they run). A shader then cuts the
// lines, moves the water and sky, and develops full colour wherever the light falls.

const VERT = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a,0.,1.); }`;

const COMMON = `#version 300 es
precision highp float;
out vec4 o;
uniform vec2 res; uniform float dpr, t;
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+17.; a*=.5; } return s; }
`;

const FRAG = COMMON + `
uniform sampler2D art[4]; uniform sampler2D ink[4];
uniform vec2 off[4]; uniform float fog[4];
uniform vec2 light, lamp, sun; uniform float spot, sunR, horizon, glow, sea, warm, cone;
uniform vec3 skyA, skyB, seaA, seaB, inkC, sunA, sunB, beamC;

// Lines of varying width, slightly shaky, broken here and there like a hand cut.
float cut(vec2 p, float d, float ang, float f){
  float c=cos(ang), s=sin(ang);
  vec2 q=vec2(c*p.x+s*p.y, -s*p.x+c*p.y);
  q.y+=(vn(q*.035)-.5)*7.+(vn(q*.16)-.5)*1.5;
  d+=(vn(q*vec2(.045,.3)+9.)-.5)*.5*smoothstep(0.,.25,d);
  float e=abs(fract(q.y/f)-.5)*2.;
  float w=1.3/(f*dpr)*2.;
  return smoothstep(d+w,d-w,e)*step(.02,d);
}
void main(){
  vec2 p=vec2(gl_FragCoord.x, res.y*dpr-gl_FragCoord.y)/dpr;
  float grain=h21(floor(p*1.4)+.5);

  // The light: a wedge from the lamp and a pool where it lands.
  vec2 dl=light-lamp; float L=length(dl)+.001; vec2 n=dl/L; vec2 v=p-lamp;
  float along=dot(v,n), across=abs(dot(v,vec2(-n.y,n.x)));
  float wide=5.+along*(spot*.86/L);
  float wedge=smoothstep(wide,wide*.72,across)*smoothstep(-4.,14.,along)*smoothstep(L+spot*.2,L-spot*.5,along)*glow*cone;
  float dq=length((p-light)*vec2(1.,1.12));
  float rough=(vn(p*.05)-.5)*22.+(vn(p*.2)-.5)*8.;
  float pool=smoothstep(spot+rough,spot*.72+rough,dq)*glow;
  float lit=max(pool,wedge*.5);

  // Sky
  float y=clamp(p.y/max(horizon,1.),0.,1.);
  vec3 col=mix(skyA,skyB,pow(y,1.25));
  vec2 ds=p-sun; float r=length(ds), a=atan(ds.y,ds.x);
  if(sunR>0.){
    float rays=abs(fract((a/6.2832)*84.+vn(vec2(r*.012,a*6.))*.35+t*.006)-.5)*2.;
    float rd=.34*smoothstep(sunR*4.6,sunR*1.25,r)*step(sunR*1.16,r);
    col=mix(col,mix(sunA,vec3(1.),.35),smoothstep(rd+.12,rd-.12,rays)*.85*step(.01,rd));
  }
  float cl=fbm(vec2(p.x*.0042-t*.012,p.y*.013)+3.);
  float cm=smoothstep(.52,.6,cl)*smoothstep(0.,.18,y)*smoothstep(1.,.72,y);
  col=mix(col,vec3(1.,.985,.97),cm*.8);
  col=mix(col,mix(skyA,inkC,.3),cut(p,cm*smoothstep(.72,.55,cl)*.34,.02,6.)*.55);
  if(sunR>0.){
    float disc=smoothstep(sunR+1.,sunR-1.,r);
    vec2 sp=mat2(cos(t*.03),-sin(t*.03),sin(t*.03),cos(t*.03))*ds;
    float k=vn(sp*.19)*.62+vn(sp*.47)*.38;
    vec3 sc=mix(sunA,sunB,smoothstep(-sunR,sunR,ds.y+ds.x*.4));
    sc=mix(sc,vec3(1.,.96,.84),step(.7,k)*.9);
    sc=mix(sc,mix(sunB,inkC,.12),step(k,.27)*.8);
    col=mix(col,sc,disc);
  }

  // Water: rows of dashes that tighten towards the horizon.
  float below=step(horizon,p.y)*sea;
  if(below>.5){
    float d=(p.y-horizon)/max(res.y-horizon,1.);
    vec3 w=mix(seaA,seaB,smoothstep(0.,1.,d));
    float persp=mix(.35,1.,pow(d,.7));
    float row=pow(d,.62)*34.; float ri=floor(row), rf=abs(fract(row)-.5)*2.;
    float drift=t*(.18+.5*d)*(mod(ri,2.)<.5?1.:-1.);
    float dash=vn(vec2(p.x*.017/persp+drift+ri*7.3,ri*3.1));
    float swell=vn(vec2(p.x*.004+t*.05,ri*.35));
    float th=smoothstep(.42,.85,dash)*(.35+.5*swell);
    w=mix(w,mix(seaB,inkC,.42),smoothstep(th+.18,th-.12,rf)*step(.03,th)*.8);
    float hi=smoothstep(.66,.95,vn(vec2(p.x*.02/persp-drift*1.3+ri*2.7,ri*5.7+40.)));
    w=mix(w,vec3(1.),smoothstep(hi*.6+.1,hi*.6-.1,rf)*step(.05,hi)*.85);
    float gx=abs(p.x-sun.x+(vn(vec2(ri*1.7,t*.7))-.5)*34.*persp);
    float path=smoothstep(sunR*(.75+d*.5),sunR*.12,gx)*step(.36,vn(vec2(p.x*.03/persp,ri*2.3+t*.55)))*step(.1,sunR);
    w=mix(w,mix(sunA,vec3(1.,.95,.8),.3),path*.92*smoothstep(.92,.55,rf));
    w=mix(w,mix(w,beamC,.75),lit*.55*step(.4,vn(vec2(p.x*.03/persp,ri*2.9-t*.6))));
    col=w;
    col=mix(col,vec3(1.),smoothstep(2.2,.6,abs(p.y-horizon-1.))*.95);
  }

  // The beam brightens air before anything stands in front of it.
  float streak=.55+.45*vn(vec2(atan(v.y,v.x)*70.,t*.2));
  col=mix(col,beamC,wedge*streak*.72*(1.-below*.5));
  col=mix(col,mix(col,beamC,.55),pool*(1.-below)*.8);

  for(int i=0;i<4;i++){
    vec2 q=(p-off[i])/res; vec4 A,K;
    if(i==0){A=texture(art[0],q);K=texture(ink[0],q);} else if(i==1){A=texture(art[1],q);K=texture(ink[1],q);}
    else if(i==2){A=texture(art[2],q);K=texture(ink[2],q);} else {A=texture(art[3],q);K=texture(ink[3],q);}
    if(q.x<0.||q.y<0.||q.x>1.||q.y>1.) A=vec4(0.);
    if(A.a<.004) continue;
    vec3 c=A.rgb/A.a;
    float dn=K.r, m=cut(p-off[i],dn,K.g*3.14159,mix(5.2,4.4,float(i==1)));
    c=mix(c,inkC,m*.86);
    float veil=fog[i]*(1.-lit);
    vec3 mist=mix(skyB,vec3(1.),.35);
    c=mix(c,mix(mist,c,.2),veil);
    c=mix(c,min(c*1.05+beamC*.06,1.),lit*.5*fog[i]);
    col=mix(col,c,A.a);
  }
  // Low cloud that the light burns off.
  float mist=smoothstep(.45,.75,fbm(vec2(p.x*.0035+t*.02,p.y*.02)))*exp(-pow((p.y-horizon+16.)/34.,2.))*sea;
  col=mix(col,mix(skyB,vec3(1.),.5),mist*(1.-lit)*.75*max(fog[1],0.));
  col+=(grain-.5)*.045;
  col=mix(col,col*vec3(1.03,1.,.97),warm);
  o=vec4(col,1.);
}`;

const TERRAIN = COMMON + `
uniform vec4 isle[9]; uniform float hot; uniform vec3 inkC, coral;
uniform vec2 light;
float ground(vec2 p, out float who){
  float h=0., best=0.; who=-1.;
  vec2 w=p+vec2(fbm(p*.011)-.5,fbm(p*.011+40.)-.5)*52.;
  for(int i=0;i<9;i++){
    vec2 d=(w-isle[i].xy)/(isle[i].z*.7); float g=isle[i].w*exp(-dot(d,d)*1.9);
    if(g>best){best=g;who=float(i);} h=max(h,g);
  }
  return h+(fbm(p*.028)-.5)*.11*smoothstep(.0,.35,h);
}
void main(){
  vec2 p=vec2(gl_FragCoord.x, res.y*dpr-gl_FragCoord.y)/dpr;
  float who; float h=ground(p,who); float x;
  float e=2.; vec2 g=vec2(ground(p+vec2(e,0),x)-h, ground(p+vec2(0,e),x)-h)/e;
  float shore=.3;
  vec3 deep=vec3(.70,.88,.905), shal=vec3(.86,.955,.945);
  float wv=h*11.; float band=floor(wv);
  vec3 col=mix(deep,shal,clamp(band/3.3,0.,1.));
  float row=abs(fract(p.y/9.+vn(p*vec2(.012,.05)+t*.05)*1.2)-.5)*2.;
  float th=smoothstep(.55,.9,vn(vec2(p.x*.02+t*.12,floor(p.y/9.)*3.)))*.5;
  col=mix(col,mix(deep,inkC,.35),smoothstep(th+.15,th-.1,row)*step(.03,th)*.55*step(h,.16));
  if(h>shore){
    float k=(h-shore)/.7*7.; float lv=floor(k);
    vec3 c0=vec3(1.,.957,.80), c1=vec3(1.,.86,.72), c2=vec3(.985,.66,.55), c3=coral;
    float q=clamp(lv/6.,0.,1.);
    col=q<.34?mix(c0,c1,q/.34):q<.67?mix(c1,c2,(q-.34)/.33):mix(c2,c3,(q-.67)/.33);
    float sh=dot(normalize(vec3(-g*70.,1.)),normalize(vec3(.6,-.55,.6)));
    float d=clamp((.62-sh)*1.1,0.,.62);
    float a=atan(g.y,g.x);
    vec2 u=vec2(cos(.8)*p.x+sin(.8)*p.y,-sin(.8)*p.x+cos(.8)*p.y); u.y+=(vn(u*.05)-.5)*6.;
    float l=abs(fract(u.y/5.)-.5)*2.;
    col=mix(col,inkC,smoothstep(d+.25,d-.25,l)*step(.04,d)*.55);
    float fw=length(g)*10.+.0001; float ed=abs(fract(k+.5)-.5)/fw;
    col=mix(col,inkC,smoothstep(1.5,.5,ed)*.75);
  }
  float s=abs(h-shore)/(length(g)+.0004);
  col=mix(col,inkC,smoothstep(2.1,.9,s));
  float s2=abs(h-shore*.62)/(length(g)+.0004); col=mix(col,vec3(1.),smoothstep(1.6,.6,s2)*.8);
  float s3=abs(h-shore*.36)/(length(g)+.0004); col=mix(col,vec3(1.),smoothstep(1.3,.5,s3)*.5);
  if(hot>=0. && abs(who-hot)<.5 && h>shore) col=mix(col,vec3(1.),.16);
  col+=(h21(floor(p*1.4))-.5)*.04;
  o=vec4(col,1.);
}`;

function program(gl, frag) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.linkProgram(p); gl.useProgram(p);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(p, "a");
  gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const at = {};
  return (n) => (at[n] ??= gl.getUniformLocation(p, n));
}

/** Draws the same shape twice: once in colour, once as cut-line density and direction. */
export class Pen {
  constructor(w, h, k) {
    [this.art, this.ink] = [0, 1].map(() => {
      const c = document.createElement("canvas"); c.width = Math.ceil(w * k); c.height = Math.ceil(h * k);
      const x = c.getContext("2d"); x.scale(k, k); x.lineJoin = x.lineCap = "round"; return x;
    });
  }
  both(f) { f(this.art); f(this.ink); return this; }
  /** ink: a density, or [x0,y0,x1,y1,from,to]. angle in radians. */
  fill(d, colour, ink = 0, angle = 0) {
    const path = d instanceof Path2D ? d : new Path2D(d), g = Math.round((((angle % Math.PI) + Math.PI) % Math.PI) / Math.PI * 255);
    const c = (v) => `rgb(${Math.round(Math.max(0, Math.min(1, v)) * 255)},${g},0)`;
    this.art.fillStyle = colour; this.art.fill(path);
    if (Array.isArray(ink)) {
      const gr = this.ink.createLinearGradient(ink[0], ink[1], ink[2], ink[3]);
      gr.addColorStop(0, c(ink[4])); gr.addColorStop(1, c(ink[5])); this.ink.fillStyle = gr;
    } else this.ink.fillStyle = c(ink);
    this.ink.fill(path); return this;
  }
  line(d, colour, width) {
    const path = d instanceof Path2D ? d : new Path2D(d);
    this.art.strokeStyle = colour; this.art.lineWidth = width; this.art.stroke(path);
    this.ink.strokeStyle = "#000"; this.ink.lineWidth = width; this.ink.stroke(path); return this;
  }
}

export const still = matchMedia("(prefers-reduced-motion: reduce)");
const live = new Set();
let running = false;
function loop(now) {
  running = false;
  for (const s of live) if (s.visible) s.frame(now / 1000);
  if ([...live].some((s) => s.visible) && !still.matches) { running = true; requestAnimationFrame(loop); }
}
const wake = () => { if (!running) { running = true; requestAnimationFrame(loop); } };
still.addEventListener("change", wake);

function stage(canvas, frag, { setup, draw, maxDpr = 1.75 }) {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
  if (!gl) { canvas.classList.add("no-gl"); return null; }
  const u = program(gl, frag);
  const s = {
    gl, u, canvas, visible: false, w: 0, h: 0, dpr: 1, dt: .016, last: 0, slow: 0, sharp: 1,
    frame(t) {
      if (!s.w) return;
      const gap = t - s.last; s.dt = Math.min(gap, .5); s.last = t;
      // On a weak graphics chip, trade sharpness for smooth movement.
      if (gap < .5) s.slow = s.slow * .95 + gap * .05;
      if (s.slow > .03 && s.sharp > .5 && !navigator.webdriver) { s.sharp -= .2; s.slow = 0; fit(); }
      gl.uniform1f(u("t"), still.matches ? 12 : t); draw(s, t); gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    wake,
    stop() { live.delete(s); ro.disconnect(); io.disconnect(); gl.getExtension("WEBGL_lose_context")?.loseContext(); },
  };
  const fit = () => {
    const b = canvas.getBoundingClientRect(); if (!b.width || !b.height) return;
    s.w = b.width; s.h = b.height; s.dpr = Math.min(devicePixelRatio || 1, maxDpr) * s.sharp;
    canvas.width = Math.round(s.w * s.dpr); canvas.height = Math.round(s.h * s.dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(u("res"), s.w, s.h); gl.uniform1f(u("dpr"), s.dpr);
    setup?.(s); s.frame(performance.now() / 1000); wake();
  };
  const ro = new ResizeObserver(fit); ro.observe(canvas);
  const io = new IntersectionObserver(([e]) => { s.visible = e.isIntersecting; if (s.visible) wake(); }, { rootMargin: "60px" }); io.observe(canvas);
  live.add(s); fit();
  return s;
}

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
export const INK = "#12384a";

/**
 * scene(w,h) returns { layers:[Pen×≤4], horizon, sun:[x,y,r], lamp:[x,y], spots:[{x,y,...}], fog, sea, colours }.
 * onLight(index) reports which hidden place the light is on.
 */
export function engraving(canvas, scene, { onLight, follow = canvas, moves } = {}) {
  let S, aim = null, at = null, lastSpot = -1, idle = 0, textures = [];
  const s = stage(canvas, FRAG, {
    setup(s) {
      const { gl, u } = s; S = scene(s.w, s.h, s.dpr);
      textures.forEach((x) => gl.deleteTexture(x)); textures = [];
      const put = (src, unit) => {
        const x = gl.createTexture(); textures.push(x); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, x);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, unit < 4);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
        const f = unit < 4 ? gl.LINEAR : gl.NEAREST;
        for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, f], [gl.TEXTURE_MAG_FILTER, f], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      };
      const empty = Object.assign(document.createElement("canvas"), { width: 1, height: 1 });
      for (let i = 0; i < 4; i++) { put(S.layers[i]?.art.canvas ?? empty, i); put(S.layers[i]?.ink.canvas ?? empty, i + 4); }
      gl.uniform1iv(u("art"), [0, 1, 2, 3]); gl.uniform1iv(u("ink"), [4, 5, 6, 7]);
      gl.uniform1fv(u("fog"), [0, 1, 2, 3].map((i) => S.fog?.[i] ?? 0));
      gl.uniform2f(u("sun"), S.sun?.[0] ?? -999, S.sun?.[1] ?? -999); gl.uniform1f(u("sunR"), S.sun?.[2] ?? 0);
      gl.uniform1f(u("horizon"), S.horizon ?? s.h); gl.uniform1f(u("sea"), S.sea === false ? 0 : 1);
      gl.uniform1f(u("warm"), S.warm ?? 0); gl.uniform1f(u("cone"), S.cone ?? 1);
      const c = { skyA: "#ffd9d6", skyB: "#fff1cf", seaA: "#d9f1ec", seaB: "#a9dcdb", inkC: INK, sunA: "#ffc35a", sunB: "#f4724f", beamC: "#fffbe0", ...S.colours };
      for (const k in c) gl.uniform3f(u(k), ...rgb(c[k]));
      at = null;
    },
    draw(s, t) {
      const { gl, u } = s, spots = S.spots ?? [], lamp = S.lamp ?? [-999, -999];
      let goal = aim;
      if (!goal || performance.now() - idle > 6000) {
        // Nobody is steering, so the keeper sweeps from place to place.
        const n = Math.max(spots.length, 1), k = still.matches ? 0 : Math.floor(t / 4.5) % n;
        goal = spots[k] ? [spots[k].x, spots[k].y] : [s.w * .6, s.h * .5];
      }
      at = at && !still.matches ? at.map((v, i) => v + (goal[i] - v) * (1 - Math.exp(-s.dt * 4.6))) : [...goal];
      gl.uniform2f(u("light"), ...at); gl.uniform2f(u("lamp"), ...lamp);
      gl.uniform1f(u("spot"), S.spot ?? 130); gl.uniform1f(u("glow"), S.lamp ? 1 : 0);
      const px = still.matches ? 0 : at[0] / s.w - .5, py = still.matches ? 0 : at[1] / s.h - .5;
      const o = moves ? moves({ t: still.matches ? 12 : t, px, py, w: s.w, h: s.h, S }) : [];
      gl.uniform2fv(u("off"), [0, 1, 2, 3].flatMap((i) => o[i] ?? [0, 0]));
      const near = spots.findIndex((p) => Math.hypot(p.x - at[0], (p.y - at[1]) * .8) < (S.spot ?? 130) * .62);
      if (near !== lastSpot) { lastSpot = near; onLight?.(near, spots[near]); }
    },
  });
  if (!s) { const S0 = scene(canvas.clientWidth, canvas.clientHeight, 1); onLight?.(0, S0.spots?.[0]); return null; }
  const point = (e) => { const b = canvas.getBoundingClientRect(); aim = [e.clientX - b.left, e.clientY - b.top]; idle = performance.now(); s.wake(); };
  follow.addEventListener("pointermove", point, { passive: true }); follow.addEventListener("pointerdown", point, { passive: true });
  s.aim = (x, y) => { aim = [x, y]; idle = performance.now() + 4000; s.wake(); };
  s.places = () => S?.spots ?? [];
  return s;
}

/** Ideas as islands: where they sit is fixed, how high they stand is their score. */
export function terrain(canvas, spots, { onPick } = {}) {
  let goal = spots.map((i) => i.h), now = goal.map(() => .05), hot = -1;
  const s = stage(canvas, TERRAIN, {
    maxDpr: 1.5,
    draw(s) {
      const { gl, u } = s, m = Math.min(Math.sqrt(s.w * s.h * 1.5), s.w * 1.3);
      now = now.map((v, i) => (still.matches ? goal[i] : v + (goal[i] - v) * (1 - Math.exp(-s.dt * 3.8))));
      gl.uniform4fv(u("isle"), spots.flatMap((i, k) => [i.x * s.w, i.y * s.h, i.r * m, now[k]]));
      gl.uniform1f(u("hot"), hot); gl.uniform3f(u("inkC"), ...rgb(INK)); gl.uniform3f(u("coral"), .94, .40, .30);
    },
  });
  const nearest = (e) => {
    const b = canvas.getBoundingClientRect(), x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height;
    let k = -1, d = .13; spots.forEach((i, n) => { const q = Math.hypot(i.x - x, (i.y - y) * b.height / b.width); if (q < d) { d = q; k = n; } }); return k;
  };
  canvas.addEventListener("pointermove", (e) => { hot = nearest(e); canvas.style.cursor = hot < 0 ? "" : "pointer"; });
  canvas.addEventListener("pointerleave", () => { hot = -1; });
  canvas.addEventListener("click", (e) => { const k = nearest(e); if (k >= 0) onPick?.(k); });
  return { stop: () => s?.stop(), set(h) { goal = h; s?.wake(); }, hot(k) { hot = k; s?.wake(); } };
}
