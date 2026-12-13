// Procedural canvas textures: no image files needed.
import * as THREE from 'three';

function canvas(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
const rnd = (a, b) => a + Math.random() * (b - a);

export function concrete(base = '#9a9690', repeat = 8) {
  const t = canvas(512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) {
      const v = Math.floor(rnd(-22, 22));
      g.fillStyle = `rgba(${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${Math.abs(v) / 260})`;
      g.fillRect(rnd(0, w), rnd(0, h), rnd(1, 4), rnd(1, 4));
    }
    for (let i = 0; i < 14; i++) {
      g.fillStyle = `rgba(40,30,20,${rnd(0.03, 0.08)})`;
      g.beginPath(); g.ellipse(rnd(0, w), rnd(0, h), rnd(20, 90), rnd(15, 60), rnd(0, 3), 0, 7); g.fill();
    }
    g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 2;
    g.strokeRect(1, 1, w - 2, h - 2);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat);
  return t;
}

export function hazard(rx = 4, ry = 1) {
  const t = canvas(256, 64, (g, w, h) => {
    g.fillStyle = '#f2b705'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1d1d1d';
    for (let x = -h; x < w + h; x += 48) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 24, h); g.lineTo(x + 24 + h, 0); g.lineTo(x + h, 0); g.fill(); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
  return t;
}

export function corrugated() {
  const t = canvas(256, 256, (g, w, h) => {
    for (let x = 0; x < w; x++) {
      const v = 150 + Math.sin(x / w * Math.PI * 16) * 30;
      g.fillStyle = `rgb(${v * 0.62},${v * 0.7},${v * 0.72})`; g.fillRect(x, 0, 1, h);
    }
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(120,70,30,${rnd(0.05, 0.15)})`; g.fillRect(rnd(0, w), rnd(0, h), rnd(2, 10), rnd(10, 80)); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(10, 2);
  return t;
}

export function belt() {
  const t = canvas(64, 128, (g, w, h) => {
    g.fillStyle = '#26282a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#3a3d40';
    for (let y = 0; y < h; y += 16) g.fillRect(0, y, w, 5);
    g.fillStyle = '#f2b705'; g.fillRect(28, 4, 8, 8);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 2);
  return t;
}

export function sign(text, sub = '', bg = '#e8642c', fg = '#fff8ec', w = 1024, h = 256) {
  return canvas(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = fg; g.lineWidth = 8; g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `700 ${sub ? h * 0.36 : h * 0.44}px "Barlow Condensed", Arial Narrow, sans-serif`;
    g.fillText(text, w / 2, sub ? h * 0.42 : h / 2, w - 60);
    if (sub) { g.font = `500 ${h * 0.16}px "Barlow Condensed", Arial Narrow, sans-serif`; g.fillText(sub, w / 2, h * 0.75, w - 60); }
  });
}

export function screen(lines, bg = '#0f3b3a', fg = '#bff3d8') {
  return canvas(256, 192, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = fg; g.font = '600 20px "Barlow Condensed", sans-serif';
    lines.forEach((l, i) => g.fillText(l, 14, 34 + i * 26));
    for (let y = 0; y < h; y += 3) { g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, y, w, 1); }
  });
}

export function grille() {
  return canvas(64, 64, (g, w, h) => {
    g.fillStyle = '#2b2b2b'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#111';
    for (let y = 4; y < h; y += 8) for (let x = 4; x < w; x += 8) { g.beginPath(); g.arc(x, y, 2.4, 0, 7); g.fill(); }
  });
}

export function label(text, bg = '#d7cbb0', fg = '#2a2a2a') {
  return canvas(256, 64, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = fg; g.font = '700 30px "Barlow Condensed", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2);
  });
}

// Normal map from a height function h(x, y) in 0..1 over a w x h tile (wraps).
export function normalMap(w, h, height, strength = 2, repeat = [1, 1]) {
  const H = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) H[y * w + x] = height(x, y);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'), img = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const l = H[y * w + (x - 1 + w) % w], r = H[y * w + (x + 1) % w], u = H[((y - 1 + h) % h) * w + x], d = H[((y + 1) % h) * w + x];
    let nx = (l - r) * strength, ny = (d - u) * strength, nz = 1;
    const len = Math.hypot(nx, ny, nz); nx /= len; ny /= len; nz /= len;
    const i = (y * w + x) * 4;
    img.data[i] = (nx * 0.5 + 0.5) * 255; img.data[i + 1] = (ny * 0.5 + 0.5) * 255; img.data[i + 2] = (nz * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat);
  return t;
}

// Smooth value noise for heights
function vnoise(seed = 1) {
  const p = new Uint8Array(512); for (let i = 0; i < 256; i++) p[i] = i;
  let s = seed; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 256; i++) p[256 + i] = p[i];
  const f = (t) => t * t * (3 - 2 * t);
  return (x, y, period) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const h = (a, b) => p[p[((a % period) + period) % period] + ((b % period) + period) % period] / 255;
    const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
    return a + (b - a) * f(xf) + (c - a) * f(yf) + (a - b - c + d) * f(xf) * f(yf);
  };
}
const N = vnoise(7);
export function concreteNormal(repeat) {
  return normalMap(256, 256, (x, y) => N(x / 16, y / 16, 16) * 0.6 + N(x / 4, y / 4, 64) * 0.3 + Math.random() * 0.1 - (x < 2 || y < 2 ? 0.6 : 0), 3, repeat);
}
export function corrugatedNormal(repeat) {
  return normalMap(256, 32, (x) => Math.sin(x / 256 * Math.PI * 16) * 0.5 + 0.5, 6, repeat);
}

// Soft round sprite for dust and sparks
export function softDot() {
  return canvas(64, 64, (g, w) => {
    const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
  });
}

// Vertical fade for light shafts: bright at the top, gone at the floor, soft edges
export function shaftTex() {
  return canvas(64, 256, (g, w, h) => {
    const v = g.createLinearGradient(0, 0, 0, h);
    v.addColorStop(0, 'rgba(255,255,255,0.9)'); v.addColorStop(0.6, 'rgba(255,255,255,0.35)'); v.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = v; g.fillRect(0, 0, w, h);
    const e = g.createLinearGradient(0, 0, w, 0);
    e.addColorStop(0, 'rgba(0,0,0,1)'); e.addColorStop(0.25, 'rgba(0,0,0,0)'); e.addColorStop(0.75, 'rgba(0,0,0,0)'); e.addColorStop(1, 'rgba(0,0,0,1)');
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = e; g.fillRect(0, 0, w, h);
  });
}

// Grime decal: dark irregular blot, transparent outside
export function stain(seed = 1) {
  return canvas(256, 256, (g, w) => {
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * 6.28, r = Math.random() * 70;
      const gr = g.createRadialGradient(w / 2 + Math.cos(a) * r, w / 2 + Math.sin(a) * r, 0, w / 2 + Math.cos(a) * r, w / 2 + Math.sin(a) * r, 20 + Math.random() * 40);
      gr.addColorStop(0, `rgba(25,20,15,${0.12 + Math.random() * 0.12})`); gr.addColorStop(1, 'rgba(25,20,15,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, w);
    }
  });
}

export function poster(title, big, sub, bg = '#f2efe6', fg = '#1e2a30', accent = '#e8642c') {
  return canvas(256, 360, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = accent; g.fillRect(0, 0, w, 64);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '700 30px "Barlow Condensed", sans-serif'; g.fillText(title, w / 2, 44, w - 20);
    g.fillStyle = fg; g.font = '800 150px "Barlow Condensed", sans-serif'; g.fillText(big, w / 2, 230, w - 20);
    g.font = '600 24px "Barlow Condensed", sans-serif';
    sub.split('\n').forEach((l, i) => g.fillText(l, w / 2, 280 + i * 28, w - 24));
    g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
  });
}
