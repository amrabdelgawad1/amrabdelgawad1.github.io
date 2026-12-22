// Atlas, checklist round 3, page side (Dec 22 2026, open Atlas items in the "Website, Portal and Atlas feature checklist").
// Home cards: Alexandria weather, the next prayer time and the dollar rate (191), and a quote from his own lessons (192).
// Views from Ctrl K: "My saved lists" (idea inbox, reading list, design idea board, print failure log, evening wraps, mood
// check-ins, winning proposals, each item removable) and "Tool switches" (turn any single tool off or back on, 208).
// Ctrl K also gets starters for the round 3 quick saves and modes. Loaded after assistant-smart14.js and before assistant.js.
(function () {
  'use strict';
  const X = window.AtlasX; if (!X) return;
  const T = (C, s) => C.esc(C.tr(s));
  async function call(C, path, method, body){
    const tk = await C.token();
    let r; try { r = await fetch(C.API + path, { method:method || 'GET', headers:Object.assign({ Authorization:'Bearer ' + tk }, body ? { 'Content-Type':'application/json' } : {}), body:body ? JSON.stringify(body) : undefined }); } catch (_) { throw new Error(C.tr('Atlas couldn’t be reached. Check your internet, then try again.')); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.message || (j.error ? C.tr(String(j.error)) : C.tr('That didn’t work. Try again in a minute.')));
    return j;
  }
  (function(){
    const L = window.AppLang; if (!L || !L.AR) return;
    Object.assign(L.AR, Object.assign({ 'Today in Alexandria':'النهارده في إسكندرية', 'From your lessons':'من دروسك', 'My saved lists':'قوائمي المحفوظة', 'Tool switches':'مفاتيح الأدوات',
      'Idea inbox':'صندوق الأفكار', 'Reading list':'قائمة القراءة', 'Design ideas':'أفكار التصميم', 'Print failures':'أعطال الطباعة', 'Evening wraps':'ملخصات آخر اليوم', 'Mood':'المزاج', 'Winning proposals':'العروض الناجحة',
      'Remove':'امسح', 'Next prayer':'الصلاة الجاية', 'On':'شغال', 'Off':'مقفول' }, L.AR));
  })();

  // ---------------------------------------------------------------- home cards
  const WG = { d:undefined, busy:false }, QT = { d:undefined, busy:false };
  function wCard(C){
    const d = WG.d, bits = [];
    if (d && d.weather) bits.push(C.esc(d.weather));
    if (d && d.next) bits.push(T(C, 'Next prayer') + ': ' + C.esc(C.tr(d.next.name)) + ' ' + C.esc(d.next.at));
    if (d && d.usd_egp) bits.push('$1 = ' + C.esc(String(d.usd_egp)) + ' EGP');
    return '<button type="button" class="ax-hc" data-axhome="w15"><span class="ax-hh">' + T(C, 'Today in Alexandria') + '</span><span class="ax-hb" dir="auto">' + (bits.length ? bits.join(' · ') : T(C, WG.busy ? 'Loading…' : 'Weather and prayer times will show here.')) + '</span></button>';
  }
  X.addHome({ id:'w15', order:4, html:C => {
    if (WG.d === undefined && !WG.busy) { WG.busy = true; call(C, '/widgets').then(j => { WG.d = j; }).catch(() => { WG.d = null; }).finally(() => { WG.busy = false; const h = C.el && C.el.querySelector('[data-axhome="w15"]'); if (h) h.outerHTML = wCard(C); }); }
    return wCard(C);
  }, click:C => { C.setView('talk'); if (C.ask) { C.ask.value = C.tr('Prayer times for today in Alexandria and the weather this week'); C.ask.focus(); if (C.grow) C.grow(); } } });
  function qCard(C){
    const d = QT.d;
    return '<button type="button" class="ax-hc" data-axhome="q15"><span class="ax-hh">' + T(C, 'From your lessons') + '</span><span class="ax-hb" dir="auto">' + (d && d.quote ? '“' + C.esc(d.quote) + '”' + (d.from ? ' · ' + C.esc(d.from) : '') : T(C, QT.busy ? 'Loading…' : 'A line from your own lessons shows here once your courses are in the Knowledge tab.')) + '</span></button>';
  }
  X.addHome({ id:'q15', order:9, html:C => {
    if (QT.d === undefined && !QT.busy) { QT.busy = true; call(C, '/quote').then(j => { QT.d = j; }).catch(() => { QT.d = null; }).finally(() => { QT.busy = false; const h = C.el && C.el.querySelector('[data-axhome="q15"]'); if (h) h.outerHTML = qCard(C); }); }
    return qCard(C);
  }, click:C => { const d = QT.d; if (!d || !d.quote) return; C.setView('talk'); if (C.ask) { C.ask.value = C.tr('Explain this line from my lesson with one example from a seller call:') + ' "' + d.quote + '"'; C.ask.focus(); if (C.grow) C.grow(); } } });

  // ---------------------------------------------------------------- my saved lists
  const KINDS = [['idea', 'Idea inbox', 'idea:'], ['book', 'Reading list', 'finished book:'], ['design', 'Design ideas', 'design idea:'], ['fail', 'Print failures', 'print fail:'], ['wrap', 'Evening wraps', 'wrap:'], ['mood', 'Mood', 'mood:'], ['prop', 'Winning proposals', 'winning proposal:']];
  const SV = { kind:'idea', items:null, err:'' };
  function load(C){ SV.items = null; SV.err = ''; SV.loading = true; const kind = SV.kind; call(C, '/saves?kind=' + kind).then(j => { if (kind === SV.kind) SV.items = j.items || []; }).catch(e => { SV.err = e.message; SV.items = []; }).finally(() => { SV.loading = false; if (C.S.view === 'x-saves') drawSaves(C.panel, C); }); }
  function drawSaves(panel, C){
    if (SV.items === null && !SV.loading) load(C);
    const k = KINDS.find(x => x[0] === SV.kind), items = SV.items || [];
    panel.innerHTML = '<section class="as-grp"><h3>' + T(C, 'My saved lists') + '</h3>' +
      '<div class="sm13-acts">' + KINDS.map(x => '<button type="button" class="sm13-b' + (x[0] === SV.kind ? ' is-on' : '') + '" data-sm15k="' + x[0] + '">' + T(C, x[1]) + '</button>').join('') + '</div>' +
      '<p class="as-none">' + T(C, 'Add to this list by typing in Atlas or Telegram:') + ' <b translate="no">' + C.esc(k[2]) + '</b> …</p>' +
      (SV.err ? '<p class="as-err">' + C.esc(SV.err) + '</p>' : '') +
      (SV.items === null ? '<p class="as-none">' + T(C, 'Loading…') + '</p>' : !items.length ? '<p class="as-none">' + T(C, 'Nothing here yet.') + '</p>' :
        '<ul class="sm13-card" style="list-style:none;padding:.4rem .6rem">' + items.map((e, i) => ({ e, i })).reverse().map(({ e, i }) => '<li style="margin:.35rem 0" dir="auto"><small>' + C.esc(e.day || '') + (e.part ? ' · ' + C.esc(C.tr(e.part)) : '') + (e.score != null ? ' · ' + e.score + '/10' : '') + '</small><br>' +
          (e.title ? '<b>' + C.esc(e.title) + '</b>' + (e.notes ? ': ' + C.esc(e.notes) : '') : C.esc(String(e.text || '').slice(0, 600))) + ' <button type="button" class="sm13-b" data-sm15rm="' + i + '">' + T(C, 'Remove') + '</button></li>').join('') + '</ul>') + '</section>';
  }
  X.addView('x-saves', { title:'My saved lists', draw:drawSaves });

  // ---------------------------------------------------------------- tool switches
  const TS = { list:null, err:'', busy:'' };
  function drawSwitches(panel, C){
    if (TS.list === null && !TS.loading) { TS.loading = true; call(C, '/tool-switches').then(j => { TS.list = j.tools || []; }).catch(e => { TS.err = e.message; TS.list = []; }).finally(() => { TS.loading = false; if (C.S.view === 'x-switches') drawSwitches(C.panel, C); }); }
    panel.innerHTML = '<section class="as-grp"><h3>' + T(C, 'Tool switches') + '</h3><p class="as-none">' + T(C, 'Turn off any tool you don’t want Atlas to use. It stays off in chats, Telegram, agents and scheduled work until you turn it back on.') + '</p>' +
      (TS.err ? '<p class="as-err">' + C.esc(TS.err) + '</p>' : '') +
      (TS.list === null ? '<p class="as-none">' + T(C, 'Loading…') + '</p>' : '<table class="sm13-tbl"><tbody>' + TS.list.map(t => '<tr><td translate="no">' + C.esc(t.name) + (t.ready ? '' : ' <small>(' + T(C, 'not connected') + ')</small>') + '</td><td><small>' + C.esc(t.desc) + '</small></td><td><button type="button" class="sm13-b' + (t.on ? ' is-on' : '') + '" data-sm15t="' + C.esc(t.name) + '"' + (TS.busy === t.name ? ' disabled' : '') + '>' + T(C, t.on ? 'On' : 'Off') + '</button></td></tr>').join('') + '</tbody></table>') + '</section>';
  }
  X.addView('x-switches', { title:'Tool switches', draw:drawSwitches });

  document.addEventListener('click', e => {
    const C = X.ctx && X.ctx(); if (!C) return;
    const k = e.target.closest('[data-sm15k]'); if (k) { SV.kind = k.dataset.sm15k; SV.items = null; SV.loading = false; drawSaves(C.panel, C); return; }
    const rm = e.target.closest('[data-sm15rm]');
    if (rm) { rm.disabled = true; call(C, '/saves?kind=' + SV.kind, 'POST', { remove:+rm.dataset.sm15rm }).then(() => load(C)).catch(er => { SV.err = er.message; drawSaves(C.panel, C); }); return; }
    const t = e.target.closest('[data-sm15t]');
    if (t) {
      const row = (TS.list || []).find(x => x.name === t.dataset.sm15t); if (!row) return;
      TS.busy = row.name; drawSwitches(C.panel, C);
      call(C, '/tool-switches', 'POST', { name:row.name, on:!row.on }).then(() => { row.on = !row.on; TS.err = ''; }).catch(er => { TS.err = er.message; }).finally(() => { TS.busy = ''; drawSwitches(C.panel, C); });
    }
  });

  // ---------------------------------------------------------------- Ctrl K
  const go = (v, before) => () => { const C = X.ctx(); if (!C) return; if (before) before(); C.setView(v); };
  X.addCommand({ lab:'My saved lists: ideas, books, designs, print failures, wraps, mood', group:'Go', run:go('x-saves', () => { SV.items = null; }) });
  X.addCommand({ lab:'Tool switches: turn single tools off or on', group:'Settings', run:go('x-switches', () => { TS.list = null; TS.err = ''; }) });
  const START = [
    ['Save an idea to the inbox', 'idea: '], ['Evening wrap: how today went', 'wrap: '], ['Log a book I finished', 'finished book: '], ['Save a proposal that won', 'winning proposal: '],
    ['Log a 3D print failure', 'print fail: '], ['Add a keycap or figure design idea', 'design idea: '], ['Mood check-in (private)', 'mood: '],
    ['High-ticket closer drill', 'hts drill: '], ['Write the next build round prompt', 'build prompt: '], ['Reply to a 3D print customer', 'print reply: '], ['Quiz me on my books', 'book quiz: start'],
  ];
  for (const [lab, pre] of START) X.addCommand({ lab, group:'Do', run:() => { const C = X.ctx(); if (!C) return; C.setView('talk'); if (C.ask) { C.ask.value = pre; C.ask.focus(); if (C.grow) C.grow(); } } });
  window.AtlasSmart15 = { KINDS };
})();
