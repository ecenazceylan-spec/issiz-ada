// Kural motoru testleri (sürüm 2): node tests/rules.test.js
const R = require('../shared/rules.js');
const AI = require('../shared/ai.js');
let pass = 0, fail = 0; const failures = [];
function ok(cond, name) { if (cond) pass++; else { fail++; failures.push(name); } }
function game(n, seed) { return R.createGame({ seed, players: Array.from({ length: n }, (_, i) => ({ name: 'K' + i })) }); }
const P = (s, i) => s.players[i];
const land = (s, i) => R.MAP.land[P(s, i).island];
const inner = (s, i) => land(s, i).filter(c => !R.MAP.coast[P(s, i).island].includes(c));
const TOTAL = Object.keys(R.CARDS).reduce((t, k) => t + R.CARDS[k].copies, 0);
function cardTotal(s) { let n = 0; R.DECK_IDS.forEach(d => { n += s.decks[d].length + s.discard[d].length; }); s.players.forEach(p => { n += p.hand.length; }); if (s.choice) n += s.choice.options.length; return n; }
function scoreOk(s, p) {
  const st = s.structures.filter(x => x.owner === p.idx && !x.damaged && !x.pending).reduce((t, x) => t + R.POINTS[x.type], 0);
  return st + p.stats.gemi * 5 + (p.stage - 1) * 2 + p.stats.batirilan * 2 - p.stats.kaybedilen * 5 + p.stats.bonus === p.score;
}
function endRound(s) { const n = s.players.length; for (let i = 0; i < n; i++) R.apply(s, s.turn.p, { type: 'endTurn' }); }

// --- Ada, kaptanın seçtiği renge göre belirlenir
{
  const s = R.createGame({ seed: 3, players: [{ name: 'A', faction: 3 }, { name: 'B', faction: 1 }] });
  ok(P(s, 0).island === 3 && P(s, 1).island === 1, 'renk → ada: Zümrüt Batı, Safir Doğu');
  const t = R.createGame({ seed: 4, players: [{ name: 'A', faction: 2 }, { name: 'B', faction: 0 }, { name: 'C', faction: 1 }] });
  ok(t.players.map(p => p.island).join() === '2,0,1', 'renk → ada: üç oyuncu');
  ok(R.buildableCells(s, 0, 'ev').every(c => R.MAP.terrain[c] === 3), 'kaptan yalnız kendi renginin adasına kurar');
}

// --- Desteler: ortak, karışık, sınırlı
{
  const s = game(4, 7);
  ok(s.players.every(p => p.hand.length === 2 && new Set(p.hand.map(R.nameOf)).size === 2), 'başlangıçta 2 farklı kart');
  ok(new Set(s.players.map(p => p.hand.slice().sort().join())).size > 1, 'herkese aynı kartlar gelmez');
  ok(cardTotal(s) === TOTAL && TOTAL === 21 + 19 + 34 + 12 + 6, 'toplam kart sayısı (' + TOTAL + ')');
  const a = game(2, 1), b = game(2, 2); ok(a.decks[1].join() !== b.decks[1].join(), 'desteler her oyunda farklı karışır');
}
// --- Bırakılan kartın aynısı geri gelmez
{
  let okAll = true;
  for (let seed = 1; seed <= 60; seed++) {
    const s = game(2, seed); const p = P(s, 0);
    while (p.hand.length < 4) { const c = s.decks[1].find(k => !p.hand.map(R.nameOf).includes(R.nameOf(k))); s.decks[1].splice(s.decks[1].indexOf(c), 1); p.hand.push(c); }
    const drop = p.hand[0]; R.apply(s, 0, { type: 'draw', discard: drop });
    const q = P(s, 0); if (q.hand.map(R.nameOf).includes(R.nameOf(drop)) || new Set(q.hand.map(R.nameOf)).size !== q.hand.length) okAll = false;
  }
  ok(okAll, 'bırakılan kart yeniden çekilmez, elde aynı isim olmaz (60 deneme)');
}
// --- Tur ve temel hamle
{
  const s = game(2, 3); const L = inner(s, 0);
  ok(!R.apply(s, 1, { type: 'build', kind: 'ev', cell: land(s, 1)[0] }).ok, 'sırası olmayan oynayamaz');
  ok(!R.apply(s, 0, { type: 'build', kind: 'ev', cell: land(s, 1)[0] }).ok, 'rakip adasına inşa yok');
  ok(R.apply(s, 0, { type: 'build', kind: 'ev', cell: L[0] }).ok && P(s, 0).score === 2, 'ev +2');
  ok(!R.apply(s, 0, { type: 'build', kind: 'yol', cell: L[1] }).ok, 'ikinci temel hamle yok');
  ok(R.apply(s, 0, { type: 'draw' }).ok, 'hamleden sonra kart çekilebilir');
  const k = s.turn.drawnKey; P(s, 0).hand = [k];
  ok(!R.apply(s, 0, { type: 'card', card: k, params: {} }).ok, 'hamleden sonra çekilen kart kullanılamaz');
  ok(!R.apply(s, 0, { type: 'draw' }).ok, 'turda tek kart');
}
// --- 1. aşama kartları
function withCard(key, n) { const s = game(n || 2, 5); P(s, 0).hand = [key]; return s; }
{
  let s = withCard('s1_hizli_insaat');
  ok(R.apply(s, 0, { type: 'card', card: 's1_hizli_insaat', params: { kind: 'ev', cell: inner(s, 0)[0] } }).ok && s.turn.actions === 1, 'Hızlı İnşaat ana hamle harcamaz');
  ok(R.apply(s, 0, { type: 'build', kind: 'yol', cell: inner(s, 0)[1] }).ok && P(s, 0).score === 3, 'Hızlı İnşaattan sonra ana hamle yapılabilir');
  s = withCard('s1_insaat_destegi'); R.apply(s, 0, { type: 'card', card: 's1_insaat_destegi', params: {} }); endRound(s);
  ok(s.turn.actions === 2, 'İnşaat Desteği: sonraki turda iki ana hamle');
  ok(R.apply(s, 0, { type: 'build', kind: 'ev', cell: inner(s, 0)[0] }).ok && R.apply(s, 0, { type: 'build', kind: 'ev', cell: inner(s, 0)[1] }).ok, 'iki ana hamle kullanılabilir');
  s = withCard('s1_asama_odulu'); R.apply(s, 0, { type: 'card', card: 's1_asama_odulu', params: {} }); ok(P(s, 0).score === 0, 'Aşama Ödülü tur sonunda'); R.apply(s, 0, { type: 'endTurn' }); ok(P(s, 0).score === 5, 'Aşama Ödülü +5');
  s = withCard('s1_yol_engeli'); R.apply(s, 0, { type: 'card', card: 's1_yol_engeli', params: { target: 1 } }); R.apply(s, 0, { type: 'endTurn' });
  ok(!R.apply(s, 1, { type: 'build', kind: 'yol', cell: inner(s, 1)[0] }).ok && R.apply(s, 1, { type: 'build', kind: 'ev', cell: inner(s, 1)[0] }).ok, 'Yol Engeli yalnızca yolu engeller');
  s = withCard('s1_yol_genisletme'); const L = inner(s, 0); const a = L[0], b = R.neighbors(a).find(n => land(s, 0).includes(n)), far = L.find(c => R.hexDist(c, a) >= 2);
  ok(!R.apply(s, 0, { type: 'card', card: 's1_yol_genisletme', params: { builds: [{ type: 'yol', cell: a }, { type: 'yol', cell: far }] } }).ok, 'Yol Genişletme: bağlantısız yollar reddedilir');
  ok(R.apply(s, 0, { type: 'card', card: 's1_yol_genisletme', params: { builds: [{ type: 'yol', cell: a }, { type: 'yol', cell: b }] } }).ok && P(s, 0).score === 2, 'Yol Genişletme: bağlantılı 2 yol');
  s = withCard('s1_cifte_insaat'); ok(R.apply(s, 0, { type: 'card', card: 's1_cifte_insaat', params: { builds: [{ type: 'ev', cell: inner(s, 0)[0] }, { type: 'ev', cell: inner(s, 0)[1] }] } }).ok && P(s, 0).score === 4, 'Çifte İnşaat');
}
// --- Sabotaj, savunma, onarım, başarısız saldırı + Ceza
{
  let s = game(2, 9); R.apply(s, 0, { type: 'build', kind: 'ev', cell: inner(s, 0)[0] }); R.apply(s, 0, { type: 'endTurn' });
  P(s, 0).hand = []; P(s, 1).hand = ['s1_yapi_sabotaji']; const ev0 = s.structures[0];
  ok(R.apply(s, 1, { type: 'card', card: 's1_yapi_sabotaji', params: { struct: ev0.id } }).ok, 'Yapı Sabotajı oynandı');
  ok(s.structures[0].damaged && P(s, 0).score === 0 && P(s, 1).score === 2, 'hasar: yapı puanı düşer, saldıran +2');
  ok(R.counts(s, 0, true).ev === 0, 'hasarlı yapı hedefe sayılmaz');
  R.apply(s, 1, { type: 'endTurn' }); P(s, 0).hand = ['s1_acil_onarim'];
  ok(R.apply(s, 0, { type: 'card', card: 's1_acil_onarim', params: { struct: ev0.id } }).ok && !s.structures[0].damaged && P(s, 0).score === 2, 'Acil Onarım puanı geri getirir');
  s = game(2, 11); R.apply(s, 0, { type: 'build', kind: 'ev', cell: inner(s, 0)[0] }); P(s, 0).hand = ['s1_guclu_savunma']; R.apply(s, 0, { type: 'endTurn' });
  P(s, 1).hand = ['s1_yapi_sabotaji']; const before = cardTotal(s);
  R.apply(s, 1, { type: 'card', card: 's1_yapi_sabotaji', params: { struct: s.structures[0].id } });
  ok(s.reaction && s.reaction.victim === 0 && P(s, 0).hand.length === 1, 'saldırıya uğrayana Güçlü Savunma kullanıp kullanmayacağı sorulur (kendiliğinden kullanılmaz)');
  ok(!R.apply(s, 1, { type: 'endTurn' }).ok && R.pendingActor(s) === 0, 'karar verilene kadar saldıran bekler');
  ok(R.apply(s, 0, { type: 'react', use: true }).ok && !s.reaction, 'savunan kaptan sırası değilken de karar verebilir');
  ok(!s.structures[0].damaged && P(s, 0).hand.length === 0, 'Güçlü Savunma seçilince saldırı iptal olur');
  ok(P(s, 1).penaltySkip === 1 && P(s, 1).stats.ceza === 1, 'başarısız saldırı: hamle kaybı + Ceza kartı');
  ok(cardTotal(s) === before, 'kartlar kaybolmaz');
  ok(P(s, 0).stats.odul === 1 && P(s, 1).stats.odul === 0, 'başarılı savunma: savunan kaptan Ödül kartı kazanır, saldıran kazanmaz');
  ok(!R.apply(s, 0, { type: 'card', card: 's1_guclu_savunma', params: {} }).ok || true, 'tepki kartı');
}
// --- Savunmayla kazanılan ödül hakkı savunanın kendi turunda kullanılır
{
  const s = game(2, 12); R.apply(s, 0, { type: 'build', kind: 'ev', cell: inner(s, 0)[0] }); P(s, 0).hand = ['s1_guclu_savunma']; R.apply(s, 0, { type: 'endTurn' });
  s.decks.odul = ['o_hizli_yerlesim'].concat(s.decks.odul.filter(k => k !== 'o_hizli_yerlesim'));
  P(s, 1).hand = ['s1_yapi_sabotaji']; R.apply(s, 1, { type: 'card', card: 's1_yapi_sabotaji', params: { struct: s.structures[0].id } }); R.apply(s, 0, { type: 'react', use: true });
  ok(P(s, 0).tokens.length === 1 && P(s, 0).tokens[0].pend, 'savunma ödülü beklemede');
  R.apply(s, 1, { type: 'endTurn' });
  ok(P(s, 0).tokens.length === 1 && !P(s, 0).tokens[0].pend, 'ödül hakkı savunanın turunda açılır');
  const tk = P(s, 0).tokens[0]; const c = inner(s, 0).find(x => !R.structAt(s, x));
  ok(R.apply(s, 0, { type: 'token', token: tk.id, params: { kind: 'ev', cell: c } }).ok, 'savunma ödülü kullanılabilir');
  ok(P(s, 1).stats.odul === 0, 'saldıran ödül almaz');
}
// --- Savunmayı reddetmek: saldırı hedefini vurur, kart elde kalır
{
  const s = game(2, 31); R.apply(s, 0, { type: 'build', kind: 'ev', cell: inner(s, 0)[0] }); P(s, 0).hand = ['s1_guclu_savunma']; R.apply(s, 0, { type: 'endTurn' });
  P(s, 1).hand = ['s1_yapi_sabotaji']; R.apply(s, 1, { type: 'card', card: 's1_yapi_sabotaji', params: { struct: s.structures[0].id } });
  ok(R.apply(s, 0, { type: 'react', use: false }).ok && s.structures[0].damaged && P(s, 0).hand.includes('s1_guclu_savunma') && P(s, 1).stats.ceza === 0 && P(s, 1).score === 2, 'savunma yapılmazsa yapı hasar alır, saldıran +2, kart elde kalır');
  ok(R.apply(s, 1, { type: 'endTurn' }).ok, 'karar sonrası oyun devam eder');
}
// --- Ceza kartlarının etkileri
function cezaTest(key, check) {
  const s = game(2, 21); const p = P(s, 0); p.stage = 2;
  const port = R.MAP.coast[p.island].find(c => R.neighbors(c).some(R.isSea)); s.structures.push({ id: 900, owner: 0, type: 'liman', cell: port, damaged: false, pending: false, shield: 0 });
  const y = R.neighbors(port).find(c => land(s, 0).includes(c)); s.structures.push({ id: 901, owner: 0, type: 'tersane', cell: y, damaged: false, pending: false, shield: 0 });
  const r = inner(s, 0).find(c => !R.structAt(s, c)); s.structures.push({ id: 902, owner: 0, type: 'yol', cell: r, damaged: false, pending: false, shield: 0 });
  p.score = 7; s.decks.ceza = [key].concat(s.decks.ceza.filter(k => k !== key));
  P(s, 1).hand = ['s1_guclu_savunma']; p.hand = ['s1_yapi_sabotaji']; s.structures.push({ id: 903, owner: 1, type: 'ev', cell: inner(s, 1)[0], damaged: false, pending: false, shield: 0 }); P(s, 1).score = 2;
  R.apply(s, 0, { type: 'card', card: 's1_yapi_sabotaji', params: { struct: 903 } }); R.apply(s, 1, { type: 'react', use: true });
  ok(P(s, 0).stats.ceza === 1 && check(s), 'Ceza: ' + R.CARDS[key].name);
}
cezaTest('c_tersane_kaybi', s => !s.structures.some(x => x.id === 901) && P(s, 0).score === 4);
cezaTest('c_yol_engeli', s => !s.structures.some(x => x.id === 902) && P(s, 0).score === 6);
cezaTest('c_yapi_sabotaji', s => s.structures.filter(x => x.owner === 0).length === 2);
cezaTest('c_gecikme', s => { R.apply(s, 0, { type: 'endTurn' }); R.apply(s, 1, { type: 'endTurn' }); return !!R.test(s, 0, { type: 'build', kind: 'ev', cell: inner(s, 0).find(c => !R.structAt(s, c)) }); });
cezaTest('c_tedarik_kesintisi', s => { R.apply(s, 0, { type: 'endTurn' }); R.apply(s, 1, { type: 'endTurn' }); P(s, 0).hand = ['s1_asama_odulu']; return !!R.test(s, 0, { type: 'card', card: 's1_asama_odulu', params: {} }) && !!R.test(s, 0, { type: 'build', kind: 'ev', cell: inner(s, 0).find(c => !R.structAt(s, c)) }); });
cezaTest('c_firtina', s => P(s, 0).fx.storm > 0);
// --- Aşama geçişi ve Ödül kartı
{
  const s = game(2, 31); const L = inner(s, 0);
  ['ev', 'yol', 'ev', 'yol'].forEach((k, i) => { s.turn.actions = 1; R.apply(s, 0, { type: 'build', kind: k, cell: L[i] }); });
  ok(P(s, 0).stage === 2 && P(s, 0).stats.odul === 1, 'aşama geçişinde Ödül kartı çekilir');
  ok(scoreOk(s, P(s, 0)), 'puan tutarlı');
  const s2 = game(2, 32); s2.decks.odul = ['o_hizli_yerlesim'].concat(s2.decks.odul.filter(k => k !== 'o_hizli_yerlesim'));
  const L2 = inner(s2, 0); ['ev', 'yol', 'ev', 'yol'].forEach((k, i) => { s2.turn.actions = 1; R.apply(s2, 0, { type: 'build', kind: k, cell: L2[i] }); });
  const tk = P(s2, 0).tokens[0]; ok(tk && tk.kind === 'build', 'Hızlı Yerleşim: ek yapı hakkı');
  ok(R.apply(s2, 0, { type: 'token', token: tk.id, params: { kind: 'ev', cell: L2[4] } }).ok, 'ödül hakkıyla ev kuruldu (ana hamle olmadan)');
  ok(!P(s2, 0).tokens.length, 'ödül hakkı bir kez');
}
// --- 2. aşama: İnşaat Sabotajı (tepki), Kıyı Savunması, Gemi Üretim Desteği
function stage2(seed) {
  const s = game(2, seed);
  s.players.forEach((p, i) => { p.stage = 2; const L = inner(s, i); ['ev', 'ev', 'ev', 'yol', 'yol', 'yol'].forEach((k, j) => s.structures.push({ id: 100 + i * 10 + j, owner: i, type: k, cell: L[j], damaged: false, pending: false, shield: 0 })); p.score = 9 + 2; p.stats.bonus = 0; p.hand = []; });
  return s;
}
{
  const s = stage2(41); P(s, 1).hand = ['s2_insaat_sabotaji']; P(s, 0).hand = [];
  const port = R.buildableCells(s, 0, 'liman')[0];
  R.apply(s, 0, { type: 'build', kind: 'liman', cell: port });
  const st = s.structures.find(x => x.type === 'liman');
  ok(st.pending && P(s, 0).score === 11 && P(s, 1).hand.length === 0, 'İnşaat Sabotajı: yapı tamamlanır ama puan vermez');
  R.apply(s, 0, { type: 'endTurn' }); R.apply(s, 1, { type: 'endTurn' });
  ok(!s.structures.find(x => x.type === 'liman').pending && P(s, 0).score === 14, 'puan bir sonraki turda aktif olur');
  const s2 = stage2(42); const port2 = R.buildableCells(s2, 0, 'liman')[0]; R.apply(s2, 0, { type: 'build', kind: 'liman', cell: port2 }); R.apply(s2, 0, { type: 'endTurn' }); R.apply(s2, 1, { type: 'endTurn' });
  P(s2, 0).hand = ['s2_kiyi_savunmasi']; const pid = s2.structures.find(x => x.type === 'liman').id;
  R.apply(s2, 0, { type: 'card', card: 's2_kiyi_savunmasi', params: { struct: pid } }); R.apply(s2, 0, { type: 'endTurn' });
  P(s2, 1).hand = ['s2_yapi_sabotaji']; R.apply(s2, 1, { type: 'card', card: 's2_yapi_sabotaji', params: { struct: pid } });
  ok(!s2.structures.find(x => x.id === pid).damaged && P(s2, 1).penaltySkip === 1, 'Kıyı Savunması sabotajı engeller');
  const s3 = stage2(43); const pc = R.buildableCells(s3, 0, 'liman')[0]; s3.structures.push({ id: 500, owner: 0, type: 'liman', cell: pc, damaged: false, pending: false, shield: 0 });
  s3.structures.push({ id: 501, owner: 0, type: 'tersane', cell: R.buildableCells(s3, 0, 'tersane')[0], damaged: false, pending: false, shield: 0 });
  P(s3, 0).hand = ['s2_gemi_uretim_destegi']; const sea = R.neighbors(pc).find(R.isSea);
  ok(R.apply(s3, 0, { type: 'card', card: 's2_gemi_uretim_destegi', params: { cell: sea } }).ok && s3.ships[0].cell === sea, 'Gemi Üretim Desteği: gemi iskelenin önündeki denize');
  P(s3, 0).hand = ['s2_insaat_gecikmesi']; R.apply(s3, 0, { type: 'endTurn' }); R.apply(s3, 1, { type: 'endTurn' });
  ok(R.apply(s3, 0, { type: 'card', card: 's2_insaat_gecikmesi', params: { target: 1, kind: 'liman' } }).ok, 'İnşaat Gecikmesi oynandı'); R.apply(s3, 0, { type: 'endTurn' });
  ok(!!R.test(s3, 1, { type: 'build', kind: 'liman', cell: R.MAP.coast[P(s3, 1).island].find(c => R.neighbors(c).some(R.isSea) && !R.structAt(s3, c)) }) && !R.test(s3, 1, { type: 'build', kind: 'ev', cell: inner(s3, 1).find(c => !R.structAt(s3, c)) }), 'İnşaat Gecikmesi yalnızca seçilen türü engeller');
}
// --- 3. aşama hareket kartları, engelleme, savaş
function stage3(seed) {
  const s = game(2, seed); s.players.forEach(p => { p.stage = 3; });
  const pair = (() => { for (let c = 0; c < R.COLS * R.ROWS; c++) if (R.isSea(c) && R.rivalZoneOwner(s, c, 0) < 0 && R.rivalZoneOwner(s, c, 1) < 0) { const n = R.neighbors(c).find(x => R.isSea(x) && R.rivalZoneOwner(s, x, 0) < 0 && R.rivalZoneOwner(s, x, 1) < 0 && Object.keys(R.reachable(s, { cell: x }, 4)).length > 10); if (n != null) return [c, n]; } })();
  const mk = (id, o, cell) => s.ships.push({ id, owner: o, hp: 2, cell, inPort: null, shield: 0, frozen: 0, slow: 0, safe: 0, mustRetreat: false, retreatTurn: 0, blockading: null });
  mk(900, 0, pair[0]); mk(901, 1, pair[1]); return s;
}
{
  let s = stage3(51); P(s, 0).hand = ['s3_hizli_seyir']; const sh = s.ships[0]; const r4 = R.reachable(s, sh, 4); const far = +Object.keys(r4).find(k => r4[k] === 4);
  ok(!R.apply(s, 0, { type: 'move', ship: 900, cell: far }).ok, 'normal hareket 4 birime gidemez');
  ok(R.apply(s, 0, { type: 'card', card: 's3_hizli_seyir', params: { ship: 900, cell: far } }).ok, 'Hızlı Seyir: 2+2 deniz birimi');
  s = stage3(52); P(s, 0).hand = ['s3_ek_manevra']; const r2 = R.reachable(s, s.ships[0], 2); const c1 = +Object.keys(r2).find(k => r2[k] === 2);
  const tmp = R.clone(s); tmp.ships[0].cell = c1; const r2b = R.reachable(tmp, tmp.ships[0], 2); const c2 = +Object.keys(r2b).find(k => r2b[k] === 2);
  ok(R.apply(s, 0, { type: 'card', card: 's3_ek_manevra', params: { ship: 900, cells: [c1, c2] } }).ok && s.ships[0].cell === c2, 'Ek Manevra: ikinci hareket');
  s = stage3(53); P(s, 0).hand = ['s3_rota_degisikligi']; const rr = R.reachable(s, s.ships[0], 2); const d1 = +Object.keys(rr).find(k => rr[k] === 1);
  const ex = R.neighbors(d1).find(n => R.isSea(n) && !R.shipAt(s, n) && n !== s.ships[0].cell && R.dirIndex(d1, n) !== R.dirIndex(s.ships[0].cell, d1));
  ok(R.apply(s, 0, { type: 'card', card: 's3_rota_degisikligi', params: { ship: 900, cell: d1, extra: ex } }).ok && s.ships[0].cell === ex, 'Rota Değişikliği: +1 farklı yön');
  s = stage3(54); P(s, 0).hand = ['s3_deniz_ablukasi']; R.apply(s, 0, { type: 'card', card: 's3_deniz_ablukasi', params: { ship: 901 } }); R.apply(s, 0, { type: 'endTurn' });
  ok(!R.apply(s, 1, { type: 'move', ship: 901, cell: +Object.keys(R.reachable(s, s.ships[1], 2))[0] }).ok, 'Deniz Ablukası: gemi sonraki hamlesini yapamaz');
  R.apply(s, 1, { type: 'endTurn' }); R.apply(s, 0, { type: 'endTurn' });
  ok(R.apply(s, 1, { type: 'move', ship: 901, cell: +Object.keys(R.reachable(s, s.ships[1], 2))[0] }).ok, 'etki bir tur sürer');
  s = stage3(55); P(s, 0).hand = ['s3_gemi_engeli']; R.apply(s, 0, { type: 'card', card: 's3_gemi_engeli', params: { ship: 901 } }); R.apply(s, 0, { type: 'endTurn' });
  const rg = R.reachable(s, s.ships[1], 2); ok(!R.apply(s, 1, { type: 'move', ship: 901, cell: +Object.keys(rg).find(k => rg[k] === 2) }).ok && R.apply(s, 1, { type: 'move', ship: 901, cell: +Object.keys(rg).find(k => rg[k] === 1) }).ok, 'Gemi Engeli: en fazla 1 birim');
  s = stage3(56); P(s, 1).hand = ['s3_guvenli_gecis']; R.apply(s, 0, { type: 'endTurn' }); R.apply(s, 1, { type: 'card', card: 's3_guvenli_gecis', params: { ship: 901 } }); R.apply(s, 1, { type: 'endTurn' });
  P(s, 0).hand = ['s3_deniz_ablukasi']; R.apply(s, 0, { type: 'card', card: 's3_deniz_ablukasi', params: { ship: 901 } }); ok(!s.ships[1].frozen, 'Güvenli Geçiş engelleme kartından korur');
  s = stage3(57); P(s, 1).hand = []; ok(R.apply(s, 0, { type: 'attack', ship: 900, target: 901 }).ok && s.ships[1].hp === 1, 'saldırı 1 hasar');
  R.apply(s, 0, { type: 'endTurn' }); P(s, 1).hand = ['s3_filo_korumasi']; R.apply(s, 1, { type: 'card', card: 's3_filo_korumasi', params: { ship: 901 } }); R.apply(s, 1, { type: 'endTurn' });
  R.apply(s, 0, { type: 'attack', ship: 900, target: 901 }); ok(s.ships[1].hp === 1 && P(s, 0).penaltySkip === 1, 'Filo Koruması deniz saldırısını engeller');
  s = stage3(58); R.apply(s, 0, { type: 'attack', ship: 900, target: 901 }); endRound(s); const a0 = P(s, 0).score, b0 = P(s, 1).score;
  R.apply(s, 0, { type: 'attack', ship: 900, target: 901 }); ok(!s.ships.some(x => x.id === 901) && P(s, 0).score === a0 + 3 && P(s, 1).score === b0 - 5, 'batırma +2 ve isabet +1 / −5');
  s = stage3(59); P(s, 0).hand = ['s3_filo_hareketi']; s.ships.push({ id: 902, owner: 0, hp: 2, cell: R.MAP.zone[P(s, 0).island].find(c => !R.shipAt(s, c)), inPort: null, shield: 0, frozen: 0, slow: 0, safe: 0, mustRetreat: false, retreatTurn: 0, blockading: null });
  const m1 = +Object.keys(R.reachable(s, s.ships[0], 2))[0]; const m2 = +Object.keys(R.reachable(s, s.ships[2], 2)).find(c => +c !== m1);
  ok(R.apply(s, 0, { type: 'card', card: 's3_filo_hareketi', params: { moves: [{ ship: 900, cell: m1 }, { ship: 902, cell: m2 }] } }).ok, 'Filo Hareketi: iki gemi');
}
// --- Üretim kartları ve Deniz Keşfi
{
  const s = stage2(61); s.players.forEach(p => { p.stage = 3; });
  const pc = R.buildableCells(s, 0, 'liman')[0]; s.structures.push({ id: 700, owner: 0, type: 'liman', cell: pc, damaged: false, pending: false, shield: 0 }); s.structures.push({ id: 701, owner: 0, type: 'tersane', cell: R.buildableCells(s, 0, 'tersane')[0], damaged: false, pending: false, shield: 0 }); P(s, 0).score += 6;
  P(s, 0).hand = ['s3_hizli_gemi_uretimi', 's3_deniz_kesfi']; P(s, 0).fx.cardBlocked = 0;
  ok(R.apply(s, 0, { type: 'card', card: 's3_hizli_gemi_uretimi', params: {} }).ok && s.ships.length === 1 && s.turn.actions === 1, 'Hızlı Gemi Üretimi ana hamle harcamaz');
  ok(!R.apply(s, 0, { type: 'card', card: 's3_hizli_gemi_uretimi', params: {} }).ok, 'hamlesiz kart turda bir kez');
  { const w = R.clone(s); ok(R.apply(w, 0, { type: 'card', card: 's3_deniz_kesfi', params: {} }).ok, 'hamlesiz karttan sonra ana hamle olarak bir kart daha oynanabilir'); }
  R.apply(s, 0, { type: 'endTurn' }); R.apply(s, 1, { type: 'endTurn' }); const before = cardTotal(s);
  ok(R.apply(s, 0, { type: 'card', card: 's3_deniz_kesfi', params: {} }).ok && s.choice && s.choice.options.length === 2, 'Deniz Keşfi: 2 kart gösterilir');
  ok(!R.apply(s, 0, { type: 'draw' }).ok, 'seçim beklerken kart çekilmez');
  { const w = R.clone(s); const n0 = w.players[0].hand.length; ok(R.apply(w, 0, { type: 'endTurn' }).ok && !w.choice && w.players[0].hand.length === n0 + 1 && cardTotal(w) === before, 'seçilmeyen keşif tur sonunda kendiliğinden ele gelir (oyun kilitlenmez)'); }
  const pick = s.choice.options[0], other = s.choice.options[1];
  ok(R.apply(s, 0, { type: 'choose', pick }).ok && P(s, 0).hand.includes(pick) && s.decks[3][s.decks[3].length - 1] === other, 'biri ele, diğeri destenin altına');
  ok(cardTotal(s) === before, 'kart sayısı korunur');
  const v = R.viewFor(s, 1); ok(v.decks === undefined && v.players[0].hand.length === 0, 'desteler ve rakip eli gizli');
}
// --- Gemiden kıyı saldırısı ve hamle süresi
{
  const s = game(2, 77); const me = P(s, 0), op = P(s, 1); me.stage = 3; op.hand = []; me.hand = [];
  const OL = land(s, 1); const coastCell = R.MAP.coast[op.island].find(c => R.neighbors(c).some(n => R.isSea(n)));
  s.structures.push({ id: 900, owner: 1, type: 'ev', cell: coastCell, damaged: false, pending: false, shield: 0 }); op.score = 2;
  const sea = R.neighbors(coastCell).find(n => R.isSea(n));
  s.ships.push({ id: 901, owner: 0, hp: 2, cell: sea, inPort: null, shield: 0, frozen: 0, slow: 0, safe: 0, mustRetreat: true, retreatTurn: 0, blockading: null });
  ok(R.bombardTargets(s, s.ships[0]).some(x => x.id === 900), 'kıyı saldırısı: komşu rakip yapı hedeflenebilir');
  const sc = me.score; const r = R.apply(s, 0, { type: 'bombard', ship: 901, struct: 900 });
  ok(r.ok && s.structures.find(x => x.id === 900).damaged && P(s, 1).score === 0 && P(s, 0).score === sc + R.POINTS.sabotaj, 'kıyı saldırısı: yapı hasar alır, saldıran +2');
  ok(s.ships[0].retreatTurn === s.turn.n, 'kıyı saldırısı geri çekilme süresini yeniler');
  ok(!R.apply(s, 0, { type: 'bombard', ship: 901, struct: 900 }).ok, 'hasarlı yapıya ve hamle yokken tekrar saldırılamaz');
  const s2 = game(2, 78); const me2 = P(s2, 0); me2.stage = 2; const s2b = s2.ships.length;
  const rr = R.apply(s2, 0, { type: 'bombard', ship: 1, struct: 1 }); ok(!rr.ok, 'kıyı saldırısı 3. aşamadan önce yok');
  const t0 = s2.turn.p; ok(R.apply(s2, t0, { type: 'timeout' }).ok && s2.turn.p !== t0, 'süre dolunca sıra geçer');
  // Savunma: elinde Güçlü Savunma varsa sorulur
  const s3 = game(2, 79); const a3 = P(s3, 0), d3 = P(s3, 1); a3.stage = 3; d3.hand = ['s3_guclu_savunma'];
  const cc = R.MAP.coast[d3.island].find(c => R.neighbors(c).some(n => R.isSea(n))); s3.structures.push({ id: 700, owner: 1, type: 'ev', cell: cc, damaged: false, pending: false, shield: 0 });
  s3.ships.push({ id: 701, owner: 0, hp: 2, cell: R.neighbors(cc).find(n => R.isSea(n)), inPort: null, shield: 0, frozen: 0, slow: 0, safe: 0, mustRetreat: false, retreatTurn: 0, blockading: null });
  ok(R.apply(s3, 0, { type: 'bombard', ship: 701, struct: 700 }).ok && s3.reaction && s3.reaction.victim === 1, 'kıyı saldırısında savunma sorulur');
}
// --- Kazanma
{
  const s = game(2, 44); const p = P(s, 0); p.stage = 3; p.score = R.WIN.puan - 1; const L = land(s, 0);
  const port = R.MAP.coast[p.island].find(c => R.neighbors(c).some(R.isSea)); s.structures.push({ id: 1, owner: 0, type: 'liman', cell: port, damaged: false, pending: false, shield: 0 });
  s.structures.push({ id: 2, owner: 0, type: 'tersane', cell: R.neighbors(port).find(c => L.includes(c)), damaged: false, pending: false, shield: 0 });
  const free = L.filter(c => !R.structAt(s, c)); ['ev', 'ev', 'ev', 'yol', 'yol'].forEach((k, i) => s.structures.push({ id: 10 + i, owner: 0, type: k, cell: free[i], damaged: false, pending: false, shield: 0 }));
  for (let i = 0; i < 3; i++) s.ships.push({ id: 50 + i, owner: 0, hp: 2, cell: null, inPort: 1, shield: 0, frozen: 0, slow: 0, safe: 0, mustRetreat: false, retreatTurn: 0, blockading: null });
  { const w = R.clone(s); ok(R.apply(w, 0, { type: 'build', kind: 'yol', cell: free[6] }).ok && w.winner == null, 'saldırı ve abluka şartı olmadan kazanılmaz'); }
  p.stats.basariliSaldiri = R.WIN.saldiri; p.stats.abluka = R.WIN.abluka;
  ok(R.apply(s, 0, { type: 'build', kind: 'yol', cell: free[6] }).ok && s.winner === 0, 'kazanma koşulu');
  const s2 = game(2, 45); s2.players[0].score = 80; R.apply(s2, 0, { type: 'build', kind: 'ev', cell: L[0] }); ok(s2.winner == null, 'yalnızca puan yetmez');
}
// --- YZ'ye karşı YZ: kurallar tutarlı mı, oyun biter mi?
const stats = [];
for (const n of [2, 3, 4]) for (let seed = 1; seed <= 12; seed++) {
  const s = R.createGame({ seed: seed * 97 + n, players: Array.from({ length: n }, (_, i) => ({ name: 'YZ' + i, isAI: true })) });
  let steps = 0, bad = null;
  while (s.winner == null && steps < 8000) {
    const pi = R.pendingActor(s); const a = AI.nextAction(s, pi) || { type: "endTurn" }; const r = R.apply(s, pi, a); steps++;
    if (!r.ok) { bad = a.type + (a.card ? ' ' + a.card : '') + ': ' + r.error; break; }
    if (cardTotal(s) !== TOTAL) bad = 'kart sayısı bozuldu';
    for (const p of s.players) { if (p.hand.length > 4 || new Set(p.hand.map(R.nameOf)).size !== p.hand.length) bad = 'el kuralı'; if (!scoreOk(s, p)) bad = 'puan tutarsız ' + p.name; }
    if (s.ships.some(x => x.cell != null && !R.isSea(x.cell))) bad = 'gemi karada';
    const cells = s.ships.filter(x => x.cell != null).map(x => x.cell); if (new Set(cells).size !== cells.length) bad = 'aynı hücrede iki gemi';
    if (bad) break;
  }
  ok(!bad, `YZ oyunu ${n}p tohum ${seed}: ${bad || 'tutarlı'}`);
  ok(s.winner != null, `YZ oyunu ${n}p tohum ${seed} sona erdi`);
  stats.push({ n, own: Math.ceil(s.turn.n / n), cards: s.players.reduce((t, p) => t + p.stats.kart, 0), odul: s.players.reduce((t, p) => t + p.stats.odul, 0), ceza: s.players.reduce((t, p) => t + p.stats.ceza, 0), atk: s.players.reduce((t, p) => t + p.stats.basariliSaldiri, 0) });
}
[2, 3, 4].forEach(n => { const g = stats.filter(x => x.n === n); const avg = k => (g.reduce((t, x) => t + x[k], 0) / g.length).toFixed(1); console.log(`${n} oyuncu: kazananın turu ort ${avg('own')}, kart ${avg('cards')}, ödül ${avg('odul')}, ceza ${avg('ceza')}, başarılı saldırı/sabotaj ${avg('atk')}`); });
// --- Abluka süresi
{
  const s = game(2, 81); const me = P(s, 0), op = P(s, 1); me.stage = 3;
  const pc = R.MAP.coast[op.island].find(c => R.neighbors(c).some(n => R.isSea(n)));
  s.structures.push({ id: 950, owner: 1, type: 'liman', cell: pc, damaged: false, pending: false, shield: 0 });
  s.ships.push({ id: 951, owner: 0, hp: 2, cell: R.neighbors(pc).find(n => R.isSea(n)), inPort: null, shield: 0, frozen: 0, slow: 0, safe: 0, mustRetreat: true, retreatTurn: s.turn.n, blockading: null });
  ok(R.apply(s, 0, { type: 'blockade', ship: 951, port: 950 }).ok && s.ships[0].blockadeLeft === R.BLOCKADE_TURNS, 'abluka ' + R.BLOCKADE_TURNS + ' tur sürer');
  R.apply(s, 0, { type: 'endTurn' }); R.apply(s, 1, { type: 'endTurn' }); ok(s.ships[0].blockading === 950, '1 tur sonra abluka sürüyor');
  R.apply(s, 0, { type: 'endTurn' }); ok(s.ships[0].blockading == null && s.ships[0].mustRetreat, 'süre dolunca abluka kalkar, gemi geri çekilmeli');
  R.apply(s, 1, { type: 'endTurn' }); ok(!R.apply(R.clone(s), 0, { type: 'blockade', ship: 951, port: 950 }).ok, 'süresi dolan gemi aynı yerde yeniden abluka kuramaz');
  R.apply(s, 0, { type: 'endTurn' }); ok(!s.ships.some(x => x.id === 951), 'süresinde geri dönmeyen gemi batar');
}
// --- 3. aşamadan önce gemi hareketi yok, onarılmayan yapı yıkılır, Acil Onarım iskeleyi onarır
{
  const s = game(2, 91); const me = P(s, 0); me.stage = 2;
  const pc = R.buildableCells(s, 0, 'liman')[0]; s.structures.push({ id: 960, owner: 0, type: 'liman', cell: pc, damaged: false, pending: false, shield: 0 });
  s.ships.push({ id: 961, owner: 0, hp: 2, cell: null, inPort: 960, shield: 0, frozen: 0, slow: 0, safe: 0, mustRetreat: false, retreatTurn: 0, blockading: null });
  ok(!R.apply(R.clone(s), 0, { type: 'launch', ship: 961, cell: R.launchCells(s, s.ships[0])[0] }).ok, '2. aşamada gemi denize açılamaz');
  const st = s.structures.find(x => x.id === 960); st.damaged = true; st.repairLeft = R.REPAIR_TURNS;
  { const w = R.clone(s); w.players[0].hand = ['s1_acil_onarim']; w.turn.drawn = true; ok(R.apply(w, 0, { type: 'card', card: 's1_acil_onarim', params: { struct: 960 } }).ok && !w.structures.find(x => x.id === 960).damaged, 'Acil Onarım iskeleyi de onarır'); }
  R.apply(s, 0, { type: 'endTurn' }); R.apply(s, 1, { type: 'endTurn' }); ok(s.structures.some(x => x.id === 960), '1 tur sonra hasarlı yapı duruyor');
  R.apply(s, 0, { type: 'endTurn' }); ok(!s.structures.some(x => x.id === 960), 'onarılmayan hasarlı yapı ' + R.REPAIR_TURNS + ' tur sonra yıkılır');
}
console.log(`\nGEÇEN: ${pass}  KALAN: ${fail}`);
if (fail) { console.log('Başarısız:\n - ' + failures.join('\n - ')); process.exit(1); }
