// Hittar skyltens sex tecken i bilden och läser dem med Tesseract. Allt sker på telefonen.
const PlateReader = (() => {
  const LETTERS = 'ABCDEFGHJKLMNOPRSTUWXYZ'; // svenska skyltar saknar I, Q, V, Å, Ä och Ö
  const DIGITS = '0123456789';
  const TO_LETTER = { 0: 'O', 1: 'J', 2: 'Z', 4: 'A', 5: 'S', 6: 'G', 7: 'T', 8: 'B', I: 'T', Q: 'O', V: 'Y' };
  const TO_DIGIT = { O: '0', Q: '0', D: '0', I: '1', L: '1', J: '1', T: '7', Z: '2', A: '4', S: '5', G: '6', B: '8' };
  let workerPromise;

  function warmUp() {
    if (!workerPromise) {
      const url = p => new URL(p, document.baseURI).href;
      workerPromise = Tesseract.createWorker('eng', 1, {
        workerPath: url('vendor/worker.min.js'), corePath: url('vendor'), langPath: url('vendor'), workerBlobURL: false
      });
      workerPromise.catch(() => { workerPromise = null; });
    }
    return workerPromise;
  }

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
    return c;
  }

  function scaled(src, width) {
    const c = makeCanvas(width, src.height * width / src.width);
    c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
    return c;
  }

  function grayscale(c) {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    const g = new Uint8Array(c.width * c.height);
    for (let i = 0; i < g.length; i++) g[i] = (d[i * 4] * 77 + d[i * 4 + 1] * 150 + d[i * 4 + 2] * 29) >> 8;
    return g;
  }

  // Lokal tröskel: mörkt jämfört med omgivningen. Klarar skuggor bättre än en tröskel för hela bilden.
  function darkMask(g, w, h, radius, factor) {
    const sum = new Float64Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) {
      let row = 0;
      for (let x = 0; x < w; x++) {
        row += g[y * w + x];
        sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1] + row;
      }
    }
    const m = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      const y0 = Math.max(0, y - radius), y1 = Math.min(h, y + radius + 1);
      for (let x = 0; x < w; x++) {
        const x0 = Math.max(0, x - radius), x1 = Math.min(w, x + radius + 1);
        const s = sum[y1 * (w + 1) + x1] - sum[y0 * (w + 1) + x1] - sum[y1 * (w + 1) + x0] + sum[y0 * (w + 1) + x0];
        if (g[y * w + x] * (x1 - x0) * (y1 - y0) < s * factor) m[y * w + x] = 1;
      }
    }
    return m;
  }

  function components(mask, w, h) {
    const label = new Int32Array(w * h), stack = [], list = [];
    for (let i = 0; i < mask.length; i++) {
      if (!mask[i] || label[i]) continue;
      const id = list.length + 1;
      let x0 = w, x1 = 0, y0 = h, y1 = 0, area = 0;
      label[i] = id; stack.push(i);
      while (stack.length) {
        const p = stack.pop(), x = p % w, y = (p - x) / w;
        area++;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy, n = ny * w + nx;
          if (nx >= 0 && ny >= 0 && nx < w && ny < h && mask[n] && !label[n]) { label[n] = id; stack.push(n); }
        }
      }
      list.push({ id, x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, area });
    }
    return { label, list };
  }

  // Letar efter sex lika höga tecken på rad, med det största mellanrummet i mitten.
  function bestSix(list) {
    const chars = list.filter(c => c.h >= 14 && c.w / c.h > 0.08 && c.w / c.h < 1.25 && c.area / (c.w * c.h) > 0.15);
    let best = null;
    for (const seed of chars) {
      const six = chars.filter(c => c.cx >= seed.cx && Math.abs(c.h - seed.h) < seed.h * 0.22 &&
        Math.abs(c.cy - seed.cy) < seed.h * 0.3 + (c.cx - seed.cx) * 0.3).sort((a, b) => a.cx - b.cx).slice(0, 6);
      if (six.length < 6 || six[0] !== seed) continue;
      const height = six.reduce((s, c) => s + c.h, 0) / 6;
      const gaps = six.slice(1).map((c, i) => c.x - six[i].x - six[i].w);
      if (gaps.some(v => v < -height * 0.1 || v > height * 1.3)) continue;
      const step = (six[5].cy - six[0].cy) / (six[5].cx - six[0].cx);
      const bend = six.reduce((s, c) => s + Math.abs(c.cy - six[0].cy - step * (c.cx - six[0].cx)), 0) / 6 / height;
      const spread = six.reduce((s, c) => s + Math.abs(c.h - height), 0) / 6 / height;
      const others = Math.max(gaps[0], gaps[1], gaps[3], gaps[4]);
      const score = bend * 3 + spread * 3 + (gaps[2] > others ? 0 : 0.4) - Math.min(height, 80) / 400;
      if (bend < 0.15 && (!best || score < best.score)) best = { six, score, height };
    }
    return best;
  }

  function findCharacters(src, widths) {
    let best = null;
    for (const width of widths) {
      const c = scaled(src, width), w = c.width, h = c.height, g = grayscale(c);
      for (const [radius, factor] of [[w / 12, 0.75], [w / 12, 0.6], [w / 28, 0.82]]) {
        const { label, list } = components(darkMask(g, w, h, Math.round(radius), factor), w, h);
        const hit = bestSix(list);
        if (hit && (!best || hit.score < best.score)) best = { ...hit, label, w };
      }
    }
    return best;
  }

  // Ritar om tecknen rakt på en rad, utan skyltram, EU-märke och smuts.
  function drawLine(found, chars) {
    const H = 64, scale = H / found.height, gap = 12, pad = 24;
    const out = makeCanvas(chars.reduce((s, c) => s + c.w * scale + gap, pad * 2), H + pad * 2);
    const ctx = out.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, out.width, out.height);
    let x = pad;
    for (const c of chars) {
      const one = makeCanvas(c.w, c.h), o = one.getContext('2d'), img = o.createImageData(c.w, c.h);
      for (let yy = 0; yy < c.h; yy++) for (let xx = 0; xx < c.w; xx++) {
        const on = found.label[(c.y + yy) * found.w + c.x + xx] === c.id, i = (yy * c.w + xx) * 4;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = on ? 0 : 255; img.data[i + 3] = 255;
      }
      o.putImageData(img, 0, 0);
      ctx.drawImage(one, x, pad, c.w * scale, H);
      x += c.w * scale + gap;
    }
    return out;
  }

  async function recognise(canvas, whitelist, mode) {
    const worker = await warmUp();
    await worker.setParameters({ tessedit_char_whitelist: whitelist, tessedit_pageseg_mode: mode });
    return (await worker.recognize(canvas)).data.text.toUpperCase().replace(/[^A-Z0-9]/g, '');
  }

  function fix(text) {
    const s = [...text].map((ch, i) => i < 3 ? (TO_LETTER[ch] || ch) : i < 5 ? (TO_DIGIT[ch] || ch) : (/[IOQ]/.test(ch) ? TO_DIGIT[ch] : ch)).join('');
    return /^[A-Z]{3}\d\d[A-Z\d]$/.test(s) ? s : '';
  }

  // Läser tre tecken ihop, och ett i taget om resultatet inte kan stämma.
  async function readThree(found, chars, sets, valid) {
    const together = await recognise(drawLine(found, chars), sets[2], '8');
    if (valid(together)) return together;
    let text = '';
    for (const [i, c] of chars.entries()) text += (await recognise(drawLine(found, [c]), sets[i], '10'))[0] || '?';
    return text;
  }

  async function readFound(found) {
    const left = await readThree(found, found.six.slice(0, 3), [LETTERS, LETTERS, LETTERS], t => t.length === 3);
    const right = await readThree(found, found.six.slice(3), [DIGITS, DIGITS, DIGITS + LETTERS], t => fix('AAA' + t));
    return fix(left + right);
  }

  // close = utsnittet i ramen, wide = hela bilden. Returnerar t.ex. "ABC123" eller "".
  async function read(close, wide) {
    for (const [src, widths] of [[close, [480, 720]], [wide, [1000, 1600]]]) {
      const found = src && findCharacters(src, widths);
      const text = found && await readFound(found);
      if (text) return text;
    }
    if (!close) return '';
    const raw = await recognise(scaled(close, 600), DIGITS + LETTERS, '7');
    return fix((raw.match(/[A-Z]{3}\d\d[A-Z\d]/) || [''])[0]);
  }

  return { read, warmUp };
})();
