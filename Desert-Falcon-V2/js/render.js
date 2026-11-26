'use strict';
// ---------- rendering ----------
const SF = VH / 941;          // background painting scale
const SG = 0.8;               // ground texture scale
let camX = 0;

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
  drawTiled(IMG[bg + '_mid'], 0.32, m.mid_y * SF, SF);
  for (const z of W.lvl.zones) {
    const a = z.kind === 'cave' ? 1 : zoneAlpha(z, undefined, 350);
    if (a <= 0 || z.x0 - camX > View.w + 200 || z.x1 - camX < -200) continue;
    if (z.kind === 'jungle') {
      ctx.fillStyle = `rgba(28,96,40,${0.28 * a})`; ctx.fillRect(0, 0, View.w, VH);
      ctx.fillStyle = `rgba(255,230,140,${0.08 * a})`; ctx.fillRect(0, 0, View.w, VH * 0.4);
    } else if (z.kind === 'cave') {
      const x0 = z.x0 - camX, x1 = z.x1 - camX, E = 160;
      const g = ctx.createLinearGradient(x0 - E, 0, x1 + E, 0), L = x1 - x0 + 2 * E;
      g.addColorStop(0, 'rgba(14,9,12,0)'); g.addColorStop(E / L, 'rgba(14,9,12,.9)');
      g.addColorStop(1 - E / L, 'rgba(14,9,12,.9)'); g.addColorStop(1, 'rgba(14,9,12,0)');
      ctx.fillStyle = g; ctx.fillRect(Math.max(0, x0 - E), 0, Math.min(View.w, x1 + E) - Math.max(0, x0 - E), VH);
    }
  }
}
function drawPalm(x, y, s, fg) {
  const H = 300 * s, lean = (Math.sin(x * 0.013) * 0.5 + 0.2) * 60 * s;
  const sway = Math.sin(W.t * 1.3 + x) * 4 * s;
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
  ctx.save(); ctx.translate(tx, ty + ch * 0.18); ctx.rotate(Math.sin(W.t * 1.1 + x) * 0.03);
  ctx.drawImage(im, -cw / 2, -ch * 0.6, cw, ch); ctx.restore();
  if (fg) { /* foreground palms are drawn darker for depth */ }
}
function drawProps(fgPass) {
  for (const p of W.lvl.props) {
    if (p.type === 'mech') continue;
    if (!!p.fg !== fgPass) continue;
    const par = fgPass ? 1.25 : 1;
    const sx = p.x - camX * par + (fgPass ? 260 : 0);
    if (sx < -400 || sx > View.w + 400) continue;
    if (p.type === 'palm') {
      if (fgPass) { ctx.save(); ctx.globalAlpha = 0.95; drawPalm(sx, VH + 40, (p.s || 1) * 1.5, true); ctx.fillStyle = 'rgba(20,14,8,.25)'; ctx.restore(); }
      else drawPalm(sx, p.y + 4, p.s || 1);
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
      const im = s.flash > 0 ? IMG.crate_w : IMG.crate;
      ctx.drawImage(im, x0 - 2, s.y - 4, s.w + 4, s.h + 6);
      if (s.flash > 0) s.flash -= DT;
      continue;
    }
    ctx.save();
    ctx.beginPath(); ctx.rect(x0, s.y - surf - 40, s.w, VH - s.y + surf + 60); ctx.clip();
    const top = s.y - surf;
    let k = Math.floor(s.x / tw);
    for (let wx = k * tw; wx < s.x + s.w; wx += tw, k++) {
      const dx = wx - camX;
      for (let row = 0, y = top; y < VH; row++, y += th - 2) {
        ctx.save(); ctx.translate(dx + ((k & 1) ? tw : 0), y + (row & 1 ? th : 0));
        ctx.scale((k & 1) ? -1 : 1, row & 1 ? -1 : 1);
        ctx.drawImage(gi, 0, 0, tw + 1, th);
        ctx.restore();
      }
    }
    // shaded cliff edges where the block meets a pit or a lower block
    const g1 = ctx.createLinearGradient(x0, 0, x0 + 34, 0); g1.addColorStop(0, 'rgba(25,14,8,.75)'); g1.addColorStop(1, 'rgba(25,14,8,0)');
    ctx.fillStyle = g1; ctx.fillRect(x0, s.y - 4, 34, VH);
    const g2 = ctx.createLinearGradient(x0 + s.w - 34, 0, x0 + s.w, 0); g2.addColorStop(0, 'rgba(25,14,8,0)'); g2.addColorStop(1, 'rgba(25,14,8,.75)');
    ctx.fillStyle = g2; ctx.fillRect(x0 + s.w - 34, s.y - 4, 34, VH);
    ctx.restore();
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
  const y = p.y, w = p.w;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x0 - 6, y - 40); ctx.lineTo(x0 + w + 6, y - 40); ctx.lineTo(x0 + w + 6, y + 14);
  ctx.lineTo(x0 + w * 0.86, y + 44); ctx.lineTo(x0 + w * 0.7, y + 30); ctx.lineTo(x0 + w * 0.52, y + 70);
  ctx.lineTo(x0 + w * 0.34, y + 36); ctx.lineTo(x0 + w * 0.16, y + 52); ctx.lineTo(x0 - 6, y + 16); ctx.closePath();
  ctx.clip();
  const srcX = (p.x * 0.7) % (gi.width - w / SG - 2);
  ctx.drawImage(gi, srcX, 0, (w + 12) / SG, 130 / SG, x0 - 6, y - surf, w + 12, 130);
  const g = ctx.createLinearGradient(0, y, 0, y + 70); g.addColorStop(0, 'rgba(20,10,5,0)'); g.addColorStop(1, 'rgba(20,10,5,.7)');
  ctx.fillStyle = g; ctx.fillRect(x0 - 6, y, w + 12, 72);
  ctx.restore();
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
  const bg = W.lvl.def.bg, gi = ceilingTex(bg);
  const tw = gi.width * SG, th = gi.height * SG;
  for (const z of W.lvl.zones) {
    if (z.kind !== 'cave') continue;
    const x0 = z.x0 - camX, x1 = z.x1 - camX;
    if (x0 > View.w || x1 < 0) continue;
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
function drawEnemy(e) {
  const d = e.d, moving = Math.abs(e.vx) > 12 && e.onGround;
  let rot = 0, dy = 0, sx = 1, sy = 1, alpha;
  const a = e.anim;
  if (moving) { dy = -Math.abs(Math.sin(a * 10)) * 5; rot = Math.sin(a * 10) * 0.035; sy = 1 + Math.sin(a * 20) * 0.02; }
  else { sy = 1 + Math.sin(a * 3) * 0.015; }
  if (e.state === 'atk') { rot += e.face * 0.07; }
  let h = d.h, img = d.img, x = e.x, y = e.y;
  if (e.dead) { rot = e.rot; alpha = clamp(2.5 - e.dead, 0, 1); }
  if (!e.dead && !e.fly) shadow(e.x, e.y, e.w * 1.1);
  switch (e.type) {
    case 'dog': if (moving || !e.onGround) { rot = Math.sin(a * 18) * 0.07 + (e.onGround ? 0 : -e.face * 0.2); dy = -Math.abs(Math.sin(a * 18)) * 7; } break;
    case 'para': rot = Math.sin(e.t * 1.6) * 0.08; break;
    case 'jetpack': rot = e.vx / 1400; dy = Math.sin(a * 5) * 3; if (!e.dead) shadow(e.x, e.y, 50); break;
    case 'heli': case 'gunship': rot = clamp(e.vx / 1300, -0.25, 0.25) * (e.face); dy = Math.sin(a * 3) * 4; if (!e.dead) shadow(e.x, e.y + 400, e.w); break;
    case 'jeep': if (Math.abs(e.vx) > 20) { dy = Math.sin(a * 30) * 2; rot = Math.sin(a * 13) * 0.012; } break;
    case 'robot': case 'warlord': if (moving) { dy = -Math.abs(Math.sin(a * 6)) * 8; rot = Math.sin(a * 6) * 0.04; } if (e.state === 'atk' || e.state === 'gatling') dy += Math.sin(a * 60) * 1.5; break;
    case 'tank': dy = Math.sin(a * 40) * (Math.abs(e.vx) > 10 ? 1.5 : 0.3); if (e.state === 'cannon' && e.st % 0.55 < 0.1) sx = 1.02; break;
  }
  if (e.type === 'general') { drawGeneral(e); return; }
  if (e.type === 'grenadier') {
    drawSprite(img, x, y + 14 + dy, h, e.face, { rot, sx, sy, flash: e.flash > 0, alpha });
    if (!e.dead) ctx.drawImage(IMG.crate, x - camX - 56, y - 50, 112, 54);
    return;
  }
  const rage = e.d.boss && e.hp < e.maxhp * 0.5 && !e.dead;
  drawSprite(img, x, y + dy, h, e.face, { rot, sx, sy, flash: e.flash > 0 && Math.floor(W.t * 30) % 2 === 0, alpha, rage });
  if ((e.type === 'heli' || e.type === 'gunship') && !e.dead) {
    // rotor blur
    const rw = e.type === 'gunship' ? 300 : 180, ry = y - h * 0.93 + dy;
    ctx.fillStyle = `rgba(230,230,220,${0.18 + Math.random() * 0.12})`;
    ctx.beginPath(); ctx.ellipse(x - camX + e.face * 10, ry, rw, 7, rot, 0, 7); ctx.fill();
  }
  // small hp bar for tough enemies
  if (!e.dead && !d.boss && e.maxhp >= 10 && e.hp < e.maxhp) {
    const bw = 80, bx = x - camX - bw / 2, by = y - h - 14;
    ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(bx - 2, by - 2, bw + 4, 9);
    ctx.fillStyle = '#ff5a3c'; ctx.fillRect(bx, by, bw * e.hp / e.maxhp, 5);
  }
}
function drawGeneral(e) {
  const intro = e.state === 'intro' ? clamp(e.introT / 2.2, 0, 1) : 0;
  const rise = intro * 320, rage = e.hp < e.maxhp * 0.5;
  const x = e.x, wallTop = GY - 150;
  const anim = e.state === 'spray' ? Math.sin(e.st * 20) * 0.02 : Math.sin(W.t * 2) * 0.02;
  ctx.save();
  ctx.beginPath(); ctx.rect(x - camX - 400, -100, 800, wallTop + 30 + 100); ctx.clip();
  drawSprite('general', x, e.y + 60 + rise + Math.sin(W.t * 2.2) * 5, EDEF.general.h, -1, { rot: anim, flash: e.flash > 0 && Math.floor(W.t * 30) % 2 === 0, rage });
  ctx.restore();
  // fortress parapet in front of the general (stone texture from the castle painting)
  const gi = IMG.castle_ground, x0 = x - camX - 330, w = 660;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x0, GY + 10); ctx.lineTo(x0, wallTop + 30);
  for (let i = 0; i < 6; i++) { const mx = x0 + i * (w / 6); ctx.lineTo(mx, wallTop); ctx.lineTo(mx + w / 12, wallTop); ctx.lineTo(mx + w / 12, wallTop + 30); ctx.lineTo(mx + w / 6, wallTop + 30); }
  ctx.lineTo(x0 + w, GY + 10); ctx.closePath(); ctx.clip();
  ctx.drawImage(gi, 200, 60, w / 0.8, 260, x0, wallTop, w, 210);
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
  const moving = Math.abs(v.vx) > 15 && v.onGround;
  const dy = moving ? -Math.abs(Math.sin(v.anim * 9)) * 7 : 0, rot = moving ? Math.sin(v.anim * 9) * 0.035 : 0;
  shadow(v.x, v.y, 120);
  drawSprite('mech', v.x, v.y + dy, 190, v.face, { rot, flash: v.flash > 0 });
  const p = W.player;
  if (!v.driver && p.dead <= 0 && !p.vehicle && Math.abs(v.x - p.x) < 220) {
    const t = Math.sin(W.t * 6) * 4;
    label(v.x - camX, v.y - 215 + t, Game.touch ? 'TAP ⚙ TO RIDE' : 'PRESS E TO RIDE', '#9ff', 18);
  }
}
function drawHero(p) {
  if (p.vehicle) return;
  const meta = ASSET_META.heroes[p.key];
  let anim = 'idle', fi = 0;
  if (p.dead > 0) anim = 'hurt';
  else if (Game.state === 'clear' || (W.bossState === 'dead' && W.clearT < 2.5)) anim = 'win';
  else if (p.hurtT > 0) anim = 'hurt';
  else if (!p.onGround) { anim = 'jump'; fi = p.vy < 0 ? 0 : 1; }
  else if (p.crouch) { anim = 'crouch'; fi = Math.abs(p.vx) > 30 ? Math.floor(p.anim * 10) : 0; }
  else if (Math.abs(p.vx) > 40) { anim = 'run'; fi = Math.floor(p.anim * Math.abs(p.vx) / 30); }
  else { fi = Math.floor(p.anim * 7); }
  const list = meta.anims[anim], idx = list[fi % list.length];
  const sx = (idx % meta.cols) * meta.fw, sy = Math.floor(idx / meta.cols) * meta.fh;
  const sc = 0.5, dw = meta.fw * sc, dh = meta.fh * sc;
  if (p.dead <= 0) shadow(p.x, p.y, 60);
  if (p.inv > 0 && p.dead <= 0 && Math.floor(p.inv * 20) % 2 === 0) return;
  ctx.save();
  ctx.translate(p.x - camX - p.face * p.recoil, p.y + (anim === 'win' ? -Math.abs(Math.sin(W.t * 5)) * 18 : 0));
  if (p.dead > 0) ctx.rotate(-p.face * (1.6 - p.dead) * 1.2);
  ctx.scale(p.face, 1);
  ctx.drawImage(IMG['hero_' + p.key], sx, sy, meta.fw, meta.fh, -dw / 2, -meta.foot * sc, dw, dh);
  if (p.flash > 0) { ctx.globalAlpha = 0.6; ctx.drawImage(IMG['hero_' + p.key + '_w'], sx, sy, meta.fw, meta.fh, -dw / 2, -meta.foot * sc, dw, dh); }
  ctx.restore();
  if (p.muzzleT > 0) { const o = muzzle(p); flash(o.x - camX, o.y, 22); }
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
  flash(-16, 0, 10 + Math.random() * 5);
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
    const x = q.x - camX, a = clamp(q.life / q.max, 0, 1);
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
  const HW = View.w / hs, HV = VH / hs;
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
  // banner
  if (W.bannerT > 0) {
    const a = clamp(Math.min(W.bannerT, 3.2 - W.bannerT) * 2, 0, 1);
    ctx.globalAlpha = a;
    const warn = W.banner === 'WARNING!';
    ctx.fillStyle = warn ? 'rgba(120,10,10,.55)' : 'rgba(10,14,22,.55)'; ctx.fillRect(0, HV * 0.34, HW, 120);
    label(HW / 2, HV * 0.34 + 66, W.banner, warn ? '#ff5a45' : '#ffd36b', 58);
    label(HW / 2, HV * 0.34 + 102, W.bannerSub, '#fff', 22);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  // contextual touch button for riding the walker
  if (Game.touch) {
    const show = !!p.vehicle || W.vehicles.some(v => !v.driver && Math.abs(v.x - p.x) < 220);
    if (show !== Game.useShown) { Game.useShown = show; document.querySelector('[data-btn=use]').hidden = !show; }
  }
}

function render() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0d1117'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (!W) return;
  ctx.setTransform(View.k, 0, 0, View.k, View.ox, 0);
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, View.w, VH); ctx.clip();
  const sh = W.shake;
  camX = W.cam.x + (sh ? rnd(-sh, sh) : 0);
  ctx.translate(0, sh ? rnd(-sh, sh) * 0.6 : 0);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  drawBackground();
  drawProps(false);
  drawGround();
  drawCaveCeilings();
  for (const v of W.vehicles) if (!v.driver) drawMech(v);
  drawPickups();
  for (const e of W.enemies) if (e.d.boss) drawEnemy(e);
  for (const e of W.enemies) if (!e.d.boss) drawEnemy(e);
  if (W.player.vehicle) drawMech(W.player.vehicle);
  drawHero(W.player);
  drawShots();
  drawParticles();
  drawProps(true);
  caveDarkness();
  drawPopups();
  ctx.restore();
  ctx.setTransform(View.k, 0, 0, View.k, View.ox, 0);
  drawHUD();
}
