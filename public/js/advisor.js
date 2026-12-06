/* ISSIZ ADA — Kaptanın Danışmanı
   Sırası gelen oyuncuya: ne yapması gerektiğini, bu hamlede neler yapabileceğini
   ve her hamlenin sonucunun ne olacağını anlatır. Yalnızca oyuncunun kendi
   görünümünü (gizli bilgiler olmadan) kullanır. */
(function () {
  const R = window.IssizRules, AI = window.IssizAI;
  const P = R.POINTS;
  const TN = { ev: 'Ev', yol: 'Yol', liman: 'İskele', tersane: 'Tersane', gemi: 'Gemi', puan: 'Puan' };
  const ICON = { draw: '🂠', build: '🏠', produce: '⛵', launch: '⚓', move: '🧭', attack: '💥', blockade: '⛓', card: '📜', token: '🎁', endTurn: '🔔', choose: '🔍', goal: '🎯', wait: '⏳' };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const UNLOCK = { 1: 'iskele, tersane ve gemi üretimi açılır', 2: 'deniz savaşları, abluka ve saldırılar açılır' };

  function cardWhy(v, me, k) {
    const t = v.turn, p = v.players[me], c = R.CARDS[k];
    if (c.reactive) return 'Tepki kartı: sana saldırıldığında kullanmak isteyip istemediğin sorulur.';
    if (c.free ? t.freeUsed : t.cardUsed) return c.free ? 'Bu tur zaten hamle harcamayan bir kart kullandın.' : 'Bu tur zaten bir strateji kartı kullandın.';
    if (p.fx.cardBlocked) return 'Tedarik Kesintisi: bu tur kart kullanamazsın.';
    if (t.drawnAfterBase && t.drawnKey === k) return 'Temel hamleden sonra çektiğin kartı bu tur kullanamazsın.';
    if (!c.free && t.actions <= 0) return 'Temel hamle hakkın kalmadı.';
    if (c.deck > p.stage) return c.deck + '. bölümde açılır.';
    return null;
  }
  function needBase(v) { return v.turn.actions <= 0 ? (v.turn.lostAction && !v.turn.usedAny ? 'Başarısız saldırı cezası: bu tur temel hamle yok.' : 'Temel hamle hakkın kalmadı.') : null; }
  function isl(v, me) { return R.ISLANDS[v.players[me].island].name; }
  function goalLeft(v, me) {
    return R.goalsFor(v, me).filter(g => g.have < g.need).map(g => g.k === 'puan' ? (g.need - g.have) + ' puan' : g.k === 'saldiri' ? (g.need - g.have) + ' başarılı saldırı' : g.k === 'abluka' ? (g.need - g.have) + ' abluka' : (g.need - g.have) + ' ' + TN[g.k].toLocaleLowerCase('tr'));
  }
  function goalAfter(v, me, kind) {
    const g = R.goalsFor(v, me).find(x => x.k === kind); if (!g) return '';
    return g.have < g.need ? ` · hedef ${g.have + 1}/${g.need}` : ' · bu hedef zaten tamam';
  }

  // Bir hamlenin oyuncu diliyle açıklaması: ne yapılır, sonucu ne olur
  function describe(v, me, a) {
    const p = v.players[me];
    switch (a.type) {
      case 'choose': return { ic: ICON.choose, t: 'Keşif: açılan kartlardan birini seç', r: 'Seçtiğin kart eline gelir, diğeri destenin altına gider.' };
      case 'draw': return { ic: ICON.draw, t: 'Desteden kart çek', r: `Eline ${p.stage}. bölüm kartı gelir. Temel hamleden önce çekersen aynı tur kullanabilirsin.`, how: 'Destedeki üst kartı yukarı sürükle.' };
      case 'build': return { ic: ICON.build, t: `${isl(v, me)}'na ${TN[a.kind].toLocaleLowerCase('tr')} kur`, r: `+${P[a.kind]} puan${goalAfter(v, me, a.kind)}.`, how: `Alt raftaki ${TN[a.kind]} minyatürünü adandaki ışıklı alana sürükle.` };
      case 'produce': return { ic: ICON.produce, t: 'Tersanende gemi üret', r: `+${P.gemi} puan${goalAfter(v, me, 'gemi')}. Gemi iskelede bekler; sonra denize açabilirsin.`, how: 'Alt raftaki Gemi minyatürünü iskelene sürükle.' };
      case 'launch': return { ic: ICON.launch, t: 'İskeledeki gemini denize aç', r: 'Gemi iskelenin yanındaki denize çıkar; sonraki turlarda hareket edip saldırabilir.', how: 'İskeledeki gemine dokun, ışıklı deniz alanına dokun.' };
      case 'move': return { ic: ICON.move, t: 'Gemini hareket ettir', r: `En fazla ${R.MOVE_RANGE} deniz birimi ilerler. Rakip gemiye ya da rakip kıyısındaki bir yapıya yanaşırsan ateş açabilirsin.`, how: 'Gemine dokun, mavi ışıklı bir alana dokun.' };
      case 'attack': {
        const tg = v.ships.find(s => s.id === a.target); const own = tg ? v.players[tg.owner].name : 'rakip';
        const sink = tg && tg.hp <= 1;
        return { ic: ICON.attack, t: `${own} kaptanın gemisine ateş aç`, r: (sink ? `Gemi batar: +${P.batirma} puan, ${own} −5 puan kaybeder.` : 'Gemi 1 hasar alır (2 hasarda batar).') + ' Savunulursa: sonraki tur temel hamleni kaybedersin, Ceza kartı çekersin ve rakip Ödül kartı kazanır.', how: 'Gemine dokun, “Saldır”ı seç, rakip gemiye dokun.', risk: true };
      }
      case 'bombard': { const st = v.structures.find(x => x.id === a.struct); const own = st ? v.players[st.owner].name : 'rakip';
        return { ic: ICON.attack, t: `${own} kaptanın kıyısındaki ${st ? TN[st.type].toLocaleLowerCase('tr') : 'yapıya'} gemiden saldır`, r: `Savunulmazsa yapı hasar alır, puanı düşer, sen +${P.sabotaj} puan kazanırsın. Savunulursa Ceza kartı çekersin.`, how: 'Gemine dokun, kırmızı ışıklı rakip yapıya dokun.' }; }
      case 'blockade': return { ic: ICON.blockade, t: 'Rakip iskeleyi abluka altına al', r: 'Gemin orada kaldıkça rakip o iskeleden gemi üretemez ve denize açamaz.', how: 'Gemine dokun, rakip iskeleye dokun ve Abluka’yı seç.' };
      case 'card': { const c = R.CARDS[a.card]; return { ic: ICON.card, t: `${c.name} kartını oyna`, r: c.text + (c.free ? ' (Temel hamleni harcamaz.)' : ' (Temel hamleni kullanır.)'), how: 'Alttaki Kartların destesine dokun, kartın altındaki Kullan’a bas, sonra haritada ışıklanan yere dokun.', card: a.card }; }
      case 'token': { const tk = p.tokens.find(x => x.id === a.token); return { ic: ICON.token, t: 'Ödül hakkını kullan' + (tk ? ': ' + R.CARDS[tk.src].name : ''), r: tokenResult(tk) + ' Tur bitince bu hak kaybolur.', how: 'Sol alttaki ödül mührüne dokun.' }; }
      case 'endTurn': return { ic: ICON.endTurn, t: 'Turu bitir', r: 'Bu tur yapabileceğin faydalı bir hamle kalmadı; sıra sonraki kaptana geçer.', how: 'Sağ alttaki zile bas.' };
    }
    return { ic: '•', t: a.type, r: '' };
  }
  function tokenResult(tk) {
    if (!tk) return '';
    if (tk.kind === 'build') return 'Hamle harcamadan 1 ' + tk.types.map(x => TN[x].toLocaleLowerCase('tr')).join('/') + ' kurarsın.';
    if (tk.kind === 'produce') return `Hamle harcamadan 1 gemi üretirsin (+${P.gemi}).`;
    if (tk.kind === 'move') return 'Hamle harcamadan bir gemini hareket ettirirsin.';
    if (tk.kind === 'trade') return 'Bir rakiple 1 kart takas edersin.';
    return '';
  }

  // Bu hamlede yapılabilecek her şey: durum + sonuç
  function options(v, me) {
    const t = v.turn, p = v.players[me], out = [];
    const nb = needBase(v);
    // kart çekme
    let dw = t.drawn ? 'Bu tur kart çektin.' : t.cardUsed ? 'Kart oynadıktan sonra çekilemez.' : null;
    const left = v.deckCount ? v.deckCount[p.stage] : null;
    out.push({ ic: ICON.draw, t: 'Kart çek', why: dw, r: `${p.stage}. bölüm destesinden 1 kart${left != null ? ' (destede ' + left + ' kart)' : ''}. Elin ${R.HAND_LIMIT} kartı geçemez; doluysa birini bırakırsın.` + (!dw && t.usedAny ? ' Şimdi çekersen bu tur oynayamazsın.' : '') });
    // inşa
    ['ev', 'yol', 'liman', 'tersane'].forEach(k => {
      if (p.stage < 2 && (k === 'liman' || k === 'tersane')) { out.push({ ic: ICON.build, t: TN[k] + ' kur', why: '2. bölümde açılır.', r: `+${P[k]} puan.` }); return; }
      const why = nb || R.buildBlockReason(v, me, k) || (R.buildableCells(v, me, k).length ? null : (k === 'tersane' ? 'Önce bir iskelenin yanında boş alan gerekir.' : k === 'liman' ? 'Kıyıda boş alan kalmadı.' : 'Adanda boş alan kalmadı.'));
      out.push({ ic: ICON.build, t: TN[k] + ' kur', why, r: `+${P[k]} puan${goalAfter(v, me, k)}.` });
    });
    // gemi
    if (p.stage >= 2) {
      out.push({ ic: ICON.produce, t: 'Gemi üret', why: nb || R.canProduce(v, me), r: `+${P.gemi} puan${goalAfter(v, me, 'gemi')}; gemi iskelende bekler.` });
      const ships = R.playerShips(v, me);
      const inPort = ships.filter(s => s.cell == null);
      if (inPort.length) out.push({ ic: ICON.launch, t: 'Gemiyi denize aç', why: nb || R.shipMoveBlock(v, inPort[0]) || (R.launchCells(v, inPort[0]).length ? null : 'İskelenin önündeki deniz dolu.'), r: 'Gemi denize çıkar; hareket edip saldırabilir hale gelir.' });
      const sea = ships.filter(s => s.cell != null);
      if (sea.length) {
        const mv = sea.find(s => !R.shipMoveBlock(v, s));
        out.push({ ic: ICON.move, t: 'Gemi hareket ettir', why: nb || (mv ? null : R.shipMoveBlock(v, sea[0])), r: `En fazla ${R.MOVE_RANGE} deniz birimi.` });
        if (p.stage >= 3) {
          const targets = []; sea.forEach(s => R.neighbors(s.cell).forEach(n => { const o = R.shipAt(v, n); if (o && o.owner !== me) targets.push(o); }));
          out.push({ ic: ICON.attack, t: 'Rakip gemiye saldır', why: nb || (targets.length ? null : 'Yanında rakip gemi yok; önce yaklaş.'), r: `1 hasar verir; batırırsan +${P.batirma}. Savunulursa hamle kaybedip Ceza kartı çekersin; rakip Ödül kazanır.`, risk: true });
          const bl = sea.some(s => R.blockadeTargets(v, s).length);
          out.push({ ic: ICON.blockade, t: 'Abluka kur', why: nb || (bl ? null : 'Gemin bir rakip iskelenin yanında değil.'), r: 'Rakip o iskeleden gemi üretemez, denize açamaz.' });
        }
      }
    } else out.push({ ic: ICON.produce, t: 'Gemi üret', why: '2. bölümde açılır.', r: `+${P.gemi} puan.` });
    // kartlar
    p.hand.forEach(k => { const c = R.CARDS[k]; out.push({ ic: ICON.card, t: c.name + (c.free ? ' · hamlesiz' : c.reactive ? ' · tepki' : ''), why: cardWhy(v, me, k), r: c.text, card: k }); });
    // ödül hakları
    p.tokens.forEach(tk => out.push({ ic: ICON.token, t: 'Ödül: ' + R.CARDS[tk.src].name, why: null, r: tokenResult(tk) + ' Tur sonunda kaybolur.' }));
    // turu bitir
    const nxt = v.players[(me + 1) % v.players.length];
    out.push({ ic: ICON.endTurn, t: 'Turu bitir', why: null, r: `Sıra ${esc(nxt.name)} kaptana geçer.` + (p.tokens.length ? ' Kullanmadığın ödül hakları kaybolur!' : '') + (t.actions > 0 && !nb ? ' Temel hamleni kullanmadın.' : '') });
    return out;
  }

  function suggest(v, me) {
    if (!AI) return null;
    try { const a = AI.nextAction(v, me); return a ? describe(v, me, a) : null; } catch (e) { return null; }
  }

  function build(v, me) {
    const t = v.turn, p = v.players[me];
    if (v.winner != null) return null;
    const head = []; let body = '';
    const gl = goalLeft(v, me);
    const goalTxt = p.stage < 3
      ? (gl.length ? `${p.stage + 1}. bölüme geçmek için: <b>${gl.join(', ')}</b> daha. Geçince +${P.asama} puan ve bir Ödül kartı alırsın; ${UNLOCK[p.stage]}.` : 'Bölüm hedefin tamam!')
      : (gl.length ? `Kazanmak için: <b>${gl.join(', ')}</b> daha. (3 ev, 3 yol, 1 iskele, 1 tersane, 3 gemi, ${R.WIN.saldiri} saldırı, ${R.WIN.abluka} abluka ve ${R.WIN.puan} puan)` : 'Zafer koşullarının hepsi tamam!');
    if (t.p !== me) {
      const cur = v.players[t.p];
      const def = p.hand.some(k => R.CARDS[k].reactive);
      return { short: `⏳ Sıra ${cur.name} kaptanda`, html: `<div class="adv-now">${ICON.wait} Sıra <b>${esc(cur.name)}</b> kaptanda. Bekle; kartlarına dokunup inceleyebilirsin.</div>
        <div class="adv-goal">${ICON.goal} ${goalTxt}</div>` + (def ? `<div class="adv-note">🛡 Elinde Güçlü Savunma var: sana saldırılırsa kullanmak isteyip istemediğin sorulacak; savunursan Ödül kartı kazanırsın.</div>` : '') };
    }
    if (v.choice && v.choice.p === me) return { short: '🔍 Keşif seçimi bekliyor', html: `<div class="adv-now">${ICON.choose} Açılan kartlardan birini seç. Seçtiğin eline gelir, diğeri destenin altına gider.</div>` };
    const nb = needBase(v);
    head.push(`<span class="${nb ? 'off' : 'on'}">Temel hamle: ${nb ? 'yok' : t.actions + ' hak'}</span>`);
    head.push(`<span class="${t.drawn || t.cardUsed ? 'off' : 'on'}">Kart çekme: ${t.drawn ? 'yapıldı' : t.cardUsed ? 'kapalı' : 'var'}</span>`);
    head.push(`<span class="${t.cardUsed ? 'off' : 'on'}">Strateji kartı: ${t.cardUsed ? 'kullanıldı' : '1 hak'}</span>`);
    const sg = suggest(v, me);
    body += `<div class="adv-now">Sıra sende, kaptan! <span class="adv-chips">${head.join('')}</span></div>`;
    body += `<div class="adv-goal">${ICON.goal} ${goalTxt}</div>`;
    if (sg) body += `<div class="adv-sug${sg.risk ? ' risk' : ''}"><div class="adv-sh">Danışmanın önerisi</div><div class="adv-st">${sg.ic} ${esc(sg.t)}</div><div class="adv-sr">→ ${esc(sg.r)}</div>${sg.how ? `<div class="adv-how">Nasıl: ${esc(sg.how)}</div>` : ''}</div>`;
    const ops = options(v, me);
    const ok = ops.filter(o => !o.why), no = ops.filter(o => o.why);
    body += `<div class="adv-sh">Bu hamlede yapabileceklerin</div><ul class="adv-list">` + ok.map(o => `<li class="ok${o.risk ? ' risk' : ''}"><b>${o.ic} ${esc(o.t)}</b><span>→ ${o.r}</span></li>`).join('') + `</ul>`;
    if (no.length) body += `<details class="adv-no"><summary>Şu an yapamadıkların (${no.length})</summary><ul class="adv-list">` + no.map(o => `<li class="no"><b>${o.ic} ${esc(o.t)}</b><span>${esc(o.why)}</span></li>`).join('') + `</ul></details>`;
    return { short: sg ? `🧭 Öneri: ${sg.t}` : '🧭 Sıra sende', html: body };
  }

  window.IssizAdvisor = { build, describe, options };
})();
