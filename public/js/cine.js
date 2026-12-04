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
  function chapter(stage, pl, rewards, view) {
    return new Promise(resolve => {
      const box = document.getElementById('cine'); const sc = realScene(stage, pl);
      const goal = stage < 3 ? R.STAGE_GOALS[stage] : null;
      const goalsHtml = stage === 3
        ? `<div class="goals-row"><div class="gm"><span style="font-size:34px">💥</span>Saldırı</div><div class="gm"><span style="font-size:34px">🛡</span>Savunma</div><div class="gm"><span style="font-size:34px">⛓</span>Abluka</div><div class="gm"><img src="${MINI.gemi}">3 Gemi · 35 Puan</div></div>`
        : `<div class="goals-row">${Object.keys(goal).map(k => `<div class="gm"><img src="${MINI[k]}" alt="">${goal[k]} ${{ ev: 'Ev', yol: 'Yol', liman: 'Liman', tersane: 'Tersane', gemi: 'Gemi' }[k]}</div>`).join('')}</div>`;
      const rw = (rewards || []);
      const dur = 13000;
      box.innerHTML = `<div class="layer l-sky">${sc.sky}</div><div class="layer l-far">${sc.far}</div><div class="mist"></div><div class="layer l-near">${sc.near}</div><div class="shade"></div>
        <button class="mini-btn skip">Geç ›</button>
        ${rw.length ? `<div class="reward-show">${Art.cardFace(rw[0])}</div>` : ''}
        <div class="text"><div class="who"><div class="pt">${Art.portrait(pl.portrait, pl.faction)}</div><div class="bn">${Art.banner(pl.faction, pl.banner)}</div><div class="nm">${esc(pl.name)}</div></div>
          <div class="story"><div class="chap">BÖLÜM ${ROMAN[stage]}</div><h1>${R.STAGE_NAMES[stage].toLocaleUpperCase('tr-TR')}</h1><p class="st"></p>${goalsHtml}
          ${rw.length ? `<p class="st" style="font-size:15px;margin-top:8px;color:#f3dc9a">Ödül kartı: ${R.CARDS[rw[0]].name} · ${R.CARDS[rw[0]].text}</p>` : ''}</div></div>
        <div class="bar" style="animation-duration:${dur}ms"></div>`;
      box.classList.remove('hidden', 'out');
      const p = box.querySelector('p.st'); const txt = TEXTS[stage]; let i = 0;
      const typer = setInterval(() => { i += 2; p.textContent = txt.slice(0, i); if (i >= txt.length) clearInterval(typer); }, 28);
      if (rw.length) setTimeout(() => SND.play('reward'), 2600);
      SND.play('stage');
      const done = () => { clearInterval(typer); clearTimeout(closeTimer); box.classList.add('out'); setTimeout(() => { box.classList.add('hidden'); box.innerHTML = ''; resolve(); }, 700); };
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
