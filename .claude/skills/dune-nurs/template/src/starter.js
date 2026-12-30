// СТАРТОВАЯ СЦЕНА: любой герой на песке, 10 уровней от мультика до кино. Копируй файл и меняй HERO, WORDS, CAM, LOOK.
// Правило: один кадр, одна тележка камеры. Меняется только уровень, поэтому зритель видит разницу.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { H, U, SUN, GLSL_N, makeSand, makeSky, ss, mix } from './world.js';
const v = (x, y, z) => new THREE.Vector3(x, y, z), UP = v(0, 1, 0);

// ---------- НАСТРОЙ ЗДЕСЬ ----------
window.DUR = 24;
const SPEED = 24;                                    // единиц в секунду, герой едет в -z
const WORDS = [[2, 'Рельеф'], [4, 'Фактура'], [6, 'Материал'], [8, 'Физика'], [10, 'Деталь'], [12, 'Ерекшелік'], [14, 'Масштаб'], [16, 'Іс-қимыл'], [18, 'Бөлшектер'], [20, 'Атмосфера']]; // [секунда, слово]: ставь по голосу
const CAM = [[0, 64, 7, 46, 6], [8, 28, 9, 40, 6], [14, -24, 7, 50, 8], [20, 38, 5, 56, 9], [24, 60, 4, 52, 8]]; // время, азимут°, высота°, дистанция, точка взгляда вверх
const TOON = { fa: [.36, .66, .93], fs: [.40, .70, .95], den: 0, i: 1.55, c: [1, 1, .97], h: 2.0, hc: [1, 1, 1], hg: [.95, .88, .75] };
const REAL = { fa: [.43, .285, .195], fs: [.98, .57, .28], den: .0011, i: 6.0, c: [1, .72, .46], h: 1.35, hc: [.62, .56, .58], hg: [.60, .34, .18] };

// ---------- сцена ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 9 / 16, .5, 6000), sun = new THREE.DirectionalLight(0xffffff, 4), hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .05; Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 400 }); scene.add(makeSky(), makeSand(), sun, sun.target, hemi);
const std = (toon, real, rough, metal = 0) => { const m = new THREE.MeshStandardMaterial({ color: toon, roughness: 1, metalness: 0 }); m.userData = { a: new THREE.Color(toon), b: new THREE.Color(real), r: rough, m: metal }; mats.push(m); return m; }, mats = [];

// ---------- HERO: замени на своего героя (машина, дом, робот, корабль). Крупные формы отдельно, детали отдельно ----------
const hero = new THREE.Group(), detail = new THREE.Group(), wheels = []; {
  const paint = std('#ff5a4d', '#5b3a26', .55, .25), dark = std('#333333', '#17120f', .8, .1), glass = std('#7fd0ff', '#0c1012', .12, .6), steel = std('#bbbbbb', '#6d6256', .38, .9);
  const add = (g, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; g.add(o); return o; }, B = (x, y, z) => new THREE.BoxGeometry(x, y, z), C = (r, h, n = 24) => new THREE.CylinderGeometry(r, r, h, n);
  add(hero, B(4.4, 1.3, 9), paint, 0, 2.3, 0); add(hero, B(4, 1.5, 3.8), glass, 0, 3.6, .3); add(hero, B(4.2, .28, 4.2), paint, 0, 4.45, .3); add(hero, B(4.0, .5, 2.4), paint, 0, 3.1, -3.0, .12);
  for (const x of [-2.5, 2.5]) for (const z of [-3, 3]) { const w = new THREE.Group(); w.position.set(x, 1.45, z); add(w, C(1.45, 1.05, 28), dark, 0, 0, 0, 0, 0, Math.PI / 2); add(w, C(.7, 1.12, 12), steel, 0, 0, 0, 0, 0, Math.PI / 2); for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283; add(w, B(1.1, .16, .34), dark, 0, Math.cos(a) * 1.47, Math.sin(a) * 1.47, a); } hero.add(w); wheels.push(w); }
  for (const x of [-2.05, 2.05]) { add(detail, C(.09, 7.6, 8), steel, x, 4.75, .3, Math.PI / 2); for (const z of [-3.2, -1, 1.2, 3.6]) add(detail, C(.09, 1.5, 8), steel, x, 4.05, z); }
  for (let i = 0; i < 5; i++) add(detail, B(.7, .55, .3), steel, -1.6 + i * .8, 5.1, -1.7); for (let i = 0; i < 7; i++) add(detail, B(3.4, .05, .12), dark, 0, 2.05 + i * .13, -4.52); add(detail, B(3.4, 1.1, 1.6), dark, 0, 3.5, 3.4); add(detail, C(.55, 3.2, 18), steel, 0, 4.5, 3.6, 0, 0, Math.PI / 2); add(detail, B(5, .35, .5), steel, 0, 1.6, -4.8);
  hero.add(detail); scene.add(hero);
}
// ---------- масштаб: что-то огромное вдали ----------
const giant = new THREE.Group(); { const m = std('#8890a0', '#2a1d15', .9), r = i => { const q = Math.sin(i * 91.7) * 43758.5; return q - Math.floor(q); }; for (let i = 0; i < 26; i++) { const o = new THREE.Mesh(new THREE.BoxGeometry(18 + 50 * r(i), 8 + 22 * r(i + 40), 20 + 60 * r(i + 80)), m); o.position.set((r(i + 3) - .5) * 130, (r(i + 9) - .5) * 26, (r(i + 17) - .5) * 60); giant.add(o); } scene.add(giant); }
// ---------- частицы: пыль из-под колёс ----------
const NP = 900, dg = new THREE.BufferGeometry(), dp = new Float32Array(NP * 3), da = new Float32Array(NP * 2); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); dg.setAttribute('a', new THREE.BufferAttribute(da, 2));
const dust = new THREE.Points(dg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: { value: 0 }, c: { value: v(.72, .46, .27) }, px: { value: 1 } }, vertexShader: 'attribute vec2 a;varying float o;uniform float k,px;void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(px*(2.+a.x*9.)/-p.z,px*.5);o=a.y*k;}', fragmentShader: `${GLSL_N}varying float o;uniform vec3 c;void main(){vec2 q=gl_PointCoord-.5;float d=length(q);float n=fbm(gl_PointCoord*5.+o*9.);gl_FragColor=vec4(c*(.8+.5*n),smoothstep(.5,.05,d)*smoothstep(.2,.75,n+.25)*o);}` })); dust.frustumCulled = false; scene.add(dust);
const rnd = i => { const q = Math.sin(i * 127.1 + 3.7) * 43758.5453; return q - Math.floor(q); };

// ---------- движение ----------
const path = t => v(9 * Math.sin(t * .55), 0, -SPEED * t);
// герой стоит на земле четырьмя точками: высота, наклон вперёд и вбок берутся из рельефа
function ground(t, rz) { const p = path(t), f = path(t + .1).sub(path(t - .1)).normalize(), s = v(-f.z, 0, f.x), h = (a, b) => { let y = 0; for (const [i, j] of [[0, 0], [.7, 0], [-.7, 0], [0, .7], [0, -.7]]) y += H(p.x + f.x * (a + i) + s.x * (b + j), p.z + f.z * (a + i) + s.z * (b + j)); return y / 5 * rz; }, a = h(3, -2.5), b = h(3, 2.5), c = h(-3, -2.5), d = h(-3, 2.5); p.y = (a + b + c + d) / 4; return { p, f: f.multiplyScalar(6).setY((a + b - c - d) / 2).normalize(), s: s.multiplyScalar(5).setY((b + d - a - c) / 2).normalize() }; }
const smooth = (K, t, c) => { let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], h = b[0] - a[0], u = Math.min(1, Math.max(0, (t - a[0]) / h)), m = j => j <= 0 || j >= K.length - 1 ? 0 : (K[j + 1][c] - K[j - 1][c]) / (K[j + 1][0] - K[j - 1][0]), q = u * u, w = q * u; return (2 * w - 3 * q + 1) * a[c] + (w - 2 * q + u) * h * m(i) + (3 * q - 2 * w) * b[c] + (w - q) * h * m(i + 1); };

// ---------- картинка ----------
const GR = { uniforms: { tDiffuse: { value: null }, t: { value: 0 }, k: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 u;uniform sampler2D tDiffuse;uniform float t,k;${GLSL_N}vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec3 c=texture2D(tDiffuse,u).rgb;vec3 a=pow(clamp(c,0.,1.),vec3(1./2.2));vec3 x=aces(c);x=mix(x,x*x*(3.-2.*x),.35)*(1.-dot(u-.5,u-.5)*.7);x=pow(x,vec3(1./2.2))+(h21(gl_FragCoord.xy+fract(t*3.1)*517.)-.5)*.024;gl_FragColor=vec4(mix(a,x,k),1.);}` };
let W = 0, HH = 0, comp, bloom, fin; const size = (w, h) => { if (w === W && h === HH) return; W = w; HH = h; renderer.setPixelRatio(1); renderer.setSize(w, h, false); cam.aspect = w / h; if (comp) comp.dispose(); comp = new EffectComposer(renderer, new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 })); comp.addPass(new RenderPass(scene, cam)); comp.addPass(bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0, .6, 1.2)); comp.addPass(fin = new ShaderPass(GR)); };
const m4 = new THREE.Matrix4(), mx = (a, b, k) => Array.isArray(a) ? a.map((x, i) => mix(x, b[i], k)) : mix(a, b, k);
U.uPath.value.forEach(p => p.set(1e6, 0, 1e6, 0));    // след на песке выключен; пример живого следа — в film.js

function draw(t) {
  const on = i => ss(WORDS[i - 1][0], WORDS[i - 1][0] + .9, t);                  // уровень i: 0 = мультик, 1 = готово
  U.uL.value.set([1, on(1), on(2), on(4), 1, 1, 1, 1, 1, on(3), Math.max(.4 * on(9), on(10)), on(3), on(10)]); U.uRz.value = mix(.25, 1, on(1));
  const l = {}, kl = Math.max(.65 * on(3), on(10)); for (const q in TOON) l[q] = mx(TOON[q], REAL[q], kl); U.uFa.value.set(...l.fa); U.uFs.value.set(...l.fs); U.uDen.value = l.den * on(10); sun.color.setRGB(...l.c); sun.intensity = l.i; hemi.intensity = l.h; hemi.color.setRGB(...l.hc); hemi.groundColor.setRGB(...l.hg);
  const rz = U.uRz.value, G = ground(t, rz), p = G.p, dir = G.f, side = G.s, turn = (path(t + .3).x - 2 * p.x + path(t - .3).x) * on(4), up = v(0, 0, 0).crossVectors(side, dir).addScaledVector(side, turn * .12).normalize(); side.crossVectors(dir, up).normalize();
  hero.quaternion.setFromRotationMatrix(m4.makeBasis(side, up, dir.clone().negate())); hero.position.copy(p); hero.position.y += -.10 + .05 * on(4) * Math.sin(t * 19) * Math.sin(t * 7.3);  // физика: крен в повороте, подвеска
  for (const w of wheels) w.rotation.x = -t * SPEED / 1.45 * on(8); const dk = on(5); detail.visible = dk > .01; detail.scale.set(1, Math.max(.01, dk), 1);
  for (const m of mats) { const k = Math.max(on(3), .0), u = m.userData; m.color.copy(u.a).lerp(u.b, Math.max(k * .8, on(6))); m.roughness = mix(1, u.r, k); m.metalness = u.m * k; }
  giant.visible = on(7) > .01; giant.position.set(-120, mix(420, 82, on(7)), -SPEED * t + 430);
  const age = 2.2, kd = on(9); dust.visible = kd > .01; if (kd > .01) for (let i = 0; i < NP; i++) { const u = ((t / age + rnd(i)) % 1 + 1) % 1, b0 = t - u * age, q = path(b0).setY(H(path(b0).x, path(b0).z)), s = i % 2 ? 1 : -1; dp[i * 3] = q.x + s * (2.4 + 5 * u * rnd(i + 9)) + 3 * u; dp[i * 3 + 1] = q.y * rz + .5 + (1.5 + 7 * rnd(i + 5)) * u * (1.5 - u); dp[i * 3 + 2] = q.z + 3.4 + 4 * (rnd(i + 21) - .5); da[i * 2] = .15 + u * (1 + rnd(i + 31)); da[i * 2 + 1] = .5 * ss(0, .08, u) * (1 - u) ** 1.4; }
  dg.attributes.position.needsUpdate = dg.attributes.a.needsUpdate = true; dust.material.uniforms.k.value = kd; dust.material.uniforms.px.value = HH * 1.7;
  const D = Math.PI / 180, az = smooth(CAM, t, 1) * D, el = smooth(CAM, t, 2) * D, d = smooth(CAM, t, 3), look = p.clone().add(v(0, smooth(CAM, t, 4), 0)); cam.position.copy(look).add(v(-Math.sin(az) * Math.cos(el) * d, Math.sin(el) * d, -Math.cos(az) * Math.cos(el) * d)); cam.position.y = Math.max(cam.position.y, H(cam.position.x, cam.position.z) * rz + 2); cam.lookAt(look); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
  SUN.set(.62, .34, .70).normalize(); U.uT.value = t; U.uSt.value = .8 * on(10); U.uSunR.value = .05; U.uSunK.value = 2; U.uCam.value.copy(cam.position); U.uVI.value.setFromMatrix4(cam.matrixWorld); U.uSunV.value.copy(SUN).transformDirection(cam.matrixWorldInverse); U.uO.value.set(p.x, p.z); U.uGy.value = p.y;
  sun.target.position.copy(p); sun.position.copy(p).addScaledVector(v(.88, .55, .12).normalize(), 180); sun.shadow.intensity = on(4) * .4 + .6 * on(1); bloom.strength = .18 * on(10); fin.uniforms.t.value = t; fin.uniforms.k.value = on(10); comp.render();
}
// ---------- титры: слева сверху, 1 слово и счётчик ----------
const cv = document.createElement('canvas'), cx = cv.getContext('2d');
function text(t, w, h) { const z = w / 720; let n = -1; WORDS.forEach(([s], i) => { if (t >= s) n = i; }); if (n < 0) return; const g = cx.createLinearGradient(0, 0, 0, h * .3); g.addColorStop(0, 'rgba(30,16,8,.4)'); g.addColorStop(1, 'rgba(30,16,8,0)'); cx.fillStyle = g; cx.fillRect(0, 0, w, h * .3); const a = ss(WORDS[n][0] - .05, WORDS[n][0] + .12, t); cx.shadowColor = 'rgba(30,14,4,.6)'; cx.shadowBlur = 16 * z; cx.globalAlpha = a; cx.fillStyle = '#fff'; cx.textAlign = 'left'; cx.font = `800 ${50 * z}px "Montserrat","Segoe UI",sans-serif`; cx.fillText(WORDS[n][1], 84 * z, (182 + 20 * (1 - a)) * z); cx.textAlign = 'right'; cx.fillStyle = '#ffc26b'; cx.font = `700 ${30 * z}px "Montserrat","Segoe UI",sans-serif`; cx.fillText(`${n + 1}/${WORDS.length}`, w - 84 * z, 180 * z); cx.globalAlpha = 1; cx.shadowBlur = 0; }
window.frame = (t, w, h, q = .9, ow = w, oh = h) => { size(w, h); draw(t); if (cv.width !== ow || cv.height !== oh) { cv.width = ow; cv.height = oh; } cx.drawImage(renderer.domElement, 0, 0, ow, oh); text(t, ow, oh); return cv.toDataURL('image/jpeg', q); };
window.info = () => ({ dur: window.DUR, words: WORDS });
window.boot = async () => { const g = renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL)).slice(0, 60) : 'gl'; };
if (!new URLSearchParams(location.search).has('render')) { const loop = n => { requestAnimationFrame(loop); const h = Math.min(innerHeight, 960); size(Math.round(h * 9 / 16), h); draw(n / 1000 % window.DUR); }; requestAnimationFrame(loop); }
