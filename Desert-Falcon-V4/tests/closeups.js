// Close-up screenshots of specific situations (enemy states, terrain pieces) for visual review.
const { chromium } = require('playwright');
const [url, out] = process.argv.slice(2);
require('fs').mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto(url); await page.waitForFunction(() => window.__DF && window.__DF.Game.state === 'menu');
  // lineup of every enemy type in a given state, frozen in front of the player
  for (const st of ['idle', 'engage', 'windup', 'attack', 'recover', 'dead']) {
    await page.evaluate((st) => {
      const D = window.__DF; D.Game.god = true; D.startStage(0, 'raven'); const W = D.W;
      W.spawnIdx = W.lvl.spawns.length; W.fightIdx = 99; W.bannerT = 0; W.cam.x = 0; W.player.x = 90;
      const types = ['saber', 'gunner', 'bazooka', 'shield', 'dog', 'grenadier', 'robot', 'jetpack', 'para'];
      types.forEach((t, i) => { const e = window.__spawn(t, 200 + i * 118, t === 'jetpack' ? 400 : t === 'para' ? 560 : 600); e.state = st; e.st = 0.2; e.windT = 0.4; e.frozen = true; e.face = -1; e.vx = st === 'engage' && t !== 'grenadier' ? -150 : 0; if (st === 'dead') { e.dead = 0.4; } });
    }, st);
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${out}/en-${st}.png` });
  }
  console.log('errors', errs.length ? errs.slice(0, 5) : 'none'); await b.close();
})();
