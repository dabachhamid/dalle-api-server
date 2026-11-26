// Measures real frame rate per mission (single browser, nothing else running) by playing with held inputs.
// Also reports the adaptive render scale chosen. usage: node tests/perf.js <url> [throttle]
const { chromium, devices } = require('playwright');
const [url, thr = '1'] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch();
  const ctx = thr === '1' ? await b.newContext({ viewport: { width: 1280, height: 720 } }) : await b.newContext({ ...devices['Pixel 7 landscape'] });
  const page = await ctx.newPage();
  await page.goto(url); await page.waitForFunction(() => window.__DF && window.__DF.Game.state === 'menu');
  if (thr !== '1') { const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: +thr }); }
  for (let s = 0; s < 4; s++) {
    await page.evaluate(s => { window.__DF.Game.god = true; window.__DF.startStage(s, 'raven'); }, s);
    await page.keyboard.down('KeyD'); await page.keyboard.down('KeyJ');
    const f = [];
    for (let i = 0; i < 12; i++) { await page.waitForTimeout(1000); if (i % 4 === 1) { await page.keyboard.press('Space'); } f.push(await page.evaluate(() => window.__DF.Game.fps)); }
    await page.keyboard.up('KeyD'); await page.keyboard.up('KeyJ');
    const rs = await page.evaluate(() => View.rs || 1);
    const steady = f.slice(3);
    console.log(`stage ${s + 1}: fps samples ${f.join(' ')} | steady min ${Math.min(...steady)} avg ${Math.round(steady.reduce((a, b) => a + b) / steady.length)} | render scale ${rs}`);
  }
  await b.close();
})();
