// Pure game state and economy rules. No three.js here so it can be unit tested.
import { MATERIALS, SHOP, SHIPMENTS, RARITY, totalMats, wholeValue } from './data.js';

export const SAVE_KEY = 'lastshift.save.v1';

export function newState() {
  return {
    v: 1,
    cash: 250,
    lifetime: 0,
    owned: {},              // upgrade/tool ids bought once
    inv: { conveyor: 0, feeder: 0, shredder: 0 }, // machines bought but not placed
    tool: 'hammer',
    carried: {},            // mat -> units in the cart
    storage: {},            // mat -> units in facility storage (shredder output)
    machines: [],           // { type, x, z, rot }
    objects: [],            // world snapshot at save time
    chunks: [],
    story: { step: 0, badge: false, smashed: 0, shredded: 0, collected: 0, sold: false },
    journal: [],
    stats: { broken: 0, shipments: 0, treasures: 0 },
    shipped: 0,
  };
}

export const units = (bag) => Object.values(bag).reduce((a, b) => a + b, 0);
export const cartCap = (s) => (s.owned.cart ? 120 : 40);
export const pullRadius = (s) => (s.owned.magnet ? 4.5 : 1.6);
export const speedMul = (s) => (s.owned.boots ? 1.3 : 1);
export const priceMul = (s) => (s.owned.grading ? 1.2 : 1);
export const shredRecovery = (s) => (s.owned.overdrive ? 0.8 : 0.7);
export const shredTime = (s) => (s.owned.overdrive ? 0.55 : 1.1);

export function bagValue(s, bag) {
  let v = 0;
  for (const [m, n] of Object.entries(bag)) v += MATERIALS[m].value * n;
  return Math.round(v * priceMul(s));
}

export function earn(s, amount) {
  s.cash += amount;
  s.lifetime += amount;
}

// Sell everything in a bag (cart or storage). Returns money earned.
export function sellBag(s, which) {
  const bag = s[which];
  const v = bagValue(s, bag);
  for (const k of Object.keys(bag)) delete bag[k];
  if (v > 0) earn(s, v);
  return v;
}

export function addToBag(bag, mat, n = 1) { bag[mat] = (bag[mat] || 0) + n; }

export function canBuy(s, item) {
  if (item.type !== 'machine' && s.owned[item.id]) return { ok: false, why: 'Owned' };
  if (item.req && !s.owned[item.req]) {
    const r = SHOP.find((x) => x.id === item.req);
    return { ok: false, why: 'Needs ' + (r ? r.name : item.req) };
  }
  if (s.cash < item.price) return { ok: false, why: 'Not enough cash' };
  return { ok: true };
}

export function buy(s, id) {
  const item = SHOP.find((x) => x.id === id);
  const c = canBuy(s, item);
  if (!c.ok) return c;
  s.cash -= item.price;
  if (item.type === 'machine') { s.inv[id] = (s.inv[id] || 0) + 1; if (id === 'shredder') s.owned.shredder = true; }
  else s.owned[id] = true;
  if (item.type === 'tool') s.tool = id;
  return { ok: true, item };
}

export function shipmentAvailable(s, sh) {
  if (sh.unlock && s.lifetime < sh.unlock) return { ok: false, why: 'Unlocks at ' + sh.unlock.toLocaleString('en-US') + ' lifetime revenue' };
  if (s.cash < sh.price) return { ok: false, why: 'Not enough cash' };
  return { ok: true };
}

// Pick shipment contents from its weighted mix. rnd is injectable for tests.
export function rollShipment(sh, rnd = Math.random) {
  const n = sh.count[0] + Math.floor(rnd() * (sh.count[1] - sh.count[0] + 1));
  const entries = Object.entries(sh.mix), total = entries.reduce((a, [, w]) => a + w, 0);
  const out = [];
  for (let i = 0; i < n; i++) {
    let r = rnd() * total;
    for (const [id, w] of entries) { if ((r -= w) <= 0) { out.push(id); break; } }
    if (out.length <= i) out.push(entries[entries.length - 1][0]);
  }
  return out;
}

export function expectedValue(sh) {
  const entries = Object.entries(sh.mix), total = entries.reduce((a, [, w]) => a + w, 0);
  let per = 0;
  for (const [id, w] of entries) {
    const m = totalMats(id);
    per += (w / total) * Object.entries(m).reduce((a, [k, n]) => a + MATERIALS[k].value * n, 0);
  }
  return Math.round(per * (sh.count[0] + sh.count[1]) / 2);
}

// Shredder output for one object: whole units by floor, the fraction by chance.
// Never returns more than the object contains.
export function shredYield(id, recovery, rnd = Math.random) {
  const out = {};
  for (const [m, n] of Object.entries(totalMats(id))) {
    const exact = n * recovery;
    const k = Math.min(n, Math.floor(exact) + (rnd() < exact - Math.floor(exact) ? 1 : 0));
    if (k > 0) out[m] = k;
  }
  return out;
}

export function rollTreasure(rnd = Math.random) {
  let r = rnd();
  let tier = RARITY[RARITY.length - 1];
  for (const t of RARITY) { if ((r -= t.p) <= 0) { tier = t; break; } }
  const value = Math.round(tier.lo + (tier.hi - tier.lo) * Math.pow(rnd(), 2));
  const name = tier.items[Math.floor(rnd() * tier.items.length)];
  return { rarity: tier.id, color: tier.color, value, name };
}

export { wholeValue, SHIPMENTS };

export function serialize(s) { return JSON.stringify(s); }
export function deserialize(txt) {
  const base = newState();
  const d = JSON.parse(txt);
  if (!d || d.v !== 1) throw new Error('Unknown save version');
  return { ...base, ...d, story: { ...base.story, ...d.story }, stats: { ...base.stats, ...d.stats }, inv: { ...base.inv, ...d.inv } };
}
