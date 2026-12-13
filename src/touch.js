// Touch controls for the phone build: left stick moves, dragging the right side looks, buttons act.
const $ = (id) => document.getElementById(id);

export function setupTouch(game, ui, isStarted) {
  document.body.classList.add('touch');
  const pad = document.createElement('div');
  pad.id = 'touchUI';
  pad.innerHTML = `
    <div id="stick"><div id="knob"></div></div>
    <div id="tbtns">
      <button data-b="smash" class="big">Smash</button>
      <button data-b="grab">Grab</button>
      <button data-b="use">Use</button>
      <button data-b="jump">Jump</button>
      <button data-b="tool">Tool</button>
      <button data-b="build">Build</button>
      <button data-b="rot">Rotate</button>
    </div>
    <div id="ttop"><button data-b="term">Terminal</button><button data-b="pause">Menu</button></div>`;
  document.body.appendChild(pad);

  // move stick (left half of the screen, anywhere)
  const stick = $('stick'), knob = $('knob');
  let stickId = null, sx = 0, sy = 0, lookId = null, lx = 0, ly = 0;
  const R = 55;
  const setKnob = (dx, dy) => { knob.style.transform = `translate(${dx}px, ${dy}px)`; };
  document.addEventListener('touchstart', (e) => {
    if (!isStarted() || ui.anyOpen()) return;
    for (const t of e.changedTouches) {
      if (t.target.closest('button')) continue;
      if (t.clientX < innerWidth * 0.45 && stickId === null) {
        stickId = t.identifier; sx = t.clientX; sy = t.clientY;
        stick.style.left = sx - 70 + 'px'; stick.style.top = sy - 70 + 'px'; stick.classList.add('on');
      } else if (lookId === null) { lookId = t.identifier; lx = t.clientX; ly = t.clientY; }
    }
    e.preventDefault();
  }, { passive: false });
  document.addEventListener('touchmove', (e) => {
    if (!isStarted() || ui.anyOpen()) return;
    for (const t of e.changedTouches) {
      if (t.identifier === stickId) {
        let dx = t.clientX - sx, dy = t.clientY - sy; const d = Math.hypot(dx, dy);
        if (d > R) { dx *= R / d; dy *= R / d; }
        setKnob(dx, dy); game.stick = { x: dx / R, y: dy / R };
        game.keys[Math.hypot(dx, dy) > R * 0.95 ? 'add' : 'delete']('ShiftLeft');
      } else if (t.identifier === lookId) {
        game.look((t.clientX - lx) * 1.4, (t.clientY - ly) * 1.4); lx = t.clientX; ly = t.clientY;
      }
    }
    e.preventDefault();
  }, { passive: false });
  const end = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === stickId) { stickId = null; game.stick = null; game.keys.delete('ShiftLeft'); setKnob(0, 0); stick.classList.remove('on'); }
      if (t.identifier === lookId) lookId = null;
    }
  };
  document.addEventListener('touchend', end); document.addEventListener('touchcancel', end);

  // buttons
  const press = (b, down) => {
    if (!isStarted()) return;
    switch (b) {
      case 'smash':
        if (!down) { game.mouse.l = false; return; }
        if (game.build.on) game.buildClick(); else if (game.held) game.drop(true); else game.mouse.l = true;
        return;
      case 'jump': game.keys[down ? 'add' : 'delete']('Space'); return;
    }
    if (!down) return;
    if (b === 'grab') { if (game.build.on) game.buildRemove(); else game.grab(); }
    if (b === 'use') game.interact();
    if (b === 'tool') game.build.on ? game.cycleBuild() : game.cycleTool();
    if (b === 'build') game.toggleBuild();
    if (b === 'rot') { if (game.build.on) game.build.rot = (game.build.rot + 1) % 4; else if (game.held) game.held.spin = (game.held.spin || 0) + Math.PI / 2; }
    if (b === 'term') ui.openTerminal();
    if (b === 'pause') ui.open('pause');
  };
  pad.querySelectorAll('button').forEach((btn) => {
    btn.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); btn.classList.add('dn'); press(btn.dataset.b, true); }, { passive: false });
    btn.addEventListener('touchend', (e) => { e.preventDefault(); btn.classList.remove('dn'); press(btn.dataset.b, false); });
    btn.addEventListener('click', () => { press(btn.dataset.b, true); press(btn.dataset.b, false); }); // mouse fallback
  });
}
