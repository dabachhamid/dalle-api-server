// Boss arena screenshots (hitbox overlay optional via ?hitboxes)
const { chromium } = require('playwright');
const [url, out] = process.argv.slice(2);
require('fs').mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto(url); await page.waitForFunction(() => window.__DF && window.__DF.Game.state === 'menu');
  for (const [st, hero, name] of [[0, 'titan', 'tank'], [1, 'raven', 'gunship'], [2, 'luna', 'warlord'], [3, 'nova', 'general']]) {
    await page.evaluate(([s, h]) => { const D = window.__DF; D.Game.god = true; D.startStage(s, h); const W = D.W; W.lvl.solids = W.lvl.solids.filter(s => !s.crate); W.player.x = W.lvl.arenaEnd - View.w + 200; W.cam.x = W.lvl.arenaEnd - View.w - 200; W.player.y = 0; W.spawnIdx = W.lvl.spawns.length; W.fightIdx = 99; W.enemies.length = 0; }, [st, hero]);
    await page.waitForTimeout(3600);
    await page.keyboard.down('KeyJ'); if (name === 'gunship') await page.keyboard.down('KeyW');
    await page.waitForTimeout(1500); await page.screenshot({ path: `${out}/${name}.png` });
    await page.keyboard.up('KeyJ'); await page.keyboard.up('KeyW');
    console.log(name, await page.evaluate(() => { const e = window.__DF.W.boss; return e ? JSON.stringify({ st: e.state, hp: Math.round(e.hp), max: e.maxhp }) : 'none'; }));
  }
  console.log('errors', errs.length ? errs.slice(0, 5) : 'none'); await b.close();
})();
