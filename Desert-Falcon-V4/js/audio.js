'use strict';
// Procedural WebAudio sound effects and chiptune music (no audio files needed, works offline).
const Audio2 = (() => {
  let ctx = null, master = null, sfxBus = null, musBus = null, noiseBuf = null;
  let muted = false, musicMuted = false, effectsMuted = false, ambient = null, ambientKind = null, musicTimer = null, musicStep = 0, musicSong = null, nextNoteTime = 0;
  const lastPlay = {};
  try {
    muted = localStorage.getItem('df2_muted') === '1';
    musicMuted = localStorage.getItem('df4_music') === '0';
    effectsMuted = localStorage.getItem('df4_effects') === '0';
  } catch (e) { /* storage unavailable */ }

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.gain.value = effectsMuted ? 0 : 0.55; sfxBus.connect(master);
    musBus = ctx.createGain(); musBus.gain.value = musicMuted ? 0 : 0.22; musBus.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  function env(g, t, a, peak, dec) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
  }
  function tone(type, f0, f1, dur, vol, bus, when) {
    const t = when || ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    env(g, t, 0.005, vol, dur);
    o.connect(g); g.connect(bus || sfxBus); o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(dur, vol, freq, q, type, bus, when) {
    const t = when || ctx.currentTime;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type || 'lowpass'; f.frequency.value = freq; f.Q.value = q || 1;
    const g = ctx.createGain(); env(g, t, 0.004, vol, dur);
    s.connect(f); f.connect(g); g.connect(bus || sfxBus);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }
  const SFX = {
    rifle() { noise(0.07, 0.5, 2600, 1, 'bandpass'); tone('square', 420, 160, 0.06, 0.12); },
    smg() { noise(0.05, 0.4, 3200, 1, 'bandpass'); tone('square', 560, 260, 0.04, 0.08); },
    plasma() { tone('sawtooth', 1200, 300, 0.12, 0.13); tone('sine', 1800, 900, 0.1, 0.1); },
    rocket() { noise(0.3, 0.45, 900, 0.7); tone('sawtooth', 200, 70, 0.25, 0.12); },
    hmg() { noise(0.05, 0.5, 1800, 1.2, 'bandpass'); tone('square', 300, 120, 0.05, 0.1); },
    enemyShot() { noise(0.06, 0.25, 1500, 1, 'bandpass'); tone('square', 300, 140, 0.05, 0.06); },
    explosion() { noise(0.7, 0.9, 500, 0.8); tone('sine', 120, 35, 0.5, 0.5); },
    bigExplosion() { noise(1.3, 1, 380, 0.7); tone('sine', 90, 25, 1.0, 0.7); },
    hit() { tone('square', 900, 500, 0.04, 0.07); },
    clang() { tone('triangle', 1500, 1200, 0.12, 0.12); noise(0.05, 0.2, 5000, 2, 'highpass'); },
    step() { noise(0.07, 0.17, 730, 0.65); tone('sine', 112, 62, 0.055, 0.06); },
    creep() { noise(0.08, 0.08, 480, 0.65); },
    jump() { noise(0.09, 0.14, 960, 0.7); tone('triangle', 190, 300, 0.095, 0.08); },
    land() { noise(0.12, 0.25, 550, 0.65); tone('sine', 96, 45, 0.10, 0.11); },
    hurt() { tone('sawtooth', 400, 120, 0.25, 0.2); },
    pickup() { const t = ctx.currentTime; [523, 659, 784, 1046].forEach((f, i) => tone('square', f, f, 0.08, 0.1, sfxBus, t + i * 0.06)); },
    grenade() { tone('triangle', 500, 260, 0.15, 0.1); },
    mech() { tone('sawtooth', 90, 180, 0.35, 0.2); noise(0.3, 0.25, 600); },
    warning() { const t = ctx.currentTime; for (let i = 0; i < 4; i++) tone('square', 880, 660, 0.22, 0.12, sfxBus, t + i * 0.32); },
    clear() { const t = ctx.currentTime; [392, 523, 659, 784, 659, 1046].forEach((f, i) => tone('square', f, f, 0.16, 0.12, sfxBus, t + i * 0.12)); },
    select() { tone('square', 660, 990, 0.08, 0.08); },
    slash() { noise(0.12, 0.35, 3500, 2, 'highpass'); },
    bark() { tone('sawtooth', 300, 180, 0.12, 0.15); },
  };
  function play(name) {
    if (!ctx || muted || effectsMuted || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (lastPlay[name] && now - lastPlay[name] < 0.035) return; // throttle spam
    lastPlay[name] = now;
    try { SFX[name] && SFX[name](); } catch (e) { /* ignore audio errors */ }
  }
  // --- music: tiny step sequencer ---
  const SONGS = {
    menu: { bpm: 112, bass: [45, 0, 45, 0, 48, 0, 50, 0, 45, 0, 45, 0, 43, 0, 40, 0], lead: [69, 0, 72, 0, 74, 72, 69, 0, 67, 0, 69, 0, 64, 0, 0, 0] },
    stage: { bpm: 138, bass: [40, 40, 52, 40, 40, 52, 43, 45, 40, 40, 52, 40, 47, 45, 43, 42], lead: [64, 0, 67, 69, 0, 67, 64, 0, 62, 0, 64, 0, 67, 0, 71, 69] },
    stage2: { bpm: 144, bass: [38, 38, 50, 38, 41, 41, 53, 41, 36, 36, 48, 36, 43, 43, 45, 47], lead: [62, 65, 69, 0, 67, 65, 62, 0, 60, 64, 67, 0, 69, 67, 65, 64] },
    boss: { bpm: 160, bass: [33, 33, 45, 33, 34, 34, 46, 34, 33, 33, 45, 33, 36, 35, 34, 33], lead: [69, 0, 68, 0, 69, 0, 72, 71, 69, 0, 68, 0, 65, 0, 64, 0] },
  };
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  function schedule() {
    if (!ctx || !musicSong || ctx.state !== 'running') return;
    nextNoteTime = Math.max(nextNoteTime, ctx.currentTime + 0.02);
    if (musicMuted || muted) return;
    const sp = 60 / musicSong.bpm / 2;
    while (nextNoteTime < ctx.currentTime + 0.25) {
      const i = musicStep % 16, t = nextNoteTime;
      const b = musicSong.bass[i]; if (b) tone('triangle', mtof(b), mtof(b), sp * 0.9, 0.5, musBus, t);
      const l = musicSong.lead[(musicStep >> 0) % 16]; if (l && (musicStep >> 4) % 2 === 1) tone('square', mtof(l), mtof(l), sp * 0.8, 0.14, musBus, t);
      if (i % 4 === 0) { noise(0.12, 0.5, 150, 1, 'lowpass', musBus, t); tone('sine', 150, 40, 0.12, 0.6, musBus, t); }
      if (i % 8 === 4) noise(0.12, 0.35, 1800, 0.8, 'bandpass', musBus, t);
      if (i % 2 === 1) noise(0.03, 0.12, 8000, 1, 'highpass', musBus, t);
      nextNoteTime += sp; musicStep++;
    }
  }
  function music(name) {
    if (!ctx) return;
    const s = SONGS[name] || null;
    if (s === musicSong) return;
    musicSong = s; musicStep = 0; nextNoteTime = ctx.currentTime + 0.05;
    if (!musicTimer) musicTimer = setInterval(schedule, 90);
  }
  function setMuted(m) {
    muted = m;
    try { localStorage.setItem('df2_muted', m ? '1' : '0'); } catch (e) { /* ignore */ }
    if (master) master.gain.value = m ? 0 : 0.8;
  }
  function toggleChannel(channel) {
    if (channel === 'music') musicMuted = !musicMuted;
    else effectsMuted = !effectsMuted;
    try {
      localStorage.setItem('df4_music', musicMuted ? '0' : '1');
      localStorage.setItem('df4_effects', effectsMuted ? '0' : '1');
    } catch (e) { /* unavailable storage */ }
    if (!ctx) return;
    musBus.gain.setTargetAtTime(musicMuted ? 0 : 0.22, ctx.currentTime, 0.02);
    sfxBus.gain.setTargetAtTime(effectsMuted ? 0 : 0.55, ctx.currentTime, 0.02);
  }

  function ambience(kind) {
    if (!ctx || kind === ambientKind) return;
    ambientKind = kind;
    if (!kind) {
      if (ambient) { ambient.source.stop(); ambient = null; }
      return;
    }
    if (!ambient) {
      const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
      source.buffer = noiseBuf; source.loop = true;
      filter.type = 'lowpass'; gain.gain.value = 0;
      source.connect(filter); filter.connect(gain); gain.connect(sfxBus); source.start();
      ambient = { source, filter, gain };
    }
    const [freq, level] = { desert: [340, 0.24], gorge: [840, 0.14], oasis: [1310, 0.19], cave: [185, 0.24], fortress: [270, 0.2] }[kind];
    ambient.filter.frequency.setTargetAtTime(freq, ctx.currentTime, 0.24);
    ambient.gain.gain.setTargetAtTime(level, ctx.currentTime, 0.18);
  }

  return { init, play, music, ambience, setMuted, toggleChannel,
    get muted() { return muted; },
    get musicMuted() { return musicMuted; },
    get effectsMuted() { return effectsMuted; },
  };
})();
