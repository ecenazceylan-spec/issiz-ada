/* ISSIZ ADA — Ses sistemi (Web Audio ile üretilen sesler ve aşamaya göre müzik).
 * Dosya indirmeye gerek yoktur. Telefon tarayıcılarında ilk dokunuşta açılır (otomatik oynatma kısıtı). */
(function () {
  'use strict';
  let ctx = null, master, musicGain, sfxGain, ambGain, musicTimer = null, musicStage = 0, ambNodes = null;
  const vol = { music: 0.5, sfx: 0.8 };
  try { const s = JSON.parse(localStorage.getItem('issiz-ses') || '{}'); if (s.music != null) vol.music = s.music; if (s.sfx != null) vol.sfx = s.sfx; } catch (e) { }
  function unlock() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
    musicGain = ctx.createGain(); musicGain.gain.value = vol.music * 0.35; musicGain.connect(master);
    sfxGain = ctx.createGain(); sfxGain.gain.value = vol.sfx; sfxGain.connect(master);
    ambGain = ctx.createGain(); ambGain.gain.value = vol.sfx * 0.5; ambGain.connect(master);
    startAmbience(); if (musicStage) music(musicStage, true);
  }
  ['pointerdown', 'keydown', 'touchend'].forEach(e => window.addEventListener(e, unlock, { passive: true }));
  function noiseBuf(sec) { const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
  function env(g, t, a, peak, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); }
  function noise(t, dur, f1, f2, q, peak, type, out) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf(dur + 0.1); const f = ctx.createBiquadFilter(); f.type = type || 'bandpass'; f.Q.value = q || 1;
    f.frequency.setValueAtTime(f1, t); f.frequency.exponentialRampToValueAtTime(f2, t + dur); const g = ctx.createGain(); env(g, t, 0.01, peak, dur);
    s.connect(f); f.connect(g); g.connect(out || sfxGain); s.start(t); s.stop(t + dur + 0.1);
  }
  function tone(t, freq, dur, type, peak, out, detune) { const o = ctx.createOscillator(); o.type = type || 'sine'; o.frequency.value = freq; if (detune) o.detune.value = detune; const g = ctx.createGain(); env(g, t, 0.01, peak, dur); o.connect(g); g.connect(out || sfxGain); o.start(t); o.stop(t + dur + 0.05); return o; }
  const SFX = {
    cardSlide: t => noise(t, 0.22, 2500, 900, 0.8, 0.25),
    cardFlip: t => { noise(t, 0.08, 3000, 1500, 1, 0.3); noise(t + 0.09, 0.1, 1800, 3500, 1, 0.25); },
    cardPlay: t => { noise(t, 0.3, 800, 3000, 0.7, 0.3); tone(t + 0.05, 523, 0.5, 'triangle', 0.08); tone(t + 0.12, 784, 0.6, 'triangle', 0.06); },
    build: t => { for (let k = 0; k < 3; k++) { noise(t + k * 0.16, 0.06, 900, 400, 2, 0.5, 'bandpass'); tone(t + k * 0.16, 140, 0.08, 'square', 0.05); } },
    hammer: t => { for (let k = 0; k < 4; k++) noise(t + k * 0.13, 0.05, 1400, 600, 3, 0.5); },
    road: t => noise(t, 0.4, 600, 200, 0.6, 0.3, 'lowpass'),
    ship: t => { noise(t, 0.8, 400, 120, 0.5, 0.25, 'lowpass'); tone(t, 98, 0.9, 'sine', 0.1); },
    cannon: t => { noise(t, 0.6, 300, 60, 0.8, 0.9, 'lowpass'); tone(t, 60, 0.5, 'sine', 0.4); },
    hit: t => { noise(t, 0.25, 2000, 400, 1.5, 0.5); noise(t + 0.05, 0.4, 500, 150, 1, 0.3, 'lowpass'); },
    splash: t => noise(t, 0.5, 3000, 600, 0.6, 0.35, 'highpass'),
    sink: t => { noise(t, 1.6, 500, 80, 0.7, 0.5, 'lowpass'); for (let k = 0; k < 8; k++) tone(t + 0.3 + k * 0.15, 300 + Math.random() * 400, 0.08, 'sine', 0.06); },
    bell: t => { [1, 2.76, 5.4, 8.93].forEach((m, k) => tone(t, 520 * m, 2.2 / (k + 1), 'sine', 0.22 / (k + 1))); tone(t + 0.45, 520, 1.6, 'sine', 0.12); },
    stage: t => { [[523, 659, 784], [587, 740, 880], [659, 831, 988, 1319]].forEach((ch, k) => ch.forEach(f => tone(t + k * 0.32, f, 0.9, 'triangle', 0.07))); noise(t, 1.2, 4000, 8000, 0.5, 0.05, 'highpass'); },
    victory: t => { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, k) => tone(t + k * 0.18, f, 0.7, 'triangle', 0.1)); [261, 392, 523].forEach(f => tone(t + 1.26, f, 2.4, 'sawtooth', 0.03)); },
    error: t => { tone(t, 220, 0.15, 'square', 0.05); tone(t + 0.12, 180, 0.2, 'square', 0.05); },
    click: t => noise(t, 0.04, 2000, 1500, 2, 0.2),
    reward: t => { [784, 988, 1175, 1568].forEach((f, k) => tone(t + k * 0.09, f, 0.6, 'sine', 0.08)); noise(t, 0.8, 6000, 9000, 1, 0.06, 'highpass'); },
    shield: t => { tone(t, 440, 0.6, 'sine', 0.1, null, 0); tone(t, 660, 0.7, 'sine', 0.06); noise(t, 0.4, 3000, 6000, 2, 0.05); },
    wave: t => noise(t, 1.4, 500, 900, 0.4, 0.2, 'lowpass'),
  };
  function play(name) { if (!ctx || !SFX[name]) return; try { SFX[name](ctx.currentTime + 0.01); } catch (e) { } }
  function startAmbience() {
    // dalga sesi: alçak geçiren gürültü + yavaş LFO; martılar ve rüzgâr ara ara
    const s = ctx.createBufferSource(); s.buffer = noiseBuf(4); s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 520; const g = ctx.createGain(); g.gain.value = 0.12;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.12; const lg = ctx.createGain(); lg.gain.value = 0.08; lfo.connect(lg); lg.connect(g.gain);
    s.connect(f); f.connect(g); g.connect(ambGain); s.start(); lfo.start();
    ambNodes = { s, lfo };
    const gull = () => { if (ctx && Math.random() < 0.6) { const t = ctx.currentTime; for (let k = 0; k < 2 + Math.floor(Math.random() * 2); k++) { const o = ctx.createOscillator(); o.type = 'sine'; const gg = ctx.createGain(); o.frequency.setValueAtTime(1400, t + k * 0.22); o.frequency.exponentialRampToValueAtTime(900, t + k * 0.22 + 0.18); env(gg, t + k * 0.22, 0.02, 0.025, 0.18); o.connect(gg); gg.connect(ambGain); o.start(t + k * 0.22); o.stop(t + k * 0.22 + 0.3); } } setTimeout(gull, 7000 + Math.random() * 12000); };
    setTimeout(gull, 4000);
    const creak = () => { if (ctx && Math.random() < 0.5) noise(ctx.currentTime, 0.5, 300, 500, 8, 0.03, 'bandpass', ambGain); setTimeout(creak, 9000 + Math.random() * 9000); };
    setTimeout(creak, 6000);
  }
  // Müzik: aşamaya göre üretilen kısa döngüler
  const SCALES = {
    0: { root: 146.83, steps: [0, 2, 3, 5, 7, 9, 10], tempo: 0.9, chords: [[0, 3, 7], [5, 9, 12], [3, 7, 10], [7, 10, 14]], drum: false }, // menü: D dorian
    1: { root: 146.83, steps: [0, 2, 3, 5, 7, 9, 10], tempo: 0.85, chords: [[0, 3, 7], [-2, 2, 5], [3, 7, 10], [5, 9, 12]], drum: false },
    2: { root: 174.61, steps: [0, 2, 4, 5, 7, 9, 11], tempo: 0.62, chords: [[0, 4, 7], [5, 9, 12], [7, 11, 14], [0, 4, 7]], drum: true },
    3: { root: 130.81, steps: [0, 2, 3, 5, 7, 8, 10], tempo: 0.5, chords: [[0, 3, 7], [8, 12, 15], [5, 8, 12], [7, 11, 14]], drum: true },
  };
  function music(stage, force) {
    if (!force && stage === musicStage) return; musicStage = stage;
    if (musicTimer) clearTimeout(musicTimer); musicTimer = null; if (!ctx) return;
    const sc = SCALES[stage] || SCALES[0]; let bar = 0;
    const loop = () => {
      if (!ctx || musicStage !== stage) return;
      const t = ctx.currentTime + 0.05, beat = sc.tempo, ch = sc.chords[bar % sc.chords.length];
      ch.forEach(st => { const f = sc.root * Math.pow(2, st / 12); tone(t, f, beat * 4, 'triangle', 0.05, musicGain); tone(t, f * 2, beat * 4, 'sine', 0.02, musicGain, 6); });
      tone(t, sc.root / 2 * Math.pow(2, ch[0] / 12), beat * 4, 'sine', 0.06, musicGain);
      for (let k = 0; k < 8; k++) { if (Math.random() < (stage === 1 || stage === 0 ? 0.35 : 0.55)) { const st = sc.steps[Math.floor(Math.random() * sc.steps.length)] + 12 * (Math.random() < 0.3 ? 1 : 0); tone(t + k * beat / 2, sc.root * 2 * Math.pow(2, st / 12), beat * 0.9, stage === 3 ? 'sawtooth' : 'sine', stage === 3 ? 0.015 : 0.03, musicGain); } }
      if (sc.drum) for (let k = 0; k < 4; k++) { noise(t + k * beat, 0.18, 120, 50, 1, stage === 3 ? 0.25 : 0.12, 'lowpass', musicGain); if (stage === 3 && k % 2) noise(t + k * beat + beat / 2, 0.1, 2000, 800, 1, 0.05, 'bandpass', musicGain); }
      bar++; musicTimer = setTimeout(loop, beat * 4 * 1000);
    };
    loop();
  }
  function setVolume(kind, v) { vol[kind] = v; try { localStorage.setItem('issiz-ses', JSON.stringify(vol)); } catch (e) { } if (!ctx) return; if (kind === 'music') musicGain.gain.value = v * 0.35; else { sfxGain.gain.value = v; ambGain.gain.value = v * 0.5; } }
  window.IssizAudio = { play, music, setVolume, vol, unlock };
})();
