const $ = id => document.getElementById(id);
const pad3 = n => String(n).padStart(3, '0');
const clean = s => s.toUpperCase().replace(/[^A-ZÅÄÖ0-9]/g, '');
const pretty = s => /^[A-Z]{3}\d\d[A-Z\d]$/.test(s) ? s.slice(0, 3) + ' ' + s.slice(3) : s;
const when = t => new Date(t).toLocaleString('sv-SE', { dateStyle: 'medium', timeStyle: 'short' });
// Bara vanliga skyltar med tre siffror räknas i spelet, inte ABC 12A eller personliga skyltar.
const numberOf = plate => /^[A-Z]{3}\d{3}$/.test(plate) ? Number(plate.slice(3)) : null;

/* ---------- Lagring på telefonen ---------- */
const dbReady = new Promise((resolve, reject) => {
  const req = indexedDB.open('zero-to-a-thousand', 1);
  req.onupgradeneeded = () => req.result.createObjectStore('plates', { keyPath: 'id' });
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});
async function store(access, work) {
  const db = await dbReady;
  return new Promise((resolve, reject) => {
    const tx = db.transaction('plates', access), req = work(tx.objectStore('plates'));
    tx.oncomplete = () => resolve(req && req.result);
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}

/* ---------- Spelregler, räknas alltid fram ur boken ---------- */
let plates = [];
function progress(list) {
  const order = [], any = new Map();
  for (const p of [...list].sort((a, b) => a.time - b.time)) {
    const n = numberOf(p.plate);
    if (n === null) continue;
    if (!any.has(n)) any.set(n, p);
    if (n === order.length) order.push(p);
  }
  return { order, any };
}

/* ---------- Vyer ---------- */
const remember = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const recall = k => { try { return localStorage.getItem(k); } catch { return null; } };
let tab = 'play', mode = recall('mode') === 'any' ? 'any' : 'order', hundred = 0;

function row(p) {
  const li = document.createElement('li'), b = document.createElement('button');
  const pic = document.createElement(p.photo ? 'img' : 'span');
  if (p.photo) { pic.loading = 'lazy'; pic.alt = ''; pic.src = p.photo; } else pic.className = 'noimg';
  const text = document.createElement('span'), s = document.createElement('strong'), d = document.createElement('small');
  s.textContent = pretty(p.plate); d.textContent = when(p.time);
  text.append(s, d); b.append(pic, text); b.type = 'button';
  b.onclick = () => openReview(p);
  li.append(b);
  return li;
}
function fill(ul, list, empty) {
  ul.replaceChildren(...list.map(row));
  if (!list.length) { const li = document.createElement('li'); li.className = 'empty'; li.textContent = empty; ul.append(li); }
}
function drawBook() {
  const q = clean($('search').value), list = [...plates].sort((a, b) => b.time - a.time);
  $('book-count').textContent = plates.length === 1 ? '1 skylt' : plates.length + ' skyltar';
  fill($('book-list'), list.filter(p => p.plate.includes(q)), q ? 'Inga skyltar matchar sökningen.' : 'Boken är tom. Tryck på Fota skylt för att börja.');
}
function draw() {
  for (const t of ['play', 'book']) {
    $(t).hidden = tab !== t;
    if (tab === t) $('tab-' + t).setAttribute('aria-current', 'page'); else $('tab-' + t).removeAttribute('aria-current');
  }
  if (tab === 'book') return drawBook();
  const { order, any } = progress(plates), done = order.length === 1000;
  for (const m of ['order', 'any']) { $(m).hidden = mode !== m; $('mode-' + m).setAttribute('aria-pressed', mode === m); }
  $('order-label').textContent = done ? 'Klart! Du har hittat alla från 000 till 999.' : 'Leta efter en skylt med';
  $('next').textContent = done ? '999' : pad3(order.length);
  $('order-bar').style.width = order.length / 10 + '%';
  $('order-count').textContent = order.length + ' av 1000 hittade i ordning';
  fill($('order-list'), order.slice(-10).reverse(), 'Inget än. Första skylten ska sluta på 000.');
  $('any-count').textContent = any.size;
  $('any-bar').style.width = any.size / 10 + '%';
  $('hundreds').replaceChildren(...Array.from({ length: 10 }, (_, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = i + '00'; b.setAttribute('aria-pressed', i === hundred);
    b.onclick = () => { hundred = i; draw(); };
    return b;
  }));
  $('grid').replaceChildren(...Array.from({ length: 100 }, (_, i) => {
    const n = hundred * 100 + i, p = any.get(n), el = document.createElement(p ? 'button' : 'span');
    el.textContent = pad3(n);
    if (p) { el.type = 'button'; el.setAttribute('aria-label', pad3(n) + ', hittad'); el.onclick = () => openReview(p); }
    return el;
  }));
}
let toastTimer;
function toast(text) {
  $('toast').textContent = text; $('toast').classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('on'), 4000);
}

/* ---------- Kamera och vald bild ---------- */
let stream, image = null, view = { x: 0, y: 0, zoom: 1 }, session = 0;
async function startCamera() {
  const mine = session;
  $('camera-msg').textContent = 'Startar kameran …';
  try {
    const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } } });
    if (mine !== session) return s.getTracks().forEach(t => t.stop());
    stream = s; $('video').srcObject = s;
    $('video').play().catch(() => {});
    $('camera-msg').textContent = 'Håll skylten i rutan och tryck på Läs av.';
  } catch {
    if (mine === session) $('camera-msg').textContent = 'Kameran gick inte att öppna. Tryck på Välj bild, där kan du också ta ett foto.';
  }
}
function stopCamera() {
  if (stream) stream.getTracks().forEach(t => t.stop());
  stream = null; $('video').srcObject = null;
}
function openCamera() {
  session++; image = null; busy(false);
  $('picture').hidden = true; $('video').hidden = false; $('camera').hidden = false;
  PlateReader.warmUp().catch(() => {});
  startCamera();
}
function closeCamera() { session++; stopCamera(); image = null; $('camera').hidden = true; }
function busy(on) { $('snap').disabled = on; $('snap').textContent = on ? 'Läser …' : 'Läs av'; }

// Hur källan (video eller vald bild) ligger på skärmen. x och y är källans övre vänstra hörn i skärmpixlar.
function layout() {
  const src = image || $('video'), sw = image ? image.width : src.videoWidth, sh = image ? image.height : src.videoHeight;
  const W = $('stage').clientWidth, H = $('stage').clientHeight;
  const scale = Math.max(W / sw, H / sh) * (image ? view.zoom : 1);
  return { src, W, H, scale, w: sw * scale, h: sh * scale, x: (W - sw * scale) / 2 + (image ? view.x : 0), y: (H - sh * scale) / 2 + (image ? view.y : 0) };
}
// Klipper ut en ruta av skärmen, i så hög upplösning som källan ger.
function cut(x, y, w, h) {
  const r = layout(), f = Math.min(1600, w / r.scale) / w, c = document.createElement('canvas');
  c.width = Math.round(w * f); c.height = Math.round(h * f);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#888'; ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(r.src, (r.x - x) * f, (r.y - y) * f, r.w * f, r.h * f);
  return c;
}
function drawPicture() {
  const c = $('picture'), dpr = Math.min(devicePixelRatio || 1, 2), r = layout();
  c.width = r.W * dpr; c.height = r.H * dpr;
  c.getContext('2d').drawImage(image, r.x * dpr, r.y * dpr, r.w * dpr, r.h * dpr);
}
function thumb(src) {
  const k = Math.min(1, 720 / Math.max(src.width, src.height)), c = document.createElement('canvas');
  c.width = Math.round(src.width * k); c.height = Math.round(src.height * k);
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.75);
}
async function snap() {
  if (!image && !$('video').videoWidth) { $('camera-msg').textContent = 'Kameran är inte igång. Tryck på Välj bild i stället.'; return; }
  const f = $('frame').getBoundingClientRect(), s = $('stage').getBoundingClientRect(), m = f.height * 0.15;
  const close = cut(f.left - s.left - m, f.top - s.top - m, f.width + 2 * m, f.height + 2 * m);
  const wide = cut(0, 0, s.width, s.height);
  await readAndReview(close, wide, thumb(wide));
}
async function readAndReview(close, wide, photo) {
  const mine = session;
  busy(true); $('camera-msg').textContent = 'Läser av skylten …';
  await new Promise(r => setTimeout(r, 30));
  let text = '', failed = false;
  try { text = await PlateReader.read(close, wide); } catch (e) { console.error(e); failed = true; }
  if (mine !== session) return;
  busy(false);
  if (!text && !close && !failed) { $('camera-msg').textContent = 'Hittade ingen skylt. Flytta och zooma bilden så att skylten fyller rutan.'; return; }
  closeCamera();
  openReview({ plate: text, photo }, failed ? 'Avläsningen gick inte att starta. Skriv in numret.' : text ? '' : 'Numret gick inte att läsa. Skriv in det, eller avbryt och ta en ny bild.');
}
$('file').onchange = async e => {
  const file = e.target.files[0]; e.target.value = '';
  if (!file) return;
  const mine = ++session; stopCamera();
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    if (mine !== session) return;
    const k = Math.min(1, 2400 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    image = c; view = { x: 0, y: 0, zoom: 1 };
    $('video').hidden = true; $('picture').hidden = false; drawPicture();
    await readAndReview(null, c, thumb(c));
  } catch {
    if (mine === session) { busy(false); $('camera-msg').textContent = 'Bilden gick inte att öppna.'; }
  } finally { URL.revokeObjectURL(url); }
};

// Flytta med ett finger, zooma med två (eller mushjulet).
const fingers = new Map();
function zoomTo(z) {
  const old = view.zoom; view.zoom = Math.min(12, Math.max(0.5, z));
  view.x *= view.zoom / old; view.y *= view.zoom / old;
}
const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
$('stage').onpointerdown = e => { fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); $('stage').setPointerCapture(e.pointerId); };
$('stage').onpointermove = e => {
  const f = fingers.get(e.pointerId);
  if (!f || !image) return;
  const before = fingers.size === 2 ? spread() : 0;
  view.x += (e.clientX - f.x) / fingers.size; view.y += (e.clientY - f.y) / fingers.size;
  f.x = e.clientX; f.y = e.clientY;
  if (before) zoomTo(view.zoom * spread() / before);
  drawPicture();
};
$('stage').onpointerup = $('stage').onpointercancel = e => fingers.delete(e.pointerId);
$('stage').addEventListener('wheel', e => { if (image) { e.preventDefault(); zoomTo(view.zoom * Math.exp(-e.deltaY / 400)); drawPicture(); } }, { passive: false });
addEventListener('resize', () => { if (image) drawPicture(); });

/* ---------- Kontrollera, spara, ändra, ta bort ---------- */
let current = null, note = '', armed = false;
function openReview(entry, message = '') {
  current = entry; note = message; armed = false;
  $('review-photo').hidden = !entry.photo;
  if (entry.photo) $('review-photo').src = entry.photo; else $('review-photo').removeAttribute('src');
  $('number').value = pretty(entry.plate);
  $('review-date').textContent = entry.id ? 'Sparad ' + when(entry.time) : '';
  $('save').textContent = entry.id ? 'Spara ändring' : 'Spara i boken';
  $('delete').hidden = !entry.id; $('delete').textContent = 'Ta bort ur boken';
  $('review').hidden = false;
  judge();
}
function verdict(plate) {
  if (!plate) return note || 'Skriv in numret.';
  if (plate.length < 2 || plate.length > 7) return 'En skylt har mellan 2 och 7 tecken.';
  const n = numberOf(plate), { order, any } = progress(plates), parts = [];
  const twin = plates.find(p => p.plate === plate && p.id !== current.id);
  if (twin) parts.push('Skylten finns redan i boken, från ' + when(twin.time) + '.');
  if (n === null) parts.push('Sparas i boken men räknas inte i spelet. Där räknas bara skyltar med tre bokstäver och tre siffror.');
  else if (!current.id) {
    if (n === order.length) parts.push(pad3(n) + ' är nästa nummer i ordning!');
    else if (order.length < 1000) parts.push('I ordning letar du efter ' + pad3(order.length) + '.');
    parts.push(any.has(n) ? pad3(n) + ' har du redan i valfri ordning.' : pad3(n) + ' är nytt i valfri ordning.');
  }
  return parts.join(' ');
}
function judge() {
  const plate = clean($('number').value);
  $('save').disabled = plate.length < 2 || plate.length > 7;
  $('verdict').textContent = verdict(plate);
}
$('number').oninput = judge;
$('form').onsubmit = async e => {
  e.preventDefault();
  if ($('save').disabled) return;
  $('save').disabled = true;
  const isNew = !current.id, time = current.time || Date.now(), before = progress(plates).order.length;
  const entry = { id: current.id || time + '-' + Math.random().toString(36).slice(2, 8), plate: clean($('number').value), time, photo: current.photo || '' };
  try { await store('readwrite', s => s.put(entry)); }
  catch { $('save').disabled = false; $('verdict').textContent = 'Det gick inte att spara. Kontrollera att telefonen har ledigt utrymme och försök igen.'; return; }
  plates = plates.filter(p => p.id !== entry.id).concat(entry);
  $('review').hidden = true;
  const n = numberOf(entry.plate);
  if (n !== null) hundred = Math.floor(n / 100);
  draw();
  const after = progress(plates).order.length;
  if (after === 1000 && before < 1000) toast('Du har hittat alla 1000!');
  else if (after > before) toast(pad3(after - 1) + ' hittad! Nästa är ' + pad3(after) + '.');
  else toast(pretty(entry.plate) + (isNew ? ' är sparad i boken.' : ' är ändrad.'));
  if (isNew && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
};
$('delete').onclick = async () => {
  const rest = plates.filter(p => p.id !== current.id);
  if (!armed) {
    armed = true; $('delete').textContent = 'Tryck igen för att ta bort för alltid';
    const then = progress(rest).order.length;
    if (then < progress(plates).order.length) $('verdict').textContent = 'Tar du bort skylten går spelet i ordning tillbaka till ' + pad3(then) + '.';
    return;
  }
  try { await store('readwrite', s => s.delete(current.id)); } catch { toast('Det gick inte att ta bort skylten.'); return; }
  plates = rest; $('review').hidden = true; draw(); toast('Skylten är borttagen.');
};

/* ---------- Säkerhetskopia ---------- */
$('export').onclick = async () => {
  const d = new Date(), day = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const file = new File([JSON.stringify({ app: 'zero-to-a-thousand', version: 1, plates })], 'zero-to-a-thousand-' + day + '.json', { type: 'application/json' });
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
};
$('import').onchange = async e => {
  const file = e.target.files[0]; e.target.value = '';
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (data.app !== 'zero-to-a-thousand' || !Array.isArray(data.plates)) throw new Error('fel fil');
    const have = new Set(plates.map(p => p.id));
    const add = data.plates.filter(p => p && typeof p.id === 'string' && Number.isFinite(p.time) && typeof p.plate === 'string' && clean(p.plate) && !have.has(p.id))
      .map(p => ({ id: p.id, time: p.time, plate: clean(p.plate).slice(0, 7), photo: /^data:image\/jpeg;base64,/.test(p.photo) ? p.photo : '' }));
    await store('readwrite', s => { add.forEach(p => s.put(p)); });
    plates = plates.concat(add); draw();
    toast(add.length ? add.length + (add.length === 1 ? ' skylt' : ' skyltar') + ' lades till.' : 'Allt i kopian fanns redan i boken.');
  } catch { toast('Filen gick inte att läsa som en kopia av boken.'); }
};

/* ---------- Start ---------- */
$('shoot').onclick = openCamera;
$('camera-close').onclick = closeCamera;
$('snap').onclick = snap;
$('manual').onclick = () => { closeCamera(); openReview({ plate: '', photo: '' }); $('number').focus(); };
$('review-close').onclick = () => { $('review').hidden = true; };
for (const t of ['play', 'book']) $('tab-' + t).onclick = () => { tab = t; draw(); scrollTo(0, 0); };
for (const m of ['order', 'any']) $('mode-' + m).onclick = () => { mode = m; remember('mode', m); draw(); };
$('search').oninput = drawBook;
document.addEventListener('visibilitychange', () => {
  if ($('camera').hidden || image) return;
  session++; stopCamera(); busy(false);
  if (!document.hidden) startCamera();
});
$('install').hidden = navigator.standalone !== false; // false bara i Safari på iPhone, utanför hemskärmen
draw();
store('readonly', s => s.getAll()).then(list => { plates = list; draw(); }, () => toast('Boken gick inte att öppna. Stäng privat surfning och försök igen.'));
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
