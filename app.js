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

/* ---------- Skärmar ---------- */
const SCREENS = ['home', 'order', 'any', 'book'], scrolled = {};
let screen_ = 'home', hundred = 0, shown = null;

// Egna poster i historiken gör att svep från vänsterkanten går tillbaka, som i andra appar.
function show(name, motion) {
  scrolled[screen_] = scrollY; screen_ = name;
  for (const s of SCREENS) { $(s).hidden = s !== name; $(s).classList.remove('push', 'pop'); }
  if (motion) $(name).classList.add(motion);
  draw();
  scrollTo(0, motion === 'push' ? 0 : scrolled[name] || 0);
}
function go(name) { history.pushState({ screen: name }, ''); show(name, 'push'); }
let tappedBack = false;
addEventListener('popstate', e => {
  const to = e.state && SCREENS.includes(e.state.screen) ? e.state.screen : 'home';
  show(to, tappedBack ? 'pop' : ''); tappedBack = false;
});
function barColor() {
  const c = screen_ === 'order' ? '--orange' : screen_ === 'any' ? '--mint' : '';
  const dark = matchMedia('(prefers-color-scheme:dark)').matches;
  document.querySelector('meta[name=theme-color]').content = c ? getComputedStyle(document.documentElement).getPropertyValue(c).trim() : dark ? '#000000' : '#f2f2f7';
}
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', barColor);

const icon = (id, extra = '') => {
  const t = document.createElement('template');
  t.innerHTML = `<svg class="icon ${extra}" aria-hidden="true"><use href="#i-${id}"/></svg>`;
  return t.content.firstChild;
};
function row(p) {
  const li = document.createElement('li'), b = document.createElement('button');
  let pic;
  if (p.photo) { pic = document.createElement('img'); pic.loading = 'lazy'; pic.alt = ''; pic.src = p.photo; }
  else { pic = document.createElement('span'); pic.className = 'noimg'; pic.append(icon('keys')); }
  const text = document.createElement('span'), s = document.createElement('strong'), d = document.createElement('small');
  s.textContent = pretty(p.plate); d.textContent = when(p.time);
  text.append(s, d); b.append(pic, text, icon('next', 'chevron')); b.type = 'button';
  b.onclick = () => openReview(p);
  li.append(b);
  return li;
}
function fill(ul, list, empty) {
  ul.replaceChildren(...list.map(row));
  if (!list.length) { const li = document.createElement('li'); li.className = 'empty'; li.textContent = empty; ul.append(li); }
}

// Sifferhjulet med förra, nästa och kommande nummer. Rullar ett steg när ett nummer hittas.
function drawDial(el, n, roll) {
  const now = Math.min(n, 999), reel = document.createElement('span'), eu = document.createElement('span');
  reel.className = 'reel'; eu.className = 'eu';
  eu.innerHTML = '<svg viewBox="0 0 40 110" width="100%" height="100%" aria-hidden="true"><g fill="#fc0">' +
    Array.from({ length: 12 }, (_, i) => `<circle cx="${20 + 11 * Math.sin(i * Math.PI / 6)}" cy="${32 - 11 * Math.cos(i * Math.PI / 6)}" r="1.7"/>`).join('') +
    '</g><text x="20" y="92" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="24" fill="#fff">S</text></svg>';
  for (const k of [now - 1, now, now + 1]) {
    const b = document.createElement('b');
    b.textContent = k < 0 || k > 999 ? '' : pad3(k);
    if (k === now) b.className = 'now'; else b.setAttribute('aria-hidden', 'true');
    reel.append(b);
  }
  el.replaceChildren(reel, eu);
  if (roll && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
    reel.animate([{ transform: 'translateY(33.333%)' }, { transform: 'none' }], { duration: 750, easing: 'cubic-bezier(.3,1.25,.4,1)' });
  }
}
// En prick per nummer. Varje hundratal är en ruta på tio gånger tio.
function dots(svg, numbers, any) {
  let on = '', off = '';
  for (const [x, y, n] of numbers) { const d = `M${x} ${y}h.01`; if (any.has(n)) on += d; else off += d; }
  svg.innerHTML = `<path class="off" d="${off}"/><path d="${on}"/>`;
}
const ALL_DOTS = Array.from({ length: 1000 }, (_, n) => {
  const h = Math.floor(n / 100), i = n % 100;
  return [(h % 5) * 11 + i % 10 + .5, Math.floor(h / 5) * 10.5 + Math.floor(i / 10) + .5, n];
});

function drawHome({ order, any }) {
  $('home-order').textContent = order.length === 1000 ? 'Klart! Alla 1000 hittade.' : order.length ? order.length + ' av 1000 hittade' : 'Börja med en skylt som slutar på 000';
  $('home-any').textContent = any.size + ' av 1000 hittade';
  dots($('home-map'), ALL_DOTS, any);
  $('home-book').textContent = !plates.length ? 'Här hamnar skyltarna du fotar' : plates.length === 1 ? '1 skylt' : plates.length + ' skyltar';
  const photos = plates.filter(p => p.photo).sort((a, b) => b.time - a.time).slice(0, 3).map(p => { const i = document.createElement('img'); i.alt = ''; i.src = p.photo; return i; });
  $('home-photos').replaceChildren(...photos); $('home-photos').hidden = !photos.length;
}
function drawOrder({ order }) {
  const done = order.length === 1000;
  $('order-label').textContent = done ? 'Klart! Du har hittat alla.' : 'Leta efter en skylt med';
  $('order-meter').style.width = order.length / 10 + '%'; $('order-meter').hidden = !order.length;
  $('order-count').textContent = order.length + ' av 1000 hittade';
  fill($('order-list'), order.slice(-20).reverse(), 'Inget än. Första skylten ska sluta på 000.');
}
function drawAny({ any }) {
  $('any-count').textContent = any.size;
  $('hundreds').replaceChildren(...Array.from({ length: 10 }, (_, h) => {
    const b = document.createElement('button'), svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 20 20'); svg.setAttribute('class', 'dots');
    dots(svg, Array.from({ length: 100 }, (_, i) => [i % 10 * 2 + 1, Math.floor(i / 10) * 2 + 1, h * 100 + i]), any);
    b.type = 'button'; b.setAttribute('aria-pressed', h === hundred); b.append(svg, h + '00');
    b.onclick = () => { hundred = h; draw(); };
    return b;
  }));
  let found = 0;
  $('grid').replaceChildren(...Array.from({ length: 100 }, (_, i) => {
    const n = hundred * 100 + i, p = any.get(n), el = document.createElement(p ? 'button' : 'span');
    el.textContent = pad3(n);
    if (p) { found++; el.type = 'button'; el.setAttribute('aria-label', pad3(n) + ', hittad'); el.onclick = () => openReview(p); }
    return el;
  }));
  $('grid-title').textContent = hundred + '00 till ' + hundred + '99';
  $('grid-count').textContent = found + ' av 100';
}
function drawBook() {
  const q = clean($('search').value), list = [...plates].sort((a, b) => b.time - a.time);
  fill($('book-list'), list.filter(p => p.plate.includes(q)), q ? 'Inga skyltar matchar sökningen.' : 'Boken är tom. Tryck på Fota skylt för att börja.');
}
function draw() {
  const p = progress(plates), n = p.order.length;
  barColor();
  if (screen_ === 'home') drawHome(p);
  if (screen_ === 'order') drawOrder(p);
  if (screen_ === 'any') drawAny(p);
  if (screen_ === 'book') drawBook();
  if (screen_ === 'home' || screen_ === 'order') drawDial(screen_ === 'home' ? $('go-order').querySelector('.dial') : $('dial'), n, shown !== null && n === shown + 1);
  if (screen_ === 'home' || screen_ === 'order') shown = n;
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
    $('camera-msg').textContent = 'Håll skylten i rutan och ta bilden';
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
  $('picture').hidden = true; $('video').hidden = false; $('camera').showModal();
  PlateReader.warmUp().catch(() => {});
  startCamera();
}
function closeCamera() { session++; stopCamera(); image = null; $('camera').close(); }
function busy(on) { $('snap').disabled = on; }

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
let current = null, note = '';
function openReview(entry, message = '') {
  current = entry; note = message;
  $('review-photo').hidden = !entry.photo;
  if (entry.photo) $('review-photo').src = entry.photo; else $('review-photo').removeAttribute('src');
  $('number').value = pretty(entry.plate);
  $('review-date').textContent = entry.id ? 'Sparad ' + when(entry.time) : '';
  $('review-title').textContent = entry.id ? 'Skylt' : 'Ny skylt';
  $('delete-group').hidden = !entry.id;
  $('review').showModal();
  $('review').scrollTop = 0;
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
    if (n === order.length) parts.push(pad3(n) + ' är nästa nummer i Play in Order!');
    else if (order.length < 1000) parts.push('Play in Order letar efter ' + pad3(order.length) + '.');
    parts.push(any.has(n) ? pad3(n) + ' har du redan i Collect Them All.' : pad3(n) + ' är nytt i Collect Them All.');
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
  $('review').close();
  const n = numberOf(entry.plate);
  if (n !== null) hundred = Math.floor(n / 100);
  draw();
  const after = progress(plates).order.length;
  if (after === 1000 && before < 1000) toast('Du har hittat alla 1000!');
  else if (after > before) toast(pad3(after - 1) + ' hittad! Nästa är ' + pad3(after) + '.');
  else toast(pretty(entry.plate) + (isNew ? ' är sparad i boken.' : ' är ändrad.'));
  if (isNew && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
};
$('delete').onclick = () => {
  const then = progress(plates.filter(p => p.id !== current.id)).order.length;
  $('confirm-text').textContent = pretty(current.plate) + ' och bilden tas bort för alltid.' +
    (then < progress(plates).order.length ? ' Play in Order går tillbaka till ' + pad3(then) + '.' : '');
  $('confirm').showModal();
};
$('confirm-no').onclick = () => $('confirm').close();
$('confirm-yes').onclick = async () => {
  $('confirm').close(); $('review').close();
  try { await store('readwrite', s => s.delete(current.id)); } catch { toast('Det gick inte att ta bort skylten.'); return; }
  plates = plates.filter(p => p.id !== current.id); draw(); toast('Skylten är borttagen.');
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
$('camera').oncancel = e => { e.preventDefault(); closeCamera(); };
$('snap').onclick = snap;
$('manual').onclick = () => { closeCamera(); openReview({ plate: '', photo: '' }); $('number').focus(); };
$('review-close').onclick = () => $('review').close();
for (const name of ['order', 'any', 'book']) $('go-' + name).onclick = () => go(name);
for (const b of document.querySelectorAll('.back')) b.onclick = () => { tappedBack = true; history.back(); };
$('search').oninput = drawBook;
document.addEventListener('visibilitychange', () => {
  if (!$('camera').open || image) return;
  session++; stopCamera(); busy(false);
  if (!document.hidden) startCamera();
});
$('install').hidden = navigator.standalone !== false; // false bara i Safari på iPhone, utanför hemskärmen
history.scrollRestoration = 'manual';
history.replaceState({ screen: 'home' }, '');
store('readonly', s => s.getAll()).then(list => { plates = list; draw(); }, () => { draw(); toast('Boken gick inte att öppna. Stäng privat surfning och försök igen.'); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
