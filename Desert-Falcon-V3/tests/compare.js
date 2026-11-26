// Records the SAME scripted input sequence on two builds (e.g. V2 and V3) for a side-by-side comparison video.
// usage: node tests/compare.js <url> <outdir> <name> [hero]
const { chromium } = require('playwright');
const [url, out, name, hero = 'raven'] = process.argv.slice(2);
require('fs').mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir: out + '/' + name, size: { width: 1280, height: 720 } } });
  const page = await ctx.newPage();
  await page.goto(url);
  await page.waitForFunction(() => window.__DF && window.__DF.Game.state === 'menu', null, { timeout: 30000 });
  await page.evaluate(h => { window.__DF.Game.god = true; window.__DF.startStage(0, h); }, hero);
  const K = page.keyboard, w = ms => page.waitForTimeout(ms);
  await w(1500);
  await K.down('KeyD'); await w(1400);                      // run
  await K.down('KeyJ'); await w(900); await K.up('KeyJ');    // run + shoot
  await K.down('Space'); await w(300); await K.up('Space'); await w(800); // jump
  await K.up('KeyD'); await w(700);                         // stop / skid / idle
  await K.down('KeyW'); await K.down('KeyJ'); await w(900); await K.up('KeyJ'); await K.up('KeyW'); // aim up + shoot
  await K.down('KeyS'); await w(700); await K.down('KeyD'); await w(900); await K.up('KeyD'); await K.up('KeyS'); // crouch + crawl
  await K.down('KeyD'); await K.down('KeyJ'); await w(1500);
  await K.down('Space'); await w(300); await K.up('Space'); await w(1600);
  await K.up('KeyD'); await K.up('KeyJ'); await w(800);
  await ctx.close(); await b.close();
})();
