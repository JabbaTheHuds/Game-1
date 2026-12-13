import test from 'node:test';
import assert from 'node:assert/strict';
import { newState, buy, sellBag, addToBag, shredYield, rollShipment, rollTreasure, serialize, deserialize, bagValue, cartCap } from '../src/state.js';
import { DEFS, SHIPMENTS, totalMats, fmtMoney, wholeValue, MATERIALS, RARITY } from '../src/data.js';

test('starts with $250', () => { assert.equal(newState().cash, 250); });

test('purchases deduct the exact price and cannot repeat', () => {
  const s = newState();
  assert.equal(buy(s, 'rhammer').ok, true);
  assert.equal(s.cash, 150);
  assert.equal(s.tool, 'rhammer');
  assert.equal(buy(s, 'rhammer').ok, false);
  assert.equal(s.cash, 150);
});

test('cannot buy without cash or prerequisite', () => {
  const s = newState();
  assert.equal(buy(s, 'shredder').ok, false);
  s.cash = 10000;
  assert.equal(buy(s, 'cutter').ok, false, 'cutter needs reinforced hammer');
  assert.equal(buy(s, 'autosell').ok, false, 'exchange link needs a shredder');
  assert.equal(buy(s, 'shredder').ok, true);
  assert.equal(s.inv.shredder, 1);
  assert.equal(buy(s, 'conveyor').ok, true);
  assert.equal(buy(s, 'conveyor').ok, true);
  assert.equal(s.inv.conveyor, 2);
  assert.equal(s.cash, 10000 - 1800 - 300);
});

test('selling pays material value and empties the bag', () => {
  const s = newState();
  addToBag(s.carried, 'copper', 3); addToBag(s.carried, 'steel', 2);
  const v = sellBag(s, 'carried');
  assert.equal(v, 3 * MATERIALS.copper.value + 2 * MATERIALS.steel.value);
  assert.equal(s.cash, 250 + v);
  assert.equal(s.lifetime, v);
  assert.deepEqual(s.carried, {});
  s.owned.grading = true;
  addToBag(s.carried, 'gold', 10);
  assert.equal(bagValue(s, s.carried), Math.round(10 * MATERIALS.gold.value * 1.2));
});

test('composite objects total their parts', () => {
  assert.deepEqual(totalMats('computer'), { steel: 5, copper: 2, gold: 1, aluminum: 3 });
  assert.deepEqual(totalMats('cabinet'), { steel: 13 });
  for (const id of Object.keys(DEFS)) assert.ok(Object.keys(totalMats(id)).length > 0, id);
});

test('whole sale pays less than dismantling', () => {
  for (const id of ['radio', 'computer', 'server', 'cabinet']) {
    const parts = Object.entries(totalMats(id)).reduce((a, [m, n]) => a + MATERIALS[m].value * n, 0);
    assert.ok(wholeValue(id) < parts, id);
  }
});

test('shredder never creates material and recovers about 70%', () => {
  let got = 0, had = 0;
  for (let i = 0; i < 2000; i++) {
    const id = ['computer', 'server', 'radio', 'motor'][i % 4];
    const y = shredYield(id, 0.7);
    for (const [m, n] of Object.entries(y)) assert.ok(n <= totalMats(id)[m]);
    got += Object.values(y).reduce((a, b) => a + b, 0);
    had += Object.values(totalMats(id)).reduce((a, b) => a + b, 0);
  }
  assert.ok(Math.abs(got / had - 0.7) < 0.03, String(got / had));
});

test('shipments roll within their count and mix', () => {
  for (const sh of SHIPMENTS) for (let i = 0; i < 50; i++) {
    const list = rollShipment(sh);
    assert.ok(list.length >= sh.count[0] && list.length <= sh.count[1]);
    for (const id of list) assert.ok(sh.mix[id], id);
  }
});

test('treasure rarity table sums to 1 and values stay in range', () => {
  assert.ok(Math.abs(RARITY.reduce((a, r) => a + r.p, 0) - 1) < 1e-9);
  for (let i = 0; i < 500; i++) {
    const t = rollTreasure();
    const r = RARITY.find((x) => x.id === t.rarity);
    assert.ok(t.value >= r.lo && t.value <= r.hi);
  }
});

test('save round-trips money, machines and storage', () => {
  const s = newState();
  s.cash = 1234; s.machines.push({ type: 'conveyor', x: 3, z: 4, rot: 1 }); addToBag(s.storage, 'gold', 2);
  const back = deserialize(serialize(s));
  assert.equal(back.cash, 1234);
  assert.deepEqual(back.machines, s.machines);
  assert.deepEqual(back.storage, { gold: 2 });
  assert.equal(cartCap(back), 40);
});

test('money formatting follows the spec', () => {
  assert.equal(fmtMoney(25000), '$25,000');
  assert.equal(fmtMoney(1250000), '$1.25M');
  assert.equal(fmtMoney(650400000), '$650.40M');
  assert.equal(fmtMoney(1.2e9), '$1.2B');
});
