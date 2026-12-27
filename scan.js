// Mode 2 — Environment scanner (objects + text + CLIP guesses), all on-device
(function () {
const MP_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
const OD_MODEL = 'https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/int8/1/efficientdet_lite0.tflite';
const status = (k, t, c) => window.hudStatus && window.hudStatus(k, t, c);
const $ = (id) => document.getElementById(id);

const FA = { person: 'انسان', bicycle: 'دوچرخه', car: 'خودرو', motorcycle: 'موتورسیکلت', airplane: 'هواپیما', bus: 'اتوبوس', train: 'قطار', truck: 'کامیون', boat: 'قایق', 'traffic light': 'چراغ راهنمایی', 'fire hydrant': 'شیر آتش‌نشانی', 'stop sign': 'تابلوی ایست', 'parking meter': 'پارکومتر', bench: 'نیمکت', bird: 'پرنده', cat: 'گربه', dog: 'سگ', horse: 'اسب', sheep: 'گوسفند', cow: 'گاو', elephant: 'فیل', bear: 'خرس', zebra: 'گورخر', giraffe: 'زرافه', backpack: 'کوله‌پشتی', umbrella: 'چتر', handbag: 'کیف دستی', tie: 'کراوات', suitcase: 'چمدان', frisbee: 'فریزبی', skis: 'اسکی', snowboard: 'اسنوبرد', 'sports ball': 'توپ', kite: 'بادبادک', 'baseball bat': 'چوب بیسبال', 'baseball glove': 'دستکش بیسبال', skateboard: 'اسکیت‌برد', surfboard: 'تختهٔ موج‌سواری', 'tennis racket': 'راکت تنیس', bottle: 'بطری', 'wine glass': 'جام', cup: 'فنجان', fork: 'چنگال', knife: 'چاقو', spoon: 'قاشق', bowl: 'کاسه', banana: 'موز', apple: 'سیب', sandwich: 'ساندویچ', orange: 'پرتقال', broccoli: 'کلم بروکلی', carrot: 'هویج', 'hot dog': 'هات‌داگ', pizza: 'پیتزا', donut: 'دونات', cake: 'کیک', chair: 'صندلی', couch: 'مبل', 'potted plant': 'گلدان گیاه', bed: 'تخت', 'dining table': 'میز', toilet: 'توالت', tv: 'تلویزیون', laptop: 'لپ‌تاپ', mouse: 'ماوس', remote: 'کنترل', keyboard: 'صفحه‌کلید', 'cell phone': 'تلفن همراه', microwave: 'مایکروویو', oven: 'فر', toaster: 'توستر', sink: 'سینک', refrigerator: 'یخچال', book: 'کتاب', clock: 'ساعت', vase: 'گلدان', scissors: 'قیچی', 'teddy bear': 'عروسک خرسی', 'hair drier': 'سشوار', toothbrush: 'مسواک' };
const CANDIDATES = {
  car: ['Peugeot 206', 'Peugeot 405', 'Peugeot Pars', 'Peugeot 207', 'Iran Khodro Samand', 'Iran Khodro Dena', 'Saipa Pride', 'Saipa Tiba', 'Saipa Quick', 'Renault Tondar 90 (Logan)', 'Toyota Corolla', 'Toyota Camry', 'Toyota Land Cruiser', 'Hyundai Elantra', 'Hyundai Tucson', 'Hyundai Sonata', 'Kia Sportage', 'Kia Cerato', 'Nissan Patrol', 'Mercedes-Benz C-Class', 'Mercedes-Benz S-Class', 'BMW 3 Series', 'BMW X5', 'Honda Civic', 'Tesla Model 3', 'Volkswagen Golf', 'Chery Tiggo 7', 'MVM X22'],
  'cell phone': ['Apple iPhone 15 Pro', 'Apple iPhone 14', 'Apple iPhone 13', 'Apple iPhone 11', 'Samsung Galaxy S24 Ultra', 'Samsung Galaxy S23', 'Samsung Galaxy A54', 'Samsung Galaxy A14', 'Samsung Galaxy Z Flip', 'Xiaomi Redmi Note 12', 'Xiaomi Poco X5', 'Xiaomi 13', 'Google Pixel 8', 'Huawei P30', 'OnePlus 11', 'Nokia feature phone'],
  tv: ['Samsung TV', 'LG TV', 'Sony Bravia TV', 'Xiaomi Mi TV', 'TCL TV', 'Philips TV', 'Hisense TV', 'Snowa TV', 'X.Vision TV', 'old CRT television', 'computer monitor'],
  laptop: ['Apple MacBook Air', 'Apple MacBook Pro', 'Dell XPS', 'Dell Inspiron', 'Lenovo ThinkPad', 'Lenovo IdeaPad', 'HP Pavilion', 'HP EliteBook', 'Asus ZenBook', 'Asus ROG gaming laptop', 'Acer Aspire', 'Microsoft Surface Laptop', 'MSI gaming laptop'],
};
const BRANDS = ['peugeot', 'samand', 'saipa', 'pride', 'tiba', 'renault', 'toyota', 'hyundai', 'kia', 'nissan', 'mercedes', 'benz', 'bmw', 'honda', 'tesla', 'volkswagen', 'chery', 'mvm', 'apple', 'iphone', 'samsung', 'galaxy', 'xiaomi', 'redmi', 'poco', 'pixel', 'google', 'huawei', 'oneplus', 'nokia', 'lg', 'sony', 'bravia', 'tcl', 'philips', 'hisense', 'snowa', 'macbook', 'dell', 'lenovo', 'thinkpad', 'hp', 'asus', 'rog', 'acer', 'surface', 'msi', 'پژو', 'سمند', 'سایپا', 'سامسونگ', 'شیائومی', 'اپل', 'تویوتا', 'هیوندای', 'کیا', 'ال‌جی', 'سونی', 'اسنوا'];

const S = {
  active: false, started: false, stream: null, facing: 'environment', source: 'camera', // camera | image | video
  det: null, detKind: null, coco: null, ocr: null, ocrOn: true, ocrBusy: false, lastOcr: 0, ocrText: '',
  tracks: [], textTracks: [], nextId: 1, focus: null, sel: null, raf: 0, detTimer: 0, detBusy: false,
  clip: null, clipState: 'idle', clipBusy: false, lastClip: 0, clipTarget: null,
};
const stage = $('sc-stage'), video = $('sc-video'), img = $('sc-img'), layer = $('sc-markers');
const dcan = document.createElement('canvas'), dctx = dcan.getContext('2d', { willReadFrequently: true });
const ocan = document.createElement('canvas'), octx = ocan.getContext('2d', { willReadFrequently: true });

function msg(title, text, actions = []) {
  const box = $('sc-msg');
  if (!title) { box.classList.add('hidden'); return; }
  $('sc-msg-t').textContent = title; $('sc-msg-p').textContent = text;
  const a = $('sc-msg-a'); a.innerHTML = '';
  actions.forEach(([l, fn]) => { const b = document.createElement('button'); b.className = 'btn primary'; b.textContent = l; b.onclick = fn; a.appendChild(b); });
  box.classList.remove('hidden');
}
function toast(t) { const el = $('sc-toast'); el.textContent = t; el.style.display = 'block'; clearTimeout(el._t); el._t = setTimeout(() => (el.style.display = 'none'), 1800); }

// ---------- source ----------
function srcEl() { return S.source === 'image' ? img : video; }
function srcSize() { const e = srcEl(); return S.source === 'image' ? [e.naturalWidth, e.naturalHeight] : [e.videoWidth, e.videoHeight]; }
function srcReady() { const [w, h] = srcSize(); return w > 0 && h > 0 && (S.source === 'image' ? img.complete : video.readyState >= 2); }
// normalized source -> stage px
function n2s(x, y) {
  const W = stage.clientWidth, H = stage.clientHeight, [vw, vh] = srcSize();
  const sc = S.source === 'camera' ? Math.max(W / vw, H / vh) : Math.min(W / vw, H / vh);
  const dw = vw * sc, dh = vh * sc;
  return [x * dw + (W - dw) / 2, y * dh + (H - dh) / 2, dw, dh];
}

async function startCamera() {
  stopCamera();
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw Object.assign(new Error('nocam'), { name: 'NotFoundError' });
  status('sccam', 'روشن کردن دوربین…', 'load');
  const st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: S.facing }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
  if (!S.active) { st.getTracks().forEach((t) => t.stop()); return; }
  S.stream = st; S.source = 'camera';
  video.removeAttribute('src'); video.srcObject = st; video.loop = false;
  video.style.objectFit = 'cover'; video.classList.toggle('mirror', S.facing === 'user');
  video.classList.remove('hidden'); img.classList.add('hidden');
  await video.play().catch(() => {});
  status('sccam', 'دوربین فعال', 'ok'); msg(null); resetTracks();
}
function stopCamera() { if (S.stream) S.stream.getTracks().forEach((t) => t.stop()); S.stream = null; if (video.srcObject) video.srcObject = null; }
async function tryCamera() {
  try { await startCamera(); }
  catch (e) {
    stopCamera();
    const denied = e && (e.name === 'NotAllowedError' || e.name === 'SecurityError');
    status('sccam', denied ? 'دسترسی دوربین رد شد' : 'دوربین در دسترس نیست', 'warn');
    msg(denied ? 'دسترسی به دوربین داده نشد' : 'دوربینی پیدا نشد', 'می‌توانید یک تصویر یا ویدیو از دستگاه خود بارگذاری کنید تا همان‌جا اسکن شود.', [['بارگذاری تصویر/ویدیو', () => $('sc-file').click()], ['تلاش دوباره', tryCamera]]);
  }
}
function loadFile(f) {
  if (!f) return;
  stopCamera(); msg(null); resetTracks();
  const url = URL.createObjectURL(f);
  video.classList.remove('mirror');
  if (f.type.startsWith('video')) {
    S.source = 'video'; img.classList.add('hidden'); video.classList.remove('hidden');
    video.srcObject = null; video.src = url; video.loop = true; video.style.objectFit = 'contain';
    video.play().catch(() => {});
  } else {
    S.source = 'image'; video.classList.add('hidden'); img.classList.remove('hidden'); img.src = url;
    S.lastOcr = 0;
  }
  status('sccam', S.source === 'image' ? 'تصویر بارگذاری شد' : 'ویدیو بارگذاری شد', 'ok');
}

// ---------- detector ----------
async function initDetector() {
  status('det', 'بارگذاری مدل تشخیص اشیاء…', 'load');
  try {
    const mp = await window.loadCJS(`${MP_URL}/vision_bundle.cjs`);
    const vision = await mp.FilesetResolver.forVisionTasks(`${MP_URL}/wasm`);
    const make = (delegate) => mp.ObjectDetector.createFromOptions(vision, { baseOptions: { modelAssetPath: OD_MODEL, delegate }, runningMode: 'IMAGE', scoreThreshold: 0.35, maxResults: 12 });
    if (window.hasWebGL) { try { S.det = await make('GPU'); } catch (e) { S.det = await make('CPU'); } } else S.det = await make('CPU');
    S.detKind = 'mp'; status('det', 'تشخیص اشیاء آماده است', 'ok'); return;
  } catch (e) { console.warn('MediaPipe OD failed', e); status('det', 'مدل اصلی بارگذاری نشد؛ مدل جایگزین…', 'warn'); }
  try {
    await window.loadScript('https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.20.0/dist/tf.min.js');
    await window.loadScript('https://cdn.jsdelivr.net/npm/@tensorflow-models/coco-ssd@2.2.3/dist/coco-ssd.min.js');
    S.coco = await window.cocoSsd.load({ base: 'lite_mobilenet_v2' });
    S.detKind = 'coco'; status('det', 'تشخیص اشیاء (COCO-SSD) آماده است', 'ok');
  } catch (e) { console.warn(e); status('det', 'تشخیص اشیاء در دسترس نیست', 'bad'); }
}

async function detect() {
  const [vw, vh] = srcSize(); const k = Math.min(1, 320 / Math.max(vw, vh));
  dcan.width = Math.round(vw * k); dcan.height = Math.round(vh * k);
  dctx.drawImage(srcEl(), 0, 0, dcan.width, dcan.height);
  const out = [];
  if (S.detKind === 'mp') {
    const r = S.det.detect(dcan);
    for (const d of r.detections || []) {
      const c = d.categories[0], b = d.boundingBox;
      out.push({ cls: c.categoryName, score: c.score, x: b.originX / dcan.width, y: b.originY / dcan.height, w: b.width / dcan.width, h: b.height / dcan.height });
    }
  } else if (S.detKind === 'coco') {
    const r = await S.coco.detect(dcan, 12, 0.35);
    for (const d of r) out.push({ cls: d.class, score: d.score, x: d.bbox[0] / dcan.width, y: d.bbox[1] / dcan.height, w: d.bbox[2] / dcan.width, h: d.bbox[3] / dcan.height });
  }
  return out;
}
const iou = (a, b) => { const x1 = Math.max(a.x, b.x), y1 = Math.max(a.y, b.y), x2 = Math.min(a.x + a.w, b.x + b.w), y2 = Math.min(a.y + a.h, b.y + b.h); const i = Math.max(0, x2 - x1) * Math.max(0, y2 - y1); return i / (a.w * a.h + b.w * b.h - i || 1); };

function updateTracks(dets) {
  const used = new Set();
  for (const t of S.tracks) {
    let best = null, bi = 0.25;
    dets.forEach((d, i) => { if (used.has(i) || d.cls !== t.cls) return; const v = iou(t, d); if (v > bi) { bi = v; best = i; } });
    if (best !== null) {
      const d = dets[best]; used.add(best); const a = 0.45;
      t.x += (d.x - t.x) * a; t.y += (d.y - t.y) * a; t.w += (d.w - t.w) * a; t.h += (d.h - t.h) * a;
      t.score = t.score * 0.6 + d.score * 0.4; t.miss = 0; t.hits++;
    } else t.miss++;
  }
  dets.forEach((d, i) => { if (!used.has(i)) S.tracks.push({ ...d, id: 'o' + S.nextId++, kind: 'obj', miss: 0, hits: 1, guess: null }); });
  S.tracks = S.tracks.filter((t) => { const keep = t.miss < 6; if (!keep) dropTrack(t); return keep; });
}
function dropTrack(t) { if (t.el) t.el.remove(); if (S.sel === t) clearSel(); if (S.focus === t) S.focus = null; }
function resetTracks() { [...S.tracks, ...S.textTracks].forEach((t) => t.el && t.el.remove()); S.tracks = []; S.textTracks = []; S.sel = null; S.focus = null; S.ocrText = ''; renderPanel(); }

async function detLoop() {
  if (!S.active) return;
  S.detTimer = setTimeout(detLoop, S.source === 'image' ? 600 : 200);
  if (S.detBusy || !srcReady() || document.hidden) return;
  S.detBusy = true;
  try {
    if (S.detKind) updateTracks(await detect());
    maybeOCR(); maybeClip();
  } catch (e) { console.warn(e); }
  S.detBusy = false;
}

// ---------- OCR ----------
async function initOCR() {
  status('ocr', 'بارگذاری خواندن متن (فارسی/انگلیسی)…', 'load');
  try {
    await window.loadScript('https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js');
    const T = window.Tesseract;
    S.ocr = await T.createWorker('fas+eng', 1, { logger: () => {} });
    status('ocr', 'خواندن متن آماده است', 'ok');
  } catch (e) { console.warn(e); S.ocr = null; status('ocr', 'خواندن متن در دسترس نیست', 'bad'); }
}
function classify(t) {
  const digits = (t.match(/[0-9۰-۹٠-٩]/g) || []).length, letters = t.replace(/\s/g, '').length || 1;
  if (/(خیابان|کوچه|پلاک|بلوار|میدان|بزرگراه|طبقه|واحد|کد\s?پستی|بن‌بست|خ\.|\bstreet\b|\bst\.|\bave|\broad\b|\bblvd|\bno\.)/i.test(t)) return 'آدرس';
  if (digits / letters > 0.5) return 'عدد';
  return 'متن';
}
async function maybeOCR() {
  if (!S.ocrOn || !S.ocr || S.ocrBusy) return;
  const now = performance.now();
  if (now - S.lastOcr < 2500 || (S.source === 'image' && S.lastOcr && S.ocrDoneFor === img.src)) return;
  S.ocrBusy = true; S.lastOcr = now;
  try {
    const [vw, vh] = srcSize(); const k = Math.min(1, 1280 / Math.max(vw, vh));
    ocan.width = Math.round(vw * k); ocan.height = Math.round(vh * k);
    octx.drawImage(srcEl(), 0, 0, ocan.width, ocan.height);
    const { data } = await S.ocr.recognize(ocan);
    if (S.source === 'image') S.ocrDoneFor = img.src;
    const lines = (data.lines || []).map((l) => ({ text: l.text.trim(), conf: l.confidence, b: l.bbox }))
      .filter((l) => l.conf > 55 && l.text.replace(/[^\p{L}\p{N}]/gu, '').length >= 2);
    S.ocrText = lines.map((l) => l.text).join(' ');
    const fresh = lines.map((l) => ({ kind: 'text', cls: classify(l.text), text: l.text, score: l.conf / 100, x: l.b.x0 / ocan.width, y: l.b.y0 / ocan.height, w: (l.b.x1 - l.b.x0) / ocan.width, h: (l.b.y1 - l.b.y0) / ocan.height }));
    const keep = [];
    for (const f of fresh) {
      const old = S.textTracks.find((t) => !keep.includes(t) && iou(t, f) > 0.3);
      if (old) { Object.assign(old, { cls: f.cls, text: f.text, score: f.score, x: f.x, y: f.y, w: f.w, h: f.h }); keep.push(old); }
      else keep.push({ ...f, id: 't' + S.nextId++ });
    }
    S.textTracks.forEach((t) => { if (!keep.includes(t)) dropTrack(t); });
    S.textTracks = keep;
    if (S.sel && S.sel.kind === 'text') renderPanel();
  } catch (e) { console.warn(e); }
  S.ocrBusy = false;
}

// ---------- CLIP ----------
async function initClip() {
  if (S.clipState !== 'idle') return;
  S.clipState = 'loading'; renderPanel();
  status('clip', 'بارگذاری مدل شناسایی…', 'load');
  try {
    const tf = await window.loadCJS('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.0.2/dist/transformers.min.cjs');
    tf.env.allowLocalModels = false; tf.env.useBrowserCache = false;
    const files = {};
    S.clip = await tf.pipeline('zero-shot-image-classification', 'Xenova/clip-vit-base-patch32', {
      dtype: 'q8',
      progress_callback: (p) => {
        if (p.status === 'progress' && p.file) { files[p.file] = p.progress || 0; }
        const v = Object.values(files); S.clipProgress = v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0;
        const bar = document.querySelector('#sc-pb .progress div'); if (bar) bar.style.width = S.clipProgress + '%';
      },
    });
    S.clipState = 'ready'; status('clip', 'مدل شناسایی آماده است', 'ok');
  } catch (e) { console.warn(e); S.clipState = 'failed'; status('clip', 'مدل شناسایی بارگذاری نشد', 'bad'); }
  renderPanel();
}
function clipTarget() { const t = S.sel || S.focus; return t && t.kind === 'obj' && CANDIDATES[t.cls] ? t : null; }
async function maybeClip() {
  const t = clipTarget();
  if (!t) return;
  if (S.clipState === 'idle') { initClip(); return; }
  if (S.clipState !== 'ready' || S.clipBusy) return;
  const now = performance.now();
  if (t.lastClip && now - t.lastClip < 2500) return;
  S.clipBusy = true; t.lastClip = now; t.clipRunning = true; renderPanel();
  try {
    const [vw, vh] = srcSize(); const pad = 0.06;
    const x = Math.max(0, (t.x - t.w * pad) * vw), y = Math.max(0, (t.y - t.h * pad) * vh);
    const w = Math.min(vw - x, t.w * (1 + 2 * pad) * vw), h = Math.min(vh - y, t.h * (1 + 2 * pad) * vh);
    const c = document.createElement('canvas'), k = Math.min(1, 336 / Math.max(w, h));
    c.width = Math.max(8, Math.round(w * k)); c.height = Math.max(8, Math.round(h * k));
    c.getContext('2d').drawImage(srcEl(), x, y, w, h, 0, 0, c.width, c.height);
    const labels = CANDIDATES[t.cls];
    let res = await S.clip(c.toDataURL('image/jpeg', 0.9), labels, { hypothesis_template: 'a photo of a {}.' });
    // OCR brand boost
    const txt = (S.ocrText || '').toLowerCase();
    const found = BRANDS.filter((b) => txt.includes(b));
    if (found.length) {
      res = res.map((r) => ({ ...r, score: r.score * (found.some((b) => r.label.toLowerCase().includes(b)) ? 1.8 : 1) }));
      const sum = res.reduce((a, r) => a + r.score, 0) || 1; res.forEach((r) => (r.score /= sum));
    }
    res.sort((a, b) => b.score - a.score);
    t.guess = res.slice(0, 3); t.brandHit = found.length > 0;
  } catch (e) { console.warn(e); t.guessErr = true; }
  t.clipRunning = false; S.clipBusy = false; renderPanel();
}

// ---------- rendering ----------
function ensureEl(t) {
  if (t.el) return t.el;
  const el = document.createElement('div'); el.className = 'marker ' + (t.kind === 'text' ? 'text' : 'obj');
  const brk = document.createElement('div'); brk.className = 'brk'; for (let i = 0; i < 4; i++) brk.appendChild(document.createElement('i'));
  const lbl = document.createElement('div'); lbl.className = 'lbl';
  el.append(brk, lbl);
  el.addEventListener('click', (e) => { e.stopPropagation(); select(t); });
  layer.appendChild(el); t.el = el; t.lblEl = lbl; return el;
}
function setChips(t) {
  const parts = [];
  if (t.kind === 'text') parts.push([t.cls, '']);
  else {
    parts.push([(FA[t.cls] || t.cls) + ' ' + Math.round(t.score * 100) + '٪', '']);
    if (t.clipRunning && !t.guess) parts.push(['در حال شناسایی…', 'guess shimmer']);
    else if (t.guess) parts.push([t.guess[0].label + ' ' + Math.round(t.guess[0].score * 100) + '٪', 'guess']);
  }
  const key = parts.map((p) => p.join('|')).join('/');
  if (t._key === key) return; t._key = key;
  t.lblEl.innerHTML = '';
  for (const [txt, cls] of parts) { const s = document.createElement('span'); s.textContent = txt; if (cls) s.className = cls; t.lblEl.appendChild(s); }
}
function draw() {
  S.raf = requestAnimationFrame(draw);
  if (!S.active || !srcReady()) return;
  const W = stage.clientWidth, H = stage.clientHeight, cx = W / 2, cy = H / 2;
  const mirror = S.source === 'camera' && S.facing === 'user';
  let focus = null, fa = Infinity;
  const all = [...S.tracks.filter((t) => t.hits >= 2 || S.source === 'image'), ...S.textTracks];
  for (const t of all) {
    let [x1, y1] = n2s(t.x, t.y), [x2, y2] = n2s(t.x + t.w, t.y + t.h);
    if (mirror) [x1, x2] = [W - x2, W - x1];
    const el = ensureEl(t);
    el.style.display = '';
    Object.assign(el.style, { left: x1 + 'px', top: y1 + 'px', width: Math.max(8, x2 - x1) + 'px', height: Math.max(8, y2 - y1) + 'px' });
    if (cx >= x1 && cx <= x2 && cy >= y1 && cy <= y2) { const a = (x2 - x1) * (y2 - y1); if (a < fa) { fa = a; focus = t; } }
    setChips(t);
    el.classList.toggle('sel', S.sel === t);
  }
  S.tracks.forEach((t) => { if (t.el && t.hits < 2 && S.source !== 'image') t.el.style.display = 'none'; });
  if (focus !== S.focus) { if (S.focus && S.focus.el) S.focus.el.classList.remove('focus'); S.focus = focus; if (focus) focus.el.classList.add('focus'); if (!S.sel) renderPanel(); }
  $('sc-readout').textContent = `OBJ: ${S.tracks.length}\nTXT: ${S.textTracks.length}\nSRC: ${S.source.toUpperCase()}`;
}

function select(t) { S.sel = t; if (t.kind === 'obj') t.lastClip = 0; renderPanel(); maybeClip(); }
function clearSel() { S.sel = null; renderPanel(); }

function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function renderPanel() {
  const t = S.sel || S.focus, pt = $('sc-pt'), pb = $('sc-pb');
  pb.innerHTML = '';
  if (!t) {
    pt.textContent = 'مرکز صفحه را روی یک شیء نگه دارید';
    pb.appendChild(el('p', 'note', 'اشیاء و متن‌ها با علامت گوشه‌ای مشخص می‌شوند. برای انتخاب، روی یکی بزنید.'));
    return;
  }
  pt.textContent = '';
  pt.append(t.kind === 'text' ? 'متن · ' + t.cls + ' ' : (FA[t.cls] || t.cls) + ' ');
  pt.appendChild(el('small', '', (t.kind === 'text' ? '' : t.cls + ' · ') + Math.round(t.score * 100) + '%'));
  if (S.sel !== t) pt.appendChild(el('small', '', '· در کانون'));
  let query = '';
  if (t.kind === 'text') {
    const line = el('div', 'ocrline'); line.append(el('em', '', t.cls), el('span', '', t.text)); pb.appendChild(line);
    query = t.text;
  } else {
    query = FA[t.cls] || t.cls;
    if (CANDIDATES[t.cls]) {
      if (S.clipState === 'loading') {
        pb.appendChild(el('p', 'note', 'بارگذاری مدل شناسایی…'));
        const pr = el('div', 'progress'); const f = el('div'); f.style.width = (S.clipProgress || 0) + '%'; pr.appendChild(f); pb.appendChild(pr);
      } else if (S.clipState === 'failed') {
        pb.appendChild(el('p', 'note', 'مدل شناسایی دقیق بارگذاری نشد؛ فقط نوع کلی شیء نمایش داده می‌شود. می‌توانید از جستجوی تصویری زیر کمک بگیرید.'));
      } else if (t.guess) {
        pb.appendChild(el('p', 'note', 'نزدیک‌ترین حدس‌ها (قطعی نیست)' + (t.brandHit ? ' · با کمک متن خوانده‌شده' : '')));
        const bars = el('div', 'bars');
        for (const g of t.guess) {
          const row = el('div', 'barrow'); row.append(el('span', 'mono', g.label), el('span', 'mono', Math.round(g.score * 100) + '%'));
          const tr = el('div', 'track'), f = el('div', 'fill'); f.style.width = Math.round(g.score * 100) + '%'; tr.appendChild(f); row.appendChild(tr); bars.appendChild(row);
        }
        pb.appendChild(bars);
        if (t.clipRunning) pb.appendChild(el('p', 'note shimmer', 'در حال شناسایی…'));
        query = t.guess[0].label;
      } else {
        pb.appendChild(el('p', 'note shimmer', 'در حال شناسایی…'));
      }
    } else {
      pb.appendChild(el('p', 'note', 'برای خودرو، تلفن همراه، تلویزیون و لپ‌تاپ، مدل دقیق‌تر هم حدس زده می‌شود.'));
    }
  }
  const acts = el('div', 'actions');
  const copy = el('button', 'btn', 'کپی متن');
  copy.onclick = async () => { try { await navigator.clipboard.writeText(query); toast('کپی شد'); } catch (e) { fallbackCopy(query); } };
  const search = el('button', 'btn', 'جستجوی وب');
  search.onclick = () => window.open('https://www.google.com/search?q=' + encodeURIComponent(query), '_blank', 'noopener');
  acts.append(copy, search);
  if (S.sel) { const clr = el('button', 'btn', 'پاک کردن انتخاب'); clr.onclick = clearSel; acts.appendChild(clr); }
  else { const pick = el('button', 'btn primary', 'انتخاب'); pick.onclick = () => select(t); acts.appendChild(pick); }
  const lens = el('a', 'link', 'Google Lens'); lens.href = 'https://lens.google.com/'; lens.target = '_blank'; lens.rel = 'noopener';
  const yan = el('a', 'link', 'Yandex'); yan.href = 'https://yandex.com/images/'; yan.target = '_blank'; yan.rel = 'noopener';
  acts.append(lens, yan);
  pb.appendChild(acts);
}
function fallbackCopy(t) {
  try { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); toast(ok ? 'کپی شد' : 'کپی ممکن نشد'); } catch (e) { toast('کپی ممکن نشد'); }
}

// ---------- lifecycle ----------
async function start() {
  S.active = true;
  if (S.source === 'camera') await tryCamera();
  else if (S.source === 'video') video.play().catch(() => {});
  if (!S.started) {
    S.started = true;
    initDetector();
    initOCR();
  }
  cancelAnimationFrame(S.raf); S.raf = requestAnimationFrame(draw);
  clearTimeout(S.detTimer); detLoop();
}
function stop() {
  S.active = false;
  cancelAnimationFrame(S.raf); clearTimeout(S.detTimer);
  stopCamera(); if (S.source === 'video') video.pause();
  status('sccam', null);
  if (S.source === 'camera') resetTracks();
}

$('sc-flip').addEventListener('click', () => { S.facing = S.facing === 'environment' ? 'user' : 'environment'; tryCamera(); });
$('sc-upload').addEventListener('click', () => $('sc-file').click());
$('sc-camera').addEventListener('click', () => { if (S.source !== 'camera' || !S.stream) { video.removeAttribute('src'); video.load(); tryCamera(); } });
$('sc-file').addEventListener('change', (e) => { loadFile(e.target.files && e.target.files[0]); e.target.value = ''; });
$('sc-ocr').addEventListener('click', () => { S.ocrOn = !S.ocrOn; $('sc-ocr').setAttribute('aria-pressed', String(S.ocrOn)); if (!S.ocrOn) { S.textTracks.forEach(dropTrack); S.textTracks = []; } else S.lastOcr = 0; });
img.addEventListener('load', () => { S.lastOcr = 0; S.ocrDoneFor = null; });
window.addEventListener('modechange', (e) => { try { e.detail === 'scan' ? start() : stop(); } catch (err) { console.warn(err); } });
window.addEventListener('moderestart', (e) => { if (e.detail === 'scan') { try { stop(); start(); } catch (err) { console.warn(err); } } });
if (window.currentMode === 'scan') start();
})();
