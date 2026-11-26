// Real play-test bot. NO god mode, NO extra lives, normal damage: the bot only presses keys
// (it reads the world state to decide, like a human looking at the screen).
// On game over it uses the in-game "Continue from checkpoint" button, exactly as a player would.
// usage: node tests/bot.js <url> <outdir> <hero> [stages=0,1,2,3] [video]
const { chromium } = require('playwright');
const fs = require('fs');
const [url, out, hero = 'raven', stagesArg = '0,1,2,3', video] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const LIMIT = 420; // seconds per stage before declaring it failed

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: video ? { dir: out, size: { width: 960, height: 540 } } : undefined });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push((e.stack || e.message).split('\n').slice(0, 4).join(' | ')));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url);
  await page.waitForFunction(() => window.__DF && window.__DF.Game.state === 'menu', null, { timeout: 30000 });
  const results = []; let viaNext = -1, transitions = 0, emptyT = 0;
  const K = page.keyboard, held = {};
  const set = async (k, on) => { if (!!held[k] === on) return; held[k] = on; if (on) await K.down(k); else await K.up(k); };
  const tap = async (k, ms = 90) => { await K.down(k); await page.waitForTimeout(ms); await K.up(k); held[k] = false; };

  for (const st of stagesArg.split(',').map(Number)) {
    if (viaNext === st) {
      // consecutive mission: use the real "NEXT MISSION" button on the results screen (tests the transition)
      await page.waitForSelector('#btn-next', { state: 'visible', timeout: 15000 });
      await page.click('#btn-next'); transitions++;
    } else {
      // start the mission through the real menu flow
      await page.evaluate(() => { window.__DF.Game.state = 'menu'; window.__DF.Game.show('menu'); });
      await page.click('#btn-play'); await page.waitForTimeout(300);
      await page.click(`.hero[data-hero="${hero}"]`);
      await page.evaluate(i => { window.__DF.Game.unlocked = 4; document.querySelectorAll('.mission').forEach(b => b.disabled = false); }, st);
      await page.click(`.mission[data-i="${st}"]`);
      await page.click('#btn-start');
    }
    const t0 = Date.now(); let continues = 0, minFps = 99, fpsSum = 0, fpsN = 0, lastX = -1e9, lastProg = Date.now(), stuck = 0, result = 'timeout';
    let deaths = 0, hits = 0, cps = new Set(), shot = 0;
    while ((Date.now() - t0) / 1000 < LIMIT) {
      const s = await page.evaluate(() => {
        const D = window.__DF, W = D.W, G = D.Game;
        if (!W) return { state: G.state };
        const p = W.player, q = p.vehicle || p, f = p.face;
        const en = W.enemies.filter(e => !e.dead && !e.remove && e.x > W.cam.x - 40 && e.x < W.cam.x + 1320).map(e => ({ x: e.x, y: e.y, h: e.h, t: e.type, fly: e.fly, st: e.state, boss: !!e.d.boss }));
        const eb = W.eb.map(b => ({ x: b.x, y: b.y, vx: b.vx, vy: b.vy, k: b.kind }));
        const marks = W.fx.filter(x => x.k === 'marker').map(m => ({ x: m.x, t: m.t }));
        const ahead = x => surfaceAt(x);
        const wallAhead = W.lvl.solids.some(s => s.y < q.y - 8 && s.y > q.y - 400 && (f > 0 ? s.x > q.x && s.x < q.x + 95 : s.x + s.w < q.x && s.x + s.w > q.x - 95));
        const crateAhead = W.lvl.solids.some(s => s.crate && (f > 0 ? s.x > q.x && s.x < q.x + 160 : s.x + s.w < q.x && s.x + s.w > q.x - 160) && s.y >= q.y - 100);
        return {
          state: G.state, fps: G.fps, x: q.x, y: q.y, vx: q.vx, face: f, onG: q.onGround, hp: p.hp, dead: p.dead > 0, veh: !!p.vehicle,
          lives: W.lives, lock: !!W.lock, lockX: W.lock ? W.lock.x : null, camX: W.cam.x, viewW: View.w, boss: W.bossState, deaths: W.deaths, hits: W.hits || 0,
          pitAhead: ahead(q.x + f * 70) > 800 || ahead(q.x + f * 130) > 800, pitNow: ahead(q.x) > 800, wallAhead, crateAhead,
          en, eb, marks, cp: W.checkpoint, len: W.lvl.length, near: W.vehicles.some(v => !v.driver && Math.abs(v.x - p.x) < 90),
        };
      });
      if (s.state === 'clear' || s.state === 'victory') { result = 'CLEAR'; break; }
      if (s.state === 'over') {
        continues++; await page.screenshot({ path: `${out}/s${st}-gameover${continues}.png` });
        if (continues > 6) { result = 'gave-up'; break; }
        await page.click('#btn-continue'); await page.waitForTimeout(400); lastX = -1e9; lastProg = Date.now(); continue;
      }
      if (s.state !== 'play' || !s.x) { await page.waitForTimeout(100); continue; }
      if (s.fps) { minFps = Math.min(minFps, s.fps); fpsSum += s.fps; fpsN++; }
      deaths = s.deaths; hits = s.hits; cps.add(s.cp);
      // ---------- decide ----------
      const me = { x: s.x, y: s.y };
      const foes = s.en.filter(e => !e.boss || s.boss === 'fight');
      const nearest = foes.slice().sort((a, b) => Math.abs(a.x - me.x) - Math.abs(b.x - me.x))[0];
      let dir = 1;
      const fighting = s.lock || s.boss === 'fight';
      if (fighting && nearest) {
        // hold a firing distance from the nearest threat and face it
        const dx = nearest.x - me.x, want = nearest.boss ? 420 : nearest.t === 'saber' || nearest.t === 'dog' ? 230 : 300;
        if (Math.abs(dx) < want - 60) dir = dx > 0 ? -1 : 1; else if (Math.abs(dx) > want + 120) dir = dx > 0 ? 1 : -1; else dir = 0;
        if (dir === 0 && Math.sign(dx) !== s.face) dir = Math.sign(dx);
        if (s.lockX !== null && ((dir < 0 && me.x < s.lockX + 90) || (dir > 0 && me.x > s.lockX + s.viewW - 90))) dir = Math.sign(dx) || 1;
      } else if (nearest && nearest.x < me.x - 30 && nearest.x > me.x - 300 && !nearest.fly) dir = -1; // turn around on enemies behind
      // dodge telegraphed impact markers
      for (const m of s.marks) if (Math.abs(m.x - me.x) < 110 && m.t < 1.3) dir = m.x > me.x ? -1 : 1;
      let jump = false, aimUp = false, crouch = false;
      if (dir !== 0 && (s.pitAhead || s.wallAhead) && s.onG) jump = true;
      if (s.pitNow) jump = true;
      for (const b of s.eb) {
        const dx = b.x - me.x, approaching = Math.sign(b.vx || 0) === -Math.sign(dx) || Math.abs(dx) < 40;
        if (Math.abs(dx) < 230 && approaching && b.y > me.y - 150 && b.y < me.y + 10 && (b.k === 'bullet' || b.k === 'rocket' || b.k === 'shell' || b.k === 'shock')) {
          if (b.k === 'shock' || b.y > me.y - 70) jump = true; else if (b.y < me.y - 95) crouch = true; else jump = true;
        }
        if ((b.k === 'grenade' || b.k === 'bomb') && Math.abs(dx) < 130) dir = dx > 0 ? -1 : 1;
      }
      // flyers that are too high for level fire: get under them and shoot up
      const high = foes.filter(e => (e.fly || e.t === 'heli' || e.t === 'gunship') && e.y < me.y - 190);
      // flyers: straight up when underneath, otherwise diagonal up (hold up + move toward it at ~45 degrees)
      let diagUp = false;
      if (high.length && (fighting || high.length === foes.length)) {
        const h = high.slice().sort((a, b) => Math.abs(a.x - me.x) - Math.abs(b.x - me.x))[0], dx = h.x - me.x, dy = me.y - 100 - h.y;
        aimUp = true;
        if (Math.abs(dx) < 120) dir = 0;
        else { diagUp = Math.abs(Math.abs(dx) - dy) < 160; dir = Math.abs(dx) > dy ? Math.sign(dx) : -Math.sign(dx); if (diagUp) dir = Math.sign(dx); }
      }
      // elevated enemies (watchtower decks, plateaus): aim up when underneath, otherwise jump-shoot
      const perched = foes.find(e => !e.fly && e.y < me.y - 100 && Math.abs(e.x - me.x) < 520);
      if (perched) {
        if (Math.abs(perched.x - me.x) < 150) aimUp = true;
        else { if (s.onG && Math.random() < 0.5) jump = true; if (Math.sign(perched.x - me.x) !== s.face) dir = Math.sign(perched.x - me.x); }
      }
      // enemies below (hero on a ledge / tower): jump and fire downward (straight or diagonal)
      const below = foes.find(e => !e.fly && e.y > me.y + 60 && Math.abs(e.x - me.x) < 320);
      let aimDown = false;
      if (below) { aimDown = true; if (s.onG) jump = true; dir = Math.abs(below.x - me.x) > 90 ? Math.sign(below.x - me.x) : 0; }
      const anyFoe = foes.length > 0;
      const shieldNear = foes.some(e => e.t === 'shield' && Math.abs(e.x - me.x) < 420);
      const crowd = foes.filter(e => Math.abs(e.x - me.x) < 500).length >= 3;
      const general = foes.find(e => e.t === 'general');
      if (general && s.onG && Math.random() < 0.25) jump = true;            // jump-shoot over the parapet
      // ---------- act ----------
      await set('KeyD', dir > 0); await set('KeyA', dir < 0);
      await set('KeyW', aimUp && !aimDown); await set('KeyS', aimDown || (crouch && !jump));
      await set('KeyJ', anyFoe || s.crateAhead || fighting);
      if (jump) await tap('Space', s.pitAhead || s.wallAhead || s.pitNow ? 260 : 170);
      if ((shieldNear || crowd || (general && Math.random() < 0.05)) && Math.random() < 0.12) await tap('KeyL', 40);
      if (s.near && !s.veh) await tap('KeyE', 40);
      // a locked fight with nothing on screen for 15 s = soft-lock: dump the world for diagnosis
      if (fighting && foes.length === 0) { if (!s.emptyFight) s.emptyFight = 0; emptyT = (emptyT || 0) + 1; if (emptyT === 250) console.log('SOFTLOCK?', await page.evaluate(() => { const W = window.__DF.W; return JSON.stringify({ lock: W.lock, fight: W.fight && { wave: W.fight.wave, t: W.fight.t, name: W.fight.f.name }, cam: W.cam.x, en: W.enemies.map(e => ({ t: e.type, x: Math.round(e.x), y: Math.round(e.y), st: e.state, dead: e.dead, ff: e.fromFight, rm: e.remove })) }); })); } else emptyT = 0;
      // progress / stuck detection (outside of locked fights)
      if (s.x > lastX + 40) { lastX = s.x; lastProg = Date.now(); }
      if (!fighting && Date.now() - lastProg > 20000) { stuck++; await page.screenshot({ path: `${out}/s${st}-stuck${stuck}.png` });
        console.log('STUCK', await page.evaluate(() => { const W = window.__DF.W, p = W.player; return JSON.stringify({ x: p.x, y: p.y, vx: p.vx, vy: p.vy, hp: p.hp, dead: p.dead, inv: p.inv, veh: !!p.vehicle, lives: W.lives, onG: p.onGround, an: p.anState, lock: W.lock, fight: !!W.fight, cam: W.cam, m: p.rig.M.torso, hipLift: p.rig.hipLift, rootY: p.rig.rootY, state: window.__DF.Game.state }); })); lastProg = Date.now(); if (stuck > 3) { result = 'stuck'; break; } await tap('Space', 260); }
      if (Date.now() - t0 > shot * 30000) { await page.screenshot({ path: `${out}/s${st}-${String(shot).padStart(2, '0')}.png` }); shot++; }
      await page.waitForTimeout(40);
    }
    for (const k of Object.keys(held)) await set(k, false);
    const secs = Math.round((Date.now() - t0) / 1000);
    await page.screenshot({ path: `${out}/s${st}-end.png` });
    const final = await page.evaluate(() => { const W = window.__DF.W; return W ? { score: W.score, kills: W.kills, lives: W.lives } : {}; });
    const r = { hero, stage: st + 1, transitionsViaNextButton: transitions, result, seconds: secs, deaths, hitsTaken: hits, continues, checkpointsReached: cps.size - 1, minFps, avgFps: fpsN ? Math.round(fpsSum / fpsN) : 0, ...final };
    results.push(r); console.log(JSON.stringify(r));
    viaNext = result === 'CLEAR' && st < 3 ? st + 1 : -1;
    if (result === 'CLEAR' && st === 3) { await page.waitForSelector('#victory', { state: 'visible', timeout: 15000 }).catch(() => {}); r.victoryScreen = await page.isVisible('#victory'); await page.screenshot({ path: `${out}/victory.png` }); }
  }
  console.log('ERRORS', errors.length ? [...new Set(errors)].slice(0, 10).join('\n') : 'none');
  fs.writeFileSync(`${out}/results-${hero}.json`, JSON.stringify({ results, errors: [...new Set(errors)] }, null, 1));
  await ctx.close(); await browser.close();
})();
