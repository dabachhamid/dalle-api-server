'use strict';
// ---------- enemy / vehicle animation (poses for the cut-out rigs) ----------
// Each enemy owns a PartRig. poseEnemy() turns the AI state (e.state, e.st timers, velocity) into joint
// rotations; drawRigActor() draws it. All motion here is articulated: legs step with IK so feet don't slide,
// weapon arms wind up and strike, wheels spin with distance travelled, turrets/pods aim at the player.

const RIG_ORDER = {
  saber: ['thighL', 'shinL', 'thighR', 'shinR', 'torso', 'arm'],
  gunner: ['thighL', 'shinL', 'thighR', 'shinR', 'torso', 'arm'],
  bazooka: ['thighL', 'shinL', 'thighR', 'shinR', 'arm', 'torso'],
  shield: ['thighL', 'shinL', 'thighR', 'shinR', 'torso', 'arm'],
  grenadier: ['thighL', 'shinL', 'thighR', 'shinR', 'torso', 'arm'],
  dog: ['legB', 'legF', 'torso', 'head'],
  para: ['canopy', 'torso'],
  jetpack: ['legs', 'torso'],
  mech: [['legUB', null, true], ['legDB', null, true], 'legU', 'legD', 'torso', 'gun'],
  heli: ['torso', 'fan', 'gun'],
  general: ['torso', 'arm', 'head'],
  jeep: ['torso', 'wheelB', 'wheelF', 'turret'],
  tank: ['pod', 'torso'],
};
const RIG_OF = { player_mech: 'mech', robot: 'mech', warlord: 'mech', saber: 'saber', gunner: 'gunner', bazooka: 'bazooka', shield: 'shield', grenadier: 'grenadier', dog: 'dog', para: 'para', jetpack: 'jetpack', jeep: 'jeep', tank: 'tank', heli: 'heli', gunship: 'heli', general: 'general' };

function ensureRig(e) {
  if (e.rig !== undefined) return e.rig;
  const r = RIG_OF[e.type];
  e.rig = r ? new PartRig(r, e.d.h) : null;
  if (e.rig) e.rigKey = r;
  return e.rig;
}
const easeOut = t => 1 - (1 - t) * (1 - t);
const tri = t => 1 - Math.abs(((t % 1) + 1) % 1 * 2 - 1);

function standLegs(r) { r.legIK('thighL', 'shinL', 0, -r.dy); r.legIK('thighR', 'shinR', 0, -r.dy); }
// shared walk cycle for two-legged rigs (IK keeps the planted foot fixed)
function walkLegs(r, phase, stride, lift) {
  const leg = ph => ph < 0.5 ? [stride * (0.5 - ph * 2), 0] : [stride * (-0.5 + (ph - 0.5) * 2), -Math.sin((ph - 0.5) * 2 * Math.PI) * lift];
  const a = leg(phase), b = leg((phase + 0.5) % 1);
  r.legIK('thighL', 'shinL', a[0], a[1] - r.dy);
  r.legIK('thighR', 'shinR', b[0], b[1] - r.dy);
}

function poseEnemy(e, dt) {
  const r = ensureRig(e); if (!r) return;
  for (const k in r.rot) r.rot[k] = 0;
  r.rootRot = 0; r.dx = 0; r.dy = 0; r.sx = 1; r.sy = 1;
  const st = e.state, T = e.st, moving = Math.abs(e.vx) > 12 && (e.onGround || e.fly), A = e.anim;
  const forwardTravel = (e.travel ?? e.vx * dt) * rigFace(e) / r.k;
  const soldier = r.P.thighL && r.P.thighR;
  const stride = { saber: 78, gunner: 60, bazooka: 65, shield: 52 }[e.type];
  const distance = soldier ? stride * 2 : e.stride || 90;
  e.phase = (((e.phase || 0) + (moving ? forwardTravel / distance : 0)) % 1 + 1) % 1;
  const breathe = Math.sin(A * 3);
  switch (e.type) {
    case 'saber': case 'gunner': case 'bazooka': case 'shield': {
      const walking = moving && st !== 'windup';
      const targetCrouch = st === 'windup' || st === 'attack'
        ? (e.type === 'bazooka' ? 28 : e.type === 'gunner' ? 14 : 8)
        : st === 'dodge' ? 22 : 0;
      const blend = 1 - Math.exp(-dt * 18);
      e.crouchPose = lerp(e.crouchPose || 0, targetCrouch, blend);
      r.dy = e.crouchPose;
      e.walkBlend = lerp(e.walkBlend || 0, walking ? 1 : 0, blend);
      walkLegs(r, e.phase, stride * e.walkBlend, 22 * e.walkBlend);
      const reactions = { saber: 0.12, shield: 0.05, gunner: 0.07, bazooka: 0.04 };
      r.rot.torso = -reactions[e.type] * e.walkBlend + breathe * 0.018;
      if (e.type === 'saber') {
        // sword arm points back in the bind pose: + rotation raises it over the head, - sweeps it forward
        let a = 0.1 * Math.sin(A * 6);
        if (st === 'alert') a = 0.35;
        if (st === 'windup') { const k = easeOut(clamp(T / e.windT, 0, 1)); a = 0.9 * k; r.rot.torso = -0.1 * k; }
        if (st === 'attack') { const k = clamp(T / 0.16, 0, 1); a = 0.9 - 3.1 * easeOut(k); r.rot.torso = 0.2 * k; r.dx = 14 * k; }
        if (st === 'recover') { a = -2.2 + 2.2 * easeOut(clamp(T / 0.45, 0, 1)); r.rot.torso = 0.2 * (1 - clamp(T / 0.45, 0, 1)); }
        r.rot.arm = a;
      }
      if (e.type === 'gunner' || e.type === 'bazooka') {
        // weapon arm: lowered while walking, raised to aim on wind-up, kicks back on every shot
        const aimK = st === 'windup' ? easeOut(clamp(T / e.windT, 0, 1)) : st === 'attack' ? 1 : st === 'recover' ? 1 - clamp(T / 0.4, 0, 1) : 0;
        r.rot.arm = (0.22 * e.walkBlend + 0.05 * Math.sin(A * 2)) * (1 - aimK) + (e.perch ? -0.15 : 0) * aimK;
        if (st === 'attack') {
          const kick = e.type === 'gunner' ? Math.max(0, Math.sin(T * 40)) : 1 - clamp(T / 0.3, 0, 1);
          r.rot.arm -= (e.type === 'gunner' ? 0.08 : 0.22) * kick; r.dx = -(e.type === 'gunner' ? 5 : 16) * kick; r.rot.torso = -0.04 * kick;
        }
      }
      if (e.type === 'shield') {
        r.rot.arm = 0.03 * Math.sin(A * 2);
        if (st === 'windup') { const k = clamp(T / e.windT, 0, 1); r.rot.torso = -0.12 * k; r.dx = -8 * k; r.rot.arm = 0.12 * k; }
        if (st === 'attack') { r.rot.torso = 0.16; r.dx = 10; r.rot.arm = -0.18; }
        if (st === 'recover' && e.blocks === 0) r.rot.arm = 0.35 * (1 - clamp(T / 1.1, 0, 1)); // guard knocked open
      }
      if (st === 'alert') r.rot.torso -= Math.sin(clamp(T / 0.32, 0, 1) * Math.PI) * 0.13;
      break;
    }
    case 'grenadier': {
      // throwing arm is raised in the painting: wind-up pulls it back, the throw whips it over the top
      let arm = 0.05 * Math.sin(A * 3); r.dy = breathe * 2;
      standLegs(r);
      if (st === 'windup') { const k = easeOut(clamp(T / e.windT, 0, 1)); arm = -0.9 * k; r.rot.torso = -0.1 * k; }
      if (st === 'attack') { const k = clamp(T / 0.18, 0, 1); arm = -0.9 + 2.4 * easeOut(k); r.rot.torso = 0.12 * k; }
      if (st === 'recover') arm = 1.5 * (1 - easeOut(clamp(T / 0.45, 0, 1)));
      r.rot.arm = arm;
      break;
    }
    case 'dog': {
      if (moving && e.onGround) {
        const ph = e.phase * 2 * Math.PI; e.stride = 90;
        r.rot.legF = Math.sin(ph) * 0.75; r.rot.legB = -Math.sin(ph + 0.9) * 0.75;
        r.rootRot = Math.sin(ph) * 0.06; r.dy = -Math.abs(Math.cos(ph)) * 10; r.rot.head = Math.sin(ph) * 0.08;
      } else if (!e.onGround) { r.rot.legF = -0.9; r.rot.legB = 0.9; r.rootRot = e.vy < 0 ? -0.18 : 0.15; r.rot.head = -0.1; }
      else {
        r.sy = 1 + breathe * 0.02;
        if (st === 'idle') { r.rot.head = 0.18 + 0.12 * Math.sin(A * 2.2); }          // sniffing
        if (st === 'alert') { r.rot.head = -0.25 + 0.12 * Math.sin(T * 30); }        // barking
        if (st === 'windup') { const k = clamp(T / e.windT, 0, 1); r.sy = 1 - 0.12 * k; r.rot.legF = -0.3 * k; r.rot.legB = 0.35 * k; r.rot.head = -0.1; }
      }
      break;
    }
    case 'para': {
      const sw = Math.sin(e.t * 1.6); r.rot.canopy = sw * 0.08; r.rot.torso = -sw * 0.22 + Math.sin(e.t * 3.1) * 0.05;
      break;
    }
    case 'jetpack': {
      r.rootRot = clamp(e.vx / 1400, -0.3, 0.3) * e.face; r.rot.legs = Math.sin(A * 4) * 0.2 - clamp(e.vx * e.face / 900, -0.4, 0.4); r.dy = Math.sin(A * 5) * 3;
      if (st === 'windup') r.rootRot -= 0.08;
      break;
    }
    case 'robot': case 'warlord': case 'player_mech': {
      e.stride = 260;
      const walking = moving || st === 'walk';
      const ph = e.phase * 2 * Math.PI;
      const legA = walking ? Math.sin(ph) * 0.45 : 0, knA = walking ? Math.max(0, Math.sin(ph + 1.2)) * 0.7 : 0;
      r.rot.legU = legA; r.rot.legD = knA;
      r.rot.legUB = walking ? -Math.sin(ph) * 0.45 : 0; r.rot.legDB = walking ? Math.max(0, Math.sin(ph + 1.2 + Math.PI)) * 0.7 : 0;
      r.dy = walking ? -Math.abs(Math.cos(ph)) * 10 : breathe * 2;
      if (st === 'stomp' && !e.onGround) { r.rot.legU = -0.5; r.rot.legD = 0.9; r.rot.legUB = 0.4; r.rot.legDB = 0.9; }
      // gatling tracks the player
      const p = W && W.player; let ga = 0;
      if (p) { const gp = r.point('torso', r.J.gp[0], r.J.gp[1], e.x, e.y, e.face); ga = Math.atan2(p.y - 70 - gp[1], (p.x - gp[0]) * e.face); if (e.type === 'player_mech') ga = 0; }
      ga = clamp(ga, -0.6, 0.5) - Math.atan2(r.J.gm[1] - r.J.gp[1], r.J.gm[0] - r.J.gp[0]);
      if (st === 'windup' || st === 'gatling' || st === 'atk') ga += Math.sin(A * 60) * 0.01;
      e.gunAng = lerp(e.gunAng || 0, ga, Math.min(1, dt * 6));
      r.rot.gun = e.gunAng;
      break;
    }
    case 'jeep': {
      e.wheel = ((e.wheel || 0) + forwardTravel / 38) % TAU;
      r.rot.wheelB = e.wheel; r.rot.wheelF = e.wheel;
      const bump = Math.abs(e.vx) > 20 ? Math.sin(A * 23) * 2 + Math.sin(A * 37) * 1.5 : 0;
      r.dy = bump; r.rootRot = (e.accel || 0) * -0.03 + (Math.abs(e.vx) > 20 ? Math.sin(A * 11) * 0.01 : 0);
      const p = W && W.player; let ta = 0;
      if (p) { const tp = r.point('torso', r.J.tp[0], r.J.tp[1], e.x, e.y, e.face); ta = Math.atan2(p.y - 70 - tp[1], (p.x - tp[0]) * e.face); }
      e.turAng = lerp(e.turAng || 0, clamp(ta, -0.5, 0.35) - Math.atan2(r.J.tm[1] - r.J.tp[1], r.J.tm[0] - r.J.tp[0]), Math.min(1, dt * 5));
      r.rot.turret = e.turAng + (st === 'attack' ? -0.06 * Math.max(0, 1 - T * 6) : 0);
      break;
    }
    case 'tank': {
      let pod = 0;
      if (st === 'salvo') pod = -0.42 * easeOut(clamp(T / 0.35, 0, 1));
      if (st === 'cannon') pod = 0.06;
      e.podAng = lerp(e.podAng || 0, pod, Math.min(1, dt * 8));
      r.rot.pod = e.podAng - (e.kick || 0) * 0.08;
      r.dy = Math.abs(e.vx) > 10 ? Math.sin(A * 40) * 1.5 : 0; r.dx = -(e.kick || 0) * 10;
      e.kick = Math.max(0, (e.kick || 0) - dt * 4);
      e.tread = (e.tread || 0) + e.vx * dt;
      break;
    }
    case 'heli': case 'gunship': {
      // hull pitches with speed and bobs, the tail fan spins, the chin gatling tracks the player
      r.rootRot = clamp(e.vx * rigFace(e) / 1300, -0.22, 0.22); r.dy = Math.sin(A * 3) * 5; // nose dips when flying forward
      r.rot.fan = (A * 30) % TAU;
      const p = W && W.player; let ga = 0;
      if (p) { const gp = r.point('torso', r.J.gp[0], r.J.gp[1], e.x, e.y, rigFace(e)); ga = Math.atan2(p.y - 70 - gp[1], Math.abs(p.x - gp[0]) + 1); }
      e.gunAng = lerp(e.gunAng || 0, clamp(ga, -0.2, 1.2) - r.rootRot - Math.atan2(r.J.gm[1] - r.J.gp[1], r.J.gm[0] - r.J.gp[0]), Math.min(1, dt * 6));
      r.rot.gun = e.gunAng + (st === 'attack' || st === 'strafe' ? Math.sin(A * 60) * 0.02 : 0);
      break;
    }
    case 'general': {
      // cannon arm aims at the player and recoils on each volley; head turns and shouts
      const p = W && W.player; let ga = 0;
      if (p) { const sp = r.point('torso', r.J.sh[0], r.J.sh[1], e.x, e.y, rigFace(e)); ga = Math.atan2(p.y - 80 - sp[1], Math.abs(p.x - sp[0]) + 1); }
      e.gunAng = lerp(e.gunAng || 0, clamp(ga, -0.35, 0.6) - Math.atan2(r.J.muz[1] - r.J.sh[1], r.J.muz[0] - r.J.sh[0]), Math.min(1, dt * 4));
      const kick = st === 'spray' ? Math.max(0, Math.sin(T * 9)) : 0;
      r.rot.arm = e.gunAng - kick * 0.12; r.dx = -kick * 8;
      r.rot.head = (st === 'summon' ? -0.18 : 0.04 * Math.sin(A * 1.7)); r.rot.torso = breathe * 0.015;
      if (st === 'grenades') r.rot.torso += -0.05 * Math.sin(T * 6);
      break;
    }
  }
  // fake step cycle for single-image characters (no limbs): bounce, lean and squash
  if (!e.dead && !(e.d.boss) && !e.d.solid && ['para', 'jetpack'].includes(e.type)) {
    const ph = e.phase * Math.PI * 2, gal = e.type === 'dog', fl = e.fly;
    e.fk = lerp(e.fk || 0, moving ? 1 : 0, 1 - Math.exp(-dt * 14));
    const f = e.fk;
    if (fl) { r.dy += Math.sin(A * 5) * 4; r.rootRot += 0.05 * Math.sin(A * 3.1); }
    else {
      r.dy -= f * Math.abs(Math.sin(ph)) * (gal ? 9 : 7);
      r.rootRot += f * Math.sin(ph) * (gal ? 0.09 : 0.06) + (1 - f) * 0.012 * Math.sin(A * 3);
      r.sy = 1 + f * 0.035 * Math.cos(ph * 2); r.sx = 1 - f * 0.02 * Math.cos(ph * 2);
    }
    if (st === 'windup') { const k = easeOut(clamp(T / (e.windT || 0.5), 0, 1)); r.rootRot -= 0.16 * k; r.dx -= 8 * k; r.sy *= 1 - 0.05 * k; }
    if (st === 'attack') { const k = clamp(T / 0.2, 0, 1); r.rootRot += 0.2 * k; r.dx += 16 * Math.sin(k * Math.PI) + 6; }
  }
  // stagger and death are shared by everything
  if (e.hurtT > 0) { r.rootRot += -0.12 * Math.sin(clamp(e.hurtT / 0.18, 0, 1) * Math.PI); r.dx -= 6; }
  if (e.dead) {
    const k = easeOut(clamp(e.dead / 0.5, 0, 1));
    r.rootRot = e.type === 'para' || e.type === 'jetpack' ? (e.spin || 1) * e.dead * 4 : -1.45 * k;
    if (r.rot.arm !== undefined) r.rot.arm = 1.2 * k;
    if (r.rot.thighL !== undefined) { r.rot.thighL = -0.6 * k; r.rot.thighR = 0.5 * k; r.rot.shinL = 0.7 * k; }
    if (r.rot.head !== undefined) r.rot.head = -0.5 * k;
    r.dy = 0;
  }
  const previous = e.upperPose ||= {};
  for (const bone of ['torso', 'arm', 'head', 'canopy', 'legs', 'gun']) {
    if (r.rot[bone] === undefined) continue;
    previous[bone] = previous[bone] === undefined ? r.rot[bone]
      : previous[bone] + wrapA(r.rot[bone] - previous[bone]) * (1 - Math.exp(-dt * 25));
    r.rot[bone] = previous[bone];
  }
  r.solve();
}

function drawRigActor(e, base, camX, opt) {
  const r = e.rig, key = e.rigKey;
  let img = IMG['rig_e_' + key], white = IMG['rig_e_' + key + '_w'], dark = IMG['rig_e_' + key + '_d'];
  if (e.type === 'robot' || e.type === 'warlord') { img = IMG.rig_e_mech_red; dark = IMG.rig_e_mech_red_d; }
  if (e.type === 'player_mech') { img = IMG.rig_e_mech; dark = IMG.rig_e_mech_d; }
  const face = rigFace(e);
  let order = RIG_ORDER[key];
  const lift = e.dead && e.type !== 'para' && e.type !== 'jetpack' ? easeOut(clamp(e.dead / 0.5, 0, 1)) * e.w * 0.32 : 0;
  const red = e.type === 'robot' || e.type === 'warlord';
  const tint = opt && opt.rage ? IMG[(red ? 'rig_e_mech_red' : 'rig_e_' + key) + '_r'] : null;
  r.draw(ctx, base, img, e.x - camX, e.y - lift, face, order, { alpha: opt && opt.alpha, flash: opt && opt.flash ? (red || e.d.boss ? 0.16 : 0.35) : 0, white, dark, tint, tintA: 0.1 + 0.08 * Math.sin(W.t * 9) });
}
