'use strict';
// ---------- gameplay ----------
const HEROES = {
  raven: { name: 'RAVEN', role: 'Balanced commando', speed: 330, jump: 960, hp: 5, weapon: 'rifle', grenades: 15, jumps: 1, perk: 'Extra grenades, steady rifle' },
  luna: { name: 'LUNA', role: 'Speed scout', speed: 395, jump: 940, hp: 4, weapon: 'smg', grenades: 10, jumps: 2, perk: 'Double jump, rapid SMG' },
  nova: { name: 'NOVA', role: 'Tech engineer', speed: 340, jump: 950, hp: 5, weapon: 'plasma', grenades: 10, jumps: 1, perk: 'Piercing plasma bolts, tougher walker' },
  titan: { name: 'TITAN', role: 'Heavy gunner', speed: 300, jump: 905, hp: 7, weapon: 'bazooka', grenades: 10, jumps: 1, perk: 'Heavy armor, rocket launcher' },
};
const HERO_KEYS = ['raven', 'luna', 'nova', 'titan'];
const WEAPONS = {
  rifle: { rate: 0.12, dmg: 1.15, spd: 1500, kind: 'bullet', sfx: 'rifle', label: 'RIFLE' },
  smg: { rate: 0.085, dmg: 0.8, spd: 1450, kind: 'bullet', spread: 0.06, sfx: 'smg', label: 'SMG' },
  plasma: { rate: 0.2, dmg: 1.5, spd: 1100, kind: 'plasma', pierce: 3, sfx: 'plasma', label: 'PLASMA' },
  bazooka: { rate: 0.42, dmg: 3, spd: 650, kind: 'rocket', splash: 85, sfx: 'rocket', label: 'BAZOOKA' },
  hmg: { rate: 0.06, dmg: 1.2, spd: 1650, kind: 'bullet', spread: 0.035, sfx: 'hmg', label: 'HEAVY MG', ammo: 220 },
  spread: { rate: 0.17, dmg: 1, spd: 1250, kind: 'bullet', fan: 5, sfx: 'smg', label: 'SPREAD', ammo: 70 },
  rockets: { rate: 0.3, dmg: 4, spd: 700, kind: 'rocket', splash: 100, homing: true, sfx: 'rocket', label: 'ROCKETS', ammo: 35 },
};
const DIFF = {
  easy: { hp: 0.75, fire: 0.75, lives: 5, tokens: 1, dmgInv: 1.6 },
  normal: { hp: 1, fire: 1, lives: 3, tokens: 2, dmgInv: 1.3 },
  hard: { hp: 1.3, fire: 1.3, lives: 2, tokens: 3, dmgInv: 1.1 },
};
// enemy definitions: sprite, draw height, hitbox, hp, score, speed, timing of the attack telegraph
const EDEF = {
  saber: { img: 'saber', h: 128, bw: 58, bh: 112, hp: 3, score: 100, speed: 120, run: 230, wind: 0.42, range: 92 },
  gunner: { img: 'gunner', h: 118, bw: 62, bh: 106, hp: 4, score: 150, speed: 85, wind: 0.5 },
  bazooka: { img: 'bazooka', h: 118, bw: 62, bh: 106, hp: 5, score: 200, speed: 70, wind: 0.75 },
  shield: { img: 'shield', h: 136, bw: 70, bh: 122, hp: 9, score: 300, speed: 62, wind: 0.55, range: 110 },
  grenadier: { img: 'grenadier', h: 124, bw: 58, bh: 110, hp: 3, score: 200, speed: 0, wind: 0.6 },
  dog: { img: 'dog', h: 74, bw: 90, bh: 58, hp: 2, score: 120, speed: 320, wind: 0.28 },
  para: { img: 'para', h: 175, bw: 50, bh: 70, hp: 2, score: 150, speed: 0, wind: 0.4 },
  jetpack: { img: 'jetpack', h: 104, bw: 58, bh: 84, hp: 3, score: 250, speed: 0, fly: true, wind: 0.45 },
  robot: { img: 'robot', h: 168, bw: 108, bh: 150, hp: 13, score: 600, speed: 70, solid: true, wind: 0.65 },
  jeep: { img: 'jeep', h: 175, bw: 300, bh: 120, hp: 24, score: 1200, speed: 150, solid: true, wind: 0.55 },
  heli: { img: 'heli', h: 100, bw: 220, bh: 86, hp: 22, score: 1500, fly: true, wind: 0.5 },
  tank: { img: 'rtank', h: 300, bw: 330, bh: 220, hp: 95, score: 10000, boss: true, solid: true, title: 'ROCKET TANK "THUNDERHOOF"' },
  gunship: { img: 'heli', h: 170, bw: 380, bh: 140, hp: 115, score: 12000, boss: true, fly: true, title: 'GUNSHIP "DUST HORNET"' },
  warlord: { img: 'robot', h: 350, bw: 220, bh: 300, hp: 140, score: 15000, boss: true, solid: true, title: 'SCRAP WARLORD MK-II' },
  general: { img: 'general', h: 430, bw: 280, bh: 300, hp: 190, score: 30000, boss: true, title: 'WARLORD GENERAL KHAZAR' },
};

let W = null; // current world state

function newWorld(stageIndex, heroKey, carry, startX) {
  const lvl = buildStage(stageIndex);
  const h = HEROES[heroKey];
  W = {
    lvl, hero: heroKey, t: 0, cam: { x: 0, look: 0 }, shake: 0,
    enemies: [], pb: [], eb: [], parts: [], pickups: [], vehicles: [], popups: [], fx: [],
    spawnIdx: 0, fightIdx: 0, fight: null, lock: null, goT: 0, boss: null, bossState: 'none', bannerT: 0, banner: '', bannerSub: '',
    score: carry ? carry.score : 0, lives: carry ? carry.lives : DIFF[Game.diff].lives,
    combo: 0, comboT: 0, kills: 0, checkpoint: startX || 0, clearT: 0, startTime: performance.now(), deaths: 0,
    player: null, tokens: 0,
  };
  for (const p of lvl.props) if (p.type === 'mech' && p.x > (startX || 0) - 200) W.vehicles.push(makeMech(p.x, p.y));
  for (const s of lvl.supplies) if (s.x > (startX || 0)) W.pickups.push({ type: s.type, x: s.x, y: surfaceAt(s.x), vy: 0, t: 0, onGround: true, placed: true });
  for (const c of lvl.flags) if (c.x <= (startX || 0) + 10) { c.up = true; c.t = 0.6; }
  const sx = startX || 160;
  W.cam.x = clamp(sx - 220, 0, lvl.length - View.w);
  while (W.spawnIdx < lvl.spawns.length && lvl.spawns[W.spawnIdx].x < sx + 120) W.spawnIdx++;
  while (W.fightIdx < lvl.fights.length && lvl.fights[W.fightIdx].x < sx) W.fightIdx++;
  W.player = makePlayer(heroKey, sx, surfaceAt(sx) - 300);
  W.player.grenades = h.grenades;
  W.banner = lvl.def.name; W.bannerSub = stageIndex === 0 && !startX
    ? (Game.touch ? 'Drag left joystick · Tap JUMP or FIRE' : 'Move with ← → · Space jumps · J fires')
    : lvl.def.sub;
  W.bannerT = startX ? 1.25 : 2.65;
  return W;
}

// ---------- collision ----------
function surfaceBelow(x, y) {
  let best = Infinity;
  for (const s of W.lvl.solids) if (x >= s.x && x <= s.x + s.w && s.y >= y - 4 && s.y < best) best = s.y;
  for (const p of W.lvl.plats) if (x >= p.x && x <= p.x + p.w && p.y >= y - 4 && p.y < best) best = p.y;
  return best;
}
function surfaceAt(x) { return surfaceBelow(x, -500); }
// axis-separated movement; horizontal contacts are resolved by the smallest penetration so bodies can
// never be pushed *through* a block, and small ledges (<= 22px) are stepped up automatically.
function moveBody(b, dt) {
  const hw = b.w / 2;
  b.x += b.vx * dt; b.wallHit = 0;
  for (const s of W.lvl.solids) {
    if (b.y > s.y + 1 && b.y - b.h < s.y + s.h && b.x + hw > s.x && b.x - hw < s.x + s.w) {
      if (b.onGround && b.y - s.y <= 22 && !s.crate) { b.y = s.y; continue; } // step up
      const pl = b.x + hw - s.x, pr = s.x + s.w - (b.x - hw);
      if (pl < pr) { b.x = s.x - hw; b.wallHit = 1; } else { b.x = s.x + s.w + hw; b.wallHit = -1; }
      if (b.vx * b.wallHit > 0) b.vx = 0;
    }
  }
  const py = b.y;
  if (!b.fly) b.vy = Math.min(b.vy + GRAV * dt * (b.grav || 1) * (b.vy > 0 ? 1.12 : 1), 1350);
  b.y += b.vy * dt;
  const was = b.onGround; b.onGround = false;
  if (b.vy >= 0) {
    let land = Infinity;
    for (const s of W.lvl.solids) if (b.x + hw > s.x + 2 && b.x - hw < s.x + s.w - 2 && py <= s.y + 1 && b.y >= s.y) land = Math.min(land, s.y);
    if (!(b.dropT > 0)) for (const p of W.lvl.plats) if (b.x > p.x && b.x < p.x + p.w && py <= p.y + 1 && b.y >= p.y) land = Math.min(land, p.y);
    if (land < Infinity) { b.y = land; b.vy = 0; b.onGround = true; }
  } else {
    for (const s of W.lvl.solids) if (b.x + hw > s.x + 2 && b.x - hw < s.x + s.w - 2 && py - b.h >= s.y + s.h - 1 && b.y - b.h < s.y + s.h) { b.y = s.y + s.h + b.h; b.vy = 0; }
  }
  // safety: never end a step embedded inside a solid
  for (const s of W.lvl.solids) {
    if (b.x > s.x + 2 && b.x < s.x + s.w - 2 && b.y > s.y + 4 && b.y - b.h < s.y + s.h - 4) {
      if (b.y - s.y < s.y + s.h - (b.y - b.h)) { b.y = s.y; b.vy = Math.min(0, b.vy); b.onGround = true; }
      else { b.y = s.y + s.h + b.h; b.vy = Math.max(0, b.vy); }
    }
  }
  if (b.dropT > 0) b.dropT -= dt;
  b.landed = !was && b.onGround;
  b.impact = b.landed ? (b.lastVy || 0) : 0;
  b.lastVy = b.vy || b.lastVy;
  if (!b.onGround) b.lastVy = b.vy;
}
const box = b => {
  const ox = b.hbo ? b.hbo * (b.d ? rigFace(b) : b.face) : 0;
  return { x: b.x + ox - b.w / 2, y: b.y + (b.hby || 0) - b.h, w: b.w, h: b.h };
};
// Hitboxes measured from each sprite's real painted body (tools/build_rig.py 'hb'), scaled to its on-screen height.
// Parachutists are hit on the soldier (not the canopy); the general's box follows his drawn offset behind the parapet.
function fitHitboxes() {
  for (const [type, d] of Object.entries(EDEF)) {
    const key = RIG_OF[type]; if (!key) continue;
    const R = RIG_DATA['e_' + key]; if (!R || !R.hb) continue;
    const k = d.h / R.size[1], hb = R.hb;
    let top = hb[1];
    if (type === 'para') top = 150;
    d.bw = Math.round((hb[2] - hb[0]) * k);
    d.bh = Math.round((hb[3] - top) * k);
    d.hbo = ((hb[0] + hb[2]) / 2 - R.size[0] / 2) * k;
    d.hby = (hb[3] - R.size[1]) * k + (type === 'general' ? 32 : 0);
  }
}

// ---------- player ----------
function makePlayer(key, x, y) {
  const h = HEROES[key];
  return {
    key, def: h, x, y, vx: 0, vy: 0, w: 46, h: 140, face: 1, hp: h.hp, maxhp: h.hp, inv: 2, onGround: false,
    coyote: 0, jumpBuf: 0, jumpsLeft: 0, crouch: false, fireCd: 0, weapon: h.weapon, ammo: Infinity,
    grenades: h.grenades, anim: 0, aim: 0, dead: 0, vehicle: null, grav: 1, hurtT: 0, flash: 0, muzzleT: 0, landT: 0,
    rig: new HeroRig(key), anState: 'idle', fireFlag: false, throwT: 0, skidT: 0,
  };
}
function playerUpdate(p, dt) {
  p.fireFlag = false;
  if (p.dead > 0) {
    p.deadT += dt;
    if (!p.onGround || p.fellPit) { p.vy += GRAV * dt; p.y += p.vy * dt; p.x += p.vx * dt; if (!p.fellPit) { const s = surfaceBelow(p.x, p.y - 30); if (p.y >= s) { p.y = s; p.vy = 0; p.vx *= 0.5; p.onGround = true; } } }
    else p.vx *= 0.9;
    p.dead -= dt;
    animatePlayer(p, dt);
    if (p.dead <= 0) respawn(p);
    return;
  }
  if (p.vehicle) { mechDrive(p.vehicle, p, dt); return; }
  if (Game.state === 'clear' || W.bossState === 'dead') { p.vx = lerp(p.vx, 0, dt * 8); moveBody(p, dt); animatePlayer(p, dt); return; }
  const L = Input.down('left'), R = Input.down('right'), U = Input.down('up'), D = Input.down('down');
  const def = p.def;
  const ceiling = p.crouch && W.lvl.solids.some(s => overlap(
    { x: p.x - p.w / 2, y: p.y - 140, w: p.w, h: 52 }, s));
  p.crouch = p.onGround && (D || ceiling);
  const target = (R ? 1 : 0) - (L ? 1 : 0);
  const prevX = p.x;
  if (target && p.hurtT <= 0 && Math.abs(p.vx) < 25) p.face = target;
  const max = def.speed * (p.crouch ? 0.42 : 1);
  // responsive acceleration (snappy start, short skid on release)
  const acc = p.onGround ? (target ? 3400 : 2600) : 2000;
  const want = p.hurtT > 0 ? p.vx : target * max;
  p.accel = clamp((want - p.vx) / 400, -1, 1);
  if (p.vx < want) p.vx = Math.min(want, p.vx + acc * dt); else if (p.vx > want) p.vx = Math.max(want, p.vx - acc * dt);
  if (!target && p.onGround && Math.abs(p.vx) > 200 && p.skidT <= 0 && p.prevTarget) { p.skidT = 0.2; dust(p.x + p.face * 20, p.y, 4); }
  p.prevTarget = target; p.skidT -= dt;
  // jumping: coyote time + input buffer + variable height
  if (p.onGround) { p.coyote = 0.1; p.jumpsLeft = def.jumps; } else p.coyote -= dt;
  if (Input.pressed.jump) p.jumpBuf = 0.13; else p.jumpBuf -= dt;
  if (p.jumpBuf > 0 && p.hurtT <= 0) {
    if (D && p.onGround && onPlatform(p)) { p.dropT = 0.25; p.jumpBuf = 0; p.onGround = false; p.y += 2; }
    else if (p.coyote > 0 || (def.jumps > 1 && p.jumpsLeft > 0)) {
      if (p.coyote <= 0) p.jumpsLeft--; else p.jumpsLeft = def.jumps - 1;
      p.vy = -def.jump * (p.coyote > 0 ? 1 : 0.88); p.coyote = 0; p.jumpBuf = 0; p.onGround = false;
      Audio2.play('jump'); dust(p.x, p.y, 6);
    }
  }
  if (!Input.down('jump') && p.vy < -260) p.vy += GRAV * dt * 0.9;
  p.h = p.crouch ? 58 : 140;
  moveBody(p, dt);
  if (p.landed) { Audio2.play('land'); dust(p.x, p.y, 5); if (p.impact > 700) p.landT = 0.12; }
  p.landT -= dt;
  // stay inside the visible play area (and inside a locked arena)
  const minX = (W.lock ? W.lock.x : W.cam.x) + 28, maxX = (W.lock ? W.lock.x + View.w : W.cam.x + View.w) - 28;
  if (p.x < minX) { p.x = minX; if (p.vx < 0) p.vx = 0; }
  if (p.x > maxX) { p.x = maxX; if (p.vx > 0) p.vx = 0; }
  if (p.y > 900) killPlayer(p, true);
  if (target && p.hurtT <= 0 && p.vx * target > 0) p.face = target;
  p.travel = (p.x - prevX) * p.face;
  // aiming
  // aiming: up, diagonal up (up + direction), and in the air diagonal down / straight down
  const moveKey = L || R;
  if (U) p.aimA = moveKey ? -Math.PI / 4 : -Math.PI / 2;
  else if (D && !p.onGround) p.aimA = moveKey ? Math.PI / 4 : Math.PI / 2;
  else p.aimA = 0;
  p.aim = Math.sign(p.aimA);
  p.fireCd -= dt; p.muzzleT -= dt; p.throwT -= dt;
  const firing = (Input.down('fire') || Input.pressed.fire) && p.fireCd <= 0 && p.hurtT <= 0 && p.dead <= 0;
  p.fireFlag = firing;
  if (Input.pressed.bomb && p.grenades > 0 && p.hurtT <= 0) {
    p.grenades--; Audio2.play('grenade'); p.throwT = 0.25;
    W.pb.push({ kind: 'grenade', x: p.x + p.face * 20, y: p.y - 110, vx: p.face * 480 + p.vx * 0.4, vy: -620, r: 10, dmg: 7, splash: 115, life: 3, rot: 0, bounces: 0 });
  }
  if (Input.pressed.use) {
    const v = W.vehicles.find(v => !v.driver && (v.idle || v.hp > 0) && Math.abs(v.x - p.x) < 110 && Math.abs(v.y - p.y) < 120);
    if (v) boardMech(p, v);
  }
  p.inv -= dt; p.flash -= dt; p.hurtT -= dt;
  animatePlayer(p, dt);
  if (firing && !p.vehicle) playerFire(p);
  if (p.rig.step) {
    Audio2.play(p.crouch ? 'creep' : 'step');
    if (!p.crouch) dust(p.x, p.y, 1);
  }
}
// choose the animation state and drive the skeleton
function animatePlayer(p, dt) {
  let st = 'idle';
  if (p.dead > 0) st = 'dead';
  else if (Game.state === 'clear' || (W.bossState === 'dead' && W.clearT < 3)) st = 'win';
  else if (p.hurtT > 0) st = 'hurt';
  else if (!p.onGround) st = p.vy < 0 ? 'jump' : 'fall';
  else if (p.landT > 0 && Math.abs(p.vx) < 120) st = 'land';
  else if (p.crouch) st = Math.abs(p.vx) > 30 ? 'crawl' : 'crouch';
  else if (p.skidT > 0 && Math.abs(p.vx) > 60) st = 'skid';
  else if (Math.abs(p.vx) > 25) st = 'run';
  p.anState = st;
  const aimAng = p.aimA || (st === 'crouch' || st === 'crawl' ? 0.05 : 0);
  p.rig.update(dt, { state: st, vx: p.vx * (st === 'run' || st === 'crawl' ? 1 : 0.0), accel: p.accel * p.face, travel: p.travel, onGround: p.onGround, aim: p.throwT > 0 ? -0.9 : aimAng, fire: p.fireFlag });
  p.anim += dt;
}
function onPlatform(p) {
  for (const q of W.lvl.plats) if (p.x > q.x && p.x < q.x + q.w && Math.abs(p.y - q.y) < 2) return true;
  return false;
}
function muzzle(p) {
  const m = p.rig.muzzle(p.x, p.y, p.face);
  const a = p.aimA || 0;
  return { x: m[0], y: m[1], dx: Math.cos(a) * p.face, dy: Math.sin(a) };
}
function playerFire(p) {
  const wp = WEAPONS[p.weapon];
  const o = muzzle(p);
  let ang = Math.atan2(o.dy, o.dx);
  // forgiving aim (every direction): bend the shot toward a target whose body is close to the aim line,
  // so short enemies (dogs, crouching soldiers) and targets just off a diagonal are still hit
  {
    let best = null, bd = 1e9;
    for (const e of W.enemies) {
      if (e.dead || e.remove) continue;
      const b = box(e);
      const tx = clamp(o.x, b.x, b.x + b.w), ty = clamp(o.y, b.y + b.h * 0.3, b.y + b.h * 0.8);
      const px = b.x + b.w / 2, py = b.y + b.h * 0.55, dist = Math.hypot(px - o.x, py - o.y);
      if (dist > 700 || dist < 10) continue;
      const want = Math.atan2(py - o.y, px - o.x), diff = Math.abs(wrapA(want - ang));
      // already on target? (the straight line crosses the box)
      const t = ((px - o.x) * Math.cos(ang) + (py - o.y) * Math.sin(ang));
      const cx = o.x + Math.cos(ang) * t, cy = o.y + Math.sin(ang) * t;
      if (t > 0 && cx > b.x && cx < b.x + b.w && cy > b.y && cy < b.y + b.h) { best = null; bd = -1; break; }
      void tx; void ty;
      if (diff < 0.45 && dist < bd) { bd = dist; best = want; }
    }
    if (best !== null) ang = best;
  }
  fireWeapon(wp, o.x, o.y, ang, true);
  p.fireCd = wp.rate; p.muzzleT = 0.05; p.fireFlag = true;
  if (p.ammo !== Infinity && --p.ammo <= 0) { p.weapon = p.def.weapon; p.ammo = Infinity; popup(p.x, p.y - 170, 'OUT OF AMMO', '#ffb36b'); }
}
function fireWeapon(wp, x, y, ang, friendly) {
  Audio2.play(wp.sfx);
  const n = wp.fan || 1;
  for (let i = 0; i < n; i++) {
    const a = ang + (n > 1 ? (i - (n - 1) / 2) * 0.12 : 0) + (wp.spread ? rnd(-wp.spread, wp.spread) : 0);
    const b = { kind: wp.kind, x, y, vx: Math.cos(a) * wp.spd, vy: Math.sin(a) * wp.spd, dmg: wp.dmg, life: 1.2, r: wp.kind === 'plasma' ? 13 : wp.kind === 'rocket' ? 12 : 6, pierce: wp.pierce || 0, splash: wp.splash || 0, homing: wp.homing, hit: null };
    if (wp.kind === 'rocket') { b.life = 2.2; b.acc = 900; }
    W.pb.push(b);
  }
  sparkBurst(x, y, ang, 3, '#ffe28a');
}
function hurtPlayer(p, dmg) {
  if (p.dead > 0 || p.inv > 0 || Game.god || W.bossState === 'dead') return;
  if (p.vehicle) { mechHurt(p.vehicle, dmg * 2); return; }
  p.hp -= dmg; p.inv = DIFF[Game.diff].dmgInv; p.flash = 0.2; p.hurtT = 0.28; W.shake = Math.max(W.shake, 6);
  Audio2.play('hurt'); W.hits = (W.hits || 0) + 1;
  p.vx = -p.face * 220; if (p.onGround) p.vy = -300;
  if (p.hp <= 0) killPlayer(p, false);
}
function killPlayer(p, fell) {
  if (p.dead > 0) return;
  if (p.vehicle) { const v = p.vehicle; v.driver = null; p.vehicle = null; v.hp = 0; destroyMech(v); }
  p.dead = fell ? 1.1 : 1.9; p.deadT = 0; p.fellPit = fell; p.vy = fell ? 200 : -520; p.vx = -p.face * 140; p.hp = 0; p.onGround = false;
  W.combo = 0; W.deaths++;
  if (fell) p.fellAt = p.x;
  else explode(p.x, p.y - 60, 50, 0, true, true);
  Audio2.play('hurt');
}
function respawn(p) {
  W.lives--;
  if (W.lives < 0) { W.lives = 0; Game.gameOver(); return; }
  // drop back in on solid ground inside the view; after a pit fall, on the far side of the pit
  let x = (W.lock ? W.lock.x : W.cam.x) + 200;
  if (p.fellAt !== undefined && p.fellAt > x - 200) {
    const next = W.lvl.solids.filter(s => s.kind === 'rock' && s.x > p.fellAt - 40).sort((a, b) => a.x - b.x)[0];
    if (next) x = next.x + 90;
  }
  for (let i = 0; i < 80 && surfaceAt(x) > 800; i++) x += 40;
  p.fellAt = undefined;
  if (!W.lock && x > W.cam.x + View.w * 0.6) W.cam.x = Math.min(x - View.w * 0.35, W.lvl.length - View.w);
  // a respawn must never land on top of a melee enemy: nearby ground enemies are knocked back and hold off briefly
  for (const e of W.enemies) if (!e.dead && !e.d.boss && !e.fly && Math.abs(e.x - x) < 260) {
    e.x = x + Math.sign(e.x - x || 1) * 300; e.cd = Math.max(e.cd, 1.6); if (e.state === 'attack' || e.state === 'windup') { dropToken(e); setState(e, 'engage'); }
  }
  Object.assign(p, { x, y: surfaceAt(x) - 420, vx: 0, vy: 0, hp: p.maxhp, inv: 2.6, dead: 0, weapon: p.def.weapon, ammo: Infinity, onGround: false, fellPit: false, hurtT: 0 });
  p.grenades = Math.max(p.grenades, 5);
  // clear nearby threats so a respawn is never an instant hit
  W.eb = W.eb.filter(b => Math.abs(b.x - x) > 500);
  popup(x, 200, 'GET READY!', '#fff');
}

// ---------- walker mech (rideable) ----------
function makeMech(x, y) {
  return { type: 'player_mech', x, y, vx: 0, vy: 0, w: 110, h: 165, face: 1, hp: 0, maxhp: 14, driver: null, cd: 0, ccd: 0, anim: 0, onGround: false, flash: 0, idle: true,
    d: { h: 192, img: 'mech' }, state: 'idle', st: 0 };
}
function boardMech(p, v) {
  v.driver = p; p.vehicle = v; v.maxhp = p.key === 'nova' ? 22 : 14; if (v.idle) { v.hp = v.maxhp; v.idle = false; }
  v.face = p.face; Audio2.play('mech'); popup(v.x, v.y - 200, 'WALKER ONLINE!', '#8ef');
  p.inv = 0.5;
}
function mechDrive(v, p, dt) {
  const L = Input.down('left'), R = Input.down('right'), U = Input.down('up');
  const t = (R ? 1 : 0) - (L ? 1 : 0); if (t) v.face = t;
  v.vx = lerp(v.vx, t * 260, Math.min(1, dt * 10));
  if (Input.pressed.jump && v.onGround) { v.vy = -780; Audio2.play('jump'); }
  const previousX = v.x;
  moveBody(v, dt);
  if (v.landed) { W.shake = Math.max(W.shake, 4); dust(v.x, v.y, 10); Audio2.play('land'); }
  const minX = (W.lock ? W.lock.x : W.cam.x) + 60, maxX = (W.lock ? W.lock.x : W.cam.x) + View.w - 60;
  v.x = clamp(v.x, minX, maxX);
  v.travel = v.x - previousX;
  if (v.y > 900) { killPlayer(p, true); return; }
  v.cd -= dt; v.ccd -= dt; v.anim += dt; v.st += dt;
  v.state = Math.abs(v.vx) > 20 && v.onGround ? 'walk' : 'idle';
  if (Input.down('fire') && v.cd <= 0) {
    v.cd = 0.07;
    const gm = v.rig ? v.rig.point('gun', v.rig.J.gm[0], v.rig.J.gm[1], v.x, v.y, v.face) : [v.x + v.face * 95, v.y - 128];
    fireWeapon({ dmg: 1.3, spd: 1700, kind: 'bullet', spread: 0.05, sfx: 'hmg' }, gm[0], gm[1], U ? -Math.PI / 2 : (v.face > 0 ? 0 : Math.PI), true);
    v.state = 'atk';
  }
  if (Input.pressed.bomb && v.ccd <= 0) {
    v.ccd = 0.8; Audio2.play('rocket'); W.shake = Math.max(W.shake, 4);
    W.pb.push({ kind: 'shell', x: v.x + v.face * 90, y: v.y - 100, vx: v.face * 1000, vy: -80, dmg: 9, splash: 125, r: 14, life: 2, grav: 0.35 });
  }
  if (Input.pressed.use) { ejectMech(v, p); return; }
  p.x = v.x; p.y = v.y; p.face = v.face; p.inv -= dt; p.vx = v.vx;
  v.flash -= dt;
}
function ejectMech(v, p) { v.driver = null; p.vehicle = null; p.vy = -700; p.y = v.y - 60; p.inv = 1; Audio2.play('jump'); }
function mechHurt(v, d) {
  if (v.flash > 0.05) return;
  v.hp -= d; v.flash = 0.12; Audio2.play('clang');
  if (v.hp <= 0) { const p = v.driver; if (p) { ejectMech(v, p); p.inv = 2.2; } destroyMech(v); }
}
function destroyMech(v) {
  explode(v.x, v.y - 80, 120, 0, true, true); W.shake = 12;
  const i = W.vehicles.indexOf(v); if (i >= 0) W.vehicles.splice(i, 1);
}

// ---------- enemies ----------
function spawnEnemy(type, x, y, o = {}) {
  const d = EDEF[type], dm = DIFF[Game.diff], sm = 1 + W.lvl.index * 0.1;
  const e = {
    type, d, x, y, vx: 0, vy: 0, w: d.bw, h: d.bh, hbo: d.hbo || 0, hby: d.hby || 0, face: -1, hp: d.hp * dm.hp * (d.boss ? 1 : sm), maxhp: 0, t: rnd(0, 2), cd: rnd(0.3, 0.9),
    state: o.state || 'idle', st: 0, flash: 0, dead: 0, fly: !!d.fly, onGround: false, score: d.score, perch: !!o.perch, anim: rnd(0, 6),
    home: x, hurtT: 0, windT: d.wind || 0.5, token: false, fromFight: !!o.fight,
  };
  e.maxhp = e.hp;
  if (type === 'para') { e.fly = true; e.vy = 105; e.state = 'drop'; }
  if (o.enter) { e.state = 'enter'; e.enterX = o.enterX; }
  W.enemies.push(e);
  return e;
}
const fireMul = () => DIFF[Game.diff].fire * (1 + W.lvl.index * 0.1);
function eShot(x, y, ang, spd, kind = 'bullet', o = {}) {
  W.eb.push(Object.assign({ kind, x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, r: kind === 'bullet' ? 7 : 12, life: 4 }, o));
}
const rigFace = e => e.face * ASSET_META.sprites[e.d.img === 'robot' ? 'mech' : e.d.img].face;
// world-space muzzle position + direction of a rig bone segment (pivot joint -> end joint)
function rigGun(e, bone, a, b) {
  const r = ensureRig(e); if (!e.upperPose) poseEnemy(e, 0);
  const f = rigFace(e), A = r.point(bone, r.J[a][0], r.J[a][1], e.x, e.y, f), B = r.point(bone, r.J[b][0], r.J[b][1], e.x, e.y, f);
  return [B[0], B[1], Math.atan2(B[1] - A[1], B[0] - A[0])];
}
const aimAt = (ox, oy) => { const p = W.player; return Math.atan2((p.y - (p.crouch && !p.vehicle ? 118 : 64)) - oy, p.x - ox); };
function onScreen(e, m = 0) { return e.x > W.cam.x - m && e.x < W.cam.x + View.w + m; }
// attack tokens: only a few enemies may wind up / attack at the same time (fair, readable fights)
function takeToken(e) {
  if (e.token) return true;
  if (W.tokens >= DIFF[Game.diff].tokens + (W.lvl.index >= 2 ? 1 : 0)) return false;
  W.tokens++; e.token = true; return true;
}
function dropToken(e) { if (e.token) { W.tokens--; e.token = false; } }
function setState(e, s) { if (e.state !== s) { e.state = s; e.st = 0; } }

function enemyUpdate(e, dt) {
  if (e.frozen) { e.anim += dt; e.t += dt; if (e.state === 'engage') { e.phase = e.phase || 0; } return; } // test hook: pose-only
  const p = W.player, px = p.vehicle ? p.vehicle.x : p.x, dx = px - e.x, adx = Math.abs(dx);
  e.t += dt; e.flash -= dt; e.st += dt; e.anim += dt; e.hurtT -= dt; e.cd -= dt * fireMul();
  if (e.dead) {
    e.dead += dt; e.vy += GRAV * dt; e.y += e.vy * dt; e.x += e.vx * dt;
    const s = surfaceBelow(e.x, e.y - 40); if (e.y >= s && e.vy > 0) { e.y = s; e.vy = 0; e.vx *= 0.6; }
    return;
  }
  const vis = onScreen(e, -10), pAlive = p.dead <= 0;
  const faceP = () => { e.face = dx > 0 ? 1 : -1; };
  const walk = (dir, sp) => {
    const ahead = e.x + dir * (e.w / 2 + 14);
    if (e.onGround && surfaceBelow(ahead, e.y - 10) > e.y + 40) { e.vx = 0; return false; }   // never walk off a ledge
    e.vx = dir * sp; return true;
  };
  const touch = (dmg = 1) => { if (pAlive && overlap(box(e), box(p.vehicle || p))) hurtPlayer(p, dmg); };
  const st = e.state;
  if (e.type === 'gunner') e.h = st === 'dodge' ? e.d.bh - 21 : e.d.bh;
  if (e.hurtT > 0 && !e.d.solid && !e.d.boss) e.vx *= 0.8;
  // ---- shared perception: idle -> alert ----
  if (st === 'enter') {
    faceP(); e.vx = Math.sign(e.enterX - e.x) * (e.d.speed || 160) * 1.3;
    if (Math.abs(e.enterX - e.x) < 12 || e.wallHit) { e.vx = 0; setState(e, 'alert'); }
  } else if (st === 'idle') {
    e.vx = 0;
    if (e.d.speed && !e.perch && e.type !== 'dog') { // short patrol around home
      const tgt = e.home + Math.sin(e.t * 0.6) * 60; if (Math.abs(tgt - e.x) > 8) { e.face = tgt > e.x ? 1 : -1; walk(e.face, e.d.speed * 0.45); }
    }
    if (vis && adx < 760 && pAlive) { setState(e, 'alert'); faceP(); Audio2.play(e.type === 'dog' ? 'bark' : 'select'); }
  } else if (st === 'alert') {
    e.vx = 0; faceP();
    if (e.st > (e.type === 'dog' ? 0.45 : 0.4)) setState(e, 'engage');
  } else switch (e.type) {
    case 'saber': {
      faceP();
      if (st === 'engage') {
        if (adx > e.d.range) walk(e.face, adx > 260 ? e.d.run : e.d.speed); else e.vx = 0;
        if (adx <= e.d.range + 10 && Math.abs(p.y - e.y) < 90 && e.cd <= 0 && takeToken(e)) { setState(e, 'windup'); e.vx = 0; }
      } else if (st === 'windup') { e.vx = 0; if (e.st >= e.windT) { setState(e, 'attack'); Audio2.play('slash'); e.hitDone = false; } }
      else if (st === 'attack') {
        e.vx = e.face * 260 * Math.max(0, 1 - e.st * 5);
        if (!e.hitDone && e.st > 0.05 && e.st < 0.2 && pAlive) {
          const hb = { x: e.x + (e.face > 0 ? 0 : -110), y: e.y - 110, w: 110, h: 110 };
          if (overlap(hb, box(p.vehicle || p))) { hurtPlayer(p, 1); e.hitDone = true; }
        }
        if (e.st > 0.22) { setState(e, 'recover'); dropToken(e); }
      } else if (st === 'recover') { e.vx = 0; if (e.st > 0.55) { e.cd = rnd(0.6, 1.1); setState(e, adx < 160 ? 'retreat' : 'engage'); } }
      else if (st === 'retreat') { walk(-e.face, e.d.speed); e.face = dx > 0 ? 1 : -1; if (e.st > 0.45) setState(e, 'engage'); }
      break;
    }
    case 'gunner': case 'bazooka': {
      if (st !== 'dodge') faceP();
      const near = e.type === 'gunner' ? 300 : 340, far = e.type === 'gunner' ? 560 : 620;
      if (st === 'engage') {
        if (e.perch) e.vx = 0;
        else if (adx > far) walk(e.face, e.d.speed); else if (adx < near) walk(-e.face, e.d.speed * 0.9); else e.vx = 0;
        const incoming = !e.perch && e.type === 'gunner' && e.onGround && e.st > 0.25 && e.t > (e.dodgeAt || 0) &&
          W.pb.some(b => b.life > 0 && Math.abs(b.y - (e.y - 99)) < 21 &&
            Math.abs(b.x - e.x) < 154 && (e.x - b.x) * b.vx > 0);
        if (incoming && walk(-e.face, 165)) {
          setState(e, 'dodge'); e.dodgeAt = e.t + 3;
        } else if (vis && e.cd <= 0 && takeToken(e)) { setState(e, 'windup'); e.vx = 0; }
      } else if (st === 'dodge') {
        if (e.st > 0.25 || !walk(-e.face, 155)) { e.vx = 0; e.cd = Math.max(e.cd, 0.35); setState(e, 'engage'); }
      } else if (st === 'windup') { e.vx = 0; if (e.st >= e.windT) { setState(e, 'attack'); e.shots = e.type === 'gunner' ? 3 : 1; e.bt = 0; } }
      else if (st === 'attack') {
        e.vx = 0;
        if ((e.bt -= dt) <= 0 && e.shots > 0) {
          e.shots--; e.bt = 0.16;
          const mz = rigGun(e, 'arm', 'sh', 'wr'); // muzzle of the animated weapon arm
          if (e.type === 'gunner') {
            const a = e.perch ? aimAt(mz[0], mz[1]) : (e.face > 0 ? 0 : Math.PI);
            eShot(mz[0], mz[1], a + rnd(-0.02, 0.02), 400); Audio2.play('enemyShot'); sparkBurst(mz[0], mz[1], a, 2, '#ffd27a');
          } else { eShot(mz[0], mz[1], e.face > 0 ? 0 : Math.PI, 330, 'rocket'); Audio2.play('rocket'); }
        }
        if (e.shots <= 0 && e.st > 0.35) { setState(e, 'recover'); dropToken(e); }
      } else if (st === 'recover') { e.vx = 0; if (e.st > (e.type === 'gunner' ? 0.6 : 0.9)) { e.cd = e.type === 'gunner' ? rnd(1.1, 1.8) : rnd(2, 2.8); setState(e, 'engage'); } }
      break;
    }
    case 'shield': {
      faceP();
      if (st === 'engage') {
        if (adx > e.d.range) walk(e.face, e.d.speed); else e.vx = 0;
        if (adx < e.d.range + 30 && e.cd <= 0 && takeToken(e)) setState(e, 'windup');
      } else if (st === 'windup') { e.vx = 0; if (e.st >= e.windT) setState(e, 'attack'); }
      else if (st === 'attack') { e.vx = e.face * 330 * Math.max(0, 1 - e.st * 2.6); if (e.st < 0.32) touch(); if (e.st > 0.45) { setState(e, 'recover'); dropToken(e); } }
      else if (st === 'recover') { e.vx *= 0.9; if (e.st > 1.1) { e.cd = rnd(1, 1.6); setState(e, 'engage'); } }
      break;
    }
    case 'grenadier': {
      faceP(); e.vx = 0;
      if (st === 'engage' && vis && e.cd <= 0 && adx < 820 && takeToken(e)) setState(e, 'windup');
      else if (st === 'windup' && e.st >= e.windT) {
        setState(e, 'attack'); Audio2.play('grenade');
        const tt = 1.05, vx = clamp(dx / tt, -520, 520);
        W.eb.push({ kind: 'grenade', x: e.x + e.face * 30, y: e.y - 80, vx, vy: -GRAV * 0.5 * tt * 0.92 - 60, r: 10, life: 3, grav: 0.9, rot: 0 });
        W.fx.push({ k: 'marker', x: e.x + vx * tt, y: surfaceAt(e.x + vx * tt), t: 1.1 });
      } else if (st === 'attack' && e.st > 0.25) { setState(e, 'recover'); dropToken(e); }
      else if (st === 'recover' && e.st > 0.5) { e.cd = rnd(2, 2.8); setState(e, 'engage'); }
      break;
    }
    case 'dog': {
      if (st === 'engage') {
        if ((dx > 0) !== (e.face > 0) && adx > 140) e.face = dx > 0 ? 1 : -1;
        e.vx = e.face * e.d.speed;
        if (e.onGround && surfaceBelow(e.x + e.face * 60, e.y - 10) > e.y + 40) e.vy = -700;
        // leap over crates / steps instead of getting pinned behind them
        const blocked = W.lvl.solids.some(s => s.y < e.y - 4 && s.y > e.y - 140 && (e.face > 0 ? s.x > e.x && s.x < e.x + e.w / 2 + 30 : s.x + s.w < e.x && s.x + s.w > e.x - e.w / 2 - 30));
        if (e.onGround && (e.wallHit || blocked)) { e.vy = -760; e.vx = e.face * e.d.speed; }
        if (e.onGround && adx < 250 && adx > 100 && (dx > 0) === (e.face > 0) && e.cd <= 0) { setState(e, 'windup'); e.vx = 0; }
        touch();
      } else if (st === 'windup') { e.vx = 0; if (e.st > e.windT) { setState(e, 'attack'); e.vy = -560; e.vx = e.face * 430; Audio2.play('bark'); } }
      else if (st === 'attack') { touch(); if (e.onGround && e.st > 0.1) { e.cd = 1.2; setState(e, 'engage'); } }
      break;
    }
    case 'para': {
      e.vx = Math.sin(e.t * 1.6) * 40; e.vy = 105; faceP();
      if (vis && e.cd <= 0 && e.y > 120) { e.cd = 2.4; const ox = e.x, oy = e.y - 30; eShot(ox, oy, aimAt(ox, oy), 330); Audio2.play('enemyShot'); }
      const s = surfaceBelow(e.x, e.y - 30);
      if (e.y >= s - 2) { // touchdown: drops the chute and fights as a rifleman
        e.y = s; e.type = 'gunner'; e.d = EDEF.gunner; e.w = e.d.bw; e.h = e.d.bh; e.hbo = e.d.hbo || 0; e.hby = e.d.hby || 0; e.fly = false; e.vy = 0; e.cd = 0.8; e.rig = undefined;
        e.hp = Math.max(e.hp, 3); e.maxhp = e.hp; setState(e, 'alert');
        W.parts.push({ k: 'chute', x: e.x, y: e.y - 150, vx: -40, vy: -30, life: 1.4, max: 1.4, s: 1 });
      }
      break;
    }
    case 'jetpack': {
      faceP();
      if (e.side === undefined) e.side = e.x > px ? 1 : -1;
      // hovers at shooting height (reachable by level fire) and periodically swoops overhead so it can be hit from below
      if ((e.swoopT = (e.swoopT || rnd(3, 5)) - dt) <= 0) { e.side = -e.side; e.swoopT = rnd(4, 6); }
      const vx0 = W.lock ? W.lock.x : W.cam.x;
      // hover beside the player but always inside the visible area (it could hide off-screen at an arena edge)
      const tx = clamp(px + e.side * 300 + Math.sin(e.t * 0.7) * 50, vx0 + 90, vx0 + View.w - 90), ty = GY - 175 + Math.sin(e.t * 1.7) * 55;
      e.vx = lerp(e.vx, clamp(tx - e.x, -300, 300), dt * 2); e.vy = lerp(e.vy, clamp(ty - e.y, -200, 200), dt * 2);
      if (st === 'engage' && vis && e.cd <= 0 && takeToken(e)) setState(e, 'windup');
      else if (st === 'windup' && e.st > e.windT) { setState(e, 'attack'); e.shots = 2; e.bt = 0; }
      else if (st === 'attack') {
        if ((e.bt -= dt) <= 0 && e.shots > 0) { e.shots--; e.bt = 0.25; const ox = e.x + e.face * 30, oy = e.y - 40; eShot(ox, oy, aimAt(ox, oy), 360); Audio2.play('enemyShot'); }
        if (e.shots <= 0) { setState(e, 'recover'); dropToken(e); e.cd = rnd(1.6, 2.4); }
      } else if (st === 'recover' && e.st > 0.5) setState(e, 'engage');
      if (Math.random() < 0.5) W.parts.push({ k: 'fire', x: e.x - e.face * 28, y: e.y - 20, vx: rnd(-20, 20), vy: rnd(100, 200), life: 0.3, max: 0.3, s: rnd(5, 9) });
      break;
    }
    case 'robot': {
      faceP();
      if (st === 'engage') { if (adx > 300) walk(e.face, e.d.speed); else if (adx < 180) walk(-e.face, e.d.speed); else e.vx = 0; if (vis && e.cd <= 0 && takeToken(e)) setState(e, 'windup'); }
      else if (st === 'windup') { e.vx = 0; if (Math.random() < 0.5) sparkBurst(e.x + e.face * 80, e.y - 128, 0, 1, '#ffe7a0'); if (e.st > e.windT) { setState(e, 'attack'); e.shots = 6; e.bt = 0; } }
      else if (st === 'attack') {
        e.vx = 0;
        if ((e.bt -= dt) <= 0 && e.shots > 0) {
          e.shots--; e.bt = 0.11;
          const gm = rigGun(e, 'gun', 'gp', 'gm'), a = gm[2] + rnd(-0.05, 0.05);
          eShot(gm[0], gm[1], a, 430); Audio2.play('enemyShot'); sparkBurst(gm[0], gm[1], a, 2, '#ffd27a');
        }
        if (e.shots <= 0) { setState(e, 'recover'); dropToken(e); }
      } else if (st === 'recover' && e.st > 0.9) { e.cd = rnd(2, 2.8); setState(e, 'engage'); }
      touch();
      break;
    }
    case 'jeep': {
      e.face = -1;
      if (st === 'engage') { setState(e, 'drive'); e.goal = W.cam.x + View.w * 0.72; }
      if (st === 'drive') { const v0 = e.vx; e.vx = lerp(e.vx, Math.sign(e.goal - e.x) * 260, dt * 3); e.accel = (e.vx - v0) / dt / 600; if (Math.abs(e.goal - e.x) < 30) { setState(e, 'aim'); e.accel = 0; } }
      if (st === 'aim') { e.vx = lerp(e.vx, 0, dt * 5); if (e.cd <= 0 && takeToken(e)) setState(e, 'windup'); if (e.st > 4.5) { setState(e, 'drive'); e.goal = W.cam.x + rnd(0.5, 0.8) * View.w; } }
      if (st === 'windup') { e.vx = 0; if (e.st > e.windT) {
        setState(e, 'attack');
        const tm = rigGun(e, 'turret', 'tp', 'tm');
        eShot(tm[0], tm[1], tm[2], 400, 'shell'); e.kick = 1; Audio2.play('rocket'); W.shake = Math.max(W.shake, 3); dropToken(e); e.cd = 1.7;
      } }
      if (st === 'attack' && e.st > 0.4) setState(e, 'aim');
      e.x = Math.max(e.x, W.cam.x + 220);
      if (Math.abs(e.vx) > 60) touch();
      break;
    }
    case 'heli': {
      const tx = clamp(px + 200 * Math.sin(e.t * 0.5), W.cam.x + 160, W.cam.x + View.w - 160), ty = (e.baseY || 200) + Math.sin(e.t * 1.7) * 25;
      e.vx = lerp(e.vx, clamp(tx - e.x, -220, 220), dt * 1.5); e.vy = lerp(e.vy, ty - e.y, dt * 2);
      e.face = dx > 0 ? 1 : -1;
      if (st === 'engage' && vis && e.cd <= 0 && takeToken(e)) setState(e, 'windup');
      else if (st === 'windup' && e.st > e.windT) { setState(e, 'attack'); e.shots = 4; e.bt = 0; }
      else if (st === 'attack') {
        if ((e.bt -= dt) <= 0 && e.shots > 0) { e.shots--; e.bt = 0.13; const ox = e.x + e.face * 90, oy = e.y - 20; eShot(ox, oy, aimAt(ox, oy), 420); Audio2.play('enemyShot'); }
        if (e.shots <= 0) { setState(e, 'recover'); dropToken(e); e.cd = rnd(1.8, 2.4); }
      } else if (st === 'recover' && e.st > 0.6) setState(e, 'engage');
      if (vis && st === 'attack' && e.shots === 2 && !e.droppedBomb) {
        e.droppedBomb = true;
        W.eb.push({ kind: 'bomb', x: e.x, y: e.y, vx: e.vx * 0.5, vy: 50, r: 12, life: 4, grav: 0.6, rot: 0 });
      }
      if (st === 'recover') e.droppedBomb = false;
      break;
    }
    default: bossUpdate(e, dt, dx, adx);
  }
  if (!e.fly) moveBody(e, dt); else { e.x += e.vx * dt; e.y += e.vy * dt; }
  // keep ground troops from stacking on top of each other
  if (!e.fly && !e.d.boss && e.state !== 'attack') for (const o of W.enemies) {
    if (o === e || o.dead || o.fly || o.d.boss) continue;
    const ddx = e.x - o.x, min = (e.w + o.w) * 0.42;
    if (Math.abs(ddx) < min && Math.abs(e.y - o.y) < 40) { const push = (min - Math.abs(ddx)) * 0.5 * (ddx >= 0 ? 1 : -1); e.x += push; }
  }
  // heavy machines are solid: shove the player out instead of letting them overlap
  if (e.d.solid && !e.dead) {
    const q = p.vehicle || p;
    if (p.dead <= 0 && Math.abs(q.x - e.x) < (e.w + q.w) / 2 && q.y > e.y - e.h + 30 && q.y - q.h < e.y) {
      const side = q.x < e.x ? -1 : 1;
      q.x = e.x + side * ((e.w + q.w) / 2 + 1);
      if (q.vx * side < 0) q.vx = 0;
      if (Math.abs(e.vx) > 20 || e.state === 'stomp') hurtPlayer(p, 1);
    }
  }
  if (e.y > 950 && !e.d.boss) { e.remove = true; dropToken(e); }
}

// ---------- bosses (every attack is telegraphed) ----------
function bossUpdate(e, dt, dx, adx) {
  const p = W.player, cx = W.lock ? W.lock.x : W.cam.x, rage = e.hp < e.maxhp * 0.5;
  const sp = rage ? 1.3 : 1;
  if (e.state === 'intro') { if (e.introT === undefined) e.introT = 2.2; e.introT -= dt; if (e.type !== 'gunship' && e.type !== 'general') e.vx = -150; if (e.introT <= 0) setState(e, 'pick'); return; }
  switch (e.type) {
    case 'tank': {
      e.face = -1;
      if (e.state === 'pick') { setState(e, pick(['move', 'cannon', 'salvo', rage ? 'salvo' : 'cannon'])); e.n = 0; e.goal = cx + View.w * rnd(0.58, 0.82); }
      if (e.state === 'move') { e.vx = Math.sign(e.goal - e.x) * 170 * sp; if (Math.abs(e.goal - e.x) < 20 || e.st > 2.5) { e.vx = 0; setState(e, 'pick'); } }
      if (e.state === 'cannon') {
        e.vx = 0;
        const t0 = 0.7;
        if (e.st > t0 - 0.35 && e.st < t0 && Math.random() < 0.6) sparkBurst(e.x - 150, e.y - 85, Math.PI, 1, '#fff2b0'); // muzzle glint telegraph
        if (e.st > t0 + e.n * 0.6 / sp && e.n < 3) { e.n++; e.kick = 1; const ox = e.x - 160, oy = e.y - 80; eShot(ox, oy, Math.PI, 430 * sp, 'shell'); Audio2.play('rocket'); W.shake = Math.max(W.shake, 4); sparkBurst(ox, oy, Math.PI, 6, '#ffcf70'); }
        if (e.st > 2.9) setState(e, 'pick');
      }
      if (e.state === 'salvo') {
        e.vx = 0;
        const N = rage ? 7 : 5;
        if (e.st > 0.55 + e.n * 0.2 && e.n < N) {
          e.n++; Audio2.play('rocket');
          const tx = p.x + rnd(-260, 260);
          W.eb.push({ kind: 'mortar', x: e.x + 40, y: e.y - 260, vx: 0, vy: -900, r: 12, life: 5, tx, phase: 0 });
          W.fx.push({ k: 'marker', x: tx, y: surfaceAt(tx), t: 1.7 });
        }
        if (e.st > 3.8) setState(e, 'pick');
      }
      if (rage && !e.summoned) { e.summoned = true; spawnEnemy('saber', cx + View.w + 40, GY, { enter: true, enterX: cx + View.w - 120 }); }
      break;
    }
    case 'gunship': {
      e.face = dx > 0 ? 1 : -1;
      if (e.state === 'pick') { setState(e, pick(['strafe', 'bombrun', 'strafe'])); e.n = 0; e.dir = e.x > cx + View.w / 2 ? -1 : 1; }
      const ty = 250 + Math.sin(e.t * 1.4) * 30;
      e.vy = lerp(e.vy, (ty - e.y) * 2, dt * 3);
      if (e.state === 'strafe') {
        const tx = clamp(p.x + Math.sin(e.t) * 260, cx + 200, cx + View.w - 200);
        e.vx = lerp(e.vx, clamp(tx - e.x, -260, 260) * sp, dt * 2);
        if (e.st > 0.8 && (e.bt = (e.bt || 0) - dt) <= 0) {
          e.bt = rage ? 0.11 : 0.15; const ox = e.x + e.face * 150, oy = e.y + 10;
          eShot(ox, oy, aimAt(ox, oy) + rnd(-0.1, 0.1), 430); Audio2.play('enemyShot');
        }
        if (e.st > 3.2) setState(e, 'pause');
      }
      if (e.state === 'pause') { e.vx = lerp(e.vx, 0, dt * 2); if (e.st > 1.1) setState(e, 'pick'); }
      if (e.state === 'bombrun') {
        e.vx = lerp(e.vx, e.dir * 360 * sp, dt * 2);
        if ((e.bt = (e.bt || 0) - dt) <= 0) { e.bt = 0.34; W.eb.push({ kind: 'bomb', x: e.x, y: e.y + 40, vx: e.vx * 0.3, vy: 80, r: 13, life: 4, grav: 0.7, rot: 0 }); }
        if ((e.dir > 0 && e.x > cx + View.w - 150) || (e.dir < 0 && e.x < cx + 150)) setState(e, 'pause');
      }
      e.x = clamp(e.x, cx + 120, cx + View.w - 120);
      if (!e.paras1 && e.hp < e.maxhp * 0.66) { e.paras1 = true; for (let i = 0; i < 2; i++) spawnEnemy('para', cx + 350 + i * 420, -150 - i * 60); }
      if (!e.paras2 && e.hp < e.maxhp * 0.33) { e.paras2 = true; spawnEnemy('jetpack', cx + View.w + 80, GY - 200); }
      break;
    }
    case 'warlord': {
      if (e.state === 'pick') { setState(e, pick(['walk', 'gatling', 'stomp', rage ? 'stomp' : 'walk'])); e.n = 0; e.face = dx > 0 ? 1 : -1; }
      if (e.state === 'walk') { e.vx = e.face * 110 * sp; if (e.st > 1.6 || adx < 140) { e.vx = 0; setState(e, 'pick'); } }
      if (e.state === 'gatling') {
        e.vx = 0;
        if (e.st < 0.7 && Math.random() < 0.6) sparkBurst(e.x + e.face * 150, e.y - 250, 0, 1, '#fff2b0'); // spin-up telegraph
        if (e.st > 0.7 && (e.bt = (e.bt || 0) - dt) <= 0 && e.n < 16) {
          e.n++; e.bt = 0.085;
          const gm = rigGun(e, 'gun', 'gp', 'gm'), a = gm[2] + Math.sin(e.n * 0.4) * 0.12;
          eShot(gm[0], gm[1], a, 440); Audio2.play('enemyShot'); sparkBurst(gm[0], gm[1], a, 2, '#ffd27a');
        }
        if (e.st > 2.6) setState(e, 'pick');
      }
      if (e.state === 'stomp') {
        if (e.n === 0 && e.onGround && e.st > 0.45) { e.n = 1; e.vy = -1100; e.vx = clamp(dx * 0.9, -420, 420); Audio2.play('mech'); W.fx.push({ k: 'marker', x: clamp(e.x + e.vx * 0.95, cx + 100, cx + View.w - 100), y: GY, t: 1 }); }
        if (e.n === 1 && e.onGround && e.st > 0.6) {
          e.n = 2; e.vx = 0; W.shake = Math.max(W.shake, 12); Audio2.play('bigExplosion'); dust(e.x, e.y, 25);
          for (const s of [-1, 1]) W.eb.push({ kind: 'shock', x: e.x + s * 90, y: e.y - 22, vx: s * 460 * sp, vy: 0, r: 24, life: 2.2, fly: true });
        }
        if (e.n === 2 && e.st > 1.7) setState(e, 'pick');
      }
      if (rage && !e.summoned) { e.summoned = true; spawnEnemy('robot', cx + View.w + 60, GY, { enter: true, enterX: cx + View.w - 150 }); }
      break;
    }
    case 'general': {
      e.face = -1; e.vx = 0;
      if (e.state === 'pick') { setState(e, pick(['grenades', 'spray', rage ? 'spray' : 'grenades', 'summon'])); e.n = 0; if (e.state === 'summon' && W.enemies.filter(o => !o.dead).length > 4) setState(e, 'spray'); }
      if (e.state === 'grenades') {
        if (e.st > 0.6 + e.n * 0.4 / sp && e.n < (rage ? 5 : 3)) {
          e.n++; Audio2.play('grenade');
          const tx = clamp(p.x + rnd(-170, 170), cx + 60, cx + View.w - 380), tt = 1.2, ox = e.x - 120, oy = e.y - 330;
          W.eb.push({ kind: 'grenade', big: true, x: ox, y: oy, vx: (tx - ox) / tt, vy: ((GY - oy) - 0.5 * GRAV * 0.9 * tt * tt) / tt, r: 16, life: 4, grav: 0.9, rot: 0 });
          W.fx.push({ k: 'marker', x: tx, y: GY, t: tt });
        }
        if (e.st > 3) setState(e, 'pick');
      }
      if (e.state === 'spray') {
        if (e.n < (rage ? 3 : 2) && e.st > 0.8 + e.n * 0.75) {
          e.n++; const ox = e.x - 150, oy = e.y - 260; const a0 = aimAt(ox, oy);
          for (let i = -3; i <= 3; i++) eShot(ox, oy, a0 + i * 0.13, 360 * sp);
          Audio2.play('rocket'); sparkBurst(ox, oy, a0, 8, '#ffcf70');
        }
        if (e.st > 2.8) setState(e, 'pick');
      }
      if (e.state === 'summon') {
        if (e.n === 0 && e.st > 0.5) { e.n = 1; popup(e.x - 100, e.y - 450, 'GUARDS! SEIZE THEM!', '#ff7a5c'); spawnEnemy(pick(['saber', 'shield']), cx + View.w - 420, GY, { state: 'alert' }); spawnEnemy('dog', cx - 40, GY, { enter: true, enterX: cx + 120 }); }
        if (e.st > 1.6) setState(e, 'pick');
      }
      break;
    }
  }
}
function startBoss() {
  const L = W.lvl, type = L.def.boss, cx = L.arenaEnd - View.w;
  W.bossState = 'fight'; W.lock = { x: cx, boss: true, width: View.w };
  let e;
  if (type === 'gunship') { e = spawnEnemy('gunship', cx + View.w + 250, 250); e.vx = -300; }
  else if (type === 'general') { e = spawnEnemy('general', cx + View.w - 390, GY - 72); e.fly = true; }
  else e = spawnEnemy(type, cx + View.w + 220, GY);
  e.state = 'intro'; e.face = -1; W.boss = e;
  W.banner = 'WARNING!'; W.bannerSub = EDEF[type].title; W.bannerT = 2.6;
  Audio2.play('warning'); Audio2.music('boss');
}

// ---------- locked encounters ----------
function updateFight(dt) {
  const L = W.lvl, p = W.player;
  if (!W.fight && W.fightIdx < L.fights.length && p.x > L.fights[W.fightIdx].x && W.bossState === 'none') {
    const f = L.fights[W.fightIdx++];
    W.fight = { f, wave: -1, t: 0 }; W.lock = { x: clamp(f.x - View.w * 0.45, W.cam.x, L.length - View.w) };
    popup(p.x, p.y - 190, f.name || 'AMBUSH!', '#ff9a6a');
  }
  const F = W.fight; if (!F) return;
  F.t += dt;
  // safety net: a wave enemy that stays outside the locked view for 4 s is brought back to the nearest edge
  if (W.lock) for (const e of W.enemies) {
    if (!e.fromFight || e.dead || e.remove) continue;
    const lx = W.lock.x, out = e.x < lx - 60 || e.x > lx + View.w + 60 || e.y > 820;
    e.offT = out ? (e.offT || 0) + dt : 0;
    if (e.offT > 4) {
      e.offT = 0; e.x = e.x < lx + View.w / 2 ? lx + 70 : lx + View.w - 70;
      if (e.fly) e.y = Math.min(e.y, GY - 150); else { const s = surfaceAt(e.x); if (s > 800) e.remove = true; else { e.y = s; e.vy = 0; } }
    }
  }
  const alive = W.enemies.filter(e => e.fromFight && !e.dead && !e.remove).length;
  if (F.wave < 0 || (alive === 0 && F.t > 0.8)) {
    F.wave++; F.t = 0;
    if (F.wave >= F.f.waves.length) {           // encounter cleared
      W.fight = null; W.lock = null; W.goT = 2.5; Audio2.play('pickup'); popup(p.x, p.y - 190, 'AREA CLEAR!', '#9f9'); return;
    }
    const lx = W.lock.x;
    for (const [type, side, off] of F.f.waves[F.wave]) {
      if (type === 'para') spawnEnemy('para', lx + View.w * off, -120, { fight: true });
      else if (type === 'jetpack' || type === 'heli') { const e = spawnEnemy(type, side > 0 ? lx + View.w + 80 : lx - 80, type === 'heli' ? 200 : GY - 200, { fight: true }); e.baseY = 200; e.state = 'engage'; }
      else {
        const x0 = side > 0 ? lx + View.w + 60 + off * 0.3 : lx - 60 - off * 0.3;
        const tx = side > 0 ? lx + View.w - 90 - off : lx + 90 + off;
        spawnEnemy(type, x0, surfaceAt(clamp(tx, lx + 40, lx + View.w - 40)), { fight: true, enter: true, enterX: tx });
      }
    }
  }
}

// ---------- damage ----------
function damageEnemy(e, dmg, b) {
  if (e.dead || e.remove) return;
  if (e.state === 'intro' && e.d.boss) return;
  // shield trooper: blocks frontal fire below head height; repeated hits knock his guard open
  if (e.type === 'shield' && b && !b.splashHit && b.kind !== 'plasma' && e.state !== 'attack' && e.state !== 'recover' && Math.sign(b.vx) === -e.face && b.y > e.y - e.h * 0.8) {
    Audio2.play('clang'); sparkBurst(b.x, b.y, Math.atan2(-b.vy, -b.vx), 4, '#fff');
    if ((e.blocks = (e.blocks || 0) + 1) >= 8) { e.blocks = 0; dropToken(e); setState(e, 'recover'); e.vx = -e.face * 120; popup(e.x, e.y - e.h - 20, 'GUARD BREAK!', '#ffd36b'); }
    return 'blocked';
  }
  e.hp -= dmg; e.flash = 0.07; Audio2.play('hit');
  if (!e.d.boss && !e.d.solid && e.hurtT <= -0.3) { e.hurtT = 0.16; if (e.state === 'windup' && e.type !== 'grenadier') { setState(e, 'recover'); dropToken(e); } }
  if (e.state === 'idle') setState(e, 'alert');
  if (e.hp <= 0) killEnemy(e);
}
function killEnemy(e) {
  dropToken(e);
  const big = ['robot', 'jeep', 'heli'].includes(e.type) || e.d.boss;
  W.combo = W.comboT > 0 ? W.combo + 1 : 1; W.comboT = 1.6; W.kills++;
  const mult = Math.min(8, W.combo);
  const pts = e.score * mult; W.score += pts;
  popup(e.x, e.y - e.h - 10, (mult > 1 ? `x${mult} ` : '') + pts, mult > 1 ? '#ffde59' : '#fff');
  if (big) {
    explode(e.x, e.y - e.h * 0.5, e.d.boss ? 160 : 110, 0, true, true);
    for (let i = 0; i < 10; i++) W.parts.push({ k: 'debris', x: e.x, y: e.y - e.h / 2, vx: rnd(-400, 400), vy: rnd(-700, -200), life: 1.6, max: 1.6, s: rnd(5, 12), rot: rnd(0, 6), c: pick(['#5d4a33', '#3c3a37', '#8b6b3e']) });
    e.remove = true;
    if (e.d.boss) bossDefeated(e);
    if (e.type === 'robot' || e.type === 'jeep') dropPickup(e.x, e.y - 40, pick(['H', 'R', 'S', 'G']));
    return;
  }
  e.dead = 0.001; e.vy = -420; e.vx = (W.player.x < e.x ? 1 : -1) * rnd(120, 200); e.spin = e.vx > 0 ? 1 : -1;
  if (e.fly) e.fly = false;
  Audio2.play(e.type === 'dog' ? 'bark' : 'hit');
  for (let i = 0; i < 6; i++) W.parts.push({ k: 'star', x: e.x, y: e.y - e.h * 0.6, vx: rnd(-200, 200), vy: rnd(-350, -80), life: 0.6, max: 0.6, s: rnd(4, 8) });
  if (Math.random() < 0.1) dropPickup(e.x, e.y - 40, pick(['H', 'S', 'R', 'G', 'hp']));
}
function bossDefeated(e) {
  W.bossState = 'dead'; W.clearT = 4.2; W.shake = 18;
  for (let i = 0; i < 9; i++) W.fx.push({ k: 'delayExp', x: e.x + rnd(-e.w / 2, e.w / 2), y: e.y - rnd(0, e.h), t: i * 0.25 });
  for (const o of W.enemies) if (o !== e && !o.dead) { o.hp = 0; killEnemy(o); }
  W.eb.length = 0;
  Audio2.music(null);
}
function explode(x, y, r, dmg, friendly, visualOnly) {
  W.fx.push({ k: 'exp', x, y, s: r * 2.2, t: 0 });
  Audio2.play(r > 100 ? 'bigExplosion' : 'explosion');
  W.shake = Math.max(W.shake, Math.min(10, r / 12));
  for (let i = 0; i < 7; i++) W.parts.push({ k: 'smoke', x: x + rnd(-r / 3, r / 3), y: y + rnd(-r / 3, r / 3), vx: rnd(-60, 60), vy: rnd(-120, -30), life: rnd(0.8, 1.4), max: 1.4, s: rnd(r * 0.2, r * 0.4) });
  for (let i = 0; i < 5; i++) W.parts.push({ k: 'debris', x, y, vx: rnd(-350, 350), vy: rnd(-550, -150), life: 1, max: 1, s: rnd(3, 7), rot: 0, c: pick(['#3a2c20', '#6e5236', '#2a2420']) });
  if (visualOnly) return;
  if (friendly) {
    for (const e of W.enemies) if (!e.dead && Math.hypot(e.x - x, (e.y - e.h / 2) - y) < r + Math.max(e.w, e.h) / 2) damageEnemy(e, dmg, { splashHit: true });
    for (const s of W.lvl.solids.slice()) if (s.crate && Math.hypot(s.x + s.w / 2 - x, s.y + s.h / 2 - y) < r + 50) hitCrate(s, dmg);
  } else {
    const p = W.player, q = p.vehicle || p;
    if (p.dead <= 0 && Math.hypot(q.x - x, (q.y - 60) - y) < r + 34) hurtPlayer(p, 1);
  }
}
function hitCrate(s, dmg) {
  s.hp -= dmg; s.flash = 0.06;
  if (s.hp <= 0 && !s.gone) {
    s.gone = true; W.lvl.solids.splice(W.lvl.solids.indexOf(s), 1);
    for (let i = 0; i < 10; i++) W.parts.push({ k: 'debris', x: s.x + 50, y: s.y + 24, vx: rnd(-300, 300), vy: rnd(-500, -150), life: 1.2, max: 1.2, s: rnd(5, 10), rot: rnd(0, 6), c: pick(['#a87a45', '#7a5229', '#c79a5a']) });
    Audio2.play('explosion'); W.score += 50;
    dropPickup(s.x + 50, s.y + 10, s.loot || pick(['H', 'S', 'G', 'hp', 'G']));
  }
}
function dropPickup(x, y, type) { W.pickups.push({ type, x, y, vy: -350, t: 0, onGround: false }); }
function applyPickup(p, k) {
  Audio2.play('pickup');
  if (k === 'hp') { p.hp = Math.min(p.maxhp, p.hp + 2); popup(p.x, p.y - 170, '+2 HEALTH', '#7dff8a'); return; }
  if (k === 'G') { p.grenades += 6; popup(p.x, p.y - 170, '+6 GRENADES', '#ffd36b'); return; }
  const w = { H: 'hmg', S: 'spread', R: 'rockets' }[k];
  if (p.weapon === w) p.ammo += WEAPONS[w].ammo; else { p.weapon = w; p.ammo = WEAPONS[w].ammo; }
  popup(p.x, p.y - 170, WEAPONS[w].label + '!', '#8ef');
  W.score += 100;
}

// ---------- particles ----------
function popup(x, y, text, color) { W.popups.push({ x, y, text, color, t: 0 }); }
function dust(x, y, n) { for (let i = 0; i < n; i++) W.parts.push({ k: 'dust', x: x + rnd(-20, 20), y: y - 4, vx: rnd(-120, 120), vy: rnd(-90, -20), life: 0.5, max: 0.5, s: rnd(6, 12) }); }
function sparkBurst(x, y, a, n, c) { for (let i = 0; i < n; i++) { const aa = a + rnd(-0.6, 0.6), s = rnd(150, 420); W.parts.push({ k: 'spark', x, y, vx: Math.cos(aa) * s, vy: Math.sin(aa) * s, life: 0.15, max: 0.15, s: 3, c }); } }

// ---------- projectiles ----------
function updatePlayerShots(dt) {
  for (const b of W.pb) {
    b.life -= dt;
    if (b.kind === 'rocket') {
      const sp = Math.hypot(b.vx, b.vy), ns = Math.min(sp + b.acc * dt, 1500);
      if (b.homing) {
        let best = null, bd = 600;
        for (const e of W.enemies) if (!e.dead) { const d = Math.hypot(e.x - b.x, e.y - e.h / 2 - b.y); if (d < bd) { bd = d; best = e; } }
        if (best) { const want = Math.atan2(best.y - best.h / 2 - b.y, best.x - b.x); let cur = Math.atan2(b.vy, b.vx); const df = Math.atan2(Math.sin(want - cur), Math.cos(want - cur)); cur += clamp(df, -4 * dt, 4 * dt); b.vx = Math.cos(cur) * ns; b.vy = Math.sin(cur) * ns; }
        else { b.vx *= ns / sp; b.vy *= ns / sp; }
      } else { b.vx *= ns / sp; b.vy *= ns / sp; }
      if (Math.random() < 0.7) W.parts.push({ k: 'smoke', x: b.x, y: b.y, vx: rnd(-20, 20), vy: rnd(-30, 0), life: 0.5, max: 0.5, s: rnd(5, 9) });
    }
    if (b.kind === 'grenade' || b.kind === 'shell') { b.vy += GRAV * dt * (b.grav || 0.9); b.rot = (b.rot || 0) + dt * 12; }
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.kind === 'grenade') {
      const s = surfaceBelow(b.x, b.y - 20);
      if (b.y >= s) { if (b.bounces < 1) { b.y = s; b.vy *= -0.4; b.vx *= 0.6; b.bounces++; } else b.life = 0; }
    } else {
      for (const s of W.lvl.solids) if (b.x > s.x && b.x < s.x + s.w && b.y > s.y && b.y < s.y + s.h) {
        if (s.crate) hitCrate(s, b.dmg);
        b.life = 0; sparkBurst(b.x, b.y, Math.atan2(-b.vy, -b.vx), 3, '#ffd9a0'); break;
      }
    }
    if (b.life > 0 && b.kind !== 'grenade') {
      for (const e of W.enemies) {
        if (e.dead || e.remove) continue;
        const bx = box(e);
        if (b.x > bx.x - b.r && b.x < bx.x + bx.w + b.r && b.y > bx.y - b.r && b.y < bx.y + bx.h + b.r) {
          if (b.hit && b.hit.includes(e)) continue;
          if (b.splash) { b.life = 0; break; }
          const r = damageEnemy(e, b.dmg, b);
          if (r === 'blocked') { b.life = 0; break; }
          sparkBurst(b.x, b.y, Math.atan2(-b.vy, -b.vx), 2, '#fff1b8');
          if (b.pierce > 0) { b.pierce--; (b.hit = b.hit || []).push(e); } else { b.life = 0; break; }
        }
      }
    }
    if (b.life <= 0 && b.splash) explode(b.x, b.y, b.splash, b.dmg, true);
    if (b.x < W.cam.x - 100 || b.x > W.cam.x + View.w + 100 || b.y < -300 || b.y > 900) b.life = 0;
  }
  W.pb = W.pb.filter(b => b.life > 0);
}
function updateEnemyShots(dt) {
  const p = W.player;
  for (const b of W.eb) {
    b.life -= dt;
    if (b.kind === 'grenade' || b.kind === 'bomb') { b.vy += GRAV * dt * (b.grav || 0.8); b.rot += dt * 9; }
    if (b.kind === 'shell') b.vy += GRAV * dt * 0.12;
    if (b.kind === 'rocket') { if (Math.random() < 0.6) W.parts.push({ k: 'smoke', x: b.x, y: b.y, vx: 0, vy: -20, life: 0.4, max: 0.4, s: 6 }); }
    if (b.kind === 'mortar') {
      if (b.phase === 0 && b.y < -80) { b.phase = 1; b.x = b.tx; b.vy = 650; b.y = -60; }
      W.parts.push({ k: 'smoke', x: b.x, y: b.y, vx: 0, vy: 0, life: 0.35, max: 0.35, s: 7 });
    }
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.kind === 'shock') { if (Math.random() < 0.5) dust(b.x, b.y + 20, 1); }
    const s = surfaceBelow(b.x, b.y - 30);
    if (b.kind !== 'shock' && b.y >= s && (b.kind !== 'mortar' || b.phase === 1)) {
      if (b.kind === 'grenade' && !b.bounced) { b.bounced = true; b.y = s; b.vy *= -0.3; b.vx *= 0.4; }
      else b.life = 0;
    }
    if (b.kind === 'bullet' || b.kind === 'rocket' || b.kind === 'shell') for (const so of W.lvl.solids) if (so.crate && b.x > so.x && b.x < so.x + so.w && b.y > so.y && b.y < so.y + so.h) { b.life = 0; break; }
    const pb = box(p.vehicle || p);
    if (p.dead <= 0 && b.life > 0 && b.x > pb.x - b.r && b.x < pb.x + pb.w + b.r && b.y > pb.y - b.r && b.y < pb.y + pb.h + b.r) {
      if (b.kind === 'grenade' || b.kind === 'bomb' || b.kind === 'mortar') b.life = 0;
      else { hurtPlayer(p, 1); if (b.kind !== 'shock') b.life = 0; }
    }
    if (b.life <= 0 && ['grenade', 'bomb', 'mortar', 'shell', 'rocket'].includes(b.kind)) explode(b.x, b.y, b.big ? 90 : 64, 1, false);
    if (b.x < W.cam.x - 300 || b.x > W.cam.x + View.w + 300 || b.y > 950) b.life = 0;
  }
  W.eb = W.eb.filter(b => b.life > 0);
  for (const b of W.eb) if (b.kind === 'rocket' || b.kind === 'grenade' || b.kind === 'bomb' || b.kind === 'shell') for (const q of W.pb) if (q.life > 0 && q.kind !== 'grenade' && Math.hypot(q.x - b.x, q.y - b.y) < b.r + q.r + 6) { b.life = 0; q.life = 0; explode(b.x, b.y, 46, 0, true, true); W.score += 30; }
  W.eb = W.eb.filter(b => b.life > 0);
}

// ---------- camera ----------
function updateCamera(dt) {
  const p = W.player, L = W.lvl, q = p.vehicle || p;
  const camera = W.cam;
  const right = Math.max(0, L.length - View.w);
  if (W.lock) {
    camera.x = lerp(camera.x, clamp(W.lock.x, 0, right), 1 - Math.exp(-dt * 5));
  } else if (Math.abs(q.vx) > 8 && !q.dead) {
    camera.look = lerp(camera.look, clamp(q.vx * 0.32, -112, 132), 1 - Math.exp(-dt * 5));
    const target = q.x - View.w * 0.40 + camera.look;
    // The mission scrolls forward. Holding position freezes the camera immediately.
    camera.x += Math.max(0, target - camera.x) * (1 - Math.exp(-dt * 6));
  }
  camera.x = clamp(camera.x, 0, right);
}

// ---------- world update ----------
function worldUpdate(dt) {
  W.t += dt;
  if (W.lock && W.lock.boss && W.lock.width !== View.w) {
    W.lock.x = W.lvl.arenaEnd - View.w; W.lock.width = View.w;
  }
  const p = W.player, L = W.lvl;
  if (W.bossState === 'none' && !W.fight && p.x > Math.max(L.arenaStart + 140, L.arenaEnd - View.w + 45) && p.dead <= 0) startBoss();
  updateFight(dt);
  // placed enemies wake up just before they scroll into view (never inside the screen)
  while (W.spawnIdx < L.spawns.length && L.spawns[W.spawnIdx].x < W.cam.x + View.w + 140) {
    const s = L.spawns[W.spawnIdx++];
    const x = s.x;
    if (s.type === 'heli') { const e = spawnEnemy('heli', W.cam.x + View.w + 200, s.y || 200); e.baseY = s.y || 200; e.state = 'engage'; continue; }
    if (s.type === 'para') { spawnEnemy('para', Math.max(s.x, p.x + 260), -140); continue; }
    if (s.type === 'jetpack') { const e = spawnEnemy('jetpack', W.cam.x + View.w + 80, GY - 200); e.state = 'alert'; continue; }
    let y = s.y ?? surfaceBelow(x, GY - 110);
    if (!Number.isFinite(y) || y > 900) y = GY;
    const e = spawnEnemy(s.type, x, y, s);
    if (s.crate) e.crate = true;
  }
  // checkpoints
  for (const c of L.flags) if (!c.up && p.x > c.x && p.dead <= 0) {
    c.up = true; W.checkpoint = c.x; c.t = 0; Audio2.play('pickup'); popup(c.x, GY - 190, 'CHECKPOINT', '#7dff8a');
  }
  for (const c of L.flags) if (c.up) c.t = (c.t || 0) + dt;
  playerUpdate(p, dt);
  updateCamera(dt);
  if (Game.state === 'play') {
    const zone = L.zones.find(z => p.x >= z.x0 && p.x < z.x1);
    Audio2.ambience(zone?.kind === 'cave' ? 'cave' : zone?.kind === 'jungle' ? 'oasis' :
      ['desert', 'gorge', 'fortress', 'fortress'][L.index]);
  }
  for (const v of W.vehicles) if (!v.driver) { v.vx = 0; v.travel = 0; moveBody(v, dt); v.anim += dt; v.flash -= dt; v.state = 'idle'; }
  for (const e of W.enemies) {
    const x = e.x;
    enemyUpdate(e, dt);
    e.travel = e.x - x;
    if (onScreen(e, 240)) poseEnemy(e, dt);
  }
  for (const v of W.vehicles) poseEnemy(v, dt);
  for (const e of W.enemies) if (e.remove || e.dead > 1.4 || e.x < W.cam.x - 700) dropToken(e);
  W.enemies = W.enemies.filter(e => !e.remove && !(e.dead > 1.4) && !(e.x < W.cam.x - 700 && !e.d.boss));
  for (const s of L.solids) if (s.flash > 0) s.flash -= dt;
  updatePlayerShots(dt);
  updateEnemyShots(dt);
  for (const k of W.pickups) {
    k.t += dt;
    if (!k.onGround) { k.vy += GRAV * dt * 0.7; k.y += k.vy * dt; const s = surfaceBelow(k.x, k.y - 20); if (k.y >= s) { k.y = s; k.onGround = true; } }
    if (p.dead <= 0 && Math.abs(k.x - p.x) < 60 && Math.abs(k.y - p.y) < 100) { k.got = true; applyPickup(p, k.type); }
  }
  W.pickups = W.pickups.filter(k => !k.got && (k.placed || k.t < 14) && k.y < 950 && k.x > W.cam.x - 400);
  for (const q of W.parts) {
    q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt;
    if (q.k === 'debris' || q.k === 'star') { q.vy += GRAV * 0.6 * dt; q.rot = (q.rot || 0) + dt * 8; }
    if (q.k === 'smoke') { q.vx *= 0.98; q.s += dt * 10; }
  }
  if (W.parts.length > 360) W.parts.splice(0, W.parts.length - 360);
  W.parts = W.parts.filter(q => q.life > 0);
  for (const f of W.fx) {
    if (f.k === 'exp') f.t += dt;
    else if (f.k === 'marker') f.t -= dt;
    else if (f.k === 'delayExp') { f.t -= dt; if (f.t <= 0) { explode(f.x, f.y, rnd(70, 130), 0, true, true); f.done = true; } }
  }
  W.fx = W.fx.filter(f => !(f.k === 'exp' && f.t > 0.75) && !(f.k === 'marker' && f.t <= 0) && !f.done);
  for (const u of W.popups) { u.t += dt; u.y -= dt * 45; }
  W.popups = W.popups.filter(u => u.t < 1.3);
  W.comboT -= dt; if (W.comboT <= 0) W.combo = 0;
  W.shake = Math.max(0, W.shake - dt * 40);
  W.bannerT -= dt; W.goT -= dt;
  if (W.bossState === 'dead') { W.clearT -= dt; if (W.clearT <= 0 && !W.cleared) { W.cleared = true; Game.stageClear(); } }
}
