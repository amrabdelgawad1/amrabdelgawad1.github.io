// Atlas smartness, page side (Dec 20 2026, the top 10 picks from "Atlas idea bank, part 2").
// Shows what the Worker now does on every answer: two answers and a judge on hard questions (210), links opened before they
// show and sums worked out again (217, 302), the people named (259), and deep research steps (314). Adds the Research
// switch beside Send, and three views in Ctrl K: People cards (259), Live call helper (470) and Smart settings with the
// units forecast (413) and the model scoreboard (241). Loaded after assistant-extras.js and before assistant.js.
(function () {
  'use strict';
  const X = window.AtlasX; if (!X) return;
  const DUEL = 'as-duel';
  // Dec 24 2026: off unless he turns it on, because writing two answers holds the first word back for many seconds
  const getDuel = () => { try { return localStorage.getItem(DUEL) || 'off'; } catch (_) { return 'off'; } };
  const setDuel = v => { try { localStorage.setItem(DUEL, v); } catch (_) {} };

  (function(){
    const L = window.AppLang; if (!L || !L.AR) return;
    Object.assign(L.AR, Object.assign({
      'Research':'بحث', 'Deep research: many searches, full pages read, a report with sources':'بحث معمّق: عمليات بحث كثيرة وقراءة صفحات كاملة وتقرير بالمصادر',
      'Planning the searches…':'أخطط لعمليات البحث…', 'Searching the web…':'أبحث على الإنترنت…', 'Reading pages':'أقرأ الصفحات', 'Writing the report…':'أكتب التقرير…',
      'Writing two answers and keeping the better one…':'أكتب إجابتين وأحتفظ بالأفضل…', 'Two answers, kept the better one':'إجابتان، واحتفظت بالأفضل',
      'Links checked':'روابط تم فحصها', 'link taken out because it did not open':'رابط حُذف لأنه لم يفتح', 'sum fixed by the calculator':'عملية حسابية صححتها الآلة الحاسبة',
      'name or number to check':'اسم أو رقم يحتاج مراجعة', 'People cards used':'بطاقات أشخاص مستخدمة', 'Research report':'تقرير بحث', 'pages read':'صفحات مقروءة', 'searches':'عمليات بحث',
      'People cards':'بطاقات الأشخاص', 'Live call helper':'مساعد المكالمة المباشر', 'Smart settings':'إعدادات الذكاء', 'Units forecast':'توقع الوحدات',
      'Two answers on hard questions':'إجابتان للأسئلة الصعبة', 'Hard questions only':'الأسئلة الصعبة فقط', 'Every deep answer':'كل إجابة عميقة', 'Off':'إيقاف',
      'Next question to ask':'السؤال التالي', 'Call notes':'ملاحظات المكالمة', 'Suggest now':'اقترح الآن', 'Use it':'استخدمه', 'Clear notes':'امسح الملاحظات',
      'Who are you talking to?':'مع من تتكلم؟', 'Seller':'بائع', 'Buyer':'مشتري', 'Client':'عميل', 'Other':'آخر', 'Forget this card':'انسَ هذه البطاقة',
      'Open promises':'وعود مفتوحة', 'Wants':'يريد', 'Last talk':'آخر حديث', 'Contact book':'دفتر الأسماء', 'Search people':'ابحث عن شخص', 'Model scoreboard':'لوحة نتائج النماذج',
    }, L.AR));
  })();

  async function call(C, path, body){
    const tk = await C.token();
    let r; try { r = await fetch(C.API + path, body ? { method:'POST', headers:{ 'Content-Type':'application/json', Authorization:'Bearer ' + tk }, body:JSON.stringify(body) } : { headers:{ Authorization:'Bearer ' + tk } }); }
    catch (_) { throw new Error(C.tr('Atlas couldn’t be reached. Check your internet, then try again.')); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error ? C.tr(String(j.error).replace(/^bad:\s*/, '')) + (j.hint ? ' ' + C.tr(j.hint) : '') : C.tr('That didn’t work. Try again in a minute.'));
    return j;
  }
  const day = iso => { if (!iso) return ''; const d = new Date(iso); return isNaN(d) ? String(iso).slice(0, 10) : d.toLocaleDateString(undefined, { month:'short', day:'numeric' }); };

  // a little style for the new pieces, in the portal's own colours
  const css = document.createElement('style');
  css.textContent = '.sm-line{font-size:.8rem;opacity:.85;margin:.35rem 0 0;display:flex;flex-wrap:wrap;gap:.35rem .8rem;align-items:center}.sm-line b{font-weight:600}' +
    '.sm-live{font-size:.82rem;opacity:.8;margin:.2rem 0 .4rem}.sm-rs.is-on{outline:2px solid currentColor;outline-offset:1px}' +
    '.sm-rs{margin-inline-end:.35rem;font-size:.78rem;padding:.3rem .6rem;border-radius:999px;border:1px solid currentColor;background:transparent;color:inherit;cursor:pointer;opacity:.75}.sm-rs.is-on{opacity:1}' +
    '.sm-q{font-size:1.15rem;font-weight:600;line-height:1.4;margin:.4rem 0}.sm-card{border:1px solid var(--p-line,rgba(127,127,127,.3));border-radius:12px;padding:.7rem .8rem;margin:.5rem 0}' +
    '.sm-card h4{margin:0 0 .25rem;font-size:.95rem}.sm-card p{margin:.15rem 0;font-size:.85rem}.sm-row{display:flex;gap:.5rem;flex-wrap:wrap;align-items:center}';
  document.head.appendChild(css);

  // ---------------------------------------------------------------- Research switch beside Send
  const R = { on:false };
  function drawSwitch(C){
    const send = C.q('#asSend'); if (!send || C.q('.sm-rs')) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'sm-rs'; b.textContent = C.tr('Research'); b.title = C.tr('Deep research: many searches, full pages read, a report with sources');
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => { R.on = !R.on; b.classList.toggle('is-on', R.on); b.setAttribute('aria-pressed', String(R.on)); if (C.ask) C.ask.focus(); });
    send.parentNode.insertBefore(b, send);
  }
  function resetSwitch(){ R.on = false; const C = X.ctx && X.ctx(); const b = C && C.q('.sm-rs'); if (b) { b.classList.remove('is-on'); b.setAttribute('aria-pressed', 'false'); } }

  // ---------------------------------------------------------------- stream events
  const STAGE = { plan:'Planning the searches…', search:'Searching the web…', read:'Reading pages', write:'Writing the report…' };
  function liveLine(C, ans, text){
    const last = C.msgsEl && C.msgsEl.lastElementChild; if (!last) return;
    let el = last.querySelector('.sm-live');
    if (!text) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('p'); el.className = 'sm-live'; const bub = last.querySelector('.as-bub'); if (bub) bub.parentNode.insertBefore(el, bub); else last.appendChild(el); }
    el.textContent = text;
  }
  function onEvent(j, ans, setState){
    const C = X.ctx && X.ctx(), T = s => C ? C.tr(s) : s;
    const sm = () => (ans.smart = ans.smart || {});
    if (j.duel) {
      if (j.duel.state === 'two') { setState('thinking', 'Writing two answers and keeping the better one…'); if (C) liveLine(C, ans, T('Writing two answers and keeping the better one…')); }
      else if (j.duel.by) { sm().duel = { by:String(j.duel.by), other:String(j.duel.other || ''), why:String(j.duel.why || '').slice(0, 240) }; if (C) liveLine(C, ans, ''); }
      else if (C) liveLine(C, ans, '');
      return true;
    }
    if (j.research) {
      const r = j.research;
      if (r.stage === 'done') { sm().research = { pages:+r.pages || 0, queries:(r.queries || []).slice(0, 6).map(String) }; if (C) liveLine(C, ans, ''); return true; }
      const label = T(STAGE[r.stage] || 'Thinking…') + (r.stage === 'read' && r.of ? ' ' + (r.n || 0) + '/' + r.of : '') + (r.stage === 'search' && r.queries ? ': ' + r.queries.slice(0, 3).join(' · ') : '');
      setState('thinking', STAGE[r.stage] || 'Thinking…');
      if (C) liveLine(C, ans, label);
      return true;
    }
    if (j.facts) { sm().facts = { links:+j.facts.links || 0, removed:(j.facts.removed || []).slice(0, 6).map(String), math:+j.facts.math || 0, names:+j.facts.names || 0 }; return true; }
    if (j.people) { sm().people = (j.people || []).slice(0, 3).map(String); return true; }
    return false;
  }

  // ---------------------------------------------------------------- what shows under an answer
  X.hook('msg', m => {
    const s = m && m.smart; if (!s || m.role !== 'assistant') return '';
    const C = X.ctx && X.ctx(); if (!C) return '';
    const T = x => C.esc(C.tr(x)), E = C.esc, bits = [];
    if (s.research) bits.push('<span><b>' + T('Research report') + '</b>: ' + s.research.pages + ' ' + T('pages read') + ', ' + s.research.queries.length + ' ' + T('searches') + '</span>');
    if (s.duel) bits.push('<span title="' + E(s.duel.why) + '"><b>' + T('Two answers, kept the better one') + '</b>: <span translate="no">' + E(s.duel.by) + '</span>' + (s.duel.why ? ' (' + E(s.duel.why) + ')' : '') + '</span>');
    const f = s.facts;
    if (f) {
      if (f.links) bits.push('<span>' + T('Links checked') + ': ' + f.links + '</span>');
      if (f.removed.length) bits.push('<span>' + f.removed.length + ' ' + T('link taken out because it did not open') + '</span>');
      if (f.math) bits.push('<span>' + f.math + ' ' + T('sum fixed by the calculator') + '</span>');
      if (f.names) bits.push('<span>' + f.names + ' ' + T('name or number to check') + '</span>');
    }
    if (s.people && s.people.length) bits.push('<span>' + T('People cards used') + ': <span translate="no">' + E(s.people.join(', ')) + '</span></span>');
    return bits.length ? '<p class="sm-line">' + bits.join('') + '</p>' : '';
  });

  // ---------------------------------------------------------------- People cards
  const P = { list:null, err:'', q:'' };
  async function loadPeople(C){ P.err = ''; try { P.list = (await call(C, '/people')).people || []; } catch (e) { P.err = e.message; P.list = []; } if (C.S.view === 'x-people') drawPeople(C.panel, C); }
  function drawPeople(panel, C){
    const T = s => C.esc(C.tr(s)), E = C.esc;
    if (P.list == null) { panel.innerHTML = '<p class="as-none">' + T('Loading…') + '</p>'; loadPeople(C); return; }
    const q = P.q.trim().toLowerCase(), rows = P.list.filter(p => !q || (p.name + ' ' + (p.about || '')).toLowerCase().includes(q));
    panel.innerHTML = '<section class="as-grp"><h3>' + T('People cards') + ' <span>' + P.list.length + '</span></h3>' +
      '<p class="am-hint">' + T('One card for each person you talk about with Atlas, made from your chats once they go quiet, with your contact book joined in. Atlas reads a card when you name the person.') + '</p>' +
      '<input class="am-input" data-sm-pq type="search" placeholder="' + T('Search people') + '" value="' + E(P.q) + '" style="width:100%">' + (P.err ? '<p class="as-err">' + E(P.err) + '</p>' : '') + '</section>' +
      '<section class="as-grp">' + (rows.length ? rows.map(p => '<div class="sm-card"><h4 translate="no">' + E(p.name) + (p.about ? ' <span class="am-hint">· ' + E(p.about) + '</span>' : '') + '</h4>' +
        (p.last ? '<p><b>' + T('Last talk') + '</b> ' + E(day(p.last.at)) + ': ' + E(p.last.text) + '</p>' : '') +
        (p.wants ? '<p><b>' + T('Wants') + '</b>: ' + E(p.wants) + '</p>' : '') +
        (p.promises && p.promises.length ? '<p><b>' + T('Open promises') + '</b>:</p><ul class="am-steps">' + p.promises.map(x => '<li>' + E(x.text) + ' <span class="am-hint">(' + E(day(x.at)) + ')</span></li>').join('') + '</ul>' : '') +
        (p.contact ? '<p><b>' + T('Contact book') + '</b>: ' + E([p.contact.company, p.contact.role, p.contact.next_step && (C.tr('next step') + ' ' + p.contact.next_step + (p.contact.next_due ? ' ' + C.tr('by') + ' ' + day(p.contact.next_due) : ''))].filter(Boolean).join(', ')) + '</p>' : '') +
        (p.notes && p.notes.length ? '<p class="am-hint">' + E(p.notes.slice(0, 2).join(' · ')) + '</p>' : '') +
        (p.fromContacts ? '' : '<button type="button" class="as-pill" data-sm="forget" data-name="' + E(p.name) + '">' + T('Forget this card') + '</button>') + '</div>').join('')
        : '<p class="am-hint">' + T(P.list.length ? 'No one matches.' : 'No cards yet. They appear after you talk about people in a chat and it goes quiet for 30 minutes.') + '</p>') + '</section>';
  }

  // ---------------------------------------------------------------- Live call helper
  const K = (() => { let s = {}; try { s = JSON.parse(sessionStorage.getItem('sm-call') || '{}'); } catch (_) {} return { notes:s.notes || '', kind:s.kind || 'seller', asked:s.asked || [], sug:null, busy:false, err:'', lastSent:'', lastAt:0, timer:null }; })();
  const keep = () => { try { sessionStorage.setItem('sm-call', JSON.stringify({ notes:K.notes, kind:K.kind, asked:K.asked.slice(-12) })); } catch (_) {} };
  async function suggest(C, force){
    if (K.busy) return;
    const n = K.notes.trim();
    if (n.length < 10) return;
    if (!force && (Math.abs(n.length - K.lastSent.length) < 25 && n.slice(0, 40) === K.lastSent.slice(0, 40) || Date.now() - K.lastAt < 8000)) return;
    K.busy = true; K.err = ''; K.lastSent = n; K.lastAt = Date.now(); drawSug(C);
    try { K.sug = await call(C, '/call-next', { notes:n, kind:K.kind, asked:K.asked }); if (K.sug && K.sug.question) K.asked = K.asked.concat(K.sug.question).slice(-12); keep(); }
    catch (e) { K.err = e.message; }
    K.busy = false; drawSug(C);
  }
  function sugHtml(C){
    const T = s => C.esc(C.tr(s)), E = C.esc, s = K.sug;
    if (K.err) return '<p class="as-err">' + E(K.err) + '</p>';
    if (!s) return '<p class="am-hint">' + T(K.busy ? 'Thinking about the next question…' : 'Type notes as you talk. A suggestion appears a few seconds after you stop typing.') + '</p>';
    return '<div class="sm-card"><h4>' + T('Next question to ask') + (s.stage ? ' <span class="am-hint">· ' + E(s.stage) + '</span>' : '') + (K.busy ? ' <span class="am-hint">· ' + T('updating…') + '</span>' : '') + '</h4>' +
      '<p class="sm-q">' + E(s.question) + '</p>' + (s.why ? '<p class="am-hint">' + E(s.why) + '</p>' : '') + (s.warn ? '<p class="as-err">' + E(s.warn) + '</p>' : '') +
      '<div class="sm-row"><button type="button" class="as-pill" data-sm="use" data-q="' + E(s.question) + '">' + T('Use it') + '</button></div>' +
      (s.also && s.also.length ? '<ul class="am-steps">' + s.also.map(a => '<li>' + E(a) + ' <button type="button" class="as-pill" data-sm="use" data-q="' + E(a) + '">' + T('Use it') + '</button></li>').join('') + '</ul>' : '') +
      (s.refs && s.refs.length ? '<p class="am-hint">' + T('From') + ': <span translate="no">' + E(s.refs.join(', ')) + '</span></p>' : '') + '</div>';
  }
  function drawSug(C){ const el = C.panel.querySelector('[data-sm-sug]'); if (el && C.S.view === 'x-call') el.innerHTML = sugHtml(C); }
  function drawCall(panel, C){
    const T = s => C.esc(C.tr(s)), E = C.esc;
    panel.innerHTML = '<section class="as-grp"><h3>' + T('Live call helper') + '</h3>' +
      '<p class="am-hint">' + T('Keep this open on a call. Type rough notes as the other person talks, and Atlas suggests your next question from your own scripts. Nothing is sent to anyone.') + '</p>' +
      '<div class="sm-row"><label>' + T('Who are you talking to?') + ' <select class="am-input" data-sm-kind>' + ['seller', 'buyer', 'client', 'other'].map(k => '<option value="' + k + '"' + (K.kind === k ? ' selected' : '') + '>' + T(k[0].toUpperCase() + k.slice(1)) + '</option>').join('') + '</select></label>' +
      '<button type="button" class="as-pill" data-sm="now">' + T('Suggest now') + '</button><button type="button" class="as-pill" data-sm="clear">' + T('Clear notes') + '</button></div>' +
      '<textarea class="am-input" data-sm-notes rows="9" placeholder="' + T('Call notes') + '" style="width:100%;margin-top:8px">' + E(K.notes) + '</textarea></section>' +
      '<section class="as-grp" data-sm-sug>' + sugHtml(C) + '</section>';
  }

  // ---------------------------------------------------------------- Smart settings, units forecast, scoreboard
  const G = { fc:null, sb:null, err:'' };
  async function loadSmart(C){
    G.err = '';
    const [fc, sb] = await Promise.all([call(C, '/forecast').catch(e => { G.err = e.message; return null; }), call(C, '/scoreboard').catch(() => null)]);
    G.fc = fc || {}; G.sb = sb || { topics:{} };
    if (C.S.view === 'x-smart') drawSmart(C.panel, C);
  }
  function drawSmart(panel, C){
    const T = s => C.esc(C.tr(s)), E = C.esc, d = getDuel();
    if (!G.fc) { panel.innerHTML = '<p class="as-none">' + T('Loading…') + '</p>'; loadSmart(C); return; }
    const f = G.fc, n = v => Number(v || 0).toLocaleString('en-US');
    const fcHtml = f.limit ? '<ul class="am-stats"><li class="am-stat ' + (f.out ? 'is-warn' : 'is-ok') + '"><i></i><b>' + T(f.out ? 'May run out today' : 'Should last today') + '</b><span>' +
      T('Used so far') + ' ' + n(f.used) + ' · ' + T('expected by 2:00 AM') + ' ' + n(f.total) + ' ' + T('of') + ' ' + n(f.limit) + '</span></li></ul>' +
      (f.noon ? '<p class="am-hint">' + T('Noon forecast') + ': ' + n(f.noon.total) + (f.noon.out ? ' (' + T('Atlas is saving the Quick brain for photos and short questions today') + ')' : '') + '</p>' : '') +
      '<p class="am-hint">' + T('Atlas learns from each day how much is usually used by noon (') + f.days + ' ' + T('days so far). ') + T(f.note || '') + '</p>' : '<p class="am-hint">' + E(G.err || C.tr('No forecast yet.')) + '</p>';
    const topics = Object.entries((G.sb && G.sb.topics) || {}).filter(([t]) => t !== 'all');
    const sbHtml = topics.length ? topics.map(([t, rows]) => '<p><b>' + E(t.replace('_', ' and ')) + '</b>: <span translate="no">' + rows.slice(0, 3).map(r => E(r.model) + ' ' + r.score + '% (' + r.wins + '/' + (r.wins + r.losses) + ')').join(' · ') + '</span></p>').join('')
      : '<p class="am-hint">' + T('No results yet. It fills in from second-brain checks, two-answer picks, the nightly test and your thumbs.') + '</p>';
    panel.innerHTML = '<section class="as-grp"><h3>' + T('Two answers on hard questions') + '</h3><p class="am-hint">' + T('Two free brains answer, a third picks the better one. Hard questions take a few seconds longer.') + '</p><div class="sm-row">' +
      [['hard', 'Hard questions only'], ['always', 'Every deep answer'], ['off', 'Off']].map(([v, l]) => '<button type="button" class="as-pill' + (d === v ? ' is-on' : '') + '" data-sm="duel" data-v="' + v + '" aria-pressed="' + (d === v) + '">' + T(l) + '</button>').join('') + '</div></section>' +
      '<section class="as-grp"><h3>' + T('Units forecast') + '</h3>' + fcHtml + '</section>' +
      '<section class="as-grp"><h3>' + T('Model scoreboard') + '</h3><p class="am-hint">' + T('Atlas asks the brain that does best on each kind of question first.') + '</p>' + sbHtml +
      '<button type="button" class="as-pill" data-sm="re">' + T('Refresh') + '</button></section>';
  }

  // ---------------------------------------------------------------- clicks and typing
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-sm]'); if (!b) return;
    const C = X.ctx(); if (!C) return;
    const a = b.dataset.sm;
    if (a === 'forget') {
      const name = b.dataset.name;
      if (!confirm(C.tr('Forget the card for') + ' ' + name + '?')) return;
      call(C, '/people/forget', { name }).then(() => { P.list = P.list.filter(p => p.name !== name); drawPeople(C.panel, C); }).catch(er => { P.err = er.message; drawPeople(C.panel, C); });
    }
    else if (a === 'now') suggest(C, true);
    else if (a === 'clear') { K.notes = ''; K.asked = []; K.sug = null; K.lastSent = ''; keep(); drawCall(C.panel, C); }
    else if (a === 'use') { const qq = b.dataset.q; K.notes = (K.notes.replace(/\s+$/, '') + '\nQ: ' + qq + '\nA: ').replace(/^\n/, ''); if (!K.asked.includes(qq)) K.asked.push(qq); keep(); drawCall(C.panel, C); const t = C.panel.querySelector('[data-sm-notes]'); if (t) { t.focus(); t.selectionStart = t.selectionEnd = t.value.length; } }
    else if (a === 'duel') { setDuel(b.dataset.v); drawSmart(C.panel, C); }
    else if (a === 're') { G.fc = null; drawSmart(C.panel, C); }
  });
  document.addEventListener('input', e => {
    const C = X.ctx && X.ctx(); if (!C) return;
    if (e.target.matches('[data-sm-notes]')) { K.notes = e.target.value; keep(); clearTimeout(K.timer); K.timer = setTimeout(() => suggest(C, false), 3000); }
    else if (e.target.matches('[data-sm-pq]')) { P.q = e.target.value; const pos = e.target.selectionStart; drawPeople(C.panel, C); const i = C.panel.querySelector('[data-sm-pq]'); if (i) { i.focus(); try { i.setSelectionRange(pos, pos); } catch (_) {} } }
  });
  document.addEventListener('change', e => { if (e.target.matches('[data-sm-kind]')) { K.kind = e.target.value; keep(); } });

  X.addView('x-people', { title:'People cards', draw:drawPeople });
  X.addView('x-call', { title:'Live call helper', draw:drawCall });
  X.addView('x-smart', { title:'Smart settings', draw:drawSmart });
  X.addCommand({ lab:'People cards', group:'Go', run:() => { const C = X.ctx(); if (C) { P.list = null; C.setView('x-people'); } } });
  X.addCommand({ lab:'Live call helper', group:'Go', run:() => { const C = X.ctx(); if (C) C.setView('x-call'); } });
  X.addCommand({ lab:'Smart settings and units forecast', group:'Go', run:() => { const C = X.ctx(); if (C) { G.fc = null; C.setView('x-smart'); } } });
  X.addCommand({ lab:'Deep research for the next question', group:'Do', run:() => { const C = X.ctx(); if (!C) return; C.setView('talk'); setTimeout(() => { drawSwitch(C); const b = C.q('.sm-rs'); if (b && !R.on) b.click(); }, 0); } });
  const LAB = { hard:'hard questions only', always:'every deep answer', off:'off' };
  ['hard', 'always', 'off'].forEach(v => X.addCommand({ lab:'Two answers: ' + LAB[v], group:'Settings', run:() => { setDuel(v); const C = X.ctx(); if (C && C.toast) C.toast(C.tr('Two answers is now') + ' ' + C.tr(LAB[v])); } }));
  X.hook('init', C => { drawSwitch(C); });

  window.AtlasSmart = {
    duel:getDuel,
    // the Research switch counts for one question, then turns itself off
    mode(text){ const on = R.on || /^\s*(deep\s+)?research\s*[:\-]\s*\S/i.test(String(text || '')); if (R.on) setTimeout(resetSwitch, 0); return on ? 'research' : undefined; },
    onEvent,
  };
})();
