/* ISSIZ ADA — Çevrim içi oyun sunucusu
 * Bağımlılık yok: yalnızca Node.js (18+). Çalıştırma: node server.js   (PORT ortam değişkeni desteklenir)
 * - Statik dosyalar: /public ve /shared
 * - Gerçek zamanlı akış: Server-Sent Events (GET /api/rooms/:kod/stream)
 * - İşlemler: POST /api/rooms/:kod/action  — bütün kurallar sunucuda doğrulanır
 * - Gizli bilgi: her oyuncuya yalnızca kendi kartları gönderilir
 * - Kalıcılık: odalar data/rooms.json dosyasına kaydedilir; sunucu yeniden başlasa da oyun sürer
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const R = require('./shared/rules.js');
const AI = require('./shared/ai.js');

const PORT = +process.env.PORT || 8080;
const PUBLIC_URL = (process.env.PUBLIC_URL || '').replace(/\/$/, '');
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'rooms.json');
const ROOM_TTL = 1000 * 60 * 60 * 72; // 72 saat hareketsiz oda silinir
const AI_DELAY = +process.env.AI_DELAY || 1100;
const AI_REPLACE_AFTER = 45000; // bağlantısı kopan oyuncunun yerine YZ (ayar açıksa)

const rooms = new Map(); // kod -> oda
const streams = new Map(); // kod -> Set<{res, slot}>

// ------------------------------------------------------------ kalıcılık
function load() {
  try {
    const raw = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    raw.forEach(r => { if (r.state && r.state.v !== 2) return; /* eski kural sürümünün odaları yüklenmez */ r.slots.forEach(s => { s.connected = false; }); rooms.set(r.code, r); });
    console.log('Kayıtlı oda yüklendi:', rooms.size);
  } catch (e) { /* ilk çalıştırma */ }
}
let saveTimer = null;
function save() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const tmp = DATA_FILE + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(Array.from(rooms.values()), (k, v) => (k === 'aiTimer' || k === 'reactTimer' || k === 'turnTimer' || k === 'turnDeadline' || k === 'turnVer' || k === 'holdCap' || k === 'holdStart' || k === 'holdLeft' || k === 'holdUsed' || k === 'holdVer') ? undefined : v));
      fs.renameSync(tmp, DATA_FILE);
    } catch (e) { console.error('Kayıt hatası', e.message); }
  }, 400);
}
setInterval(() => { const now = Date.now(); for (const [k, r] of rooms) if (now - r.updatedAt > ROOM_TTL) { rooms.delete(k); save(); } }, 60000).unref();

// ------------------------------------------------------------ yardımcılar
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
function newCode() { let c; do { c = Array.from(crypto.randomBytes(6), b => CODE_CHARS[b % CODE_CHARS.length]).join(''); } while (rooms.has(c)); return c; }
function token() { return crypto.randomBytes(18).toString('base64url'); }
function clean(s, n) { return String(s == null ? '' : s).replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, n || 20); }
function send(res, code, obj) { const b = JSON.stringify(obj); res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(b); }
function body(req) {
  return new Promise((resolve, reject) => {
    let d = ''; req.on('data', c => { d += c; if (d.length > 64 * 1024) { reject(new Error('çok büyük')); req.destroy(); } });
    req.on('end', () => { try { resolve(d ? JSON.parse(d) : {}); } catch (e) { reject(e); } });
  });
}
function baseUrl(req) {
  if (PUBLIC_URL) return PUBLIC_URL;
  const proto = (req.headers['x-forwarded-proto'] || '').split(',')[0] || (req.socket.encrypted ? 'https' : 'http');
  return proto + '://' + (req.headers['x-forwarded-host'] || req.headers.host);
}
function slotOf(room, tok) { return room.slots.findIndex(s => s && s.token && s.token === tok); }

function lobbyView(room, me) {
  return {
    kind: 'lobby', code: room.code, size: room.size, status: room.status, host: room.slots[0] && me === 0,
    me, aiReplace: room.aiReplace,
    slots: room.slots.map((s, i) => s ? { i, name: s.name, faction: s.faction, portrait: s.portrait, banner: s.banner, ready: s.ready, connected: s.isAI ? true : s.connected, isAI: s.isAI, host: i === 0 } : null),
  };
}
function gameView(room, me) {
  const v = R.viewFor(room.state, me);
  v.kind = 'game'; v.code = room.code;
  v.turnLeft = room.turnDeadline && room.state.winner == null && !room.state.reaction ? Math.max(0, room.turnDeadline - Date.now()) : null;
  v.turnPaused = room.holdStart ? Math.max(0, room.holdLeft || 0) : null;
  v.conn = room.slots.map(s => s.isAI ? 'ai' : (s.connected ? 'on' : (s.aiActive ? 'ai-yedek' : 'off')));
  return v;
}
function viewFor(room, slot) { return room.status === 'lobby' ? lobbyView(room, slot) : gameView(room, slot); }

function push(room) {
  const set = streams.get(room.code); if (!set) return;
  for (const c of set) { try { c.res.write('data: ' + JSON.stringify(viewFor(room, c.slot)) + '\n\n'); } catch (e) { /* kopuk */ } }
}
function touch(room) { room.updatedAt = Date.now(); save(); }

// ------------------------------------------------------------ YZ sırası
function resumeClock(room) {
  if (!room.holdStart) return; clearTimeout(room.holdCap); room.holdUsed += Date.now() - room.holdStart; room.holdStart = null;
  const st = room.state; if (!st || st.winner != null || st.reaction) return;
  const left = Math.max(3000, room.holdLeft || 0), ver = st.version; room.turnDeadline = Date.now() + left; room.turnVer = ver;
  clearTimeout(room.turnTimer); room.turnTimer = setTimeout(() => { const cur = room.state; if (!cur || cur.version !== ver || cur.winner != null || cur.reaction || room.status !== 'playing') return; const r = R.apply(cur, cur.turn.p, { type: 'timeout' }); if (r.ok) afterChange(room); }, left + 600);
  push(room);
}
function scheduleAI(room) {
  if (room.status !== 'playing' || room.aiTimer) return;
  const st = room.state; if (st.winner != null) return;
  const actor = R.pendingActor(st); const slot = room.slots[actor];
  const aiTurn = slot.isAI || (room.aiReplace && !slot.connected && slot.aiActive);
  // Savunma kararı bekleyen insan kaptan: çevrimdışıysa ya da 40 sn içinde karar vermezse savunma yapılmamış sayılır
  if (!aiTurn && st.reaction) { clearTimeout(room.reactTimer); const v = st.version; room.reactTimer = setTimeout(() => { const cur = room.state; if (!cur || !cur.reaction || cur.version !== v) return; R.apply(cur, cur.reaction.victim, { type: 'react', use: false }); afterChange(room); }, slot.connected ? 40000 : 8000); return; }
  if (!aiTurn) {
    // Hamle süresi: insan kaptanın her hamlesi için 30 sn; süre dolarsa sıra geçer
    if (st.reaction) { clearTimeout(room.turnTimer); room.turnDeadline = null; room.turnVer = null; return; }
    if (room.turnVer === st.version || room.holdStart && room.holdVer === st.turn.n && room.turnVer === st.version) return;
    if (room.holdStart) { clearTimeout(room.holdCap); room.holdStart = null; }
    clearTimeout(room.turnTimer); room.turnVer = st.version; room.turnDeadline = Date.now() + R.TURN_SECONDS * 1000;
    const ver = st.version;
    room.turnTimer = setTimeout(() => { const cur = room.state; if (!cur || cur.version !== ver || cur.winner != null || cur.reaction || room.status !== 'playing') return; const r = R.apply(cur, cur.turn.p, { type: 'timeout' }); if (r.ok) afterChange(room); }, R.TURN_SECONDS * 1000 + 600);
    return;
  }
  clearTimeout(room.turnTimer); room.turnDeadline = null; room.turnVer = null;
  room.aiTimer = setTimeout(() => {
    room.aiTimer = null;
    const cur = room.state; if (cur.winner != null || room.status !== 'playing') return;
    const pi = R.pendingActor(cur); const s2 = room.slots[pi];
    if (!(s2.isAI || (room.aiReplace && !s2.connected && s2.aiActive))) return;
    const a = AI.nextAction(cur, pi) || { type: 'endTurn' };
    let r = R.apply(cur, pi, a);
    if (!r.ok) r = R.apply(cur, pi, cur.reaction && cur.reaction.victim === pi ? { type: 'react', use: false } : { type: 'endTurn' });
    afterChange(room);
  }, AI_DELAY);
}
function afterChange(room) {
  if (room.state && room.state.winner != null) room.status = 'ended';
  touch(room); scheduleAI(room); push(room);
}
// Bağlantısı kopan oyuncunun yerine YZ (yalnızca oda ayarı açıksa)
setInterval(() => {
  const now = Date.now();
  for (const room of rooms.values()) {
    if (room.status !== 'playing' || !room.aiReplace) continue;
    room.slots.forEach(s => { if (!s.isAI && !s.connected && !s.aiActive && s.lastSeen && now - s.lastSeen > AI_REPLACE_AFTER) { s.aiActive = true; afterChange(room); } });
  }
}, 5000).unref();

// ------------------------------------------------------------ API
async function api(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean); // ['api','rooms',kod?, op?]
  if (req.method === 'GET' && parts[1] === 'health') return send(res, 200, { ok: true, rooms: rooms.size });
  if (parts[1] !== 'rooms') return send(res, 404, { error: 'Bulunamadı' });

  // Oda oluştur
  if (req.method === 'POST' && parts.length === 2) {
    const b = await body(req);
    const size = Math.max(2, Math.min(4, +b.size || 2));
    const code = newCode();
    const host = { token: token(), name: clean(b.name) || 'Kaptan', faction: (+b.faction || 0) % 4, portrait: (+b.portrait || 0) % 8, banner: (+b.banner || 0) % 4, ready: false, connected: false, isAI: false };
    const room = { code, size, status: 'lobby', aiReplace: !!b.aiReplace, slots: [host], createdAt: Date.now(), updatedAt: Date.now(), state: null };
    rooms.set(code, room); touch(room);
    return send(res, 200, { code, token: host.token, slot: 0, invite: baseUrl(req) + '/?oda=' + code });
  }
  const code = (parts[2] || '').toUpperCase(); const room = rooms.get(code);
  if (!room) return send(res, 404, { error: 'Oda bulunamadı. Kodu kontrol et.' });
  const op = parts[3];

  if (req.method === 'GET' && !op) return send(res, 200, { code, size: room.size, status: room.status, players: room.slots.filter(Boolean).length, invite: baseUrl(req) + '/?oda=' + code });

  if (req.method === 'POST' && op === 'join') {
    const b = await body(req);
    if (b.token) { const s = slotOf(room, b.token); if (s >= 0) return send(res, 200, { code, token: b.token, slot: s, rejoin: true }); }
    if (room.status !== 'lobby') return send(res, 409, { error: 'Bu oyun başladı. Yalnızca odadaki kaptanlar geri dönebilir.' });
    if (room.slots.length >= room.size) return send(res, 409, { error: 'Oda dolu.' });
    const used = room.slots.map(s => s.faction);
    let faction = (+b.faction || 0) % 4; if (used.includes(faction)) faction = [0, 1, 2, 3].find(f => !used.includes(f));
    const s = { token: token(), name: clean(b.name) || ('Kaptan ' + (room.slots.length + 1)), faction, portrait: (+b.portrait || 0) % 8, banner: (+b.banner || faction) % 4, ready: false, connected: false, isAI: false };
    room.slots.push(s); touch(room); push(room);
    return send(res, 200, { code, token: s.token, slot: room.slots.length - 1 });
  }

  if (req.method === 'GET' && op === 'stream') {
    const tok = url.searchParams.get('token'); const slot = slotOf(room, tok);
    if (slot < 0) return send(res, 403, { error: 'Bu odaya ait değilsin.' });
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.write('retry: 2000\n\n');
    const conn = { res, slot }; if (!streams.has(code)) streams.set(code, new Set()); streams.get(code).add(conn);
    const s = room.slots[slot]; s.connected = true; s.lastSeen = Date.now(); s.aiActive = false;
    scheduleAI(room); push(room);
    const hb = setInterval(() => { try { res.write(': nabız\n\n'); s.lastSeen = Date.now(); } catch (e) { } }, 20000);
    req.on('close', () => {
      clearInterval(hb); const set = streams.get(code); if (set) set.delete(conn);
      const still = set && Array.from(set).some(c => c.slot === slot);
      if (!still) { s.connected = false; s.lastSeen = Date.now(); push(room); }
    });
    return;
  }

  if (req.method === 'POST' && op === 'lobby') {
    const b = await body(req); const slot = slotOf(room, b.token);
    if (slot < 0) return send(res, 403, { error: 'Bu odaya ait değilsin.' });
    if (room.status !== 'lobby') return send(res, 409, { error: 'Oyun zaten başladı.' });
    const me = room.slots[slot];
    switch (b.op) {
      case 'profile': {
        if (b.name != null) me.name = clean(b.name) || me.name;
        if (b.faction != null) { const f = (+b.faction) % 4; if (room.slots.some((s, i) => i !== slot && s.faction === f)) return send(res, 409, { error: 'Bu topluluk başka bir kaptanda.' }); me.faction = f; }
        if (b.portrait != null) me.portrait = (+b.portrait) % 8;
        if (b.banner != null) me.banner = (+b.banner) % 4;
        break;
      }
      case 'ready': me.ready = !!b.ready; break;
      case 'addAI': {
        if (slot !== 0) return send(res, 403, { error: 'Yalnızca oda sahibi yapay zekâ ekleyebilir.' });
        if (room.slots.length >= room.size) return send(res, 409, { error: 'Oda dolu.' });
        const used = room.slots.map(s => s.faction); const f = [0, 1, 2, 3].find(x => !used.includes(x));
        const names = ['Kaptan Poyraz', 'Kaptan Lodos', 'Kaptan Yıldız', 'Kaptan Karayel'];
        room.slots.push({ token: null, name: names[f], faction: f, portrait: 4 + f, banner: f, ready: true, connected: true, isAI: true });
        break;
      }
      case 'removeAI': {
        if (slot !== 0) return send(res, 403, { error: 'Yalnızca oda sahibi.' });
        const i = room.slots.findIndex((s, k) => k === +b.slot && s.isAI); if (i > 0) room.slots.splice(i, 1);
        break;
      }
      case 'settings': if (slot === 0) room.aiReplace = !!b.aiReplace; break;
      case 'start': {
        if (slot !== 0) return send(res, 403, { error: 'Oyunu yalnızca oda sahibi başlatabilir.' });
        if (room.slots.length !== room.size) return send(res, 409, { error: 'Bütün kaptan koltukları dolmadı (' + room.slots.length + '/' + room.size + ').' });
        if (!room.slots.every((s, i) => s.ready || i === 0)) return send(res, 409, { error: 'Bütün kaptanlar hazır değil.' });
        room.state = R.createGame({ seed: crypto.randomBytes(4).readUInt32LE(0), players: room.slots.map((s, i) => ({ id: 'p' + i, name: s.name, faction: s.faction, portrait: s.portrait, banner: s.banner, isAI: s.isAI })) });
        room.status = 'playing';
        break;
      }
      default: return send(res, 400, { error: 'Bilinmeyen lobi işlemi.' });
    }
    afterChange(room);
    return send(res, 200, { ok: true });
  }

  if (req.method === 'POST' && op === 'action') {
    const b = await body(req); const slot = slotOf(room, b.token);
    if (slot < 0) return send(res, 403, { error: 'Bu odaya ait değilsin.' });
    if (room.status === 'lobby') return send(res, 409, { error: 'Oyun henüz başlamadı.' });
    const me = room.slots[slot];
    // Aynı işlemin iki kez gönderilmesine karşı koruma (çift yapı/çift puan oluşmaz)
    if (b.id && me.lastActionId === b.id) return send(res, 200, me.lastResult || { ok: true, duplicate: true });
    if (b.expect != null && b.expect !== room.state.version) return send(res, 409, { error: 'Oyun durumu değişti, ekran yenileniyor.', version: room.state.version });
    // Hamle saatini duraklat/sürdür: sıradaki kaptanın ekranında uyarı/kart penceresi açıkken süre işlemez (turda en fazla 90 sn)
    if (b.action && b.action.type === 'clockHold') {
      const st = room.state; if (st.turn.p !== slot || st.reaction || st.winner != null) return send(res, 200, { ok: true });
      if (room.holdVer !== st.turn.n) { room.holdVer = st.turn.n; room.holdUsed = 0; }
      if (b.action.on && !room.holdStart && room.turnDeadline && room.holdUsed < 90000) { room.holdStart = Date.now(); room.holdLeft = Math.max(0, room.turnDeadline - Date.now()); clearTimeout(room.turnTimer); room.turnDeadline = null; room.holdCap = setTimeout(() => resumeClock(room), 90000 - room.holdUsed); push(room); }
      else if (!b.action.on && room.holdStart) { resumeClock(room); }
      return send(res, 200, { ok: true });
    }
    const r = R.apply(room.state, slot, b.action || {});
    const out = r.ok ? { ok: true, version: room.state.version } : { ok: false, error: r.error };
    me.lastActionId = b.id; me.lastResult = out; me.lastSeen = Date.now();
    if (r.ok) afterChange(room);
    return send(res, r.ok ? 200 : 400, out);
  }
  return send(res, 404, { error: 'Bulunamadı' });
}

// ------------------------------------------------------------ statik dosyalar
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json; charset=utf-8', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon' };
const BUILD = Date.now().toString(36); // her sunucu başlatılışında (her yeni yayında) değişir
function serveStatic(req, res, url) {
  let p = decodeURIComponent(url.pathname);
  let base = path.join(__dirname, 'public');
  if (p.startsWith('/shared/')) { base = path.join(__dirname, 'shared'); p = p.slice('/shared'.length); }
  if (p === '/' || p === '') p = '/index.html';
  const file = path.normalize(path.join(base, p));
  if (!file.startsWith(base)) { res.writeHead(403); return res.end(); }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Bulunamadı'); }
    const ext = path.extname(file);
    // Her yeni sürümde tarayıcı güncel dosyayı alsın: sayfa her açılışta, diğer dosyalar ETag ile doğrulanır
    if (ext === '.html') {
      fs.readFile(file, 'utf8', (e2, html) => {
        if (e2) { res.writeHead(500); return res.end(); }
        html = html.replace(/(href|src)="((?:css|js|shared|assets)\/[^"?]+)"/g, (m, a, u) => `${a}="${u}?v=${BUILD}"`);
        res.writeHead(200, { 'Content-Type': MIME[ext], 'Cache-Control': 'no-cache, no-store, must-revalidate' }); res.end(html);
      });
      return;
    }
    const tag = '"' + st.size.toString(36) + '-' + Math.floor(st.mtimeMs).toString(36) + '"';
    if (req.headers['if-none-match'] === tag) { res.writeHead(304, { ETag: tag, 'Cache-Control': 'no-cache' }); return res.end(); }
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-cache', ETag: tag });
    fs.createReadStream(file).pipe(res);
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/ping') { res.writeHead(204, { 'Cache-Control': 'no-store' }); return res.end(); }
  if (url.pathname.startsWith('/api/')) {
    api(req, res, url).catch(e => { console.error(e); if (!res.headersSent) send(res, 400, { error: 'İstek okunamadı.' }); });
  } else serveStatic(req, res, url);
});
server.requestTimeout = 0; // SSE akışları uzun sürer

if (require.main === module) {
  load();
  for (const room of rooms.values()) scheduleAI(room);
  server.listen(PORT, () => console.log('ISSIZ ADA sunucusu çalışıyor: http://localhost:' + PORT + (PUBLIC_URL ? '  (genel adres ' + PUBLIC_URL + ')' : '')));
  keepAwake();
}

// Render'ın ücretsiz planı 15 dakika trafik gelmeyen servisi uyutur; uyanırken
// QR'ı okutan kişi oyun yerine Render'ın bekleme sayfasını görür. Sunucu kendi
// genel adresini 10 dakikada bir dürterek hiç uyumaz.
function keepAwake() {
  const base = (process.env.KEEP_AWAKE_URL || process.env.RENDER_EXTERNAL_URL || PUBLIC_URL || '').replace(/\/$/, '');
  if (!/^https?:\/\//.test(base) || process.env.KEEP_AWAKE === '0') return;
  const lib = base.startsWith('https') ? require('https') : http;
  const ping = () => {
    const r = lib.get(base + '/ping', { timeout: 15000 }, res => res.resume());
    r.on('timeout', () => r.destroy());
    r.on('error', e => console.warn('Uyanık tutma isteği başarısız:', e.message));
  };
  setInterval(ping, 10 * 60 * 1000).unref();
  setTimeout(ping, 30 * 1000).unref();
  console.log('Uyanık tutma açık: ' + base + '/ping her 10 dakikada bir');
}
module.exports = { server, rooms, load };
