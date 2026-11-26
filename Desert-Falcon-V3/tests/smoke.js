// Smoke test: menu -> each stage, hold right+fire for a few seconds, capture errors + screenshots.
const { chromium } = require('playwright');
const [url, out] = process.argv.slice(2);
require('fs').mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; page.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1])); page.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await page.goto(url);
  await page.waitForFunction(() => window.__DF && window.__DF.Game.state === 'menu', null, { timeout: 30000 });
  await page.click('#btn-play'); await page.waitForTimeout(1200); await page.screenshot({ path: out + '/select.png' });
  for (let s = 0; s < 4; s++) {
    await page.evaluate(([s, h]) => window.__DF.startStage(s, h), [s, ['raven', 'luna', 'nova', 'titan'][s]]);
    await page.waitForTimeout(1200);
    await page.keyboard.down('KeyD'); await page.keyboard.down('KeyJ');
    for (let i = 0; i < 6; i++) { await page.waitForTimeout(500); if (i === 2) await page.keyboard.press('Space'); }
    await page.screenshot({ path: `${out}/s${s}.png` });
    await page.keyboard.up('KeyD'); await page.keyboard.up('KeyJ');
    console.log(s, await page.evaluate(() => { const W = window.__DF.W; return JSON.stringify({ x: Math.round(W.player.x), hp: W.player.hp, st: W.player.anState, en: W.enemies.length, fps: window.__DF.Game.fps, state: window.__DF.Game.state }); }));
  }
  console.log('ERRORS', errs.length ? errs.slice(0, 8).join('\n') : 'none');
  await b.close();
})();
