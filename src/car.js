import * as THREE from 'three';
import { SPEC, CURVES, FRONT_AXLE, REAR_AXLE, NOSE, TAIL } from './spec.js';

/* ---------- curves ---------- */

// Monotone cubic interpolation: passes through every key and never overshoots.
function curve(keys) {
  const n = keys.length, xs = keys.map(k => k[0]), ys = keys.map(k => k[1]);
  const d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]);
  return x => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0; while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}
const C = Object.fromEntries(Object.entries(CURVES).map(([k, v]) => [k, curve(v)]));

// Superellipse rounding of the two ends: 1 in the middle of the car, `min` at the tip.
function endRound(x, r, p, min, tip, dir) {
  const t = Math.min(1, Math.max(0, (r - (tip - x) * dir) / r));
  return min + (1 - min) * Math.pow(1 - Math.pow(t, p), 1 / p);
}

/* ---------- body: one lofted skin ---------- */

const SEG = [8, 6, 12, 14, 12, 22, 14, 12]; // samples between the section points

// Half of the cross-section at x, from the middle of the floor up to the middle of the roof.
function section(x) {
  const plan = endRound(x, 0.62, 2.5, 0.66, NOSE, 1) * endRound(x, 0.50, 2.6, 0.72, TAIL, -1);
  const lift = 1 - endRound(x, 0.10, 2.2, 0, NOSE, 1) * endRound(x, 0.09, 2.2, 0, TAIL, -1);
  const w = C.half(x) * plan, belt = C.belt(x) - lift * 0.035, top = C.top(x) - lift * 0.035, fl = C.floor(x) + lift * 0.03;
  const rail = Math.min(C.rail(x) * (0.35 + 0.65 * plan), w - 0.075), cr = C.crown(x);
  const P = [
    [0, fl], [w - 0.17, fl], [w - 0.050, fl + 0.070], [w - 0.014, 0.44], [w, 0.735],
    [w - 0.052, belt], [rail, top - cr], [rail * 0.55, top - cr * 0.24], [0, top],
  ];
  const cut = [0, 0.07, 0.05, 0.16, 0.10, 0.050, 0.085, 0.20, 0];
  const out = [];
  const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  for (let i = 0; i < 8; i++) {
    // Each segment runs from the middle of corner i to the middle of corner i + 1.
    const L = len(P[i], P[i + 1]) || 1e-6;
    const a = Math.min(cut[i], L * 0.48) / L, b = 1 - Math.min(cut[i + 1], L * 0.48) / L;
    for (let k = 0; k < SEG[i]; k++) {
      const t = k / SEG[i];
      let p;
      if (t < 0.3 && i > 0) p = corner(P, cut, i, 0.5 + 0.5 * t / 0.3, len, mix);
      else if (t > 0.7 && i < 7) p = corner(P, cut, i + 1, 0.5 * (t - 0.7) / 0.3, len, mix);
      else { const lo = i > 0 ? 0.3 : 0, hi = i < 7 ? 0.7 : 1; p = mix(P[i], P[i + 1], a + (b - a) * (t - lo) / (hi - lo)); }
      out.push([p[0], p[1], i + t]);
    }
  }
  out.push([0, top, 8]);
  // A soft crown that arrives flat at the centre line, so reflections run across it unbroken.
  for (const p of out) if (p[2] > 6.3) { const k = Math.min(1, (p[2] - 6.3) / 0.6), y = top - cr * Math.pow(Math.min(1, p[0] / rail), 2.4); p[1] += (y - p[1]) * k * k * (3 - 2 * k); }
  return out;
}
function corner(P, cut, i, t, len, mix) {
  const L0 = len(P[i - 1], P[i]) || 1e-6, L1 = len(P[i], P[i + 1]) || 1e-6;
  const A = mix(P[i], P[i - 1], Math.min(cut[i], L0 * 0.48) / L0), B = mix(P[i], P[i + 1], Math.min(cut[i], L1 * 0.48) / L1);
  return mix(mix(A, P[i], t), mix(P[i], B, t), t);
}

function buildBody() {
  const rows = [];
  const CAP = 14, N = 250;
  const xs = [];
  for (let i = 0; i <= N; i++) { // stations bunch up towards the bumpers
    const t = i / N, e = 0.5 - 0.5 * Math.cos(Math.PI * t);
    xs.push(TAIL + (NOSE - TAIL) * (t * 0.45 + e * 0.55));
  }
  const cap = (sec, x, bulge, k) => sec.map(([z, y, s]) => {
    const f = 1 - k / CAP; return [x + bulge * (1 - f * f), y, z * f, s];
  });
  const first = section(TAIL), last = section(NOSE);
  for (let k = CAP; k > 0; k--) rows.push(cap(first, TAIL, -0.030, k));
  for (const x of xs) rows.push(section(x).map(([z, y, s]) => [x, y, z, s]));
  for (let k = 1; k <= CAP; k++) rows.push(cap(last, NOSE, 0.035, k));

  // Light smoothing keeps the highlights from breaking where the curves join.
  const R = rows.length, Q = rows[0].length;
  for (let it = 0; it < 7; it++) {
    const src = rows.map(r => r.map(p => p.slice()));
    for (let i = CAP + 1; i < R - CAP - 1; i++) for (let j = 1; j < Q - 1; j++) for (let c = 1; c < 3; c++) {
      rows[i][j][c] = src[i][j][c] * 0.5 + (src[i - 1][j][c] + src[i + 1][j][c]) * 0.17 + (src[i][j - 1][c] + src[i][j + 1][c]) * 0.08;
    }
  }

  const cols = 2 * (Q - 1), pos = [], sv = [], idx = [];
  for (const r of rows) for (let j = 0; j < cols; j++) {
    const right = j < Q, p = r[right ? j : cols - j];
    pos.push(p[0], p[1], right ? p[2] : -p[2]); sv.push(p[3]);
  }
  for (let i = 0; i < R - 1; i++) for (let j = 0; j < cols; j++) {
    const a = i * cols + j, b = i * cols + (j + 1) % cols, c = a + cols, d = b + cols;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('sv', new THREE.Float32BufferAttribute(sv, 1));
  g.setIndex(idx); g.computeVertexNormals();

  // A readable wireframe: every fifth station and every third line around the section.
  const wire = [], P = (i, j) => { const k = (i * cols + (j % cols)) * 3; return [pos[k], pos[k + 1], pos[k + 2]]; };
  const arch = p => Math.abs(p[2]) > 0.55 && [FRONT_AXLE, REAR_AXLE].some(a => Math.hypot(p[0] - a, p[1] - SPEC.tyreRadius) < 0.398);
  const seg = (a, b) => { if (!arch(a) && !arch(b)) wire.push(...a, ...b); };
  for (let i = 0; i < R; i += 5) for (let j = 0; j < cols; j++) seg(P(i, j), P(i, j + 1));
  for (let j = 0; j < cols; j += 4) for (let i = 0; i < R - 1; i++) seg(P(i, j), P(i + 1, j));
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3));
  return { body: g, wire: wg, triangles: idx.length / 3 };
}

/* ---------- body material: glass, chrome, lamps and gaps are drawn by position ---------- */

const MASKS = /* glsl */`
uniform float uClay, uLights;
varying vec3 vP; varying float vS;
float poly(vec2 p, vec2 v[12], int n){ float d=dot(p-v[0],p-v[0]), s=1.; for(int i=0,j=n-1;i<n;j=i,i++){ vec2 e=v[j]-v[i], w=p-v[i]; vec2 b=w-e*clamp(dot(w,e)/dot(e,e),0.,1.); d=min(d,dot(b,b)); bvec3 c=bvec3(p.y>=v[i].y,p.y<v[j].y,e.x*w.y>e.y*w.x); if(all(c)||all(not(c))) s*=-1.; } return s*sqrt(d); }
float fillm(float d){ float a=fwidth(d)+1e-5; return 1.-smoothstep(-a,a,d); }
float linem(float d,float w){ return fillm(abs(d)-w); }
float star(vec2 p,float r){ float a=atan(p.x,p.y); a=mod(a+1.0471976,2.0943951)-1.0471976; float l=length(p); vec2 q=vec2(sin(a),cos(a))*l; return max(abs(q.x)*1.0-r*.27*(1.-q.y/r), q.y-r); }
struct Skin{ float glass, chrome, black, gap, lamp, drl, red; };
Skin skin(){
  Skin k=Skin(0.,0.,0.,0.,0.,0.,0.);
  float x=vP.x, y=vP.y, z=abs(vP.z); vec2 side=vec2(x,y), face=vec2(z,y);
  float sideOn=step(4.55,vS)*step(vS,6.35);
  vec2 A[12]=vec2[12](vec2(.80,.990),vec2(.62,1.075),vec2(.36,1.205),vec2(.10,1.315),vec2(-.22,1.372),vec2(-.70,1.392),vec2(-1.12,1.374),vec2(-1.46,1.312),vec2(-1.74,1.200),vec2(-1.96,1.072),vec2(-1.94,1.026),vec2(-.4,1.004));
  float dlo=poly(side,A,12);
  k.glass=fillm(dlo)*sideOn;
  k.chrome=max(k.chrome, linem(dlo-.008,.0075)*sideOn);
  k.chrome=max(k.chrome, fillm(max(abs(x+.335)-.030,dlo))*sideOn);
  k.black=max(k.black, fillm(max(abs(x+1.475+(y-1.2)*.10)-.020,dlo))*sideOn);
  // windscreen, roof glass, rear glass
  float top=smoothstep(6.10,6.13,vS);
  float ws=max(x-(.955-.16*z*z), (.085-.10*z*z)-x);
  float rg=max(x-(-1.565+.06*z*z), (-2.185+.16*z*z)-x);
  float pr=max(abs(x+.62)-.625, z-.515);
  k.glass=max(k.glass, max(fillm(ws),fillm(rg))*top);
  k.black=max(k.black, linem(ws-.006,.006)*top); k.black=max(k.black, linem(rg-.006,.006)*top);
  k.glass=max(k.glass, fillm(pr)*step(6.2,vS));
  k.gap=max(k.gap, linem(abs(x+.60)-.012,.0022)*step(z,.515)*step(6.2,vS));
  // doors, wings, bonnet, boot
  float low=step(2.4,vS)*step(vS,5.25), dr=.0026;
  float fd=x-(.815-.16*smoothstep(.95,.35,y)*smoothstep(.25,.6,y)*.2);
  k.gap=max(k.gap, linem(fd,dr)*low*step(.265,y));
  k.gap=max(k.gap, linem(x+.335,dr)*low*step(.265,y));
  float rd=x+1.40+.10*smoothstep(.62,1.0,y); vec2 aw=side-vec2(${REAR_AXLE.toFixed(4)},${SPEC.tyreRadius});
  k.gap=max(k.gap, linem(min(rd,1.)+0.,dr)*low*step(.70,y));
  k.gap=max(k.gap, linem(length(aw)-.470,dr)*low*step(y,.70)*step(.265,y)*step(aw.x,1.)*step(0.,aw.x));
  k.gap=max(k.gap, linem(y-.268,dr)*low*step(x,.815)*step(-1.245,x));
  float hood=z-(.700-.115*smoothstep(1.0,2.5,x));
  k.gap=max(k.gap, linem(hood,dr)*step(.965,x)*step(x,2.47)*step(5.,vS));
  k.gap=max(k.gap, linem(x-2.47,dr)*step(hood,0.)*step(5.,vS));
  k.gap=max(k.gap, linem(z-.735,dr)*step(x,-2.23)*step(-2.80,x)*step(5.,vS));
  k.gap=max(k.gap, linem(length((side-vec2(-1.93,.80))*vec2(1.,1.))-.075,.002)*low*step(0.,vP.z));
  // bright trim
  k.chrome=max(k.chrome, linem(z,.0045)*step(1.02,x)*step(x,2.46)*step(6.,vS));
  k.chrome=max(k.chrome, linem(y-.238,.011)*step(1.9,vS)*step(vS,4.)*step(x,1.26)*step(-1.27,x));
  k.black=max(k.black, fillm(y-.205)*step(1.0,vS)*step(vS,4.));
  // nose
  float nose=step(2.08+.30*smoothstep(.70,.60,y),x), nearF=step(2.10,x);
  vec2 G[12]=vec2[12](vec2(.0,.768),vec2(.330,.760),vec2(.405,.732),vec2(.470,.600),vec2(.476,.530),vec2(.415,.385),vec2(.360,.352),vec2(.0,.346),vec2(-.1,.346),vec2(-.1,.5),vec2(-.1,.6),vec2(-.1,.768));
  float gr=poly(face,G,12); k.black=max(k.black, fillm(gr)*nearF);
  vec2 H[12]=vec2[12](vec2(.520,.640),vec2(.548,.708),vec2(.640,.738),vec2(.760,.768),vec2(.870,.790),vec2(.935,.795),vec2(.930,.752),vec2(.880,.690),vec2(.800,.640),vec2(.690,.606),vec2(.600,.598),vec2(.540,.606));
  float hl=max(poly(face,H,12), (2.235-x)-(y-.70)*1.1); k.lamp=max(k.lamp, fillm(hl)*nose); k.chrome=max(k.chrome, linem(hl-.004,.0032)*nose*.6);
  k.drl=max(k.drl, fillm(star(face-vec2(.640,.668),.040))*nose);
  k.drl=max(k.drl, fillm(star(face-vec2(.752,.694),.043))*nose);
  k.drl=max(k.drl, linem(hl+.013,.0042)*step(.668+(z-.6)*.30,y)*nose);
  vec2 I[12]=vec2[12](vec2(.560,.300),vec2(.575,.420),vec2(.640,.470),vec2(.780,.492),vec2(.862,.470),vec2(.868,.400),vec2(.800,.318),vec2(.700,.282),vec2(.62,.278),vec2(.60,.28),vec2(.58,.284),vec2(.565,.290));
  float in1=poly(face,I,12); k.black=max(k.black, fillm(in1)*nearF); k.chrome=max(k.chrome, linem(in1-.004,.009)*nearF);
  float in2=max(z-.455,abs(y-.268)-.036); k.black=max(k.black, fillm(in2)*nearF);
  k.chrome=max(k.chrome, linem(y-.214,.008)*step(z,.70)*nearF);
  // tail
  float tail=step(x,-2.44-.12*smoothstep(.86,.80,y));
  vec2 T[12]=vec2[12](vec2(.455,.838),vec2(.470,.898),vec2(.600,.916),vec2(.760,.922),vec2(.900,.918),vec2(.930,.905),vec2(.925,.858),vec2(.880,.812),vec2(.780,.796),vec2(.640,.800),vec2(.540,.810),vec2(.480,.822));
  float tl=max(poly(face,T,12), x+2.60+(y-.86)*.5); k.lamp=max(k.lamp, fillm(tl)*tail); k.chrome=max(k.chrome, linem(tl-.004,.0035)*tail);
  for(int i=0;i<3;i++) k.red=max(k.red, fillm(star(face-vec2(.530+float(i)*.100,.856),.036))*tail);
  k.chrome=max(k.chrome, linem(y-.905,.008)*step(z,.460)*tail);
  k.gap=max(k.gap, linem(y-.660,dr)*step(z,.735)*step(x,-2.6)); k.gap=max(k.gap, linem(z-.735,dr)*step(.66,y)*step(y,.80)*step(x,-2.6));
  k.black=max(k.black, fillm(max(z-.310,abs(y-.735)-.062))*tail*.75);
  k.black=max(k.black, fillm(y-.335)*tail); k.chrome=max(k.chrome, linem(y-.345,.008)*tail);
  return k;
}
`;

function bodyMaterial(paint) {
  const uni = { uClay: { value: 0 }, uLights: { value: 1 } };
  const m = new THREE.MeshPhysicalMaterial({ color: paint, metalness: 0.62, roughness: 0.30, clearcoat: 1, clearcoatRoughness: 0.025 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uni);
    s.vertexShader = 'attribute float sv; varying vec3 vP; varying float vS;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vP=position; vS=sv;');
    s.fragmentShader = MASKS + s.fragmentShader
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        for(int i=0;i<2;i++){ vec2 a=vec2(i==0?${FRONT_AXLE.toFixed(4)}:${REAR_AXLE.toFixed(4)},${SPEC.tyreRadius}); if(abs(vP.z)>.55 && length(vP.xy-a)<.398) discard; }
        Skin k=skin(); float dark=max(k.black,k.lamp); float paintOnly=(1.-k.glass)*(1.-k.chrome)*(1.-dark);`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 c=diffuseColor.rgb; c=mix(c,vec3(.006,.007,.008),max(k.glass,dark)); c=mix(c,vec3(.80,.81,.82),k.chrome); c*=1.-.94*k.gap;
        vec3 clay=vec3(.56)*(1.-.50*k.gap)*(1.-.30*max(k.glass,dark))*(1.+.16*k.chrome); diffuseColor.rgb=mix(c,clay,uClay);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,.05,k.glass); roughnessFactor=mix(roughnessFactor,.50,k.black); roughnessFactor=mix(roughnessFactor,.10,max(k.chrome,k.lamp)); roughnessFactor=mix(roughnessFactor,.82,uClay);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor=mix(metalnessFactor,0.,max(k.glass,dark)); metalnessFactor=mix(metalnessFactor,1.,k.chrome); metalnessFactor*=1.-uClay;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance+=(vec3(1.,.98,.94)*5.5*k.drl+vec3(1.,.012,.010)*2.1*k.red)*uLights*(1.-uClay);`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        material.clearcoat*=(1.-uClay)*(1.-k.black)*(1.-k.gap)*(1.-k.chrome)*(1.-.85*k.glass);`);
  };
  m.userData.uni = uni;
  return m;
}

/* ---------- parts ---------- */

function starShape(r, hub = 0.12) {
  const s = new THREE.Shape();
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, q = i % 2 ? r * hub : r; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * q, Math.cos(a) * q); }
  s.closePath(); return s;
}
function emblem(r, mat) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.075, 12, 64), mat));
  g.add(new THREE.Mesh(new THREE.ExtrudeGeometry(starShape(r * 0.97), { depth: r * 0.05, bevelEnabled: true, bevelThickness: r * 0.06, bevelSize: r * 0.02, bevelSegments: 2 }), mat));
  return g;
}

function wheel(M) {
  const g = new THREE.Group(), R = SPEC.tyreRadius, W = SPEC.tyreWidth / 2, r = SPEC.rimRadius;
  const lathe = (pts, mat, seg = 96) => { const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg), mat); m.rotation.x = Math.PI / 2; g.add(m); return m; };
  lathe([[r - .004, -W * .92], [r + .02, -W], [R - .035, -W * .98], [R - .008, -W * .80], [R, -W * .5], [R, W * .5], [R - .008, W * .80], [R - .035, W * .98], [r + .02, W], [r - .004, W * .92]], M.rubber);
  lathe([[r - .030, -W * .8], [r - .022, W * .55], [r - .012, W * .84], [r + .004, W * .96], [r + .008, W * .90]], M.chrome);
  lathe([[.0, W * .10], [.195, W * .10], [.200, W * .0], [.0, W * .0]], M.disc);
  lathe([[.0, W * -.2], [r - .03, W * -.2]], M.dark);
  // One forged spoke: a stem that splits into two near the rim.
  const s = new THREE.Shape(), a = r - .016;
  s.moveTo(-.0075, .060); s.lineTo(-.0085, .150); s.lineTo(-.0300, a); s.lineTo(-.0190, a); s.lineTo(0, .172); s.lineTo(.0190, a); s.lineTo(.0300, a); s.lineTo(.0085, .150); s.lineTo(.0075, .060); s.closePath();
  const sg = new THREE.ExtrudeGeometry(s, { depth: .020, bevelEnabled: true, bevelThickness: .005, bevelSize: .0022, bevelSegments: 2, steps: 1 });
  const p = sg.attributes.position; for (let i = 0; i < p.count; i++) { const q = Math.hypot(p.getX(i), p.getY(i)); p.setZ(i, p.getZ(i) + W * .52 - Math.pow((q - .06) / a, 2) * -.022 - .012); }
  sg.computeVertexNormals();
  const spokes = new THREE.InstancedMesh(sg, M.rim, SPEC.spokes), o = new THREE.Object3D();
  for (let i = 0; i < SPEC.spokes; i++) { o.rotation.z = i / SPEC.spokes * Math.PI * 2; o.updateMatrix(); spokes.setMatrixAt(i, o.matrix); }
  g.add(spokes);
  const cap = lathe([[0, W * .84], [.050, W * .84], [.062, W * .78], [.068, W * .60], [.070, W * .40]], M.gloss, 64); cap.userData.cap = true;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.064, .0042, 10, 64), M.chrome); ring.position.z = W * .74; g.add(ring);
  const e = emblem(.036, M.chrome); e.position.z = W * .85; g.add(e);
  return g;
}

function plate(text) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 112;
  const x = c.getContext('2d'); x.fillStyle = '#0b0c0d'; x.fillRect(0, 0, 512, 112); x.strokeStyle = '#3a3d40'; x.lineWidth = 4; x.strokeRect(4, 4, 504, 104);
  x.fillStyle = '#eceeef'; x.font = '600 66px Inter, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 256, 60);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return new THREE.Mesh(new THREE.BoxGeometry(.012, .112, .520), [0, 1, 2, 3, 4, 5].map(i => i < 2 ? new THREE.MeshStandardMaterial({ map: t, roughness: .4 }) : new THREE.MeshStandardMaterial({ color: 0x0b0c0d })));
}

/* ---------- the whole car ---------- */

export function buildCar({ paint = 0x0d4a31 } = {}) {
  const car = new THREE.Group(), { body, wire, triangles } = buildBody();
  const skin = bodyMaterial(paint);
  const std = (color, metalness, roughness, extra = {}) => new THREE.MeshPhysicalMaterial({ color, metalness, roughness, ...extra });
  const M = {
    chrome: std(0xd4d7d9, 1, .09), rim: std(0xb9bdc0, 1, .16), rubber: std(0x0b0b0c, 0, .78), disc: std(0x54575a, 1, .42),
    dark: std(0x050505, 0, .9), gloss: std(0x07080a, 0, .08, { clearcoat: 1 }), paint: std(paint, .62, .30, { clearcoat: 1, clearcoatRoughness: .025 }),
  };
  const shell = new THREE.Mesh(body, skin); car.add(shell);

  const ray = new THREE.Raycaster(), hit = (o, d) => { ray.set(new THREE.Vector3(...o), new THREE.Vector3(...d)); const h = ray.intersectObject(shell)[0]; return h ? h.point : null; };
  shell.updateMatrixWorld();
  const details = new THREE.Group(); car.add(details);
  const add = (geo, mat, p, rot) => { const m = new THREE.Mesh(geo, mat); if (p) m.position.set(...p); if (rot) m.rotation.set(...rot); details.add(m); return m; };

  // wheels, wheel houses, arch lips
  const wheels = [];
  for (const ax of [FRONT_AXLE, REAR_AXLE]) for (const side of [1, -1]) {
    const w = wheel(M); w.position.set(ax, SPEC.tyreRadius, side * .800); if (side < 0) w.rotation.y = Math.PI; details.add(w); wheels.push(w);
    add(new THREE.CylinderGeometry(.402, .402, .42, 48, 1, true, 1.05, Math.PI * 2 - 2.1), new THREE.MeshStandardMaterial({ color: 0x020202, side: THREE.DoubleSide, roughness: 1 }), [ax, SPEC.tyreRadius, side * .735], [Math.PI / 2, 0, 0]).userData.house = true;
    add(new THREE.CircleGeometry(.402, 48, -.52, Math.PI + 1.04), new THREE.MeshStandardMaterial({ color: 0x020202, side: THREE.DoubleSide, roughness: 1 }), [ax, SPEC.tyreRadius, side * .53]).userData.house = true;
    const lip = [];
    for (let i = 0; i <= 48; i++) { const a = -.36 + (Math.PI + .72) * i / 48, x = ax + Math.cos(a) * .398, y = SPEC.tyreRadius + Math.sin(a) * .398; if (y < .20) continue; const h = hit([x, y, side * 2], [0, 0, -side]); if (h) lip.push(new THREE.Vector3(x, y, h.z - side * .004)); }
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lip), 90, .0065, 8), M.paint);
  }

  // grille: frame and upright vanes
  const G = [[0, .768], [.330, .760], [.405, .732], [.470, .600], [.476, .530], [.415, .385], [.360, .352], [0, .346]];
  const face = (z, y, out = 0) => { const h = hit([4, y, z], [-1, 0, 0]); return new THREE.Vector3((h ? h.x : NOSE) + out, y, z); };
  const ringPts = [...G.map(([z, y]) => [z, y]), ...G.slice(1, -1).reverse().map(([z, y]) => [-z, y])];
  const outline = new THREE.CatmullRomCurve3(ringPts.map(([z, y]) => new THREE.Vector3(0, y, z)), true, 'centripetal').getPoints(160).map(p => face(p.z, p.y, .010));
  add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(outline, true), 240, .0125, 10, true), M.chrome);
  const edge = z => { // top and bottom of the opening at this z
    let hi = 0, lo = 0; z = Math.abs(z);
    for (let i = 0; i < G.length - 1; i++) { const [a, b] = [G[i], G[i + 1]]; if ((a[0] - z) * (b[0] - z) <= 0 && a[0] !== b[0]) { const y = a[1] + (b[1] - a[1]) * (z - a[0]) / (b[0] - a[0]); if (!hi) hi = y; else lo = y; } }
    return [lo || .346, hi];
  };
  const n = SPEC.grilleVanes;
  for (let i = 0; i < n; i++) {
    const z = -.440 + .880 * i / (n - 1), [lo, hi] = edge(z), pts = [];
    for (let k = 0; k <= 8; k++) pts.push(face(z, lo + .010 + (hi - lo - .020) * k / 8, .006));
    const t = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, .0070, 8); add(t, M.chrome);
  }

  // bonnet star
  const top = hit([2.40, 3, 0], [0, -1, 0]).y, badge = emblem(.036, M.chrome); badge.position.set(2.40, top + .062, 0); badge.rotation.y = Math.PI / 2; details.add(badge);
  add(new THREE.CylinderGeometry(.005, .013, .030, 16), M.chrome, [2.40, top + .012, 0]);
  const back = emblem(.042, M.chrome), bh = hit([-4, .965, 0], [1, 0, 0]); back.position.set(bh.x - .004, .965, 0); back.rotation.y = -Math.PI / 2; details.add(back);

  // plates
  const pf = plate(SPEC.plate); pf.position.set(face(0, .395, .030).x, .395, 0); details.add(pf);
  const pr = plate(SPEC.plate); pr.position.set(hit([-4, .735, 0], [1, 0, 0]).x - .008, .735, 0); details.add(pr);

  for (const s of [1, -1]) {
    // flush door handles
    for (const x of [-.12, -1.17]) { const h = hit([x, .835, s * 2], [0, 0, -s]); add(new THREE.CapsuleGeometry(.0105, .205, 6, 16), M.chrome, [x, .835, h.z + s * .003], [0, 0, Math.PI / 2]).scale.z = .6; }
    // mirrors
    const m = add(new THREE.SphereGeometry(1, 40, 28), M.paint, [.665, 1.060, s * .990]); m.scale.set(.085, .070, .112);
    const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { if (p.getX(i) < -.35) p.setX(i, -.35 + (p.getX(i) + .35) * .12); p.setY(i, Math.sign(p.getY(i)) * Math.pow(Math.abs(p.getY(i)), .8)); } m.geometry.computeVertexNormals();
    add(new THREE.CapsuleGeometry(.026, .13, 6, 16), M.gloss, [.685, 1.005, s * .905], [Math.PI / 2 - s * .30, 0, 0]);
    add(new THREE.BoxGeometry(.006, .010, .17), M.chrome, [.742, 1.028, s * .990]);
    // exhaust trims
    const ex = hit([-4, .385, s * .62], [1, 0, 0]); add(new THREE.BoxGeometry(.05, .058, .205), M.chrome, [ex.x + .004, .352, s * .600]); add(new THREE.BoxGeometry(.05, .036, .180), M.dark, [ex.x - .001, .352, s * .600]);
  }

  /* first idea of the car: seven boxes */
  const block = new THREE.Group(), bm = c => new THREE.MeshStandardMaterial({ color: c, roughness: .75 });
  const box = (w, h, d, x, y, z, c) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bm(c)); m.position.set(x, y, z); block.add(m); };
  box(5.48, .50, 1.92, -.16, .55, 0, 0x22a45a); box(2.70, .48, 1.60, -.55, 1.04, 0, 0x0d6b43); box(.04, .30, .90, 2.60, .56, 0, 0xb6bdc9);
  for (const x of [FRONT_AXLE, REAR_AXLE]) for (const z of [.86, -.86]) box(.62, .62, .26, x, .31, z, 0x17191d);
  for (const z of [.72, -.72]) box(.06, .13, .34, 2.59, .70, z, 0xf2b233);

  const wires = new THREE.LineSegments(wire, new THREE.LineBasicMaterial({ color: 0x191714, transparent: true, opacity: .55 }));
  car.add(wires, block);

  const clay = new THREE.MeshStandardMaterial({ color: 0x9c9c9c, roughness: .82 }), originals = new Map();
  details.traverse(o => { if (o.isMesh) originals.set(o, o.material); });

  // 'blockout' | 'wire' | 'clay' | 'paint'
  car.setStage = s => {
    block.visible = s === 'blockout'; wires.visible = s === 'wire'; shell.visible = s === 'clay' || s === 'paint'; details.visible = s !== 'blockout';
    skin.userData.uni.uClay.value = s === 'clay' ? 1 : 0;
    details.traverse(o => { if (o.isMesh) o.material = s === 'paint' ? originals.get(o) : clay; if (o.userData.house) o.visible = s !== 'wire'; });
    car.userData.stage = s;
  };
  car.setLights = v => { skin.userData.uni.uLights.value = v; };
  car.setPaint = c => { skin.color.set(c); M.paint.color.set(c); };
  car.userData = { triangles, wheels, shell, wires };
  car.setStage('paint');
  return car;
}
