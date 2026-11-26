const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['Pixel 7 landscape'] }); const page = await ctx.newPage();
  await page.goto(process.argv[2] || 'http://localhost:8765/index.html');
  await page.waitForFunction(() => window.__DF && window.__DF.Game.state === 'menu');
  const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.evaluate(() => { window.__DF.Game.god = true; window.__DF.startStage(1, 'luna'); });
  await page.keyboard.down('KeyD'); await page.keyboard.down('KeyJ');
  const f = []; for (let i = 0; i < 10; i++) { await page.waitForTimeout(1000); f.push(await page.evaluate(() => window.__DF.Game.fps)); }
  console.log('4x CPU throttle, phone landscape, fps samples:', f.join(' '));
  await b.close();
})();
