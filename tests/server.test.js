// Sunucu testleri: gerçek HTTP + SSE bağlantılarıyla. node tests/server.test.js
const http = require('http');
const path = require('path');
const fs = require('fs');
const os = require('os');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'issiz-'));
process.env.DATA_DIR = tmp; process.env.AI_DELAY = '5';
const { server, rooms, load } = require('../server.js');
const R = require('../shared/rules.js');
let pass = 0, fail = 0; const failures = [];
const ok = (c, n) => { if (c) pass++; else { fail++; failures.push(n); } };
let base;

function req(method, p, data) {
  return new Promise((resolve, reject) => {
    const b = data ? JSON.stringify(data) : null;
    const r = http.request(base + p, { method, headers: b ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(b) } : {} }, res => {
      let d = ''; res.on('data', c => d += c); res.on('end', () => { try { resolve({ status: res.statusCode, body: JSON.parse(d) }); } catch (e) { resolve({ status: res.statusCode, body: d }); } });
    });
    r.on('error', reject); if (b) r.write(b); r.end();
  });
}
function stream(code, token) { // SSE istemcisi: son görünümü tutar
  const st = { last: null, all: 0, close: null };
  const r = http.get(base + `/api/rooms/${code}/stream?token=${encodeURIComponent(token)}`, res => {
    let buf = ''; res.on('data', c => { buf += c; let i; while ((i = buf.indexOf('\n\n')) >= 0) { const chunk = buf.slice(0, i); buf = buf.slice(i + 2); const line = chunk.split('\n').find(l => l.startsWith('data: ')); if (line) { st.last = JSON.parse(line.slice(6)); st.all++; } } });
  });
  st.close = () => r.destroy();
  return st;
}
const wait = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 4000) { const t = Date.now(); while (Date.now() - t < ms) { if (fn()) return true; await wait(20); } return false; }

(async () => {
  await new Promise(r => server.listen(0, r)); base = 'http://127.0.0.1:' + server.address().port;
  // ---- statik dosya ve sağlık
  ok((await req('GET', '/api/health')).body.ok, 'sağlık kontrolü');
  // ---- oda oluşturma ve katılma (4 oyuncu)
  const c = await req('POST', '/api/rooms', { size: 4, name: 'Ece', faction: 0 });
  const code = c.body.code; ok(/^[A-Z2-9]{6}$/.test(code), 'benzersiz 6 haneli oda kodu');
  ok(c.body.invite.endsWith('/?oda=' + code), 'davet bağlantısı');
  const tokens = [c.body.token];
  for (const n of ['Mert', 'Ada', 'Deniz']) { const j = await req('POST', `/api/rooms/${code}/join`, { name: n, faction: 0 }); tokens.push(j.body.token); }
  ok(tokens.every(Boolean) && new Set(tokens).size === 4, '4 oyuncu katıldı');
  ok((await req('POST', `/api/rooms/${code}/join`, { name: 'Fazla' })).status === 409, 'dolu odaya katılınamaz');
  ok((await req('POST', '/api/rooms/XXXXXX/join', { name: 'x' })).status === 404, 'olmayan oda');
  const ss = tokens.map(t => stream(code, t));
  await until(() => ss.every(s => s.last && s.last.kind === 'lobby' && s.last.slots.length === 4 && s.last.slots.every(x => x.connected)));
  ok(ss.every(s => s.last && s.last.slots.every(x => x.connected)), 'lobi: bağlantı durumları');
  ok(new Set(ss[0].last.slots.map(x => x.faction)).size === 4, 'topluluklar benzersiz (aynı renk iki kez seçilemez)');
  ok((await req('POST', `/api/rooms/${code}/lobby`, { token: tokens[0], op: 'start' })).status === 409, 'hazır olmadan başlatılamaz');
  for (const t of tokens.slice(1)) await req('POST', `/api/rooms/${code}/lobby`, { token: t, op: 'ready', ready: true });
  ok((await req('POST', `/api/rooms/${code}/lobby`, { token: tokens[1], op: 'start' })).status === 403, 'yalnızca oda sahibi başlatır');
  ok((await req('POST', `/api/rooms/${code}/lobby`, { token: tokens[0], op: 'start' })).body.ok, 'Denize Açıl: oyun başladı');
  await until(() => ss.every(s => s.last && s.last.kind === 'game'));
  ok(ss.every(s => s.last.kind === 'game'), 'bütün cihazlara oyun görünümü gitti');
  // ---- gizli kartlar
  const views = ss.map(s => s.last);
  ok(views.every((v, i) => v.players.every((p, j) => j === i ? p.hand.length === 2 : (p.hand.length === 0 && p.handCount === 2))), 'her cihaz yalnızca kendi kartlarını görür');
  ok(views.every(v => v.rng === undefined), 'rastgelelik tohumu istemciye gönderilmez');
  // ---- tur ve senkronizasyon
  const land0 = R.MAP.land[views[0].players[0].island];
  ok((await req('POST', `/api/rooms/${code}/action`, { token: tokens[1], action: { type: 'build', kind: 'ev', cell: R.MAP.land[views[1].players[1].island][0] } })).status === 400, 'sırası olmayan oyuncu hamle yapamaz');
  ok((await req('POST', `/api/rooms/${code}/action`, { token: 'sahte', action: { type: 'endTurn' } })).status === 403, 'sahte jeton reddedilir');
  const a1 = await req('POST', `/api/rooms/${code}/action`, { token: tokens[0], id: 'x1', action: { type: 'build', kind: 'ev', cell: land0[0] } });
  ok(a1.body.ok, 'ev inşa edildi');
  const dup = await req('POST', `/api/rooms/${code}/action`, { token: tokens[0], id: 'x1', action: { type: 'build', kind: 'ev', cell: land0[0] } });
  ok(dup.body.ok && rooms.get(code).state.structures.length === 1 && rooms.get(code).state.players[0].score === 2, 'aynı işlem iki kez gelince çift yapı/puan oluşmaz');
  // Eşzamanlı istekler: aynı anda 5 farklı inşaat isteği → yalnızca biri geçerli olmalı (tek temel hamle)
  await req('POST', `/api/rooms/${code}/action`, { token: tokens[0], id: 'e1', action: { type: 'endTurn' } });
  const race = await Promise.all([0, 1, 2, 3, 4].map(i => req('POST', `/api/rooms/${code}/action`, { token: tokens[1], id: 'r' + i, action: { type: 'build', kind: 'yol', cell: R.MAP.land[views[1].players[1].island][i] } })));
  ok(race.filter(r => r.body.ok).length === 1 && rooms.get(code).state.structures.filter(s => s.owner === 1).length === 1, 'eşzamanlı istekler fazladan hamle oluşturmaz');
  await until(() => ss.every(s => s.last.structures.length === 2));
  ok(ss.every(s => s.last.structures.length === 2 && s.last.structures[0].cell === land0[0]), 'yapılar bütün cihazlarda aynı konumda');
  ok(ss[2].last.players[1].hand.length === 0, 'kart çekimi sonrası da gizlilik korunur');
  // ---- kart çekme yalnız ilgili oyuncuya
  await req('POST', `/api/rooms/${code}/action`, { token: tokens[1], id: 'd1', action: { type: 'draw' } });
  await until(() => ss[1].last.players[1].hand.length === 3);
  ok(ss[1].last.players[1].hand.length === 3 && ss[0].last.players[1].handCount === 3 && ss[0].last.players[1].hand.length === 0, 'çekilen kartın içeriği yalnız sahibine gider');
  const drawEv = ss[0].last.events.find(e => e.type === 'draw'); ok(!drawEv || drawEv.card === undefined, 'olay akışında rakibin kartı görünmez');
  // ---- bağlantı kopması ve geri dönme
  ss[2].close(); await until(() => ss[0].last.conn[2] === 'off');
  ok(ss[0].last.conn[2] === 'off', 'kopan oyuncu diğerlerinde "bağlantı yok" görünür');
  ok(rooms.has(code), 'bağlantı kopunca oyun silinmez');
  ss[0].close(); await wait(100); ok(rooms.has(code), 'oda sahibi kopunca oyun silinmez');
  const rejoin = await req('POST', `/api/rooms/${code}/join`, { token: tokens[2] });
  ok(rejoin.body.rejoin && rejoin.body.slot === 2, 'aynı jetonla geri dönüş');
  const s2 = stream(code, tokens[2]); await until(() => s2.last && s2.last.kind === 'game');
  ok(s2.last.players[2].hand.length === 2 && s2.last.structures.length === 2 && s2.last.turn.p === 1, 'geri dönen oyuncu: kartlar, yapılar, tur korunur');
  ss[0] = stream(code, tokens[0]);
  // ---- sunucu yeniden başlatma: kalıcılık
  await wait(600);
  const saved = JSON.parse(fs.readFileSync(path.join(tmp, 'rooms.json'), 'utf8'));
  ok(saved.some(r => r.code === code && r.state.structures.length === 2), 'oyun durumu diske kaydedildi');
  rooms.clear(); load();
  ok(rooms.has(code) && rooms.get(code).state.players[1].hand.length === 3, 'yeniden başlatma sonrası oda ve kartlar geri yüklendi');
  // ---- YZ ile tam oyun (2 kişilik oda: insan + YZ). İnsan her tur YZ önerisiyle oynar.
  const c2 = await req('POST', '/api/rooms', { size: 2, name: 'Tek' });
  await req('POST', `/api/rooms/${c2.body.code}/lobby`, { token: c2.body.token, op: 'addAI' });
  const st2 = stream(c2.body.code, c2.body.token);
  ok((await req('POST', `/api/rooms/${c2.body.code}/lobby`, { token: c2.body.token, op: 'start' })).body.ok, 'YZ rakibi olan oda başladı');
  const AI = require('../shared/ai.js');
  const room2 = rooms.get(c2.body.code); let guard = 0;
  while (room2.state.winner == null && guard++ < 30000) {
    if (R.pendingActor(room2.state) === 0) { const a = AI.nextAction(room2.state, 0) || { type: 'endTurn' }; await req('POST', `/api/rooms/${c2.body.code}/action`, { token: c2.body.token, id: 'g' + guard, action: a }); }
    else await wait(10);
  }
  ok(room2.state.winner != null && room2.status === 'ended', 'sunucu üzerinden YZ ile tam oyun tamamlandı (kazanan: ' + (room2.state.winner != null ? room2.state.players[room2.state.winner].name : '-') + ')');
  await until(() => st2.last && st2.last.winner != null);
  ok(st2.last.winner != null, 'zafer bilgisi istemciye ulaştı');

  console.log(`GEÇEN: ${pass}  KALAN: ${fail}`);
  if (fail) console.log('Başarısız:\n - ' + failures.join('\n - '));
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
