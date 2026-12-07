/* ISSIZ ADA — Oyun dünyası çizimi (Canvas 2.5D, sabit açılı kamera).
 * Adalar ve deniz prosedürel olarak üretilir. Kamera döndürülmez; yalnızca kaydırma ve yakınlaştırma vardır. */
(function () {
  'use strict';
  const R = window.IssizRules, Art = window.IssizArt;
  const S = 46, HW = Math.sqrt(3) * S, MARGIN = 70, K = 0.78; // altıgen yarıçapı, foreshortening
  const WORLD_W = MARGIN * 2 + HW * (R.COLS + 0.5), WORLD_H = MARGIN * 2 + S * 2 + 1.5 * S * (R.ROWS - 1);
  const ALL_ISL = R.ISLANDS.concat([R.CENTER]);

  function center(id) { const { c, r } = R.cellCR(id); return { x: MARGIN + HW * (c + 0.5 * (r & 1)) + HW / 2, y: MARGIN + S + 1.5 * S * r }; }
  const CENTERS = Array.from({ length: R.COLS * R.ROWS }, (_, i) => center(i));

  // ------------------------------------------------------------ gürültü
  function hash(x, y, s) { let h = (x * 374761393 + y * 668265263 + (s || 0) * 982451653) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function vnoise(x, y, s) { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi; const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
  function fbm(x, y, s, oct) { let t = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < (oct || 4); i++) { t += vnoise(x * f, y * f, s + i * 17) * a; n += a; a *= 0.5; f *= 2; } return t / n; }
  const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function mix(c1, c2, t) { return [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)]; }
  const hex2rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  function mk(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }

  // ------------------------------------------------------------ biyom paletleri
  const BIOMES = {
    orman: { sand: [214, 196, 150], wet: [150, 136, 100], grass: [74, 112, 52], grass2: [52, 88, 40], forest: [34, 66, 34], rock: [112, 106, 96], peak: [150, 146, 136], beach: 0.05, hill: 1.25, trees: 0.55, treeType: 'mix', rockiness: 0.35 },
    cayir: { sand: [228, 210, 160], wet: [168, 150, 110], grass: [116, 152, 66], grass2: [94, 136, 56], forest: [60, 102, 46], rock: [132, 124, 108], peak: [160, 154, 140], beach: 0.12, hill: 0.75, trees: 0.25, treeType: 'broad', rockiness: 0.12 },
    tropik: { sand: [240, 226, 184], wet: [186, 172, 130], grass: [104, 156, 58], grass2: [80, 140, 52], forest: [46, 112, 50], rock: [140, 128, 108], peak: [168, 156, 136], beach: 0.15, hill: 0.95, trees: 0.5, treeType: 'palm', rockiness: 0.1 },
    kaya: { sand: [200, 186, 150], wet: [140, 128, 100], grass: [96, 124, 64], grass2: [78, 108, 52], forest: [52, 82, 44], rock: [122, 110, 98], peak: [168, 160, 150], beach: 0.04, hill: 1.45, trees: 0.3, treeType: 'pine', rockiness: 0.7 },
    gizem: { sand: [190, 176, 140], wet: [126, 116, 92], grass: [66, 108, 56], grass2: [50, 92, 48], forest: [30, 70, 40], rock: [96, 94, 90], peak: [130, 128, 124], beach: 0.03, hill: 1.5, trees: 0.9, treeType: 'mix', rockiness: 0.5 },
  };

  // ------------------------------------------------------------ ada önceden çizimi
  function islandCells(idx) {
    const cells = []; for (let id = 0; id < R.MAP.terrain.length; id++) if (R.MAP.terrain[id] === idx) cells.push(id); return cells;
  }
  // Canlı renk: doygunluğu ve parlaklığı artırır, gölgeleri hafif sıcaklaştırır (bir kez, önceden çizimde)
  function vivid(d, sat, bright, warm) {
    for (let i = 0; i < d.length; i += 4) { if (!d[i + 3]) continue; const r = d[i], g = d[i + 1], b = d[i + 2], L = 0.3 * r + 0.59 * g + 0.11 * b;
      d[i] = clamp((L + (r - L) * sat) * bright + warm, 0, 255); d[i + 1] = clamp((L + (g - L) * sat) * bright + warm * 0.4, 0, 255); d[i + 2] = clamp((L + (b - L) * sat) * bright - warm * 0.3, 0, 255); }
  }
  function vividCanvas(c, sat, bright, warm) { try { const g = c.getContext('2d'), im = g.getImageData(0, 0, c.width, c.height); vivid(im.data, sat, bright, warm); g.putImageData(im, 0, 0); } catch (e) { } return c; }
  function buildIsland(idx, q) {
    const isl = ALL_ISL[idx], B = BIOMES[isl.biome], cells = islandCells(idx), seed = idx * 101 + 7;
    const pts = cells.map(c => CENTERS[c]);
    const minX = Math.min(...pts.map(p => p.x)) - S * 1.7, maxX = Math.max(...pts.map(p => p.x)) + S * 1.7;
    const minY = Math.min(...pts.map(p => p.y)) - S * 1.7, maxY = Math.max(...pts.map(p => p.y)) + S * 1.7;
    const W = Math.ceil((maxX - minX) * q), H = Math.ceil((maxY - minY) * q);
    const sig2 = 2 * (0.66 * S) * (0.66 * S), T = 0.52;
    const field = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const wx = minX + x / q, wy = minY + y / q; let f = 0;
      for (const p of pts) { const dx = wx - p.x, dy = wy - p.y, d2 = dx * dx + dy * dy; if (d2 < 9 * S * S) f += Math.exp(-d2 / sig2); }
      const n = fbm(wx / 70, wy / 70, seed, 4); f += (n - 0.5) * 0.42 + (fbm(wx / 22, wy / 22, seed + 3, 2) - 0.5) * 0.12;
      field[y * W + x] = f;
    }
    // yükseklik ve gölgelendirme
    const can = mk(W, H), ctx = can.getContext('2d'), img = ctx.createImageData(W, H), d = img.data;
    const foam = mk(W, H), fctx = foam.getContext('2d'), fimg = fctx.createImageData(W, H), fd = fimg.data;
    const hgt = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) { const f = field[i]; hgt[i] = f > T ? Math.pow(f - T, 0.8) * B.hill : 0; }
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x, f = field[i];
      if (f < T) { // köpük halkası
        if (f > T - 0.09) { const a = (f - (T - 0.09)) / 0.09; fd[i * 4] = 255; fd[i * 4 + 1] = 255; fd[i * 4 + 2] = 250; fd[i * 4 + 3] = Math.round(a * a * 200); }
        continue;
      }
      const wx = minX + x / q, wy = minY + y / q, h = hgt[i];
      const nx = (hgt[i - 1] - hgt[i + 1]) * 9 * q, ny = (hgt[i - W] - hgt[i + W]) * 9 * q;
      const light = clamp(0.78 + (nx * 0.55 + ny * 0.75) * 1.0, 0.45, 1.25);
      let col;
      const beach = f - T;
      if (beach < B.beach * 0.35) col = mix(B.wet, B.sand, beach / (B.beach * 0.35 + 1e-6));
      else if (beach < B.beach) col = B.sand;
      else {
        const g = fbm(wx / 40, wy / 40, seed + 5, 3);
        col = mix(B.grass, B.grass2, clamp(g * 1.6 - 0.3, 0, 1));
        const forest = fbm(wx / 55, wy / 55, seed + 9, 3);
        if (forest > 1 - B.trees * 0.62) col = mix(col, B.forest, clamp((forest - (1 - B.trees * 0.62)) * 4, 0, 0.85));
        const rk = fbm(wx / 30, wy / 30, seed + 13, 3);
        if (h > 0.55 || rk > 1 - B.rockiness * 0.45) col = mix(col, B.rock, clamp(Math.max((h - 0.55) * 2.2, (rk - (1 - B.rockiness * 0.45)) * 5), 0, 0.9));
        if (h > 0.95) col = mix(col, B.peak, clamp((h - 0.95) * 2, 0, 0.8));
        // yakın kıyı: taşlık/kayalık kenar (kaya ve orman biyomlarında uçurum hissi)
        if (beach < B.beach + 0.05 && B.rockiness > 0.3) col = mix(col, B.rock, 0.5);
      }
      const grain = (hash(x, y, seed) - 0.5) * 12 + (fbm(wx / 6, wy / 6, seed + 21, 2) - 0.5) * 22;
      d[i * 4] = clamp(col[0] * light + grain, 0, 255); d[i * 4 + 1] = clamp(col[1] * light + grain, 0, 255); d[i * 4 + 2] = clamp(col[2] * light + grain * 0.7, 0, 255); d[i * 4 + 3] = 255;
    }
    vivid(d, isl.biome === 'gizem' ? 1.45 : 1.3, isl.biome === 'gizem' ? 1.2 : 1.1, 6); ctx.putImageData(img, 0, 0); fctx.putImageData(fimg, 0, 0);
    // uçurum/yan duvar: siluetin koyu, aşağı kaydırılmış kopyası
    const cliff = mk(W, H + 14 * q), cc = cliff.getContext('2d');
    cc.drawImage(can, 0, 10 * q); cc.globalCompositeOperation = 'source-in';
    const g = cc.createLinearGradient(0, 0, 0, H); g.addColorStop(0, isl.biome === 'tropik' ? '#8a7a58' : '#4a4038'); g.addColorStop(1, isl.biome === 'cayir' ? '#5a4c38' : '#2c2620');
    cc.fillStyle = g; cc.fillRect(0, 0, W, H + 14 * q);
    // süslemeler: ağaçlar, kayalar
    const deco = [];
    const rand = (k) => hash(k, idx, 991);
    const landPts = [];
    for (let k = 0; k < 1400; k++) {
      const px = minX + rand(k * 2) * (maxX - minX), py = minY + rand(k * 2 + 1) * (maxY - minY);
      const xi = Math.floor((px - minX) * q), yi = Math.floor((py - minY) * q); if (xi < 1 || yi < 1 || xi >= W - 1 || yi >= H - 1) continue;
      const f = field[yi * W + xi]; if (f < T + B.beach + 0.06) continue;
      landPts.push({ x: px, y: py, f, h: hgt[yi * W + xi] });
    }
    landPts.forEach((p, k) => {
      const forest = fbm(p.x / 55, p.y / 55, seed + 9, 3), rk = fbm(p.x / 30, p.y / 30, seed + 13, 3);
      const cell = nearestCell(p.x, p.y);
      const cc = CENTERS[cell]; if (R.MAP.land[idx] && R.MAP.land[idx].includes(cell) && Math.hypot(cc.x - p.x, cc.y - p.y) < S * 0.5) return; // inşaat alanlarında açıklık
      let type = null;
      if (forest > 1 - B.trees * 0.62 && hash(k, 3, seed) < 0.75) type = 'tree';
      else if (hash(k, 4, seed) < B.trees * 0.08) type = 'tree';
      else if (rk > 1 - B.rockiness * 0.4 && hash(k, 5, seed) < 0.25) type = 'rock';
      else if (hash(k, 6, seed) < 0.05) type = 'bush';
      if (!type) return;
      let sub = B.treeType;
      if (sub === 'mix') sub = hash(k, 7, seed) < 0.55 ? 'pine' : 'broad';
      if (B.treeType === 'palm' && hash(k, 8, seed) < 0.3) sub = 'broad';
      deco.push({ x: p.x, y: p.y, type, sub, cell, s: 0.75 + hash(k, 9, seed) * 0.55 });
    });
    // kıyı palmiyeleri (tropik) ve dalga kırılan kayalar
    if (isl.biome === 'tropik') landPts.filter(p => p.f < T + B.beach + 0.2).slice(0, 26).forEach((p, k) => deco.push({ x: p.x, y: p.y, type: 'tree', sub: 'palm', cell: nearestCell(p.x, p.y), s: 0.9 + hash(k, 2, 5) * 0.4 }));
    if (idx === 4) { // merkez ada: kalıntılar, kule, batık
      const c0 = CENTERS[R.cellId(R.CENTER.c, R.CENTER.r)];
      deco.push({ x: c0.x - 10, y: c0.y - 6, type: 'tower', s: 1, cell: -1 });
      deco.push({ x: c0.x + 34, y: c0.y + 18, type: 'ruin', s: 1, cell: -1 });
      deco.push({ x: c0.x - 44, y: c0.y + 30, type: 'cave', s: 1, cell: -1 });
      deco.push({ x: c0.x + 70, y: c0.y + 58, type: 'wreck', s: 1, cell: -1 });
    }
    return { idx, can, foam, cliff, minX, minY, W, H, q, deco, field, T };
  }
  function nearestCell(x, y) {
    let best = -1, bd = 1e9; for (let i = 0; i < CENTERS.length; i++) { const dx = CENTERS[i].x - x, dy = CENTERS[i].y - y, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = i; } } return best;
  }

  // ------------------------------------------------------------ deniz önceden çizimi
  function buildSea(islands, q) {
    const W = Math.ceil(WORLD_W * q), H = Math.ceil(WORLD_H * q), can = mk(W, H), ctx = can.getContext('2d'), img = ctx.createImageData(W, H), d = img.data;
    const deep = [12, 52, 98], mid = [18, 96, 148], shallow = [34, 158, 178], trop = [70, 206, 196];
    const pts = []; for (let id = 0; id < R.MAP.terrain.length; id++) if (R.MAP.terrain[id] >= 0) pts.push({ p: CENTERS[id], t: R.MAP.terrain[id] });
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const wx = x / q, wy = y / q; let f = 0, ft = 0;
      for (const o of pts) { const dx = wx - o.p.x, dy = wy - o.p.y, d2 = dx * dx + dy * dy; if (d2 < 16 * S * S) { const v = Math.exp(-d2 / (2 * (1.05 * S) ** 2)); f += v; if (o.t === 2) ft += v; } }
      const n = fbm(wx / 120, wy / 120, 77, 3);
      const t = clamp(f * 0.62 + (n - 0.5) * 0.22, 0, 1);
      let col = t < 0.35 ? mix(deep, mid, t / 0.35) : mix(mid, shallow, (t - 0.35) / 0.65);
      if (ft > 0.05) col = mix(col, trop, clamp(ft * 0.7, 0, 0.75));
      const vign = 1 - 0.12 * Math.pow(Math.max(Math.abs(wx / WORLD_W - 0.5), Math.abs(wy / WORLD_H - 0.5)) * 2, 3);
      const i = (y * W + x) * 4; d[i] = col[0] * vign; d[i + 1] = col[1] * vign; d[i + 2] = col[2] * vign; d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0); return { can, q };
  }
  function buildWaveTile() {
    // Kırık, yataya yakın dalga sırtları (yukarıdan çapraz bakışa uygun)
    const N = 256, can = mk(N, N), ctx = can.getContext('2d'), img = ctx.createImageData(N, N), d = img.data;
    const tn = (x, y, p, sd) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi; const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); const h = (a, b) => hash(((a % p) + p) % p, ((b % p) + p) % p, sd);
      const A = h(xi, yi), B2 = h(xi + 1, yi), C = h(xi, yi + 1), D = h(xi + 1, yi + 1); return A + (B2 - A) * u + (C - A) * v + (A - B2 - C + D) * u * v; };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const nx = x / N, ny = y / N;
      const warp = tn(nx * 4, ny * 4, 4, 3) * 0.9 + tn(nx * 8, ny * 8, 8, 4) * 0.35;
      const crest = Math.sin((ny * 14 + warp) * Math.PI * 2) * 0.5 + 0.5;
      const breakup = tn(nx * 6, ny * 12, 6, 9);
      const a = Math.pow(crest, 10) * Math.max(0, breakup * 1.6 - 0.55) * 255;
      const i = (y * N + x) * 4; d[i] = 225; d[i + 1] = 245; d[i + 2] = 255; d[i + 3] = Math.min(255, a);
    }
    ctx.putImageData(img, 0, 0); return can;
  }

  // ------------------------------------------------------------ sprite çizimleri (dikey nesneler)
  function treeSprite(sub, s) {
    const c = mk(48 * s + 4, 64 * s + 4), x = c.getContext('2d'); x.translate(c.width / 2, c.height - 4); x.scale(s, s);
    x.fillStyle = 'rgba(0,0,0,.25)'; x.beginPath(); x.ellipse(6, 0, 14, 4, 0, 0, 7); x.fill();
    if (sub === 'pine') {
      x.fillStyle = '#4a2f1a'; x.fillRect(-2, -10, 4, 10);
      [[0, -52, 8], [0, -44, 11], [0, -35, 14], [0, -25, 17]].forEach(([cx, cy, w]) => { const g = x.createLinearGradient(-w, 0, w, 0); g.addColorStop(0, '#3f6e38'); g.addColorStop(0.5, '#2a5228'); g.addColorStop(1, '#142e16'); x.fillStyle = g; x.beginPath(); x.moveTo(cx, cy - 4); x.quadraticCurveTo(cx + w * 0.5, cy + 8, cx + w, cy + 15); x.lineTo(cx + w * 0.3, cy + 13); x.lineTo(cx - w * 0.3, cy + 15); x.lineTo(cx - w, cy + 14); x.quadraticCurveTo(cx - w * 0.5, cy + 8, cx, cy - 4); x.fill(); });
    } else if (sub === 'palm') {
      x.strokeStyle = '#6b4a2a'; x.lineWidth = 3.2; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(6, -22, 2, -44); x.stroke();
      x.fillStyle = '#3e7d2c'; for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; x.save(); x.translate(2, -44); x.rotate(a); x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(10, -6, 20, 4); x.quadraticCurveTo(10, -1, 0, 2); x.fill(); x.restore(); }
    } else if (sub === 'bush') {
      [[-6, -6, 8], [5, -7, 9], [0, -12, 8]].forEach(([cx, cy, r]) => { const g = x.createRadialGradient(cx - 3, cy - 3, 1, cx, cy, r); g.addColorStop(0, '#6a9a48'); g.addColorStop(1, '#2f5a26'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); });
    } else {
      // yaprak döken ağaç: gövde, dallar ve ışık alan çok katmanlı taç
      const tg = x.createLinearGradient(-3, 0, 3, 0); tg.addColorStop(0, '#3a2410'); tg.addColorStop(1, '#6a4a2a'); x.fillStyle = tg;
      x.beginPath(); x.moveTo(-3, 0); x.lineTo(-2, -20); x.lineTo(2, -20); x.lineTo(3, 0); x.fill();
      x.strokeStyle = '#4a3018'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(0, -16); x.lineTo(-7, -24); x.moveTo(0, -18); x.lineTo(6, -26); x.stroke();
      const blobs = [[-9, -26, 10], [9, -27, 10], [0, -37, 12], [-6, -34, 9], [7, -36, 9], [0, -26, 11], [-12, -31, 7], [12, -31, 7], [2, -44, 8]];
      blobs.forEach(([cx, cy, r]) => { const g = x.createRadialGradient(cx - r * 0.4, cy - r * 0.5, 1, cx, cy, r); g.addColorStop(0, '#8cbc5a'); g.addColorStop(0.55, '#4c7e32'); g.addColorStop(1, '#22441a'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); });
      x.fillStyle = 'rgba(200,240,140,.25)'; [[-4, -42, 3], [6, -40, 2.5], [-10, -32, 2]].forEach(([cx, cy, r]) => { x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); });
    }
    return c;
  }
  function rockSprite(s) {
    const c = mk(40 * s, 28 * s), x = c.getContext('2d'); x.translate(c.width / 2, c.height - 2); x.scale(s, s);
    const g = x.createLinearGradient(-14, -18, 14, 0); g.addColorStop(0, '#a49a8a'); g.addColorStop(1, '#4e4840'); x.fillStyle = g;
    x.beginPath(); x.moveTo(-16, 0); x.lineTo(-10, -14); x.lineTo(-2, -18); x.lineTo(8, -12); x.lineTo(16, 0); x.closePath(); x.fill();
    x.fillStyle = 'rgba(255,255,255,.12)'; x.beginPath(); x.moveTo(-10, -14); x.lineTo(-2, -18); x.lineTo(0, -8); x.closePath(); x.fill(); return c;
  }

  // Ev: ilerleme 0..1 → zemin, temel, iskelet, duvar, çatı, pencere, sancak
  function drawHouse(x, cx, cy, s, color, variant, prog, disabled) {
    const P = prog == null ? 1 : prog; const st = k => clamp((P - k / 7) * 7, 0, 1);
    const roofs = ['#b4462c', '#9c3a24', '#8a4a2a'], walls = ['#efe0c0', '#e6d2ac', '#ead8b8'];
    const w = 26 * s, h = 20 * s, dep = 12 * s, rh = 16 * s;
    x.save(); x.translate(cx, cy);
    x.fillStyle = 'rgba(0,0,0,.28)'; x.beginPath(); x.ellipse(6 * s, 2 * s, w * 0.9, 7 * s, 0, 0, 7); x.fill();
    if (st(0) > 0) { x.globalAlpha = st(0); x.fillStyle = '#8a6a44'; x.beginPath(); x.ellipse(0, 0, w * 0.75, 8 * s, 0, 0, 7); x.fill(); x.globalAlpha = 1; }
    if (st(1) > 0) { const t = st(1); x.fillStyle = '#8c8273'; x.fillRect(-w / 2, -4 * s * t, w, 4 * s * t); x.fillStyle = '#6e6658'; x.beginPath(); x.moveTo(w / 2, 0); x.lineTo(w / 2 + dep * 0.6, -dep * 0.5); x.lineTo(w / 2 + dep * 0.6, -dep * 0.5 - 4 * s * t); x.lineTo(w / 2, -4 * s * t); x.fill(); }
    const top = -4 * s - h;
    if (st(2) > 0 && st(3) < 1) { x.strokeStyle = '#6b4a24'; x.lineWidth = 2 * s; const t = st(2); [-w / 2 + 2 * s, 0, w / 2 - 2 * s].forEach(px => { x.beginPath(); x.moveTo(px, -4 * s); x.lineTo(px, -4 * s - h * t); x.stroke(); }); }
    if (st(3) > 0) {
      const t = st(3), hh = h * t;
      x.fillStyle = walls[variant % 3]; x.fillRect(-w / 2, -4 * s - hh, w, hh);
      x.fillStyle = Art.shade(walls[variant % 3], -0.22); x.beginPath(); x.moveTo(w / 2, -4 * s); x.lineTo(w / 2 + dep * 0.6, -4 * s - dep * 0.5); x.lineTo(w / 2 + dep * 0.6, -4 * s - dep * 0.5 - hh); x.lineTo(w / 2, -4 * s - hh); x.fill();
      x.strokeStyle = 'rgba(90,60,30,.55)'; x.lineWidth = 1.4 * s; x.strokeRect(-w / 2, -4 * s - hh, w, hh);
      x.beginPath(); x.moveTo(-w / 2, -4 * s - hh * 0.5); x.lineTo(w / 2, -4 * s - hh * 0.5); x.stroke();
    }
    if (st(4) > 0) {
      const t = st(4); x.globalAlpha = t;
      const rf = roofs[variant % 3];
      x.fillStyle = rf; x.beginPath(); x.moveTo(-w / 2 - 3 * s, top); x.lineTo(0 + dep * 0.3, top - rh); x.lineTo(w / 2 + 3 * s, top); x.closePath(); x.fill();
      x.fillStyle = Art.shade(rf, -0.3); x.beginPath(); x.moveTo(w / 2 + 3 * s, top); x.lineTo(dep * 0.3, top - rh); x.lineTo(dep * 0.3 + dep * 0.6, top - rh - dep * 0.5); x.lineTo(w / 2 + 3 * s + dep * 0.6, top - dep * 0.5); x.fill();
      x.strokeStyle = 'rgba(60,20,10,.35)'; x.lineWidth = 0.8 * s; for (let k = 1; k < 4; k++) { x.beginPath(); x.moveTo(-w / 2 + k * w / 4 - 3 * s, top); x.lineTo(dep * 0.3 - 2 * s + k * 1.5 * s, top - rh + 2 * s); x.stroke(); }
      x.strokeStyle = color; x.lineWidth = 2 * s; x.beginPath(); x.moveTo(dep * 0.3, top - rh); x.lineTo(dep * 0.9, top - rh - dep * 0.5); x.stroke(); // oyuncu rengi: mahya
      x.fillStyle = '#7a6a5a'; x.fillRect(w * 0.18, top - rh * 0.9, 4 * s, 8 * s); // baca
      x.globalAlpha = 1;
    }
    if (st(5) > 0) {
      x.globalAlpha = st(5);
      x.fillStyle = '#5a3a20'; x.fillRect(-3 * s, -4 * s - 10 * s, 6 * s, 10 * s);
      x.fillStyle = color; x.fillRect(-3.5 * s, -4 * s - 11 * s, 7 * s, 1.6 * s); // kapı süsü
      x.fillStyle = disabled ? '#3a2a20' : '#f3d27a'; x.fillRect(-w / 2 + 3 * s, -4 * s - h * 0.75, 5 * s, 5 * s); x.fillRect(w / 2 - 8 * s, -4 * s - h * 0.75, 5 * s, 5 * s);
      x.strokeStyle = '#7a5a34'; x.lineWidth = 1.2 * s; x.beginPath(); x.moveTo(-w / 2 - 6 * s, 2 * s); x.lineTo(-w / 2 - 6 * s, -4 * s); x.moveTo(-w / 2 - 12 * s, -2 * s); x.lineTo(-w / 2, -2 * s); x.stroke(); // çit
      x.globalAlpha = 1;
    }
    if (st(6) > 0) drawFlag(x, -w / 2 - 2 * s, top + 2 * s, s * 0.9, color, st(6));
    x.restore();
  }
  function drawFlag(x, px, py, s, color, t) {
    const now = performance.now() / 1000; const h = 18 * s * (t == null ? 1 : t);
    x.strokeStyle = '#3a2614'; x.lineWidth = 1.4 * s; x.beginPath(); x.moveTo(px, py); x.lineTo(px, py - h); x.stroke();
    if ((t == null ? 1 : t) < 0.5) return;
    x.fillStyle = color; x.beginPath(); x.moveTo(px, py - h);
    for (let k = 0; k <= 4; k++) x.lineTo(px + k * 2.6 * s, py - h + Math.sin(now * 5 + k) * 1.2 * s);
    for (let k = 4; k >= 0; k--) x.lineTo(px + k * 2.6 * s, py - h + 6 * s + Math.sin(now * 5 + k) * 1.2 * s);
    x.closePath(); x.fill();
  }
  function drawShipyard(x, cx, cy, s, color, prog, disabled) {
    const P = prog == null ? 1 : prog; const st = k => clamp((P - k / 4) * 4, 0, 1);
    x.save(); x.translate(cx, cy);
    x.fillStyle = 'rgba(0,0,0,.28)'; x.beginPath(); x.ellipse(6 * s, 2 * s, 34 * s, 9 * s, 0, 0, 7); x.fill();
    // platform
    x.fillStyle = '#7a5530'; x.fillRect(-30 * s, -4 * s, 60 * s, 6 * s * st(0));
    // atölye
    if (st(1) > 0) {
      const t = st(1); x.fillStyle = '#5e4024'; x.fillRect(-28 * s, -4 * s - 22 * s * t, 30 * s, 22 * s * t);
      x.fillStyle = '#4a3018'; x.fillRect(-20 * s, -4 * s - 14 * s * t, 12 * s, 14 * s * t);
      if (t > 0.9) { x.fillStyle = '#8a5a2a'; x.beginPath(); x.moveTo(-31 * s, -26 * s); x.lineTo(-13 * s, -38 * s); x.lineTo(5 * s, -26 * s); x.fill(); x.strokeStyle = color; x.lineWidth = 2 * s; x.beginPath(); x.moveTo(-31 * s, -26 * s); x.lineTo(5 * s, -26 * s); x.stroke(); }
    }
    // vinç
    if (st(2) > 0) { const t = st(2); x.strokeStyle = '#4a3018'; x.lineWidth = 2.4 * s; x.beginPath(); x.moveTo(20 * s, -4 * s); x.lineTo(20 * s, -4 * s - 40 * s * t); x.lineTo(20 * s - 22 * s * t, -4 * s - 40 * s * t); x.moveTo(20 * s, -30 * s * t); x.lineTo(10 * s, -44 * s * t); x.stroke(); x.lineWidth = 1; x.beginPath(); x.moveTo(20 * s - 20 * s * t, -44 * s * t); x.lineTo(20 * s - 20 * s * t, -24 * s * t); x.stroke(); }
    // gemi iskeleti
    if (st(3) > 0) { x.strokeStyle = '#9a6a3a'; x.lineWidth = 1.6 * s; x.globalAlpha = st(3); x.beginPath(); x.moveTo(4 * s, -6 * s); x.quadraticCurveTo(14 * s, -2 * s, 28 * s, -6 * s); x.stroke(); for (let k = 0; k < 5; k++) { const px = 6 * s + k * 5 * s; x.beginPath(); x.moveTo(px, -5 * s); x.lineTo(px + 1 * s, -14 * s); x.stroke(); } x.globalAlpha = 1; }
    if (st(3) >= 1) drawFlag(x, -28 * s, -26 * s, s * 0.9, color, 1);
    if (disabled) drawDisabled(x, s);
    x.restore();
  }
  function drawDisabled(x, s) {
    const t = performance.now() / 1000;
    for (let k = 0; k < 4; k++) { const a = (t * 0.6 + k / 4) % 1; x.fillStyle = `rgba(60,55,50,${0.45 * (1 - a)})`; x.beginPath(); x.arc((k - 1.5) * 6 * s + Math.sin(t + k) * 3 * s, -20 * s - a * 34 * s, (5 + a * 9) * s, 0, 7); x.fill(); }
    x.fillStyle = '#e2572a'; x.beginPath(); x.moveTo(-4 * s, -8 * s); x.quadraticCurveTo(-8 * s, -18 * s - Math.sin(t * 9) * 2 * s, 0, -24 * s); x.quadraticCurveTo(6 * s, -16 * s, 4 * s, -8 * s); x.fill();
  }
  function drawPier(x, cx, cy, dir, s, color, prog, disabled) {
    // dir: denize bakan birim vektör (zemin koordinatı); pier zeminde çizilir
    const P = prog == null ? 1 : prog; const L = 52 * s * clamp(P * 1.4, 0, 1), Wd = 13 * s;
    const ex = dir.x * L, ey = dir.y * L * K, px = -dir.y * Wd / 2, py = dir.x * Wd / 2 * K;
    x.save(); x.translate(cx, cy);
    // kazıklar
    x.fillStyle = '#3e2810';
    for (let k = 1; k <= 4; k++) { const t = k / 4; if (t * 52 * s > L + 1) continue; [1, -1].forEach(sg => { x.fillRect(ex * t + px * sg - 1.5 * s, ey * t + py * sg, 3 * s, 9 * s); }); }
    // platform
    x.fillStyle = '#9a6a38'; x.beginPath(); x.moveTo(px, py); x.lineTo(ex + px, ey + py); x.lineTo(ex - px, ey - py); x.lineTo(-px, -py); x.closePath(); x.fill();
    x.strokeStyle = 'rgba(60,35,15,.6)'; x.lineWidth = 1;
    for (let k = 1; k < 10; k++) { const t = k / 10; if (t * 52 * s > L) break; x.beginPath(); x.moveTo(ex * t + px, ey * t + py); x.lineTo(ex * t - px, ey * t - py); x.stroke(); }
    if (P > 0.7) {
      // fıçı, kasa, depo, sancak
      x.fillStyle = '#6b4424'; x.fillRect(-px * 0.2 - 6 * s, -py * 0.2 - 10 * s, 9 * s, 8 * s);
      x.fillStyle = '#7a4a22'; x.beginPath(); x.ellipse(ex * 0.35 + px * 0.5, ey * 0.35 + py * 0.5 - 4 * s, 3.5 * s, 4.5 * s, 0, 0, 7); x.fill();
      x.strokeStyle = '#3a2410'; x.beginPath(); x.moveTo(ex * 0.35 + px * 0.5 - 3.5 * s, ey * 0.35 + py * 0.5 - 4 * s); x.lineTo(ex * 0.35 + px * 0.5 + 3.5 * s, ey * 0.35 + py * 0.5 - 4 * s); x.stroke();
      // halat
      x.strokeStyle = '#c9a874'; x.lineWidth = 1.2 * s; x.beginPath(); x.moveTo(ex * 0.9 + px, ey * 0.9 + py); x.quadraticCurveTo(ex * 0.95 + px * 1.6, ey * 0.95 + py * 1.6 + 6 * s, ex + px * 1.2, ey + py * 1.2 + 3 * s); x.stroke();
      drawFlag(x, ex * 0.85 - px, ey * 0.85 - py, s * 0.9, color, 1);
    }
    if (disabled) { x.translate(ex * 0.4, ey * 0.4); drawDisabled(x, s); }
    x.restore();
  }
  function drawShip(x, cx, cy, s, color, heading, opts) {
    opts = opts || {}; const t = performance.now() / 1000 + (opts.phase || 0);
    const bob = opts.still ? 0 : Math.sin(t * 1.6) * 1.4 * s, roll = opts.roll || (opts.still ? 0 : Math.sin(t * 1.3) * 0.03);
    const flip = heading < 0 ? -1 : 1, prog = opts.prog == null ? 1 : opts.prog;
    x.save(); x.translate(cx, cy + bob + (opts.sink || 0)); x.rotate(roll); x.scale(flip, 1);
    if (opts.alpha != null) x.globalAlpha = opts.alpha;
    // su gölgesi
    x.fillStyle = 'rgba(0,20,40,.3)'; x.beginPath(); x.ellipse(0, 4 * s, 34 * s, 7 * s, 0, 0, 7); x.fill();
    // gövde
    const hg = x.createLinearGradient(0, -6 * s, 0, 10 * s); hg.addColorStop(0, '#7a5129'); hg.addColorStop(1, '#3e2512');
    x.fillStyle = hg; x.beginPath(); x.moveTo(-32 * s, -6 * s); x.lineTo(30 * s, -8 * s); x.quadraticCurveTo(36 * s, -8 * s, 38 * s, -12 * s); x.lineTo(26 * s, 6 * s); x.quadraticCurveTo(0, 12 * s, -26 * s, 6 * s); x.closePath(); x.fill();
    x.strokeStyle = 'rgba(30,15,5,.6)'; x.lineWidth = 0.8 * s; [-1, 2].forEach(o => { x.beginPath(); x.moveTo(-30 * s, o * s); x.quadraticCurveTo(0, (o + 6) * s, 30 * s, (o - 3) * s); x.stroke(); });
    x.fillStyle = '#c9a050'; x.fillRect(-30 * s, -7 * s, 60 * s, 1.4 * s);
    x.fillStyle = '#1e1208'; for (let k = 0; k < 5; k++) x.fillRect((-20 + k * 9) * s, -3 * s, 3.4 * s, 2.6 * s); // top bölmeleri
    x.fillStyle = '#6b4424'; x.fillRect(-32 * s, -12 * s, 10 * s, 6 * s); // kıç kasarası
    if (prog > 0.35) {
      const mt = clamp((prog - 0.35) / 0.3, 0, 1);
      x.strokeStyle = '#3a2614'; x.lineWidth = 2.2 * s; x.beginPath(); x.moveTo(-6 * s, -7 * s); x.lineTo(-6 * s, (-7 - 50 * mt) * s); x.moveTo(14 * s, -7 * s); x.lineTo(14 * s, (-7 - 40 * mt) * s); x.moveTo(30 * s, -9 * s); x.lineTo(46 * s, -20 * s); x.stroke();
      // halatlar
      if (mt >= 1) { x.strokeStyle = 'rgba(60,40,20,.7)'; x.lineWidth = 0.6 * s; x.beginPath(); x.moveTo(-6 * s, -57 * s); x.lineTo(-30 * s, -8 * s); x.moveTo(-6 * s, -57 * s); x.lineTo(14 * s, -47 * s); x.lineTo(46 * s, -20 * s); x.stroke(); }
    }
    if (prog > 0.7 && !opts.torn) {
      const sw = Math.sin(t * 2.2) * 1.5 * s, st2 = clamp((prog - 0.7) / 0.25, 0, 1);
      const sail = (mx, top, w, h) => { const g = x.createLinearGradient(mx - w, 0, mx + w, 0); g.addColorStop(0, '#d9ccaa'); g.addColorStop(0.5, '#f6efd9'); g.addColorStop(1, '#cdbf9a'); x.fillStyle = g;
        x.beginPath(); x.moveTo(mx - w, top); x.quadraticCurveTo(mx + sw, top - 2 * s, mx + w, top); x.quadraticCurveTo(mx + w + 4 * s + sw, top + h / 2, mx + w, top + h * st2); x.quadraticCurveTo(mx + sw * 0.5, top + h * st2 + 3 * s, mx - w, top + h * st2); x.quadraticCurveTo(mx - w + 4 * s + sw, top + h / 2, mx - w, top); x.fill(); };
      sail(-6 * s, -54 * s, 15 * s, 22 * s); sail(-6 * s, -30 * s, 18 * s, 20 * s); sail(14 * s, -44 * s, 12 * s, 18 * s); sail(14 * s, -24 * s, 14 * s, 15 * s);
      x.fillStyle = '#efe4c8'; x.beginPath(); x.moveTo(30 * s, -10 * s); x.lineTo(44 * s, -20 * s); x.lineTo(34 * s, -10 * s); x.fill();
    }
    if (opts.torn) { x.fillStyle = 'rgba(220,205,170,.8)'; x.beginPath(); x.moveTo(-20 * s, -52 * s); x.lineTo(4 * s, -50 * s); x.lineTo(-2 * s, -40 * s); x.lineTo(-14 * s, -36 * s); x.fill(); }
    if (prog >= 1) { x.scale(flip, 1); const fx = -6 * s * flip; drawFlag(x, fx, -56 * s, s * 0.95, color, 1); }
    x.restore();
  }

  // ------------------------------------------------------------ gerçekçi minyatür görselleri (fiziksel oyunun parçaları)
  const SPR = {};
  ['ev', 'yol', 'liman', 'tersane', 'gemi'].forEach(n => { const i = new Image(); const p = 'assets/sprite_' + n + '.png'; i.src = (window.ISSIZ_ASSETS && window.ISSIZ_ASSETS[p]) || p; SPR[n] = i; });
  const sprOk = n => SPR[n].complete && SPR[n].naturalWidth > 0;
  // tabanı (cx, cy) noktasında, genişliği w olan görseli çizer; prog: aşağıdan yukarı inşa
  function drawSprite(x, n, cx, cy, w, o) {
    o = o || {}; const img = SPR[n]; if (!sprOk(n)) return false;
    const h = w * img.naturalHeight / img.naturalWidth, prog = o.prog == null ? 1 : clamp(o.prog, 0, 1);
    x.save(); x.translate(cx, cy); if (o.rot) x.rotate(o.rot); if (o.flip) x.scale(-1, 1);
    if (o.alpha != null) x.globalAlpha *= o.alpha;
    if (prog < 1) { x.beginPath(); x.rect(-w, -h * prog, w * 2, h * prog + 2); x.clip(); }
    if (o.filter) x.filter = o.filter;
    x.drawImage(img, -w / 2, -h, w, h);
    x.restore(); return h;
  }
  function scaffold(x, cx, cy, w, h, prog) {
    x.save(); x.strokeStyle = 'rgba(120,80,40,.85)'; x.lineWidth = Math.max(1, w * 0.025);
    const top = cy - h * Math.min(1, prog + 0.25);
    [-0.42, 0, 0.42].forEach(f => { x.beginPath(); x.moveTo(cx + w * f, cy); x.lineTo(cx + w * f, top); x.stroke(); });
    for (let k = 1; k <= 3; k++) { const yy = cy - (cy - top) * k / 3.2; x.beginPath(); x.moveTo(cx - w * 0.45, yy); x.lineTo(cx + w * 0.45, yy); x.stroke(); }
    x.restore();
  }
  function drawShipSprite(x, cx, cy, s, color, heading, o) {
    o = o || {}; const t = performance.now() / 1000 + (o.phase || 0);
    const bob = o.still ? 0 : Math.sin(t * 1.6) * 1.6 * s, roll = (o.roll || 0) + (o.still ? 0 : Math.sin(t * 1.3) * 0.035);
    const w = 74 * s, flip = heading < 0;
    x.save(); x.translate(cx, cy + bob + (o.sink || 0));
    if (o.alpha != null) x.globalAlpha = o.alpha;
    x.fillStyle = 'rgba(0,25,45,.32)'; x.beginPath(); x.ellipse(0, 3 * s, w * 0.46, w * 0.09, 0, 0, 7); x.fill();
    if (!o.still) { x.strokeStyle = 'rgba(235,248,255,.5)'; x.lineWidth = 1.2; x.beginPath(); x.ellipse(0, 4 * s, w * 0.5 + Math.sin(t * 2) * 2, w * 0.1, 0, 0, 7); x.stroke(); }
    x.rotate(roll);
    const h = drawSprite(x, 'gemi', 0, 6 * s, w, { flip, prog: o.prog, filter: o.torn ? 'brightness(.75) saturate(.8)' : null });
    if (h && (o.prog == null || o.prog >= 1)) { const mx = (flip ? -1 : 1) * w * -0.02; x.save(); x.translate(mx, 6 * s - h * 0.98); drawFlag(x, 0, 0, s * 1.05, color, 1); x.restore(); }
    if (!h) { x.restore(); drawShip(x, cx, cy, s, color, heading, o); return; }
    if (o.torn) { for (let k = 0; k < 3; k++) { const a = ((t * 0.5 + k / 3) % 1); x.fillStyle = `rgba(70,65,60,${0.4 * (1 - a)})`; x.beginPath(); x.arc(w * 0.1 + Math.sin(t + k) * 3, -h * 0.4 - a * 30 * s, (4 + a * 8) * s, 0, 7); x.fill(); } }
    x.restore();
  }

  // ------------------------------------------------------------ Board sınıfı
  function Board(canvas, opts) {
    const self = this; opts = opts || {};
    this.canvas = canvas; this.ctx = canvas.getContext('2d');
    this.quality = opts.quality || 'orta';
    this.cam = { x: WORLD_W / 2, y: WORLD_H * K / 2, z: 0.6 }; this.camT = null;
    this.view = null; this.hl = {}; this.ghost = null; this.fx = []; this.ghostShips = []; this.anim = { struct: {}, shipPos: {}, shipMove: {}, shipProd: {} };
    this.highlightShip = null; this.selShip = null; this.clouds = []; this.gulls = [];
    for (let i = 0; i < 6; i++) this.clouds.push({ x: Math.random() * WORLD_W, y: Math.random() * WORLD_H, s: 0.7 + Math.random() * 0.8, v: 6 + Math.random() * 8 });
    for (let i = 0; i < 5; i++) this.gulls.push({ x: Math.random() * WORLD_W, y: Math.random() * WORLD_H, a: Math.random() * 6.28, v: 30 + Math.random() * 20, ph: Math.random() * 6 });
    this.build();
    this.resize(); window.addEventListener('resize', () => this.resize());
    this.fitAll();
    const loop = (t) => { if (!document.hidden) this.draw(t); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
  Board.prototype.build = function () {
    const q = this.quality === 'yuksek' ? 1 : this.quality === 'orta' ? 0.8 : 0.55;
    this.q = q;
    this.islands = ALL_ISL.map((_, i) => buildIsland(i, q));
    this.seaEdge = null; this.sea = buildSea(this.islands, this.quality === 'dusuk' ? 0.22 : 0.3);
    this.waveTile = buildWaveTile();
    this.treeSprites = {}; ['pine', 'broad', 'palm', 'bush'].forEach(t => { this.treeSprites[t] = vividCanvas(treeSprite(t, 1.4), 1.35, 1.12, 4); });
    this.rockSprite = rockSprite(1.3);
    this.sparkles = Array.from({ length: 70 }, () => ({ x: Math.random() * WORLD_W, y: Math.random() * WORLD_H, p: Math.random() * 6.28, s: 0.5 + Math.random() }));
  };
  Board.prototype.setQuality = function (q) { if (q === this.quality) return; this.quality = q; this.build(); this.resize(); };
  Board.prototype.resize = function () {
    const dprMax = this.quality === 'yuksek' ? 2 : this.quality === 'orta' ? 1.5 : 1;
    const dpr = Math.min(window.devicePixelRatio || 1, dprMax); this.dpr = dpr;
    const r = this.canvas.getBoundingClientRect(); this.W = r.width; this.H = r.height;
    this.canvas.width = Math.round(r.width * dpr); this.canvas.height = Math.round(r.height * dpr);
    this.clampCam();
  };
  // Ekranın panellerle kapanmayan bölümü (üst oyuncu şeridi, alt el rafı, açık danışman paneli)
  Board.prototype.setInsets = function (ins) { this.ins = Object.assign({ t: 0, b: 0, l: 0, r: 0 }, ins); this.clampCam(); };
  Board.prototype.inner = function () { const i = this.ins || { t: 0, b: 0, l: 0, r: 0 }; return { l: i.l, r: i.r, t: i.t, b: i.b, w: Math.max(120, this.W - i.l - i.r), h: Math.max(120, this.H - i.t - i.b) }; };
  Board.prototype.minZoom = function () { const n = this.inner(); return Math.min(n.w / (WORLD_W * 1.02), n.h / (WORLD_H * K * 1.02)); };
  Board.prototype.fitAll = function () { const z = this.minZoom(), n = this.inner(); this.cam = { x: WORLD_W / 2 - (n.l - n.r) / 2 / z, y: WORLD_H * K / 2 - (n.t - n.b) / 2 / z, z }; this.clampCam(); };
  Board.prototype.clampCam = function () {
    const c = this.cam; const mz = this.minZoom(); c.z = clamp(c.z, mz, 2); const n = this.inner();
    // dünyanın kenarı, panellerin iç kenarına kadar gelebilir: köşedeki adalar da serbest alana taşınabilir
    const xmin = (this.W / 2 - n.l) / c.z, xmax = WORLD_W - (this.W / 2 - n.r) / c.z;
    const ymin = (this.H / 2 - n.t) / c.z, ymax = WORLD_H * K - (this.H / 2 - n.b) / c.z;
    c.x = xmin > xmax ? (xmin + xmax) / 2 : clamp(c.x, xmin, xmax);
    c.y = ymin > ymax ? (ymin + ymax) / 2 : clamp(c.y, ymin, ymax);
  };
  Board.prototype.focus = function (wx, wy, z) { z = z || Math.max(this.cam.z, this.minZoom() * 1.9); const n = this.inner(); this.camT = { x: wx - (n.l - n.r) / 2 / z, y: wy * K - (n.t - n.b) / 2 / z, z, t0: performance.now(), from: Object.assign({}, this.cam) }; };
  // Adayı serbest alana sığdır: adanın kendi genişliğine göre yakınlaş
  Board.prototype.fitIsland = function (i, pad) {
    const cells = i < 4 ? R.MAP.land[i] : [R.cellId(R.CENTER.c, R.CENTER.r)]; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    cells.forEach(c => { const p = CENTERS[c]; x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); });
    const m = (pad || 1.6) * S, n = this.inner(); const w = x1 - x0 + m * 2, h = (y1 - y0 + m * 2) * K;
    const z = clamp(Math.min(n.w / w, n.h / h), this.minZoom(), 1.6);
    this.focus((x0 + x1) / 2, (y0 + y1) / 2, z);
  };
  // Verilen hücreleri (ör. kart hedefleri) serbest alana sığdır
  Board.prototype.fitCells = function (cells, pad) {
    if (!cells.length) return; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    cells.forEach(c => { const p = CENTERS[c]; if (!p) return; x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); });
    const m = (pad || 1.6) * S, n = this.inner(); const w = x1 - x0 + m * 2, h = (y1 - y0 + m * 2) * K;
    this.focus((x0 + x1) / 2, (y0 + y1) / 2 - (pad && pad > 2 ? S * 0.5 : 0), clamp(Math.min(n.w / w, n.h / h), this.minZoom(), 1.6));
  };
  Board.prototype.focusIsland = function (i, z) { const isl = ALL_ISL[i]; const c = CENTERS[R.cellId(isl.c, isl.r)]; this.focus(c.x, c.y, z); };
  Board.prototype.pan = function (dx, dy) { this.camT = null; this.cam.x -= dx / this.cam.z; this.cam.y -= dy / this.cam.z; this.clampCam(); };
  Board.prototype.zoomAt = function (f, sx, sy) {
    this.camT = null; const before = this.screenToWorld(sx, sy); this.cam.z *= f; this.clampCam();
    const after = this.screenToWorld(sx, sy); this.cam.x += before.x - after.x; this.cam.y += (before.y - after.y) * K; this.clampCam();
  };
  Board.prototype.w2s = function (wx, wy) { return { x: (wx - this.cam.x) * this.cam.z + this.W / 2, y: (wy * K - this.cam.y) * this.cam.z + this.H / 2 }; };
  Board.prototype.screenToWorld = function (sx, sy) { return { x: (sx - this.W / 2) / this.cam.z + this.cam.x, y: ((sy - this.H / 2) / this.cam.z + this.cam.y) / K }; };
  Board.prototype.cellAt = function (sx, sy) {
    const w = this.screenToWorld(sx, sy); const id = nearestCell(w.x, w.y); const c = CENTERS[id];
    return Math.hypot(c.x - w.x, c.y - w.y) < S * 1.05 ? id : -1;
  };
  Board.prototype.cellScreen = function (id) { const c = CENTERS[id]; return this.w2s(c.x, c.y); };
  Board.prototype.shipScreenPos = function (sh) { const p = this.anim.shipPos[sh.id]; if (p) return this.w2s(p.x, p.y); return null; };
  Board.prototype.shipAtScreen = function (sx, sy) {
    if (!this.view) return null; let best = null, bd = 1e9;
    this.view.ships.forEach(sh => { const p = this.anim.shipPos[sh.id]; if (!p) return; const s = this.w2s(p.x, p.y - 18); const d = Math.hypot(s.x - sx, s.y - sy); if (d < 34 * this.cam.z * 1.4 + 10 && d < bd) { bd = d; best = sh; } });
    return best;
  };
  Board.prototype.portDir = function (cell) {
    const sea = R.neighbors(cell).filter(R.isSea); const c = CENTERS[cell]; let dx = 0, dy = 0;
    sea.forEach(n => { dx += CENTERS[n].x - c.x; dy += CENTERS[n].y - c.y; }); const l = Math.hypot(dx, dy) || 1; return { x: dx / l, y: dy / l };
  };
  Board.prototype.portTip = function (cell) { const d = this.portDir(cell), c = CENTERS[cell]; return { x: c.x + d.x * 58, y: c.y + d.y * 58 }; };

  // Yeni durum + olaylar (animasyonlar)
  Board.prototype.setView = function (view, events, animate) {
    const prev = this.view; this.view = view; const now = performance.now();
    const shipPos = this.anim.shipPos; const seen = {};
    // gemi konumları
    view.ships.forEach(sh => {
      seen[sh.id] = 1; let target;
      if (sh.cell != null) target = CENTERS[sh.cell];
      else { const port = view.structures.find(s => s.id === sh.inPort); if (port) { const tip = this.portTip(port.cell); const k = view.ships.filter(o => o.inPort === sh.inPort).indexOf(sh); target = { x: tip.x + k * 10, y: tip.y + k * 8 }; } }
      if (!target) return;
      if (!shipPos[sh.id]) shipPos[sh.id] = { x: target.x, y: target.y, h: 1 };
      else if (!animate) { shipPos[sh.id].x = target.x; shipPos[sh.id].y = target.y; }
    });
    Object.keys(shipPos).forEach(id => { if (!seen[id]) delete shipPos[id]; });
    if (!animate || !events) return;
    events.forEach((e, k) => {
      const delay = k * 120;
      if (e.type === 'build') { this.anim.struct[e.id] = now + delay; const c = CENTERS[e.cell]; if (c) { this.celebrate(c, now + delay + 420, ['#ffd86a', '#fff2b0', '#ffb347']); if (R.POINTS[e.kind]) this.label(c, '+' + R.POINTS[e.kind], '#ffe27a', now + delay + 650, 1700); } }
      if (e.type === 'produce') { this.anim.shipProd[e.ship] = now + delay; const port = view.structures.find(s => s.id === e.port); const yard = view.structures.find(s => s.owner === e.p && s.type === 'tersane'); if (yard) { this.celebrate(CENTERS[yard.cell], now + delay + 300, ['#ffd86a', '#bfe8ff', '#fff2b0']); this.label(CENTERS[yard.cell], '+' + R.POINTS.gemi + ' ⛵', '#ffe27a', now + delay + 600, 1800); } }
      if (e.type === 'move' && e.path) {
        const pts = e.path.map(c => { if (c == null) return null; return CENTERS[c]; }).filter(Boolean);
        if (e.from == null && prev) { const sh = prev.ships.find(s => s.id === e.ship); const port = sh && view.structures.find(s => s.id === sh.inPort); if (port) pts[0] = this.portTip(port.cell); }
        this.anim.shipMove[e.ship] = { pts, t0: now + delay, dur: 520 * Math.max(1, pts.length - 1) };
      }
      if (e.type === 'attack') { this.attackFx(e, prev || view, now + delay); }
      if (e.type === 'hit') { const p = shipPos[e.ship]; if (p) this.label(p, e.hp > 0 ? 'İSABET! ' + e.hp + ' can kaldı' : 'İSABET!', '#ffb27a', now + delay + 700); }
      if (e.type === 'sink') { const ps = prev && prev.ships.find(s => s.id === e.ship); const pos = shipPos[e.ship] || (ps && ps.cell != null ? CENTERS[ps.cell] : null); if (pos) this.label(pos, 'BATTI!', '#ff6a5a', now + delay + 1100, 2800); }
      if (e.type === 'sabotage') this.label(CENTERS[e.cell], 'HASAR!', '#ffb27a', now + delay + 650);
      if (e.type === 'destroy') { this.blast(CENTERS[e.cell], now + delay + 400); this.label(CENTERS[e.cell], 'YIKILDI!', '#ff6a5a', now + delay + 650); }
      if (e.type === 'shield') this.label(CENTERS[e.cell] || { x: 0, y: 0 }, '🛡 SAVUNULDU', '#a8dcff', now + delay + 650, 2800);
      if (e.type === 'blockade') { const pt = view.structures.find(s => s.id === e.port); if (pt) this.label(this.portTip(pt.cell), '⛓ ABLUKA', '#ffd27a', now + delay + 300); }
      if (e.type === 'blockadeEnd') { const p = shipPos[e.ship]; if (p) this.label(p, '⛓ ABLUKA BİTTİ', '#ffd27a', now + delay + 200, 2600); }
      if (e.type === 'freeze') { const p = shipPos[e.ship]; if (p) { this.ring(p, e.slow ? '#c8e07a' : '#ff9a6a'); this.label(p, e.slow ? '🐢 YAVAŞLADI' : '⛓ KİLİTLENDİ', '#ffd27a', now + delay + 300, 2800); } }
      if (e.type === 'hit') { const p = shipPos[e.ship]; if (p) { this.boom(p, now + delay + 650); } }
      if (e.type === 'sink') {
        const ps = (prev && prev.ships.find(s => s.id === e.ship)); const pos = shipPos[e.ship] || (ps && ps.cell != null ? CENTERS[ps.cell] : null) || (e.cell != null ? CENTERS[e.cell] : null);
        if (pos) this.ghostShips.push({ x: pos.x, y: pos.y, color: this.colorOf(e.p), t0: now + delay + 900, h: (shipPos[e.ship] && shipPos[e.ship].h) || 1 });
      }
      if (e.type === 'blockade') { const pt = view.structures.find(s => s.id === e.port); if (pt) this.spark(this.portTip(pt.cell), '#ff6a4a', 26); }
      if (e.type === 'sabotage') this.spark(CENTERS[e.cell], '#ff7a3a', 30, true);
      if (e.type === 'shield') this.ring(CENTERS[e.cell], '#9fd2ff');
      if (e.type === 'shieldUp' && e.ship) { const p = shipPos[e.ship]; if (p) this.ring(p, '#9fd2ff'); }
      if (e.type === 'repair') { const p = e.ship ? shipPos[e.ship] : (view.structures.find(s => s.id === e.struct) ? CENTERS[view.structures.find(s => s.id === e.struct).cell] : null); if (p) { this.celebrate(p, now + delay, ['#9fffb0', '#d6ffe0', '#5fe08a']); this.label(p, '🔧 ONARILDI', '#b6ffc8', now + delay + 300, 1800); } }
    });
  };
  Board.prototype.colorOf = function (pi) { const v = this.view; if (!v || !v.players[pi]) return '#888'; return R.FACTIONS[v.players[pi].faction].color; };
  // Kurulum kutlaması: toz bulutu + altın kıvılcımlar + yükselen halka
  Board.prototype.celebrate = function (p, t0, cols) {
    this.fx.push({ kind: 'ring', x: p.x, y: p.y + 6, color: cols[0], t0, life: 700 });
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; this.fx.push({ kind: 'smoke', x: p.x + Math.cos(a) * 14, y: p.y + 4, vx: Math.cos(a) * 40, vy: -10 - Math.random() * 20, t0: t0 - 200 + Math.random() * 80, life: 700 + Math.random() * 300 }); }
    for (let i = 0; i < 18; i++) this.fx.push({ kind: 'star', x: p.x + (Math.random() - 0.5) * 30, y: p.y - 18, vx: (Math.random() - 0.5) * 120, vy: -70 - Math.random() * 110, t0: t0 + Math.random() * 160, life: 900 + Math.random() * 600, color: cols[i % cols.length] });
  };
  Board.prototype.spark = function (p, color, n, smoke) {
    const now = performance.now();
    for (let i = 0; i < n; i++) this.fx.push({ kind: smoke && i % 2 ? 'smoke' : 'spark', x: p.x, y: p.y - 10, vx: (Math.random() - 0.5) * 80, vy: -40 - Math.random() * 80, t0: now + Math.random() * 120, life: 900 + Math.random() * 700, color });
  };
  Board.prototype.label = function (p, text, color, t0, life) { this.fx.push({ kind: 'label', x: p.x, y: p.y, text, color, t0: t0 || performance.now(), life: life || 2400 }); };
  Board.prototype.blast = function (p, t0) { this.fx.push({ kind: 'blast', x: p.x, y: p.y - 10, t0, life: 700 }); for (let i = 0; i < 16; i++) this.fx.push({ kind: i % 2 ? 'smoke' : 'spark', x: p.x, y: p.y - 12, vx: (Math.random() - 0.5) * 140, vy: -50 - Math.random() * 110, t0: t0 + Math.random() * 100, life: 1000 + Math.random() * 700, color: '#ff8a3a' }); this.shakeT = t0; };
  Board.prototype.ring = function (p, color) { this.fx.push({ kind: 'ring', x: p.x, y: p.y, t0: performance.now(), life: 1000, color }); };
  Board.prototype.boom = function (p, t0) {
    for (let i = 0; i < 22; i++) this.fx.push({ kind: i % 3 === 0 ? 'wood' : i % 3 === 1 ? 'smoke' : 'splash', x: p.x + (Math.random() - 0.5) * 20, y: p.y - 14, vx: (Math.random() - 0.5) * 120, vy: -60 - Math.random() * 90, t0, life: 900 + Math.random() * 600, color: '#fff' });
    this.fx.push({ kind: 'flash', x: p.x, y: p.y - 20, t0, life: 260 });
    if (this.onSound) setTimeout(() => this.onSound('hit'), Math.max(0, t0 - performance.now()));
  };
  Board.prototype.attackFx = function (e, v, t0) {
    const from = this.anim.shipPos[e.ship] || (e.from != null ? CENTERS[e.from] : null);
    const to = e.target ? (this.anim.shipPos[e.target] || CENTERS[e.to]) : (e.to != null ? CENTERS[e.to] : null);
    if (!from || !to) return;
    if (this.anim.shipPos[e.ship]) this.anim.shipPos[e.ship].h = to.x >= from.x ? 1 : -1;
    for (let k = 0; k < 3; k++) {
      this.fx.push({ kind: 'flash', x: from.x + (to.x - from.x) * 0.08, y: from.y - 6, t0: t0 + k * 140, life: 220 });
      this.fx.push({ kind: 'smoke', x: from.x + (to.x - from.x) * 0.1, y: from.y - 8, vx: (to.x - from.x) * 0.1, vy: -20, t0: t0 + k * 140, life: 1400, color: '#ddd' });
      this.fx.push({ kind: 'ball', x: from.x, y: from.y - 8, tx: to.x, ty: to.y - 10, t0: t0 + k * 140, life: 520 });
      this.fx.push({ kind: 'splash', x: to.x + (Math.random() - 0.5) * 30, y: to.y + 4, vx: 0, vy: -70, t0: t0 + 520 + k * 140, life: 700 });
    }
    if (!e.target) this.blast(to, t0 + 560);
    if (this.onSound) setTimeout(() => this.onSound('cannon'), Math.max(0, t0 - performance.now()));
  };

  // ------------------------------------------------------------ çizim döngüsü
  Board.prototype.draw = function (tms) {
    const x = this.ctx, v = this.view, now = performance.now(), t = now / 1000;
    if (this.camT) { const a = clamp((now - this.camT.t0) / 700, 0, 1), e = a < 0.5 ? 2 * a * a : 1 - Math.pow(-2 * a + 2, 2) / 2;
      this.cam.x = lerp(this.camT.from.x, this.camT.x, e); this.cam.y = lerp(this.camT.from.y, this.camT.y, e); this.cam.z = lerp(this.camT.from.z, this.camT.z, e); this.clampCam(); if (a >= 1) this.camT = null; }
    x.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    x.fillStyle = '#0a2238'; x.fillRect(0, 0, this.W, this.H);
    if (this.shakeT && now > this.shakeT && now - this.shakeT < 380) { const k = 1 - (now - this.shakeT) / 380; x.translate((Math.random() - 0.5) * 9 * k, (Math.random() - 0.5) * 7 * k); }
    const z = this.cam.z;
    // zemin dönüşümü (foreshortening)
    x.save(); x.translate(this.W / 2, this.H / 2); x.scale(z, z * K); x.translate(-this.cam.x, -this.cam.y / K);
    x.imageSmoothingEnabled = true;
    // harita dışı: kenardaki derin deniz rengiyle dolar (dalgalar üstüne de uzanır), kenar görünmez
    if (!this.seaEdge) { try { const sc = this.sea.can, g = sc.getContext('2d'); const w = sc.width, h = sc.height, d = [g.getImageData(0, 0, w, 3).data, g.getImageData(0, h - 3, w, 3).data, g.getImageData(0, 0, 3, h).data, g.getImageData(w - 3, 0, 3, h).data]; let r = 0, gg = 0, bb = 0, n = 0; d.forEach(a => { for (let i = 0; i < a.length; i += 4) { r += a[i]; gg += a[i + 1]; bb += a[i + 2]; n++; } }); this.seaEdge = `rgb(${r / n | 0},${gg / n | 0},${bb / n | 0})`; } catch (e) { this.seaEdge = '#0d3550'; } }
    x.fillStyle = this.seaEdge; x.fillRect(-WORLD_W, -WORLD_H, WORLD_W * 3, WORLD_H * 3);
    x.drawImage(this.sea.can, 0, 0, WORLD_W, WORLD_H);
    // dalgalar
    if (this.quality !== 'dusuk') {
      const pat = x.createPattern(this.waveTile, 'repeat');
      x.save(); x.beginPath(); x.rect(-WORLD_W, -WORLD_H, WORLD_W * 3, WORLD_H * 3); x.clip();
      x.globalAlpha = 0.22; x.globalCompositeOperation = 'lighter';
      x.save(); x.translate((t * 7) % 256, (t * 3) % 256); x.fillStyle = pat; x.fillRect(-WORLD_W - 256, -WORLD_H - 256, WORLD_W * 3 + 512, WORLD_H * 3 + 512); x.restore();
      x.save(); x.scale(1.7, 1.7); x.translate((-t * 5) % 256, (t * 5) % 256); x.globalAlpha = 0.12; x.fillStyle = pat; x.fillRect(-256, -256, WORLD_W, WORLD_H); x.restore();
      x.restore();
      x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
      // güneş parıltıları
      this.sparkles.forEach(sp => { const a = Math.max(0, Math.sin(t * 2 * sp.s + sp.p)); if (a < 0.6) return; x.fillStyle = `rgba(255,250,220,${(a - 0.6) * 2})`; x.fillRect(sp.x, sp.y, 3 * sp.s, 1.2); });
    }
    // adalar: uçurum + gövde + köpük
    this.islands.forEach(il => {
      const sc = 1 / il.q; x.drawImage(il.cliff, il.minX, il.minY, il.W * sc, (il.H + 14 * il.q) * sc);
      const pulse = 0.55 + Math.sin(t * 1.4 + il.idx) * 0.25; x.globalAlpha = pulse;
      const grow = 1 + Math.sin(t * 1.4 + il.idx) * 0.012, cx = il.minX + il.W * sc / 2, cy = il.minY + il.H * sc / 2;
      x.drawImage(il.foam, cx - il.W * sc * grow / 2, cy - il.H * sc * grow / 2, il.W * sc * grow, il.H * sc * grow); x.globalAlpha = 1;
      x.drawImage(il.can, il.minX, il.minY, il.W * sc, il.H * sc);
    });
    // kıyı bölgesi ipucu: oyuncunun ada sınırı (çok hafif)
    if (v) v.players.forEach(p => { const isl = ALL_ISL[p.island]; const c = CENTERS[R.cellId(isl.c, isl.r)]; x.strokeStyle = R.FACTIONS[p.faction].color; x.globalAlpha = 0.18; x.lineWidth = 3; x.setLineDash([10, 10]); x.beginPath(); x.ellipse(c.x, c.y, S * 3.55, S * 3.25, 0, 0, 7); x.stroke(); x.setLineDash([]); x.globalAlpha = 1; });
    // vurgular (yalnızca seçimde görünür)
    Object.keys(this.hl).forEach(id => {
      const kind = this.hl[id], c = CENTERS[id]; const col = kind === 'bad' ? '255,80,60' : kind === 'target' ? '255,90,70' : kind === 'move' ? '120,230,255' : '255,210,110';
      x.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; x.lineTo(c.x + Math.cos(a) * (S - 3), c.y + Math.sin(a) * (S - 3)); } x.closePath();
      x.fillStyle = `rgba(${col},${kind === 'bad' ? 0.18 : 0.22 + Math.sin(t * 4) * 0.06})`; x.fill(); x.strokeStyle = `rgba(${col},.85)`; x.lineWidth = 2.2; x.stroke();
    });
    // yollar (zeminde): toprak + taş döşeme + bağlantılar
    if (v) {
      const roads = v.structures.filter(s => s.type === 'yol');
      roads.forEach(rd => {
        const c = CENTERS[rd.cell]; const p = this.buildProg(rd.id, now, 900);
        const links = R.neighbors(rd.cell).filter(n => v.structures.some(s => s.cell === n && s.owner === rd.owner));
        x.lineCap = 'round'; x.lineJoin = 'round';
        const path = (n, k) => { const d = CENTERS[n]; const mx = (c.x + d.x) / 2, my = (c.y + d.y) / 2; const nx = -(d.y - c.y), ny = d.x - c.x, L = Math.hypot(nx, ny) || 1; const off = (hash(Math.min(rd.cell, n), Math.max(rd.cell, n), 3) - 0.5) * 14;
          x.beginPath(); x.moveTo(c.x, c.y); x.quadraticCurveTo(c.x + (mx - c.x) * 0.6 + nx / L * off, c.y + (my - c.y) * 0.6 + ny / L * off, c.x + (mx - c.x) * p, c.y + (my - c.y) * p); x.stroke(); };
        const seg = (w, col) => { x.strokeStyle = col; x.lineWidth = w; links.forEach(path); if (!links.length) { x.beginPath(); x.moveTo(c.x - 22 * p, c.y + 6); x.quadraticCurveTo(c.x, c.y - 8, c.x + 22 * p, c.y + 4); x.stroke(); } };
        x.globalAlpha = clamp(p * 2, 0, 1);
        seg(16, 'rgba(96,72,44,.55)'); seg(11, '#a88a5e'); seg(4, 'rgba(190,165,120,.8)');
        x.fillStyle = 'rgba(120,108,92,.85)'; for (let k = 0; k < 9 * p; k++) { const a = hash(rd.id, k, 1) * 6.28, r = hash(rd.id, k, 2) * 9; x.beginPath(); x.ellipse(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r, 2.4, 1.8, 0, 0, 7); x.fill(); }
        x.fillStyle = 'rgba(90,130,60,.6)'; for (let k = 0; k < 6; k++) { const a = hash(rd.id, k, 7) * 6.28; x.beginPath(); x.arc(c.x + Math.cos(a) * 13, c.y + Math.sin(a) * 11, 1.6, 0, 7); x.fill(); }
        x.globalAlpha = 1;
      });
    }
    x.restore();

    // ---- dikey nesneler (derinliğe göre sıralı)
    const items = [];
    const occupied = {}; if (v) v.structures.forEach(s => { occupied[s.cell] = 1; });
    if (this.ghost && this.ghost.cell >= 0) occupied[this.ghost.cell] = 1;
    (this.pending || []).forEach(g => { occupied[g.cell] = 1; });
    this.islands.forEach(il => il.deco.forEach(d => { if (d.cell >= 0 && occupied[d.cell]) { const c = CENTERS[d.cell]; if (Math.hypot(c.x - d.x, c.y - d.y) < S * 0.82) return; } items.push({ y: d.y, d }); }));
    if (v) {
      v.structures.forEach(st => { if (st.type !== 'yol') items.push({ y: CENTERS[st.cell].y + (st.type === 'liman' ? -20 : 0), st }); });
      v.ships.forEach(sh => {
        const p = this.anim.shipPos[sh.id]; if (!p) return;
        const mv = this.anim.shipMove[sh.id];
        if (mv) { const a = clamp((now - mv.t0) / mv.dur, 0, 1); const seg = a * (mv.pts.length - 1); const i0 = Math.min(Math.floor(seg), mv.pts.length - 2); const f = seg - i0; const A = mv.pts[i0], B = mv.pts[i0 + 1] || A;
          const ease = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2; p.x = lerp(A.x, B.x, ease); p.y = lerp(A.y, B.y, ease); if (Math.abs(B.x - A.x) > 1) p.h = B.x > A.x ? 1 : -1;
          if (a > 0 && a < 1 && Math.random() < 0.5) this.fx.push({ kind: 'wake', x: p.x - p.h * 26, y: p.y + 4, t0: now, life: 1400 });
          if (a >= 1) delete this.anim.shipMove[sh.id]; }
        items.push({ y: p.y, sh, p });
      });
    }
    if (this.ghost && this.ghost.cell >= 0) items.push({ y: CENTERS[this.ghost.cell].y + 1, ghost: this.ghost });
    (this.pending || []).forEach(g => items.push({ y: CENTERS[g.cell].y + 1, ghost: Object.assign({ valid: true, pend: true }, g) }));
    this.ghostShips.forEach(g => items.push({ y: g.y, gs: g }));
    items.sort((a, b) => a.y - b.y);
    const s = z; // sprite ölçeği
    items.forEach(it => {
      if (it.d) { const d = it.d, p = this.w2s(d.x, d.y);
        if (p.x < -60 || p.y < -80 || p.x > this.W + 60 || p.y > this.H + 60) return;
        if (d.type === 'tree') { const spr = this.treeSprites[d.sub]; x.fillStyle = 'rgba(10,25,10,.22)'; x.beginPath(); x.ellipse(p.x + 9 * s * d.s, p.y + 2 * s, 15 * s * d.s, 5 * s * d.s, 0.15, 0, 7); x.fill(); const sway = Math.sin(t * 1.2 + d.x * 0.05) * 0.04; x.save(); x.translate(p.x, p.y); x.rotate(sway); const w = spr.width / 1.4 * d.s * s * 0.72, h = spr.height / 1.4 * d.s * s * 0.72; x.drawImage(spr, -w / 2, -h + 2 * s, w, h); x.restore(); }
        else if (d.type === 'rock') { const w = this.rockSprite.width / 1.3 * d.s * s * 0.8, h = this.rockSprite.height / 1.3 * d.s * s * 0.8; x.drawImage(this.rockSprite, p.x - w / 2, p.y - h, w, h); }
        else if (d.type === 'bush') { const spr = this.treeSprites.bush; const w = spr.width / 1.4 * d.s * s * 0.6, h = spr.height / 1.4 * d.s * s * 0.6; x.drawImage(spr, p.x - w / 2, p.y - h, w, h); }
        else this.drawLandmark(x, d.type, p.x, p.y, s, t);
        return; }
      if (it.st) { const st = it.st, c = CENTERS[st.cell], col = this.colorOf(st.owner), pr = this.buildProg(st.id, now, st.type === 'ev' ? 1500 : 1300);
        let p = this.w2s(c.x, c.y);
        if (st.type === 'liman') { const d = this.portDir(st.cell); p = this.w2s(c.x + d.x * 26, c.y + d.y * 26); }
        const W = ({ ev: 62, tersane: 76, liman: 58 })[st.type] * s, flip = st.type === 'liman' ? this.portDir(st.cell).x < 0 : st.id % 2 === 0;
        x.fillStyle = 'rgba(0,0,0,.26)'; x.beginPath(); x.ellipse(p.x + 6 * s, p.y + 4 * s, W * 0.5, W * 0.14, 0, 0, 7); x.fill();
        x.strokeStyle = col; x.globalAlpha = 0.55; x.lineWidth = 2; x.beginPath(); x.ellipse(p.x, p.y + 4 * s, W * 0.48, W * 0.13, 0, 0, 7); x.stroke(); x.globalAlpha = 1;
        const h = drawSprite(x, st.type, p.x, p.y + 8 * s, W, { prog: pr, flip, alpha: st.pending ? 0.72 : 1, filter: st.damaged ? 'brightness(.55) saturate(.6)' : null });
        if (h == null || h === false) { if (st.type === 'ev') drawHouse(x, p.x, p.y + 4 * s, s * 1.05, col, st.id % 3, pr, st.damaged); else if (st.type === 'tersane') drawShipyard(x, p.x, p.y + 6 * s, s * 0.95, col, pr, st.damaged); else drawPier(x, CENTERS[st.cell].x, CENTERS[st.cell].y, this.portDir(st.cell), s, col, pr, st.damaged); }
        else {
          if (pr < 1) { scaffold(x, p.x, p.y + 8 * s, W, h, pr); if (Math.random() < 0.3) this.fx.push({ kind: 'smoke', x: c.x + (Math.random() - 0.5) * 30, y: c.y + 4, vx: (Math.random() - 0.5) * 30, vy: -20, t0: now, life: 700, color: '#cbb' }); }
          drawFlag(x, p.x - W * 0.38 * (flip ? -1 : 1), p.y + 8 * s - h * 0.72, s * 0.9, col, clamp((pr - 0.8) * 5, 0, 1));
          if (st.damaged) { x.save(); x.translate(p.x, p.y - h * 0.2); drawDisabled(x, s); x.restore(); }
          if (st.damaged) { const left = st.repairLeft || R.REPAIR_TURNS; const tag = left <= 1 ? '⚠ onarılmazsa bu tur yıkılır' : '🔧 hasarlı · ' + left + ' tur'; const fs = Math.max(9, 11 * s); x.font = `700 ${fs}px Georgia, serif`; x.textAlign = 'center'; const tw = x.measureText(tag).width + 10, ty = p.y - h * 0.95 - 4; x.fillStyle = left <= 1 ? 'rgba(170,30,10,.92)' : 'rgba(90,50,10,.88)'; x.fillRect(p.x - tw / 2, ty - fs, tw, fs + 5); x.fillStyle = '#ffe6a8'; x.fillText(tag, p.x, ty); }
          if (st.pending) { x.fillStyle = 'rgba(30,20,10,.8)'; x.beginPath(); x.arc(p.x + W * 0.32, p.y - h * 0.62, 9 * Math.max(s, 0.7), 0, 7); x.fill(); x.fillStyle = '#ffd27a'; x.font = `${Math.round(12 * Math.max(s, 0.7))}px sans-serif`; x.textAlign = 'center'; x.fillText('⧗', p.x + W * 0.32, p.y - h * 0.62 + 4); }
          if (st.shield) { x.strokeStyle = `rgba(150,210,255,${0.55 + Math.sin(t * 3) * 0.2})`; x.lineWidth = 2.5; x.beginPath(); x.arc(p.x, p.y - h * 0.4, W * 0.62, Math.PI * 1.05, Math.PI * 1.95); x.stroke(); }
          if (st.type === 'ev' && pr >= 1 && !st.damaged && this.quality !== 'dusuk') this.chimney(x, p.x + W * 0.18 * (flip ? -1 : 1), p.y - h * 0.62, s, t, st.id);
        }
        if (st.type === 'liman' && this.isBlockaded(st)) this.drawBlockade(x, st, s, t);
        return; }
      if (it.sh) { const sh = it.sh, p = this.w2s(it.p.x, it.p.y), col = this.colorOf(sh.owner);
        const pp = this.anim.shipProd[sh.id] ? clamp((now - this.anim.shipProd[sh.id]) / 1800, 0, 1) : 1;
        if (pp >= 1) delete this.anim.shipProd[sh.id];
        const sel = this.selShip === sh.id; const inPort = sh.cell == null;
        if (sel) { x.strokeStyle = 'rgba(255,220,120,.9)'; x.lineWidth = 2.5; x.beginPath(); x.ellipse(p.x, p.y + 4 * s, 40 * s, 12 * s, 0, 0, 7); x.stroke(); }
        if (this.highlightShip && this.highlightShip[sh.id]) { const kind = this.highlightShip[sh.id]; x.strokeStyle = kind === 'target' ? 'rgba(255,80,60,.95)' : 'rgba(120,230,255,.95)'; x.lineWidth = 3; x.beginPath(); x.ellipse(p.x, p.y + 4 * s, 42 * s + Math.sin(t * 6) * 3, 13 * s, 0, 0, 7); x.stroke(); }
        drawShipSprite(x, p.x, p.y, s * (inPort ? 0.62 : 0.8), col, it.p.h || 1, { prog: pp, phase: sh.id, torn: sh.hp < R.SHIP_HP });
        if (sh.frozen || sh.slow) { x.strokeStyle = sh.frozen ? 'rgba(200,60,40,.8)' : 'rgba(220,170,60,.8)'; x.lineWidth = 2; x.setLineDash([4, 4]); x.beginPath(); x.ellipse(p.x, p.y + 4 * s, 40 * s, 12 * s, 0, 0, 7); x.stroke(); x.setLineDash([]); }
        if (sh.safe) { x.strokeStyle = 'rgba(150,230,170,.7)'; x.lineWidth = 2; x.beginPath(); x.arc(p.x, p.y - 20 * s, 44 * s, Math.PI * 1.1, Math.PI * 1.9); x.stroke(); }
        // dayanıklılık ve durum
        const bx = p.x - 14 * s, by = p.y - 88 * s * (inPort ? 0.62 : 0.8) - 8;
        if (!inPort || sh.hp < R.SHIP_HP) { const bw = Math.max(18, 30 * s), bh = Math.max(4, 5 * s), bx0 = p.x - bw / 2 + 6 * s;
          x.fillStyle = 'rgba(20,12,6,.75)'; x.fillRect(bx0 - 1.5, by - 1.5, bw + 3, bh + 3);
          for (let k = 0; k < R.SHIP_HP; k++) { x.fillStyle = k < sh.hp ? (sh.hp === 1 ? '#e0603a' : '#6fcf5a') : 'rgba(80,60,40,.6)'; x.fillRect(bx0 + k * (bw / R.SHIP_HP) + (k ? 1 : 0), by, bw / R.SHIP_HP - 1, bh); } }
        const guarded = sh.shield || (this.view.players[sh.owner].fx && this.view.players[sh.owner].fx.guard);
        if (guarded) { x.strokeStyle = `rgba(150,210,255,${0.5 + Math.sin(t * 3) * 0.2})`; x.lineWidth = 2; x.beginPath(); x.arc(p.x, p.y - 20 * s, 42 * s, Math.PI * 1.05, Math.PI * 1.95); x.stroke(); }
        if (sh.frozen || sh.slow || sh.blockading != null || (sh.mustRetreat && sh.cell != null)) { const tag = sh.blockading == null && !sh.frozen && !sh.slow ? (sh.retreatTurn < this.view.turn.n ? '⟲ bu tur dönmeli!' : '⟲ rakip kıyısında') : sh.frozen ? '⛓ kilitli' : sh.slow ? '🐢 yavaş' : '⛓ abluka · ' + (sh.blockadeLeft || R.BLOCKADE_TURNS) + ' tur'; const fs = Math.max(10, 12 * s); x.font = `700 ${fs}px Georgia, serif`; x.textAlign = 'center'; const tw = x.measureText(tag).width + 10; const ty = by - 8 * Math.max(1, s);
          x.fillStyle = sh.blockading == null && !sh.frozen && !sh.slow ? (sh.retreatTurn < this.view.turn.n ? 'rgba(170,30,10,.92)' : 'rgba(110,60,10,.88)') : sh.blockading != null && !sh.frozen ? 'rgba(120,20,10,.85)' : 'rgba(20,30,60,.85)'; x.fillRect(p.x + 6 * s - tw / 2, ty - fs, tw, fs + 5); x.fillStyle = '#ffe6a8'; x.fillText(tag, p.x + 6 * s, ty); }
        if (sh.mustRetreat && sh.blockading == null) { x.fillStyle = '#ff5a3a'; x.font = `bold ${Math.max(11, 14 * s)}px sans-serif`; x.textAlign = 'center'; x.fillText('⟲', p.x + 30 * s, by + 4); }
        return; }
      if (it.ghost) { const g = it.ghost, c = CENTERS[g.cell], p = this.w2s(c.x, c.y), col = g.color || '#fff';
        x.globalAlpha = g.pend ? 0.8 + Math.sin(t * 5) * 0.15 : 0.6; x.filter = g.valid ? 'none' : 'grayscale(1)';
        if (g.type === 'ev' || g.type === 'tersane') drawSprite(x, g.type, p.x, p.y + 8 * s, (g.type === 'ev' ? 62 : 76) * s, {});
        else if (g.type === 'liman') { const d = this.portDir(g.cell), q = this.w2s(CENTERS[g.cell].x + d.x * 26, CENTERS[g.cell].y + d.y * 26); drawSprite(x, 'liman', q.x, q.y + 8 * s, 58 * s, { flip: d.x < 0 }); }
        else if (g.type === 'yol') { x.fillStyle = '#b39468'; x.beginPath(); x.ellipse(p.x, p.y, 20 * s, 14 * s, 0, 0, 7); x.fill(); }
        else if (g.type === 'gemi') drawShipSprite(x, p.x, p.y, s * 0.8, col, 1, { still: true });
        x.filter = 'none'; x.globalAlpha = 1;
        if (!g.valid) { x.strokeStyle = '#ff4a3a'; x.lineWidth = 3; x.beginPath(); x.moveTo(p.x - 12, p.y - 26); x.lineTo(p.x + 12, p.y - 2); x.moveTo(p.x + 12, p.y - 26); x.lineTo(p.x - 12, p.y - 2); x.stroke(); }
        return; }
      if (it.gs) { const g = it.gs, a = clamp((now - g.t0) / 2400, 0, 1); if (now < g.t0) { const p = this.w2s(g.x, g.y); drawShipSprite(x, p.x, p.y, s * 0.8, g.color, g.h, {}); return; }
        const p = this.w2s(g.x, g.y);
        x.save(); x.beginPath(); x.rect(p.x - 90 * s, p.y - 160 * s, 180 * s, 164 * s); x.clip();
        drawShipSprite(x, p.x, p.y, s * 0.8, g.color, g.h, { roll: g.h * a * 0.6, sink: a * 70 * s, alpha: 1 - a * 0.85, torn: true, still: true });
        x.restore();
        if (Math.random() < 0.4) this.fx.push({ kind: 'bubble', x: g.x + (Math.random() - 0.5) * 30, y: g.y + 4, t0: now, life: 900 });
        return; }
    });
    this.ghostShips = this.ghostShips.filter(g => now - g.t0 < 2500);
    // efektler
    this.fx = this.fx.filter(f => now - f.t0 < f.life);
    this.fx.forEach(f => {
      if (now < f.t0) return; const a = (now - f.t0) / f.life, dt = (now - f.t0) / 1000;
      if (f.kind === 'ball') { const px = lerp(f.x, f.tx, a), py = lerp(f.y, f.ty, a) - Math.sin(a * Math.PI) * 40; const p = this.w2s(px, py); const rr = 5 * Math.max(0.8, s); x.fillStyle = 'rgba(255,160,60,.45)'; x.beginPath(); x.arc(p.x, p.y, rr * 2.2, 0, 7); x.fill(); x.fillStyle = '#141414'; x.beginPath(); x.arc(p.x, p.y, rr, 0, 7); x.fill(); return; }
      if (f.kind === 'label') { const p = this.w2s(f.x, f.y); const fs = Math.round(Math.max(15, 17 * Math.min(1.6, s))); x.save(); x.globalAlpha = a < 0.75 ? 1 : (1 - a) / 0.25; x.font = `800 ${fs}px Georgia, serif`; x.textAlign = 'center'; x.lineJoin = 'round'; x.lineWidth = 5; x.strokeStyle = 'rgba(20,10,0,.9)'; const yy = p.y - 34 * Math.max(0.8, s) - Math.min(a, 0.3) * 60; x.strokeText(f.text, p.x, yy); x.fillStyle = f.color || '#fff'; x.fillText(f.text, p.x, yy); x.restore(); return; }
      if (f.kind === 'blast') { const p = this.w2s(f.x, f.y); const R0 = (18 + a * 60) * Math.max(0.8, s); const g = x.createRadialGradient(p.x, p.y, 0, p.x, p.y, R0); g.addColorStop(0, `rgba(255,240,190,${1 - a})`); g.addColorStop(0.35, `rgba(255,120,30,${0.85 * (1 - a)})`); g.addColorStop(1, 'rgba(120,40,10,0)'); x.fillStyle = g; x.beginPath(); x.arc(p.x, p.y, R0, 0, 7); x.fill(); return; }
      if (f.kind === 'ring') { const p = this.w2s(f.x, f.y); x.strokeStyle = f.color; x.globalAlpha = 1 - a; x.lineWidth = 3; x.beginPath(); x.ellipse(p.x, p.y - 10 * s, (20 + a * 50) * s, (10 + a * 24) * s, 0, 0, 7); x.stroke(); x.globalAlpha = 1; return; }
      if (f.kind === 'wake') { const p = this.w2s(f.x, f.y); x.fillStyle = `rgba(240,250,255,${0.5 * (1 - a)})`; x.beginPath(); x.ellipse(p.x, p.y, (6 + a * 14) * s, (2 + a * 4) * s, 0, 0, 7); x.fill(); return; }
      if (f.kind === 'flash') { const p = this.w2s(f.x, f.y); const g = x.createRadialGradient(p.x, p.y, 0, p.x, p.y, 26 * s); g.addColorStop(0, `rgba(255,245,200,${1 - a})`); g.addColorStop(0.4, `rgba(255,170,60,${0.8 * (1 - a)})`); g.addColorStop(1, 'rgba(255,120,40,0)'); x.fillStyle = g; x.beginPath(); x.arc(p.x, p.y, 26 * s, 0, 7); x.fill(); return; }
      if (f.kind === 'bubble') { const p = this.w2s(f.x, f.y - a * 6); x.strokeStyle = `rgba(230,250,255,${1 - a})`; x.lineWidth = 1; x.beginPath(); x.arc(p.x, p.y, (1.5 + a * 3) * s, 0, 7); x.stroke(); return; }
      const px = f.x + (f.vx || 0) * dt, py = f.y + (f.vy || 0) * dt + 90 * dt * dt * (f.kind === 'smoke' ? -0.3 : 1);
      const p = this.w2s(px, py);
      if (f.kind === 'smoke') { x.fillStyle = `rgba(200,195,185,${0.5 * (1 - a)})`; x.beginPath(); x.arc(p.x, p.y, (5 + a * 16) * s, 0, 7); x.fill(); }
      else if (f.kind === 'star') { const r = 3.2 * Math.max(0.8, s) * (1 - a * 0.5); x.save(); x.translate(p.x, p.y); x.rotate(dt * 5); x.globalAlpha = 1 - a * a; x.fillStyle = f.color; x.beginPath(); for (let k = 0; k < 8; k++) { const rr = k % 2 ? r * 0.4 : r; x.lineTo(Math.cos(k * Math.PI / 4) * rr, Math.sin(k * Math.PI / 4) * rr); } x.closePath(); x.fill(); x.restore(); }
      else if (f.kind === 'splash') { x.fillStyle = `rgba(220,245,255,${0.9 * (1 - a)})`; x.beginPath(); x.ellipse(p.x, p.y, 2.5 * s, 5 * s, 0, 0, 7); x.fill(); }
      else if (f.kind === 'wood') { x.fillStyle = `rgba(110,70,35,${1 - a})`; x.save(); x.translate(p.x, p.y); x.rotate(dt * 8); x.fillRect(-4 * s, -1.2 * s, 8 * s, 2.4 * s); x.restore(); }
      else { x.fillStyle = f.color; x.globalAlpha = 1 - a; x.beginPath(); x.arc(p.x, p.y, 2.2 * Math.max(0.7, s), 0, 7); x.fill(); x.globalAlpha = 1; }
    });
    // ada kalkanı
    if (v) v.players.forEach(p => { if (!p.fx || !p.fx.islandShield) return; const isl = ALL_ISL[p.island]; const c = CENTERS[R.cellId(isl.c, isl.r)]; const sp = this.w2s(c.x, c.y);
      x.strokeStyle = `rgba(150,210,255,${0.35 + Math.sin(t * 2) * 0.15})`; x.lineWidth = 3; x.beginPath(); x.ellipse(sp.x, sp.y, S * 3.6 * z, S * 3.2 * z * K, 0, 0, 7); x.stroke(); });
    // merkez sis, bulut gölgeleri, martılar
    if (this.quality !== 'dusuk') {
      const c0 = CENTERS[R.cellId(R.CENTER.c, R.CENTER.r)], cp = this.w2s(c0.x, c0.y);
      for (let k = 0; k < 4; k++) { const ox = Math.sin(t * 0.2 + k * 1.7) * 60 * z, oy = Math.cos(t * 0.17 + k) * 20 * z; const g = x.createRadialGradient(cp.x + ox, cp.y + oy, 0, cp.x + ox, cp.y + oy, 120 * z); g.addColorStop(0, 'rgba(230,235,240,.22)'); g.addColorStop(1, 'rgba(230,235,240,0)'); x.fillStyle = g; x.fillRect(cp.x + ox - 120 * z, cp.y + oy - 120 * z, 240 * z, 240 * z); }
      this.clouds.forEach(cl => { cl.x += cl.v / 60; if (cl.x > WORLD_W + 200) cl.x = -200; const p = this.w2s(cl.x, cl.y); const r = 140 * cl.s * z; const g = x.createRadialGradient(p.x, p.y, 0, p.x, p.y, r); g.addColorStop(0, 'rgba(0,10,30,.10)'); g.addColorStop(1, 'rgba(0,10,30,0)'); x.fillStyle = g; x.fillRect(p.x - r, p.y - r, r * 2, r * 2); });
    }
    this.gulls.forEach(gl => { gl.a += Math.sin(t * 0.3 + gl.ph) * 0.004; gl.x += Math.cos(gl.a) * gl.v / 60; gl.y += Math.sin(gl.a) * gl.v / 60; if (gl.x < -50) gl.x = WORLD_W + 40; if (gl.x > WORLD_W + 50) gl.x = -40; if (gl.y < -50) gl.y = WORLD_H + 40; if (gl.y > WORLD_H + 50) gl.y = -40;
      const p = this.w2s(gl.x, gl.y); const p2 = { x: p.x, y: p.y - 90 * z }; const f = Math.sin(t * 9 + gl.ph) * 4 * z; const w = 9 * Math.max(z, 0.5);
      x.strokeStyle = 'rgba(250,250,245,.95)'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(p2.x - w, p2.y - f); x.quadraticCurveTo(p2.x - w / 2, p2.y - w / 2 - f / 2, p2.x, p2.y); x.quadraticCurveTo(p2.x + w / 2, p2.y - w / 2 - f / 2, p2.x + w, p2.y - f); x.stroke();
      x.fillStyle = 'rgba(0,10,20,.12)'; x.beginPath(); x.ellipse(p.x, p.y, w * 0.8, w * 0.25, 0, 0, 7); x.fill(); });
  };
  Board.prototype.buildProg = function (id, now, dur) { const st = this.anim.struct[id]; if (!st) return 1; const p = clamp((now - st) / dur, 0, 1); if (p >= 1) delete this.anim.struct[id]; return p; };
  Board.prototype.isBlockaded = function (port) { return R.portBlockaded(this.view, port); };
  Board.prototype.drawBlockade = function (x, port, s, t) {
    const tip = this.portTip(port.cell), c = CENTERS[port.cell], d = this.portDir(port.cell);
    const a = this.w2s(tip.x - d.y * 34, tip.y + d.x * 34), b = this.w2s(tip.x + d.y * 34, tip.y - d.x * 34);
    x.strokeStyle = '#9aa0a6'; x.lineWidth = 2;
    for (let k = 0; k <= 10; k++) { const px = lerp(a.x, b.x, k / 10), py = lerp(a.y, b.y, k / 10) + Math.sin(k / 10 * Math.PI) * 6 * s; x.beginPath(); x.ellipse(px, py, 4 * s, 2.5 * s, k % 2 ? 0 : 1.57, 0, 7); x.stroke(); }
    const p = this.w2s(c.x, c.y); x.save(); x.translate(p.x, p.y - 6 * s); drawFlag(x, 0, 0, s * 1.1, '#d42a1a', 1); x.restore();
    x.strokeStyle = 'rgba(255,60,40,.6)'; x.setLineDash([6, 6]); x.lineWidth = 2; const sp = this.w2s(tip.x + d.x * 40, tip.y + d.y * 40); x.beginPath(); x.moveTo(this.w2s(tip.x, tip.y).x, this.w2s(tip.x, tip.y).y); x.lineTo(sp.x, sp.y); x.stroke(); x.setLineDash([]);
  };
  Board.prototype.chimney = function (x, px, py, s, t, id) { for (let k = 0; k < 3; k++) { const a = ((t * 0.35 + k / 3 + id * 0.13) % 1); x.fillStyle = `rgba(235,235,235,${0.35 * (1 - a)})`; x.beginPath(); x.arc(px + Math.sin(a * 4 + id) * 5 * s, py - a * 26 * s, (2.5 + a * 6) * s, 0, 7); x.fill(); } };
  Board.prototype.drawLandmark = function (x, type, px, py, s, t) {
    x.save(); x.translate(px, py);
    if (type === 'tower') { x.fillStyle = 'rgba(0,0,0,.3)'; x.beginPath(); x.ellipse(8 * s, 2 * s, 18 * s, 5 * s, 0, 0, 7); x.fill(); const g = x.createLinearGradient(-10 * s, 0, 10 * s, 0); g.addColorStop(0, '#9a948a'); g.addColorStop(1, '#5a554e'); x.fillStyle = g; x.fillRect(-9 * s, -56 * s, 18 * s, 56 * s); x.fillStyle = '#7a746a'; for (let k = 0; k < 4; k++) if (k !== 2) x.fillRect((-11 + k * 6) * s, -62 * s, 4 * s, 7 * s); x.fillStyle = '#1a1510'; x.fillRect(-3 * s, -40 * s, 6 * s, 9 * s); x.fillRect(-3 * s, -14 * s, 6 * s, 14 * s); x.strokeStyle = '#4a4038'; x.beginPath(); x.moveTo(-9 * s, -30 * s); x.lineTo(2 * s, -22 * s); x.stroke(); }
    if (type === 'ruin') { x.fillStyle = '#857e72'; [[-16, 16], [-4, 24], [8, 12], [18, 18]].forEach(([dx, h]) => x.fillRect(dx * s, -h * s, 6 * s, h * s)); x.fillRect(-18 * s, -2 * s, 42 * s, 3 * s); x.fillStyle = '#5e7a4a'; x.beginPath(); x.arc(-2 * s, -24 * s, 4 * s, 0, 7); x.fill(); }
    if (type === 'cave') { x.fillStyle = '#6c665c'; x.beginPath(); x.ellipse(0, -8 * s, 18 * s, 14 * s, 0, Math.PI, 0); x.fill(); x.fillStyle = '#120e0a'; x.beginPath(); x.ellipse(0, -2 * s, 8 * s, 8 * s, 0, Math.PI, 0); x.fill(); }
    if (type === 'wreck') { x.rotate(0.35); x.fillStyle = '#3e2a18'; x.beginPath(); x.moveTo(-24 * s, 0); x.lineTo(22 * s, -2 * s); x.lineTo(14 * s, 8 * s); x.lineTo(-18 * s, 8 * s); x.fill(); x.strokeStyle = '#2a1a0c'; x.lineWidth = 2 * s; x.beginPath(); x.moveTo(-2 * s, 0); x.lineTo(6 * s, -30 * s); x.stroke(); x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = 1; x.beginPath(); x.ellipse(0, 6 * s, 30 * s, 6 * s, 0, 0, 7); x.stroke(); }
    x.restore();
  };

  // Mini harita: gerçek oyun durumu
  Board.prototype.drawMinimap = function (mc, me) {
    const x = mc.getContext('2d'), W = mc.width, H = mc.height, v = this.view; const sx = W / WORLD_W, sy = H / WORLD_H;
    x.clearRect(0, 0, W, H);
    x.fillStyle = '#d8c79b'; x.fillRect(0, 0, W, H);
    x.fillStyle = 'rgba(70,110,130,.35)'; x.fillRect(4, 4, W - 8, H - 8);
    this.islands.forEach(il => { x.globalAlpha = 0.95; x.drawImage(il.can, il.minX * sx, il.minY * sy, il.W / il.q * sx, il.H / il.q * sy); x.globalAlpha = 1; });
    if (v) {
      v.players.forEach(p => { const isl = ALL_ISL[p.island]; const c = CENTERS[R.cellId(isl.c, isl.r)]; x.strokeStyle = R.FACTIONS[p.faction].color; x.lineWidth = 2; x.beginPath(); x.arc(c.x * sx, c.y * sy, S * 3.2 * sx, 0, 7); x.stroke(); });
      v.structures.filter(s => s.type === 'liman').forEach(pt => { const c = CENTERS[pt.cell]; x.fillStyle = this.isBlockaded(pt) ? '#d42a1a' : '#f3dc9a'; x.fillRect(c.x * sx - 2.5, c.y * sy - 2.5, 5, 5); });
      v.ships.forEach(sh => { const p = this.anim.shipPos[sh.id]; if (!p) return; x.fillStyle = this.colorOf(sh.owner); x.strokeStyle = this.selShip === sh.id ? '#fff' : '#1a1208'; x.lineWidth = this.selShip === sh.id ? 2 : 1; x.beginPath(); x.moveTo(p.x * sx, p.y * sy - 4); x.lineTo(p.x * sx + 4, p.y * sy + 3); x.lineTo(p.x * sx - 4, p.y * sy + 3); x.closePath(); x.fill(); x.stroke(); });
    }
    const hw = this.W / 2 / this.cam.z, hh = this.H / 2 / this.cam.z / K;
    x.strokeStyle = '#3a2410'; x.lineWidth = 1.5; x.strokeRect((this.cam.x - hw) * sx, (this.cam.y / K - hh) * sy, hw * 2 * sx, hh * 2 * sy);
    x.strokeStyle = '#8a6a2a'; x.lineWidth = 3; x.strokeRect(1.5, 1.5, W - 3, H - 3);
  };
  Board.prototype.minimapToWorld = function (mc, mx, my) { return { x: mx / mc.clientWidth * WORLD_W, y: my / mc.clientHeight * WORLD_H }; };

  window.IssizBoard = { Board, CENTERS, WORLD_W, WORLD_H, K, S, drawShip, drawHouse, drawShipyard, drawPier, treeSprite, ALL_ISL };
})();
