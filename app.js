const $ = id => document.getElementById(id);
const clean = s => s.toUpperCase().replace(/[^A-ZÅÄÖ0-9]/g, '');
const pretty = s => /^[A-Z]{3}\d\d[A-Z\d]$/.test(s) ? s.slice(0, 3) + ' ' + s.slice(3) : s;
const when = t => new Date(t).toLocaleString('sv-SE', { dateStyle: 'medium', timeStyle: 'short' });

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

let plates = [];

/* ---------- Skärmar ---------- */
const SCREENS = ['home', 'game', 'any', 'photos'], scrolled = {};
let screen_ = 'home', game = 'order', hundred = 0;
const shown = {};

// Egna poster i historiken gör att svep från vänsterkanten går tillbaka, som i andra appar.
function show(name, motion) {
  scrolled[screen_] = scrollY; screen_ = name;
  $('tabs').hidden = name === 'game' || name === 'any'; $('track').hidden = !$('tabs').hidden;
  for (const b of $('tabs').children) b.dataset.tab === name ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
  for (const s of SCREENS) { $(s).hidden = s !== name; $(s).classList.remove('push', 'pop'); }
  if (motion) $(name).classList.add(motion);
  draw();
  scrollTo(0, motion === 'push' ? 0 : scrolled[name] || 0);
}
function go(name) { history.pushState({ screen: name, game }, ''); show(name, 'push'); }
function tab(name) {
  if (name === screen_) return scrollTo({ top: 0, behavior: 'smooth' });
  history.replaceState({ screen: name }, ''); show(name);
}
function openGame(id) { if (id === 'any') go('any'); else { game = id; go('game'); } }
let tappedBack = false;
addEventListener('popstate', e => {
  const to = e.state && SCREENS.includes(e.state.screen) ? e.state.screen : 'home';
  if (to === 'game') game = e.state.game;
  show(to, tappedBack ? 'pop' : ''); tappedBack = false;
});
function barColor() {
  const tone = screen_ === 'game' ? gameOf(game).tone : screen_ === 'any' ? gameOf('any').tone : '';
  const dark = matchMedia('(prefers-color-scheme:dark)').matches;
  document.querySelector('meta[name=theme-color]').content = tone || (dark ? '#000000' : '#f2f2f7');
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

function bar(size, goal) {
  const b = document.createElement('span'), fill = document.createElement('b');
  b.className = 'meter'; b.setAttribute('aria-hidden', 'true'); fill.style.width = size / goal * 100 + '%'; fill.hidden = !size;
  b.append(fill);
  return b;
}
// Förloppet längst ned på spelets egen sida.
function drawTrack(id, size) {
  const goal = goalOf(id, size), open = !gameOf(id).total;
  $('track').style.setProperty('--tone', gameOf(id).tone);
  $('track-text').textContent = open ? size + ' ord' : size + ' av ' + goal;
  $('track-part').textContent = open ? 'nästa mål ' + goal : (size && size / goal < .01 ? 'under 1' : Math.floor(size / goal * 100)) + ' %';
  $('track-bar').replaceChildren(bar(size, goal));
}

// Sifferhjulet med förra, nästa och kommande nummer. Rullar ett steg när ett nummer hittas.
function drawDial(el, id, p) {
  const n = p[id].next, step = id === 'down' ? -1 : 1, roll = n === shown[id] + step;
  const now = Math.min(Math.max(n, 1), 999), reel = document.createElement('span'), eu = document.createElement('span');
  reel.className = 'reel'; eu.className = 'eu';
  eu.innerHTML = '<svg viewBox="0 0 40 110" width="100%" height="100%" aria-hidden="true"><g fill="#fc0">' +
    Array.from({ length: 12 }, (_, i) => `<circle cx="${20 + 11 * Math.sin(i * Math.PI / 6)}" cy="${32 - 11 * Math.cos(i * Math.PI / 6)}" r="1.7"/>`).join('') +
    '</g><text x="20" y="92" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="24" fill="#fff">S</text></svg>';
  for (const k of [now - step, now, now + step]) {
    const b = document.createElement('b');
    b.textContent = k < 1 || k > 999 ? '' : pad3(k);
    if (k === now) b.className = 'now'; else b.setAttribute('aria-hidden', 'true');
    reel.append(b);
  }
  el.replaceChildren(reel, eu);
  shown[id] = n;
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
}).slice(1);

// Liten bild av ett spel: en prick per sak att hitta, eller senaste numret eller ordet.
function tilePicture(id, { found, keys, next }) {
  if (id === 'down' || id === 'words') {
    const b = document.createElement('b');
    b.className = 'sign'; b.textContent = id === 'down' ? pad3(Math.max(next, 1)) : [...found.keys()].pop() || 'ORD';
    if (id === 'words' && !found.size) b.classList.add('none');
    if (b.textContent.length > 4) b.classList.add('long');
    return b;
  }
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), total = gameOf(id).total;
  const cols = total === 100 ? 20 : total === 23 ? 12 : 5, gap = 20 / cols, rows = Math.ceil(total / cols), dy = total === 100 ? 1 : 2.5;
  svg.setAttribute('viewBox', '0 0 20 5'); svg.setAttribute('class', 'dots'); svg.setAttribute('aria-hidden', 'true');
  svg.style.setProperty('--dot', total === 100 ? .74 : total === 23 ? 1.25 : 1.8);
  dots(svg, Array.from({ length: total }, (_, i) => [(i % cols + .5) * gap, (Math.floor(i / cols) + .5) * dy + (5 - rows * dy) / 2, keys[i]]), found);
  return svg;
}
function status(id, { found, done, next }) {
  if (done) return 'Klart!';
  if (next !== undefined) return 'Nästa är ' + pad3(next);
  return id === 'words' ? found.size + ' ord' : found.size + ' av ' + gameOf(id).total;
}
function drawHome(p) {
  const order = p.order.found.size, any = p.any.found.size;
  $('home-order').textContent = p.order.done ? 'Klart! Alla 999 hittade.' : order ? order + ' av 999 hittade' : 'Börja med en skylt som slutar på 001';
  $('home-any').textContent = any + ' av 999 hittade';
  $('home-order-bar').replaceChildren(bar(order, 999)); $('home-any-bar').replaceChildren(bar(any, 999));
  dots($('home-map'), ALL_DOTS, p.any.found);
  drawDial($('go-order').querySelector('.dial'), 'order', p);
  $('tiles').replaceChildren(...GAMES.slice(2).map(g => {
    const b = document.createElement('button'), title = document.createElement('span'), text = document.createElement('span');
    b.type = 'button'; b.className = 'mode tile'; b.style.setProperty('--tone', g.tone); b.style.setProperty('--deep', g.deep); b.onclick = () => openGame(g.id);
    title.className = 'mode-title'; title.textContent = g.title; text.className = 'mode-text'; text.textContent = g.id === 'down' && !p.down.done ? p.down.found.size + ' av 999' : status(g.id, p[g.id]);
    b.append(title, tilePicture(g.id, p[g.id]), text, bar(p[g.id].found.size, goalOf(g.id, p[g.id].found.size)));
    return b;
  }));
}
function cells(keys, found) {
  return keys.map(k => {
    const p = found.get(k), el = document.createElement(p ? 'button' : 'span'), name = typeof k === 'number' ? pad3(k) : k;
    el.textContent = name;
    if (p) { el.type = 'button'; el.setAttribute('aria-label', name + ', hittad'); el.onclick = () => openReview(p); }
    return el;
  });
}
function drawGame(all) {
  const g = gameOf(game), p = all[game], size = p.found.size, dial = p.next !== undefined, run = game === 'ten' || game === 'hundred';
  $('game').style.setProperty('--tone', g.tone);
  $('game-title').textContent = g.title;
  $('game-how').textContent = !p.done ? g.how : dial ? 'Klart! Du har hittat alla.' : 'Klart! Du har hittat alla ' + g.total + '.';
  $('dial').hidden = !dial; $('game-total').hidden = dial;
  if (dial) drawDial($('dial'), game, all);
  $('game-size').textContent = size; $('game-of').textContent = g.total ? ' av ' + g.total : ' ord';
  drawTrack(game, size);
  $('game-run').hidden = !run || !size;
  if (run && size) $('game-run').textContent = pad3(p.keys[0]) + ' till ' + pad3(p.keys.at(-1));
  $('game-grid').hidden = !p.keys.length;
  $('game-grid').classList.toggle('loose', !run);
  $('game-grid').replaceChildren(...cells(p.keys, p.found));
  const empty = game === 'order' ? 'Inget än. Första skylten ska sluta på 001.' : game === 'down' ? 'Inget än. Första skylten ska sluta på 999.' : 'Inget än. Skyltar du fotar hamnar här om de passar.';
  fill($('game-list'), [...p.found.values()].sort((a, b) => b.time - a.time).slice(0, game === 'words' ? Infinity : 20), empty);
}
function drawAny(p) {
  const any = p.any.found;
  $('any-count').textContent = any.size;
  drawTrack('any', any.size);
  $('hundreds').replaceChildren(...Array.from({ length: 10 }, (_, h) => {
    const b = document.createElement('button'), svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 20 20'); svg.setAttribute('class', 'dots');
    dots(svg, Array.from({ length: 100 }, (_, i) => [i % 10 * 2 + 1, Math.floor(i / 10) * 2 + 1, h * 100 + i]).filter(d => d[2]), any);
    b.type = 'button'; b.setAttribute('aria-pressed', h === hundred); b.append(svg, h + '00');
    b.onclick = () => { hundred = h; draw(); };
    return b;
  }));
  const keys = steps(100, hundred * 100, 1).filter(n => n);
  $('grid').replaceChildren(...cells(keys, any));
  $('grid-title').textContent = pad3(keys[0]) + ' till ' + hundred + '99';
  $('grid-count').textContent = keys.filter(k => any.has(k)).length + ' av ' + keys.length;
}
// Rutnät som i Bilder, med numret på varje bild.
function drawPhotos() {
  const q = clean($('search').value), list = [...plates].sort((a, b) => b.time - a.time).filter(p => p.plate.includes(q));
  $('photos-count').textContent = plates.length === 1 ? '1 skylt' : plates.length + ' skyltar';
  $('photos-empty').hidden = !!list.length;
  $('photos-empty').textContent = q ? 'Inga skyltar matchar sökningen.' : 'Här samlas alla skyltar du fotar. Tryck på kameran för att ta den första.';
  $('wall').replaceChildren(...list.map(p => {
    const b = document.createElement('button'), name = document.createElement('span');
    b.type = 'button'; b.onclick = () => openReview(p); name.textContent = pretty(p.plate);
    if (p.photo) { const i = document.createElement('img'); i.loading = 'lazy'; i.alt = ''; i.src = p.photo; b.append(i); } else b.className = 'bare';
    b.append(name);
    return b;
  }));
}
function draw() {
  const p = progress(plates);
  barColor();
  if (screen_ === 'home') drawHome(p);
  if (screen_ === 'game') drawGame(p);
  if (screen_ === 'any') drawAny(p);
  if (screen_ === 'photos') drawPhotos();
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
let current = null, note = '', judged = null;
function openReview(entry, message = '') {
  current = entry; note = message;
  $('review-photo').hidden = !entry.photo;
  if (entry.photo) $('review-photo').src = entry.photo; else $('review-photo').removeAttribute('src');
  $('number').value = pretty(entry.plate);
  $('review-date').textContent = entry.id ? 'Sparad ' + when(entry.time) : '';
  $('review-title').textContent = entry.id ? 'Skylt' : 'Ny skylt';
  $('delete-group').hidden = !entry.id;
  $('is-word').checked = !!entry.word;
  $('review').showModal();
  $('review').scrollTop = 0;
  judge();
}
// Spelen som skylten räknas i, om den sparas så som den står nu.
function hits(entry) {
  const after = progress(plates.filter(p => p.id !== entry.id).concat(entry));
  return GAMES.filter(g => [...after[g.id].found.values()].includes(entry)).map(g => ({ ...g, text: status(g.id, after[g.id]) }));
}
const draft = () => ({ id: current.id, plate: clean($('number').value), time: current.time || Date.now(), word: $('is-word').checked });
// Varför en skylt inte räknas, eller '' om den gör det. Skyltar som inte räknas går inte att spara.
function refusal(p) {
  if (p.plate.length < 2 || p.plate.length > 7) return 'En skylt har mellan 2 och 7 tecken.';
  if (allowed(p)) return '';
  const word = lettersOf(p.plate);
  if (/^[A-Z]{3}000$/.test(p.plate)) return 'Nummer 000 finns inte på svenska skyltar. Kontrollera numret.';
  if (word === p.plate) return 'Personliga skyltar räknas bara om hela skylten är ett riktigt ord. Annars sparas den inte.';
  if (word) return 'Skylten slutar på en bokstav. Den räknas inte och sparas inte, om inte ' + word + ' är ett riktigt ord.';
  return 'Skylten räknas inte och sparas inte. Den måste ha tre bokstäver och tre siffror, eller bilda ett riktigt ord.';
}
function judge() {
  const p = draft(), no = p.plate ? refusal(p) : '', ok = !!p.plate && !no, word = lettersOf(p.plate);
  const list = ok ? hits(p) : [], twin = ok && plates.find(q => q.plate === p.plate && q.id !== p.id);
  judged = word;
  $('save').disabled = !ok;
  $('word-row').hidden = !word || WORDS.has(word);
  $('word-name').textContent = word + ' är ett riktigt ord';
  $('refused').hidden = !no; $('refused-text').textContent = no;
  $('verdict').textContent = !p.plate ? note || 'Skriv in numret.' : !ok ? '' : [
    twin ? 'Skylten finns redan, från ' + when(twin.time) + '.' : '',
    numberOf(p.plate) === null ? 'Räknas bara i Real Words.' : '',
    list.length ? '' : 'Den ger inget nytt i spelen.'].filter(Boolean).join(' ');
  $('hits').hidden = $('hits-title').hidden = !list.length;
  $('hits').replaceChildren(...list.map(g => {
    const li = document.createElement('li'), dot = document.createElement('i'), name = document.createElement('strong'), text = document.createElement('small');
    dot.style.background = g.tone; name.textContent = g.title; text.textContent = g.text;
    li.append(dot, name, text);
    return li;
  }));
}
$('is-word').onchange = judge;
// Ett nytt ord måste godkännas på nytt.
$('number').oninput = () => { if (lettersOf(clean($('number').value)) !== judged) $('is-word').checked = false; judge(); };
$('form').onsubmit = async e => {
  e.preventDefault();
  if ($('save').disabled) return;
  $('save').disabled = true;
  const isNew = !current.id, time = current.time || Date.now(), before = progress(plates);
  const entry = { id: current.id || time + '-' + Math.random().toString(36).slice(2, 8), plate: clean($('number').value), time, photo: current.photo || '' };
  if ($('is-word').checked && !$('word-row').hidden) entry.word = true;
  try { await store('readwrite', s => s.put(entry)); }
  catch { $('save').disabled = false; $('verdict').textContent = 'Det gick inte att spara. Kontrollera att telefonen har ledigt utrymme och försök igen.'; return; }
  plates = plates.filter(p => p.id !== entry.id).concat(entry);
  $('review').close();
  const n = numberOf(entry.plate);
  if (n !== null) hundred = Math.floor(n / 100);
  draw();
  const after = progress(plates), won = GAMES.filter(g => after[g.id].done && !before[g.id].done), count = hits(entry).length;
  if (won.length) toast(won.map(g => g.title).join(' och ') + ' är klart!');
  else toast(pretty(entry.plate) + (isNew ? ' är sparad' : ' är ändrad') + (count ? ' och räknas i ' + count + ' spel.' : '. Den ger inget nytt i spelen.'));
  if (isNew && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
};
$('delete').onclick = () => {
  const now = progress(plates), then = progress(plates.filter(p => p.id !== current.id)), less = GAMES.filter(g => then[g.id].found.size < now[g.id].found.size);
  const back = less.filter(g => then[g.id].next !== undefined).map(g => ' ' + g.title + ' går tillbaka till ' + pad3(then[g.id].next) + '.');
  const rest = less.filter(g => then[g.id].next === undefined).map(g => g.title);
  $('confirm-text').textContent = pretty(current.plate) + ' och bilden tas bort för alltid.' + back.join('') + (rest.length ? ' Du får en mindre i ' + rest.join(', ').replace(/, ([^,]*)$/, ' och $1') + '.' : '');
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
      .map(p => ({ id: p.id, time: p.time, plate: clean(p.plate).slice(0, 7), photo: /^data:image\/jpeg;base64,/.test(p.photo) ? p.photo : '', ...(p.word === true && { word: true }) }));
    await store('readwrite', s => { add.forEach(p => s.put(p)); });
    plates = plates.concat(add); draw();
    toast(add.length ? add.length + (add.length === 1 ? ' skylt' : ' skyltar') + ' lades till.' : 'Allt i kopian fanns redan.');
  } catch { toast('Filen gick inte att läsa som en kopia.'); }
};

/* ---------- Start ---------- */
$('shoot').onclick = openCamera;
$('camera-close').onclick = closeCamera;
$('camera').oncancel = e => { e.preventDefault(); closeCamera(); };
$('snap').onclick = snap;
$('manual').onclick = () => { closeCamera(); openReview({ plate: '', photo: '' }); $('number').focus(); };
$('review-close').onclick = () => $('review').close();
$('go-order').onclick = () => openGame('order'); $('go-any').onclick = () => openGame('any');
for (const b of $('tabs').children) b.onclick = () => tab(b.dataset.tab);
for (const b of document.querySelectorAll('.back')) b.onclick = () => { tappedBack = true; history.back(); };
$('search').oninput = drawPhotos;
document.addEventListener('visibilitychange', () => {
  if (!$('camera').open || image) return;
  session++; stopCamera(); busy(false);
  if (!document.hidden) startCamera();
});
$('install').hidden = navigator.standalone !== false; // false bara i Safari på iPhone, utanför hemskärmen
history.scrollRestoration = 'manual';
history.replaceState({ screen: 'home' }, '');
store('readonly', s => s.getAll()).then(list => { plates = list; draw(); }, () => { draw(); toast('Bilderna gick inte att öppna. Stäng privat surfning och försök igen.'); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
