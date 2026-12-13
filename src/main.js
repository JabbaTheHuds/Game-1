// Boot: title screen, input, settings, main loop.
import * as S from './state.js';
import { Game, initAudio } from './game.js';
import { setVolume } from './audio.js';
import { UI } from './ui.js';
import { loadModels } from './assets.js';
import { setupTouch } from './touch.js';

/* global __MOBILE__ */
const MOBILE = typeof __MOBILE__ !== 'undefined' && __MOBILE__; // set by the phone build

const $ = (id) => document.getElementById(id);
const SET_KEY = MOBILE ? 'lastshift.settings.mobile.v1' : 'lastshift.settings.v1';
const settings = { sens: 1, fov: MOBILE ? 70 : 75, shake: true, bob: true, invert: false, vol: 0.5, quality: MOBILE ? 'low' : 'high', qualityLocked: false };
try { Object.assign(settings, JSON.parse(localStorage.getItem(SET_KEY) || '{}')); } catch { /* defaults */ }
const saveSettings = () => { try { localStorage.setItem(SET_KEY, JSON.stringify(settings)); } catch { /* ignore */ } };

boot();
async function boot() {
const loading = $('loading');
try { await loadModels((f) => { loading.textContent = `Clocking in… ${Math.round(f * 100)}%`; }); }
catch (err) { loading.textContent = 'Could not load the 3D models: ' + err.message; throw err; }
loading.remove();
const canvas = $('view');
const ui = new UI();
let game;
try { game = new Game(canvas, ui, settings); }
catch (err) { $('fatal').classList.add('on'); $('fatal').querySelector('p').textContent = 'This browser could not start WebGL: ' + err.message; throw err; }
ui.attach(game);
game.onQuality = () => saveSettings();
if (MOBILE) setupTouch(game, ui, () => started);
window.__game = game; // handy for debugging and automated tests

let saved = null;
try { const raw = localStorage.getItem(S.SAVE_KEY); if (raw) saved = S.deserialize(raw); } catch { saved = null; }
if (saved) { $('btnContinue').hidden = false; $('continueInfo').textContent = `${new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(saved.cash)} cash · ${saved.machines.length} machines placed`; }

let locked = false, fallbackLook = false, started = false;
function lock() {
  if (MOBILE) return;
  if (!started || ui.anyOpen()) return;
  try {
    const p = canvas.requestPointerLock?.();
    if (p && p.catch) p.catch(() => { fallbackLook = true; document.body.classList.add('free'); });
  } catch { fallbackLook = true; document.body.classList.add('free'); }
}
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === canvas;
  if (locked) { fallbackLook = false; document.body.classList.remove('free'); }
  if (!locked && started && !ui.anyOpen()) ui.open('pause');
});
document.addEventListener('pointerlockerror', () => { fallbackLook = true; document.body.classList.add('free'); });
ui.onOpen = () => { if (document.pointerLockElement) document.exitPointerLock(); game.mouse.l = game.mouse.r = false; game.keys.clear(); };
ui.onClose = () => { };

function begin(state) {
  initAudio(); setVolume(settings.vol);
  $('title').classList.remove('on');
  document.body.classList.add('playing');
  started = true;
  game.start(state);
  lock();
}
$('btnNew').addEventListener('click', (e) => {
  if (saved && !e.currentTarget.dataset.sure) { e.currentTarget.dataset.sure = '1'; e.currentTarget.textContent = 'Overwrite saved shift? Click again'; return; }
  try { localStorage.removeItem(S.SAVE_KEY); } catch { /* ignore */ }
  begin(S.newState());
});
$('btnContinue').addEventListener('click', () => begin(saved));
document.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => { ui.open(b.dataset.open); if (b.dataset.open === 'settings') syncSettings(); }));
document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => { ui.closeOverlays(); if (!started) $('title').classList.add('on'); else lock(); }));
$('btnResume').addEventListener('click', () => { ui.closeOverlays(); lock(); });
$('btnSaveQuit').addEventListener('click', () => { game.save(); location.reload(); });

// Settings
function syncSettings() {
  $('sQual').value = settings.quality; $('sSens').value = settings.sens; $('sFov').value = settings.fov; $('sVol').value = settings.vol;
  $('sShake').checked = settings.shake; $('sBob').checked = settings.bob; $('sInvert').checked = settings.invert;
  $('vSens').textContent = settings.sens.toFixed(2); $('vFov').textContent = settings.fov; $('vVol').textContent = Math.round(settings.vol * 100) + '%';
}
$('sQual').addEventListener('change', () => { settings.quality = $('sQual').value; settings.qualityLocked = true; game.setQuality(settings.quality); saveSettings(); });
$('settings').addEventListener('input', (e) => {
  if (e.target.id === 'sQual') return;
  settings.sens = +$('sSens').value; settings.fov = +$('sFov').value; settings.vol = +$('sVol').value;
  settings.shake = $('sShake').checked; settings.bob = $('sBob').checked; settings.invert = $('sInvert').checked;
  game.setFov(settings.fov); setVolume(settings.vol); syncSettings(); saveSettings();
});

// Input
canvas.addEventListener('click', () => { if (!locked) lock(); });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
let lastMX = null, lastMY = null;
document.addEventListener('mousemove', (e) => {
  if (!started || ui.anyOpen()) { lastMX = null; return; }
  if (locked) game.look(e.movementX, e.movementY);
  else if (fallbackLook) {
    if (lastMX !== null) game.look((e.clientX - lastMX) * 1.6, (e.clientY - lastMY) * 1.6);
    lastMX = e.clientX; lastMY = e.clientY;
  }
});
canvas.addEventListener('mousedown', (e) => {
  if (!started || ui.anyOpen() || (!locked && !fallbackLook)) return; // first click only captures the mouse
  initAudio();
  if (e.button === 0) {
    if (game.build.on) game.buildClick();
    else if (game.held) game.drop(true);
    else game.mouse.l = true;
  } else if (e.button === 2) {
    if (game.build.on) game.buildRemove(); else game.grab();
  }
});
window.addEventListener('mouseup', (e) => { if (e.button === 0) game.mouse.l = false; });

const GAME_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'ShiftRight', 'ControlLeft', 'KeyC', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);
window.addEventListener('keydown', (e) => {
  if (!started) return;
  if (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  if (ui.anyOpen()) {
    const open = ['terminal', 'journal', 'help', 'settings', 'pause'].find((id) => $(id).classList.contains('on'));
    if (e.code === 'Escape' || (e.code === 'KeyT' && open === 'terminal') || (e.code === 'KeyJ' && open === 'journal') || (e.code === 'KeyE' && open === 'terminal')) { ui.closeOverlays(); lock(); }
    return;
  }
  if (GAME_KEYS.has(e.code)) { game.keys.add(e.code); return; }
  if (e.repeat) return;
  switch (e.code) {
    case 'KeyE': game.interact(); break;
    case 'KeyQ': game.build.on ? game.cycleBuild() : game.cycleTool(); break;
    case 'KeyB': game.toggleBuild(); break;
    case 'KeyR': if (game.build.on) game.build.rot = (game.build.rot + 1) % 4; else if (game.held) game.held.spin = (game.held.spin || 0) + Math.PI / 2; break;
    case 'KeyX': if (game.build.on) game.buildRemove(); break;
    case 'KeyF': game.toggleFlashlight(); break;
    case 'KeyT': ui.openTerminal(); break;
    case 'KeyJ': ui.openJournal(); break;
    case 'KeyH': ui.open('help'); break;
    case 'Tab': document.body.classList.toggle('inv'); break;
    case 'Digit1': case 'Digit2': case 'Digit3': if (game.build.on) game.setBuildType(['conveyor', 'feeder', 'shredder'][+e.key - 1]); else game.equip(['hammer', 'rhammer', 'cutter'][+e.key - 1]); break;
    case 'Escape': ui.open('pause'); break;
  }
});
window.addEventListener('keyup', (e) => game.keys.delete(e.code));
window.addEventListener('blur', () => { game.keys.clear(); game.mouse.l = false; });
window.addEventListener('beforeunload', () => { if (started) game.save(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && started) game.save(); });

// Loop. The title screen slowly pans across the warehouse.
let last = performance.now(), ang = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!started) {
    // slow dolly across the warehouse toward the bay door
    ang += dt * 0.035;
    const k = (Math.sin(ang) + 1) / 2;
    game.camera.position.set(4 - k * 6, 2.2 + k * 1.2, 10 - k * 4);
    game.camera.lookAt(-10 + k * 2, 1.8, -12);
    game.W.atmos.update(now / 1000, dt);
    game.render();
  } else if (!ui.anyOpen() && !game.hold) game.update(dt); // hold: tests step the game themselves
  else game.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
if (!MOBILE && matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches) $('touchNote').hidden = false;
}
