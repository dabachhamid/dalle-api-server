// Mobile check (Android + iPhone emulation, real touch events via CDP):
//  - landscape layout, portrait "rotate" overlay
//  - joystick + FIRE + JUMP held at the same time (multi-touch)
//  - sliding a finger from FIRE onto JUMP
//  - touchcancel / leaving the page releases every control (no stuck input)
//  - no page scroll / zoom while playing
// usage: node tests/mobile.js <url> <outdir>
const { chromium, devices } = require('playwright');
const [url, out] = process.argv.slice(2);
require('fs').mkdirSync(out, { recursive: true });
const results = [];
const check = (name, ok, info) => { results.push({ name, ok, info }); console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? ' ' + JSON.stringify(info) : '')); };
(async () => {
  const browser = await chromium.launch();
  const errors = [];
  for (const [name, dev] of [['android-landscape', devices['Pixel 7 landscape']], ['iphone-landscape', devices['iPhone 13 landscape']], ['android-portrait', devices['Pixel 7']]]) {
    const ctx = await browser.newContext({ ...dev });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(name + ': ' + e.message));
    await page.goto(url);
    await page.waitForFunction(() => window.__DF && window.__DF.Game.state === 'menu', null, { timeout: 30000 });
    if (name.includes('portrait')) { check(name + ' rotate overlay', await page.isVisible('#rotate')); await page.screenshot({ path: `${out}/${name}.png` }); await ctx.close(); continue; }
    await page.tap('#btn-play'); await page.waitForTimeout(500);
    await page.screenshot({ path: `${out}/${name}-select.png` });
    await page.tap('#btn-start'); await page.waitForTimeout(1500);
    const cdp = await ctx.newCDPSession(page);
    const vp = page.viewportSize();
    const ctr = async sel => { const bb = await (await page.$(sel)).boundingBox(); return [bb.x + bb.width / 2, bb.y + bb.height / 2]; };
    const fire = await ctr('[data-btn=fire]'), jump = await ctr('[data-btn=jump]');
    const T = (id, xy) => ({ x: xy[0], y: xy[1], id, radiusX: 8, radiusY: 8, force: 1 });
    const send = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
    const stick0 = [vp.width * 0.15, vp.height * 0.78], stick1 = [vp.width * 0.15 + 70, vp.height * 0.78];
    const x0 = await page.evaluate(() => window.__DF.W.player.x);
    await send('touchStart', [T(1, stick0)]);
    await send('touchMove', [T(1, stick1)]);
    await send('touchStart', [T(1, stick1), T(2, fire)]);
    await page.waitForTimeout(250);
    await send('touchStart', [T(1, stick1), T(2, fire), T(3, jump)]);
    await page.waitForTimeout(120);
    const s1 = await page.evaluate(() => { const D = window.__DF, W = D.W; return { right: D.Input.touch.right, fire: D.Input.touch.fire, jump: D.Input.touch.jump, vy: W.player.vy, shots: W.pb.length }; });
    check(name + ' multi-touch move+fire+jump', s1.right && s1.fire && s1.jump && s1.vy < 0 && s1.shots > 0, s1);
    await page.screenshot({ path: `${out}/${name}-play.png` });
    await send('touchEnd', [T(1, stick1), T(2, fire)]);
    await page.waitForTimeout(500);
    const x1 = await page.evaluate(() => window.__DF.W.player.x);
    check(name + ' joystick moves hero', x1 > x0 + 100, { x0: Math.round(x0), x1: Math.round(x1) });
    // slide finger 2 from FIRE to JUMP without lifting
    await send('touchMove', [T(1, stick1), T(2, jump)]);
    await page.waitForTimeout(80);
    const s2 = await page.evaluate(() => ({ fire: window.__DF.Input.touch.fire, jump: window.__DF.Input.touch.jump }));
    check(name + ' slide FIRE->JUMP', !s2.fire && s2.jump, s2);
    // the system cancels all touches (notification, app switch): nothing may stay pressed
    await send('touchCancel', []);
    await page.waitForTimeout(80);
    const s3 = await page.evaluate(() => { const t = window.__DF.Input.touch; return Object.keys(t).filter(k => t[k]); });
    check(name + ' touchcancel releases all', s3.length === 0, s3);
    // page must not scroll or zoom from gestures during play
    await send('touchStart', [T(5, [vp.width * 0.5, vp.height * 0.3])]);
    await send('touchMove', [T(5, [vp.width * 0.5, vp.height * 0.9])]);
    await send('touchEnd', []);
    const sc = await page.evaluate(() => ({ sx: window.scrollX, sy: window.scrollY, zoom: window.visualViewport ? window.visualViewport.scale : 1 }));
    check(name + ' no scroll/zoom', sc.sx === 0 && sc.sy === 0 && sc.zoom === 1, sc);
    // hiding the page pauses the game and clears input
    await send('touchStart', [T(1, stick1)]);
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    const s4 = await page.evaluate(() => ({ state: window.__DF.Game.state, held: Object.values(window.__DF.Input.touch).some(Boolean) || Object.values(window.__DF.Input.keys).some(Boolean) }));
    check(name + ' background pauses + clears input', s4.state === 'paused' && !s4.held, s4);
    const fps = await page.evaluate(() => window.__DF.Game.fps);
    check(name + ' fps', fps >= 30, { fps });
    await ctx.close();
  }
  check('no JS errors', errors.length === 0, errors.slice(0, 5));
  require('fs').writeFileSync(`${out}/mobile-results.json`, JSON.stringify(results, null, 1));
  await browser.close();
})();
