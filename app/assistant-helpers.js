// Atlas Helpers view (Dec 14 2026). Amr only, inside #assistant (assistant.js mounts it).
//   Nine work helpers that each turn his own notes or portal data into a draft:
//   TerraCore reports, Deal helper, Call review, Money check, Upwork scout, Lesson builder, Webinar report,
//   Script maker and Voice narration. Every helper only reads and drafts. Nothing is sent, posted or published:
//   a follow-up reminder and a Voice Studio job only happen after he presses Confirm here.
(function(){
  'use strict';
  const M = window.AtlasHelpers = {};
  let C = null;
  const TABS = [['terracore', 'Reports'], ['deal', 'Deal'], ['call', 'Call review'], ['money', 'Money'], ['upwork', 'Upwork'], ['lesson', 'Lesson'],
    ['webinar', 'Webinar'], ['script', 'Script'], ['voice', 'Voice'], ['drafts', 'Drafts'], ['hset', 'Settings']];
  const LAB = { terracore:'TerraCore report', deal:'Deal', call:'Call review', money:'Money check', upwork:'Upwork proposal', lesson:'Lesson', webinar:'Webinar report', script:'Script', voice:'Voice' };
  const X = () => window.AtlasHelpers2 || null;
  const H = { tab:'deal', out:{}, busy:{}, err:{}, drafts:null, missing:false, settings:null, open:null, confirm:null, note:'' };
  const e = s => C.esc(s), t = s => C.tr(s);
  const b = (attrs, label, cls) => '<button type="button" class="' + (cls || 'as-btn') + '" ' + attrs + '>' + e(t(label)) + '</button>';
  const failNote = msg => '<p class="as-ferr">' + e(msg) + '</p>';
  const hint = s => '<p class="am-hint">' + e(t(s)) + '</p>';
  const when = iso => iso ? C.fmtDay(iso) + ' ' + C.fmtTime(new Date(iso), 'Africa/Cairo') : '';
  const pre = s => '<div class="ah-pre" translate="no">' + e(s) + '</div>';
  const field = (label, inner) => '<label>' + e(t(label)) + inner + '</label>';
  const area = (name, rows, ph, max, req) => '<textarea name="' + name + '" rows="' + rows + '" maxlength="' + (max || 12000) + '"' + (req ? ' required' : '') + ' placeholder="' + e(t(ph)) + '"></textarea>';
  const go = (label, id) => '<div class="as-addrow"><button type="submit" class="as-go"' + (H.busy[id] ? ' disabled' : '') + '>' + e(t(H.busy[id] ? 'Working on it…' : label)) + '</button></div>';
  // Speak instead of typing (Dec 15 2026): the browser's own speech to text, added to the box in place without a redraw,
  // so nothing typed is lost. Chrome and Edge have it; elsewhere the button is hidden.
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const MIC = { on:null, rec:null };
  function micStop(){ try { MIC.rec && MIC.rec.stop(); } catch (_) {} MIC.rec = null; MIC.on = null; }
  function micToggle(target, btn){
    if (!SR) return;
    const label = on => { if (btn) { btn.textContent = t(on ? 'Stop listening' : 'Speak'); btn.setAttribute('aria-pressed', on ? 'true' : 'false'); } };
    if (MIC.on === target) { micStop(); label(false); return; }
    micStop();
    const box = document.getElementById(target); if (!box) return;
    const rec = new SR(); rec.lang = /[\u0600-\u06FF]/.test(box.value) || document.documentElement.lang === 'ar' ? 'ar-EG' : 'en-US';
    rec.interimResults = false; rec.continuous = true;
    rec.onresult = ev => { const said = Array.from(ev.results).slice(ev.resultIndex).map(r => r[0].transcript).join(' ').trim(); const bx = document.getElementById(target); if (bx && said) bx.value = (bx.value ? bx.value + ' ' : '') + said; };
    rec.onerror = ev => { micStop(); label(false); H.note = t(ev && ev.error === 'not-allowed' ? 'Allow the microphone for this site, or type instead.' : 'The microphone didn’t work. Allow it for this site, or type instead.'); draw(); };
    rec.onend = () => { if (MIC.rec === rec) { MIC.rec = null; MIC.on = null; label(false); } };
    try { rec.start(); MIC.rec = rec; MIC.on = target; label(true); } catch (_) { MIC.on = null; }
  }
  const safeUrl = (u, host) => { try { const x = new URL(u); return x.protocol === 'https:' && x.hostname === host ? x.href : ''; } catch (_) { return ''; } };

  async function call(path, body, raw, headers){
    // checklist 446: helper results come back in Arabic when the portal is in Arabic
    if (path === '/helper' && body && typeof body === 'object' && !raw && document.documentElement.lang === 'ar') body = Object.assign({}, body, { lang:'ar' });
    const tk = await C.token(); if (!tk) throw new Error(t('Your sign-in ended. Sign in again with your authenticator code.'));
    const opt = body === undefined ? { headers:{ Authorization:'Bearer ' + tk } }
      : { method:'POST', headers:Object.assign({ Authorization:'Bearer ' + tk }, raw ? headers : { 'Content-Type':'application/json' }), body:raw ? body : JSON.stringify(body) };
    const r = await fetch(C.API + path, opt);
    const j = await r.json().catch(() => ({}));
    if (r.status === 423) throw new Error(t('Atlas is stopped. Press Resume to turn it back on.'));
    if (!r.ok) throw new Error(j.error ? String(j.error).replace(/^bad:\s*/, '') : t('Atlas couldn’t do that just now. Try again in a minute.'));
    return j;
  }

  M.init = function(ctx){
    C = ctx;
    C.panel.addEventListener('click', onNav, true);
    C.panel.addEventListener('input', onFind);
    C.panel.addEventListener('keydown', onFindKey);
    C.panel.addEventListener('click', onClick);
    C.panel.addEventListener('submit', onSubmit);
    const onInput = ev => { if (live() && X() && ev.target.dataset && Object.keys(ev.target.dataset).some(k => /^hx/.test(k))) X().input(ev.target); };
    C.panel.addEventListener('input', onInput); C.panel.addEventListener('change', onInput);
    if (X()) X().init({ C, H, call, run, redraw, draw, loadDrafts, hint, pre, field, area, go, b, failNote, resultBox, recent, confirmBox, copyBtn, when, tomorrowAt, cairoToIso, save, fileName, views:() => VIEWS, extras:() => EXTRA });
  };
  M.title = () => t('Helpers');
  M.draw = draw;

  // ---------- Layout v2 (Dec 15 2026): the launcher ----------
  // One search box over every helper, pinned helpers on top, then a card per group; a card opens that group's tiles.
  // TerraCore is tucked behind Show (Amr isn't handling TerraCore for now). Drafts and Helper settings sit beside the search.
  const PIN_KEY = 'as-hpins', TC_KEY = 'as-tc-show', PIN_DEF = ['deal', 'call', 'lesson', 'money'], PIN_MAX = 8;
  const NOT_TILES = ['drafts', 'hset'];
  const lsGet = k => { try { return localStorage.getItem(k); } catch (_) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} };
  const tcShown = () => lsGet(TC_KEY) === '1';
  const groups = all => (X() ? X().GROUPS : []).filter(g => !NOT_TILES.includes(g[0]) && (all || g[0] !== 'tc' || tcShown()));
  const labOf = id => { const x = X(); for (const g of x ? x.GROUPS : []) { const h = g[2].find(y => y[0] === id); if (h) return h[1]; } return LAB[id] || id; };
  const groupLab = id => { const g = (X() ? X().GROUPS : []).find(y => y[0] === id); return g ? g[1] : ''; };
  const allHelpers = all => groups(all).flatMap(g => g[2].map(h => ({ id:h[0], lab:h[1], group:g[1], gid:g[0], long:(X() && X().LAB[h[0]]) || LAB[h[0]] || '' })));
  function pinIds(){
    let v = null; try { v = JSON.parse(lsGet(PIN_KEY) || 'null'); } catch (_) {}
    const known = new Set(allHelpers(true).map(h => h.id));
    return (Array.isArray(v) ? v : PIN_DEF).filter(id => known.has(id)).slice(0, PIN_MAX);
  }
  M.pins = () => (X() ? pinIds().map(id => ({ id, lab:labOf(id) })) : []);
  M.find = q => {
    const w = String(q || '').toLowerCase().trim(), list = allHelpers();
    if (!w) return list;
    const score = h => { const a = t(h.lab).toLowerCase(), b = (h.lab + ' ' + h.long).toLowerCase(), c = (h.group + ' ' + t(h.group)).toLowerCase();
      return a.startsWith(w) ? 0 : b.split(/\s+/).some(x => x.startsWith(w)) ? 1 : (a + ' ' + b).includes(w) ? 2 : c.includes(w) ? 3 : 9; };
    return list.map(h => [score(h), h]).filter(x => x[0] < 9).sort((a, b2) => a[0] - b2[0]).map(x => x[1]);
  };
  // idea 290: how often each helper is opened, on this device, so the most used move up and unused ones fold away
  const USE_KEY = 'ah-use';
  const uses = () => { try { return JSON.parse(localStorage.getItem(USE_KEY) || '{}') || {}; } catch (_) { return {}; } };
  const bumpUse = id => { try { const u = uses(); u[id] = (u[id] || 0) + 1; localStorage.setItem(USE_KEY, JSON.stringify(u)); } catch (_) {} };
  M.open = id => { if (X()) X().leave(); if (!/^(drafts|hset)$/.test(id)) bumpUse(id); H.tab = id; H.mode = 'helper'; H.note = ''; H.confirm = null; H.q = ''; };
  M.home = () => { if (H.mode === 'helper' && X()) X().leave(); H.mode = 'home'; H.group = null; H.q = ''; H.note = ''; };
  H.mode = 'home';

  function tile(h){
    const on = pinIds().includes(h.id);
    return '<li class="ah-tile' + (on ? ' is-pin' : '') + '"><button type="button" class="ah-topen" data-h-tab="' + e(h.id) + '"><b translate="no">' + e(t(h.lab)) + '</b>' +
      (h.long && h.long !== h.lab ? '<small translate="no">' + e(t(h.long)) + '</small>' : '<small>' + e(t(h.group)) + '</small>') + '</button>' +
      '<button type="button" class="ah-pin" data-h-pin="' + e(h.id) + '" aria-pressed="' + on + '" aria-label="' + e(t(on ? 'Unpin' : 'Pin') + ' ' + t(h.lab)) + '" title="' + e(t(on ? 'Unpin from the top' : 'Pin to the top and under Atlas')) + '">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/></svg></button></li>';
  }
  const tiles = list => '<ul class="ah-tiles">' + list.map(tile).join('') + '</ul>';
  function launchBody(){
    if (H.q) {
      const found = M.find(H.q);
      return found.length ? '<p class="ah-count">' + e(found.length === 1 ? t('1 helper') : t('{} helpers').replace('{}', found.length)) + '</p>' + tiles(found)
        : '<p class="as-none">' + e(t('No helper matches that.')) + (tcShown() ? '' : ' ' + e(t('TerraCore helpers are hidden.'))) + '</p>';
    }
    if (H.mode === 'group' && H.group) {
      const g = (X() ? X().GROUPS : []).find(y => y[0] === H.group);
      if (g) { const u = uses(), list = g[2].map(h => ({ id:h[0], lab:h[1], group:g[1], gid:g[0], long:(X() && X().LAB[h[0]]) || LAB[h[0]] || '' }));
        const used = list.filter(h => u[h.id]).sort((a, b2) => u[b2.id] - u[a.id]), unused = list.filter(h => !u[h.id]);
        const body = used.length >= 3 && unused.length ? tiles(used) + '<details class="ah-fold"><summary>' + e(t('Not opened yet') + ' (' + unused.length + ')') + '</summary>' + tiles(unused) + '</details>' : tiles(used.concat(unused));
        return '<div class="ah-gh"><button type="button" class="as-link ah-back" data-h-home="">' + e(t('All helpers')) + '</button><h3>' + e(t(g[1])) + '</h3><span class="ah-count">' + g[2].length + '</span></div>' +
        body +
        (g[0] === 'tc' ? '<p class="am-hint">' + e(t('Tucked away while you aren’t handling TerraCore. Nothing here was deleted.')) + '</p>' : ''); }
    }
    const pins = pinIds(), all = allHelpers(true);
    const pinned = pins.map(id => all.find(h => h.id === id)).filter(Boolean);
    const u0 = uses(), most = all.filter(h => !pins.includes(h.id) && (u0[h.id] || 0) >= 2).sort((a, b2) => u0[b2.id] - u0[a.id]).slice(0, 6);
    const gsum = g => g[2].reduce((n, h) => n + (u0[h[0]] || 0), 0);
    const cards = groups().slice().sort((a, b2) => gsum(b2) - gsum(a)).map(g => '<li><button type="button" class="ah-card" data-h-group="' + e(g[0]) + '"><span class="ah-ct"><b>' + e(t(g[1])) + '</b><em>' + g[2].length + '</em></span>' +
      '<small translate="no">' + e(g[2].slice(0, 4).map(h => t(h[1])).join(', ') + (g[2].length > 4 ? '…' : '')) + '</small></button></li>').join('');
    const tc = (X() ? X().GROUPS : []).find(y => y[0] === 'tc');
    return '<section class="as-grp"><h3>' + e(t('Pinned')) + '</h3>' + (pinned.length ? tiles(pinned) : '<p class="as-none">' + e(t('Tap the star on any helper to pin it here and under Atlas.')) + '</p>') + '</section>' +
      (most.length ? '<section class="as-grp"><h3>' + e(t('Most used')) + '</h3>' + tiles(most) + '</section>' : '') +
      '<section class="as-grp"><h3>' + e(t('Groups')) + '</h3><ul class="ah-cards">' + cards + '</ul></section>' +
      (tc ? '<p class="ah-tc"><span>' + e(tcShown() ? t('TerraCore helpers are showing.') : t('TerraCore ({}) is hidden.').replace('{}', tc[2].length)) + '</span>' +
        '<button type="button" class="as-link" data-h-tcshow="' + (tcShown() ? '0' : '1') + '">' + e(t(tcShown() ? 'Hide' : 'Show')) + '</button></p>' : '');
  }
  function launcher(){
    const n = allHelpers().length;
    return '<div class="ah-top"><div class="ah-find"><label class="sr-only" for="ahFind">' + e(t('Search helpers')) + '</label>' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></svg>' +
      '<input id="ahFind" type="search" maxlength="40" autocomplete="off" placeholder="' + e(t('Search {} helpers').replace('{}', n)) + '" value="' + e(H.q || '') + '"></div>' +
      b('data-h-tab="drafts"', 'Drafts') + b('data-h-tab="hset"', 'Helper settings') + '</div>' +
      '<div id="ahRes" class="ah-res">' + launchBody() + '</div>';
  }
  function helperHead(){
    const id = H.tab, gid = X() ? X().groupOf(id) : '';
    const isTile = !NOT_TILES.includes(id) && X() && X().GROUPS.some(g => g[2].some(h => h[0] === id));
    const back = isTile ? '<button type="button" class="as-link ah-back" data-h-home="' + e(gid) + '">' + e(t(groupLab(gid))) + '</button>' : '<button type="button" class="as-link ah-back" data-h-home="">' + e(t('All helpers')) + '</button>';
    const on = pinIds().includes(id);
    return '<div class="ah-gh">' + back + '<h3 translate="no">' + e(t(id === 'hset' ? 'Helper settings' : labOf(id))) + '</h3>' +
      (isTile ? '<button type="button" class="as-btn ah-pinb" data-h-pin="' + e(id) + '" aria-pressed="' + on + '">' + e(t(on ? 'Pinned' : 'Pin')) + '</button>' : '') + '</div>';
  }
  function onNav(ev){
    if (!live()) return;
    const el = ev.target.closest('button'); if (!el || !C.panel.contains(el)) return;
    const d = el.dataset;
    if (d.hTab != null) { H.mode = 'helper'; H.q = ''; return; }   // the normal tab click below opens it
    if (d.hGroup != null) { H.mode = 'group'; H.group = d.hGroup; H.q = ''; }
    else if (d.hHome != null) { if (X()) X().leave(); if (typeof micStop === 'function') micStop(); H.mode = d.hHome ? 'group' : 'home'; H.group = d.hHome || null; H.note = ''; H.q = ''; }
    else if (d.hTcshow != null) { lsSet(TC_KEY, d.hTcshow); }
    else if (d.hPin != null) {
      let p = pinIds();
      if (p.includes(d.hPin)) p = p.filter(x => x !== d.hPin);
      else { if (p.length >= PIN_MAX) { H.note = t('You can pin up to 8 helpers. Unpin one first.'); draw(); return; } p.push(d.hPin); }
      lsSet(PIN_KEY, JSON.stringify(p));
    }
    else return;
    ev.stopPropagation(); C.panel.scrollTop = 0; draw();
    if (d.hPin != null) { const again = C.panel.querySelector('[data-h-pin="' + d.hPin + '"]'); if (again) again.focus(); }
  }
  function onFind(ev){
    if (!live() || ev.target.id !== 'ahFind') return;
    H.q = ev.target.value.slice(0, 40);
    const r = C.panel.querySelector('#ahRes'); if (r) r.innerHTML = launchBody();
  }
  function onFindKey(ev){
    if (!live() || ev.target.id !== 'ahFind') return;
    if (ev.key === 'Escape' && H.q) { ev.preventDefault(); ev.target.value = ''; onFind(ev); }
    else if (ev.key === 'Enter') { ev.preventDefault(); const f = H.q && M.find(H.q)[0]; if (f) { M.open(f.id); draw(); } }
  }
  const live = () => C.ok() && C.S.view === 'helpers';
  const redraw = () => { if (live()) draw(); };

  async function loadDrafts(){
    try { const j = await call('/helpers/drafts?limit=60'); H.drafts = j.drafts || []; H.missing = !!j.missing; }
    catch (er) { H.drafts = H.drafts || []; H.loadErr = er.message; }
    redraw();
  }
  async function loadSettings(){
    try { H.settings = (await call('/helpers/settings')).settings || {}; } catch (er) { H.settings = {}; H.setErr = er.message; }
    redraw();
  }

  function draw(){
    if (H.drafts == null) { H.drafts = []; H.drafts.loading = true; loadDrafts(); }
    if (!H.settings) { H.settings = {}; loadSettings(); }
    let tabs;
    if (X() && H.mode !== 'helper') {
      const hadFocus = document.activeElement && document.activeElement.id === 'ahFind', pos = hadFocus ? document.activeElement.selectionStart : 0;
      const keep0 = C.panel.scrollTop;
      C.panel.innerHTML = (H.note ? '<p class="am-out" role="status">' + e(H.note) + '</p>' : '') + launcher();
      C.panel.scrollTop = keep0;
      if (hadFocus) { const f = C.panel.querySelector('#ahFind'); if (f) { f.focus(); try { f.setSelectionRange(pos, pos); } catch (_) {} } }
      return;
    }
    if (X()) tabs = helperHead();
    else tabs = '<div class="am-tabs" role="tablist">' + TABS.map(x => '<button type="button" role="tab" data-h-tab="' + x[0] + '" aria-selected="' + (H.tab === x[0]) + '">' + e(t(x[1])) + '</button>').join('') + '</div>';
    let body;
    try { body = (VIEWS[H.tab] || (X() && X().views[H.tab]) || VIEWS.deal)(); } catch (er) { body = failNote(String(er && er.message || er)); }
    const keep = C.panel.scrollTop;
    C.panel.innerHTML = tabs + '<div class="am-body">' + (H.missing ? '<p class="am-need">' + e(t('Drafts aren’t saved yet: the drafts table still needs your OK. Each helper still works; copy what you need.')) + '</p>' : '') +
      (H.note ? '<p class="am-out" role="status">' + e(H.note) + '</p>' : '') + body + '</div>';
    C.panel.scrollTop = keep;
  }

  // ---------- shared result and draft pieces ----------
  const copyBtn = key => b('data-h-copy="' + key + '"', 'Copy', 'as-link');
  function resultBox(id){
    const r = H.out[id];
    if (H.err[id]) return failNote(H.err[id]);
    if (!r) return '';
    const ex = EXTRA[id] || (X() && X().extra[id]);
    return '<div class="am-jobl">' + (ex ? ex(r) : '<div class="am-reph"><b translate="no">' + e(r.title || '') + '</b>' + copyBtn('out:' + id) + '</div>' + pre(r.body || '')) +
      (r.id ? '<small class="am-hint">' + e(t('Saved in Drafts.')) + '</small>' : '') + '</div>';
  }
  function recent(helper, n){
    const list = (H.drafts || []).filter(d => d.helper === helper).slice(0, n || 4);
    if (!list.length) return '';
    return '<section class="as-grp"><h3>' + e(t('Recent drafts')) + '</h3><ul class="am-list">' + list.map(draftRow).join('') + '</ul></section>';
  }
  function draftRow(d){
    const open = H.open === d.id, data = d.data || {};
    let extra = '';
    if (open) {
      if (d.helper === 'deal' && safeUrl(data.link, 'amrabdelgawad.site')) extra += '<p class="am-code"><a href="' + e(safeUrl(data.link, 'amrabdelgawad.site')) + '" target="_blank" rel="noopener">' + e(t(data.type === 'land' ? 'Open in the Land calculator' : 'Open in the House calculator')) + '</a></p>';
      if (d.helper === 'upwork' && data.partial) extra += '<p class="am-need">' + e(t('Upwork didn’t open the full post, so this is from its search summary. Read the job before you send it.')) + '</p>';
      if (d.helper === 'upwork' && safeUrl(data.job_url, 'www.upwork.com')) extra += '<p class="am-code"><a href="' + e(safeUrl(data.job_url, 'www.upwork.com')) + '" target="_blank" rel="noopener noreferrer">' + e(t('Open the job on Upwork')) + '</a>' + (data.rate ? ' · ' + e(t('Suggested rate')) + ' $' + e(data.rate) + '/hr' : '') + '</p>';
    }
    return '<li><div class="am-reph"><b translate="no">' + e(d.title) + '</b><span>' + e(t(LAB[d.helper] || (X() && X().LAB[d.helper]) || d.helper)) + ' · ' + e(when(d.created_at)) + (d.status === 'used' ? ' · ' + e(t('used')) : '') + (d.source === 'schedule' ? ' · ' + e(t('scheduled')) : '') + '</span></div>' +
      (open ? pre(d.body) + extra : '') +
      '<div class="as-itm">' + b('data-h-open="' + d.id + '"', open ? 'Hide' : 'Show', 'as-link') + copyBtn('draft:' + d.id) +
      (d.helper === 'webinar' && data.xml ? b('data-h-word="' + d.id + '"', 'Download Word', 'as-link') : '') +
      (d.helper === 'lesson' && data.lesson ? b('data-h-json="' + d.id + '"', 'Download .json', 'as-link') + b('data-h-narrate="' + d.id + '"', 'Send to Voice Studio', 'as-link') : '') +
      (X() ? X().draftExtra(d) : '') + (d.status !== 'used' ? b('data-h-mark="used:' + d.id + '"', 'Mark used', 'as-link') : '') + b('data-h-mark="dismissed:' + d.id + '"', 'Dismiss', 'as-link') + '</div>' +
      (H.confirm && H.confirm.draft === d.id ? confirmBox() : '') + '</li>';
  }
  function confirmBox(){
    const c = H.confirm;
    return '<div class="am-danger ah-confirm"><p class="am-hint"><b>' + e(t(c.head)) + '</b></p>' + (c.lines || []).map(l => '<p class="am-hint" translate="no">' + e(l) + '</p>').join('') +
      (c.err ? failNote(c.err) : '') + '<div class="as-itm">' + b('data-h-confirm="1"' + (c.busy ? ' disabled' : ''), c.busy ? 'Working on it…' : 'Confirm', 'as-go') + b('data-h-cancel="1"', 'Cancel', 'as-btn') + '</div></div>';
  }

  // ---------- the nine helpers ----------
  const VIEWS = {
    terracore:() => hint('Paste your rough notes. Atlas writes your TerraCore Slack update in your usual format (Hello team, the three sections, Thank you!). It reads your last report drafts, and Slack once a Slack token is added in Tools. You post it yourself.') +
      '<form class="as-add as-iform" data-h-form="terracore">' + field('Which update', '<select class="as-sel" name="kind"><option value="morning">' + e(t('Morning plan')) + '</option><option value="midday" selected>' + e(t('Midday update')) + '</option><option value="eod">' + e(t('End of day update')) + '</option></select>') +
      field('Your notes', area('notes', 6, 'Called 40 Williston leads, 2 hot. Huddle with Amina on GHL. Onboarded Awab…')) + go('Write the update', 'terracore') + '</form>' + resultBox('terracore') + recent('terracore'),
    deal:() => hint('Paste a lead: where it is, size, asking price and any sold comps. Atlas pulls out only the numbers in your notes, does the comp math, and gives you a link that opens your calculator filled in. Press Save to CRM there.') +
      '<form class="as-add as-iform" data-h-form="deal">' + field('Type', '<select class="as-sel" name="type"><option value="">' + e(t('Let Atlas tell')) + '</option><option value="land">' + e(t('Land')) + '</option><option value="house">' + e(t('House')) + '</option></select>') +
      field('The lead', area('text', 6, 'Linda Moore, 5 acres in Polk County TX, wants 40k, inherited, wants out in 60 days. Comps: 4 ac sold 30k 3 months ago, 6 ac 45k…', 8000, true).replace('<textarea ', '<textarea id="h-deal-text" ')) +
      (SR ? '<div class="as-itm">' + b('data-h-mic="h-deal-text"' + (MIC.on === 'h-deal-text' ? ' aria-pressed="true"' : ''), MIC.on === 'h-deal-text' ? 'Stop listening' : 'Speak', 'as-link') + '</div>' : '') +
      go('Run the numbers', 'deal') + '</form>' + resultBox('deal') + recent('deal'),
    call:() => hint('Upload a call recording (up to 25 MB) or paste the transcript. Atlas scores it against your Acquisitions Playbook, quotes only what was really said, and gives you three fixes and a drill.') +
      '<form class="as-add as-iform" data-h-form="call">' + field('Recording (optional)', '<input type="file" name="file" accept="audio/*,video/mp4,video/webm,.m4a,.mp3,.wav,.ogg,.webm,.mp4">') +
      field('Or paste the transcript', area('transcript', 6, 'You: Hi, is this Linda? … Linda: Yes, who is this?', 60000)) + field('Name for this call (optional)', '<input class="am-in" name="name" maxlength="60">') + go('Review the call', 'call') + '</form>' + resultBox('call') + recent('call'),
    money:() => hint('Your week from the Cash page: money in and out for the last 7 days, compared with the week before, and subscriptions renewing in the next 7 days. It also runs by itself on Sundays (see Settings).') +
      '<form class="as-add as-iform" data-h-form="money">' + go('Check my week now', 'money') + '</form>' + resultBox('money') + recent('money', 3),
    upwork:() => hint('Paste job posts (put a line with --- between jobs) or job links, or let Atlas look for new acquisitions and cold calling jobs. Each gets a short proposal draft with no links. Nothing is sent; you apply yourself. It also looks every morning (see Settings).') +
      '<form class="as-add as-iform" data-h-form="upwork">' + field('Job posts (optional)', area('jobs', 6, 'Paste one or more job posts here', 30000)) + field('Job links (optional)', area('urls', 2, 'https://www.upwork.com/jobs/…', 2000)) + go('Draft proposals', 'upwork') + '</form>' + resultBox('upwork') + recent('upwork', 6),
    lesson:() => hint('Paste your notes for a lesson. Atlas writes a full lesson in your course format (flip cards, steps, a call scenario, drills and a quiz) using made-up sellers only. Nothing is published; download it or send it to Voice Studio.') +
      '<form class="as-add as-iform" data-h-form="lesson">' + field('Lesson title (optional)', '<input class="am-in" name="title" maxlength="120">') + field('Your notes', area('notes', 8, 'The 4 pillars of motivation: why selling, timeline, condition, price…', 15000, true)) + go('Build the lesson', 'lesson') + '</form>' + resultBox('lesson') + recent('lesson'),
    webinar:() => hint('Paste the Zoom attendee list with a time line above each snapshot (like “8:05 PM, Participants (112)”). Atlas counts Zoom numbers, bots, duplicates and staff, and real humans, lists the names and flags who to follow up with. Download it as a Word file.') +
      '<form class="as-add as-iform" data-h-form="webinar">' + field('Report title', '<input class="am-in" name="title" maxlength="120" placeholder="' + e(t('Webinar report')) + '">') + field('Zoom list', area('list', 10, '8:05 PM, Participants (112)\nJohn Smith\nOtter.ai\n…', 200000, true)) + go('Make the report', 'webinar') + '</form>' + resultBox('webinar') + recent('webinar', 3),
    script:() => hint('Name a niche. Atlas writes a word-for-word cold call script: opener, questions, qualifying, objection answers, next step and voicemail.') +
      '<form class="as-add as-iform" data-h-form="script">' + field('Niche', '<input class="am-in" name="niche" maxlength="200" required placeholder="' + e(t('Vacant land owners in Texas')) + '">') +
      field('Goal of the call (optional)', '<input class="am-in" name="goal" maxlength="200" placeholder="' + e(t('Book a call with the acquisitions manager')) + '">') + field('Caller name (optional)', '<input class="am-in" name="caller" maxlength="40" placeholder="Kyle">') + go('Write the script', 'script') + '</form>' + resultBox('script') + recent('script'),
    voice:() => {
      const lessons = (H.drafts || []).filter(d => d.helper === 'lesson');
      return hint('Send a finished lesson, or any text, to the Voice Studio queue for narration. Nothing is queued until you press Confirm.') +
        '<section class="as-grp"><h3>' + e(t('Lessons')) + '</h3><ul class="am-list">' + (lessons.length ? lessons.map(draftRow).join('') : '<li class="as-none">' + e(t('Build a lesson first, or paste text below.')) + '</li>') + '</ul></section>' +
        '<form class="as-add as-iform" data-h-form="voice">' + field('Title', '<input class="am-in" name="title" maxlength="200" required>') + field('Text to narrate', area('text', 6, 'Paste the text', 60000, true)) + go('Send to Voice Studio', 'voice') + '</form>' +
        (H.confirm && H.confirm.kind === 'voice' && !H.confirm.draft ? confirmBox() : '') + resultBox('voice');
    },
    drafts:() => {
      if (H.drafts && H.drafts.loading) return '<p class="as-none">' + e(t('Loading…')) + '</p>';
      const list = H.drafts || [];
      return hint('Everything the helpers made, newest first. Dismiss hides a draft.') + (H.loadErr ? failNote(H.loadErr) : '') +
        '<ul class="am-list">' + (list.length ? list.map(draftRow).join('') : '<li class="as-none">' + e(t('No drafts yet.')) + '</li>') + '</ul>';
    },
    hset:() => {
      const s = H.settings || {};
      const chk = (n, on, label) => '<label class="am-chk"><input type="checkbox" name="' + n + '"' + (on ? ' checked' : '') + '> ' + e(t(label)) + '</label>';
      return hint('How the helpers work for you. Times are Cairo time.') + (H.setErr ? failNote(H.setErr) : '') +
        '<form class="as-add as-iform" data-h-form="hset">' + chk('scout_on', s.scout_on !== false, 'Look for new Upwork jobs every morning') +
        field('Upwork scout time', '<input class="am-in" type="time" name="scout_time" value="' + e(s.scout_time || '13:00') + '">') +
        chk('money_on', s.money_on !== false, 'Money check every Sunday evening') +
        field('Staff names for webinar reports (one per line)', '<textarea name="staff" rows="4" maxlength="2000">' + e((s.staff || []).join('\n')) + '</textarea>') +
        field('About you, for Upwork proposals', '<textarea name="about" rows="5" maxlength="2000">' + e(s.about || '') + '</textarea>') +
        field('Rate for cold calling jobs (USD/hr)', '<input class="am-in" type="number" name="rate_cold" min="0" max="499" step="0.5" value="' + e(s.rate_cold == null ? '' : s.rate_cold) + '">') +
        field('Rate for acquisitions jobs (USD/hr)', '<input class="am-in" type="number" name="rate_acq" min="0" max="499" step="0.5" value="' + e(s.rate_acq == null ? '' : s.rate_acq) + '">') +
        (X() ? X().settingsHtml(s) : '') + go('Save settings', 'hset') + '</form>';
    },
  };

  // per helper result pieces
  const EXTRA = {
    terracore:r => '<div class="am-reph"><b translate="no">' + e(r.title) + '</b>' + copyBtn('out:terracore') + '</div>' + pre(r.body) +
      (r.from_slack && r.from_slack.length ? '<p class="am-hint">' + e(t('From Slack:')) + '</p><ul class="am-steps">' + r.from_slack.map(x => '<li translate="no">' + e(x) + '</li>').join('') + '</ul>' : '') +
      (r.note ? '<p class="am-hint">' + e(t(r.note)) + '</p>' : ''),
    deal:r => {
      const link = safeUrl(r.link, 'amrabdelgawad.site'), rem = H.confirm && H.confirm.kind === 'reminder' ? confirmBox() : '';
      const name = (r.fields && (r.fields.name || r.fields.loc)) || t('the seller');
      return '<div class="am-reph"><b translate="no">' + e(r.title) + '</b>' + copyBtn('out:deal') + '</div>' + pre(r.body) +
        (link ? '<p class="am-code"><a href="' + e(link) + '" target="_blank" rel="noopener">' + e(t(r.type === 'land' ? 'Open in the Land calculator' : 'Open in the House calculator')) + '</a></p>' : '') +
        '<form class="as-add as-iform" data-h-form="followup"><b class="am-hint">' + e(t('Follow-up reminder')) + '</b>' +
        field('Remind me to', '<input class="am-in" name="text" maxlength="300" value="' + e(t('Follow up with') + ' ' + name) + '">') +
        field('When (Cairo time)', '<input class="am-in" type="datetime-local" name="when" value="' + e(tomorrowAt(10)) + '">') +
        '<div class="as-addrow"><button type="submit" class="as-btn">' + e(t('Add reminder')) + '</button></div></form>' + rem;
    },
    call:r => '<div class="am-reph"><b translate="no">' + e(r.title) + '</b><span>' + e(t('Score')) + ' ' + e(r.score) + '/100</span></div>' +
      '<div class="am-tw"><table class="am-tb"><thead><tr><th>' + e(t('Part')) + '</th><th>' + e(t('Score')) + '</th></tr></thead><tbody>' +
      (r.parts || []).map(p => '<tr><th>' + e(t(p.name)) + '</th><td>' + e(p.score) + '/5</td></tr>').join('') + '</tbody></table></div>' +
      '<div class="as-itm">' + copyBtn('out:call') + '</div>' + pre(r.body) + (r.playbook ? '' : '<p class="am-hint">' + e(t('Your playbook wasn’t found in Knowledge, so this used the general rubric.')) + '</p>'),
    upwork:r => {
      const list = r.drafts || [];
      return (r.note ? '<p class="am-hint">' + e(t(r.note)) + '</p>' : '') + (list.length ? '' : '<p class="am-hint">' + e(t('No new matching jobs this time.')) + '</p>') +
        list.map((d, i) => { const u = safeUrl(d.job_url, 'www.upwork.com'); return '<div class="am-card"><div class="am-reph"><b translate="no">' + e(d.title) + '</b>' + copyBtn('up:' + i) + '</div>' +
          '<small class="am-hint">' + e(d.words) + ' ' + e(t('words')) + (d.rate ? ' · ' + e(t('Suggested rate')) + ' $' + e(d.rate) + '/hr' : '') + (d.flagged && d.flagged.length ? ' · ' + e(t('Check these words:')) + ' ' + e(d.flagged.join(', ')) : '') + '</small>' +
          (d.partial ? '<p class="am-need">' + e(t('Upwork didn’t open the full post, so this is from its search summary. Read the job before you send it.')) + '</p>' : '') + pre(d.body) + (u ? '<p class="am-code"><a href="' + e(u) + '" target="_blank" rel="noopener noreferrer">' + e(t('Open the job on Upwork')) + '</a></p>' : '') + '</div>'; }).join('');
    },
    lesson:r => {
      const L = r.lesson || {};
      return '<div class="am-reph"><b translate="no">' + e(r.title) + '</b><span>' + e(r.words) + ' ' + e(t('words to narrate')) + '</span></div>' +
        (r.issues && r.issues.length ? '<p class="am-need">' + e(t('Check before using:')) + '</p><ul class="am-steps">' + r.issues.map(x => '<li>' + e(t(x)) + '</li>').join('') + '</ul>' : '<p class="am-hint">' + e(t('Format check passed.')) + '</p>') +
        '<div class="as-itm">' + b('data-h-ljson="1"', 'Download .json', 'as-link') + copyBtn('lesson:json') + (r.id ? b('data-h-narrate="' + r.id + '"', 'Send to Voice Studio', 'as-link') : '') + '</div>' +
        (H.confirm && H.confirm.draft && H.confirm.draft === r.id && !(H.drafts || []).some(d => d.id === r.id) ? confirmBox() : '') + pre(L.bodyMarkdown || '');
    },
    webinar:r => {
      const rep = r.report || { snapshots:[] };
      return '<div class="am-reph"><b translate="no">' + e(r.title) + '</b>' + b('data-h-wordout="1"', 'Download Word', 'as-btn') + '</div>' +
        '<div class="am-tw"><table class="am-tb"><thead><tr><th>' + e(t('Time')) + '</th><th>' + e(t('Zoom Numbers')) + '</th><th>' + e(t('Bots')) + '</th><th>' + e(t('Duplicates and Staff')) + '</th><th>' + e(t('Real Humans')) + '</th></tr></thead><tbody>' +
        rep.snapshots.map(s => '<tr><th translate="no">' + e(s.time) + '</th><td>' + e(s.zoom) + '</td><td>' + e(s.bots) + '</td><td>' + e(s.dup_staff) + '</td><td>' + e(s.real) + '</td></tr>').join('') + '</tbody></table></div>' +
        '<p class="am-hint">' + e(t('Attendees')) + ': ' + e((rep.people || []).length) + ' · ' + e(t('Follow-up flags')) + ': ' + e((rep.flags || []).length) + '</p>';
    },
    voice:r => '<p class="am-out">' + e(t('Queued in Voice Studio. Open Voice Studio to follow it.')) + '</p>',
  };

  // tomorrow at h:00 Cairo, in the value format of a datetime-local input
  function tomorrowAt(h){
    const p = new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo', year:'numeric', month:'2-digit', day:'2-digit' }).formatToParts(new Date(Date.now() + 864e5));
    const g = k => p.find(x => x.type === k).value;
    return g('year') + '-' + g('month') + '-' + g('day') + 'T' + String(h).padStart(2, '0') + ':00';
  }
  // a datetime-local value read as Cairo time, to an ISO instant
  function cairoToIso(v){
    const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)$/.exec(v || ''); if (!m) return null;
    const guess = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
    const p = new Intl.DateTimeFormat('en-US', { timeZone:'Africa/Cairo', hourCycle:'h23', year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit' }).formatToParts(new Date(guess));
    const g = k => +p.find(x => x.type === k).value;
    const off = Date.UTC(g('year'), g('month') - 1, g('day'), g('hour'), g('minute')) - guess;
    return new Date(guess - off).toISOString();
  }

  // ---------- actions ----------
  async function run(id, input){
    H.busy[id] = true; H.err[id] = ''; H.out[id] = null; H.confirm = null; H.note = ''; redraw();
    try { H.out[id] = await call('/helper', { id, input }); loadDrafts(); }
    catch (er) { H.err[id] = er.message; }
    H.busy[id] = false; redraw();
  }
  async function onSubmit(ev){
    if (!live()) return;
    const f = ev.target, id = f.dataset.hForm; if (!id) return;
    ev.preventDefault();
    const fd = new FormData(f), val = n => String(fd.get(n) || '').trim();
    if (id === 'terracore') return run(id, { kind:val('kind'), notes:val('notes') });
    if (id === 'deal') return run(id, { type:val('type') || undefined, text:val('text') });
    if (id === 'money') return run(id, {});
    if (id === 'upwork') return run(id, { jobs:val('jobs'), urls:val('urls') });
    if (id === 'lesson') return run(id, { title:val('title'), notes:val('notes') });
    if (id === 'webinar') return run(id, { title:val('title'), list:String(fd.get('list') || '') });
    if (id === 'script') return run(id, { niche:val('niche'), goal:val('goal') || undefined, caller:val('caller') || undefined });
    if (id === 'call') {
      const file = fd.get('file'), name = val('name');
      let transcript = val('transcript'), by = 'pasted';
      H.busy.call = true; H.err.call = ''; H.out.call = null; redraw();
      try {
        if (file && file.size) {
          if (file.size > 25e6) throw new Error(t('Recordings can be 25 MB at most. Paste the transcript instead, or send a shorter or smaller file.'));
          H.note = t('Writing down the call…'); redraw();
          const tr = await call('/helpers/transcribe', file, true, { 'Content-Type':'application/octet-stream', 'x-file-name':encodeURIComponent(file.name || 'call.mp3'), 'x-file-type':file.type || 'audio/mpeg' });
          transcript = tr.text || ''; by = tr.by || 'recording';
        }
        H.note = '';
        H.busy.call = false;
        return run('call', { transcript, name, by });
      } catch (er) { H.busy.call = false; H.note = ''; H.err.call = er.message; redraw(); return; }
    }
    if (id === 'followup') {
      const text = val('text'), at = cairoToIso(val('when'));
      if (!text || !at) { H.note = t('Write the reminder and pick a time first.'); redraw(); return; }
      H.confirm = { kind:'reminder', head:'Add this reminder?', lines:[text, C.fmtDay(at) + ' ' + C.fmtTime(new Date(at), 'Africa/Cairo')], text, at, from:val('from') || 'deal helper' };
      redraw(); return;
    }
    if (id === 'voice') {
      const title = val('title'), text = val('text');
      if (!title || text.length < 20) { H.note = t('Add a title and the text first.'); redraw(); return; }
      H.confirm = { kind:'voice', head:'Send this to Voice Studio?', lines:[title, text.length.toLocaleString('en-US') + ' ' + t('characters')], title, text };
      redraw(); return;
    }
    if (id === 'hset') {
      H.busy.hset = true; H.setErr = ''; redraw();
      try {
        const body = { scout_on:!!fd.get('scout_on'), money_on:!!fd.get('money_on'), scout_time:val('scout_time'), staff:val('staff').split(/[\n,]+/).map(s => s.trim()).filter(Boolean), about:val('about') };
        if (val('rate_cold') !== '') body.rate_cold = +val('rate_cold');
        if (val('rate_acq') !== '') body.rate_acq = +val('rate_acq');
        if (X()) X().settingsBody(fd, val, body);
        H.settings = (await call('/helpers/settings', body)).settings || H.settings; H.note = t('Settings saved.');
      } catch (er) { H.setErr = er.message; }
      H.busy.hset = false; redraw();
      return;
    }
    if (X()) await X().submit(id, fd, val);
  }
  async function confirmNow(){
    const c = H.confirm; if (!c || c.busy) return;
    c.busy = true; c.err = ''; redraw();
    try {
      if (c.kind === 'reminder') {
        const r = await C.safe(C.db().from('assistant_reminders').insert({ text:c.text, due_at:c.at }).select('id').single());
        if (r.error) throw new Error(t('Couldn’t save it. Nothing was changed. Try again in a minute.'));
        await C.safe(C.db().from('assistant_actions').insert({ kind:'reminder', payload:{ text:c.text, when:c.at, from:c.from || 'deal helper' }, status:'done', result:{ id:r.data && r.data.id } }));
        H.note = t('Reminder added. The portal bell rings at that time.');
        if (C.reloadRems) C.reloadRems();
        if (X()) X().afterReminder();
      } else if (c.kind === 'voice') {
        const input = c.draft ? { draft_id:c.draft, confirmed:true } : { title:c.title, text:c.text, confirmed:true };
        H.out.voice = await call('/helper', { id:'voice', input });
        H.note = t('Queued in Voice Studio. Open Voice Studio to follow it.');
        loadDrafts();
      } else if (X()) await X().confirm(c);
      H.confirm = null;
    } catch (er) { if (H.confirm) { H.confirm.busy = false; H.confirm.err = er.message; } }
    redraw();
  }
  function textFor(key){
    const [k, v] = key.split(/:(.+)/);
    if (k === 'out') { const r = H.out[v]; return r && r.body || ''; }
    if (k === 'up') { const r = H.out.upwork; return r && r.drafts && r.drafts[+v] ? r.drafts[+v].body : ''; }
    if (k === 'draft') { const d = (H.drafts || []).find(x => x.id === v); return d ? d.body : ''; }
    if (k === 'lesson') { const r = H.out.lesson; return r && r.lesson ? JSON.stringify(r.lesson, null, 2) : ''; }
    return X() ? X().textFor(key) : '';
  }
  function save(blob, name){
    const a = document.createElement('a'), url = URL.createObjectURL(blob);
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
  const fileName = s => String(s || 'atlas').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'atlas';
  async function wordFile(title, xml){
    if (!window.DocxFill) throw new Error(t('Couldn’t make the Word file. Try again.'));
    const doc = window.DocxFill.fromText('');
    const ent = doc.entries.find(x => x.name === 'word/document.xml');
    ent.data = new TextEncoder().encode(String(xml).replace(/\{/g, '{​'));
    save(await window.DocxFill.fill(doc, () => null), fileName(title) + '.docx');
  }
  const jsonFile = (title, obj) => save(new Blob([JSON.stringify(obj, null, 2)], { type:'application/json' }), fileName(title) + '.json');

  async function onClick(ev){
    if (!live()) return;
    const el = ev.target.closest('button'); if (!el) return;
    const d = el.dataset;
    const keys = Object.keys(d).filter(k => /^h[A-Zx]/.test(k)); if (!keys.length) return;
    const k = keys[0], v = d[k];
    try {
      if (/^hx/.test(k)) { if (X()) await X().click(k, v, el); }
      else if (k === 'hMic') micToggle(v, el);
      else if (k === 'hTab') { micStop(); if (X()) X().leave(); H.tab = v; H.note = ''; H.confirm = null; C.panel.scrollTop = 0; draw(); }
      else if (k === 'hOpen') { H.open = H.open === v ? null : v; draw(); const x = (H.drafts || []).find(y => y.id === v); if (x && x.status === 'new' && H.open) { x.status = 'seen'; call('/helpers/draft', { id:v, status:'seen' }).catch(() => {}); } }
      else if (k === 'hCopy') {
        const txt = textFor(v); if (!txt) return;
        await navigator.clipboard.writeText(txt); H.note = t('Copied.'); draw();
      }
      else if (k === 'hMark') {
        const [status, id] = v.split(':');
        await call('/helpers/draft', { id, status });
        if (status === 'dismissed') H.drafts = (H.drafts || []).filter(x => x.id !== id); else { const x = (H.drafts || []).find(y => y.id === id); if (x) x.status = status; }
        draw();
      }
      else if (k === 'hWord') { const x = (H.drafts || []).find(y => y.id === v); if (x) await wordFile(x.title, x.data.xml); }
      else if (k === 'hWordout') { const r = H.out.webinar; if (r && r.xml) await wordFile(r.title, r.xml); }
      else if (k === 'hJson') { const x = (H.drafts || []).find(y => y.id === v); if (x) jsonFile(x.title.replace(/^Lesson:\s*/, ''), x.data.lesson); }
      else if (k === 'hLjson') { const r = H.out.lesson; if (r && r.lesson) jsonFile(r.lesson.title, r.lesson); }
      else if (k === 'hNarrate') {
        const x = (H.drafts || []).find(y => y.id === v) || (H.out.lesson && H.out.lesson.id === v ? { title:H.out.lesson.title } : null);
        H.confirm = { kind:'voice', draft:v, head:'Send this lesson to Voice Studio?', lines:[(x && x.title || '').replace(/^Lesson:\s*/, '')] }; draw();
      }
      else if (k === 'hConfirm') await confirmNow();
      else if (k === 'hCancel') { H.confirm = null; draw(); }
    } catch (er) { H.note = String(er && er.message || er); redraw(); }
  }
})();
