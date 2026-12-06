/* ISSIZ ADA — Yapay Zekâ Kaptan (sürüm 2)
 * Gerçek oyuncularla aynı kurallara tabidir: yalnızca kendi görünümünü kullanır (rakip kartları ve deste gizli),
 * her aday hamleyi kural motorunda deneyerek seçer. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./rules.js'));
  else root.IssizAI = factory(root.IssizRules);
})(typeof self !== 'undefined' ? self : this, function (R) {
  'use strict';
  function value(s, pi) {
    const p = s.players[pi];
    if (s.winner === pi) return 1e6; if (s.winner != null) return -1e6;
    const c = R.counts(s, pi, true);
    let v = p.score * 1.2 + p.stage * 14;
    const goal = p.stage < 3 ? R.STAGE_GOALS[p.stage] : R.WIN;
    Object.keys(goal).forEach(k => { if (k !== 'puan') v += Math.min(c[k], goal[k]) * 8; });
    Object.keys(R.WIN).forEach(k => { if (k !== 'puan') v += Math.min(c[k], R.WIN[k]) * 3; });
    if (p.stage === 3 && Object.keys(R.WIN).every(k => k === 'puan' || c[k] >= R.WIN[k])) v += p.score * 1.5; // yapılar tamamsa puana yüklen
    if (p.fx.bonusAction) v += 6; if (p.fx.endBonus) v += p.fx.endBonus * 3; if (p.fx.guard) v += 3;
    v += p.tokens.length * 4;
    R.playerShips(s, pi).forEach(sh => {
      v += sh.hp * 1.5 + (sh.shield ? 2 : 0);
      if (sh.cell != null) {
        const enemies = s.ships.filter(o => o.owner !== pi && o.cell != null && s.players[o.owner].stage >= 3 && R.hexDist(o.cell, sh.cell) <= 3);
        if (enemies.length && !sh.shield) v -= enemies.length * (sh.hp === 1 ? 5 : 2);
        const canHit = p.stage >= 3 && R.bombardTargets(s, sh).length > 0;
        if (sh.mustRetreat && sh.blockading == null) v -= (sh.retreatTurn < s.turn.n ? 25 : canHit ? 0 : 4);
        if (canHit && c.saldiri < R.WIN.saldiri) v += 6;
        if (sh.blockading != null) v += 6;
        if (p.stage >= 3 && c.abluka < R.WIN.abluka && !sh.noBlockade) { const ports = s.structures.filter(x => x.owner !== pi && x.type === 'liman'); if (ports.length) { const d = Math.min(...ports.map(x => R.hexDist(x.cell, sh.cell))); v += Math.max(0, 36 - d * 6); if (R.blockadeTargets(s, sh).length) v += 8; } }
        if (p.stage >= 3 && c.saldiri < R.WIN.saldiri) { const rs = s.structures.filter(x => x.owner !== pi && !x.damaged); if (rs.length) { const d = Math.min(...rs.map(x => R.hexDist(x.cell, sh.cell))); v += Math.max(0, 40 - d * 4); } }
        if (p.stage >= 3) { const near = s.ships.filter(o => o.owner !== pi && o.cell != null); if (near.length) { const d = Math.min(...near.map(o => R.hexDist(o.cell, sh.cell))); v += Math.max(0, 6 - d) * 0.8; } }
      } else if (sh.inPort != null) v -= 1;
    });
    s.players.forEach(o => { if (o.idx !== pi) { v -= o.score * 1.2; o.idx !== pi && s.ships.filter(x => x.owner === o.idx && (x.frozen || x.slow)).forEach(() => { v += 1; }); if (o.fx.roadBlocked || o.fx.blockType) v += 1.5; } });
    if (p.penaltySkip) v -= 8;
    return v;
  }
  function bestCells(s, pi, type, taken, k) {
    let cells = R.buildableCells(s, pi, type, taken);
    const coast = R.MAP.coast[s.players[pi].island];
    if (type === 'liman') cells.sort((a, b) => R.neighbors(b).filter(R.isSea).length - R.neighbors(a).filter(R.isSea).length);
    else if (type !== 'tersane') cells.sort((a, b) => (coast.includes(a) ? 1 : 0) - (coast.includes(b) ? 1 : 0));
    return cells.slice(0, k || 2);
  }
  function needTypes(s, pi) {
    const c = R.counts(s, pi, true), p = s.players[pi]; const goal = p.stage < 3 ? R.STAGE_GOALS[p.stage] : R.WIN;
    const types = p.stage < 2 ? ['ev', 'yol'] : ['liman', 'tersane', 'ev', 'yol'];
    const lack = types.filter(t => (c[t] || 0) < (goal[t] || 0)); return lack.concat(types.filter(t => !lack.includes(t)));
  }
  function seaMoves(s, ship, range) { return Object.keys(R.reachable(s, ship, range)).map(Number); }
  function cardOptions(s, pi, key) {
    const p = s.players[pi], out = [], rivals = s.players.filter(o => o.idx !== pi).sort((a, b) => b.score - a.score);
    const mine = R.playerShips(s, pi).filter(x => x.cell != null), theirShips = s.ships.filter(x => x.owner !== pi && x.cell != null);
    const need = needTypes(s, pi);
    const two = (allowed) => { const a = need.find(t => allowed.includes(t)) || allowed[0]; const c1 = bestCells(s, pi, a, null, 1)[0]; if (c1 == null) return null; const b = need.filter(t => allowed.includes(t))[1] || a; const c2 = bestCells(s, pi, b, [{ type: a, cell: c1 }], 1)[0]; return c2 == null ? null : [{ type: a, cell: c1 }, { type: b, cell: c2 }]; };
    switch (key) {
      case 's1_insaat_destegi': case 's1_asama_odulu': case 's3_hizli_gemi_uretimi': case 's3_cifte_uretim': case 's3_deniz_kesfi': out.push({}); break;
      case 's1_yol_engeli': rivals.slice(0, 1).forEach(r => out.push({ target: r.idx })); break;
      case 's2_insaat_gecikmesi': rivals.slice(0, 1).forEach(r => ['liman', 'tersane', 'ev'].forEach(k => out.push({ target: r.idx, kind: k }))); break;
      case 's1_yapi_sabotaji': s.structures.filter(x => x.owner !== pi && !x.damaged && ['ev', 'yol'].includes(x.type)).slice(0, 6).forEach(x => out.push({ struct: x.id })); break;
      case 's2_yapi_sabotaji': case 's3_yapi_sabotaji': s.structures.filter(x => x.owner !== pi && !x.damaged).sort((a, b) => R.POINTS[b.type] - R.POINTS[a.type]).slice(0, 6).forEach(x => out.push({ struct: x.id })); break;
      case 's1_yol_genisletme': { const c1 = bestCells(s, pi, 'yol', null, 4); for (const a of c1) { const b = R.neighbors(a).find(n => R.buildableCells(s, pi, 'yol', [{ type: 'yol', cell: a }]).includes(n)); if (b != null) { out.push({ builds: [{ type: 'yol', cell: a }, { type: 'yol', cell: b }] }); break; } } break; }
      case 's1_acil_onarim': case 's2_acil_onarim': case 's3_acil_onarim': R.playerStructs(s, pi).filter(x => x.damaged).forEach(x => out.push({ struct: x.id })); break;
      case 's1_cifte_insaat': { const b = two(['ev', 'yol']); if (b) out.push({ builds: b }); break; }
      case 's1_hizli_insaat': ['ev', 'yol'].forEach(k => { const c = bestCells(s, pi, k, null, 1)[0]; if (c != null) out.push({ kind: k, cell: c }); }); break;
      case 's2_hizli_insaat': ['liman', 'tersane'].forEach(k => { const c = bestCells(s, pi, k, null, 1)[0]; if (c != null) out.push({ kind: k, cell: c }); }); break;
      case 's2_gemi_uretim_destegi': { const pt = R.productionPort(s, pi); if (pt) R.neighbors(pt.cell).filter(n => R.isSea(n) && !R.shipAt(s, n)).slice(0, 2).forEach(c => out.push({ cell: c })); break; }
      case 's2_kiyi_savunmasi': R.playerStructs(s, pi).filter(x => (x.type === 'liman' || x.type === 'tersane') && !x.shield).forEach(x => out.push({ struct: x.id })); break;
      case 's3_hizli_seyir': mine.forEach(sh => seaMoves(s, sh, R.MOVE_RANGE + 2).forEach(c => out.push({ ship: sh.id, cell: c }))); break;
      case 's3_ek_manevra': mine.forEach(sh => seaMoves(s, sh, R.MOVE_RANGE).forEach(c => out.push({ ship: sh.id, cells: [c] }))); break;
      case 's3_rota_degisikligi': mine.forEach(sh => seaMoves(s, sh, R.MOVE_RANGE).slice(0, 6).forEach(c => R.neighbors(c).filter(n => R.isSea(n) && !R.shipAt(s, n)).forEach(x => out.push({ ship: sh.id, cell: c, extra: x })))); break;
      case 's3_filo_hareketi': if (mine.length) { const mv = []; mine.slice(0, 2).forEach(sh => { const c = seaMoves(s, sh, R.MOVE_RANGE)[0]; if (c != null) mv.push({ ship: sh.id, cell: c }); }); if (mv.length) out.push({ moves: mv }); } break;
      case 's3_guvenli_gecis': case 's3_filo_korumasi': mine.forEach(sh => out.push({ ship: sh.id })); break;
      case 's3_deniz_ablukasi': case 's3_gemi_engeli': theirShips.forEach(sh => out.push({ ship: sh.id })); break;
      case 's3_liman_baskini': s.structures.filter(x => x.type === 'liman' && x.owner !== pi && !x.damaged).forEach(pt => mine.filter(sh => R.MAP.zone[s.players[pt.owner].island].includes(sh.cell)).forEach(sh => out.push({ ship: sh.id, port: pt.id }))); break;
    }
    return out;
  }
  function candidates(s, pi) {
    const out = [], p = s.players[pi];
    ['ev', 'yol', 'liman', 'tersane'].forEach(t => bestCells(s, pi, t, null, 2).forEach(cell => out.push({ type: 'build', kind: t, cell })));
    out.push({ type: 'produce' });
    R.playerShips(s, pi).forEach(sh => {
      if (sh.inPort != null) R.launchCells(s, sh).slice(0, 3).forEach(cell => out.push({ type: 'launch', ship: sh.id, cell }));
      if (sh.cell != null) {
        seaMoves(s, sh, R.moveRange(s, sh, R.MOVE_RANGE)).forEach(cell => out.push({ type: 'move', ship: sh.id, cell }));
        s.ships.filter(o => o.owner !== pi && o.cell != null && R.neighbors(sh.cell).includes(o.cell)).forEach(o => out.push({ type: 'attack', ship: sh.id, target: o.id }));
        R.blockadeTargets(s, sh).forEach(pt => out.push({ type: 'blockade', ship: sh.id, port: pt.id }));
        if (p.stage >= 3) R.bombardTargets(s, sh).forEach(st => out.push({ type: 'bombard', ship: sh.id, struct: st.id }));
      }
    });
    p.hand.forEach(k => { if (R.CARDS[k].reactive) return; cardOptions(s, pi, k).forEach(params => out.push({ type: 'card', card: k, params })); });
    return out;
  }
  function riskyAttack(s, a, pi) { // görünen kalkanlara saldırma (rakip eli görünmez: Güçlü Savunma riski bilinmez)
    let victim = null, target = null;
    if (a.type === 'attack') { target = s.ships.find(x => x.id === a.target); victim = target && target.owner; }
    if (a.type === 'bombard') { target = s.structures.find(x => x.id === a.struct); victim = target && target.owner; }
    if (a.type === 'card' && a.params && a.params.struct && /sabotaji/.test(a.card)) { target = s.structures.find(x => x.id === a.params.struct); victim = target && target.owner; }
    if (a.type === 'card' && a.card === 's3_liman_baskini') { target = s.structures.find(x => x.id === a.params.port); victim = target && target.owner; }
    if (victim == null) return false;
    return !!(s.players[victim].fx.guard || (target && target.shield));
  }
  function tokenAction(s, pi, tk) {
    const p = s.players[pi];
    if (tk.kind === 'build') { for (const k of needTypes(s, pi)) { if (!tk.types.includes(k)) continue; const c = bestCells(s, pi, k, null, 1)[0]; if (c != null) return { type: 'token', token: tk.id, params: { kind: k, cell: c } }; } }
    if (tk.kind === 'produce' && !R.canProduce(s, pi)) return { type: 'token', token: tk.id, params: {} };
    if (tk.kind === 'move') { const sh = R.playerShips(s, pi).find(x => x.cell != null && !R.shipMoveBlock(s, x)); if (sh) { const c = seaMoves(s, sh, R.moveRange(s, sh, R.MOVE_RANGE))[0]; if (c != null) return { type: 'token', token: tk.id, params: { ship: sh.id, cell: c } }; } }
    if (tk.kind === 'trade' && p.hand.length) { const r = s.players.find(o => o.idx !== pi && o.handCount > 0); if (r) return { type: 'token', token: tk.id, params: { target: r.idx, give: p.hand.find(k => R.CARDS[k].deck !== p.stage) || p.hand[0] } }; }
    return null;
  }
  const AGGRO = 14;
  function nextAction(fullState, pi, opts) {
    const s = R.viewFor(fullState, pi), p = s.players[pi], t = s.turn;
    if (s.winner != null) return null;
    if (s.reaction) return s.reaction.victim === pi ? { type: 'react', use: true } : null; // elinde Güçlü Savunma varsa savunur
    if (t.p !== pi) return null;
    if (s.choice && s.choice.p === pi) { const names = p.hand.map(R.nameOf); const o = s.choice.options.filter(k => !names.includes(R.nameOf(k))); if (!o.length || p.hand.length >= R.HAND_LIMIT) return { type: 'endTurn' }; const pick = o.find(k => R.CARDS[k].deck <= p.stage && !R.CARDS[k].reactive) || o[0]; return { type: 'choose', pick }; }
    for (const tk of p.tokens) { const a = tokenAction(s, pi, tk); if (a && !R.test(s, pi, a)) return a; }
    if (!t.drawn && !t.cardUsed && !t.usedAny) { const a = { type: 'draw' }; if (p.hand.length >= R.HAND_LIMIT) a.discard = p.hand.find(c => R.CARDS[c].deck !== p.stage && !R.CARDS[c].reactive) || p.hand.find(c => !R.CARDS[c].reactive) || p.hand[0]; return a; }
    let best = null, bv = value(s, pi) - 0.5;
    for (const a of candidates(s, pi)) {
      if (riskyAttack(s, a, pi)) continue;
      const free = a.type === 'card' && R.CARDS[a.card].free;
      if (t.actions <= 0 && !free) continue;
      const w = R.clone(s); w.decks = {}; w.discard = {}; R.DECK_IDS.forEach(d => { w.decks[d] = []; w.discard[d] = []; }); w.rng = 7;
      const res = R.apply(w, pi, a); if (!res.ok) continue;
      let v = value(w, pi);
      if (a.type === 'card') v -= free ? 0.3 : 1.5;
      if (a.card === 's3_deniz_kesfi') v += 3;
      // Saldırgan kaptan: rakibe zarar veren hamleler öne çıkar (oyun daha çekişmeli)
      const cs = R.counts(s, pi, true), needAtk = cs.saldiri < R.WIN.saldiri, needBlk = cs.abluka < R.WIN.abluka;
      if (a.type === 'bombard' || a.type === 'attack' || (a.type === 'card' && R.CARDS[a.card].cat === 'saldiri' && a.card !== 's3_deniz_ablukasi')) v += needAtk ? AGGRO : AGGRO * 0.35;
      if ((a.type === 'blockade' && !s.ships.some(x => x.id === a.ship && x.blockading != null)) || a.card === 's3_deniz_ablukasi') v += needBlk ? 14 : 2; // abluka kaptanların sık başvurduğu bir taktik
      if (opts && opts.noise) v += (Math.random() - 0.5) * opts.noise;
      if (v > bv) { bv = v; best = a; }
    }
    return best || { type: 'endTurn' };
  }
  return { nextAction, value, cardOptions };
});
