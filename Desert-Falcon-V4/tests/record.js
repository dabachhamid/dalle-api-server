// Records a short scripted gameplay clip (real inputs, no god mode). usage: node tests/record.js <url> <outdir> <stage> <hero> <seconds>
const { chromium } = require('playwright');
const [url, out, stage = '0', hero = 'raven', secs = '12'] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir: out, size: { width: 1280, height: 720 } } });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto(url);
  await page.waitForFunction(() => window.__DF && window.__DF.Game.state === 'menu', null, { timeout: 30000 });
  await page.evaluate(([s, h]) => window.__DF.startStage(+s, h), [stage, hero]);
  const t0 = Date.now(), K = page.keyboard;
  await K.down('KeyD');
  while (Date.now() - t0 < secs * 1000) {
    const s = await page.evaluate(() => { const W = window.__DF.W, p = W.player; const near = W.enemies.filter(e => !e.dead && Math.abs(e.x - p.x) < 700); return { n: near.length, air: near.some(e => e.fly), dx: near.length ? near[0].x - p.x : 9999, b: W.eb.filter(b => Math.abs(b.x - p.x) < 220 && b.y > p.y - 150).length }; });
    if (s.n) await K.down('KeyJ'); else await K.up('KeyJ');
    if (s.air) await K.down('KeyW'); else await K.up('KeyW');
    if (s.b) { await K.down('Space'); await page.waitForTimeout(240); await K.up('Space'); }
    if (s.n && Math.abs(s.dx) < 260 && Math.random() < 0.3) { await K.down('KeyS'); await page.waitForTimeout(500); await K.up('KeyS'); }
    if (Math.random() < 0.05) await K.press('KeyL');
    await page.waitForTimeout(120);
  }
  await ctx.close(); await b.close();
  console.log('errors', errs.length ? errs : 'none');
})();
