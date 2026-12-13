// Bundles src/ with three.js and cannon-es into one self-contained dist/index.html.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { createServer } from 'node:http';

// virtual:models -> { name: base64 GLB } for every file in assets/models
const models = {
  name: 'models',
  setup(b) {
    b.onResolve({ filter: /^virtual:models$/ }, () => ({ path: 'models', namespace: 'models' }));
    b.onLoad({ filter: /.*/, namespace: 'models' }, () => {
      const out = {};
      for (const f of readdirSync('assets/models').filter((f) => f.endsWith('.glb'))) out[f.replace(/\.glb$/, '')] = readFileSync('assets/models/' + f).toString('base64');
      return { contents: 'export default ' + JSON.stringify(out), loader: 'js' };
    });
  },
};

// index.html is the desktop game; mobile.html is the phone build with touch controls.
mkdirSync('dist', { recursive: true });
for (const [out, mobile] of [['index.html', false], ['mobile.html', true]]) {
  const res = await build({ plugins: [models], entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2020', write: false, legalComments: 'none', define: { __MOBILE__: String(mobile) } });
  const js = res.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  let html = readFileSync('index.html', 'utf8').replace('<script type="module" src="./src/main.js"></script>', () => `<script>${js}</script>`);
  if (mobile) html = html.replace('content="width=device-width, initial-scale=1"', 'content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover"');
  writeFileSync('dist/' + out, html);
  console.log(`dist/${out} ${(html.length / 1024).toFixed(0)} KB`);
}

if (process.argv.includes('--serve')) {
  createServer((req, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(readFileSync('dist/index.html')); }).listen(8080);
  console.log('http://localhost:8080');
}
