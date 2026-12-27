// Mode 1 — Skull AR (front camera + Three.js + MediaPipe FaceLandmarker)
(function () {
const MP_VER = '0.10.14';
const MP_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VER}`;
const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.147.0';
const loadMP = () => window.loadCJS(`${MP_URL}/vision_bundle.cjs`);
const FACE_MODEL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
const HAND_MODEL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const status = (k, t, c) => window.hudStatus && window.hudStatus(k, t, c);
const $ = (id) => document.getElementById(id);

const BONES = [
  { id: 'frontal', fa: 'استخوان پیشانی', en: 'Frontal', p: [0, 0.32, 0.45], d: 'پیشانی و سقف حدقهٔ چشم را می‌سازد و از لوب پیشانی مغز محافظت می‌کند.' },
  { id: 'parietal', fa: 'استخوان آهیانه', en: 'Parietal', p: [0.3, 0.45, -0.05], d: 'دو استخوان که سقف و دیواره‌های بالایی جمجمه را می‌سازند و از بخش بالایی مغز محافظت می‌کنند.' },
  { id: 'temporal', fa: 'استخوان گیجگاهی', en: 'Temporal', p: [0.5, 0.05, -0.02], d: 'در دو طرف سر قرار دارد، گوش میانی و داخلی را در خود جای می‌دهد و با فک پایین مفصل می‌شود.' },
  { id: 'occipital', fa: 'استخوان پس‌سری', en: 'Occipital', p: [0, 0.12, -0.5], d: 'پشت و کف جمجمه را می‌سازد؛ نخاع از سوراخ بزرگ آن عبور می‌کند.' },
  { id: 'zygomatic', fa: 'استخوان گونه', en: 'Zygomatic', p: [0.38, -0.08, 0.32], d: 'برجستگی گونه و دیوارهٔ کناری حدقه را می‌سازد و محل اتصال عضلات جویدن است.' },
  { id: 'maxilla', fa: 'فک بالا', en: 'Maxilla', p: [0.14, -0.2, 0.44], d: 'دندان‌های بالا را نگه می‌دارد و کف حدقه، دیوارهٔ بینی و بخشی از سقف دهان را می‌سازد.' },
  { id: 'mandible', fa: 'فک پایین', en: 'Mandible', p: [0.24, -0.42, 0.22], d: 'تنها استخوان متحرک جمجمه؛ برای جویدن و صحبت کردن حرکت می‌کند و دندان‌های پایین را نگه می‌دارد.' },
  { id: 'nasal', fa: 'استخوان بینی', en: 'Nasal', p: [0, 0.0, 0.5], d: 'دو استخوان کوچک که پل بینی را می‌سازند.' },
  { id: 'orbit', fa: 'حدقهٔ چشم', en: 'Orbit', p: [-0.2, 0.06, 0.46], d: 'حفره‌ای استخوانی که کرهٔ چشم، عضلات و اعصاب آن را در بر می‌گیرد و از آن‌ها محافظت می‌کند.' },
  { id: 'teeth', fa: 'دندان‌ها', en: 'Teeth', p: [0, -0.3, 0.5], d: 'برای بریدن، پاره کردن و آسیاب کردن غذا؛ در فک بالا و پایین جای گرفته‌اند.' },
];

// ---------- One Euro filter ----------
class OneEuro {
  constructor(minCutoff = 1.2, beta = 0.02, dCutoff = 1) { Object.assign(this, { minCutoff, beta, dCutoff }); this.x = null; this.dx = 0; this.t = 0; }
  alpha(cut, dt) { const tau = 1 / (2 * Math.PI * cut); return 1 / (1 + tau / dt); }
  filter(v, t) {
    if (this.x === null) { this.x = v; this.t = t; return v; }
    const dt = Math.max(1e-3, (t - this.t) / 1000); this.t = t;
    const dv = (v - this.x) / dt;
    this.dx += this.alpha(this.dCutoff, dt) * (dv - this.dx);
    const cut = this.minCutoff + this.beta * Math.abs(this.dx);
    this.x += this.alpha(cut, dt) * (v - this.x);
    return this.x;
  }
  reset() { this.x = null; this.dx = 0; }
}

// ---------- state ----------
const S = {
  THREE: null, renderer: null, scene: null, camera: null, skull: null, pivot: null, size: null,
  mats: {}, style: 'xray', opacity: 0.85, labels: true, winOn: true, hand: false,
  mode: 'init', // 'ar' | 'explore'
  stream: null, face: null, handLm: null, vision: null, running: false, raf: 0,
  lastVT: -1, frames: 0, fpsT: 0, fps: 0, faceSeen: false, lostAt: 0,
  fx: new OneEuro(1.0, 0.015), fy: new OneEuro(1.0, 0.015), fs: new OneEuro(0.6, 0.004),
  q: null, qTarget: null, controls: null, hotspots: [], selected: null, active: true, handTick: 0,
};

const stage = $('sk-stage'), video = $('sk-video'), canvas = $('sk-canvas'), win = $('sk-win'), hsLayer = $('sk-hs');

function msg(title, text, actions = []) {
  const box = $('sk-msg');
  if (!title) { box.classList.add('hidden'); return; }
  $('sk-msg-t').textContent = title; $('sk-msg-p').textContent = text;
  const a = $('sk-msg-a'); a.innerHTML = '';
  actions.forEach(([label, fn]) => { const b = document.createElement('button'); b.className = 'btn primary'; b.textContent = label; b.onclick = fn; a.appendChild(b); });
  box.classList.remove('hidden');
}

// ---------- three ----------
async function initThree() {
  status('three', 'بارگذاری موتور سه‌بعدی…', 'load');
  await window.loadScript(`${THREE_URL}/build/three.min.js`);
  await window.loadScript(`${THREE_URL}/examples/js/loaders/GLTFLoader.js`);
  const THREE = window.THREE, GLTFLoader = THREE.GLTFLoader;
  S.THREE = THREE;
  const r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, premultipliedAlpha: false });
  r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  r.setClearColor(0x000000, 0);
  r.autoClear = false;
  S.renderer = r;
  S.scene = new THREE.Scene();
  S.camera = new THREE.PerspectiveCamera(40, 1, 0.01, 100);
  S.camera.position.set(0, 0, 5);
  S.scene.add(new THREE.AmbientLight(0xbfefff, 0.55));
  const dl = new THREE.DirectionalLight(0xffffff, 1.1); dl.position.set(1, 2, 3); S.scene.add(dl);
  const dl2 = new THREE.DirectionalLight(0x66ddff, 0.5); dl2.position.set(-2, -1, -1); S.scene.add(dl2);

  S.mats.xray = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(0x19e6ff) }, uOpacity: { value: 0.85 }, uPower: { value: 2.2 } },
    vertexShader: `varying vec3 vN; varying vec3 vV;
      void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uOpacity; uniform float uPower; varying vec3 vN; varying vec3 vV;
      void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), uPower); vec3 c = uColor*(0.12+1.25*f) + vec3(0.6,0.95,1.0)*pow(f,5.0)*0.6; gl_FragColor = vec4(c*uOpacity, 1.0); }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  S.mats.wire = new THREE.MeshBasicMaterial({ color: 0x19e6ff, wireframe: true, transparent: true, opacity: 0.5, depthWrite: false });
  S.mats.solid = new THREE.MeshStandardMaterial({ color: 0xe8e0cc, roughness: 0.7, metalness: 0.05, transparent: true, opacity: 0.85 });

  status('three', 'بارگذاری مدل جمجمه…', 'load');
  const link = $('skull-src');
  const url = (link && link.href) || 'skull.glb';
  const gltf = await new GLTFLoader().loadAsync(url);
  const model = gltf.scene;
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
  model.position.sub(center); // recenter to bbox
  S.size = size;
  const skull = new THREE.Group(); skull.add(model);
  S.meshes = [];
  model.traverse((o) => { if (o.isMesh) { o.material = S.mats.xray; S.meshes.push(o); } });
  S.skull = skull;
  S.pivot = new THREE.Group(); S.pivot.add(skull); S.scene.add(S.pivot);
  S.pivot.visible = false;
  S.q = new THREE.Quaternion(); S.qTarget = new THREE.Quaternion();
  snapHotspots();
  status('three', 'مدل جمجمه آماده است', 'ok');
}

function snapHotspots() {
  const THREE = S.THREE, ray = new THREE.Raycaster();
  S.skull.updateMatrixWorld(true);
  S.hotspots = BONES.map((b) => {
    const target = new THREE.Vector3(b.p[0] * S.size.x, b.p[1] * S.size.y, b.p[2] * S.size.z);
    const dir = target.clone().normalize();
    ray.set(dir.clone().multiplyScalar(5), dir.clone().negate());
    const hits = ray.intersectObjects(S.meshes, false);
    let local = target;
    if (hits.length) {
      // nearest hit to the intended point (keeps orbit/nasal on the right surface)
      let best = hits[0];
      for (const h of hits) if (h.point.distanceTo(target) < best.point.distanceTo(target)) best = h;
      local = best.point.clone();
    }
    const el = document.createElement('button');
    el.className = 'hs'; el.type = 'button';
    el.setAttribute('aria-label', b.fa);
    const dot = document.createElement('b'); const sp = document.createElement('span'); sp.textContent = b.fa;
    el.append(dot, sp);
    el.addEventListener('click', (e) => { e.stopPropagation(); selectBone(b, el); });
    el.addEventListener('pointerdown', (e) => e.stopPropagation());
    hsLayer.appendChild(el);
    return { b, el, local, normal: dir };
  });
}

function selectBone(b, el) {
  S.hotspots.forEach((h) => h.el.classList.toggle('sel', h.el === el));
  S.selected = b.id;
  $('sk-pt').textContent = '';
  $('sk-pt').append(b.fa + ' ');
  const sm = document.createElement('small'); sm.textContent = b.en; $('sk-pt').appendChild(sm);
  $('sk-pd').textContent = b.d;
}

function setStyle(s) {
  S.style = s;
  document.querySelectorAll('[data-style]').forEach((b) => b.classList.toggle('on', b.dataset.style === s));
  if (S.meshes) S.meshes.forEach((m) => (m.material = S.mats[s]));
}
function setOpacity(mult) {
  const o = S.opacity * mult;
  if (!S.mats.xray) return;
  S.mats.xray.uniforms.uOpacity.value = o;
  S.mats.wire.opacity = o * 0.65;
  S.mats.solid.opacity = o;
  S.mats.solid.depthWrite = mult >= 1 && o > 0.95;
}

// ---------- sizing / mapping ----------
function resize() {
  if (!S.renderer) return;
  const w = stage.clientWidth, h = stage.clientHeight;
  if (!w || !h) return;
  S.renderer.setSize(w, h, false);
  S.camera.aspect = w / h; S.camera.updateProjectionMatrix();
}
// normalized video coords -> displayed px (object-fit: cover, mirrored)
function v2s(nx, ny) {
  const W = stage.clientWidth, H = stage.clientHeight, vw = video.videoWidth || W, vh = video.videoHeight || H;
  const sc = Math.max(W / vw, H / vh), dw = vw * sc, dh = vh * sc;
  return [W - ((nx * dw) + (W - dw) / 2), ny * dh + (H - dh) / 2];
}
// px -> world point on z=0 plane
function s2w(px, py) {
  const W = stage.clientWidth, H = stage.clientHeight;
  const vFov = (S.camera.fov * Math.PI) / 180, dist = S.camera.position.z;
  const hh = Math.tan(vFov / 2) * dist, hw = hh * S.camera.aspect;
  return [((px / W) * 2 - 1) * hw, (1 - (py / H) * 2) * hh, (2 * hh) / H];
}

// ---------- camera / tracking ----------
async function initVision() {
  status('mp', 'بارگذاری ردیاب چهره…', 'load');
  const mp = await loadMP();
  S.mp = mp;
  S.vision = await mp.FilesetResolver.forVisionTasks(`${MP_URL}/wasm`);
  const make = (delegate) => mp.FaceLandmarker.createFromOptions(S.vision, {
    baseOptions: { modelAssetPath: FACE_MODEL, delegate }, runningMode: 'VIDEO', numFaces: 1,
    outputFacialTransformationMatrixes: true, outputFaceBlendshapes: false,
  });
  if (window.hasWebGL) { try { S.face = await make('GPU'); } catch (e) { S.face = await make('CPU'); } } else S.face = await make('CPU');
  status('mp', 'ردیاب چهره آماده است', 'ok');
}

async function startCamera() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw Object.assign(new Error('nocam'), { name: 'NotFoundError' });
  stopCamera();
  status('cam', 'روشن کردن دوربین جلو…', 'load');
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
  if (!S.active) { stream.getTracks().forEach((t) => t.stop()); return false; }
  S.stream = stream; video.srcObject = stream;
  await video.play().catch(() => {});
  status('cam', 'دوربین فعال', 'ok');
  return true;
}
function stopCamera() {
  if (S.stream) S.stream.getTracks().forEach((t) => t.stop());
  S.stream = null; video.srcObject = null;
}

async function enterAR() {
  msg(null);
  try {
    const ok = await startCamera();
    if (!ok) return;
  } catch (e) {
    stopCamera();
    const denied = e && (e.name === 'NotAllowedError' || e.name === 'SecurityError');
    status('cam', denied ? 'دسترسی دوربین رد شد' : 'دوربین در دسترس نیست', 'warn');
    enterExplore(denied ? 'دسترسی به دوربین داده نشد. جمجمه را می‌توانید به‌صورت سه‌بعدی بچرخانید و بررسی کنید.' : 'دوربینی پیدا نشد. جمجمه را می‌توانید به‌صورت سه‌بعدی بچرخانید و بررسی کنید.');
    return;
  }
  try { if (!S.face) await initVision(); }
  catch (e) { console.warn(e); status('mp', 'ردیاب چهره بارگذاری نشد', 'bad'); stopCamera(); enterExplore('ردیاب چهره بارگذاری نشد (اتصال اینترنت را بررسی کنید). حالت سه‌بعدی فعال شد.'); return; }
  S.mode = 'ar';
  video.classList.remove('hidden');
  canvas.classList.remove('interactive');
  if (S.controls) S.controls.enabled = false;
  S.camera.position.set(0, 0, 5); S.camera.lookAt(0, 0, 0); S.camera.fov = 40; S.camera.updateProjectionMatrix();
  S.pivot.visible = false;
  win.classList.toggle('hidden', !S.winOn);
  $('sk-readout').textContent = 'FACE: SEARCHING\nMODE: AR';
  startLoop();
}

async function enterExplore(reason) {
  S.mode = 'explore';
  stopCamera();
  video.classList.add('hidden');
  win.classList.add('hidden');
  canvas.classList.add('interactive');
  try {
    if (!S.controls) {
      await window.loadScript(`${THREE_URL}/examples/js/controls/OrbitControls.js`);
      S.controls = new S.THREE.OrbitControls(S.camera, canvas);
      S.controls.enableDamping = true; S.controls.enablePan = false;
    }
    S.controls.enabled = true;
  } catch (e) { status('orbit', 'کنترل چرخش بارگذاری نشد', 'warn'); }
  S.pivot.position.set(0, 0, 0); S.pivot.quaternion.identity();
  const sc = 1.6 / Math.max(S.size.x, S.size.y, S.size.z); S.pivot.scale.setScalar(sc);
  S.camera.position.set(1.2, 0.4, 3.2); S.camera.lookAt(0, 0, 0);
  if (S.controls) { S.controls.target.set(0, 0, 0); S.controls.update(); }
  S.pivot.visible = true;
  $('sk-readout').textContent = 'FACE: N/A\nMODE: 3D EXPLORE';
  status('mode', 'حالت کاوش سه‌بعدی', 'warn');
  msg('حالت کاوش سه‌بعدی', reason || 'جمجمه را با کشیدن بچرخانید و با دو انگشت بزرگ‌نمایی کنید.', [
    ['شروع کاوش', () => msg(null)],
    ['تلاش دوباره با دوربین', () => { status('mode', null); enterAR(); }],
  ]);
  startLoop();
}

function startLoop() { if (!S.running) { S.running = true; S.raf = requestAnimationFrame(loop); } }
function stopLoop() { S.running = false; cancelAnimationFrame(S.raf); }

const tmp = {};
function loop(now) {
  if (!S.running) return;
  S.raf = requestAnimationFrame(loop);
  try { frame(now); } catch (e) { console.warn(e); }
}

function frame(now) {
  const THREE = S.THREE;
  if (!tmp.m) { tmp.m = new THREE.Matrix4(); tmp.s = new THREE.Matrix4().makeScale(-1, 1, 1); tmp.e = new THREE.Euler(); tmp.v = new THREE.Vector3(); tmp.q = new THREE.Quaternion(); tmp.p = new THREE.Vector3(); tmp.sc = new THREE.Vector3(); }
  S.frames++;
  if (now - S.fpsT > 500) { S.fps = Math.round((S.frames * 1000) / (now - S.fpsT)); S.frames = 0; S.fpsT = now; $('sk-fps').textContent = S.fps + ' FPS'; }

  if (S.mode === 'ar' && S.face && video.readyState >= 2 && video.currentTime !== S.lastVT) {
    S.lastVT = video.currentTime;
    let res = null;
    try { res = S.face.detectForVideo(video, now); } catch (e) { res = null; }
    const lm = res && res.faceLandmarks && res.faceLandmarks[0];
    const mat = res && res.facialTransformationMatrixes && res.facialTransformationMatrixes[0];
    if (lm && mat) {
      S.faceSeen = true; S.lostAt = 0;
      const [lx, ly] = v2s(lm[234].x, lm[234].y), [rx, ry] = v2s(lm[454].x, lm[454].y);
      const [tx, ty] = v2s(lm[10].x, lm[10].y), [cx2, cy2] = v2s(lm[152].x, lm[152].y);
      const facePx = Math.hypot(rx - lx, ry - ly);
      // anchor: midpoint of cheek-width landmarks, nudged toward forehead
      let ax = (lx + rx) / 2, ay = (ly + ry) / 2;
      ax += (tx - cx2) * 0.08; ay += (ty - cy2) * 0.08;
      const sx = S.fx.filter(ax, now), sy = S.fy.filter(ay, now), sf = S.fs.filter(facePx, now);
      const [wx, wy, unit] = s2w(sx, sy);
      const scale = (sf * unit * 1.12) / S.size.x;
      // rotation from transform matrix, mirrored for the selfie view
      tmp.m.fromArray(mat.data);
      tmp.m.premultiply(tmp.s).multiply(tmp.s);
      tmp.m.decompose(tmp.p, tmp.q, tmp.sc);
      S.qTarget.copy(tmp.q);
      if (!S.pivot.visible) { S.q.copy(S.qTarget); S.pivot.visible = true; }
      const ang = S.q.angleTo(S.qTarget);
      S.q.slerp(S.qTarget, Math.min(1, 0.25 + ang * 2.2));
      S.pivot.quaternion.copy(S.q);
      // push skull a little behind the face surface along its own axis
      tmp.v.set(0, 0, -0.18 * S.size.z * scale).applyQuaternion(S.q);
      S.pivot.position.set(wx + tmp.v.x, wy + tmp.v.y, tmp.v.z);
      S.pivot.scale.setScalar(scale);
      tmp.e.setFromQuaternion(S.q, 'YXZ');
      const d = (r) => Math.round((r * 180) / Math.PI);
      $('sk-ypr').textContent = `Y ${d(tmp.e.y)}° P ${d(tmp.e.x)}° R ${d(tmp.e.z)}°`;
      $('sk-readout').textContent = `FACE: LOCKED\nW: ${Math.round(sf)}px\nMODE: AR`;
    } else if (S.faceSeen) {
      if (!S.lostAt) S.lostAt = now;
      if (now - S.lostAt > 400) { S.pivot.visible = false; S.fx.reset(); S.fy.reset(); S.fs.reset(); $('sk-readout').textContent = 'FACE: SEARCHING\nMODE: AR'; }
    }
    if (S.hand) handStep(now);
  }
  if (S.mode === 'explore' && S.controls) S.controls.update();
  render();
  placeHotspots();
}

function render() {
  const r = S.renderer, W = stage.clientWidth, H = stage.clientHeight;
  if (canvas.width !== Math.round(W * r.getPixelRatio()) || canvas.height !== Math.round(H * r.getPixelRatio())) resize();
  r.setScissorTest(false); r.clear();
  if (!S.pivot.visible) return;
  const clip = S.mode === 'ar' && S.winOn;
  if (!clip) { setOpacity(1); r.render(S.scene, S.camera); return; }
  // ghost outside the window
  setOpacity(0.14); r.render(S.scene, S.camera);
  // full inside the window
  const sr = stage.getBoundingClientRect(), wr = win.getBoundingClientRect();
  const x = wr.left - sr.left, y = sr.bottom - wr.bottom;
  r.clearDepth();
  r.setScissor(x, y, wr.width, wr.height); r.setScissorTest(true);
  setOpacity(1); r.render(S.scene, S.camera);
  r.setScissorTest(false);
}

function placeHotspots() {
  const THREE = S.THREE, W = stage.clientWidth, H = stage.clientHeight;
  if (!tmp.h) { tmp.h = new THREE.Vector3(); tmp.n = new THREE.Vector3(); tmp.cd = new THREE.Vector3(); }
  const vis = S.pivot.visible && S.labelsLayer !== false;
  S.skull.updateMatrixWorld(true);
  for (const h of S.hotspots) {
    if (!vis) { h.el.style.display = 'none'; continue; }
    tmp.h.copy(h.local).applyMatrix4(S.skull.matrixWorld);
    tmp.n.copy(h.normal).transformDirection(S.skull.matrixWorld);
    tmp.cd.copy(S.camera.position).sub(tmp.h).normalize();
    const facing = tmp.n.dot(tmp.cd);
    tmp.h.project(S.camera);
    if (facing < -0.05 || tmp.h.z > 1) { h.el.style.display = 'none'; continue; }
    h.el.style.display = '';
    h.el.style.left = ((tmp.h.x + 1) / 2) * W + 'px';
    h.el.style.top = ((1 - tmp.h.y) / 2) * H + 'px';
    h.el.style.opacity = String(Math.min(1, 0.35 + facing));
  }
}

// ---------- hand control ----------
async function toggleHand(on) {
  S.hand = on; $('sk-hand').setAttribute('aria-pressed', String(on));
  if (!on) return;
  if (S.handLm) return;
  try {
    status('hand', 'بارگذاری ردیاب دست…', 'load');
    if (!S.vision) { const mp = await loadMP(); S.mp = mp; S.vision = await mp.FilesetResolver.forVisionTasks(`${MP_URL}/wasm`); }
    const make = (delegate) => S.mp.HandLandmarker.createFromOptions(S.vision, { baseOptions: { modelAssetPath: HAND_MODEL, delegate }, runningMode: 'VIDEO', numHands: 1 });
    if (window.hasWebGL) { try { S.handLm = await make('GPU'); } catch (e) { S.handLm = await make('CPU'); } } else S.handLm = await make('CPU');
    status('hand', 'انگشت شست و اشاره را به هم برسانید تا پنجره جابه‌جا شود', 'ok');
  } catch (e) {
    console.warn(e); status('hand', 'ردیاب دست بارگذاری نشد', 'bad');
    S.hand = false; $('sk-hand').setAttribute('aria-pressed', 'false');
  }
}
function handStep(now) {
  if (!S.handLm || (S.handTick++ % 2)) return;
  let r = null;
  try { r = S.handLm.detectForVideo(video, now + 0.5); } catch (e) { return; }
  const h = r && r.landmarks && r.landmarks[0];
  if (!h) { win.style.outline = ''; return; }
  const d = Math.hypot(h[4].x - h[8].x, h[4].y - h[8].y);
  const scale = Math.hypot(h[0].x - h[9].x, h[0].y - h[9].y) || 0.1;
  if (d / scale < 0.35) {
    const [px, py] = v2s((h[4].x + h[8].x) / 2, (h[4].y + h[8].y) / 2);
    const w = win.offsetWidth, hh = win.offsetHeight;
    const cur = { x: win.offsetLeft + w / 2, y: win.offsetTop + hh / 2 };
    moveWin(cur.x + (px - cur.x) * 0.35 - w / 2, cur.y + (py - cur.y) * 0.35 - hh / 2);
    win.style.outline = '1px solid var(--line)';
  } else win.style.outline = '';
}

// ---------- scan window drag / pinch ----------
function moveWin(x, y, w, h) {
  const W = stage.clientWidth, H = stage.clientHeight;
  w = w ?? win.offsetWidth; h = h ?? win.offsetHeight;
  w = Math.max(120, Math.min(W - 10, w)); h = Math.max(120, Math.min(H - 10, h));
  x = Math.max(-w / 2, Math.min(W - w / 2, x)); y = Math.max(0, Math.min(H - h / 2, y));
  Object.assign(win.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px', transform: 'none' });
}
function initWindow() {
  const fix = () => { const r = win.getBoundingClientRect(), s = stage.getBoundingClientRect(); if (r.width) moveWin(r.left - s.left, r.top - s.top, r.width, r.height); };
  requestAnimationFrame(fix);
  const pts = new Map(); let start = null;
  win.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.hs')) return;
    win.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    start = snap(e.target === $('sk-rs') ? 'resize' : null);
  });
  function snap(kind) {
    const arr = [...pts.values()];
    const s = { x: win.offsetLeft, y: win.offsetTop, w: win.offsetWidth, h: win.offsetHeight, kind, p: arr.map((p) => ({ ...p })) };
    if (arr.length >= 2) { s.kind = 'pinch'; s.d = Math.hypot(arr[0].x - arr[1].x, arr[0].y - arr[1].y) || 1; s.dx = Math.abs(arr[0].x - arr[1].x) + 1; s.dy = Math.abs(arr[0].y - arr[1].y) + 1; }
    return s;
  }
  win.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId) || !start) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const arr = [...pts.values()];
    if (start.kind === 'pinch' && arr.length >= 2) {
      const d = Math.hypot(arr[0].x - arr[1].x, arr[0].y - arr[1].y), k = d / start.d;
      const w = start.w * k, h = start.h * k;
      moveWin(start.x + (start.w - w) / 2, start.y + (start.h - h) / 2, w, h);
    } else if (start.kind === 'resize') {
      const dx = arr[0].x - start.p[0].x, dy = arr[0].y - start.p[0].y;
      moveWin(start.x + dx, start.y, start.w - dx, start.h + dy);
    } else {
      moveWin(start.x + arr[0].x - start.p[0].x, start.y + arr[0].y - start.p[0].y);
    }
  });
  const up = (e) => { pts.delete(e.pointerId); start = pts.size ? snap(null) : null; };
  win.addEventListener('pointerup', up); win.addEventListener('pointercancel', up);
  win.addEventListener('wheel', (e) => { e.preventDefault(); const k = e.deltaY < 0 ? 1.06 : 0.94; const w = win.offsetWidth * k, h = win.offsetHeight * k; moveWin(win.offsetLeft + (win.offsetWidth - w) / 2, win.offsetTop + (win.offsetHeight - h) / 2, w, h); }, { passive: false });
}

// ---------- UI ----------
function initUI() {
  document.querySelectorAll('[data-style]').forEach((b) => b.addEventListener('click', () => setStyle(b.dataset.style)));
  $('sk-op').addEventListener('input', (e) => (S.opacity = parseFloat(e.target.value)));
  $('sk-labels').addEventListener('click', () => { S.labels = !S.labels; $('sk-labels').setAttribute('aria-pressed', String(S.labels)); stage.classList.toggle('nolabels', !S.labels); });
  $('sk-wintoggle').addEventListener('click', () => { S.winOn = !S.winOn; $('sk-wintoggle').setAttribute('aria-pressed', String(S.winOn)); win.classList.toggle('hidden', !S.winOn || S.mode !== 'ar'); });
  $('sk-hand').addEventListener('click', () => { if (S.mode !== 'ar') { status('hand', 'کنترل با دست به دوربین نیاز دارد', 'warn'); return; } toggleHand(!S.hand); });
  window.addEventListener('resize', resize);
  initWindow();
  window.addEventListener('modechange', (e) => {
    if (e.detail === 'skull') {
      S.active = true;
      if (!S.THREE) { boot(); return; }
      if (S.mode === 'ar') enterAR(); else if (S.mode === 'explore') startLoop();
    } else {
      S.active = false; stopLoop(); stopCamera(); status('cam', null); status('mode', null);
    }
  });
}

let booting = false;
const goScan = () => { const t = document.getElementById('tab-scan'); if (t) t.click(); };
async function boot() {
  if (booting || S.THREE) return;
  if (!window.hasWebGL) {
    status('three', 'WebGL در این مرورگر در دسترس نیست', 'bad');
    msg('نمایش سه‌بعدی پشتیبانی نمی‌شود', 'این مرورگر یا دستگاه WebGL را فعال ندارد، بنابراین جمجمهٔ سه‌بعدی نمایش داده نمی‌شود. حالت «اسکن محیط» همچنان کار می‌کند.', [['رفتن به اسکن محیط', goScan], ['تلاش دوباره', () => { window.hasWebGL = (function(){ try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } })(); boot(); }]]);
    return;
  }
  booting = true; msg(null);
  try { await initThree(); resize(); }
  catch (e) {
    console.warn(e); S.THREE = null; booting = false;
    status('three', 'بارگذاری موتور سه‌بعدی یا مدل ناموفق بود', 'bad');
    msg('بارگذاری ناموفق', 'موتور سه‌بعدی یا مدل جمجمه بارگذاری نشد. اتصال اینترنت را بررسی کنید.', [['تلاش دوباره', boot], ['رفتن به اسکن محیط', goScan]]);
    return;
  }
  booting = false;
  if (!S.active) { S.mode = 'ar'; return; }
  enterAR();
}
window.addEventListener('moderestart', (e) => {
  if (e.detail !== 'skull') return;
  if (!S.THREE) boot();
  else if (S.mode === 'explore') enterExplore();
  else enterAR();
});
initUI();
boot();
})();
