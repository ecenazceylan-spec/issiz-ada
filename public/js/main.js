/* ISSIZ ADA — Uygulama: menüler, kaptan oluşturma, çevrim içi oda/lobi, el kitabı, eğitim, ayarlar */
(function () {
  'use strict';
  const R = window.IssizRules, Art = window.IssizArt, SND = window.IssizAudio, NET = window.IssizNet, QR = window.IssizQR;
  const { esc, MINI } = window.IssizUI;
  const $ = s => document.querySelector(s), $$ = s => Array.from(document.querySelectorAll(s));
  const store = { get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };
  const AI_NAMES = ['Kaptan Poyraz', 'Kaptan Lodos', 'Kaptan Yıldız', 'Kaptan Karayel'];

  const app = {
    settings: Object.assign({ quality: matchMedia('(max-width: 900px)').matches ? 'orta' : 'yuksek', aiSpeed: 1000, bookFs: 19, bookSingle: false, tutorialDone: false }, store.get('issiz-ayar', {})),
    screen: 'menu', history: [],
    ui: null, ctrl: null,
  };
  app.saveSettings = () => store.set('issiz-ayar', app.settings);

  // ------------------------------------------------------------ tam ekran
  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  const fsCan = () => !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
  const isStandalone = () => (window.matchMedia && (matchMedia('(display-mode: fullscreen)').matches || matchMedia('(display-mode: standalone)').matches)) || navigator.standalone === true;
  const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  app.enterFullscreen = () => {
    const d = document.documentElement, req = d.requestFullscreen || d.webkitRequestFullscreen;
    if (!req || fsEl() || isStandalone()) return Promise.resolve(false);
    try { return Promise.resolve(req.call(d, { navigationUI: 'hide' })).then(() => { try { screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => { }); } catch (e) { } return true; }).catch(() => false); } catch (e) { return Promise.resolve(false); }
  };
  app.toggleFullscreen = () => {
    if (fsEl()) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
    if (isStandalone()) return app.toast ? app.toast('Oyun zaten uygulama olarak, tam ekran açık.') : null;
    if (fsCan() && !(isIOS() && /iPhone|iPod/.test(navigator.userAgent))) { app.enterFullscreen(); return; }
    // iPhone'da tarayıcılar sayfaya tam ekran izni vermez: Ana Ekrana Ekle ile uygulama gibi tam ekran açılır
    app.modal('Tam ekran (iPhone)', `<p>iPhone’da Safari, web sayfalarının kendini tam ekran yapmasına izin vermiyor. Oyunu <b>uygulama gibi</b> kurunca tarayıcı çubukları olmadan, tam ekran açılır:</p>
      <ol><li>Oyunu <b>Safari</b>’de aç.</li><li>Alttaki <b>Paylaş</b> düğmesine (kare ve yukarı ok ⬆) dokun.</li><li><b>Ana Ekrana Ekle</b>’yi seç, sonra <b>Ekle</b>’ye bas.</li><li>Ana ekrandaki <b>Issız Ada</b> simgesinden aç; telefonu yan çevir.</li></ol>
      <p class="note">Bir kez eklemen yeter; oyun her güncellendiğinde uygulama da kendiliğinden güncellenir.</p>`);
  };
  const fsSync = () => document.querySelectorAll('.fs-btn').forEach(b => { b.classList.toggle('on', !!fsEl()); b.title = fsEl() ? 'Tam ekrandan çık' : 'Tam ekran'; b.classList.toggle('hidden', isStandalone()); });
  document.addEventListener('fullscreenchange', fsSync); document.addEventListener('webkitfullscreenchange', fsSync);
  document.querySelectorAll('.fs-btn').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); app.toggleFullscreen(); }));
  setTimeout(fsSync, 0);
  // Telefonda (Android) oyuna başlarken dokunuşla kendiliğinden tam ekrana geç
  document.addEventListener('click', e => {
    if (app.settings.autoFullscreen === false || fsEl() || isStandalone() || !fsCan() || isIOS()) return;
    if (!(matchMedia('(pointer: coarse)').matches && Math.min(innerWidth, innerHeight) < 600)) return;
    if (e.target.closest && e.target.closest('#setup-go, [data-go], #lobby-start, .plaque.main')) app.enterFullscreen();
  }, true);
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { });
  app.ui = new window.IssizUI.GameUI(app);

  // ------------------------------------------------------------ ekran geçişleri
  app.show = function (name, push) {
    if (push !== false && app.screen !== name) app.history.push(app.screen);
    $$('.screen').forEach(s => s.classList.remove('active')); $('#scr-' + name).classList.add('active'); app.screen = name;
    $('#rotate-hint').classList.toggle('show', name === 'game' && innerWidth < 600 && innerHeight > innerWidth && !app.rotateDismissed);
    if (name === 'menu') { SND.music(0); refreshContinue(); }
  };
  app.back = function () { const prev = app.history.pop() || 'menu'; if (app.returnToGame && app.screen === 'book') { app.returnToGame = false; app.show('game', false); return; } app.show(prev, false); };
  app.toMenu = function () { app.ui.stop(); if (app.tutorial) { app.tutorial.end(); app.tutorial = null; } app.history = []; app.show('menu', false); };
  $$('[data-back]').forEach(b => b.onclick = () => { SND.play('click'); app.back(); });
  $('#rotate-dismiss').onclick = () => { app.rotateDismissed = true; $('#rotate-hint').classList.remove('show'); };
  addEventListener('resize', () => $('#rotate-hint').classList.toggle('show', app.screen === 'game' && innerWidth < 600 && innerHeight > innerWidth && !app.rotateDismissed));

  // ------------------------------------------------------------ modal
  app.modal = function (title, html, onClose, locked) {
    $('#modal-title').textContent = title; $('#modal-body').innerHTML = html; $('#modal').classList.remove('hidden'); app._onClose = onClose;
    app.modalLocked = !!locked; $('#modal-close').classList.toggle('hidden', !!locked); $('#modal').classList.toggle('locked', !!locked);
  };
  app.closeModal = function () { app.modalLocked = false; $('#modal-close').classList.remove('hidden'); $('#modal').classList.remove('locked'); $('#modal').classList.add('hidden'); $('#modal-body').innerHTML = ''; if (app._onClose) { const f = app._onClose; app._onClose = null; f(); } };
  $('#modal-close').onclick = () => app.closeModal();
  $('#modal').addEventListener('pointerdown', e => { if (e.target.id === 'modal' && !app.modalLocked) app.closeModal(); });

  // ------------------------------------------------------------ ana menü
  function refreshContinue() { const has = NET.LocalGame.saved() || (NET.OnlineGame.available() && NET.OnlineGame.saved()); $('#btn-devam').classList.toggle('hidden', !has); }
  $('#menu-nav').addEventListener('click', e => {
    const b = e.target.closest('[data-go]'); if (!b) return; SND.play('click'); const go = b.dataset.go;
    if (go === 'yz') firstTutorial(() => setup('yz'));
    else if (go === 'cevrimici' || go === 'oda-olustur' || go === 'katil') firstTutorial(() => online(go));
    else if (go === 'kitap') openBook(false);
    else if (go === 'ayarlar') settings();
    else if (go === 'egitim') startTutorial();
    else if (go === 'devam') continueGame();
  });
  function continueGame() {
    const local = NET.LocalGame.saved(), on = NET.OnlineGame.available() && NET.OnlineGame.saved();
    const opts = [];
    if (local) opts.push(`<button class="plaque sm" id="c-local"><span>Yapay zekâ oyunu</span><small>${new Date(local.t).toLocaleString('tr-TR')} · ${local.state.players.map(p => esc(p.name)).join(', ')}</small></button>`);
    if (on) opts.push(`<button class="plaque sm" id="c-online"><span>Çevrim içi oda ${esc(on.code)}</span><small>Aynı kaptan olarak geri dön</small></button>`);
    app.modal('Kayıtlı Oyuna Devam Et', `<div style="display:flex;flex-direction:column;gap:10px">${opts.join('')}</div>`);
    if (local) $('#c-local').onclick = () => { app.closeModal(); startLocal({ state: local.state }); };
    if (on) $('#c-online').onclick = () => { app.closeModal(); NET.OnlineGame.join(on.code, {}, on.token).then(r => { if (r.error) { app.toast(r.error); NET.OnlineGame.clear(); refreshContinue(); return; } enterOnline(r.code, r.token); }); };
  }
  app.toast = function (msg) { const t = document.createElement('div'); t.className = 'toast err'; t.textContent = msg; t.style.cssText = 'position:fixed;left:50%;top:20px;transform:translateX(-50%);z-index:99'; document.body.appendChild(t); setTimeout(() => t.remove(), 4000); };

  // ------------------------------------------------------------ kaptan oluşturma (yerel & YZ)
  let setupState = null;
  function profile() { return Object.assign({ name: '', portrait: 0, faction: 0, banner: 0 }, store.get('issiz-profil', {})); }
  function setup(kind) {
    const me = profile();
    setupState = { kind, count: kind === 'yz' ? 2 : 2, caps: [] };
    const mk = (i, ai) => ({ name: ai ? AI_NAMES[i] : (i === 0 ? me.name || '' : ''), portrait: ai ? 4 + i : (i === 0 ? me.portrait : i), faction: i, banner: i, ai });
    for (let i = 0; i < 4; i++) setupState.caps.push(mk(i, kind === 'yz' && i > 0));
    if (kind !== 'yz' || true) { setupState.caps[0].faction = me.faction; const used = [me.faction]; for (let i = 1; i < 4; i++) { const f = [0, 1, 2, 3].find(x => !used.includes(x)); setupState.caps[i].faction = f; setupState.caps[i].banner = f; used.push(f); } setupState.caps[0].banner = me.banner; }
    renderSetup(); app.show('setup');
  }
  function renderSetup() {
    const s = setupState; $('#setup-title').textContent = 'Yapay Zekâya Karşı';
    $('#setup-count').innerHTML = `<span>Kaptan sayısı (sen + yapay zekâ):</span><div class="seg" id="seg-n">${[2, 3, 4].map(n => `<button data-n="${n}" class="${s.count === n ? 'on' : ''}">${n}</button>`).join('')}</div>`;
    $('#setup-count').insertAdjacentHTML('beforeend', '<p class="note" style="width:100%;text-align:center;color:#cdb07a">Arkadaşlarınla oynamak için “Denize Açıl” → Oda Oluştur: herkes kendi telefonundan, tabletinden veya bilgisayarından katılır.</p>');
    $('#seg-n').onclick = e => { const n = +e.target.dataset.n; if (!n) return; s.count = n; renderSetup(); };
    const box = $('#captains'); box.innerHTML = '';
    s.caps.slice(0, s.count).forEach((c, i) => {
      const used = s.caps.slice(0, s.count).filter((_, j) => j !== i).map(x => x.faction);
      const d = document.createElement('div'); d.className = 'captain' + (c.ai ? ' ai' : '');
      d.innerHTML = `<h4>${c.ai ? 'Yapay Zekâ Kaptan' : (i + 1) + '. Kaptan'} <span class="tag">${R.ISLANDS[c.faction].name}</span></h4>
        <input type="text" maxlength="20" placeholder="Kaptan adını yaz" value="${esc(c.name)}">
        <div class="pick-label">Portre</div><div class="portraits">${Array.from({ length: 8 }, (_, k) => `<button data-p="${k}" class="${c.portrait === k ? 'on' : ''}">${Art.portrait(k, c.faction)}</button>`).join('')}</div>
        <div class="pick-label">Topluluk ve renk</div><div class="factions">${R.FACTIONS.map((f, k) => `<button data-f="${k}" class="${c.faction === k ? 'on' : ''}" style="background:linear-gradient(${f.color},${f.dark})" ${used.includes(k) ? 'disabled' : ''}>${f.name}<small class="fisl">${R.ISLANDS[k].name}</small></button>`).join('')}</div>
        <div class="pick-label">Sancak</div><div class="banners">${[0, 1, 2, 3].map(k => `<button data-b="${k}" class="${c.banner === k ? 'on' : ''}">${Art.banner(c.faction, k)}</button>`).join('')}</div>`;
      d.querySelector('input').oninput = e => { c.name = e.target.value; };
      d.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { c.portrait = +b.dataset.p; renderSetup(); });
      d.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { c.faction = +b.dataset.f; renderSetup(); });
      d.querySelectorAll('[data-b]').forEach(b => b.onclick = () => { c.banner = +b.dataset.b; renderSetup(); });
      box.appendChild(d);
    });
  }
  $('#setup-go').onclick = () => {
    const s = setupState; if (!s) return; const caps = s.caps.slice(0, s.count);
    const players = caps.map((c, i) => ({ name: (c.name || '').trim() || (c.ai ? AI_NAMES[i] : 'Kaptan ' + (i + 1)), portrait: c.portrait, faction: c.faction, banner: c.banner, isAI: c.ai }));
    store.set('issiz-profil', { name: players[0].name, portrait: caps[0].portrait, faction: caps[0].faction, banner: caps[0].banner });
    SND.play('bell'); startLocal({ players });
  };
  function startLocal(opts) {
    app.ui.stop(); const ctrl = new NET.LocalGame(Object.assign({ aiDelay: app.settings.aiSpeed, turnTimer: app.settings.turnTimer !== false }, opts)); app.ctrl = ctrl;
    app.history = ['menu']; app.show('game', false); app.ui.start(ctrl);
  }

  // ------------------------------------------------------------ çevrim içi
  function profileForm(id, p) {
    return `<input type="text" id="${id}-name" maxlength="20" placeholder="Kaptan adın" value="${esc(p.name || '')}" style="width:100%;font-size:18px;padding:8px;border:1px solid #8a6a3a;border-radius:4px;background:#fbf4e2;user-select:text">
      <div class="pick-label">Portre</div><div class="portraits" id="${id}-p">${Array.from({ length: 8 }, (_, k) => `<button data-p="${k}" class="${p.portrait === k ? 'on' : ''}">${Art.portrait(k, p.faction)}</button>`).join('')}</div>
      <div class="pick-label">Topluluk</div><div class="factions" id="${id}-f">${R.FACTIONS.map((f, k) => `<button data-f="${k}" class="${p.faction === k ? 'on' : ''}" style="background:linear-gradient(${f.color},${f.dark})">${f.name}<small class="fisl">${R.ISLANDS[k].name}</small></button>`).join('')}</div>
      <div class="pick-label">Sancak</div><div class="banners" id="${id}-b">${[0, 1, 2, 3].map(k => `<button data-b="${k}" class="${p.banner === k ? 'on' : ''}">${Art.banner(p.faction, k)}</button>`).join('')}</div>`;
  }
  function bindProfile(id, p, rerender) {
    $('#' + id + '-name').oninput = e => p.name = e.target.value;
    $$('#' + id + '-p [data-p]').forEach(b => b.onclick = () => { p.portrait = +b.dataset.p; rerender(); });
    $$('#' + id + '-f [data-f]').forEach(b => b.onclick = () => { p.faction = +b.dataset.f; rerender(); });
    $$('#' + id + '-b [data-b]').forEach(b => b.onclick = () => { p.banner = +b.dataset.b; rerender(); });
  }
  function online(go, code) {
    const body = $('#online-body');
    if (!NET.OnlineGame.available()) {
      body.innerHTML = `<div class="online-card"><h3>Çevrim içi oyun sunucusu gerekli</h3><p class="note">Bu sürüm sunucusuz bir önizleme olarak açıldı. Farklı cihazlardan aynı odaya katılmak için oyunun sunucusu yayınlanmış olmalı (kurulum talimatları teslim dosyasında). Bu sürümde yapay zekâya karşı ve aynı cihazda yerel çok oyunculu oynayabilirsin.</p><button class="plaque sm" id="o-yz"><span>Yapay Zekâya Karşı Oyna</span></button></div>`;
      $('#o-yz').onclick = () => setup('yz'); app.show('online'); return;
    }
    const p = profile(); let size = 2, aiRep = false;
    const render = () => {
      body.innerHTML = `
        <div class="online-card" ${go === 'katil' ? 'style="order:2"' : ''}><h3>Oda Oluştur</h3>
          <div class="row">Oyuncu sayısı: <div class="seg" id="o-size">${[2, 3, 4].map(n => `<button data-n="${n}" class="${size === n ? 'on' : ''}">${n}</button>`).join('')}</div></div>
          <label class="chk"><input type="checkbox" id="o-airep" ${aiRep ? 'checked' : ''}> Bağlantısı kopan kaptanın yerine yapay zekâ oynasın</label>
          <p class="note">Oda kodu, davet bağlantısı ve odaya özel QR kod otomatik oluşturulur. Arkadaşların farklı şehirlerden ve farklı internet bağlantılarından katılabilir.</p>
          <button class="plaque main" id="o-create" style="width:100%"><span>Oda Oluştur</span></button><div class="err" id="o-err1"></div></div>
        <div class="online-card"><h3>Oyuna Katıl</h3>
          <input class="code" id="o-code" maxlength="6" placeholder="KOD" value="${esc(code || '')}" autocomplete="off" autocapitalize="characters">
          <p class="note">Oda sahibinin paylaştığı 6 haneli kodu yaz ya da davet bağlantısını / QR kodu aç.</p>
          <button class="plaque main" id="o-join" style="width:100%"><span>Odaya Katıl</span></button><div class="err" id="o-err2"></div></div>
        <div class="online-card" style="order:3"><h3>Kaptan Kimliğin</h3>${profileForm('op', p)}</div>`;
      $$('#o-size [data-n]').forEach(b => b.onclick = () => { size = +b.dataset.n; render(); });
      $('#o-airep').onchange = e => aiRep = e.target.checked;
      bindProfile('op', p, render);
      $('#o-create').onclick = () => { store.set('issiz-profil', p); $('#o-create').disabled = true; NET.OnlineGame.create(p, size, aiRep).then(r => { $('#o-create').disabled = false; if (r.error) { $('#o-err1').textContent = r.error; return; } enterOnline(r.code, r.token); }); };
      $('#o-join').onclick = () => { const c = ($('#o-code').value || '').trim().toUpperCase(); if (c.length < 4) { $('#o-err2').textContent = 'Oda kodunu yaz.'; return; } store.set('issiz-profil', p);
        $('#o-join').disabled = true; NET.OnlineGame.join(c, p).then(r => { $('#o-join').disabled = false; if (r.error) { $('#o-err2').textContent = r.error; return; } enterOnline(r.code, r.token); }); };
      $('#o-code').oninput = e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); };
    };
    render(); $('#online-title').textContent = go === 'katil' ? 'Oyuna Katıl' : go === 'oda-olustur' ? 'Oda Oluştur' : 'Çevrim İçi Oyun';
    app.show('online');
  }
  function enterOnline(code, token) {
    app.ui.stop(); const ctrl = new NET.OnlineGame(code, token); app.ctrl = ctrl; app.inGame = false;
    ctrl.onView((v, ev, isNew, conn) => {
      if (!v) return;
      if (v.kind === 'lobby') { if (app.inGame) return; renderLobby(v, ctrl); if (app.screen !== 'lobby') { app.history = ['menu']; app.show('lobby', false); } }
      else if (v.kind === 'game' && !app.inGame) { app.inGame = true; app.history = ['menu']; app.show('game', false); app.ui.start(ctrl); }
    });
  }
  app.onLobby = v => { };
  function renderLobby(v, ctrl) {
    const seats = $('#lobby-seats'); seats.innerHTML = '';
    const takenIsl = v.slots.filter(Boolean).map(x => x.faction); const freeIsl = [0, 1, 2, 3].filter(k => !takenIsl.includes(k));
    for (let i = 0; i < v.size; i++) {
      const s = v.slots[i]; const isl = s ? s.faction : freeIsl.shift(); const d = document.createElement('div'); d.className = 'seat isl' + isl + (s ? (s.ready || s.host ? ' ready' : '') : ' empty');
      if (s) d.innerHTML = `<div class="chair-wrap"><div class="mast"><div class="flag">${Art.banner(s.faction, s.banner)}</div></div><div class="chair">${Art.portrait(s.portrait, s.faction)}</div></div>
        <div class="info"><div class="nm">${esc(s.name)}${s.host ? ' ⚓' : ''}${i === v.me ? ' (sen)' : ''}</div><div class="isl" style="color:${R.FACTIONS[s.faction].color};filter:brightness(1.5)">${R.ISLANDS[s.faction].name}</div><div class="st"><span class="dot ${s.connected ? '' : 'off'}"></span>${s.isAI ? 'Yapay zekâ' : s.connected ? 'Bağlı' : 'Bağlantı yok'} · ${s.host ? 'Oda sahibi' : s.ready ? 'Hazır' : 'Hazırlanıyor'}</div></div>
        ${v.host && s.isAI ? `<button class="mini-btn danger" data-rm="${i}">Çıkar</button>` : ''}`;
      else d.innerHTML = `<div class="chair"></div><div class="info"><div class="nm">Boş koltuk</div><div class="isl">Adası, seçeceği renge göre belirlenir</div><div class="st">Bekleniyor…</div></div>`;
      seats.appendChild(d);
    }
    $$('[data-rm]').forEach(b => b.onclick = () => ctrl.lobby('removeAI', { slot: +b.dataset.rm }));
    const link = location.origin + '/?oda=' + v.code;
    if ($('#lobby-invite').dataset.code !== v.code) {
      $('#lobby-invite').dataset.code = v.code;
      $('#lobby-invite').innerHTML = `<div class="note" style="color:#d8c49a">Arkadaşların bu QR kodu kendi telefonlarıyla okutup odaya katılır; her kaptan kendi adasını kendi cihazından yönetir.</div><div class="note" style="color:#d8c49a;margin-top:6px">Oda kodu</div><div class="code-big">${v.code}</div><div class="qr">${QR.svg(link)}</div><div class="link">${esc(link)}</div>
        <div class="row" style="justify-content:center"><button class="mini-btn" id="l-copy">Bağlantıyı Kopyala</button>${navigator.share ? '<button class="mini-btn" id="l-share">Paylaş</button>' : ''}</div>`;
      $('#l-copy').onclick = () => { (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(() => app.toast('Davet bağlantısı kopyalandı.'), () => prompt('Bağlantıyı kopyala:', link)); };
      if ($('#l-share')) $('#l-share').onclick = () => navigator.share({ title: 'ISSIZ ADA', text: 'ISSIZ ADA oyun odama katıl! Kod: ' + v.code, url: link }).catch(() => { });
    }
    const me = v.slots[v.me];
    const used = v.slots.filter((s, i) => s && i !== v.me).map(s => s.faction);
    $('#lobby-me').innerHTML = `<div class="pick-label" style="color:#e3cf9f">Kaptan adın</div><input type="text" id="lm-name" maxlength="20" value="${esc(me.name)}" style="font-size:17px;padding:6px;border-radius:4px;border:1px solid #a47a30;background:#fbf4e2;user-select:text">
      <div class="pick-label" style="color:#e3cf9f">Topluluk</div><div class="factions">${R.FACTIONS.map((f, k) => `<button data-f="${k}" class="${me.faction === k ? 'on' : ''}" style="background:linear-gradient(${f.color},${f.dark})" ${used.includes(k) ? 'disabled' : ''}>${f.name}<small class="fisl">${R.ISLANDS[k].name}</small></button>`).join('')}</div>
      <div class="pick-label" style="color:#e3cf9f">Portre</div><div class="portraits">${Array.from({ length: 8 }, (_, k) => `<button data-p="${k}" class="${me.portrait === k ? 'on' : ''}">${Art.portrait(k, me.faction)}</button>`).join('')}</div>
      <div class="pick-label" style="color:#e3cf9f">Sancak</div><div class="banners">${[0, 1, 2, 3].map(k => `<button data-b="${k}" class="${me.banner === k ? 'on' : ''}">${Art.banner(me.faction, k)}</button>`).join('')}</div>`;
    $('#lm-name').onchange = e => ctrl.lobby('profile', { name: e.target.value });
    $$('#lobby-me [data-f]').forEach(b => b.onclick = () => ctrl.lobby('profile', { faction: +b.dataset.f }).then(r => r.error && app.toast(r.error)));
    $$('#lobby-me [data-p]').forEach(b => b.onclick = () => ctrl.lobby('profile', { portrait: +b.dataset.p }));
    $$('#lobby-me [data-b]').forEach(b => b.onclick = () => ctrl.lobby('profile', { banner: +b.dataset.b }));
    const full = v.slots.filter(Boolean).length === v.size, allReady = v.slots.every((s, i) => !s || s.ready || i === 0);
    let act = '';
    if (v.host) {
      act += `<label class="chk" style="color:#e3cf9f"><input type="checkbox" id="l-airep" ${v.aiReplace ? 'checked' : ''}> Bağlantısı kopanın yerine yapay zekâ</label>`;
      if (!full) act += `<button class="plaque sm" id="l-ai"><span>Yapay Zekâ Kaptan Ekle</span></button>`;
      act += `<button class="plaque main" id="l-start" ${full && allReady ? '' : 'disabled'}><span>Denize Açıl</span><small>${!full ? 'Koltuklar doluyor (' + v.slots.filter(Boolean).length + '/' + v.size + ')' : !allReady ? 'Kaptanların hazır olması bekleniyor' : 'Bütün kaptanlar hazır!'}</small></button>`;
    } else act += `<button class="plaque main" id="l-ready"><span>${me.ready ? 'Hazır Değilim' : 'Hazırım'}</span><small>${me.ready ? 'Sancağın yükseldi' : 'Sancağını yükselt'}</small></button><p class="note" style="color:#cdb07a">Oyunu oda sahibi başlatır.</p>`;
    $('#lobby-actions').innerHTML = act;
    if ($('#l-airep')) $('#l-airep').onchange = e => ctrl.lobby('settings', { aiReplace: e.target.checked });
    if ($('#l-ai')) $('#l-ai').onclick = () => ctrl.lobby('addAI').then(r => r.error && app.toast(r.error));
    if ($('#l-start')) $('#l-start').onclick = () => { SND.play('bell'); ctrl.lobby('start').then(r => r.error && app.toast(r.error)); };
    if ($('#l-ready')) $('#l-ready').onclick = () => { SND.play('click'); ctrl.lobby('ready', { ready: !me.ready }); };
  }
  $('#lobby-leave').onclick = () => { if (app.ctrl) app.ctrl.destroy(); app.toMenu(); };

  // ------------------------------------------------------------ oyun içi menü ve ayarlar
  app.gameMenu = function () {
    const on = app.ctrl && app.ctrl.kind === 'cevrimici';
    app.modal('Kaptan Menüsü', `<div style="display:flex;flex-direction:column;gap:10px">
      <button class="plaque sm" id="gm-book"><span>Kaptanın El Kitabı</span></button><button class="plaque sm" id="gm-set"><span>Ayarlar</span></button>
      ${on ? `<p class="note">Oda kodu: <b>${esc(app.ctrl.code)}</b>. Bağlantın koparsa aynı cihazdan “Kayıtlı Oyuna Devam Et” ile geri dönebilirsin.</p>` : app.ctrl && app.ctrl.kind === 'yerel' ? '<p class="note">Oyun bu cihazda otomatik kaydediliyor.</p>' : ''}
      <button class="plaque sm" id="gm-menu"><span>Ana Menüye Dön</span></button></div>`);
    $('#gm-book').onclick = () => { app.closeModal(); openBook(true); };
    $('#gm-set').onclick = () => { app.closeModal(); settings(); };
    $('#gm-menu').onclick = () => { app.closeModal(); app.toMenu(); };
  };
  function settings() {
    const s = app.settings, v = SND.vol;
    app.modal('Ayarlar', `<div class="settings-grid">
      <label>Müzik</label><input type="range" id="st-music" min="0" max="1" step="0.05" value="${v.music}">
      <label>Efektler</label><input type="range" id="st-sfx" min="0" max="1" step="0.05" value="${v.sfx}">
      <label>Grafik</label><div class="seg" id="st-q">${[['dusuk', 'Düşük'], ['orta', 'Orta'], ['yuksek', 'Yüksek']].map(([k, n]) => `<button data-q="${k}" class="${s.quality === k ? 'on' : ''}">${n}</button>`).join('')}</div>
      <label>Oyun başında eğitim</label><div class="seg" id="st-tut"><button data-v="1" class="${!s.tutorialNever ? 'on' : ''}">Açık</button><button data-v="0" class="${s.tutorialNever ? 'on' : ''}">Kapalı</button></div>
      <label>Tam ekran</label><div class="seg" id="st-fs"><button data-v="1" class="${s.autoFullscreen !== false ? 'on' : ''}">Telefonda otomatik</button><button data-v="0" class="${s.autoFullscreen === false ? 'on' : ''}">Kapalı</button></div>
      <label>Hamle süresi</label><div class="seg" id="st-tmr"><button data-v="1" class="${s.turnTimer !== false ? 'on' : ''}">30 sn</button><button data-v="0" class="${s.turnTimer === false ? 'on' : ''}">Süresiz</button></div>
      <label>Danışman</label><div class="seg" id="st-adv"><button data-v="1" class="${s.advisor !== false ? 'on' : ''}">Açık</button><button data-v="0" class="${s.advisor === false ? 'on' : ''}">Kapalı</button></div>
      <label>YZ hızı</label><div class="seg" id="st-ai">${[[1600, 'Yavaş'], [1000, 'Normal'], [450, 'Hızlı']].map(([k, n]) => `<button data-a="${k}" class="${s.aiSpeed === k ? 'on' : ''}">${n}</button>`).join('')}</div>
      </div><hr style="border-color:#b09060">
      <h4 style="font-family:var(--head);margin:6px 0">Kutu QR kodu</h4>
      <p class="note">Fiziksel ISSIZ ADA kutusuna basılacak kalıcı QR kod, oyunun yayınlandığı adrese yönlendirir. Odalara özel davet QR kodları ayrıdır ve lobide oluşur.</p>
      ${NET.OnlineGame.available() && /^https?:/.test(location.origin) ? `<div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap"><div style="width:140px;height:140px">${QR.svg(location.origin + '/')}</div><div><div class="note">Adres: <b>${esc(location.origin)}/</b></div>${/localhost|127\.0\.0\.1|192\.168\./.test(location.hostname) ? '<p class="err">Bu adres yerel bir adres. Kutuya basmadan önce oyunu genel bir internet adresinde yayınla ve bu kodu oradan indir.</p>' : ''}<button class="mini-btn" id="st-qr">SVG olarak indir</button></div></div>` : '<p class="err">Kalıcı QR kod, oyun genel bir internet adresinde yayınlandığında o adresten üretilir.</p>'}`);
    $('#st-music').oninput = e => SND.setVolume('music', +e.target.value);
    $('#st-sfx').oninput = e => { SND.setVolume('sfx', +e.target.value); };
    $$('#st-q [data-q]').forEach(b => b.onclick = () => { s.quality = b.dataset.q; app.saveSettings(); $$('#st-q button').forEach(x => x.classList.toggle('on', x === b)); if (app.ui.board) app.ui.board.setQuality(s.quality); });
    $$('#st-tut [data-v]').forEach(b => b.onclick = () => { s.tutorialNever = b.dataset.v !== '1'; app.saveSettings(); $$('#st-tut button').forEach(x => x.classList.toggle('on', x === b)); });
    $$('#st-fs [data-v]').forEach(b => b.onclick = () => { s.autoFullscreen = b.dataset.v === '1'; app.saveSettings(); $$('#st-fs button').forEach(x => x.classList.toggle('on', x === b)); });
    $$('#st-tmr [data-v]').forEach(b => b.onclick = () => { s.turnTimer = b.dataset.v === '1'; app.saveSettings(); $$('#st-tmr button').forEach(x => x.classList.toggle('on', x === b)); if (app.ctrl && app.ctrl.kind === 'yerel') { app.ctrl.noTimer = !s.turnTimer; app.ctrl.timerVer = null; app.ctrl.armTimer(); app.ctrl.emit([]); } });
    $$('#st-adv [data-v]').forEach(b => b.onclick = () => { s.advisor = b.dataset.v === '1'; app.saveSettings(); $$('#st-adv button').forEach(x => x.classList.toggle('on', x === b)); if (app.ui.view) app.ui.renderAdvisor(); });
    $$('#st-ai [data-a]').forEach(b => b.onclick = () => { s.aiSpeed = +b.dataset.a; app.saveSettings(); $$('#st-ai button').forEach(x => x.classList.toggle('on', x === b)); if (app.ctrl && app.ctrl.aiDelay) app.ctrl.aiDelay = s.aiSpeed; });
    if ($('#st-qr')) $('#st-qr').onclick = () => { const blob = new Blob([QR.svg(location.origin + '/', { size: 1024 })], { type: 'image/svg+xml' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'issiz-ada-kutu-qr.svg'; a.click(); };
  }

  // ------------------------------------------------------------ KAPTANIN EL KİTABI
  function pages() {
    const P = R.POINTS, cardList = k => { const c = R.CARDS[k]; return `<div class="mini-card">${Art.cardFace(k)}</div><h3>${c.name}</h3><p>${c.text}</p><p style="font-size:.85em;color:#6b4a24">Destede ${c.copies} adet${c.free ? ' · ana hamle harcamaz' : ''}${c.reactive ? ' · tepki kartı: Güçlü Savunma’da saldırıya uğradığında kullanmak isteyip istemediğin sorulur; İnşaat Sabotajı rakip iskele/tersane kurduğunda kendiliğinden kullanılır' : ''}</p><div style="clear:both"></div>`; };
    const list = [
      { t: 'Oyunun Hikâyesi', h: `<p>Okyanusun ortasında uzun yıllardır keşfedilmemiş gizemli bir takımada uzanır. Korunaklı kıyıları ve stratejik konumu, farklı bölgelerden gelen kaptanların dikkatini çeker.</p><p>Her kaptan kendi topluluğuyla birlikte yeni bir yaşam kurmak için bu adalara ulaşır. Başlangıçta hiçbir kaptanın yerleşimi, limanı, tersanesi ya da filosu yoktur.</p><p>Önce evler ve yollar yükselir; sonra limanlar kurulur, tersaneler gemi üretir. Deniz yolları önem kazandıkça rekabet büyür. Yerleşim ve filo hedeflerini tamamlayan kaptan <b>Denizlerin Hâkimi</b> unvanını kazanır.</p>` },
      { t: 'Oyunun Amacı', h: `<p>Adanı geliştir, deniz hâkimiyeti kur ve aşağıdaki koşulların <b>tamamını aynı anda</b> sağla:</p><ul><li>En az ${R.WIN.ev} ev</li><li>En az ${R.WIN.yol} yol</li><li>En az ${R.WIN.liman} liman</li><li>En az ${R.WIN.tersane} tersane</li><li>En az ${R.WIN.gemi} gemi</li><li>En az ${R.WIN.saldiri} başarılı saldırı (yapıya ya da gemiye saldırı, Yol Engeli, İnşaat Gecikmesi, Gemi Engeli)</li><li>En az ${R.WIN.abluka} abluka (iskele ablukası ya da Deniz Ablukası kartı)</li><li>En az ${R.WIN.puan} puan</li></ul><p>Yalnızca ${R.WIN.puan} puana ulaşmak yetmez. Bütün koşulları sağladığın anda oyun biter.</p>` },
      { t: 'Oyuncular ve Kurulum', h: `<p>2–4 kaptan oynar. Her kaptan adını yazar, portresini, topluluğunu (rengini) ve sancağını seçer:</p><ul>${R.FACTIONS.map(f => `<li><b style="color:${f.dark}">${f.name}</b></li>`).join('')}</ul><p>Toplulukların görünüşü farklıdır ama hiçbirinin doğuştan avantajı yoktur. Herkes boş bir adada, eşit koşullarda başlar ve oyunun başında 1. aşama destesinden <b>${R.START_HAND} strateji kartı</b> alır.</p><p>Haritada dört kaptan adası ve ortada kimseye ait olmayan <b>Issız Ada</b> vardır. Gemiler adaların üzerinden geçemez.</p>` },
      { t: 'Tur Sistemi ve Temel Hamleler', h: `<p>Oyun sıra tabanlıdır. Turunda <b>bir temel hamle</b> yapabilirsin:</p><ul><li>Ev, yol, liman veya tersane inşa etmek</li><li>Gemi üretmek</li><li>Gemiyi denize açmak</li><li>Gemiyi hareket ettirmek</li><li>Saldırı yapmak</li><li>Abluka uygulamak</li><li>Strateji kartı kullanmak</li></ul><p>Turunda isteğe bağlı olarak <b>en fazla bir kart</b> çekebilirsin; temel hamleden önce ya da sonra. Önce çekersen ve henüz temel hamleni yapmadıysan bir strateji kartı oynayabilirsin. Strateji kartı temel hamleni tüketir ve sonrasında kart çekilemez. Temel hamleden sonra çektiğin kartı aynı tur kullanamazsın.</p><p>Turu bitirmek için <b>gemi çanına</b> dokun. Geçersiz ya da yarım bırakılan sürüklemeler hamle hakkını tüketmez.</p>` },
      { t: 'İnşaat Kuralları', h: `<p>Yalnızca <b>kendi adana</b> inşaat yapabilirsin. Minyatürü masadan tut, adana sürükle: uygun alanlar altın renkle, uygun olmayanlar kırmızıyla görünür.</p><ul><li><b>Ev</b> ve <b>yol</b>: adanın boş bir alanına.</li><li><b>Liman</b>: denize bakan kıyı alanına (2. aşamadan itibaren).</li><li><b>Tersane</b>: bir limanının hemen yanına (2. aşamadan itibaren).</li></ul><p>Yollar yapıları görsel olarak birbirine bağlar; yolların birbirine bağlı olması zorunlu değildir.</p>` },
      { t: 'Puan Sistemi', h: `<table><tr><th>Yapı veya işlem</th><th>Puan</th></tr><tr><td>Ev</td><td>+${P.ev}</td></tr><tr><td>Yol</td><td>+${P.yol}</td></tr><tr><td>Liman</td><td>+${P.liman}</td></tr><tr><td>Tersane</td><td>+${P.tersane}</td></tr><tr><td>Gemi üretimi</td><td>+${P.gemi}</td></tr><tr><td>Aşama geçişi</td><td>+${P.asama}</td></tr><tr><td>Gemiden ya da kartla yapıya başarılı saldırı (Yapı Sabotajı, kıyı saldırısı, Liman Baskını)</td><td>+${P.sabotaj}</td></tr><tr><td>Rakip gemiye isabet</td><td>+${P.saldiri}</td></tr><tr><td>Yol Engeli, İnşaat Gecikmesi, Deniz Ablukası, Gemi Engeli, abluka kurma</td><td>+${P.saldiri}</td></tr><tr><td>Rakip gemiyi batırma</td><td>+${P.batirma}</td></tr><tr><td>Kendi gemisini kaybetme</td><td>${P.kayip}</td></tr></table><p>Savunma yapmak tek başına puan kazandırmaz. <b>Başarısız saldırı</b> yapan kaptan bir sonraki turunda temel hamle hakkını kaybeder; saldırıya uğramak ceza oluşturmaz.</p>` },
      { t: 'Üç Gelişim Aşaması', h: `<h3>I · ${R.STAGE_NAMES[1]}</h3><p>Ev ve yol kur. Geçiş için: <b>2 ev, 2 yol</b>.</p><h3>II · ${R.STAGE_NAMES[2]}</h3><p>Liman, tersane ve gemi açılır; gemiler denize açılıp hareket edebilir. Geçiş için toplamda: <b>3 ev, 3 yol, 1 liman, 1 tersane, 1 gemi</b>.</p><h3>III · ${R.STAGE_NAMES[3]}</h3><p>Gemi saldırıları, liman baskınları, ablukalar ve yapı sabotajları açılır.</p><p>Her kaptanın aşaması kendine özeldir; biri ilerleyince diğerleri otomatik ilerlemez. Aşama geçişi +2 puan verir ve yalnızca bir kez gerçekleşir.</p>` },
      { t: 'Kaptanın Danışmanı', h: `<p>Sıra sana geldiğinde ekranın sol üstünde <b>Danışman</b> açılır. Sana şunları söyler:</p><ul><li>Bu tur kaç temel hamle hakkın, kart çekme ve kart oynama hakkın kaldığı,</li><li>Bölüm hedefine ya da zafere ulaşmak için neyin eksik olduğu,</li><li>Önerilen hamle, sonucu ve nasıl yapılacağı,</li><li>Şu an yapabileceğin her hamle ve sonucunda ne olacağı (puan, hedef, risk),</li><li>Yapamadığın hamleler ve nedeni.</li></ul><p>Riskli hamleler (ör. savunulabilecek saldırılar) kırmızı çizgiyle işaretlenir. Danışman yalnızca senin görebildiğin bilgileri kullanır; rakiplerin elini bilmez. Başlığa dokunarak küçültebilir, Ayarlar'dan tamamen kapatabilirsin.</p>` },
      { t: 'Ödül ve Ceza Kartları', h: `<p><b>Ödül kartı yalnızca iki durumda kazanılır:</b></p><ul><li><b>Aşama geçişinde:</b> bir sonraki bölüme geçen kaptan Ödül destesinden 1 kart çeker.</li><li><b>Başarılı savunmada:</b> sana yapılan bir saldırıyı (Güçlü Savunma, Kıyı Savunması, Filo Koruması ya da Koruma Kalkanı ile) savunduğunda 1 Ödül kartı kazanırsın.</li></ul><p>Ödül kartı hemen uygulanır; elde tutulmaz. Ek yapı, ek gemi gibi haklar masada altın mühür olarak görünür ve ana hamle harcamaz. Kendi turunda kazandığın hak o tur sonunda, savunmayla kazandığın hak ise <b>bir sonraki turunun</b> sonunda kaybolur.</p><p><b>Ceza kartı</b>, savunulan bir saldırıyı yapan kaptana, yani karşı tarafa verilir ve hemen uygulanır. Ayrıca o kaptan bir sonraki turunda temel hamle hakkını kaybeder.</p><p>Ödül destesi 12 kart (6 tür × 2), Ceza destesi 6 kart (6 tür × 1).</p>` },
      { t: 'Ödül Destesi', h: R.DECKS.odul.map(cardList).join('') },
      { t: 'Ceza Destesi', h: R.DECKS.ceza.map(cardList).join('') },
      { t: 'Kart Çekme', h: `<p>Destenin en üstteki kartını parmağınla ya da farenle tut ve <b>kendine doğru çek</b>. Yeterince çekmeden bırakırsan kart desteye geri döner ve hakkın harcanmaz.</p><p>Kart desteden ayrılınca ekranın ortasında döner, ön yüzü ortaya çıkar ve eline yerleşir.</p><ul><li>Elinde en fazla <b>${R.HAND_LIMIT}</b> kart olabilir; doluysa önce bırakacağın kartı seçersin.</li><li>Aynı isimli karttan iki tane bulunduramazsın.</li><li>Yalnızca bulunduğun aşamanın destesinden kart çekersin.</li><li>Elinden bıraktığın kartın aynısı o çekişte gelmez.</li><li><b>Tepki kartları</b> elden oynanmaz. <b>Güçlü Savunma:</b> sana saldırıldığında ekranında “Savun / Savunma yapma” sorusu çıkar, kararı sen verirsin. <b>İnşaat Sabotajı:</b> rakip iskele ya da tersane kurduğunda kendiliğinden kullanılır.</li><li><b>Hamlesiz kartlar</b> (Hızlı İnşaat, Hızlı Gemi Üretimi) ana hamleni harcamaz. Bir turda yine de yalnızca bir strateji kartı kullanılır.</li><li>Rakipler yalnızca kart sayını görür, içeriğini göremez.</li></ul>` },
      { t: 'Kart Kullanma', h: `<p>Kartı iki adımda kullanırsın: önce alttaki <b>Kartların</b> destesine dokun; kartlar büyük açılır. Kullanmak istediğin kartın altındaki <b>Kullan</b>’a bas. Kart hazırda kalır ve kullanılabileceği yerler haritada ışıklanır. Sonra <b>ışıklı alanlardan birine dokun</b>; kartı adanın üzerine taşıman gerekmez. Yapı kuran kartlarda (Çifte İnşaat, Yol Genişletme, Hızlı İnşaat) dokunduğun alana yapı hemen kurulur; birden fazla tür mümkünse hangisini kuracağını seçersin. Kartın etkisi gerçekleşince ekranda kısa bir bildirim çıkar. Vazgeçersen “İptal”e bas ya da kartı rafa geri bırak. Hasar alan yapının puanı düşer ve onarılana kadar görevlere sayılmaz. Kart tutulduğunda kullanılabileceği hedefler ışıklanır: saldırı kartlarında rakip gemiler ve yapılar, savunma kartlarında kendi gemilerin, inşaat kartlarında kendi adan.</p><p>Geçersiz bir yere bırakılan kart eline geri döner; kart da hamle hakkın da harcanmaz. <b>Çifte İnşaat</b> gibi kartlarda izin verilen sayıda minyatürü kendin yerleştirirsin.</p><p>Bir kartı incelemek için üzerine kısa dokun.</p>` },
      ...[1, 2, 3].map(s => ({ t: s + '. Aşama Destesi', h: `<p>Toplam ${R.DECKS[s].reduce((t, k) => t + R.CARDS[k].copies, 0)} kart.</p>` + R.DECKS[s].map(cardList).join('') })),
      { t: 'Gemi Üretimi', h: `<p>Gemi üretmek için bir <b>liman</b> ve çalışan bir <b>tersane</b> gerekir. Gemi minyatürünü adana sürükle: tersanede iskelet, gövde, direkler ve yelkenler sırayla oluşur.</p><p>Üretilen gemi önce <b>limanda bekler</b>. Gemiler <b>3. aşamaya kadar iskelede bekler</b>; denize açılmak ve hareket etmek 3. aşamada başlar. Denize açılmak ayrı bir temel hamledir: limandaki gemine dokun, limanın yanındaki ışıklı deniz alanlarından birine dokun.</p><p>Her kaptanın filosunda en fazla <b>${R.SHIP_MAX} gemi</b> olabilir.</p><p>Abluka altındaki limandan gemi üretilemez ve gemi denize açılamaz.</p>` },
      { t: 'Gemi Hareketi', h: `<p><b>Gemi hareketi 3. aşamada açılır.</b> Gemine dokun: gidebileceği alanlar <b>mavi</b>, saldırabileceği hedefler <b>kırmızı</b> ışıklanır. Mavi bir alana dokunursan gemi oraya gider. Gemi bir hamlede en fazla <b>${R.MOVE_RANGE} bağlantılı altıgen</b> ilerler.</p><ul><li>Adaların üzerinden geçemez.</li><li>Başka geminin bulunduğu alana giremez, dolu alanlardan geçemez.</li><li>Rakibin limanını kendi limanı gibi kullanamaz.</li></ul><h3>Rakip adasına giriş</h3><p>Rakip bir adanın kıyı sularına giren gemi, sahibinin <b>bir sonraki turunda</b> geri çekilmek zorundadır. Gemine dokunduğunda çıkan <b>⟲ Geri çek</b> düğmesi gemiyi en yakın güvenli alana götürür. Geri çekilmezse oyundan çıkarılır ve o geminin puanı (−5) kaybedilir. Abluka uygulayan gemi bu yükümlülükten muaftır. Oradayken saldırı yapan gemi bir tur daha kalabilir.</p>` },
      { t: 'Deniz Savaşı', h: `<p>3. aşamada gemine dokun ve kırmızı ışıklı hedefe dokun:</p><ul><li><b>Rakip gemi:</b> hemen yanındaki (komşu altıgendeki) gemiye ateş açarsın.</li><li><b>Kıyı saldırısı:</b> gemin rakip adanın kıyı sularına geldiğinde o adadaki ev, yol, iskele ya da tersaneye ateş açabilirsin. Savunulmazsa yapı hasar alır, sahibi o yapının puanını kaybeder, sen +${R.POINTS.sabotaj} puan kazanırsın.</li><li>Hedef korunuyorsa (Koruma Kalkanı, Filo Koruması, Kıyı Savunması ya da rakip Güçlü Savunma’yı kullanırsa) saldırı boşa çıkar: saldıran bir sonraki turunda temel hamle hakkını kaybeder ve Ceza kartı çeker; savunan Ödül kartı kazanır. Ekranda hangi savunmaya takıldığın yazar.</li></ul>` },
      { t: 'Hasar ve Onarım', h: `<p>Saldırıya uğrayan yapı <b>hasar alır</b>: puanı düşer ve zafer koşuluna sayılmaz. Yapının üstünde “🔧 hasarlı · N tur” yazar.</p><ul><li><b>Acil Onarım</b> kartıyla her türlü yapını (ev, yol, iskele, tersane) onarabilirsin; puanın geri gelir.</li><li>Hasarlı yapı <b>${R.REPAIR_TURNS} tur içinde onarılmazsa yıkılır</b>; yeniden inşa etmen gerekir.</li></ul>` },
      { t: 'Gemiler Nasıl Batar?', h: `<p>Her geminin <b>${R.SHIP_HP} canı</b> vardır; geminin üstündeki yeşil çubuk kalan canı gösterir.</p><h3>Bir gemi iki şekilde batar</h3><ul><li><b>İki isabet:</b> rakip gemisi yanına gelip ateş ettiğinde her başarılı atış 1 can götürür (çubuk kırmızıya döner, yelkenler yırtılır). Canı 0 olan gemi batar. Batıran kaptan <b>+${R.POINTS.batirma}</b>, gemisini kaybeden <b>${R.POINTS.kayip}</b> puan alır.</li><li><b>Rakip kıyısında kalmak:</b> rakip adanın kıyı sularına giren gemi, sahibinin bir sonraki turunda geri çekilmezse oyundan çıkarılır (${R.POINTS.kayip} puan). Geminin yanında ⟲ işareti bu uyarıdır. Oradayken saldırı yapan gemi bir tur daha kalabilir. Abluka yapan gemi ${R.BLOCKADE_TURNS} tur muaftır; abluka süresi bitince sahibinin bir sonraki turunda ayrılmazsa batar.</li></ul><h3>Batmaktan korunmak</h3><ul><li><b>Filo Koruması</b> ya da <b>Koruma Kalkanı</b> bir saldırıyı boşa çıkarır.</li><li>Elinde <b>Güçlü Savunma</b> varsa saldırıda sana sorulur; “Savun” dersen isabet olmaz.</li><li>Hasarlı gemi onarılamaz; 1 canı kalan gemiyi (kırmızı çubuk) çatışmadan uzak tut.</li><li>Yaralı gemini rakipten uzak tut: saldırı yalnızca yan yana gemiler arasında olur.</li></ul>` },
      { t: 'Liman Saldırısı ve Abluka', h: `<h3>Abluka</h3><p>3. aşamada gemin bir rakip limanının komşu deniz alanındayken gemine dokun, sonra o iskeleye dokun ve <b>Abluka</b>’yı seç. Abluka <b>${R.BLOCKADE_TURNS} tur</b> sürer; bu sürede o limandan gemi üretilemez ve gemi denize açılamaz. Gemi uzaklaşınca, batınca ya da süre dolunca abluka biter. <b>Süre dolunca abluka yapan gemi, sahibinin bir sonraki turunda rakip kıyısından ayrılmazsa batar</b> (−5) ve aynı gemi kıyıdan ayrılmadan yeniden abluka kuramaz. Abluka altındaki limanda zincir ve kırmızı sancak görünür.</p><h3>Deniz Ablukası kartı</h3><p>Normal ablukadan farklıdır: seçilen rakip gemi sonraki deniz hamlesini yapamaz.</p><h3>Liman Baskını</h3><p>Gemin rakip adanın kıyısındaysa rakibin iskelesine saldırırsın; savunulmazsa iskele hasar alır.</p>` },
      { t: 'Çevrim İçi Oyuna Katılma', h: `<ol><li>Ana menüde <b>Oda Oluştur</b>’u seç ve oyuncu sayısını belirle.</li><li>Oda kodunu, davet bağlantısını ya da odaya özel QR kodu arkadaşlarınla paylaş.</li><li>Arkadaşların kendi telefonlarından, tabletlerinden ya da bilgisayarlarından <b>Oyuna Katıl</b> ile kodu yazar ya da QR kodu okutur. Aynı Wi-Fi ağında olmanız gerekmez.</li><li>Herkes hazır olduğunda oda sahibi <b>Denize Açıl</b>’a basar.</li></ol><p>Bağlantın koparsa oyun silinmez. Aynı cihazdan “Kayıtlı Oyuna Devam Et” ile kartların, yapıların ve puanınla geri dönersin.</p>` },
    ];
    return list;
  }
  let bookIdx = 0;
  function openBook(fromGame) { app.returnToGame = !!fromGame; bookIdx = 0; renderBook(); app.show('book'); }
  function bookSingle() { return app.settings.bookSingle || innerWidth < 760 || innerHeight > innerWidth; }
  function renderBook(dir) {
    const ps = pages(), single = bookSingle(); $('#book').classList.toggle('single', single);
    document.documentElement.style.setProperty('--book-fs', app.settings.bookFs + 'px');
    const show = (node, i) => { if (i >= ps.length) { node.innerHTML = '<div style="height:100%;display:flex;align-items:center;justify-content:center;opacity:.5"><img src="assets/logo.png" style="width:60%"></div>'; return; } node.innerHTML = `<div class="pcontent"><h2>${ps[i].t}</h2>${ps[i].h}</div><div class="pnum">— ${i + 1} —</div>`; node.scrollTop = 0; };
    const L = $('#page-left'), Rp = $('#page-right'), f = $('#page-flip');
    clearTimeout(renderBook.t); f.getAnimations().forEach(x => x.cancel()); f.className = 'flipper hidden'; f.innerHTML = ''; L.classList.remove('under-shadow'); Rp.classList.remove('under-shadow');
    if (dir && !single) {
      // 3B sayfa çevirme: yaprak sırttan kalkar, döner ve öbür sayfaya kapanır.
      // Ön yüzde eski sayfa, arka yüzde yeni sayfa vardır; kıvrımda ışık ve gölge oluşur, yazılar hiçbir an ters görünmez.
      const tmp = document.createElement('div'); const html = i => { show(tmp, i); return tmp.innerHTML; };
      const oldHtml = (dir > 0 ? Rp : L).innerHTML, newHtml = html(dir > 0 ? bookIdx : bookIdx + 1);
      if (dir > 0) show(Rp, bookIdx + 1); else show(L, bookIdx);
      const fwd = dir > 0, D = 900;
      f.className = 'leaf3d' + (fwd ? '' : ' back-dir');
      f.innerHTML = `<div class="lf-face lf-front page ${fwd ? 'right' : 'left'}">${oldHtml}<i class="lf-light"></i></div><div class="lf-face lf-back page ${fwd ? 'left' : 'right'}">${newHtml}<i class="lf-light"></i></div>`;
      const under = fwd ? Rp : L; under.classList.add('under-shadow');
      const ang = fwd ? -180 : 180;
      const anim = f.animate([
        { transform: 'rotateY(0deg) translateZ(0)' },
        { transform: `rotateY(${ang * 0.25}deg) translateZ(6px) skewY(${fwd ? -1.5 : 1.5}deg)`, offset: 0.25 },
        { transform: `rotateY(${ang * 0.5}deg) translateZ(10px) skewY(0deg)`, offset: 0.5 },
        { transform: `rotateY(${ang * 0.78}deg) translateZ(5px) skewY(${fwd ? 1.2 : -1.2}deg)`, offset: 0.78 },
        { transform: `rotateY(${ang}deg) translateZ(0)` },
      ], { duration: D, easing: 'cubic-bezier(.45,.1,.35,1)', fill: 'forwards' });
      f.querySelectorAll('.lf-front .lf-light').forEach(l => l.animate([{ opacity: 0 }, { opacity: .55, offset: .48 }, { opacity: .7 }], { duration: D, fill: 'forwards' }));
      f.querySelectorAll('.lf-back .lf-light').forEach(l => l.animate([{ opacity: .7 }, { opacity: .5, offset: .52 }, { opacity: 0 }], { duration: D, fill: 'forwards' }));
      under.animate([{ '--sh': 0 }, { '--sh': 1, offset: .5 }, { '--sh': 0 }], { duration: D });
      renderBook.t = setTimeout(() => { if (fwd) show(L, bookIdx); else show(Rp, bookIdx + 1); under.classList.remove('under-shadow'); anim.cancel(); f.className = 'flipper hidden'; f.innerHTML = ''; }, D + 30);
    } else if (dir && single) {
      // Tek sayfa (telefon): eski sayfa sol kenarından kalkıp açılır, altından yeni sayfa görünür
      const oldHtml = L.innerHTML; show(L, bookIdx);
      f.className = 'leaf3d single-leaf' + (dir > 0 ? '' : ' back-dir'); f.innerHTML = `<div class="lf-face lf-front page left">${oldHtml}<i class="lf-light" style="background:linear-gradient(90deg,rgba(40,20,5,0),rgba(40,20,5,.35))"></i></div>`;
      const a = f.animate([{ transform: 'rotateY(0deg)' }, { transform: `rotateY(${dir > 0 ? -95 : 95}deg)` }], { duration: 560, easing: 'cubic-bezier(.5,.05,.6,1)', fill: 'forwards' });
      f.querySelector('.lf-light').animate([{ opacity: 0 }, { opacity: .8 }], { duration: 560, fill: 'forwards' });
      renderBook.t = setTimeout(() => { a.cancel(); f.className = 'flipper hidden'; f.innerHTML = ''; }, 600);
    } else { show(L, bookIdx); if (!single) show(Rp, bookIdx + 1); }
    $('#book-num').textContent = single ? `${bookIdx + 1} / ${ps.length}` : `${bookIdx + 1}–${Math.min(bookIdx + 2, ps.length)} / ${ps.length}`;
    $('#book-toc').innerHTML = ps.map((p, i) => `<button data-i="${i}">${p.t}</button>`).join('');
    $$('#book-toc button').forEach(b => b.onclick = () => { bookIdx = single ? +b.dataset.i : (+b.dataset.i) & ~1; renderBook(1); SND.play('cardFlip'); });
  }
  $('#book-next').onclick = () => { const step = bookSingle() ? 1 : 2; if (bookIdx + step < pages().length) { bookIdx += step; renderBook(1); SND.play('cardFlip'); } };
  $('#book-prev').onclick = () => { const step = bookSingle() ? 1 : 2; if (bookIdx > 0) { bookIdx = Math.max(0, bookIdx - step); renderBook(-1); SND.play('cardFlip'); } };
  $('#font-plus').onclick = () => { app.settings.bookFs = Math.min(30, app.settings.bookFs + 2); app.saveSettings(); renderBook(); };
  $('#font-minus').onclick = () => { app.settings.bookFs = Math.max(14, app.settings.bookFs - 2); app.saveSettings(); renderBook(); };
  $('#book-mode').onclick = () => { app.settings.bookSingle = !app.settings.bookSingle; app.saveSettings(); renderBook(); };
  addEventListener('resize', () => { if (app.screen === 'book') renderBook(); });
  app.openBook = openBook;

  // ------------------------------------------------------------ UYGULAMALI EĞİTİM
  // İlk oyundan önce eğitim: oyuncu isterse “Eğitimi Geç” ile doğrudan seçtiği oyuna geçer
  // Her oyun başlangıcında önce eğitim gelir; oyuncu “Eğitimi Geç” ile atlar ya da “Bir daha gösterme” ile kapatır
  function firstTutorial(next) { if (app.settings.tutorialNever) return next(); startTutorial(next); }
  app.finishTutorial = function (done) {
    app.settings.tutorialDone = true; app.saveSettings(); if (app.tutorial) app.tutorial.end(); app.tutorial = null;
    const next = app.afterTutorial; app.afterTutorial = null; app.toMenu(); if (next) setTimeout(next, 60);
  };
  function startTutorial(next) {
    app.afterTutorial = typeof next === 'function' ? next : null;
    const p = profile();
    const ctrl = new NET.LocalGame({ tutorial: true, players: [{ name: p.name || 'Çırak Kaptan', portrait: p.portrait, faction: p.faction, banner: p.banner }, { name: 'Gölge Kaptan', faction: (p.faction + 2) % 4, portrait: 6, banner: (p.faction + 2) % 4, isAI: true }], aiDelay: 500 });
    // Eğitim rakibi pasif: yalnızca turu geçirir. Eğitimdeki işlemler kaydedilmez.
    ctrl.kickAI = function () { if (this.aiTimer || this.state.winner != null) return; if (!this.state.players[this.state.turn.p].isAI) return; this.aiTimer = setTimeout(() => { this.aiTimer = null; if (this.destroyed) return; const r = R.apply(this.state, this.state.turn.p, { type: 'endTurn' }); this.emit(r.events); }, 500); };
    { const st = ctrl.state; st.players[0].hand.forEach(k => st.decks[1].push(k)); st.players[0].hand = ['s1_yol_engeli', 's1_guclu_savunma']; st.decks[1] = ['s1_cifte_insaat'].concat(st.decks[1].filter(k => k !== 's1_cifte_insaat' && k !== 's1_yol_engeli' && k !== 's1_guclu_savunma'));
      st.decks.odul = ['o_koruma_kalkani'].concat(st.decks.odul.filter(k => k !== 'o_koruma_kalkani')); const fix = []; Object.keys(R.CARDS).forEach(k => { const c = R.CARDS[k]; const have = R.DECK_IDS.reduce((t, d) => t + st.decks[d].filter(x => x === k).length + st.discard[d].filter(x => x === k).length, 0) + st.players.reduce((t, p) => t + p.hand.filter(x => x === k).length, 0); for (let i = have; i < c.copies; i++) st.decks[c.deck].push(k); }); } // eğitim: çekilecek kart Çifte İnşaat
    app.ui.stop(); app.ctrl = ctrl; app.tutorial = new Tutorial(ctrl); app.history = ['menu']; app.show('game', false);
    app.ui.start(ctrl, { tutorial: app.tutorial });
  }
  function Tutorial(ctrl) {
    this.ctrl = ctrl; this.i = 0; const ui = app.ui, self = this;
    const at = sel => () => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top }; };
    const cellAt = fn => () => { const c = fn(); if (c == null) return null; const p = ui.board.cellScreen(c); const r = document.getElementById('board').getBoundingClientRect(); return { x: p.x + r.left, y: p.y + r.top - 10 }; };
    const st = () => ctrl.state, me = () => st().players[0];
    const freeCell = type => R.buildableCells(st(), 0, type)[0];
    const myShip = () => st().ships.find(s => s.owner === 0);
    const force = fn => { fn(st()); ctrl.emit([]); };
    this.steps = [
      { t: 'Hoş geldin kaptan! Ben Kaptan Rüzgâr. Oyuna başlamadan önce sana kısaca nasıl oynandığını göstereceğim. İstersen aşağıdaki <b>“Eğitimi Geç”</b> düğmesiyle doğrudan oyuna geçebilirsin.<br>Burası <b>senin adan</b>. Ortadaki Issız Ada kimsenin değildir, gemiler onun üzerinden geçemez.', next: true, focus: true },
      { t: 'Her turda <b>bir temel hamle</b> yaparsın. Alttaki <b>Ev</b> minyatürüne dokun, sonra adanda <b>parlayan bir alana dokun</b>. (Sürükleyerek de kurabilirsin.)', arrow: at('.mini[data-type="ev"]'), until: a => a.type === 'build' && a.kind === 'ev' },
      { t: 'Harika! İlk evin yükseldi ve <b>+2 puan</b> kazandın. Puanın üstteki kaptan panelinde görünür.', arrow: at('.pl.me .score'), next: true },
      { t: 'Bu tur temel hamleni yaptın. Turu bitirmek için <b>gemi çanına</b> dokun.', arrow: at('#bell'), until: a => a.type === 'endTurn' },
      { t: 'Rakip turunu geçti. Şimdi <b>Yol</b>’a dokun, sonra adanda parlayan bir alana dokun (+1 puan).', arrow: at('.mini[data-type="yol"]'), until: a => a.type === 'build' && a.kind === 'yol' },
      { t: 'Çanı çalarak turu bitir.', arrow: at('#bell'), until: a => a.type === 'endTurn' },
      { t: '<b>Kartlar hakkında üç kural:</b><br>1) Her turunda <b>isteğe bağlı olarak 1 kart</b> çekebilirsin; çekmek zorunda değilsin.<br>2) Elinde <b>en fazla 4 kart</b> tutabilirsin. Elin doluyken kart çekersen önce birini bırakırsın.<br>3) Bir strateji kartını kullanmak, o turun <b>ana hamlesi</b> yerine geçer: ya bir yapı kurarsın ya da bir kart oynarsın. (“Hamlesiz” yazan kartlar ana hamleni harcamaz.)', arrow: at('#hand'), next: true },
      { t: 'Şimdi kart çekme zamanı. Destenin en üstteki kartını <b>tut ve kendine doğru çek</b>. Yeterince çekmeden bırakırsan kart geri döner ve hakkın harcanmaz.', arrow: at('#deck'), until: a => a.type === 'draw' },
      { t: 'Kart döndü ve eline geçti: <b>Çifte İnşaat</b>. Bu tur ana hamlen olarak bu kartı kullan. Alttaki <b>Kartların</b> destesine dokun, Çifte İnşaat’ın altındaki <b>Kullan</b>’a bas; adanda alanlar ışıklanır. <b>Işıklı bir alana dokun</b>, yapı türünü seç; sonra ikinci alana dokun. Bir ev ve bir yol kurarsan 1. aşamayı tamamlarsın!', arrow: at('.hand-card[data-card="s1_cifte_insaat"], .hand-pack'), until: a => a.type === 'card' },
      { t: 'Kartta yazan hamle yapıldı: iki yapı birden kuruldu. Kart kullanmak bu turun <b>ana hamlesiydi</b>; artık başka yapı kuramazsın. Çanı çal.', arrow: at('#bell'), until: a => a.type === 'endTurn', after: () => { if (me().stage < 2) force(s => { const p = s.players[0]; const need = R.STAGE_GOALS[1]; const c = R.counts(s, 0); ['ev', 'yol'].forEach(k => { for (let n = c[k]; n < need[k]; n++) { const cell = R.buildableCells(s, 0, k)[0]; s.structures.push({ id: s.nextId++, owner: 0, type: k, cell, disabled: 0 }); p.score += R.POINTS[k]; } }); p.stage = 2; p.score += 2; }); } },
      { t: '2. aşamadasın! <b>İskele</b>’ye dokun, sonra kıyıda parlayan bir alana dokun.', arrow: at('.mini[data-type="liman"]'), until: a => a.type === 'build' && a.kind === 'liman' },
      { t: 'Aşama geçişinde bir <b>Ödül kartı</b> çektin; ödüller hemen uygulanır. Şimdi turu bitir.', arrow: at('#bell'), until: a => a.type === 'endTurn' },
      { t: '<b>Tersane</b>’ye dokun, sonra iskelenin yanında parlayan alana dokun. Tersane gemi üretir.', arrow: at('.mini[data-type="tersane"]'), until: a => a.type === 'build' && a.kind === 'tersane' },
      { t: 'Turu bitir.', arrow: at('#bell'), until: a => a.type === 'endTurn' },
      { t: 'İskele ve tersanen hazır. <b>Gemi</b>’ye dokun: tersanede yeni bir gemi yapılır (+5). Gemi önce limanda bekler.', arrow: at('.mini[data-type="gemi"]'), until: a => a.type === 'produce' },
      { t: 'Turu bitir. Gemiler <b>3. aşamada</b> denize açılır; eğitim için seni şimdi 3. aşamaya taşıyacağız.', arrow: at('#bell'), until: a => a.type === 'endTurn', after: () => force(s => { s.players[0].stage = 3; }) },
      { t: 'Artık <b>3. aşamadasın</b>: gemiler denize açılabilir. Limandaki <b>gemine dokun</b>, sonra ışıklanan deniz alanlarından birine dokun: gemi denize açılır.', arrow: cellAt(() => { const s = myShip(); if (!s) return null; const pt = st().structures.find(x => x.id === s.inPort); return pt ? pt.cell : s.cell; }), until: a => a.type === 'launch' },
      { t: 'Gemin denizde! Turu bitir.', arrow: at('#bell'), until: a => a.type === 'endTurn', after: () => force(s => { s.players[0].stage = 3; const sh = s.ships.find(x => x.owner === 0); const free = R.neighbors(sh.cell).find(n => R.isSea(n) && !R.shipAt(s, n)); s.players[1].hand = []; s.ships.push({ id: s.nextId++, owner: 1, hp: 1, cell: free, inPort: null, shield: 0, frozen: 0, slow: 0, safe: 0, mustRetreat: false, retreatTurn: 0, blockading: null }); }) },
      { t: 'Geminin yanına hasarlı bir <b>rakip gemi</b> geldi. <b>Gemine dokun</b>: gidebileceği yerler mavi, hedefler kırmızı ışıklanır. Kırmızı ışıklı rakip gemiye dokun. Gemiler 2 dayanıklılığa sahiptir; batırmak +2 puan kazandırır.', arrow: cellAt(() => myShip() && myShip().cell), until: a => a.type === 'attack' },
      { t: 'Top ateşi! Gemi battı. <b>Savunma</b> kartları (Güçlü Savunma, Filo Koruması, Kıyı Savunması) gemilerini ve yapılarını korur: korunan hedefe saldıran kaptan bir sonraki turunda temel hamle hakkını kaybeder, savunan kaptan bir <b>Ödül kartı</b> kazanır, saldıran ise bir <b>Ceza kartı</b> çeker. Gemiler hareket ederken en fazla <b>${R.MOVE_RANGE} altıgen</b> gider; rakip adanın kıyısına yanaşınca oradaki yapılara da ateş açabilirsin; rakip kıyısına giren gemi bir sonraki turunda geri çekilmelidir.', next: true },
      { t: '<b>Zafer koşulu:</b> aynı anda en az 3 ev, 3 yol, 1 liman, 1 tersane, 3 gemi, ${R.WIN.saldiri} başarılı saldırı, ${R.WIN.abluka} abluka ve ${R.WIN.puan} puan. Her hamle için <b>${R.TURN_SECONDS} saniyen</b> var; süre dolarsa sıra geçer (Ayarlar’dan kapatılabilir). Sağdaki görev göstergesi ilerlemeni gösterir. Eğitim burada bitiyor; bu eğitimdeki hamleler gerçek oyuna aktarılmaz. “Eğitimi Bitir”e bastığında seçtiğin oyuna geçeceksin. İyi rüzgârlar kaptan!', arrow: at('#goals'), next: true, last: true },
    ];
    $('#guide').classList.remove('hidden', 'mini'); $('.guide-portrait').innerHTML = Art.portrait(2, 2);
    $('.guide-portrait').onclick = () => $('#guide').classList.toggle('mini'); $('.guide-portrait').title = 'Anlatımı küçült / aç';
    // Telefonda oyuncu oyuna dokununca anlatım küçülür (yeni adımda yeniden açılır)
    if (!app._guideAuto) { app._guideAuto = true; document.addEventListener('pointerdown', ev => { if (!app.tutorial || !(innerHeight < 500 || innerWidth < 600)) return; if (ev.target.closest('#guide')) return; if (ev.target.closest('#board, #tray, #hud')) $('#guide').classList.add('mini'); }, true); }
    const smallG = innerHeight < 500 || innerWidth < 600;
    $('#guide-skip').textContent = app.afterTutorial ? (smallG ? 'Eğitimi Geç ›' : 'Eğitimi Geç, Oyuna Başla ›') : 'Eğitimi Geç';
    $('#guide-skip').onclick = () => app.finishTutorial(false);
    let nv = $('#guide-never'); if (!nv) { nv = document.createElement('button'); nv.id = 'guide-never'; nv.className = 'mini-btn'; $('#guide-skip').before(nv); }
    nv.textContent = 'Bir daha gösterme'; nv.classList.toggle('hidden', !app.afterTutorial);
    nv.onclick = () => { app.settings.tutorialNever = true; app.saveSettings(); app.finishTutorial(false); };
    $('#guide-next').onclick = () => this.advance();
    this.show();
    this.timer = setInterval(() => this.place(), 200);
  }
  Tutorial.prototype.show = function () {
    const s = this.steps[this.i]; $('#guide').classList.remove('mini'); $('#guide-text').innerHTML = s.t; $('#guide-next').classList.toggle('hidden', !s.next); $('#guide-next').textContent = s.last ? 'Eğitimi Bitir' : 'Devam';
    if (s.focus) setTimeout(() => app.ui.board.focusIsland(this.ctrl.state.players[0].island, app.ui.board.minZoom() * 1.8), 300);
    this.place();
  };
  Tutorial.prototype.place = function () { const s = this.steps[this.i]; const a = $('#guide-arrow'); const p = s && s.arrow ? s.arrow() : null; if (!p) { a.classList.add('hidden'); return; } a.classList.remove('hidden'); a.style.left = p.x + 'px'; a.style.top = p.y + 'px'; };
  Tutorial.prototype.advance = function () {
    const s = this.steps[this.i]; if (s.after) s.after();
    if (s.last) { app.finishTutorial(true); return; }
    this.i++; SND.play('reward'); this.show();
  };
  Tutorial.prototype.onAction = function (a) { const s = this.steps[this.i]; if (s && s.until && s.until(a)) setTimeout(() => this.advance(), a.type === 'card' || a.type === 'attack' ? 1500 : 500); };
  Tutorial.prototype.onView = function () { };
  Tutorial.prototype.end = function () { clearInterval(this.timer); $('#guide').classList.add('hidden'); $('#guide-arrow').classList.add('hidden'); };

  // ------------------------------------------------------------ ana ekran: boyalı kapağın üzerine gerçekçi ışık efektleri
  (function menuFx() {
    const cv = $('#menu-fx'); if (!cv) return; const x = cv.getContext('2d');
    const SW = 1920, SH = 1097; let lastW = 0, lastH = 0, posX = .5, posY = .5; const SUN = { x: 828, y: 548 }, LAMPS = [{ x: 266, y: 476 }, { x: 302, y: 470 }, { x: 556, y: 436 }];
    const glit = Array.from({ length: 160 }, () => { const nearSun = Math.random() < 0.6; return { x: nearSun ? SUN.x + (Math.random() - 0.5) * 120 : 430 + Math.random() * 570, y: 575 + Math.random() * (nearSun ? 220 : 160), p: Math.random() * 6.28, s: 0.6 + Math.random() * 1.6 }; });
    const flies = Array.from({ length: 26 }, () => ({ x: Math.random(), y: 0.45 + Math.random() * 0.5, v: 0.004 + Math.random() * 0.01, ph: Math.random() * 6, r: 1 + Math.random() * 1.8 }));
    const birds = Array.from({ length: 4 }, (_, i) => ({ x: Math.random(), y: 0.12 + Math.random() * 0.22, v: 0.012 + Math.random() * 0.01, ph: Math.random() * 6, sz: 5 + i * 2 }));
    function frame(t) {
      requestAnimationFrame(frame); if (app.screen !== 'menu' || document.hidden) return;
      const dpr = Math.min(devicePixelRatio || 1, 2), W = cv.clientWidth, H = cv.clientHeight;
      if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
      x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
      // .menu-bg: inset -4%, cover, sahne.jpg (kapağın yazısız kısmı: kapak 24,428 → 976,972)
      if (W !== lastW || H !== lastH) { lastW = W; lastH = H; const bp = getComputedStyle($('.menu-bg')).backgroundPosition.split(' ').map(v => parseFloat(v) / 100); posX = isNaN(bp[0]) ? .5 : bp[0]; posY = isNaN(bp[1]) ? .5 : bp[1]; }
      let bw = W * 1.08, bh = H * 1.08, sc = Math.max(bw / SW, bh / SH), ox = -W * 0.04 + (bw - SW * sc) * posX, oy = -H * 0.04 + (bh - SH * sc) * posY;
      const K = 1920 / 952; const P = (px, py) => ({ x: ox + (px - 24) * K * sc, y: oy + (py - 428) * K * sc }); const T = t / 1000; sc *= K;
      // güneş huzmesi
      const sp = P(SUN.x, SUN.y); x.globalCompositeOperation = 'screen';
      for (let k = 0; k < 5; k++) { const a = -2.2 + k * 0.32 + Math.sin(T * 0.2 + k) * 0.03; const g = x.createLinearGradient(sp.x, sp.y, sp.x + Math.cos(a) * 900 * sc, sp.y + Math.sin(a) * 900 * sc); g.addColorStop(0, 'rgba(255,200,130,.10)'); g.addColorStop(1, 'rgba(255,200,130,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(sp.x, sp.y); x.lineTo(sp.x + Math.cos(a - 0.05) * 1200 * sc, sp.y + Math.sin(a - 0.05) * 1200 * sc); x.lineTo(sp.x + Math.cos(a + 0.05) * 1200 * sc, sp.y + Math.sin(a + 0.05) * 1200 * sc); x.closePath(); x.fill(); }
      // su parıltıları
      glit.forEach(g => { const a = Math.max(0, Math.sin(T * 2.2 * g.s + g.p)); if (a < 0.55) return; const q = P(g.x + Math.sin(T * 0.6 + g.p) * 4, g.y); const r = (a - 0.55) * 2.2; x.fillStyle = `rgba(255,236,190,${r})`; x.fillRect(q.x - g.s * sc * 3, q.y, g.s * sc * 6, Math.max(1, sc * 1.2)); });
      // fener ışıkları
      LAMPS.forEach((l, i) => { const q = P(l.x, l.y); const f = 0.75 + Math.sin(T * 9 + i * 2) * 0.08 + Math.sin(T * 23 + i) * 0.05; const r = 46 * sc * f; const g = x.createRadialGradient(q.x, q.y, 0, q.x, q.y, r); g.addColorStop(0, `rgba(255,210,120,${0.55 * f})`); g.addColorStop(1, 'rgba(255,150,60,0)'); x.fillStyle = g; x.beginPath(); x.arc(q.x, q.y, r, 0, 7); x.fill(); });
      // ateş böcekleri / kıvılcımlar: yavaşça yükselir, yanıp söner
      flies.forEach(f => { f.y -= f.v / 60; if (f.y < 0.3) { f.y = 0.95; f.x = Math.random(); } const fx = (f.x + Math.sin(T * 0.7 + f.ph) * 0.01) * W, fy = f.y * H, a = 0.35 + 0.65 * Math.max(0, Math.sin(T * 2.4 + f.ph)); const g = x.createRadialGradient(fx, fy, 0, fx, fy, f.r * 5); g.addColorStop(0, `rgba(255,220,140,${a})`); g.addColorStop(1, 'rgba(255,170,60,0)'); x.fillStyle = g; x.beginPath(); x.arc(fx, fy, f.r * 5, 0, 7); x.fill(); });
      x.globalCompositeOperation = 'source-over';
      // uzak kuş siluetleri
      birds.forEach(b => { b.x += b.v / 60; if (b.x > 1.1) { b.x = -0.1; b.y = 0.1 + Math.random() * 0.25; } const bx = b.x * W, by = b.y * H + Math.sin(T * 0.8 + b.ph) * 8, f = Math.sin(T * 7 + b.ph) * b.sz * 0.5;
        x.strokeStyle = 'rgba(30,18,24,.75)'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(bx - b.sz, by - f); x.quadraticCurveTo(bx - b.sz * 0.4, by - b.sz * 0.3, bx, by); x.quadraticCurveTo(bx + b.sz * 0.4, by - b.sz * 0.3, bx + b.sz, by - f); x.stroke(); });
    }
    requestAnimationFrame(frame);
  })();

  // ------------------------------------------------------------ başlangıç
  refreshContinue();
  const qp = new URLSearchParams(location.search); const room = qp.get('oda');
  if (room) { history.replaceState(null, '', location.pathname); firstTutorial(() => online('katil', room.toUpperCase())); }
  window.IssizApp = app;
})();
