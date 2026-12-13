// Kenney CC0 models (see CREDITS.md), inlined by the build as base64 GLBs.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import MODELS from 'virtual:models';

const lib = {};

export async function loadModels(onProgress) {
  const loader = new GLTFLoader();
  const names = Object.keys(MODELS);
  let done = 0;
  await Promise.all(names.map(async (name) => {
    const bin = Uint8Array.from(atob(MODELS[name]), (c) => c.charCodeAt(0));
    const gltf = await loader.parseAsync(bin.buffer, '');
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = o.receiveShadow = true;
      const m = o.material;
      if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
      m.roughness = Math.min(m.roughness ?? 1, 0.75);
    });
    lib[name] = gltf.scene;
    onProgress?.(++done / names.length);
  }));
}

export const hasModel = (name) => !!lib[name];

// A copy of a model scaled to fit `size` ([w,h,d], null entries ignored) or a uniform `scale`.
// anchor 'center' puts the bounding-box centre at the origin (physics objects),
// 'floor' puts the bottom centre at the origin (props).
export function model(name, { size, scale, anchor = 'floor' } = {}) {
  const src = lib[name];
  if (!src) throw new Error('Missing model ' + name);
  const inner = src.clone(true);
  const box = new THREE.Box3().setFromObject(inner), dim = box.getSize(new THREE.Vector3());
  let k = scale ?? 1;
  if (size) k = Math.min(...size.map((s, i) => (s ? s / dim.getComponent(i) : Infinity)));
  inner.scale.setScalar(k);
  const c = box.getCenter(new THREE.Vector3()).multiplyScalar(k);
  inner.position.set(-c.x, anchor === 'center' ? -c.y : -box.min.y * k, -c.z);
  const g = new THREE.Group(); g.add(inner);
  g.userData.size = dim.clone().multiplyScalar(k);
  return g;
}
