// Mechanics checks with real key presses: crouch dodging, hitting short targets, aiming down/diagonal, crouch-shooting.
const { chromium } = require('playwright');
const [url, out] = process.argv.slice(2);
require('fs').mkdirSync(out, { recursive: true });
const res = []; const check = (n, ok, info) => { res.push({ n, ok, info }); console.log((ok ? 'PASS ' : 'FAIL ') + n + ' ' + JSON.stringify(info)); };
(async () => {
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto(url); await page.waitForFunction(() => window.__DF && window.__DF.Game.state === 'menu');
  const K = page.keyboard;
  // records the direction of every player projectile fired while the hook is on
  await page.evaluate(() => { window.__shots = []; const o = window.fireWeapon; window.fireWeapon = function (wp, x, y, ang, f) { if (f) window.__shots.push(ang); return o.apply(this, arguments); }; });
  const shotsSince = async () => page.evaluate(() => { const s = window.__shots; window.__shots = []; return s; });
  const setup = (hero) => page.evaluate(h => {
    const D = window.__DF; D.startStage(0, h); const W = D.W;
    W.spawnIdx = W.lvl.spawns.length; W.fightIdx = 99; W.bannerT = 0; W.enemies.length = 0;
    W.lvl.solids = W.lvl.solids.filter(s => !s.crate); W.pickups.length = 0;
    W.player.x = 400; W.player.y = 600; W.player.inv = 0; W.player.hp = 99; W.player.maxhp = 99; W.cam.x = 150;
  }, hero);
  for (const hero of ['raven', 'luna', 'nova', 'titan']) {
    // 1) crouch dodge: a rifleman fires three volleys straight at the hero
    for (const crouch of [true, false]) {
      await setup(hero);
      if (crouch) await K.down('KeyS');
      await page.waitForTimeout(300);
      await page.evaluate(() => { const e = window.__spawn('gunner', 760, 600); e.state = 'engage'; e.cd = 0; e.face = -1; e.hp = 999; e.maxhp = 999; window.__DF.W.player.inv = 0; });
      await page.waitForTimeout(3200);
      const s = await page.evaluate(() => ({ hp: window.__DF.W.player.hp, hits: window.__DF.W.hits || 0, an: window.__DF.W.player.anState }));
      if (crouch) await K.up('KeyS');
      if (crouch) { check(`${hero} crouch: rifle bullets pass over`, s.hits === 0, s); await page.screenshot({ path: `${out}/${hero}-crouch-dodge.png` }); }
      else check(`${hero} standing: rifle bullets hit (control)`, s.hits > 0, s);
    }
    // 2) short target: dog standing still in front, hero standing and firing
    await setup(hero);
    await page.evaluate(() => { const e = window.__spawn('dog', 700, 600); e.frozen = true; e.face = -1; e.hp = 3; });
    await K.down('KeyJ'); await page.waitForTimeout(1500); await K.up('KeyJ');
    let dog = await page.evaluate(() => window.__DF.W.enemies.filter(e => e.type === 'dog' && !e.dead).length);
    check(`${hero} standing shots hit a dog`, dog === 0, { alive: dog });
    // 3) crouch shooting a dog
    await setup(hero);
    await page.evaluate(() => { const e = window.__spawn('dog', 700, 600); e.frozen = true; e.face = -1; e.hp = 3; });
    await K.down('KeyS'); await page.waitForTimeout(250); await K.down('KeyJ'); await page.waitForTimeout(1500); await K.up('KeyJ');
    await page.screenshot({ path: `${out}/${hero}-crouch-shoot.png` }); await K.up('KeyS');
    dog = await page.evaluate(() => window.__DF.W.enemies.filter(e => e.type === 'dog' && !e.dead).length);
    check(`${hero} crouching shots hit a dog`, dog === 0, { alive: dog });
    // 4) jump + aim straight down onto a dog underneath
    await setup(hero);
    await page.evaluate(() => { const e = window.__spawn('dog', 410, 600); e.frozen = true; e.face = -1; e.hp = 2; });
    await K.down('Space'); await page.waitForTimeout(150); await K.down('KeyS'); await K.down('KeyJ');
    await shotsSince();
    await page.waitForTimeout(260); await page.screenshot({ path: `${out}/${hero}-aim-down.png` });
    await page.waitForTimeout(900); await K.up('KeyJ'); await K.up('KeyS'); await K.up('Space');
    const vy = (await shotsSince()).filter(a => a > 1.2 && a < 1.95).length; // ~ straight down (±20°)
    dog = await page.evaluate(() => window.__DF.W.enemies.filter(e => e.type === 'dog' && !e.dead).length);
    check(`${hero} jump + down fires straight down and kills dog`, vy > 0 && dog === 0, { downShots: vy, alive: dog });
    // 5) jump + diagonal down
    await setup(hero);
    await page.evaluate(() => { const e = window.__spawn('dog', 600, 600); e.frozen = true; e.face = -1; e.hp = 2; });
    await K.down('Space'); await page.waitForTimeout(120); await K.down('KeyS'); await K.down('KeyD'); await K.down('KeyJ');
    await shotsSince();
    await page.waitForTimeout(250); await page.screenshot({ path: `${out}/${hero}-aim-diag.png` });
    await page.waitForTimeout(900); await K.up('KeyJ'); await K.up('KeyS'); await K.up('KeyD'); await K.up('Space');
    const diag = (await shotsSince()).filter(a => a > 0.3 && a < 1.25).length; // diagonal down-forward
    dog = await page.evaluate(() => window.__DF.W.enemies.filter(e => e.type === 'dog' && !e.dead).length);
    check(`${hero} jump + down + forward fires diagonally and kills dog`, diag > 0 && dog === 0, { diagShots: diag, alive: dog });
    // 6) diagonal up on the ground
    await setup(hero);
    await shotsSince(); await K.down('KeyW'); await K.down('KeyD'); await K.down('KeyJ'); await page.waitForTimeout(500);
    const up = (await shotsSince()).filter(a => a < -0.3 && a > -1.25).length;
    await K.up('KeyW'); await K.up('KeyD'); await K.up('KeyJ');
    check(`${hero} up + forward fires diagonally up`, up > 0, { diagUp: up });
  }
  check('no JS errors', errs.length === 0, errs.slice(0, 3));
  require('fs').writeFileSync(out + '/mechanics-results.json', JSON.stringify(res, null, 1));
  await b.close();
})();
