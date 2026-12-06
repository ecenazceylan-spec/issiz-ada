/* ISSIZ ADA — Oyun denetleyicileri
 * LocalGame : aynı cihazda (yerel çok oyunculu / yapay zekâya karşı / eğitim). Durum tarayıcıda saklanır.
 * OnlineGame: sunucuya bağlı gerçek çevrim içi oyun. Bütün kurallar sunucuda doğrulanır.
 * İkisi de aynı arayüzü sunar: onView(cb), send(action) -> Promise<{ok,error}>, me, kind */
(function () {
  'use strict';
  const R = window.IssizRules, AI = window.IssizAI;
  const SAVE_KEY = 'issiz-yerel-kayit', ONLINE_KEY = 'issiz-cevrimici';

  function LocalGame(opts) {
    this.kind = opts.tutorial ? 'egitim' : 'yerel';
    this.listeners = []; this.aiDelay = opts.aiDelay || 1000; this.noSave = !!opts.tutorial; this.noTimer = !!opts.tutorial || opts.turnTimer === false;
    if (opts.state) this.state = opts.state;
    else this.state = R.createGame({ seed: (Math.random() * 4294967295) >>> 0, players: opts.players });
    this.humans = this.state.players.filter(p => !p.isAI).map(p => p.idx);
    this.me = this.humans.includes(this.state.turn.p) ? this.state.turn.p : this.humans[0];
    this.hotseat = this.humans.length > 1;
    this.save();
  }
  LocalGame.prototype.view = function () { const v = R.viewFor(this.state, this.me); v.kind = 'game'; v.turnLeft = this.deadline && this.state.winner == null ? Math.max(0, this.deadline - Date.now()) : null; v.turnPaused = this.held ? this.held : null; v.conn = this.state.players.map(p => p.isAI ? 'ai' : 'on'); return v; };
  LocalGame.prototype.onView = function (cb) { this.listeners.push(cb); this.armTimer(); cb(this.view(), [], false); this.kickAI(); };
  LocalGame.prototype.emit = function (events) {
    const prevMe = this.me;
    if (this.humans.includes(this.state.turn.p)) this.me = this.state.turn.p;
    this.armTimer();
    const v = this.view();
    v.seatChanged = prevMe !== this.me;
    this.listeners.forEach(cb => cb(v, events || [], true));
  };
  LocalGame.prototype.send = function (action) {
    if (R.pendingActor(this.state) !== this.me && action.type !== 'noop') return Promise.resolve({ ok: false, error: this.state.reaction ? 'Rakibin savunma kararı bekleniyor.' : 'Sıra sende değil.' });
    const r = R.apply(this.state, this.me, action);
    if (r.ok) { this.save(); this.emit(r.events); this.kickAI(); }
    return Promise.resolve(r.ok ? { ok: true } : { ok: false, error: r.error });
  };
  LocalGame.prototype.kickAI = function () {
    if (this.aiTimer || this.state.winner != null) return;
    const p = this.state.players[R.pendingActor(this.state)]; if (!p.isAI) return;
    this.aiTimer = setTimeout(() => {
      this.aiTimer = null; if (this.destroyed || this.state.winner != null) return;
      const pi = R.pendingActor(this.state); if (!this.state.players[pi].isAI) return;
      const a = AI.nextAction(this.state, pi) || { type: 'endTurn' };
      let r = R.apply(this.state, pi, a); if (!r.ok) r = R.apply(this.state, pi, this.state.reaction && this.state.reaction.victim === pi ? { type: 'react', use: false } : { type: 'endTurn' });
      this.save(); this.emit(r.events); this.kickAI();
    }, this.aiDelay);
  };
  // Hamle süresi: insan kaptanın her hamlesi için 30 sn; dolarsa sıra kendiliğinden geçer
  LocalGame.prototype.armTimer = function () {
    const st = this.state; const ms = R.TURN_SECONDS * 1000;
    if (this.noTimer || this.destroyed || st.winner != null || st.reaction || st.players[st.turn.p].isAI) { clearTimeout(this.turnTimer); this.deadline = null; this.timerVer = null; return; }
    if (this.timerVer === st.version) return;
    this.held = false; clearTimeout(this.turnTimer); this.timerVer = st.version; this.deadline = Date.now() + ms; const ver = st.version;
    this.turnTimer = setTimeout(() => { if (this.destroyed || st !== this.state || st.version !== ver || st.winner != null || st.reaction) return; const r = R.apply(st, st.turn.p, { type: 'timeout' }); if (r.ok) { this.save(); this.emit(r.events); this.kickAI(); } }, ms + 400);
  };
  LocalGame.prototype.holdClock = function (on) {
    if (on && this.deadline && !this.held) { this.held = Math.max(0, this.deadline - Date.now()); clearTimeout(this.turnTimer); this.deadline = null; this.emit([]); }
    else if (!on && this.held != null && this.held !== false) { const left = Math.max(3000, this.held), st = this.state, ver = st.version; this.held = false; this.deadline = Date.now() + left;
      this.turnTimer = setTimeout(() => { if (this.destroyed || st !== this.state || st.version !== ver || st.winner != null || st.reaction) return; const r = R.apply(st, st.turn.p, { type: 'timeout' }); if (r.ok) { this.save(); this.emit(r.events); this.kickAI(); } }, left + 400); this.emit([]); }
  };
  LocalGame.prototype.save = function () { if (this.noSave) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify({ t: Date.now(), state: this.state })); } catch (e) { } };
  LocalGame.prototype.destroy = function () { this.destroyed = true; clearTimeout(this.aiTimer); clearTimeout(this.turnTimer); this.listeners = []; };
  LocalGame.saved = function () { try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); return s && s.state && s.state.winner == null ? s : null; } catch (e) { return null; } };
  LocalGame.clear = function () { try { localStorage.removeItem(SAVE_KEY); } catch (e) { } };

  // ----------------------------------------------------------------- çevrim içi
  function api(path, body) {
    return fetch(path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {})
      .then(r => r.json().then(j => Object.assign({ status: r.status }, j)).catch(() => ({ status: r.status, error: 'Sunucuya ulaşılamadı.' })))
      .catch(() => ({ status: 0, error: 'Sunucuya ulaşılamadı. İnternet bağlantını kontrol et.' }));
  }
  function OnlineGame(code, token) {
    this.kind = 'cevrimici'; this.code = code; this.token = token; this.listeners = []; this.view = null; this.me = null; this.connected = false;
    try { localStorage.setItem(ONLINE_KEY, JSON.stringify({ code, token, t: Date.now() })); } catch (e) { }
    this.connect();
  }
  OnlineGame.prototype.connect = function () {
    if (this.es) this.es.close();
    const es = new EventSource('/api/rooms/' + this.code + '/stream?token=' + encodeURIComponent(this.token)); this.es = es;
    es.onopen = () => { this.connected = true; this.listeners.forEach(cb => cb(this.view, [], false, 'baglandi')); };
    es.onmessage = (m) => {
      const v = JSON.parse(m.data); const prev = this.view; this.view = v; this.me = v.me;
      const isNew = prev && prev.kind === 'game' && v.kind === 'game' && v.version > prev.version;
      this.listeners.forEach(cb => cb(v, isNew ? (v.events || []) : [], !!isNew));
    };
    es.onerror = () => { this.connected = false; this.listeners.forEach(cb => cb(this.view, [], false, 'koptu')); };
  };
  OnlineGame.prototype.onView = function (cb) { this.listeners.push(cb); if (this.view) cb(this.view, [], false); };
  OnlineGame.prototype.send = function (action) {
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    return api('/api/rooms/' + this.code + '/action', { token: this.token, id, action }).then(r => r.ok ? { ok: true } : { ok: false, error: r.error || 'İşlem yapılamadı.' });
  };
  OnlineGame.prototype.holdClock = function (on) { api('/api/rooms/' + this.code + '/action', { token: this.token, id: 'h' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), action: { type: 'clockHold', on: !!on } }).catch(() => { }); };
  OnlineGame.prototype.lobby = function (op, extra) { return api('/api/rooms/' + this.code + '/lobby', Object.assign({ token: this.token, op }, extra || {})); };
  OnlineGame.prototype.destroy = function () { if (this.es) this.es.close(); this.listeners = []; };
  OnlineGame.create = function (profile, size, aiReplace) { return api('/api/rooms', Object.assign({ size, aiReplace }, profile)); };
  OnlineGame.join = function (code, profile, token) { return api('/api/rooms/' + code.toUpperCase() + '/join', Object.assign({ token }, profile)); };
  OnlineGame.info = function (code) { return api('/api/rooms/' + code.toUpperCase()); };
  OnlineGame.saved = function () { try { return JSON.parse(localStorage.getItem(ONLINE_KEY)); } catch (e) { return null; } };
  OnlineGame.clear = function () { try { localStorage.removeItem(ONLINE_KEY); } catch (e) { } };
  OnlineGame.available = function () { return location.protocol.startsWith('http') && !window.ISSIZ_OFFLINE; };

  window.IssizNet = { LocalGame, OnlineGame, api };
})();
