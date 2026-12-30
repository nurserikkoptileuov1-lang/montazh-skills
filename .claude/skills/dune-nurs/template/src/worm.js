// Червь v2: каменная кожа, пасть с сотнями длинных зубов
import * as THREE from 'three';
import { R, LEN, Q, GLSL_N, BUMP, patch, mkFrame, ss, mix } from './world.js';
const NS = Q ? 860 : 440, NA = Q ? 168 : 96, RING = 5.2; export const NT = Q ? 760 : 420, VERTS = (NS + 1) * (NA + 1);
const h3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function n3(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let a = x - i, b = y - j, c = z - k; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); c = c * c * (3 - 2 * c); const L = (q, r) => mix(h3(i, q, r), h3(i + 1, q, r), a); return mix(mix(L(j, k), L(j + 1, k), b), mix(L(j, k + 1), L(j + 1, k + 1), b), c); }
const f3 = (x, y, z) => n3(x, y, z) * .55 + n3(x * 2.1, y * 2.1, z * 2.1) * .28 + n3(x * 4.3, y * 4.3, z * 4.3) * .17;
export const sAt = i => { const k = i / NS; return LEN * (.22 * k + .78 * k * k); };
const peak = (a, s) => .115 * Math.exp(-Math.pow(a / .42, 2)) * (1 - ss(6, 34, s)) - .05 * Math.exp(-Math.pow((Math.abs(a) - 1.25) / .5, 2)) * (1 - ss(4, 26, s));
export function rad(s, a) {   // a: 0 = верх
  const cx = Math.cos(a), sx = Math.sin(a), wob = (f3(cx * 1.6 + 5, sx * 1.6, s * .06) - .5) * 5.2, q = (s + wob) / RING, p = q - Math.floor(q), id = Math.floor(q);
  const fold = .060 * Math.pow(p, 1.5) - .085 * Math.exp(-Math.pow(Math.min(p, 1 - p) / .085, 2)) * (.55 + .8 * n3(cx * 2.5, sx * 2.5, id * 3.7));
  const lump = (f3(cx * 2.4, sx * 2.4, s * .16) - .5) * .13 + (1 - Math.abs(2 * n3(cx * 5 + 9, sx * 5, s * .42) - 1)) * .030, lip = .90 + .10 * ss(0, 15, s) - .085 * Math.pow(1 - Math.min(1, s / 1.7), 2), rag = s < 2.4 ? (n3(cx * 9, sx * 9, 2) - .5) * .05 * (1 - s / 2.4) : 0;
  return R * (lip + peak(a, s) + rag + (fold + lump) * ss(1.2, 6, s) + lump * .5) * (1 - .72 * ss(36, 88, s));
}
export class Worm {
  constructor() {
    this.group = new THREE.Group(); const cnt = VERTS, W1 = NA + 1, g = this.g = new THREE.BufferGeometry(); this.p = new Float32Array(cnt * 3); this.nm = new Float32Array(cnt * 3); this.lv = 1; this.toon = 0; this.r0 = new Float32Array(NS + 1); this.d0 = new Float32Array(NS + 1); for (let i = 0; i <= NS; i++) { const f = s => R * (.90 + .10 * ss(0, 10, s)) * (1 + .022 * Math.sin(s * 6.283 / 6)) * (1 - .72 * ss(36, 88, s)), s = sAt(i); this.r0[i] = f(s); this.d0[i] = (f(s + .1) - f(Math.max(0, s - .1))) / .2; } const sa = new Float32Array(cnt * 2), idx = []; this.rt = new Float32Array(cnt); this.ds = new Float32Array(cnt); this.da = new Float32Array(cnt);
    for (let i = 0; i <= NS; i++) for (let j = 0; j <= NA; j++) { const k = i * W1 + j, s = sAt(i), a = (j / NA - .5) * 6.283185; sa[k * 2] = s; sa[k * 2 + 1] = a * R; this.rt[k] = rad(s, a); if (i < NS && j < NA) { const b = k + W1; idx.push(k, b, k + 1, k + 1, b, b + 1); } }
    for (let i = 0; i <= NS; i++) for (let j = 0; j <= NA; j++) { const k = i * W1 + j, i0 = Math.max(0, i - 1), i1 = Math.min(NS, i + 1), j0 = (j - 1 + NA) % NA, j1 = (j + 1) % NA; this.ds[k] = (this.rt[i1 * W1 + j] - this.rt[i0 * W1 + j]) / (sAt(i1) - sAt(i0)); this.da[k] = (this.rt[i * W1 + j1] - this.rt[i * W1 + j0]) / (2 * 6.283185 / NA) / this.rt[k]; }
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.nm, 3)); g.setAttribute('sa', new THREE.BufferAttribute(sa, 2)); g.setIndex(idx);
    const skin = patch(new THREE.MeshStandardMaterial({ roughness: .85, side: THREE.DoubleSide }), {
      key: 'skin', vHead: 'attribute vec2 sa;varying vec2 vS;varying vec3 vWN;', v: [['#include <begin_vertex>', 'vec3 transformed=position;vS=sa;vWN=normal;']],
      fHead: `varying vec2 vS;varying vec3 vWN;${BUMP}
vec3 vor(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.,id=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=i+g;vec2 o=vec2(h21(c),h21(c+17.3))*.9;float d=length(g+o-f);if(d<a){b=a;a=d;id=h21(c+5.1);}else if(d<b)b=d;}return vec3(a,b-a,id);}
float skinH(vec2 q,out float cr,out float st){vec2 w=vec2(vn(q*.33),vn(q*.33+9.))*2.6+vec2(vn(q*1.1+3.),vn(q*1.1+7.))*.7;
 st=rid(vec2(q.x*.62,q.y*.13)+w*.42);float st2=rid(vec2(q.x*2.1,q.y*.42)+w*.8);
 vec3 a=vor(vec2(q.x*.95,q.y*.62)+w*.75),b=vor(vec2(q.x*2.7,q.y*2.1)+w*1.3);float pat=smoothstep(.34,.62,vn(q*.21+w*.3));
 float c1=smoothstep(.015,.20,a.y),c2=smoothstep(.01,.24,b.y);cr=mix(1.,c1,.35+.65*pat)*mix(1.,c2,.25+.55*pat);
 vec2 q3=q*vec2(6.5,5.)+w*2.;vec3 e=vor(q3);float c3=smoothstep(.0,.28,e.y);cr*=mix(1.,c3,.45);return st*.30+st2*.13+c1*.12*(.3+pat)+(a.z-.5)*.09*pat+c2*.060*(.4+pat)+(b.z-.5)*.03+c3*.022+vn(q*9.)*.022+vn(q*27.)*.010;}
`,
      f: [['#include <color_fragment>', `float crk,str;float sh=skinH(vS,crk,str);float mot=fbm(vS*vec2(.22,.16));vec3 hide=mix(vec3(.105,.066,.044),vec3(.27,.178,.115),smoothstep(.22,.78,mot*.55+str*.55));hide*=mix(.34,1.,crk)*mix(.62,1.,smoothstep(.10,.42,str));
 float dst=smoothstep(.25,1.15,vWN.y*.75+(fbm(vS*vec2(.35,.55))-.5)*1.3+(.24-sh)*1.1+(vn(vS*9.)-.5)*.25);hide=mix(hide,vec3(.44,.285,.170),dst*.55);
 float tip=1.-smoothstep(0.,6.,vS.x);hide=mix(hide,vec3(.42,.27,.16)*(.55+.7*mot),tip*.55);diffuseColor.rgb=hide;float l7=smoothstep(0.,.10,uL[7]*1.12-vS.x/112.-.01);vec3 tw=mix(vec3(.62,.30,.24),vec3(.80,.44,.34),smoothstep(.35,.45,abs(fract(vS.x/6.)-.5)*2.));hide*=mix(vec3(1.95,1.60,1.32),vec3(1.),uL[11]);diffuseColor.rgb=mix(tw,hide,l7);if(!gl_FrontFacing)diffuseColor.rgb=mix(vec3(.35,.08,.09),vec3(.05,.022,.014),uL[8]);`],
      ['#include <normal_fragment_maps>', '{float c,d;vec2 gx=dFdx(vS),gy=dFdy(vS);float k=.80*exp(-length(vViewPosition)*.0016)*l7;normal=bumpN(normal,-vViewPosition,(skinH(vS+gx,c,d)-sh)*k,(skinH(vS+gy,c,d)-sh)*k);}'],
      ['#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.66,.96,dst);'],
      ['#include <opaque_fragment>', `{vec3 vv=normalize(-vViewPosition);float rm=pow(1.-max(dot(normal,-vv),0.),3.)*pow(max(dot(vv,uSunV)*.5+.5,0.),3.);outgoingLight+=uFs*diffuseColor.rgb*rm*.8;outgoingLight=min(outgoingLight,diffuseColor.rgb*2.6);}
#include <opaque_fragment>`]],
      end: `if(uWk<9e4){if(vS.x>uWw)discard;float l=max(gline(vS.x/1.7333),gline(vS.y/2.6179));vec3 w=vec3(.012,.008,.006)+WIRE*l*.55*exp(-length(vViewPosition)*.006)+WIRE*exp(-abs(vS.x-uWw)*.5)*1.5;float e=vS.x+(vn(vS*.6)-.5)*9.;gl_FragColor.rgb=mix(w,gl_FragColor.rgb,smoothstep(uWk,uWk-2.5,e))+WIRE*exp(-abs(e-uWk)*.8)*1.3;}`
    });
    this.body = new THREE.Mesh(g, skin); this.body.frustumCulled = false; this.body.castShadow = this.body.receiveShadow = true; this.group.add(this.body);
    // глотка
    const TN = 34, TA = 90; this.tn = TN; this.ta = TA; const tg = this.tg = new THREE.BufferGeometry(); this.tp = new Float32Array((TN + 1) * (TA + 1) * 3); const tu = new Float32Array((TN + 1) * (TA + 1) * 2), ti = [];
    for (let i = 0; i <= TN; i++) for (let j = 0; j <= TA; j++) { const k = i * (TA + 1) + j; tu[k * 2] = i / TN; tu[k * 2 + 1] = j / TA; if (i < TN && j < TA) { const b = k + TA + 1; ti.push(k, k + 1, b, k + 1, b + 1, b); } }
    tg.setAttribute('position', new THREE.BufferAttribute(this.tp, 3)); tg.setAttribute('sa', new THREE.BufferAttribute(tu, 2)); tg.setIndex(ti);
    this.throat = new THREE.Mesh(tg, patch(new THREE.MeshStandardMaterial({ roughness: .55, side: THREE.DoubleSide }), {
      key: 'throat', vHead: 'attribute vec2 sa;varying vec2 vS;', v: [['#include <begin_vertex>', 'vec3 transformed=position;vS=sa;']], fHead: `varying vec2 vS;${BUMP}`,
      f: [['#include <color_fragment>', `float ff=vn(vec2(vS.x*8.,vS.y*220.));float rr=vn(vec2(vS.x*50.,vS.y*40.));diffuseColor.rgb=mix(vec3(.10,.045,.025),vec3(.30,.16,.085),ff)*(.6+.5*rr)*exp(-vS.x*4.2);diffuseColor.rgb=mix(vec3(.45,.09,.10),diffuseColor.rgb,uL[8]);`], ['#include <normal_fragment_maps>', 'normal=bumpN(normal,-vViewPosition,dFdx(ff*.22+rr*.05),dFdy(ff*.22+rr*.05));']]
    })); this.throat.frustumCulled = false; this.group.add(this.throat);
    // зубы: каждый отдельный, длинный, с продольными бороздами и сколами
    const S = 14, A = 7, tp = [], tn = [], tuv = [], tix = []; for (let i = 0; i <= S; i++) for (let j = 0; j <= A; j++) { const v = i / S, a = j / A * 6.28318, r = (1 - .80 * Math.pow(v, 1.6)) * (1 + .22 * Math.exp(-Math.pow(v / .10, 2))) * (1 + .10 * Math.sin(v * 38)); tp.push(Math.cos(a) * r, v, Math.sin(a) * r); tn.push(Math.cos(a), .02, Math.sin(a)); tuv.push(j / A, v); if (i < S && j < A) { const k = i * (A + 1) + j, b = k + A + 1; tix.push(k, b, k + 1, k + 1, b, b + 1); } }
    const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(tp, 3)); cg.setAttribute('normal', new THREE.Float32BufferAttribute(tn, 3)); cg.setAttribute('uv', new THREE.Float32BufferAttribute(tuv, 2)); cg.setIndex(tix);
    this.T = []; const g0 = Math.PI * (3 - Math.sqrt(5)); for (let i = 0; i < NT; i++) { const l = i % 4, h = h3(i, 1, 2), h2 = h3(i, 5, 9), h4 = h3(i, 3, 4); this.T.push({ a: ((Math.floor(i / 4) + l * .25 + (h - .5) * .55) / (NT / 4) - .5) * 6.28318, s0: .25 + l * 1.05 + h2 * .9, ds: 7.5 + h * 4.5 - l * .7, w: .085 + .085 * h4 * h4 + .02 * l, end: .27 + .20 * h2 + .05 * l, tw: (h4 - .5) * .10, lift: .02 + .05 * h, h, o: h3(i, 8, 1) }); }
    const at = new Float32Array(NT * 4); this.T.forEach((t, i) => { at.set([t.h, t.lift, t.o, t.s0], i * 4); }); cg.setAttribute('ti', new THREE.InstancedBufferAttribute(at, 4));
    this.teeth = new THREE.InstancedMesh(cg, patch(new THREE.MeshStandardMaterial({ roughness: .5 }), {
      key: 'teeth', vHead: 'attribute vec4 ti;varying vec3 vL;varying vec4 vI;varying vec2 vQ;', v: [['#include <begin_vertex>', 'vec3 transformed=position;transformed.z+=(sin(position.y*3.1416)*(-5.5-7.*ti.x)+sin(position.y*9.+ti.z*20.)*.5);transformed.x+=sin(position.y*5.+ti.x*30.)*1.1*position.y;vL=position;vI=ti;vQ=uv;']], fHead: `varying vec3 vL;varying vec4 vI;varying vec2 vQ;${BUMP}
float tH(vec2 q){return rid(vec2(q.x*7.+vI.x*40.,q.y*5.+vI.z*9.))*.6+vn(vec2(q.x*21.,q.y*60.+vI.x*50.))*.4;}`,
      f: [['#include <color_fragment>', `float gv=tH(vQ);vec3 bone=mix(vec3(.30,.175,.085),vec3(.74,.53,.30),smoothstep(.15,.75,gv)*.75+vI.x*.25);bone=mix(bone,vec3(.17,.085,.04),smoothstep(.0,.16,.16-vQ.y)*.9);bone=mix(bone,vec3(.82,.63,.38),smoothstep(.55,1.,vQ.y)*.25);float dt=smoothstep(.42,.75,fbm(vec2(vQ.x*3.+vI.x*60.,vQ.y*9.+vI.z*30.)));bone=mix(bone,vec3(.30,.19,.11),dt*.65);bone=mix(bone,vec3(.46,.31,.19),smoothstep(.5,.0,vQ.y)*.45*vn(vec2(vI.x*90.,vQ.y*7.)));diffuseColor.rgb=bone*exp(-(vI.w*.07+vQ.y*1.05))*3.0;`],
      ['#include <normal_fragment_maps>', '{vec2 gx=dFdx(vQ),gy=dFdy(vQ);if(abs(gx.x)>.5)gx.x=0.;if(abs(gy.x)>.5)gy.x=0.;normal=bumpN(normal,-vViewPosition,(tH(vQ+gx)-gv)*.055,(tH(vQ+gy)-gv)*.055);}'],['#include <opaque_fragment>','outgoingLight=min(outgoingLight,diffuseColor.rgb*2.0);\n#include <opaque_fragment>']]
    }), NT); this.teeth.frustumCulled = false; this.teeth.castShadow = true; this.teeth.receiveShadow = true; this.group.add(this.teeth); this.grow = 1e5;
    this.tt = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 10).translate(0, .5, 0), patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .6 })), 20); this.tt.frustumCulled = false; this.group.add(this.tt); this.fr = mkFrame(); this.cs = new Float32Array(NA + 1); this.sn = new Float32Array(NA + 1); for (let j = 0; j <= NA; j++) { const a = (j / NA - .5) * 6.283185; this.cs[j] = Math.cos(a); this.sn[j] = Math.sin(a); }
  }
  br(s, t) { return 1 + .016 * Math.sin(s * .17 - t * 3.6) * ss(0, 14, s); }
  surf(ride, s, a, out, fr = this.fr, ex = 0) { ride.frame(s, fr); const l0 = ss(0, .22, this.lv * 1.22 - s / LEN), r = mix(this.r0[Math.min(NS, Math.max(0, Math.round((Math.sqrt(.0484 + 3.12 * s / LEN) - .22) / 1.56 * NS)))], rad(s, a), l0) * this.br(s, ride.t) + ex; return out.copy(fr.c).addScaledVector(fr.r, Math.sin(a) * r).addScaledVector(fr.u, Math.cos(a) * r); }
  update(ride) {
    const { p, nm, fr, cs, sn, rt, ds, da } = this, t = ride.t; let k = 0, m = 0;
    for (let i = 0; i <= NS; i++) { const s = sAt(i), lv = ss(0, .22, this.lv * 1.22 - s / LEN); ride.frame(s, fr); const b = this.br(s, t), { c, r: a, u, f } = fr; for (let j = 0; j <= NA; j++, k += 3, m++) { const x = sn[j], y = cs[j], r = mix(this.r0[i], rt[m], lv) * b, S = mix(this.d0[i], ds[m], lv), A = da[m] * lv, nx = a.x * x + u.x * y, ny = a.y * x + u.y * y, nz = a.z * x + u.z * y, tx = a.x * y - u.x * x, ty = a.y * y - u.y * x, tz = a.z * y - u.z * x, L = 1 / Math.sqrt(1 + S * S + A * A); p[k] = c.x + nx * r; p[k + 1] = c.y + ny * r; p[k + 2] = c.z + nz * r; nm[k] = (nx + f.x * S - tx * A) * L; nm[k + 1] = (ny + f.y * S - ty * A) * L; nm[k + 2] = (nz + f.z * S - tz * A) * L; } }
    this.g.attributes.position.needsUpdate = this.g.attributes.normal.needsUpdate = true;
    const open = .97 + .03 * Math.sin(t * 1.1), tr = (s, a) => (R * (.90 + peak(a, 0)) * .955 * open) * (1 - .72 * ss(-2, 16, s) * .98) * (1 - ss(17, 21, s)); k = 0;
    for (let i = 0; i <= this.tn; i++) { const s = i / this.tn * 21; ride.frame(s, fr); for (let j = 0; j <= this.ta; j++) { const a = (j / this.ta - .5) * 6.28318, r = tr(s, a), x = Math.sin(a) * r, y = Math.cos(a) * r; this.tp[k++] = fr.c.x + fr.r.x * x + fr.u.x * y; this.tp[k++] = fr.c.y + fr.r.y * x + fr.u.y * y; this.tp[k++] = fr.c.z + fr.r.z * x + fr.u.z * y; } }
    this.tg.attributes.position.needsUpdate = true; this.tg.computeVertexNormals();
    const V3 = THREE.Vector3, M = new THREE.Matrix4(), P = new V3(), E = new V3(), Y = new V3(), X = new V3(), Z = new V3(), f2 = this.f2 || (this.f2 = mkFrame());
    this.T.forEach((o, i) => { const gk = ss(0, 1, (this.grow - o.o * .75) / .25), aa = o.a + o.tw, wv = Math.sin(t * 2.3 + o.a * 3 + o.h * 6) * .25; ride.frame(o.s0, fr); const r0 = tr(o.s0, o.a) * (1 - o.lift * .3); P.copy(fr.c).addScaledVector(fr.r, Math.sin(o.a) * r0).addScaledVector(fr.u, Math.cos(o.a) * r0); const s1 = o.s0 + o.ds + wv; ride.frame(s1, f2); const r1 = R * o.end; E.copy(f2.c).addScaledVector(f2.r, Math.sin(aa) * r1).addScaledVector(f2.u, Math.cos(aa) * r1); Y.subVectors(E, P); Z.copy(fr.r).multiplyScalar(-Math.sin(o.a)).addScaledVector(fr.u, -Math.cos(o.a)); X.crossVectors(Y, Z).normalize(); Z.crossVectors(X, Y).normalize(); const w = o.w * Math.min(1, gk * 3); M.makeBasis(X.multiplyScalar(w), Y.multiplyScalar(Math.max(gk, 1e-4)), Z.multiplyScalar(w)); M.setPosition(P); this.teeth.setMatrixAt(i, M); });
    this.teeth.instanceMatrix.needsUpdate = true; this.teeth.visible = this.grow > .001; this.tt.visible = this.toon > .01; if (this.tt.visible) { ride.frame(.5, fr); for (let i = 0; i < 20; i++) { const a = i / 20 * 6.28318, r = R * .86; Z.copy(fr.r).multiplyScalar(-Math.sin(a)).addScaledVector(fr.u, -Math.cos(a)); P.copy(fr.c).addScaledVector(Z, -r); Y.copy(Z).addScaledVector(fr.f, .55).normalize(); X.crossVectors(Y, fr.f).normalize(); Z.crossVectors(X, Y); const q = .85 * this.toon; M.makeBasis(X.multiplyScalar(q), Y.multiplyScalar(3.6 * this.toon), Z.multiplyScalar(q)); M.setPosition(P); this.tt.setMatrixAt(i, M); } this.tt.instanceMatrix.needsUpdate = true; }
  }
}
