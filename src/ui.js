// DOM heads-up display, corporate terminal, journal and menus.
import { SHOP, SHIPMENTS, TOOLS, MATERIALS, MACHINES, DEFS, totalMats, wholeValue, fmtMoney } from './data.js';
import * as S from './state.js';

const $ = (id) => document.getElementById(id);
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export class UI {
  constructor() {
    this.game = null; this.tab = 'ship'; this.t = 0; this.lastCash = null;
    this.toasts = $('toasts');
    $('termTabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) { this.tab = b.dataset.tab; this.renderTerminal(); } });
    $('termBody').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-act]'); if (!b || !this.game) return;
      const [act, id] = b.dataset.act.split(':');
      if (act === 'buy') this.game.buy(id);
      if (act === 'ship' && this.game.orderShipment(id)) this.closeOverlays();
      this.renderTerminal();
    });
    $('radio').addEventListener('click', () => $('radio').classList.toggle('min'));
  }

  attach(game) { this.game = game; }

  // ---------- notices ----------
  toast(text, color = '#f2efe6', small = false, big = false) {
    const d = document.createElement('div');
    d.className = 'toast' + (small ? ' small' : '') + (big ? ' big' : '');
    d.style.setProperty('--c', color); d.textContent = text;
    this.toasts.prepend(d);
    while (this.toasts.children.length > 6) this.toasts.lastChild.remove();
    setTimeout(() => d.classList.add('out'), big ? 4200 : small ? 2200 : 3200);
    setTimeout(() => d.remove(), big ? 4800 : small ? 2800 : 3800);
  }
  cashPop(v) {
    const d = document.createElement('div'); d.className = 'pop'; d.textContent = '+' + fmtMoney(v);
    $('cashBox').appendChild(d); setTimeout(() => d.remove(), 1400);
  }
  radio(st, fresh) {
    const r = $('radio');
    $('radioWho').textContent = st.who; $('radioText').textContent = st.text;
    if (st.goal) $('goal').textContent = st.goal;
    r.classList.remove('min'); r.classList.toggle('fresh', !!fresh);
    clearTimeout(this.radioT);
    this.radioT = setTimeout(() => r.classList.add('min'), document.body.classList.contains('touch') ? 9000 : fresh ? 16000 : 6000);
  }
  hitMarker() { const c = $('cross'); c.classList.remove('hit'); void c.offsetWidth; c.classList.add('hit'); }
  saved() { const s = $('saved'); s.classList.add('on'); clearTimeout(this.saveT); this.saveT = setTimeout(() => s.classList.remove('on'), 1200); }

  // ---------- per-frame HUD (throttled) ----------
  frame(g) {
    this.t += 1;
    const s = g.s;
    // prompt + target update every frame for responsiveness
    let prompt = '';
    if (g.build.on) prompt = '';
    else if (g.held) prompt = `Holding ${g.held.def.name} · Left click throw · Right click drop · R rotate`;
    else if (g.focus) prompt = g.focus.passive ? g.focus.label : `E · ${g.focus.label}`;
    $('prompt').textContent = prompt; $('prompt').classList.toggle('on', !!prompt);
    const tgt = g.target && !g.build.on ? g.target.e : null;
    const cr = document.getElementById('cross');
    cr.classList.toggle('aim', !!tgt); cr.classList.toggle('tough', !!tgt && (tgt.def.tier || 1) > TOOLS[s.tool].tier);
    const tp = $('target');
    if (tgt) {
      const d = tgt.def, tool = TOOLS[s.tool], tough = (d.tier || 1) > tool.tier;
      if (this.lastTarget !== tgt || this.t % 6 === 0) {
        const mats = totalMats(tgt.id);
        $('tName').textContent = d.name;
        $('tInfo').textContent = `${d.mass} kg · whole ${fmtMoney(Math.round(wholeValue(tgt.id) * S.priceMul(s)))} · parts ${fmtMoney(S.bagValue(s, mats))}`;
        $('tMats').innerHTML = Object.entries(mats).map(([m, n]) => `<span style="--c:#${MATERIALS[m].color.toString(16).padStart(6, '0')}">${esc(MATERIALS[m].name)} ${n}</span>`).join('');
        $('tWarn').textContent = tough ? `Needs ${Object.values(TOOLS).find((t) => t.tier >= d.tier).name}` : '';
        this.lastTarget = tgt;
      }
      $('tBar').style.width = Math.max(0, tgt.hp / d.hp * 100) + '%';
      tp.classList.add('on');
    } else tp.classList.remove('on');
    if (this.t % 5) return;
    $('cash').textContent = fmtMoney(s.cash);
    $('life').textContent = 'Lifetime revenue ' + fmtMoney(s.lifetime);
    const used = S.units(s.carried), cap = S.cartCap(s);
    $('cart').textContent = `${used} / ${cap}`;
    $('cartBar').style.width = Math.min(100, used / cap * 100) + '%';
    $('cartVal').textContent = fmtMoney(S.bagValue(s, s.carried));
    const st = S.units(s.storage);
    $('store').textContent = st ? `${st} units · ${fmtMoney(S.bagValue(s, s.storage))}` : 'empty';
    $('tool').textContent = TOOLS[s.tool].name;
    $('cartMats').innerHTML = Object.entries(s.carried).filter(([, n]) => n).map(([m, n]) => `<span style="--c:#${MATERIALS[m].color.toString(16).padStart(6, '0')}">${esc(MATERIALS[m].name)} ${n}</span>`).join('');
    if (g.build.on) {
      const h = g.buildHover;
      $('buildHint').textContent = h ? `X or right click to pick up this ${MACHINES[h.type].name.toLowerCase()}` : g.build.type ? (g.build.ok ? 'Left click place · R rotate · Q next machine' : 'Blocked here') : 'Nothing left to place. Buy machines at the terminal.';
    }
  }

  buildBar(inv, type) {
    const b = $('build');
    if (!inv) { b.classList.remove('on'); return; }
    b.classList.add('on');
    $('buildItems').innerHTML = Object.keys(MACHINES).map((t) => `<div class="bi ${t === type ? 'sel' : ''} ${inv[t] ? '' : 'none'}">${esc(MACHINES[t].name)}<b>×${inv[t] || 0}</b></div>`).join('');
  }

  // ---------- overlays ----------
  anyOpen() { return ['title', 'pause', 'terminal', 'journal', 'settings', 'help'].some((id) => $(id).classList.contains('on')); }
  closeOverlays() { for (const id of ['pause', 'terminal', 'journal', 'settings', 'help']) $(id).classList.remove('on'); this.onClose?.(); }
  open(id) { this.closeOverlays(); $(id).classList.add('on'); this.onOpen?.(); }

  openTerminal() { this.open('terminal'); this.renderTerminal(); }
  renderTerminal() {
    const g = this.game, s = g.s;
    document.querySelectorAll('#termTabs [data-tab]').forEach((b) => b.classList.toggle('sel', b.dataset.tab === this.tab));
    $('termCash').textContent = fmtMoney(s.cash);
    let h = '';
    if (this.tab === 'ship') {
      h = `<p class="lead">Deliveries tumble in through the bay door on the north wall. The free Meridian load is always there as a fallback.</p>` + SHIPMENTS.map((sh) => {
        const a = S.shipmentAvailable(s, sh);
        const mix = Object.keys(sh.mix).map((id) => DEFS[id].name).join(', ');
        return `<div class="card"><div><h3>${esc(sh.name)}</h3><p>${esc(sh.desc)}</p><p class="dim">${sh.count[0]}–${sh.count[1]} objects · ${esc(mix)}</p><p class="dim">Expected parts value about ${fmtMoney(S.expectedValue(sh))}</p></div>
        <div class="buy"><b>${sh.price ? fmtMoney(sh.price) : 'Free'}</b><button data-act="ship:${sh.id}" ${a.ok ? '' : 'disabled'}>${a.ok ? 'Order' : esc(a.why)}</button></div></div>`;
      }).join('');
    } else if (this.tab === 'equip') {
      const group = (type, title) => `<h4>${title}</h4>` + SHOP.filter((i) => i.type === type || (type === 'upgrade' && i.type === 'upgrade')).map((i) => {
        const c = S.canBuy(s, i), owned = i.type !== 'machine' && s.owned[i.id];
        const extra = i.type === 'machine' ? `<p class="dim">Owned, not placed: ${s.inv[i.id] || 0}</p>` : '';
        return `<div class="card ${owned ? 'owned' : ''}"><div><h3>${esc(i.name)}</h3><p>${esc(i.desc)}</p>${extra}</div>
        <div class="buy"><b>${fmtMoney(i.price)}</b><button data-act="buy:${i.id}" ${c.ok ? '' : 'disabled'}>${owned ? 'Owned' : c.ok ? 'Buy' : esc(c.why)}</button></div></div>`;
      }).join('');
      h = group('tool', 'Destruction tools') + group('machine', 'Automation') + group('upgrade', 'Upgrades');
    } else if (this.tab === 'mail') {
      h = s.journal.slice().reverse().map((j) => `<div class="mail"><b>${esc(j.who)}</b><p>${esc(j.text)}</p></div>`).join('') || '<p class="dim">No mail.</p>';
    } else {
      const placed = s.machines.reduce((a, m) => ((a[m.type] = (a[m.type] || 0) + 1), a), {});
      h = `<div class="stats">
        <div><span>Cash</span><b>${fmtMoney(s.cash)}</b><small>${Math.floor(s.cash).toLocaleString('en-US')}</small></div>
        <div><span>Lifetime revenue</span><b>${fmtMoney(s.lifetime)}</b><small>${Math.floor(s.lifetime).toLocaleString('en-US')}</small></div>
        <div><span>Facility storage</span><b>${fmtMoney(S.bagValue(s, s.storage))}</b><small>${S.units(s.storage)} units</small></div>
        <div><span>Objects broken</span><b>${s.stats.broken}</b><small>${s.story.shredded} shredded</small></div>
        <div><span>Shipments</span><b>${s.stats.shipments}</b><small>${s.stats.treasures} valuables found</small></div>
        <div><span>Machines placed</span><b>${s.machines.length}</b><small>${Object.entries(placed).map(([t, n]) => `${n} ${MACHINES[t].name.toLowerCase()}`).join(', ') || 'none'}</small></div>
      </div><h4>Market prices</h4><div class="prices">${Object.entries(MATERIALS).map(([, m]) => `<div><i style="background:#${m.color.toString(16).padStart(6, '0')}"></i>${esc(m.name)}<b>${fmtMoney(Math.round(m.value * S.priceMul(s) * 100) / 100)}${S.priceMul(s) > 1 ? '' : ''}</b></div>`).join('')}</div>`;
    }
    $('termBody').innerHTML = h;
  }

  openJournal() {
    this.open('journal');
    const s = this.game.s;
    $('jBody').innerHTML = s.journal.slice().reverse().map((j) => `<div class="mail"><b>${esc(j.who)}</b><p>${esc(j.text)}</p></div>`).join('');
  }
}
