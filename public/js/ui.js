/* ISSIZ ADA — Oyun içi arayüz ve etkileşimler
 * Fiziksel kart çekme, kart eli, sürükle-bırak minyatürler, kart hedefleme, gemi halka menüsü, gemi çanı. */
(function () {
  'use strict';
  const R = window.IssizRules, Art = window.IssizArt, SND = window.IssizAudio;
  const $ = s => document.querySelector(s);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const MINI = { ev: 'assets/mini_ev.png', yol: 'assets/mini_yol.png', liman: 'assets/mini_liman.png', tersane: 'assets/mini_tersane.png', gemi: 'assets/mini_gemi.png' };
  const TYPE_NAME = { ev: 'Ev', yol: 'Yol', liman: 'Liman', tersane: 'Tersane', gemi: 'Gemi' };
  const CARD_BACK = window.IssizArt.BACKS;
  const CARD_DONE = {
    s1_insaat_destegi: 'bir sonraki turunda 2 ana hamle yapacaksın (masadaki mühürde görünür).',
    s1_asama_odulu: 'turunu bitirdiğinde +5 puan alacaksın.',
    s1_yol_engeli: 'seçtiğin rakip bir sonraki turunda yol kuramayacak.',
    s2_insaat_gecikmesi: 'seçtiğin rakip bir sonraki turunda o yapı türünü kuramayacak.',
    s2_kiyi_savunmasi: 'seçtiğin yapı bir sonraki sabotaja karşı korunuyor (kalkan simgesi).',
    s3_filo_korumasi: 'seçtiğin gemi bir sonraki deniz saldırısına karşı korunuyor.',
    s3_guvenli_gecis: 'gemin bu tur engelleme kartlarından korunuyor.',
    s3_deniz_ablukasi: 'rakip gemi bir sonraki deniz hamlesini yapamayacak.',
    s3_gemi_engeli: 'rakip gemi bir sonraki hareketinde en fazla 1 birim gidebilecek.',
  };
  const BELL_SVG = `<svg viewBox="0 0 80 110"><defs><linearGradient id="bg1" x1="0" x2="1"><stop offset="0" stop-color="#7a5418"/><stop offset=".35" stop-color="#f3d27a"/><stop offset=".6" stop-color="#c99838"/><stop offset="1" stop-color="#5a3a0c"/></linearGradient></defs>
    <rect x="18" y="2" width="44" height="8" rx="3" fill="#4a2c12"/><path d="M40 10 V18" stroke="#3a2410" stroke-width="4"/><circle cx="40" cy="18" r="5" fill="none" stroke="#c99838" stroke-width="3"/>
    <path d="M40 22 C24 22 20 36 20 52 C20 66 16 74 10 80 H70 C64 74 60 66 60 52 C60 36 56 22 40 22Z" fill="url(#bg1)" stroke="#5a3a0c" stroke-width="1.5"/>
    <path d="M14 78 H66" stroke="#f6dc94" stroke-width="2" opacity=".7"/><path d="M28 34 Q26 50 28 66" stroke="#fff6d0" stroke-width="3" opacity=".45" fill="none"/>
    <ellipse cx="40" cy="82" rx="31" ry="5" fill="#5a3a0c"/><circle cx="40" cy="90" r="6" fill="url(#bg1)" stroke="#5a3a0c"/><path d="M40 82 V86" stroke="#3a2410" stroke-width="3"/></svg>`;
  const PLACE_CARDS = { s1_cifte_insaat: ['ev|yol', 'ev|yol'], s1_yol_genisletme: ['yol', 'yol'], s1_hizli_insaat: ['ev|yol'], s2_hizli_insaat: ['liman|tersane'] };

  function GameUI(app) {
    this.app = app; this.board = null; this.ctrl = null; this.view = null; this.mode = null; this.busy = false; this.animating = false;
    this.toastSeen = new Set();
  }
  GameUI.prototype.start = function (ctrl, opts) {
    opts = opts || {};
    this.ctrl = ctrl; this.view = null; this.mode = null; this.tutorial = opts.tutorial || null; this.cineShown = {}; this.lastTurnKey = null; this.victoryShown = false;
    if (!this.board) {
      this.board = new window.IssizBoard.Board($('#board'), { quality: this.app.settings.quality });
      this.board.onSound = n => SND.play(n);
      this.bindCanvas(); this.bindStatic();
      setInterval(() => { if (this.board && this.view && document.querySelector('#scr-game.active')) this.board.drawMinimap($('#minimap'), this.me); }, 250);
    }
    $('#bell').innerHTML = BELL_SVG + '<span class="lbl">Turu Bitir</span>';
    this.clearMode(); this.closeRadial(); $('#logpanel').classList.add('hidden'); $('#victory').classList.add('hidden');
    let first = true;
    ctrl.onView((v, events, isNew, connState) => {
      if (connState) { this.connState(connState); if (!v) return; }
      if (!v || v.kind !== 'game') { if (v && v.kind === 'lobby' && this.app.onLobby) this.app.onLobby(v); return; }
      this.onView(v, events || [], isNew, first); first = false;
    });
  };
  GameUI.prototype.stop = function () { if (this.ctrl) this.ctrl.destroy(); this.ctrl = null; this.clearMode(); };

  // ------------------------------------------------------------------ durum güncelleme
  GameUI.prototype.onView = function (v, events, isNew, first) {
    const prev = this.view; this.prevView = prev; this.view = v; this.me = v.me;
    this.board.setView(v, events, isNew && !first);
    if (!first && isNew && events.length) this.battleView(events, prev);
    if (first) { this.updateInsets(); this.board.fitAll(); setTimeout(() => { this.updateInsets(); this.focusHome(); }, 400); }
    this.renderAll();
    if (isNew) this.handleEvents(events, prev);
    // tur değişimi
    const turnKey = v.turn.n;
    if (this.lastTurnKey !== turnKey) {
      const was = this.lastTurnKey; this.lastTurnKey = turnKey;
      if (was != null && v.winner == null) this.turnBanner(v.turn.p);
      if (v.seatChanged && this.ctrl.hotseat && v.winner == null) this.curtain(v.turn.p);
      if (was != null && v.turn.p === this.me && v.winner == null && !this.ctrl.hotseat) setTimeout(() => this.focusHome(), 700);
      if (v.turn.p === this.me && v.winner == null) { const risky = v.ships.find(x => x.owner === this.me && x.mustRetreat && x.retreatTurn < v.turn.n && x.blockading == null && x.cell != null && R.rivalZoneOwner && R.rivalZoneOwner(v, x.cell, this.me) >= 0); if (risky) setTimeout(() => { this.sinkWarn('retreat', risky); this.board.fitCells([risky.cell]); }, 1500); }
      if (v.turn.p === this.me && v.turn.lostAction) this.toast('Saldırın savunulduğu için bu tur temel hamle yapamazsın (Ceza). Kart çekip Turu Bitir’e basabilirsin.', 'err');
      if (this.mode) this.clearMode();
    }
    if (first && v.turn.n === 1 && !this.tutorial && !this.cineShown[1]) { this.cineShown[1] = 1; setTimeout(() => window.IssizCine.chapter(1, v.players[this.me], [], v), 300); }
    if (v.winner != null && !this.victoryShown) { this.victoryShown = true; setTimeout(() => window.IssizCine.victory(v, this.app), first ? 300 : 2600); }
    if (this.tutorial) this.tutorial.onView(v, events);
    const st = v.players[this.me].stage; SND.music(st);
  };
  // Saldırılar ekranda görünsün: kamera olaya kayar, üstte ne olduğu yazar; puan kaybının nedeni söylenir
  GameUI.prototype.battleView = function (events, prev) {
    const v = this.view, pv = prev || v, nm = i => v.players[i] ? v.players[i].name : '';
    const cells = []; let line = null;
    const structOf = id => pv.structures.find(x => x.id === id) || v.structures.find(x => x.id === id);
    const shipOf = id => pv.ships.find(x => x.id === id) || v.ships.find(x => x.id === id);
    events.forEach(e => {
      if (e.type === 'attack') {
        if (e.from != null) cells.push(e.from); if (e.to != null) cells.push(e.to);
        const tgS = e.target ? shipOf(e.target) : null, tgB = e.struct ? structOf(e.struct) : null; const vic = tgS ? tgS.owner : tgB ? tgB.owner : null;
        const what = tgS ? 'gemisi' : tgB ? TYPE_NAME[tgB.type] : 'hedef';
        line = '💥 Gemi saldırısı: ' + (e.p === this.me ? 'Sen' : nm(e.p)) + ' ➜ ' + (vic === this.me ? 'senin ' + (tgS ? 'gemin' : what) : (vic != null ? nm(vic) + ' · ' : '') + what);
      }
      if (e.type === 'blockade') { const pt = structOf(e.port); if (pt) cells.push(pt.cell); line = '⛓ Abluka: ' + (e.p === this.me ? 'Sen' : nm(e.p)) + ' ➜ ' + (pt && pt.owner === this.me ? 'senin iskelen' : pt ? nm(pt.owner) + ' · iskele' : 'iskele') + ' (gemi çıkaramaz)'; }
      if (e.type === 'freeze') { const sh = v.ships.find(x => x.id === e.ship); if (sh && sh.cell != null) cells.push(sh.cell); const own = sh && sh.owner === this.me;
        line = (e.slow ? '🐢 Gemi Engeli: ' : '⛓ Deniz Ablukası: ') + (e.p === this.me ? 'Sen' : nm(e.p)) + ' ➜ ' + (own ? 'senin gemin' : sh ? nm(sh.owner) + ' · gemi' : 'gemi') + (e.slow ? ' bir tur yavaş (1 birim)' : ' bir tur hareket edemez');
        if (own && !e.slow) setTimeout(() => this.blockInfo('freeze'), 1600); }
      if (e.type === 'blockade') { const pt = structOf(e.port); if (pt && pt.owner === this.me) setTimeout(() => this.blockInfo('port'), 1600); }
      if (e.type === 'sabotage' || e.type === 'destroy') cells.push(e.cell);
      if (e.type === 'sabotage' && e.p === this.me) { const stx = v.structures.find(x => x.id === e.struct); if (stx) setTimeout(() => this.app.modal('🔧 ' + TYPE_NAME[stx.type] + ' yapın hasar aldı', `<p>Hasarlı yapı puan vermez ve zafer koşuluna sayılmaz.</p><p><b>${R.REPAIR_TURNS} tur içinde onarmazsan yapı yıkılır</b> (yapının üstünde kalan süre yazar).</p><h3>Nasıl onarılır?</h3><ul><li>Elinde <b>Acil Onarım</b> kartı varsa: Kartların → Acil Onarım → Kullan, sonra hasarlı yapına dokun.</li><li>Kartın yoksa desteden kart çekmeyi dene; yapı yıkılırsa yeniden inşa edebilirsin.</li></ul>`), 1900); }
      if (e.type === 'move' && e.p !== this.me && e.path) e.path.forEach(c => c != null && cells.push(c));
      if (e.type === 'hit') { const sh = v.ships.find(x => x.id === e.ship); line = (line || '') + (e.hp > 0 ? '  İsabet: ' + e.hp + ' can kaldı.' : ''); if (sh && sh.cell != null) cells.push(sh.cell);
        if (sh && sh.owner === this.me && e.hp === 1) setTimeout(() => this.sinkWarn('hp', sh), 1800); }
      if (e.type === 'sink') { line = (line ? line + '  ' : '') + (e.p === this.me ? '⚓ Gemin battı' : '⚓ ' + nm(e.p) + ' · gemi battı') + (e.by != null && e.by !== e.p ? ' (2. isabeti aldı, canı bitti)' : ' (rakip kıyısından zamanında geri çekilmedi)') + '!'; if (e.cell != null) cells.push(e.cell); }
      if (e.type === 'shield') { line = (line ? line + '  ' : '') + '🛡 Savunuldu: ' + e.why + '.'; if (e.cell != null) cells.push(e.cell); }
    });
    if (cells.length && !(this.mode && this.myTurn())) setTimeout(() => this.board.fitCells(cells, 2.8), 0);
    if (line) this.battleBanner(line);
    // Puan kayıpları ve nedenleri
    events.forEach((e, i) => {
      if (e.type !== 'score' || !e.d || (e.d > 0 && e.p !== this.me)) return;
      let cause = '';
      for (let j = i - 1; j >= 0 && e.d < 0; j--) { const x = events[j];
        if (x.type === 'card' && !x.reactive && x.p !== e.p) { cause = (x.p === this.me ? 'Sen' : nm(x.p)) + ', ' + R.CARDS[x.card].name + ' kartıyla'; break; }
        if (x.type === 'attack' && x.p !== e.p) { cause = (x.p === this.me ? 'Senin gemin saldırdı' : nm(x.p) + ' gemiyle saldırdı'); break; }
        if (x.type === 'ceza' && x.p === e.p) { cause = 'Ceza kartı: ' + R.CARDS[x.card].name; break; }
        if (x.type === 'turn') break; }
      this.scoreNote(e.p, e.d, e.why, cause);
    });
  };
  // Abluka nedir, nasıl kalkar
  GameUI.prototype.blockInfo = function (kind) {
    if (kind === 'port') this.app.modal('⛓ İskelen abluka altında', `<p>Bir rakip gemi iskelenin önüne demir attı.</p><ul><li>Abluka sürdükçe <b>bu iskeleden gemi üretemezsin</b> ve buradaki gemilerini <b>denize açamazsın</b>.</li><li>İskelende zincir ve kırmızı sancak görünür.</li></ul><h3>Abluka nasıl kalkar?</h3><ul><li><b>Abluka yapan gemiyi batır:</b> 3. aşamada gemini onun yanına getir, gemine dokun ve kırmızı ışıklı düşman gemisine dokun. 2 isabette batar.</li><li>Abluka en fazla <b>${R.BLOCKADE_TURNS} tur</b> sürer; süre dolunca <b>kendiliğinden kalkar</b> (gemideki “⛓ abluka · N tur” yazısı kalan süreyi gösterir).</li><li>Rakip gemisini oradan uzaklaştırırsa da abluka biter.</li><li>Başka bir iskelen varsa gemi üretimine oradan devam edebilirsin.</li></ul>`);
    else if (kind === 'freeze') this.app.modal('⛓ Gemin kilitlendi', `<p>Rakibin <b>Deniz Ablukası</b> kartı oynadı: gemin <b>bir sonraki deniz hamlesini yapamaz</b>. Geminin üstünde “⛓ kilitli” yazar.</p><h3>Nasıl kalkar?</h3><ul><li>Bir tur sonra <b>kendiliğinden</b> kalkar.</li><li>Elinde <b>Güvenli Geçiş</b> kartı varsa hemen kaldırabilirsin.</li></ul>`);
  };
  // Gemi batmadan önce uyarı
  GameUI.prototype.sinkWarn = function (kind, sh) {
    if (kind === 'hp') this.app.modal('⚠ Gemin batmak üzere!', `<p>Geminin <b>1 canı kaldı</b> (üstündeki çubuk kırmızı). <b>Bir isabet daha alırsa batar</b>: ${R.POINTS.kayip} puan kaybedersin, batıran +${R.POINTS.batirma} kazanır.</p><h3>Ne yapabilirsin?</h3><ul><li>Gemini düşman gemilerinden <b>uzaklaştır</b>: saldırı yalnızca yan yana gemiler arasında olur.</li><li><b>Filo Koruması</b> kartın varsa gemini koru.</li><li>Elinde <b>Güçlü Savunma</b> varsa saldırıda “Savun” de.</li><li>Ya da önce sen ateş et: düşman gemisini batırırsan tehlike geçer.</li></ul>`);
    else this.app.modal('⚠ Gemin bu tur batabilir!', `<p>Gemin <b>rakip adanın kıyı sularında</b> (yanında ⟲ işareti var). <b>Bu turun sonunda hâlâ oradaysa oyundan çıkarılır</b> (${R.POINTS.kayip} puan).</p><h3>Kurtarmak için</h3><ul><li>Aşağıdaki <b>Geri çek</b> düğmesine bas ya da gemine dokunup mavi ışıklı, kıyıdan uzak bir alana götür.</li><li>Ya da oradan bir <b>saldırı</b> yap (kıyıdaki yapıya ateş): saldıran gemi bir tur daha kalabilir.</li><li>Rakip iskelenin yanındaysan (ve bu gemi daha önce abluka yapmadıysa) <b>abluka</b> kur: abluka süresince (${R.BLOCKADE_TURNS} tur) gemi bu kuraldan muaftır; süre bitince yine geri çekilmesi gerekir.</li></ul><div class="row" style="justify-content:center"><button class="plaque" id="sw-retreat"><span>⟲ Geri çek</span></button></div>`);
    if (kind !== 'hp' && $('#sw-retreat')) $('#sw-retreat').onclick = () => { this.app.closeModal(); const cur = this.view.ships.find(x => x.id === sh.id); if (cur) this.retreatShip(cur); };
  };
  GameUI.prototype.battleBanner = function (text) {
    let b = $('#battle-banner'); if (!b) { b = el('div', 'battle-banner'); b.id = 'battle-banner'; document.body.appendChild(b); }
    b.textContent = text; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
    clearTimeout(this.bbT); this.bbT = setTimeout(() => b.classList.remove('show'), 4200);
  };
  GameUI.prototype.scoreNote = function (pi, d, why, cause) {
    let box = $('#score-notes'); if (!box) { box = el('div', 'score-notes'); box.id = 'score-notes'; document.body.appendChild(box); }
    const mine = pi === this.me, name = this.view.players[pi].name;
    if (!mine && why) why = why.replace('yapın', 'yapısı').replace('gemin batırıldı', 'gemisi batırıldı').replace('gemini kaybettin', 'gemisini kaybetti');
    const n = el('div', 'score-note' + (mine ? ' mine' : '') + (d > 0 ? ' gain' : ''), `<b>${d > 0 ? '+' + d : '−' + (-d)} puan</b> ${mine ? '' : esc(name) + ': '}${esc(why ? why.charAt(0).toLocaleUpperCase('tr') + why.slice(1) : 'Puan kaybı')}${cause ? `<small>${esc(cause)}</small>` : ''}`);
    box.appendChild(n); while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => { n.classList.add('out'); setTimeout(() => n.remove(), 500); }, mine ? 7000 : 5000);
    if (mine && d < 0) SND.play('error');
  };
  GameUI.prototype.handleEvents = function (events, prev) {
    const v = this.view;
    events.forEach(e => {
      const name = v.players[e.p] ? v.players[e.p].name : '';
      switch (e.type) {
        case 'build': SND.play(e.kind === 'yol' ? 'road' : 'build'); setTimeout(() => SND.play('hammer'), 300); if (e.p === this.me) this.flashGoal(e.kind); break;
        case 'produce': SND.play('hammer'); setTimeout(() => SND.play('ship'), 700); if (e.p === this.me) this.flashGoal('gemi'); break;
        case 'move': SND.play('wave'); if (e.p === this.me) { const sh = v.ships.find(x => x.id === e.ship); if (sh && sh.mustRetreat && sh.blockading == null) setTimeout(() => this.toast('⟲ Gemin rakip kıyısında: oradan saldırabilirsin, ama sonraki turunda geri çekilmezsen (ya da saldırmazsan) gemi kaybolur.'), 900); } break;
        case 'sink': setTimeout(() => SND.play('sink'), 900); break;
        case 'blockade': SND.play('cannon'); break;
        case 'shield': SND.play('shield'); this.toast((e.why || 'Kalkan') + ' saldırıyı engelledi!'); break;
        case 'shieldUp': SND.play('shield'); break;
        case 'blocked': if (e.p !== this.me) this.toast(name + ' kaptanın saldırısı savunuldu (' + e.why + ').'); break;
        case 'card': this.cardFlash(e); if (e.reactive) this.toast(name + ' tepki kartını kullandı: ' + R.CARDS[e.card].name, e.p === this.me ? '' : 'err'); else if (e.p === this.me) this.toast('✓ ' + R.CARDS[e.card].name + ' oynandı: ' + (CARD_DONE[e.card] || R.CARDS[e.card].text)); break;
        case 'odul': SND.play('reward');
          if (e.p !== this.me) { this.toast('🎁 ' + name + ' bir Ödül kartı kazandı.'); break; }
          if (!events.some(x => x.type === 'stage' && x.p === e.p)) this.reveal(e.card, 'Ödül kartı kazandın', events.some(x => x.type === 'blocked') ? 'Saldırıyı savunduğun için.' : 'Aşama atladığın için.', 'odul', events.some(x => x.type === 'blocked') ? 1700 : 0); break;
        case 'ceza': SND.play('error');
          if (e.p !== this.me) { this.toast('⚠ ' + name + ' bir Ceza kartı çekti.'); break; }
          { const bl = events.find(x => x.type === 'blocked' && x.p === this.me); this.reveal(e.card, bl ? '🛡 Saldırın savunuldu!' : 'Ceza kartı çektin', bl ? 'Hedefin korunuyordu: rakibin ' + bl.why + ' vardı. Bu yüzden saldırın boşa çıktı, bu Ceza kartını çektin ve bir sonraki turunda ana hamle hakkını kaybedersin.' : 'Bir sonraki turunda ana hamle hakkını da kaybedersin.', 'ceza', 1700); } break;
        case 'destroy': SND.play('hit'); break;
        case 'bonus': SND.play('reward'); if (e.p === this.me) this.toast('Aşama Ödülü: +' + e.pts + ' puan'); break;
        case 'freeze': SND.play('shield'); break;
        case 'trade': this.toast(name + ' Ticaret Avantajı ile ' + v.players[e.with].name + ' ile kart takas etti.'); break;
        case 'sabotage': SND.play('hit'); break;
        case 'story': this.storyToast(e); break;
        case 'stage':
          SND.play('stage');
          if (e.p === this.me && !this.cineShown[e.stage]) { this.cineShown[e.stage] = 1; const od = events.find(x => x.type === 'odul' && x.p === e.p); setTimeout(() => window.IssizCine.chapter(e.stage, v.players[e.p], od ? [od.card] : [], v), 1200); }
          else if (e.p !== this.me) this.toast(name + ' ' + e.stage + '. aşamaya geçti: ' + R.STAGE_NAMES[e.stage]);
          break;
        case 'turn': if (e.p === this.me) SND.play('bell'); break;
        case 'blockadeEnd': if (e.p === this.me) this.battleBanner('⛓ Abluka süren doldu: gemin bir sonraki turunda rakip kıyısından ayrılmazsa batar!'); else { const pt = v.structures.find(x => x.id === e.port); this.battleBanner('⛓ ' + name + ' kaptanın ablukası bitti' + (pt && pt.owner === this.me ? ': iskelen yeniden serbest.' : '.')); } break;
        case 'timeout': this.toast(e.p === this.me ? '⏱ Hamle süren doldu, sıra geçti.' : '⏱ ' + this.view.players[e.p].name + ' kaptanın süresi doldu.', e.p === this.me ? 'err' : ''); break;
      }
    });
  };
  GameUI.prototype.connState = function (s) {
    const b = $('#conn-badge');
    if (s === 'koptu') { b.textContent = 'Bağlantı koptu — yeniden bağlanılıyor…'; b.classList.remove('hidden'); }
    else b.classList.add('hidden');
  };

  // ------------------------------------------------------------------ çizimler
  GameUI.prototype.renderAll = function () { this.renderAdvisor(); this.renderPlayers(); this.renderGoals(); this.renderInventory(); this.renderRewards(); this.renderHand(); this.renderDeck(); this.renderBell(); if (!$('#logpanel').classList.contains('hidden')) this.renderLog(); };
  GameUI.prototype.myTurn = function () { return this.view && this.view.winner == null && this.view.turn.p === this.me; };
  GameUI.prototype.baseFree = function () { return this.myTurn() && this.view.turn.actions > 0; };
  GameUI.prototype.renderPlayers = function () {
    const v = this.view, box = $('#players'); box.innerHTML = '';
    v.players.forEach((p, i) => {
      const f = R.FACTIONS[p.faction]; const conn = v.conn ? v.conn[i] : 'on';
      const d = el('div', 'pl' + (v.turn.p === i ? ' active' : '') + (i === this.me ? ' me' : ''));
      d.style.setProperty('--fc', f.color);
      d.innerHTML = `<div class="pt">${Art.portrait(p.portrait, p.faction)}</div><div class="bn">${Art.banner(p.faction, p.banner)}</div>
        <div class="info"><div class="nm">${esc(p.name)}</div><div class="meta"><span class="score">${p.score}</span><span class="stage" title="${R.STAGE_NAMES[p.stage]}">${p.stage}. Aşama</span><span class="cards" title="Eldeki kart">🂠 ${p.handCount}</span></div></div>
        <span class="conn ${conn === 'off' ? 'off' : conn === 'ai' || conn === 'ai-yedek' ? 'ai' : ''}" title="${conn === 'off' ? 'Bağlantı yok' : conn === 'ai' ? 'Yapay zekâ' : conn === 'ai-yedek' ? 'Yerine yapay zekâ oynuyor' : 'Bağlı'}"></span>`;
      d.onclick = () => { this.board.focusIsland(p.island); };
      box.appendChild(d);
      // Puan değişince sayı sıçrar ve küçük bir +/− rozeti uçar
      this.lastScores = this.lastScores || {}; const old = this.lastScores[i];
      if (old != null && old !== p.score) { const sc = d.querySelector('.score'); sc.classList.add(p.score > old ? 'up' : 'down'); const chip = el('span', 'score-chip ' + (p.score > old ? 'up' : 'down'), (p.score > old ? '+' : '−') + Math.abs(p.score - old)); d.appendChild(chip); setTimeout(() => chip.remove(), 1600); }
      this.lastScores[i] = p.score;
    });
  };
  GameUI.prototype.renderGoals = function () {
    const v = this.view, p = v.players[this.me], g = R.goalsFor(v, this.me);
    const box = $('#goals'); const prevHtml = box.dataset.k;
    const key = JSON.stringify(g) + p.stage; if (prevHtml === key) return; box.dataset.k = key;
    box.innerHTML = `<h5>${p.stage < 3 ? p.stage + '. Aşama Hedefi' : 'Zafer Koşulu'}</h5>` + g.map(x => `<div class="goal ${x.have >= x.need ? 'done' : ''}" data-k="${x.k}">${x.k === 'puan' ? '<span class="pts">★</span>' : x.k === 'saldiri' ? '<span class="pts" title="Başarılı saldırı">💥</span>' : x.k === 'abluka' ? '<span class="pts" title="Abluka">⛓</span>' : `<img src="${MINI[x.k]}" alt="">`}<span class="num">${x.k === 'puan' ? x.have + '/' + x.need : x.have + '/' + x.need}</span></div>`).join('');
  };
  GameUI.prototype.flashGoal = function (k) { const g = document.querySelector('.goal[data-k="' + k + '"]'); if (g) { g.classList.remove('flash'); void g.offsetWidth; g.classList.add('flash'); } };
  GameUI.prototype.lockReason = function (type) {
    const v = this.view, p = v.players[this.me];
    if (this.mode && this.mode.kind === 'place') return this.mode.allowed.includes(type) ? null : 'Bu işlemde kullanılamaz.';
    if (v.winner != null) return 'Oyun bitti.';
    if (v.reaction) return v.reaction.victim === this.me ? 'Önce savunma kararını ver.' : 'Rakibin savunma kararı bekleniyor.';
    if (!this.myTurn()) return 'Sıra sende değil.';
    if (v.turn.actions <= 0) return v.turn.lostAction && !v.turn.usedAny ? 'Ceza: bu tur temel hamle yok.' : 'Bu tur temel hamleni yaptın.';
    if ((type === 'liman' || type === 'tersane') && p.stage < 2) return '2. aşamada açılır.';
    if (type === 'gemi') return R.canProduce(v, this.me);
    const b = R.buildBlockReason(v, this.me, type); if (b) return b;
    if (!R.buildableCells(v, this.me, type).length) return type === 'tersane' && !R.playerStructs(v, this.me, 'liman').length ? 'Önce iskele kur.' : 'Uygun alan yok.';
    return null;
  };
  GameUI.prototype.renderInventory = function () {
    const box = $('#inventory'); box.innerHTML = '';
    ['ev', 'yol', 'liman', 'tersane', 'gemi'].forEach(type => {
      const why = this.lockReason(type);
      const d = el('div', 'mini' + (why ? ' locked' : '') + (this.mode && this.mode.kind === 'place' && !why ? ' placing' : ''));
      d.dataset.type = type;
      d.innerHTML = `<img src="${MINI[type]}" alt="${TYPE_NAME[type]}" draggable="false"><span class="lbl">${TYPE_NAME[type]}</span><span class="pts">+${R.POINTS[type]}</span>${why ? `<span class="why">${why}</span>` : ''}`;
      d.addEventListener('pointerdown', e => this.miniDown(e, type, d));
      box.appendChild(d);
    });
  };
  GameUI.prototype.renderRewards = function () {
    const box = $('#rewards'); box.innerHTML = ''; const p = this.view.players[this.me];
    const short = { build: '🏠<br>+1 yapı', produce: '⛵<br>+1 gemi', move: '➤<br>gemi yürüt', trade: '⇄<br>takas' };
    const what = { build: tk => 'Ana hamleni harcamadan 1 ' + tk.types.map(x => TYPE_NAME[x].toLocaleLowerCase('tr')).join(' ya da ') + ' kurarsın.', produce: () => 'Ana hamleni harcamadan tersanende 1 gemi üretirsin (+' + R.POINTS.gemi + ' puan).', move: () => 'Ana hamleni harcamadan denizdeki bir gemini ' + R.MOVE_RANGE + ' birime kadar ilerletirsin.', trade: () => 'Elindeki bir kartı bir rakibinin rastgele bir kartıyla takas edersin.' };
    const ch = this.view.choice; if (ch && ch.p === this.me && ch.options) { const b = el('button', 'token-seal kesif', '🃏<br>kart seç'); b.title = 'Keşif kartlarından birini seç'; b.onclick = () => { if (!this.myTurn()) return this.toast('Keşif kartını kendi turunda seçebilirsin.'); this.choiceDismissed = null; this.choiceOpen = null; this.checkChoice(); }; box.appendChild(b); }
    const explain = (title, body, useFn) => {
      this.app.modal(title, `<p>${body}</p>${useFn ? '<p class="note">Bu, ödül kartından kazandığın <b>bedava bir hak</b>. Ana hamleni harcamaz. Kullanmazsan tur sonunda kaybolur.</p><div class="row" style="justify-content:center"><button class="plaque" id="tok-use"><span>Şimdi kullan</span></button><button class="plaque sm" id="tok-later"><span>Sonra</span></button></div>' : '<p class="note">Bu bir <b>etkin ödül</b>. Senin bir şey yapmana gerek yok, zamanı gelince kendiliğinden işler.</p>'}`);
      if (useFn) { $('#tok-use').onclick = () => { this.app.closeModal(); useFn(); }; $('#tok-later').onclick = () => this.app.closeModal(); }
    };
    p.tokens.forEach(tk => { const nm = R.CARDS[tk.src] ? R.CARDS[tk.src].name : 'Ödül'; const b = el('button', 'token-seal' + (tk.pend ? ' passive' : ''), short[tk.kind] || nm); b.title = nm;
      b.onclick = () => explain('Ödül hakkı: ' + nm, (what[tk.kind] ? what[tk.kind](tk) : '') + (tk.pend ? '<br><b>Bu hak bir sonraki turunda açılır.</b>' : ''), tk.pend ? null : () => this.useToken(tk)); box.appendChild(b); });
    const passive = (html, title, body) => { const b = el('button', 'token-seal passive', html); b.onclick = () => explain(title, body); box.appendChild(b); };
    if (p.fx.limanGen) passive('⚓<br>liman+', 'Liman Genişletme', 'Bir sonraki iskele ya da tersane inşanda 1 ek yapı hakkı kazanırsın.');
    if (p.fx.guard) passive('🛡<br>kalkan', 'Koruma Kalkanı', 'Rakibin sana yapacağı ilk saldırı kendiliğinden boşa çıkar.');
    if (p.fx.endBonus) passive('★<br>+' + p.fx.endBonus, 'Aşama Ödülü', 'Bu tur bitince +' + p.fx.endBonus + ' puan kazanırsın.');
    if (p.fx.bonusAction) passive('⚡<br>2 hamle', 'İnşaat Desteği', 'Bir sonraki turunda iki ana hamle yapabilirsin.');
    if (box.children.length) box.insertBefore(el('div', 'rewards-cap', 'Ödül hakların'), box.firstChild);
  };
  GameUI.prototype.renderHand = function () {
    const box = $('#hand'); const p = this.view.players[this.me]; const hand = p.hand.slice();
    const key = hand.join(',') + '|' + (this.mode && this.mode.card || '') + '|' + (this.hiddenCard || '') + '|' + (this.myTurn() ? hand.map(k => this.cardUseReason(k) || !this.hasTargets(k) ? 0 : 1).join('') + ':' + this.view.version : '-');
    const small = true; // telefon, tablet ve bilgisayarda aynı: kartlar tek destede, haritayı kapatmaz
    if (box.dataset.k === key + small) return; box.dataset.k = key + small; box.innerHTML = '';
    box.classList.toggle('packed', small);
    // Kartlar haritanın üstünü kapatmasın: tek bir "Kartların" destesi; dokununca büyük kart listesi açılır
    if (small) {
      if (!hand.length) return;
      const can = this.myTurn() ? hand.filter(k => !(this.cardUseReason(k) || !this.hasTargets(k))).length : 0;
      const b = el('button', 'hand-pack' + (this.mode && this.mode.card ? ' armed' : '') + (can ? ' can' : ''));
      b.innerHTML = '<span class="hp-fan">' + hand.map((k, i) => `<span class="hp-c" style="--i:${i - (hand.length - 1) / 2}"><img src="${Art.cardImg(k)}" alt=""></span>`).join('') + '</span><span class="hp-lbl">' + (this.mode && this.mode.card ? 'Kart hazır<br><small>' + esc(R.CARDS[this.mode.card].name) + '</small>' : 'Kartların <b>' + hand.length + '</b>' + (can ? '<br><small>' + can + ' kart kullanılabilir</small>' : '')) + '</span>';
      b.onclick = () => { if (this.mode && this.mode.card) { this.clearMode(); return; } this.handSheet(); };
      box.appendChild(b); return;
    }
    const n = hand.length, W = box.clientWidth || 400, cw = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--card-w')) || 112;
    const spread = small ? Math.min(cw + 8, (W - cw) / Math.max(1, n - 1)) : Math.min(cw * 0.92, (W - cw) / Math.max(1, n - 1));
    hand.forEach((k, i) => {
      const d = el('div', 'hand-card'); d.dataset.card = k;
      if (this.myTurn()) d.classList.add(this.cardUseReason(k) || !this.hasTargets(k) ? 'cant' : 'can');
      d.innerHTML = Art.cardFace(k);
      const off = (i - (n - 1) / 2), ang = small ? 0 : off * 5, x = off * spread, y = small ? 0 : Math.abs(off) * 6;
      d.style.transform = `translate(calc(-50% + ${x}px), ${y}px) rotate(${ang}deg)`; d.dataset.base = d.style.transform;
      if (this.mode && this.mode.card === k) { d.style.transform += ' translateY(-40px) scale(1.05)'; d.style.boxShadow = '0 0 24px #ffd27a'; }
      if (this.hiddenCard === k) d.style.visibility = 'hidden';
      d.addEventListener('pointerdown', e => this.cardDown(e, k, d));
      d.addEventListener('pointerenter', ev => { if (ev.pointerType === 'touch') return; if (!this.dragging) { d.classList.add('lift'); d.style.transform = d.dataset.base + ' translateY(-26px) scale(1.06)'; } });
      d.addEventListener('pointerleave', () => { if (!this.dragging && !(this.mode && this.mode.card === k)) { d.classList.remove('lift'); d.style.transform = d.dataset.base; } });
      box.appendChild(d);
    });
  };
  GameUI.prototype.renderDeck = function () {
    const box = $('#deck'); const v = this.view, p = v.players[this.me]; const why = this.drawReason(); const n = v.deckCount ? v.deckCount[p.stage] : 20;
    const key = p.stage + '|' + !!why + '|' + n; if (box.dataset.k === key) return; box.dataset.k = key;
    box.className = 'deck' + (why ? ' disabled' : ''); box.innerHTML = '<div class="shadowcard"></div>';
    const layers = Math.max(1, Math.min(6, Math.ceil(n / 3)));
    for (let i = layers - 1; i >= 0; i--) { const c = el('div', 'dcard' + (i === 0 ? ' top' : '')); c.style.backgroundImage = `url(${CARD_BACK[p.stage]})`; c.style.transform = `translate(${-i * 0.8}px, ${-i * 1.6}px)`; if (i === 0) c.addEventListener('pointerdown', e => this.deckDown(e, c)); box.appendChild(c); }
    box.appendChild(el('div', 'dlabel', p.stage + '. Aşama · ' + n + ' kart'));
  };
  GameUI.prototype.drawReason = function () {
    const v = this.view, t = v.turn; if (v.reaction) return 'Savunma kararı bekleniyor.'; if (!this.myTurn()) return 'Sıra sende değil.'; if (t.drawn) return 'Bu tur zaten kart çektin.'; if (t.cardUsed) return 'Strateji kartı kullandıktan sonra kart çekilemez.'; return null;
  };
  // Hamle süresi saati (30 sn): her yeni görünümde kalan süre yeniden kurulur
  GameUI.prototype.renderClock = function () {
    const v = this.view; let c = $('#turn-clock');
    if (!c) { c = el('div', 'turn-clock hidden'); c.id = 'turn-clock'; c.innerHTML = '<svg viewBox="0 0 36 36"><circle class="tc-bg" cx="18" cy="18" r="15.5"/><circle class="tc-fg" cx="18" cy="18" r="15.5"/></svg><b></b><small></small>'; $('#hud').appendChild(c); }
    if (v !== this.clockView) { this.clockView = v; this.clockEnd = v.turnLeft == null || v.winner != null ? null : Date.now() + v.turnLeft; this.clockPaused = v.turnPaused != null && v.winner == null ? v.turnPaused : null; this.lastTickSec = null; }
    const tick = () => {
      // Sırası gelen kaptanın ekranında pencere (uyarı, kart, soru) açıkken saat durur
      const hold = !!(this.view && this.myTurn() && (!$('#modal').classList.contains('hidden') || document.querySelector('.reveal.stay') || document.querySelector('.cine:not(.hidden)')));
      if (hold !== this.clockHeld && this.ctrl && this.ctrl.holdClock && (this.clockEnd != null || this.clockPaused != null)) { this.clockHeld = hold; this.ctrl.holdClock(hold); }
      if (this.clockPaused != null && this.view) { const sec = Math.ceil(this.clockPaused / 1000); c.classList.remove('hidden', 'warn'); c.classList.add('paused'); c.querySelector('b').textContent = sec; c.querySelector('small').textContent = 'durdu'; return; }
      c.classList.remove('paused');
      if (!this.view || this.clockEnd == null) { c.classList.add('hidden'); return; }
      const left = Math.max(0, this.clockEnd - Date.now()), sec = Math.ceil(left / 1000), mine = this.myTurn();
      c.classList.remove('hidden'); c.classList.toggle('warn', sec <= 10); c.classList.toggle('theirs', !mine);
      c.querySelector('b').textContent = sec; c.querySelector('small').textContent = mine ? 'saniye' : esc(this.view.players[this.view.turn.p].name).slice(0, 10);
      c.querySelector('.tc-fg').style.strokeDashoffset = (97.4 * (1 - left / (R.TURN_SECONDS * 1000))).toFixed(1);
      if (mine && sec <= 5 && sec > 0 && this.lastTickSec !== sec) { this.lastTickSec = sec; try { SND.play('click'); } catch (e) { } }
    };
    tick(); if (!this.clockInt) this.clockInt = setInterval(() => { if (this.view && (this.clockEnd != null || this.clockPaused != null)) tick(); else { const cc = $('#turn-clock'); if (cc) cc.classList.add('hidden'); } }, 250);
  };
  GameUI.prototype.renderBell = function () {
    this.renderClock();
    const b = $('#bell'), v = this.view, t = v.turn, p = v.players[this.me];
    b.classList.toggle('nudge', this.myTurn() && t.actions <= 0 && !v.reaction && v.winner == null); b.disabled = !this.myTurn() || !!v.reaction; b.classList.toggle('ready', this.myTurn() && t.actions <= 0 && !v.reaction); this.checkReaction(); if (!v.reaction) this.checkChoice();
    // Hamle hakkı bittiğinde ne yapılacağını açıkça söyle
    let hint = $('#turn-hint'); if (!hint) { hint = el('div', 'turn-hint hidden'); hint.id = 'turn-hint'; $('#hud').appendChild(hint); }
    document.querySelectorAll('.turn-hint').forEach(h => { if (h !== hint) h.remove(); });
    const canDraw = !t.drawn && !t.cardUsed && !(v.choice && v.choice.p === this.me);
    const freeCard = p.hand.some(k => R.CARDS[k].free && !this.cardUseReason(k));
    const done = this.myTurn() && t.actions <= 0 && !p.tokens.length && !freeCard && v.winner == null;
    const sm = innerHeight < 500 || innerWidth < 600;
    if (v.reaction && v.reaction.victim !== this.me) { hint.innerHTML = '⏳ <b>' + esc(v.players[v.reaction.victim].name) + '</b> savunma kararını veriyor…'; hint.classList.remove('hidden'); return; }
    // Hamle hakkı varken bütün yapılar kilitliyse nedenini açıkça söyle (ör. Ceza kartı, abluka, boş alan yok)
    const types = ['ev', 'yol', 'liman', 'tersane', 'gemi']; const reasons = types.map(x => this.lockReason(x));
    if (this.myTurn() && !done && t.actions > 0 && v.winner == null && !this.mode && reasons.every(Boolean)) {
      const main = reasons.find(r => /Ceza|ceza|engel|Gecikme|abluka|Fırtına/i.test(r)) || reasons[0];
      hint.innerHTML = (sm ? '' : '<b>Bu tur yapı kuramazsın.</b> ') + esc(main) + (sm ? ' · Kart oyna ya da <b>Turu Bitir</b>' : ' Kart oynayabilir, kart çekebilir ya da <b>Turu Bitir</b>’e basabilirsin.');
      hint.classList.remove('hidden'); return;
    }
    const pen = t.lostAction && !t.usedAny;
    hint.innerHTML = done && pen ? (sm ? 'Ceza: bu tur hamle yok · <b>Turu Bitir</b> ➜' : '<b>Ceza:</b> saldırın savunulduğu için bu tur temel hamle yapamazsın. ' + (canDraw ? 'İstersen 1 kart çek, sonra ' : '') + '<b>Turu Bitir</b>’e bas.<i>➜</i>') : done ? (sm ? (canDraw ? 'Kart çekebilir ya da' : 'Hamlen bitti:') + ' <b>Turu Bitir</b> ➜' : (canDraw ? 'Bu turun ana hamlesini yaptın. İstersen <b>1 kart çek</b>, sonra <b>Turu Bitir</b>’e bas.' : 'Bu tur hamle hakkın bitti. Sıra geçsin diye <b>Turu Bitir</b>’e bas.') + '<i>➜</i>') : '';
    hint.classList.toggle('hidden', !done);
  };
  // Saldırıya uğrayan kaptana sor: Güçlü Savunma kullanılsın mı?
  GameUI.prototype.checkReaction = function () {
    const v = this.view, r = v.reaction;
    if (!r || r.victim !== this.me) { if (this.reactOpen) { this.reactOpen = null; if (this.app.modalLocked) this.app.closeModal(); clearInterval(this.reactTick); } return; }
    const key = v.version + ':' + r.attacker + ':' + r.cell; if (this.reactOpen === key) return; this.reactOpen = key;
    const A = v.players[r.attacker]; SND.play('error'); if (navigator.vibrate) try { navigator.vibrate([120, 60, 120]); } catch (e) { }
    if (r.cell != null && this.board) { this.updateInsets(); this.board.fitCells([r.cell]); }
    const online = this.ctrl && this.ctrl.kind === 'cevrimici';
    this.app.modal('Saldırı altındasın!', `<div class="react-box"><div class="rb-card">${Art.cardFace(r.card)}</div><div class="rb-text">
      <p><b>${esc(A.name)}</b> kaptan sana saldırıyor.</p><p class="rb-desc">${esc(r.desc || '')}</p>
      <p>Elindeki <b>Güçlü Savunma</b> kartını kullanmak ister misin?</p>
      <ul><li><b>Savun:</b> saldırı boşa çıkar, saldıran Ceza kartı çeker ve bir hamle kaybeder, sen <b>Ödül kartı</b> kazanırsın. Kart elinden çıkar.</li><li><b>Savunma yapma:</b> saldırı hedefini vurur, kart elinde kalır.</li></ul>
      ${online ? '<p class="rb-time">Karar süresi: <span id="rb-sec">40</span> sn</p>' : ''}
      <div class="rb-btns"><button class="plaque main" id="rb-yes"><span>Savun</span></button><button class="plaque sm" id="rb-no"><span>Savunma yapma</span></button></div></div></div>`, null, true);
    const go = use => { clearInterval(this.reactTick); this.app.closeModal(); this.send({ type: 'react', use }); };
    $('#rb-yes').onclick = () => go(true); $('#rb-no').onclick = () => go(false);
    clearInterval(this.reactTick); if (online) { let sec = 40; this.reactTick = setInterval(() => { sec--; const e = $('#rb-sec'); if (e) e.textContent = Math.max(0, sec); if (sec <= 0) clearInterval(this.reactTick); }, 1000); }
  };
  GameUI.prototype.checkChoice = function () {
    const v = this.view, ch = v.choice; if (!ch || ch.p !== this.me || !ch.options) { this.choiceOpen = null; return; } if (this.choiceOpen === JSON.stringify(ch.options) || this.choiceDismissed === JSON.stringify(ch.options) || !this.myTurn()) return;
    this.choiceOpen = JSON.stringify(ch.options); const names = v.players[this.me].hand.map(R.nameOf);
    this.app.modal(R.CARDS[ch.src] ? R.CARDS[ch.src].name : 'Keşif', `<p class="note"><b>Eline almak istediğin kartın üzerine dokun.</b> Diğeri destenin altına konur. Şimdi seçmezsen masadaki “Keşif” mührüne dokunarak sonra seçebilirsin; tur sonunda seçilmemişse ilk uygun kart kendiliğinden eline gelir.</p><div class="choice-row">${ch.options.map(k => `<div class="opt${names.includes(R.nameOf(k)) ? ' dis' : ''}" data-k="${k}">${Art.cardFace(k)}</div>`).join('')}</div>`, () => { this.choiceDismissed = JSON.stringify(ch.options); this.renderRewards(); });
    document.querySelectorAll('.choice-row .opt:not(.dis)').forEach(o => o.onclick = () => { this.app.closeModal(); this.send({ type: 'choose', pick: o.dataset.k }); });
  };
  GameUI.prototype.renderLog = function () {
    const v = this.view, ol = $('#log'); ol.innerHTML = v.log.slice().reverse().map(l => `<li class="${l.kind}"><span class="tn">Tur ${l.turn}</span>${esc(l.text)}</li>`).join('');
  };

  // ------------------------------------------------------------------ bildirimler
  GameUI.prototype.toast = function (text, cls) { const t = el('div', 'toast' + (cls ? ' ' + cls : ''), esc(text)); $('#toasts').innerHTML = ''; $('#toasts').appendChild(t); setTimeout(() => t.remove(), innerHeight < 500 ? 2600 : 3600); if (cls === 'err') SND.play('error'); };
  GameUI.prototype.storyToast = function (e) { if (innerHeight < 500 || innerWidth < 600) return; this.storyToast2(e); };
  GameUI.prototype.storyToast2 = function (e) { const p = this.view.players[e.p]; const t = el('div', 'toast story', `<b>${esc(p.name)} · ${R.FACTIONS[p.faction].name}</b>“${esc(e.text)}”`); $('#toasts').appendChild(t); setTimeout(() => t.remove(), 6000); };
  GameUI.prototype.turnBanner = function (pi) {
    const p = this.view.players[pi], b = $('#turn-banner');
    b.innerHTML = `<div class="pt">${Art.portrait(p.portrait, p.faction)}</div><div class="tx">${esc(p.name)}<small>${pi === this.me ? 'Sıra sende, kaptan!' : 'sırada · ' + R.FACTIONS[p.faction].name}</small></div>`;
    b.classList.remove('hidden'); b.style.animation = 'none'; void b.offsetWidth; b.style.animation = ''; clearTimeout(this.tbT); this.tbT = setTimeout(() => b.classList.add('hidden'), 2300);
  };
  GameUI.prototype.curtain = function (pi) {
    const p = this.view.players[pi], c = $('#curtain');
    c.innerHTML = `<div class="pt">${Art.portrait(p.portrait, p.faction)}</div><h2>${esc(p.name)}</h2><p>Cihazı ${esc(p.name)} kaptana ver. Kartların yalnızca o hazır olduğunda görünecek.</p><button class="plaque main"><span>Hazırım</span></button>`;
    c.classList.remove('hidden'); c.querySelector('button').onclick = () => { c.classList.add('hidden'); SND.play('click'); };
  };
  GameUI.prototype.cardFlash = function (e) {
    // Kullanılan kartın illüstrasyonu hedefin üzerinde kısa süre görünür, ardından hamle animasyonu başlar
    let pos = null; const pr = e.params || {}, v = this.view;
    const shipP = id => { const sp = this.board.anim.shipPos[id]; return sp ? this.board.w2s(sp.x, sp.y - 30) : null; };
    const playerTarget = e.card === 'insaat_gecikmesi' || e.card === 'gemi_engeli';
    if (!playerTarget && pr.target != null && v.ships.find(s => s.id === pr.target)) pos = shipP(pr.target);
    else if (pr.ship != null) pos = shipP(pr.ship);
    else if (pr.port || pr.struct) { const st = v.structures.find(s => s.id === (pr.port || pr.struct)); if (st) pos = this.board.cellScreen(st.cell); }
    else if (pr.builds && pr.builds[0]) pos = this.board.cellScreen(pr.builds[0].cell);
    else if (pr.cell != null) pos = this.board.cellScreen(pr.cell);
    else if (playerTarget && v.players[pr.target]) { const isl = R.ISLANDS[v.players[pr.target].island]; pos = this.board.cellScreen(R.cellId(isl.c, isl.r)); }
    if (!pos) { const isl = R.ISLANDS[v.players[e.p].island]; pos = this.board.cellScreen(R.cellId(isl.c, isl.r)); }
    const small = innerHeight < 500 || innerWidth < 600, cw = small ? 58 : 112;
    const d = el('div', 'flip-card'); d.style.left = Math.max(4, Math.min(innerWidth - cw - 4, pos.x - cw / 2)) + 'px'; d.style.top = Math.max(4, pos.y - cw * 1.5) + 'px'; d.style.setProperty('--card-w', cw + 'px');
    d.innerHTML = Art.cardFace(e.card); d.style.transition = 'transform .5s, opacity .6s'; d.style.transform = 'scale(.4)'; d.style.opacity = '0';
    document.body.appendChild(d); SND.play('cardPlay');
    const cat = R.CARDS[e.card].cat; const glow = Art.CAT[cat].glow;
    requestAnimationFrame(() => { d.style.transform = 'scale(1)'; d.style.opacity = '1'; d.style.filter = `drop-shadow(0 0 18px ${glow})`; });
    this.particles(pos.x, pos.y - 100, glow, cat);
    setTimeout(() => { d.style.transform = 'scale(.6) translateY(60px)'; d.style.opacity = '0'; }, 1500); setTimeout(() => d.remove(), 2200);
    if (e.p !== this.me) this.toast(v.players[e.p].name + ': ' + R.CARDS[e.card].name);
  };
  // Kendi Ödül/Ceza kartın: sen "Tamam" diyene kadar ekranda kalır, okunabilir
  GameUI.prototype.reveal = function (key, title, why, kind, delay) {
    const c = R.CARDS[key]; const back = Art.BACKS[c.deck];
    this.revealQ = (this.revealQ || Promise.resolve()).then(() => new Promise(r => setTimeout(r, delay || 0))).then(() => new Promise(res => {
      const d = el('div', 'reveal stay ' + (kind || '')); d.innerHTML = `<div class="rv-title">${esc(title)}</div><div class="rv"><div class="card-face img"><img src="${back}" alt=""></div></div><div class="rv-info"><b>${esc(c.name)}</b><p>${esc(c.text)}</p>${why ? `<p class="rv-why">${esc(why)}</p>` : ''}<button class="plaque sm rv-ok"><span>Tamam</span></button></div>`;
      document.body.appendChild(d); const rv = d.querySelector('.rv'); SND.play('cardFlip');
      rv.animate([{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' });
      setTimeout(() => {
        const half = rv.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: 260, easing: 'ease-in', fill: 'forwards' });
        half.onfinish = () => { rv.innerHTML = Art.cardFace(key); half.cancel(); rv.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 300, easing: 'ease-out', fill: 'forwards' });
          const r = rv.getBoundingClientRect(); this.particles(r.left + r.width / 2, r.top + r.height / 2, (Art.CAT[c.cat] || Art.CAT.ozel).glow, c.cat); };
      }, 550);
      const close = () => { if (d.classList.contains('out')) return; d.classList.add('out'); setTimeout(() => { d.remove(); res(); }, 400); };
      d.querySelector('.rv-ok').onclick = close; d.onclick = ev => { if (ev.target === d) close(); };
    }));
  };
  GameUI.prototype.particles = function (x, y, color, cat) {
    const n = 26; for (let i = 0; i < n; i++) {
      const p = el('div', 'particle'); const sz = 4 + Math.random() * 7; p.style.width = sz + 'px'; p.style.height = (cat === 'denizcilik' ? sz * 1.6 : sz) + 'px';
      p.style.background = cat === 'insaat' && i % 2 ? '#8a6a44' : color; p.style.left = x + 'px'; p.style.top = y + 'px'; p.style.boxShadow = `0 0 8px ${color}`;
      if (cat === 'saldiri' && i % 3 === 0) { p.style.background = 'rgba(80,70,60,.7)'; p.style.boxShadow = 'none'; p.style.width = p.style.height = (12 + Math.random() * 14) + 'px'; }
      document.body.appendChild(p);
      const a = Math.random() * Math.PI * 2, r = 50 + Math.random() * 120, dx = Math.cos(a) * r, dy = Math.sin(a) * r - 40;
      p.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${dx}px,${dy + (cat === 'denizcilik' ? 80 : 0)}px) scale(.3)`, opacity: 0 }], { duration: 900 + Math.random() * 700, easing: 'cubic-bezier(.2,.8,.3,1)' }).onfinish = () => p.remove();
    }
  };

  // ------------------------------------------------------------------ gönderim
  GameUI.prototype.send = function (action) {
    if (this.busy) return Promise.resolve({ ok: false, error: 'Bekleniyor…' });
    if (this.tutorial && this.tutorial.block && this.tutorial.block(action)) return Promise.resolve({ ok: false });
    this.busy = true;
    return this.ctrl.send(action).then(r => { this.busy = false; if (!r.ok && r.error) this.toast(r.error, 'err'); if (r.ok && this.tutorial) this.tutorial.onAction(action); return r; });
  };

  // ------------------------------------------------------------------ harita etkileşimi (kaydırma, yakınlaştırma, dokunma)
  GameUI.prototype.bindCanvas = function () {
    const cv = $('#board'), pts = new Map(); let pinch = null, moved = false, start = null, vel = { x: 0, y: 0, t: 0 };
    cv.addEventListener('pointerdown', e => {
      cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 1) { moved = false; start = { x: e.clientX, y: e.clientY, touch: e.pointerType !== 'mouse' }; vel = { x: 0, y: 0, t: performance.now() }; cancelAnimationFrame(this._glide); }
      if (pts.size === 2) { const [a, b] = Array.from(pts.values()); pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) }; moved = true; }
    });
    cv.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId) || this.dragging) return; const prev = pts.get(e.pointerId); const cur = { x: e.clientX, y: e.clientY }; pts.set(e.pointerId, cur);
      if (pts.size === 2 && pinch) { const [a, b] = Array.from(pts.values()); const d = Math.hypot(a.x - b.x, a.y - b.y); const r = cv.getBoundingClientRect(); this.board.zoomAt(d / pinch.d, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top); pinch.d = d; return; }
      if (pts.size === 1) { if (!moved && Math.hypot(cur.x - start.x, cur.y - start.y) > (start.touch ? 14 : 7)) moved = true; if (moved) { const now = performance.now(), dt = Math.max(1, now - vel.t); vel = { x: (cur.x - prev.x) / dt, y: (cur.y - prev.y) / dt, t: now }; this.board.pan(cur.x - prev.x, cur.y - prev.y); this.closeRadial(); } }
    });
    const up = e => { if (!pts.has(e.pointerId)) return; pts.delete(e.pointerId); if (pts.size < 2) pinch = null;
      if (pts.size === 0 && !moved) { const r = cv.getBoundingClientRect(); this.tap(e.clientX - r.left, e.clientY - r.top, e.clientX, e.clientY); }
      // Parmağı kaldırınca harita hafifçe kaymaya devam eder
      else if (pts.size === 0 && moved && !pinch && performance.now() - vel.t < 80 && Math.hypot(vel.x, vel.y) > 0.25) { let vx = vel.x * 16, vy = vel.y * 16; const step = () => { vx *= 0.9; vy *= 0.9; if (Math.hypot(vx, vy) < 0.4) return; this.board.pan(vx, vy); this._glide = requestAnimationFrame(step); }; this._glide = requestAnimationFrame(step); } };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', e => { pts.delete(e.pointerId); pinch = null; });
    cv.addEventListener('wheel', e => { e.preventDefault(); const r = cv.getBoundingClientRect(); this.board.zoomAt(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    const mm = $('#minimap');
    mm.addEventListener('pointerdown', e => { const r = mm.getBoundingClientRect(); const w = this.board.minimapToWorld(mm, e.clientX - r.left, e.clientY - r.top);
      let best = null, bd = 1e9; window.IssizBoard.ALL_ISL.forEach((isl, i) => { const c = window.IssizBoard.CENTERS[R.cellId(isl.c, isl.r)]; const d = Math.hypot(c.x - w.x, c.y - w.y); if (d < bd) { bd = d; best = i; } });
      if (bd < 200) this.board.focusIsland(best); else this.board.focus(w.x, w.y); });
    document.addEventListener('gesturestart', e => e.preventDefault());
  };
  GameUI.prototype.bindStatic = function () {
    $('#bell').onclick = () => this.endTurn();
    $('#btn-log').onclick = () => { const lp = $('#logpanel'); lp.classList.toggle('hidden'); if (!lp.classList.contains('hidden')) this.renderLog(); };
    $('#logpanel .close').onclick = () => $('#logpanel').classList.add('hidden');
    $('#btn-home').onclick = () => this.focusHome();
    const zc = f => { const n = this.board.inner(); this.board.zoomAt(f, n.l + n.w / 2, n.t + n.h / 2); };
    $('#btn-zin').onclick = () => zc(1.3); $('#btn-zout').onclick = () => zc(1 / 1.3);
    window.addEventListener('resize', () => { clearTimeout(this._insT); this._insT = setTimeout(() => this.updateInsets(), 150); });
    $('#btn-menu').onclick = () => this.app.gameMenu();
    $('#mode-cancel').onclick = () => { this.clearMode(); SND.play('click'); };
    $('#mode-ok').onclick = () => this.modeOk();
    window.addEventListener('keydown', e => { if (e.key === 'Escape') { this.clearMode(); this.closeRadial(); } });
  };
  GameUI.prototype.tap = function (sx, sy, cx, cy) {
    if (!this.view) return; this.closeInfo();
    const ship = this.board.shipAtScreen(sx, sy); let cell = this.board.cellAt(sx, sy);
    // Parmak ışıklı alanın biraz dışına denk geldiyse en yakın ışıklı alanı seç
    if (this.mode && this.mode.hl && !ship && !this.mode.hl[cell]) { let best = null, bd = 34; Object.keys(this.mode.hl).forEach(c => { if (!this.mode.hl[c]) return; const q = this.board.cellScreen(+c); const d = Math.hypot(q.x - sx, q.y - sy); if (d < bd) { bd = d; best = +c; } }); if (best != null) cell = best; }
    // Kart hazırdayken kendi gemine dokunduysan ve gemi kartın hedefi değilse: kart bırakılır, gemi komutu açılır
    if (this.mode && this.mode.kind === 'aim' && ship && ship.owner === this.me && !(this.mode.hs && this.mode.hs[ship.id])) { this.clearMode(); this.toast('Kart eline geri kondu; gemi seçildi.'); }
    else if (this.mode && this.mode.kind === 'ship' && ship && ship.owner === this.me && ship.id !== this.mode.ship) { this.clearMode(); }
    if (this.mode && this.mode.tap) { this.mode.tap(cell, ship); return; }
    if (!$('#radial').classList.contains('hidden')) { this.closeRadial(); return; }
    if (ship) { if (ship.owner === this.me && this.myTurn()) this.shipCommand(ship, cx, cy); else this.shipMenu(ship, cx, cy); return; }
    { const stc = R.structAt(this.view, cell); if (stc && stc.type === 'liman' && this.view.ships.some(x => x.blockading === stc.id)) { if (stc.owner === this.me) return this.blockInfo('port'); return this.toast('Bu iskele abluka altında: sahibi buradan gemi üretemez ve denize açamaz. Abluka yapan gemi batarsa ya da ayrılırsa kalkar.'); } }
    if (cell >= 0) { const st = R.structAt(this.view, cell); if (st) { if (st.type === 'liman' && st.owner === this.me && this.myTurn()) { const waiting = this.view.ships.filter(s => s.inPort === st.id); if (waiting.length) { this.shipCommand(waiting[0], cx, cy); return; } } this.structInfo(st, cx, cy); } }
  };

  // ------------------------------------------------------------------ halka menü ve bilgi kutuları
  GameUI.prototype.closeRadial = function () { $('#radial').classList.add('hidden'); if (this.board) this.board.selShip = null; };
  GameUI.prototype.closeInfo = function () { $('#infobox').classList.add('hidden'); };
  GameUI.prototype.shipMenu = function (sh, cx, cy) {
    const v = this.view, mine = sh.owner === this.me, p = v.players[this.me];
    this.board.selShip = sh.id;
    const rad = $('#radial'); rad.innerHTML = ''; rad.classList.remove('hidden');
    const W = window.innerWidth, H = window.innerHeight; cx = Math.max(90, Math.min(W - 90, cx)); cy = Math.max(120, Math.min(H - 200, cy));
    rad.style.left = cx + 'px'; rad.style.top = cy + 'px';
    const owner = v.players[sh.owner]; const guarded = (sh.shield ? ' · Filo Koruması' : '') + (sh.frozen ? ' · Ablukada' : '') + (sh.slow ? ' · Yavaş' : '');
    rad.appendChild(el('div', 'rinfo', `${esc(owner.name)} · Dayanıklılık ${sh.hp}/${R.SHIP_HP}${guarded}${sh.mustRetreat && sh.blockading == null ? ' · Geri çekilmeli!' : ''}${sh.blockading != null ? ' · Abluka' : ''}${sh.cell == null ? ' · Limanda' : ''}`));
    const items = [];
    if (mine && this.myTurn()) {
      if (sh.cell == null) {
        const port = v.structures.find(s => s.id === sh.inPort);
        const why = !this.baseFree() ? 'Temel hamle yok' : R.shipMoveBlock(v, sh) ? 'Engelli' : !R.portUsable(v, port) ? 'İskele kapalı' : !R.launchCells(v, sh).length ? 'Çıkış dolu' : null;
        items.push({ ic: '⛵', t: 'Denize Aç', dis: why, fn: () => this.modeLaunch(sh) });
      } else {
        const rng = R.moveRange(v, sh, R.MOVE_RANGE); const reach = R.reachable(v, sh, rng); const blk = R.shipMoveBlock(v, sh);
        items.push({ ic: '➤', t: 'Hareket', dis: !this.baseFree() ? 'Temel hamle yok' : blk ? (sh.frozen ? 'Ablukada' : 'Fırtına') : !Object.keys(reach).length ? 'Yol kapalı' : null, fn: () => this.modeMove(sh, rng) });
        const tg = v.ships.filter(o => o.owner !== this.me && o.cell != null && R.neighbors(sh.cell).includes(o.cell));
        items.push({ ic: '💥', t: 'Saldırı', dis: p.stage < 3 ? '3. aşama' : !this.baseFree() ? 'Temel hamle yok' : !tg.length ? 'Komşu hedef yok' : null, fn: () => this.modeAttack(sh, tg) });
        const ports = R.blockadeTargets(v, sh);
        items.push({ ic: '⛓', t: 'Abluka', dis: p.stage < 3 ? '3. aşama' : !this.baseFree() ? 'Temel hamle yok' : !ports.length ? 'Liman yanı değil' : null, fn: () => this.send({ type: 'blockade', ship: sh.id, port: ports[0].id }).then(r => r.ok && this.closeRadial()) });
      }
    }
    items.push({ ic: 'ℹ', t: 'Bilgi', fn: () => { this.closeRadial(); this.shipInfo(sh, cx, cy); } });
    items.push({ ic: '✕', t: 'İptal', fn: () => this.closeRadial() });
    const n = items.length, R0 = 74;
    items.forEach((it, i) => {
      const a = -Math.PI / 2 + (i - (n - 1) / 2) * (Math.PI / 4.2); const b = el('button', '', `<b>${it.ic}</b>${it.t}`);
      b.style.left = Math.cos(a) * R0 + 'px'; b.style.top = Math.sin(a) * R0 + 'px'; b.style.animationDelay = i * 30 + 'ms';
      if (it.dis) { b.disabled = true; b.title = it.dis; b.innerHTML = `<b>${it.ic}</b>${it.t}<br><small style="font-size:8px">${it.dis}</small>`; }
      b.onclick = ev => { ev.stopPropagation(); SND.play('click'); it.fn(); }; rad.appendChild(b);
    });
  };
  GameUI.prototype.info = function (html, cx, cy) {
    const b = $('#infobox'); b.innerHTML = '<button class="close">×</button>' + html; b.classList.remove('hidden');
    const W = window.innerWidth, H = window.innerHeight; b.style.left = Math.min(W - 290, Math.max(8, cx + 14)) + 'px'; b.style.top = Math.min(H - 220, Math.max(60, cy - 40)) + 'px';
    b.querySelector('.close').onclick = () => this.closeInfo();
  };
  GameUI.prototype.shipInfo = function (sh, cx, cy) {
    const v = this.view, o = v.players[sh.owner];
    this.info(`<h4>${esc(o.name)} kaptanın gemisi</h4>Can: <b>${sh.hp}/${R.SHIP_HP}</b> — ${sh.hp <= 1 ? '<b style="color:#9b2a1f">bir isabet daha alırsa batar!</b>' : sh.hp + ' isabette batar.'}${sh.mustRetreat && sh.blockading == null ? '<br><b style="color:#9b2a1f">⟲ Rakip kıyısında:</b> sahibinin sonraki turunda geri çekilmezse kaybedilir.' : ''}${sh.frozen ? '<br>⛓ Kilitli: bu tur hareket edemez.' : ''}${sh.blockading != null ? '<br>⛓ Abluka yapıyor: ' + (sh.blockadeLeft || R.BLOCKADE_TURNS) + ' tur kaldı. Süre bitince gemi sonraki turunda kıyıdan ayrılmazsa batar.' : ''}<br>${sh.cell == null ? 'Limanda bekliyor.' : 'Denizde.'}${sh.shield ? '<br>Filo Koruması: bir sonraki deniz saldırısına karşı korunuyor.' : ''}${sh.safe ? '<br>Güvenli Geçiş: engelleme kartlarından korunuyor.' : ''}${sh.frozen ? '<br><b>Deniz Ablukası:</b> sonraki deniz hamlesini yapamaz.' : ''}${sh.slow ? '<br><b>Gemi Engeli:</b> sonraki hareketinde en fazla 1 birim.' : ''}${sh.blockading != null ? '<br>Bir limanı abluka altında tutuyor.' : ''}${sh.mustRetreat && sh.blockading == null ? '<br><b>Rakip kıyısında:</b> sahibi bir sonraki turunda geri çekmezse gemi kaybedilir (−5).' : ''}`, cx, cy);
  };
  GameUI.prototype.structInfo = function (st, cx, cy) {
    const v = this.view, o = v.players[st.owner], nm = { ev: 'Ev', yol: 'Yol', liman: 'Liman', tersane: 'Tersane' }[st.type];
    let h = `<h4>${nm} · ${esc(o.name)}</h4>Puan değeri: +${R.POINTS[st.type]}${st.damaged ? '<br><b style="color:#9b2a1f">Hasarlı:</b> puanı ve görev sayımı askıda. <b>Acil Onarım</b> kartıyla onar; ' + (st.repairLeft || R.REPAIR_TURNS) + ' tur içinde onarılmazsa yıkılır.' : ''}${st.pending ? '<br><b>İnşaat Sabotajı:</b> puanı sahibinin sonraki turunda aktif olur.' : ''}${st.shield ? '<br>Kıyı Savunması: bir sonraki sabotaja karşı korunuyor.' : ''}`;
    if (st.type === 'liman') {
      const waiting = v.ships.filter(s => s.inPort === st.id).length, yard = R.playerStructs(v, st.owner, 'tersane', true).length;
      const bl = R.portBlockaded(v, st);
      h += `<br>İskelede bekleyen gemi: <b>${waiting}</b><br>Üretim: ${yard ? 'hasarsız tersane var' : 'tersane gerekli'}${bl ? '<br><b style="color:#9b2a1f">Abluka altında:</b> üretim ve denize açılma yapılamaz.' : '<br>Abluka yok.'}`;
    }
    this.info(h, cx, cy);
  };

  // ------------------------------------------------------------------ kipler (çok adımlı işlemler)
  GameUI.prototype.setMode = function (m) {
    this.mode = m; this.closeRadial(); $('#modebar').classList.remove('hidden'); document.body.classList.toggle('aiming', !!m); $('#mode-text').textContent = m.text; $('#mode-ok').classList.toggle('hidden', !m.ok); $('#mode-ok').textContent = m.okText || 'Tamam';
    this.board.hl = m.hl || {}; this.board.highlightShip = m.hs || null; this.board.pending = m.placed ? m.placed.map(b => ({ type: b.type, cell: b.cell, color: this.myColor() })) : [];
    this.renderInventory(); this.renderHand();
  };
  GameUI.prototype.clearMode = function () {
    this.mode = null; $('#modebar').classList.add('hidden'); document.body.classList.remove('aiming'); if (this.board) { this.board.hl = {}; this.board.highlightShip = null; this.board.pending = []; this.board.ghost = null; this.board.selShip = null; }
    if (this.view) { this.renderInventory(); this.renderHand(); }
  };
  GameUI.prototype.modeOk = function () { if (this.mode && this.mode.okFn) this.mode.okFn(); };
  GameUI.prototype.myColor = function () { return R.FACTIONS[this.view.players[this.me].faction].color; };
  GameUI.prototype.modeMove = function (sh, range, card, token) {
    const reach = R.reachable(this.view, sh, range); const hl = {}; Object.keys(reach).forEach(c => hl[c] = 'move');
    this.setMode({ kind: 'move', text: (card ? R.CARDS[card].name + ': ' : token ? 'Filo Desteği: ' : '') + 'geminin gideceği yeri seç (en fazla ' + range + ' deniz birimi).', hl, card,
      tap: (cell) => { if (cell < 0 || hl[cell] == null) { this.toast('Gemi oraya ulaşamaz.', 'err'); return; }
        const a = card ? { type: 'card', card, params: { ship: sh.id, cell } } : token ? { type: 'token', token: token.id, params: { ship: sh.id, cell } } : { type: 'move', ship: sh.id, cell };
        this.send(a).then(r => { if (r.ok) this.clearMode(); }); } });
    this.board.selShip = sh.id;
  };
  GameUI.prototype.modeTwoLeg = function (sh, card) {
    const v = this.view; const first = R.reachable(v, sh, R.moveRange(v, sh, R.MOVE_RANGE)); const hl = {}; Object.keys(first).forEach(c => hl[c] = 'move'); let leg1 = null;
    const m = { kind: 'two', card, ok: true, text: 'Ek Manevra: ilk hareketin hedefini seç.', hl,
      tap: cell => { if (hl[cell] == null) return this.toast('Işıklı alanlardan birini seç.', 'err');
        if (leg1 == null) { leg1 = cell; const sim = R.clone(v); const ss = sim.ships.find(x => x.id === sh.id); ss.cell = cell; ss.slow = 0; const r2 = R.reachable(sim, ss, R.MOVE_RANGE); m.hl = {}; Object.keys(r2).forEach(c => m.hl[c] = 'move'); hl2 = m.hl; m.text = 'Ek Manevra: ikinci hareketin hedefini seç (ya da “Tamam”).'; this.board.pending = []; this.setMode(m); return; }
        this.send({ type: 'card', card, params: { ship: sh.id, cells: [leg1, cell] } }).then(r => r.ok && this.clearMode()); },
      okFn: () => { if (leg1 == null) return this.toast('Önce ilk hedefi seç.', 'err'); this.send({ type: 'card', card, params: { ship: sh.id, cells: [leg1] } }).then(r => r.ok && this.clearMode()); } };
    let hl2 = null; m.tap = ((orig) => cell => { if (leg1 != null && (!m.hl || m.hl[cell] == null)) return this.toast('Işıklı alanlardan birini seç.', 'err'); orig(cell); })(m.tap);
    this.setMode(m); this.board.selShip = sh.id;
  };
  GameUI.prototype.modeRota = function (sh, card) {
    const v = this.view; const r = R.reachable(v, sh, R.moveRange(v, sh, R.MOVE_RANGE)); let dest = null;
    const m = { kind: 'rota', card, text: 'Rota Değişikliği: önce hedefi seç.', hl: {} }; Object.keys(r).forEach(c => m.hl[c] = 'move');
    m.tap = cell => {
      if (dest == null) { if (m.hl[cell] == null) return this.toast('Işıklı alanlardan birini seç.', 'err'); dest = cell; m.hl = {}; R.neighbors(cell).filter(n => R.isSea(n) && (!R.shipAt(v, n) || R.shipAt(v, n).id === sh.id)).forEach(n => m.hl[n] = 'move'); m.text = 'Rota Değişikliği: 1 deniz birimi daha, farklı bir yöne.'; this.setMode(m); return; }
      if (m.hl[cell] == null) return this.toast('Hedefin yanındaki bir alanı seç.', 'err');
      this.send({ type: 'card', card, params: { ship: sh.id, cell: dest, extra: cell } }).then(rr => { if (rr.ok) this.clearMode(); else { dest = null; m.hl = {}; Object.keys(r).forEach(c => m.hl[c] = 'move'); m.text = 'Rota Değişikliği: önce hedefi seç.'; this.setMode(m); } });
    };
    this.setMode(m); this.board.selShip = sh.id;
  };
  // Gemiye tek dokunuş: gidebileceği yerler mavi, saldırabileceği hedefler kırmızı ışıklanır; dokunduğun yere göre işlem yapılır
  // Gemiyi rakip kıyısından en güvenli (kendi adana en yakın) alana geri çek
  GameUI.prototype.retreatCell = function (sh) {
    const v = this.view, home = R.MAP.zone[v.players[this.me].island] || [];
    const cells = Object.keys(R.reachable(v, sh, R.moveRange(v, sh, R.MOVE_RANGE))).map(Number).filter(c => R.rivalZoneOwner(v, c, this.me) < 0);
    if (!cells.length) return null; const d = c => home.length ? Math.min(...home.map(h => R.hexDist(h, c))) : 0; return cells.sort((a, b) => d(a) - d(b))[0];
  };
  GameUI.prototype.retreatShip = function (sh) {
    if (!this.baseFree()) return this.toast('Bu tur ana hamleni kullandın; gemiyi geri çekmek de ana hamle ister.', 'err');
    const c = this.retreatCell(sh); if (c == null) return this.toast('Gemin şu an kıyıdan çıkabileceği bir alana ulaşamıyor (yol kapalı ya da gemi kilitli).', 'err');
    this.clearMode(); this.send({ type: 'move', ship: sh.id, cell: c }).then(r => { if (r.ok) this.toast('⟲ Gemin rakip kıyısından geri çekildi; artık güvende.'); });
  };
  GameUI.prototype.shipCommand = function (sh, cx, cy) {
    const v = this.view, p = v.players[this.me];
    if (p.stage < 3) { this.toast('Gemiler 3. aşamada denize açılır ve hareket eder. Şimdilik iskelende bekliyor.', 'err'); return this.shipInfo(sh, cx, cy); }
    if (sh.cell == null) {
      const port = v.structures.find(s => s.id === sh.inPort);
      const why = !this.baseFree() ? 'Bu tur ana hamleni kullandın. Gemiyi bir sonraki turunda denize açabilirsin.' : R.shipMoveBlock(v, sh) ? 'Gemin bu tur hareket edemez (Fırtına ya da abluka).' : !R.portUsable(v, port) ? 'İskele hasarlı ya da abluka altında: gemi denize açılamaz.' : !R.launchCells(v, sh).length ? 'İskelenin önündeki deniz dolu.' : null;
      if (why) { this.toast(why, 'err'); return this.shipInfo(sh, cx, cy); }
      return this.modeLaunch(sh);
    }
    if (!this.baseFree()) { this.toast('Bu tur ana hamleni kullandın. Gemini bir sonraki turunda yönetebilirsin.', 'err'); return this.shipInfo(sh, cx, cy); }
    const hl = {}, hs = {}; const act = {};
    const blk = R.shipMoveBlock(v, sh);
    if (!blk) Object.keys(R.reachable(v, sh, R.moveRange(v, sh, R.MOVE_RANGE))).forEach(c => { hl[c] = 'move'; act[c] = { type: 'move', ship: sh.id, cell: +c }; });
    if (p.stage >= 3) {
      v.ships.filter(o => o.owner !== this.me && o.cell != null && R.neighbors(sh.cell).includes(o.cell)).forEach(o => hs[o.id] = 'target');
      R.bombardTargets(v, sh).forEach(st => { hl[st.cell] = 'target'; act[st.cell] = { type: 'bombard', ship: sh.id, struct: st.id }; });
      R.blockadeTargets(v, sh).forEach(pt => { hl[pt.cell] = 'target'; const b = { type: 'blockade', ship: sh.id, port: pt.id }; act[pt.cell] = act[pt.cell] ? { both: [act[pt.cell], b] } : b; });
    }
    const atk = Object.keys(hs).length + Object.values(act).filter(a => a.type !== 'move').length;
    if (!Object.keys(hl).length && !atk) { this.toast(blk ? 'Gemin bu tur hareket edemez.' : 'Gemin şu an hiçbir yere gidemiyor.', 'err'); return this.shipInfo(sh, cx, cy); }
    const text = (blk ? 'Gemi hareket edemez. ' : 'Mavi: git (en fazla ' + R.moveRange(v, sh, R.MOVE_RANGE) + ' birim). ') + (p.stage >= 3 ? (atk ? 'Kırmızı: saldır.' : 'Rakip gemiye ya da kıyıdaki yapıya yanaşınca saldırabilirsin.') : 'Saldırı 3. aşamada açılır.');
    const done = r => { if (r.ok) this.clearMode(); };
    const risky = sh.mustRetreat && sh.blockading == null && R.rivalZoneOwner(v, sh.cell, this.me) >= 0 && this.retreatCell(sh) != null;
    this.setMode({ kind: 'ship', ship: sh.id, text: (risky ? '⟲ Gemin rakip kıyısında. ' : '') + text, hl, hs, ok: risky, okText: '⟲ Geri çek', okFn: () => this.retreatShip(sh), tap: (cell, ship) => {
      if (ship && hs[ship.id]) return this.send({ type: 'attack', ship: sh.id, target: ship.id }).then(done);
      if (ship && ship.id === sh.id) { this.clearMode(); return this.shipInfo(sh, cx, cy); }
      const a = act[cell]; if (!a) return this.toast('Mavi ya da kırmızı ışıklı bir alana dokun. Vazgeçmek için “İptal”.', 'err');
      if (a.both) { const st = R.structAt(v, cell); this.app.modal('İskeleye ne yapılsın?', `<p class="note">Gemin ${esc(v.players[st.owner].name)} kaptanın iskelesinin yanında.</p><div class="row" style="justify-content:center"><button class="plaque sm" id="sc-bomb"><span>💥 Saldır</span></button><button class="plaque sm" id="sc-blk"><span>⛓ Abluka</span></button></div><p class="note"><b>Saldır:</b> savunulmazsa iskele hasar alır, +${R.POINTS.sabotaj} puan. <b>Abluka:</b> gemin orada kaldıkça rakip o iskeleden gemi çıkaramaz.</p>`);
        $('#sc-bomb').onclick = () => { this.app.closeModal(); this.send(a.both.find(x => x.type === 'bombard')).then(done); };
        $('#sc-blk').onclick = () => { this.app.closeModal(); this.send(a.both.find(x => x.type === 'blockade')).then(done); }; return; }
      this.send(a).then(done);
    } });
    this.board.selShip = sh.id; this.updateInsets(); this.board.fitCells([sh.cell].concat(Object.keys(hl).map(Number)));
  };
  GameUI.prototype.modeLaunch = function (sh) {
    const cells = R.launchCells(this.view, sh); const hl = {}; cells.forEach(c => hl[c] = 'move');
    this.setMode({ kind: 'launch', text: 'Geminin açılacağı deniz alanını seç.', hl, tap: cell => { if (!hl[cell]) return this.toast('Limanın yanındaki boş deniz alanlarından birini seç.', 'err'); this.send({ type: 'launch', ship: sh.id, cell }).then(r => r.ok && this.clearMode()); } });
  };
  GameUI.prototype.modeAttack = function (sh, targets) {
    const hs = {}; targets.forEach(t => hs[t.id] = 'target');
    this.setMode({ kind: 'attack', text: 'Saldırılacak rakip gemiyi seç.', hs, tap: (cell, ship) => { if (!ship || !hs[ship.id]) return this.toast('Komşu altıgendeki bir rakip gemi seç.', 'err'); this.send({ type: 'attack', ship: sh.id, target: ship.id }).then(r => r.ok && this.clearMode()); } });
    this.board.selShip = sh.id;
  };
  GameUI.prototype.modeSeaCell = function (label, cells, onPick) {
    const hl = {}; cells.forEach(c => hl[c] = 'move');
    this.setMode({ kind: 'sea', text: label, hl, card: this.pendingCard, tap: cell => { if (!hl[cell]) return this.toast('Işıklı deniz alanlarından birini seç.', 'err'); onPick(cell); } });
  };
  GameUI.prototype.modePlace = function (src, key, slots) {
    const p = this.view.players[this.me];
    const allowed = Array.from(new Set(slots.flatMap(s => s.split('|'))));
    const token = src === 'token' ? key : null, card = src === 'card' ? key : null;
    const name = card ? R.CARDS[card].name : (R.CARDS[token.src] ? R.CARDS[token.src].name : 'Ödül');
    const m = { kind: 'place', src, slots, allowed, placed: [], card, hl: {}, text: `${name}: ${slots.length > 1 ? slots.length + ' yapıyı' : 'yapıyı'} minyatürü sürükleyerek yerleştir (0/${slots.length}).` };
    m.fits = (type) => { const rest = slots.slice(); m.placed.forEach(b => { const i = rest.findIndex(s => s.split('|').includes(b.type)); if (i >= 0) rest.splice(i, 1); }); return rest.some(s => s.split('|').includes(type)); };
    m.add = (type, cell) => {
      if (card === 's1_yol_genisletme' && m.placed.length === 1 && !R.neighbors(m.placed[0].cell).includes(cell)) return this.toast('İkinci yol ilkine bağlantılı (komşu) olmalı.', 'err');
      m.placed.push({ type, cell }); SND.play('build');
      if (m.placed.length === slots.length) {
        const b = m.placed.slice(); let a;
        if (token) a = { type: 'token', token: token.id, params: { kind: b[0].type, cell: b[0].cell } };
        else if (slots.length === 1) a = { type: 'card', card, params: { kind: b[0].type, cell: b[0].cell } };
        else a = { type: 'card', card, params: { builds: b } };
        this.send(a).then(r => { if (r.ok) this.clearMode(); else { m.placed = []; this.setMode(m); } });
      } else { m.text = `${name}: ${slots.length} yapıyı yerleştir (${m.placed.length}/${slots.length}) — ışıklı alana dokun ya da minyatürü sürükle.`; refresh(); this.setMode(m); }
    };
    // Dokunarak yerleştirme: ışıklı alana dokun, gerekiyorsa yapı türünü seç
    const typesAt = cell => allowed.filter(t => m.fits(t) && !R.canBuildAt(this.view, this.me, t, cell, m.placed) && !(card === 's1_yol_genisletme' && m.placed.length === 1 && !R.neighbors(m.placed[0].cell).includes(cell)));
    const refresh = () => { m.hl = {}; R.MAP.land[p.island].forEach(c => { if (typesAt(c).length) m.hl[c] = 'ok'; }); };
    m.tap = (cell) => {
      const ts = cell >= 0 ? typesAt(cell) : [];
      if (!ts.length) return this.toast('Işıklı alanlardan birine dokun.', 'err');
      if (ts.length === 1) return m.add(ts[0], cell);
      this.app.modal(name, `<p class="note" style="text-align:center">Bu alana hangi yapıyı kuralım?</p><div class="row" style="justify-content:center">${ts.map(t => `<button class="plaque sm" data-t="${t}"><span>${TYPE_NAME[t] === 'Liman' ? 'İskele' : TYPE_NAME[t]} (+${R.POINTS[t]})</span></button>`).join('')}</div>`);
      document.querySelectorAll('#modal-body [data-t]').forEach(b => b.onclick = () => { this.app.closeModal(); m.add(b.dataset.t, cell); });
    };
    m.text = `${name}: ${slots.length > 1 ? slots.length + ' yapı' : '1 yapı'} kur — ışıklı alana dokun (0/${slots.length}).`;
    refresh(); this.setMode(m);
  };
  GameUI.prototype.modeMulti = function (card, max) {
    const v = this.view; const ships = R.playerShips(v, this.me).filter(s => s.cell != null);
    const m = { kind: 'multi', card, moves: [], sel: null, ok: true, text: R.CARDS[card].name + ': bir gemi seç, sonra hedefini seç (en fazla ' + max + ' gemi). Bitince “Tamam”.', hs: {} };
    ships.forEach(s => m.hs[s.id] = 'move'); const sim = R.clone(v);
    m.tap = (cell, ship) => {
      if (ship && ship.owner === this.me && ship.cell != null && !m.moves.some(x => x.ship === ship.id) && m.moves.length < max) { m.sel = ship.id; const ss = sim.ships.find(x => x.id === ship.id); const reach = R.reachable(sim, ss, R.moveRange(sim, ss, R.MOVE_RANGE)); m.hl = {}; Object.keys(reach).forEach(c => m.hl[c] = 'move'); this.board.selShip = ship.id; this.setMode(m); return; }
      if (m.sel != null && m.hl && m.hl[cell]) { m.moves.push({ ship: m.sel, cell }); sim.ships.find(x => x.id === m.sel).cell = cell; delete m.hs[m.sel]; m.sel = null; m.hl = {}; m.text = `${R.CARDS[card].name}: ${m.moves.length}/${max} gemi hazır.` + (m.moves.length < max ? ' Başka gemi seç ya da “Tamam”.' : ' “Tamam”a bas.'); this.setMode(m); }
    };
    m.okFn = () => { if (!m.moves.length) return this.toast('En az bir gemi hareketi seç.', 'err'); this.send({ type: 'card', card, params: { moves: m.moves } }).then(r => r.ok && this.clearMode()); };
    this.setMode(m);
  };
  GameUI.prototype.miniDown = function (e, type, node) {
    e.preventDefault(); const why = this.lockReason(type);
    if (why) { node.classList.add('show-why'); setTimeout(() => node.classList.remove('show-why'), 1600); this.toast(why, 'err'); return; }
    if (this.dragging) return;
    const v = this.view, placing = this.mode && this.mode.kind === 'place';
    if (placing && !this.mode.fits(type)) { this.toast('Bu yuva için ' + TYPE_NAME[type] + ' kullanılamaz.', 'err'); return; }
    if (this.mode && !placing) this.clearMode();
    let valid = {};
    if (type === 'gemi') { R.MAP.land[v.players[this.me].island].forEach(c => valid[c] = 'ok'); }
    else R.buildableCells(v, this.me, type, placing ? this.mode.placed : null).forEach(c => valid[c] = 'ok');
    this.board.hl = Object.assign({}, valid);
    const g = el('div', 'drag-mini', `<img src="${MINI[type]}" alt="">`); $('#drag-layer').appendChild(g);
    const startRect = node.getBoundingClientRect();
    const move = (x, y) => { g.style.left = x + 'px'; g.style.top = y + 'px'; const r = $('#board').getBoundingClientRect(); const cell = this.board.cellAt(x - r.left, y - r.top);
      const ok = cell >= 0 && valid[cell] != null; g.style.transform = `scale(${ok ? 1.12 : 1}) rotate(${ok ? 0 : -6}deg)`;
      this.board.ghost = cell >= 0 && R.MAP.terrain[cell] === v.players[this.me].island ? { type, cell, valid: ok, color: this.myColor() } : null; return { cell, ok }; };
    let last = move(e.clientX, e.clientY); this.dragging = true; SND.play('click');
    const sx0 = e.clientX, sy0 = e.clientY; let far = false;
    const mv = ev => { if (Math.hypot(ev.clientX - sx0, ev.clientY - sy0) > 12) far = true; last = move(ev.clientX, ev.clientY); };
    const upFn = ev => {
      document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', upFn); document.removeEventListener('pointercancel', upFn);
      this.dragging = false; this.board.ghost = null; if (!placing) this.board.hl = {}; else this.board.hl = this.mode ? this.mode.hl : {};
      // Kısa dokunuş: sürüklemeden kurma — önce minyatüre, sonra adadaki parlayan alana dokun
      if (!far) { g.remove(); this.tapMini(type, valid, placing); return; }
      if (last.ok) {
        g.remove();
        if (placing) { this.mode.add(type, last.cell); return; }
        if (type === 'gemi') this.send({ type: 'produce' }); else this.send({ type: 'build', kind: type, cell: last.cell });
      } else {
        g.classList.add('returning'); g.style.left = (startRect.left + startRect.width / 2) + 'px'; g.style.top = (startRect.top + startRect.height / 2 + 20) + 'px'; g.style.opacity = '0.2'; setTimeout(() => g.remove(), 380);
        if (last.cell >= 0) this.toast(type === 'gemi' ? 'Gemiyi kendi adana bırak.' : (R.canBuildAt(v, this.me, type, last.cell, placing ? this.mode.placed : null) || 'Buraya yerleştirilemez.'), 'err');
      }
    };
    document.addEventListener('pointermove', mv); document.addEventListener('pointerup', upFn); document.addEventListener('pointercancel', upFn);
  };

  GameUI.prototype.tapMini = function (type, valid, placing) {
    if (placing) { this.toast('Adanda parlayan bir alana dokun.'); return; }
    if (type === 'gemi') { this.send({ type: 'produce' }); return; }
    const name = TYPE_NAME[type] === 'Liman' ? 'İskele' : TYPE_NAME[type];
    if (!Object.keys(valid).length) { this.toast(name + ' için adanda boş uygun alan yok.', 'err'); return; }
    this.setMode({ kind: 'build', text: name + ' kur: adanda parlayan bir alana dokun', hl: valid, tap: cell => {
      if (valid[cell] == null) { this.toast('Parlayan alanlardan birine dokun ya da “İptal”e bas.', 'err'); return; }
      this.clearMode(); this.send({ type: 'build', kind: type, cell });
    } });
    this.renderInventory(); setTimeout(() => this.focusHome(), 60);
  };
  // ------------------------------------------------------------------ kart: inceleme / sürükleme / hedef
  // ------------------------------------------------------------------ paneller ve kamera: ada panellerin altında kalmasın
  GameUI.prototype.updateInsets = function () {
    if (!this.board) return; const cv = $('#board').getBoundingClientRect(); const R_ = e => e && !e.classList.contains('hidden') && e.offsetParent !== null ? e.getBoundingClientRect() : null;
    const pl = R_($('#players')), tr = R_($('#tray')), adv = $('#advisor'), ab = adv && adv.classList.contains('open') ? R_(adv) : null;
    // alt sınır: raf, rafın üstüne taşan el kartları ve deste (kart seçiliyken 40px daha yükselir)
    let low = tr ? tr.top : cv.bottom; document.querySelectorAll('#hand .hand-card, #deck .dcard').forEach(e => { const r = e.getBoundingClientRect(); if (r.height) low = Math.min(low, r.top); });
    const mb = R_($('#modebar')); const topEdge = Math.max(pl ? pl.bottom : cv.top, mb ? mb.bottom : cv.top);
    const ins = { t: Math.max(0, topEdge - cv.top) + 6, b: Math.max(0, cv.bottom - low) + 10 + (this.mode && this.mode.card && innerHeight > 560 ? 40 : 0), l: 0, r: 0 };
    if (ab) { const wide = ab.width < cv.width * 0.5; if (wide) ins.l = ab.right - cv.left + 8; else ins.t = Math.max(ins.t, ab.bottom - cv.top + 6); }
    this.board.setInsets(ins);
  };
  GameUI.prototype.focusHome = function () { if (!this.view || !this.board) return; this.updateInsets(); this.board.fitIsland(this.view.players[this.me].island); };
  // ------------------------------------------------------------------ Kaptanın Danışmanı
  GameUI.prototype.renderAdvisor = function () {
    const box = $('#advisor'); if (!box) return;
    const v = this.view, A = window.IssizAdvisor;
    if (!v || !A || this.tutorial || v.winner != null || this.app.settings.advisor === false) { box.classList.add('hidden'); return; }
    const res = A.build(v, this.me); if (!res) { box.classList.add('hidden'); return; }
    box.classList.remove('hidden');
    const mine = v.turn.p === this.me;
    box.classList.toggle('mine', mine);
    if (!this._advBound) {
      this._advBound = true;
      $('#adv-head').onclick = () => { const open = !box.classList.contains('open'); box.classList.toggle('open', open); try { localStorage.setItem('issiz-danisman', open ? '1' : '0'); } catch (e) { } setTimeout(() => this.focusHome(), 30); };
    }
    // Tur başında: masaüstünde kullanıcı kapatmadıysa açık; dar ekranda kapalı başlar, düğme parlar
    const key = v.turn.n + ':' + v.turn.p;
    if (this._advTurn !== key) {
      this._advTurn = key;
      let pref = null; try { pref = localStorage.getItem('issiz-danisman'); } catch (e) { }
      const small = window.innerHeight < 560 || window.innerWidth < 760;
      box.classList.toggle('open', mine && pref === '1' && !small);
      if (mine) { box.classList.remove('pulse'); void box.offsetWidth; box.classList.add('pulse'); }
    }
    const sh = res.short.replace(/^\S+\s/, ''); $('#adv-short').textContent = sh; $('.adv-ic').textContent = mine ? '🧭' : '⏳'; $('#adv-head').title = sh + ' — dokunarak aç / kapat';
    const body = $('#adv-body'); if (body.dataset.k !== res.html) { const keepOpen = body.querySelector('details') && body.querySelector('details').open; body.innerHTML = res.html; body.dataset.k = res.html; if (keepOpen && body.querySelector('details')) body.querySelector('details').open = true; }
  };
  GameUI.prototype.cardUseReason = function (k) {
    const v = this.view, t = v.turn, p = v.players[this.me], c = R.CARDS[k];
    if (c.reactive) return c.name + ' bir tepki kartıdır: elden oynanmaz. Sana saldırıldığında kullanmak isteyip istemediğin sorulur.';
    if (v.reaction) return 'Savunma kararı bekleniyor.';
    if (!this.myTurn()) return 'Sıra sende değil.';
    if (c.free ? t.freeUsed : t.cardUsed) return c.free ? 'Bu tur zaten hamle harcamayan bir kart kullandın.' : 'Bu tur zaten bir strateji kartı kullandın. (Hızlı İnşaat gibi hamle harcamayan kartlar bu sınıra dahil değil.)';
    if (p.fx.cardBlocked) return 'Tedarik Kesintisi: bu tur gelişim kartı kullanamazsın.';
    if (t.drawnAfterBase && t.drawnKey === k) return 'Temel hamleden sonra çektiğin kartı aynı tur kullanamazsın.';
    if (!c.free && t.actions <= 0) return 'Bu tur temel hamleni yaptın.';
    if (c.deck > p.stage) return 'Bu kart henüz senin aşamanda kullanılamaz.';
    return null;
  };
  GameUI.prototype.cardDown = function (e, k, node) {
    e.preventDefault(); if (this.dragging || this.animating) return;
    const sx = e.clientX, sy = e.clientY; let drag = null;
    const mv = ev => {
      if (!drag && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 10) drag = this.startCardDrag(k, node, ev);
      if (drag) drag.move(ev.clientX, ev.clientY);
    };
    const up = ev => { document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up);
      if (drag) drag.drop(ev.clientX, ev.clientY); else if (innerHeight < 500 || innerWidth < 600 || ev.pointerType === 'touch') this.handSheet(k); else this.zoomCard(k); };
    document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
  };
  // Telefon: eldeki bütün kartlar büyük açılır, her birinin kendi “Kullan” düğmesi vardır (yanlış karta dokunma olmaz)
  GameUI.prototype.handSheet = function (focusKey) {
    const hand = this.view.players[this.me].hand.slice(); if (!hand.length) return;
    const items = hand.map(k => { const why = this.cardUseReason(k) || (this.hasTargets(k) ? null : R.CARDS[k].name + ': şu an uygun hedef yok.');
      return `<div class="hs-item${k === focusKey ? ' focus' : ''}" data-k="${k}"><div class="hs-card">${Art.cardFace(k)}</div>${why ? `<div class="hs-why">${esc(why)}</div>` : `<button class="plaque sm hs-use" data-k="${k}"><span>Kullan</span></button>`}</div>`; }).join('');
    this.app.modal('Elindeki kartlar', `<div class="hand-sheet">${items}</div><p class="note" style="text-align:center;margin:6px 0 0">Kullanmak istediğin kartın altındaki <b>Kullan</b>’a bas; sonra haritada parlayan yere dokun.</p>`);
    document.querySelectorAll('.hs-use').forEach(b => b.onclick = ev => { ev.stopPropagation(); this.app.closeModal(); this.aimCard(b.dataset.k); });
    document.querySelectorAll('.hs-item').forEach(it => it.onclick = () => { const b = it.querySelector('.hs-use'); if (b) { this.app.closeModal(); this.aimCard(it.dataset.k); } else { const w = it.querySelector('.hs-why'); this.toast(w ? w.textContent : 'Bu kart şu an kullanılamaz.', 'err'); } });
    const f = document.querySelector('.hs-item.focus'); if (f) f.scrollIntoView({ inline: 'center', block: 'nearest' });
  };
  GameUI.prototype.zoomCard = function (k) {
    const why = this.cardUseReason(k);
    this.app.modal(R.CARDS[k].name, `<div class="zoom-card">${Art.cardFace(k)}</div><p class="note" style="text-align:center">${why ? '⚠ ' + why : 'Kartı elinden yukarı çekip bırak ya da aşağıdaki düğmeye bas; sonra haritada ışıklanan yerlerden birine dokun.'}</p>${why ? '' : '<div class="row" style="justify-content:center"><button class="plaque main" id="zoom-use"><span>Kartı Kullan</span></button></div>'}`);
    const b = document.getElementById('zoom-use'); if (b) b.onclick = () => { this.app.closeModal(); this.aimCard(k); };
  };
  GameUI.prototype.cardTargets = function (k) {
    const v = this.view, me = this.me, p = v.players[me]; const cells = {}, ships = {};
    const own = R.MAP.land[p.island], rivals = v.players.filter(o => o.idx !== me);
    const mySea = R.playerShips(v, me).filter(s => s.cell != null);
    const rivalAt = cell => rivals.find(o => R.MAP.land[o.island].includes(cell));
    const markRivals = () => rivals.forEach(o => R.MAP.land[o.island].forEach(c => cells[c] = 'target'));
    let resolve = () => null;
    if (PLACE_CARDS[k]) { own.forEach(c => cells[c] = 'ok'); resolve = cell => cells[cell] ? { mode: () => this.modePlace('card', k, PLACE_CARDS[k]) } : null; }
    else if (k === 's1_insaat_destegi' || k === 's1_asama_odulu' || k === 's3_hizli_gemi_uretimi' || k === 's3_cifte_uretim' || k === 's3_deniz_kesfi') { own.forEach(c => cells[c] = 'ok'); resolve = cell => cells[cell] ? { params: {} } : null; }
    else if (k === 's1_yol_engeli') { markRivals(); resolve = cell => { const o = rivalAt(cell); return o ? { params: { target: o.idx } } : null; }; }
    else if (k === 's2_insaat_gecikmesi') { markRivals(); resolve = cell => { const o = rivalAt(cell); return o ? { mode: () => this.pickType(k, o) } : null; }; }
    else if (/acil_onarim/.test(k)) { R.playerStructs(v, me).filter(s => s.damaged).forEach(s => cells[s.cell] = 'ok'); resolve = cell => cells[cell] ? { params: { struct: R.structAt(v, cell).id } } : null; }
    else if (/yapi_sabotaji/.test(k)) { v.structures.filter(s => s.owner !== me && !s.damaged && (k !== 's1_yapi_sabotaji' || ['ev', 'yol'].includes(s.type))).forEach(s => cells[s.cell] = 'target'); resolve = cell => cells[cell] ? { params: { struct: R.structAt(v, cell).id } } : null; }
    else if (k === 's2_kiyi_savunmasi') { R.playerStructs(v, me).filter(s => s.type === 'liman' || s.type === 'tersane').forEach(s => cells[s.cell] = 'ok'); resolve = cell => cells[cell] ? { params: { struct: R.structAt(v, cell).id } } : null; }
    else if (k === 's2_gemi_uretim_destegi') { const pt = R.productionPort(v, me); if (pt) R.neighbors(pt.cell).filter(n => R.isSea(n) && !R.shipAt(v, n)).forEach(c => cells[c] = 'move'); resolve = cell => cells[cell] ? { params: { cell } } : null; }
    else if (k === 's3_hizli_seyir') { mySea.forEach(s => ships[s.id] = 'move'); resolve = (c, ship) => ship && ships[ship.id] ? { mode: () => this.modeMove(ship, R.moveRange(v, ship, R.MOVE_RANGE + 2), k) } : null; }
    else if (k === 's3_ek_manevra') { mySea.forEach(s => ships[s.id] = 'move'); resolve = (c, ship) => ship && ships[ship.id] ? { mode: () => this.modeTwoLeg(ship, k) } : null; }
    else if (k === 's3_rota_degisikligi') { mySea.forEach(s => ships[s.id] = 'move'); resolve = (c, ship) => ship && ships[ship.id] ? { mode: () => this.modeRota(ship, k) } : null; }
    else if (k === 's3_filo_hareketi') { mySea.forEach(s => ships[s.id] = 'move'); own.forEach(c => cells[c] = 'ok'); resolve = (c, ship) => (ship && ships[ship.id]) || cells[c] ? { mode: () => this.modeMulti(k, 2) } : null; }
    else if (k === 's3_guvenli_gecis' || k === 's3_filo_korumasi') { R.playerShips(v, me).forEach(s => ships[s.id] = 'move'); resolve = (c, ship) => ship && ships[ship.id] ? { params: { ship: ship.id } } : null; }
    else if (k === 's3_deniz_ablukasi' || k === 's3_gemi_engeli') { v.ships.filter(s => s.owner !== me && s.cell != null).forEach(s => ships[s.id] = 'target'); resolve = (c, ship) => ship && ships[ship.id] ? { params: { ship: ship.id } } : null; }
    else if (k === 's3_liman_baskini') { v.structures.filter(s => s.type === 'liman' && s.owner !== me && !s.damaged && mySea.some(sh => R.MAP.zone[v.players[s.owner].island].includes(sh.cell))).forEach(s => cells[s.cell] = 'target');
      resolve = cell => { if (!cells[cell]) return null; const pt = R.structAt(v, cell); const sh = mySea.find(x => R.MAP.zone[v.players[pt.owner].island].includes(x.cell)); return { params: { port: pt.id, ship: sh.id } }; }; }
    return { cells, ships, resolve };
  };
  GameUI.prototype.pickType = function (k, rival) {
    this.app.modal(R.CARDS[k].name, `<p class="note">${esc(rival.name)} kaptanın bir sonraki turda inşa edemeyeceği yapı türünü seç.</p><div class="row" style="justify-content:center">${['ev', 'yol', 'liman', 'tersane'].map(t => `<button class="plaque sm" data-t="${t}"><span>${TYPE_NAME[t] === 'Liman' ? 'İskele' : TYPE_NAME[t]}</span></button>`).join('')}</div>`);
    document.querySelectorAll('#modal-body [data-t]').forEach(b => b.onclick = () => { this.app.closeModal(); this.send({ type: 'card', card: k, params: { target: rival.idx, kind: b.dataset.t } }); });
  };
  GameUI.prototype.startCardDrag = function (k, node, ev) {
    this.closeRadial(); this.closeInfo(); if (this.mode) this.clearMode();
    const why = this.cardUseReason(k);
    if (R.CARDS[k].reactive) { this.toast(why, 'err'); return { move() { }, drop() { } }; }
    if (why) this.toast(why, 'err');
    const spec = why ? { cells: {}, ships: {}, resolve: () => null } : this.cardTargets(k);
    if (!why && !Object.keys(spec.cells).length && !Object.keys(spec.ships).length) this.toast(R.CARDS[k].name + ': şu an uygun hedef yok.', 'err');
    else if (!why && innerHeight > 560) this.toast('Kartı yukarıda bırak, sonra ışıklı alanlardan birine dokun.');
    this.board.hl = spec.cells; this.board.highlightShip = spec.ships;
    const r0 = node.getBoundingClientRect();
    const d = el('div', 'drag-card', Art.cardFace(k)); $('#drag-layer').appendChild(d);
    node.style.visibility = 'hidden'; this.hiddenCard = k; this.dragging = true; SND.play('cardSlide');
    let lx = ev.clientX, vx = 0;
    const self = this;
    function place(x, y) { vx = vx * 0.7 + (x - lx) * 0.3; lx = x; d.style.left = (x - r0.width / 2) + 'px'; d.style.top = (y - r0.height * 0.3) + 'px'; d.style.transform = `rotate(${Math.max(-18, Math.min(18, vx * 1.2))}deg) scale(1.08)`; d.style.filter = `drop-shadow(${8 + vx * 0.2}px 22px 14px rgba(0,0,0,.45))`; }
    place(ev.clientX, ev.clientY);
    return {
      move: (x, y) => place(x, y),
      drop: (x, y) => {
        self.dragging = false;
        const over = el => { const rr = el.getBoundingClientRect(); return x >= rr.left && x <= rr.right && y >= rr.top && y <= rr.bottom; };
        self.board.hl = {}; self.board.highlightShip = null;
        const back = () => { d.classList.add('returning'); d.style.left = r0.left + 'px'; d.style.top = r0.top + 'px'; d.style.transform = 'rotate(0)'; setTimeout(() => { d.remove(); self.hiddenCard = null; node.style.visibility = ''; self.renderHand(); }, 360); };
        back();
        // Kart rafın üstüne geri bırakıldıysa vazgeçilmiştir; yukarı çekildiyse kart hazırda tutulur ve hedef seçilir
        if (why || over($('#tray'))) return;
        setTimeout(() => self.aimCard(k), 200);
      }
    };
  };
  // Kart hazırda: kullanılabileceği alanlar ışıklanır, oyuncu dokunarak seçer
  GameUI.prototype.hasTargets = function (k) { try { const t = this.cardTargets(k); return Object.keys(t.cells).length > 0 || Object.keys(t.ships).length > 0; } catch (e) { return true; } };
  GameUI.prototype.aimCard = function (k) {
    const why = this.cardUseReason(k); if (why) { this.toast(why, 'err'); return; }
    const spec = this.cardTargets(k); const c = R.CARDS[k];
    if (!Object.keys(spec.cells).length && !Object.keys(spec.ships).length) { this.toast(c.name + ': şu an uygun hedef yok.', 'err'); return; }
    const own = R.MAP.land[this.view.players[this.me].island];
    const onlyMine = Object.keys(spec.cells).every(x => own.includes(+x)) && !Object.keys(spec.ships).some(id => { const sh = this.view.ships.find(q => q.id === +id); return sh && sh.owner !== this.me; });
    SND.play('cardSlide');
    const tcells = Object.keys(spec.cells).map(Number).concat(Object.keys(spec.ships).map(id => { const sh = this.view.ships.find(q => q.id === +id); return sh && sh.cell != null ? sh.cell : null; }).filter(c => c != null));
    const frame = () => { if (onlyMine) this.focusHome(); else { this.updateInsets(); this.board.fitCells(tcells); } };
    this.setMode({ kind: 'aim', card: k, text: c.name + ': ışıklı bir alana dokun', hl: spec.cells, hs: spec.ships,
      tap: (cell, ship) => {
        const res = spec.resolve(cell, ship); if (!res) { this.toast('Işıklı alanlardan birine dokun ya da “İptal”e bas.', 'err'); return; }
        this.clearMode();
        if (res.mode) { this.pendingCard = k; res.mode(); if (this.mode && this.mode.kind === 'place' && this.mode.tap && cell >= 0) this.mode.tap(cell); return; }
        const action = { type: 'card', card: k, params: res.params }; const err = R.test(this.view, this.me, action);
        if (err) { this.toast(err, 'err'); return; }
        this.send(action);
      } });
    setTimeout(frame, 320);
  };
  GameUI.prototype.useToken = function (tk) {
    if (!this.myTurn()) return this.toast('Ödül hakkını kendi turunda kullanabilirsin.', 'err');
    if (this.mode) this.clearMode(); const v = this.view, me = this.me;
    if (tk.kind === 'build') return this.modePlace('token', tk, [tk.types.join('|')]);
    if (tk.kind === 'produce') return this.send({ type: 'token', token: tk.id, params: {} });
    if (tk.kind === 'move') { const ships = R.playerShips(v, me).filter(s => s.cell != null); if (!ships.length) return this.toast('Denizde gemin yok.', 'err');
      const hs = {}; ships.forEach(s => hs[s.id] = 'move');
      return this.setMode({ kind: 'tokmove', text: 'Filo Desteği: hareket ettirilecek gemini seç.', hs, tap: (cell, ship) => { if (ship && hs[ship.id]) this.modeMove(ship, R.moveRange(v, ship, R.MOVE_RANGE), null, tk); } }); }
    if (tk.kind === 'trade') { const rivals = v.players.filter(o => o.idx !== me && o.handCount > 0); const hand = v.players[me].hand; if (!rivals.length || !hand.length) return this.toast('Takas için kart yok.', 'err');
      this.app.modal('Ticaret Avantajı', `<p class="note">Vereceğin kartı ve takas yapacağın kaptanı seç. Karşılığında onun elinden rastgele bir kart alırsın.</p><div class="choice-row">${hand.map(k => `<div class="opt" data-k="${k}">${Art.cardFace(k)}</div>`).join('')}</div><div class="row" style="justify-content:center">${rivals.map(o => `<button class="plaque sm" data-r="${o.idx}"><span>${esc(o.name)}</span></button>`).join('')}</div>`);
      let give = hand[0]; document.querySelectorAll('.choice-row .opt').forEach(o => { o.onclick = () => { give = o.dataset.k; document.querySelectorAll('.choice-row .opt').forEach(x => x.style.outline = x === o ? '3px solid #ffd27a' : ''); }; });
      document.querySelectorAll('#modal-body [data-r]').forEach(b => b.onclick = () => { this.app.closeModal(); this.send({ type: 'token', token: tk.id, params: { target: +b.dataset.r, give } }); }); }
  };
  GameUI.prototype.deckDown = function (e, top) {
    e.preventDefault(); if (this.animating || this.dragging) return;
    const why = this.drawReason();
    if (why) { const dk = $('#deck'); dk.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(0)' }], { duration: 300 }); this.toast(why, 'err'); return; }
    const p = this.view.players[this.me];
    const r0 = top.getBoundingClientRect(); const ox = e.clientX - r0.left, oy = e.clientY - r0.top;
    const c = el('div', 'drag-card'); c.style.setProperty('--card-w', r0.width + 'px'); c.innerHTML = `<div class="card-back" style="background-image:url(${CARD_BACK[p.stage]})"></div>`;
    c.style.left = r0.left + 'px'; c.style.top = r0.top + 'px'; c.style.width = r0.width + 'px'; c.style.height = r0.height + 'px'; c.style.transformOrigin = '50% 100%';
    $('#drag-layer').appendChild(c); top.style.visibility = 'hidden'; this.dragging = true; SND.play('cardSlide');
    const THRESH = Math.max(80, r0.height * 0.9); let dist = 0, lastX = e.clientX, vx = 0;
    const mv = ev => {
      const dx = ev.clientX - ox - r0.left, dy = ev.clientY - oy - r0.top; dist = Math.hypot(dx, dy);
      vx = vx * 0.7 + (ev.clientX - lastX) * 0.3; lastX = ev.clientX;
      const pull = Math.min(1, dist / THRESH);
      // kart parmağı takip eder, yöne göre eğilir, hafifçe bükülür, gölgesi uzar
      c.style.left = (r0.left + dx) + 'px'; c.style.top = (r0.top + dy) + 'px';
      c.style.transform = `perspective(600px) rotate(${Math.max(-20, Math.min(20, vx * 1.4 + dx * 0.04))}deg) rotateX(${-pull * 14}deg) skewY(${-pull * 3}deg) scale(${1 + pull * 0.08})`;
      c.style.filter = `drop-shadow(${6 + dx * 0.04}px ${10 + pull * 24}px ${6 + pull * 12}px rgba(0,0,0,${0.35 + pull * 0.2}))`;
      c.style.outline = pull >= 1 ? '2px solid rgba(255,220,120,.9)' : 'none'; c.style.outlineOffset = '2px'; c.style.borderRadius = '8px';
    };
    const up = () => {
      document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up);
      this.dragging = false;
      const springBack = () => { c.classList.add('returning'); c.style.left = r0.left + 'px'; c.style.top = r0.top + 'px'; c.style.transform = 'none'; c.style.filter = 'none'; setTimeout(() => { c.remove(); top.style.visibility = ''; }, 360); };
      if (dist < THRESH) { springBack(); return; } // yeterince çekilmedi: hak tüketilmez
      if (p.hand.length >= R.HAND_LIMIT) { springBack(); this.chooseDiscard(); return; }
      this.performDraw(c, top, null);
    };
    document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
  };
  GameUI.prototype.chooseDiscard = function () {
    const hand = this.view.players[this.me].hand;
    this.app.modal('Elin dolu', `<p class="note">Yeni kart çekmeden önce bırakacağın kartı seç (en fazla ${R.HAND_LIMIT} kart).</p><div class="discard-row">${hand.map(k => `<div class="opt" data-k="${k}">${Art.cardFace(k)}</div>`).join('')}</div>`);
    document.querySelectorAll('.discard-row .opt').forEach(o => o.onclick = () => {
      this.app.closeModal(); const top = document.querySelector('#deck .dcard.top'); const r0 = top.getBoundingClientRect(); const p = this.view.players[this.me];
      const c = el('div', 'drag-card'); c.innerHTML = `<div class="card-back" style="background-image:url(${CARD_BACK[p.stage]})"></div>`; c.style.left = r0.left + 'px'; c.style.top = r0.top + 'px'; c.style.width = r0.width + 'px'; c.style.height = r0.height + 'px';
      $('#drag-layer').appendChild(c); top.style.visibility = 'hidden';
      this.performDraw(c, top, o.dataset.k);
    });
  };
  GameUI.prototype.performDraw = function (c, top, discard) {
    this.animating = true; const before = this.view.players[this.me].hand.slice(); if (discard) before.splice(before.indexOf(discard), 1);
    const W = window.innerWidth, H = window.innerHeight; const cw = Math.min(200, W * 0.3, (H - 70) / 1.48), ch = cw * 1.48;
    // ekranın ortasına doğru hareket et ve büyü
    c.style.transition = 'left .45s cubic-bezier(.2,.8,.2,1), top .45s cubic-bezier(.2,.8,.2,1), width .45s, height .45s, transform .45s';
    c.style.left = (W / 2 - cw / 2) + 'px'; c.style.top = Math.max(8, H / 2 - ch / 2 - 20) + 'px'; c.style.width = cw + 'px'; c.style.height = ch + 'px'; c.style.transform = 'none';
    const fail = (msg) => { c.remove(); top.style.visibility = ''; this.animating = false; if (msg) this.toast(msg, 'err'); };
    this.send(discard ? { type: 'draw', discard } : { type: 'draw' }).then(r => {
      if (!r.ok) return fail();
      const t0 = Date.now();
      const wait = () => { const hand = this.view.players[this.me].hand; const nk = hand.find(k => !before.includes(k));
        if (!nk && Date.now() - t0 < 3000) return setTimeout(wait, 60); if (!nk) return fail(); this.revealCard(c, top, nk, cw, ch); };
      setTimeout(wait, 460);
    });
  };
  GameUI.prototype.revealCard = function (c, top, k, cw, ch) {
    const p = this.view.players[this.me], cat = R.CARDS[k].cat, glow = Art.CAT[cat].glow;
    this.hiddenCard = k; this.renderHand();
    const f = el('div', 'flip-card'); f.style.setProperty('--card-w', cw + 'px'); f.style.setProperty('--fs', (cw / 112).toFixed(2));
    const r = c.getBoundingClientRect(); f.style.left = r.left + 'px'; f.style.top = r.top + 'px'; f.style.width = cw + 'px'; f.style.height = ch + 'px';
    f.innerHTML = `<div class="side back"><div class="card-back" style="background-image:url(${CARD_BACK[p.stage]})"></div></div><div class="side front">${Art.cardFace(k)}</div>`;
    document.body.appendChild(f); c.remove(); top.style.visibility = '';
    const g = el('div', 'card-glow'); g.style.left = (r.left - cw * 0.6) + 'px'; g.style.top = (r.top - ch * 0.3) + 'px'; g.style.width = cw * 2.2 + 'px'; g.style.height = ch * 1.6 + 'px'; g.style.background = `radial-gradient(circle, ${glow}88, transparent 60%)`; g.style.opacity = '0'; document.body.appendChild(g);
    SND.play('cardFlip');
    // kendi ekseninde dön → ön yüz ortaya çıkar
    f.animate([{ transform: 'rotateY(0) scale(1)' }, { transform: 'rotateY(90deg) scale(1.08)' }, { transform: 'rotateY(180deg) scale(1)' }], { duration: 700, easing: 'cubic-bezier(.3,.7,.3,1)', fill: 'forwards' });
    setTimeout(() => { g.animate([{ opacity: 0 }, { opacity: 1 }, { opacity: 0.4 }], { duration: 900, fill: 'forwards' }); this.particles(r.left + cw / 2, r.top + ch / 2, glow, cat); SND.play(cat === 'saldiri' ? 'cannon' : cat === 'savunma' ? 'shield' : cat === 'denizcilik' ? 'splash' : 'reward'); }, 350);
    setTimeout(() => {
      // oyuncunun eline yerleş
      const slot = document.querySelector(`.hand-card[data-card="${k}"]`) || document.querySelector('.hand-pack .hp-fan') || document.querySelector('.hand-pack'); const tr = slot ? slot.getBoundingClientRect() : { left: window.innerWidth - 300, top: window.innerHeight - 160, width: 112, height: 166 };
      f.getAnimations().forEach(a => a.cancel()); f.style.transform = 'rotateY(180deg)';
      f.style.transition = 'left .5s cubic-bezier(.4,.1,.3,1), top .5s cubic-bezier(.4,.1,.3,1), width .5s, height .5s'; f.style.left = tr.left + 'px'; f.style.top = tr.top + 'px'; f.style.width = tr.width + 'px'; f.style.height = tr.height + 'px'; f.style.setProperty('--fs', (tr.width / 112).toFixed(2));
      g.remove(); SND.play('cardSlide');
      setTimeout(() => { f.remove(); this.hiddenCard = null; this.animating = false; this.renderHand(); const s2 = document.querySelector(`.hand-card[data-card="${k}"]`); if (s2) s2.classList.add('new'); }, 520);
    }, 1900);
  };

  // ------------------------------------------------------------------ tur bitirme (gemi çanı)
  GameUI.prototype.endTurn = function () {
    if (!this.myTurn()) return this.toast('Sıra sende değil.', 'err');
    if (this.mode) return this.toast('Önce açık işlemi tamamla ya da iptal et.', 'err');
    if (this.animating || this.dragging) return;
    const b = $('#bell'); b.classList.remove('ring'); void b.offsetWidth; b.classList.add('ring'); SND.play('bell');
    this.send({ type: 'endTurn' });
  };

  function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  window.IssizUI = { GameUI, esc, MINI, TYPE_NAME };
})();
