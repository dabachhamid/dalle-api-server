// Automated play-test: loads the game in Chromium, drives menus and gameplay, captures screenshots.
// usage: node tests/playtest.js <url> <outdir> [mode]
const { chromium } = require('playwright');
const [url, out, mode = 'full'] = process.argv.slice(2);
const fs = require('fs'); fs.mkdirSync(out, { recursive: true });
(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('requestfailed', r => errors.push('requestfailed: ' + r.url()));
  await page.goto(url);
  await page.waitForFunction(() => window.__DF && window.__DF.Game.state === 'menu', null, { timeout: 30000 });
  await page.screenshot({ path: out + '/01-menu.png' });
  await page.click('#btn-play');
  await page.waitForTimeout(600);
  await page.click('.hero[data-hero="luna"]');
  await page.waitForTimeout(900);
  await page.screenshot({ path: out + '/02-select.png' });
  const shots = async (name) => page.screenshot({ path: `${out}/${name}.png` });
  const hold = async (keys, ms) => { for (const k of keys) await page.keyboard.down(k); await page.waitForTimeout(ms); for (const k of keys) await page.keyboard.up(k); };
  const stages = mode === 'quick' ? [0] : [0, 1, 2, 3];
  for (const st of stages) {
    await page.evaluate(([s, h]) => { window.__DF.Game.god = true; window.__DF.startStage(s, h); }, [st, ['raven', 'luna', 'nova', 'titan'][st]]);
    await page.waitForTimeout(1500);
    await shots(`s${st}-a-start`);
    // run & gun through the level
    for (let i = 0; i < 14; i++) {
      await page.keyboard.down('KeyD'); await page.keyboard.down('KeyJ');
      if (i % 3 === 1) { await page.keyboard.press('Space'); }
      await page.waitForTimeout(700);
      if (i === 4) await shots(`s${st}-b-action`);
      if (i === 9) { await page.keyboard.press('KeyL'); await page.waitForTimeout(120); await shots(`s${st}-c-action`); }
    }
    await page.keyboard.up('KeyD'); await page.keyboard.up('KeyJ');
    // teleport toward the boss arena to test the boss
    await page.evaluate(() => { const W = window.__DF.W; W.lvl.solids = W.lvl.solids.filter(s => !s.crate || s.x < W.lvl.arenaStart - 1500); W.player.x = W.lvl.arenaStart - 200; W.cam.x = Math.max(W.cam.x, W.lvl.arenaStart - 700); W.spawnIdx = W.lvl.spawns.length; W.trigIdx = W.lvl.triggers.length; W.enemies.length = 0; });
    await hold(['KeyD'], 1600);
    await page.waitForTimeout(2600);
    await shots(`s${st}-d-boss`);
    await page.keyboard.down('KeyJ');
    for (let i = 0; i < 6; i++) { await page.keyboard.press('Space'); await page.waitForTimeout(500); }
    await shots(`s${st}-e-bossfight`);
    await page.keyboard.up('KeyJ');
    const info = await page.evaluate(() => { const W = window.__DF.W; return { fps: window.__DF.Game.fps, boss: W.boss && W.boss.type, bossHp: W.boss && Math.round(W.boss.hp), state: window.__DF.Game.state, enemies: W.enemies.length, score: W.score }; });
    console.log('stage', st, JSON.stringify(info));
  }
  console.log('ERRORS', errors.length ? errors.join('\n') : 'none');
  await browser.close();
})();
