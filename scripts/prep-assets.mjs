// Copies Kenney CC0 models into assets/models as self-contained GLBs (textures embedded)
// and prints each model's bounding box. Usage: node scripts/prep-assets.mjs <kenneyRepoDir>
import { NodeIO } from '@gltf-transform/core';
import { getBounds, dedup, prune } from '@gltf-transform/functions';
import { readdirSync, existsSync } from 'node:fs';
import { join, basename } from 'node:path';

const src = process.argv[2];
const io = new NodeIO();
const out = 'assets/models';
const bounds = {};
for (const kit of readdirSync(join(src, '3d'))) {
  const dir = join(src, '3d', kit);
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.glb'))) {
    const doc = await io.read(join(dir, f)); // resolves Textures/colormap.png from the kit folder
    await doc.transform(dedup(), prune());
    const name = `${kit}-${basename(f, '.glb')}`;
    await io.write(join(out, name + '.glb'), doc);
    const b = getBounds(doc.getRoot().listScenes()[0]);
    bounds[name] = b.min.map((v, i) => +(b.max[i] - v).toFixed(3)).concat(b.min.map((v) => +v.toFixed(3)));
  }
}
for (const [k, v] of Object.entries(bounds)) console.log(k.padEnd(36), 'size', v.slice(0, 3).join(' '), ' min', v.slice(3).join(' '));
