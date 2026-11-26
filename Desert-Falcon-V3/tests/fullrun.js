// Bot plays every stage from start to boss defeat (god mode) to verify level flow & stage-clear.
// usage: node tests/fullrun.js <url> <outdir>
const { chromium } = require('playwright');
const [url, out] = process.argv.slice(2);
require('fs').mkdirSync(out, { recursive: true });
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url);
  await page.waitForFunction(() => window.__DF && window.__DF.Game.state === 'menu', null, { timeout: 30000 });
  const heroes = ['titan', 'nova', 'luna', 'raven'];
  for (let st = 0; st < 4; st++) {
    await page.evaluate(([s, h]) => { window.__DF.Game.god = true; window.__DF.startStage(s, h); window.__DF.W.lives = 9; }, [st, heroes[st]]);
    const t0 = Date.now(); let shot = 0, minFps = 99, result = 'timeout'; let deaths = 0, lastLives = 9;
    await page.keyboard.down('KeyD'); await page.keyboard.down('KeyJ');
    while (Date.now() - t0 < 240000) {
      const s = await page.evaluate(() => { const D = window.__DF, W = D.W; return { st: D.Game.state, x: Math.round(W.player.x), boss: W.bossState, bt: W.boss && W.boss.type, bhp: W.boss && Math.round(W.boss.hp), fps: D.Game.fps, veh: !!W.player.vehicle, near: W.vehicles.some(v => !v.driver && Math.abs(v.x - W.player.x) < 100), lives: W.lives, bdx: W.boss && W.bossState === 'fight' ? Math.round(W.boss.x - W.player.x) : null }; });
      if (Date.now() - t0 > 3000) minFps = Math.min(minFps, s.fps);
      if (s.lives < lastLives) { deaths++; console.log('  death at x=' + s.x); } lastLives = s.lives;
      if (s.st === 'clear' || s.st === 'victory') { result = 'CLEAR'; break; }
      if (s.near && !s.veh) await page.keyboard.press('KeyE');
      if (s.bt === 'gunship') await page.keyboard.down('KeyW'); else await page.keyboard.up('KeyW');
      // during boss fights turn toward the boss
      if (s.bdx !== null && s.bdx < -40) { await page.keyboard.up('KeyD'); await page.keyboard.down('KeyA'); }
      else { await page.keyboard.up('KeyA'); await page.keyboard.down('KeyD'); }
      await page.keyboard.down('Space'); await page.waitForTimeout(260); await page.keyboard.up('Space');
      if (Math.random() < 0.25) await page.keyboard.press('KeyL');
      if (Date.now() - t0 > shot * 15000) { await page.screenshot({ path: `${out}/run-s${st}-${String(shot).padStart(2, '0')}.png` }); shot++; }
      await page.waitForTimeout(200);
      if (s.boss === 'fight' && Math.random() < 0.05) console.log(' boss', s.bt, s.bhp);
    }
    await page.keyboard.up('KeyD'); await page.keyboard.up('KeyA'); await page.keyboard.up('KeyJ'); await page.keyboard.up('KeyW');
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${out}/run-s${st}-zz-end.png` });
    console.log('stage', st, result, 'seconds', Math.round((Date.now() - t0) / 1000), 'minFps', minFps, 'deaths', deaths, await page.evaluate(() => JSON.stringify({ score: window.__DF.W.score, kills: window.__DF.W.kills, state: window.__DF.Game.state })));
  }
  console.log('ERRORS', errors.length ? errors.join('\n') : 'none');
  await browser.close();
})();
