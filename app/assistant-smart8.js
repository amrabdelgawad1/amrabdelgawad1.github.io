// Atlas smartness, round 8, page side (Dec 21 2026, from "Atlas idea bank, part 2").
// A Chart button under any cleaned CSV list (342); Voice settings: speaking speed, voice and engine (441), with Esc or the
// mic stopping Atlas while it speaks (440, in assistant.js); Read only switch (631); requests left today on each free
// model (419); Ctrl K commands for the round 8 modes (519, 522, 541, 576, 590, 592, 594, 401, 400, 524, 444, 342, 264) and
// quick starts for seller deadlines (475), net worth (557), checkups (588) and the small notes (637, 642, 638, 505, 508);
// a portal usage report for this device (562); names for icon only buttons (614); and a short line under answers that
// round 8 worked out by code. Right to left text in answers (456) is in assistant.css.
// Loaded after assistant-smart7.js and before assistant.js.
(function () {
  'use strict';
  const X = window.AtlasX, S1 = window.AtlasSmart; if (!X || !S1) return;

  (function(){
    const L = window.AppLang; if (!L || !L.AR) return;
    Object.assign(L.AR, Object.assign({
      'Chart this list':'ارسم القائمة', 'Hide chart':'إخفاء الرسم', 'Voice settings':'إعدادات الصوت', 'Speaking speed':'سرعة الكلام', 'Voice':'الصوت',
      'Atlas voice (English) with the browser voice for Arabic':'صوت أطلس (إنجليزي) وصوت المتصفح للعربي', 'Browser voice only':'صوت المتصفح فقط', 'Default voice':'الصوت الافتراضي',
      'Test the voice':'جرّب الصوت', 'Read only':'للقراءة فقط', 'Read only is on':'وضع القراءة فقط مفعّل', 'Read only is off':'وضع القراءة فقط متوقف', 'Turn on':'شغّل', 'Turn off':'أوقف',
      'Requests left today':'الطلبات المتبقية اليوم', 'No numbers yet. They appear after Atlas answers with Groq or OpenRouter.':'لا أرقام بعد. تظهر بعد أن يجيب أطلس بـ Groq أو OpenRouter.',
      'Press Esc or the mic to stop Atlas while it speaks.':'اضغط Esc أو الميكروفون لإيقاف أطلس أثناء الكلام.',
    }, L.AR));
  })();
  (function(){
    if (document.getElementById('sm8-css')) return;
    const st = document.createElement('style'); st.id = 'sm8-css';
    st.textContent = '.sm8-chart{margin:.5rem 0 0;overflow-x:auto}.sm8-chart svg{display:block;max-width:100%}.sm8-chart text{fill:currentColor;font-size:11px}' +
      '.sm8-bar{fill:var(--accent,#5b8def)}.sm8-row{display:flex;gap:.5rem;align-items:center;flex-wrap:wrap;margin:.4rem 0}.sm8-row label{min-width:9rem}.sm8-row input[type=range]{flex:1;min-width:10rem}';
    document.head.appendChild(st);
  })();

  async function call(C, path, body){
    const tk = await C.token();
    let r; try { r = await fetch(C.API + path, body ? { method:'POST', headers:{ Authorization:'Bearer ' + tk, 'Content-Type':'application/json' }, body:JSON.stringify(body) } : { headers:{ Authorization:'Bearer ' + tk } }); }
    catch (_) { throw new Error(C.tr('Atlas couldn’t be reached. Check your internet, then try again.')); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.message || (j.error ? C.tr(String(j.error).replace(/^bad:\s*/, '')) : C.tr('That didn’t work. Try again in a minute.')));
    return j;
  }

  // ---------------------------------------------------------------- a line under answers round 8 worked out by code
  const onEvent0 = S1.onEvent;
  S1.onEvent = (j, ans, setState) => {
    if (j.r8) { ans.smart = ans.smart || {}; ans.smart.r8 = j.r8; return true; }
    return onEvent0(j, ans, setState);
  };
  const CODE = [273, 492, 493, 474, 478, 475, 342, 552, 585, 557, 588, 574, 525, 637, 642, 638, 505, 508, 264];
  // ---------------------------------------------------------------- 342 chart under a cleaned CSV
  const OPEN = new Set();
  function csvOf(text){
    const m = /```csv\n([\s\S]*?)```/.exec(String(text || '')); if (!m) return null;
    const rows = []; let row = [], cell = '', q = false; const t = m[1];
    for (let i = 0; i < t.length && rows.length < 3000; i++) {
      const c = t[i];
      if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"') q = true; else if (c === ',') { row.push(cell); cell = ''; } else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; } else if (c !== '\r') cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows.length > 1 ? rows : null;
  }
  function chartSvg(rows, C){
    const head = rows[0], body = rows.slice(1), num = v => { const n = parseFloat(String(v).replace(/[$,\s%]/g, '')); return isFinite(n) ? n : null; };
    const col = head.findIndex((h, i) => body.length && body.filter(r => num(r[i]) != null).length >= body.length * 0.8 && !/phone|zip|id\b|year/i.test(h));
    const lab = head.findIndex((h, i) => i !== col && body.some(r => r[i] && num(r[i]) == null));
    let data;
    if (col >= 0) data = body.map(r => [String(lab >= 0 ? r[lab] : '').slice(0, 24), num(r[col])]).filter(x => x[1] != null).slice(0, 20);
    else if (lab >= 0) { const cnt = new Map(); body.forEach(r => { const k = String(r[lab] || '').slice(0, 24); if (k) cnt.set(k, (cnt.get(k) || 0) + 1); }); data = [...cnt].sort((a, b) => b[1] - a[1]).slice(0, 20); }
    if (!data || !data.length) return '<p class="am-hint">' + C.esc(C.tr('No column to chart.')) + '</p>';
    const max = Math.max(...data.map(d => Math.abs(d[1]))) || 1, W = 560, rowH = 22, lw = 150, H = data.length * rowH + 24;
    const title = col >= 0 ? head[col] + (lab >= 0 ? ' by ' + head[lab] : '') : 'Count by ' + head[lab];
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + C.esc(title) + '"><text x="0" y="13">' + C.esc(title) + '</text>' +
      data.map((d, i) => { const y = 20 + i * rowH, w = Math.max(2, Math.abs(d[1]) / max * (W - lw - 70)); return '<text x="0" y="' + (y + 14) + '">' + C.esc(d[0]) + '</text><rect class="sm8-bar" x="' + lw + '" y="' + (y + 3) + '" width="' + w + '" height="' + (rowH - 7) + '" rx="3"></rect><text x="' + (lw + w + 6) + '" y="' + (y + 14) + '">' + C.esc(d[1].toLocaleString()) + '</text>'; }).join('') + '</svg>';
  }
  X.hook('msg', (m, i) => {
    if (!m || m.role !== 'assistant' || m.live) return '';
    const C = X.ctx && X.ctx(); if (!C) return '';
    let h = '';
    if (m.smart && m.smart.r8 && (m.smart.r8.used || []).some(n => CODE.includes(n))) h += '<p class="sm5-line">' + C.esc(C.tr('Worked out by code')) + '</p>';
    if (/```csv\n/.test(m.content || '')) {
      const on = OPEN.has(i);
      h += '<div class="sm8-row"><button type="button" class="as-pill" data-sm8="chart" data-i="' + i + '" aria-expanded="' + on + '">' + C.esc(C.tr(on ? 'Hide chart' : 'Chart this list')) + '</button></div>';
      if (on) { const rows = csvOf(m.content); h += '<div class="sm8-chart">' + (rows ? chartSvg(rows, C) : '') + '</div>'; }
    }
    return h;
  });

  // ---------------------------------------------------------------- 441 voice settings (used by speak() in assistant.js)
  const VKEY = 'as-voice';
  const vget = () => { try { return Object.assign({ rate:1, voice:'', browser:false }, JSON.parse(localStorage.getItem(VKEY) || '{}')); } catch (_) { return { rate:1, voice:'', browser:false }; } };
  const vset = v => { try { localStorage.setItem(VKEY, JSON.stringify(v)); } catch (_) {} };
  window.AtlasVoice = { get:vget };
  function drawVoice(panel, C){
    const T = s => C.esc(C.tr(s)), v = vget(), vs = window.speechSynthesis ? speechSynthesis.getVoices() : [];
    panel.innerHTML = '<section class="as-grp"><h3>' + T('Voice settings') + '</h3><p class="am-hint">' + T('Press Esc or the mic to stop Atlas while it speaks.') + '</p>' +
      '<div class="sm8-row"><label for="sm8Rate">' + T('Speaking speed') + ' <b id="sm8RateV">' + v.rate.toFixed(2) + 'x</b></label><input id="sm8Rate" type="range" min="0.6" max="1.8" step="0.05" value="' + v.rate + '"></div>' +
      '<div class="sm8-row"><label for="sm8Eng">' + T('Voice') + '</label><select id="sm8Eng" class="am-in"><option value="atlas"' + (v.browser ? '' : ' selected') + '>' + T('Atlas voice (English) with the browser voice for Arabic') + '</option><option value="browser"' + (v.browser ? ' selected' : '') + '>' + T('Browser voice only') + '</option></select></div>' +
      '<div class="sm8-row"><label for="sm8Voice">' + T('Browser voice') + '</label><select id="sm8Voice" class="am-in"><option value="">' + T('Default voice') + '</option>' +
        vs.filter(x => /^(en|ar)/i.test(x.lang)).map(x => '<option value="' + C.esc(x.name) + '"' + (x.name === v.voice ? ' selected' : '') + '>' + C.esc(x.name + ' (' + x.lang + ')') + '</option>').join('') + '</select></div>' +
      '<div class="sm8-row"><button type="button" class="as-pill" data-sm8="vtest">' + T('Test the voice') + '</button></div></section>';
    if (window.speechSynthesis && !vs.length) speechSynthesis.onvoiceschanged = () => { if (C.S.view === 'x-voice') drawVoice(panel, C); };
    const save = () => { const n = { rate:+panel.querySelector('#sm8Rate').value, browser:panel.querySelector('#sm8Eng').value === 'browser', voice:panel.querySelector('#sm8Voice').value }; vset(n); const o = panel.querySelector('#sm8RateV'); if (o) o.textContent = n.rate.toFixed(2) + 'x'; };
    panel.querySelectorAll('#sm8Rate,#sm8Eng,#sm8Voice').forEach(el => el.addEventListener('input', save));
  }
  X.addView('x-voice', { title:'Voice settings', draw:drawVoice });
  X.addCommand({ lab:'Voice settings: speed and voice', group:'Go', run:() => { const C = X.ctx(); if (C) C.setView('x-voice'); } });
  // 440: Esc stops Atlas while it speaks
  document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; const C = X.ctx && X.ctx(); if (C && C.S && C.S.saying != null && C.stopSpeak) C.stopSpeak(); });

  // ---------------------------------------------------------------- 631 read only and 419 requests left
  const RO = { on:null, err:'', busy:false, rates:null };
  function drawRO(panel, C){
    const T = s => C.esc(C.tr(s));
    if (RO.on == null && !RO.err) { panel.innerHTML = '<p class="as-none">' + T('Loading…') + '</p>'; call(C, '/read-only').then(j => { RO.on = !!j.read_only; }).catch(e => { RO.err = e.message; }).finally(() => { if (C.S.view === 'x-ro') drawRO(panel, C); }); return; }
    panel.innerHTML = '<section class="as-grp"><h3>' + T('Read only') + '</h3><p><b>' + T(RO.on ? 'Read only is on' : 'Read only is off') + '</b></p>' +
      '<p class="am-hint">' + T('While read only is on, helpers, agents, scheduled jobs, imports and restores are paused, so nothing in your portal changes. Atlas still answers and keeps your chats.') + '</p>' +
      '<div class="sm8-row"><button type="button" class="as-pill" data-sm8="ro"' + (RO.busy ? ' disabled' : '') + '>' + T(RO.on ? 'Turn off' : 'Turn on') + '</button></div>' + (RO.err ? '<p class="as-err">' + C.esc(RO.err) + '</p>' : '') + '</section>';
  }
  X.addView('x-ro', { title:'Read only', draw:drawRO });
  X.addCommand({ lab:'Read only: pause every change Atlas can make', group:'Go', run:() => { const C = X.ctx(); if (C) { RO.on = null; RO.err = ''; C.setView('x-ro'); } } });
  function drawRates(panel, C){
    const T = s => C.esc(C.tr(s));
    if (!RO.rates) { panel.innerHTML = '<p class="as-none">' + T('Loading…') + '</p>'; call(C, '/brains').then(j => { RO.rates = j.rates || []; }).catch(e => { RO.rates = []; RO.err = e.message; }).finally(() => { if (C.S.view === 'x-rates') drawRates(panel, C); }); return; }
    const l = RO.rates;
    panel.innerHTML = '<section class="as-grp"><h3>' + T('Requests left today') + '</h3>' + (l.length ? '<table class="sm5-tbl"><tr><th>' + T('Model') + '</th><th>' + T('Requests left') + '</th><th>' + T('Tokens left') + '</th><th>' + T('Seen') + '</th></tr>' +
      l.map(r => '<tr><td translate="no">' + C.esc(r.model) + '<br><small>' + C.esc(r.service || '') + '</small></td><td>' + (r.left == null ? '–' : C.esc(String(r.left)) + (r.limit ? ' / ' + C.esc(String(r.limit)) : '')) + '</td><td>' + (r.tokens == null ? '–' : C.esc(Number(r.tokens).toLocaleString())) + '</td><td>' + C.esc(C.fmtTime ? C.fmtTime(r.at) : String(r.at).slice(11, 16)) + '</td></tr>').join('') + '</table>'
      : '<p class="am-hint">' + T('No numbers yet. They appear after Atlas answers with Groq or OpenRouter.') + '</p>') + '</section>';
  }
  X.addView('x-rates', { title:'Requests left today', draw:drawRates });
  X.addCommand({ lab:'Requests left today on each free brain', group:'Go', run:() => { const C = X.ctx(); if (C) { RO.rates = null; C.setView('x-rates'); } } });

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-sm8]'); if (!b) return;
    const C = X.ctx && X.ctx(); if (!C) return;
    const k = b.dataset.sm8;
    if (k === 'chart') { const i = +b.dataset.i; if (OPEN.has(i)) OPEN.delete(i); else OPEN.add(i); C.drawMsgs(); }
    else if (k === 'vtest') C.speak(C.tr('Hi Kyle, this is how I sound at this speed.'));
    else if (k === 'ro') { RO.busy = true; drawRO(C.panel, C); call(C, '/read-only', { on:!RO.on }).then(j => { RO.on = !!j.read_only; RO.err = ''; }).catch(er => { RO.err = er.message; }).finally(() => { RO.busy = false; if (C.S.view === 'x-ro') drawRO(C.panel, C); }); }
  });

  // 456: the question box follows the language he types in
  X.hook('init', C => { try { if (C.ask) C.ask.setAttribute('dir', 'auto'); } catch (_) {} });

  // ---------------------------------------------------------------- 614 screen reader names for icon buttons
  // A button that shows only an icon gets its name from its tooltip, so a screen reader says what it does.
  function nameButtons(root){
    (root || document).querySelectorAll('.as-stage button:not([aria-label]), .as-stage a[role="button"]:not([aria-label])').forEach(b => {
      if ((b.textContent || '').trim()) return;
      const t = b.getAttribute('title') || b.dataset.label || ''; if (t) b.setAttribute('aria-label', t);
      b.querySelectorAll('svg:not([aria-hidden])').forEach(sv => sv.setAttribute('aria-hidden', 'true'));
    });
  }
  let nameQ = 0;
  try { new MutationObserver(() => { if (nameQ) return; nameQ = (window.requestAnimationFrame || (f => setTimeout(f, 16)))(() => { nameQ = 0; nameButtons(); }); }).observe(document.body, { childList:true, subtree:true }); } catch (_) {}
  X.hook('init', () => nameButtons());

  // ---------------------------------------------------------------- 562 portal usage on this device
  const UKEY = 'portal-use';
  function bumpPage(){
    const h = (location.hash || '#home').slice(1).split(/[?/&]/)[0];
    if (!/^[a-z0-9-]{1,40}$/.test(h)) return;
    try { const u = JSON.parse(localStorage.getItem(UKEY) || '{}') || {}; const r = u[h] || { n:0 }; r.n++; r.last = new Date().toISOString(); u[h] = r; localStorage.setItem(UKEY, JSON.stringify(u)); } catch (_) {}
  }
  window.addEventListener('hashchange', bumpPage); bumpPage();
  function drawUsage(panel, C){
    const T = s => C.esc(C.tr(s));
    let u = {}; try { u = JSON.parse(localStorage.getItem(UKEY) || '{}') || {}; } catch (_) {}
    const names = {}; document.querySelectorAll('a[href^="#"]').forEach(a => { const h = a.getAttribute('href').slice(1), t = (a.textContent || '').trim(); if (/^[a-z0-9-]{1,40}$/.test(h) && t && !names[h]) names[h] = t.slice(0, 40); });
    const used = Object.entries(u).sort((a, b) => b[1].n - a[1].n), never = Object.keys(names).filter(h => !u[h]);
    panel.innerHTML = '<section class="as-grp"><h3>' + T('Portal usage') + '</h3><p class="am-hint">' + T('Counted on this device only, each time you open a page.') + '</p>' +
      (used.length ? '<table class="sm5-tbl"><tr><th>' + T('Page') + '</th><th>' + T('Opened') + '</th><th>' + T('Last') + '</th></tr>' + used.slice(0, 25).map(([h, r]) => '<tr><td>' + C.esc(names[h] || h) + '</td><td>' + r.n + '</td><td>' + C.esc(String(r.last || '').slice(0, 10)) + '</td></tr>').join('') + '</table>' : '<p class="as-none">' + T('Nothing counted yet.') + '</p>') + '</section>' +
      (never.length ? '<section class="as-grp"><h3>' + T('Never opened here') + ' <span>' + never.length + '</span></h3><p>' + never.slice(0, 60).map(h => C.esc(names[h])).join(', ') + '</p></section>' : '');
  }
  X.addView('x-usage', { title:'Portal usage', draw:drawUsage });
  X.addCommand({ lab:'Portal usage: pages you use and pages you never open', group:'Go', run:() => { const C = X.ctx(); if (C) C.setView('x-usage'); } });

  // ---------------------------------------------------------------- Ctrl K commands
  function putAsk(text){
    const C = X.ctx && X.ctx(); if (!C) return;
    C.setView('talk');
    setTimeout(() => { const t = C.ask || C.q('#asAsk') || C.q('textarea'); if (!t) return; t.value = text; t.focus(); try { t.setSelectionRange(t.value.length, t.value.length); } catch (_) {} if (C.grow) C.grow(); }, 0);
  }
  [['Course launch plan', 'launch plan'], ['Webinar planner', 'webinar plan'], ['New contract checklist', 'onboarding checklist'], ['Egyptian meal ideas', 'meal ideas'], ['Weekly meal prep list', 'meal prep'],
    ['Reading plan for my goals', 'reading plan'], ['Skill gap map', 'skill gap'], ['Quarterly scorecard', 'quarterly scorecard'], ['Goal tree', 'goal tree'], ['Study plan for a student', 'study plan'],
    ['Meeting notes from a recording', 'meeting notes'], ['Clean a CSV list', 'clean list'], ['Import notes as memories', 'import notes']]
    .forEach(([lab, word]) => X.addCommand({ lab:'Thinking mode: ' + lab, group:'Do', run:() => putAsk(word + ': ') }));
  [['Add a seller deadline', 'seller deadline: '], ['Update my net worth', 'net worth: '], ['Add a checkup reminder', 'checkup: '], ['Add a content idea', 'content idea: '], ['Save a 3D print note', 'stl: '],
    ['Log a post result', 'post result: '], ['Log an objection I lost', 'objection lost: '], ['Log an opener that worked', 'opener worked: '], ['Is today a normal day', 'is today a normal day for me?'],
    ['Deal pipeline for the next 90 days', 'what is my pipeline worth for the next 90 days?'], ['Old FSBO leads to call again', 'show my old leads'], ['Duplicate FSBO leads', 'any duplicate leads in my FSBO list?'],
    ['My sleep score', 'what is my sleep score?'], ['Transfer fees by month', 'how much have I paid in payout fees?'], ['Transport costs by month', 'what are my transport costs?'], ['Student FAQ from real questions', 'make a student FAQ'],
    ['My objection map', 'show my objection map'], ['Best openers', 'which is my best opener?'], ['My content ideas', 'show my content ideas']]
    .forEach(([lab, text]) => X.addCommand({ lab, group:'Do', run:() => putAsk(text) }));
})();
