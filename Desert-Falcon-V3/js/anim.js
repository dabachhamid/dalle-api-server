'use strict';
// ---------- enemy / vehicle animation (poses for the cut-out rigs) ----------
// Each enemy owns a PartRig. poseEnemy() turns the AI state (e.state, e.st timers, velocity) into joint
// rotations; drawRigActor() draws it. All motion here is articulated: legs step with IK so feet don't slide,
// weapon arms wind up and strike, wheels spin with distance travelled, turrets/pods aim at the player.

const RIG_ORDER = {
  saber: ['thighL', 'shinL', 'thighR', 'shinR', 'torso', 'arm'],
  gunner: ['thighL', 'shinL', 'thighR', 'shinR', 'torso'],
  bazooka: ['thighL', 'shinL', 'thighR', 'shinR', 'torso'],
  shield: ['thighL', 'shinL', 'thighR', 'shinR', 'torso'],
  grenadier: ['torso', 'arm'],
  dog: ['legB', 'legF', 'torso', 'head'],
  para: ['canopy', 'torso'],
  jetpack: ['legs', 'torso'],
  mech: [['legU', null, true], ['legD', null, true], 'legU', 'legD', 'torso', 'gun'],
  jeep: ['torso', 'wheelB', 'wheelF', 'turret'],
  tank: ['pod', 'torso'],
};
const RIG_OF = { player_mech: 'mech', robot: 'mech', warlord: 'mech', saber: 'saber', gunner: 'gunner', bazooka: 'bazooka', shield: 'shield', grenadier: 'grenadier', dog: 'dog', para: 'para', jetpack: 'jetpack', jeep: 'jeep', tank: 'tank' };

function ensureRig(e) {
  if (e.rig !== undefined) return e.rig;
  const r = RIG_OF[e.type];
  e.rig = r ? new PartRig(r, e.d.h) : null;
  if (e.rig) e.rigKey = r;
  return e.rig;
}
const easeOut = t => 1 - (1 - t) * (1 - t);
const tri = t => 1 - Math.abs(((t % 1) + 1) % 1 * 2 - 1);

// shared walk cycle for two-legged rigs (IK keeps the planted foot fixed)
function walkLegs(r, phase, stride, lift) {
  const leg = ph => ph < 0.5 ? [stride * (0.5 - ph * 2), 0] : [stride * (-0.5 + (ph - 0.5) * 2), -Math.sin((ph - 0.5) * 2 * Math.PI) * lift];
  const a = leg(phase), b = leg((phase + 0.5) % 1);
  r.legIK('thighL', 'shinL', a[0], a[1]); r.legIK('thighR', 'shinR', b[0], b[1]);
  return Math.abs(Math.cos(phase * 2 * Math.PI));
}
function standLegs(r, crouch) {
  r.legIK('thighL', 'shinL', -crouch * 0.3, -0); r.legIK('thighR', 'shinR', crouch * 0.3, 0);
}

function poseEnemy(e, dt) {
  const r = ensureRig(e); if (!r) return;
  for (const k in r.rot) r.rot[k] = 0;
  r.rootRot = 0; r.dx = 0; r.dy = 0; r.sx = 1; r.sy = 1;
  const st = e.state, T = e.st, moving = Math.abs(e.vx) > 12 && (e.onGround || e.fly), A = e.anim;
  const spd = Math.abs(e.vx) / r.k;
  e.phase = ((e.phase || 0) + (moving ? spd * dt / Math.max(40, (e.stride || 70)) : 0)) % 1;
  const breathe = Math.sin(A * 3);
  switch (e.type) {
    case 'saber': case 'gunner': case 'bazooka': case 'shield': {
      const stride = e.type === 'saber' ? 70 : e.type === 'shield' ? 55 : 60; e.stride = stride * 1.6;
      if (moving && st !== 'windup' && st !== 'attack') { const up = walkLegs(r, e.phase, stride, 26); r.dy = -up * 6; r.rot.torso = 0.06; }
      else {
        let cr = 0;
        if (st === 'windup') cr = e.type === 'bazooka' ? 40 : e.type === 'gunner' ? 22 : 10;
        if (st === 'attack' && e.type === 'bazooka') cr = 40;
        standLegs(r, cr); r.dy = cr * 0.55 + breathe * 1.2; r.sy = 1 + breathe * 0.008;
        if (cr) r.legIK('thighL', 'shinL', -cr * 0.6, 0), r.legIK('thighR', 'shinR', cr * 0.3, 0);
      }
      if (e.type === 'saber') {
        // sword arm points back in the bind pose: + rotation raises it over the head, - sweeps it forward
        let a = 0.1 * Math.sin(A * 6);
        if (st === 'alert') a = 0.35;
        if (st === 'windup') { const k = easeOut(clamp(T / e.windT, 0, 1)); a = 0.9 * k; r.rot.torso = -0.1 * k; }
        if (st === 'attack') { const k = clamp(T / 0.16, 0, 1); a = 0.9 - 3.1 * easeOut(k); r.rot.torso = 0.2 * k; r.dx = 14 * k; }
        if (st === 'recover') { a = -2.2 + 2.2 * easeOut(clamp(T / 0.45, 0, 1)); r.rot.torso = 0.2 * (1 - clamp(T / 0.45, 0, 1)); }
        r.rot.arm = a;
      }
      if (e.type === 'gunner' && st === 'attack') { r.dx = -5 * Math.max(0, Math.sin(T * 40)); r.rot.torso = -0.03; }
      if (e.type === 'bazooka' && st === 'attack') { const k = clamp(T / 0.3, 0, 1); r.dx = -18 * (1 - k); r.rot.torso = -0.12 * (1 - k); }
      if (e.type === 'shield') {
        if (st === 'windup') { r.rot.torso = -0.12 * clamp(T / e.windT, 0, 1); r.dx = -8 * clamp(T / e.windT, 0, 1); }
        if (st === 'attack') { r.rot.torso = 0.16; r.dx = 10; }
      }
      if (st === 'alert') { r.dy -= Math.sin(clamp(T / 0.2, 0, 1) * Math.PI) * 10; }
      break;
    }
    case 'grenadier': {
      let a = 0.1 + 0.06 * Math.sin(A * 3); r.dy = breathe * 2;
      if (st === 'windup') { const k = easeOut(clamp(T / e.windT, 0, 1)); a = 0.1 + 1.4 * k; r.rootRot = -0.06 * k; }
      if (st === 'attack') { const k = clamp(T / 0.18, 0, 1); a = 1.5 - 2.6 * k; r.rootRot = 0.08 * k; }
      if (st === 'recover') a = -1.1 + 1.2 * clamp(T / 0.4, 0, 1);
      if (st === 'idle' || st === 'alert') r.dy += 14 - (st === 'alert' ? 14 : Math.max(0, Math.sin(A * 0.9)) * 14); // peeks over the crate
      r.rot.arm = a;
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
      e.backLeg = walking ? [-Math.sin(ph) * 0.45, Math.max(0, Math.sin(ph + 1.2 + Math.PI)) * 0.7] : [0.05, 0];
      r.dy = walking ? -Math.abs(Math.cos(ph)) * 10 : breathe * 2;
      if (st === 'stomp' && !e.onGround) { r.rot.legU = -0.5; r.rot.legD = 0.9; e.backLeg = [0.4, 0.9]; }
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
      e.wheel = (e.wheel || 0) + e.vx * dt / (38 * r.k) * e.face;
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
  r.solve();
}

function drawRigActor(e, base, camX, opt) {
  const r = e.rig, key = e.rigKey;
  let img = IMG['rig_e_' + key], white = IMG['rig_e_' + key + '_w'], dark = IMG['rig_e_' + key + '_d'];
  if (e.type === 'robot' || e.type === 'warlord') { img = IMG.rig_e_mech_red; dark = IMG.rig_e_mech_red_d; }
  if (e.type === 'player_mech') { img = IMG.rig_e_mech; dark = IMG.rig_e_mech_d; }
  const face = rigFace(e);
  let order = RIG_ORDER[key];
  if (key === 'mech') {
    const bl = e.backLeg || [0, 0], J = r.J;
    const u = mmul(mmul(r.root, [1, 0, 0, 1, -26, -4]), mrotAbout(J.hipM[0], J.hipM[1], bl[0]));
    const d = mmul(u, mrotAbout(J.knee[0], J.knee[1], bl[1]));
    order = [['legU', u, true], ['legD', d, true], 'legU', 'legD', 'torso', 'gun'];
  }
  const lift = e.dead && e.type !== 'para' && e.type !== 'jetpack' ? easeOut(clamp(e.dead / 0.5, 0, 1)) * e.w * 0.32 : 0;
  const red = e.type === 'robot' || e.type === 'warlord';
  const tint = opt && opt.rage ? IMG[(red ? 'rig_e_mech_red' : 'rig_e_' + key) + '_r'] : null;
  r.draw(ctx, base, img, e.x - camX, e.y - lift, face, order, { alpha: opt && opt.alpha, flash: opt && opt.flash ? (red ? 0.18 : 0.35) : 0, white, dark, tint, tintA: 0.1 + 0.08 * Math.sin(W.t * 9) });
}
