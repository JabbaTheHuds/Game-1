// Placeable machines: conveyor, automatic feeder, automatic shredder.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { MACHINES } from './data.js';
import * as TX from './textures.js';
import { mesh, rbox, box, cyl, std, mat } from './models.js';

let beltTex = null;
export const beltTextures = [];

export function footprint(type, rot) {
  const [w, d] = MACHINES[type].foot;
  return rot % 2 ? [d, w] : [w, d];
}
export const forward = (rot) => new THREE.Vector3(Math.sin(rot * Math.PI / 2), 0, Math.cos(rot * Math.PI / 2));

// Snap a floor point so the footprint lands on whole metres.
export function snap(type, rot, x, z) {
  const [w, d] = footprint(type, rot);
  const sx = w % 2 ? Math.floor(x) + 0.5 : Math.round(x);
  const sz = d % 2 ? Math.floor(z) + 0.5 : Math.round(z);
  return [sx, sz];
}

export function aabbOf(type, rot, x, z) {
  const [w, d] = footprint(type, rot);
  return { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 };
}

function buildConveyor(g) {
  if (!beltTex) { beltTex = TX.belt(); beltTextures.push(beltTex); }
  const frame = std('#2f6f9e', 0.5, 0.4);
  mesh(box(0.08, 0.16, 2), frame, -0.48, 0.42, 0, g);
  mesh(box(0.08, 0.16, 2), frame, 0.48, 0.42, 0, g);
  const belt = mesh(new THREE.PlaneGeometry(0.9, 2), mat('belt', { map: beltTex, roughness: 0.85 }), 0, 0.5, 0, g);
  belt.rotation.x = -Math.PI / 2;
  mesh(box(0.88, 0.06, 1.96), std('#1d1f21', 0.8), 0, 0.44, 0, g);
  for (const z of [-0.8, 0.8]) for (const x of [-0.42, 0.42]) mesh(box(0.07, 0.38, 0.07), std('#3b3f44', 0.6, 0.5), x, 0.19, z, g);
  for (const z of [-0.95, 0.95]) { const r = mesh(cyl(0.06, 0.06, 0.9, 10), std('#9aa0a6', 0.3, 0.8), 0, 0.45, z, g); r.rotation.z = Math.PI / 2; }
  const arrow = mesh(new THREE.ConeGeometry(0.1, 0.22, 3), std('#f2b705', 0.6), 0.48, 0.56, 0.4, g); arrow.rotation.x = Math.PI / 2;
}

function buildFeeder(g, parts) {
  const body = std('#e8642c', 0.5, 0.3);
  mesh(rbox(0.96, 0.7, 0.96, 0.06), body, 0, 0.35, 0, g);
  mesh(new THREE.PlaneGeometry(0.96, 0.22), mat('fhaz', { map: TX.hazard(2, 1) }), 0, 0.5, 0.485, g);
  const turret = new THREE.Group(); turret.position.set(0, 0.7, 0); g.add(turret);
  mesh(cyl(0.34, 0.42, 0.26, 16), std('#3b3f44', 0.5, 0.6), 0, 0.13, 0, turret);
  const arm = new THREE.Group(); arm.position.set(0, 0.32, 0); turret.add(arm);
  mesh(box(0.16, 0.16, 1.4), std('#f2b705', 0.5, 0.3), 0, 0.08, 0.6, arm);
  mesh(cyl(0.16, 0.16, 0.07, 16), std('#cfd3d6', 0.3, 0.8), 0, -0.02, 1.28, arm);
  parts.turret = turret; parts.arm = arm;
}

function buildShredder(g, parts) {
  const body = std('#f2b705', 0.5, 0.3), dark = std('#2a2c2f', 0.6, 0.5);
  mesh(rbox(3, 0.5, 3, 0.06), body, 0, 0.25, 0, g);
  for (const [x, z, w, d] of [[-1.45, 0, 0.1, 3], [1.45, 0, 0.1, 3], [0, -1.45, 3, 0.1], [0, 1.45, 3, 0.1]]) mesh(box(w, 1.1, d), std('#d9a227', 0.5, 0.4), x, 1.05, z, g);
  mesh(new THREE.PlaneGeometry(2.8, 2.8), mat('void', { color: '#0b0b0c' }), 0, 0.51, 0, g).rotation.x = -Math.PI / 2;
  const shafts = [];
  for (const x of [-0.45, 0.45]) {
    const s = new THREE.Group(); s.position.set(x, 0.85, 0); g.add(s);
    const ax = mesh(cyl(0.12, 0.12, 2.6, 10), dark, 0, 0, 0, s); ax.rotation.x = Math.PI / 2;
    for (let i = 0; i < 9; i++) { const t = mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.12, 6), std('#9aa0a6', 0.3, 0.85), 0, 0, -1.1 + i * 0.275, s); t.rotation.x = Math.PI / 2; t.rotation.y = i * 0.5; }
    shafts.push(s);
  }
  for (const x of [-1.52, 1.52]) mesh(new THREE.PlaneGeometry(2.9, 0.35), mat('shaz', { map: TX.hazard(5, 1) }), x, 0.65, 0, g).rotation.y = x > 0 ? Math.PI / 2 : -Math.PI / 2;
  // output chute and storage drum on the side
  const chute = mesh(box(0.6, 0.15, 1.0), dark, 1.75, 0.8, 0, g); chute.rotation.z = -0.5;
  mesh(cyl(0.5, 0.5, 0.9, 16), std('#2f8f83', 0.5, 0.4), 2.1, 0.45, 0, g);
  const lamp = mesh(new THREE.SphereGeometry(0.1, 10, 8), mat('shlampIdle', { color: '#3dff6b', emissive: '#3dff6b', emissiveIntensity: 1 }), -1.2, 1.7, -1.2, g);
  parts.shafts = shafts; parts.lamp = lamp; parts.out = new THREE.Vector3(2.1, 1.0, 0);
}

export function buildMachine(type) {
  const g = new THREE.Group(), parts = {};
  if (type === 'conveyor') buildConveyor(g);
  else if (type === 'feeder') buildFeeder(g, parts);
  else buildShredder(g, parts);
  return { group: g, parts };
}

export function physicsFor(type) {
  // returns static boxes in local space: [x,y,z,w,h,d]
  if (type === 'conveyor') return [[0, 0.25, 0, 0.98, 0.5, 2]];
  if (type === 'feeder') return [[0, 0.35, 0, 0.96, 0.7, 0.96]];
  return [[0, 0.2, 0, 3, 0.4, 3]]; // low plate: anything above it inside the hopper is eaten
}
export function playerTop(type) { return type === 'conveyor' ? 0.5 : type === 'feeder' ? 1.3 : 1.6; }

export function makeGhost(type) {
  const { group } = buildMachine(type);
  const ghostMat = new THREE.MeshBasicMaterial({ color: '#5dff8a', transparent: true, opacity: 0.4, depthWrite: false });
  group.traverse((o) => { if (o.isMesh) { o.material = ghostMat; o.castShadow = false; } });
  group.userData.ghostMat = ghostMat;
  return group;
}

export function addBodies(world, physMat, type, x, z, rot) {
  const q = new CANNON.Quaternion(); q.setFromEuler(0, rot * Math.PI / 2, 0);
  return physicsFor(type).map(([lx, ly, lz, w, h, d]) => {
    const b = new CANNON.Body({ mass: 0, material: physMat, shape: new CANNON.Box(new CANNON.Vec3(w / 2, h / 2, d / 2)) });
    const off = q.vmult(new CANNON.Vec3(lx, ly, lz));
    b.position.set(x + off.x, off.y, z + off.z); b.quaternion.copy(q);
    world.addBody(b);
    return b;
  });
}
