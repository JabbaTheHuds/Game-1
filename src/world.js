// Zone 1: the receiving warehouse of Facility 09.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import * as TX from './textures.js';
import { mesh, rbox, box, cyl, std, mat } from './models.js';

export const ROOM = { x0: -20, x1: 20, z0: -15, z1: 15, h: 8 };
export const BAY = { x0: -19, x1: -7, z0: -14.5, z1: -5 };
export const BAY_DOOR = { x: -13, w: 5, h: 4.5 };
export const BUILD = { x0: 1, x1: 19.5, z0: -14.5, z1: 2 };
export const SPAWN = { x: -2, z: 9, yaw: 0.35 };

export function buildWorld(scene, world, physMat) {
  const colliders = [];   // player blockers: {x0,x1,z0,z1,top}
  const inter = [];       // interactables: {id, pos, r, label}
  const addStatic = (x, y, z, w, h, d, blockPlayer = true) => {
    const b = new CANNON.Body({ mass: 0, material: physMat, shape: new CANNON.Box(new CANNON.Vec3(w / 2, h / 2, d / 2)) });
    b.position.set(x, y, z); world.addBody(b);
    if (blockPlayer) colliders.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, top: y + h / 2 });
    return b;
  };

  // Floor
  const floorTex = TX.concrete('#a39d93', 10);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.92 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const fb = new CANNON.Body({ mass: 0, material: physMat, shape: new CANNON.Plane() });
  fb.quaternion.setFromEuler(-Math.PI / 2, 0, 0); world.addBody(fb);

  // Painted floor zones
  const stripe = (x0, x1, z0, z1, color = '#f2b705', w = 0.18) => {
    const m = std(color, 0.8);
    const add = (x, z, sx, sz) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz), m); p.rotation.x = -Math.PI / 2; p.position.set(x, 0.012, z); p.receiveShadow = true; scene.add(p); };
    add((x0 + x1) / 2, z0, x1 - x0, w); add((x0 + x1) / 2, z1, x1 - x0, w);
    add(x0, (z0 + z1) / 2, w, z1 - z0); add(x1, (z0 + z1) / 2, w, z1 - z0);
  };
  stripe(BAY.x0, BAY.x1, BAY.z0, BAY.z1);
  stripe(BUILD.x0, BUILD.x1, BUILD.z0, BUILD.z1, '#e8642c');
  const hz = new THREE.Mesh(new THREE.PlaneGeometry(BAY.x1 - BAY.x0, 0.6), new THREE.MeshStandardMaterial({ map: TX.hazard(14, 1), roughness: 0.8 }));
  hz.rotation.x = -Math.PI / 2; hz.position.set((BAY.x0 + BAY.x1) / 2, 0.013, BAY.z1 + 0.3); scene.add(hz);
  const floorText = (text, x, z, w, rot = 0, color = '#e8642c') => {
    const t = TX.sign(text, '', 'rgba(0,0,0,0)', color, 1024, 160);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.156), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.9 }));
    p.rotation.x = -Math.PI / 2; p.rotation.z = rot; p.position.set(x, 0.014, z); scene.add(p);
  };
  floorText('DELIVERY BAY', (BAY.x0 + BAY.x1) / 2, BAY.z1 - 0.9, 7, 0, '#f2b705');
  floorText('PROCESSING AREA', (BUILD.x0 + BUILD.x1) / 2, BUILD.z1 - 0.9, 8);

  // Walls: corrugated metal over a concrete base
  const wallMat = new THREE.MeshStandardMaterial({ map: TX.corrugated(), roughness: 0.7, metalness: 0.3 });
  const baseMat = new THREE.MeshStandardMaterial({ map: TX.concrete('#8e8a84', 3), roughness: 0.95 });
  const wall = (x, z, w, d, rotY) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, ROOM.h, d), wallMat); m.position.set(x, ROOM.h / 2, z); m.receiveShadow = true; scene.add(m);
    const b = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, 1.2, d + 0.02), baseMat); b.position.set(x, 0.6, z); b.receiveShadow = true; scene.add(b);
    addStatic(x, ROOM.h / 2, z, w, ROOM.h, d);
  };
  const T = 0.4;
  // North wall has the bay door opening
  const dl = BAY_DOOR.x - BAY_DOOR.w / 2, dr = BAY_DOOR.x + BAY_DOOR.w / 2;
  wall((ROOM.x0 + dl) / 2, ROOM.z0 - T / 2, dl - ROOM.x0, T);
  wall((dr + ROOM.x1) / 2, ROOM.z0 - T / 2, ROOM.x1 - dr, T);
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(BAY_DOOR.w, ROOM.h - BAY_DOOR.h, T), wallMat);
  lintel.position.set(BAY_DOOR.x, BAY_DOOR.h + (ROOM.h - BAY_DOOR.h) / 2, ROOM.z0 - T / 2); scene.add(lintel);
  wall(ROOM.x0 - T / 2, 0, T, 30); wall(ROOM.x1 + T / 2, 0, T, 30); wall(0, ROOM.z1 + T / 2, 40 + 2 * T, T);
  // the bay door opening is closed to the player but open to falling objects from outside
  colliders.push({ x0: dl, x1: dr, z0: ROOM.z0 - 3, z1: ROOM.z0, top: 99 });
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(BAY_DOOR.w + 2, 8), new THREE.MeshBasicMaterial({ color: '#cfe3ea' }));
  outside.position.set(BAY_DOOR.x, 4, ROOM.z0 - 2.5); scene.add(outside);
  // ramp outside the door that objects tumble down
  const ramp = addStatic(BAY_DOOR.x, 1.0, ROOM.z0 - 1.6, BAY_DOOR.w, 0.2, 3.2, false);
  ramp.quaternion.setFromEuler(-0.32, 0, 0);
  const rampM = mesh(box(BAY_DOOR.w, 0.2, 3.2), std('#6d7378', 0.6, 0.5), BAY_DOOR.x, 1.0, ROOM.z0 - 1.6, scene); rampM.rotation.x = -0.32;
  addStatic(dl - 0.1, 2, ROOM.z0 - 1.6, 0.2, 4, 3.2, false); addStatic(dr + 0.1, 2, ROOM.z0 - 1.6, 0.2, 4, 3.2, false);

  // Roll-up door (animated by the game)
  const door = new THREE.Group();
  for (let i = 0; i < 9; i++) mesh(box(BAY_DOOR.w, 0.48, 0.08), std(i % 2 ? '#c9a227' : '#d9b235', 0.6, 0.4), 0, 0.25 + i * 0.5, 0, door);
  door.position.set(BAY_DOOR.x, 0, ROOM.z0 + 0.05); scene.add(door);
  const doorBody = addStatic(BAY_DOOR.x, BAY_DOOR.h / 2, ROOM.z0 + 0.05, BAY_DOOR.w, BAY_DOOR.h, 0.1, false);
  const doorFrame = std('#2a2c2f', 0.5, 0.6);
  for (const x of [dl - 0.1, dr + 0.1]) mesh(box(0.2, BAY_DOOR.h + 0.2, 0.3), doorFrame, x, BAY_DOOR.h / 2, ROOM.z0 + 0.1, scene);
  const bayLamp = mesh(cyl(0.12, 0.12, 0.12, 12), mat('baylampOff', { color: '#552200' }), BAY_DOOR.x + 3.2, 5, ROOM.z0 + 0.15, scene);
  bayLamp.rotation.x = Math.PI / 2;

  // Signs
  const wallSign = (tex, x, y, z, w, h, rotY = 0) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 })); p.position.set(x, y, z); p.rotation.y = rotY; scene.add(p); return p; };
  wallSign(TX.sign('MERIDIAN INDUSTRIES', 'DECOMMISSIONING FACILITY 09  ·  RECEIVING', '#e8642c'), 0, 6.2, ROOM.z1 - 0.01, 9, 2.25, Math.PI);
  wallSign(TX.sign('DELIVERY BAY', 'KEEP CLEAR WHEN BEACON IS LIT', '#f2b705', '#1d1d1d'), BAY_DOOR.x, 5.6, ROOM.z0 + 0.01, 4.6, 1.15);
  wallSign(TX.sign('DO NOT INSPECT', 'PROCESS IMMEDIATELY', '#1e2a30', '#f2efe6'), -3, 3.4, ROOM.z0 + 0.01, 3, 0.75);

  // Locked door to the Main Processing Hall (later stage)
  mesh(box(4.4, 4.4, 0.25), std('#2a2c2f', 0.5, 0.6), 10, 2.2, ROOM.z0 + 0.05, scene);
  mesh(box(4, 4, 0.1), std('#5d6b73', 0.6, 0.5), 10, 2, ROOM.z0 + 0.15, scene);
  wallSign(TX.sign('MAIN PROCESSING HALL', 'LOCKED · FUTURE CONTRACT', '#1e2a30', '#f2efe6'), 10, 4.9, ROOM.z0 + 0.01, 4, 1);
  const hzd = new THREE.Mesh(new THREE.PlaneGeometry(4, 0.4), new THREE.MeshStandardMaterial({ map: TX.hazard(6, 1) }));
  hzd.position.set(10, 2.3, ROOM.z0 + 0.21); scene.add(hzd);

  // Corporate terminal on the west wall
  const TX_ = ROOM.x0 + 0.8, TZ = 5;
  mesh(rbox(1.2, 0.08, 2.2, 0.02), std('#8a6a48', 0.7), TX_, 1.0, TZ, scene);
  for (const dz of [-1, 1]) mesh(box(1.1, 1.0, 0.08), std('#3b3f44', 0.6, 0.5), TX_, 0.5, TZ + dz, scene);
  mesh(rbox(0.6, 0.55, 0.6, 0.06), std('#d9ceb2', 0.75), TX_ - 0.1, 1.33, TZ, scene);
  const termScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.36), new THREE.MeshStandardMaterial({ map: TX.screen(['MERIDIAN NET', '> ORDERS', '> EQUIPMENT', '> MAIL (1)']), emissive: '#ffffff', emissiveMap: null, emissiveIntensity: 0.25 }));
  termScreen.material.emissiveMap = termScreen.material.map;
  termScreen.position.set(TX_ + 0.205, 1.35, TZ); termScreen.rotation.y = Math.PI / 2; scene.add(termScreen);
  mesh(box(0.25, 0.03, 0.6), std('#cfc3a6', 0.7), TX_ + 0.35, 1.06, TZ, scene);
  addStatic(TX_, 0.6, TZ, 1.2, 1.2, 2.2);
  wallSign(TX.sign('CORPORATE TERMINAL', 'ORDERS · EQUIPMENT · MAIL', '#1e2a30', '#f2efe6'), ROOM.x0 + 0.01, 3.2, TZ, 3.2, 0.8, Math.PI / 2);
  const termLight = new THREE.PointLight('#7fe0c8', 2, 4); termLight.position.set(TX_ + 0.6, 1.5, TZ); scene.add(termLight);
  inter.push({ id: 'terminal', pos: new THREE.Vector3(TX_ + 0.3, 1.3, TZ), r: 2.4, label: 'Use corporate terminal' });

  // Material exchange on the east wall
  const EX = ROOM.x1 - 0.9, EZ = 6;
  mesh(rbox(1.6, 1.1, 2.6, 0.05), std('#2f8f83', 0.5, 0.3), EX, 0.55, EZ, scene);
  mesh(rbox(1.7, 0.08, 2.7, 0.02), std('#cfd3d6', 0.3, 0.8), EX, 1.12, EZ, scene);
  mesh(box(0.4, 2.2, 2.6), std('#26605a', 0.6, 0.3), EX + 0.6, 2.2, EZ, scene);
  const scale = mesh(cyl(0.45, 0.45, 0.06, 20), std('#9aa0a6', 0.3, 0.8), EX - 0.2, 1.2, EZ - 0.5, scene);
  const exScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.6), new THREE.MeshStandardMaterial({ map: TX.screen(['MATERIAL EXCHANGE', 'PRESS E TO SELL', 'CART + STORAGE']), emissiveIntensity: 0.4, emissive: '#ffffff' }));
  exScreen.material.emissiveMap = exScreen.material.map;
  exScreen.position.set(EX + 0.39, 2.4, EZ); exScreen.rotation.y = -Math.PI / 2; scene.add(exScreen);
  addStatic(EX, 0.6, EZ, 1.6, 1.2, 2.6);
  wallSign(TX.sign('MATERIAL EXCHANGE', 'CASH ON DELIVERY', '#2f8f83'), ROOM.x1 - 0.01, 4.4, EZ, 4, 1, -Math.PI / 2);
  inter.push({ id: 'exchange', pos: new THREE.Vector3(EX - 0.4, 1.2, EZ), r: 2.6, label: 'Sell materials' });

  // Bulk sale chute: open-top bin, anything inside is sold whole
  const CX = ROOM.x1 - 1.3, CZ = 0.5, CW = 2.2, CH = 1.1;
  const chuteMat = std('#c9a227', 0.5, 0.4);
  mesh(box(0.12, CH, CW), chuteMat, CX - CW / 2, CH / 2, CZ, scene); addStatic(CX - CW / 2, CH / 2, CZ, 0.12, CH, CW, false);
  mesh(box(0.12, CH, CW), chuteMat, CX + CW / 2, CH / 2, CZ, scene); addStatic(CX + CW / 2, CH / 2, CZ, 0.12, CH, CW, false);
  mesh(box(CW, CH, 0.12), chuteMat, CX, CH / 2, CZ - CW / 2, scene); addStatic(CX, CH / 2, CZ - CW / 2, CW, CH, 0.12, false);
  mesh(box(CW, CH, 0.12), chuteMat, CX, CH / 2, CZ + CW / 2, scene); addStatic(CX, CH / 2, CZ + CW / 2, CW, CH, 0.12, false);
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(CW - 0.1, CW - 0.1), new THREE.MeshBasicMaterial({ color: '#0d0d0d' }));
  hole.rotation.x = -Math.PI / 2; hole.position.set(CX, 0.02, CZ); scene.add(hole);
  colliders.push({ x0: CX - CW / 2, x1: CX + CW / 2, z0: CZ - CW / 2, z1: CZ + CW / 2, top: CH });
  wallSign(TX.sign('BULK SALE CHUTE', 'WHOLE ITEMS · 40% OF PARTS VALUE', '#c9a227', '#1d1d1d'), ROOM.x1 - 0.01, 2.6, CZ, 3, 0.75, -Math.PI / 2);
  const chute = { x0: CX - CW / 2 + 0.06, x1: CX + CW / 2 - 0.06, z0: CZ - CW / 2 + 0.06, z1: CZ + CW / 2 - 0.06, y1: CH };
  inter.push({ id: 'chute', pos: new THREE.Vector3(CX, 1, CZ), r: 2.2, label: 'Bulk sale chute: throw whole objects in', passive: true });

  // Set dressing: shelving, pallets, drums along the south wall
  for (let i = 0; i < 3; i++) {
    const sx = -15 + i * 3.4, sz = ROOM.z1 - 0.7;
    for (const y of [0.05, 1.0, 1.95]) mesh(box(3, 0.06, 1), std('#e8642c', 0.6, 0.3), sx, y, sz, scene);
    for (const dx of [-1.45, 1.45]) for (const dz of [-0.45, 0.45]) mesh(box(0.08, 2.6, 0.08), std('#2f6f9e', 0.6, 0.4), sx + dx, 1.3, sz + dz, scene);
    for (let k = 0; k < 4; k++) mesh(rbox(0.6, 0.45, 0.6, 0.03), std(k % 2 ? '#b89668' : '#a7855a', 0.9), sx - 1 + k * 0.7, 1.26 + (k % 2) * 0.95, sz, scene);
    addStatic(sx, 1.3, sz, 3, 2.6, 1);
  }
  for (let i = 0; i < 4; i++) {
    const d = mesh(cyl(0.3, 0.3, 0.9, 16), std(['#2f6f9e', '#c4562f', '#2f8f83', '#c4562f'][i], 0.5, 0.4), 13 + (i % 2) * 0.7, 0.45, ROOM.z1 - 1 - Math.floor(i / 2) * 0.7, scene);
    d.rotation.y = i;
  }
  addStatic(13.35, 0.45, ROOM.z1 - 1.35, 1.4, 0.9, 1.4);
  mesh(box(1.2, 0.14, 1.2), std('#a7855a', 0.9), 4, 0.07, ROOM.z1 - 1, scene);

  // Roof: trusses, skylights, hanging lamps
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(40.8, 30.8), new THREE.MeshStandardMaterial({ color: '#4b5258', roughness: 0.9, side: THREE.DoubleSide }));
  roof.rotation.x = Math.PI / 2; roof.position.y = ROOM.h; scene.add(roof);
  const beam = std('#2f6f9e', 0.6, 0.4);
  for (let x = -16; x <= 16; x += 8) {
    mesh(box(0.3, 0.5, 30), beam, x, ROOM.h - 0.4, 0, scene);
    for (let z = -12; z <= 12; z += 6) {
      const sky = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 3.5), new THREE.MeshBasicMaterial({ color: '#e9f4f7' }));
      sky.rotation.x = Math.PI / 2; sky.position.set(x + 4, ROOM.h - 0.01, z); if (x < 16) scene.add(sky);
    }
  }
  for (let z = -10; z <= 10; z += 10) mesh(box(40, 0.4, 0.25), beam, 0, ROOM.h - 0.9, z, scene);
  const lampMat = mat('lampOn', { color: '#fff4d6', emissive: '#ffe2a8', emissiveIntensity: 2 });
  for (const [x, z] of [[-12, -9], [0, -9], [12, -9], [-12, 3], [0, 3], [12, 3], [-8, 10], [8, 10]]) {
    mesh(cyl(0.02, 0.02, 1.6, 4), std('#222', 0.6), x, ROOM.h - 0.8, z, scene);
    const shade = mesh(cyl(0.18, 0.7, 0.45, 16, true), std('#2f8f83', 0.5, 0.3), x, ROOM.h - 1.8, z, scene); shade.castShadow = false;
    mesh(new THREE.SphereGeometry(0.16, 12, 8), lampMat, x, ROOM.h - 2.0, z, scene).castShadow = false;
    const pl = new THREE.PointLight('#ffd9a0', 22, 16, 1.6); pl.position.set(x, ROOM.h - 2.3, z); scene.add(pl);
  }

  // Global light
  scene.add(new THREE.HemisphereLight('#fff1dc', '#5a5248', 1.1));
  const sun = new THREE.DirectionalLight('#fff0d8', 1.6);
  sun.position.set(8, 20, 6); sun.target.position.set(0, 0, 0);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 17, bottom: -17, near: 1, far: 50 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  return { colliders, inter, chute, door, doorBody, bayLamp, lampOn: lampMat };
}
