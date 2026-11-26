'use strict';
// ---------- 2D skeletal cut-out rig for the heroes ----------
// Each hero is split (tools/build_rig.py) into bone parts in "bind space" (reference image coordinates).
// Every frame the animation layer sets joint angles (legs via 2-bone IK so planted feet never slide),
// we compose affine matrices down the hierarchy and draw each part with its bone matrix.

const RIG_BONES = [
  // name, parent, pivot joint
  ['torso', null, 'hip'], ['head', 'torso', 'neck'], ['scarf', 'torso', null],
  ['uarmG', 'torso', 'shG'], ['farmG', 'uarmG', 'elG'],
  ['uarmS', 'torso', 'shS'], ['farmS', 'uarmS', 'elS'],
  ['thighL', null, 'hipL'], ['shinL', 'thighL', 'kneeL'], ['footL', 'shinL', 'ankleL'],
  ['thighR', null, 'hipR'], ['shinR', 'thighR', 'kneeR'], ['footR', 'shinR', 'ankleR'],
];
const HERO_HEIGHT = 168;
const RIG_TUNE = { titan: { uG: -0.4 }, nova: { uG: -0.15 } }; // per-hero arm pose offsets (weapon carried higher/lower)               // on-screen height (px) of a standing hero
const TAU = Math.PI * 2;
// angle helpers: "a" angles are measured from straight down, positive = forward (toward +x)
const angA = (dx, dy) => Math.atan2(dx, dy);
const angC = (dx, dy) => Math.atan2(dy, dx);
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
const mmul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const mrotAbout = (px, py, r) => { const c = Math.cos(r), s = Math.sin(r); return [c, s, -s, c, px - c * px + s * py, py - s * px - c * py]; };
const mapply = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

class HeroRig {
  constructor(key) {
    const D = RIG_DATA[key];
    this.key = key; this.D = D; this.J = D.joints; this.P = D.parts;
    const J = this.J, len = (a, b) => Math.hypot(J[b][0] - J[a][0], J[b][1] - J[a][1]);
    this.L = {
      L1: len('hipL', 'kneeL'), L2: len('kneeL', 'ankleL'), R1: len('hipR', 'kneeR'), R2: len('kneeR', 'ankleR'),
      GA: len('shG', 'elG'), GB: len('elG', 'wrG'), SA: len('shS', 'elS'), SB: len('elS', 'wrS'),
    };
    const rest = (a, b) => angA(J[b][0] - J[a][0], J[b][1] - J[a][1]);
    this.rest = {
      thighL: rest('hipL', 'kneeL'), shinL: rest('kneeL', 'ankleL'), thighR: rest('hipR', 'kneeR'), shinR: rest('kneeR', 'ankleR'),
      uarmG: rest('shG', 'elG'), farmG: rest('elG', 'wrG'), uarmS: rest('shS', 'elS'), farmS: rest('elS', 'wrS'),
      gun: angC(J.muz[0] - J.wrG[0], J.muz[1] - J.wrG[1]), neck: rest('hip', 'neck'),
    };
    // feet: optionally mirrored (toe must point forward) and scaled about the ankle
    this.footM = {};
    for (const s of ['L', 'R']) {
      const p = this.P['foot' + s]; if (!p) continue;
      const ax = J['ankle' + s][0], ay = J['ankle' + s][1], f = p.fs || 1;
      this.footM[s] = [p.flip ? -f : f, 0, 0, f, ax - (p.flip ? -f : f) * ax, ay - f * ay];
      const pb = this.P['foot' + s];
      this['sole' + s] = (pb.by + pb.bh - ay) * f; // ankle -> sole depth
    }
    this.LL = (this.L.L1 + this.L.L2 + this.L.R1 + this.L.R2) / 2;
    this.sole = Math.max(this.soleL || 0, this.soleR || 0);
    // world scale so the standing hero is HERO_HEIGHT px tall
    const standH = (J.hip[1] - J.top[1]) + this.LL * 0.95 + this.sole;
    this.k = HERO_HEIGHT / standH;
    this.loc = {}; this.cur = {}; // local rotations (current, smoothed)
    for (const b of RIG_BONES) { this.loc[b[0]] = 0; this.cur[b[0]] = 0; }
    this.M = {}; this.rootRot = 0; this.rootY = 0; this.hipLift = 0; this.first = true;
    this.phase = 0; this.t = 0; this.st = 'idle'; this.stT = 0; this.recoil = 0;
    // solve a pose immediately so muzzle()/world() are valid before the first animation update
    this.update(0, { state: 'idle', vx: 0, aim: 0, onGround: true });
  }
  // 2-bone IK in bind space; returns world "a" angles for upper & lower bones. bend=+1 knee forward
  ik(hx, hy, tx, ty, l1, l2, bend) {
    let dx = tx - hx, dy = ty - hy, d = Math.hypot(dx, dy);
    const maxd = (l1 + l2) * 0.999, mind = Math.abs(l1 - l2) + 1;
    if (d > maxd) { dx *= maxd / d; dy *= maxd / d; d = maxd; }
    if (d < 0.001) { dx = 0; dy = mind; d = mind; }
    else if (d < mind) { dx *= mind / d; dy *= mind / d; d = mind; }
    const base = angA(dx, dy);
    const al = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
    const a1 = base + bend * al;
    const kx = hx + l1 * Math.sin(a1), ky = hy + l1 * Math.cos(a1);
    return [a1, angA(hx + dx - kx, hy + dy - ky)];
  }
  // ---------------- pose solver ----------------
  // c: {state, vx, travel, accel, onGround, aim (facing-normalised), fire}
  update(dt, c) {
    const J = this.J, L = this.L, LL = this.LL;
    this.t += dt; this.recoil = Math.max(0, this.recoil - dt * 9);
    if (c.fire) this.recoil = 1;
    this.step = false;
    const changed = c.state !== this.st;
    if (changed) { this.st = c.state; this.stT = 0; } else this.stT += dt;
    const st = this.st, T = this.t, sp = Math.abs(c.vx) / this.k;   // bind-space speed
    const hipX = J.hip[0], gY = J.hip[1] + LL * 0.95;               // bind ground line when standing
    let lean = 0.04, headTilt = 0, hipH = LL * 0.95, rootRot = 0;
    let fl = [-0.13 * LL, 0], fr = [0.13 * LL, 0], liftL = 0, liftR = 0; // foot x offsets from hip, heights above ground
    let pitchL = 0, pitchR = 0, legsFromHip = false, bend = 1;
    let aim = c.aim, uG = null, supportHold = true, sAngles = null;
    let stride = 0, swing = 0;
    const breathe = Math.sin(T * 2.6);
    switch (st) {
      case 'idle':
        hipH = LL * (0.935 + 0.008 * breathe); lean = 0.03 + 0.012 * breathe; headTilt = 0.03 * Math.sin(T * 1.3);
        break;
      case 'run': case 'crawl': {
        const crawl = st === 'crawl';
        const S = LL * (crawl ? 0.50 : 0.68);
        const duty = crawl ? 0.63 : 0.54;
        stride = S;
        const travel = c.travel === undefined ? sp * dt : c.travel / this.k;
        const oldPhase = this.phase;
        this.phase = ((this.phase + travel * duty / S) % 1 + 1) % 1;
        const legPos = ph => {
          if (ph < duty) return [S * (0.5 - ph / duty), 0, 0];
          const u = (ph - duty) / (1 - duty), arc = Math.sin(u * Math.PI);
          return [-S * 0.5 * Math.cos(u * Math.PI), arc * arc * (crawl ? 0.16 : 0.27) * LL, arc * 0.29];
        };
        const a = legPos(this.phase), b = legPos((this.phase + 0.5) % 1);
        fl = [a[0], 0]; liftL = a[1]; pitchL = a[2]; fr = [b[0], 0]; liftR = b[1]; pitchR = b[2];
        swing = Math.cos(this.phase * TAU);
        const planted = ph => legPos(ph)[1] === 0;
        this.step = !changed && Math.abs(travel) > 0.2 &&
          ((!planted(oldPhase) && planted(this.phase)) ||
           (!planted((oldPhase + 0.5) % 1) && planted((this.phase + 0.5) % 1)));
        const ph2 = (this.phase * 2) % 1;
        if (crawl) { hipH = LL * (0.56 - 0.025 * Math.sin(ph2 * TAU)); lean = -0.36; headTilt = 0.20; }
        else {
          hipH = Math.min(LL * 0.9, Math.sqrt(Math.max(1, (LL * 0.985) ** 2 - (S * 0.5) ** 2))) - LL * 0.035 * Math.cos(ph2 * TAU);
          lean = -0.12 - 0.035 * clamp(c.accel || 0, -1, 1); headTilt = -0.06 + 0.03 * Math.sin(ph2 * TAU);
        }
        break;
      }
      case 'skid': {
        const k = clamp(this.stT / 0.22, 0, 1);
        fl = [-0.05 * LL, 0]; fr = [0.42 * LL, 0]; pitchR = 0; hipH = LL * (0.8 + 0.12 * k); lean = -0.18 * (1 - k);
        break;
      }
      case 'crouch':
        fl = [-0.36 * LL, 0]; fr = [0.3 * LL, 0]; hipH = LL * (0.55 + 0.006 * breathe); lean = -0.30; headTilt = 0.18;
        break;
      case 'jump': case 'fall': {
        legsFromHip = true;
        if (st === 'jump') { fl = [-0.28 * LL, 0.5 * LL]; fr = [0.18 * LL, 0.62 * LL]; pitchL = 0.5; pitchR = 0.2; lean = 0.08; }
        else { const k = clamp(this.stT / 0.25, 0, 1); fl = [-0.22 * LL, lerp(0.55, 0.84, k) * LL]; fr = [0.16 * LL, lerp(0.62, 0.86, k) * LL]; pitchL = 0.4; pitchR = 0.25; lean = 0.02; }
        break;
      }
      case 'land': {
        const k = clamp(this.stT / 0.14, 0, 1), sq = Math.sin(k * Math.PI);
        fl = [-0.2 * LL, 0]; fr = [0.2 * LL, 0]; hipH = LL * (0.93 - 0.22 * sq); lean = 0.05 + 0.2 * sq;
        break;
      }
      case 'hurt': {
        const k = clamp(this.stT / 0.3, 0, 1);
        fl = [-0.25 * LL, 0]; fr = [0.1 * LL, 0]; hipH = LL * 0.86; lean = -0.32 * Math.sin(k * Math.PI); headTilt = -0.35 * Math.sin(k * Math.PI);
        if (!c.onGround) legsFromHip = true, fl = [-0.25 * LL, 0.7 * LL], fr = [0.2 * LL, 0.75 * LL];
        aim = -0.6; supportHold = false; sAngles = [2.4, 2.9];
        break;
      }
      case 'dead': {
        const k1 = clamp(this.stT / 0.28, 0, 1), k2 = clamp((this.stT - 0.18) / 0.45, 0, 1);
        const e2 = k2 < 1 ? 1 - Math.pow(1 - k2, 3) : 1, bounce = k2 >= 1 ? Math.max(0, Math.sin((this.stT - 0.63) * 14)) * Math.exp(-(this.stT - 0.63) * 6) * 0.08 : 0;
        fl = [-0.1 * LL, 0]; fr = [0.25 * LL, 0]; hipH = LL * (0.9 - 0.3 * k1); lean = -0.5 * k1; headTilt = -0.5 * k1;
        rootRot = -(1.45 * e2 - bounce); aim = -1.2 * k1 + 0.3; supportHold = false; sAngles = [2.0 + k1, 2.6];
        this.rootY = -e2 * LL * 0.3;
        if (k2 > 0) { legsFromHip = true; fl = [0.35 * LL, 0.7 * LL]; fr = [0.55 * LL, 0.6 * LL]; }
        break;
      }
      case 'win': {
        const hop = Math.abs(Math.sin(this.stT * 5));
        hipH = LL * (0.93 - 0.05 * (1 - hop)); fl = [-0.17 * LL, 0]; fr = [0.17 * LL, 0]; lean = -0.05; headTilt = -0.15;
        aim = -Math.PI / 2 - 0.15; uG = 2.7; supportHold = false; sAngles = [2.6 + 0.35 * Math.sin(this.stT * 10), 3.0];
        this.rootY = -hop * LL * 0.12;
        break;
      }
    }
    if (st !== 'win' && st !== 'dead') this.rootY = 0;
    // Blend foot targets and pelvis before IK. Rotating an already solved knee
    // would pull a planted sole up or through the floor.
    const pose = this.cur;
    const follow = this.first ? 1 : 1 - Math.exp(-dt * 23);
    const targets = { L: [fl, liftL, pitchL], R: [fr, liftR, pitchR] };
    this.feet ||= {};
    for (const side of ['L', 'R']) {
      const [offset, lift, pitch] = targets[side];
      const sole = this['sole' + side] || 0;
      const hip = J['hip' + side];
      const target = [hipX + offset[0] + (hip[0] - hipX) * 0.35,
        legsFromHip ? offset[1] : -sole - lift, pitch];
      const foot = this.feet[side] || target.slice();
      foot[0] = lerp(foot[0], target[0], stride && this.stT > 0.12 ? 1 : follow);
      foot[1] = legsFromHip ? lerp(foot[1], target[1], follow) : target[1];
      foot[2] = target[2];
      this.feet[side] = foot;
    }
    this.hipLift = this.first ? hipH : lerp(this.hipLift, hipH, follow);
    if (!legsFromHip) {
      let minimum = 0, maximum = Infinity;
      for (const side of ['L', 'R']) {
        const hip = J['hip' + side], foot = this.feet[side];
        const horizontal = (foot[0] - hip[0]) ** 2;
        const ankleLine = hip[1] - J.hip[1] - foot[1];
        const length = (L[side + '1'] + L[side + '2']) * 0.995;
        maximum = Math.min(maximum, ankleLine + Math.sqrt(Math.max(1, length ** 2 - horizontal)));
        if (foot[2] === 0) {
          const folded = Math.abs(L[side + '1'] - L[side + '2']) + 1.1;
          minimum = Math.max(minimum, ankleLine + Math.sqrt(Math.max(0, folded ** 2 - horizontal)));
        }
      }
      this.hipLift = clamp(this.hipLift, minimum, Math.max(minimum, maximum));
    }
    for (const side of ['L', 'R']) {
      const hip = J['hip' + side], foot = this.feet[side];
      const ty = J.hip[1] + foot[1] + (legsFromHip ? 0 : this.hipLift);
      const [a1, a2] = this.ik(...hip, foot[0], ty, L[side + '1'], L[side + '2'], bend);
      const upper = this.rest['thigh' + side] - a1, lower = this.rest['shin' + side] - a2;
      pose['thigh' + side] = upper; pose['shin' + side] = lower - upper;
      pose['foot' + side] = foot[2] - lower;
    }
    pose.torso = lerp(pose.torso, lean, follow);
    pose.head = lerp(pose.head, headTilt - lean * 0.55, follow);
    pose.scarf = lerp(pose.scarf, 0.11 * Math.sin(T * 8) - (stride ? 0.18 : 0), follow);
    this.rootRot = lerp(this.rootRot, rootRot, follow);

    const tune = RIG_TUNE[this.key] || {};
    if (uG === null) uG = 0.62 - aim * 0.69 + (tune.uG || 0) + swing * (this.recoil ? 0.05 : 0.19);
    const upper = this.rest.uarmG - uG;
    pose.uarmG = lerp(pose.uarmG, wrapA(upper - pose.torso), follow);
    pose.farmG = wrapA(aim - this.rest.gun - this.recoil * 0.09 - pose.torso - pose.uarmG);
    if (supportHold) {
      this.solveMatrices(0, this.hipLift, gY, true);
      const shoulder = this.bindOf('torso', ...J.shS);
      if (J.grip) {
        // far forearm is part of the weapon piece: the far upper arm simply points at its elbow on the gun
        const el = this.bindOf('farmG', ...J.grip);
        const a1 = angA(el[0] - shoulder[0], el[1] - shoulder[1]);
        pose.uarmS = wrapA(this.rest.uarmS - a1 - pose.torso); pose.farmS = 0;
      } else {
        const grip = this.bindOf('farmG', lerp(J.wrG[0], J.muz[0], 0.26), lerp(J.wrG[1], J.muz[1], 0.26) + 18);
        const [a1, a2] = this.ik(...shoulder, ...grip, L.SA, L.SB, -1);
        const upper = this.rest.uarmS - a1;
        pose.uarmS = upper - pose.torso;
        pose.farmS = this.rest.farmS - a2 - upper;
      }
    } else {
      const [a1, a2] = sAngles || [-0.14 - swing * 0.48, 0.78 - swing * 0.31];
      const upper = this.rest.uarmS - a1;
      pose.uarmS += wrapA(upper - pose.torso - pose.uarmS) * follow;
      pose.farmS += wrapA(this.rest.farmS - a2 - upper - pose.farmS) * follow;
    }
    this.first = false;
    this.solveMatrices(this.rootRot, this.hipLift, gY, true);
  }
  // build bone matrices in bind space (root = identity; world transform applied at draw)
  solveMatrices(rootRot, hipH, gY, useCur) {
    const J = this.J, A = useCur ? this.cur : this.loc;
    // root: rotate around the ground point under the hip, then lift so legs reach the ground
    const root = mmul(mrotAbout(J.hip[0], gY, rootRot), [1, 0, 0, 1, 0, (gY - J.hip[1]) - hipH]);
    this.rootM = root;
    const M = this.M;
    for (const [n, par, pj] of RIG_BONES) {
      const pm = par ? M[par] : root;
      let px, py;
      if (pj) { px = J[pj][0]; py = J[pj][1]; } else if (n === 'scarf' && this.D.scarfPivot) { px = this.D.scarfPivot[0]; py = this.D.scarfPivot[1]; } else { px = J.neck[0]; py = J.neck[1]; }
      M[n] = mmul(pm, mrotAbout(px, py, A[n] || 0));
    }
  }
  bindOf(bone, x, y) { return mapply(this.M[bone], x, y); }
  // world position of a bind-space point attached to a bone
  world(bone, x, y, wx, wy, face) {
    const p = mapply(this.M[bone], x, y), J = this.J, gY = J.hip[1] + this.LL * 0.95;
    return [wx + face * (p[0] - J.hip[0]) * this.k, wy + (p[1] - gY) * this.k + this.rootY * this.k];
  }
  muzzle(wx, wy, face) { const J = this.J; return this.world('farmG', J.muz[0], J.muz[1], wx, wy, face); }
  draw(g, base, atlas, atlasDark, wx, wy, face, alpha) {
    const J = this.J, k = this.k, gY = J.hip[1] + this.LL * 0.95;
    // world = T(wx,wy) * S(face*k,k) * T(-hip.x, -gY)
    const W0 = [face * k, 0, 0, k, wx - face * k * J.hip[0], wy - k * gY + this.rootY * k];
    const gf = this.D.gunFront;
    const order = this.D.order || (gf
      ? ['uarmS', 'farmS', 'footL', 'shinL', 'thighL', 'scarf', 'footR', 'shinR', 'thighR', 'head', 'torso', 'uarmG', 'farmG']
      : ['uarmG', 'farmG', 'footL', 'shinL', 'thighL', 'scarf', 'footR', 'shinR', 'thighR', 'head', 'torso', 'uarmS', 'farmS']);
    if (alpha !== undefined) g.globalAlpha = alpha;
    for (const n of order) {
      const p = this.P[n]; if (!p) continue;
      let m = mmul(base, mmul(W0, this.M[n]));
      const dark = n === 'footL' || n === 'shinL' || n === 'thighL' || (gf ? n === 'farmS' || n === 'uarmS' : n === 'farmG' || n === 'uarmG');
      if (n === 'footL' || n === 'footR') m = mmul(m, this.footM[n[4]]);
      g.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]);
      g.drawImage(dark ? atlasDark : atlas, p.ax, p.ay, p.aw, p.ah, p.bx, p.by, p.bw, p.bh);
    }
    if (alpha !== undefined) g.globalAlpha = 1;
  }
}

// ---------- generic cut-out rig for enemies / vehicles ----------
class PartRig {
  constructor(key, height) {
    const D = RIG_DATA['e_' + key];
    this.key = key; this.D = D; this.J = D.joints; this.P = D.parts; this.bones = D.bones;
    this.k = height / D.size[1]; this.cx = D.size[0] / 2; this.gy = D.size[1];
    this.rot = {}; this.M = {}; this.rest = {}; this.len = {};
    for (const [n, , a, b] of this.bones) {
      this.rot[n] = 0;
      const A = this.J[a], B = this.J[b];
      this.rest[n] = angA(B[0] - A[0], B[1] - A[1]); this.len[n] = Math.hypot(B[0] - A[0], B[1] - A[1]);
    }
    this.rootRot = 0; this.dy = 0; this.dx = 0; this.sx = 1; this.sy = 1;
    this.solve();
  }
  // set a limb's absolute direction ("a" angle from straight down, forward positive), relative to its parent's world rotation
  aim(n, a, parentWorld) { this.rot[n] = (this.rest[n] - a) - (parentWorld || 0); }
  // two-bone leg IK; ankle target given as an offset from the rest ankle (bind px)
  legIK(th, sh, dx, dy, bend) {
    const J = this.J, b1 = this.bones.find(b => b[0] === th), b2 = this.bones.find(b => b[0] === sh);
    const H = J[b1[2]], A = J[b2[3]];
    const [a1, a2] = HeroRig.prototype.ik.call(null, H[0], H[1], A[0] + dx, A[1] + dy, this.len[th], this.len[sh], bend || 1);
    const w1 = this.rest[th] - a1, w2 = this.rest[sh] - a2;
    this.rot[th] = w1; this.rot[sh] = w2 - w1;
  }
  solve() {
    const J = this.J, root = mmul(mrotAbout(this.cx, this.gy, this.rootRot), [this.sx, 0, 0, this.sy, this.cx - this.sx * this.cx + this.dx, this.gy - this.sy * this.gy + this.dy]);
    this.root = root;
    for (const [n, par, pj] of this.bones) this.M[n] = mmul(par ? this.M[par] : root, mrotAbout(J[pj][0], J[pj][1], this.rot[n]));
  }
  point(n, x, y, wx, wy, face) { const p = mapply(this.M[n], x, y); return [wx + face * (p[0] - this.cx) * this.k, wy + (p[1] - this.gy) * this.k]; }
  draw(g, base, img, wx, wy, face, order, opt) {
    const k = this.k, W0 = [face * k, 0, 0, k, wx - face * k * this.cx, wy - k * this.gy];
    const o = opt || {};
    if (o.alpha !== undefined) g.globalAlpha = o.alpha;
    for (const it of order) {
      const n = typeof it === 'string' ? it : it[0], p = this.P[n]; if (!p) continue;
      const m = mmul(base, mmul(W0, (typeof it !== 'string' && it[1]) || this.M[n])); // optional explicit bone matrix (duplicated back leg)
      g.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]);
      const src = (typeof it !== 'string' && it[2]) ? o.dark || img : img;
      g.drawImage(src, p.ax, p.ay, p.aw, p.ah, p.bx, p.by, p.bw, p.bh);
      if (o.tint) { g.globalAlpha = o.tintA; g.drawImage(o.tint, p.ax, p.ay, p.aw, p.ah, p.bx, p.by, p.bw, p.bh); g.globalAlpha = o.alpha === undefined ? 1 : o.alpha; }
      if (o.flash) { g.globalAlpha = (o.alpha === undefined ? 1 : o.alpha) * o.flash; g.drawImage(o.white, p.ax, p.ay, p.aw, p.ah, p.bx, p.by, p.bw, p.bh); g.globalAlpha = o.alpha === undefined ? 1 : o.alpha; }
    }
    if (o.alpha !== undefined) g.globalAlpha = 1;
  }
}
