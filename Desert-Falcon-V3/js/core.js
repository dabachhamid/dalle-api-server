'use strict';
// ---------- core: canvas, asset loading, input, helpers ----------
const VH = 720;            // logical view height (world units)
const GY = 600;            // default ground surface
const GRAV = 2300;
const DT = 1 / 60;
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a);
const rndi = (a, b) => Math.floor(rnd(a, b + 1));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

// ---------- canvas ----------
const canvas = $('c');
const ctx = canvas.getContext('2d', { alpha: false });
const View = { w: 1280, h: VH, k: 1, dpr: 1 };
function resize() {
  const iw = window.innerWidth, ih = window.innerHeight;
  const coarse = matchMedia('(pointer:coarse)').matches;
  View.dpr = Math.min(window.devicePixelRatio || 1, coarse ? 1.25 : 2) * (View.rs || 1); // rs = adaptive render scale
  canvas.width = Math.round(iw * View.dpr);
  canvas.height = Math.round(ih * View.dpr);
  canvas.style.width = iw + 'px'; canvas.style.height = ih + 'px';
  // HUD scale (always the full 720-unit height)
  View.k = canvas.height / VH;
  View.hudW = Math.min(canvas.width / View.k, 1700);
  View.hox = (canvas.width - View.hudW * View.k) / 2;
  // world scale: on small touch screens zoom in (crop a strip of sky) so characters stay large and readable
  const small = coarse && ih < 560;
  View.crop = small ? 90 : 0;
  View.wk = canvas.height / (VH - View.crop);
  View.w = Math.min(canvas.width / View.wk, 1700);
  View.ox = (canvas.width - View.w * View.wk) / 2;
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 200));
resize();

// ---------- assets ----------
const IMG = {};      // name -> HTMLImageElement / canvas
const FX = {};       // generated effect canvases
// cut-out sprites still drawn whole (everything else is a skeletal rig)
const SPRITES_USED = ['heli', 'general', 'crate', 'palm', 'tower'];
const ASSET_LIST = (() => {
  const L = [];
  for (const n of ['raven', 'luna', 'nova', 'titan']) {
    L.push(['face_' + n, 'assets/ui/face_' + n + '.webp']);
  }
  for (const n of SPRITES_USED) L.push([n, 'assets/sprites/' + n + '.webp']);
  for (const n of Object.keys(RIG_DATA)) L.push(['rig_' + n, 'assets/rig/' + n + '.webp']);
  for (const n of Object.keys(ASSET_META.bg)) for (const l of ['far', 'mid', 'ground']) L.push([n + '_' + l, 'assets/bg/' + n + '_' + l + '.webp']);
  return L;
})();

function loadImage(name, src) {
  return new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => {
      const done = () => { IMG[name] = im; res(im); };
      if (im.decode) im.decode().then(done, done); else done();
    };
    im.onerror = () => rej(new Error('Failed to load ' + src));
    im.src = src;
  });
}
async function loadAll(onProgress) {
  let n = 0; const errors = [];
  await Promise.all(ASSET_LIST.map(([k, src]) => loadImage(k, src).catch(e => errors.push(e.message)).finally(() => onProgress(++n / ASSET_LIST.length))));
  if (errors.length) throw new Error(errors.join('\n'));
  buildDerived();
}
function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
function tinted(img, color, mode) {
  const c = makeCanvas(img.width, img.height), x = c.getContext('2d');
  x.drawImage(img, 0, 0);
  x.globalCompositeOperation = mode || 'source-atop';
  x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
  return c;
}
function buildDerived() {
  // white flash silhouettes + crimson rage tint for the remaining whole sprites
  for (const k of SPRITES_USED) IMG[k + '_w'] = tinted(IMG[k], 'rgba(255,255,255,0.85)');
  for (const k of ['general', 'heli']) IMG[k + '_r'] = tinted(IMG[k], 'rgba(255,30,10,0.75)');
  // rig atlases: darker copy for far-side limbs, white copy for hit flashes, crimson copy of the walker for hostile robots
  for (const n of Object.keys(RIG_DATA)) {
    const a = IMG['rig_' + n];
    IMG['rig_' + n + '_d'] = tinted(a, 'rgba(25,20,40,0.3)');
    IMG['rig_' + n + '_w'] = tinted(a, 'rgba(255,255,255,0.9)');
    IMG['rig_' + n + '_r'] = tinted(a, 'rgba(255,40,20,0.7)');
  }
  {
    const m = IMG.rig_e_mech, c2 = makeCanvas(m.width, m.height), x2 = c2.getContext('2d');
    x2.drawImage(m, 0, 0); x2.globalCompositeOperation = 'multiply'; x2.fillStyle = '#c0453a'; x2.fillRect(0, 0, c2.width, c2.height);
    x2.globalCompositeOperation = 'destination-in'; x2.drawImage(m, 0, 0);
    x2.globalCompositeOperation = 'source-over'; x2.globalAlpha = 0.25; x2.drawImage(m, 0, 0);
    IMG.rig_e_mech_red = c2; IMG.rig_e_mech_red_d = tinted(c2, 'rgba(25,20,40,0.3)'); IMG.rig_e_mech_red_r = tinted(c2, 'rgba(255,60,30,0.6)');
  }
  buildFx();
}
// cartoon explosion frames, bridge plank tile, ledge rock pieces
function buildFx() {
  const N = 12, S = 160;
  const ex = makeCanvas(S * N, S), x = ex.getContext('2d');
  for (let f = 0; f < N; f++) {
    const t = f / (N - 1), cx = f * S + S / 2, cy = S / 2;
    const blobs = 9;
    const rr = (0.35 + 0.65 * Math.min(1, t * 2.2)) * S * 0.36;
    // smoke stage
    if (t > 0.35) {
      x.fillStyle = `rgba(70,60,58,${0.9 * (1 - t)})`;
      for (let i = 0; i < blobs; i++) { const a = i / blobs * 6.28 + f * 0.2; x.beginPath(); x.arc(cx + Math.cos(a) * rr * 0.65, cy + Math.sin(a) * rr * 0.55 - t * 18, rr * 0.55, 0, 7); x.fill(); }
    }
    const fire = [['#5b1a0a', 1.0], ['#d9401c', 0.88], ['#ff9a1f', 0.66], ['#ffe066', 0.42], ['#fffbe6', 0.2]];
    const fade = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4;
    for (const [col, s] of fire) {
      x.fillStyle = col; x.globalAlpha = fade;
      for (let i = 0; i < blobs; i++) {
        const a = i / blobs * 6.28 + f * 0.31;
        const r = rr * s * (0.55 + 0.25 * Math.sin(i * 3.1 + f));
        x.beginPath(); x.arc(cx + Math.cos(a) * rr * 0.45 * s, cy + Math.sin(a) * rr * 0.4 * s - t * 10, r, 0, 7); x.fill();
      }
    }
    x.globalAlpha = 1;
  }
  FX.explosion = ex; FX.exN = N; FX.exS = S;
  // wooden bridge plank tile
  const p = makeCanvas(48, 34), px = p.getContext('2d');
  const gr = px.createLinearGradient(0, 0, 0, 34); gr.addColorStop(0, '#b98552'); gr.addColorStop(0.45, '#8a5a32'); gr.addColorStop(1, '#4d2f18');
  px.fillStyle = gr; px.fillRect(2, 0, 44, 30);
  px.strokeStyle = 'rgba(60,35,15,.6)'; px.lineWidth = 1;
  for (let i = 0; i < 5; i++) { px.beginPath(); px.moveTo(5, 5 + i * 5); px.bezierCurveTo(18, 3 + i * 5, 30, 8 + i * 5, 44, 5 + i * 5); px.stroke(); }
  px.fillStyle = '#2b1a0d'; px.fillRect(0, 0, 2, 34); px.fillRect(46, 0, 2, 34);
  px.fillStyle = '#d7d2c4'; px.beginPath(); px.arc(9, 6, 2, 0, 7); px.arc(39, 6, 2, 0, 7); px.fill();
  FX.plank = p;
  // pre-rendered glows (avoid creating gradients every frame)
  const glow = (r, stops) => { const g = makeCanvas(r * 2, r * 2), gx = g.getContext('2d'), gr = gx.createRadialGradient(r, r, 1, r, r, r); for (const [o, col] of stops) gr.addColorStop(o, col); gx.fillStyle = gr; gx.fillRect(0, 0, r * 2, r * 2); return g; };
  FX.flash = glow(64, [[0, 'rgba(255,255,230,1)'], [0.35, 'rgba(255,220,90,.9)'], [1, 'rgba(255,120,20,0)']]);
  FX.ebul = glow(16, [[0, '#fff'], [0.45, '#ff9a3c'], [1, 'rgba(255,60,20,0)']]);
  FX.plasma = glow(32, [[0, '#fff'], [0.4, 'rgba(90,240,255,.95)'], [1, 'rgba(40,140,255,0)']]);
}

// ---------- input ----------
const Input = {
  keys: {}, pressed: {}, touch: { left: false, right: false, up: false, down: false, jump: false, fire: false, bomb: false, use: false },
  down(a) {
    const k = this.keys, t = this.touch, g = this.pad;
    switch (a) {
      case 'left': return k.ArrowLeft || k.KeyA || t.left || g.left;
      case 'right': return k.ArrowRight || k.KeyD || t.right || g.right;
      case 'up': return k.ArrowUp || k.KeyW || t.up || g.up;
      case 'down': return k.ArrowDown || k.KeyS || t.down || g.down;
      case 'jump': return k.Space || k.KeyK || k.KeyZ || t.jump || g.jump;
      case 'fire': return k.KeyJ || k.KeyX || k.ControlLeft || k.Enter || t.fire || g.fire;
      case 'bomb': return k.KeyL || k.KeyC || t.bomb || g.bomb;
      case 'use': return k.KeyE || k.KeyF || t.use || g.use;
    }
    return false;
  },
  prev: {},
  pad: {},
  latch: {},
  consume() { for (const k in this.pressed) if (k !== 'pause') this.pressed[k] = false; },
  releaseAll() { this.keys = {}; for (const k in this.touch) this.touch[k] = false; document.querySelectorAll('.tb.on').forEach(b => b.classList.remove('on')); },
  update() {
    // gamepad
    const gp = navigator.getGamepads ? Array.from(navigator.getGamepads()).find(Boolean) : null;
    const p = this.pad = {};
    if (gp) {
      const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0, b = i => gp.buttons[i] && gp.buttons[i].pressed;
      p.left = ax < -0.4 || b(14); p.right = ax > 0.4 || b(15); p.up = ay < -0.5 || b(12); p.down = ay > 0.5 || b(13);
      p.jump = b(0); p.fire = b(2) || b(7); p.bomb = b(1) || b(6); p.use = b(3); p.pause = b(9);
    }
    for (const a of ['left', 'right', 'up', 'down', 'jump', 'fire', 'bomb', 'use']) {
      const d = !!this.down(a);
      // latched presses survive a key/tap that goes down and up between two frames
      // presses stay pending until a simulation step consumes them (no lost inputs on 120/144 Hz screens)
      this.pressed[a] = !!this.pressed[a] || (d && !this.prev[a]) || !!this.latch[a];
      this.latch[a] = false;
      this.prev[a] = d;
    }
    const pp = !!p.pause; this.pressed.pause = (pp && !this.prev.pause) || this.pressed.pause; this.prev.pause = pp;
  },
};
const KEYMAP = { Space: 'jump', KeyK: 'jump', KeyZ: 'jump', KeyJ: 'fire', KeyX: 'fire', ControlLeft: 'fire', Enter: 'fire', KeyL: 'bomb', KeyC: 'bomb', KeyE: 'use', KeyF: 'use' };
const PREVENT = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
window.addEventListener('keydown', e => {
  if (PREVENT.has(e.code)) e.preventDefault();
  if (!Input.keys[e.code]) { const a = KEYMAP[e.code]; if (a) Input.latch[a] = true; }
  Input.keys[e.code] = true;
  if (e.code === 'KeyP' || e.code === 'Escape') Input.pressed.pause = true;
  if (e.code === 'KeyM') Game.toggleMute && Game.toggleMute();
});
window.addEventListener('keyup', e => { Input.keys[e.code] = false; });
window.addEventListener('blur', () => { Input.releaseAll(); if (Game.state === 'play') Game.pause(true); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { Input.releaseAll(); if (Game.state === 'play') Game.pause(true); } });
// block pinch / double-tap zoom and page scrolling while playing
for (const ev of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(ev, e => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', e => { if (e.target.closest && !e.target.closest('.screen')) e.preventDefault(); }, { passive: false });

// touch: floating joystick on the left half + buttons on the right
function setupTouch() {
  const zone = $('stickzone'), base = $('stick'), knob = $('knob');
  let sid = null, sx = 0, sy = 0;
  const T = Input.touch;
  const setStick = (dx, dy) => {
    const r = 56, d = Math.hypot(dx, dy), m = d > r ? r / d : 1;
    knob.style.transform = `translate(${dx * m}px,${dy * m}px)`;
    T.left = dx < -18; T.right = dx > 18; T.up = dy < -30; T.down = dy > 30;
  };
  zone.addEventListener('pointerdown', e => {
    if (sid !== null) return;
    sid = e.pointerId; sx = e.clientX; sy = e.clientY;
    zone.setPointerCapture(e.pointerId);
    base.style.left = sx + 'px'; base.style.top = sy + 'px'; base.classList.add('on');
    setStick(0, 0); e.preventDefault();
  });
  zone.addEventListener('pointermove', e => { if (e.pointerId === sid) { setStick(e.clientX - sx, e.clientY - sy); e.preventDefault(); } });
  const end = e => { if (e.pointerId !== sid) return; sid = null; setStick(0, 0); T.left = T.right = T.up = T.down = false; base.classList.remove('on'); };
  zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);
  // action buttons: each finger is tracked separately and may slide from one button to another
  // (e.g. FIRE -> JUMP) without lifting; lifting/cancelling/leaving the screen always releases it
  const btnZone = $('btnzone'), fingers = new Map();
  const btnAt = (x, y) => { const el = document.elementFromPoint(x, y); return el && el.dataset && el.dataset.btn ? el : null; };
  const refresh = () => {
    for (const k of ['fire', 'jump', 'bomb', 'use']) T[k] = false;
    document.querySelectorAll('.tb').forEach(b => b.classList.remove('on'));
    for (const b of fingers.values()) if (b) { T[b.dataset.btn] = true; b.classList.add('on'); }
  };
  btnZone.addEventListener('pointerdown', e => {
    const b = btnAt(e.clientX, e.clientY); fingers.set(e.pointerId, b);
    if (b) Input.latch[b.dataset.btn] = true;
    btnZone.setPointerCapture(e.pointerId); refresh(); e.preventDefault();
  });
  btnZone.addEventListener('pointermove', e => {
    if (!fingers.has(e.pointerId)) return;
    const b = btnAt(e.clientX, e.clientY), was = fingers.get(e.pointerId);
    if (b !== was) { fingers.set(e.pointerId, b); if (b) Input.latch[b.dataset.btn] = true; refresh(); }
    e.preventDefault();
  });
  const up = e => { if (fingers.delete(e.pointerId)) refresh(); };
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) btnZone.addEventListener(ev, up);
  window.addEventListener('blur', () => { fingers.clear(); refresh(); });
}
