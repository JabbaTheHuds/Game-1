// Small synthesized sound set. Nothing is loaded from files.
let ctx = null, master = null, noiseBuf = null, grind = null;

export function initAudio() {
  if (ctx) { ctx.resume?.(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  } catch { ctx = null; }
}
export function setVolume(v) { if (master) master.gain.value = v; }

function env(g, t, a, peak, dec) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
}
function tone(freq, dur, type = 'sine', vol = 0.3, slide = 0, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
  env(g, t, 0.005, vol, dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur, freq, q = 1, vol = 0.3, type = 'bandpass', delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; s.playbackRate.value = 0.7 + Math.random() * 0.6;
  f.type = type; f.frequency.value = freq; f.Q.value = q;
  env(g, t, 0.003, vol, dur); s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
}

export const sfx = {
  swing() { noise(0.12, 900, 0.7, 0.06, 'bandpass'); },
  hit(metal = true) {
    tone(metal ? 180 + Math.random() * 60 : 120, 0.18, 'triangle', 0.35, 0.5);
    noise(0.09, metal ? 3200 : 1400, 1.5, 0.35);
    if (metal) tone(1400 + Math.random() * 600, 0.25, 'sine', 0.05);
  },
  cut() { noise(0.08, 4200, 3, 0.12); tone(240, 0.06, 'sawtooth', 0.04); },
  smash() { noise(0.5, 600, 0.6, 0.5, 'lowpass'); tone(90, 0.35, 'square', 0.18, 0.4); noise(0.25, 3000, 2, 0.2, 'bandpass', 0.03); },
  pickup() { tone(880 + Math.random() * 120, 0.06, 'sine', 0.07, 1.4); },
  sell(big) { tone(1318, 0.12, 'square', 0.08); tone(1760, 0.3, 'square', 0.08, 1, 0.08); if (big) tone(2637, 0.4, 'sine', 0.06, 1, 0.18); },
  buy() { tone(523, 0.1, 'triangle', 0.15); tone(784, 0.18, 'triangle', 0.15, 1, 0.09); },
  deny() { tone(160, 0.2, 'square', 0.12); },
  grab() { tone(300, 0.08, 'sine', 0.12, 1.6); },
  throw() { noise(0.18, 700, 0.8, 0.12); },
  treasure() { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.35, 'triangle', 0.12, 1, i * 0.09)); },
  radio() { noise(0.25, 2000, 0.5, 0.06); tone(1046, 0.08, 'sine', 0.06, 1, 0.22); },
  door() { noise(1.6, 220, 0.4, 0.25, 'lowpass'); tone(60, 1.4, 'sawtooth', 0.05); },
  beep() { tone(1046, 0.22, 'square', 0.05); },
  place() { tone(200, 0.12, 'square', 0.1, 0.6); noise(0.1, 500, 1, 0.2); },
  shred() { noise(0.4, 350, 0.9, 0.35, 'lowpass'); noise(0.3, 2400, 4, 0.1); },
};

// Continuous shredder grind, faded in while any shredder is busy.
export function setGrind(level) {
  if (!ctx) return;
  if (!grind) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260;
    const g = ctx.createGain(); g.gain.value = 0;
    s.connect(f); f.connect(g); g.connect(master); s.start();
    grind = g;
  }
  grind.gain.setTargetAtTime(level * 0.25, ctx.currentTime, 0.15);
}
