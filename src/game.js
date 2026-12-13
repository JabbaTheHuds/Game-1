// The running game: rendering, physics, player, tools, machines, shipments, story and saving.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { DEFS, TOOLS, SHOP, SHIPMENTS, STORY, BADGE, MATERIALS, MACHINES, wholeValue, fmtMoney } from './data.js';
import * as S from './state.js';
import { buildLook, buildChunk, buildTreasure, buildBadge, mesh, box, cyl, std, mat, rbox } from './models.js';
import { buildWorld, ROOM, BAY_DOOR, SPAWN } from './world.js';
import * as MC from './machines.js';
import * as TX from './textures.js';
import { model } from './assets.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

// Warm industrial grade + vignette, applied after tone mapping.
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, vig: { value: 0.32 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float vig; varying vec2 vUv;
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
      vec3 shadows = vec3(0.92, 0.98, 1.06), highs = vec3(1.05, 1.0, 0.93);
      c.rgb *= mix(shadows, highs, smoothstep(0.1, 0.8, l));
      c.rgb = mix(vec3(l), c.rgb, 1.08);
      c.rgb = (c.rgb - 0.5) * 1.05 + 0.5;
      float d = distance(vUv, vec2(0.5));
      c.rgb *= 1.0 - vig * smoothstep(0.35, 0.85, d);
      gl_FragColor = c;
    }`,
};
import { sfx, initAudio, setGrind } from './audio.js';

const SCORCH = new THREE.Color('#2a2420');
const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3(), tmpQ = new THREE.Quaternion();
const rand = (a, b) => a + Math.random() * (b - a);

export class Game {
  constructor(canvas, ui, settings) {
    this.ui = ui; this.settings = settings;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 0.95;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#bfd3db');
    this.scene.fog = new THREE.Fog('#b9c6c9', 45, 110);
    const pm = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.45;
    // model-based objects take their collision size from the model
    for (const d of Object.values(DEFS)) if (d.model) { const sz = model(d.model, { size: d.fit }).userData.size; d.size = [sz.x, sz.y, sz.z]; }
    this.camera = new THREE.PerspectiveCamera(settings.fov, 1, 0.05, 120);
    this.scene.add(this.camera);

    this.world = new CANNON.World({ gravity: new CANNON.Vec3(0, -20, 0) });
    this.world.broadphase = new CANNON.SAPBroadphase(this.world);
    this.world.allowSleep = true;
    this.world.solver.iterations = 8;
    this.pm = new CANNON.Material('d');
    this.world.addContactMaterial(new CANNON.ContactMaterial(this.pm, this.pm, { friction: 0.45, restitution: 0.12 }));
    this.world.defaultContactMaterial.friction = 0.45;

    this.W = buildWorld(this.scene, this.world, this.pm);
    this.ents = []; this.chunks = []; this.treasures = []; this.machines = [];
    this.particles = []; this.spawnQueue = []; this.doorOpen = 0; this.doorTimer = 0;
    this.keys = new Set(); this.mouse = { l: false, r: false };
    this.player = { x: SPAWN.x, y: 0, z: SPAWN.z, vy: 0, yaw: SPAWN.yaw, pitch: -0.08, ground: true, crouch: 0 };
    this.held = null; this.swingT = 0; this.cool = 0; this.shake = 0; this.bob = 0;
    this.build = { on: false, type: null, rot: 0, ghost: null, ok: false, x: 0, z: 0 };
    this.focus = null; this.target = null; this.time = 0; this.saveT = 0; this.storyT = 0; this.sellT = 0;
    this.lastPickupSfx = 0; this.fullWarnT = 0; this.flash = false; this.running = false;
    this.raycaster = new THREE.Raycaster();
    this.makeViewmodels();
    this.makeFlashlight();
    this.particlePool();
    this.world.addEventListener('preStep', () => this.preStep());
    this.setupPost();
    this.setQuality(settings.quality || 'high');
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  // ---------- setup ----------
  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    if (this.composer) {
      this.composer.setPixelRatio(this.renderer.getPixelRatio()); this.composer.setSize(w, h);
    }
  }

  setupPost() {
    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    const c = this.composer = new EffectComposer(this.renderer, rt);
    c.addPass(new RenderPass(this.scene, this.camera));
    this.ao = new GTAOPass(this.scene, this.camera, 1, 1);
    this.ao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.4, thickness: 1.5, scale: 1.1, samples: 12 });
    this.ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
    this.ao.blendIntensity = 0.9;
    // transparent effects (light shafts, dust, decals) must not write into the AO normal/depth pass
    const aoRender = this.ao.render.bind(this.ao), hidden = [];
    this.ao.render = (...a) => {
      hidden.length = 0;
      this.scene.traverseVisible((o) => { if (o.material && o.material.transparent && !o.material.isLineBasicMaterial) hidden.push(o); });
      for (const o of hidden) o.visible = false;
      aoRender(...a);
      for (const o of hidden) o.visible = true;
    };
    c.addPass(this.ao);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.32, 0.5, 0.88);
    c.addPass(this.bloom);
    c.addPass(new OutputPass());
    this.grade = new ShaderPass(GradeShader);
    c.addPass(this.grade);
  }

  // high: AO + bloom + soft shadows, medium: bloom, low: plain render at lower resolution
  setQuality(q) {
    this.quality = q;
    this.ao.enabled = q === 'high';
    this.bloom.enabled = q !== 'low';
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, q === 'high' ? 1.5 : q === 'medium' ? 1.25 : 1));
    this.renderer.shadowMap.type = q === 'low' ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.needsUpdate = true;
    this.resize();
  }

  render() {
    if (this.quality === 'low') this.renderer.render(this.scene, this.camera);
    else this.composer.render();
  }

  // Drop quality once if the frame rate stays low.
  watchFps(dt) {
    if (this.settings.qualityLocked || this.quality === 'low') return;
    const w = this.fpsW ||= { t: 0, n: 0 };
    w.t += dt; w.n++;
    if (w.t < 6) return;
    const fps = w.n / w.t; w.t = 0; w.n = 0;
    if (fps < 32) {
      const next = this.quality === 'high' ? 'medium' : 'low';
      this.setQuality(next); this.settings.quality = next; this.onQuality?.(next);
      this.ui.toast(`Graphics set to ${next} to keep things smooth. Change it in Settings.`, '#cfd3d6');
    }
  }

  makeViewmodels() {
    const vm = new THREE.Group(); vm.position.set(0.36, -0.34, -0.62); vm.scale.setScalar(0.5); vm.visible = false; this.camera.add(vm);
    const hammer = new THREE.Group();
    const hm = model('survival-tool-hammer', { size: [null, 0.55, null] }); hm.position.y = -0.18; hm.rotation.y = -0.25; hammer.add(hm);
    const rh = new THREE.Group();
    const rm = model('survival-tool-hammer-upgraded', { size: [null, 0.62, null] }); rm.position.y = -0.2; rm.rotation.y = -0.25; rh.add(rm);
    const cut = new THREE.Group();
    mesh(rbox(0.12, 0.14, 0.42, 0.03), std('#f2b705', 0.5, 0.3), 0, 0.02, 0, cut);
    mesh(box(0.05, 0.16, 0.08), std('#2a2c2f', 0.6), 0, -0.1, 0.08, cut);
    const disc = mesh(cyl(0.13, 0.13, 0.012, 24), std('#cfd3d6', 0.2, 0.95), 0.07, 0.02, -0.24, cut); disc.rotation.z = Math.PI / 2;
    cut.rotation.y = 0.1;
    hammer.rotation.x = rh.rotation.x = -0.3;
    // work glove gripping whichever tool is out
    const glove = new THREE.Group(); glove.position.set(0.02, -0.12, 0.04);
    mesh(rbox(0.13, 0.15, 0.11, 0.04), std('#d9772f', 0.85), 0, 0, 0, glove);
    mesh(rbox(0.12, 0.1, 0.12, 0.03), std('#3a3d40', 0.9), 0, -0.1, 0.01, glove);
    mesh(rbox(0.05, 0.08, 0.05, 0.02), std('#d9772f', 0.85), -0.075, 0.02, 0.03, glove).rotation.z = 0.5;
    for (const k of [hammer, rh]) { const gl = glove.clone(); k.add(gl); }
    const cg = glove.clone(); cg.position.set(0, -0.12, 0.1); cut.add(cg);
    vm.add(hammer, rh, cut);
    this.vm = { root: vm, hammer, rhammer: rh, cutter: cut, disc };
    const beamGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    this.beam = new THREE.Line(beamGeo, new THREE.LineBasicMaterial({ color: '#ffe08a' }));
    this.beam.visible = false; this.beam.frustumCulled = false; this.scene.add(this.beam);
  }

  makeFlashlight() {
    const l = new THREE.SpotLight('#fff3dd', 0, 22, 0.45, 0.5, 1.2);
    l.position.set(0, 0, 0); this.camera.add(l); l.target.position.set(0, 0, -1); this.camera.add(l.target);
    this.flashlight = l;
  }

  particlePool() {
    const g = new THREE.BoxGeometry(0.05, 0.05, 0.05);
    // sparks are brighter than white so the bloom pass makes them glow
    this.sparkMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.2, 1.1), toneMapped: false });
    this.hitLight = new THREE.PointLight('#ffb35a', 0, 5, 2); this.scene.add(this.hitLight);
    const dot = TX.softDot();
    this.puffs = [];
    for (let i = 0; i < 40; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: '#b9b0a2', transparent: true, depthWrite: false, opacity: 0 }));
      sp.visible = false; this.scene.add(sp); this.puffs.push({ sp, v: new THREE.Vector3(), life: 0, max: 1 });
    }
    this.puffIdx = 0;
    for (let i = 0; i < 160; i++) {
      const m = new THREE.Mesh(g, this.sparkMat); m.visible = false; this.scene.add(m);
      this.particles.push({ m, v: new THREE.Vector3(), life: 0 });
    }
    this.pIdx = 0;
  }
  puff(pos, n = 6, size = 0.6, color = '#b9b0a2') {
    for (let i = 0; i < n; i++) {
      const p = this.puffs[this.puffIdx = (this.puffIdx + 1) % this.puffs.length];
      p.sp.material.color.set(color); p.sp.position.copy(pos).add(new THREE.Vector3(rand(-0.2, 0.2), rand(-0.1, 0.2), rand(-0.2, 0.2)));
      p.v.set(rand(-0.8, 0.8), rand(0.2, 0.9), rand(-0.8, 0.8)); p.size = size * rand(0.7, 1.3);
      p.life = p.max = rand(0.7, 1.3); p.sp.visible = true;
    }
  }
  flashAt(pos, k = 1) { this.hitLight.position.copy(pos); this.hitLight.intensity = 6 * k; }
  burst(pos, n, color, speed = 4, size = 1) {
    for (let i = 0; i < n; i++) {
      const p = this.particles[this.pIdx = (this.pIdx + 1) % this.particles.length];
      p.m.material = color ? (this.dmats ||= {})[color] ||= new THREE.MeshStandardMaterial({ color, roughness: 0.7 }) : this.sparkMat;
      p.m.position.copy(pos); p.m.scale.setScalar(size * rand(0.6, 1.6)); p.m.visible = true;
      p.v.set(rand(-1, 1), rand(0.3, 1.4), rand(-1, 1)).multiplyScalar(speed * rand(0.4, 1));
      p.life = rand(0.35, 0.8);
    }
  }

  // ---------- new game / load ----------
  start(state) {
    this.s = state;
    for (const m of state.machines) this.placeMachine(m.type, m.x, m.z, m.rot, false);
    for (const o of state.objects) this.spawnObj(o.id, new THREE.Vector3(o.x, o.y, o.z), null, o.q, o.hp);
    for (const c of state.chunks) this.spawnChunk(c.m, new THREE.Vector3(c.x, c.y, c.z));
    for (const t of state.treasures || []) this.spawnTreasure(t, new THREE.Vector3(t.x, t.y, t.z));
    const sh = this.machines.find((m) => m.type === 'shredder');
    if (sh) for (const id of state.shredQueue || []) sh.queue.push({ id, color: '#888888' });
    if (state.player) Object.assign(this.player, state.player);
    if (!state.objects.length && !state.shipped) this.later(1.5, () => this.orderShipment('contract', true));
    if (!state.journal.length) this.storyStep(0);
    else this.ui.radio(STORY[Math.min(state.story.step, STORY.length - 1)], false);
    this.equip(state.tool);
    this.running = true;
  }

  later(t, fn) { (this.timers ||= []).push({ t, fn }); }

  // ---------- entities ----------
  spawnObj(id, pos, vel, q, hp) {
    const def = DEFS[id];
    const meshG = def.model ? model(def.model, { size: def.fit, anchor: 'center' }) : buildLook(def.look);
    this.scene.add(meshG);
    const [w, h, d] = def.size;
    const body = new CANNON.Body({ mass: def.mass, material: this.pm, shape: new CANNON.Box(new CANNON.Vec3(w / 2, h / 2, d / 2)), linearDamping: 0.05, angularDamping: 0.25, allowSleep: true, sleepSpeedLimit: 0.15 });
    body.position.set(pos.x, pos.y, pos.z);
    if (q) body.quaternion.set(q[0], q[1], q[2], q[3]); else body.quaternion.setFromEuler(0, rand(0, 6.28), 0);
    if (vel) body.velocity.set(vel.x, vel.y, vel.z);
    this.world.addBody(body);
    const e = { kind: 'obj', id, def, mesh: meshG, body, hp: hp ?? def.hp, punch: 0 };
    body.ent = e; meshG.traverse((o) => { o.userData.ent = e; });
    this.ents.push(e);
    return e;
  }

  removeEnt(e) {
    this.scene.remove(e.mesh); this.world.removeBody(e.body);
    const list = e.kind === 'obj' ? this.ents : e.kind === 'chunk' ? this.chunks : this.treasures;
    const i = list.indexOf(e); if (i >= 0) list.splice(i, 1);
    if (this.held === e) this.held = null;
    e.dead = true;
  }

  spawnChunk(m, pos, vel) {
    const me = buildChunk(m); this.scene.add(me);
    const body = new CANNON.Body({ mass: 0.3, material: this.pm, shape: new CANNON.Box(new CANNON.Vec3(0.07, 0.05, 0.07)), linearDamping: 0.1, angularDamping: 0.3, allowSleep: true });
    body.position.set(pos.x, pos.y, pos.z);
    if (vel) body.velocity.set(vel.x, vel.y, vel.z);
    body.angularVelocity.set(rand(-6, 6), rand(-6, 6), rand(-6, 6));
    this.world.addBody(body);
    const e = { kind: 'chunk', m, mesh: me, body, age: 0 };
    body.ent = e; this.chunks.push(e);
    // too many loose pieces: sweep the oldest into facility storage so nothing is lost
    if (this.chunks.length > 320) { const old = this.chunks[0]; S.addToBag(this.s.storage, old.m); this.removeEnt(old); }
    return e;
  }

  spawnTreasure(t, pos) {
    const me = t.badge ? buildBadge() : buildTreasure(t); this.scene.add(me);
    const body = new CANNON.Body({ mass: 0.4, material: this.pm, shape: new CANNON.Box(new CANNON.Vec3(0.08, 0.04, 0.08)), linearDamping: 0.2 });
    body.position.set(pos.x, pos.y, pos.z); body.velocity.set(rand(-1, 1), 4, rand(-1, 1));
    this.world.addBody(body);
    const e = { kind: 'treasure', t, mesh: me, body, age: 0 };
    body.ent = e; this.treasures.push(e);
    return e;
  }

  breakEnt(e, manual, hitDir) {
    const { def, body } = e;
    const pos = new THREE.Vector3(body.position.x, body.position.y, body.position.z);
    const q = new THREE.Quaternion(body.quaternion.x, body.quaternion.y, body.quaternion.z, body.quaternion.w);
    const color = this.firstColor(e.mesh);
    this.removeEnt(e);
    this.s.stats.broken++; this.s.story.smashed++;
    if (def.parts) {
      for (const [pid, off] of def.parts) {
        const p = new THREE.Vector3(...off).applyQuaternion(q).add(pos);
        const out = p.clone().sub(pos).normalize();
        const v = new THREE.Vector3(body.velocity.x, body.velocity.y, body.velocity.z).addScaledVector(out, rand(1.5, 3)).add(new THREE.Vector3(0, rand(2, 3.5), 0));
        if (hitDir) v.addScaledVector(hitDir, 1.5);
        const pe = this.spawnObj(pid, p, v, [q.x, q.y, q.z, q.w]);
        pe.body.angularVelocity.set(rand(-4, 4), rand(-4, 4), rand(-4, 4));
      }
    } else {
      for (const [m, n] of Object.entries(def.mats)) for (let i = 0; i < n; i++) {
        this.spawnChunk(m, pos.clone().add(new THREE.Vector3(rand(-0.15, 0.15), rand(0, 0.2), rand(-0.15, 0.15))), new THREE.Vector3(rand(-2.5, 2.5), rand(2.5, 5), rand(-2.5, 2.5)));
      }
      if (manual) {
        if (e.id === 'board' && !this.s.story.badge && !this.s.story.badgeOut) {
          this.s.story.badgeOut = true;
          this.spawnTreasure({ badge: true, name: 'Employee ID badge', value: 0, rarity: 'story', color: '#ffd9a0' }, pos.clone().add(new THREE.Vector3(0, 0.3, 0)));
        } else if (def.treasure && Math.random() < def.treasure) {
          const t = S.rollTreasure();
          this.spawnTreasure(t, pos.clone().add(new THREE.Vector3(0, 0.3, 0)));
          this.ui.toast(`Something glints inside the ${def.name.toLowerCase()}…`, t.color);
        }
      }
    }
    this.burst(pos, 14, color, 5, 1.4); this.burst(pos, 14, null, 7); this.puff(pos, 8, 0.9); this.flashAt(pos, 1.6);
    sfx.smash(); this.addShake(0.35);
  }

  firstColor(g) { let c = '#888'; g.traverse((o) => { if (o.isMesh && c === '#888' && o.material.color) c = '#' + o.material.color.getHexString(); }); return c; }

  // ---------- shipments ----------
  orderShipment(id, free = false) {
    const sh = SHIPMENTS.find((x) => x.id === id);
    if (!free) {
      const a = S.shipmentAvailable(this.s, sh);
      if (!a.ok) { sfx.deny(); this.ui.toast(a.why, '#ff8a6b'); return false; }
      if (this.spawnQueue.length) { sfx.deny(); this.ui.toast('A delivery is already unloading', '#ff8a6b'); return false; }
      if (this.ents.length > 110) { sfx.deny(); this.ui.toast('The facility is full. Process what you have first.', '#ff8a6b'); return false; }
      if (id === 'contract' && this.ents.length > 25) { sfx.deny(); this.ui.toast('Meridian sends a free load once fewer than 25 objects remain', '#ff8a6b'); return false; }
      this.s.cash -= sh.price;
    }
    const list = S.rollShipment(sh);
    this.spawnQueue.push(...list);
    this.s.shipped++; this.s.stats.shipments++;
    this.doorTimer = 0;
    this.ui.toast(`${sh.name}: ${list.length} objects. The truck is on its way to the delivery bay.`, '#f2b705');
    this.save();
    return true;
  }

  // The delivery truck backs up to the bay door, the door rolls up, the load tumbles in.
  updateTruck(dt) {
    const T = this.truckS ||= { mode: 'away', t: 0, beep: 0 };
    const tr = this.W.truck, dx = BAY_DOOR.x, dockZ = ROOM.z0 - 5.4;
    const bez = (a, b, c, k) => a * (1 - k) * (1 - k) + 2 * b * (1 - k) * k + c * k * k;
    if (T.mode === 'away') { tr.visible = false; if (this.spawnQueue.length) { T.mode = 'arrive'; T.t = 0; } return; }
    tr.visible = true; T.t += dt;
    // exhaust puffs from the stack
    if (Math.random() < dt * 8) this.puff(tmpV2.set(0.9, 3.0, -0.6).applyAxisAngle(new THREE.Vector3(0, 1, 0), tr.rotation.y).add(tr.position), 1, 0.7, '#6f6a64');
    if (T.mode === 'arrive') {
      const k = Math.min(1, T.t / 7);
      if (k < 0.5) { const q = k / 0.5, e = 1 - (1 - q) * (1 - q); tr.position.set(THREE.MathUtils.lerp(48, dx - 8, e), 0, -30); tr.rotation.y = -Math.PI / 2; }
      else {
        const q = (k - 0.5) / 0.5, e = q * q * (3 - 2 * q);
        const x = bez(dx - 8, dx, dx, e), z = bez(-30, -30, dockZ, e);
        const x2 = bez(dx - 8, dx, dx, Math.min(1, e + 0.01)), z2 = bez(-30, -30, dockZ, Math.min(1, e + 0.01));
        tr.position.set(x, 0, z);
        if (e < 0.99) tr.rotation.y = Math.atan2(-(x2 - x), -(z2 - z));
        if ((T.beep -= dt) <= 0) { T.beep = 0.55; sfx.beep(); }
      }
      if (k >= 1) { T.mode = 'docked'; tr.rotation.y = Math.PI; tr.position.set(dx, 0, dockZ); sfx.door(); }
    } else if (T.mode === 'docked') {
      if (!this.spawnQueue.length && this.doorTimer <= 0 && this.doorOpen <= 0.01) { T.mode = 'leave'; T.t = 0; }
    } else if (T.mode === 'leave') {
      const k = Math.min(1, T.t / 5);
      tr.position.set(dx, 0, dockZ - k * k * 60);
      if (k >= 1) { T.mode = this.spawnQueue.length ? 'arrive' : 'away'; T.t = 0; }
    }
  }

  updateDoor(dt) {
    this.updateTruck(dt);
    this.W.atmos.update(this.time, dt);
    const docked = this.truckS.mode === 'docked';
    const want = docked && (this.spawnQueue.length > 0 || this.doorTimer > 0);
    if (this.spawnQueue.length === 0 && this.doorTimer > 0) this.doorTimer -= dt;
    this.doorOpen = THREE.MathUtils.clamp(this.doorOpen + (want ? dt : -dt) * 0.8, 0, 1);
    this.W.door.position.y = this.doorOpen * (BAY_DOOR.h - 0.2);
    this.W.door.scale.y = 1 - this.doorOpen * 0.85;
    this.W.doorBody.collisionResponse = this.doorOpen < 0.6;
    this.W.bayLamp.material = this.truckS.mode !== 'away' ? this.W.lampOn : this.W.bayLamp.userData.off ||= this.W.bayLamp.material;
    if (docked && this.doorOpen > 0.85 && this.spawnQueue.length) {
      this.spawnAcc = (this.spawnAcc || 0) + dt;
      while (this.spawnAcc > 0.14 && this.spawnQueue.length) {
        this.spawnAcc -= 0.14;
        const id = this.spawnQueue.shift();
        const p = new THREE.Vector3(BAY_DOOR.x + rand(-1.6, 1.6), 2.0 + DEFS[id].size[1] / 2, ROOM.z0 - 2.0);
        this.spawnObj(id, p, new THREE.Vector3(rand(-2.2, 2.2), 2, rand(8, 12.5)));
        if (!this.spawnQueue.length) this.doorTimer = 3;
      }
    }
  }

  // ---------- machines ----------
  placeMachine(type, x, z, rot, record = true) {
    const { group, parts } = MC.buildMachine(type);
    group.position.set(x, 0, z); group.rotation.y = rot * Math.PI / 2; this.scene.add(group);
    const bodies = MC.addBodies(this.world, this.pm, type, x, z, rot);
    const a = MC.aabbOf(type, rot, x, z);
    const m = { type, x, z, rot, group, parts, bodies, aabb: a, col: { ...a, top: MC.playerTop(type) }, fwd: MC.forward(rot), queue: [], t: 0, cd: 1 + Math.random(), anim: null };
    group.traverse((o) => { o.userData.machine = m; });
    this.machines.push(m);
    if (record) { this.s.machines.push({ type, x, z, rot }); this.s.inv[type]--; }
    return m;
  }

  removeMachine(m) {
    if (m.queue.length) { this.ui.toast('Wait for the shredder to finish', '#ff8a6b'); sfx.deny(); return; }
    this.scene.remove(m.group); m.bodies.forEach((b) => this.world.removeBody(b));
    this.machines.splice(this.machines.indexOf(m), 1);
    const i = this.s.machines.findIndex((r) => r.type === m.type && r.x === m.x && r.z === m.z && r.rot === m.rot);
    if (i >= 0) this.s.machines.splice(i, 1);
    this.s.inv[m.type]++;
    sfx.place(); this.ui.toast(`${MACHINES[m.type].name} picked up`, '#cfd3d6');
    this.save();
  }

  // Conveyors push bodies; feeders lift; shredders and the chute consume.
  preStep() {
    const conveyors = this.machines.filter((m) => m.type === 'conveyor');
    const all = [...this.ents, ...this.chunks, ...this.treasures];
    for (const e of all) {
      const b = e.body;
      if (e === this.held || e.lifting || b.type !== CANNON.Body.DYNAMIC) continue;
      for (const c of conveyors) {
        const dx = b.position.x - c.x, dz = b.position.z - c.z;
        const along = dx * c.fwd.x + dz * c.fwd.z, side = dx * c.fwd.z - dz * c.fwd.x;
        if (Math.abs(along) < 1.15 && Math.abs(side) < 0.52 && b.position.y > 0.35 && b.position.y < 2.1) {
          const sp = 2.1;
          b.velocity.x += (c.fwd.x * sp - b.velocity.x) * 0.25 - side * c.fwd.z * 0.6;
          b.velocity.z += (c.fwd.z * sp - b.velocity.z) * 0.25 + side * c.fwd.x * 0.6;
          b.wakeUp();
          break;
        }
      }
    }
    if (this.held) {
      const b = this.held.body;
      this.camera.getWorldDirection(tmpV);
      const dist = 1.5 + Math.max(...this.held.def.size) * 0.5;
      tmpV2.copy(this.camera.position).addScaledVector(tmpV, dist);
      b.velocity.set((tmpV2.x - b.position.x) * 14, (tmpV2.y - b.position.y) * 14, (tmpV2.z - b.position.z) * 14);
      b.angularVelocity.scale(0.6, b.angularVelocity);
      const tq = new CANNON.Quaternion(); tq.setFromEuler(0, -this.player.yaw + (this.held.spin || 0), 0);
      b.quaternion.slerp(tq, 0.2, b.quaternion);
      b.wakeUp();
    }
  }

  updateMachines(dt) {
    let grinding = 0;
    for (const m of this.machines) {
      if (m.type === 'feeder') this.updateFeeder(m, dt);
      else if (m.type === 'shredder') { this.updateShredder(m, dt); if (m.queue.length) grinding = 1; }
    }
    setGrind(grinding);
    for (const t of MC.beltTextures) t.offset.y -= dt * 1.05;
  }

  updateFeeder(m, dt) {
    const { turret, arm } = m.parts;
    if (m.anim) {
      const a = m.anim; a.t += dt / 0.9;
      const e = a.e;
      if (e.dead) { m.anim = null; return; }
      const k = Math.min(1, a.t), arc = Math.sin(k * Math.PI) * 1.4;
      const p = a.from.clone().lerp(a.to, k); p.y += arc;
      e.body.position.set(p.x, p.y, p.z);
      e.body.velocity.set(0, 0, 0);
      const ang = Math.atan2(p.x - m.x, p.z - m.z);
      turret.rotation.y = ang - m.rot * Math.PI / 2;
      if (k >= 1) {
        e.body.type = CANNON.Body.DYNAMIC; e.body.collisionResponse = true; e.lifting = false;
        e.body.velocity.set(m.fwd.x, 0, m.fwd.z); e.body.wakeUp(); m.anim = null; m.cd = 0.6;
      }
      return;
    }
    turret.rotation.y *= 0.9;
    if ((m.cd -= dt) > 0) return;
    m.cd = 0.5;
    let best = null, bd = 6.5 * 6.5;
    for (const e of this.ents) {
      if (e === this.held || e.lifting || e.def.mass > 30) continue;
      const dx = e.body.position.x - m.x, dz = e.body.position.z - m.z, d = dx * dx + dz * dz;
      if (d < bd && d > 1.6 && !this.onMachine(e.body.position)) { bd = d; best = e; }
    }
    if (!best) return;
    best.lifting = true; best.body.type = CANNON.Body.KINEMATIC; best.body.collisionResponse = false;
    const to = new THREE.Vector3(m.x + m.fwd.x * 1.5, 1.0, m.z + m.fwd.z * 1.5);
    m.anim = { e: best, t: 0, from: new THREE.Vector3(best.body.position.x, best.body.position.y, best.body.position.z), to };
  }

  onMachine(p) {
    for (const m of this.machines) if (p.x > m.aabb.x0 - 0.1 && p.x < m.aabb.x1 + 0.1 && p.z > m.aabb.z0 - 0.1 && p.z < m.aabb.z1 + 0.1) return true;
    return false;
  }

  updateShredder(m, dt) {
    const a = m.aabb, all = [...this.ents, ...this.chunks, ...this.treasures];
    for (const e of all) {
      if (e === this.held || e.lifting || e.eaten) continue;
      const p = e.body.position;
      if (p.x > a.x0 && p.x < a.x1 && p.z > a.z0 && p.z < a.z1 && p.y < 3.2 && p.y > 0.35) this.eat(m, e);
    }
    const busy = m.queue.length > 0;
    for (const [i, s] of m.parts.shafts.entries()) s.rotation.z += (i ? -1 : 1) * dt * (busy ? 9 : 1.2);
    for (const c of m.parts.cogs) c.rotation.x += dt * (busy ? 4 : 0.5);
    m.parts.lamp.material = busy ? (this.amber ||= mat('shlampBusy', { color: '#ffb02e', emissive: '#ff8a00', emissiveIntensity: 1.5 })) : mat('shlampIdle', {});
    if (!busy) return;
    const head = m.queue[0];
    m.t += dt;
    if (Math.random() < dt * 3) this.puff(tmpV2.set(m.x + rand(-1, 1), 1.4, m.z + rand(-1, 1)), 1, 0.9, '#9d958a');
    if (Math.random() < dt * 6) this.burst(tmpV2.set(m.x + rand(-1, 1), 1.0, m.z + rand(-1, 1)), 2, null, 4, 0.6);
    if (Math.random() < dt * 20) this.burst(tmpV.set(m.x + (Math.random() - 0.5) * 2, 1.0, m.z + (Math.random() - 0.5) * 2), 1, head.color, 3);
    const need = S.shredTime(this.s) * (1 + DEFS[head.id].mass / 25);
    if (m.t >= need) {
      m.t = 0; m.queue.shift();
      const y = S.shredYield(head.id, S.shredRecovery(this.s));
      for (const [mt, n] of Object.entries(y)) S.addToBag(this.s.storage, mt, n);
      this.s.story.shredded++;
      const out = tmpV.copy(m.parts.out).applyAxisAngle(new THREE.Vector3(0, 1, 0), m.rot * Math.PI / 2).add(new THREE.Vector3(m.x, 0, m.z));
      this.burst(out, 6, MATERIALS[Object.keys(y)[0] || 'steel'].color ? '#' + new THREE.Color(MATERIALS[Object.keys(y)[0] || 'steel'].color).getHexString() : null, 2.5);
      sfx.shred();
      this.ui.toast(`Shredded ${DEFS[head.id].name.toLowerCase()} → storage +${S.units(y)} units (${fmtMoney(S.bagValue(this.s, y))})`, '#cfd3d6', true);
    }
  }

  eat(m, e) {
    e.eaten = true;
    const color = this.firstColor(e.mesh);
    if (e.kind === 'obj') m.queue.push({ id: e.id, color });
    else if (e.kind === 'chunk') S.addToBag(this.s.storage, e.m);
    else if (e.kind === 'treasure' && !e.t.badge) { const v = Math.round(e.t.value * 0.2); S.earn(this.s, v); this.ui.toast(`${e.t.name} was mangled in the shredder. Scrap value ${fmtMoney(v)}`, '#ff8a6b'); }
    else if (e.t?.badge) { this.collectTreasure(e); return; }
    this.removeEnt(e);
  }

  updateChute() {
    const c = this.W.chute;
    for (const e of [...this.ents, ...this.chunks, ...this.treasures]) {
      const p = e.body.position;
      if (e === this.held || p.y > c.y1 || p.x < c.x0 || p.x > c.x1 || p.z < c.z0 || p.z > c.z1) continue;
      let v = 0, what = '';
      if (e.kind === 'obj') { v = Math.round(wholeValue(e.id) * S.priceMul(this.s)); what = e.def.name; }
      else if (e.kind === 'chunk') { v = Math.round(MATERIALS[e.m].value * S.priceMul(this.s)); what = MATERIALS[e.m].name; }
      else { if (e.t.badge) { this.collectTreasure(e); continue; } v = e.t.value; what = e.t.name; }
      S.earn(this.s, v); this.removeEnt(e); sfx.sell(false);
      this.ui.toast(`Sold whole: ${what} ${fmtMoney(v)}`, '#f2b705', true);
    }
  }

  // ---------- player ----------
  colliders() { return this.W.colliders.concat(this.machines.map((m) => m.col)); }

  updatePlayer(dt) {
    const p = this.player, k = this.keys;
    if (!this.build.on || true) {
      const kl = (k.has('ArrowLeft') ? 1 : 0) - (k.has('ArrowRight') ? 1 : 0), ku = (k.has('ArrowUp') ? 1 : 0) - (k.has('ArrowDown') ? 1 : 0);
      p.yaw += kl * dt * 2.2; p.pitch = THREE.MathUtils.clamp(p.pitch + ku * dt * 1.6, -1.5, 1.5);
    }
    let f = (k.has('KeyW') ? 1 : 0) - (k.has('KeyS') ? 1 : 0), s = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0);
    if (this.stick) { f -= this.stick.y; s += this.stick.x; } // analog touch stick, -1..1
    const crouch = k.has('ControlLeft') || k.has('KeyC');
    p.crouch += ((crouch ? 1 : 0) - p.crouch) * Math.min(1, dt * 12);
    const sprint = k.has('ShiftLeft') || k.has('ShiftRight');
    const speed = (crouch ? 2.6 : sprint ? 8.2 : 5.2) * S.speedMul(this.s);
    const len = Math.max(1, Math.hypot(f, s));
    const sin = Math.sin(p.yaw), cos = Math.cos(p.yaw);
    const vx = ((-sin * f) + (cos * s)) / len * speed, vz = ((-cos * f) - (sin * s)) / len * speed;
    const moving = f || s;
    this.bob += moving && p.ground ? dt * speed * 1.6 : 0;
    p.vy -= 18 * dt;
    if (k.has('Space') && p.ground) { p.vy = 6.2; p.ground = false; }
    const R = 0.35, cols = this.colliders();
    const tryMove = (nx, nz) => {
      for (const c of cols) {
        if (p.y >= c.top - 0.05) continue;
        if (nx > c.x0 - R && nx < c.x1 + R && nz > c.z0 - R && nz < c.z1 + R) return false;
      }
      return true;
    };
    let nx = p.x + vx * dt, nz = p.z + vz * dt;
    if (tryMove(nx, p.z)) p.x = nx;
    if (tryMove(p.x, nz)) p.z = nz;
    p.x = THREE.MathUtils.clamp(p.x, ROOM.x0 + R, ROOM.x1 - R);
    p.z = THREE.MathUtils.clamp(p.z, ROOM.z0 + R, ROOM.z1 - R);
    // stand on low things (conveyors, chute rim, machines)
    let floor = 0;
    for (const c of cols) if (p.x > c.x0 - 0.1 && p.x < c.x1 + 0.1 && p.z > c.z0 - 0.1 && p.z < c.z1 + 0.1 && p.y >= c.top - 0.3) floor = Math.max(floor, c.top);
    p.y += p.vy * dt;
    if (p.y <= floor) { p.y = floor; p.vy = 0; p.ground = true; } else p.ground = p.y - floor < 0.02;
    // nudge loose objects the player walks into
    for (const e of this.ents) {
      const b = e.body; const dx = b.position.x - p.x, dz = b.position.z - p.z, d = Math.hypot(dx, dz);
      if (d < 0.6 + Math.max(e.def.size[0], e.def.size[2]) / 2 && b.position.y < p.y + 1.2 && e !== this.held && e.def.mass < 20) {
        b.velocity.x += dx / d * 0.6; b.velocity.z += dz / d * 0.6; b.wakeUp();
      }
    }
    const eye = 1.65 - p.crouch * 0.6 + (this.settings.bob ? Math.sin(this.bob) * 0.04 : 0);
    this.camera.position.set(p.x, p.y + eye, p.z);
    const sh = this.settings.shake ? this.shake : 0;
    this.camera.rotation.set(p.pitch + (Math.random() - 0.5) * sh * 0.05, p.yaw + (Math.random() - 0.5) * sh * 0.05, 0, 'YXZ');
    this.shake = Math.max(0, this.shake - dt * 2.5);
  }
  addShake(v) { this.shake = Math.min(1, this.shake + v); }
  look(dx, dy) {
    const sens = 0.0022 * this.settings.sens;
    this.player.yaw -= dx * sens;
    this.player.pitch = THREE.MathUtils.clamp(this.player.pitch - dy * sens * (this.settings.invert ? -1 : 1), -1.5, 1.5);
  }

  // ---------- targeting, tools, grabbing ----------
  aim(reach) {
    this.raycaster.setFromCamera({ x: 0, y: 0 }, this.camera);
    this.raycaster.far = reach;
    const meshes = [];
    for (const e of this.ents) if (!e.lifting) meshes.push(e.mesh);
    const hit = this.raycaster.intersectObjects(meshes, true)[0];
    return hit ? { e: hit.object.userData.ent, point: hit.point, dist: hit.distance } : null;
  }

  equip(id) {
    if (!TOOLS[id] || (id !== 'hammer' && !this.s.owned[id])) return;
    this.s.tool = id;
    for (const k of ['hammer', 'rhammer', 'cutter']) this.vm[k].visible = k === id;
  }
  cycleTool() {
    const owned = ['hammer', 'rhammer', 'cutter'].filter((t) => t === 'hammer' || this.s.owned[t]);
    this.equip(owned[(owned.indexOf(this.s.tool) + 1) % owned.length]);
    this.ui.toast(`Equipped: ${TOOLS[this.s.tool].name}`, '#cfd3d6');
  }

  useTool(dt) {
    const tool = TOOLS[this.s.tool];
    this.cool -= dt;
    this.beam.visible = false;
    if (tool.kind === 'beam') this.vm.disc.rotation.x += dt * (this.mouse.l ? 60 : 4);
    if (!this.mouse.l || this.held || this.build.on || this.cool > 0) return;
    this.cool = tool.rate;
    if (tool.kind === 'swing') { this.swingT = 1; sfx.swing(); }
    const hit = this.aim(tool.reach);
    if (tool.kind === 'beam') {
      this.camera.getWorldDirection(tmpV);
      const end = hit ? hit.point : tmpV2.copy(this.camera.position).addScaledVector(tmpV, tool.reach);
      const start = this.vm.disc.getWorldPosition(new THREE.Vector3());
      this.beam.geometry.setFromPoints([start, end]); this.beam.visible = true;
      this.vm.cutter.position.x = (Math.random() - 0.5) * 0.01;
    }
    if (!hit) return;
    const e = hit.e;
    if ((e.def.tier || 1) > tool.tier) {
      const need = Object.values(TOOLS).find((t) => t.tier >= (e.def.tier || 1));
      this.ui.toast(`Too tough for the ${tool.name.toLowerCase()}. Needs the ${need.name.toLowerCase()}.`, '#ff8a6b');
      sfx.hit(true); this.burst(hit.point, 4, null, 3); return;
    }
    this.damage(e, tool.dmg, hit.point);
  }

  damage(e, dmg, point) {
    e.hp -= dmg; e.punch = 1; this.ui.hitMarker();
    // per-object materials on first hit, so it can flash and scorch on its own
    if (!e.mats) {
      e.mats = [];
      e.mesh.traverse((o) => { if (o.isMesh && o.material.isMeshStandardMaterial) { o.material = o.material.clone(); e.mats.push({ m: o.material, c: o.material.color.clone() }); } });
    }
    const wear = 1 - Math.max(0, e.hp) / e.def.hp;
    for (const { m, c } of e.mats) { m.color.copy(c).lerp(SCORCH, wear * 0.45); m.emissive.set('#fff1d6'); m.emissiveIntensity = 0.6; }
    this.camera.getWorldDirection(tmpV);
    const imp = new CANNON.Vec3(tmpV.x, tmpV.y + 0.3, tmpV.z).scale(Math.min(3, dmg * 0.25));
    e.body.applyImpulse(imp, new CANNON.Vec3(point.x, point.y, point.z));
    e.body.wakeUp();
    // visible wear: knock a random sub-piece loose a little
    const kids = []; e.mesh.traverse((o) => { if (o.isMesh) kids.push(o); });
    const k = kids[Math.floor(Math.random() * kids.length)];
    if (k && kids.length > 1) { k.position.x += rand(-0.02, 0.02); k.position.y += rand(-0.02, 0.02); k.rotation.z += rand(-0.15, 0.15); }
    if (TOOLS[this.s.tool].kind === 'beam') { sfx.cut(); this.burst(point, 4, null, 6, 0.7); this.flashAt(point, 0.8); }
    else { sfx.hit(true); this.burst(point, 8, null, 5); this.puff(point, 2, 0.35); this.flashAt(point, 1); this.addShake(0.15); }
    if (e.hp <= 0) this.breakEnt(e, true, tmpV.clone());
  }

  grab() {
    if (this.held) { this.drop(false); return; }
    const hit = this.aim(3.2);
    if (!hit) return;
    if (hit.e.def.mass > 30) { this.ui.toast(`${hit.e.def.name} is too heavy to lift. Break it down first.`, '#ff8a6b'); sfx.deny(); return; }
    this.held = hit.e; hit.e.spin = 0; sfx.grab();
  }
  drop(throwIt) {
    const e = this.held; if (!e) return;
    this.held = null;
    if (throwIt) {
      this.camera.getWorldDirection(tmpV);
      const sp = 13 / Math.sqrt(Math.max(1, e.def.mass / 3));
      e.body.velocity.set(tmpV.x * sp, tmpV.y * sp + 2, tmpV.z * sp); sfx.throw();
    } else e.body.velocity.scale(0.3, e.body.velocity);
  }

  // ---------- pickups ----------
  updatePickups(dt) {
    const p = this.player, cap = S.cartCap(this.s), r = S.pullRadius(this.s);
    let room = cap - S.units(this.s.carried);
    for (const c of this.chunks.slice()) {
      c.age += dt;
      if (c.age < 0.5) continue;
      const b = c.body, dx = p.x - b.position.x, dz = p.z - b.position.z, dy = p.y + 0.8 - b.position.y, d = Math.hypot(dx, dz);
      if (d > r || Math.abs(dy) > 2.4) continue;
      if (room <= 0) { if (this.time - this.fullWarnT > 4) { this.fullWarnT = this.time; this.ui.toast('Cart full. Sell at the Material Exchange.', '#ff8a6b'); } continue; }
      if (d < 0.7) {
        S.addToBag(this.s.carried, c.m); this.s.story.collected++; room--;
        this.removeEnt(c);
        if (this.time - this.lastPickupSfx > 0.05) { sfx.pickup(); this.lastPickupSfx = this.time; }
      } else {
        const k = 9 / Math.max(d, 0.5);
        b.type = CANNON.Body.DYNAMIC;
        b.velocity.set(dx * k, dy * 4 + 1.5, dz * k); b.wakeUp();
      }
    }
    for (const t of this.treasures.slice()) {
      t.age += dt; t.mesh.rotation.y += dt * 2;
      if (Math.random() < dt * 5) this.burst(tmpV2.set(t.body.position.x + rand(-0.15, 0.15), t.body.position.y + rand(0.05, 0.3), t.body.position.z + rand(-0.15, 0.15)), 1, null, 0.8, 0.5);
      if (t.age < 0.8) continue;
      const b = t.body; if (Math.hypot(p.x - b.position.x, p.z - b.position.z) < 1.4 && Math.abs(p.y + 0.8 - b.position.y) < 2.2) this.collectTreasure(t);
    }
  }

  collectTreasure(t) {
    this.removeEnt(t);
    if (t.t.badge) {
      this.s.story.badge = true;
      this.ui.toast('Found: Employee ID badge. R. Ostrander, Research Division.', '#ffd9a0', false, true);
      this.later(2.5, () => { sfx.radio(); this.ui.radio(BADGE, true); this.journal(BADGE.who, BADGE.text); });
      sfx.treasure(); this.save(); return;
    }
    S.earn(this.s, t.t.value); this.s.stats.treasures++;
    sfx.treasure();
    this.ui.toast(`${t.t.rarity.toUpperCase()} FIND: ${t.t.name} +${fmtMoney(t.t.value)}`, t.t.color, false, true);
    this.journal('Discovery', `${t.t.name} (${t.t.rarity}) worth ${fmtMoney(t.t.value)}.`);
  }

  // ---------- interactions ----------
  updateFocus() {
    this.camera.getWorldDirection(tmpV);
    let best = null, bs = 0;
    for (const it of this.W.inter) {
      tmpV2.copy(it.pos).sub(this.camera.position);
      const d = tmpV2.length(); if (d > it.r + 0.6) continue;
      const s = tmpV2.normalize().dot(tmpV);
      if (s > 0.75 && s > bs) { bs = s; best = it; }
    }
    if (!best) {
      // machines
      for (const m of this.machines) if (m.type === 'shredder') {
        tmpV2.set(m.x, 1, m.z).sub(this.camera.position);
        const d = tmpV2.length(); if (d < 4 && tmpV2.normalize().dot(tmpV) > 0.8) best = { id: 'shredder', m, label: `Shredder: ${m.queue.length ? m.queue.length + ' queued' : 'idle'} · recovers ${Math.round(S.shredRecovery(this.s) * 100)}%`, passive: true };
      }
    }
    this.focus = best;
    this.target = this.held ? null : this.aim(TOOLS[this.s.tool].reach + 1.5);
  }

  interact() {
    const f = this.focus;
    if (!f) return;
    if (f.id === 'terminal') this.ui.openTerminal();
    else if (f.id === 'exchange') this.sellAll();
  }

  sellAll() {
    const c = S.units(this.s.carried), st = S.units(this.s.storage);
    if (!c && !st) { sfx.deny(); this.ui.toast('Nothing to sell. Your cart and facility storage are empty.', '#ff8a6b'); return; }
    const v = S.sellBag(this.s, 'carried') + S.sellBag(this.s, 'storage');
    this.s.story.sold = true;
    sfx.sell(v > 300);
    this.ui.toast(`Sold ${c + st} units for ${fmtMoney(v)}`, '#7fd17a', false, true);
    this.ui.cashPop(v);
    this.save();
  }

  buy(id) {
    const r = S.buy(this.s, id);
    if (!r.ok) { sfx.deny(); this.ui.toast(r.why, '#ff8a6b'); return false; }
    sfx.buy();
    if (r.item.type === 'tool') this.equip(id);
    this.ui.toast(`Purchased: ${r.item.name}${r.item.type === 'machine' ? '. Press B to place it.' : ''}`, '#7fd17a');
    this.save();
    return true;
  }

  // ---------- build mode ----------
  toggleBuild() {
    const b = this.build;
    if (b.on) { b.on = false; if (b.ghost) this.scene.remove(b.ghost); b.ghost = null; this.ui.buildBar(null); return; }
    if (this.held) this.drop(false);
    b.on = true;
    const types = Object.keys(MACHINES).filter((t) => this.s.inv[t] > 0);
    this.setBuildType(types[0] || null);
  }
  setBuildType(t) {
    const b = this.build;
    if (b.ghost) this.scene.remove(b.ghost);
    b.type = t; b.ghost = t ? MC.makeGhost(t) : null;
    if (b.ghost) this.scene.add(b.ghost);
    this.ui.buildBar(this.s.inv, t);
  }
  cycleBuild(dir = 1) {
    const types = Object.keys(MACHINES).filter((t) => this.s.inv[t] > 0);
    if (!types.length) { this.setBuildType(null); return; }
    this.setBuildType(types[(types.indexOf(this.build.type) + dir + types.length) % types.length]);
  }

  updateBuild() {
    const b = this.build;
    this.buildHover = null;
    if (!b.on) return;
    this.raycaster.setFromCamera({ x: 0, y: 0 }, this.camera); this.raycaster.far = 14;
    const mh = this.raycaster.intersectObjects(this.machines.map((m) => m.group), true)[0];
    this.buildHover = mh ? mh.object.userData.machine : null;
    if (!b.ghost) return;
    const ray = this.raycaster.ray;
    if (ray.direction.y >= -0.02) { b.ghost.visible = false; b.ok = false; return; }
    const t = -ray.origin.y / ray.direction.y;
    if (t > 14) { b.ghost.visible = false; b.ok = false; return; }
    const x = ray.origin.x + ray.direction.x * t, z = ray.origin.z + ray.direction.z * t;
    const [sx, sz] = MC.snap(b.type, b.rot, x, z);
    b.x = sx; b.z = sz;
    b.ghost.visible = true; b.ghost.position.set(sx, 0.01, sz); b.ghost.rotation.y = b.rot * Math.PI / 2;
    const a = MC.aabbOf(b.type, b.rot, sx, sz), p = this.player;
    let ok = a.x0 >= ROOM.x0 + 0.2 && a.x1 <= ROOM.x1 - 0.2 && a.z0 >= ROOM.z0 + 0.2 && a.z1 <= ROOM.z1 - 0.2;
    for (const c of this.colliders()) if (a.x0 < c.x1 - 0.01 && a.x1 > c.x0 + 0.01 && a.z0 < c.z1 - 0.01 && a.z1 > c.z0 + 0.01) ok = false;
    if (p.x > a.x0 - 0.35 && p.x < a.x1 + 0.35 && p.z > a.z0 - 0.35 && p.z < a.z1 + 0.35) ok = false;
    b.ok = ok;
    b.ghost.userData.ghostMat.color.set(ok ? '#5dff8a' : '#ff5d5d');
  }

  buildClick() {
    const b = this.build;
    if (!b.type || !this.s.inv[b.type]) { sfx.deny(); this.ui.toast('Nothing to place. Buy machines at the corporate terminal.', '#ff8a6b'); return; }
    if (!b.ok) { sfx.deny(); this.ui.toast('Blocked. Find a clear spot on the floor.', '#ff8a6b'); return; }
    this.placeMachine(b.type, b.x, b.z, b.rot);
    sfx.place(); this.burst(new THREE.Vector3(b.x, 0.3, b.z), 12, '#9aa0a6', 3);
    if (!this.s.inv[b.type]) this.cycleBuild(); else this.ui.buildBar(this.s.inv, b.type);
    this.save();
  }
  buildRemove() { if (this.buildHover) { this.removeMachine(this.buildHover); this.ui.buildBar(this.s.inv, this.build.type); if (!this.build.ghost) this.cycleBuild(); } }

  // ---------- story ----------
  storyStep(i) {
    this.s.story.step = i;
    const st = STORY[i];
    sfx.radio(); this.ui.radio(st, true);
    this.journal(st.who, st.text);
  }
  journal(who, text) { this.s.journal.push({ who, text, t: Math.round(this.time) }); }

  updateStory() {
    const s = this.s, st = s.story;
    const checks = [
      () => st.smashed >= 1, () => st.collected >= 10, () => st.sold, () => s.owned.rhammer, () => s.lifetime >= 500,
      () => s.owned.cutter, () => this.machines.some((m) => m.type === 'shredder'), () => st.shredded >= 8,
    ];
    if (st.step < checks.length && checks[st.step]()) {
      this.storyStep(st.step + 1);
      if (st.step === STORY.length - 1) this.later(4, () => this.orderShipment('office', true));
      this.save();
    }
  }

  // ---------- save ----------
  snapshot() {
    const s = this.s;
    s.objects = this.ents.filter((e) => !e.lifting).map((e) => { const b = e.body; return { id: e.id, x: +b.position.x.toFixed(3), y: +Math.max(0.3, b.position.y).toFixed(3), z: +b.position.z.toFixed(3), q: [b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w].map((v) => +v.toFixed(4)), hp: e.hp }; });
    // objects mid-lift or in the delivery queue keep existing
    for (const e of this.ents.filter((e) => e.lifting)) s.objects.push({ id: e.id, x: e.body.position.x, y: 1.5, z: e.body.position.z, hp: e.hp });
    for (const id of this.spawnQueue) s.objects.push({ id, x: BAY_DOOR.x + rand(-2, 2), y: 1, z: ROOM.z0 + 2 + rand(0, 3), hp: DEFS[id].hp });
    // work still inside a shredder is kept and resumes after loading
    s.shredQueue = this.machines.flatMap((m) => m.queue.map((q) => q.id));
    s.chunks = this.chunks.map((c) => ({ m: c.m, x: +c.body.position.x.toFixed(2), y: +Math.max(0.2, c.body.position.y).toFixed(2), z: +c.body.position.z.toFixed(2) }));
    s.treasures = this.treasures.map((t) => ({ ...t.t, x: t.body.position.x, y: Math.max(0.3, t.body.position.y), z: t.body.position.z }));
    s.player = { x: this.player.x, y: this.player.y, z: this.player.z, yaw: this.player.yaw, pitch: this.player.pitch };
    return s;
  }
  save() {
    if (!this.s) return;
    try { localStorage.setItem(S.SAVE_KEY, S.serialize(this.snapshot())); this.ui.saved(); } catch { /* storage unavailable: keep playing */ }
  }

  // ---------- frame ----------
  update(dt) {
    if (!this.running) return;
    this.time += dt;
    if (this.timers) for (const t of this.timers.slice()) if ((t.t -= dt) <= 0) { this.timers.splice(this.timers.indexOf(t), 1); t.fn(); }
    this.updatePlayer(dt);
    this.world.step(1 / 60, dt, 4);
    this.updateDoor(dt);
    this.updateMachines(dt);
    this.updateChute();
    this.updatePickups(dt);
    this.updateFocus();
    this.updateBuild();
    this.useTool(dt);
    for (const e of [...this.ents, ...this.chunks, ...this.treasures]) {
      const b = e.body;
      e.mesh.position.set(b.position.x, b.position.y, b.position.z);
      if (e.kind !== 'treasure') e.mesh.quaternion.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
      if (e.punch) {
        e.punch = Math.max(0, e.punch - dt * 6); e.mesh.scale.setScalar(1 + Math.sin(e.punch * Math.PI) * 0.08);
        if (e.mats) for (const { m } of e.mats) m.emissiveIntensity = e.punch * 0.6;
      }
      if (b.position.y < -5) { b.position.set(0, 2, 0); b.velocity.setZero(); }
    }
    for (const p of this.particles) if (p.life > 0) {
      p.life -= dt; p.v.y -= 14 * dt; p.m.position.addScaledVector(p.v, dt);
      if (p.m.position.y < 0.03) { p.m.position.y = 0.03; p.v.multiplyScalar(0.4); p.v.y *= -0.3; }
      if (p.life <= 0) p.m.visible = false;
    }
    for (const p of this.puffs) if (p.life > 0) {
      p.life -= dt; const k = 1 - p.life / p.max;
      p.sp.position.addScaledVector(p.v, dt); p.v.multiplyScalar(0.96);
      p.sp.scale.setScalar(p.size * (0.4 + k * 1.4)); p.sp.material.opacity = 0.45 * (1 - k);
      if (p.life <= 0) p.sp.visible = false;
    }
    this.hitLight.intensity *= Math.exp(-dt * 14);
    // viewmodel swing
    this.swingT = Math.max(0, this.swingT - dt * 4);
    const sw = Math.sin(this.swingT * Math.PI);
    for (const k of ['hammer', 'rhammer']) { this.vm[k].rotation.x = -0.3 - sw * 1.3; this.vm[k].position.z = -sw * 0.1; }
    this.vm.root.visible = !this.held && !this.build.on;
    this.vm.root.position.y = -0.34 + (this.settings.bob ? Math.sin(this.bob * 2) * 0.008 : 0);
    if ((this.storyT += dt) > 0.4) { this.storyT = 0; this.updateStory(); }
    if (this.s.owned.autosell && (this.sellT += dt) > 4) {
      this.sellT = 0;
      if (S.units(this.s.storage)) { const v = S.sellBag(this.s, 'storage'); sfx.sell(false); this.ui.toast(`Exchange link sold storage for ${fmtMoney(v)}`, '#7fd17a', true); this.ui.cashPop(v); }
    }
    if ((this.saveT += dt) > 20) { this.saveT = 0; this.save(); }
    if (!this.noRender) { this.render(); this.watchFps(dt); }
    this.ui.frame(this);
  }

  toggleFlashlight() { this.flash = !this.flash; this.flashlight.intensity = this.flash ? 40 : 0; }
  setFov(v) { this.camera.fov = v; this.camera.updateProjectionMatrix(); }
}

export { initAudio };
