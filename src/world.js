// Zone 1: the receiving warehouse of Facility 09.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import * as TX from './textures.js';
import { mesh, rbox, box, cyl, std, mat } from './models.js';
import { model } from './assets.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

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
  const floorTex = TX.concrete('#8e8a83', 10);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), new THREE.MeshStandardMaterial({ map: floorTex, normalMap: TX.concreteNormal([10, 10]), normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.82 }));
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
  // painted walkway from the terminal to the exchange
  const dash = std('#bdb6a8', 0.9);
  for (let x = -17.5; x < 17.5; x += 1.4) for (const z of [3.0, 5.6]) { const d = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.12), dash); d.rotation.x = -Math.PI / 2; d.position.set(x, 0.012, z); d.receiveShadow = true; scene.add(d); }
  for (let x = -14; x < 16; x += 7) { const a = new THREE.Mesh(new THREE.CircleGeometry(0.35, 3), dash); a.rotation.x = -Math.PI / 2; a.rotation.z = x % 2 ? 0 : Math.PI; a.position.set(x, 0.013, 4.3); scene.add(a); }
  floorText('DELIVERY BAY', (BAY.x0 + BAY.x1) / 2, BAY.z1 - 0.9, 7, 0, '#f2b705');
  floorText('PROCESSING AREA', (BUILD.x0 + BUILD.x1) / 2, BUILD.z1 - 0.9, 8);

  // Walls: corrugated metal over a concrete base
  const wallMat = new THREE.MeshStandardMaterial({ map: TX.corrugated(), normalMap: TX.corrugatedNormal([10, 2]), normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.55, metalness: 0.45 });
  const baseMat = new THREE.MeshStandardMaterial({ map: TX.concrete('#7f7b75', 3), normalMap: TX.concreteNormal([3, 1]), roughness: 0.95 });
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
  // Outside: truck yard and neighbouring plants, seen through the bay door
  const yardTex = TX.concrete('#5d5f60', 14);
  const yard = new THREE.Mesh(new THREE.PlaneGeometry(160, 70), new THREE.MeshStandardMaterial({ map: yardTex, roughness: 0.95 }));
  yard.rotation.x = -Math.PI / 2; yard.position.set(0, -0.01, ROOM.z0 - 35.4); yard.receiveShadow = true; scene.add(yard);
  const lane = new THREE.Mesh(new THREE.PlaneGeometry(BAY_DOOR.w, 14), std('#f2b705', 0.8));
  lane.rotation.x = -Math.PI / 2; lane.position.set(BAY_DOOR.x, 0.005, ROOM.z0 - 9); lane.scale.x = 0.04; scene.add(lane);
  for (const [n, x, z, h, ry] of [['city-industrial-building-a', -34, -62, 14, 0], ['city-industrial-building-c', -6, -66, 12, 0.3], ['city-industrial-building-f', 24, -60, 16, 0], ['city-industrial-chimney-large', 8, -58, 20, 0], ['city-industrial-detail-tank', -24, -34, 3.2, 1.2], ['car-van', 14, -27, 2.6, -1.1], ['factory-warning-traffic', BAY_DOOR.x - 3.2, ROOM.z0 - 1.5, 1.3, 0], ['factory-warning-traffic', BAY_DOOR.x + 3.2, ROOM.z0 - 1.5, 1.3, 0]]) {
    const m = model(n, { size: [null, h, null] }); m.position.set(x, 0, z); m.rotation.y = ry; scene.add(m);
  }
  // dock plate from the truck bed down to the bay floor
  const DZ = ROOM.z0 - 1.1;
  const ramp = addStatic(BAY_DOOR.x, 0.62, DZ, BAY_DOOR.w, 0.15, 2.5, false);
  ramp.quaternion.setFromEuler(0.5, 0, 0);
  const rampM = mesh(box(BAY_DOOR.w, 0.15, 2.5), std('#6d7378', 0.5, 0.6), BAY_DOOR.x, 0.62, DZ, scene); rampM.rotation.x = 0.5;
  for (const x of [dl - 0.1, dr + 0.1]) { addStatic(x, 1.2, DZ, 0.2, 2.4, 2.5, false); mesh(box(0.2, 1.4, 2.5), std('#f2b705', 0.6, 0.3), x, 0.7, DZ, scene); }
  const truck = model('car-truck', { size: [null, null, 6.2] });
  {
    const sz = truck.userData.size, head = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 3.6, 2.6), toneMapped: false }), tail = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.25, 0.15), toneMapped: false });
    for (const sx of [-1, 1]) {
      mesh(box(0.35, 0.18, 0.05), head, sx * (sz.x / 2 - 0.35), 0.9, sz.z / 2 + 0.02, truck).castShadow = false;
      mesh(box(0.25, 0.25, 0.05), tail, sx * (sz.x / 2 - 0.25), 0.8, -sz.z / 2 - 0.02, truck).castShadow = false;
    }
    const beam = new THREE.SpotLight('#fff1d0', 30, 25, 0.5, 0.6, 1.5); beam.position.set(0, 1, sz.z / 2); beam.target.position.set(0, 0, sz.z / 2 + 8); truck.add(beam, beam.target);
  }
  truck.position.set(45, 0, -30); scene.add(truck);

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
  const desk = model('furniture-desk', { size: [2.4, null, null] }); desk.rotation.y = Math.PI / 2; desk.position.set(TX_, -0.12, TZ); scene.add(desk);
  const chair = model('furniture-chairDesk', { size: [null, 1.25, null] }); chair.rotation.y = -Math.PI / 2 + 0.3; chair.position.set(TX_ + 1.3, 0, TZ + 0.6); scene.add(chair);
  mesh(rbox(0.6, 0.55, 0.6, 0.06), std('#d9ceb2', 0.75), TX_ - 0.1, 1.42, TZ, scene);
  const termScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.36), new THREE.MeshStandardMaterial({ map: TX.screen(['MERIDIAN NET', '> ORDERS', '> EQUIPMENT', '> MAIL (1)']), emissive: '#ffffff', emissiveMap: null, emissiveIntensity: 0.25 }));
  termScreen.material.emissiveMap = termScreen.material.map;
  termScreen.position.set(TX_ + 0.205, 1.44, TZ); termScreen.rotation.y = Math.PI / 2; scene.add(termScreen);
  mesh(box(0.25, 0.03, 0.6), std('#cfc3a6', 0.7), TX_ + 0.35, 1.15, TZ, scene);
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
  mesh(box(0.3, 0.12, 0.25), std('#22262a', 0.5, 0.4), EX - 0.2, 1.22, EZ + 0.6, scene);
  mesh(box(0.22, 0.02, 0.17), mat('exLed', { color: '#7fffb0', emissive: '#3dff8a', emissiveIntensity: 1.4 }), EX - 0.2, 1.29, EZ + 0.6, scene);
  const disp = model('factory-screen-wide', { size: [null, 1.0, null] }); disp.rotation.y = -Math.PI / 2; disp.position.set(EX + 0.2, 1.16, EZ - 0.3); scene.add(disp);
  for (const dz of [-1.35, 1.35]) { const post = model('factory-warning-traffic', { size: [null, 1.2, null] }); post.position.set(EX - 1.1, 0, EZ + dz); scene.add(post); }
  const exLight = new THREE.PointLight('#7fffd0', 2.5, 4, 2); exLight.position.set(EX - 0.6, 2.2, EZ); scene.add(exLight);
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
  // Props from the Kenney kits
  const prop = (name, x, z, h, ry = 0, block = true, y = 0) => {
    const m = model(name, { size: [null, h, null] }); m.position.set(x, y, z); m.rotation.y = ry; scene.add(m);
    if (block) {
      const sz = m.userData.size, sw = ry % Math.PI ? sz.z : sz.x, sd = ry % Math.PI ? sz.x : sz.z;
      addStatic(x, y + sz.y / 2, z, sw, sz.y, sd);
    }
    return m;
  };
  for (const [x, z, r] of [[12.6, 13.6, 0], [13.4, 13.9, 1], [13.0, 12.9, 2], [-18.6, -1.2, 0], [-18.6, -2.0, 1]]) prop('survival-barrel', x, z, 0.95, r, true);
  prop('factory-box-large', 10.6, 13.6, 1.1, 0); prop('factory-box-large', 10.6, 13.6, 1.1, 0.2, false, 1.1); prop('factory-box-wide', 4.4, 13.7, 1.1, 0);
  prop('factory-box-large', -18.4, 9.6, 1.1, Math.PI / 2); prop('factory-box-wide', -18.3, 11.6, 1.1, Math.PI / 2);
  prop('car-tractor-shovel', 7.5, 12.6, 2.3, Math.PI / 2);
  prop('survival-workbench-anvil', -4.6, -13.9, 1.05, 0); prop('survival-workbench-grind', -2.4, -13.9, 1.05, 0);
  prop('factory-lever-single', 16.3, -13.9, 1.2, 0);
  prop('furniture-trashcan', 13.4, 9.6, 0.9, 0); prop('factory-warning-traffic', -6.8, -4.6, 1.2, 0); prop('factory-warning-traffic', -19.2, -4.6, 1.2, 0);
  // overhead pipework along the north and east walls
  for (let x = -18; x <= 18; x += 4) { if (Math.abs(x - BAY_DOOR.x) < 3.5) continue; const m = model('factory-pipe-large-long', { size: [4, null, null] }); m.scale.set(1, 0.28, 0.28); m.position.set(x, 6.4, ROOM.z0 + 0.5); scene.add(m); }
  for (let z = -12; z <= 12; z += 4) { const m = model('factory-pipe-large-long', { size: [4, null, null] }); m.scale.set(1, 0.28, 0.28); m.rotation.y = Math.PI / 2; m.position.set(ROOM.x1 - 0.5, 6.8, z); scene.add(m); }
  const crane = model('factory-crane-magnet', { size: [null, 1.6, null] }); crane.position.set(6, ROOM.h - 2.4, -9); scene.add(crane);

  const atmos = decorate(scene, addStatic, colliders);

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
    const pl = new THREE.PointLight('#ffcf8a', 34, 15, 1.7); pl.position.set(x, ROOM.h - 2.3, z); scene.add(pl);
  }

  // Global light
  scene.add(new THREE.HemisphereLight('#fff1dc', '#4a443c', 0.75));
  const sun = new THREE.DirectionalLight('#ffe9cc', 1.5);
  sun.position.set(8, 20, 6); sun.target.position.set(0, 0, 0);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 17, bottom: -17, near: 1, far: 50 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  bakeStatic(scene, [door, truck, bayLamp]);
  return { colliders, inter, chute, door, doorBody, bayLamp, lampOn: lampMat, truck, atmos };
}

// Structure, windows, grime, posters, light shafts and dust.
function decorate(scene, addStatic) {
  const steel = std('#2f6f9e', 0.5, 0.5);
  const hz = new THREE.MeshStandardMaterial({ map: TX.hazard(1, 3), roughness: 0.7 });
  const column = (x, z, alongX) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); if (!alongX) g.rotation.y = Math.PI / 2;
    mesh(box(0.42, ROOM.h, 0.07), steel, 0, ROOM.h / 2, -0.17, g); mesh(box(0.42, ROOM.h, 0.07), steel, 0, ROOM.h / 2, 0.17, g); mesh(box(0.08, ROOM.h, 0.34), steel, 0, ROOM.h / 2, 0, g);
    mesh(box(0.5, 1.1, 0.46), hz, 0, 0.55, 0, g);
    mesh(box(0.7, 0.05, 0.6), std('#5f656b', 0.6, 0.6), 0, 0.025, 0, g);
    scene.add(g);
    addStatic(x, 0.55, z, alongX ? 0.5 : 0.46, 1.1, alongX ? 0.46 : 0.5);
  };
  for (const x of [-16, -8, 0, 16]) column(x, ROOM.z0 + 0.25, true);
  for (const x of [-16, -8, 0, 8, 16]) column(x, ROOM.z1 - 0.25, true);
  for (const z of [-8, 0, 11]) column(ROOM.x0 + 0.25, z, false);
  for (const z of [-8, 3, 11]) column(ROOM.x1 - 0.25, z, false);

  // supervisor's cabin in the south-east corner
  {
    const X0 = 14.2, X1 = ROOM.x1 - 0.05, Z0 = 9.8, Z1 = ROOM.z1 - 0.05, H = 3.1, cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2;
    const panel = std('#e6e0d0', 0.7, 0.1), trim = std('#2f8f83', 0.5, 0.3);
    const lit = new THREE.MeshStandardMaterial({ color: '#ffe7b0', emissive: '#ffcf7a', emissiveIntensity: 0.9, roughness: 0.3 });
    mesh(box(X1 - X0, H, 0.12), panel, cx, H / 2, Z0, scene);
    mesh(box(0.12, H, Z1 - Z0), panel, X0, H / 2, cz, scene);
    mesh(box(X1 - X0 + 0.3, 0.2, Z1 - Z0 + 0.3), trim, cx, H + 0.1, cz, scene);
    mesh(box(X1 - X0, 0.25, 0.14), trim, cx, 0.12, Z0, scene); mesh(box(0.14, 0.25, Z1 - Z0), trim, X0, 0.12, cz, scene);
    for (const x of [X0 + 1.2, X0 + 3.0]) { mesh(box(1.4, 1.0, 0.04), lit, x, 1.75, Z0 - 0.07, scene); mesh(box(1.5, 0.08, 0.1), trim, x, 1.22, Z0 - 0.1, scene); }
    mesh(box(0.04, 1.0, 2.2), lit, X0 - 0.07, 1.75, cz + 0.4, scene);
    mesh(box(0.9, 2.1, 0.05), std('#2f6f9e', 0.5, 0.3), X1 - 0.9, 1.05, Z0 - 0.08, scene);
    mesh(cyl(0.03, 0.03, 0.12, 8), std('#cfd3d6', 0.2, 0.9), X1 - 1.2, 1.05, Z0 - 0.14, scene).rotation.x = Math.PI / 2;
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.45), new THREE.MeshStandardMaterial({ map: TX.sign('SUPERVISOR', '', '#1e2a30', '#f2efe6', 1024, 256) }));
    sg.position.set(X1 - 0.9, 2.5, Z0 - 0.08); sg.rotation.y = Math.PI; scene.add(sg);
    const ac = new THREE.Group(); ac.position.set(cx - 0.6, H + 0.2, cz); scene.add(ac);
    mesh(box(1.4, 0.7, 1.0), std('#9aa0a6', 0.5, 0.6), 0, 0.35, 0, ac);
    const fan = mesh(new THREE.CircleGeometry(0.3, 18), mat('grilleAc', { map: TX.grille() }), 0, 0.71, 0, ac); fan.rotation.x = -Math.PI / 2;
    const glow = new THREE.PointLight('#ffcf7a', 3, 4, 2); glow.position.set(X0 - 0.6, 1.8, Z0 - 0.6); scene.add(glow);
    addStatic(cx, H / 2, cz, X1 - X0, H, Z1 - Z0);
  }

  // high clerestory windows on the long side walls
  const glass = new THREE.MeshStandardMaterial({ color: '#cfe6ee', emissive: '#d8ecf2', emissiveIntensity: 0.55, roughness: 0.2 });
  const frame = std('#2a2c2f', 0.5, 0.6);
  for (const side of [-1, 1]) {
    const x = side < 0 ? ROOM.x0 + 0.02 : ROOM.x1 - 0.02;
    const win = new THREE.Mesh(new THREE.PlaneGeometry(26, 1.3), glass); win.position.set(x, 6.15, -1); win.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2; scene.add(win);
    for (let z = -14; z <= 12; z += 2) mesh(box(0.08, 1.5, 0.1), frame, x, 6.15, z, scene);
    mesh(box(0.1, 0.1, 26.2), frame, x, 6.85, -1, scene); mesh(box(0.1, 0.1, 26.2), frame, x, 5.45, -1, scene);
  }

  // grime and oil on the floor
  const stains = [TX.stain(1), TX.stain(2), TX.stain(3)];
  const rng = (a, b) => a + Math.random() * (b - a);
  for (let i = 0; i < 22; i++) {
    const sz = rng(1.2, 4), p = new THREE.Mesh(new THREE.PlaneGeometry(sz, sz), new THREE.MeshStandardMaterial({ map: stains[i % 3], transparent: true, depthWrite: false, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -1 }));
    p.rotation.x = -Math.PI / 2; p.rotation.z = rng(0, 6); p.position.set(rng(-19, 19), 0.011, rng(-14, 14)); p.receiveShadow = true; scene.add(p);
  }

  // posters and wall kit
  const posterAt = (tex, x, y, z, ry) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.55), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 })); p.position.set(x, y, z); p.rotation.y = ry; scene.add(p); };
  posterAt(TX.poster('SAFETY RECORD', '0', 'days since the last\nincident at Facility 09'), -4, 2.6, ROOM.z1 - 0.02, Math.PI);
  posterAt(TX.poster('MERIDIAN', 'M', 'Progress without\nquestions', '#1e2a30', '#f2efe6', '#e8642c'), 3.5, 2.6, ROOM.z1 - 0.02, Math.PI);
  posterAt(TX.poster('REMINDER', 'ID', 'Wear your badge\nat all times', '#f2b705', '#1d1d1d', '#1d1d1d'), ROOM.x0 + 0.02, 2.6, -4.5, Math.PI / 2);
  posterAt(TX.poster('NOTICE', '!', 'Unlabelled items go\nstraight to processing', '#f2efe6', '#1e2a30', '#2f8f83'), ROOM.x1 - 0.02, 2.6, -4, -Math.PI / 2);
  const ext = (x, z, ry) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
    mesh(cyl(0.11, 0.11, 0.5, 14), std('#c62f2a', 0.35, 0.2), 0, 1.0, 0.15, g); mesh(cyl(0.04, 0.05, 0.1, 10), std('#222', 0.4), 0, 1.3, 0.15, g);
    mesh(box(0.3, 0.3, 0.02), std('#c62f2a', 0.6), 0, 1.75, 0.02, g);
  };
  ext(-8, ROOM.z1 - 0.1, Math.PI); ext(8, ROOM.z1 - 0.1, Math.PI); ext(ROOM.x0 + 0.1, 0, Math.PI / 2); ext(ROOM.x1 - 0.1, -8, -Math.PI / 2);
  for (const [x, z, ry] of [[-11, ROOM.z1 - 0.06, Math.PI], [ROOM.x1 - 0.06, 11, -Math.PI / 2]]) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
    mesh(box(0.6, 0.8, 0.2), std('#8d949b', 0.5, 0.6), 0, 1.7, 0.1, g); mesh(box(0.1, 0.1, 0.02), std('#f2b705', 0.6), 0, 1.85, 0.21, g);
    mesh(cyl(0.04, 0.04, 6, 8), std('#5f656b', 0.5, 0.6), 0.2, 5.1, 0.08, g);
  }

  // light shafts from the skylights, leaning with the sun
  const shaftMat = new THREE.MeshBasicMaterial({ map: TX.shaftTex(), color: '#ffe4b8', transparent: true, opacity: 0.11, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const lean = new THREE.Vector3(-8, -20, -6).normalize();
  const k = (ROOM.h - 0.2) / -lean.y, dx = lean.x * k, dz = lean.z * k;
  for (const [x, z] of [[-12, -6], [-4, -12], [-4, 0], [4, -6], [4, 6], [12, 0], [12, -12], [-12, 6]]) {
    const pos = [], uv = [];
    const quad = (ax, az) => {
      const t1 = [x - ax, ROOM.h, z - az], t2 = [x + ax, ROOM.h, z + az], b1 = [x - ax + dx, 0.2, z - az + dz], b2 = [x + ax + dx, 0.2, z + az + dz];
      pos.push(...t1, ...b1, ...t2, ...t2, ...b1, ...b2); uv.push(0, 1, 0, 0, 1, 1, 1, 1, 0, 0, 1, 0);
    };
    quad(1.25, 0); quad(0, 1.75);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const m = new THREE.Mesh(geo, shaftMat); m.renderOrder = 5; scene.add(m);
  }

  // floating dust
  const n = 900, dpos = new Float32Array(n * 3), seed = new Float32Array(n);
  for (let i = 0; i < n; i++) { dpos[i * 3] = rng(ROOM.x0, ROOM.x1); dpos[i * 3 + 1] = rng(0.3, ROOM.h - 0.5); dpos[i * 3 + 2] = rng(ROOM.z0, ROOM.z1); seed[i] = Math.random() * 100; }
  const dgeo = new THREE.BufferGeometry(); dgeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  const dust = new THREE.Points(dgeo, new THREE.PointsMaterial({ size: 0.05, map: TX.softDot(), color: '#ffe8c8', transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
  dust.frustumCulled = false; scene.add(dust);
  return {
    update(t, dt) {
      for (let i = 0; i < n; i++) {
        const s = seed[i];
        dpos[i * 3] += Math.sin(t * 0.13 + s) * dt * 0.05;
        dpos[i * 3 + 1] += (Math.sin(t * 0.21 + s * 1.7) * 0.04 - 0.008) * dt;
        dpos[i * 3 + 2] += Math.cos(t * 0.11 + s) * dt * 0.05;
        if (dpos[i * 3 + 1] < 0.2) dpos[i * 3 + 1] = ROOM.h - 0.6;
      }
      dgeo.attributes.position.needsUpdate = true;
    },
  };
}

// Merge every static mesh that shares a material into one draw call.
function bakeStatic(scene, keep) {
  scene.updateMatrixWorld(true);
  const skip = new Set();
  for (const k of keep) k.traverse((o) => skip.add(o));
  const groups = new Map(), victims = [];
  scene.traverse((o) => {
    if (!o.isMesh || o.isSprite || skip.has(o) || Array.isArray(o.material) || o.material.transparent) return;
    const g = o.geometry, keys = Object.keys(g.attributes).sort().join(',');
    if (!g.attributes.normal) return;
    const key = `${o.material.uuid}|${keys}|${!!g.index}|${o.castShadow}|${o.receiveShadow}`;
    if (!groups.has(key)) groups.set(key, { mat: o.material, cast: o.castShadow, recv: o.receiveShadow, geos: [] });
    const geo = g.clone(); geo.applyMatrix4(o.matrixWorld);
    for (const n of Object.keys(geo.morphAttributes)) delete geo.morphAttributes[n];
    groups.get(key).geos.push(geo); victims.push(o);
  });
  for (const o of victims) o.parent.remove(o);
  for (const { mat, cast, recv, geos } of groups.values()) {
    const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
    if (!merged) continue;
    const m = new THREE.Mesh(merged, mat); m.castShadow = cast; m.receiveShadow = recv; m.matrixAutoUpdate = false;
    scene.add(m);
  }
}
