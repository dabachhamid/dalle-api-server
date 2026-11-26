// Mobile check: emulated phone in landscape + portrait, touch controls, and file:// (offline) loading.
// usage: node tests/mobile.js <url> <outdir>
const { chromium, devices } = require('playwright');
const [url, out] = process.argv.slice(2);
require('fs').mkdirSync(out, { recursive: true });
(async () => {
  const browser = await chromium.launch();
  const errors = [];
  for (const [name, dev] of [['phone-land', devices['Pixel 7 landscape']], ['phone-portrait', devices['Pixel 7']], ['iphone-land', devices['iPhone 13 landscape']]]) {
    const ctx = await browser.newContext({ ...dev });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(name + ': ' + e.message));
    await page.goto(url);
    await page.waitForFunction(() => window.__DF && window.__DF.Game.state === 'menu', null, { timeout: 30000 });
    await page.screenshot({ path: `${out}/${name}-menu.png` });
    if (name === 'phone-portrait') { console.log(name, 'rotate overlay visible:', await page.isVisible('#rotate')); continue; }
    await page.tap('#btn-play'); await page.waitForTimeout(500);
    await page.screenshot({ path: `${out}/${name}-select.png` });
    await page.tap('#btn-start'); await page.waitForTimeout(1500);
    // drive with touch: hold FIRE + drag joystick right
    const fire = await page.$('[data-btn=fire]'), fb = await fire.boundingBox();
    const vp = page.viewportSize();
    const cdp = await ctx.newCDPSession(page);
    const tp = (id, x, y) => ({ x, y, id });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [tp(1, 90, vp.height - 80)] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [tp(1, 150, vp.height - 80)] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [tp(1, 150, vp.height - 80), tp(2, fb.x + fb.width / 2, fb.y + fb.height / 2)] });
    await page.waitForTimeout(1800);
    const st = await page.evaluate(() => { const W = window.__DF.W; return { x: Math.round(W.player.x), right: window.__DF.Input.touch.right, fire: window.__DF.Input.touch.fire, shots: W.pb.length, touchUI: !document.getElementById('touch').hidden, fps: window.__DF.Game.fps }; });
    await page.screenshot({ path: `${out}/${name}-play.png` });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    console.log(name, JSON.stringify(st));
    await ctx.close();
  }
  console.log('ERRORS', errors.length ? errors.join('\n') : 'none');
  await browser.close();
})();
