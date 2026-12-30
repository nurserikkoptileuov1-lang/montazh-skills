// Мир v2: дюны, путь червя (с нырком), песок, небо, общий свет и туман
import * as THREE from 'three';
export const Q = new URLSearchParams(location.search).has('render') ? 1 : 0;   // 1 = рендер, 0 = живая игра
export const R = 10, LEN = 112, V = 27, DT = 1 / 60, NP = 44, GN = Q ? 460 : 320;
export const SUN = new THREE.Vector3(0.62, 0.30, -0.72).normalize();
export const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const mix = (a, b, k) => a + (b - a) * k;
export const key = (K, t) => { if (t <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (t < K[i][0]) return mix(K[i - 1][1], K[i][1], ss(K[i - 1][0], K[i][0], t)); return K[K.length - 1][1]; };
const fr = v => v - Math.floor(v);
const dune = (p, c) => p < c ? Math.pow(p / c, 1.65) : Math.pow(1 - (p - c) / (1 - c), 1.5);
export function H(x, z) {
  const w = (z * 0.93 + x * 0.36) * 0.0052 + 0.35 * Math.sin(x * 0.007 + 1.3) + 0.2 * Math.sin(x * 0.015 + z * 0.005), a = 9 + 4 * Math.sin(x * 0.005 + z * 0.0031);
  const w2 = (z * 0.6 - x * 0.8) * 0.017 + 0.3 * Math.sin(x * 0.021) + 0.25 * Math.sin(z * 0.018 + 2);
  const w3 = (z * 0.8 - x * 0.45) * 0.00135 + 0.22 * Math.sin(x * 0.0021 + 2) + 0.3 + .1 * Math.sin(z * .0034);
  const far = Math.min(1, Math.hypot(x, z) / 5000);
  return (dune(fr(w - .014), .68) + 2 * dune(fr(w), .68) + dune(fr(w + .014), .68)) * .25 * a + (dune(fr(w2 - .03), .66) + dune(fr(w2 + .03), .66)) * 1.4 + (dune(fr(w3 - .01), .7) + dune(fr(w3 + .01), .7)) * 9 + 0 * far;
}
export const GLSL_H = `
float dn(float p,float c){return p<c?pow(max(p/c,1e-4),1.65):pow(max(1.-(p-c)/(1.-c),1e-4),1.5);}
float HH(vec2 q){float x=q.x,z=q.y;float w=(z*.93+x*.36)*.0052+.35*sin(x*.007+1.3)+.2*sin(x*.015+z*.005);float a=9.+4.*sin(x*.005+z*.0031);
 float w2=(z*.6-x*.8)*.017+.3*sin(x*.021)+.25*sin(z*.018+2.);float w3=(z*.8-x*.45)*.00135+.22*sin(x*.0021+2.)+.3+.1*sin(z*.0034);
 return (dn(fract(w-.014),.68)+2.*dn(fract(w),.68)+dn(fract(w+.014),.68))*.25*a+(dn(fract(w2-.03),.66)+dn(fract(w2+.03),.66))*1.4+(dn(fract(w3-.01),.7)+dn(fract(w3+.01),.7))*9.;}
`;
export const GLSL_N = `
#ifndef NZ
#define NZ
float h21(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
float rid(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){float n=1.-abs(2.*vn(p)-1.);s+=a*n*n;p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
#endif
`;
// ---------- движение ----------
export class Ride {
  constructor(ox = 0, oz = 0) { this.ox = ox; this.oz = oz; this.rz = 1; this.reset(); }
  reset(steer) { for (const k of ['x', 'y', 'z', 'g', 'h', 'st', 'w']) this[k] = []; this.px = this.ox; this.hd = 0; this.warm = Math.ceil((LEN + 40) / V / DT); this.pz = this.oz + this.warm * V * DT; this.steer = 0; for (let i = 0; i < this.warm; i++) this.step(steer ? steer((i - this.warm) * DT) : 0, this.d0 || 0); this.cur = this.x.length - 1; this.t0 = this.cur; }
  get t() { return (this.cur - this.t0) * DT; }
  step(want, dive = 0) {
    if (this.lane) want += Math.max(-.8, Math.min(.8, -(this.px - (this.lx ?? this.ox)) * .030 - this.hd * .55));
    this.steer += (want - this.steer) * 0.055; this.hd += this.steer * 0.36 * DT; this.px += Math.sin(this.hd) * V * DT; this.pz -= Math.cos(this.hd) * V * DT;
    const s = this.x.length * V * DT, w = Math.sin(s * 0.045) * 1.2, x = this.px + Math.cos(this.hd) * w, z = this.pz + Math.sin(this.hd) * w; let y = 0; for (let k = -4; k <= 4; k++) y += H(x + Math.sin(this.hd) * k * 10, z - Math.cos(this.hd) * k * 10); y /= 9;
    this.x.push(x); this.y.push(y + dive); this.z.push(z); this.g.push(y); this.h.push(this.hd); this.st.push(this.steer);
    this.w.push(ss(-10, -3, dive) - .9 * ss(-31, -20, dive) * 0); this.cur = this.x.length - 1;
  }
  idx(s, at = this.cur) { return Math.min(this.x.length - 1.001, Math.max(0, at - s / V / DT)); }
  raw(s, out, at) { const f = this.idx(s, at), i = Math.floor(f), k = f - i; return out.set(mix(this.x[i], this.x[i + 1], k), mix(this.y[i], this.y[i + 1], k) - mix(this.g[i], this.g[i + 1], k) * (1 - this.rz), mix(this.z[i], this.z[i + 1], k)); }
  val(a, s, at) { const f = this.idx(s, at), i = Math.floor(f); return mix(this[a][i], this[a][i + 1], f - i); }
  center(s, out) { this.raw(s, out); const k = Math.max(0, 1 - s / 40); out.y += R * (this.off ?? -.10) - (this.sink || 0) * ss(16, 80, s) + (this.lift ?? 4.2) * k * k * (.86 + .14 * Math.sin(this.t * 1.7)) + .35 * Math.sin(s * .08 - this.t * 2.4) - 18 * ss(38, 84, s); return out; }
  frame(s, o) {
    const a = this._a || (this._a = new THREE.Vector3()), b = this._b || (this._b = new THREE.Vector3()); this.center(s, o.c); this.center(Math.max(0, s - 1.5), a); this.center(s + 1.5, b);
    o.f.subVectors(a, b).normalize(); o.r.set(-o.f.z, 0, o.f.x).normalize(); o.u.crossVectors(o.r, o.f).normalize();
    const roll = this.val('st', s) * 0.15, c = Math.cos(roll), q = Math.sin(roll); a.copy(o.r); b.copy(o.u); o.r.set(a.x * c - b.x * q, a.y * c - b.y * q, a.z * c - b.z * q); o.u.set(b.x * c + a.x * q, b.y * c + a.y * q, b.z * c + a.z * q); return o;
  }
}
export const mkFrame = () => ({ c: new THREE.Vector3(), f: new THREE.Vector3(), r: new THREE.Vector3(), u: new THREE.Vector3() });

// ---------- общие параметры света ----------
const C3 = (r, g, b) => new THREE.Vector3(r, g, b), u = v => ({ value: v });
export const U = {
  uT: u(0), uSunV: u(C3(0, 0, 1)), uSun: u(SUN), uL: u(new Float32Array(13).fill(1)), uTh: u(new THREE.Vector4()), uThP: u(.44), uPath: u(Array.from({ length: NP * 2 }, () => new THREE.Vector4())), uO: u(new THREE.Vector2()), uFa: u(C3(.5, .29, .17)), uFs: u(C3(1.3, .75, .36)), uDen: u(.0022), uGy: u(0), uCam: u(C3(0, 0, 0)), uVI: u(new THREE.Matrix3()),
  uSt: u(.4), uSunR: u(.012), uSunK: u(14), uSky: u(1), uRz: u(1), uGr: u(1e5), uRs: u(1e5), uWw: u(1e5), uWk: u(1e5), uLen: u(LEN), uFl: u(0), uSl: u(new THREE.Vector2())
};
export const FOGC = `
#ifndef FC
#define FC
uniform vec3 uFa,uFs,uSun,uCam;uniform float uDen,uGy,uSky,uT,uRz,uGr,uRs,uWw,uWk;uniform mat3 uVI;uniform float uL[13];
vec3 fogC(float s){s=max(s,0.);return mix(uFa,uFs,pow(s,4.)*.8)+uFs*pow(s,30.)*.35;}
float fogA(vec3 vp,out vec3 wp){float d=length(vp);wp=uCam+uVI*vp;float ym=max((wp.y+uCam.y)*.5-uGy,0.);float n=fbm(wp.xz*.012-vec2(uT*.35,uT*.12)+wp.y*.03);return 1.-exp(-d*uDen*(.55+n*.95)*exp(-ym/60.));}
#endif
`;
const FOG = `{vec3 wp;float ff=fogA(-vViewPosition,wp);vec3 fd=normalize(-vViewPosition);gl_FragColor.rgb=mix(gl_FragColor.rgb*mix(.55,1.,uSky),fogC(dot(fd,uSunV)),ff*uSky);}
//ENDFOG
`;
export function patch(m, o = {}) {
  m.fog = false; m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, o.uniforms || {}); s.vertexShader = (o.vHead || '') + '\n' + s.vertexShader; (o.v || []).forEach(([a, b]) => { s.vertexShader = s.vertexShader.replace(a, b); });
    s.fragmentShader = 'uniform vec3 uSunV;\n' + GLSL_N + FOGC + (o.fHead || '') + '\n' + s.fragmentShader.replace('#include <fog_fragment>', FOG + (o.end || '')); (o.f || []).forEach(([a, b]) => { s.fragmentShader = s.fragmentShader.replace(a, b); });
  }; m.customProgramCacheKey = () => o.key || 'plain'; return m;
}
export const BUMP = `
vec3 bumpN(vec3 N,vec3 P,float dx,float dy){vec3 sx=dFdx(P),sy=dFdy(P);vec3 r1=cross(sy,N),r2=cross(N,sx);float d=dot(sx,r1);vec3 g=sign(d)*(dx*r1+dy*r2);return normalize(abs(d)*N-g);}
float gline(float x){float w=fwidth(x);return (1.-min(abs(fract(x-.5)-.5)/max(w,1e-5)/1.3,1.))*(1.-smoothstep(.25,.6,w));}
const vec3 WIRE=vec3(1.7,.78,.24);
`;
// ---------- песок ----------
export function makeSand() {
  const n = GN, g = new THREE.PlaneGeometry(2, 2, n, n); g.rotateX(-Math.PI / 2); const r = v => v.toFixed(2);
  const m = patch(new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0 }), {
    key: 'sand', vHead: `uniform vec4 uPath[${NP * 2}];uniform vec4 uTh;uniform float uThP,uL[13];uniform vec2 uO;uniform float uRz,uFl,uGy;varying vec3 vW;varying vec3 vNg;varying float vK;
${GLSL_N}${GLSL_H}
vec2 chan(vec2 p,int o,out float yy){float bd=1e9,by=0.,bw=0.;for(int i=0;i<${NP - 1};i++){vec3 a=uPath[o+i].xyz,b=uPath[o+i+1].xyz;vec2 d=b.xz-a.xz;float k=clamp(dot(p-a.xz,d)/max(dot(d,d),1e-4),0.,1.);float q=length(p-a.xz-d*k);if(q<bd){bd=q;by=mix(a.y,b.y,k);bw=mix(uPath[o+i].w,uPath[o+i+1].w,k);}}yy=by;return vec2(bd,bw);}
float full(vec2 p,out float k){float o=HH(p)*uRz;k=0.;float md=1e9;for(int n=0;n<2;n++){float y;vec2 c=chan(p,n*${NP},y);md=min(md,c.x);if(n==0)o=mix(o,uGy-7.+(o-uGy)*.10,uFl*smoothstep(14.,70.,c.x));float w=max(c.y,0.),hu=max(-c.y,0.);float kk=(1.-smoothstep(9.50,34.00,c.x))*w;float bm=exp(-pow((c.x-14.50)/3.4,2.))*2.3*w*uL[1];float am=hu<1.?hu*4.0:mix(4.0,-6.4,hu-1.);float wd=hu<1.?10.5:mix(10.5,15.,hu-1.);float ir=.62+.76*vn(p*.13);o=mix(o,y-.3,kk)+bm+am*ir*exp(-pow(c.x*(.8+.4*vn(p*.09+4.))/wd,2.));k=max(k,max(kk,min(hu,1.)*exp(-pow(c.x/20.,2.))));}
 if(uTh.z>0.){float r=length(p-uTh.xy);float en=uTh.z*exp(-r*r/2600.);k=max(k,en*.5);o+=en*(.30+.70*uTh.w)*1.25*(vn(p*.42+uThP)-.5)+en*uTh.w*.55*(vn(p*1.15+uThP*3.)-.5);}
 return o;}`,
    v: [['#include <beginnormal_vertex>', `vec2 gp=position.xz;vec2 off=sign(gp)*pow(abs(gp),vec2(2.8))*2600.;vec2 wp=uO+off;float kk,k2;float h0=full(wp,kk);float e=max(.35,length(off)*.012);float hx=full(wp+vec2(e,0),k2),hz=full(wp+vec2(0,e),k2);vNg=normalize(vec3(h0-hx,e,h0-hz));vK=kk;vec3 objectNormal=vNg;`],
    ['#include <begin_vertex>', `vec3 transformed=vec3(wp.x,h0,wp.y);vW=transformed;`]],
    fHead: `varying vec3 vW;varying vec3 vNg;varying float vK;uniform vec2 uO,uSl;uniform float uFl;
${GLSL_H}${BUMP}
float rip(vec2 p,float f,float w){float r=fract((p.y*.93+p.x*.36)*f+w);return r<.68?pow(r/.68,1.5):pow(1.-(r-.68)/.32,1.2);}
float sandB(vec2 p,float d){float w=fbm(p*.07)*4.0+vn(p*.45)*.5;float a=.5+.8*fbm(p*.045+7.);
 float s=rip(p,1.35,w)*.060*a*exp(-d*.030);s+=rip(p,5.2,w*2.6+vn(p*2.1)*.5)*.013*exp(-d*.07);
 s+=(sin((p.y*.8-p.x*.5)*.42+fbm(p*.04)*9.)*.5+.5)*.16*exp(-d*.004);
 float cl=smoothstep(.62,.86,vn(p*3.1))*smoothstep(.45,.7,fbm(p*.3));s+=cl*.045*exp(-d*.05);s+=vn(p*17.)*.006*exp(-d*.12)+vn(p*43.)*.0028*exp(-d*.3);return s;}
float dig(vec2 p){float q=rid(p*.60);return (q*.52+vn(p*3.6)*.12+smoothstep(.58,.8,vn(p*2.1))*.15+vn(p*9.)*.04);}
`,
    f: [['#include <color_fragment>', `float vd=length(vViewPosition);float cn=fbm(vW.xz*.03);float rp=sandB(vW.xz,vd);float dk=vK*exp(-vd*.004);float dg=dig(vW.xz+uSl)*dk;
 diffuseColor.rgb=mix(vec3(.50,.285,.150),vec3(.70,.455,.26),cn);diffuseColor.rgb*=.80+1.9*clamp(rp,0.,.2);diffuseColor.rgb*=mix(1.,.62+.62*dig(vW.xz+uSl),dk);
 float gr=h21(floor(vW.xz*90.));diffuseColor.rgb*=1.+(gr-.5)*.38*exp(-vd*.14);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.095,.06),step(.985,gr)*.6*exp(-vd*.12));
 vec2 wd=vec2(vW.x*.36+vW.z*.93,vW.z*.36-vW.x*.93);float blow=smoothstep(.50,.80,fbm(vec2(wd.x*.05-uT*1.5,wd.y*.30+fbm(wd*.03)*2.)))*smoothstep(3.,14.,vd);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.55,.34),blow*.45*uL[10]);float sw=smoothstep(-.12,.12,uL[2]*1.25-.12-(1.-exp(-length(vW.xz-uO)*.004))*1.02);vec3 tn=mix(vec3(.90,.66,.26),vec3(.98,.76,.36),step(.5,vn(vW.xz*.035)));diffuseColor.rgb*=mix(vec3(1.62,1.50,1.28),vec3(1.),uL[11]);diffuseColor.rgb=mix(tn,diffuseColor.rgb,sw);`],
    ['#include <normal_fragment_maps>', `float ee=max(.3,vd*.004);float fz=uRz*(1.-uFl*.85);float a0=HH(vW.xz);vec3 mN=normalize(vec3(a0-HH(vW.xz+vec2(ee,0)),ee,a0-HH(vW.xz+vec2(0,ee))));mN=normalize(vec3(mN.x*fz,mN.y,mN.z*fz));
 vec3 wN=normalize(mix(mN,normalize(vNg),smoothstep(0.,.10,vK)));vec3 vNn=normalize((viewMatrix*vec4(wN,0.)).xyz);vec2 px=vW.xz+dFdx(vW.xz),py=vW.xz+dFdy(vW.xz);float bl=1.-blow*.6;
 normal=bumpN(vNn,-vViewPosition,((sandB(px,vd)-rp)*bl+dig(px+uSl)*dk-dg)*sw,((sandB(py,vd)-rp)*bl+dig(py+uSl)*dk-dg)*sw);`],
    ['#include <opaque_fragment>', `vec3 vv=normalize(-vViewPosition);float bk=pow(max(dot(vv,uSunV),0.),3.);outgoingLight+=diffuseColor.rgb*uFs*bk*.34*uL[11];
 vec2 gq=vW.xz*30.;float gl=h21(floor(gq));float gf=step(.996,gl)*pow(max(dot(reflect(-vv,normalize(normal+(vec3(h21(floor(gq)+3.),h21(floor(gq)+7.),h21(floor(gq)+11.))-.5)*.9)),uSunV),0.),14.)*exp(-vd*.06);outgoingLight+=vec3(3.,2.2,1.4)*gf*sw;
 #include <opaque_fragment>`]],
    end: `{float rd=length(vW.xz-uO);if(uRs<9e4){float l=max(gline(vW.x*.25),gline(vW.z*.25))+max(gline(vW.x),gline(vW.z))*.22*exp(-vd*.03);vec3 w=vec3(.010,.007,.005)+WIRE*l*exp(-vd*.0075)*.62;float pt=smoothstep(.16,.0,length(fract(vW.xz*.25+.5)-.5)*4.);w+=WIRE*pt*exp(-vd*.02)*.9;float ed=exp(-abs(rd-uGr)*.35);w+=WIRE*ed*1.4;if(rd>uGr)w=vec3(.004,.003,.0025);float k=smoothstep(uRs+3.,uRs-9.,rd);gl_FragColor.rgb=mix(w,gl_FragColor.rgb,k)+WIRE*exp(-abs(rd-uRs)*.10)*1.8*step(1.,uRs);}}`
  });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.receiveShadow = true; return o;
}
// ---------- небо ----------
export function makeSky() {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: U, vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 d;uniform float uSt,uSunR,uSunK;${GLSL_N}${FOGC}
void main(){vec3 v=normalize(d);float y=max(v.y,0.),s=dot(v,uSun),sp=max(s,0.);vec3 hz=fogC(s);
 vec3 c=mix(hz,mix(uFa,uFs,pow(sp,3.)*.6)*vec3(.72,.76,.86),smoothstep(0.,.75,y));
 vec2 q=v.xz/(y+.30)*1.25;vec2 sd=normalize(uSun.xz+1e-4);float tt=uT*.014;vec2 w=vec2(fbm(q*.9+tt),fbm(q*.9+5.2-tt));vec2 qq=q*1.5+w*1.05;float a=fbm(qq),b=fbm(qq+sd*.16),e=rid(qq*2.3+w);
 float bl=fbm(qq*3.3+w)-.47;bl+=.5*(fbm(qq*9.)-.47);float dn=smoothstep(.28,.70,a+(e-.4)*.16+bl*.22);float li=clamp((a-b)*4.2+.42+(e-.4)*.40+bl*.75,0.,1.);vec3 cl=mix(uFa*.13,uFa*.95+uFs*(.25+.75*pow(sp,2.)),li*li*(3.-2.*li));
 float up=smoothstep(.0,.045,y);c=mix(c,cl,dn*uSt*up);
 float an=acos(clamp(s,-1.,1.));float dk=1.-smoothstep(uSunR*.975,uSunR,an);float band=.90+.10*fbm(vec2(v.x*3.,v.y*90.));vec3 dc=mix(vec3(1.,.80,.46),vec3(1.,.93,.74),smoothstep(-uSunR,uSunR,v.y-uSun.y))*band;
 c+=uFs*exp(-max(an-uSunR,0.)/(.03+uSunR*.5))*.30;c=mix(c,dc*uSunK,dk*(1.-dn*uSt*.75*up));
 vec3 tsn=vec3(1.,.80,.16);float tc=smoothstep(.70,.72,vn(vec2(atan(v.x,v.z)*6.,v.y*26.))*.7+vn(vec2(atan(v.x,v.z)*14.,v.y*50.))*.3)*.8;vec3 tb=mix(mix(vec3(.42,.72,.93),vec3(.10,.38,.80),smoothstep(0.,.30,y)),vec3(1.),tc*smoothstep(.03,.08,y));tb=mix(tb,tsn,step(an,uSunR*1.25));gl_FragColor=vec4(mix(tb,c,smoothstep(-.08,.08,uL[9]*1.3-.1-y*.6)),1.);}` });
  const o = new THREE.Mesh(new THREE.SphereGeometry(10, 64, 48), m); o.frustumCulled = false; o.renderOrder = -10; return o;
}
