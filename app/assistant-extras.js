// Atlas extras (Dec 18 2026): "What Atlas knows about you", the practice coach, and the answer double-check switch.
// Plugs into assistant-x40.js as views x-knows and x-coach, with commands in Ctrl K.
(function () {
  const X = window.AtlasX; if (!X) return;
  const CHECK = 'as-check';
  const getCheck = () => { try { return localStorage.getItem(CHECK) || 'important'; } catch (_) { return 'important'; } };
  const setCheck = v => { try { localStorage.setItem(CHECK, v); } catch (_) {} };
  async function call(C, path, body){
    const tk = await C.token();
    let r; try { r = await fetch(C.API + path, body ? { method:'POST', headers:{ 'Content-Type':'application/json', Authorization:'Bearer ' + tk }, body:JSON.stringify(body) } : { headers:{ Authorization:'Bearer ' + tk } }); }
    catch (_) { throw new Error(C.tr('Atlas couldn’t be reached. Check your internet, then try again.')); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error ? C.tr(String(j.error).replace(/^bad:\s*/, '')) + (j.hint ? ' ' + C.tr(j.hint) : '') : C.tr('That didn’t work. Try again in a minute.'));
    return j;
  }
  const ago = iso => { const d = Math.round((Date.now() - Date.parse(iso)) / 864e5); return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d + ' days ago'; };

  // ---------- What Atlas knows about you
  const K = { data:null, err:'', busy:false };
  async function loadKnows(C){
    if (K.busy) return; K.busy = true; K.err = '';
    try { K.data = await call(C, '/knows'); } catch (e) { K.err = e.message; }
    K.busy = false; if (C.S.view === 'x-knows') drawKnows(C.panel, C);
  }
  function drawKnows(panel, C){
    const T = s => C.esc(C.tr(s)), E = C.esc;
    if (!K.data) { panel.innerHTML = '<p class="as-none">' + (K.err ? E(K.err) : T('Loading…')) + '</p>'; if (!K.err) loadKnows(C); return; }
    const k = K.data, KIND = { rule:'Rule', fact:'Fact', preference:'Preference', person:'Person' };
    const list = (rows, empty) => rows.length ? '<ul class="am-stats">' + rows.map(m => '<li class="am-stat is-off"><i></i><b>' + E(m.text) + '</b><span>' + T(KIND[m.kind] || m.kind) + ' · ' + T(m.source === 'chat' ? 'from a chat' : m.source === 'seed' ? 'from setup' : 'added by you') + ' · ' + T(ago(m.at)) + '</span></li>').join('') + '</ul>' : '<p class="am-hint">' + T(empty) + '</p>';
    panel.innerHTML = '<section class="as-grp"><h3>' + T('What Atlas knows about you') + '</h3><p class="am-hint">' + T('Atlas remembers') + ' ' + k.total + ' ' + T('things') + ' (' +
      Object.entries(k.byKind || {}).map(([a, n]) => n + ' ' + T((KIND[a] || a).toLowerCase() + (n > 1 ? 's' : ''))).join(', ') + '). ' + T('If anything is wrong, fix or delete it in Memory.') + '</p>' +
      '<button type="button" class="as-pill" data-act="mem">' + T('Open Memory to fix') + '</button> <button type="button" class="as-pill" data-xk="re">' + T('Refresh') + '</button></section>' +
      '<section class="as-grp"><h3>' + T('Learned this week') + ' <span>' + k.newThisWeek.length + '</span></h3>' + list(k.newThisWeek, 'Nothing new this week.') + '</section>' +
      (k.suggested.length ? '<section class="as-grp"><h3>' + T('Waiting for your OK') + ' <span>' + k.suggested.length + '</span></h3>' + list(k.suggested, '') + '</section>' : '') +
      '<section class="as-grp"><h3>' + T('Rules it follows') + ' <span>' + k.rules.length + '</span></h3>' + list(k.rules, 'No rules yet.') + '</section>' +
      '<section class="as-grp"><h3>' + T('People') + ' <span>' + k.people.length + '</span></h3>' + list(k.people, 'No people saved yet.') + '</section>' +
      (k.unused.length ? '<section class="as-grp"><h3>' + T('Never used in a month (maybe out of date)') + ' <span>' + k.unused.length + '</span></h3>' + list(k.unused, '') + '</section>' : '') +
      (k.lessons.waiting.length ? '<section class="as-grp"><h3>' + T('Lessons from thumbs-down waiting for you') + ' <span>' + k.lessons.waiting.length + '</span></h3><ul class="am-steps">' + k.lessons.waiting.map(l => '<li>' + E(l.rule) + '</li>').join('') + '</ul><p class="am-hint">' + T('Turn them on or off in Tools, Learn.') + '</p></section>' : '');
  }

  // ---------- Practice coach
  const P = { rep:null, hist:null, err:'', busy:false, text:'' };
  async function loadHist(C){ try { P.hist = (await call(C, '/coach')).items || []; } catch (_) { P.hist = []; } if (C.S.view === 'x-coach') drawCoach(C.panel, C); }
  async function runCoach(C, body){
    if (P.busy) return; P.busy = true; P.err = ''; drawCoach(C.panel, C);
    try { P.rep = await call(C, '/coach', body); P.hist = null; } catch (e) { P.err = e.message; }
    P.busy = false; if (C.S.view === 'x-coach') drawCoach(C.panel, C);
  }
  function drawCoach(panel, C){
    const T = s => C.esc(C.tr(s)), E = C.esc, r = P.rep;
    const repHtml = !r ? '' : '<section class="as-grp"><h3>' + E(r.title) + ' <span>' + r.score + '/100</span></h3>' + (r.note ? '<p class="am-hint">' + E(r.note) + '</p>' : '') +
      '<ul class="am-stats">' + r.areas.map(a => '<li class="am-stat ' + (a.score >= 15 ? 'is-ok' : a.score >= 10 ? 'is-warn' : 'is-down') + '"><i></i><b>' + T(a.name) + ' · ' + a.score + '/20</b><span>' + E(a.note) + '</span></li>').join('') + '</ul>' +
      (r.did_well.length ? '<h4 class="am-hsub">' + T('Did well') + '</h4><ul class="am-steps">' + r.did_well.map(x => '<li>' + E(x) + '</li>').join('') + '</ul>' : '') +
      (r.fix.length ? '<h4 class="am-hsub">' + T('Fix next time') + '</h4><ul class="am-steps">' + r.fix.map(x => '<li>' + E(x) + '</li>').join('') + '</ul>' : '') +
      '<h4 class="am-hsub">' + T('Your three drills') + '</h4>' + r.drills.map((d, i) => '<div class="am-gstep"><b class="n">' + (i + 1) + '</b><div><b>' + E(d.title) + '</b><p class="am-hint">' + E(d.how) + '</p>' + (d.line ? '<p><i>“' + E(d.line) + '”</i></p>' : '') + '</div></div>').join('') +
      (r.script_line ? '<p class="am-hint">' + T('From your scripts') + ': <i>“' + E(r.script_line) + '”</i></p>' : '') +
      (r.refs && r.refs.length ? '<p class="am-hint">' + T('Scored against') + ': <span translate="no">' + E(r.refs.join(', ')) + '</span></p>' : '') + '</section>';
    const hist = P.hist == null ? '<p class="as-none">' + T('Loading…') + '</p>' : P.hist.length ? '<ul class="am-stats">' + P.hist.map(h => '<li class="am-stat ' + (h.score >= 75 ? 'is-ok' : h.score >= 50 ? 'is-warn' : 'is-down') + '"><i></i><b>' + E(h.title) + ' · ' + (h.score != null ? h.score : '?') + '/100</b><span>' + T(ago(h.at)) + '</span></li>').join('') + '</ul>' : '<p class="am-hint">' + T('No calls scored yet.') + '</p>';
    panel.innerHTML = '<section class="as-grp"><h3>' + T('Practice coach') + '</h3><p class="am-hint">' + T('Do a role-play in Talk (ask Atlas to play a seller), then come here and press Coach this chat. Or paste a call transcript. Atlas scores you against your own scripts and courses and gives you three drills.') + '</p>' +
      '<button type="button" class="as-pill" data-xk="chat"' + (C.S.chatId && !P.busy ? '' : ' disabled') + '>' + T('Coach this chat') + '</button>' +
      (C.S.chatId ? '' : ' <span class="am-hint">' + T('Open the role-play chat first.') + '</span>') +
      '<textarea class="am-input" data-xk-text rows="5" placeholder="' + T('Or paste a transcript here') + '" style="width:100%;margin-top:10px">' + E(P.text) + '</textarea>' +
      '<button type="button" class="as-pill" data-xk="paste"' + (P.busy ? ' disabled' : '') + '>' + T('Coach this transcript') + '</button>' +
      (P.busy ? '<p class="as-none">' + T('Scoring the call…') + '</p>' : '') + (P.err ? '<p class="as-err">' + E(P.err) + '</p>' : '') + '</section>' + repHtml +
      '<section class="as-grp"><h3>' + T('Your scored calls') + '</h3>' + hist + '</section>';
    if (P.hist == null) loadHist(C);
  }

  // clicks inside the two views
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-xk]'); if (!b) return;
    const C = X.ctx(); if (!C) return;
    const a = b.dataset.xk;
    if (a === 're') { K.data = null; drawKnows(C.panel, C); }
    else if (a === 'chat') runCoach(C, { chat_id:C.S.chatId });
    else if (a === 'paste') { const t = C.panel.querySelector('[data-xk-text]'); P.text = t ? t.value : ''; if (P.text.trim().length < 40) { P.err = C.tr('Paste a longer transcript first.'); drawCoach(C.panel, C); } else runCoach(C, { transcript:P.text }); }
  });

  X.addView('x-knows', { title:'What Atlas knows', draw:drawKnows });
  X.addView('x-coach', { title:'Practice coach', draw:drawCoach });
  X.addCommand({ lab:'What Atlas knows about you', group:'Go', run:() => { const C = X.ctx(); if (C) { K.data = null; C.setView('x-knows'); } } });
  X.addCommand({ lab:'Practice coach', group:'Go', run:() => { const C = X.ctx(); if (C) C.setView('x-coach'); } });
  const LAB = { important:'important answers only', always:'every answer', off:'off' };
  ['important', 'always', 'off'].forEach(v => X.addCommand({ lab:'Answer double-check: ' + LAB[v], group:'Settings', run:() => { setCheck(v); const C = X.ctx(); if (C && C.toast) C.toast(C.tr('Double-check is now') + ' ' + C.tr(LAB[v])); } }));
  X.getCheck = getCheck;
})();
