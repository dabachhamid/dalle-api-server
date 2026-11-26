'use strict';
// ---------- rendering ----------
const SF = VH / 941;          // background painting scale
const SG = 0.8;               // ground texture scale
let camX = 0;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

function drawTiled(img, par, y, sc, alpha) {
  const tw = img.width * sc, th = img.height * sc;
  const off = camX * par;
  let i = Math.floor(off / tw);
  if (alpha !== undefined) ctx.globalAlpha = alpha;
  for (let x = i * tw - off; x < View.w; x += tw, i++) {
    if (i & 1) { ctx.save(); ctx.translate(x + tw, y); ctx.scale(-1, 1); ctx.drawImage(img, 0, 0, tw + 1, th); ctx.restore(); }
    else ctx.drawImage(img, x, y, tw + 1, th);
  }
  ctx.globalAlpha = 1;
}
function zoneAlpha(z, x0, edge) {
  // how deep the screen center is inside zone (0..1), for soft transitions
  const c = camX + View.w / 2;
  return clamp(Math.min(c - z.x0 + edge, z.x1 - c + edge) / (edge * 2), 0, 1) * (x0 === undefined ? 1 : 1);
}
function drawBackground() {
  const bg = W.lvl.def.bg, m = ASSET_META.bg[bg];
  // sky + far mountains (slowest), then the plain (middle) layer
  drawTiled(IMG[bg + '_far'], 0.08, 0, SF);
  drawAmbient(false);
  drawTiled(IMG[bg + '_mid'], 0.32, m.mid_y * SF, SF);
  drawDistantLife();
  for (const z of W.lvl.zones) {
    const a = z.kind === 'cave' ? 1 : zoneAlpha(z, undefined, 350);
    if (a <= 0 || z.x0 - camX > View.w + 200 || z.x1 - camX < -200) continue;
    if (z.kind === 'jungle') {
      ctx.fillStyle = `rgba(28,96,40,${0.28 * a})`; ctx.fillRect(0, 0, View.w, VH);
      ctx.fillStyle = `rgba(255,230,140,${0.08 * a})`; ctx.fillRect(0, 0, View.w, VH * 0.4);
    } else if (z.kind === 'cave') {
      const x0 = z.x0 - camX, x1 = z.x1 - camX, E = 340;
      const g = ctx.createLinearGradient(x0 - E, 0, x1 + E, 0), L = x1 - x0 + 2 * E;
      g.addColorStop(0, 'rgba(14,9,12,0)'); g.addColorStop(E / L, 'rgba(14,9,12,.9)');
      g.addColorStop(1 - E / L, 'rgba(14,9,12,.9)'); g.addColorStop(1, 'rgba(14,9,12,0)');
      ctx.fillStyle = g; ctx.fillRect(Math.max(0, x0 - E), 0, Math.min(View.w, x1 + E) - Math.max(0, x0 - E), VH);
    }
  }
}
// ---------- ambient motion: drifting clouds + wind-blown sand ----------
const CLOUDS = [];
function cloudSprite(seed) {
  const c = makeCanvas(260, 110), x = c.getContext('2d');
  let s = seed; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 9; i++) {
    const cx = 40 + r() * 180, cy = 60 + (r() - 0.5) * 30, rad = 22 + r() * 30;
    const g = x.createRadialGradient(cx, cy - rad * 0.3, rad * 0.2, cx, cy, rad);
    g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.7, 'rgba(240,244,255,.7)'); g.addColorStop(1, 'rgba(230,236,250,0)');
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, rad, 0, 7); x.fill();
  }
  return c;
}
function drawAmbient(front) {
  if (!CLOUDS.length) for (let i = 0; i < 6; i++) CLOUDS.push({ img: cloudSprite(i * 7919 + 13), x: i * 420 + (i * 137) % 200, y: 30 + (i * 53) % 150, s: 0.7 + (i % 3) * 0.25, v: 6 + (i % 4) * 3 });
  const sunset = W.lvl.def.bg === 'sunset';
  if (!front) {
    ctx.globalAlpha = sunset ? 0.35 : 0.5;
    for (const c of CLOUDS) {
      const span = View.w + 600, x = ((c.x - W.t * c.v - camX * 0.06) % span + span) % span - 300;
      ctx.drawImage(c.img, x, c.y, 260 * c.s, 110 * c.s);
    }
    ctx.globalAlpha = 1;
    return;
  }
  if (reduceMotion || (View.rs || 1) < 0.8) return; // low-quality mode: skip the decorative sand streaks
  // low drifting sand streaks close to the ground
  ctx.fillStyle = 'rgba(240,210,160,.35)';
  for (let i = 0; i < 26; i++) {
    const span = View.w + 200, x = ((i * 211 - W.t * (140 + (i % 5) * 40) - camX * 1.1) % span + span) % span - 100;
    const y = GY - 6 - ((i * 37) % 60) + Math.sin(W.t * 2 + i) * 4;
    ctx.fillRect(x, y, 10 + (i % 4) * 6, 1.5);
  }
}
// Parallax traffic and wildlife run on the simulation clock and freeze with the scene.
function drawDistantLife() {
  const time = W.t, bg = W.lvl.def.bg;
  const span = View.w + 430;
  const wrap = x => ((x % span) + span) % span - 215;
  ctx.fillStyle = 'rgba(43,39,50,.64)';
  for (let i = 0; i < 5; i++) {
    const x = wrap((reduceMotion ? 0 : time * 37) - camX * 0.13 + i * 31);
    const y = 159 + Math.sin(i * 2.31) * 23 + Math.sin(time * 1.5 + i) * 8;
    const wing = 4 + Math.sin(time * 8 + i * 1.2) * 5;
    ctx.beginPath(); ctx.moveTo(x - 12, y - wing);
    ctx.quadraticCurveTo(x - 5, y - wing - 2, x, y);
    ctx.quadraticCurveTo(x + 5, y - wing - 2, x + 12, y - wing);
    ctx.quadraticCurveTo(x + 6, y + 2, x, y + 3);
    ctx.quadraticCurveTo(x - 6, y + 2, x - 12, y - wing); ctx.fill();
  }
  if (bg !== 'castle' && bg !== 'sunset') return;
  const x = wrap(260 + time * 45 - camX * 0.42), y = 462;
  ctx.save(); ctx.globalAlpha = 0.27;
  const jeep = IMG.rig_e_jeep, bounds = RIG_DATA.e_jeep.parts.torso;
  ctx.drawImage(jeep, bounds.ax, bounds.ay, bounds.aw, bounds.ah, x, y - 18, 69, 26);
  ctx.restore();
}

function drawWaterfall(x, y) {
  const time = W.t, height = GY + 115 - y;
  const veil = ctx.createLinearGradient(x - 32, 0, x + 34, 0);
  veil.addColorStop(0, 'rgba(150,219,203,0)');
  veil.addColorStop(0.45, 'rgba(185,233,222,.65)');
  veil.addColorStop(1, 'rgba(111,183,180,0)');
  ctx.fillStyle = veil;
  ctx.beginPath(); ctx.moveTo(x - 21, y); ctx.lineTo(x + 19, y);
  ctx.lineTo(x + 31, y + height); ctx.lineTo(x - 30, y + height); ctx.fill();
  ctx.fillStyle = 'rgba(237,255,246,.38)';
  for (let i = 0; i < 13; i++) {
    const py = y + (i * 67 + (reduceMotion ? 0 : time * (172 + i % 3 * 24))) % height;
    ctx.fillRect(x - 19 + (i * 11 % 40), py, 2, Math.min(17 + i % 4 * 7, y + height - py));
  }
}

function drawBanner(x, y, phase) {
  const t = reduceMotion ? 0 : W.t, top = y - 185;
  ctx.fillStyle = '#55403a'; ctx.fillRect(x - 3, top - 5, 6, 190);
  for (let i = 0; i < 12; i++) {
    const flutter = n => Math.sin(t * 4 - n * 0.42 + phase) * n * 0.9 + n * 0.8;
    const a = flutter(i), b = flutter(i + 1), u = x + i * 7;
    ctx.fillStyle = i % 4 < 2 ? '#bf594b' : '#a7433f';
    ctx.beginPath(); ctx.moveTo(u, top + a); ctx.lineTo(u + 7, top + b);
    ctx.lineTo(u + 7, top + 38 + b - i * 0.8); ctx.lineTo(u, top + 38 + a - i * 0.8); ctx.fill();
  }
}

function drawBrazier(x, y, phase, foreground) {
  const t = reduceMotion ? 0 : W.t;
  if (foreground) {
    const radius = 92 + Math.sin(t * 6 + phase) * 6;
    const glow = ctx.createRadialGradient(x, y - 51, 5, x, y - 51, radius);
    glow.addColorStop(0, 'rgba(255,166,64,.22)'); glow.addColorStop(1, 'rgba(255,132,52,0)');
    ctx.fillStyle = glow; ctx.fillRect(x - radius, y - 51 - radius, radius * 2, radius * 2);
    return;
  }
  ctx.fillStyle = '#3c302c'; ctx.fillRect(x - 6, y - 36, 12, 36);
  ctx.fillStyle = '#74534a'; ctx.fillRect(x - 20, y - 39, 40, 8);
  for (let i = 0; i < 6; i++) {
    const travel = (i * 0.17 + t * 0.67) % 1, dx = Math.sin(i * 7 + t * 4) * (5 + travel * 20);
    ctx.fillStyle = travel < 0.28 ? '#fbb46b' : `rgba(64,51,60,${0.22 * (1 - travel)})`;
    ctx.beginPath(); ctx.ellipse(x + dx + travel * 19, y - 42 - travel * 113, 4 + travel * 12, 10 + travel * 7, -0.17, 0, TAU); ctx.fill();
  }
}

function drawPalm(x, y, s, phase) {
  const H = 300 * s, lean = (Math.sin(phase * 0.013) * 0.5 + 0.2) * 60 * s;
  const sway = Math.sin((reduceMotion ? 0 : W.t * 1.3) + phase) * 4 * s;
  const tx = x + lean + sway, ty = y - H;
  // tapered curved trunk with bark rings
  const N = 14, L = [], R = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, px = x + (lean + sway) * t * t, py = y - H * t, r = (15 - 7 * t) * s;
    L.push([px - r, py]); R.push([px + r, py]);
  }
  const g = ctx.createLinearGradient(x - 16 * s, 0, x + 16 * s + lean, 0);
  g.addColorStop(0, '#5a3b20'); g.addColorStop(0.45, '#9a7043'); g.addColorStop(1, '#4a2f18');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(L[0][0], L[0][1]);
  for (const q of L) ctx.lineTo(q[0], q[1]);
  for (let i = R.length - 1; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(45,26,12,.55)'; ctx.lineWidth = 2 * s;
  for (let i = 1; i < N; i++) { ctx.beginPath(); ctx.moveTo(L[i][0], L[i][1] + 3 * s); ctx.quadraticCurveTo((L[i][0] + R[i][0]) / 2, L[i][1] - 3 * s, R[i][0], R[i][1] + 3 * s); ctx.stroke(); }
  const im = IMG.palm, cw = 280 * s, ch = im.height / im.width * cw;
  ctx.save(); ctx.translate(tx, ty + ch * 0.18); ctx.rotate(Math.sin((reduceMotion ? 0 : W.t * 1.1) + phase) * 0.03);
  ctx.drawImage(im, -cw / 2, -ch * 0.6, cw, ch); ctx.restore();
}
function drawProps(fgPass) {
  for (const p of W.lvl.props) {
    if (p.type === 'mech') continue;
    if (p.type === 'brazier') {
      const x = p.x - camX;
      if (x > -100 && x < View.w + 100) drawBrazier(x, p.y, p.x * 0.01, fgPass);
      continue;
    }
    if (!!p.fg !== fgPass) continue;
    const par = fgPass ? 1.25 : 1;
    const sx = p.type === 'falls' ? p.x - camX * 0.97 : p.x - camX * par + (fgPass ? 260 : 0);
    if (sx < -400 || sx > View.w + 400) continue;
    if (p.type === 'palm') {
      if (fgPass) {
        ctx.save(); ctx.globalAlpha = 0.76;
        drawPalm(sx, VH + 40, (p.s || 1) * 1.24, p.x);
        ctx.restore();
      } else drawPalm(sx, p.y + 4, p.s || 1, p.x);
    } else if (p.type === 'falls') {
      drawWaterfall(sx, p.y);
    } else if (p.type === 'banner') {
      drawBanner(sx, p.y, p.x * 0.01);
    } else if (p.type === 'tower') {
      const im = IMG.tower, h = p.h, w = im.width / im.height * h;
      ctx.drawImage(im, sx - w / 2, p.y - h + 6, w, h);
    }
  }
}
function drawGround() {
  const bg = W.lvl.def.bg, m = ASSET_META.bg[bg], gi = IMG[bg + '_ground'];
  const tw = gi.width * SG, th = gi.height * SG, surf = m.surface * SG;
  for (const s of W.lvl.solids) {
    const x0 = s.x - camX;
    if (x0 > View.w || x0 + s.w < 0) continue;
    if (s.crate) {
      ctx.drawImage(IMG.crate, x0 - 2, s.y - 4, s.w + 4, s.h + 6);
      if (s.flash > 0) { ctx.globalAlpha = 0.35; ctx.drawImage(IMG.crate_w, x0 - 2, s.y - 4, s.w + 4, s.h + 6); ctx.globalAlpha = 1; }
      continue;
    }
    ctx.save();
    ctx.beginPath(); ctx.rect(x0, s.y - surf - 40, s.w, VH - s.y + surf + 60); ctx.clip();
    const top = s.y - surf;
    let k = Math.floor(Math.max(s.x, camX) / tw);
    for (let wx = k * tw; wx < Math.min(s.x + s.w, camX + View.w); wx += tw, k++) {
      const dx = wx - camX;
      ctx.save(); ctx.translate(dx + ((k & 1) ? tw : 0), top); ctx.scale((k & 1) ? -1 : 1, 1);
      ctx.drawImage(gi, 0, 0, tw + 1, th);
      // deeper rock: reuse the lower (rock-only) half of the strip, shifted so seams don't line up
      const sy0 = gi.height * 0.45, sh = gi.height - sy0, dh = sh * SG;
      for (let y = th - 4, row = 1; top + y < VH; y += dh - 3, row++) {
        const off = (row * 0.37 % 1) * gi.width;
        ctx.drawImage(gi, off, sy0, gi.width - off, sh, 0, y, (gi.width - off) * SG, dh);
        ctx.drawImage(gi, 0, sy0, off, sh, (gi.width - off) * SG - 1, y, off * SG + 1, dh);
      }
      ctx.restore();
    }
    const gd = ctx.createLinearGradient(0, s.y + 40, 0, VH); gd.addColorStop(0, 'rgba(30,16,10,0)'); gd.addColorStop(1, 'rgba(30,16,10,.45)');
    ctx.fillStyle = gd; ctx.fillRect(x0, s.y + 40, s.w, VH);
    // shaded cliff edges where the block meets a pit or a lower block
    const g1 = ctx.createLinearGradient(x0, 0, x0 + 34, 0); g1.addColorStop(0, 'rgba(25,14,8,.75)'); g1.addColorStop(1, 'rgba(25,14,8,0)');
    ctx.fillStyle = g1; ctx.fillRect(x0, s.y - 4, 34, VH);
    const g2 = ctx.createLinearGradient(x0 + s.w - 34, 0, x0 + s.w, 0); g2.addColorStop(0, 'rgba(25,14,8,0)'); g2.addColorStop(1, 'rgba(25,14,8,.75)');
    ctx.fillStyle = g2; ctx.fillRect(x0 + s.w - 34, s.y - 4, 34, VH);
    ctx.restore();
  }
  for (const pit of W.lvl.pits) {
    const x = pit.x - camX;
    if (x > View.w || x + pit.w < 0) continue;
    const g = ctx.createLinearGradient(0, GY - 1, 0, VH);
    g.addColorStop(0, 'rgba(37,24,33,.48)');
    g.addColorStop(1, 'rgba(17,17,28,.91)');
    ctx.fillStyle = g;
    ctx.fillRect(x, GY, pit.w, VH - GY);
  }
  for (const p of W.lvl.plats) {
    const x0 = p.x - camX;
    if (x0 > View.w || x0 + p.w < 0) continue;
    if (p.kind === 'bridge') drawBridge(p, x0);
    else if (p.kind === 'ledge') drawLedge(p, x0, gi, surf);
  }
}
function drawBridge(p, x0) {
  // posts
  const post = (x) => {
    const g = ctx.createLinearGradient(x - 9, 0, x + 9, 0); g.addColorStop(0, '#3c2412'); g.addColorStop(0.5, '#7a5230'); g.addColorStop(1, '#3c2412');
    ctx.fillStyle = g; ctx.fillRect(x - 9, p.y - 74, 18, 120);
    ctx.fillStyle = '#2b190c'; ctx.fillRect(x - 11, p.y - 78, 22, 8);
  };
  // ropes
  ctx.strokeStyle = '#4a3420'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x0 + 10, p.y - 66); ctx.quadraticCurveTo(x0 + p.w / 2, p.y - 20, x0 + p.w - 10, p.y - 66); ctx.stroke();
  ctx.strokeStyle = '#c9a36a'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(x0 + 10, p.y - 67); ctx.quadraticCurveTo(x0 + p.w / 2, p.y - 21, x0 + p.w - 10, p.y - 67); ctx.stroke();
  ctx.strokeStyle = '#4a3420'; ctx.lineWidth = 2;
  for (let x = 60; x < p.w - 30; x += 92) {
    const t = x / p.w, ry = p.y - 66 + 46 * 4 * t * (1 - t) * 0.5 * 2 * 0.5;
    ctx.beginPath(); ctx.moveTo(x0 + x, ry); ctx.lineTo(x0 + x, p.y); ctx.stroke();
  }
  // planks (slight sag)
  for (let x = 0; x < p.w; x += 46) {
    const t = (x + 23) / p.w, sag = Math.sin(t * Math.PI) * 10;
    ctx.drawImage(FX.plank, x0 + x, p.y - 4 + sag, 48, 30);
  }
  post(x0 + 10); post(x0 + p.w - 10);
}
function drawLedge(p, x0, gi, surf) {
  // floating sandstone slab: opaque rock body, sandy lit top, darker jagged underside
  const y = p.y, w = p.w;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x0 - 4, y - 4); ctx.quadraticCurveTo(x0 + w / 2, y - 10, x0 + w + 4, y - 4); ctx.lineTo(x0 + w + 8, y + 16);
  ctx.lineTo(x0 + w * 0.86, y + 40); ctx.lineTo(x0 + w * 0.7, y + 30); ctx.lineTo(x0 + w * 0.55, y + 58);
  ctx.lineTo(x0 + w * 0.36, y + 34); ctx.lineTo(x0 + w * 0.18, y + 46); ctx.lineTo(x0 - 8, y + 14); ctx.closePath();
  ctx.clip();
  const sy0 = gi.height * 0.5, srcX = (p.x * 0.7) % (gi.width - w / SG - 20);
  ctx.drawImage(gi, srcX, sy0, (w + 20) / SG, 70 / SG, x0 - 10, y - 10, w + 20, 72);
  const g = ctx.createLinearGradient(0, y - 10, 0, y + 60);
  g.addColorStop(0, 'rgba(255,214,150,.55)'); g.addColorStop(0.18, 'rgba(255,200,130,.12)'); g.addColorStop(0.5, 'rgba(40,20,10,.05)'); g.addColorStop(1, 'rgba(40,20,10,.55)');
  ctx.fillStyle = g; ctx.fillRect(x0 - 10, y - 10, w + 20, 72);
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,226,170,.8)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x0, y - 4); ctx.quadraticCurveTo(x0 + w / 2, y - 10, x0 + w, y - 4); ctx.stroke();
}
function ceilingTex(bg) {
  if (FX['ceil_' + bg]) return FX['ceil_' + bg];
  const gi = IMG[bg + '_ground'], c = makeCanvas(gi.width, gi.height), x = c.getContext('2d');
  x.translate(0, gi.height); x.scale(1, -1); x.drawImage(gi, 0, 0);
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.globalCompositeOperation = 'source-atop';
  const g = x.createLinearGradient(0, 0, 0, gi.height); g.addColorStop(0, 'rgba(12,7,8,.88)'); g.addColorStop(1, 'rgba(30,18,16,.55)');
  x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
  return (FX['ceil_' + bg] = c);
}
function drawCaveCeilings() {
  for (const z of W.lvl.zones) {
    if (z.kind !== 'cave') continue;
    const x0 = z.x0 - camX, x1 = z.x1 - camX;
    if (x0 > View.w || x1 < 0) continue;
    const gi = ceilingTex(W.lvl.def.bg), tw = gi.width * SG, th = gi.height * SG;
    ctx.save(); ctx.beginPath(); ctx.rect(x0, 0, x1 - x0, VH); ctx.clip();
    let k = Math.floor(z.x0 / tw);
    for (let wx = k * tw; wx < z.x1; wx += tw, k++) {
      ctx.save(); ctx.translate(wx - camX + ((k & 1) ? tw : 0), -20); ctx.scale((k & 1) ? -1 : 1, 1);
      ctx.drawImage(gi, 0, 0, tw + 1, th); ctx.restore();
    }
    ctx.fillStyle = '#1b1210'; ctx.fillRect(x0, 0, x1 - x0, 12);
    // hanging lanterns for atmosphere
    for (let x = z.x0 + 250; x < z.x1 - 100; x += 520) {
      const lx = x - camX, ly = 150 + Math.sin(W.t * 2 + x) * 4;
      const gl = ctx.createRadialGradient(lx, ly, 2, lx, ly, 120); gl.addColorStop(0, 'rgba(255,200,110,.45)'); gl.addColorStop(1, 'rgba(255,170,80,0)');
      ctx.fillStyle = gl; ctx.fillRect(lx - 120, ly - 120, 240, 240);
      ctx.strokeStyle = '#2a1e16'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(lx, 70); ctx.lineTo(lx, ly - 12); ctx.stroke();
      ctx.fillStyle = '#3a2a1c'; ctx.fillRect(lx - 9, ly - 14, 18, 26); ctx.fillStyle = '#ffd27a'; ctx.fillRect(lx - 6, ly - 9, 12, 16);
    }
    // cave mouth rims
    for (const ex of [x0, x1]) {
      const g = ctx.createLinearGradient(ex - 60, 0, ex + 60, 0);
      g.addColorStop(0, 'rgba(15,9,8,0)'); g.addColorStop(0.5, 'rgba(15,9,8,.85)'); g.addColorStop(1, 'rgba(15,9,8,0)');
      ctx.fillStyle = g; ctx.fillRect(ex - 60, 0, 120, 260);
    }
    ctx.restore();
  }
}
function caveDarkness() {
  for (const z of W.lvl.zones) {
    if (z.kind !== 'cave') continue;
    const a = zoneAlpha(z, undefined, 300);
    if (a <= 0) continue;
    const p = W.player, px = (p.vehicle ? p.vehicle.x : p.x) - camX, py = p.y - 70;
    const g = ctx.createRadialGradient(px, py, 120, px, py, 620);
    g.addColorStop(0, 'rgba(8,5,10,0)'); g.addColorStop(1, `rgba(8,5,10,${0.62 * a})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, View.w, VH);
  }
}
// generic cut-out sprite draw anchored at feet-center
function drawSprite(name, x, y, h, face, o = {}) {
  const base = name === 'robot' ? 'mech' : name;
  const im = IMG[name];
  const nf = ASSET_META.sprites[base].face;
  const s = h / im.height, w = im.width * s;
  ctx.save();
  ctx.translate(x - camX, y);
  if (o.rot) ctx.rotate(o.rot);
  ctx.scale((face * nf < 0 ? -1 : 1) * (o.sx || 1), o.sy || 1);
  if (o.alpha !== undefined) ctx.globalAlpha = o.alpha;
  ctx.drawImage(im, -w / 2, -h, w, h);
  if (o.rage) { ctx.globalAlpha = (name === 'robot' ? 0.08 : 0.16) + 0.12 * Math.sin(W.t * 9); ctx.drawImage(IMG[name + '_r'], -w / 2, -h, w, h); }
  if (o.flash) { ctx.globalAlpha = (o.alpha === undefined ? 1 : o.alpha) * (name === 'robot' ? 0.14 : 0.3); ctx.drawImage(IMG[name + '_w'], -w / 2, -h, w, h); }
  ctx.restore();
}
function shadow(x, y, w) {
  const sy = surfaceBelow(x, y - 10);
  if (sy > 900) return;
  const d = clamp(1 - (sy - y) / 400, 0.2, 1);
  ctx.fillStyle = `rgba(30,18,10,${0.32 * d})`;
  ctx.beginPath(); ctx.ellipse(x - camX, sy - 2, w * 0.5 * d, 9 * d, 0, 0, 7); ctx.fill();
}
function drawFlags() {
  for (const c of W.lvl.flags) {
    const x = c.x - camX; if (x < -60 || x > View.w + 60) continue;
    const gy = surfaceAt(c.x), h = 150, raise = c.up ? clamp((c.t || 0) / 0.6, 0, 1) : 0;
    ctx.fillStyle = '#3a2a1a'; ctx.fillRect(x - 3, gy - h, 6, h);
    ctx.fillStyle = '#d9c38a'; ctx.beginPath(); ctx.arc(x, gy - h, 6, 0, 7); ctx.fill();
    const fy = gy - 30 - (h - 50) * raise, wave = Math.sin(W.t * 6 + c.x) * 4;
    ctx.fillStyle = c.up ? '#3fbf5a' : '#b3452f';
    ctx.beginPath(); ctx.moveTo(x + 3, fy); ctx.quadraticCurveTo(x + 30, fy + wave, x + 56, fy + 6 + wave); ctx.lineTo(x + 56, fy + 30 + wave); ctx.quadraticCurveTo(x + 30, fy + 24 + wave, x + 3, fy + 32); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.arc(x + 28, fy + 17 + wave * 0.6, 6, 0, 7); ctx.fill();
  }
}
const curBase = () => { const T = ctx.getTransform(); return [T.a, T.b, T.c, T.d, T.e, T.f]; };
function drawEnemy(e) {
  const d = e.d, a = e.anim, x = e.x, y = e.y;
  const alpha = e.dead ? clamp((1.4 - e.dead) / 0.5, 0, 1) : undefined;
  if (!e.dead && !e.fly) shadow(e.x, e.y, e.w * 1.1);
  if (e.type === 'general') { drawGeneral(e); if (Game.showHitboxes) { const b = box(e); ctx.strokeStyle = '#0f0'; ctx.lineWidth = 2; ctx.strokeRect(b.x - camX, b.y, b.w, b.h); } return; }
  const rage = d.boss && e.hp < e.maxhp * 0.5 && !e.dead;
  const flashOn = e.flash > 0 && Math.floor(W.t * 30) % 2 === 0;
  if (ensureRig(e)) {
    const T = ctx.getTransform();
    drawRigActor(e, curBase(), camX, { alpha, flash: flashOn, rage });
    ctx.setTransform(T);
    if (e.type === 'grenadier' && !e.dead) ctx.drawImage(IMG.crate, x - camX - 60, y - 52, 120, 56); // dug in behind a crate
    if ((e.type === 'heli' || e.type === 'gunship') && !e.dead) {
      // main rotor: separate spinning blades above the cabin
      const big = e.type === 'gunship', rw = big ? 260 : 150, cx = x - camX - e.face * d.h * 0.25, ry = y - d.h * 1.02 + e.rig.dy * e.rig.k;
      const ph = (W.t * 38) % (Math.PI * 2);
      ctx.save(); ctx.translate(cx, ry); ctx.rotate(e.rig.rootRot * rigFace(e)); ctx.scale(1, 0.09);
      ctx.fillStyle = 'rgba(230,230,220,.16)'; ctx.beginPath(); ctx.arc(0, 0, rw, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(40,40,40,.75)'; ctx.lineWidth = 9;
      for (let k = 0; k < 2; k++) { const an = ph + k * Math.PI; ctx.beginPath(); ctx.moveTo(-Math.cos(an) * rw, -Math.sin(an) * rw); ctx.lineTo(Math.cos(an) * rw, Math.sin(an) * rw); ctx.stroke(); }
      ctx.restore();
      ctx.fillStyle = 'rgba(40,40,40,.8)'; ctx.fillRect(cx - 4, ry, 8, d.h * 0.12);
    }
  }
  if (Game.showHitboxes && !e.dead) { const b = box(e); ctx.strokeStyle = '#0f0'; ctx.lineWidth = 2; ctx.strokeRect(b.x - camX, b.y, b.w, b.h); }
  // readable telegraphs: "!" when an enemy spots you, a glint while it winds up
  if (!e.dead && e.state === 'alert' && !d.boss) label(x - camX, y - d.h - 14 - Math.sin(Math.min(1, e.st * 6) * Math.PI) * 8, '!', '#ffde59', 34);
  if (!e.dead && e.state === 'windup' && !d.boss && Math.floor(e.st * 14) % 2 === 0) star(x - camX + rigFace(e) * 28, y - d.h * 0.72, 9, '#fff6c8', 0.95);
  if (!e.dead && !d.boss && e.maxhp >= 10 && e.hp < e.maxhp) {
    const bw = 80, bx = x - camX - bw / 2, by = y - d.h - 14;
    ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(bx - 2, by - 2, bw + 4, 9);
    ctx.fillStyle = '#ff5a3c'; ctx.fillRect(bx, by, bw * e.hp / e.maxhp, 5);
  }
}
// tank tracks: road wheels spin and track links scroll with the hull's movement
function drawTreads(e) {
  const k = e.d.h / 219, x0 = e.x - camX - 120 * k, y0 = e.y - 32 * k, w = 240 * k, sc = (e.tread || 0);
  ctx.save(); ctx.strokeStyle = 'rgba(30,24,18,.55)'; ctx.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    const cx = x0 + 30 * k + i * 36 * k, r = 13 * k, an = sc / r;
    ctx.beginPath(); ctx.moveTo(cx + Math.cos(an) * r, y0 + Math.sin(an) * r); ctx.lineTo(cx - Math.cos(an) * r, y0 - Math.sin(an) * r); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(25,20,15,.6)';
  for (let i = 0; i < 18; i++) { const tx = x0 + (((i * 14 * k - sc) % w) + w) % w; ctx.fillRect(tx, y0 + 18 * k, 5 * k, 6 * k); }
  ctx.restore();
}
function drawGeneral(e) {
  const intro = e.state === 'intro' ? clamp(e.introT / 2.2, 0, 1) : 0;
  const rise = intro * 320, rage = e.hp < e.maxhp * 0.5;
  const x = e.x, wallTop = GY - 118;
  const anim = e.state === 'spray' ? Math.sin(e.st * 20) * 0.02 : Math.sin(W.t * 2) * 0.02;
  ctx.save();
  ctx.beginPath(); ctx.rect(x - camX - 400, -100, 800, wallTop + 30 + 100); ctx.clip();
  void anim; ensureRig(e); poseEnemy(e, DT);
  const T0 = ctx.getTransform(), gy0 = e.y;
  e.y = gy0 + 32 + rise + Math.sin(W.t * 2.2) * 5;
  drawRigActor(e, curBase(), camX, { flash: e.flash > 0 && Math.floor(W.t * 30) % 2 === 0, rage });
  e.y = gy0; ctx.setTransform(T0);
  ctx.restore();
  // fortress parapet in front of the general (stone texture from the castle painting)
  const gi = IMG.castle_ground, x0 = x - camX - 330, w = 660;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x0, GY + 10); ctx.lineTo(x0, wallTop + 30);
  for (let i = 0; i < 6; i++) { const mx = x0 + i * (w / 6); ctx.lineTo(mx, wallTop); ctx.lineTo(mx + w / 12, wallTop); ctx.lineTo(mx + w / 12, wallTop + 30); ctx.lineTo(mx + w / 6, wallTop + 30); }
  ctx.lineTo(x0 + w, GY + 10); ctx.closePath(); ctx.clip();
  const stone = ctx.createLinearGradient(0, wallTop, 0, GY + 10);
  stone.addColorStop(0, '#a47457'); stone.addColorStop(1, '#503a38');
  ctx.fillStyle = stone; ctx.fillRect(x0, wallTop, w, GY + 10 - wallTop);
  ctx.drawImage(gi, 120, 135, Math.min(gi.width - 120, w / 0.8), Math.min(gi.height - 135, 160),
    x0, wallTop, w, GY + 10 - wallTop);
  ctx.fillStyle = 'rgba(70,40,30,.35)'; ctx.fillRect(x0, wallTop, w, 200);
  ctx.strokeStyle = 'rgba(30,18,12,.6)'; ctx.lineWidth = 3;
  for (let r = 0; r < 4; r++) { ctx.beginPath(); ctx.moveTo(x0, wallTop + 30 + r * 40); ctx.lineTo(x0 + w, wallTop + 30 + r * 40); ctx.stroke(); }
  ctx.restore();
  // war banners
  for (const bx of [x0 + 40, x0 + w - 70]) {
    ctx.fillStyle = '#8f1d16'; ctx.fillRect(bx, wallTop + 34, 34, 90);
    ctx.fillStyle = '#e8c070'; ctx.beginPath(); ctx.arc(bx + 17, wallTop + 70, 9, 0, 7); ctx.fill();
    ctx.fillStyle = '#8f1d16'; ctx.beginPath(); ctx.moveTo(bx, wallTop + 124); ctx.lineTo(bx + 17, wallTop + 110); ctx.lineTo(bx + 34, wallTop + 124); ctx.fill();
  }
}
function drawMech(v) {
  if (!v.rig) { v.rig = new PartRig('mech', 192); v.rigKey = 'mech'; }
  shadow(v.x, v.y, 120);
  const T = ctx.getTransform();
  drawRigActor(v, curBase(), camX, { flash: v.flash > 0 ? 1 : 0 });
  ctx.setTransform(T);
  const p = W.player;
  if (!v.driver && p.dead <= 0 && !p.vehicle && Math.abs(v.x - p.x) < 220) {
    const t = Math.sin(W.t * 6) * 4;
    label(v.x - camX, v.y - 215 + t, Game.touch ? 'TAP ⚙ TO RIDE' : 'PRESS E TO RIDE', '#9ff', 18);
  }
}
function drawHero(p) {
  if (p.vehicle) return;
  if (p.dead <= 0) shadow(p.x, p.y, 58);
  const invAlpha = p.inv > 0 && p.dead <= 0 ? 0.76 + 0.24 * Math.abs(Math.cos(p.inv * 14)) : undefined;
  const T = ctx.getTransform(), base = curBase();
  const a = p.dead > 0 ? clamp(p.dead / 0.4, 0, 1) : invAlpha;
  p.rig.draw(ctx, base, IMG['rig_' + p.key], IMG['rig_' + p.key + '_d'], p.x - camX, p.y, p.face, a);
  if (p.flash > 0) { ctx.globalAlpha = 0.32; p.rig.draw(ctx, base, IMG['rig_' + p.key + '_w'], IMG['rig_' + p.key + '_w'], p.x - camX, p.y, p.face); ctx.globalAlpha = 1; }
  ctx.setTransform(T);
  if (Game.showHitboxes && p.dead <= 0) { const b = box(p); ctx.strokeStyle = '#ff0'; ctx.lineWidth = 2; ctx.strokeRect(b.x - camX, b.y, b.w, b.h); }
  if (p.muzzleT > 0 && p.dead <= 0) { const o = muzzle(p); flash(o.x - camX, o.y, 22); }
}
function flash(x, y, r) { ctx.drawImage(FX.flash, x - r, y - r, r * 2, r * 2); }
function drawShots() {
  ctx.lineCap = 'round';
  for (const b of W.pb) {
    const x = b.x - camX, y = b.y;
    if (b.kind === 'bullet') {
      const tx = x - b.vx * 0.018, ty = y - b.vy * 0.018;
      ctx.strokeStyle = 'rgba(255,190,60,.55)'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(x, y); ctx.stroke();
      ctx.strokeStyle = '#fffbe0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(x, y); ctx.stroke();
    } else if (b.kind === 'plasma') {
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(b.vy, b.vx)); ctx.drawImage(FX.plasma, -24, -14, 48, 28); ctx.restore();
    } else if (b.kind === 'rocket') drawRocket(x, y, Math.atan2(b.vy, b.vx), '#5d6b3a');
    else if (b.kind === 'grenade') drawGrenade(x, y, b.rot, 1);
    else if (b.kind === 'shell') { ctx.fillStyle = '#3b3f45'; ctx.beginPath(); ctx.ellipse(x, y, 14, 8, Math.atan2(b.vy, b.vx), 0, 7); ctx.fill(); flash(x - Math.sign(b.vx) * 14, y, 12); }
  }
  for (const b of W.eb) {
    const x = b.x - camX, y = b.y;
    if (b.kind === 'bullet') {
      ctx.drawImage(FX.ebul, x - 12, y - 12, 24, 24);
    } else if (b.kind === 'rocket' || b.kind === 'mortar') drawRocket(x, y, Math.atan2(b.vy, b.vx), '#7b2a1e');
    else if (b.kind === 'shell') { ctx.fillStyle = '#2a2a2e'; ctx.beginPath(); ctx.ellipse(x, y, 15, 9, Math.atan2(b.vy, b.vx), 0, 7); ctx.fill(); ctx.fillStyle = '#ff7a3a'; ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill(); }
    else if (b.kind === 'grenade') drawGrenade(x, y, b.rot, b.big ? 1.7 : 1);
    else if (b.kind === 'bomb') { ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(b.vy, b.vx) - Math.PI / 2); ctx.fillStyle = '#3d4436'; ctx.beginPath(); ctx.ellipse(0, 0, 10, 17, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#25291f'; ctx.fillRect(-9, -26, 18, 8); ctx.fillStyle = '#c33'; ctx.fillRect(-10, 2, 20, 3); ctx.restore(); }
    else if (b.kind === 'shock') {
      const g = ctx.createRadialGradient(x, y + 20, 4, x, y + 20, 46); g.addColorStop(0, 'rgba(255,240,180,.95)'); g.addColorStop(0.5, 'rgba(255,150,40,.7)'); g.addColorStop(1, 'rgba(255,80,20,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y + 10, 38, 34, 0, Math.PI, 0); ctx.fill();
    }
  }
}
function drawRocket(x, y, a, col) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  flash(-16, 0, 12 + Math.sin(W.t * 71) * 2);
  ctx.fillStyle = col; ctx.fillRect(-14, -5, 22, 10);
  ctx.fillStyle = '#c8362a'; ctx.beginPath(); ctx.moveTo(8, -5); ctx.lineTo(17, 0); ctx.lineTo(8, 5); ctx.fill();
  ctx.fillStyle = '#2a2a24'; ctx.beginPath(); ctx.moveTo(-14, -5); ctx.lineTo(-19, -9); ctx.lineTo(-10, -5); ctx.moveTo(-14, 5); ctx.lineTo(-19, 9); ctx.lineTo(-10, 5); ctx.fill();
  ctx.restore();
}
function drawGrenade(x, y, rot, s) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0); ctx.scale(s, s);
  ctx.fillStyle = '#4f5f2c'; ctx.beginPath(); ctx.ellipse(0, 0, 8, 10, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#2e3a17'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(8, 0); ctx.moveTo(0, -10); ctx.lineTo(0, 10); ctx.stroke();
  ctx.fillStyle = '#9a9a8a'; ctx.fillRect(-3, -14, 6, 5);
  ctx.restore();
}
function drawParticles() {
  for (const q of W.parts) {
    const x = q.x - camX;
    if (x < -100 || x > View.w + 100) continue;
    const a = clamp(q.life / q.max, 0, 1);
    switch (q.k) {
      case 'dust': ctx.fillStyle = `rgba(215,180,130,${0.5 * a})`; ctx.beginPath(); ctx.arc(x, q.y, q.s * (1.6 - a), 0, 7); ctx.fill(); break;
      case 'smoke': ctx.fillStyle = `rgba(80,74,70,${0.45 * a})`; ctx.beginPath(); ctx.arc(x, q.y, q.s, 0, 7); ctx.fill(); break;
      case 'fire': ctx.fillStyle = `rgba(255,${120 + 100 * a | 0},40,${a})`; ctx.beginPath(); ctx.arc(x, q.y, q.s * a, 0, 7); ctx.fill(); break;
      case 'spark': ctx.strokeStyle = q.c; ctx.lineWidth = 2; ctx.globalAlpha = a; ctx.beginPath(); ctx.moveTo(x, q.y); ctx.lineTo(x - q.vx * 0.03, q.y - q.vy * 0.03); ctx.stroke(); ctx.globalAlpha = 1; break;
      case 'debris': ctx.save(); ctx.translate(x, q.y); ctx.rotate(q.rot); ctx.globalAlpha = a; ctx.fillStyle = q.c; ctx.fillRect(-q.s / 2, -q.s / 2, q.s, q.s * 0.7); ctx.restore(); break;
      case 'star': star(x, q.y, q.s, '#ffe066', a); break;
    }
  }
  for (const f of W.fx) {
    if (f.k === 'exp') {
      const fi = Math.min(FX.exN - 1, Math.floor(f.t / 0.75 * FX.exN));
      ctx.drawImage(FX.explosion, fi * FX.exS, 0, FX.exS, FX.exS, f.x - camX - f.s / 2, f.y - f.s / 2, f.s, f.s);
    } else if (f.k === 'marker') {
      const x = f.x - camX, on = Math.floor(f.t * 10) % 2;
      ctx.strokeStyle = on ? '#ff3b2f' : '#ffd23f'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(x, f.y - 4, 34, 9, 0, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - 44, f.y - 4); ctx.lineTo(x + 44, f.y - 4); ctx.stroke();
    }
  }
}
function star(x, y, r, c, a) {
  ctx.globalAlpha = a; ctx.fillStyle = c; ctx.beginPath();
  for (let i = 0; i < 10; i++) { const rr = i % 2 ? r * 0.45 : r, an = i * Math.PI / 5 - Math.PI / 2; ctx.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr); }
  ctx.fill(); ctx.globalAlpha = 1;
}
function drawPickups() {
  const C = { H: ['#ff8a3d', 'H'], S: ['#4fd1ff', 'S'], R: ['#ff4f6a', 'R'], G: ['#9be15d', 'G'], hp: ['#ff5f7e', '+'] };
  for (const k of W.pickups) {
    if (k.t > 11 && Math.floor(k.t * 10) % 2) continue;
    const x = k.x - camX, y = k.y - 4 + (k.onGround ? Math.sin(k.t * 5) * 3 - 3 : 0);
    ctx.drawImage(IMG.crate, x - 30, y - 30, 60, 30);
    const [c, t] = C[k.type];
    ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.beginPath(); ctx.arc(x, y - 42, 17, 0, 7); ctx.fill();
    ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y - 42, 14, 0, 7); ctx.fill();
    label(x, y - 34, t, '#fff', 20);
  }
}
function label(x, y, t, c, size, align) {
  ctx.font = `900 ${size}px "Trebuchet MS", "Arial Black", system-ui, sans-serif`;
  ctx.textAlign = align || 'center';
  ctx.lineWidth = Math.max(3, size / 5); ctx.strokeStyle = 'rgba(20,12,6,.95)'; ctx.lineJoin = 'round';
  ctx.strokeText(t, x, y); ctx.fillStyle = c; ctx.fillText(t, x, y);
}
function drawPopups() { for (const u of W.popups) { ctx.globalAlpha = clamp(1.3 - u.t, 0, 1); label(u.x - camX, u.y, u.text, u.color, 22); } ctx.globalAlpha = 1; }

// ---------- HUD ----------
function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function drawHUD() {
  // scale the HUD up on small (phone) screens so it stays readable
  const cpl = View.k / View.dpr, hs = clamp(0.8 / cpl, 1, 1.5);
  ctx.save(); ctx.scale(hs, hs);
  const HW = View.hudW / hs, HV = VH / hs;
  const p = W.player, sx = 16, sy = 14;
  // portrait
  ctx.fillStyle = 'rgba(16,20,28,.72)'; roundRect(sx, sy, 330, 92, 12); ctx.fill();
  ctx.strokeStyle = '#ffcf6a'; ctx.lineWidth = 2; ctx.stroke();
  ctx.save(); roundRect(sx + 8, sy + 8, 76, 76, 10); ctx.clip(); ctx.drawImage(IMG['face_' + p.key], sx + 8, sy + 8, 76, 76); ctx.restore();
  ctx.strokeStyle = '#ffcf6a'; roundRect(sx + 8, sy + 8, 76, 76, 10); ctx.stroke();
  label(sx + 96, sy + 30, p.def.name, '#ffd36b', 20, 'left');
  label(sx + 318, sy + 30, '♥×' + W.lives, '#fff', 18, 'right');
  // health segments
  for (let i = 0; i < p.maxhp; i++) {
    const w = Math.min(26, 216 / p.maxhp - 4), x = sx + 96 + i * (w + 4);
    ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(x, sy + 40, w, 14);
    ctx.fillStyle = i < p.hp ? (p.hp <= 2 ? '#ff4d4d' : '#5dea6a') : '#3a3f48'; ctx.fillRect(x + 2, sy + 42, w - 4, 10);
  }
  const wp = WEAPONS[p.weapon];
  label(sx + 96, sy + 78, wp.label + ' ' + (p.ammo === Infinity ? '∞' : p.ammo), '#9fe8ff', 17, 'left');
  label(sx + 318, sy + 78, '💣 ' + p.grenades, '#ffe08a', 17, 'right');
  if (p.vehicle) {
    const v = p.vehicle;
    ctx.fillStyle = 'rgba(16,20,28,.72)'; roundRect(sx, sy + 100, 330, 30, 8); ctx.fill();
    label(sx + 10, sy + 122, 'WALKER', '#9ff', 16, 'left');
    ctx.fillStyle = '#222'; ctx.fillRect(sx + 100, sy + 110, 220, 12);
    ctx.fillStyle = '#4fd1ff'; ctx.fillRect(sx + 100, sy + 110, 220 * Math.max(0, v.hp) / v.maxhp, 12);
  }
  // score
  label(HW / 2, sy + 30, String(W.score).padStart(7, '0'), '#fff', 30);
  if (W.combo > 1) label(HW / 2, sy + 58, `COMBO x${Math.min(8, W.combo)}`, '#ffde59', 20);
  // stage progress
  const pw = 230, px = HW - pw - 30 - 80 / (cpl * hs);
  label(px + pw, sy + 22, `${W.lvl.index + 1}. ${W.lvl.def.name}`, '#ffd36b', 17, 'right');
  ctx.fillStyle = 'rgba(0,0,0,.55)'; roundRect(px, sy + 32, pw, 12, 6); ctx.fill();
  const prog = clamp(p.x / W.lvl.arenaStart, 0, 1);
  ctx.fillStyle = '#ffb347'; roundRect(px, sy + 32, Math.max(12, pw * prog), 12, 6); ctx.fill();
  ctx.fillStyle = '#ff4a3a'; ctx.beginPath(); ctx.arc(px + pw, sy + 38, 9, 0, 7); ctx.fill();
  // boss bar
  if (W.boss && W.bossState === 'fight') {
    const b = W.boss, bw = Math.min(560, HW * 0.5), bx = HW / 2 - bw / 2, by = Game.touch ? 112 : HV - 52;
    ctx.fillStyle = 'rgba(16,10,10,.78)'; roundRect(bx - 10, by - 30, bw + 20, 52, 10); ctx.fill();
    label(HW / 2, by - 8, b.d.title, '#ff9a7a', 17);
    ctx.fillStyle = '#2a1a1a'; ctx.fillRect(bx, by, bw, 14);
    const g = ctx.createLinearGradient(bx, 0, bx + bw, 0); g.addColorStop(0, '#ff3b2f'); g.addColorStop(1, '#ffb13b');
    ctx.fillStyle = g; ctx.fillRect(bx, by, bw * Math.max(0, b.hp) / b.maxhp, 14);
  }
  if (W.goT > 0 && Math.floor(W.goT * 3) % 2 === 0) { label(HW - 120, HV * 0.45, 'GO', '#ffde59', 46); label(HW - 60, HV * 0.45, '➜', '#ffde59', 46); }
  // banner
  if (W.bannerT > 0) {
    const a = clamp(Math.min(W.bannerT, 3.2 - W.bannerT) * 2, 0, 1);
    ctx.globalAlpha = a;
    const warn = W.banner === 'WARNING!';
    const bw = Math.min(590, HW * 0.72), by = warn && Game.touch ? 150 : 110;
    ctx.fillStyle = warn ? 'rgba(108,24,20,.80)' : 'rgba(18,24,32,.78)';
    roundRect((HW - bw) / 2, by, bw, 79, 10); ctx.fill();
    label(HW / 2, by + 33, W.banner, warn ? '#ff9a78' : '#ffd36b', 30);
    label(HW / 2, by + 61, W.bannerSub, '#fff', 17);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  // contextual touch button for riding the walker
  if (Game.touch) {
    const show = !!p.vehicle || W.vehicles.some(v => !v.driver && Math.abs(v.x - p.x) < 220);
    if (show !== Game.useShown) { Game.useShown = show; const u = document.querySelector('[data-btn=use]'); if (u) u.hidden = !show; }
  }
}

function render() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0d1117'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (!W) return;
  ctx.setTransform(View.wk, 0, 0, View.wk, View.ox, -View.crop * View.wk);
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, View.w, VH); ctx.clip();
  const sh = reduceMotion ? 0 : Math.min(5, W.shake) * 0.62;
  camX = W.cam.x + (sh ? Math.sin(W.t * 103) * sh : 0);
  ctx.translate(0, sh ? Math.cos(W.t * 91) * sh * 0.50 : 0);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'medium';
  drawBackground();
  drawProps(false);
  drawGround();
  drawCaveCeilings();
  drawFlags();
  for (const v of W.vehicles) if (!v.driver) drawMech(v);
  drawPickups();
  for (const e of W.enemies) if (e.d.boss) drawEnemy(e);
  for (const e of W.enemies) if (!e.d.boss) drawEnemy(e);
  if (W.player.vehicle) drawMech(W.player.vehicle);
  drawHero(W.player);
  drawShots();
  drawParticles();
  drawAmbient(true);
  caveDarkness();
  drawProps(true);
  drawPopups();
  ctx.restore();
  ctx.setTransform(View.k, 0, 0, View.k, View.hox, 0);
  drawHUD();
}
