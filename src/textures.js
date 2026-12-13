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
