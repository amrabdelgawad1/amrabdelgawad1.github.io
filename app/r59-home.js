// Round 59 of the Portal Master Feature Plan (Dec 2 2026): H1 custom home widgets, H4 command palette (Ctrl+K or Cmd+K),
// H5 pins and recents. Everything is per person and lives in one row of portal_user_prefs. Row security (RLS) lets each
// person read and write only their own row, so one person never sees another's pins or recents.
// portal-home.js uses window.R59Home.prepare(), wrap() and extra() to build "Right now"; the palette works on every page.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const T = () => window.TalentsApp || {};
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const DEFAULT = ['shift', 'voice', 'cash', 'pins', 'recent'];
  const LABEL = { shift:'On shift', voice:'Narration', cash:'Cash this month', pins:'Pinned pages', recent:'Recent pages' };
  const MAX_PINS = 20, MAX_RECENTS = 12;
  let prefs = null, broken = false, saveTimer = null, pal = null, sel = 0, items = [], returnFocus = null;

  // Only in-app links are kept: "#route" or "/path". Anything else (javascript:, http) is dropped.
  const okHref = h => typeof h === 'string' && /^(#|\/)[^\s]{0,200}$/.test(h);
  const cleanList = (list, max) => (Array.isArray(list) ? list : []).filter(x => x && okHref(x.href) && typeof x.label === 'string').map(x => ({ href:x.href, label:x.label.slice(0, 120) })).slice(0, max);

  // ---------- storage (one row per person, RLS) ----------
  async function load(){
    if (prefs || broken) return prefs;
    const t = T(), uid = t.user && t.user.id;
    if (!t.db || !uid) return null;   // not signed in yet: nothing cached, try again later
    const r = await t.db.from('portal_user_prefs').select('home_widgets,pins,recents').eq('user_id', uid).maybeSingle();
    if (r.error) { broken = true; return null; }   // never save over a row we could not read
    const d = r.data || {};
    prefs = {
      home_widgets: Array.isArray(d.home_widgets) ? d.home_widgets.filter(k => LABEL[k]) : DEFAULT.slice(),
      pins: cleanList(d.pins, MAX_PINS),
      recents: cleanList(d.recents, MAX_RECENTS)
    };
    return prefs;
  }
  function queueSave(){
    clearTimeout(saveTimer);
    saveTimer = setTimeout(save, 400);
  }
  async function save(){
    const t = T(), uid = t.user && t.user.id;
    if (!t.db || !uid || !prefs || broken) return;
    const row = { user_id:uid, home_widgets:prefs.home_widgets, pins:prefs.pins, recents:prefs.recents, updated_at:new Date().toISOString() };
    const r = await t.db.from('portal_user_prefs').upsert(row, { onConflict:'user_id' });
    if (r.error && window.TalentsApp && window.TalentsApp.toast) window.TalentsApp.toast('Could not save your home settings. Try again.');
  }

  // ---------- H1: home widgets ----------
  const shownList = () => (prefs ? prefs.home_widgets : DEFAULT);
  function wrap(key, html){
    return '<div class="r59-w" data-r59-key="' + key + '"' + (shownList().includes(key) ? '' : ' style="display:none"') + '>' + html + '</div>';
  }
  function box(title, kick, rows, empty){
    return '<section class="p-card"><div class="p-card-head"><h2>' + esc(title) + '</h2><span>' + esc(kick) + '</span></div>' +
      (rows.length ? rows.join('') : '<div class="p-row"><span>' + esc(empty) + '</span></div>') + '</section>';
  }
  function pinsBox(){
    const pins = prefs ? prefs.pins : [];
    const rows = pins.map(x => '<div class="p-row r59-link-row"><a href="' + esc(x.href) + '" style="flex:1">' + esc(x.label) + '</a>' +
      '<button type="button" class="r59-unpin" data-r59-unpin="' + esc(x.href) + '" aria-label="Unpin ' + esc(x.label) + '">×</button></div>');
    return box('Pinned pages', 'Only you see this', rows, 'Nothing pinned. Press Ctrl+K, find a page and tap the star.');
  }
  function recentBox(){
    const rec = prefs ? prefs.recents : [];
    const rows = rec.map(x => '<div class="p-row r59-link-row"><a href="' + esc(x.href) + '" style="flex:1">' + esc(x.label) + '</a></div>');
    return box('Recent pages', 'Only you see this', rows, 'Pages you open will show here.');
  }
  function extra(){ return wrap('pins', pinsBox()) + wrap('recent', recentBox()); }
  async function prepare(){ try { await load(); } catch(e){ broken = true; } return prefs; }

  function setWidget(key, on){
    if (!prefs) return;
    const set = new Set(prefs.home_widgets);
    if (on) set.add(key); else set.delete(key);
    prefs.home_widgets = Object.keys(LABEL).filter(k => set.has(k));
    const el = document.querySelector('[data-r59-key="' + key + '"]');
    if (el) el.style.display = on ? '' : 'none';
    queueSave();
  }
  function openCustom(btn){
    const old = $('r59Panel');
    if (old) { old.remove(); btn.setAttribute('aria-expanded', 'false'); return; }
    const panel = document.createElement('div');
    panel.id = 'r59Panel'; panel.className = 'r59-panel';
    panel.innerHTML = '<fieldset><legend>Choose what shows on your home</legend>' +
      Object.keys(LABEL).map(k => '<label><input type="checkbox" data-r59-w="' + k + '"' + (shownList().includes(k) ? ' checked' : '') + '> ' + esc(LABEL[k]) + '</label>').join('') +
      '</fieldset><p class="p-empty">Me today always shows. Only you see these settings.</p>';
    btn.closest('.r59-now-head').after(panel);
    btn.setAttribute('aria-expanded', 'true');
  }

  // ---------- H5: pins and recents ----------
  function refresh(key){
    const el = document.querySelector('[data-r59-key="' + key + '"]');
    if (el) el.innerHTML = key === 'pins' ? pinsBox() : recentBox();
  }
  function menuLinks(){
    const out = [], seen = new Set();
    document.querySelectorAll('#drawer .mi[href]').forEach(a => {
      const r = a.closest('.mi-row') || a;
      if (a.hidden || r.hidden) return;
      const href = a.getAttribute('href');
      const label = (a.dataset.orig || [...a.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join(' ')).trim();
      if (!okHref(href) || !label || seen.has(href)) return;
      seen.add(href); out.push({ href, label });
    });
    return out;
  }
  function noteVisit(){
    if (!prefs || !okHref(location.hash)) return;
    const hit = menuLinks().find(x => x.href === location.hash);
    if (!hit) return;
    prefs.recents = [hit].concat(prefs.recents.filter(x => x.href !== hit.href)).slice(0, MAX_RECENTS);
    queueSave();
    refresh('recent');
  }
  function togglePin(x){
    if (!prefs) return;
    const i = prefs.pins.findIndex(p => p.href === x.href);
    if (i >= 0) prefs.pins.splice(i, 1);
    else if (prefs.pins.length < MAX_PINS) prefs.pins.push({ href:x.href, label:x.label });
    else { if (PX.say) PX.say('Up to ' + MAX_PINS + ' pinned pages. Unpin one first.'); return; }
    queueSave();
    refresh('pins');
    dispatchEvent(new CustomEvent('r59-pins', { detail:prefs.pins }));
  }

  // ---------- H4: command palette ----------
  function ensurePal(){
    if (pal) return pal;
    pal = document.createElement('div');
    pal.className = 'r59-pal'; pal.hidden = true;
    pal.innerHTML = '<div class="r59-pal-box" role="dialog" aria-modal="true" aria-label="Go to a page">' +
      '<input id="r59Q" type="search" placeholder="Go to a page, or type: add task…" aria-label="Go to a page" autocomplete="off" aria-controls="r59List">' +
      '<ul class="r59-pal-list" id="r59List" role="listbox" aria-label="Pages"></ul>' +
      '<p class="r59-pal-hint">Arrow keys move, Enter opens, the star pins a page to your home. Esc closes.</p></div>';
    document.body.appendChild(pal);
    pal.addEventListener('click', e => { if (e.target === pal) close(); });
    $('r59Q').addEventListener('input', () => { sel = 0; render(); });
    $('r59Q').addEventListener('keydown', onKey);
    $('r59List').addEventListener('click', e => {
      const pin = e.target.closest('[data-pin]'), go = e.target.closest('[data-go]');
      if (pin) { const x = items[+pin.dataset.pin]; if (x) togglePin(x); render(); }
      else if (go) { const x = items[+go.dataset.go]; if (x) { close(); navigate(x); } }
    });
    return pal;
  }
  function navigate(x){
    if (x.run) x.run();
    else if (x.href.startsWith('#')) location.hash = x.href;
    else location.href = x.href;
  }
  function render(){
    const words = ($('r59Q').value || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
    const pins = prefs ? prefs.pins : [];
    const pinned = new Set(pins.map(p => p.href));
    const all = menuLinks();
    const nav = window.HomeNav, q = ($('r59Q').value || '').trim();
    items = words.length
      ? (nav ? nav.commands(q) : []).concat(all.filter(x => words.every(w => x.label.toLowerCase().includes(w) || x.href.toLowerCase().includes(w))))
      : pins.map(p => ({ href:p.href, label:p.label })).concat(nav ? nav.suggestions() : [], all.filter(x => !pinned.has(x.href)));
    if (sel >= items.length) sel = Math.max(0, items.length - 1);
    $('r59List').innerHTML = items.length ? items.map((x, i) => {
      const on = pinned.has(x.href);
      return '<li class="r59-pal-item" role="option" aria-selected="' + (i === sel) + '">' +
        '<button type="button" class="r59-go" data-go="' + i + '">' + esc(x.label) + '</button>' +
        (x.run || /^Jump back/.test(x.label) ? '' : '<button type="button" class="r59-pal-pin" data-pin="' + i + '" aria-pressed="' + on + '" aria-label="' + (on ? 'Unpin ' : 'Pin ') + esc(x.label) + '">' + (on ? '★' : '☆') + '</button>') + '</li>';
    }).join('') : '<li class="r59-pal-hint">No page matches. Try a shorter word.</li>';
  }
  function onKey(e){
    if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(items.length - 1, sel + 1); render(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); render(); }
    else if (e.key === 'Enter') { e.preventDefault(); const x = items[sel]; if (x) { close(); navigate(x); } }
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
  }
  function open(){
    returnFocus = document.activeElement;
    ensurePal();
    pal.hidden = false; sel = 0;
    $('r59Q').value = '';
    render();
    $('r59Q').focus();
  }
  function close(){
    if (!pal) return;
    pal.hidden = true;
    if (returnFocus && returnFocus.focus) returnFocus.focus();
  }
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && String(e.key).toLowerCase() === 'k') {
      if (!(T().user && T().db)) return;   // signed-out pages keep the browser's own shortcut
      e.preventDefault();
      if (pal && !pal.hidden) close(); else open();
    }
  });

  // ---------- clicks and changes on the home ----------
  document.addEventListener('click', e => {
    const c = e.target.closest('[data-r59-custom]');
    if (c) { openCustom(c); return; }
    const u = e.target.closest('[data-r59-unpin]');
    if (u && prefs) {
      prefs.pins = prefs.pins.filter(p => p.href !== u.dataset.r59Unpin);
      queueSave(); refresh('pins');
    }
  });
  document.addEventListener('change', e => {
    const w = e.target.closest && e.target.closest('[data-r59-w]');
    if (w) setWidget(w.dataset.r59W, w.checked);
  });

  // ---------- start: keep the recent list up to date ----------
  addEventListener('hashchange', () => setTimeout(noteVisit, 300));
  const wait = setInterval(() => {
    if (!(T().user && T().db)) return;
    clearInterval(wait);
    load().then(noteVisit).catch(() => {});
  }, 500);
  setTimeout(() => clearInterval(wait), 60000);

  window.R59Home = { prepare, wrap, extra, menuLinks };
})();
