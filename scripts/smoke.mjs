// Headless playthrough of the core loop. Usage: node scripts/smoke.mjs [screenshotDir]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'); // preinstalled globally or via npm i -D playwright
import { resolve } from 'node:path';

const shots = process.argv[2];
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/fonts|ERR_|net::/.test(m.text())) errors.push(m.text()); });
await page.goto('file://' + resolve('dist/index.html'));
await page.waitForFunction(() => window.__game, null, { timeout: 60000 });
if (shots) { await page.waitForTimeout(500); await page.screenshot({ path: `${shots}/1-title.png` }); }
await page.click('#btnNew');
const ok = (cond, msg) => { if (!cond) { errors.push('FAIL: ' + msg); console.log('FAIL', msg); } else console.log('ok  ', msg); };
// Step the game manually so the test does not depend on headless frame rate.
const step = (secs) => page.evaluate((secs) => { const g = window.__game; g.hold = true; g.noRender = true; for (let i = 0; i < secs * 30; i++) g.update(1 / 30); g.noRender = false; }, secs);
await step(16);
let r = await page.evaluate(() => ({ objs: window.__game.ents.length, cash: window.__game.s.cash }));
ok(r.objs >= 30, `first shipment delivered ${r.objs} objects`);
ok(r.cash === 250, 'starts with $250');

// Walk into the bay, look at an object and hammer it until it breaks into parts and chunks.
r = await page.evaluate(() => {
  const g = window.__game, e = g.ents.find((x) => x.id === 'computer') || g.ents[0];
  const p = e.body.position; g.player.x = p.x; g.player.z = p.z + 1.6; g.player.y = 0;
  g.player.yaw = 0; g.player.pitch = -0.5;
  const before = g.ents.length; let hits = 0;
  for (let i = 0; i < 60 && !e.dead; i++) { g.damage(e, 6, e.body.position); hits++; }
  return { dead: e.dead, id: e.id, hits, before, after: g.ents.length };
});
ok(r.dead, `${r.id} broke after ${r.hits} hits`);
await step(1.5);
r = await page.evaluate(() => {
  const g = window.__game;
  // break every part near the player so chunks spill
  const near = g.ents.filter((e) => Math.hypot(e.body.position.x - g.player.x, e.body.position.z - g.player.z) < 3);
  for (const e of near) while (!e.dead && (e.def.tier || 1) <= 1) g.damage(e, 6, e.body.position);
  return { chunks: g.chunks.length };
});
ok(r.chunks > 0, `materials dropped: ${r.chunks} chunks`);
await step(3);
r = await page.evaluate(() => { const g = window.__game; return { carried: Object.values(g.s.carried).reduce((a, b) => a + b, 0), cart: g.s.carried }; });
ok(r.carried > 0, `collected into cart: ${JSON.stringify(r.cart)}`);
if (shots) { await page.evaluate(() => { window.__game.player.yaw = 0.6; window.__game.player.pitch = -0.35; }); await step(0.1); await page.screenshot({ path: `${shots}/2-bay.png` }); }

// Sell at the exchange.
r = await page.evaluate(() => { const g = window.__game; const before = g.s.cash; g.sellAll(); return { before, after: g.s.cash, carried: Object.keys(g.s.carried).length }; });
ok(r.after > r.before && r.carried === 0, `sold for $${r.after - r.before}`);

// Buy hammer, check deduction and tool change.
r = await page.evaluate(() => { const g = window.__game; g.s.cash = 5000; g.buy('rhammer'); return { cash: g.s.cash, tool: g.s.tool }; });
ok(r.cash === 4900 && r.tool === 'rhammer', 'reinforced hammer bought for $100 and equipped');

// Place shredder + conveyor feeding into it, put an object on the belt.
r = await page.evaluate(() => {
  const g = window.__game; g.buy('shredder'); g.buy('conveyor'); g.buy('conveyor');
  g.placeMachine('shredder', 10.5, -7.5, 0);
  // conveyors at z=-5 and -3 pointing -z (rot 2) into the shredder's south face
  g.placeMachine('conveyor', 10.5, -5, 2); g.placeMachine('conveyor', 10.5, -3, 2);
  const e = g.ents.find((x) => x.def.mass < 20);
  e.body.position.set(10.5, 1.0, -2.6); e.body.velocity.set(0, 0, 0); e.body.wakeUp();
  g.player.x = 6; g.player.z = 0; g.player.yaw = -0.9; g.player.pitch = -0.3;
  return { id: e.id, storage: Object.keys(g.s.storage).length };
});
await step(1.0);
if (shots) await page.screenshot({ path: `${shots}/3-conveyor.png` });
await step(6);
r = await page.evaluate(() => { const g = window.__game; return { shredded: g.s.story.shredded, storage: g.s.storage }; });
ok(r.shredded >= 1 && Object.keys(r.storage).length > 0, `conveyor fed the shredder: storage ${JSON.stringify(r.storage)}`);

// Feeder lifts objects onto the belt.
r = await page.evaluate(() => { const g = window.__game; g.buy('feeder'); g.placeMachine('feeder', 10.5, -0.5, 2); const e = g.ents.find((x) => x.def.mass < 20 && !x.lifting); e.body.position.set(13, 0.5, 2); return g.s.story.shredded; });
const shBefore = r;
await step(10);
r = await page.evaluate(() => window.__game.s.story.shredded);
ok(r > shBefore, `feeder → conveyor → shredder processed ${r - shBefore} more`);

// Bulk chute sells whole.
r = await page.evaluate(() => { const g = window.__game; const e = g.ents.find((x) => x.def.mass < 20 && !x.lifting); const before = g.s.cash; e.body.position.set(18.7, 1.5, 0.5); e.body.velocity.set(0, 0, 0); e.body.wakeUp(); return before; });
await step(2);
r = await page.evaluate((b) => window.__game.s.cash - b, r);
if (r <= 0) console.log(await page.evaluate(() => JSON.stringify(window.__game.ents.filter((e) => e.body.position.x > 17).map((e) => [e.id, e.body.position.x, e.body.position.y, e.body.position.z]))));
ok(r > 0, `bulk chute paid $${r}`);

// Save and reload: money and machines persist.
const before = await page.evaluate(() => { const g = window.__game; g.save(); return { cash: g.s.cash, machines: g.s.machines.length, objs: g.ents.length + g.spawnQueue.length }; });
await page.reload(); await page.waitForFunction(() => window.__game, null, { timeout: 60000 });
await page.click('#btnContinue');
await page.evaluate(() => { window.__game.hold = true; });
r = await page.evaluate(() => ({ cash: window.__game.s.cash, machines: window.__game.machines.length, objs: window.__game.ents.length }));
ok(r.cash === before.cash && r.machines === before.machines && r.objs === before.objs, `save/load kept $${r.cash}, ${r.machines} machines and ${r.objs}/${before.objs} objects`);
await step(0.5);
if (shots) { await page.evaluate(() => { const g = window.__game; g.player.x = 4; g.player.z = 6; g.player.yaw = -0.75; g.player.pitch = -0.25; }); await step(0.1); await page.screenshot({ path: `${shots}/4-factory.png` }); await page.evaluate(() => window.__game.ui.openTerminal()); await page.waitForTimeout(200); await page.screenshot({ path: `${shots}/5-terminal.png` }); }

console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no page errors');
await browser.close();
process.exit(errors.length ? 1 : 0);
