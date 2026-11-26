'use strict';
// ---------- game flow / UI ----------
const Game = {
  state: 'loading', diff: 'normal', hero: 'raven', stage: 0, god: false, touch: false, fps: 60,
  unlocked: 1, best: 0,
  show(id) {
    for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== id;
    const playing = id === null;
    $('hud').hidden = !playing; $('touch').hidden = !(playing && Game.touch);
  },
  toggleMute() { Audio2.setMuted(!Audio2.muted); updateSoundButtons(); },
  startStage(i, carry, startX) {
    Audio2.init();
    this.stage = i;
    newWorld(i, this.hero, carry, startX);
    Input.consume(); acc = 0; // keep physically held keys (keyup will still arrive); drop stale presses
    this.state = 'play'; this.show(null);
    Audio2.music(STAGES[i].music);
    tryFullscreen();
  },
  pause(on) {
    if (on && this.state === 'play') { this.state = 'paused'; $('pause-menu').hidden = false; Audio2.music(null); Audio2.ambience(null); }
    else if (!on && this.state === 'paused') { Input.consume(); this.state = 'play'; $('pause-menu').hidden = true; Audio2.music(W.bossState === 'fight' ? 'boss' : STAGES[this.stage].music); }
  },
  gameOver() {
    this.state = 'over'; Audio2.music(null); Audio2.ambience(null); Audio2.play('hurt');
    saveBest(W.score);
    $('over-score').textContent = W.score.toLocaleString('en-US');
    this.show('over');
  },
  stageClear() {
    this.state = 'clear'; Audio2.ambience(null); Audio2.play('clear');
    const secs = Math.round((performance.now() - W.startTime) / 1000);
    const lifeBonus = W.lives * 2000, timeBonus = Math.max(0, 300 - secs) * 20;
    W.score += lifeBonus + timeBonus;
    saveBest(W.score);
    const next = this.stage + 1;
    if (next >= STAGES.length) {
      $('vic-score').textContent = W.score.toLocaleString('en-US');
      $('vic-best').textContent = this.best.toLocaleString('en-US');
      const w = W; setTimeout(() => { if (this.state === 'clear' && W === w) { this.state = 'victory'; this.show('victory'); Audio2.music('menu'); } }, 2200);
      return;
    }
    this.unlocked = Math.max(this.unlocked, next + 1);
    try { localStorage.setItem('df2_unlocked', String(this.unlocked)); } catch (e) { /* ignore */ }
    $('clear-title').textContent = `MISSION ${this.stage + 1} COMPLETE`;
    $('clear-stats').innerHTML = `<div><span>Enemies defeated</span><b>${W.kills}</b></div><div><span>Time</span><b>${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}</b></div><div><span>Lives bonus</span><b>+${lifeBonus}</b></div><div><span>Speed bonus</span><b>+${timeBonus}</b></div><div class="tot"><span>Score</span><b>${W.score.toLocaleString('en-US')}</b></div>`;
    $('clear-img').src = `assets/ui/card_${this.hero}.webp`;
    this.carry = { score: W.score, lives: W.lives };
    const w = W; setTimeout(() => { if (this.state === 'clear' && W === w) this.show('clear'); }, 1800); // never pops over a newer game
  },
};
function saveBest(s) {
  if (s > Game.best) { Game.best = s; try { localStorage.setItem('df2_best', String(s)); } catch (e) { /* ignore */ } }
}
function tryFullscreen() {
  if (!Game.touch) return;
  const el = document.documentElement;
  if (!document.fullscreenElement && el.requestFullscreen) el.requestFullscreen({ navigationUI: 'hide' }).then(() => {
    if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {});
  }).catch(() => {});
}
function updateSoundButtons() {
  for (const b of document.querySelectorAll('.btn-sound')) {
    const channel = b.dataset.sound;
    const muted = channel === 'music' ? Audio2.musicMuted : channel === 'effects' ? Audio2.effectsMuted : Audio2.muted;
    const name = { music: 'MUSIC', effects: 'SFX', all: 'SOUND' }[channel];
    b.textContent = name + (muted ? ' OFF' : ' ON');
    b.setAttribute('aria-pressed', String(!muted));
  }
}

// errors inside one frame are logged once and the game keeps running instead of freezing
const seenErrors = new Set();
function reportError(err) { const k = String(err && err.stack || err); if (!seenErrors.has(k)) { seenErrors.add(k); console.error(err); } }
// ---------- main loop (fixed 60 Hz simulation) ----------
let renderedWorld, renderedT, renderedWidth, renderedHeight;
let last = performance.now(), acc = 0, fpsAcc = 0, fpsN = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000; last = now;
  if (dt > 0.1) dt = 0.1;
  fpsAcc += dt; fpsN++;
  if (fpsAcc >= 1) {
    Game.fps = Math.round(fpsN / fpsAcc); fpsAcc = 0; fpsN = 0;
    // adaptive quality: on slow devices step the render resolution down (never below 60%) so play stays smooth
    if (Game.state === 'play' && !document.hidden) {
      Game.slow = Game.fps < 48 ? (Game.slow || 0) + 1 : 0;
      if (Game.slow >= (Game.touch ? 1 : 2) && (View.rs || 1) > 0.6) { View.rs = Math.max(0.6, (View.rs || 1) - 0.15); Game.slow = 0; resize(); }
    }
  }
  Input.update();
  if (Input.pressed.pause && (Game.state === 'play' || Game.state === 'paused')) { Game.pause(Game.state === 'play'); }
  Input.pressed.pause = false;
  if (Game.state === 'play' || Game.state === 'clear') {
    acc += dt;
    while (acc >= DT) {
      try { worldUpdate(DT); } catch (err) { reportError(err); }
      acc -= DT;
      Input.consume();
    }
  }
  if (W && Game.state !== 'select' && (Game.state === 'play' || Game.state === 'clear' || renderedWorld !== W || renderedT !== W.t || renderedWidth !== canvas.width || renderedHeight !== canvas.height)) {
    renderedWorld = W; renderedT = W.t; renderedWidth = canvas.width; renderedHeight = canvas.height; try { render(); } catch (err) { reportError(err); } }
  else if (Game.state === 'select') drawPreview(dt);
}

// ---------- hero select preview ----------
let prevT = 0, prevRig = null;
function drawPreview(dt) {
  prevT += dt;
  const c = $('preview'), x = c.getContext('2d');
  if (!prevRig || prevRig.key !== Game.hero) prevRig = new HeroRig(Game.hero);
  x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height);
  // cycles through the hero's moves so the player sees the real in-game animation
  const cyc = Math.floor(prevT / 2.2) % 5, st = ['idle', 'run', 'crouch', 'idle', 'win'][cyc];
  const fire = cyc === 3 && (prevT * 9 | 0) % 2 === 0;
  prevRig.update(dt, { state: st, vx: st === 'run' ? 300 : 0, aim: cyc === 3 ? -Math.PI / 2 : 0, fire, onGround: true });
  const sc = c.height / 200;
  x.fillStyle = 'rgba(40,24,10,.35)'; x.beginPath(); x.ellipse(c.width / 2, c.height - 12, 70, 10, 0, 0, 7); x.fill();
  prevRig.draw(x, [sc, 0, 0, sc, 0, 0], IMG['rig_' + Game.hero], IMG['rig_' + Game.hero + '_d'], c.width / 2 / sc, (c.height - 12) / sc, 1);
  x.setTransform(1, 0, 0, 1, 0, 0);
}

// ---------- UI wiring ----------
function buildMenus() {
  const box = $('heroes');
  const STATS = { raven: [3, 3, 3], luna: [5, 2, 2], nova: [3, 3, 4], titan: [2, 5, 5] };
  HERO_KEYS.forEach(k => {
    const h = HEROES[k], b = document.createElement('button');
    b.className = 'hero' + (k === Game.hero ? ' active' : ''); b.dataset.hero = k;
    const bar = (n) => '<i>' + '■'.repeat(n) + '<s>' + '■'.repeat(5 - n) + '</s></i>';
    const [sp, ar, pw] = STATS[k];
    b.innerHTML = `<img src="assets/ui/card_${k}.webp" alt="${h.name}"><b>${h.name}</b><small>${h.role}</small><span class="st">SPD ${bar(sp)}<br>ARM ${bar(ar)}<br>PWR ${bar(pw)}</span>`;
    b.onclick = () => { Game.hero = k; Audio2.init(); Audio2.play('select'); document.querySelectorAll('.hero').forEach(x => x.classList.toggle('active', x === b)); $('perk').textContent = `${h.name} — ${h.perk}`; prevT = 0; };
    box.append(b);
  });
  $('perk').textContent = `${HEROES[Game.hero].name} — ${HEROES[Game.hero].perk}`;
  const ms = $('missions');
  STAGES.forEach((s, i) => {
    const b = document.createElement('button'); b.className = 'mission'; b.dataset.i = i;
    b.innerHTML = `<b>${i + 1}</b><span>${s.name}</span>`;
    b.onclick = () => { if (i < Game.unlocked) { Game.stage = i; refreshMissions(); Audio2.play('select'); } };
    ms.append(b);
  });
  refreshMissions();
  $('btn-play').onclick = () => { Audio2.init(); Audio2.music('menu'); Game.state = 'select'; Game.show('select'); };
  $('btn-how').onclick = () => { $('how').hidden = !$('how').hidden; };
  $('btn-diff').onclick = () => { const o = ['easy', 'normal', 'hard']; Game.diff = o[(o.indexOf(Game.diff) + 1) % 3]; $('btn-diff').textContent = 'DIFFICULTY: ' + { easy: 'RECRUIT', normal: 'SOLDIER', hard: 'ELITE' }[Game.diff]; };
  $('btn-full').onclick = () => { const el = document.documentElement; if (!document.fullscreenElement && el.requestFullscreen) el.requestFullscreen().catch(() => {}); else if (document.exitFullscreen) document.exitFullscreen(); };
  for (const b of document.querySelectorAll('.btn-sound')) b.onclick = () => {
    Audio2.init();
    if (b.dataset.sound === 'all') Game.toggleMute();
    else { Audio2.toggleChannel(b.dataset.sound); updateSoundButtons(); }
  };
  updateSoundButtons();
  $('btn-back').onclick = () => { Game.state = 'menu'; Game.show('menu'); };
  $('btn-start').onclick = () => Game.startStage(Game.stage, null);
  $('btn-pause').onclick = () => Game.pause(true);
  $('btn-resume').onclick = () => Game.pause(false);
  $('btn-restart').onclick = () => { $('pause-menu').hidden = true; Game.startStage(Game.stage, { score: 0, lives: DIFF[Game.diff].lives }, W.checkpoint || undefined); };
  $('btn-quit').onclick = () => { $('pause-menu').hidden = true; toMenu(); };
  $('btn-continue').onclick = () => Game.startStage(Game.stage, { score: 0, lives: DIFF[Game.diff].lives }, W.checkpoint || undefined);
  $('btn-over-menu').onclick = toMenu;
  $('btn-next').onclick = () => Game.startStage(Game.stage + 1, Game.carry);
  $('btn-clear-menu').onclick = toMenu;
  $('btn-vic-menu').onclick = toMenu;
}
function refreshMissions() {
  document.querySelectorAll('.mission').forEach(b => {
    const i = +b.dataset.i;
    b.disabled = i >= Game.unlocked; b.classList.toggle('active', i === Game.stage);
    if (i >= Game.unlocked) b.title = 'Clear the previous mission to unlock';
  });
}
function toMenu() { Game.state = 'menu'; W = null; renderedWorld = null; Audio2.ambience(null); Game.show('menu'); Audio2.music('menu'); refreshMissions(); $('best').textContent = Game.best ? 'BEST SCORE ' + Game.best.toLocaleString('en-US') : ''; }

function checkOrientation() {
  const portrait = window.innerHeight > window.innerWidth && Game.touch;
  $('rotate').hidden = !portrait;
  if (portrait && Game.state === 'play') Game.pause(true);
}

async function boot() {
  Game.touch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
  document.body.classList.toggle('touch', Game.touch);
  try {
    Game.unlocked = Math.max(1, +(localStorage.getItem('df2_unlocked') || 1));
    Game.best = +(localStorage.getItem('df2_best') || 0);
  } catch (e) { /* storage unavailable */ }
  if (new URLSearchParams(location.search).has('all')) Game.unlocked = 4;
  setupTouch();
  window.addEventListener('resize', checkOrientation); checkOrientation();
  requestAnimationFrame(frame);
  try {
    await loadAll(p => { $('load-bar').style.width = Math.round(p * 100) + '%'; $('load-pct').textContent = Math.round(p * 100) + '%'; });
  } catch (err) {
    $('load-err').hidden = false; $('load-err').textContent = 'Some game files could not be loaded:\n' + err.message;
    console.error(err); return;
  }
  fitHitboxes();
  if (new URLSearchParams(location.search).has('hitboxes')) Game.showHitboxes = true;
  buildMenus();
  Game.state = 'menu'; Game.show('menu');
  $('best').textContent = Game.best ? 'BEST SCORE ' + Game.best.toLocaleString('en-US') : '';
  document.body.classList.add('ready');
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
}
// test / debug hook (used by the automated Playwright checks)
window.__spawn = (t, x, y) => spawnEnemy(t, x, y);
window.__DF = { Game, get W() { return W; }, Input, IMG, STAGES, startStage: (i, h) => { if (h) Game.hero = h; Game.startStage(i, null); } };
boot();
