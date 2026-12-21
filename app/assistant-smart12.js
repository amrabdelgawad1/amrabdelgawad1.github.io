// Atlas smartness, round 12, page side (Dec 21 2026, from "Atlas idea bank, part 2").
// The daily home page with the plan made before he wakes, his top 3, alerts and quick asks (604, 421); canvas mode for
// long documents he and Atlas edit together (599); a second check before risky buttons (625); page speed per Atlas view
// (566); chat search by meaning with filters (602); the voice studio's next lesson and narration quality (513, 567);
// the roll back page for the last Worker deploy (430); Ctrl K commands for round 12.
// Loaded after assistant-smart11.js and before assistant.js.
(function () {
  'use strict';
  const X = window.AtlasX, S1 = window.AtlasSmart; if (!X || !S1) return;

  (function(){
    const L = window.AppLang; if (!L || !L.AR) return;
    Object.assign(L.AR, Object.assign({
      'Your day':'يومك', 'Canvas':'مساحة التحرير', 'Find in chats':'ابحث في المحادثات', 'Page speed':'سرعة الصفحات', 'Voice studio queue':'طابور استوديو الصوت', 'Roll back the last deploy':'ارجع لآخر نسخة',
      'Rewrite selection':'أعد كتابة الجزء المحدد', 'Undo':'تراجع', 'Move to front':'قدّمه للأول', 'Yes, do it':'أيوه، نفّذ', 'Cancel':'إلغاء', 'Search':'ابحث', 'Refresh':'حدّث',
      'Top 3 for today':'أهم ٣ النهارده', 'Alerts':'التنبيهات', 'Quick asks':'أسئلة سريعة', 'Jobs that fit':'وظائف مناسبة',
    }, L.AR));
  })();
  (function(){
    if (document.getElementById('sm12-css')) return;
    const st = document.createElement('style'); st.id = 'sm12-css';
    st.textContent = '.sm12-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(15rem,1fr));gap:.7rem}.sm12-box{border:1px solid color-mix(in srgb,currentColor 18%,transparent);border-radius:10px;padding:.6rem .8rem}' +
      '.sm12-box h4{margin:0 0 .35rem;font-size:.95rem}.sm12-box ol,.sm12-box ul{margin:.2rem 0;padding-inline-start:1.2rem}.sm12-canvas textarea{width:100%;min-height:22rem;font:inherit;line-height:1.55;padding:.7rem;border-radius:8px}' +
      '.sm12-row{display:flex;flex-wrap:wrap;gap:.4rem;align-items:center;margin:.4rem 0}.sm12-row input,.sm12-row select{font:inherit;padding:.3rem .5rem;border-radius:6px;min-width:0}.sm12-row input[type=text]{flex:1 1 12rem}' +
      '.sm12-sure{position:fixed;inset-inline:0;bottom:1rem;margin:auto;max-width:28rem;z-index:2147483000;background:var(--as-bg,#1b1f27);color:var(--as-fg,#fff);border:1px solid #d9534f;border-radius:12px;padding:.8rem 1rem;box-shadow:0 8px 30px rgba(0,0,0,.35)}' +
      '.sm12-sure p{margin:0 0 .5rem}.sm12-bar{height:.5rem;border-radius:4px;background:#5b8def}.sm12-slow .sm12-bar{background:#d9822b}.sm12-vs td,.sm12-vs th{padding:.25rem .5rem;text-align:start}.sm12-hit{margin:.45rem 0}';
    document.head.appendChild(st);
  })();

  async function call(C, path, method, body){
    const tk = await C.token();
    let r; try { r = await fetch(C.API + path, { method:method || 'GET', headers:Object.assign({ Authorization:'Bearer ' + tk }, body ? { 'Content-Type':'application/json' } : {}), body:body ? JSON.stringify(body) : undefined }); } catch (_) { throw new Error(C.tr('Atlas couldn’t be reached. Check your internet, then try again.')); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.message || (j.error ? C.tr(String(j.error)) : C.tr('That didn’t work. Try again in a minute.')));
    return j;
  }
  // one private answer from Atlas, read whole (used by the canvas)
  async function askAtlas(C, content){
    const tk = await C.token();
    const r = await fetch(C.API + '/chat', { method:'POST', headers:{ Authorization:'Bearer ' + tk, 'Content-Type':'application/json' }, body:JSON.stringify({ messages:[{ role:'user', content }], private:true, tools:false, settings:{ check:'off', duel:'off', length:'detailed' } }) });
    if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.message || C.tr('Atlas couldn’t answer just now.')); }
    const raw = await r.text(); let out = '', err = '';
    for (const part of raw.split('\n\n')) { const l = part.replace(/^data: /, '').trim(); if (!l) continue; try { const j = JSON.parse(l); if (j.t) out += j.t; if (j.err) err = j.err; } catch (_) {} }
    if (!out.trim()) throw new Error(err || C.tr('Atlas couldn’t answer just now.'));
    return out.replace(/\n\n_[^_]*_\s*$/g, '').trim();
  }
  const T = (C, s) => C.esc(C.tr(s));
  const onEvent0 = S1.onEvent;
  S1.onEvent = (j, ans, setState) => {
    if (j.r12) { ans.smart = ans.smart || {}; ans.smart.r12 = j.r12; return true; }
    return onEvent0(j, ans, setState);
  };

  // ---------------------------------------------------------------- 604 and 421: the daily home page
  const HM = { data:null, alerts:null, err:'', busy:false };
  const QUICK = ['Plan my day', 'What is due this week?', 'Draft a follow up text to a seller who went quiet', 'Wrap up my day'];
  function drawHome(panel, C){
    const d = HM.data, b = d && d.brief;
    const top = b ? String(b.text).split('\n').filter(l => /^\s*(\d+[.)]|[-*•])\s+/.test(l)).slice(0, 3).map(l => l.replace(/^\s*(\d+[.)]|[-*•])\s+/, '')) : [];
    panel.innerHTML = '<section class="as-grp"><h3>' + T(C, 'Your day') + '</h3>' + (HM.err ? '<p class="as-err">' + C.esc(HM.err) + '</p>' : '') +
      (!d ? '<p class="as-none">' + T(C, 'Loading…') + '</p>' : '<div class="sm12-grid">' +
        '<div class="sm12-box"><h4>' + T(C, 'Top 3 for today') + '</h4>' + (top.length ? '<ol>' + top.map(t => '<li dir="auto">' + C.esc(t) + '</li>').join('') + '</ol>' : '<p class="as-none">' + T(C, 'Your plan shows here once it is made.') + '</p>') + '</div>' +
        '<div class="sm12-box"><h4>' + T(C, 'Alerts') + '</h4>' + (!HM.alerts ? '<p class="as-none">' + T(C, 'Loading…') + '</p>' : HM.alerts.length ? '<ul>' + HM.alerts.slice(0, 3).map(n => '<li dir="auto">' + C.esc(n.title || '') + '</li>').join('') + '</ul><button type="button" class="as-link" data-act="x-notes">' + T(C, 'All alerts') + '</button>' : '<p class="as-none">' + T(C, 'Nothing waiting.') + '</p>') + '</div>' +
        '<div class="sm12-box"><h4>' + T(C, 'Quick asks') + '</h4><div class="sm12-row">' + QUICK.map(t => '<button type="button" class="as-link" data-axask="' + C.esc(C.tr(t)) + '">' + T(C, t) + '</button>').join('') + '</div></div>' +
        (d.jobs && d.jobs.length ? '<div class="sm12-box"><h4>' + T(C, 'Jobs that fit') + '</h4><ul>' + d.jobs.map(j => '<li dir="auto">' + C.esc(j.title) + ' <small>(' + C.esc(String(j.score)) + ', ' + C.esc(j.platform || '') + ')</small></li>').join('') + '</ul></div>' : '') +
        '</div>' +
        '<div class="sm12-box" style="margin-top:.7rem"><h4>' + T(C, 'Day plan') + (b ? ' <small>(' + T(C, 'made') + ' ' + C.esc(new Date(b.at).toLocaleString(document.documentElement.lang === 'ar' ? 'ar-EG' : 'en-US', { timeZone:'Africa/Cairo', hour:'numeric', minute:'2-digit', month:'short', day:'numeric' })) + ')</small>' : '') + '</h4>' +
        (b ? '<div dir="auto">' + C.md(b.text) + '</div>' : '<p class="as-none">' + T(C, 'Atlas makes your plan before you wake. Press Refresh to make it now.') + '</p>') +
        '<div class="sm12-row"><button type="button" class="as-btn" data-sm12="hrefresh"' + (HM.busy ? ' disabled' : '') + '>' + T(C, HM.busy ? 'Making it…' : 'Refresh') + '</button></div></div>') + '</section>';
  }
  async function loadHome(C){
    try { HM.data = await call(C, '/home'); HM.err = ''; } catch (er) { HM.data = HM.data || { brief:null, jobs:[] }; HM.err = er.message; }
    try { const r = await C.db().from('notifications').select('id,title,created_at').is('read_at', null).order('created_at', { ascending:false }).limit(5); HM.alerts = r.error ? [] : r.data || []; } catch (_) { HM.alerts = []; }
    if (C.S.view === 'x-home') drawHome(C.panel, C);
  }
  X.addView('x-home', { title:'Your day', draw:(panel, C) => { drawHome(panel, C); if (!HM.data) loadHome(C); } });
  X.addHome({ id:'home12', order:1, html:C => '<button type="button" class="ax-hc" data-axhome="home12"><span class="ax-hh">' + T(C, 'Your day') + '</span><span class="ax-hb">' + T(C, 'Your plan, top 3, alerts and quick asks in one place.') + '</span></button>', click:C => { HM.data = null; C.setView('x-home'); } });
  X.addCommand({ lab:'Your day: plan, top 3, alerts and quick asks', group:'Go', run:() => { const C = X.ctx(); if (C) { HM.data = null; C.setView('x-home'); } } });

  // ---------------------------------------------------------------- 599 canvas mode
  const CV = { undo:[], busy:false, err:'' };
  const cvGet = () => { try { return JSON.parse(localStorage.getItem('ax-canvas') || '{"title":"","text":""}'); } catch (_) { return { title:'', text:'' }; } };
  const cvSet = d => { try { localStorage.setItem('ax-canvas', JSON.stringify(d)); } catch (_) {} };
  function drawCanvas(panel, C){
    const d = cvGet();
    panel.innerHTML = '<section class="as-grp sm12-canvas"><h3>' + T(C, 'Canvas') + '</h3><p class="am-hint">' + T(C, 'Write or paste a long document. Select a part, say what to change, and Atlas rewrites only that part. It stays on this device.') + '</p>' +
      (CV.err ? '<p class="as-err">' + C.esc(CV.err) + '</p>' : '') +
      '<div class="sm12-row"><input type="text" id="sm12CT" placeholder="' + T(C, 'Title') + '" value="' + C.esc(d.title || '') + '"></div>' +
      '<textarea id="sm12CX" dir="auto" spellcheck="true">' + C.esc(d.text || '') + '</textarea>' +
      '<div class="sm12-row"><input type="text" id="sm12CI" placeholder="' + T(C, 'What to change, for example: make it shorter and warmer') + '"><button type="button" class="as-btn" data-sm12="cvgo"' + (CV.busy ? ' disabled' : '') + '>' + T(C, CV.busy ? 'Rewriting…' : 'Rewrite selection') + '</button>' +
      '<button type="button" class="as-link" data-sm12="cvundo"' + (CV.undo.length ? '' : ' disabled') + '>' + T(C, 'Undo') + '</button><button type="button" class="as-link" data-sm12="cvcopy">' + T(C, 'Copy all') + '</button></div></section>';
    const save = () => cvSet({ title:(document.getElementById('sm12CT') || {}).value || '', text:(document.getElementById('sm12CX') || {}).value || '' });
    panel.querySelectorAll('#sm12CT,#sm12CX').forEach(el => el.addEventListener('input', save));
  }
  async function canvasRewrite(C){
    const ta = document.getElementById('sm12CX'), how = (document.getElementById('sm12CI').value || '').trim();
    if (!ta) return;
    let a = ta.selectionStart, b = ta.selectionEnd;
    if (!how) { CV.err = C.tr('Say what to change first.'); drawCanvas(C.panel, C); return; }
    if (a === b) { a = 0; b = ta.value.length; }
    const part = ta.value.slice(a, b);
    if (!part.trim()) { CV.err = C.tr('Select the part to change, or write something first.'); drawCanvas(C.panel, C); return; }
    if (part.length > 12000) { CV.err = C.tr('Select a shorter part (about 12,000 characters at most).'); drawCanvas(C.panel, C); return; }
    CV.busy = true; CV.err = ''; const before = ta.value; drawCanvas(C.panel, C);
    try {
      const out = await askAtlas(C, 'Rewrite only the part between the markers. ' + how + '\nKeep the language, names, facts and numbers. Return only the new text for that part, with no notes, no quote marks and no markers.\n\nThe text around it, for context only:\n' + before.slice(Math.max(0, a - 1500), a).slice(-1500) + '\n[...]\n' + before.slice(b, b + 800) + '\n\n<<<PART\n' + part + '\nPART>>>');
      CV.undo = [...CV.undo, before].slice(-10);
      const next = before.slice(0, a) + out + before.slice(b);
      const d = cvGet(); cvSet({ title:d.title, text:next });
    } catch (er) { CV.err = er.message; }
    CV.busy = false; if (C.S.view === 'x-canvas') drawCanvas(C.panel, C);
  }
  X.addView('x-canvas', { title:'Canvas', draw:drawCanvas });
  X.addCommand({ lab:'Canvas: edit a long document with Atlas', group:'Go', run:() => { const C = X.ctx(); if (C) C.setView('x-canvas'); } });

  // ---------------------------------------------------------------- 625 a second check before risky buttons
  const RISKY = /^\s*(delete|remove|forget|clear( all)?|erase|wipe|send to (all|everyone)|restore|move to front)\b/i;
  let sureOk = null;
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.closest('.sm12-sure')) return;
    const C0 = X.ctx && X.ctx(); if (!C0 || !C0.el || !C0.el.contains(b)) return;
    const lab = (b.getAttribute('aria-label') || b.textContent || '').trim();
    if (!RISKY.test(lab) || b.dataset.sm12sure === 'skip') return;
    if (sureOk === b) { sureOk = null; return; }
    e.preventDefault(); e.stopImmediatePropagation();
    const C = X.ctx && X.ctx(), tr = s => C ? C.tr(s) : s, esc = s => C ? C.esc(s) : String(s);
    document.querySelectorAll('.sm12-sure').forEach(x => x.remove());
    const box = document.createElement('div'); box.className = 'sm12-sure'; box.setAttribute('role', 'alertdialog'); box.setAttribute('aria-live', 'assertive');
    box.innerHTML = '<p><b>' + esc(tr('Are you sure?')) + '</b> ' + esc(tr('This button')) + ' "' + esc(lab.slice(0, 60)) + '" ' + esc(tr('changes or removes something, and it may not be possible to undo.')) + '</p><div class="sm12-row"><button type="button" class="as-btn" data-sure="yes">' + esc(tr('Yes, do it')) + '</button><button type="button" class="as-link" data-sure="no">' + esc(tr('Cancel')) + '</button></div>';
    document.body.appendChild(box);
    const done = () => { box.remove(); document.removeEventListener('keydown', onKey, true); };
    const onKey = ev => { if (ev.key === 'Escape') { done(); b.focus(); } };
    document.addEventListener('keydown', onKey, true);
    box.querySelector('[data-sure=no]').addEventListener('click', () => { done(); b.focus(); });
    box.querySelector('[data-sure=yes]').addEventListener('click', () => { done(); sureOk = b; b.click(); });
    box.querySelector('[data-sure=no]').focus();
  }, true);

  // ---------------------------------------------------------------- 566 page speed per view
  const SP = { sent:{}, data:null, err:'' };
  function trackSpeed(C){
    const stage = C.el && (C.el.querySelector('[data-view]') || (C.el.dataset && C.el.dataset.view != null ? C.el : null)); if (!stage) return;
    new MutationObserver(() => {
      const view = stage.dataset.view, t0 = performance.now();
      if (!view || view === 'talk') return;
      let n = 0;
      const check = () => {
        n++;
        const busy = C.panel && [...C.panel.querySelectorAll('.as-none')].some(x => /Loading|جار/.test(x.textContent));
        if (busy && n < 150) return setTimeout(check, 100);
        const ms = Math.round(performance.now() - t0), last = SP.sent[view] || 0;
        if (Date.now() - last < 60000) return;
        SP.sent[view] = Date.now();
        call(C, '/speed', 'POST', { view, ms }).catch(() => {});
      };
      requestAnimationFrame(() => requestAnimationFrame(check));
    }).observe(stage, { attributes:true, attributeFilter:['data-view'] });
  }
  X.hook('init', C => { try { trackSpeed(C); } catch (_) {} });
  function drawSpeed(panel, C){
    if (!SP.data) { panel.innerHTML = '<p class="as-none">' + T(C, 'Loading…') + '</p>'; call(C, '/speed').then(j => { SP.data = j.views || []; }).catch(er => { SP.data = []; SP.err = er.message; }).finally(() => { if (C.S.view === 'x-speed') drawSpeed(C.panel, C); }); return; }
    const l = SP.data, max = Math.max(1, ...l.map(x => x.p90));
    panel.innerHTML = '<section class="as-grp"><h3>' + T(C, 'Page speed') + '</h3><p class="am-hint">' + T(C, 'How long each Atlas view took to show its content on your devices in the last 14 days. Typical time, and the slow end (9 in 10 opens are faster).') + '</p>' + (SP.err ? '<p class="as-err">' + C.esc(SP.err) + '</p>' : '') +
      (!l.length ? '<p class="as-none">' + T(C, 'No timings yet. They collect as you open views.') + '</p>' : '<table class="sm12-vs"><thead><tr><th>' + T(C, 'View') + '</th><th>' + T(C, 'Typical') + '</th><th>' + T(C, 'Slow end') + '</th><th>' + T(C, 'Opens') + '</th><th></th></tr></thead><tbody>' +
        l.map(x => '<tr class="' + (x.median > 2500 ? 'sm12-slow' : '') + '"><td>' + C.esc(X.title ? X.title(x.view) || x.view : x.view) + '</td><td>' + (x.median / 1000).toFixed(1) + ' s</td><td>' + (x.p90 / 1000).toFixed(1) + ' s</td><td>' + x.n + '</td><td style="width:30%"><div class="sm12-bar" style="width:' + Math.max(4, Math.round(x.median / max * 100)) + '%"></div></td></tr>').join('') + '</tbody></table>') + '</section>';
  }
  X.addView('x-speed', { title:'Page speed', draw:drawSpeed });
  X.addCommand({ lab:'Page speed: how fast each Atlas view opens', group:'Go', run:() => { const C = X.ctx(); if (C) { SP.data = null; SP.err = ''; C.setView('x-speed'); } } });

  // ---------------------------------------------------------------- 602 chat search by meaning with filters
  const FD = { f:{ q:'', from:'', to:'', brain:'', helper:'' }, list:null, err:'', busy:false };
  function drawFind(panel, C){
    const f = FD.f;
    panel.innerHTML = '<section class="as-grp"><h3>' + T(C, 'Find in chats') + '</h3><p class="am-hint">' + T(C, 'Search earlier answers by meaning, and narrow by date, brain or helper. Leave the search empty to list answers by date.') + '</p>' +
      '<div class="sm12-row"><input type="text" id="sm12FQ" placeholder="' + T(C, 'What was it about?') + '" value="' + C.esc(f.q) + '"></div>' +
      '<div class="sm12-row"><label>' + T(C, 'From') + ' <input type="date" id="sm12FF" value="' + C.esc(f.from) + '"></label><label>' + T(C, 'To') + ' <input type="date" id="sm12FT" value="' + C.esc(f.to) + '"></label>' +
      '<label>' + T(C, 'Brain') + ' <select id="sm12FB"><option value="">' + T(C, 'Any') + '</option><option value="quick"' + (f.brain === 'quick' ? ' selected' : '') + '>' + T(C, 'Quick') + '</option><option value="deep"' + (f.brain === 'deep' ? ' selected' : '') + '>' + T(C, 'Deep') + '</option><option value="claude"' + (f.brain === 'claude' ? ' selected' : '') + '>Claude</option></select></label>' +
      '<label>' + T(C, 'Helper or tool') + ' <input type="text" id="sm12FH" style="width:9rem" value="' + C.esc(f.helper) + '"></label><button type="button" class="as-btn" data-sm12="find"' + (FD.busy ? ' disabled' : '') + '>' + T(C, FD.busy ? 'Searching…' : 'Search') + '</button></div>' +
      (FD.err ? '<p class="as-err">' + C.esc(FD.err) + '</p>' : '') +
      (FD.list == null ? '' : !FD.list.length ? '<p class="as-none">' + T(C, 'Nothing matches.') + '</p>' : FD.list.map(r => '<div class="sm12-hit"><button type="button" class="as-link" data-axchat="' + C.esc(r.chat_id) + '"><b dir="auto">' + C.esc(r.title || 'Chat') + '</b></button> <small>' + C.esc(String(r.at).slice(0, 10)) + (r.brain ? ' · ' + C.esc(r.brain) : '') + ((r.tools || []).length ? ' · ' + C.esc(r.tools.join(', ')) : '') + '</small><div dir="auto">' + C.esc(r.snippet || '') + '</div></div>').join('')) + '</section>';
    const q = document.getElementById('sm12FQ'); if (q) q.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); runFind(C); } });
  }
  async function runFind(C){
    const v = id => (document.getElementById(id) || {}).value || '';
    FD.f = { q:v('sm12FQ').trim(), from:v('sm12FF'), to:v('sm12FT'), brain:v('sm12FB'), helper:v('sm12FH').trim() };
    FD.busy = true; FD.err = ''; drawFind(C.panel, C);
    try { const p = new URLSearchParams(Object.entries(FD.f).filter(([, x]) => x)); FD.list = (await call(C, '/find-chats?' + p.toString())).results || []; } catch (er) { FD.err = er.message; }
    FD.busy = false; if (C.S.view === 'x-find') drawFind(C.panel, C);
  }
  X.addView('x-find', { title:'Find in chats', draw:drawFind });
  X.addCommand({ lab:'Find in chats by meaning, with date and brain filters', group:'Go', run:() => { const C = X.ctx(); if (C) C.setView('x-find'); } });

  // ---------------------------------------------------------------- 513 and 567: the voice studio queue
  const VQ = { next:null, q:null, err:'', done:'' };
  function drawVoice(panel, C){
    if (!VQ.next) { panel.innerHTML = '<p class="as-none">' + T(C, 'Loading…') + '</p>'; Promise.all([call(C, '/voice-next'), call(C, '/voice-quality')]).then(([a, b]) => { VQ.next = a.next || []; VQ.q = b.items || []; }).catch(er => { VQ.next = []; VQ.q = []; VQ.err = er.message; }).finally(() => { if (C.S.view === 'x-voiceq') drawVoice(C.panel, C); }); return; }
    const bad = (VQ.q || []).filter(x => x.grade !== 'good');
    panel.innerHTML = '<section class="as-grp"><h3>' + T(C, 'Voice studio queue') + '</h3>' + (VQ.err ? '<p class="as-err">' + C.esc(VQ.err) + '</p>' : '') + (VQ.done ? '<p class="as-ok">' + C.esc(VQ.done) + '</p>' : '') +
      '<h4>' + T(C, 'Next lesson to narrate') + '</h4><p class="am-hint">' + T(C, 'Lessons that are already started come first, then the shortest. Move to front puts all of a lesson’s waiting pieces first in the queue.') + '</p>' +
      (!VQ.next.length ? '<p class="as-none">' + T(C, 'Nothing waiting in the queue.') + '</p>' : VQ.next.map((g, i) => '<div class="sm12-hit"><b dir="auto">' + (i === 0 ? '★ ' : '') + C.esc(g.name) + '</b> <small>' + g.queued + ' ' + T(C, 'waiting') + (g.done ? ', ' + g.done + ' ' + T(C, 'done') : '') + '</small> <button type="button" class="as-link" data-sm12="vfront" data-g="' + C.esc(g.name) + '">' + T(C, 'Move to front') + '</button></div>').join('')) +
      '<h4>' + T(C, 'Narration quality, last 30 days') + '</h4><p class="am-hint">' + T(C, 'From the voice studio’s own review flags: pieces it marked to listen to again, per minute of audio.') + '</p>' +
      (!(VQ.q || []).length ? '<p class="as-none">' + T(C, 'No finished narrations in the last 30 days.') + '</p>' : '<p>' + bad.filter(x => x.grade === 'listen again').length + ' ' + T(C, 'of') + ' ' + VQ.q.length + ' ' + T(C, 'need a listen.') + '</p><table class="sm12-vs"><thead><tr><th>' + T(C, 'Narration') + '</th><th>' + T(C, 'Flagged') + '</th><th>' + T(C, 'Minutes') + '</th><th>' + T(C, 'Grade') + '</th></tr></thead><tbody>' +
        VQ.q.slice(0, 15).map(x => '<tr class="' + (x.grade === 'listen again' ? 'sm12-slow' : '') + '"><td dir="auto">' + C.esc(x.title) + '</td><td>' + x.flags + '</td><td>' + x.minutes + '</td><td>' + T(C, x.grade) + '</td></tr>').join('') + '</tbody></table>') + '</section>';
  }
  X.addView('x-voiceq', { title:'Voice studio queue', draw:drawVoice });
  X.addCommand({ lab:'Voice studio: next lesson to narrate and narration quality', group:'Go', run:() => { const C = X.ctx(); if (C) { VQ.next = null; VQ.err = ''; VQ.done = ''; C.setView('x-voiceq'); } } });

  // ---------------------------------------------------------------- 430 roll back the last Worker deploy
  const ROLL = 'https://github.com/amrabdelgawad1/portal-backups/actions/workflows/rollback-assistant-worker.yml';
  X.addView('x-rollback', { title:'Roll back the last deploy', draw:(panel, C) => {
    panel.innerHTML = '<section class="as-grp"><h3>' + T(C, 'Roll back the last deploy') + '</h3><p>' + T(C, 'If Atlas started acting up after an update, this puts the Atlas Worker back to the version before it. Your data and chats are not touched, and the next update puts the newest version back.') + '</p>' +
      '<ol><li>' + T(C, 'Open the roll back page on GitHub.') + '</li><li>' + T(C, 'Press Run workflow, then the green Run workflow button. Leave the boxes empty to go back one version.') + '</li><li>' + T(C, 'Wait about a minute, then reload Atlas.') + '</li></ol>' +
      '<p><a class="as-btn" href="' + ROLL + '" target="_blank" rel="noopener">' + T(C, 'Open the roll back page') + '</a></p></section>';
  } });
  X.addCommand({ lab:'Roll back the last Atlas deploy', group:'Go', run:() => { const C = X.ctx(); if (C) C.setView('x-rollback'); } });

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-sm12]'); if (!b) return;
    const C = X.ctx && X.ctx(); if (!C) return;
    const k = b.dataset.sm12;
    if (k === 'hrefresh') { HM.busy = true; drawHome(C.panel, C); call(C, '/home/refresh', 'POST').then(j => { HM.data = Object.assign({}, HM.data, { brief:j.brief }); HM.err = ''; }).catch(er => { HM.err = er.message; }).finally(() => { HM.busy = false; if (C.S.view === 'x-home') drawHome(C.panel, C); }); }
    else if (k === 'cvgo') canvasRewrite(C);
    else if (k === 'cvundo') { const prev = CV.undo.pop(); if (prev != null) { const d = cvGet(); cvSet({ title:d.title, text:prev }); } drawCanvas(C.panel, C); }
    else if (k === 'cvcopy') { const t = (document.getElementById('sm12CX') || {}).value || ''; try { navigator.clipboard.writeText(t); b.textContent = C.tr('Copied'); } catch (_) {} }
    else if (k === 'find') runFind(C);
    else if (k === 'vfront') { const g = b.dataset.g; call(C, '/voice-next', 'POST', { group:g }).then(() => { VQ.done = C.tr('Moved to the front:') + ' ' + g; VQ.next = null; }).catch(er => { VQ.err = er.message; }).finally(() => { if (C.S.view === 'x-voiceq') drawVoice(C.panel, C); }); }
  });

  function putAsk(text){
    const C = X.ctx && X.ctx(); if (!C) return;
    C.setView('talk');
    setTimeout(() => { const t = C.ask || C.q('#asAsk') || C.q('textarea'); if (!t) return; t.value = text; t.focus(); try { t.setSelectionRange(t.value.length, t.value.length); } catch (_) {} if (C.grow) C.grow(); }, 0);
  }
  [['Job alerts that fit me', 'my job alerts'], ['Set the job alert bar', 'job alerts above 70'], ['Opening rule test results', 'prompt test'], ['Ask again without the saved answer', 'fresh: ']]
    .forEach(([lab, text]) => X.addCommand({ lab, group:'Do', run:() => putAsk(text) }));
})();
