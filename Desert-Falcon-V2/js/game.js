'use strict';
// ---------- gameplay ----------
const HEROES = {
  raven: { name: 'RAVEN', role: 'Balanced commando', speed: 330, jump: 960, hp: 5, weapon: 'rifle', grenades: 15, muzzle: [70, -138], jumps: 1, perk: 'Extra grenades, steady rifle' },
  luna: { name: 'LUNA', role: 'Speed scout', speed: 405, jump: 930, hp: 4, weapon: 'smg', grenades: 10, muzzle: [60, -128], jumps: 2, perk: 'Double jump, rapid SMG' },
  nova: { name: 'NOVA', role: 'Tech engineer', speed: 340, jump: 950, hp: 5, weapon: 'plasma', grenades: 10, muzzle: [36, -126], jumps: 1, perk: 'Piercing plasma, tougher walker' },
  titan: { name: 'TITAN', role: 'Heavy gunner', speed: 290, jump: 890, hp: 8, weapon: 'bazooka', grenades: 10, muzzle: [52, -140], jumps: 1, perk: 'Heavy armor, rocket launcher' },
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
const DIFF = { easy: { hp: 0.75, fire: 0.7, lives: 5 }, normal: { hp: 1, fire: 1, lives: 3 }, hard: { hp: 1.35, fire: 1.35, lives: 2 } };

// enemy definitions: sprite, draw height, hitbox, hp, score
const EDEF = {
  saber: { img: 'saber', h: 128, bw: 60, bh: 112, hp: 3, score: 100, speed: 165 },
  gunner: { img: 'gunner', h: 118, bw: 64, bh: 108, hp: 4, score: 150, speed: 80 },
  bazooka: { img: 'bazooka', h: 118, bw: 64, bh: 108, hp: 4, score: 200, speed: 60 },
  shield: { img: 'shield', h: 136, bw: 70, bh: 124, hp: 8, score: 300, speed: 62 },
  grenadier: { img: 'grenadier', h: 84, bw: 60, bh: 78, hp: 3, score: 200, speed: 0 },
  dog: { img: 'dog', h: 74, bw: 92, bh: 60, hp: 2, score: 120, speed: 340 },
  para: { img: 'para', h: 175, bw: 50, bh: 70, hp: 2, score: 150, speed: 0 },
  jetpack: { img: 'jetpack', h: 104, bw: 60, bh: 86, hp: 3, score: 250, speed: 0, fly: true },
  robot: { img: 'robot', h: 168, bw: 110, bh: 150, solid: true, hp: 13, score: 600, speed: 70 },
  jeep: { img: 'jeep', h: 175, bw: 300, bh: 130, solid: true, hp: 24, score: 1200, speed: 150 },
  heli: { img: 'heli', h: 150, bw: 230, bh: 90, hp: 22, score: 1500, fly: true },
  tank: { img: 'rtank', h: 300, bw: 340, bh: 230, solid: true, hp: 95, score: 10000, boss: true, title: 'ROCKET TANK "THUNDERHOOF"' },
  gunship: { img: 'heli', h: 255, bw: 400, bh: 150, hp: 115, score: 12000, boss: true, fly: true, title: 'GUNSHIP "DUST HORNET"' },
  warlord: { img: 'robot', h: 350, bw: 230, bh: 310, solid: true, hp: 140, score: 15000, boss: true, title: 'SCRAP WARLORD MK-II' },
  general: { img: 'general', h: 430, bw: 300, bh: 300, hp: 190, score: 30000, boss: true, title: 'WARLORD GENERAL KHAZAR' },
};

let W = null; // current world state

function newWorld(stageIndex, heroKey, carry, startX) {
  const lvl = buildStage(stageIndex);
  const h = HEROES[heroKey];
  W = {
    lvl, hero: heroKey, t: 0, cam: { x: 0, y: 0 }, shake: 0, flashT: 0,
    enemies: [], pb: [], eb: [], parts: [], pickups: [], vehicles: [], popups: [], fx: [],
    spawnIdx: 0, trigIdx: 0, boss: null, bossState: 'none', bannerT: 0, banner: '', bannerSub: '',
    score: carry ? carry.score : 0, lives: carry ? carry.lives : DIFF[Game.diff].lives,
    combo: 0, comboT: 0, kills: 0, checkpoint: 0, clearT: 0, startTime: performance.now(),
    player: null,
  };
  for (const p of lvl.props) if (p.type === 'mech') W.vehicles.push(makeMech(p.x, p.y));
  const sx = startX || 160;
  W.cam.x = Math.max(0, sx - 160);
  // skip spawns behind a continue point
  while (W.spawnIdx < lvl.spawns.length && lvl.spawns[W.spawnIdx].x < W.cam.x + 200) W.spawnIdx++;
  while (W.trigIdx < lvl.triggers.length && lvl.triggers[W.trigIdx].x < W.cam.x + 200) W.trigIdx++;
  W.player = makePlayer(heroKey, sx, -40);
  W.player.hp = h.hp; W.player.grenades = h.grenades;
  W.banner = lvl.def.name; W.bannerSub = lvl.def.sub; W.bannerT = 3.2;
  return W;
}

// ---------- collision ----------
function solidsNear(x0, x1) { return W.lvl.solids.filter(s => s.x < x1 && s.x + s.w > x0); }
function surfaceBelow(x, y) {
  let best = Infinity;
  for (const s of W.lvl.solids) if (x >= s.x && x <= s.x + s.w && s.y >= y - 4 && s.y < best) best = s.y;
  for (const p of W.lvl.plats) if (x >= p.x && x <= p.x + p.w && p.y >= y - 4 && p.y < best) best = p.y;
  return best;
}
function moveBody(b, dt) {
  const hw = b.w / 2;
  // horizontal
  b.x += b.vx * dt;
  b.wallHit = 0;
  for (const s of W.lvl.solids) {
    if (b.y > s.y + 2 && b.y - b.h < s.y + s.h && b.x + hw > s.x && b.x - hw < s.x + s.w) {
      if (b.vx > 0 || b.x < s.x + s.w / 2) { b.x = s.x - hw; b.wallHit = 1; } else { b.x = s.x + s.w + hw; b.wallHit = -1; }
    }
  }
  // vertical
  const py = b.y;
  if (!b.fly) b.vy = Math.min(b.vy + GRAV * dt * (b.grav || 1), 1500);
  b.y += b.vy * dt;
  const was = b.onGround; b.onGround = false;
  if (b.vy >= 0) {
    let land = Infinity;
    for (const s of W.lvl.solids) if (b.x + hw * 0.8 > s.x && b.x - hw * 0.8 < s.x + s.w && py <= s.y + 1 && b.y >= s.y) land = Math.min(land, s.y);
    if (!(b.dropT > 0)) for (const p of W.lvl.plats) if (b.x > p.x && b.x < p.x + p.w && py <= p.y + 1 && b.y >= p.y) land = Math.min(land, p.y);
    if (land < Infinity) { b.y = land; b.vy = 0; b.onGround = true; }
  } else {
    for (const s of W.lvl.solids) if (b.x + hw * 0.8 > s.x && b.x - hw * 0.8 < s.x + s.w && py - b.h >= s.y + s.h - 1 && b.y - b.h < s.y + s.h) { b.y = s.y + s.h + b.h; b.vy = 0; }
  }
  if (b.dropT > 0) b.dropT -= dt;
  b.landed = !was && b.onGround;
}
const box = b => ({ x: b.x - b.w / 2, y: b.y - b.h, w: b.w, h: b.h });

// ---------- player ----------
function makePlayer(key, x, y) {
  const h = HEROES[key];
  return {
    key, def: h, x, y, vx: 0, vy: 0, w: 50, h: 128, face: 1, hp: h.hp, maxhp: h.hp, inv: 2, onGround: false,
    coyote: 0, jumpBuf: 0, jumpsLeft: h.jumps, crouch: false, fireCd: 0, weapon: h.weapon, ammo: Infinity,
    grenades: h.grenades, anim: 0, recoil: 0, aim: 0, dead: 0, vehicle: null, grav: 1, hurtT: 0, flash: 0, muzzleT: 0,
  };
}
function playerUpdate(p, dt) {
  if (p.dead > 0) {
    p.dead -= dt; p.vy += GRAV * dt * 0.6; p.y += p.vy * dt; p.x += p.vx * dt;
    if (p.dead <= 0) respawn(p);
    return;
  }
  if (p.vehicle) { mechDrive(p.vehicle, p, dt); return; }
  const L = Input.down('left'), R = Input.down('right'), U = Input.down('up'), D = Input.down('down');
  const def = p.def;
  p.crouch = D && p.onGround;
  const sp = def.speed * (p.crouch ? 0.45 : 1);
  const target = (R ? 1 : 0) - (L ? 1 : 0);
  if (target) p.face = target;
  p.vx = lerp(p.vx, target * sp, Math.min(1, dt * (p.onGround ? 16 : 9)));
  // jumping (coyote + buffer + variable height)
  if (p.onGround) { p.coyote = 0.1; p.jumpsLeft = def.jumps; } else p.coyote -= dt;
  if (Input.pressed.jump) p.jumpBuf = 0.13; else p.jumpBuf -= dt;
  if (p.jumpBuf > 0) {
    if (D && p.onGround && onPlatform(p)) { p.dropT = 0.25; p.jumpBuf = 0; p.onGround = false; p.y += 2; }
    else if (p.coyote > 0 || p.jumpsLeft > 1 || (p.jumpsLeft > 0 && !p.onGround && def.jumps > 1)) {
      if (p.coyote <= 0) p.jumpsLeft--; else p.jumpsLeft = def.jumps - 1;
      p.vy = -def.jump * (p.coyote > 0 ? 1 : 0.9); p.coyote = 0; p.jumpBuf = 0; p.onGround = false;
      Audio2.play('jump'); dust(p.x, p.y, 6);
    }
  }
  if (!Input.down('jump') && p.vy < -300) p.vy += GRAV * dt * 0.8; // short hop when the button is released early
  p.h = p.crouch ? 82 : 128;
  moveBody(p, dt);
  if (p.landed) { Audio2.play('land'); dust(p.x, p.y, 5); }
  // keep within camera (forward-scrolling) and arena
  const minX = W.cam.x + 30, maxX = W.cam.x + View.w - 30;
  if (p.x < minX) { p.x = minX; if (p.vx < 0) p.vx = 0; }
  if (p.x > maxX) { p.x = maxX; if (p.vx > 0) p.vx = 0; }
  if (p.y > 900) killPlayer(p, true);
  // aiming
  p.aim = U ? -1 : (D && !p.onGround ? 1 : 0);
  // firing
  p.fireCd -= dt; p.recoil = Math.max(0, p.recoil - dt * 60); p.muzzleT -= dt;
  if (Input.down('fire') && p.fireCd <= 0) playerFire(p);
  if (Input.pressed.bomb && p.grenades > 0) {
    p.grenades--; Audio2.play('grenade');
    const o = muzzle(p);
    W.pb.push({ kind: 'grenade', x: p.x + p.face * 20, y: p.y - 110, vx: p.face * 480 + p.vx * 0.4, vy: -620, r: 10, dmg: 7, splash: 115, life: 3, rot: 0, bounces: 0 });
    void o;
  }
  if (Input.pressed.use) {
    const v = W.vehicles.find(v => !v.driver && (v.idle || v.hp > 0) && Math.abs(v.x - p.x) < 110 && Math.abs(v.y - p.y) < 120);
    if (v) boardMech(p, v);
  }
  p.inv -= dt; p.flash -= dt; p.hurtT -= dt;
  p.anim += dt;
}
function onPlatform(p) {
  for (const q of W.lvl.plats) if (p.x > q.x && p.x < q.x + q.w && Math.abs(p.y - q.y) < 2) return true;
  return false;
}
function muzzle(p) {
  const m = p.def.muzzle;
  if (p.aim < 0) return { x: p.x + p.face * 18, y: p.y - 168, dx: 0, dy: -1 };
  if (p.aim > 0) return { x: p.x + p.face * 10, y: p.y - 30, dx: 0, dy: 1 };
  if (p.crouch) return { x: p.x + p.face * (m[0] - 6), y: p.y - 70, dx: p.face, dy: 0 };
  return { x: p.x + p.face * m[0], y: p.y + m[1] + 10, dx: p.face, dy: 0 };
}
function playerFire(p) {
  const wp = WEAPONS[p.weapon];
  const o = muzzle(p);
  fireWeapon(wp, o.x, o.y, Math.atan2(o.dy, o.dx), true, p.key === 'nova');
  p.fireCd = wp.rate; p.recoil = 4; p.muzzleT = 0.05;
  if (p.ammo !== Infinity && --p.ammo <= 0) { p.weapon = p.def.weapon; p.ammo = Infinity; popup(p.x, p.y - 170, 'OUT OF AMMO', '#ffb36b'); }
}
function fireWeapon(wp, x, y, ang, friendly, pierceBonus) {
  Audio2.play(wp.sfx);
  const n = wp.fan || 1;
  for (let i = 0; i < n; i++) {
    let a = ang + (n > 1 ? (i - (n - 1) / 2) * 0.12 : 0) + (wp.spread ? rnd(-wp.spread, wp.spread) : 0);
    const b = { kind: wp.kind, x, y, vx: Math.cos(a) * wp.spd, vy: Math.sin(a) * wp.spd, dmg: wp.dmg, life: 1.2, r: wp.kind === 'plasma' ? 13 : wp.kind === 'rocket' ? 12 : 6, pierce: wp.pierce || 0, splash: wp.splash || 0, homing: wp.homing, hit: null };
    if (wp.kind === 'rocket') { b.life = 2.2; b.acc = 900; }
    W.pb.push(b);
  }
  sparkBurst(x, y, ang, 3, '#ffe28a');
}
function hurtPlayer(p, dmg) {
  if (p.dead > 0 || p.inv > 0 || Game.god) return;
  if (p.vehicle) { mechHurt(p.vehicle, dmg * 2); return; }
  p.hp -= dmg; p.inv = 1.3; p.flash = 0.25; p.hurtT = 0.3; W.shake = Math.max(W.shake, 8);
  Audio2.play('hurt');
  p.vx = -p.face * 200; p.vy = -350;
  if (p.hp <= 0) killPlayer(p, false);
}
function killPlayer(p, fell) {
  if (p.dead > 0) return;
  if (p.vehicle) { const v = p.vehicle; v.driver = null; p.vehicle = null; v.hp = 0; destroyMech(v); }
  p.dead = 1.6; p.vy = fell ? 0 : -600; p.vx = -p.face * 120; p.hp = 0;
  if (fell) p.fellAt = p.x;
  W.combo = 0;
  if (!fell) { explode(p.x, p.y - 60, 60, 0, true, true); }
}
function respawn(p) {
  W.lives--;
  if (W.lives < 0) { W.lives = 0; Game.gameOver(); return; }
  // drop back in on solid ground; after a fall, land on the far side of the pit
  let x = W.cam.x + 180;
  if (p.fellAt !== undefined && p.fellAt > x - 200) {
    const next = W.lvl.solids.filter(s => s.kind === 'rock' && s.x > p.fellAt - 40).sort((a, b) => a.x - b.x)[0];
    if (next) x = next.x + 90;
  }
  for (let i = 0; i < 60 && surfaceBelow(x, -200) > 800; i++) x += 40;
  p.fellAt = undefined;
  if (x > W.cam.x + View.w * 0.6) W.cam.x = Math.min(x - View.w * 0.35, W.lvl.length - View.w);
  Object.assign(p, { x, y: -60, vx: 0, vy: 0, hp: p.maxhp, inv: 2.6, dead: 0, weapon: p.def.weapon, ammo: Infinity, onGround: false });
  p.grenades = Math.max(p.grenades, 5);
  popup(x, 200, 'GET READY!', '#fff');
}

// ---------- walker mech (rideable vehicle) ----------
function makeMech(x, y) { return { x, y, vx: 0, vy: 0, w: 120, h: 160, face: 1, hp: 0, maxhp: 14, driver: null, cd: 0, ccd: 0, anim: 0, onGround: false, flash: 0, idle: true }; }
function boardMech(p, v) {
  v.driver = p; p.vehicle = v; v.maxhp = p.key === 'nova' ? 22 : 14; if (v.idle) { v.hp = v.maxhp; v.idle = false; }
  v.face = p.face; Audio2.play('mech'); popup(v.x, v.y - 200, 'WALKER ONLINE!', '#8ef');
  p.inv = 0.5;
}
function mechDrive(v, p, dt) {
  const L = Input.down('left'), R = Input.down('right'), U = Input.down('up');
  const t = (R ? 1 : 0) - (L ? 1 : 0); if (t) v.face = t;
  v.vx = lerp(v.vx, t * 260, Math.min(1, dt * 10));
  if (Input.pressed.jump && v.onGround) { v.vy = -760; Audio2.play('jump'); }
  moveBody(v, dt);
  if (v.landed) { W.shake = Math.max(W.shake, 5); dust(v.x, v.y, 10); Audio2.play('land'); }
  const minX = W.cam.x + 60, maxX = W.cam.x + View.w - 60;
  v.x = clamp(v.x, minX, maxX);
  if (v.y > 900) { killPlayer(p, true); return; }
  v.cd -= dt; v.ccd -= dt; v.anim += dt * (Math.abs(v.vx) > 20 ? 1 : 0.3);
  if (Input.down('fire') && v.cd <= 0) {
    v.cd = 0.07;
    const up = U;
    const x = v.x + (up ? v.face * 30 : v.face * 95), y = v.y - (up ? 190 : 128);
    fireWeapon({ dmg: 1.3, spd: 1700, kind: 'bullet', spread: 0.05, sfx: 'hmg' }, x, y, up ? -Math.PI / 2 : (v.face > 0 ? 0 : Math.PI), true);
  }
  if (Input.pressed.bomb && v.ccd <= 0) {
    v.ccd = 0.8; Audio2.play('rocket'); W.shake = Math.max(W.shake, 4);
    W.pb.push({ kind: 'shell', x: v.x + v.face * 90, y: v.y - 100, vx: v.face * 1000, vy: -80, dmg: 9, splash: 125, r: 14, life: 2, grav: 0.35 });
  }
  if (Input.pressed.use) { ejectMech(v, p); return; }
  p.x = v.x; p.y = v.y; p.face = v.face; p.inv -= dt;
  v.flash -= dt;
}
function ejectMech(v, p) {
  v.driver = null; p.vehicle = null; p.vy = -700; p.y = v.y - 60; p.inv = 1; Audio2.play('jump');
}
function mechHurt(v, d) {
  if (v.flash > 0.05) return;
  v.hp -= d; v.flash = 0.12; Audio2.play('clang');
  if (v.hp <= 0) { const p = v.driver; if (p) { ejectMech(v, p); p.inv = 2.2; } destroyMech(v); }
}
function destroyMech(v) {
  explode(v.x, v.y - 80, 120, 0, true, true); W.shake = 14;
  W.vehicles.splice(W.vehicles.indexOf(v), 1);
}

// ---------- enemies ----------
function spawnEnemy(type, x, y, o = {}) {
  const d = EDEF[type], dm = DIFF[Game.diff], sm = 1 + W.lvl.index * 0.12;
  const e = {
    type, d, x, y, vx: 0, vy: 0, w: d.bw, h: d.bh, face: -1, hp: d.hp * dm.hp * (d.boss ? 1 : sm), maxhp: 0, t: rnd(0, 2), cd: rnd(0.8, 1.8),
    state: 'idle', st: 0, flash: 0, dead: 0, fly: !!d.fly, onGround: false, score: d.score, perch: !!o.perch, anim: rnd(0, 6),
  };
  e.maxhp = e.hp;
  if (type === 'para') { e.fly = true; e.vy = 110; }
  if (type === 'grenadier') e.cover = true;
  W.enemies.push(e);
  return e;
}
function enemyFireRate() { return DIFF[Game.diff].fire * (1 + W.lvl.index * 0.12); }
function eShot(x, y, ang, spd, kind = 'bullet', o = {}) {
  W.eb.push(Object.assign({ kind, x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, r: kind === 'bullet' ? 7 : 12, life: 4 }, o));
}
const aimAt = (e, ox, oy) => { const p = W.player; return Math.atan2((p.y - 70) - oy, p.x - ox); };

function enemyUpdate(e, dt) {
  const p = W.player, dx = p.x - e.x, adx = Math.abs(dx), fr = enemyFireRate();
  e.t += dt; e.flash -= dt; e.cd -= dt * fr; e.st += dt; e.anim += dt;
  if (e.dead) { e.dead += dt; e.vy += GRAV * dt; e.y += e.vy * dt; e.x += e.vx * dt; e.rot = (e.rot || 0) + e.spin * dt; return; }
  const onScreen = e.x > W.cam.x - 50 && e.x < W.cam.x + View.w + 50;
  const face = () => { e.face = dx > 0 ? 1 : -1; };
  const walk = (dir, sp) => {
    // avoid walking off ledges
    const ahead = e.x + dir * (e.w / 2 + 12);
    if (e.onGround && surfaceBelow(ahead, e.y - 10) > e.y + 40) { e.vx = 0; return false; }
    e.vx = dir * sp; return true;
  };
  const touch = (dmg = 1) => { if (p.dead <= 0 && overlap(box(e), box(p))) hurtPlayer(p, dmg); };
  switch (e.type) {
    case 'saber': {
      face();
      if (e.state === 'atk') {
        e.vx = e.face * 140;
        if (e.st > 0.12 && !e.hitDone && adx < 105 && Math.abs(p.y - e.y) < 90) { hurtPlayer(p, 1); e.hitDone = true; }
        if (e.st > 0.4) { e.state = 'idle'; e.cd = 1.1; }
      } else if (adx > 80) walk(e.face, e.d.speed); else { e.vx = 0; if (e.cd <= 0) { e.state = 'atk'; e.st = 0; e.hitDone = false; Audio2.play('slash'); } }
      break;
    }
    case 'gunner': case 'bazooka': {
      face();
      if (e.perch) e.vx = 0;
      else if (adx > 560) walk(e.face, e.d.speed); else if (adx < 240) walk(-e.face, e.d.speed * 0.8); else e.vx = 0;
      if (onScreen && e.cd <= 0) {
        if (e.type === 'gunner') {
          e.burst = 3; e.cd = 2.4;
        } else {
          e.cd = 3.2; e.state = 'atk'; e.st = 0;
          const ox = e.x + e.face * 55, oy = e.y - 92;
          eShot(ox, oy, e.face > 0 ? 0 : Math.PI, 430, 'rocket'); Audio2.play('rocket');
        }
      }
      if (e.burst > 0 && (e.bt = (e.bt || 0) - dt) <= 0) {
        e.burst--; e.bt = 0.14; e.state = 'atk'; e.st = 0;
        const ox = e.x + e.face * 60, oy = e.y - 62;
        const a = e.perch ? aimAt(e, ox, oy) : (e.face > 0 ? 0 : Math.PI);
        eShot(ox, oy, a + rnd(-0.03, 0.03), 520); Audio2.play('enemyShot');
        sparkBurst(ox, oy, a, 2, '#ffd27a');
      }
      if (e.state === 'atk' && e.st > 0.2) e.state = 'idle';
      break;
    }
    case 'shield': {
      face();
      if (adx > 90) walk(e.face, e.d.speed); else {
        e.vx = 0;
        if (e.cd <= 0) { e.state = 'atk'; e.st = 0; e.cd = 1.6; }
      }
      if (e.state === 'atk') { e.vx = e.face * 260 * Math.max(0, 1 - e.st * 3); if (e.st < 0.3) touch(); if (e.st > 0.5) e.state = 'idle'; }
      break;
    }
    case 'grenadier': {
      face(); e.vx = 0;
      if (onScreen && e.cd <= 0 && adx < 900) {
        e.cd = 2.7; e.state = 'atk'; e.st = 0; Audio2.play('grenade');
        const tt = 1.0, vx = clamp(dx / tt, -520, 520);
        W.eb.push({ kind: 'grenade', x: e.x + e.face * 30, y: e.y - 80, vx, vy: -GRAV * 0.5 * tt * 0.9 - 80, r: 10, life: 3, grav: 0.9, rot: 0 });
      }
      if (e.state === 'atk' && e.st > 0.35) e.state = 'idle';
      break;
    }
    case 'dog': {
      if (e.state === 'idle') { e.vx = 0; face(); if (adx < 750) { e.state = 'run'; Audio2.play('bark'); } }
      else {
        if ((dx > 0) !== (e.face > 0) && adx > 160) e.face = dx > 0 ? 1 : -1;
        e.vx = e.face * e.d.speed;
        if (e.onGround && adx < 220 && adx > 90 && e.cd <= 0) { e.vy = -620; e.cd = 1.4; }
        if (e.onGround && surfaceBelow(e.x + e.face * 60, e.y - 10) > e.y + 40) e.vy = -700;
        touch();
      }
      break;
    }
    case 'para': {
      e.vx = Math.sin(e.t * 1.6) * 40; e.vy = 110;
      if (onScreen && e.cd <= 0) { e.cd = 2.2; const ox = e.x, oy = e.y - 40; eShot(ox, oy, aimAt(e, ox, oy), 420); Audio2.play('enemyShot'); }
      const s = surfaceBelow(e.x, e.y - 30);
      if (e.y >= s - 2) { // land -> becomes a rifleman
        e.y = s; e.type = 'gunner'; e.d = EDEF.gunner; e.w = e.d.bw; e.h = e.d.bh; e.fly = false; e.vy = 0; e.cd = 1;
        e.hp = Math.max(e.hp, 3); e.maxhp = e.hp;
      }
      break;
    }
    case 'jetpack': {
      face();
      if (e.tx === undefined) e.tx = rnd(-300, 300);
      const tx = p.x + (e.tx > 0 ? 320 : -320) + Math.sin(e.t * 0.7) * 80, ty = 230 + Math.sin(e.t * 2.1) * 50;
      e.vx = lerp(e.vx, clamp(tx - e.x, -280, 280), dt * 2); e.vy = lerp(e.vy, clamp(ty - e.y, -200, 200), dt * 2);
      if (onScreen && e.cd <= 0) { e.cd = 1.9; const ox = e.x + e.face * 30, oy = e.y - 40; eShot(ox, oy, aimAt(e, ox, oy), 450); Audio2.play('enemyShot'); }
      if (Math.random() < 0.5) W.parts.push({ k: 'fire', x: e.x - e.face * 28, y: e.y - 20, vx: rnd(-20, 20), vy: rnd(100, 200), life: 0.3, max: 0.3, s: rnd(5, 9) });
      break;
    }
    case 'robot': {
      face();
      if (e.state === 'atk') { e.vx = 0; if ((e.bt = (e.bt || 0) - dt) <= 0 && e.burst > 0) { e.burst--; e.bt = 0.1; const ox = e.x + e.face * 80, oy = e.y - 120; eShot(ox, oy, (e.face > 0 ? 0 : Math.PI) + rnd(-0.08, 0.08), 560); Audio2.play('enemyShot'); sparkBurst(ox, oy, e.face > 0 ? 0 : Math.PI, 2, '#ffd27a'); } if (e.burst <= 0) e.state = 'idle'; }
      else { if (adx > 260) walk(e.face, e.d.speed); else e.vx = 0; if (onScreen && e.cd <= 0) { e.cd = 3; e.state = 'atk'; e.burst = 6; } }
      touch();
      break;
    }
    case 'jeep': {
      if (e.state === 'idle') { e.face = -1; if (onScreen) { e.state = 'drive'; e.goal = W.cam.x + View.w * 0.72; } }
      if (e.state === 'drive') { e.vx = lerp(e.vx, Math.sign(e.goal - e.x) * 260, dt * 3); if (Math.abs(e.goal - e.x) < 30) { e.state = 'shoot'; e.st = 0; } }
      if (e.state === 'shoot') {
        e.vx = lerp(e.vx, 0, dt * 5);
        if (e.cd <= 0) { e.cd = 1.5; const ox = e.x - 110, oy = e.y - 150; eShot(ox, oy, aimAt(e, ox, oy), 480, 'shell'); Audio2.play('rocket'); W.shake = 3; }
        if (e.st > 4.5) { e.state = 'drive'; e.goal = W.cam.x + rnd(0.45, 0.8) * View.w; }
      }
      e.x = Math.max(e.x, W.cam.x + 200);
      if (Math.abs(e.vx) > 60) touch();
      break;
    }
    case 'heli': {
      const tx = clamp(p.x + 200 * Math.sin(e.t * 0.5), W.cam.x + 150, W.cam.x + View.w - 150), ty = (e.baseY || 200) + Math.sin(e.t * 1.7) * 25;
      e.vx = lerp(e.vx, clamp(tx - e.x, -220, 220), dt * 1.5); e.vy = lerp(e.vy, ty - e.y, dt * 2);
      e.face = dx > 0 ? 1 : -1;
      if (onScreen && e.cd <= 0) {
        e.cd = 2.2; e.burst = 4;
      }
      if (e.burst > 0 && (e.bt = (e.bt || 0) - dt) <= 0) { e.burst--; e.bt = 0.12; const ox = e.x + e.face * 90, oy = e.y - 20; eShot(ox, oy, aimAt(e, ox, oy), 500); Audio2.play('enemyShot'); }
      if (onScreen && Math.random() < dt * 0.35) W.eb.push({ kind: 'bomb', x: e.x, y: e.y, vx: e.vx * 0.5, vy: 50, r: 12, life: 4, grav: 0.6, rot: 0 });
      break;
    }
    default: bossUpdate(e, dt, dx, adx);
  }
  if (!e.fly) moveBody(e, dt); else { e.x += e.vx * dt; e.y += e.vy * dt; }
  // heavy machines can't be walked through: shove the player out and hurt on contact
  if (e.d.solid && !e.dead) {
    const q = p.vehicle || p;
    if (p.dead <= 0 && Math.abs(q.x - e.x) < (e.w + q.w) / 2 && q.y > e.y - e.h + 30 && q.y - q.h < e.y) {
      const side = q.x < e.x ? -1 : 1;
      q.x = e.x + side * ((e.w + q.w) / 2 + 1);
      if (q.vx * side < 0) q.vx = 0;
      if (Math.abs(e.vx) > 20 || e.state === 'stomp') hurtPlayer(p, 1);
    }
  }
  if (e.y > 950 && !e.d.boss) e.remove = true;
}

// ---------- bosses ----------
function bossUpdate(e, dt, dx, adx) {
  const p = W.player, A0 = W.lvl.arenaStart, A1 = W.lvl.arenaEnd, cx = W.cam.x, rage = e.hp < e.maxhp * 0.5;
  const sp = rage ? 1.35 : 1;
  if (e.state === 'intro') { e.st += 0; if (e.introT === undefined) e.introT = 2.2; e.introT -= dt; if (e.type !== 'gunship' && e.type !== 'general') e.vx = -150; if (e.introT <= 0) { e.state = 'pick'; } return; }
  switch (e.type) {
    case 'tank': {
      e.face = -1;
      if (e.state === 'pick') { e.state = pick(['move', 'cannon', 'salvo', rage ? 'salvo' : 'cannon']); e.st = 0; e.n = 0; e.goal = cx + View.w * rnd(0.55, 0.82); }
      if (e.state === 'move') { e.vx = Math.sign(e.goal - e.x) * 170 * sp; if (Math.abs(e.goal - e.x) < 20 || e.st > 2.5) { e.vx = 0; e.state = 'pick'; } }
      if (e.state === 'cannon') {
        e.vx = 0;
        if (e.st > 0.5 + e.n * 0.55 / sp && e.n < 3) { e.n++; const ox = e.x - 170, oy = e.y - 85; eShot(ox, oy, Math.PI, 540 * sp, 'shell'); Audio2.play('rocket'); W.shake = 5; sparkBurst(ox, oy, Math.PI, 6, '#ffcf70'); }
        if (e.st > 2.6) e.state = 'pick';
      }
      if (e.state === 'salvo') {
        e.vx = 0;
        const N = rage ? 8 : 6;
        if (e.st > 0.4 + e.n * 0.16 && e.n < N) {
          e.n++; Audio2.play('rocket');
          const tx = p.x + rnd(-260, 260);
          W.eb.push({ kind: 'mortar', x: e.x + 40, y: e.y - 260, vx: 0, vy: -900, r: 12, life: 5, tx, phase: 0 });
          W.fx.push({ k: 'marker', x: tx, y: surfaceBelow(tx, 0), t: 1.6 });
        }
        if (e.st > 3.6) e.state = 'pick';
      }
      if (rage && !e.summoned) { e.summoned = true; spawnEnemy('saber', cx + View.w + 40, GY); spawnEnemy('gunner', cx + View.w + 120, GY); }
      break;
    }
    case 'gunship': {
      e.face = dx > 0 ? 1 : -1;
      if (e.state === 'pick') { e.state = pick(['strafe', 'bombrun', 'strafe']); e.st = 0; e.n = 0; e.dir = e.x > cx + View.w / 2 ? -1 : 1; }
      const ty = 250 + Math.sin(e.t * 1.4) * 30;
      e.vy = lerp(e.vy, (ty - e.y) * 2, dt * 3);
      if (e.state === 'strafe') {
        const tx = clamp(p.x + Math.sin(e.t) * 260, cx + 200, cx + View.w - 200);
        e.vx = lerp(e.vx, clamp(tx - e.x, -260, 260) * sp, dt * 2);
        if (e.st > 0.6 && (e.bt = (e.bt || 0) - dt) <= 0) {
          e.bt = rage ? 0.09 : 0.13; const ox = e.x + e.face * 150, oy = e.y + 10;
          eShot(ox, oy, aimAt(e, ox, oy) + rnd(-0.1, 0.1), 540); Audio2.play('enemyShot');
        }
        if (e.st > 3.2) { e.state = 'pause'; e.st = 0; }
      }
      if (e.state === 'pause') { e.vx = lerp(e.vx, 0, dt * 2); if (e.st > 1.0) e.state = 'pick'; }
      if (e.state === 'bombrun') {
        e.vx = lerp(e.vx, e.dir * 380 * sp, dt * 2);
        if ((e.bt = (e.bt || 0) - dt) <= 0) { e.bt = 0.32; W.eb.push({ kind: 'bomb', x: e.x, y: e.y + 40, vx: e.vx * 0.3, vy: 80, r: 13, life: 4, grav: 0.7, rot: 0 }); }
        if ((e.dir > 0 && e.x > cx + View.w - 150) || (e.dir < 0 && e.x < cx + 150)) { e.state = 'pause'; e.st = 0; }
      }
      e.x = clamp(e.x, cx + 120, cx + View.w - 120);
      if (!e.paras1 && e.hp < e.maxhp * 0.66) { e.paras1 = true; for (let i = 0; i < 3; i++) spawnEnemy('para', cx + 300 + i * 350, -150 - i * 60); }
      if (!e.paras2 && e.hp < e.maxhp * 0.33) { e.paras2 = true; for (let i = 0; i < 2; i++) spawnEnemy('jetpack', cx + View.w + 80, 200 + i * 80); }
      break;
    }
    case 'warlord': {
      if (e.state === 'pick') { e.state = pick(['walk', 'gatling', 'stomp', rage ? 'stomp' : 'walk']); e.st = 0; e.n = 0; e.face = dx > 0 ? 1 : -1; }
      if (e.state === 'walk') { e.vx = e.face * 110 * sp; if (e.st > 1.6 || adx < 120) { e.vx = 0; e.state = 'pick'; } }
      if (e.state === 'gatling') {
        e.vx = 0;
        if (e.st > 0.5 && (e.bt = (e.bt || 0) - dt) <= 0 && e.n < 18) {
          e.n++; e.bt = 0.075; const ox = e.x + e.face * 150, oy = e.y - 250;
          const base = e.face > 0 ? 0 : Math.PI; const a = base + e.face * (0.1 + Math.sin(e.n * 0.35) * 0.32);
          eShot(ox, oy, a, 560); Audio2.play('enemyShot'); sparkBurst(ox, oy, a, 2, '#ffd27a');
        }
        if (e.st > 2.4) e.state = 'pick';
      }
      if (e.state === 'stomp') {
        if (e.n === 0 && e.onGround && e.st > 0.3) { e.n = 1; e.vy = -1150; e.vx = clamp(dx * 0.9, -420, 420); Audio2.play('mech'); }
        if (e.n === 1 && e.onGround && e.st > 0.5) {
          e.n = 2; e.vx = 0; W.shake = 18; Audio2.play('bigExplosion'); dust(e.x, e.y, 25);
          for (const s of [-1, 1]) W.eb.push({ kind: 'shock', x: e.x + s * 90, y: e.y - 22, vx: s * 520 * sp, vy: 0, r: 26, life: 2.2, fly: true });
        }
        if (e.n === 2 && e.st > 1.6) e.state = 'pick';
      }
      if (rage && !e.summoned) { e.summoned = true; spawnEnemy('robot', cx + View.w + 60, GY); }
      if (e.onGround && overlap(box(e), box(p))) hurtPlayer(p, 1);
      break;
    }
    case 'general': {
      e.face = -1; e.vx = 0;
      if (e.state === 'pick') { e.state = pick(['grenades', 'spray', rage ? 'spray' : 'grenades', 'summon']); e.st = 0; e.n = 0; if (e.state === 'summon' && W.enemies.length > 6) e.state = 'spray'; }
      if (e.state === 'grenades') {
        if (e.st > 0.5 + e.n * 0.35 / sp && e.n < (rage ? 5 : 3)) {
          e.n++; Audio2.play('grenade');
          const tx = p.x + rnd(-180, 180), tt = 1.2, vx = (tx - (e.x - 120)) / tt;
          W.eb.push({ kind: 'grenade', big: true, x: e.x - 120, y: e.y - 330, vx, vy: -GRAV * 0.5 * tt * 0.9 + (GY - (e.y - 330)) / tt * 0.5, r: 16, life: 4, grav: 0.9, rot: 0 });
        }
        if (e.st > 2.8) e.state = 'pick';
      }
      if (e.state === 'spray') {
        if (e.st > 0.6 && e.n < (rage ? 3 : 2) && e.st > 0.6 + e.n * 0.7) {
          e.n++; const ox = e.x - 150, oy = e.y - 260; const a0 = aimAt(e, ox, oy);
          for (let i = -3; i <= 3; i++) eShot(ox, oy, a0 + i * 0.12, 430 * sp);
          Audio2.play('rocket'); sparkBurst(ox, oy, a0, 8, '#ffcf70');
        }
        if (e.st > 2.6) e.state = 'pick';
      }
      if (e.state === 'summon') {
        if (e.n === 0 && e.st > 0.5) { e.n = 1; popup(e.x - 100, e.y - 450, 'GUARDS! SEIZE THEM!', '#ff7a5c'); spawnEnemy(pick(['saber', 'dog', 'shield']), cx + View.w - 240, GY); spawnEnemy('dog', cx + View.w - 160, GY); if (rage) spawnEnemy('jetpack', cx + View.w + 60, 220); }
        if (e.st > 1.5) e.state = 'pick';
      }
      break;
    }
  }
}
function startBoss() {
  const L = W.lvl, type = L.def.boss, cx = L.arenaEnd - View.w;
  W.bossState = 'fight'; W.lockX = cx;
  let e;
  if (type === 'gunship') { e = spawnEnemy('gunship', cx + View.w + 250, 250); e.vx = -300; }
  else if (type === 'general') { e = spawnEnemy('general', cx + View.w - 390, GY - 100); e.fly = true; }
  else e = spawnEnemy(type, cx + View.w + 200, GY);
  e.state = 'intro'; e.face = -1; W.boss = e;
  W.banner = 'WARNING!'; W.bannerSub = EDEF[type].title; W.bannerT = 2.6;
  Audio2.play('warning'); Audio2.music('boss');
}

// ---------- damage ----------
function damageEnemy(e, dmg, b) {
  if (e.dead || e.remove) return;
  if (e.state === 'intro' && e.d.boss) return;
  // shield trooper blocks frontal small-arms fire
  if (e.type === 'shield' && b && !b.splashHit && b.kind !== 'plasma' && e.state !== 'atk' && Math.sign(b.vx) === -e.face) {
    Audio2.play('clang'); sparkBurst(b.x, b.y, Math.atan2(-b.vy, -b.vx), 4, '#fff'); return 'blocked';
  }
  e.hp -= dmg; e.flash = 0.07; Audio2.play('hit');
  if (e.hp <= 0) killEnemy(e);
}
function killEnemy(e) {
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
  e.dead = 0.001; e.vy = -520; e.vx = (W.player.x < e.x ? 1 : -1) * rnd(150, 260); e.spin = (e.vx > 0 ? 1 : -1) * rnd(5, 9);
  Audio2.play(e.type === 'dog' ? 'bark' : 'hit');
  for (let i = 0; i < 6; i++) W.parts.push({ k: 'star', x: e.x, y: e.y - e.h * 0.6, vx: rnd(-200, 200), vy: rnd(-350, -80), life: 0.6, max: 0.6, s: rnd(4, 8) });
  if (Math.random() < 0.12) dropPickup(e.x, e.y - 40, pick(['H', 'S', 'R', 'G', 'hp']));
}
function bossDefeated(e) {
  W.bossState = 'dead'; W.clearT = 4.2; W.shake = 25;
  for (let i = 0; i < 9; i++) W.fx.push({ k: 'delayExp', x: e.x + rnd(-e.w / 2, e.w / 2), y: e.y - rnd(0, e.h), t: i * 0.25 });
  for (const o of W.enemies) if (o !== e && !o.dead) { o.hp = 0; killEnemy(o); }
  W.eb.length = 0;
  Audio2.music(null);
}
function explode(x, y, r, dmg, friendly, visualOnly) {
  W.fx.push({ k: 'exp', x, y, s: r * 2.2, t: 0 });
  Audio2.play(r > 100 ? 'bigExplosion' : 'explosion');
  W.shake = Math.max(W.shake, r / 10);
  for (let i = 0; i < 8; i++) W.parts.push({ k: 'smoke', x: x + rnd(-r / 3, r / 3), y: y + rnd(-r / 3, r / 3), vx: rnd(-60, 60), vy: rnd(-120, -30), life: rnd(0.8, 1.4), max: 1.4, s: rnd(r * 0.2, r * 0.4) });
  for (let i = 0; i < 6; i++) W.parts.push({ k: 'debris', x, y, vx: rnd(-350, 350), vy: rnd(-550, -150), life: 1, max: 1, s: rnd(3, 7), rot: 0, c: pick(['#3a2c20', '#6e5236', '#2a2420']) });
  if (visualOnly) return;
  if (friendly) {
    for (const e of W.enemies) if (!e.dead && Math.hypot(e.x - x, (e.y - e.h / 2) - y) < r + Math.max(e.w, e.h) / 2) damageEnemy(e, dmg, { splashHit: true });
    for (const s of W.lvl.solids) if (s.crate && Math.hypot(s.x + s.w / 2 - x, s.y + s.h / 2 - y) < r + 50) hitCrate(s, dmg);
  } else {
    const p = W.player;
    if (p.dead <= 0 && Math.hypot(p.x - x, (p.y - 60) - y) < r + 40) hurtPlayer(p, 1);
  }
}
function hitCrate(s, dmg) {
  s.hp -= dmg; s.flash = 0.06;
  if (s.hp <= 0 && !s.gone) {
    s.gone = true; W.lvl.solids.splice(W.lvl.solids.indexOf(s), 1);
    for (let i = 0; i < 10; i++) W.parts.push({ k: 'debris', x: s.x + 50, y: s.y + 24, vx: rnd(-300, 300), vy: rnd(-500, -150), life: 1.2, max: 1.2, s: rnd(5, 10), rot: rnd(0, 6), c: pick(['#a87a45', '#7a5229', '#c79a5a']) });
    Audio2.play('explosion'); W.score += 50;
    dropPickup(s.x + 50, s.y + 10, pick(['H', 'S', 'R', 'G', 'hp', 'H', 'G']));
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

// ---------- particles helpers ----------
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
        if (best) { const want = Math.atan2(best.y - best.h / 2 - b.y, best.x - b.x); let cur = Math.atan2(b.vy, b.vx); let df = Math.atan2(Math.sin(want - cur), Math.cos(want - cur)); cur += clamp(df, -4 * dt, 4 * dt); b.vx = Math.cos(cur) * ns; b.vy = Math.sin(cur) * ns; }
        else { b.vx *= ns / sp; b.vy *= ns / sp; }
      } else { b.vx *= ns / sp; b.vy *= ns / sp; }
      if (Math.random() < 0.8) W.parts.push({ k: 'smoke', x: b.x, y: b.y, vx: rnd(-20, 20), vy: rnd(-30, 0), life: 0.5, max: 0.5, s: rnd(5, 9) });
    }
    if (b.kind === 'grenade' || b.kind === 'shell') { b.vy += GRAV * dt * (b.grav || 0.9); b.rot = (b.rot || 0) + dt * 12; }
    b.x += b.vx * dt; b.y += b.vy * dt;
    // terrain
    if (b.kind === 'grenade') {
      const s = surfaceBelow(b.x, b.y - 20);
      if (b.y >= s) { if (b.bounces < 1) { b.y = s; b.vy *= -0.4; b.vx *= 0.6; b.bounces++; } else b.life = 0; }
    } else {
      for (const s of W.lvl.solids) if (b.x > s.x && b.x < s.x + s.w && b.y > s.y && b.y < s.y + s.h) {
        if (s.crate) hitCrate(s, b.dmg);
        b.life = 0; sparkBurst(b.x, b.y, Math.atan2(-b.vy, -b.vx), 3, '#ffd9a0'); break;
      }
    }
    // enemies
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
    if (b.kind === 'rocket') { if (Math.random() < 0.7) W.parts.push({ k: 'smoke', x: b.x, y: b.y, vx: 0, vy: -20, life: 0.4, max: 0.4, s: 6 }); }
    if (b.kind === 'mortar') {
      if (b.phase === 0 && b.y < -80) { b.phase = 1; b.x = b.tx; b.vy = 700; b.y = -60; }
      W.parts.push({ k: 'smoke', x: b.x, y: b.y, vx: 0, vy: 0, life: 0.35, max: 0.35, s: 7 });
    }
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.kind === 'shock') { if (Math.random() < 0.6) dust(b.x, b.y + 20, 1); }
    // terrain hits
    const s = surfaceBelow(b.x, b.y - 30);
    if (b.kind !== 'shock' && b.y >= s && (b.kind !== 'mortar' || b.phase === 1)) {
      if (b.kind === 'grenade' && !b.bounced) { b.bounced = true; b.y = s; b.vy *= -0.35; b.vx *= 0.5; }
      else b.life = 0;
    }
    // player hit
    const pb = box(p.vehicle || p);
    if (p.dead <= 0 && b.x > pb.x - b.r && b.x < pb.x + pb.w + b.r && b.y > pb.y - b.r && b.y < pb.y + pb.h + b.r) {
      if (b.kind === 'grenade' || b.kind === 'bomb' || b.kind === 'mortar') b.life = 0;
      else { hurtPlayer(p, 1); if (b.kind !== 'shock') b.life = 0; }
    }
    if (b.life <= 0 && ['grenade', 'bomb', 'mortar', 'shell', 'rocket'].includes(b.kind)) explode(b.x, b.y, b.big ? 95 : 70, 1, false);
    if (b.x < W.cam.x - 300 || b.x > W.cam.x + View.w + 300 || b.y > 950) b.life = 0;
  }
  W.eb = W.eb.filter(b => b.life > 0);
  // player shots can destroy enemy rockets / grenades
  for (const b of W.eb) if (b.kind === 'rocket' || b.kind === 'grenade' || b.kind === 'bomb') for (const q of W.pb) if (q.life > 0 && q.kind !== 'grenade' && Math.hypot(q.x - b.x, q.y - b.y) < b.r + q.r + 4) { b.life = 0; q.life = 0; explode(b.x, b.y, 50, 0, true, true); W.score += 30; }
  W.eb = W.eb.filter(b => b.life > 0);
}

// ---------- world update ----------
function worldUpdate(dt) {
  W.t += dt;
  const p = W.player, L = W.lvl;
  // camera: forward-only, smooth with lookahead; locked during boss
  let target = (p.vehicle ? p.vehicle.x : p.x) - View.w * 0.36 + p.face * 70;
  target = clamp(target, 0, L.length - View.w);
  if (W.bossState !== 'none') target = W.lockX;
  if (target > W.cam.x) W.cam.x = lerp(W.cam.x, target, Math.min(1, dt * 4.5));
  if (W.bossState === 'none' && p.x > L.arenaStart + 120 && p.dead <= 0) startBoss();
  // spawns
  while (W.spawnIdx < L.spawns.length && L.spawns[W.spawnIdx].x < W.cam.x + View.w + 120) {
    const s = L.spawns[W.spawnIdx++];
    let y = s.y !== undefined ? s.y : surfaceBelow(s.x, 300);
    if (s.type === 'heli') { const e = spawnEnemy('heli', s.x + 200, s.y || 200); e.baseY = s.y || 200; continue; }
    if (y > 900) y = GY;
    spawnEnemy(s.type, s.x, y, s);
  }
  while (W.trigIdx < L.triggers.length && L.triggers[W.trigIdx].x < W.cam.x + View.w * 0.55) {
    const t = L.triggers[W.trigIdx++];
    for (const [type, off] of t.list) {
      if (type === 'para') spawnEnemy('para', W.cam.x + off, -120 - rnd(0, 120));
      else spawnEnemy(type, W.cam.x + View.w + 80 + off * 0.2, rnd(180, 300));
    }
  }
  // checkpoints (for Continue)
  for (const c of L.checkpoints) if (p.x > c && c > W.checkpoint) W.checkpoint = c;
  playerUpdate(p, dt);
  for (const v of W.vehicles) if (!v.driver) { v.vx = 0; moveBody(v, dt); v.anim += dt * 0.3; v.flash -= dt; }
  for (const e of W.enemies) enemyUpdate(e, dt);
  W.enemies = W.enemies.filter(e => !e.remove && !(e.dead > 2.5) && e.x > W.cam.x - 600);
  updatePlayerShots(dt);
  updateEnemyShots(dt);
  // pickups
  for (const k of W.pickups) {
    k.t += dt;
    if (!k.onGround) { k.vy += GRAV * dt * 0.7; k.y += k.vy * dt; const s = surfaceBelow(k.x, k.y - 20); if (k.y >= s) { k.y = s; k.onGround = true; } }
    if (p.dead <= 0 && Math.abs(k.x - p.x) < 60 && Math.abs(k.y - p.y) < 100) { k.got = true; applyPickup(p, k.type); }
  }
  W.pickups = W.pickups.filter(k => !k.got && k.t < 14 && k.y < 950);
  // particles
  for (const q of W.parts) {
    q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt;
    if (q.k === 'debris' || q.k === 'star') { q.vy += GRAV * 0.6 * dt; q.rot = (q.rot || 0) + dt * 8; }
    if (q.k === 'smoke') { q.vx *= 0.98; q.s += dt * 10; }
  }
  if (W.parts.length > 420) W.parts.splice(0, W.parts.length - 420);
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
  W.shake = Math.max(0, W.shake - dt * 30);
  W.bannerT -= dt;
  if (W.bossState === 'dead') { W.clearT -= dt; if (W.clearT <= 0 && !W.cleared) { W.cleared = true; Game.stageClear(); } }
}
