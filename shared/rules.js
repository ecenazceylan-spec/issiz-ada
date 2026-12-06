/* ISSIZ ADA — Kural Motoru (sürüm 2: fiziksel kart desteleri)
 * Sunucu (Node) ve istemci (tarayıcı) tarafından ortak kullanılır. Görselden ve ağdan bağımsızdır.
 * Bütün işlemler atomiktir: geçersiz işlem durumu hiç değiştirmez.
 * Kart metinleri fiziksel ISSIZ ADA kartlarından birebir alınmıştır.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.IssizRules = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------------------------------------------------------------- HARİTA
  const COLS = 13, ROWS = 15;
  const ISLANDS = [
    { key: 'kuzey', name: 'Kuzey Adası', c: 2, r: 2, radius: 2, biome: 'orman' },
    { key: 'dogu', name: 'Doğu Adası', c: 10, r: 2, radius: 2, biome: 'cayir' },
    { key: 'guney', name: 'Güney Adası', c: 10, r: 12, radius: 2, biome: 'tropik' },
    { key: 'bati', name: 'Batı Adası', c: 2, r: 12, radius: 2, biome: 'kaya' },
  ];
  const CENTER = { key: 'issiz', name: 'Issız Ada', c: 6, r: 7, radius: 1, biome: 'gizem' };
  const SEATS = { 2: [0, 2], 3: [0, 1, 2], 4: [0, 1, 2, 3] };

  function cellId(c, r) { return r * COLS + c; }
  function cellCR(id) { return { c: id % COLS, r: Math.floor(id / COLS) }; }
  function inBoard(c, r) { return c >= 0 && c < COLS && r >= 0 && r < ROWS; }
  function toCube(c, r) { const x = c - (r - (r & 1)) / 2; const z = r; return { x, y: -x - z, z }; }
  function hexDist(a, b) {
    const A = cellCR(a), B = cellCR(b); const p = toCube(A.c, A.r), q = toCube(B.c, B.r);
    return Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y), Math.abs(p.z - q.z));
  }
  const ODD = [[1, 0], [1, -1], [0, -1], [-1, 0], [0, 1], [1, 1]];
  const EVEN = [[1, 0], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]];
  function neighbors(id) {
    const { c, r } = cellCR(id); const d = (r & 1) ? ODD : EVEN; const out = [];
    for (const [dc, dr] of d) { const nc = c + dc, nr = r + dr; if (inBoard(nc, nr)) out.push(cellId(nc, nr)); }
    return out;
  }
  function dirIndex(a, b) { const { c, r } = cellCR(a); const d = (r & 1) ? ODD : EVEN; const B = cellCR(b); return d.findIndex(([dc, dr]) => c + dc === B.c && r + dr === B.r); }

  const MAP = (function build() {
    const terrain = new Array(COLS * ROWS).fill(-1);
    const all = ISLANDS.concat([CENTER]);
    all.forEach((isl, idx) => { const center = cellId(isl.c, isl.r); for (let id = 0; id < COLS * ROWS; id++) if (hexDist(id, center) <= isl.radius) terrain[id] = idx; });
    const startSea = cellId(Math.floor(COLS / 2), 1);
    const seen = new Set([startSea]); const q = [startSea]; const rocks = new Set();
    while (q.length) { const c = q.shift(); for (const n of neighbors(c)) if (terrain[n] === -1 && !seen.has(n)) { seen.add(n); q.push(n); } }
    for (let id = 0; id < terrain.length; id++) if (terrain[id] === -1 && !seen.has(id)) { const adj = neighbors(id).map(n => terrain[n]).find(x => x >= 0); if (adj != null) { terrain[id] = adj; rocks.add(id); } }
    const land = [[], [], [], [], []], coast = [[], [], [], [], []], zone = [[], [], [], [], []];
    for (let id = 0; id < terrain.length; id++) {
      const t = terrain[id];
      if (t >= 0) { if (rocks.has(id)) continue; land[t].push(id); if (neighbors(id).some(n => terrain[n] === -1)) coast[t].push(id); }
      else { const adj = new Set(neighbors(id).map(n => terrain[n]).filter(x => x >= 0)); adj.forEach(t2 => zone[t2].push(id)); }
    }
    return { terrain, land, coast, zone, rocks: Array.from(rocks) };
  })();
  function isSea(id) { return MAP.terrain[id] === -1; }

  // ---------------------------------------------------------------- SABİTLER
  const POINTS = { ev: 2, yol: 1, liman: 3, tersane: 3, gemi: 5, asama: 2, batirma: 2, kayip: -5, sabotaj: 2, saldiri: 1 };
  const STRUCT_TYPES = ['ev', 'yol', 'liman', 'tersane'];
  const TYPE_NAME = { ev: 'ev', yol: 'yol', liman: 'iskele', tersane: 'tersane' };
  const TURN_SECONDS = 30;
  const BLOCKADE_TURNS = 2, SHIP_MAX = 4, SHIP_HP = 2, MOVE_RANGE = 2, HAND_LIMIT = 4, START_HAND = 2;
  const WIN = { ev: 3, yol: 3, liman: 1, tersane: 1, gemi: 3, saldiri: 3, abluka: 2, puan: 50 };
  const REPAIR_TURNS = 2; // onarılmayan hasarlı yapı, sahibinin 2 tur sonunda yıkılır
  const STAGE_GOALS = { 1: { ev: 2, yol: 2 }, 2: { ev: 3, yol: 3, liman: 1, tersane: 1, gemi: 1 }, 3: WIN };
  const STAGE_NAMES = { 1: 'Kayıp Topraklar', 2: 'Yelkenlerin Yükselişi', 3: 'Denizlerin Hâkimiyeti' };
  const FACTIONS = [
    { key: 'kizil', name: 'Kızıl Yelken', color: '#b3262e', dark: '#5e0f16' },
    { key: 'safir', name: 'Safir Muhafızları', color: '#1f5fb8', dark: '#0f2a5c' },
    { key: 'altin', name: 'Altın Pusula', color: '#d9a323', dark: '#7a5509' },
    { key: 'zumrut', name: 'Zümrüt Birliği', color: '#24914f', dark: '#0e4a26' },
  ];

  // ---------------------------------------------------------------- KARTLAR (fiziksel kart metinleri)
  // deck: 1, 2, 3, 'odul', 'ceza' · copies: destedeki adet · free: temel hamleyi tüketmez · reactive: kendiliğinden kullanılır
  const CARDS = {
    s1_insaat_destegi: { deck: 1, copies: 2, name: 'İnşaat Desteği', cat: 'insaat', text: 'Bu kartı kullandığında bir sonraki turunda iki ana hamle yapabilirsin. Kartı kullandığın turda ek hamle kazanamazsın.' },
    s1_yol_engeli: { deck: 1, copies: 3, name: 'Yol Engeli', cat: 'saldiri', text: 'Seçtiğin rakibin bir sonraki yol inşasını engelle.' },
    s1_guclu_savunma: { deck: 1, copies: 2, name: 'Güçlü Savunma', cat: 'savunma', reactive: true, text: 'Sana yönelik bir sabotaj veya saldırı kartını iptal et.' },
    s1_asama_odulu: { deck: 1, copies: 2, name: 'Aşama Ödülü', cat: 'ozel', text: 'Bu tur sonunda +5 puan kazan.' },
    s1_yapi_sabotaji: { deck: 1, copies: 4, name: 'Yapı Sabotajı', cat: 'saldiri', text: 'Rakibin bir evine veya yoluna zarar ver. (Savunulmazsa +2 puan kazan.)' },
    s1_yol_genisletme: { deck: 1, copies: 2, name: 'Yol Genişletme', cat: 'insaat', text: 'Tek ana hamlede birbirine bağlantılı 2 yol inşa et.' },
    s1_acil_onarim: { deck: 1, copies: 2, name: 'Acil Onarım', cat: 'savunma', text: 'Hasar almış bir yapını onar ve puanını geri kazan.' },
    s1_cifte_insaat: { deck: 1, copies: 2, name: 'Çifte İnşaat', cat: 'insaat', text: 'Tek ana hamlede 2 yapı inşa et (ev, yol veya ikisi birlikte).' },
    s1_hizli_insaat: { deck: 1, copies: 2, name: 'Hızlı İnşaat', cat: 'insaat', free: true, text: 'Bu tur bir ev veya yolu ana hamle harcamadan inşa et.' },

    s2_gemi_uretim_destegi: { deck: 2, copies: 2, name: 'Gemi Üretim Desteği', cat: 'denizcilik', text: 'İlk gemini ürettiğinde aynı hamlede iskelenin önündeki ilk deniz birimine yerleştir.' },
    s2_hizli_insaat: { deck: 2, copies: 2, name: 'Hızlı İnşaat', cat: 'insaat', free: true, text: 'Ana hamleni harcamadan 1 iskele veya tersane inşa et.' },
    s2_insaat_gecikmesi: { deck: 2, copies: 3, name: 'İnşaat Gecikmesi', cat: 'saldiri', text: 'Seçtiğin rakibin bir sonraki turda inşa edeceği yapı türünü engelle.' },
    s2_guclu_savunma: { deck: 2, copies: 2, name: 'Güçlü Savunma', cat: 'savunma', reactive: true, text: 'Sana yönelik bir saldırı veya sabotajı iptal et.' },
    s2_acil_onarim: { deck: 2, copies: 2, name: 'Acil Onarım', cat: 'savunma', text: 'Hasar almış bir yapını onar ve puanını geri kazan.' },
    s2_kiyi_savunmasi: { deck: 2, copies: 2, name: 'Kıyı Savunması', cat: 'savunma', text: 'Bu kartı oynadığında iskeleni veya tersaneni seç. Seçtiğin yapı rakiplerinin bir sonraki sabotaj girişimine karşı korunur.' },
    s2_insaat_sabotaji: { deck: 2, copies: 2, name: 'İnşaat Sabotajı', cat: 'saldiri', reactive: true, text: 'Rakibin iskele veya tersane inşa ettiğinde bu kartı kullan. İnşa edilen yapı tamamlanır ancak ilk turunda puan kazandırmaz. Bir sonraki turda puanı aktif olur.' },
    s2_yapi_sabotaji: { deck: 2, copies: 4, name: 'Yapı Sabotajı', cat: 'saldiri', text: 'Rakibinin bir yapısına saldır. Savunulmazsa yapı hasar alır ve +2 puan kazanırsın.' },

    s3_hizli_seyir: { deck: 3, copies: 2, name: 'Hızlı Seyir', cat: 'denizcilik', text: 'Bir geminin normal hareket mesafesine ek olarak +2 deniz birimi ilerlet.' },
    s3_ek_manevra: { deck: 3, copies: 2, name: 'Ek Manevra', cat: 'denizcilik', text: 'Bir gemine bu tur ikinci bir hareket hakkı ver.' },
    s3_rota_degisikligi: { deck: 3, copies: 2, name: 'Rota Değişikliği', cat: 'denizcilik', text: 'Bir geminin hareketini tamamladıktan sonra 1 deniz birimi daha farklı bir yöne ilerlet.' },
    s3_filo_hareketi: { deck: 3, copies: 2, name: 'Filo Hareketi', cat: 'denizcilik', text: 'İki gemini aynı turda hareket ettir.' },
    s3_guvenli_gecis: { deck: 3, copies: 2, name: 'Güvenli Geçiş', cat: 'savunma', text: 'Bir gemini bu tur rakibin hareket engelleme kartlarından koru.' },
    s3_deniz_ablukasi: { deck: 3, copies: 5, name: 'Deniz Ablukası', cat: 'saldiri', text: 'Rakibinin bir gemisi sonraki deniz hamlesini yapamaz.' },
    s3_yapi_sabotaji: { deck: 3, copies: 4, name: 'Yapı Sabotajı', cat: 'saldiri', text: 'Rakibinin bir yapısına saldır. Savunulmazsa yapı hasar alır ve +2 puan kazanırsın.' },
    s3_liman_baskini: { deck: 3, copies: 3, name: 'Liman Baskını', cat: 'saldiri', text: 'Gemin rakip adanın kıyısındaysa rakibin iskelesine saldırabilirsin.' },
    s3_gemi_engeli: { deck: 3, copies: 3, name: 'Gemi Engeli', cat: 'saldiri', text: 'Rakibin seçtiğin gemisi bir sonraki hareketinde en fazla 1 deniz birimi ilerleyebilir.' },
    s3_guclu_savunma: { deck: 3, copies: 2, name: 'Güçlü Savunma', cat: 'savunma', reactive: true, text: 'Sana yönelik bir saldırıyı veya sabotajı iptal et.' },
    s3_acil_onarim: { deck: 3, copies: 2, name: 'Acil Onarım', cat: 'savunma', text: 'Hasarlı bir yapını onar ve kaybettiğin yapı puanını geri kazan.' },
    s3_filo_korumasi: { deck: 3, copies: 2, name: 'Filo Koruması', cat: 'savunma', text: 'Seçtiğin gemiyi rakibin bir sonraki deniz saldırısına karşı koru.' },
    s3_hizli_gemi_uretimi: { deck: 3, copies: 1, name: 'Hızlı Gemi Üretimi', cat: 'denizcilik', free: true, text: 'Ana hamle harcamadan 1 gemi üret.' },
    s3_cifte_uretim: { deck: 3, copies: 1, name: 'Çifte Üretim', cat: 'denizcilik', text: 'Tek ana hamlede 2 gemi üret.' },
    s3_deniz_kesfi: { deck: 3, copies: 1, name: 'Deniz Keşfi', cat: 'ozel', text: 'Üçüncü aşama destesinden 2 kart çek, 1 tanesini elinde tut, diğerini destenin altına koy.' },

    o_hizli_yerlesim: { deck: 'odul', copies: 2, name: 'Hızlı Yerleşim', cat: 'odul', text: 'Bu tur 1 ek ev veya 1 yol inşa et.' },
    o_liman_genisletme: { deck: 'odul', copies: 2, name: 'Liman Genişletme', cat: 'odul', text: 'İskele veya tersane inşa ederken 1 ek yapı daha kur.' },
    o_filo_destegi: { deck: 'odul', copies: 2, name: 'Filo Desteği', cat: 'odul', text: 'Bu tur 1 ek gemi üret ve seçtiğin gemini hemen hareket ettir.' },
    o_ticaret_avantaji: { deck: 'odul', copies: 2, name: 'Ticaret Avantajı', cat: 'odul', text: 'Bu tur bir oyuncu ile 1 yapı kartını karşılıklı takas et.' },
    o_kesif_rotasi: { deck: 'odul', copies: 2, name: 'Keşif Rotası', cat: 'odul', text: 'Desteden 2 kart çek, birini seçerek eline al, diğerini destenin altına koy.' },
    o_koruma_kalkani: { deck: 'odul', copies: 2, name: 'Koruma Kalkanı', cat: 'odul', text: 'Bir sonraki tur rakibin sana yapacağı ilk saldırıyı etkisiz kıl.' },

    c_yapi_sabotaji: { deck: 'ceza', copies: 1, name: 'Yapı Sabotajı', cat: 'ceza', text: 'Rakibinin seçtiği bir yapısı (ev, iskele veya tersane) yıkılır.' },
    c_tedarik_kesintisi: { deck: 'ceza', copies: 1, name: 'Tedarik Kesintisi', cat: 'ceza', text: 'Bir sonraki tur yapı inşa edemez ve gelişim kartı kullanamazsın.' },
    c_yol_engeli: { deck: 'ceza', copies: 1, name: 'Yol Engeli', cat: 'ceza', text: 'Bir yol bağlantın kapatılır. Seçtiğin yol kartını oyun alanından kaldır.' },
    c_tersane_kaybi: { deck: 'ceza', copies: 1, name: 'Tersane Kaybı', cat: 'ceza', text: 'Mevcut tersanen yıkılır. Yeniden inşa etmek zorundasın.' },
    c_gecikme: { deck: 'ceza', copies: 1, name: 'Gecikme', cat: 'ceza', text: 'Bir sonraki tur herhangi bir yapı inşa edemezsin.' },
    c_firtina: { deck: 'ceza', copies: 1, name: 'Fırtına', cat: 'ceza', text: 'Tüm gemilerin hareketi bu tur boyunca yasaklanır.' },
  };
  const DECK_IDS = [1, 2, 3, 'odul', 'ceza'];
  const DECKS = {}; DECK_IDS.forEach(d => { DECKS[d] = Object.keys(CARDS).filter(k => CARDS[k].deck === d); });
  const DECK_NAMES = { 1: '1. Aşama', 2: '2. Aşama', 3: '3. Aşama', odul: 'Ödül', ceza: 'Ceza' };
  const STORY = {
    ilkEv: 'Adada ilk yaşam belirtileri ortaya çıktı. Yeni bir medeniyetin temelleri atılıyor.',
    ilkYol: 'Yerleşimin parçaları artık birbirine bağlanıyor. Kaptanın adası gelişiyor.',
    liman: 'Deniz artık bir sınır değil, yeni bir başlangıç.',
    gemi: 'Tersanenin kapıları açıldı. Yeni filo, okyanusun çağrısına cevap vermeye hazır.',
    abluka: 'Rakip filo limanın girişini kontrol altına aldı. Deniz yolları artık güvenli değil.',
    batis: 'Bir zamanlar gururla dalgalanan sancak, okyanusun derinliklerinde kayboldu.',
    zafer: 'Takımadaların kaderi değişti. Ufukta yalnızca bir sancak yükseliyor.',
  };

  // ---------------------------------------------------------------- RASTGELE & DESTE
  function rngNext(state) {
    let t = (state.rng = (state.rng + 0x6D2B79F5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function shuffle(state, arr) { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rngNext(state) * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; }
  const nameOf = k => CARDS[k].name;
  function discard(state, key) { state.discard[CARDS[key].deck].push(key); }
  // Ortak desteden çek: elde aynı isim olmaz; az önce bırakılan kart da gelmez. Deste biterse atılanlar karıştırılır.
  function drawFrom(state, deckId, exclude) {
    const ex = new Set(exclude || []);
    for (let pass = 0; pass < 2; pass++) {
      const deck = state.decks[deckId];
      const i = deck.findIndex(k => !ex.has(nameOf(k)));
      if (i >= 0) return deck.splice(i, 1)[0];
      if (pass === 0 && state.discard[deckId].length) {
        const keep = state.discard[deckId].filter(k => ex.has(nameOf(k)));
        const back = state.discard[deckId].filter(k => !ex.has(nameOf(k)));
        state.discard[deckId] = keep; state.decks[deckId] = deck.concat(shuffle(state, back));
      }
    }
    return null;
  }
  function handNames(p) { return p.hand.map(nameOf); }

  // ---------------------------------------------------------------- OLUŞTURMA
  function createGame(opts) {
    const n = opts.players.length; if (n < 2 || n > 4) throw new Error('Oyuncu sayısı 2-4 olmalı');
    const seats = SEATS[n];
    // Her kaptanın adası seçtiği renge (topluluğa) göre belirlenir: Kızıl → Kuzey, Safir → Doğu, Altın → Güney, Zümrüt → Batı.
    const facs = opts.players.map((p, i) => p.faction != null ? p.faction : i);
    const byColor = new Set(facs).size === n && facs.every(f => f >= 0 && f < 4);
    const state = {
      v: 2, version: 0, rng: (opts.seed >>> 0) || 12345, nextId: 1,
      players: opts.players.map((p, i) => ({
        idx: i, id: p.id || ('p' + i), name: (p.name || ('Kaptan ' + (i + 1))).slice(0, 20),
        faction: p.faction != null ? p.faction : i, portrait: p.portrait != null ? p.portrait : i, banner: p.banner != null ? p.banner : i,
        island: byColor ? facs[i] : seats[i], isAI: !!p.isAI, score: 0, stage: 1, hand: [], tokens: [], penaltySkip: 0,
        fx: { buildBlocked: 0, roadBlocked: 0, blockType: null, blockTypeT: 0, storm: 0, cardBlocked: 0, bonusAction: 0, endBonus: 0, guard: 0, limanGen: false },
        stats: { yapi: 0, gemi: 0, basariliSaldiri: 0, abluka: 0, batirilan: 0, kart: 0, kaybedilen: 0, bonus: 0, odul: 0, ceza: 0 }, firsts: {},
      })),
      structures: [], ships: [], decks: {}, discard: {}, choice: null, reaction: null,
      turn: { p: 0, n: 1, actions: 1, baseUsed: false, drawn: false, cardUsed: false, lostAction: false, drawnAfterBase: false, drawnKey: null, usedAny: false },
      log: [], winner: null, startedAt: opts.now || Date.now(), endedAt: null, events: [],
    };
    DECK_IDS.forEach(d => { const arr = []; DECKS[d].forEach(k => { for (let c = 0; c < CARDS[k].copies; c++) arr.push(k); }); state.decks[d] = shuffle(state, arr); state.discard[d] = []; });
    state.players.forEach(p => { for (let k = 0; k < START_HAND; k++) { const c = drawFrom(state, 1, handNames(p)); if (c) p.hand.push(c); } });
    addLog(state, null, 'Takımadalara ' + n + ' kaptan ulaştı. ' + state.players[0].name + ' ilk hamleyi yapacak.');
    return state;
  }

  // ---------------------------------------------------------------- SORGULAR
  function structAt(state, cell) { return state.structures.find(s => s.cell === cell); }
  function shipAt(state, cell) { return state.ships.find(s => s.cell === cell); }
  function playerStructs(state, pi, type, activeOnly) { return state.structures.filter(s => s.owner === pi && (!type || s.type === type) && (!activeOnly || !s.damaged)); }
  function playerShips(state, pi) { return state.ships.filter(s => s.owner === pi); }
  function counts(state, pi, activeOnly) {
    const st0 = state.players[pi].stats || {}; const c = { ev: 0, yol: 0, liman: 0, tersane: 0, gemi: playerShips(state, pi).length, saldiri: st0.basariliSaldiri || 0, abluka: st0.abluka || 0, puan: state.players[pi].score };
    state.structures.forEach(s => { if (s.owner === pi && (!activeOnly || !s.damaged)) c[s.type]++; }); return c;
  }
  function meets(c, goal) { return Object.keys(goal).every(k => c[k] >= goal[k]); }
  function portBlockaded(state, port) { return state.ships.some(s => s.blockading === port.id && s.cell != null && neighbors(port.cell).includes(s.cell)); }
  function portUsable(state, port) { return port && !port.damaged && !portBlockaded(state, port); }
  function rivalZoneOwner(state, cell, pi) { for (const p of state.players) if (p.idx !== pi && MAP.zone[p.island].includes(cell)) return p.idx; return -1; }
  function buildBlockReason(state, pi, type) {
    const fx = state.players[pi].fx;
    if (fx.buildBlocked) return 'Bu tur yapı inşa edemezsin (ceza etkisi).';
    if (type === 'yol' && fx.roadBlocked) return 'Yol Engeli: bu tur yol inşa edemezsin.';
    if (fx.blockType && fx.blockType === type) return 'İnşaat Gecikmesi: bu tur ' + TYPE_NAME[type] + ' inşa edemezsin.';
    return null;
  }
  function canBuildAt(state, pi, type, cell, extraTaken) {
    const p = state.players[pi];
    if (!STRUCT_TYPES.includes(type)) return 'Geçersiz yapı türü.';
    if (p.stage < 2 && (type === 'liman' || type === 'tersane')) return 'İskele ve tersane 2. aşamada açılır.';
    const b = buildBlockReason(state, pi, type); if (b) return b;
    if (MAP.terrain[cell] !== p.island || MAP.rocks.includes(cell)) return 'Yalnızca kendi adana inşa edebilirsin.';
    if (structAt(state, cell) || (extraTaken && extraTaken.some(x => x.cell === cell))) return 'Bu alan dolu.';
    if (type === 'liman' && !neighbors(cell).some(n => isSea(n))) return 'İskele yalnızca denize bakan kıyıya kurulabilir.';
    if (type === 'tersane') {
      const ports = playerStructs(state, pi, 'liman').map(s => s.cell).concat((extraTaken || []).filter(x => x.type === 'liman').map(x => x.cell));
      if (!ports.some(pc => neighbors(cell).includes(pc))) return 'Tersane bir iskelenin hemen yanına kurulmalı.';
    }
    return null;
  }
  function buildableCells(state, pi, type, extraTaken) { return MAP.land[state.players[pi].island].filter(c => !canBuildAt(state, pi, type, c, extraTaken)); }
  function productionPort(state, pi) { if (!playerStructs(state, pi, 'tersane', true).length) return null; return playerStructs(state, pi, 'liman').find(pt => portUsable(state, pt)) || null; }
  function canProduce(state, pi) {
    const p = state.players[pi];
    if (p.stage < 2) return 'Gemi üretimi 2. aşamada açılır.';
    if (!playerStructs(state, pi, 'liman').length) return 'Önce bir iskele kurmalısın.';
    if (!playerStructs(state, pi, 'tersane', true).length) return 'Hasarsız bir tersanen olmalı.';
    if (!productionPort(state, pi)) return 'İskelelerin abluka altında veya hasarlı.';
    if (playerShips(state, pi).length >= SHIP_MAX) return 'Filon dolu: en fazla ' + SHIP_MAX + ' gemin olabilir. Puan için saldır ya da yapı kur.';
    return null;
  }
  function launchCells(state, ship) { const port = state.structures.find(s => s.id === ship.inPort); if (!port) return []; return neighbors(port.cell).filter(n => isSea(n) && !shipAt(state, n)); }
  function reachable(state, ship, range, fromCell) {
    const start = fromCell != null ? fromCell : ship.cell; if (start == null) return {};
    const dist = { [start]: 0 }; const q = [start];
    while (q.length) { const cur = q.shift(); if (dist[cur] >= range) continue;
      for (const n of neighbors(cur)) { if (dist[n] != null || !isSea(n)) continue; const o = shipAt(state, n); if (o && o !== ship) continue; dist[n] = dist[cur] + 1; q.push(n); } }
    delete dist[start]; return dist;
  }
  function moveRange(state, ship, base) { return ship.slow ? Math.min(1, base) : base; }
  function shipMoveBlock(state, ship) {
    const p = state.players[ship.owner];
    if (p.stage < 2) return 'Gemi hareketleri 2. aşamada açılır.';
    if (p.fx.storm) return 'Fırtına: bu tur gemilerin hareket edemez.';
    if (ship.frozen) return 'Deniz Ablukası: bu gemi sonraki deniz hamlesini yapamaz.';
    return null;
  }
  function blockadeTargets(state, ship) { if (ship.cell == null || ship.noBlockade) return []; return state.structures.filter(s => s.type === 'liman' && s.owner !== ship.owner && neighbors(s.cell).includes(ship.cell)); }

  // ---------------------------------------------------------------- YARDIMCILAR
  function addLog(state, pi, text, kind) { state.log.push({ t: state.log.length + 1, turn: state.turn ? state.turn.n : 0, p: pi, text, kind: kind || 'info' }); if (state.log.length > 400) state.log.splice(0, state.log.length - 400); }
  function ev(state, e) { state.events.push(e); }
  function addScore(state, pi, d, why) { state.players[pi].score += d; if (d < 0 || (d > 0 && why)) ev(state, { type: 'score', p: pi, d, why: why || '' }); }
  function attackGain(state, pi, n, why, kind) { const st = state.players[pi].stats; addScore(state, pi, n, why); st.bonus += n; if (kind === 'abluka') st.abluka = (st.abluka || 0) + 1; else if (kind === 'saldiri') st.basariliSaldiri++; }
  function story(state, pi, text) { ev(state, { type: 'story', p: pi, text }); addLog(state, pi, '“' + text + '”', 'story'); }
  function useAction(state) { state.turn.actions--; state.turn.baseUsed = state.turn.actions <= 0; }

  function placeStructure(state, pi, type, cell) {
    const p = state.players[pi];
    const s = { id: state.nextId++, owner: pi, type, cell, damaged: false, pending: false, shield: 0 };
    state.structures.push(s); p.stats.yapi++;
    ev(state, { type: 'build', p: pi, kind: type, cell, id: s.id });
    // Tepki kartı: İnşaat Sabotajı (rakip iskele/tersane kurduğunda)
    let sabotaged = false;
    if (type === 'liman' || type === 'tersane') {
      const order = state.players.map((_, i) => (pi + 1 + i) % state.players.length).filter(i => i !== pi);
      const holder = order.find(i => state.players[i].hand.includes('s2_insaat_sabotaji'));
      if (holder != null) {
        const h = state.players[holder]; h.hand.splice(h.hand.indexOf('s2_insaat_sabotaji'), 1); discard(state, 's2_insaat_sabotaji'); h.stats.kart++;
        ev(state, { type: 'card', p: holder, card: 's2_insaat_sabotaji', params: { struct: s.id }, reactive: true });
        const def = defend(state, holder, pi, 'sabotaj', s, { fn: 'insaat', struct: s.id, desc: 'İnşaat Sabotajı: yeni yapının puanı bir tur gecikecek' });
        if (def === 'ASK') { s.pending = true; sabotaged = true; }
        else if (def) { addLog(state, holder, h.name + ' İnşaat Sabotajı kullandı ama ' + p.name + ' savundu (' + def + ').', 'battle'); failAttack(state, holder, def, pi); }
        else { s.pending = true; sabotaged = true; h.stats.basariliSaldiri++; addLog(state, holder, h.name + ', İnşaat Sabotajı ile ' + p.name + ' kaptanın yeni yapısının puanını bir tur geciktirdi.', 'battle'); }
      }
    }
    if (!sabotaged) addScore(state, pi, POINTS[type]);
    addLog(state, pi, p.name + ' adasına ' + ({ ev: 'bir ev', yol: 'bir yol', liman: 'bir iskele', tersane: 'bir tersane' }[type]) + ' inşa etti' + (sabotaged ? ' (puanı sonraki turda).' : ' (+' + POINTS[type] + ').'), 'build');
    if (type === 'ev' && !p.firsts.ev) { p.firsts.ev = 1; story(state, pi, STORY.ilkEv); }
    if (type === 'yol' && !p.firsts.yol) { p.firsts.yol = 1; story(state, pi, STORY.ilkYol); }
    if (type === 'liman' && !p.firsts.liman) { p.firsts.liman = 1; story(state, pi, STORY.liman); }
    // Ödül: Liman Genişletme → iskele/tersane kurarken 1 ek yapı
    if ((type === 'liman' || type === 'tersane') && p.fx.limanGen) { p.fx.limanGen = false; p.tokens.push({ id: state.nextId++, kind: 'build', types: p.stage >= 2 ? STRUCT_TYPES.slice() : ['ev', 'yol'], src: 'o_liman_genisletme', expires: state.turn.n }); addLog(state, pi, p.name + ' Liman Genişletme ile 1 ek yapı hakkı kazandı.', 'reward'); }
    return s;
  }
  function removeStructure(state, st, why) {
    const p = state.players[st.owner];
    if (!st.damaged && !st.pending) addScore(state, st.owner, -POINTS[st.type], TYPE_NAME[st.type] + ' yapın yıkıldı' + (why ? ' (' + why + ')' : ''));
    state.ships.filter(x => x.inPort === st.id).forEach(x => { const other = playerStructs(state, st.owner, 'liman').find(o => o.id !== st.id); if (other) x.inPort = other.id; else { const cell = neighbors(st.cell).find(n => isSea(n) && !shipAt(state, n)); if (cell != null) { x.inPort = null; x.cell = cell; } } });
    state.structures = state.structures.filter(x => x !== st);
    ev(state, { type: 'destroy', p: st.owner, struct: st.id, cell: st.cell, kind: st.type });
    addLog(state, st.owner, p.name + ' kaptanın ' + TYPE_NAME[st.type] + ' yapısı yıkıldı' + (why ? ' (' + why + ')' : '') + '.', 'battle');
  }
  function damageStruct(state, st) { if (!st.damaged && !st.pending) addScore(state, st.owner, -POINTS[st.type], TYPE_NAME[st.type] + ' yapın hasar gördü'); if (!st.damaged) st.repairLeft = REPAIR_TURNS; st.damaged = true; ev(state, { type: 'sabotage', struct: st.id, cell: st.cell, p: st.owner }); }
  function repairStruct(state, st) { st.damaged = false; st.repairLeft = 0; if (!st.pending) addScore(state, st.owner, POINTS[st.type]); ev(state, { type: 'repair', p: st.owner, struct: st.id }); }

  function produceShip(state, pi, port) {
    const p = state.players[pi];
    const s = { id: state.nextId++, owner: pi, hp: SHIP_HP, cell: null, inPort: port.id, shield: 0, frozen: 0, slow: 0, safe: 0, mustRetreat: false, retreatTurn: 0, blockading: null };
    state.ships.push(s); addScore(state, pi, POINTS.gemi); p.stats.gemi++;
    ev(state, { type: 'produce', p: pi, ship: s.id, port: port.id });
    addLog(state, pi, p.name + ' tersanesinde yeni bir gemi inşa etti (+5). Gemi iskelede bekliyor.', 'ship');
    if (!p.firsts.gemi) { p.firsts.gemi = 1; story(state, pi, STORY.gemi); }
    return s;
  }
  function setShipCell(state, ship, cell, path) {
    const from = ship.cell; ship.cell = cell; ship.inPort = null; ship.blockading = null;
    if (rivalZoneOwner(state, cell, ship.owner) >= 0) { if (!ship.mustRetreat) { ship.mustRetreat = true; ship.retreatTurn = state.turn.n; } } else { ship.mustRetreat = false; ship.noBlockade = false; ship.extended = false; }
    ev(state, { type: 'move', p: ship.owner, ship: ship.id, from, to: cell, path: path || [from, cell] });
  }
  function damageShip(state, attackerPi, target, amount, how) { target.hp -= amount; ev(state, { type: 'hit', p: attackerPi, ship: target.id, hp: Math.max(0, target.hp), how }); if (target.hp <= 0) sinkShip(state, target, attackerPi); }
  function sinkShip(state, ship, byPi, reason) {
    const owner = state.players[ship.owner];
    state.ships = state.ships.filter(s => s !== ship); addScore(state, ship.owner, POINTS.kayip, byPi != null && byPi !== ship.owner ? 'gemin batırıldı' : 'gemini kaybettin' + (reason ? ' (' + reason.replace(/[.\s]+$/, '') + ')' : '')); owner.stats.kaybedilen++;
    if (byPi != null && byPi !== ship.owner) { addScore(state, byPi, POINTS.batirma); state.players[byPi].stats.batirilan++; addLog(state, byPi, state.players[byPi].name + ', ' + owner.name + ' kaptanın gemisini batırdı (+2 / −5).', 'battle'); }
    else addLog(state, ship.owner, owner.name + ' bir gemisini kaybetti (−5). ' + (reason || ''), 'battle');
    ev(state, { type: 'sink', p: ship.owner, ship: ship.id, cell: ship.cell, by: byPi }); story(state, ship.owner, STORY.batis);
  }
  // Savunma sırası: Koruma Kalkanı → hedefin kalkanı (Filo Koruması / Kıyı Savunması) → elindeki Güçlü Savunma
  // Önceden kurulmuş korumalar (Koruma Kalkanı, Filo Koruması, Kıyı Savunması) kendiliğinden işler.
  // Güçlü Savunma ise elde tutulan bir karttır: kullanıp kullanmamaya saldırıya uğrayan kaptan karar verir.
  function defend(state, attackerPi, victimPi, kind, target, resume) {
    const v = state.players[victimPi];
    if (v.fx.guard) { v.fx.guard = 0; ev(state, { type: 'shield', p: victimPi, why: 'Koruma Kalkanı', cell: target && target.cell }); return 'Koruma Kalkanı'; }
    if (kind === 'deniz' && target && target.shield) { target.shield = 0; ev(state, { type: 'shield', p: victimPi, why: 'Filo Koruması', cell: target.cell }); return 'Filo Koruması'; }
    if (kind === 'sabotaj' && target && target.shield) { target.shield = 0; ev(state, { type: 'shield', p: victimPi, why: 'Kıyı Savunması', cell: target.cell }); return 'Kıyı Savunması'; }
    const gs = v.hand.find(k => CARDS[k].name === 'Güçlü Savunma');
    if (gs && resume) {
      state.reaction = { victim: victimPi, attacker: attackerPi, kind, card: gs, cell: target ? target.cell : null, desc: resume.desc || '', resume };
      ev(state, { type: 'reactAsk', p: victimPi, attacker: attackerPi, cell: target ? target.cell : null });
      addLog(state, victimPi, state.players[attackerPi].name + ' kaptan ' + v.name + ' kaptana saldırdı; ' + v.name + ' savunma kararını veriyor.', 'battle');
      return 'ASK';
    }
    return null;
  }
  // Savunma kararı: use=true ise Güçlü Savunma kullanılır, saldırı boşa çıkar; değilse saldırı hedefini vurur
  function resolveReaction(state, use) {
    const r = state.reaction; if (!r) return; state.reaction = null;
    const v = state.players[r.victim], A = state.players[r.attacker];
    if (use && v.hand.includes(r.card)) {
      v.hand.splice(v.hand.indexOf(r.card), 1); discard(state, r.card); v.stats.kart++;
      ev(state, { type: 'card', p: r.victim, card: r.card, params: {}, reactive: true }); ev(state, { type: 'shield', p: r.victim, why: 'Güçlü Savunma', cell: r.cell });
      addLog(state, r.victim, v.name + ' Güçlü Savunma kartını kullanarak saldırıyı savundu.', 'battle');
      if (r.resume.fn === 'insaat') { const st = state.structures.find(x => x.id === r.resume.struct); if (st && st.pending) { st.pending = false; addScore(state, st.owner, POINTS[st.type]); } }
      failAttack(state, r.attacker, 'Güçlü Savunma', r.victim);
    } else {
      addLog(state, r.victim, v.name + ' savunma yapmadı.', 'battle');
      const R_ = r.resume;
      if (R_.fn === 'ship') { const s = state.ships.find(x => x.id === R_.ship), tg = state.ships.find(x => x.id === R_.target); if (s && tg) landShip(state, r.attacker, s, tg, R_.label); }
      else if (R_.fn === 'sabotage') { const st = state.structures.find(x => x.id === R_.struct); if (st) landSabotage(state, r.attacker, st, R_.bonus, R_.label); }
      else if (R_.fn === 'insaat') { A.stats.basariliSaldiri++; addLog(state, r.attacker, A.name + ', İnşaat Sabotajı ile ' + v.name + ' kaptanın yeni yapısının puanını bir tur geciktirdi.', 'battle'); }
    }
    checkStages(state, r.attacker); checkWin(state, r.attacker);
  }
  function pendingActor(state) { return state.reaction ? state.reaction.victim : state.turn.p; }
  // Başarılı savunma: saldıran Ceza kartı çeker ve bir hamle kaybeder; savunan kaptan Ödül kartı kazanır
  function failAttack(state, pi, why, defenderPi) {
    const p = state.players[pi]; p.penaltySkip = 1;
    addLog(state, pi, p.name + ' kaptanın saldırısı başarısız oldu (' + why + '). Bir sonraki turunda temel hamle hakkını kaybeder ve Ceza kartı çeker.', 'battle');
    ev(state, { type: 'blocked', p: pi, why });
    const c = drawFrom(state, 'ceza', []); if (c) applyCeza(state, pi, c);
    if (defenderPi != null && defenderPi !== pi) { addLog(state, defenderPi, state.players[defenderPi].name + ' saldırıyı savunduğu için Ödül kartı kazandı.', 'reward'); drawReward(state, defenderPi); }
  }
  function applyCeza(state, pi, key) {
    const p = state.players[pi]; p.stats.ceza++;
    ev(state, { type: 'ceza', p: pi, card: key }); addLog(state, pi, p.name + ' Ceza kartı çekti: ' + CARDS[key].name + '.', 'ceza');
    switch (key) {
      case 'c_yapi_sabotaji': { const order = ['tersane', 'liman', 'ev']; let st = null; for (const t of order) { st = playerStructs(state, pi, t).find(s => !(t === 'liman' && state.ships.some(x => x.inPort === s.id))); if (st) break; } if (!st) st = playerStructs(state, pi).find(s => s.type !== 'yol'); if (st) removeStructure(state, st, 'Ceza: Yapı Sabotajı'); break; }
      case 'c_tedarik_kesintisi': p.fx.buildBlocked = Math.max(p.fx.buildBlocked, 2); p.fx.cardBlocked = Math.max(p.fx.cardBlocked, 2); break;
      case 'c_yol_engeli': { const roads = playerStructs(state, pi, 'yol'); if (roads.length) removeStructure(state, roads[roads.length - 1], 'Ceza: Yol Engeli'); break; }
      case 'c_tersane_kaybi': { const y = playerStructs(state, pi, 'tersane')[0]; if (y) removeStructure(state, y, 'Ceza: Tersane Kaybı'); break; }
      case 'c_gecikme': p.fx.buildBlocked = Math.max(p.fx.buildBlocked, 2); break;
      case 'c_firtina': p.fx.storm = Math.max(p.fx.storm, 2); break;
    }
    discard(state, key);
  }
  function drawReward(state, pi) {
    const p = state.players[pi]; const key = drawFrom(state, 'odul', []); if (!key) return;
    p.stats.odul++; ev(state, { type: 'odul', p: pi, card: key }); addLog(state, pi, p.name + ' Ödül kartı çekti: ' + CARDS[key].name + '.', 'reward');
    const own = state.turn.p === pi; const exp = own ? state.turn.n : null; // sırası değilse: bir sonraki turunun sonuna kadar geçerli
    const t0 = p.tokens.length;
    switch (key) {
      case 'o_hizli_yerlesim': p.tokens.push({ id: state.nextId++, kind: 'build', types: ['ev', 'yol'], src: key, expires: exp }); break;
      case 'o_liman_genisletme': p.fx.limanGen = true; break;
      case 'o_filo_destegi': p.tokens.push({ id: state.nextId++, kind: 'produce', src: key, expires: exp }); p.tokens.push({ id: state.nextId++, kind: 'move', src: key, expires: exp }); break;
      case 'o_ticaret_avantaji': p.tokens.push({ id: state.nextId++, kind: 'trade', src: key, expires: exp }); break;
      case 'o_kesif_rotasi': if (state.choice) { addLog(state, pi, 'Keşif Rotası: bekleyen bir seçim olduğu için uygulanamadı.', 'info'); break; } startChoice(state, pi, p.stage, key); break;
      case 'o_koruma_kalkani': p.fx.guard = 2; break;
    }
    if (!own) for (let i = t0; i < p.tokens.length; i++) p.tokens[i].pend = true; // kaptanın kendi turunda kullanılır
    discard(state, key);
  }
  // Seçilmeden kalan keşif: elde olmayan ilk kart alınır, olmazsa ikisi de destenin altına gider
  function autoChoose(state, pi) {
    const ch = state.choice, p = state.players[pi]; if (!ch || ch.p !== pi) return;
    const pick = p.hand.length < HAND_LIMIT ? ch.options.find(k => !handNames(p).includes(nameOf(k))) : null;
    if (pick) { p.hand.push(pick); ch.options.filter(k => k !== pick).forEach(k => state.decks[ch.deck].push(k)); ev(state, { type: 'draw', p: pi, card: pick, priv: true }); addLog(state, pi, p.name + ' keşif kartlarından birini eline aldı.', 'card'); }
    else { ch.options.forEach(k => state.decks[ch.deck].push(k)); addLog(state, pi, 'Keşif kartları destenin altına kondu.', 'card'); }
    state.choice = null;
  }
  function startChoice(state, pi, deckId, src) {
    const p = state.players[pi]; const opts = [];
    for (let i = 0; i < 2; i++) { const c = drawFrom(state, deckId, handNames(p).concat(opts.map(nameOf))); if (c) opts.push(c); }
    if (!opts.length) { addLog(state, pi, 'Destede uygun kart kalmadı.', 'card'); return; }
    if (p.hand.length >= HAND_LIMIT) { opts.forEach(k => state.decks[deckId].push(k)); addLog(state, pi, p.name + ' kaptanın eli dolu olduğu için keşif kartları destenin altına kondu.', 'card'); return; }
    state.choice = { p: pi, kind: 'kesif', options: opts, deck: deckId, src };
  }

  function checkStages(state, pi) {
    const p = state.players[pi];
    while (p.stage < 3 && meets(counts(state, pi, true), STAGE_GOALS[p.stage])) {
      p.stage++; addScore(state, pi, POINTS.asama);
      addLog(state, pi, p.name + ' ' + p.stage + '. aşamaya geçti: ' + STAGE_NAMES[p.stage] + ' (+2).', 'stage');
      ev(state, { type: 'stage', p: pi, stage: p.stage });
      drawReward(state, pi);
    }
  }
  function checkWin(state, firstPi) {
    if (state.winner != null) return;
    const order = [firstPi].concat(state.players.map(p => p.idx).filter(i => i !== firstPi));
    for (const pi of order) { if (pi == null) continue;
      if (meets(counts(state, pi, true), WIN)) { state.winner = pi; state.endedAt = Date.now(); addLog(state, pi, state.players[pi].name + ' Denizlerin Hâkimi oldu!', 'win'); ev(state, { type: 'win', p: pi }); story(state, pi, STORY.zafer); return; } }
  }

  // ---------------------------------------------------------------- TUR
  function beginTurn(state) {
    const t = state.turn, p = state.players[t.p];
    t.actions = 1 + (p.fx.bonusAction ? 1 : 0); p.fx.bonusAction = 0;
    t.drawn = false; t.cardUsed = false; t.freeUsed = false; t.lostAction = false; t.drawnAfterBase = false; t.drawnKey = null; t.usedAny = false;
    if (p.penaltySkip) { p.penaltySkip = 0; t.actions--; t.lostAction = true; addLog(state, t.p, p.name + ' başarısız saldırı cezası nedeniyle bir temel hamlesini kaybetti.', 'warn'); }
    t.baseUsed = t.actions <= 0;
    p.tokens.forEach(k => { if (k.pend) { k.pend = false; k.expires = t.n; } });
    // İnşaat Sabotajı: bekleyen yapı puanları bu turda aktif olur
    state.structures.forEach(s => { if (s.owner === t.p && s.pending) { s.pending = false; if (!s.damaged) addScore(state, t.p, POINTS[s.type]); addLog(state, t.p, p.name + ' kaptanın ' + TYPE_NAME[s.type] + ' puanı aktif oldu.', 'info'); } });
    playerShips(state, t.p).forEach(s => { s.safe = 0; });
    ev(state, { type: 'turn', p: t.p, n: t.n });
  }
  function endTurnInternal(state) {
    const t = state.turn, pi = t.p, p = state.players[pi];
    const exitable = s => Object.keys(reachable(state, s, moveRange(state, s, MOVE_RANGE))).some(c => rivalZoneOwner(state, +c, pi) < 0);
    playerShips(state, pi).slice().forEach(s => {
      if (s.mustRetreat && s.retreatTurn < t.n && s.blockading == null && s.cell != null && rivalZoneOwner(state, s.cell, pi) >= 0) {
        if ((t.lostAction && t.actions <= 0 && !t.usedAny) || shipMoveBlock(state, s) || !exitable(s)) return;
        sinkShip(state, s, null, 'Rakip kıyısından zamanında geri çekilmedi; gemi oyundan çıkarıldı.');
      }
    });
    // Onarılmayan hasarlı yapı: sahibinin her tur sonunda süre azalır, bitince yapı yıkılır
    state.structures.filter(x => x.owner === pi && x.damaged).slice().forEach(x => {
      x.repairLeft = (x.repairLeft || REPAIR_TURNS) - 1;
      if (x.repairLeft <= 0) removeStructure(state, x, 'hasarı zamanında onarılmadı');
    });
    // Abluka süresi: kuran kaptanın her tur sonunda 1 azalır; bitince abluka kalkar, gemi bir sonraki turunda kıyıdan ayrılmalıdır
    playerShips(state, pi).forEach(s => {
      if (s.blockading == null) return;
      s.blockadeLeft = (s.blockadeLeft || BLOCKADE_TURNS) - 1;
      if (s.blockadeLeft <= 0) { const port = state.structures.find(x => x.id === s.blockading); s.blockading = null; s.blockadeLeft = 0; s.noBlockade = true; s.mustRetreat = true; s.retreatTurn = t.n;
        ev(state, { type: 'blockadeEnd', p: pi, ship: s.id, port: port ? port.id : null, cell: s.cell });
        addLog(state, pi, p.name + ' kaptanın ablukasının süresi doldu. Gemi sonraki turunda rakip kıyısından ayrılmazsa batar.', 'battle'); }
    });
    if (p.fx.endBonus) { addScore(state, pi, p.fx.endBonus); p.stats.bonus += p.fx.endBonus; addLog(state, pi, p.name + ' Aşama Ödülü ile +' + p.fx.endBonus + ' puan kazandı.', 'reward'); ev(state, { type: 'bonus', p: pi, pts: p.fx.endBonus }); p.fx.endBonus = 0; }
    ['buildBlocked', 'roadBlocked', 'storm', 'cardBlocked', 'guard'].forEach(k => { if (p.fx[k]) p.fx[k]--; });
    if (p.fx.blockType) { p.fx.blockTypeT--; if (p.fx.blockTypeT <= 0) p.fx.blockType = null; }
    playerShips(state, pi).forEach(s => { if (s.frozen) s.frozen--; if (s.slow) s.slow--; });
    p.tokens = p.tokens.filter(k => k.expires == null || k.expires > t.n);
    checkWin(state, pi); if (state.winner != null) return;
    t.p = (t.p + 1) % state.players.length; t.n++; beginTurn(state);
  }

  // ---------------------------------------------------------------- İŞLEMLER
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function apply(state, pi, action) {
    const work = clone(state); work.events = [];
    let err; try { err = applyInner(work, pi, action || {}); } catch (e) { err = 'Beklenmeyen hata: ' + e.message; }
    if (err) return { ok: false, error: err };
    work.version = state.version + 1;
    Object.keys(state).forEach(k => delete state[k]); Object.assign(state, work);
    return { ok: true, events: state.events };
  }
  function needBase(state) { if (state.turn.actions <= 0) return state.turn.lostAction && !state.turn.usedAny ? 'Başarısız saldırı cezası nedeniyle bu tur temel hamle yapamazsın.' : 'Bu tur temel hamle hakkını kullandın.'; return null; }
  function ownShip(state, pi, id) { const s = state.ships.find(x => x.id === id); return s && s.owner === pi ? s : null; }
  function doBuildList(state, pi, list) {
    const taken = []; for (const b of list) { const e = canBuildAt(state, pi, b.type, b.cell, taken); if (e) return e; taken.push(b); }
    list.slice().sort((a, b) => (a.type === 'liman' ? -1 : 0) - (b.type === 'liman' ? -1 : 0)).forEach(b => placeStructure(state, pi, b.type, b.cell)); return null;
  }
  function doMove(state, pi, shipId, cell, range, label) {
    const s = ownShip(state, pi, shipId); if (!s) return 'Bir gemini seç.';
    if (s.cell == null) return 'İskeledeki gemi önce denize açılmalı.';
    const blk = shipMoveBlock(state, s); if (blk) return blk;
    const rr = moveRange(state, s, range); const r = reachable(state, s, rr);
    if (r[cell] == null) return 'Gemi oraya ulaşamaz (en fazla ' + rr + ' deniz birimi, boş deniz alanlarından).';
    const path = pathTo(state, s, cell, rr); s.slow = 0; setShipCell(state, s, cell, path);
    addLog(state, pi, state.players[pi].name + ' gemisini ' + r[cell] + ' deniz birimi ilerletti' + (label ? ' (' + label + ')' : '') + '.', 'ship'); return null;
  }
  function pathTo(state, s, goal, range) {
    const prev = { [s.cell]: null }; const q = [s.cell]; const d = { [s.cell]: 0 };
    while (q.length) { const c = q.shift(); if (c === goal) break; if (d[c] >= range) continue;
      for (const n of neighbors(c)) { if (d[n] != null || !isSea(n)) continue; const o = shipAt(state, n); if (o && o !== s) continue; d[n] = d[c] + 1; prev[n] = c; q.push(n); } }
    const path = []; let c = goal; while (c != null) { path.unshift(c); c = prev[c]; } return path;
  }
  // Gemiden kıyı saldırısı: geminin komşu kara biriminde duran, hasarsız rakip yapılar
  // Gemi rakip adanın kıyı sularına (veya bir yapının yanına) geldiğinde o adadaki hasarsız yapılara ateş açabilir
  function bombardTargets(state, s) { if (!s || s.cell == null) return []; const nb = neighbors(s.cell);
    const inZoneOf = state.players.filter(o => o.idx !== s.owner && MAP.zone[o.island] && MAP.zone[o.island].includes(s.cell)).map(o => o.idx);
    return state.structures.filter(x => x.owner !== s.owner && !x.damaged && (nb.includes(x.cell) || inZoneOf.includes(x.owner))); }
  function shipAttack(state, pi, s, tg, label) {
    const p = state.players[pi];
    ev(state, { type: 'attack', p: pi, ship: s.id, target: tg.id, from: s.cell, to: tg.cell });
    const def = defend(state, pi, tg.owner, 'deniz', tg, { fn: 'ship', ship: s.id, target: tg.id, label, desc: 'Gemine ateş açılıyor (1 hasar' + (tg.hp <= 1 ? ', gemin batar' : '') + ')' });
    if (def === 'ASK') return;
    if (def) { failAttack(state, pi, def, tg.owner); return; }
    landShip(state, pi, s, tg, label);
  }
  function landShip(state, pi, s, tg, label) {
    const p = state.players[pi];
    p.stats.basariliSaldiri++; addLog(state, pi, p.name + ', ' + state.players[tg.owner].name + ' kaptanın gemisine ateş açtı (1 hasar).', 'battle');
    attackGain(state, pi, POINTS.saldiri, 'saldırın isabet etti');
    damageShip(state, pi, tg, 1, label || 'top');
  }
  function sabotage(state, pi, st, bonus, label) {
    const p = state.players[pi];
    const def = defend(state, pi, st.owner, 'sabotaj', st, { fn: 'sabotage', struct: st.id, bonus, label, desc: label + ': ' + TYPE_NAME[st.type] + ' yapın hasar alacak' });
    if (def === 'ASK') return;
    if (def) { addLog(state, pi, state.players[st.owner].name + ' ' + label + ' girişimini savundu (' + def + ').', 'battle'); failAttack(state, pi, def, st.owner); return; }
    landSabotage(state, pi, st, bonus, label);
  }
  function landSabotage(state, pi, st, bonus, label) {
    const p = state.players[pi];
    damageStruct(state, st); p.stats.basariliSaldiri++;
    if (bonus) { addScore(state, pi, bonus, 'saldırın başarılı oldu (' + label + ')'); p.stats.bonus += bonus; }
    addLog(state, pi, p.name + ', ' + label + ' ile ' + state.players[st.owner].name + ' kaptanın ' + TYPE_NAME[st.type] + ' yapısına hasar verdi' + (bonus ? ' (+' + bonus + ')' : '') + '.', 'battle');
  }

  function applyInner(state, pi, a) {
    if (state.winner != null) return 'Oyun sona erdi.';
    if (state.reaction) {
      if (a.type === 'react') { if (pi !== state.reaction.victim) return 'Bu karar sana ait değil.'; resolveReaction(state, !!a.use); return null; }
      return pi === state.reaction.victim ? 'Önce savunma kararını ver.' : 'Rakibin savunma kararı bekleniyor.';
    }
    if (a.type === 'react') return 'Bekleyen bir savunma kararı yok.';
    if (state.turn.p !== pi) return 'Sıra sende değil.';
    const p = state.players[pi], t = state.turn; let e;
    // Bekleyen keşif seçimi yalnızca kart çekmeyi bekletir; diğer hamleler serbesttir (tur sonunda kendiliğinden seçilir)
    if (state.choice && state.choice.p === pi && a.type === 'draw') return 'Önce Keşif kartını seç (masadaki mühre dokun).';
    switch (a.type) {
      case 'choose': {
        const ch = state.choice; if (!ch || ch.p !== pi) return 'Bekleyen bir seçim yok.';
        if (!ch.options.includes(a.pick)) return 'Seçeneklerden birini seç.';
        if (handNames(p).includes(nameOf(a.pick))) return 'Bu karttan elinde zaten var; diğerini seç.';
        if (p.hand.length >= HAND_LIMIT) { ch.options.forEach(k => state.decks[ch.deck].push(k)); state.choice = null; addLog(state, pi, 'Elin dolu olduğu için keşif kartları destenin altına kondu.', 'card'); return null; }
        p.hand.push(a.pick); ch.options.filter(k => k !== a.pick).forEach(k => state.decks[ch.deck].push(k));
        state.choice = null; ev(state, { type: 'draw', p: pi, card: a.pick, priv: true }); addLog(state, pi, p.name + ' keşfettiği kartlardan birini eline aldı, diğerini destenin altına koydu.', 'card');
        return null;
      }
      case 'draw': {
        if (t.drawn) return 'Bu tur zaten kart çektin.';
        if (t.cardUsed) return 'Strateji kartı kullandıktan sonra kart çekilemez.';
        const exclude = handNames(p);
        if (p.hand.length >= HAND_LIMIT) {
          if (!a.discard || !p.hand.includes(a.discard)) return 'Elin dolu: yeni kart çekmeden önce bırakacağın kartı seç.';
          p.hand.splice(p.hand.indexOf(a.discard), 1); discard(state, a.discard); exclude.push(nameOf(a.discard));
          addLog(state, pi, p.name + ' elinden bir kart bıraktı.', 'card');
        }
        const card = drawFrom(state, p.stage, exclude);
        if (!card) return 'Bu aşamanın destesinde çekilebilecek kart kalmadı.';
        p.hand.push(card); t.drawn = true; t.drawnAfterBase = t.usedAny || t.actions <= 0; t.drawnKey = card;
        ev(state, { type: 'draw', p: pi, card, priv: true }); addLog(state, pi, p.name + ' desteden bir kart çekti.', 'card');
        return null;
      }
      case 'build': { if ((e = needBase(state))) return e; if ((e = doBuildList(state, pi, [{ type: a.kind, cell: a.cell }]))) return e; useAction(state); break; }
      case 'produce': { if ((e = needBase(state))) return e; if ((e = canProduce(state, pi))) return e; produceShip(state, pi, productionPort(state, pi)); useAction(state); break; }
      case 'launch': {
        if ((e = needBase(state))) return e; if (p.stage < 3) return 'Gemiler 3. aşamada denize açılır. Şimdilik iskelede bekler.';
        const s = ownShip(state, pi, a.ship); if (!s || s.inPort == null) return 'İskelede bekleyen bir gemi seç.';
        const blk = shipMoveBlock(state, s); if (blk) return blk;
        const port = state.structures.find(x => x.id === s.inPort);
        if (!portUsable(state, port)) return 'İskele abluka altında veya hasarlı: gemi denize açılamaz.';
        if (!launchCells(state, s).includes(a.cell)) return 'Gemi yalnızca iskelenin yanındaki boş deniz alanına açılabilir.';
        setShipCell(state, s, a.cell, [port.cell, a.cell]); addLog(state, pi, p.name + ' gemisini denize açtı.', 'ship'); useAction(state); break;
      }
      case 'move': { if ((e = needBase(state))) return e; if (p.stage < 3) return 'Gemi hareketi 3. aşamada açılır.'; if ((e = doMove(state, pi, a.ship, a.cell, MOVE_RANGE))) return e; useAction(state); break; }
      case 'attack': {
        if ((e = needBase(state))) return e; if (p.stage < 3) return 'Deniz savaşları 3. aşamada açılır.';
        const s = ownShip(state, pi, a.ship); if (!s || s.cell == null) return 'Denizdeki bir gemini seç.';
        const tg = state.ships.find(x => x.id === a.target); if (!tg || tg.owner === pi || tg.cell == null) return 'Geçerli bir rakip gemi seç.';
        if (!neighbors(s.cell).includes(tg.cell)) return 'Normal saldırı için rakip gemi komşu deniz biriminde olmalı.';
        if (s.mustRetreat && !s.extended) { s.retreatTurn = state.turn.n; s.extended = true; } shipAttack(state, pi, s, tg); useAction(state); break;
      }
      case 'bombard': {
        if ((e = needBase(state))) return e; if (p.stage < 3) return 'Kıyı saldırısı 3. aşamada açılır.';
        const s = ownShip(state, pi, a.ship); if (!s || s.cell == null) return 'Denizdeki bir gemini seç.';
        const st = state.structures.find(x => x.id === a.struct); if (!st || st.owner === pi) return 'Bir rakip yapı seç.';
        if (!bombardTargets(state, s).includes(st)) return st.damaged ? 'Bu yapı zaten hasarlı.' : 'Gemin önce bu yapının adasının kıyı sularına gelmeli.';
        ev(state, { type: 'attack', p: pi, ship: s.id, struct: st.id, from: s.cell, to: st.cell });
        if (s.mustRetreat && !s.extended) { s.retreatTurn = state.turn.n; s.extended = true; }
        sabotage(state, pi, st, POINTS.sabotaj, 'Gemi Saldırısı'); useAction(state); break;
      }
      case 'blockade': {
        if ((e = needBase(state))) return e; if (p.stage < 3) return 'Abluka 3. aşamada açılır.';
        const s = ownShip(state, pi, a.ship); if (!s || s.cell == null) return 'Denizdeki bir gemini seç.';
        const port = state.structures.find(x => x.id === a.port); if (!port || port.type !== 'liman' || port.owner === pi) return 'Bir rakip iskele seç.';
        if (!neighbors(port.cell).includes(s.cell)) return 'Abluka için gemin iskelenin komşu deniz biriminde olmalı.';
        if (s.noBlockade) return 'Bu geminin abluka süresi doldu: önce rakip kıyısından ayrılmalı.';
        if (s.blockading !== port.id) attackGain(state, pi, POINTS.saldiri, 'abluka kurdun', 'abluka');
        s.blockading = port.id; s.blockadeLeft = BLOCKADE_TURNS; s.mustRetreat = false;
        addLog(state, pi, p.name + ', ' + state.players[port.owner].name + ' kaptanın iskelesini abluka altına aldı.', 'battle');
        ev(state, { type: 'blockade', p: pi, port: port.id, ship: s.id }); story(state, pi, STORY.abluka); useAction(state); break;
      }
      case 'card': {
        const c = CARDS[a.card]; if (!c || !p.hand.includes(a.card)) return 'Bu kart elinde yok.';
        if (c.deck === 'odul' || c.deck === 'ceza') return 'Bu kart oynanamaz.';
        if (c.reactive) return c.name + ' bir tepki kartıdır: elden oynanmaz. Sana saldırıldığında kullanmak isteyip istemediğin sorulur.';
        if (c.free ? t.freeUsed : t.cardUsed) return c.free ? 'Bu tur zaten hamle harcamayan bir kart kullandın.' : 'Bir turda yalnızca bir strateji kartı kullanabilirsin (hamle harcamayan kartlar hariç).';
        if (p.fx.cardBlocked) return 'Tedarik Kesintisi: bu tur gelişim kartı kullanamazsın.';
        if (t.drawnAfterBase && t.drawnKey === a.card) return 'Temel hamleden sonra çektiğin kartı aynı tur kullanamazsın.';
        if (!c.free && (e = needBase(state))) return e;
        if (c.deck > p.stage) return 'Bu kart henüz senin aşamanda kullanılamaz.';
        if ((e = applyCard(state, pi, a.card, a.params || {}))) return e;
        p.hand.splice(p.hand.indexOf(a.card), 1); discard(state, a.card); p.stats.kart++;
        if (c.free) t.freeUsed = true; else { t.cardUsed = true; useAction(state); }
        ev(state, { type: 'card', p: pi, card: a.card, params: a.params || {} });
        break;
      }
      case 'token': {
        const tk = p.tokens.find(x => x.id === a.token); if (!tk) return 'Bu ödül hakkı yok.';
        const pr = a.params || {};
        if (tk.kind === 'build') { if (!tk.types.includes(pr.kind)) return 'Bu hakla ' + (TYPE_NAME[pr.kind] || 'bu yapı') + ' kurulamaz.'; if ((e = doBuildList(state, pi, [{ type: pr.kind, cell: pr.cell }]))) return e; }
        else if (tk.kind === 'produce') { if ((e = canProduce(state, pi))) return e; produceShip(state, pi, productionPort(state, pi)); }
        else if (tk.kind === 'move') { if (p.stage < 3) return 'Gemi hareketi 3. aşamada açılır.'; if ((e = doMove(state, pi, pr.ship, pr.cell, MOVE_RANGE, 'Filo Desteği'))) return e; }
        else if (tk.kind === 'trade') {
          const r = state.players[pr.target]; if (!r || r.idx === pi) return 'Takas için bir rakip seç.';
          if (!p.hand.includes(pr.give)) return 'Vereceğin kartı seç.';
          const can = r.hand.filter(k => !handNames(p).filter(n => n !== nameOf(pr.give)).includes(nameOf(k)) && !r.hand.filter(x => x !== k).map(nameOf).includes(nameOf(pr.give)));
          if (!can.length) return 'Bu rakiple uygun takas yapılamıyor.';
          const take = can[Math.floor(rngNext(state) * can.length)];
          p.hand.splice(p.hand.indexOf(pr.give), 1); r.hand.splice(r.hand.indexOf(take), 1); p.hand.push(take); r.hand.push(pr.give);
          ev(state, { type: 'trade', p: pi, with: r.idx }); addLog(state, pi, p.name + ' ve ' + r.name + ' birer kart takas etti.', 'reward');
        }
        p.tokens = p.tokens.filter(x => x !== tk);
        ev(state, { type: 'token', p: pi, src: tk.src }); break;
      }
      case 'timeout': case 'endTurn': {
        if (a.type === 'timeout') { addLog(state, pi, p.name + ' kaptanın hamle süresi doldu; sıra geçti.', 'turn'); ev(state, { type: 'timeout', p: pi }); }
        if (state.choice && state.choice.p === pi) autoChoose(state, pi);
        endTurnInternal(state); return null;
      }
      default: return 'Bilinmeyen işlem.';
    }
    t.usedAny = true;
    checkStages(state, pi); checkWin(state, pi);
    return null;
  }

  function rivalOf(state, pi, idx) { return (typeof idx === 'number' && idx !== pi && state.players[idx]) ? state.players[idx] : null; }
  function applyCard(state, pi, key, pr) {
    const p = state.players[pi];
    const rivalStruct = (types) => { const st = state.structures.find(x => x.id === pr.struct); return st && st.owner !== pi && types.includes(st.type) && !st.damaged ? st : null; };
    const rivalShip = () => { const s = state.ships.find(x => x.id === pr.ship); return s && s.owner !== pi ? s : null; };
    switch (key) {
      case 's1_insaat_destegi': p.fx.bonusAction = 1; addLog(state, pi, p.name + ' İnşaat Desteği aldı: bir sonraki turunda iki ana hamle yapacak.', 'card'); return null;
      case 's1_yol_engeli': { const r = rivalOf(state, pi, pr.target); if (!r) return 'Bir rakip seç.'; r.fx.roadBlocked = 1; attackGain(state, pi, POINTS.saldiri, 'Yol Engeli saldırısı', 'saldiri'); addLog(state, pi, p.name + ', ' + r.name + ' kaptanın bir sonraki yol inşasını engelledi.', 'card'); return null; }
      case 's1_asama_odulu': p.fx.endBonus += 5; return null;
      case 's1_yapi_sabotaji': { const st = rivalStruct(['ev', 'yol']); if (!st) return 'Rakibin hasarsız bir evini veya yolunu seç.'; sabotage(state, pi, st, POINTS.sabotaj, 'Yapı Sabotajı'); return null; }
      case 's1_yol_genisletme': { const b = pr.builds || []; if (b.length !== 2 || b.some(x => x.type !== 'yol')) return 'İki yolun yerini seç.'; if (!neighbors(b[0].cell).includes(b[1].cell)) return 'İki yol birbirine bağlantılı (komşu) olmalı.'; return doBuildList(state, pi, b); }
      case 's1_acil_onarim': case 's2_acil_onarim': case 's3_acil_onarim': {
        const st = state.structures.find(x => x.id === pr.struct && x.owner === pi && x.damaged);
        if (!st) return 'Hasarlı bir yapını seç.';
        repairStruct(state, st); addLog(state, pi, p.name + ' ' + TYPE_NAME[st.type] + ' yapısını onardı ve puanını geri kazandı.', 'card'); return null;
      }
      case 's1_cifte_insaat': { const b = pr.builds || []; if (b.length !== 2 || b.some(x => !['ev', 'yol'].includes(x.type))) return 'İki yapı (ev veya yol) yerleştir.'; return doBuildList(state, pi, b); }
      case 's1_hizli_insaat': { if (!['ev', 'yol'].includes(pr.kind)) return 'Bir ev veya yol yerleştir.'; return doBuildList(state, pi, [{ type: pr.kind, cell: pr.cell }]); }
      case 's2_gemi_uretim_destegi': {
        let e = canProduce(state, pi); if (e) return e; const port = productionPort(state, pi);
        const free = neighbors(port.cell).filter(n => isSea(n) && !shipAt(state, n)); if (!free.includes(pr.cell)) return 'Gemiyi iskelenin önündeki boş deniz birimine yerleştir.';
        const s = produceShip(state, pi, port); setShipCell(state, s, pr.cell, [port.cell, pr.cell]); return null;
      }
      case 's2_hizli_insaat': { if (!['liman', 'tersane'].includes(pr.kind)) return 'Bir iskele veya tersane yerleştir.'; return doBuildList(state, pi, [{ type: pr.kind, cell: pr.cell }]); }
      case 's2_insaat_gecikmesi': { const r = rivalOf(state, pi, pr.target); if (!r) return 'Bir rakip seç.'; if (!STRUCT_TYPES.includes(pr.kind)) return 'Engellenecek yapı türünü seç.'; r.fx.blockType = pr.kind; r.fx.blockTypeT = 1; attackGain(state, pi, POINTS.saldiri, 'İnşaat Gecikmesi saldırısı', 'saldiri'); addLog(state, pi, p.name + ', ' + r.name + ' kaptanın bir sonraki turda ' + TYPE_NAME[pr.kind] + ' inşasını engelledi.', 'card'); return null; }
      case 's2_kiyi_savunmasi': { const st = state.structures.find(x => x.id === pr.struct && x.owner === pi && (x.type === 'liman' || x.type === 'tersane')); if (!st) return 'İskeleni veya tersaneni seç.'; st.shield = 1; ev(state, { type: 'shieldUp', p: pi, struct: st.id, cell: st.cell }); addLog(state, pi, p.name + ' ' + TYPE_NAME[st.type] + ' yapısını sabotaja karşı korumaya aldı.', 'card'); return null; }
      case 's2_yapi_sabotaji': case 's3_yapi_sabotaji': { const st = rivalStruct(STRUCT_TYPES); if (!st) return 'Rakibin hasarsız bir yapısını seç.'; sabotage(state, pi, st, POINTS.sabotaj, 'Yapı Sabotajı'); return null; }
      case 's3_hizli_seyir': return doMove(state, pi, pr.ship, pr.cell, MOVE_RANGE + 2, 'Hızlı Seyir');
      case 's3_ek_manevra': {
        const cells = pr.cells || []; if (!cells.length) return 'Geminin hedeflerini seç.';
        let e = doMove(state, pi, pr.ship, cells[0], MOVE_RANGE, 'Ek Manevra'); if (e) return e;
        if (cells[1] != null) { e = doMove(state, pi, pr.ship, cells[1], MOVE_RANGE, 'Ek Manevra, ikinci hareket'); if (e) return e; } return null;
      }
      case 's3_rota_degisikligi': {
        const s = ownShip(state, pi, pr.ship); if (!s || s.cell == null) return 'Denizdeki bir gemini seç.';
        const blk = shipMoveBlock(state, s); if (blk) return blk;
        const rr = moveRange(state, s, MOVE_RANGE); const r = reachable(state, s, rr); if (r[pr.cell] == null) return 'Gemi oraya ulaşamaz.';
        const path = pathTo(state, s, pr.cell, rr); const lastDir = path.length > 1 ? dirIndex(path[path.length - 2], path[path.length - 1]) : -1;
        if (pr.extra == null || !neighbors(pr.cell).includes(pr.extra) || !isSea(pr.extra) || (shipAt(state, pr.extra) && shipAt(state, pr.extra) !== s) || pr.extra === path[path.length - 2]) return 'Ek 1 deniz birimi için hedefin yanındaki boş bir alanı seç.';
        if (dirIndex(pr.cell, pr.extra) === lastDir) return 'Ek hareket farklı bir yöne olmalı.';
        s.slow = 0; setShipCell(state, s, pr.extra, path.concat([pr.extra])); addLog(state, pi, p.name + ' Rota Değişikliği ile gemisini yön değiştirerek ilerletti.', 'ship'); return null;
      }
      case 's3_filo_hareketi': {
        const mv = pr.moves || []; if (!mv.length || mv.length > 2) return 'Bir veya iki gemi seç.'; if (mv.length === 2 && mv[0].ship === mv[1].ship) return 'İki farklı gemi seç.';
        for (const m of mv) { const e = doMove(state, pi, m.ship, m.cell, MOVE_RANGE, 'Filo Hareketi'); if (e) return e; } return null;
      }
      case 's3_guvenli_gecis': { const s = ownShip(state, pi, pr.ship); if (!s) return 'Bir gemini seç.'; s.safe = 1; s.frozen = 0; s.slow = 0; ev(state, { type: 'shieldUp', p: pi, ship: s.id }); addLog(state, pi, p.name + ' bir gemisine Güvenli Geçiş sağladı.', 'card'); return null; }
      case 's3_deniz_ablukasi': case 's3_gemi_engeli': {
        const s = rivalShip(); if (!s) return 'Rakibin bir gemisini seç.';
        if (s.safe) { addLog(state, pi, state.players[s.owner].name + ' kaptanın gemisi Güvenli Geçiş ile korunuyordu; kart etkisiz kaldı.', 'battle'); ev(state, { type: 'shield', p: s.owner, why: 'Güvenli Geçiş', cell: s.cell }); return null; }
        if (key === 's3_deniz_ablukasi') { s.frozen = 1; attackGain(state, pi, POINTS.saldiri, 'Deniz Ablukası', 'abluka'); addLog(state, pi, p.name + ', Deniz Ablukası ile ' + state.players[s.owner].name + ' kaptanın bir gemisini durdurdu.', 'battle'); ev(state, { type: 'freeze', p: pi, ship: s.id }); }
        else { s.slow = 1; attackGain(state, pi, POINTS.saldiri, 'Gemi Engeli saldırısı', 'saldiri'); addLog(state, pi, p.name + ', Gemi Engeli ile ' + state.players[s.owner].name + ' kaptanın bir gemisini yavaşlattı.', 'battle'); ev(state, { type: 'freeze', p: pi, ship: s.id, slow: true }); }
        return null;
      }
      case 's3_liman_baskini': {
        const s = ownShip(state, pi, pr.ship); if (!s || s.cell == null) return 'Denizdeki bir gemini seç.';
        const port = state.structures.find(x => x.id === pr.port && x.type === 'liman' && x.owner !== pi && !x.damaged); if (!port) return 'Rakibin hasarsız bir iskelesini seç.';
        if (rivalZoneOwner(state, s.cell, pi) !== port.owner && !MAP.zone[state.players[port.owner].island].includes(s.cell)) return 'Gemin o rakip adanın kıyısında olmalı.';
        ev(state, { type: 'attack', p: pi, ship: s.id, port: port.id, from: s.cell, to: port.cell });
        sabotage(state, pi, port, POINTS.sabotaj, 'Liman Baskını'); return null;
      }
      case 's3_filo_korumasi': { const s = ownShip(state, pi, pr.ship); if (!s) return 'Korunacak gemini seç.'; s.shield = 1; ev(state, { type: 'shieldUp', p: pi, ship: s.id }); addLog(state, pi, p.name + ' bir gemisini Filo Koruması altına aldı.', 'card'); return null; }
      case 's3_hizli_gemi_uretimi': { const e = canProduce(state, pi); if (e) return e; produceShip(state, pi, productionPort(state, pi)); return null; }
      case 's3_cifte_uretim': { const e = canProduce(state, pi); if (e) return e; if (playerShips(state, pi).length + 2 > SHIP_MAX) return 'Filonda 2 gemilik yer yok (en fazla ' + SHIP_MAX + ').'; const port = productionPort(state, pi); produceShip(state, pi, port); produceShip(state, pi, port); return null; }
      case 's3_deniz_kesfi': { startChoice(state, pi, 3, key); return null; }
    }
    return 'Bilinmeyen kart.';
  }

  // ---------------------------------------------------------------- GÖRÜNÜM (gizli bilgi)
  function viewFor(state, pi) {
    const v = clone(state); delete v.rng;
    if (state.decks) { v.deckCount = {}; v.discardCount = {}; DECK_IDS.forEach(d => { v.deckCount[d] = state.decks[d].length; v.discardCount[d] = state.discard[d].length; }); }
    delete v.decks; delete v.discard;
    v.players.forEach(p => { p.handCount = p.hand.length; if (p.idx !== pi) p.hand = []; });
    if (v.choice && v.choice.p !== pi) v.choice = { p: v.choice.p, kind: v.choice.kind, hidden: true };
    v.events = (state.events || []).map(e => (e.priv && e.p !== pi) ? Object.assign({}, e, { card: undefined }) : e);
    v.me = pi; return v;
  }
  function goalsFor(state, pi) { const p = state.players[pi]; const c = counts(state, pi, true); const goal = p.stage < 3 ? STAGE_GOALS[p.stage] : WIN; return Object.keys(goal).map(k => ({ k, have: c[k], need: goal[k] })); }
  function test(state, pi, action) { const w = clone(state); w.events = []; if (!w.decks) { w.decks = {}; w.discard = {}; DECK_IDS.forEach(d => { w.decks[d] = []; w.discard[d] = []; }); w.rng = 1; } try { return applyInner(w, pi, action) || null; } catch (e) { return e.message; } }

  return {
    pendingActor, bombardTargets, REPAIR_TURNS, TURN_SECONDS, SHIP_MAX, BLOCKADE_TURNS, COLS, ROWS, ISLANDS, CENTER, MAP, SEATS, POINTS, SHIP_HP, MOVE_RANGE, HAND_LIMIT, START_HAND, WIN, STAGE_GOALS, STAGE_NAMES, TYPE_NAME,
    FACTIONS, CARDS, DECKS, DECK_IDS, DECK_NAMES, STORY,
    cellId, cellCR, neighbors, hexDist, isSea, dirIndex,
    createGame, apply, test, viewFor, goalsFor, counts, meets, nameOf,
    structAt, shipAt, playerStructs, playerShips, canBuildAt, buildableCells, buildBlockReason, canProduce, productionPort,
    launchCells, reachable, moveRange, shipMoveBlock, blockadeTargets, portBlockaded, portUsable, rivalZoneOwner, clone,
  };
});
