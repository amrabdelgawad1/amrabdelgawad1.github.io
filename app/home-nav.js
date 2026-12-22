// Home, search and navigation tools (Dec 22 2026). Portal checklist, "New ideas: Home, search and navigation".
//   Command bar (Ctrl+K): actions on every page, plain sentences ("add expense 200 EGP lunch"), search by voice, jump back.
//   ? key: shortcut list. Focus mode, split screen, kept tabs, favorite pages bar, section switcher, theme by time of day.
//   Tables: filter, columns, saved filters, select rows, copy, CSV export, print. Ask Atlas with the open page as context.
// Everything is kept on this device (localStorage), except pins, which come from portal_user_prefs (r59-home.js).
// Nothing here sends anything: "add" sentences open Quick add filled in, and you press Save.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const T = () => window.TalentsApp || {};
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const store = {
    get(k, d){ try { const v = JSON.parse(localStorage.getItem('nx-' + k)); return v == null ? d : v; } catch(e){ return d; } },
    set(k, v){ try { localStorage.setItem('nx-' + k, JSON.stringify(v)); } catch(e){} }
  };
  const signedIn = () => !!(T().user && T().db);
  const owner = () => T().role === 'owner';
  const say = t => { if (PX.say) PX.say(t); };
  const route = () => location.hash || '';
  const links = () => (window.R59Home ? window.R59Home.menuLinks() : []);
  const pageName = () => {
    const h = document.querySelector('main:not([hidden]) h1'); const hit = links().find(x => x.href === route().split('/')[0]);
    return ((h && h.textContent) || (hit && hit.label) || 'Home').trim().replace(/\s+/g, ' ').slice(0, 80);
  };
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

  // ---------- where you were ----------
  const areaOf = h => h.split('/')[0];
  const places = () => store.get('places', []).filter(p => p && /^#[^\s]{0,200}$/.test(p.href));
  function notePlace(){
    const h = route(); if (!signedIn() || !/^#[\w-]/.test(h) || /^#(search|home$)/.test(h)) return;
    const p = { href:h, label:pageName(), at:Date.now() };
    store.set('places', [p].concat(places().filter(x => areaOf(x.href) !== areaOf(h))).slice(0, 12));
  }

  // ---------- plain sentences ----------
  const DAY = () => new Date().toLocaleDateString('en-CA', { timeZone:'Africa/Cairo' });
  const addDays = n => { const d = new Date(DAY() + 'T12:00'); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA'); };
  function parse(q){
    const s = q.trim().replace(/\s+/g, ' '); let m;
    if ((m = s.match(/^(?:add |new |log )?expense (\d+(?:\.\d{1,2})?) ?(egp|usd|le|\$)? ?(.*)$/i)) || (m = s.match(/^spent (\d+(?:\.\d{1,2})?) ?(egp|usd|le|\$)? ?(?:on )?(.*)$/i))) {
      if (!owner()) return null;
      const cur = /usd|\$/i.test(m[2] || '') ? 'USD' : 'EGP';
      return { label:'Add expense: ' + m[1] + ' ' + cur + (m[3] ? ', ' + m[3] : ''), kind:'expense', values:{ amount:m[1], cur, title:m[3] } };
    }
    if ((m = s.match(/^(?:add |new )?task (.+)$/i)) || (m = s.match(/^remind me to (.+)$/i))) {
      let title = m[1], due = DAY(), d;
      if ((d = title.match(/^(.*?) (?:on |by |due )?(today|tomorrow|next week)$/i))) { title = d[1]; due = addDays(/tomorrow/i.test(d[2]) ? 1 : /week/i.test(d[2]) ? 7 : 0); }
      return { label:'Add task: ' + title + ' (due ' + due + ')', kind:'task', values:{ title, due } };
    }
    if (owner() && (m = s.match(/^(?:add |new )?note (.+)$/i))) return { label:'Add note: ' + m[1], kind:'note', values:{ text:m[1] } };
    if (owner() && (m = s.match(/^(?:add |new )lead (.+)$/i))) return { label:'Add lead: ' + m[1], kind:'lead', values:{ name:m[1] } };
    if ((m = s.match(/^(?:search|find) (.+)$/i))) return { label:'Search the portal for ' + m[1], run:() => { location.hash = '#search/' + encodeURIComponent(m[1]); } };
    if (owner() && (m = s.match(/^ask (?:atlas )?(.+)$/i))) return { label:'Ask Atlas: ' + m[1], run:() => askAtlas(m[1]) };
    return null;
  }
  // Opens the + panel, picks the kind and fills the form. You still press Save.
  function quickAdd(pre){
    const b = document.querySelector('.p-qadd:not([hidden])'); if (!b) return say('Quick add is not ready yet. Try again in a moment.');
    const open = () => { const p = $('qaPanel'); if (!p || p.hidden) b.click(); };
    setTimeout(() => {   // after the click that asked for it has finished, or it would close the panel again
      open();
      let n = 0, picked = false;
      const wait = setInterval(() => {
        const p = $('qaPanel'); if (++n > 60) return clearInterval(wait);
        if (!p || p.hidden) return;
        if (!pre) return clearInterval(wait);
        if (!picked) {
          const k = p.querySelector('[data-qa-kind="' + pre.kind + '"]');
          if (k) { picked = true; k.click(); } else { const back = p.querySelector('[data-qa-back]'); if (back) back.click(); }
          return;
        }
        const f = p.querySelector('form[data-qa-form="' + pre.kind + '"]'); if (!f) return;
        clearInterval(wait);
        Object.entries(pre.values || {}).forEach(([name, v]) => { if (f.elements[name] && v) f.elements[name].value = v; });
        const btn = f.querySelector('button[type=submit]'); if (btn && pre.values) btn.focus({ preventScroll:true });
      }, 100);
    }, 0);
  }

  // ---------- ask Atlas about this page ----------
  function askAtlas(text){
    try { sessionStorage.setItem('atlas-ask', String(text).slice(0, 2000)); } catch(e){}
    if (route().startsWith('#assistant')) dispatchEvent(new Event('atlas-ask')); else location.hash = '#assistant';
  }
  function askAboutPage(){
    const main = document.querySelector('main:not([hidden])');
    const seen = main ? main.innerText.replace(/\n{2,}/g, '\n').trim().slice(0, 1200) : '';
    askAtlas('About the portal page "' + pageName() + '". What is on it now:\n' + seen + '\n\nMy question: ');
  }

  // ---------- voice ----------
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  function listen(done){
    if (!Speech) return say('This browser cannot listen. Try Chrome.');
    const r = new Speech(); r.lang = document.documentElement.lang === 'ar' ? 'ar-EG' : 'en-US'; r.interimResults = false; r.maxAlternatives = 1;
    r.onresult = e => done(String(e.results[0][0].transcript || '').replace(/[.?!]+$/, ''));
    r.onerror = e => say(e.error === 'not-allowed' ? 'Allow the microphone to search by voice.' : 'Didn’t catch that. Try again.');
    try { r.start(); say('Listening…'); } catch(e){ say('Didn’t catch that. Try again.'); }
  }
  const voiceSearch = () => listen(t => { location.hash = '#search/' + encodeURIComponent(t); });

  // ---------- theme, focus, split, tabs ----------
  function themeByTime(){
    if (!store.get('autotheme', false)) return;
    const h = new Date().getHours(), dark = h >= 18 || h < 6, root = document.documentElement;
    try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch(e){}
    if (dark) root.setAttribute('data-theme', 'dark'); else root.removeAttribute('data-theme');
  }
  function toggleAutoTheme(){
    const on = !store.get('autotheme', false); store.set('autotheme', on); themeByTime();
    say(on ? 'Theme now follows the time: dark from 6 PM to 6 AM.' : 'Theme no longer changes on its own.');
  }
  function focusMode(on){
    on = on == null ? !document.body.classList.contains('nx-focus') : on;
    document.body.classList.toggle('nx-focus', on);
    let x = $('nxFocusOut');
    if (on && !x) { x = el('button', 'nx-focus-out', 'Leave focus mode'); x.id = 'nxFocusOut'; x.type = 'button'; x.addEventListener('click', () => focusMode(false)); document.body.appendChild(x); }
    else if (!on && x) x.remove();
  }
  function split(href){
    let p = $('nxSplit');
    if (p) p.remove();
    document.body.classList.remove('nx-split');
    if (!href) return;
    if (window.innerWidth < 1100) return say('Split screen needs a wider window.');
    p = el('aside', 'nx-split-pane', '<div class="nx-split-head"><b></b><button type="button" class="p-btn is-ghost">Close</button></div><iframe title="Second page"></iframe>');
    p.id = 'nxSplit';
    p.querySelector('b').textContent = (links().find(x => x.href === href) || {}).label || href;
    p.querySelector('button').addEventListener('click', () => split(''));
    p.querySelector('iframe').src = '/app/?pane=1' + href;
    document.body.appendChild(p); document.body.classList.add('nx-split');
  }
  if (window.top !== window.self && /[?&]pane=1/.test(location.search)) document.documentElement.classList.add('nx-pane');
  const tabs = () => store.get('tabs', []).filter(t => t && /^#[^\s]{0,200}$/.test(t.href));
  function keepTab(){
    const h = route(); if (!h) return;
    store.set('tabs', tabs().filter(t => t.href !== h).concat({ href:h, label:pageName() }).slice(-6)); drawBar();
  }

  // ---------- the bar under the header: section switcher, favorites, kept tabs ----------
  let pins = [];
  function siblings(){
    const d = $('drawer'); if (!d) return null;
    const here = route().split('/')[0], a = [...d.querySelectorAll('.mi[href]')].find(x => x.getAttribute('href') === here);
    if (!a) return null;
    let row = a.closest('.mi-row') || a, n = row, sec = null, grp = null;
    while ((n = n.previousElementSibling)) { if (!grp && n.matches('.grp[data-grp]')) grp = n; if (n.matches('.sec')) { sec = n; break; } }
    const start = grp || sec; if (!start) return null;
    const out = []; let m = start;
    const can = new Set(links().map(x => x.href));
    while ((m = m.nextElementSibling) && !m.matches('.sec, .grp, .bottom')) {
      const l = m.matches('.mi') ? m : m.querySelector('.mi[href]'); if (!l) continue;
      const hit = links().find(x => x.href === l.getAttribute('href')); if (hit && can.has(hit.href)) out.push(hit);
    }
    const name = x => { const c = x.cloneNode(true); c.querySelectorAll('svg,button,.cnt').forEach(y => y.remove()); return c.textContent.trim(); };
    return { title:[sec && name(sec), grp && name(grp)].filter(Boolean).join(' › '), list:out, here };
  }
  function drawBar(){
    const main = $('pView') && $('pView').parentNode; if (!main) return;
    let bar = $('nxBar');
    if (!signedIn()) { if (bar) bar.hidden = true; return; }
    if (!bar) {
      const head = document.querySelector('header.app-bar'); if (!head) return;
      bar = el('div', 'nx-bar'); bar.id = 'nxBar'; head.after(bar);
      bar.addEventListener('click', e => {
        const x = e.target.closest('[data-nx-close]'); if (x) { store.set('tabs', tabs().filter(t => t.href !== x.dataset.nxClose)); drawBar(); }
      });
      bar.addEventListener('change', e => { if (e.target.matches('select')) location.hash = e.target.value; });
    }
    const s = siblings(), here = route();
    const chip = (x, extra) => '<span class="nx-chip' + (x.href === here ? ' is-on' : '') + '"><a href="' + esc(x.href) + '">' + esc(x.label) + '</a>' + (extra || '') + '</span>';
    const html =
      (s && s.list.length > 1 ? '<label class="nx-crumb"><span>' + esc(s.title) + '</span><select aria-label="Other pages in this section">' + s.list.map(x => '<option value="' + esc(x.href) + '"' + (x.href === s.here ? ' selected' : '') + '>' + esc(x.label) + '</option>').join('') + '</select></label>' : '') +
      pins.slice(0, 5).map(x => chip(x)).join('') +
      tabs().map(x => chip(x, '<button type="button" data-nx-close="' + esc(x.href) + '" aria-label="Close tab ' + esc(x.label) + '">×</button>')).join('');
    if (bar.dataset.sig !== html) { bar.innerHTML = html; bar.dataset.sig = html; }
    bar.hidden = !html || /^#assistant/.test(here);
  }

  // ---------- tables ----------
  const cellText = c => (c.querySelector('select') ? (c.querySelector('select').selectedOptions[0] || {}).textContent : c.querySelector('input:not([type=checkbox])') ? c.querySelector('input').value : c.innerText) || '';
  function rowsOf(tb, selectedOnly){
    const head = [...tb.querySelectorAll('thead tr:last-child th, thead tr:last-child td')];
    const bodyRows = [...tb.tBodies].flatMap(b => [...b.rows]).filter(r => !r.hidden && (!selectedOnly || r.classList.contains('nx-sel')));
    return (head.length ? [head] : []).concat(bodyRows.map(r => [...r.cells])).map(r => r.filter(c => !c.hidden).map(c => cellText(c).trim().replace(/\s+/g, ' ')));
  }
  // A cell that starts with = + - @ would run as a formula in a spreadsheet, so it is written as text
  const csvCell = v => { let s = String(v); if (/^[=+\-@\t\r]/.test(s) && !/^-?[\d.,$%]+$/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  function download(name, text){
    const a = el('a'); a.href = URL.createObjectURL(new Blob(['﻿' + text], { type:'text/csv;charset=utf-8' })); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  function enhance(tb, n){
    if (tb.dataset.nx || !tb.tBodies.length || tb.closest('.nx-split-pane, .qa-panel, .as-wrap, [data-nx-off]')) return;
    const count = [...tb.tBodies].reduce((a, b) => a + b.rows.length, 0); if (count < 3) return;
    tb.dataset.nx = '1';
    const key = () => areaOf(route()) + ':' + n;
    const tools = el('div', 'nx-tools',
      '<button type="button" class="nx-t" data-t="open" aria-expanded="false">Table tools</button>' +
      '<span class="nx-tools-in" hidden><input type="search" placeholder="Filter rows" aria-label="Filter rows">' +
      '<button type="button" class="nx-t" data-t="save">Save filter</button><span class="nx-saved"></span>' +
      '<button type="button" class="nx-t" data-t="cols" aria-expanded="false">Columns</button><button type="button" class="nx-t" data-t="pick" aria-pressed="false">Select rows</button>' +
      '<button type="button" class="nx-t" data-t="copy">Copy</button><button type="button" class="nx-t" data-t="csv">Export CSV</button>' +
      '<button type="button" class="nx-t" data-t="print">Print</button><span class="nx-cols" hidden></span></span>');
    const host = tb.parentElement.matches('.px-table, .p-table, [class*="table-wrap"], .tbl') ? tb.parentElement : tb;
    host.before(tools);
    const input = tools.querySelector('input'), inner = tools.querySelector('.nx-tools-in');
    const filter = () => { const w = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean); [...tb.tBodies].forEach(b => [...b.rows].forEach(r => { const t = r.innerText.toLowerCase(); r.hidden = !w.every(x => t.includes(x)); })); };
    const saved = () => { const all = store.get('filters', {}); tools.querySelector('.nx-saved').innerHTML = (all[key()] || []).map((f, i) => '<span class="nx-chip"><button type="button" data-f="' + i + '">' + esc(f) + '</button><button type="button" data-fx="' + i + '" aria-label="Remove saved filter ' + esc(f) + '">×</button></span>').join(''); };
    const hiddenCols = () => (store.get('cols', {})[key()] || []);
    const applyCols = () => { const h = new Set(hiddenCols()); [...tb.rows].forEach(r => [...r.cells].forEach((c, i) => { if (c.colSpan === 1) c.hidden = h.has(i); })); };
    input.addEventListener('input', filter);
    applyCols(); saved();
    tools.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      const all = store.get('filters', {}), list = all[key()] || [];
      if (b.dataset.f != null) { input.value = list[+b.dataset.f] || ''; filter(); return; }
      if (b.dataset.fx != null) { list.splice(+b.dataset.fx, 1); all[key()] = list; store.set('filters', all); saved(); return; }
      const t = b.dataset.t;
      if (t === 'open') { inner.hidden = !inner.hidden; b.setAttribute('aria-expanded', String(!inner.hidden)); }
      else if (t === 'save') { const v = input.value.trim(); if (!v) return say('Type a filter first.'); all[key()] = list.filter(x => x !== v).concat(v).slice(-6); store.set('filters', all); saved(); }
      else if (t === 'cols') {
        const box = tools.querySelector('.nx-cols'); box.hidden = !box.hidden; b.setAttribute('aria-expanded', String(!box.hidden));
        const head = tb.querySelector('thead tr:last-child') || tb.rows[0], h = new Set(hiddenCols());
        box.innerHTML = [...head.cells].map((c, i) => '<label><input type="checkbox" data-col="' + i + '"' + (h.has(i) ? '' : ' checked') + '> ' + esc(c.textContent.trim() || 'Column ' + (i + 1)) + '</label>').join('');
      }
      else if (t === 'pick') { const on = !tb.classList.contains('nx-picking'); tb.classList.toggle('nx-picking', on); b.setAttribute('aria-pressed', String(on)); if (!on) tb.querySelectorAll('.nx-sel').forEach(r => r.classList.remove('nx-sel')); else say('Tap rows to select them. Copy and Export then use only those.'); }
      else if (t === 'copy' || t === 'csv') {
        const data = rowsOf(tb, !!tb.querySelector('.nx-sel'));
        if (t === 'csv') download((areaOf(route()).slice(1) || 'table') + '-' + DAY() + '.csv', data.map(r => r.map(csvCell).join(',')).join('\r\n'));
        else navigator.clipboard.writeText(data.map(r => r.join('\t')).join('\n')).then(() => say('Copied.'), () => say('Couldn’t copy.'));
      }
      else if (t === 'print') { document.body.classList.add('nx-print-table'); tb.classList.add('nx-print'); window.print(); setTimeout(() => { document.body.classList.remove('nx-print-table'); tb.classList.remove('nx-print'); }, 500); }
    });
    tools.addEventListener('change', e => {
      const c = e.target.closest('[data-col]'); if (!c) return;
      const all = store.get('cols', {}), set = new Set(all[key()] || []);
      if (c.checked) set.delete(+c.dataset.col); else set.add(+c.dataset.col);
      all[key()] = [...set]; store.set('cols', all); applyCols();
    });
    tb.addEventListener('click', e => { if (!tb.classList.contains('nx-picking') || e.target.closest('a, button, input, select')) return; const r = e.target.closest('tbody tr'); if (r) r.classList.toggle('nx-sel'); });
  }
  function scan(){ document.querySelectorAll('main:not([hidden]) table').forEach((t, i) => enhance(t, i)); }

  // ---------- shortcuts ----------
  const KEYS = [['Ctrl K', 'Command bar: go to a page, run an action, or type a sentence'], ['?', 'This list'], ['F', 'Focus mode on or off'], ['/', 'Search the portal'], ['Esc', 'Close a panel, leave focus mode']];
  let sheet = null;
  function keys(){
    if (sheet) { sheet.remove(); sheet = null; return; }
    sheet = el('div', 'nx-sheet', '<div class="nx-sheet-box" role="dialog" aria-modal="true" aria-labelledby="nxKeysH"><h2 id="nxKeysH">Keyboard shortcuts</h2><dl>' +
      KEYS.map(k => '<div><dt><kbd>' + esc(k[0]) + '</kbd></dt><dd>' + esc(k[1]) + '</dd></div>').join('') +
      '</dl><p>Sentences the command bar understands: add task call the title company tomorrow · add expense 200 EGP lunch · add note … · search …</p><button type="button" class="p-btn">Close</button></div>');
    sheet.addEventListener('click', e => { if (e.target === sheet || e.target.closest('button')) keys(); });
    document.body.appendChild(sheet); sheet.querySelector('button').focus();
  }
  const typing = e => /^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName) || e.isContentEditable;
  document.addEventListener('keydown', e => {
    if (!signedIn() || e.ctrlKey || e.metaKey || e.altKey || route().startsWith('#assistant')) return;
    if (e.key === 'Escape') { if (sheet) keys(); else if (document.body.classList.contains('nx-focus')) focusMode(false); return; }
    if (typing(e.target)) return;
    if (e.key === '?') { e.preventDefault(); keys(); }
    else if (e.key === 'f' || e.key === 'F') { e.preventDefault(); focusMode(); }
    else if (e.key === '/') { e.preventDefault(); location.hash = '#search'; }
  });

  // ---------- command bar entries ----------
  function commands(q){
    const list = [];
    const add = (label, run) => list.push({ label, run, href:'' });
    const s = q.trim().toLowerCase();
    const made = q && parse(q);
    if (made) add(made.label, made.run || (() => quickAdd({ kind:made.kind, values:made.values })));
    const acts = [['Quick add', () => quickAdd()], ['Add a task', () => quickAdd({ kind:'task' })], ['Search by voice', voiceSearch], ['Keyboard shortcuts', keys],
      ['Focus mode', () => focusMode()], ['Keep this page as a tab', keepTab], ['Print this page', () => window.print()], ['Theme: switch by time of day', toggleAutoTheme]];
    if (owner()) acts.push(['Add an expense', () => quickAdd({ kind:'expense' })], ['Add a note', () => quickAdd({ kind:'note' })], ['Ask Atlas about this page', askAboutPage]);
    if (window.innerWidth >= 1100) links().slice(0, 200).forEach(x => { if (s.startsWith('split') || s.startsWith('open beside')) acts.push(['Split screen: ' + x.label, () => split(x.href)]); });
    if (window.innerWidth >= 1100) acts.push(['Split screen: type "split" and a page name', () => say('Type split, then the page name.')]);
    const words = s.split(/\s+/).filter(Boolean);
    const match = label => words.every(w => label.toLowerCase().includes(w));
    if (words.length) {
      acts.forEach(a => { if (match(a[0])) add(a[0], a[1]); });
      places().forEach(p => { if (match('jump back ' + p.label)) add('Jump back: ' + p.label, () => { location.hash = p.href; }); });
    }
    return list;
  }
  function suggestions(){ return places().slice(0, 4).map(p => ({ label:'Jump back: ' + p.label, href:p.href })).concat([{ label:'Search by voice', href:'', run:voiceSearch }, { label:'Keyboard shortcuts', href:'', run:keys }]); }

  // ---------- page load time (Amr only) ----------
  let started = 0;
  function timeIt(){
    if (!owner()) return;
    started = performance.now(); const h = route();
    const check = () => {
      if (route() !== h) return;
      const main = document.querySelector('main:not([hidden])');
      if (!main || main.querySelector('.px-loading, .p-loading') || /Loading…/.test(main.innerText.slice(0, 2000))) { if (performance.now() - started < 20000) setTimeout(check, 100); return; }
      let f = $('nxSpeed'); if (!f) { f = el('p', 'nx-speed'); f.id = 'nxSpeed'; }
      main.appendChild(f); f.textContent = 'Page ready in ' + ((performance.now() - started) / 1000).toFixed(1) + ' s (only you see this)';
    };
    setTimeout(check, 60);
  }

  // ---------- start ----------
  let scanT = null, barT = null;
  const later = () => { clearTimeout(scanT); scanT = setTimeout(scan, 250); };
  addEventListener('hashchange', () => { timeIt(); clearTimeout(barT); barT = setTimeout(() => { drawBar(); notePlace(); }, 900); });
  new MutationObserver(later).observe(document.getElementById('pView') || document.body, { childList:true, subtree:true });
  const wait = setInterval(() => {
    if (!signedIn()) return;
    clearInterval(wait);
    const ready = () => { drawBar(); later(); };
    if (window.R59Home) window.R59Home.prepare().then(p => { pins = (p && p.pins) || []; ready(); }, ready); else ready();
    setTimeout(ready, 1500);
  }, 500);
  setTimeout(() => clearInterval(wait), 60000);
  addEventListener('r59-pins', e => { pins = e.detail || []; drawBar(); });
  themeByTime(); setInterval(themeByTime, 5 * 60000);

  window.HomeNav = { commands, suggestions, listen, askAtlas, keys, focusMode, parse };
})();
