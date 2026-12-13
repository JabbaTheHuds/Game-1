// Stylized low-poly models built from primitives. Every look a DEFS entry names is here.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { MATERIALS } from './data.js';
import * as TX from './textures.js';

const M = {};
const mat = (key, opts) => (M[key] ||= new THREE.MeshStandardMaterial(opts));
const std = (color, rough = 0.7, metal = 0) => mat(`${color}|${rough}|${metal}`, { color, roughness: rough, metalness: metal });

const geoCache = {};
const rbox = (w, h, d, r = 0.03) => (geoCache[`rb${w}|${h}|${d}|${r}`] ||= new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.2, h / 2.2, d / 2.2)));
const box = (w, h, d) => (geoCache[`b${w}|${h}|${d}`] ||= new THREE.BoxGeometry(w, h, d));
const cyl = (rt, rb, h, s = 16) => (geoCache[`c${rt}|${rb}|${h}|${s}`] ||= new THREE.CylinderGeometry(rt, rb, h, s));

function mesh(geo, material, x = 0, y = 0, z = 0, parent) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  if (parent) parent.add(m);
  return m;
}

let grilleTex, labelTex;
const LOOKS = {
  radio(g) {
    const body = ['#2f8f83', '#c4562f', '#e0b23a', '#6b7fa8'][Math.floor(Math.random() * 4)];
    mesh(rbox(0.55, 0.32, 0.22, 0.06), std(body, 0.55), 0, 0, 0, g);
    grilleTex ||= TX.grille();
    mesh(new THREE.CircleGeometry(0.11, 20), mat('grille', { map: grilleTex, roughness: 0.9 }), -0.12, 0, 0.111, g);
    mesh(rbox(0.18, 0.08, 0.02, 0.01), std('#f1e6c8', 0.4), 0.14, 0.06, 0.112, g);
    for (const x of [0.09, 0.19]) mesh(cyl(0.025, 0.025, 0.03, 10), std('#222', 0.4), x, -0.07, 0.115, g).rotation.x = Math.PI / 2;
    const ant = mesh(cyl(0.006, 0.006, 0.5, 6), std('#cfd3d6', 0.2, 0.9), 0.2, 0.36, -0.05, g); ant.rotation.z = -0.4;
  },
  can(g) {
    const c = ['#d23f2f', '#2f6fd2', '#e7c52f', '#3a9b52'][Math.floor(Math.random() * 4)];
    mesh(cyl(0.17, 0.17, 0.42, 18), std(c, 0.45, 0.3), 0, 0, 0, g);
    mesh(cyl(0.172, 0.172, 0.14, 18), std('#efe7d6', 0.6), 0, 0.02, 0, g);
    mesh(cyl(0.15, 0.15, 0.02, 18), std('#9aa0a6', 0.3, 0.8), 0, 0.215, 0, g);
  },
  pipe(g) { const p = mesh(cyl(0.1, 0.1, 1.2, 14), std('#7b746c', 0.5, 0.6), 0, 0, 0, g); p.rotation.z = Math.PI / 2;
    for (const x of [-0.58, 0.58]) { const f = mesh(cyl(0.13, 0.13, 0.05, 14), std('#5f5952', 0.5, 0.6), x, 0, 0, g); f.rotation.z = Math.PI / 2; } },
  cpipe(g) { const p = mesh(cyl(0.08, 0.08, 1.0, 12), std('#c8733b', 0.35, 0.85), 0, 0, 0, g); p.rotation.z = Math.PI / 2;
    const e = mesh(new THREE.TorusGeometry(0.1, 0.08, 8, 12, Math.PI / 2), std('#b5642f', 0.35, 0.85), 0.5, 0.1, 0, g); e.rotation.z = -Math.PI / 2; e.scale.set(0.6, 0.6, 1); },
  motor(g) {
    const m = mesh(cyl(0.18, 0.18, 0.42, 18), std('#2f6f9e', 0.5, 0.4), 0, 0.02, 0, g); m.rotation.z = Math.PI / 2;
    for (let i = -3; i <= 3; i++) { const f = mesh(cyl(0.195, 0.195, 0.02, 18), std('#285f88', 0.5, 0.4), i * 0.05, 0.02, 0, g); f.rotation.z = Math.PI / 2; }
    mesh(box(0.4, 0.06, 0.36), std('#3b3f44', 0.6, 0.5), 0, -0.18, 0, g);
    const s = mesh(cyl(0.03, 0.03, 0.14, 8), std('#cfd3d6', 0.2, 0.9), 0.28, 0.02, 0, g); s.rotation.z = Math.PI / 2;
    mesh(box(0.12, 0.08, 0.1), std('#22262a', 0.6), -0.02, 0.2, 0, g);
  },
  crt_shell(g) {
    mesh(rbox(0.52, 0.46, 0.3, 0.05), std('#d9ceb2', 0.75), 0, 0, 0, g);
    mesh(rbox(0.36, 0.32, 0.12, 0.04), std('#cfc3a6', 0.75), 0, 0.01, -0.19, g);
  },
  crt_tube(g) {
    mesh(rbox(0.42, 0.36, 0.22, 0.05), std('#d9ceb2', 0.75), 0, 0, 0, g);
    mesh(rbox(0.36, 0.28, 0.02, 0.03), mat('crtglass', { color: '#1d3b3a', roughness: 0.15, metalness: 0.2, emissive: '#0a2a26', emissiveIntensity: 0.6 }), 0, 0.02, 0.111, g);
  },
  monitor(g) { LOOKS.crt_shell(g); },
  pc_case(g) {
    mesh(rbox(0.22, 0.46, 0.48, 0.025), std('#d6ccb4', 0.75), 0, 0, 0, g);
    mesh(box(0.16, 0.05, 0.01), std('#3a3a3a', 0.5), 0, 0.14, 0.241, g);
    mesh(box(0.16, 0.05, 0.01), std('#3a3a3a', 0.5), 0, 0.07, 0.241, g);
    mesh(cyl(0.015, 0.015, 0.01, 10), mat('pwr', { color: '#4dff88', emissive: '#2bdc66', emissiveIntensity: 0.6 }), 0.05, -0.15, 0.241, g).rotation.x = Math.PI / 2;
    labelTex ||= TX.label('MERIDIAN');
    mesh(new THREE.PlaneGeometry(0.14, 0.035), mat('mlabel', { map: labelTex, roughness: 0.8 }), 0, -0.05, 0.242, g);
    mesh(box(0.06, 0.012, 0.01), std('#2a2a2a', 0.5), -0.03, 0.03, 0.242, g);
    for (let i = 0; i < 5; i++) mesh(box(0.005, 0.14, 0.12), std('#bfb59c', 0.8), 0.111, 0.05 - i * 0.0, -0.12 + i * 0.03, g);
    mesh(box(0.008, 0.08, 0.04), std('#2a2a2a', 0.5), -0.1, 0.18, -0.241, g);
    for (let i = 0; i < 3; i++) mesh(box(0.14, 0.01, 0.004), std('#2a2a2a', 0.5), 0, 0.1 - i * 0.03, -0.241, g);
    if (Math.random() < 0.5) mesh(new THREE.PlaneGeometry(0.06, 0.04), std(['#f2b705', '#e8642c', '#2f8f83'][Math.floor(Math.random() * 3)], 0.8), 0.112, -0.12, 0.1, g).rotation.y = Math.PI / 2;
  },
  board(g) {
    mesh(box(0.3, 0.02, 0.24), std('#1f7a3d', 0.6), 0, 0, 0, g);
    mesh(box(0.06, 0.02, 0.06), std('#202020', 0.4), 0.05, 0.02, 0.03, g);
    mesh(box(0.1, 0.015, 0.03), std('#d9a637', 0.3, 0.9), -0.07, 0.015, -0.08, g);
    for (let i = 0; i < 4; i++) mesh(box(0.012, 0.03, 0.012), std('#b5642f', 0.4, 0.8), -0.1 + i * 0.03, 0.02, 0.07, g);
  },
  drive(g) { mesh(rbox(0.15, 0.04, 0.2, 0.008), std('#b8bec4', 0.35, 0.8), 0, 0, 0, g); mesh(box(0.1, 0.002, 0.08), std('#ececec', 0.5), 0, 0.021, 0.03, g); },
  prn_shell(g) {
    mesh(rbox(0.6, 0.3, 0.45, 0.05), std('#e6e0d0', 0.7), 0, 0, 0, g);
    mesh(box(0.42, 0.02, 0.2), std('#5c5c5c', 0.6), 0, 0.15, -0.06, g);
    mesh(box(0.36, 0.01, 0.16), std('#ffffff', 0.9), 0, 0.165, -0.06, g);
    mesh(box(0.12, 0.04, 0.02), std('#3a3a3a', 0.4), 0.18, 0.08, 0.225, g);
    mesh(box(0.44, 0.06, 0.18), std('#d2cbb8', 0.7), 0, -0.1, 0.24, g);
    mesh(box(0.38, 0.12, 0.01), std('#ffffff', 0.9), 0, 0.2, -0.17, g).rotation.x = -0.4;
    for (let i = 0; i < 4; i++) mesh(box(0.025, 0.012, 0.012), std(i ? '#5c5c5c' : '#3dff6b', 0.4), 0.14 + i * 0.035, 0.12, 0.2, g);
  },
  prn_mech(g) { mesh(box(0.4, 0.08, 0.14), std('#6d7378', 0.5, 0.6), 0, 0, 0, g); const r = mesh(cyl(0.03, 0.03, 0.42, 10), std('#2a2a2a', 0.8), 0, 0.05, 0, g); r.rotation.z = Math.PI / 2; },
  cab_frame(g) {
    mesh(rbox(0.5, 1.3, 0.6, 0.03), std('#7c8b6a', 0.55, 0.35), 0, 0, 0, g);
    for (const y of [0.38, 0, -0.38]) {
      mesh(box(0.44, 0.32, 0.02), std('#8a9a76', 0.5, 0.35), 0, y, 0.305, g);
      mesh(box(0.14, 0.03, 0.03), std('#c9cdd0', 0.25, 0.9), 0, y + 0.06, 0.325, g);
      mesh(box(0.1, 0.05, 0.005), std('#f1e6c8', 0.8), 0, y - 0.05, 0.317, g);
    }
  },
  drawer(g) { mesh(box(0.44, 0.3, 0.5), std('#8a9a76', 0.55, 0.35), 0, 0, 0, g); mesh(box(0.14, 0.03, 0.03), std('#c9cdd0', 0.25, 0.9), 0, 0.06, 0.26, g); },
  rack(g) {
    mesh(rbox(0.62, 1.8, 0.7, 0.03), std('#25282c', 0.6, 0.4), 0, 0, 0, g);
    const ledOn = mat('led', { color: '#7dff9b', emissive: '#3dff6b', emissiveIntensity: 1.2 });
    const ledAmb = mat('led2', { color: '#ffb02e', emissive: '#ff8a00', emissiveIntensity: 1.2 });
    for (let i = 0; i < 7; i++) {
      mesh(box(0.54, 0.18, 0.01), std('#3a3f45', 0.5, 0.5), 0, 0.7 - i * 0.22, 0.351, g);
      mesh(box(0.02, 0.02, 0.01), Math.random() < 0.7 ? ledOn : ledAmb, 0.22, 0.7 - i * 0.22, 0.358, g);
    }
  },
  blade(g) { mesh(box(0.5, 0.08, 0.6), std('#4a5058', 0.4, 0.6), 0, 0, 0, g); mesh(box(0.3, 0.01, 0.3), std('#1f7a3d', 0.6), 0, 0.045, 0, g); },
  psu(g) { mesh(rbox(0.3, 0.15, 0.3, 0.02), std('#8d949b', 0.4, 0.7), 0, 0, 0, g); grilleTex ||= TX.grille(); mesh(new THREE.CircleGeometry(0.06, 16), mat('grille', { map: grilleTex }), 0, 0, 0.151, g); },
};

export function buildLook(look) {
  const g = new THREE.Group();
  LOOKS[look](g);
  return g;
}

// Material chunks: each material has its own shape so they read at a glance.
const CHUNK_GEO = {
  plastic: () => new THREE.IcosahedronGeometry(0.09, 0),
  glass: () => new THREE.TetrahedronGeometry(0.11, 0),
  steel: () => new RoundedBoxGeometry(0.14, 0.12, 0.14, 1, 0.02),
  aluminum: () => new THREE.BoxGeometry(0.2, 0.04, 0.14),
  copper: () => new THREE.TorusGeometry(0.06, 0.028, 6, 12),
  gold: () => new RoundedBoxGeometry(0.12, 0.07, 0.07, 1, 0.015),
};
const CHUNK_MAT = {
  plastic: () => new THREE.MeshStandardMaterial({ color: MATERIALS.plastic.color, roughness: 0.5, flatShading: true }),
  glass: () => new THREE.MeshStandardMaterial({ color: MATERIALS.glass.color, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.75, flatShading: true }),
  steel: () => new THREE.MeshStandardMaterial({ color: MATERIALS.steel.color, roughness: 0.4, metalness: 0.8 }),
  aluminum: () => new THREE.MeshStandardMaterial({ color: MATERIALS.aluminum.color, roughness: 0.25, metalness: 0.9 }),
  copper: () => new THREE.MeshStandardMaterial({ color: MATERIALS.copper.color, roughness: 0.3, metalness: 0.9 }),
  gold: () => new THREE.MeshStandardMaterial({ color: MATERIALS.gold.color, roughness: 0.2, metalness: 1, emissive: 0x6a4a00, emissiveIntensity: 0.4 }),
};
const chunkGeo = {}, chunkMat = {};
export function buildChunk(m) {
  const me = new THREE.Mesh(chunkGeo[m] ||= CHUNK_GEO[m](), chunkMat[m] ||= CHUNK_MAT[m]());
  me.castShadow = true;
  return me;
}

// Treasure models differ by name, not just by colour.
export function buildTreasure(t) {
  const g = new THREE.Group(), glow = new THREE.PointLight(t.color, 1.2, 2.5);
  glow.position.y = 0.2; g.add(glow);
  const n = t.name;
  if (n.includes('Cash')) { for (let i = 0; i < 3; i++) mesh(box(0.16, 0.025, 0.07), std('#5d8f4f', 0.8), 0, i * 0.027, 0, g); mesh(box(0.03, 0.08, 0.072), std('#e8e1cc', 0.8), 0, 0.03, 0, g); }
  else if (n.includes('coin')) { for (let i = 0; i < (n.includes('roll') ? 5 : 1); i++) mesh(cyl(0.05, 0.05, 0.012, 20), std(n.includes('Silver') ? '#d8dde2' : '#c9a227', 0.25, 1), 0, i * 0.013, 0, g); }
  else if (n.includes('watch')) { const w = mesh(cyl(0.05, 0.05, 0.02, 20), std('#d8c27a', 0.2, 1), 0, 0, 0, g); w.rotation.x = Math.PI / 2; mesh(new THREE.TorusGeometry(0.015, 0.005, 6, 10), std('#d8c27a', 0.2, 1), 0, 0.06, 0, g); }
  else if (n.includes('Gold bar')) mesh(rbox(0.2, 0.06, 0.09, 0.01), std('#ffcc33', 0.15, 1), 0, 0, 0, g);
  else if (n.includes('gemstone')) mesh(new THREE.OctahedronGeometry(0.07, 0), mat('gem', { color: '#c58bff', roughness: 0.05, metalness: 0.2, emissive: '#5a1fa0', emissiveIntensity: 0.6, flatShading: true }), 0, 0.04, 0, g);
  else if (n.includes('processor') || n.includes('circuit')) { mesh(box(0.1, 0.012, 0.1), std('#2b2f36', 0.3, 0.5), 0, 0, 0, g); mesh(box(0.06, 0.004, 0.06), std('#d9a637', 0.2, 1), 0, 0.008, 0, g); }
  else if (n.includes('bond')) { mesh(box(0.16, 0.005, 0.22), std('#f4ecd2', 0.9), 0, 0, 0, g); mesh(cyl(0.025, 0.025, 0.006, 16), std('#b8322a', 0.5), 0.04, 0.005, 0.06, g); }
  else { mesh(new THREE.IcosahedronGeometry(0.08, 1), mat('core', { color: '#ff5d5d', emissive: '#ff2d2d', emissiveIntensity: 1.2, roughness: 0.2 }), 0, 0.05, 0, g); }
  return g;
}

export function buildBadge() {
  const g = new THREE.Group();
  mesh(box(0.09, 0.005, 0.13), std('#f2efe6', 0.6), 0, 0, 0, g);
  mesh(box(0.09, 0.006, 0.03), std('#e8642c', 0.6), 0, 0.001, -0.05, g);
  mesh(box(0.035, 0.006, 0.04), std('#8a8f96', 0.6), -0.02, 0.001, 0.0, g);
  const glow = new THREE.PointLight('#ffd9a0', 1, 2); glow.position.y = 0.2; g.add(glow);
  return g;
}

export { mesh, rbox, box, cyl, std, mat };
