/* ISSIZ ADA — Bölüm geçiş sinematikleri ve zafer ekranı
 * Katmanlı (paralaks) özgün SVG sahneler; oyun durumunu değiştirmez, kapatılınca oyun aynen sürer. */
(function () {
  'use strict';
  const R = window.IssizRules, Art = window.IssizArt, SND = window.IssizAudio;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MINI = { ev: 'assets/mini_ev.png', yol: 'assets/mini_yol.png', liman: 'assets/mini_liman.png', tersane: 'assets/mini_tersane.png', gemi: 'assets/mini_gemi.png' };
  const VB = 'viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice"';
  const svg = (inner, defs) => `<svg xmlns="http://www.w3.org/2000/svg" ${VB}><defs>${defs || ''}</defs>${inner}</svg>`;

  function bigShip(x, y, s, flag, flip, opts) { return Art.ship(x, y, s, flag, flip, opts && opts.sails); }
  function islandSil(x, y, w, h, col, palms) {
    let d = `<path d="M${x - w / 2} ${y} C${x - w * 0.35} ${y - h * 0.6} ${x - w * 0.2} ${y - h} ${x} ${y - h} C${x + w * 0.18} ${y - h * 1.05} ${x + w * 0.3} ${y - h * 0.5} ${x + w / 2} ${y} Z" fill="${col}"/>`;
    if (palms) for (let i = 0; i < palms; i++) d += Art.palm(x - w * 0.25 + i * w * 0.18, y - h * 0.55 - (i % 2) * 8, 2.4);
    return d;
  }
  const waves = (y, col, op, n) => Array.from({ length: n || 6 }, (_, k) => `<path d="M0 ${y + k * 26} Q100 ${y - 10 + k * 26} 200 ${y + k * 26} T400 ${y + k * 26} T600 ${y + k * 26} T800 ${y + k * 26} T1000 ${y + k * 26} T1200 ${y + k * 26} T1400 ${y + k * 26} T1600 ${y + k * 26}" stroke="${col}" stroke-opacity="${op - k * 0.04}" stroke-width="3" fill="none"/>`).join('');

  const SCENES = {
    1: (pl) => ({ // gün doğumu, sisler arasından adalar, kıyıya yaklaşan yelkenliler, harita ve pusula
      sky: svg(`<rect width="1600" height="900" fill="url(#s1)"/><circle cx="1050" cy="560" r="260" fill="#ffd9a0" opacity=".25"/><circle cx="1050" cy="560" r="110" fill="#fff0c8"/>
        ${Array.from({ length: 7 }, (_, k) => `<ellipse cx="${200 + k * 220}" cy="${130 + (k % 3) * 50}" rx="${170 + k * 9}" ry="22" fill="#ffd2c0" opacity=".35"/>`).join('')}`,
        `<linearGradient id="s1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a2f5a"/><stop offset=".45" stop-color="#e9837a"/><stop offset=".7" stop-color="#ffc38a"/><stop offset="1" stop-color="#ffe2b0"/></linearGradient>`),
      far: svg(`${islandSil(330, 600, 560, 120, '#5a5a78')}${islandSil(820, 610, 380, 90, '#6a6684')}${islandSil(1340, 600, 520, 140, '#4e4e6c')}
        <rect y="590" width="1600" height="310" fill="url(#sea1)"/>${waves(610, '#ffe9c8', 0.35)}<path d="M900 600 L1200 600 L1100 900 L1000 900Z" fill="#fff2c8" opacity=".25"/>`,
        `<linearGradient id="sea1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c87a6a"/><stop offset="1" stop-color="#1f2f4a"/></linearGradient>`),
      near: svg(`${bigShip(420, 740, 3.2, R.FACTIONS[pl.faction].color)}${bigShip(1180, 700, 2.2, '#2a2a2a', true)}${bigShip(760, 680, 1.6, '#3a3a3a')}
        <g transform="translate(60,820) rotate(-6)"><rect width="380" height="150" fill="#e9d7a8"/><path d="M30 60 Q90 20 150 60 T290 50" stroke="#8a5a2a" stroke-width="4" fill="none"/><path d="M200 90 l14 -14 m-14 0 l14 14" stroke="#9b2a1f" stroke-width="4"/><circle cx="90" cy="100" r="22" fill="none" stroke="#6a4a24" stroke-width="3"/></g>${Art.compass(470, 860, 60)}`),
    }),
    2: (pl) => ({ // gelişmiş yerleşim, iskeleler, tersane, denize indirilecek gemi
      sky: svg(`<rect width="1600" height="900" fill="url(#s2)"/><circle cx="1300" cy="180" r="70" fill="#fff6d6"/><circle cx="1300" cy="180" r="160" fill="#fff6d6" opacity=".2"/>
        ${Array.from({ length: 5 }, (_, k) => `<ellipse cx="${150 + k * 320}" cy="${120 + (k % 2) * 60}" rx="150" ry="34" fill="#fff" opacity=".55"/>`).join('')}`,
        `<linearGradient id="s2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4b8fc6"/><stop offset=".7" stop-color="#bfe0ef"/><stop offset="1" stop-color="#f4ecd0"/></linearGradient>`),
      far: svg(`<path d="M0 560 C200 380 520 360 760 470 C900 520 1000 560 1080 600 L0 640Z" fill="#5f8a3e"/><path d="M0 600 C300 520 700 520 1080 600" stroke="#e8d39a" stroke-width="10" fill="none"/>
        ${[[180, 520], [300, 470], [420, 500], [540, 455], [650, 500]].map(([x, y], i) => `<g transform="translate(${x},${y}) scale(2.6)">${Art.house(0, 0, 1, ['#b4462c', '#9c3a24', '#8a4a2a'][i % 3]).replace(/^<g transform="translate\(0,0\) scale\(1\)">/, '<g>')}</g>`).join('')}
        <rect y="600" width="1600" height="300" fill="url(#sea2)"/>${waves(620, '#e8faff', 0.4)}`,
        `<linearGradient id="sea2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f9aa8"/><stop offset="1" stop-color="#0d3550"/></linearGradient>`),
      near: svg(`<g transform="translate(560,640) scale(3.2)">${Art.pier(0, 0, 1)}</g><g transform="translate(980,620) scale(3)">${Art.crane(0, 0, 1)}</g><g transform="translate(1180,610) scale(3)">${Art.ribs(0, 0, 1)}</g>
        ${Art.worker(900, 640, 3, true)}${Art.worker(1080, 640, 3, false)}${Art.worker(1300, 620, 3, true)}${bigShip(760, 780, 3, R.FACTIONS[pl.faction].color)}`),
    }),
    3: (pl) => ({ // karanlık gökyüzü, dalgalı deniz, karşı karşıya savaş gemileri, farklı sancaklar
      sky: svg(`<rect width="1600" height="900" fill="url(#s3)"/>${Array.from({ length: 6 }, (_, k) => `<ellipse cx="${k * 300}" cy="${140 + (k % 3) * 40}" rx="300" ry="90" fill="#1c1a24" opacity=".7"/>`).join('')}
        <path class="bolt" d="M980 0 L940 180 L990 180 L930 360" stroke="#e8f0ff" stroke-width="6" fill="none" opacity=".0"><animate attributeName="opacity" values="0;0;1;0;0;.8;0" dur="5s" repeatCount="indefinite"/></path>`,
        `<linearGradient id="s3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#14121c"/><stop offset=".6" stop-color="#4a3a40"/><stop offset="1" stop-color="#a0603a"/></linearGradient>`),
      far: svg(`<rect y="560" width="1600" height="340" fill="url(#sea3)"/>${waves(570, '#cfd8e0', 0.35, 10)}${islandSil(1400, 570, 400, 110, '#2a2a30')}`,
        `<linearGradient id="sea3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a4a5a"/><stop offset="1" stop-color="#0a141e"/></linearGradient>`),
      near: svg(`${bigShip(380, 760, 3.6, R.FACTIONS[pl.faction].color)}${bigShip(1220, 740, 3.4, '#7a7a7a', true)}${Art.flash(560, 740, 4)}${Art.flash(1050, 735, 3.5)}${Art.smoke(600, 720, 4)}${Art.smoke(1000, 715, 3.5)}
        <path d="M600 730 Q800 600 1040 720" stroke="#2a1a10" stroke-width="3" stroke-dasharray="8 12" fill="none"/>${waves(800, '#e8f0ff', 0.5, 4)}`),
    }),
  };
  const TEXTS = {
    1: '“Uzun süren bir deniz yolculuğunun ardından ufukta bilinmeyen topraklar belirdi. Yeni bir yaşamın kapıları açılıyor. Ancak bu topraklarda yalnız değilsin. Yerleşimini kur, yollarını oluştur ve kendi sancağını bu adanın geleceğine işle.”',
    2: '“Kurulan evler ve yollar artık yeni bir topluluğun temelini oluşturuyor. Ancak ufkun ötesinde keşfedilmeyi bekleyen denizler var. Limanlarını kur, tersanelerini hazırla ve ilk filonla okyanusun çağrısına cevap ver.”',
    3: '“Filon artık okyanusa açılmaya hazır. Takımadalarda barışın yerini rekabet almaya başlıyor. Limanlarını koru, gemilerini güçlendir ve rakiplerine karşı stratejini oluştur. Bu denizlerde yalnızca bir sancak üstün gelecek.”',
  };
  const ROMAN = { 1: 'I', 2: 'II', 3: 'III' };

  // Gerçekçi sahne: fiziksel oyunun boyalı kapak resmi, bölüme göre ışık; önde gerçek minyatür gemiler
  function realScene(stage, pl) {
    const col = R.FACTIONS[pl.faction].color;
    const grade = { 1: 'sepia(.25) saturate(1.15) hue-rotate(-12deg) brightness(1.02)', 2: 'saturate(1.05) brightness(1.18) hue-rotate(12deg) contrast(1.02)', 3: 'brightness(.5) saturate(.7) contrast(1.25) hue-rotate(190deg)' }[stage];
    const tint = { 1: 'linear-gradient(180deg, rgba(255,170,120,.28), rgba(80,40,90,.15))', 2: 'linear-gradient(180deg, rgba(120,190,255,.25), rgba(255,240,200,.1))', 3: 'linear-gradient(180deg, rgba(10,15,40,.55), rgba(60,20,20,.35))' }[stage];
    const ship = (l, b, w, flip, d) => `<div class="cship" style="left:${l}%;bottom:${b}%;width:${w}vmin;animation-delay:${d}s;${flip ? 'transform:scaleX(-1)' : ''}"><img src="assets/sprite_gemi.png" alt=""><span class="cflag" style="background:${col}"></span></div>`;
    const ships = stage === 1 ? ship(8, 6, 30, false, 0) + ship(62, 16, 16, false, 1) + ship(80, 20, 10, false, 2)
      : stage === 2 ? ship(10, 4, 34, false, 0) + `<img class="cprop" src="assets/sprite_tersane.png" style="right:6%;bottom:8%;width:26vmin"><img class="cprop" src="assets/sprite_liman.png" style="right:30%;bottom:4%;width:20vmin">`
      : ship(4, 4, 34, false, 0) + ship(64, 6, 30, true, .5) + `<div class="cflash" style="left:34%;bottom:20%"></div><div class="cflash" style="left:62%;bottom:22%;animation-delay:.7s"></div>`;
    if (stage === 1) return { sky: '<div class="csky1"></div><div class="cclouds"></div><div class="cband"></div>', far: '', near: ship(56, 10, 13, false, 0) + ship(70, 14, 8, false, 1) + ship(80, 16, 6, false, 2) };
    return { sky: `<div class="cpaint" style="filter:${grade}"></div><div class="ctint" style="background:${tint}"></div>${stage === 3 ? '<div class="cbolt"></div><div class="crain"></div>' : ''}`, far: '', near: ships };
  }
  let closeTimer = null;
  // Bölüm sahnesi: kapak resmi, bölüme özgü kadraj + ışık + hava efekti (tuval)
  const LOOK = {
    1: { pos: '50% 50%', org: '88% 28%', from: 'scale(1.55)', to: 'scale(1.85) translate(-2%, 1%)', grade: 'saturate(1.15) sepia(.18) hue-rotate(-10deg) brightness(1.03) contrast(1.04)', tint: 'radial-gradient(ellipse at 80% 35%, rgba(255,200,130,.35), transparent 55%), linear-gradient(180deg, rgba(60,30,80,.25), rgba(255,150,90,.12) 50%, rgba(10,5,15,.2))', fx: 'dawn' },
    2: { pos: '50% 50%', org: '12% 48%', from: 'scale(1.42)', to: 'scale(1.18) translate(2%, 0)', grade: 'saturate(1.12) brightness(1.06) contrast(1.05)', tint: 'radial-gradient(ellipse at 30% 40%, rgba(255,210,140,.22), transparent 60%), linear-gradient(180deg, rgba(255,200,120,.08), rgba(20,10,5,.15))', fx: 'harbor' },
    3: { pos: '50% 50%', org: '58% 45%', from: 'scale(1.04)', to: 'scale(1.2) translate(-1%, 1%)', grade: 'brightness(.62) saturate(.75) contrast(1.2) hue-rotate(175deg)', tint: 'linear-gradient(180deg, rgba(5,10,30,.55), rgba(20,25,50,.25) 45%, rgba(40,10,10,.35))', fx: 'storm' },
  };
  function startFx(cv, kind) {
    const ctx = cv.getContext('2d'); let W, H, raf, t0 = performance.now(), alive = true;
    const fit = () => { const d = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0); }; fit();
    const rnd = (a, b) => a + Math.random() * (b - a);
    const motes = Array.from({ length: kind === 'storm' ? 0 : 60 }, () => ({ x: Math.random(), y: rnd(.35, 1), r: rnd(.6, 2.2), s: rnd(.004, .015), p: Math.random() * 6 }));
    const rain = Array.from({ length: kind === 'storm' ? 260 : 0 }, () => ({ x: Math.random(), y: Math.random(), l: rnd(10, 26), v: rnd(.9, 1.6) }));
    const birds = Array.from({ length: kind === 'storm' ? 0 : 6 }, (_, i) => ({ x: rnd(-.2, .4), y: rnd(.08, .3), v: rnd(.012, .022), s: rnd(5, 10), p: Math.random() * 6 }));
    function frame(now) {
      if (!alive) return; const t = (now - t0) / 1000; ctx.clearRect(0, 0, W, H);
      if (kind === 'dawn' || kind === 'harbor') {
        // güneş huzmeleri
        const sx = kind === 'dawn' ? W * .82 : W * .7, sy = kind === 'dawn' ? H * .3 : H * .12;
        ctx.save(); ctx.globalCompositeOperation = 'screen';
        for (let i = 0; i < 7; i++) { const a = -2.2 + i * .22 + Math.sin(t * .2 + i) * .03; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(a) * W * 1.4, sy + Math.sin(a + 1.6) * H * 1.4); ctx.lineTo(sx + Math.cos(a + .06) * W * 1.4, sy + Math.sin(a + 1.66) * H * 1.4); ctx.closePath(); ctx.fillStyle = `rgba(255,215,150,${.035 + .02 * Math.sin(t * .7 + i)})`; ctx.fill(); }
        // su parıltısı ve toz zerreleri
        motes.forEach(m => { const x = ((m.x + t * m.s) % 1) * W, y = m.y * H, a = .25 + .35 * Math.sin(t * 2 + m.p); ctx.fillStyle = `rgba(255,236,190,${a})`; ctx.beginPath(); ctx.arc(x, y, m.r, 0, 7); ctx.fill(); });
        ctx.restore();
        // martılar
        ctx.strokeStyle = 'rgba(30,20,20,.7)'; ctx.lineWidth = 1.6;
        birds.forEach(b => { const x = ((b.x + t * b.v) % 1.3) * W, y = b.y * H + Math.sin(t + b.p) * 6, f = Math.sin(t * 6 + b.p) * b.s * .5; ctx.beginPath(); ctx.moveTo(x - b.s, y - f); ctx.quadraticCurveTo(x - b.s * .4, y - b.s * .5, x, y); ctx.quadraticCurveTo(x + b.s * .4, y - b.s * .5, x + b.s, y - f); ctx.stroke(); });
      } else {
        // yağmur
        ctx.strokeStyle = 'rgba(190,205,230,.32)'; ctx.lineWidth = 1;
        ctx.beginPath(); rain.forEach(r => { r.y += r.v * .016; if (r.y > 1.05) { r.y = -.05; r.x = Math.random(); } const x = r.x * W, y = r.y * H; ctx.moveTo(x, y); ctx.lineTo(x - r.l * .28, y + r.l); }); ctx.stroke();
        // ufukta top ateşi
        const k = (t * .7) % 1; if (k < .12) { const x = W * (.3 + .4 * ((Math.floor(t * .7) * 37) % 10) / 10), y = H * .48; const g = ctx.createRadialGradient(x, y, 0, x, y, 60); g.addColorStop(0, `rgba(255,220,150,${.8 * (1 - k / .12)})`); g.addColorStop(1, 'rgba(255,120,40,0)'); ctx.fillStyle = g; ctx.fillRect(x - 60, y - 60, 120, 120); }
      }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame); addEventListener('resize', fit);
    return () => { alive = false; cancelAnimationFrame(raf); removeEventListener('resize', fit); };
  }

  function chapter(stage, pl, rewards, view) {
    return new Promise(resolve => {
      const box = document.getElementById('cine'); const L = LOOK[stage]; const fac = R.FACTIONS[pl.faction];
      const goal = stage < 3 ? R.STAGE_GOALS[stage] : null;
      const NAMES = { ev: 'Ev', yol: 'Yol', liman: 'İskele', tersane: 'Tersane', gemi: 'Gemi' };
      const goalsHtml = stage === 3
        ? `<div class="cn-goals"><span class="cn-gl">Zafer için</span>${['ev', 'yol', 'liman', 'tersane', 'gemi'].map(k => `<div class="cn-gm"><img src="${MINI[k]}" alt=""><b>${R.WIN[k]}</b><i>${NAMES[k]}</i></div>`).join('')}<div class="cn-gm pts"><b>${R.WIN.saldiri}</b><i>💥 Saldırı</i></div><div class="cn-gm pts"><b>${R.WIN.abluka}</b><i>⛓ Abluka</i></div><div class="cn-gm pts"><b>${R.WIN.puan}</b><i>Puan</i></div></div>`
        : `<div class="cn-goals"><span class="cn-gl">Bölüm hedefi</span>${Object.keys(goal).map(k => `<div class="cn-gm"><img src="${MINI[k]}" alt=""><b>${goal[k]}</b><i>${NAMES[k]}</i></div>`).join('')}</div>`;
      const rw = (rewards || []); const dur = 14000;
      const unlock = { 1: 'Ev ve yol kurarak adana yerleş.', 2: 'Açıldı: iskele, tersane, gemi üretimi ve deniz yolları.', 3: 'Açıldı: deniz savaşları, liman baskınları, abluka ve sabotaj.' }[stage];
      box.innerHTML = `<div class="cn ${L.fx}${(rewards || []).length ? ' has-rw' : ''}" style="--kb-from:${L.from};--kb-to:${L.to};--dur:${dur}ms">
        <div class="cn-paint" style="background-position:${L.pos};transform-origin:${L.org};filter:${L.grade}"></div><div class="cn-tint" style="background:${L.tint}"></div>
        ${stage === 3 ? '<div class="cn-flash"></div><svg class="cn-bolt" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M62 0 L55 22 L60 22 L50 46 L56 46 L44 74" /></svg>' : ''}
        <canvas class="cn-fx"></canvas><div class="cn-vig"></div>
        <div class="cn-bar top"></div><div class="cn-bar bot"></div>
        <button class="mini-btn skip">Geç ›</button>
        <div class="cn-cap"><div class="pt" style="--fc:${fac.color}">${Art.portrait(pl.portrait, pl.faction)}</div><div><div class="nm">${/^kaptan\b/i.test(pl.name) ? "" : "Kaptan "}${esc(pl.name)}</div><div class="fc" style="color:${fac.color}">${fac.name}</div></div></div>
        <div class="cn-roman">${ROMAN[stage]}</div>
        <div class="cn-text">
          <div class="cn-chap">BÖLÜM ${ROMAN[stage]}</div>
          <h1>${R.STAGE_NAMES[stage].toLocaleUpperCase('tr-TR')}</h1>
          <div class="cn-rule"></div>
          <p class="st"></p>
          <div class="cn-unlock">${unlock}</div>
          ${goalsHtml}
        </div>
        ${rw.length ? `<div class="cn-reward"><div class="cn-rl">Ödül kartın</div><div class="cn-flip"><div class="cf-back"><img src="${Art.BACKS.odul}" alt=""></div><div class="cf-front">${Art.cardFace(rw[0])}</div></div><div class="cn-rt">${esc(R.CARDS[rw[0]].name)}</div></div>` : ''}
        <div class="bar" style="animation-duration:${dur}ms"></div></div>`;
      box.classList.remove('hidden', 'out');
      const stopFx = startFx(box.querySelector('.cn-fx'), L.fx);
      const p = box.querySelector('p.st'); const txt = TEXTS[stage]; let i = 0;
      const typer = setTimeout(function tick() { i += 2; p.textContent = txt.slice(0, i); if (i < txt.length) typerT = setTimeout(tick, 26); }, 1400); let typerT = typer;
      if (rw.length) setTimeout(() => SND.play('reward'), 3200);
      SND.play('stage');
      const done = () => { clearTimeout(typerT); clearTimeout(closeTimer); box.classList.add('out'); setTimeout(() => { stopFx(); box.classList.add('hidden'); box.innerHTML = ''; resolve(); }, 700); };
      box.querySelector('.skip').onclick = done; closeTimer = setTimeout(done, dur);
    });
  }

  function victory(v, app) {
    const box = document.getElementById('victory'); const w = v.players[v.winner]; const col = R.FACTIONS[w.faction].color;
    SND.play('victory'); SND.music(0);
    const counts = R.counts(v, v.winner);
    const houses = Array.from({ length: Math.min(6, counts.ev) }, (_, k) => `<g transform="translate(${360 + k * 110},${560 - (k % 2) * 30}) scale(2.4)">${Art.house(0, 0, 1)}</g>`).join('');
    const fleet = Array.from({ length: Math.min(5, counts.gemi) }, (_, k) => bigShip(900 + k * 140, 760 + (k % 2) * 30, 2.2 - k * 0.15, col, k % 2)).join('');
    const scene = svg(`<rect width="1600" height="900" fill="url(#vs)"/><circle cx="1180" cy="520" r="300" fill="#ffd27a" opacity=".22"/><circle cx="1180" cy="520" r="120" fill="#fff0c0"/>
      <path d="M0 640 C200 430 560 420 820 520 C960 570 1040 610 1100 650 L0 690Z" fill="#4e7a36"/><path d="M0 660 C320 600 760 600 1100 650" stroke="#e8d39a" stroke-width="10" fill="none"/>
      ${houses}<g transform="translate(860,650) scale(3)">${Art.pier(0, 0, 1)}</g>
      <rect y="650" width="1600" height="250" fill="url(#vsea)"/>${waves(670, '#ffe9c8', 0.4)}${fleet}
      <g transform="translate(240,420)"><path d="M0 0 V-220" stroke="#3a2614" stroke-width="10"/><g transform="translate(6,-216) scale(1.6)">${Art.banner(w.faction, w.banner).replace(/<svg[^>]*>/, '').replace('</svg>', '')}</g></g>`,
      `<linearGradient id="vs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2050"/><stop offset=".5" stop-color="#e07a4a"/><stop offset="1" stop-color="#ffd08a"/></linearGradient><linearGradient id="vsea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d08a5a"/><stop offset="1" stop-color="#1a2a40"/></linearGradient>`);
    const dur = Math.max(1, Math.round(((v.endedAt || Date.now()) - v.startedAt) / 60000));
    const rows = v.players.slice().sort((a, b) => b.score - a.score).map(p => `<tr><td>${esc(p.name)}${p.idx === v.winner ? ' 👑' : ''}</td><td>${R.FACTIONS[p.faction].name}</td><td>${p.stats.yapi}</td><td>${p.stats.gemi}</td><td>${p.stats.basariliSaldiri}</td><td>${p.stats.batirilan}</td><td>${p.stats.kart}</td><td><b>${p.score}</b></td></tr>`).join('');
    const fleetR = Array.from({ length: Math.min(5, counts.gemi) }, (_, k) => `<div class="cship" style="left:${52 + k * 9}%;bottom:${4 + (k % 2) * 6}%;width:${16 - k}vmin;animation-delay:${k * .4}s"><img src="assets/sprite_gemi.png" alt=""><span class="cflag" style="background:${col}"></span></div>`).join('');
    const housesR = Array.from({ length: Math.min(4, counts.ev) }, (_, k) => `<img class="cprop" src="assets/sprite_ev.png" style="left:${6 + k * 9}%;bottom:${14 + (k % 2) * 4}%;width:11vmin">`).join('');
    box.innerHTML = `<div class="vscene"><div class="layer l-sky"><div class="cpaint" style="filter:saturate(1.2) brightness(1.08) sepia(.15);background-position:center 62%"></div><div class="ctint" style="background:linear-gradient(180deg,rgba(255,200,120,.25),rgba(0,0,0,.35))"></div></div><div class="layer l-near">${housesR}${fleetR}</div>
      <div class="vtitle"><h1>DENİZLERİN HÂKİMİ</h1><div class="vwin"><div class="pt">${Art.portrait(w.portrait, w.faction)}</div><div><div class="nm">${esc(w.name)}</div><div class="sc">${R.FACTIONS[w.faction].name} · ${w.score} puan</div></div><div style="width:60px;height:76px">${Art.banner(w.faction, w.banner)}</div></div></div></div>
      <div class="vstory">“Takımadaların kaderi değişti. Ufukta yalnızca bir sancak yükseliyor.” — ${esc(w.name)}</div>
      <div class="stats"><table><thead><tr><th>Kaptan</th><th>Topluluk</th><th>İnşa Edilen Yapı</th><th>Üretilen Gemi</th><th>Başarılı Saldırı</th><th>Batırılan Gemi</th><th>Kullanılan Kart</th><th>Son Puan</th></tr></thead><tbody>${rows}</tbody></table>
      <p style="text-align:center;margin:8px 0 0">Oyun süresi: <b>${dur} dakika</b> · Toplam tur: <b>${v.turn.n}</b></p></div>
      <div class="vbtns"><button class="plaque sm" id="v-map"><span>Haritayı İncele</span></button><button class="plaque sm" id="v-log"><span>Seyir Defteri</span></button><button class="plaque main" id="v-menu"><span>Ana Menü</span></button></div>`;
    box.classList.remove('hidden');
    const sc = box.querySelector('.vscene');
    for (let i = 0; i < 60; i++) { const c = document.createElement('div'); c.className = 'confetti'; c.style.left = Math.random() * 100 + '%'; c.style.background = [col, '#f3dc9a', '#fff', '#e4b75a'][i % 4]; c.style.animationDuration = (2.5 + Math.random() * 3) + 's'; c.style.animationDelay = Math.random() * 2 + 's'; sc.appendChild(c); }
    box.querySelector('#v-map').onclick = () => box.classList.add('hidden');
    box.querySelector('#v-log').onclick = () => { box.classList.add('hidden'); document.getElementById('btn-log').click(); };
    box.querySelector('#v-menu').onclick = () => { box.classList.add('hidden'); app.toMenu(); };
  }

  window.IssizCine = { chapter, victory };
})();
