/* ISSIZ ADA — Prosedürel sanat: kaptan portreleri, sancaklar, kart illüstrasyonları (SVG).
 * Bütün görseller koddan üretilir; başka oyunların görsellerinden kopya yoktur. */
(function () {
  'use strict';
  const R = window.IssizRules;
  const F = R.FACTIONS;

  // ------------------------------------------------------------------ PORTRELER
  const SKIN = ['#e9c09a', '#d6a477', '#b97f55', '#8d5a3a', '#f1d0b0', '#c99068', '#a46b45', '#e2b48c'];
  const HAIR = ['#2b1b10', '#5a3820', '#1a1410', '#8a5a2a', '#3a2a20', '#c9c2b5', '#6b3a1a', '#2a2220'];
  function portrait(i, factionIdx) {
    i = ((i % 8) + 8) % 8; const f = F[(factionIdx == null ? i : factionIdx) % 4];
    const skin = SKIN[i], hair = HAIR[i];
    const hat = [0, 1, 2, 0, 3, 1, 0, 2][i], beard = [1, 0, 2, 3, 1, 2, 0, 3][i], patch = i === 3 || i === 6;
    const fem = i === 1 || i === 4 || i === 7;
    let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs>
      <radialGradient id="pbg${i}" cx="50%" cy="40%" r="70%"><stop offset="0" stop-color="${f.color}" stop-opacity=".55"/><stop offset="1" stop-color="#120c08"/></radialGradient>
      <linearGradient id="pskin${i}" x1="0" x2="1"><stop offset="0" stop-color="${skin}"/><stop offset="1" stop-color="${shade(skin, -0.18)}"/></linearGradient></defs>
      <rect width="100" height="100" fill="url(#pbg${i})"/>`;
    // gövde / ceket
    s += `<path d="M10 100 Q14 74 50 70 Q86 74 90 100Z" fill="${f.dark}"/><path d="M38 72 L50 92 L62 72" fill="#efe3c8"/>
      <path d="M22 80 Q30 76 38 72 L44 100 L30 100Z" fill="${shade(f.dark, 0.15)}"/><path d="M78 80 Q70 76 62 72 L56 100 L70 100Z" fill="${shade(f.dark, 0.15)}"/>
      <path d="M24 82 L40 76 M76 82 L60 76" stroke="#d9a84a" stroke-width="2"/><circle cx="50" cy="86" r="2" fill="#d9a84a"/><circle cx="50" cy="94" r="2" fill="#d9a84a"/>`;
    // boyun, yüz
    s += `<rect x="43" y="58" width="14" height="14" fill="${shade(skin, -0.2)}"/>
      <ellipse cx="50" cy="45" rx="${fem ? 17 : 19}" ry="22" fill="url(#pskin${i})"/>`;
    if (fem) s += `<path d="M31 44 Q30 70 26 80 Q38 76 36 56Z M69 44 Q70 70 74 80 Q62 76 64 56Z" fill="${hair}"/>`;
    // gözler, kaşlar, burun, ağız
    s += `<ellipse cx="42" cy="44" rx="3" ry="2.2" fill="#fff"/><circle cx="42.5" cy="44" r="1.5" fill="#2a1a10"/>`;
    s += patch ? `<path d="M30 36 L70 46" stroke="#1a1208" stroke-width="2"/><ellipse cx="58" cy="44" rx="6" ry="5" fill="#1a1208"/>` : `<ellipse cx="58" cy="44" rx="3" ry="2.2" fill="#fff"/><circle cx="57.5" cy="44" r="1.5" fill="#2a1a10"/>`;
    s += `<path d="M37 39 Q42 37 46 39 M54 39 Q58 37 63 39" stroke="${hair}" stroke-width="2" fill="none" stroke-linecap="round"/>
      <path d="M50 45 Q48 52 50 54 Q52 55 53 53" stroke="${shade(skin, -0.35)}" stroke-width="1.4" fill="none"/>
      <path d="M44 59 Q50 62 56 59" stroke="#7a3a2a" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
    // sakal
    if (!fem && beard === 1) s += `<path d="M32 50 Q34 70 50 72 Q66 70 68 50 Q64 62 56 62 Q50 58 44 62 Q36 62 32 50Z" fill="${hair}"/>`;
    if (!fem && beard === 2) s += `<path d="M42 57 Q50 54 58 57 Q56 60 50 59 Q44 60 42 57Z" fill="${hair}"/><path d="M47 63 Q50 72 53 63Z" fill="${hair}"/>`;
    if (!fem && beard === 3) s += `<path d="M34 54 Q36 76 50 80 Q64 76 66 54 Q60 64 50 63 Q40 64 34 54Z" fill="${hair}"/><path d="M42 57 Q50 53 58 57" stroke="${hair}" stroke-width="3" fill="none"/>`;
    // şapka
    if (hat === 0) s += `<path d="M18 32 Q50 2 82 32 Q66 26 50 28 Q34 26 18 32Z" fill="#1d140d"/><path d="M26 28 Q50 8 74 28 Q50 20 26 28Z" fill="#2c1f14"/><path d="M22 31 Q50 22 78 31" stroke="#d9a84a" stroke-width="1.6" fill="none"/><circle cx="50" cy="20" r="3" fill="${f.color}"/>`;
    if (hat === 1) s += `<path d="M30 30 Q50 14 70 30 Q72 36 66 34 Q50 26 34 34 Q28 36 30 30Z" fill="${f.color}"/><path d="M66 32 Q78 36 76 46" stroke="${f.color}" stroke-width="4" fill="none"/>`;
    if (hat === 2) s += `<path d="M28 30 Q30 14 50 12 Q70 14 72 30Z" fill="#14202c"/><rect x="26" y="28" width="48" height="5" rx="2" fill="#0d1218"/><path d="M40 24 L50 18 L60 24" stroke="#d9a84a" stroke-width="2" fill="none"/>`;
    if (hat === 3) s += `<path d="M31 40 Q30 18 50 16 Q70 18 69 40 Q62 28 50 27 Q38 28 31 40Z" fill="${hair}"/>`;
    s += `<rect x="1" y="1" width="98" height="98" fill="none" stroke="#d9a84a" stroke-width="2"/></svg>`;
    return s;
  }

  // ------------------------------------------------------------------ SANCAKLAR
  const EMBLEMS = [
    // çapa
    c => `<g fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round"><circle cx="50" cy="26" r="6"/><path d="M50 32 V76 M36 44 H64 M28 62 Q32 80 50 78 Q68 80 72 62"/></g>`,
    // pusula
    c => `<g><circle cx="50" cy="50" r="22" fill="none" stroke="${c}" stroke-width="3"/><path d="M50 22 L56 50 L50 78 L44 50Z" fill="${c}"/><path d="M22 50 L50 44 L78 50 L50 56Z" fill="${c}" opacity=".7"/></g>`,
    // çapraz kılıç
    c => `<g stroke="${c}" stroke-width="5" stroke-linecap="round"><path d="M30 28 L70 72 M70 28 L30 72"/><path d="M24 66 L34 76 M76 66 L66 76" stroke-width="7"/></g>`,
    // dümen
    c => `<g fill="none" stroke="${c}" stroke-width="4"><circle cx="50" cy="50" r="16"/><circle cx="50" cy="50" r="5" fill="${c}"/>${[0, 45, 90, 135].map(a => `<path transform="rotate(${a} 50 50)" d="M50 22 V78" stroke-linecap="round"/>`).join('')}</g>`,
  ];
  function banner(factionIdx, emblemIdx, opts) {
    const f = F[factionIdx % 4]; const em = EMBLEMS[(emblemIdx == null ? factionIdx : emblemIdx) % 4];
    const id = 'bn' + factionIdx + '' + emblemIdx + Math.floor(Math.random() * 1e6);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120" ${opts && opts.cls ? `class="${opts.cls}"` : ''}><defs><linearGradient id="${id}" x1="0" x2="1"><stop offset="0" stop-color="${shade(f.color, 0.12)}"/><stop offset=".5" stop-color="${f.color}"/><stop offset="1" stop-color="${f.dark}"/></linearGradient></defs>
      <path d="M8 4 H92 V104 L50 88 L8 104Z" fill="url(#${id})" stroke="#d9a84a" stroke-width="3"/>
      <path d="M14 10 H86 V96 L50 82 L14 96Z" fill="none" stroke="#f1d58a" stroke-width="1" opacity=".6"/>
      <g transform="translate(0,-4)">${em('#f3dc9a')}</g></svg>`;
  }

  // ------------------------------------------------------------------ KART İLLÜSTRASYONLARI
  const sky = (a, b, id) => `<defs><linearGradient id="sk${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>
    <linearGradient id="se${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a8ea0"/><stop offset="1" stop-color="#0c2f4a"/></linearGradient></defs>
    <rect width="200" height="130" fill="url(#sk${id})"/>`;
  const sun = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r * 2.2}" fill="${c}" opacity=".18"/><circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
  const sea = (y, id) => `<rect y="${y}" width="200" height="${130 - y}" fill="url(#se${id})"/>` +
    [0, 1, 2, 3].map(k => `<path d="M0 ${y + 6 + k * 9} Q25 ${y + 3 + k * 9} 50 ${y + 6 + k * 9} T100 ${y + 6 + k * 9} T150 ${y + 6 + k * 9} T200 ${y + 6 + k * 9}" stroke="#bfe9ee" stroke-opacity="${0.35 - k * 0.07}" fill="none" stroke-width="1"/>`).join('');
  const island = (x, y, w, h, c) => `<path d="M${x - w / 2} ${y} Q${x - w / 3} ${y - h} ${x} ${y - h * 1.05} Q${x + w / 3} ${y - h * 0.8} ${x + w / 2} ${y}Z" fill="${c || '#3f6b35'}"/><path d="M${x - w / 2} ${y} Q${x} ${y - 4} ${x + w / 2} ${y}" stroke="#e8d39a" stroke-width="2" fill="none"/>`;
  const palm = (x, y, s) => `<g transform="translate(${x},${y}) scale(${s})"><path d="M0 0 Q2 -14 -1 -26" stroke="#5a3b1f" stroke-width="2.2" fill="none"/><g fill="#2f6b2a"><path d="M-1 -26 Q-12 -30 -18 -22 Q-9 -27 -1 -24Z"/><path d="M-1 -26 Q10 -32 17 -24 Q8 -28 -1 -24Z"/><path d="M-1 -26 Q-6 -36 -14 -36 Q-5 -32 -1 -25Z"/><path d="M-1 -26 Q6 -37 14 -35 Q5 -31 -1 -25Z"/></g></g>`;
  function ship(x, y, s, flag, flip, sails) {
    const t = `translate(${x},${y}) scale(${flip ? -s : s},${s})`;
    return `<g transform="${t}"><path d="M-30 0 L30 0 L22 12 L-24 12Z" fill="#5b3a1e"/><path d="M-30 0 L30 0 L28 4 L-28 4Z" fill="#7a5129"/>
      <g fill="#2a1a0c">${[-16, -6, 4, 14].map(px => `<rect x="${px}" y="5" width="4" height="3"/>`).join('')}</g>
      <path d="M-8 0 V-46 M10 0 V-38" stroke="#3a2614" stroke-width="2"/>
      ${sails === false ? '' : `<path d="M-22 -40 Q-8 -36 6 -40 L4 -10 Q-8 -6 -20 -10Z" fill="#f1e6c8"/><path d="M0 -32 Q12 -28 24 -32 L22 -8 Q12 -4 2 -8Z" fill="#e8dbb8"/><path d="M-8 -46 L-24 -6" stroke="#6b5236" stroke-width=".6"/>`}
      <path d="M-8 -46 L4 -50 L-8 -53Z" fill="${flag}"/><path d="M-36 0 L30 -2" stroke="#3a2614" stroke-width="1.5"/></g>`;
  }
  function house(x, y, s, roof) {
    return `<g transform="translate(${x},${y}) scale(${s})"><rect x="-14" y="-4" width="28" height="4" fill="#8c8273"/><rect x="-12" y="-22" width="24" height="18" fill="#e9d8b4"/><rect x="12" y="-20" width="8" height="16" fill="#c9b892"/>
      <path d="M-16 -22 L0 -36 L16 -22Z" fill="${roof || '#b4462c'}"/><path d="M16 -22 L0 -36 L10 -38 L24 -22Z" fill="${shade(roof || '#b4462c', -0.25)}"/>
      <rect x="-4" y="-14" width="6" height="10" fill="#5a3a20"/><rect x="-10" y="-17" width="5" height="5" fill="#f3d27a"/><rect x="6" y="-17" width="5" height="5" fill="#f3d27a"/><rect x="6" y="-40" width="4" height="8" fill="#7a6a5a"/></g>`;
  }
  const crane = (x, y, s) => `<g transform="translate(${x},${y}) scale(${s})" stroke="#4a3018" stroke-width="2.4" fill="none"><path d="M0 0 V-44 L30 -44 M0 -32 L14 -44 M24 -44 V-24"/><rect x="20" y="-24" width="8" height="6" fill="#7a5129"/></g>`;
  const chain = (x1, y1, x2, y2) => { let s = ''; const n = 9; for (let i = 0; i <= n; i++) { const x = x1 + (x2 - x1) * i / n, y = y1 + (y2 - y1) * i / n + Math.sin(i / n * Math.PI) * 6; s += `<ellipse cx="${x}" cy="${y}" rx="4" ry="2.6" fill="none" stroke="#9aa0a6" stroke-width="1.6" transform="rotate(${i % 2 ? 0 : 90} ${x} ${y})"/>`; } return s; };
  const shield = (x, y, s, c) => `<g transform="translate(${x},${y}) scale(${s})"><path d="M0 -26 L22 -18 Q22 10 0 24 Q-22 10 -22 -18Z" fill="${c}" stroke="#dfe7ef" stroke-width="2.5"/><path d="M0 -18 L14 -13 Q14 6 0 16 Q-14 6 -14 -13Z" fill="none" stroke="#dfe7ef" stroke-width="1" opacity=".7"/><path d="M0 -14 V12 M-10 -4 H10" stroke="#f2dc8f" stroke-width="2.5"/></g>`;
  const smoke = (x, y, s) => `<g fill="#cfc6b8" opacity=".75">${[0, 1, 2, 3].map(k => `<circle cx="${x + k * 6 * s}" cy="${y - k * 4 * s}" r="${(5 + k * 2) * s}"/>`).join('')}</g>`;
  const flash = (x, y, s) => `<g transform="translate(${x},${y}) scale(${s})"><path d="M0 0 L14 -4 L8 0 L16 4 L6 3 L10 10 L0 4 L-4 10 L-2 2Z" fill="#ffd25a"/><circle r="4" fill="#fff4c2"/></g>`;
  const compass = (x, y, r) => `<g transform="translate(${x},${y})"><circle r="${r}" fill="#e9d7a8" stroke="#8a6a2a" stroke-width="2"/><circle r="${r * 0.8}" fill="none" stroke="#8a6a2a" stroke-width=".8"/><path d="M0 ${-r * 0.75} L${r * 0.15} 0 L0 ${r * 0.75} L${-r * 0.15} 0Z" fill="#7a1f1f"/><path d="M${-r * 0.75} 0 L0 ${r * 0.15} L${r * 0.75} 0 L0 ${-r * 0.15}Z" fill="#2a2a2a"/><circle r="2" fill="#d9a84a"/></g>`;
  const worker = (x, y, s, pose) => `<g transform="translate(${x},${y}) scale(${s})" fill="#2a1d12"><circle cx="0" cy="-20" r="3"/><path d="M-3 -17 L3 -17 L2 -7 L-2 -7Z"/><path d="M-2 -7 L-4 0 M2 -7 L4 0" stroke="#2a1d12" stroke-width="2"/><path d="M-3 -15 L${pose ? -9 : -7} ${pose ? -22 : -10} M3 -15 L${pose ? 8 : 7} ${pose ? -24 : -10}" stroke="#2a1d12" stroke-width="1.8"/>${pose ? '<rect x="6" y="-28" width="6" height="3" fill="#6b5a4a"/>' : ''}</g>`;
  const ribs = (x, y, s) => `<g transform="translate(${x},${y}) scale(${s})" stroke="#8a5a2a" stroke-width="2" fill="none"><path d="M-30 0 Q0 8 30 0"/>${[-24, -16, -8, 0, 8, 16, 24].map(px => `<path d="M${px} ${2 + Math.abs(px) / 10} Q${px * 1.1} -10 ${px * 1.2} -16"/>`).join('')}<path d="M-30 -16 H32" stroke-width="1.4"/></g>`;
  const fire = (x, y, s) => `<g transform="translate(${x},${y}) scale(${s})"><path d="M0 0 Q-10 -10 -4 -22 Q-2 -12 4 -18 Q2 -26 8 -32 Q14 -14 10 -6 Q8 0 0 0Z" fill="#e2572a"/><path d="M1 -2 Q-4 -8 0 -14 Q3 -10 5 -14 Q8 -6 1 -2Z" fill="#ffc94a"/></g>`;
  const rocks = (x, y) => `<path d="M${x} ${y} l8 -10 l9 4 l6 -6 l9 12Z" fill="#6c665c"/>`;
  const road = (pts, w) => `<path d="${pts}" stroke="#a08060" stroke-width="${w || 6}" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="${pts}" stroke="#c9ad80" stroke-width="${(w || 6) / 2.5}" stroke-dasharray="2 5" fill="none" stroke-linecap="round"/>`;
  const pier = (x, y, s) => `<g transform="translate(${x},${y}) scale(${s})"><rect x="0" y="-4" width="56" height="7" fill="#8a5a2a"/>${[4, 16, 28, 40, 52].map(px => `<rect x="${px}" y="3" width="3" height="12" fill="#5a3a1a"/>`).join('')}<rect x="6" y="-12" width="8" height="8" fill="#6b4a24"/><ellipse cx="24" cy="-8" rx="4" ry="5" fill="#7a4a22"/></g>`;
  const mist = (y) => `<rect y="${y}" width="200" height="16" fill="#fff" opacity=".12"/>`;

  const SCENES = {
    cifte_insaat: id => sky('#f7c66a', '#f3e3b2', id) + sun(160, 30, 12, '#fff1b8') + island(100, 104, 220, 30, '#5e8a3a') + house(66, 96, 1.4, '#b4462c') + house(132, 98, 1.25, '#a83f2a') + worker(98, 104, 1, true) + `<g opacity=".8">${smoke(150, 46, 0.5)}</g>` + sea(112, id),
    hizli_insaat: id => sky('#9fd0e8', '#eef2d8', id) + island(100, 108, 240, 34, '#6a8f3e') + `<g>${house(100, 100, 1.6, '#b9512e')}</g><path d="M74 100 V40 M126 100 V40 M70 52 H130 M70 76 H130" stroke="#7a5129" stroke-width="3"/>` + worker(60, 104, 1.1, true) + worker(140, 104, 1.1, false) + worker(108, 52, 0.9, true) + sea(114, id),
    yol_genisletme: id => sky('#bfe0ef', '#f4ecd0', id) + `<path d="M0 60 Q100 40 200 60 V130 H0Z" fill="#6d9440"/>` + road('M10 120 Q60 96 100 92 T190 70', 8) + road('M100 92 Q110 74 96 60', 6) + road('M100 92 Q140 104 180 122', 6) + house(96, 60, 0.8) + house(180, 70, 0.7) + house(176, 120, 0.8, '#9b3e26') + palm(30, 80, 1.2) + palm(150, 86, 1),
    insaat_gecikmesi: id => sky('#7a8a9a', '#c9c1ad', id) + `<g opacity=".8"><path d="M0 40 Q30 20 60 34 Q90 16 120 34 Q150 20 200 32 V0 H0Z" fill="#59636e"/></g>` + island(100, 112, 230, 36, '#5a7a3a') + `<path d="M70 104 V60 M120 104 V56 M66 70 H126" stroke="#7a5129" stroke-width="3"/><path d="M60 84 L132 60" stroke="#9b2a1f" stroke-width="5"/><g stroke="#cfd6de" stroke-width="1" opacity=".6">${Array.from({ length: 30 }, (_, k) => `<path d="M${(k * 37) % 200} ${(k * 23) % 90} l-4 10"/>`).join('')}</g>` + sea(116, id),
    liman_gelistirme: id => sky('#f2b267', '#f6e7c1', id) + sun(40, 36, 10, '#ffe7a8') + sea(84, id) + `<path d="M120 84 Q150 60 200 58 V84Z" fill="#6c8a3c"/>` + pier(70, 92, 1.4) + pier(96, 108, 1.1) + house(176, 64, 0.9) + crane(150, 82, 0.9) + ship(52, 100, 0.55, '#b3262e'),
    hizli_filo: id => sky('#5fb0d6', '#d9eef2', id) + sea(78, id) + `<path d="M0 78 L70 78 L96 100 L0 100Z" fill="#7a5a34"/><path d="M0 100 L96 100 L100 104 L0 104Z" fill="#5a3a1a"/>` + crane(20, 78, 1.1) + ship(118, 96, 0.9, '#1f5fb8') + `<path d="M84 104 Q110 116 160 108" stroke="#fff" stroke-width="3" opacity=".7" fill="none"/><path d="M90 110 Q120 124 176 116" stroke="#fff" stroke-width="2" opacity=".5" fill="none"/>`,
    acil_onarim: id => sky('#e7b77a', '#efe0bf', id) + sea(90, id) + `<path d="M0 90 H90 L80 104 H0Z" fill="#7a5a34"/>` + ship(130, 100, 0.85, '#24914f') + `<rect x="114" y="80" width="18" height="5" fill="#c99a5a" transform="rotate(-12 123 82)"/>` + worker(112, 92, 0.9, true) + worker(150, 92, 0.9, true) + worker(40, 90, 1, false) + `<g fill="#e8c87a">${[0, 1, 2].map(k => `<path d="M${108 + k * 22} 66 l3 -6 l3 6z"/>`).join('')}</g>`,
    guclu_savunma: id => sky('#5a7fa6', '#c7d6e4', id) + sea(86, id) + ship(80, 104, 0.95, '#1f5fb8') + shield(150, 58, 1.2, '#2b5fa0') + `<circle cx="80" cy="80" r="52" fill="none" stroke="#9fd2ff" stroke-width="2" opacity=".55"/><circle cx="80" cy="80" r="46" fill="#9fd2ff" opacity=".08"/>`,
    kiyi_savunmasi: id => sky('#6e8fb0', '#d0dbe4', id) + sea(94, id) + `<path d="M0 94 Q40 60 90 64 Q130 70 150 94Z" fill="#6c665c"/><path d="M60 70 V50 H96 V70" fill="#8c8273"/><path d="M58 50 h40 v-6 h-6 v4 h-6 v-4 h-6 v4 h-6 v-4 h-6 v4 h-4z" fill="#7a7266"/><rect x="74" y="56" width="8" height="10" fill="#3a3028"/>` + shield(160, 62, 1, '#2f6aa8') + `<path d="M0 98 Q100 84 200 98" stroke="#9fd2ff" stroke-width="3" opacity=".6" fill="none"/>`,
    filo_korumasi: id => sky('#40698f', '#b8cde0', id) + sea(84, id) + ship(50, 100, 0.6, '#1f5fb8') + ship(108, 96, 0.75, '#1f5fb8') + ship(164, 102, 0.55, '#1f5fb8') + `<path d="M10 104 Q100 0 192 104" stroke="#a8dcff" stroke-width="3" fill="#a8dcff" fill-opacity=".1"/>`,
    deniz_ablukasi: id => sky('#8a6a7a', '#e2c7a8', id) + sea(80, id) + `<path d="M0 80 L0 40 Q20 50 30 80Z M200 80 L200 44 Q180 52 172 80Z" fill="#5d574e"/>` + chain(28, 92, 172, 92) + ship(62, 104, 0.6, '#b3262e') + ship(140, 104, 0.6, '#b3262e', true) + `<path d="M100 20 l0 18 l14 -6z" fill="#b3262e"/><path d="M100 20 V60" stroke="#3a2614" stroke-width="2"/>`,
    yapi_sabotaji: id => sky('#3a2a30', '#9a5a40', id) + `<path d="M0 100 Q100 84 200 100 V130 H0Z" fill="#4a5a30"/>` + `<g transform="rotate(-6 100 96)">${house(100, 100, 1.8, '#6a2a1a')}</g>` + fire(84, 66, 1.3) + fire(116, 70, 1) + smoke(96, 44, 1.1) + `<path d="M40 110 l20 -6 l-4 8z M150 112 l16 -4 l-2 6z" fill="#5a3a1a"/>`,
    liman_baskini: id => sky('#5a2a2a', '#c26a3a', id) + sea(82, id) + pier(10, 88, 1.3) + `<rect x="20" y="64" width="34" height="20" fill="#6b4a24"/>` + fire(38, 64, 1.1) + ship(150, 100, 0.8, '#2a2a2a', true) + flash(110, 86, 1) + smoke(116, 76, 0.8),
    gemi_engeli: id => sky('#6a7a8a', '#d8d2c0', id) + sea(76, id) + ship(70, 96, 0.8, '#d9a323') + `<g stroke="#8a2a1f" stroke-width="5" stroke-linecap="round"><path d="M110 50 L170 110 M170 50 L110 110"/></g>` + `<path d="M0 112 Q100 100 200 112" stroke="#3a2614" stroke-width="3" fill="none"/>${[20, 60, 100, 140, 180].map(x => `<rect x="${x}" y="104" width="6" height="14" fill="#5a3a1a"/>`).join('')}`,
    deniz_saldirisi: id => sky('#5a3a2a', '#d98a4a', id) + sun(100, 60, 14, '#ffd38a') + sea(80, id) + ship(46, 100, 0.8, '#b3262e') + ship(156, 98, 0.8, '#1f5fb8', true) + flash(78, 92, 1) + flash(124, 90, 0.9) + smoke(82, 82, 0.8) + `<path d="M84 92 Q102 70 128 88" stroke="#2a1a10" stroke-width="1" stroke-dasharray="2 3" fill="none"/>`,
    cifte_uretim: id => sky('#e9a85a', '#f4e0b8', id) + `<rect y="96" width="200" height="34" fill="#6a4a2a"/><path d="M0 96 H200" stroke="#3a2614" stroke-width="2"/>` + crane(14, 96, 1) + crane(186, 96, -1) + ribs(60, 90, 1) + ship(140, 92, 0.7, '#24914f', false, false) + worker(100, 96, 0.9, true) + `<path d="M30 40 H170" stroke="#7a5129" stroke-width="4"/><path d="M40 40 V96 M160 40 V96" stroke="#7a5129" stroke-width="3"/>`,
    deniz_ustu_hakimiyet: id => sky('#3a2a5a', '#c98a5a', id) + sun(100, 70, 16, '#ffcf7a') + sea(78, id) + ship(40, 104, 0.6, '#6a3aa0') + ship(100, 96, 0.9, '#6a3aa0') + ship(160, 104, 0.6, '#6a3aa0', true) + `<g fill="#f3dc9a">${[0, 1, 2, 3, 4].map(k => `<path transform="rotate(${k * 72} 100 30)" d="M100 14 l3 12 l-6 0z"/>`).join('')}</g><circle cx="100" cy="30" r="6" fill="#f3dc9a"/>`,
    deniz_kesfi: id => sky('#20304a', '#7aa0b8', id) + `<g fill="#fff">${Array.from({ length: 18 }, (_, k) => `<circle cx="${(k * 53) % 200}" cy="${(k * 29) % 50}" r="${k % 3 ? 0.6 : 1.1}"/>`).join('')}</g>` + sea(80, id) + `<path d="M150 80 Q170 58 196 80Z" fill="#2c4a3a" opacity=".7"/>` + mist(70) + ship(70, 100, 0.75, '#1f5fb8') + `<g transform="translate(150,104) rotate(-8)"><rect x="-26" y="-14" width="52" height="30" fill="#e9d7a8"/><path d="M-20 -6 Q-6 -12 6 0 T20 4" stroke="#8a5a2a" fill="none"/><path d="M8 2 l4 -4 m-4 0 l4 4" stroke="#9b2a1f"/></g>` + compass(176, 30, 14),
  };
  const REWARD_SCENES = {
    ucretsiz_yol: id => sky('#f4cf7a', '#f6ecd0', id) + `<path d="M0 70 Q100 50 200 70 V130 H0Z" fill="#6d9440"/>` + road('M20 124 Q80 96 120 88 T190 64', 9) + house(186, 64, 0.7),
    kiyi_destegi: id => sky('#f2b267', '#f6e7c1', id) + sea(88, id) + `<path d="M100 88 Q140 56 200 54 V88Z" fill="#6c8a3c"/>` + pier(50, 94, 1.3) + crane(150, 86, 0.9),
    hizli_filo_odul: id => sky('#5fb0d6', '#d9eef2', id) + sea(80, id) + ship(100, 100, 1, '#d9a323'),
  };
  let uid = 0;
  function cardArt(key) {
    const f = SCENES[key] || REWARD_SCENES[key]; const id = 'c' + (uid++);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 130" preserveAspectRatio="xMidYMid slice">${f ? f(id) : ''}<rect width="200" height="130" fill="url(#vg)" opacity="0"/></svg>`;
  }
  const CAT = {
    insaat: { name: 'İnşaat', c1: '#b9853a', c2: '#6a4314', glow: '#ffd27a' },
    savunma: { name: 'Savunma', c1: '#5d8bb8', c2: '#1d3552', glow: '#9fd2ff' },
    saldiri: { name: 'Saldırı', c1: '#9b2f2a', c2: '#4a0f10', glow: '#ff7a5a' },
    denizcilik: { name: 'Denizcilik', c1: '#2a8ea0', c2: '#0d2c4a', glow: '#8ff0f0' },
    ozel: { name: 'Özel Avantaj', c1: '#8a5ab0', c2: '#3a1f52', glow: '#f3dc9a' },
  };
  CAT.odul = { name: 'Ödül', c1: '#d9a84a', c2: '#5a3a10', glow: '#ffe9a0' };
  CAT.ceza = { name: 'Ceza', c1: '#9b2a1f', c2: '#3a0a08', glow: '#ff6a4a' };
  // Kart yüzleri fiziksel ISSIZ ADA kartlarının kendi görselleridir
  function cardImg(key) { const p = 'assets/kartlar/' + key + '.webp'; return (window.ISSIZ_ASSETS && window.ISSIZ_ASSETS[p]) || p; }
  function cardFace(key) {
    const c = R.CARDS[key]; const cat = CAT[c.cat] || CAT.ozel; const src = cardImg(key);
    return `<div class="card-face img${c.reactive ? ' reactive' : ''}${c.free ? ' free' : ''}" style="--glow:${cat.glow}" title="${c.name}: ${c.text.replace(/"/g, '&quot;')}"><span class="cf-wrap"><img src="${src}" alt="${c.name}" draggable="false"><span class="cf-shine" style="-webkit-mask-image:url('${src}');mask-image:url('${src}')"></span>${c.reactive ? '<span class="cf-badge">Tepki</span>' : c.free ? '<span class="cf-badge free">Hamlesiz</span>' : ''}</span></div>`;
  }
  const BACKS = { 1: 'assets/kartlar/arka_1.webp', 2: 'assets/kartlar/arka_2.webp', 3: 'assets/kartlar/arka_3.webp', odul: 'assets/kartlar/arka_odul.webp', ceza: 'assets/kartlar/arka_ceza.webp' };
  function rewardFace(key) { return cardFace(key); }

  // ------------------------------------------------------------------ RENK YARDIMCISI
  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    const f = v => Math.max(0, Math.min(255, Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt)));
    return '#' + ((1 << 24) + (f(r) << 16) + (f(g) << 8) + f(b)).toString(16).slice(1);
  }
  function svgUrl(svg) { return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); }

  window.IssizArt = { portrait, banner, cardArt, cardFace, rewardFace, cardImg, BACKS, CAT, shade, svgUrl, ship, house, island, sky, sea, sun, palm, chain, smoke, flash, compass, worker, ribs, crane, pier, mist, rocks, fire };
})();
