// All tunable game content lives here: materials, objects, shop, shipments, story.

export const MATERIALS = {
  plastic:  { name: 'Plastic',  value: 2,  color: 0x4aa3df },
  glass:    { name: 'Glass',    value: 3,  color: 0x9fe8e0 },
  steel:    { name: 'Steel',    value: 4,  color: 0x7d858c },
  aluminum: { name: 'Aluminum', value: 6,  color: 0xd9dde0 },
  copper:   { name: 'Copper',   value: 12, color: 0xd9773a },
  gold:     { name: 'Gold',     value: 25, color: 0xf2c230 },
};
export const MAT_IDS = Object.keys(MATERIALS);

// Destructible definitions. A def either drops materials directly (mats) or
// splits into parts. Parts marked hidden sit inside the shell and appear on break.
// tier: minimum tool tier able to damage it.
export const DEFS = {
  radio:    { name: 'Old radio', size: [0.55, 0.32, 0.22], mass: 3, hp: 12, mats: { plastic: 3, copper: 1, steel: 1 }, treasure: 0.03, look: 'radio' },
  can:      { name: 'Paint canister', size: [0.34, 0.42, 0.34], mass: 2, hp: 7, mats: { steel: 2 }, treasure: 0.02, look: 'can' },
  pipe:     { name: 'Steel pipe', size: [1.2, 0.2, 0.2], mass: 4, hp: 10, mats: { steel: 3 }, treasure: 0, look: 'pipe' },
  cpipe:    { name: 'Copper pipe', size: [1.0, 0.16, 0.16], mass: 3, hp: 9, mats: { copper: 2 }, treasure: 0, look: 'cpipe' },
  motor:    { name: 'Electric motor', size: [0.5, 0.42, 0.42], mass: 12, hp: 34, mats: { copper: 4, steel: 3 }, treasure: 0.02, look: 'motor' },

  crt_shell: { name: 'Monitor housing', size: [0.52, 0.46, 0.3], mass: 3, hp: 10, mats: { plastic: 4 }, treasure: 0.02, look: 'crt_shell' },
  crt_tube:  { name: 'Picture tube', size: [0.42, 0.36, 0.22], mass: 4, hp: 8, mats: { glass: 4, copper: 1 }, treasure: 0, look: 'crt_tube' },
  monitor:   { name: 'CRT monitor', size: [0.52, 0.46, 0.52], mass: 7, hp: 16, look: 'monitor',
               parts: [['crt_shell', [0, 0, -0.11]], ['crt_tube', [0, 0, 0.15]]] },

  pc_case:   { name: 'Computer case', size: [0.22, 0.46, 0.48], mass: 4, hp: 12, mats: { steel: 5 }, treasure: 0.03, look: 'pc_case' },
  board:     { name: 'Circuit board', size: [0.3, 0.03, 0.24], mass: 0.5, hp: 4, mats: { copper: 2, gold: 1 }, treasure: 0.06, look: 'board', hidden: true },
  drive:     { name: 'Hard drive', size: [0.15, 0.04, 0.2], mass: 0.7, hp: 5, mats: { aluminum: 3 }, treasure: 0.03, look: 'drive', hidden: true },
  computer:  { name: 'Desktop computer', size: [0.22, 0.46, 0.48], mass: 8, hp: 18, look: 'pc_case',
               parts: [['pc_case', [0, 0, 0]], ['board', [0, 0.05, 0]], ['drive', [0, -0.12, 0.05]]] },

  prn_shell: { name: 'Printer shell', size: [0.6, 0.3, 0.45], mass: 4, hp: 12, mats: { plastic: 5 }, treasure: 0.02, look: 'prn_shell' },
  prn_mech:  { name: 'Print mechanism', size: [0.4, 0.12, 0.18], mass: 2, hp: 8, mats: { steel: 2, aluminum: 1, copper: 1 }, treasure: 0.03, look: 'prn_mech', hidden: true },
  printer:   { name: 'Office printer', size: [0.6, 0.3, 0.45], mass: 9, hp: 20, look: 'prn_shell',
               parts: [['prn_shell', [0, 0, 0]], ['prn_mech', [0, 0, 0]]] },

  cab_frame: { name: 'Cabinet frame', size: [0.5, 1.3, 0.6], mass: 18, hp: 40, mats: { steel: 7 }, treasure: 0.02, tier: 2, look: 'cab_frame' },
  drawer:    { name: 'Drawer', size: [0.44, 0.3, 0.5], mass: 3, hp: 10, mats: { steel: 2 }, treasure: 0.22, look: 'drawer', hidden: true },
  cabinet:   { name: 'Filing cabinet', size: [0.5, 1.3, 0.6], mass: 26, hp: 45, tier: 2, look: 'cab_frame',
               parts: [['cab_frame', [0, 0, 0]], ['drawer', [0, 0.38, 0]], ['drawer', [0, 0, 0]], ['drawer', [0, -0.38, 0]]] },

  rack:      { name: 'Rack frame', size: [0.62, 1.8, 0.7], mass: 30, hp: 70, mats: { steel: 9 }, treasure: 0.02, tier: 3, look: 'rack' },
  blade:     { name: 'Server blade', size: [0.5, 0.09, 0.6], mass: 4, hp: 12, mats: { copper: 2, aluminum: 2, gold: 1 }, treasure: 0.08, look: 'blade', hidden: true },
  psu:       { name: 'Power supply', size: [0.3, 0.15, 0.3], mass: 3, hp: 10, mats: { copper: 2, steel: 2 }, treasure: 0.03, look: 'psu', hidden: true },
  server:    { name: 'Server cabinet', size: [0.62, 1.8, 0.7], mass: 45, hp: 80, tier: 3, look: 'rack',
               parts: [['rack', [0, 0, 0]], ['blade', [0, 0.45, 0]], ['blade', [0, 0.15, 0]], ['blade', [0, -0.15, 0]], ['psu', [0, -0.55, 0]]] },
};

// Total materials inside a def, counting every part.
export function totalMats(id) {
  const d = DEFS[id], out = {};
  const add = (m, k = 1) => { for (const [mat, n] of Object.entries(m)) out[mat] = (out[mat] || 0) + n * k; };
  if (d.mats) add(d.mats);
  if (d.parts) for (const [p] of d.parts) add(totalMats(p));
  return out;
}
export const matValue = (mats) => Object.entries(mats).reduce((s, [m, n]) => s + MATERIALS[m].value * n, 0);
// Path A: selling the object whole pays well under its parts.
export const wholeValue = (id) => Math.max(1, Math.round(matValue(totalMats(id)) * 0.4));

export const TOOLS = {
  hammer:  { name: 'Basic hammer', tier: 1, dmg: 6,  rate: 0.42, reach: 2.6, kind: 'swing' },
  rhammer: { name: 'Reinforced hammer', tier: 2, dmg: 15, rate: 0.4, reach: 2.8, kind: 'swing' },
  cutter:  { name: 'Powered cutter', tier: 3, dmg: 10, rate: 0.11, reach: 3.2, kind: 'beam' },
};

// Purchases. type tool = unlock a tool, upgrade = one-off perk, machine = adds a placeable to inventory.
export const SHOP = [
  { id: 'rhammer',  type: 'tool',    name: 'Reinforced hammer', price: 100,  desc: 'Two and a half times the hit. Breaks filing cabinets.' },
  { id: 'cart',     type: 'upgrade', name: 'Large collection cart', price: 200, desc: 'Carry 120 material units instead of 40.' },
  { id: 'magnet',   type: 'upgrade', name: 'Magnet glove', price: 250, desc: 'Pull loose materials in from 4.5 m instead of 1.6 m.' },
  { id: 'boots',    type: 'upgrade', name: 'Work boots', price: 300, desc: 'Walk and sprint 30% faster.' },
  { id: 'cutter',   type: 'tool',    name: 'Powered cutter', price: 450, desc: 'Hold to cut. Fast, long reach, breaks server cabinets.', req: 'rhammer' },
  { id: 'grading',  type: 'upgrade', name: 'Material grading licence', price: 700, desc: 'The exchange pays 20% more for every material.' },
  { id: 'conveyor', type: 'machine', name: 'Conveyor segment', price: 150,  desc: 'Moves anything on it 2 m/s. Press B to place.' },
  { id: 'feeder',   type: 'machine', name: 'Automatic feeder', price: 600,  desc: 'Robot arm. Lifts objects within 6 m onto the conveyor in front of it.' },
  { id: 'shredder', type: 'machine', name: 'Automatic shredder', price: 1800, desc: 'Eats anything dropped in. Recovers 70% of materials into storage.' },
  { id: 'autosell', type: 'upgrade', name: 'Exchange link', price: 1200, desc: 'Facility storage sells itself every few seconds.', req: 'shredder' },
  { id: 'overdrive',type: 'upgrade', name: 'Shredder overdrive', price: 2500, desc: 'Shredders work twice as fast and recover 80%.', req: 'shredder' },
];

export const MACHINES = {
  conveyor: { name: 'Conveyor', foot: [1, 2] },
  feeder:   { name: 'Automatic feeder', foot: [1, 1] },
  shredder: { name: 'Automatic shredder', foot: [3, 3] },
};

export const SHIPMENTS = [
  { id: 'contract', name: 'Meridian contract load', price: 0, count: [32, 40],
    mix: { radio: 6, can: 5, pipe: 4, cpipe: 2, monitor: 5, computer: 6, printer: 3, motor: 2, cabinet: 1 },
    desc: 'Free surplus from Meridian. Small office and electrical scrap.' },
  { id: 'office', name: 'Office clear-out', price: 120, count: [36, 44], unlock: 500,
    mix: { computer: 8, monitor: 6, printer: 5, cabinet: 4, radio: 2, server: 1 },
    desc: 'Computers, printers and filing cabinets. Better finds.' },
  { id: 'industrial', name: 'Industrial surplus', price: 400, count: [34, 42], unlock: 2500,
    mix: { motor: 6, pipe: 5, cpipe: 5, cabinet: 3, server: 4, can: 3 },
    desc: 'Motors, copper and server cabinets. Needs the powered cutter.' },
];

// Treasure table from the design spec. Rolled only when a part was flagged to hold something.
export const RARITY = [
  { id: 'common',    p: 0.60,   lo: 10,     hi: 100,     color: '#d8d2c4', items: ['Cash bundle', 'Old coin'] },
  { id: 'uncommon',  p: 0.25,   lo: 100,    hi: 1000,    color: '#7fd17a', items: ['Silver coin roll', 'Pocket watch'] },
  { id: 'rare',      p: 0.11,   lo: 1000,   hi: 10000,   color: '#5fb4ff', items: ['Gold bar', 'Prototype processor'] },
  { id: 'epic',      p: 0.034,  lo: 10000,  hi: 75000,   color: '#c58bff', items: ['Rare gemstone', 'Experimental circuit'] },
  { id: 'legendary', p: 0.0055, lo: 75000,  hi: 500000,  color: '#ffb02e', items: ['Sealed bond certificate'] },
  { id: 'artifact',  p: 0.0005, lo: 500000, hi: 5000000, color: '#ff5d5d', items: ['Unmarked research core'] },
];

// Chapter one, delivered by the supervisor. Each step waits for a check in game.js.
export const STORY = [
  { id: 'start',    who: 'Evelyn Cross', text: 'Welcome to your first shift. Everything arriving here has already been assessed. Your job is to recover useful materials and dispose of the rest. Click to swing your hammer at anything in the delivery bay.', goal: 'Smash something in the delivery bay' },
  { id: 'collect',  who: 'Evelyn Cross', text: 'Good. Recovered materials drop out loose. Walk over them and your cart picks them up.', goal: 'Collect 10 material units' },
  { id: 'sell',     who: 'Evelyn Cross', text: 'Take them to the Material Exchange on the east wall and press E to sell.', goal: 'Sell at the Material Exchange' },
  { id: 'hammer',   who: 'Evelyn Cross', text: 'That money is yours to keep. The corporate terminal on the west wall sells equipment. A reinforced hammer will speed things up.', goal: 'Buy the reinforced hammer at the terminal' },
  { id: 'earn',     who: 'Evelyn Cross', text: 'Right-click picks objects up; left-click throws them. Whole objects thrown in the bulk chute sell at a discount, if you are in a hurry. Order more loads at the terminal whenever the bay runs low.', goal: 'Earn $500 in total revenue' },
  { id: 'cutter',   who: 'Evelyn Cross', text: 'Your numbers look good. Facility 09 is cleared for powered tools.', goal: 'Buy the powered cutter' },
  { id: 'shredder', who: 'Evelyn Cross', text: 'You will not keep up by hand forever. Buy an automatic shredder, press B, and place it in the processing area.', goal: 'Buy and place an automatic shredder' },
  { id: 'feed',     who: 'Evelyn Cross', text: 'Anything that falls into the shredder is processed into facility storage. Run a conveyor into it, or just throw things in. Storage sells at the exchange.', goal: 'Shred 8 objects' },
  { id: 'done',     who: 'Evelyn Cross', text: 'That concludes your first shift. A larger shipment is on its way, on us. The processing hall behind the north wall opens in a later contract.', goal: 'Grow the operation' },
];
export const BADGE = { who: 'Evelyn Cross', text: 'An ID badge for "R. Ostrander, Research Division"? We have no employee by that name. Probably an administrative error. Process it with the rest.' };

export function fmtMoney(n) {
  const neg = n < 0; n = Math.abs(n);
  let s;
  if (n >= 1e9) s = (n / 1e9).toFixed(n >= 1e11 ? 0 : 2).replace(/\.?0+$/, '') + 'B';
  else if (n >= 1e6) s = (n / 1e6).toFixed(2) + 'M';
  else s = Math.floor(n).toLocaleString('en-US');
  return (neg ? '-$' : '$') + s;
}
