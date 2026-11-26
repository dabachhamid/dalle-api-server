// Close-ups of the hero in each animation state in the real game renderer.
const { chromium } = require('playwright');
const [url, out, hero = 'raven'] = process.argv.slice(2);
require('fs').mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto(url); await page.waitForFunction(() => window.__DF && window.__DF.Game.state === 'menu');
  await page.evaluate((h) => { const D = window.__DF; D.Game.god = true; D.startStage(0, h); const W = D.W; W.spawnIdx = 999; W.fightIdx = 99; W.bannerT = 0; W.player.x = 400; W.player.y = 600; }, hero);
  await page.waitForTimeout(800);
  const K = page.keyboard, snap = async n => {
    const c = await page.evaluate(() => { const W = window.__DF.W, p = W.player; if (p.dead <= 0) p.inv = Math.min(p.inv, 0); return [p.x - W.cam.x, p.y]; });
    await page.screenshot({ path: `${out}/${hero}-${n}.png`, clip: { x: Math.max(0, Math.min(1280 - 300, c[0] - 150)), y: Math.max(0, Math.min(720 - 260, c[1] - 220)), width: 300, height: 260 } });
  };
  await snap('idle');
  await K.down('KeyD'); await page.waitForTimeout(500); await snap('run1'); await page.waitForTimeout(90); await snap('run2'); await page.waitForTimeout(90); await snap('run3');
  await K.down('KeyJ'); await page.waitForTimeout(200); await snap('runshoot'); await K.up('KeyJ');
  await K.up('KeyD'); await page.waitForTimeout(60); await snap('skid');
  await page.waitForTimeout(500);
  await K.down('KeyW'); await K.down('KeyJ'); await page.waitForTimeout(250); await snap('aimup'); await K.up('KeyW'); await K.up('KeyJ');
  await K.down('KeyS'); await page.waitForTimeout(400); await snap('crouch'); await K.down('KeyD'); await page.waitForTimeout(400); await snap('crawl'); await K.up('KeyD'); await K.up('KeyS');
  await K.down('Space'); await page.waitForTimeout(150); await snap('jump'); await K.up('Space'); await page.waitForTimeout(380); await snap('fall');
  await page.waitForTimeout(700);
  await page.evaluate(() => { const W = window.__DF.W; window.__DF.Game.god = false; W.player.inv = 0; W.player.hp = 9; hurtPlayer(W.player, 1); }); await page.waitForTimeout(120); await snap('hurt');
  await page.waitForTimeout(1500);
  await page.evaluate(() => { const W = window.__DF.W; W.player.inv = 0; killPlayer(W.player, false); }); await page.waitForTimeout(900); await snap('dead');
  await b.close();
})();
