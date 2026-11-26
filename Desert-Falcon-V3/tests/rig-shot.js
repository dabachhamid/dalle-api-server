// Screenshots + short video of the rig preview page. usage: node tests/rig-shot.js <outdir> [query]
const { chromium } = require('playwright');
const [out, q = ''] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1600, height: 900 }, recordVideo: process.env.VIDEO ? { dir: out, size: { width: 1600, height: 900 } } : undefined });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto('http://localhost:8766/tests/rig-preview.html?' + q);
  await p.waitForFunction(() => window.__ready, null, { timeout: 15000 });
  for (let i = 0; i < 4; i++) { await p.waitForTimeout(i === 0 ? 900 : 170); await p.screenshot({ path: `${out}/rig${i}.png` }); }
  if (process.env.VIDEO) await p.waitForTimeout(+process.env.VIDEO);
  await ctx.close(); await b.close();
  console.log('errors:', errs.length ? errs : 'none');
})();
