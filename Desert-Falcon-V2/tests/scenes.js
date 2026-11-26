// Captures specific scenes (cave, jungle, bosses in rage, walker riding) for visual review.
// usage: node tests/scenes.js <url> <outdir>
const { chromium } = require('playwright');
const [url, out] = process.argv.slice(2);
require('fs').mkdirSync(out, { recursive: true });
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(url);
  await page.waitForFunction(() => window.__DF && window.__DF.Game.state === 'menu');
  const goto = async (stage, hero, fn) => {
    await page.evaluate(([s, h]) => { window.__DF.Game.god = true; window.__DF.startStage(s, h); }, [stage, hero]);
    await page.waitForTimeout(300);
    await page.evaluate(fn);
  };
  const jump = (zoneKind) => `(() => { const W = window.__DF.W, z = W.lvl.zones.find(z => z.kind === '${zoneKind}'); const x = z.x0 + 500; W.cam.x = x - 450; W.player.x = x; W.player.y = 0; W.spawnIdx = W.lvl.spawns.findIndex(s => s.x > x - 400); if (W.spawnIdx < 0) W.spawnIdx = W.lvl.spawns.length; W.bannerT = 0; })()`;
  await goto(1, 'nova', jump('cave')); await page.keyboard.down('KeyJ'); await page.waitForTimeout(2200); await page.screenshot({ path: out + '/cave.png' }); await page.keyboard.up('KeyJ');
  await goto(1, 'luna', jump('jungle')); await page.waitForTimeout(2000); await page.screenshot({ path: out + '/jungle.png' });
  // walker: find the mech and board it
  await goto(0, 'raven', `(() => { const W = window.__DF.W, v = W.vehicles[0]; W.cam.x = v.x - 500; W.player.x = v.x - 40; W.player.y = 0; W.spawnIdx = W.lvl.spawns.findIndex(s => s.x > v.x - 300); W.bannerT = 0; })()`);
  await page.waitForTimeout(1200); await page.keyboard.press('KeyE'); await page.waitForTimeout(300);
  await page.keyboard.down('KeyD'); await page.keyboard.down('KeyJ'); await page.waitForTimeout(1300); await page.keyboard.press('KeyL'); await page.waitForTimeout(250);
  await page.screenshot({ path: out + '/walker.png' }); await page.keyboard.up('KeyD'); await page.keyboard.up('KeyJ');
  for (const [st, hero, name] of [[0, 'titan', 'boss-tank'], [1, 'raven', 'boss-gunship'], [2, 'luna', 'boss-warlord'], [3, 'nova', 'boss-general']]) {
    await goto(st, hero, `(() => { const W = window.__DF.W; W.lvl.solids = W.lvl.solids.filter(s => !s.crate); W.player.x = W.lvl.arenaStart + 200; W.cam.x = W.lvl.arenaStart - 300; W.player.y = 0; W.spawnIdx = W.lvl.spawns.length; W.trigIdx = W.lvl.triggers.length; W.enemies.length = 0; })()`);
    await page.waitForTimeout(3500);
    await page.evaluate(() => { const b = window.__DF.W.boss; if (b) b.hp = b.maxhp * 0.4; });
    await page.keyboard.down('KeyJ'); if (name === 'boss-gunship') await page.keyboard.down('KeyW');
    await page.waitForTimeout(2500); await page.screenshot({ path: `${out}/${name}.png` });
    await page.keyboard.up('KeyJ'); await page.keyboard.up('KeyW');
  }
  console.log('fps', await page.evaluate(() => window.__DF.Game.fps), 'ERRORS', errors.length ? errors.join('\n') : 'none');
  await browser.close();
})();
