// Atlas Helpers, part 4 (Dec 16 2026): "Everyday". Amr only, plugged into assistant-helpers2.js like part 3.
//   Ideas 31 to 40 of the 40 Atlas upgrades, on the page side:
//   templates (saved prompts in one tap), compare two things, teach me (a short lesson and a quiz), translate and polish,
//   a 25 minute focus timer, the daily learning card, people (his networking contacts), notes (offline notes and quick
//   capture, synced to his Library) and recent saves (undo any save from the last 24 hours).
//   Every save waits for Confirm, and every save is logged in assistant_actions so Recent saves can undo it.
//   Nothing here sends, posts or pays. Compare, Teach me and the learning card run on the Atlas server.
(function(){
  'use strict';
  const X = window.AtlasHelpers2; if (!X) return;
  let A = null, C = null, H = null;
  const e = s => C.esc(s), t = s => C.tr(s);
  const K = { tpl:null, people:null, ment:null, pq:'', open:null, notes:null, undo:null, quiz:{}, loaded:{}, edit:{}, err:{} };
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo' }).format(new Date());
  const lsGet = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (_) { return null; } };
  const lsSet = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
  const QKEY = 'atlas-notes-queue', FKEY = 'atlas-kit-focus', CKEY = 'atlas-kit-card';
  const db = () => C.db();
  const sb = p => C.safe(p);
  const ago = iso => { if (!iso) return ''; const d = Math.floor((Date.now() - new Date(iso).getTime()) / 864e5); return d <= 0 ? t('today') : d === 1 ? t('yesterday') : d + ' ' + t('days ago'); };
  const dayAgo = day => { if (!day) return ''; const d = Math.round((Date.parse(today() + 'T12:00:00Z') - Date.parse(String(day).slice(0, 10) + 'T12:00:00Z')) / 864e5); return d <= 0 ? t('today') : d === 1 ? t('yesterday') : d + ' ' + t('days ago'); };
  const cut = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
  const okUrl = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch (_) { return ''; } };
  const helperErr = msg => /^which helper\??$/i.test(String(msg || '').trim()) ? t('This one isn’t switched on yet on the Atlas server. It starts working once the server update goes live.') : msg;
  const confirmHere = ref => H.confirm && H.confirm.kind === 'h4' && H.confirm.ref === ref ? A.confirmBox() : '';
  const ask = (ref, head, lines, run) => { H.confirm = { kind:'h4', ref, head, lines:lines.filter(Boolean), run }; A.redraw(); };
  async function logAct(kind, payload, id){ await sb(db().from('assistant_actions').insert({ kind, payload, status:'done', result:id ? { id } : {} })); }

  // ---------- the group and its tiles
  const TILES = [['templates', 'Templates'], ['compare', 'Compare'], ['teach', 'Teach me'], ['translate', 'Translate'], ['focus', 'Focus timer'],
    ['learncard', 'Learning card'], ['people', 'People'], ['notes', 'Notes'], ['undo', 'Recent saves']];
  const LONG = { templates:'Saved prompts in one tap', compare:'Two things side by side', teach:'A short lesson and a quiz', translate:'Arabic and English, or polish', focus:'25 minutes on one thing',
    learncard:'One thing to learn each day', people:'People you mention', notes:'Notes that work offline', undo:'Undo a save, up to a day later' };
  for (const g of X.GROUPS) g[2] = g[2].filter(h => h[0] !== 'translate');
  const at = X.GROUPS.findIndex(g => g[0] === 'drafts');
  X.GROUPS.splice(at < 0 ? X.GROUPS.length : at, 0, ['kit', 'Everyday', TILES]);
  Object.assign(X.LAB, LONG);

  const base = { init:X.init, submit:X.submit, click:X.click, input:X.input, confirm:X.confirm, leave:X.leave || (() => {}) };
  X.init = function(api){
    base.init(api); A = api; C = api.C; H = api.H;
    window.addEventListener('online', () => syncNotes());
    setTimeout(() => { syncNotes(); focusTick(); }, 1500);
  };
  X.leave = function(){ base.leave(); };

  // ======================================================================
  // 32. Templates: saved prompts, run in one tap (they go straight to Talk)
  async function loadTpl(){
    const r = await sb(db().from('assistant_templates').select('*').order('sort').order('uses', { ascending:false }).limit(200));
    K.err.templates = r.error ? t('Couldn’t load your templates. Try again in a minute.') : ''; K.tpl = r.data || []; A.redraw();
  }
  X.views.templates = () => {
    if (!K.loaded.templates) { K.loaded.templates = true; loadTpl(); }
    const ed = K.edit.tpl || {}, list = K.tpl;
    return A.hint('Prompts you use often, saved once and run in one tap. Running one sends it to Talk as if you typed it.') +
      (K.err.templates ? A.failNote(K.err.templates) : '') +
      (list == null ? '<p class="as-none">' + e(t('Loading…')) + '</p>' : list.length ? '<ul class="am-list ak-tpl">' + list.map(x => '<li><div class="am-reph"><b translate="no">' + e(x.title) + '</b><span>' +
        e(x.uses ? t('used') + ' ' + x.uses + '×' + (x.last_used ? ', ' + ago(x.last_used) : '') : t('not used yet')) + '</span></div><p class="am-hint ak-clip" translate="no">' + e(cut(x.prompt, 220)) + '</p>' +
        '<div class="as-addrow ak-row">' + A.b('data-hx-ktrun="' + x.id + '"', 'Run', 'as-go') + A.b('data-hx-ktedit="' + x.id + '"', 'Edit', 'as-link') + A.b('data-hx-ktdel="' + x.id + '"', 'Delete', 'as-link') + '</div>' +
        confirmHere('tdel:' + x.id) + '</li>').join('') + '</ul>' : '<p class="as-none">' + e(t('No templates yet. Save your first one below.')) + '</p>') +
      '<form class="as-add as-iform" data-h-form="k:tsave">' + (ed.id ? '<input type="hidden" name="id" value="' + e(ed.id) + '">' : '') +
      '<h3 class="ak-h">' + e(t(ed.id ? 'Edit template' : 'New template')) + '</h3>' +
      A.field('Name', '<input class="am-in" name="title" maxlength="80" required value="' + e(ed.title || '') + '" placeholder="' + e(t('Morning plan')) + '">') +
      A.field('Prompt', '<textarea name="prompt" rows="4" maxlength="4000" required placeholder="' + e(t('Plan my day from my tasks and calendar, three things first.')) + '">' + e(ed.prompt || '') + '</textarea>') +
      '<div class="as-itm">' + A.b('data-hx-ktlast="1"', 'Use my last question', 'as-link') + (ed.id || ed.title || ed.prompt ? A.b('data-hx-ktnew="1"', 'Clear', 'as-link') : '') + '</div>' +
      '<div class="as-addrow"><button type="submit" class="as-go">' + e(t('Save template')) + '</button></div>' + confirmHere('tsave') + '</form>';
  };
  function lastQuestion(){
    const m = ((C.S && C.S.msgs) || []).filter(x => x.role === 'user' && x.content).pop();
    return m ? String(m.content).trim() : '';
  }
  async function runTpl(x){
    sb(db().from('assistant_templates').update({ uses:(x.uses || 0) + 1, last_used:new Date().toISOString() }).eq('id', x.id));
    x.uses = (x.uses || 0) + 1; x.last_used = new Date().toISOString();
    sendToTalk(x.prompt);
  }
  // Puts text in the Talk box and sends it, as if he typed it.
  function sendToTalk(text){
    if (C.S && C.S.busy) { H.note = t('Atlas is still answering. Try again when it finishes.'); return A.redraw(); }
    const nav = document.querySelector('.as-ni[data-act=talk],.as-mi[data-act=talk]');
    if (C.S && C.S.view !== 'talk' && nav) nav.click();
    setTimeout(() => {
      const box = document.getElementById('asAsk'), form = document.getElementById('asForm');
      if (!box || !form) return;
      box.value = text; box.dispatchEvent(new Event('input', { bubbles:true }));
      if (form.requestSubmit) form.requestSubmit(); else document.getElementById('asSend').click();
    }, 60);
  }

  // ======================================================================
  // 33. Compare two things side by side (server: compare)
  X.views.compare = () => { const v = K.edit.cmp || {}; return A.hint('Paste two offers, deals, jobs or anything else, or a link for each. Atlas lines them up point by point and says which fits what matters to you. It only uses what you give it, so no made-up prices.') +
    '<form class="as-add as-iform" data-h-form="k:compare">' +
    A.field('First one (text or a link)', '<textarea name="a" rows="4" maxlength="6000" required>' + e(v.a || '') + '</textarea>') +
    A.field('Second one (text or a link)', '<textarea name="b" rows="4" maxlength="6000" required>' + e(v.b || '') + '</textarea>') +
    A.field('What matters most to you (optional)', '<input class="am-in" name="what" maxlength="300" value="' + e(v.what || '') + '" placeholder="' + e(t('Pay, hours and how close it is')) + '">') +
    '<label class="am-chk"><input type="checkbox" name="save"> ' + e(t('Keep it in Drafts')) + '</label>' + A.go('Compare them', 'compare') + '</form>' + errBox('compare') + A.resultBox('compare') + A.recent('compare', 3); };
  X.extra.compare = r => {
    const pick = r.pick === 'a' ? r.name_a : r.pick === 'b' ? r.name_b : '';
    return '<div class="am-reph"><b translate="no">' + e(r.title || 'Comparison') + '</b>' + A.copyBtn('out:compare') + '</div>' +
      (pick ? '<p class="ak-pick"><b>' + e(t('Better fit')) + ':</b> <span translate="no">' + e(pick) + '</span></p>' : '<p class="ak-pick"><b>' + e(t('It depends')) + '</b></p>') +
      (r.why ? '<p class="am-hint" translate="no">' + e(r.why) + '</p>' : '') +
      '<div class="ak-tablewrap"><table class="ak-table"><thead><tr><th></th><th translate="no">' + e(r.name_a || 'A') + '</th><th translate="no">' + e(r.name_b || 'B') + '</th></tr></thead><tbody>' +
      (r.rows || []).map(x => '<tr><th scope="row" translate="no">' + e(x.point) + '</th><td translate="no">' + e(x.a || '–') + '</td><td translate="no">' + e(x.b || '–') + '</td></tr>').join('') + '</tbody></table></div>';
  };
  // The shared resultBox shows H.err as is; swap in a plain line when the server doesn't have the helper yet.
  const errBox = id => { if (H.err[id] && /^which helper/i.test(H.err[id])) { const m = helperErr(H.err[id]); H.err[id] = ''; return A.failNote(m); } return ''; };

  // ======================================================================
  // 34. Explain like a teacher: a short lesson and a quiz (server: teach)
  X.views.teach = () => {
    const kept = K.edit.teach || '';
    return A.hint('Name a topic. Atlas teaches it as a short lesson, using your own Library notes when it has them, then quizzes you. The lesson is kept in Drafts.') +
      '<form class="as-add as-iform" data-h-form="k:teach">' +
      A.field('Topic', '<input class="am-in" name="topic" maxlength="200" required value="' + e(kept) + '" placeholder="' + e(t('How land comps work')) + '">') +
      A.field('How much you know', '<select class="as-sel" name="level"><option value="new">' + e(t('New to it')) + '</option><option value="some" selected>' + e(t('Know some')) + '</option><option value="deep">' + e(t('Know it well')) + '</option></select>') +
      A.go('Teach me', 'teach') + '</form>' + errBox('teach') + A.resultBox('teach') + A.recent('teach', 3);
  };
  X.extra.teach = r => {
    const key = r.id || r.title || 'now', got = K.quiz[key] || (K.quiz[key] = {}), quiz = r.quiz || [];
    const done = quiz.filter((q, i) => got[i] != null), right = quiz.filter((q, i) => got[i] === q.answer).length;
    return '<div class="am-reph"><b translate="no">' + e(r.title || 'Lesson') + '</b>' + A.copyBtn('out:teach') + '</div>' +
      (r.used_notes ? '<small class="am-hint">' + e(t('Uses your Library notes.')) + '</small>' : '') + A.pre(r.lesson || r.body || '') +
      (quiz.length ? '<section class="ak-quiz"><h3 class="ak-h">' + e(t('Quiz')) + (done.length === quiz.length ? ': ' + right + ' ' + t('of') + ' ' + quiz.length : '') + '</h3>' +
        quiz.map((q, i) => '<div class="ak-q"><p translate="no"><b>' + (i + 1) + '.</b> ' + e(q.q) + '</p><div class="ak-opts">' + (q.options || []).map((o, k) => {
          const picked = got[i] === k, show = got[i] != null, cls = show ? (k === q.answer ? ' is-right' : picked ? ' is-wrong' : '') : '';
          return '<button type="button" class="ak-opt' + cls + '"' + (show ? ' disabled' : '') + ' data-hx-kquiz="' + e(key) + '|' + i + '|' + k + '" translate="no">' + String.fromCharCode(65 + k) + ') ' + e(o) + '</button>';
        }).join('') + '</div>' + (got[i] != null ? '<p class="am-hint" translate="no">' + e((got[i] === q.answer ? t('Right.') : t('Not quite.')) + ' ' + (q.why || '')) + '</p>' : '') + '</div>').join('') +
        (done.length ? '<div class="as-itm">' + A.b('data-hx-kquizre="' + e(key) + '"', 'Try the quiz again', 'as-link') + '</div>' : '') + '</section>' : '');
  };

  // ======================================================================
  // 35. Translate and polish: Arabic and English both ways, or clean up text in the same language, in his tone
  X.views.translate = () => {
    // Speak writes straight into the box (part 3's mic), so keep what is there before drawing again.
    const box = document.getElementById('z-translate-text'); if (box) K.edit.tr = Object.assign({}, K.edit.tr, { text:box.value });
    const v = K.edit.tr || {};
    const opt = (name, list, cur) => '<select class="as-sel" name="' + name + '">' + list.map(o => '<option value="' + o[0] + '"' + (String(cur || list[0][0]) === o[0] ? ' selected' : '') + '>' + e(t(o[1])) + '</option>').join('') + '</select>';
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    return A.hint('Translate between Arabic and English, or polish text in the same language so it reads clean. Like me writes it the way you write. Names and numbers stay exact, and any number that goes missing is flagged.') +
      '<form class="as-add as-iform" data-h-form="k:translate">' +
      A.field('Do', opt('mode', [['translate', 'Translate'], ['polish', 'Polish (same language)']], v.mode)) +
      A.field('Text (say it or type it)', '<textarea name="text" id="z-translate-text" rows="5" maxlength="3000" required data-hx-kkeep="tr.text">' + e(v.text || '') + '</textarea>') +
      (SR ? '<div class="as-itm">' + A.b('data-hx-zmic="z-translate-text"', 'Speak', 'as-link') + '</div>' : '') +
      A.field('Into', opt('to', [['', 'The other language'], ['en', 'English'], ['ar', 'Arabic']], v.to)) +
      A.field('Tone', opt('tone', [['mine', 'Like me'], ['casual', 'Casual'], ['work', 'Work'], ['formal', 'Formal']], v.tone)) +
      A.field('Arabic', opt('dialect', [['egy', 'Egyptian'], ['msa', 'Standard (MSA)']], v.dialect)) +
      '<label class="am-chk"><input type="checkbox" name="save"> ' + e(t('Keep it in Drafts')) + '</label>' + A.go('Go', 'translate') + '</form>' + errBox('translate') + A.resultBox('translate') + A.recent('translate', 3);
  };
  X.extra.translate = r => '<div class="am-reph"><b>' + e(t(r.mode === 'polish' ? 'Polished' : 'Translation')) + '</b><span class="ak-acts">' + A.copyBtn('out:translate') + A.b('data-hx-zsay="translate"', 'Read it aloud', 'as-link') + '</span></div>' +
    '<div class="ah-pre" translate="no"' + (r.to === 'ar' ? ' dir="rtl" lang="ar"' : '') + '>' + e(r.text || r.body || '') + '</div>' + (r.check ? '<p class="am-need">' + e(r.check) + '</p>' : '') +
    '<div class="as-itm">' + A.b('data-hx-ktrback="1"', r.mode === 'polish' ? 'Polish again' : 'Translate it back', 'as-link') + A.b('data-hx-ktrtalk="1"', 'Ask about it in Talk', 'as-link') + '</div>';

  // ======================================================================
  // 36. Focus timer: 25 minutes on one thing, logged to his focus log (the same log as Me, Focus timer)
  const left = f => Math.max(0, f.mins * 60 - Math.floor((Date.now() - f.start) / 1000));
  // A session whose time ran out counts as done wherever it is read, even if the page was closed when it ended.
  const fs = () => { const f = lsGet(FKEY); if (f && !f.done && left(f) <= 0) { f.done = true; lsSet(FKEY, f); } return f; };
  const mmss = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  let tick = null, tasks = null, focusToday = null;
  async function loadFocus(){
    const [tk, lg] = await Promise.all([
      sb(db().from('portal_tasks').select('id,title,due_on,status,done_at').neq('status', 'done').is('done_at', null).order('due_on', { nullsFirst:false }).limit(200)),
      sb(db().from('me_focus_log').select('minutes,started_at,ended_at,label').gte('started_at', new Date(Date.now() - 36 * 3600e3).toISOString()).order('started_at', { ascending:false }).limit(200))]);
    tasks = tk.data || [];
    focusToday = (lg.data || []).filter(x => x.ended_at && new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo' }).format(new Date(x.started_at)) === today());
    A.redraw();
  }
  X.views.focus = () => {
    if (!K.loaded.focus) { K.loaded.focus = true; loadFocus(); }
    const f = fs(), mins = (focusToday || []).reduce((a, x) => a + (+x.minutes || 0), 0);
    let top;
    if (f && !f.done) top = '<div class="ak-timer"><b id="akClock" aria-live="off">' + mmss(left(f)) + '</b><span translate="no">' + e(f.label) + '</span></div>' +
      '<div class="as-addrow">' + A.b('data-hx-kfstop="1"', 'Stop and log it', 'as-go') + A.b('data-hx-kfdrop="1"', 'Discard', 'as-link') + '</div>';
    else if (f && f.done) top = '<p class="ak-pick"><b>' + e(t('Time’s up.')) + '</b> ' + e(t('Log what you worked on?')) + '</p>' +
      '<form class="as-add as-iform" data-h-form="k:flog">' + A.field('Note (optional)', '<input class="am-in" name="note" maxlength="500" placeholder="' + e(t('What got done')) + '">') +
      '<div class="as-addrow"><button type="submit" class="as-go">' + e(t('Log it') + ' (' + f.mins + ' ' + t('min') + ')') + '</button></div></form>' + A.b('data-hx-kfdrop="1"', 'Don’t log it', 'as-link');
    else top = '<form class="as-add as-iform" data-h-form="k:fstart">' +
      A.field('Work on', '<select class="as-sel" name="pick"><option value="">' + e(t('Something else (type it below)')) + '</option>' + (tasks || []).map(x => '<option value="' + x.id + '">' + e(cut(x.title, 80)) + (x.due_on ? ' (' + e(x.due_on) + ')' : '') + '</option>').join('') + '</select>') +
      A.field('Or type it', '<input class="am-in" name="label" maxlength="200" placeholder="' + e(t('Write the lesson 4 script')) + '">') +
      A.field('Minutes', '<select class="as-sel" name="mins"><option>25</option><option>50</option><option>15</option></select>') +
      '<div class="as-addrow"><button type="submit" class="as-go">' + e(t('Start')) + '</button></div></form>';
    return A.hint('A focus session on one thing. The timer keeps running while you use the rest of Atlas, and you log it to your focus log when it ends. Totals are on Me, Focus timer.') +
      top + confirmHere('flog') + '<p class="am-hint">' + e(t('Focused today')) + ': <b>' + (focusToday == null ? '…' : mins + ' ' + t('min')) + '</b>' +
      (focusToday && focusToday.length ? ' · ' + focusToday.slice(0, 3).map(x => e(cut(x.label, 30)) + ' ' + x.minutes + 'm').join(', ') : '') + '</p>';
  };
  function chip(){
    const stage = (C && C.panel && C.panel.closest('.as-stage')) || document.querySelector('.as-stage');
    let c = document.getElementById('akChip'); const f = fs();
    if (!f || !stage) { if (c) c.remove(); return; }
    if (!c) { c = document.createElement('button'); c.type = 'button'; c.id = 'akChip'; c.className = 'ak-chip'; c.addEventListener('click', () => openTab('focus')); stage.appendChild(c); }
    c.classList.toggle('is-done', !!f.done);
    c.textContent = f.done ? t('Focus done: log it') : t('Focus') + ' ' + mmss(left(f));
    c.setAttribute('aria-label', f.done ? t('Focus session done. Open it to log it.') : t('Focus timer running') + ', ' + mmss(left(f)) + ' ' + t('left'));
  }
  function focusTick(){
    clearInterval(tick); chip();
    const f = fs(); if (!f || f.done) return;
    tick = setInterval(() => {
      const raw = lsGet(FKEY), g = fs(); if (!g || g.done) { clearInterval(tick); if (raw && !raw.done && g) beep(); chip(); if (live('focus')) A.redraw(); return; }
      chip(); const c = document.getElementById('akClock'); if (c) c.textContent = mmss(left(g));
    }, 1000);
  }
  function beep(){
    try { const ac = new (window.AudioContext || window.webkitAudioContext)(), o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 660; g.gain.value = .08;
      o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + .35); setTimeout(() => ac.close(), 800); } catch (_) {}
  }
  const live = id => H && H.mode === 'helper' && H.tab === id && C.S && C.S.view === 'helpers';
  // Opens one of these tiles from anywhere in Atlas, the same way the pinned helper buttons do.
  function openTab(id){
    const box = document.getElementById('asSugs');
    if (box) { const b = document.createElement('button'); b.type = 'button'; b.hidden = true; b.dataset.hopen = id; box.appendChild(b); b.click(); b.remove(); }
  }

  // ======================================================================
  // 37. Daily learning card: one idea a day from his knowledge library (server: learncard), kept on the device for the day
  async function card(force){
    const c = lsGet(CKEY);
    if (!force && c && c.day === today() && c.card) return c.card;
    const r = await A.call('/helper', { id:'learncard', input:{} });
    if (r && r.body) lsSet(CKEY, { day:today(), card:r });
    return r;
  }
  X.views.learncard = () => {
    if (!K.loaded.learncard) { K.loaded.learncard = true; K.card = null; card().then(r => { K.card = r; K.err.card = ''; }).catch(er => { K.err.card = helperErr(er.message); }).then(() => A.redraw()); }
    return A.hint('One idea a day from your own Library: your courses, notes and anything you saved. Atlas picks it, and it stays the same all day.') + cardHtml(K.card, K.err.card) +
      (K.card && K.card.body && K.card.from ? '<div class="as-itm">' + A.b('data-hx-kcteach="1"', 'Teach me more', 'as-link') + A.b('data-hx-kccopy="1"', 'Copy', 'as-link') + '</div>' : '');
  };
  function cardHtml(r, err){
    if (err) return A.failNote(err);
    if (!r) return '<p class="as-none">' + e(t('Loading…')) + '</p>';
    const u = okUrl(r.url);
    return '<div class="am-jobl ak-card"><small class="am-hint">' + e(t('Today’s card')) + '</small><p class="ak-fact" translate="no">' + e(r.body || '') + '</p>' +
      (r.from ? '<small class="am-hint">' + e(t('From')) + ' ' + (u ? '<a href="' + e(u) + '" target="_blank" rel="noopener noreferrer" translate="no">' + e(r.from) + '</a>' : '<span translate="no">' + e(r.from) + '</span>') + '</small>' : '') + '</div>';
  }

  // ======================================================================
  // 38. People: his networking contacts with notes and last contact, and the names he mentioned in chats lately
  async function loadPeople(){
    const [p, m] = await Promise.all([sb(db().from('me_contacts').select('*').order('updated_at', { ascending:false }).limit(1000)),
      sb(db().from('assistant_messages').select('content,created_at').eq('role', 'user').order('created_at', { ascending:false }).limit(300))]);
    K.err.people = p.error ? t('Couldn’t load your contacts. Try again in a minute.') : '';
    K.people = p.data || []; K.ment = mentions(K.people, m.data || []); A.redraw();
  }
  const STOP = /^(the|this|that|what|when|where|which|who|why|how|can|could|would|should|will|please|thanks|thank|hello|atlas|monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december|google|drive|slack|upwork|zoom|telegram|cairo|egypt|texas|florida|arabic|english|county|deal|land|house|lesson|course|dear|hi|hey)$/i;
  function mentions(people, msgs){
    const known = people.map(p => ({ p, re:new RegExp('\\b' + String(p.name).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i') }));
    const hits = new Map(), fresh = new Map();
    for (const m of msgs) {
      const txt = String(m.content || '').slice(0, 4000);
      for (const k of known) if (k.re.test(txt)) { const h = hits.get(k.p.id) || { p:k.p, n:0, last:m.created_at }; h.n++; hits.set(k.p.id, h); }
      for (const mt of txt.matchAll(/\b([A-Z][a-z]{2,15})\s([A-Z][a-z]{2,20})\b/g)) {
        const name = mt[1] + ' ' + mt[2];
        if (STOP.test(mt[1]) || STOP.test(mt[2]) || known.some(k => k.re.test(name))) continue;
        const f = fresh.get(name) || { name, n:0, last:m.created_at }; f.n++; fresh.set(name, f);
      }
    }
    return { known:[...hits.values()].sort((a, b) => b.n - a.n).slice(0, 8), fresh:[...fresh.values()].sort((a, b) => b.n - a.n).slice(0, 6) };
  }
  X.views.people = () => {
    if (!K.loaded.people) { K.loaded.people = true; loadPeople(); }
    const q = K.pq.toLowerCase(), all = K.people;
    const list = (all || []).filter(p => !q || [p.name, p.company, p.role, p.met_where, p.notes, p.next_step].join(' ').toLowerCase().includes(q));
    const due = (all || []).filter(p => p.next_due && p.next_due <= today()).length;
    const add = K.edit.padd || {};
    return A.hint('Everyone in your contact book with notes and when you last talked. The same contacts as Me, Networking contacts. Names you mention in Talk show up below so you can add them.') +
      (K.err.people ? A.failNote(K.err.people) : '') +
      '<input class="am-in ak-find" type="search" placeholder="' + e(t('Search people')) + '" aria-label="' + e(t('Search people')) + '" value="' + e(K.pq) + '" data-hx-kpq="1">' +
      (all == null ? '<p class="as-none">' + e(t('Loading…')) + '</p>' :
        '<p class="am-hint">' + all.length + ' ' + e(t(all.length === 1 ? 'person' : 'people')) + (due ? ' · ' + due + ' ' + e(t(due === 1 ? 'next step due' : 'next steps due')) : '') + '</p>' +
        (list.length ? '<ul class="am-list ak-people">' + list.slice(0, 60).map(personRow).join('') + '</ul>' : '<p class="as-none">' + e(t(all.length ? 'Nobody matches that.' : 'No contacts yet. Add the first one below.')) + '</p>')) +
      mentionsHtml() +
      '<form class="as-add as-iform" data-h-form="k:padd"><h3 class="ak-h">' + e(t('Add a person')) + '</h3>' +
      A.field('Name', '<input class="am-in" name="name" maxlength="120" required value="' + e(add.name || '') + '">') +
      A.field('Company (optional)', '<input class="am-in" name="company" maxlength="120">') +
      A.field('Role (optional)', '<input class="am-in" name="role" maxlength="120">') +
      A.field('Where you met (optional)', '<input class="am-in" name="met_where" maxlength="120">') +
      A.field('Notes (optional)', '<textarea name="notes" rows="3" maxlength="4000"></textarea>') +
      '<label class="am-chk"><input type="checkbox" name="today"> ' + e(t('We talked today')) + '</label>' +
      '<div class="as-addrow"><button type="submit" class="as-go">' + e(t('Add')) + '</button></div>' + confirmHere('padd') + '</form>';
  };
  function personRow(p){
    const open = K.open === p.id, late = p.next_due && p.next_due <= today();
    return '<li><div class="am-reph"><b translate="no">' + e(p.name) + '</b><span>' + e([p.role, p.company].filter(Boolean).join(', ')) + '</span></div>' +
      '<p class="am-hint">' + e(t('Last talked')) + ': ' + e(p.last_talked ? dayAgo(p.last_talked) : t('not yet')) +
      (p.next_step ? ' · <span class="' + (late ? 'ak-late' : '') + '">' + e(t('Next')) + ': <span translate="no">' + e(cut(p.next_step, 80)) + '</span>' + (p.next_due ? ' (' + e(p.next_due) + ')' : '') + '</span>' : '') + '</p>' +
      (open ? (p.met_where ? '<p class="am-hint">' + e(t('Met')) + ': <span translate="no">' + e(p.met_where) + '</span>' + (p.met_on ? ' (' + e(p.met_on) + ')' : '') + '</p>' : '') +
        (okUrl(p.link) ? '<p class="am-hint"><a href="' + e(okUrl(p.link)) + '" target="_blank" rel="noopener noreferrer">' + e(t('Open their link')) + '</a></p>' : '') +
        '<form class="as-iform" data-h-form="k:pnote"><input type="hidden" name="id" value="' + e(p.id) + '">' + A.field('Notes', '<textarea name="notes" rows="4" maxlength="4000">' + e(p.notes || '') + '</textarea>') +
        '<div class="as-itm"><button type="submit" class="as-link">' + e(t('Save notes')) + '</button></div></form>' : (p.notes ? '<p class="am-hint ak-clip" translate="no">' + e(cut(p.notes, 140)) + '</p>' : '')) +
      '<div class="as-itm">' + A.b('data-hx-kpopen="' + p.id + '"', open ? 'Less' : 'More', 'as-link') + (p.last_talked !== today() ? A.b('data-hx-kptalk="' + p.id + '"', 'Talked today', 'as-link') : '') +
      A.b('data-hx-kpask="' + p.id + '"', 'Draft a message', 'as-link') + '</div>' + confirmHere('ptalk:' + p.id) + confirmHere('pnote:' + p.id) + '</li>';
  }
  function mentionsHtml(){
    const m = K.ment; if (!m || (!m.known.length && !m.fresh.length)) return '';
    return '<section class="as-grp"><h3>' + e(t('Mentioned in your chats lately')) + '</h3>' +
      (m.known.length ? '<p class="am-hint">' + m.known.map(h => '<span translate="no">' + e(h.p.name) + '</span> ' + h.n + '× (' + e(ago(h.last)) + ')').join(' · ') + '</p>' : '') +
      (m.fresh.length ? '<p class="am-hint">' + e(t('Not in your contacts yet')) + ':</p><div class="as-itm">' + m.fresh.map(f => A.b('data-hx-kpnew="' + e(f.name) + '"', '+ ' + f.name, 'as-link')).join('') + '</div>' : '') + '</section>';
  }

  // ======================================================================
  // 40 and 31. Notes: jot a note even with no internet; quick capture from any page (a bookmark button and the phone share menu)
  //   Notes wait on this device and go to his Library (tag "note", or "capture" for saved pages) when he is back online.
  const queue = () => { const q = lsGet(QKEY); return Array.isArray(q) ? q : []; };
  let syncing = false;
  async function syncNotes(){
    if (syncing || !C || !navigator.onLine) return;
    let q = queue(); if (!q.length) return;
    syncing = true; let sent = 0;
    try {
      for (const n of q.slice()) {
        if (!navigator.onLine) break;
        const url = okUrl(n.url), text = String(n.text || '').trim().slice(0, 20000), title = cut(n.title || text || url || 'Note', 190);
        const tags = [url ? 'capture' : 'note'];
        const body = text ? { title, text:text + (url ? '\n\n' + url : ''), kind:'text', tags } : url ? { title, url, kind:'url', tags } : null;
        let ok = false, err = '';
        if (body) { try { const r = await A.call('/knowledge', body); ok = true; await logAct('note', { op:'add', table:'assistant_knowledge_sources', title }, r && r.id); } catch (er) { err = er.message; } }
        q = queue();
        const i = q.findIndex(x => x.id === n.id);
        if (i >= 0) { if (ok || !body) q.splice(i, 1); else q[i] = Object.assign({}, q[i], { err, tries:(q[i].tries || 0) + 1 }); lsSet(QKEY, q); }
        if (ok) sent++;
        else if (/sign-in ended|stopped/i.test(err)) break;
      }
    } finally { syncing = false; }
    if (sent) { K.notes = null; K.loaded.notes = false; if (live('notes')) { H.note = sent + ' ' + t(sent === 1 ? 'note went to your Library.' : 'notes went to your Library.'); A.redraw(); } }
  }
  async function loadNotes(){
    const r = await sb(db().from('assistant_knowledge_sources').select('id,title,url,tags,status,created_at').overlaps('tags', ['note', 'capture']).order('created_at', { ascending:false }).limit(30));
    K.err.notes = r.error ? t('Couldn’t load your saved notes. Try again in a minute.') : ''; K.notes = r.data || []; A.redraw();
  }
  const MARK = 'javascript:(function(){var s=String(getSelection()).slice(0,4000);window.open(\'https://amrabdelgawad.site/app/atlas-note.html?u=\'+encodeURIComponent(location.href)+\'&t=\'+encodeURIComponent(document.title)+\'&s=\'+encodeURIComponent(s),\'atlasnote\',\'width=440,height=600\')})()';
  X.views.notes = () => {
    if (!K.loaded.notes) { K.loaded.notes = true; loadNotes(); syncNotes(); }
    const q = queue();
    return A.hint('Jot a note even with no internet. It waits on this device and goes to your Library when you are back online, so Atlas can use it in answers.') +
      '<form class="as-add as-iform" data-h-form="k:note">' + A.field('Note', '<textarea name="text" rows="4" maxlength="20000" required data-hx-kkeep="note.text">' + e(K.edit.note || '') + '</textarea>') +
      A.field('Title (optional)', '<input class="am-in" name="title" maxlength="190">') + '<div class="as-addrow"><button type="submit" class="as-go">' + e(t('Keep note')) + '</button></div>' + confirmHere('note') + '</form>' +
      (q.length ? '<section class="as-grp"><h3>' + e(t('Waiting to sync')) + ' (' + q.length + ')</h3><ul class="am-list">' + q.map(n => '<li><div class="am-reph"><b translate="no">' + e(cut(n.title || n.text || n.url, 70)) + '</b><span>' + e(ago(n.at)) + '</span></div>' +
        (n.err ? '<p class="am-need">' + e(n.err) + '</p>' : '') + '<div class="as-itm">' + A.b('data-hx-knrm="' + e(n.id) + '"', 'Remove', 'as-link') + '</div></li>').join('') + '</ul>' +
        '<div class="as-itm">' + A.b('data-hx-knsync="1"', navigator.onLine ? 'Sync now' : 'Offline: it syncs when you are back', 'as-link') + '</div></section>' : '') +
      '<section class="as-grp"><h3>' + e(t('In your Library')) + '</h3>' + (K.err.notes ? A.failNote(K.err.notes) : '') +
      (K.notes == null ? '<p class="as-none">' + e(t('Loading…')) + '</p>' : K.notes.length ? '<ul class="am-list">' + K.notes.map(n => '<li><div class="am-reph"><b translate="no">' + e(n.title) + '</b><span>' +
        e(((n.tags || []).includes('capture') ? t('captured') : t('note')) + ' · ' + ago(n.created_at) + (n.status !== 'ready' ? ' · ' + t(n.status) : '')) + '</span></div>' +
        (okUrl(n.url) ? '<p class="am-hint"><a href="' + e(okUrl(n.url)) + '" target="_blank" rel="noopener noreferrer">' + e(t('Open the page')) + '</a></p>' : '') +
        '<div class="as-itm">' + A.b('data-hx-kndel="' + n.id + '"', 'Delete', 'as-link') + '</div>' + confirmHere('ndel:' + n.id) + '</li>').join('') + '</ul>' : '<p class="as-none">' + e(t('No notes yet.')) + '</p>') + '</section>' +
      '<section class="as-grp"><h3>' + e(t('Quick capture from any page')) + '</h3>' +
      '<p class="am-hint">' + e(t('On a computer: drag this button to your bookmarks bar. On any page, select some text (or nothing, to keep the whole page) and press it.')) + '</p>' +
      '<p><a class="as-btn ak-mark" href="' + e(MARK) + '" draggable="true" title="' + e(t('Drag me to your bookmarks bar')) + '">' + e(t('Save to Atlas')) + '</a></p>' +
      '<p class="am-hint">' + e(t('On your phone: add Atlas to your home screen, then use Share on any page and pick Atlas. Or open the capture page directly:')) + ' <a href="/app/atlas-note.html" target="_blank" rel="noopener">' + e(t('Atlas note')) + '</a></p></section>';
  };

  // ======================================================================
  // 39. Recent saves: everything saved in the last 24 hours, with Undo
  const TABLE = { contact:'me_contacts', template:'assistant_templates', focus:'me_focus_log', note:'assistant_knowledge_sources', library:'assistant_knowledge_sources', watch:'assistant_watches',
    task:'portal_tasks', reminder:'assistant_reminders', block:'me_day_blocks', client_note:'client_touches', cash:'cash_entries' };
  const KIND = { task:'Task', reminder:'Reminder', block:'Calendar block', client_note:'Client note', cash:'Cash entry', habit:'Habit tick', gym:'Workout', contact:'Contact', template:'Template',
    focus:'Focus session', note:'Note', library:'Library item', watch:'Watch', goal:'Goal', deal_update:'Deal update', dials:'Call goal', sleep:'Sleep log', voice:'Voice Studio job', qa_answer:'Student answer',
    review:'Quiz review', deal_steps:'Deal steps', study_block:'Study block', deal_note:'Deal note' };
  const UNDO_TABLES = Object.values(TABLE).concat(['me_study_blocks', 'me_contacts']);
  async function loadUndo(){
    const r = await sb(db().from('assistant_actions').select('*').gte('created_at', new Date(Date.now() - 864e5).toISOString()).in('status', ['done', 'undone']).order('created_at', { ascending:false }).limit(100));
    K.err.undo = r.error ? t('Couldn’t load your recent saves. Try again in a minute.') : ''; K.undo = r.data || []; A.redraw();
  }
  function idOf(a){ return (a.result && a.result.id) || (a.payload && a.payload.id) || null; }
  // How one save is undone, or null when it can't be undone here (a change with no record of the old value).
  function undoPlan(a){
    const p = a.payload || {}, id = idOf(a);
    if (p.op === 'add' && p.table && id) return { say:'Removes it again.', run:() => sb(db().from(p.table).delete().eq('id', id)) };
    if (p.op === 'edit' && p.table && id && p.prev) return { say:'Puts back what it was before.', run:() => sb(db().from(p.table).update(p.prev).eq('id', id)) };
    if (p.op === 'delete' && p.table && p.prev) return { say:'Brings it back.', run:() => sb(db().from(p.table).insert(p.prev)) };
    if (a.kind === 'habit' && p.habit_id && p.day && p.done !== false) return { say:'Unticks the habit for that day.', run:() => sb(db().from('me_habit_log').delete().eq('habit_id', p.habit_id).eq('day', p.day)) };
    if (a.kind === 'gym' && p.day) return { say:'Removes that workout.', run:async () => {
      let qy = db().from('me_gym_sessions').select('id').eq('day', p.day); if (p.minutes) qy = qy.eq('minutes', p.minutes);
      const r = await sb(qy.limit(3)); const rows = r.data || [];
      if (rows.length !== 1) return { error:{ message:t('There is more than one workout that day, so undo it on your Me page.') } };
      return sb(db().from('me_gym_sessions').delete().eq('id', rows[0].id));
    } };
    const res = a.result || {};
    if (res.table && UNDO_TABLES.includes(res.table) && (res.id || Array.isArray(res.ids) && res.ids.length)) { const ids = res.ids || [res.id]; return { say:ids.length > 1 ? 'Removes them again.' : 'Removes it again.', run:() => sb(db().from(res.table).delete().in('id', ids)) }; }
    if (TABLE[a.kind] && id && !p.op) return { say:'Removes it again.', run:() => sb(db().from(TABLE[a.kind]).delete().eq('id', id)) };
    return null;
  }
  const what = a => { const p = a.payload || {}, r = a.result || {};
    const s = p.title || p.text || p.name || p.label || (p.row && (p.row.title || p.row.name)) || p.note || p.entry && p.entry.title || '';
    return cut(s || (Array.isArray(r.ids) && r.ids.length > 1 ? r.ids.length + ' ' + t('saved together') : ''), 80); };
  X.views.undo = () => {
    if (!K.loaded.undo) { K.loaded.undo = true; loadUndo(); }
    const L = K.undo;
    return A.hint('Everything Atlas saved for you in the last 24 hours. Undo takes a save back. A change to a deal, a goal or a log is undone on its own page, because Atlas didn’t keep the old value.') +
      (K.err.undo ? A.failNote(K.err.undo) : '') +
      (L == null ? '<p class="as-none">' + e(t('Loading…')) + '</p>' : L.length ? '<ul class="am-list ak-undo">' + L.map(a => {
        const plan = a.status === 'done' ? undoPlan(a) : null;
        return '<li class="' + (a.status === 'undone' ? 'is-undone' : '') + '"><div class="am-reph"><b>' + e(t(KIND[a.kind] || a.kind)) + '</b><span>' + e(A.when(a.created_at)) + (a.status === 'undone' ? ' · ' + e(t('undone')) : '') + '</span></div>' +
          (what(a) ? '<p class="am-hint" translate="no">' + e(what(a)) + '</p>' : '') +
          (a.status === 'done' ? '<div class="as-itm">' + (plan ? A.b('data-hx-kundo="' + a.id + '"', 'Undo', 'as-link') : '<small class="am-hint">' + e(t('Change it on its own page.')) + '</small>') + '</div>' : '') +
          confirmHere('undo:' + a.id) + '</li>';
      }).join('') + '</ul>' : '<p class="as-none">' + e(t('Nothing saved in the last 24 hours.')) + '</p>') +
      '<div class="as-itm">' + A.b('data-hx-kureload="1"', 'Refresh', 'as-link') + '</div>';
  };

  // ======================================================================
  // events
  X.submit = async function(id, fd, val){
    if (!/^k:/.test(id)) return base.submit(id, fd, val);
    const k = id.slice(2);
    switch (k) {
      case 'tsave': {
        const row = { title:val('title').slice(0, 80), prompt:val('prompt').slice(0, 4000) }, eid = val('id');
        if (!row.title || !row.prompt) return;
        K.edit.tpl = Object.assign({}, K.edit.tpl, row);
        const old = eid ? (K.tpl || []).find(x => x.id === eid) : null;
        return ask('tsave', eid ? 'Save the changes to this template?' : 'Save this template?', [row.title, cut(row.prompt, 200)], async () => {
          if (old) {
            const r = await sb(db().from('assistant_templates').update(row).eq('id', eid)); if (r.error) throw new Error(t('Couldn’t save it. Nothing was changed.'));
            await logAct('template', { op:'edit', table:'assistant_templates', title:row.title, prev:{ title:old.title, prompt:old.prompt } }, eid);
          } else {
            const r = await sb(db().from('assistant_templates').insert(Object.assign({ sort:(K.tpl || []).length }, row)).select('id').single()); if (r.error) throw new Error(t('Couldn’t save it. Nothing was changed.'));
            await logAct('template', { op:'add', table:'assistant_templates', title:row.title }, r.data.id);
          }
          K.edit.tpl = null; H.note = t('Template saved.'); await loadTpl();
        });
      }
      case 'compare': {
        if (!val('a') || !val('b')) return;
        const input = { a:val('a'), b:val('b') }; if (val('what')) input.what = val('what'); if (fd.get('save')) input.save = true; K.edit.cmp = { a:input.a, b:input.b, what:input.what || '' };
        return A.run('compare', input);
      }
      case 'teach': K.edit.teach = val('topic'); return A.run('teach', { topic:val('topic'), level:val('level') || 'some' });
      case 'translate': {
        const input = { text:val('text'), mode:val('mode') === 'polish' ? 'polish' : 'translate', tone:val('tone') || 'mine', dialect:val('dialect') || 'egy' };
        if (val('to')) input.to = val('to'); if (fd.get('save')) input.save = true;
        K.edit.tr = Object.assign({}, K.edit.tr, { mode:input.mode, to:val('to'), tone:input.tone, dialect:input.dialect, text:input.text });
        return A.run('translate', input);
      }
      case 'fstart': {
        const pick = val('pick'), tk = pick ? (tasks || []).find(x => String(x.id) === pick) : null, label = (tk ? tk.title : val('label')).slice(0, 200);
        if (!label) { H.note = t('Pick a task or type what you will work on.'); return A.redraw(); }
        lsSet(FKEY, { label, task_id:tk ? tk.id : null, start:Date.now(), mins:Math.min(120, Math.max(5, +val('mins') || 25)) });
        focusTick(); return A.redraw();
      }
      case 'flog': {
        const f = fs(); if (!f) return;
        return confirmFocus(f, val('note'));
      }
      case 'padd': {
        const row = { name:val('name').slice(0, 120) }; if (!row.name) return;
        for (const n of ['company', 'role', 'met_where']) if (val(n)) row[n] = val(n).slice(0, 120);
        if (val('notes')) row.notes = val('notes').slice(0, 4000);
        if (fd.get('today')) row.last_talked = today();
        K.edit.padd = { name:row.name };
        return ask('padd', 'Add this person to your contacts?', [row.name + (row.company ? ', ' + row.company : ''), row.notes ? cut(row.notes, 120) : ''], async () => {
          const r = await sb(db().from('me_contacts').insert(row).select('id').single()); if (r.error) throw new Error(t('Couldn’t save it. Nothing was changed.'));
          await logAct('contact', { op:'add', table:'me_contacts', name:row.name }, r.data.id);
          K.edit.padd = null; H.note = t('Added to your contacts.'); await loadPeople();
        });
      }
      case 'pnote': {
        const p = (K.people || []).find(x => x.id === val('id')); if (!p) return;
        const notes = val('notes').slice(0, 4000);
        return ask('pnote:' + p.id, 'Save these notes?', [p.name, cut(notes, 160) || t('No notes')], async () => {
          const r = await sb(db().from('me_contacts').update({ notes:notes || null, updated_at:new Date().toISOString() }).eq('id', p.id)); if (r.error) throw new Error(t('Couldn’t save it. Nothing was changed.'));
          await logAct('contact', { op:'edit', table:'me_contacts', name:p.name, prev:{ notes:p.notes || null } }, p.id);
          H.note = t('Notes saved.'); await loadPeople();
        });
      }
      case 'note': {
        const text = val('text'); if (!text) return;
        const title = val('title');
        return ask('note', 'Keep this note and add it to your Library?', [cut(title || text, 120), navigator.onLine ? '' : t('You are offline. It syncs when you are back.')], async () => {
          const q = queue(); q.push({ id:'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at:new Date().toISOString(), title, text });
          lsSet(QKEY, q); K.edit.note = ''; H.note = t('Kept.');
          setTimeout(syncNotes, 50);
        });
      }
    }
  };
  function confirmFocus(f, note){
    const end = Math.min(Date.now(), f.start + f.mins * 60000), m = Math.min(1440, Math.max(1, Math.round((end - f.start) / 60000)));
    return ask('flog', 'Log this focus session?', [f.label + ': ' + m + ' ' + t('minutes'), note || ''], async () => {
      const row = { label:f.label, task_id:f.task_id || null, started_at:new Date(f.start).toISOString(), ended_at:new Date(end).toISOString(), minutes:m };
      if (note) row.note = note.slice(0, 500);
      const r = await sb(db().from('me_focus_log').insert(row).select('id').single()); if (r.error) throw new Error(t('Couldn’t save it. Nothing was changed.'));
      await logAct('focus', { op:'add', table:'me_focus_log', label:f.label, minutes:m }, r.data.id);
      lsSet(FKEY, null); focusTick(); H.note = t('Logged.'); await loadFocus();
    });
  }
  X.click = async function(k, v, el){
    if (!/^hxK/.test(k)) return base.click(k, v, el);
    switch (k) {
      case 'hxKtrun': { const x = (K.tpl || []).find(y => y.id === v); if (x) runTpl(x); return; }
      case 'hxKtedit': { const x = (K.tpl || []).find(y => y.id === v); if (x) { K.edit.tpl = { id:x.id, title:x.title, prompt:x.prompt }; H.confirm = null; A.redraw(); } return; }
      case 'hxKtnew': K.edit.tpl = null; H.confirm = null; return A.redraw();
      case 'hxKtlast': { const q = lastQuestion(); if (!q) { H.note = t('There is no question in Talk yet. Ask one first.'); return A.redraw(); } K.edit.tpl = Object.assign({}, K.edit.tpl, { prompt:q.slice(0, 4000), title:(K.edit.tpl && K.edit.tpl.title) || cut(q, 40) }); return A.redraw(); }
      case 'hxKtdel': {
        const x = (K.tpl || []).find(y => y.id === v); if (!x) return;
        return ask('tdel:' + x.id, 'Delete this template?', [x.title], async () => {
          const r = await sb(db().from('assistant_templates').delete().eq('id', x.id)); if (r.error) throw new Error(t('Couldn’t delete it. Nothing was changed.'));
          await logAct('template', { op:'delete', table:'assistant_templates', title:x.title, prev:{ id:x.id, title:x.title, prompt:x.prompt, sort:x.sort, uses:x.uses, last_used:x.last_used, created_at:x.created_at } }, x.id);
          H.note = t('Template deleted. You can undo it in Recent saves.'); await loadTpl();
        });
      }
      case 'hxKquiz': { const [key, i, o] = v.split('|'); const g = K.quiz[key] || (K.quiz[key] = {}); if (g[+i] == null) g[+i] = +o; return A.redraw(); }
      case 'hxKquizre': K.quiz[v] = {}; return A.redraw();
      case 'hxKtrback': {
        const r = H.out.translate; if (!r) return;
        const polish = r.mode === 'polish';
        K.edit.tr = Object.assign({}, K.edit.tr, { text:r.text, to:polish ? '' : r.from });
        return A.run('translate', { text:r.text, mode:polish ? 'polish' : 'translate', to:polish ? undefined : r.from, tone:(K.edit.tr && K.edit.tr.tone) || 'mine', dialect:(K.edit.tr && K.edit.tr.dialect) || 'egy' });
      }
      case 'hxKtrtalk': { const r = H.out.translate; if (r) sendToTalk(t('About this text') + ':\n\n' + r.text); return; }
      case 'hxKfstop': { const f = fs(); if (f) { f.done = true; f.stopped = Date.now(); f.mins = Math.max(1, Math.round((Date.now() - f.start) / 60000)); lsSet(FKEY, f); focusTick(); } return A.redraw(); }
      case 'hxKfdrop': lsSet(FKEY, null); focusTick(); H.confirm = null; H.note = t('Session discarded. Nothing was logged.'); return A.redraw();
      case 'hxKcteach': { const c = K.card; if (!c) return; K.edit.teach = c.from ? c.from + ': ' + cut(c.body, 120) : cut(c.body, 160); return openTab('teach'); }
      case 'hxKccopy': { const c = K.card; if (c) try { await navigator.clipboard.writeText(c.body + (c.from ? '\n(' + c.from + ')' : '')); H.note = t('Copied.'); } catch (_) {} return A.redraw(); }
      case 'hxKpopen': K.open = K.open === v ? null : v; H.confirm = null; return A.redraw();
      case 'hxKptalk': {
        const p = (K.people || []).find(x => x.id === v); if (!p) return;
        return ask('ptalk:' + p.id, 'Mark that you talked today?', [p.name + (p.last_talked ? ' (' + t('last') + ': ' + p.last_talked + ')' : '')], async () => {
          const r = await sb(db().from('me_contacts').update({ last_talked:today(), updated_at:new Date().toISOString() }).eq('id', p.id)); if (r.error) throw new Error(t('Couldn’t save it. Nothing was changed.'));
          await logAct('contact', { op:'edit', table:'me_contacts', name:p.name, prev:{ last_talked:p.last_talked || null } }, p.id);
          H.note = t('Saved.'); await loadPeople();
        });
      }
      case 'hxKpask': { const p = (K.people || []).find(x => x.id === v); if (p) sendToTalk(t('Draft a short friendly message I can send to') + ' ' + p.name + (p.next_step ? '. ' + t('Next step') + ': ' + p.next_step : '') + (p.notes ? '. ' + t('My notes') + ': ' + cut(p.notes, 400) : '')); return; }
      case 'hxKpnew': K.edit.padd = { name:v }; H.note = t('Fill in the rest below, then press Add.'); return A.redraw();
      case 'hxKnrm': { lsSet(QKEY, queue().filter(n => n.id !== v)); return A.redraw(); }
      case 'hxKnsync': await syncNotes(); return A.redraw();
      case 'hxKndel': {
        const n = (K.notes || []).find(x => x.id === v); if (!n) return;
        return ask('ndel:' + n.id, 'Delete this from your Library?', [n.title, t('This can’t be undone.')], async () => {
          const r = await sb(db().from('assistant_knowledge_sources').delete().eq('id', n.id)); if (r.error) throw new Error(t('Couldn’t delete it. Nothing was changed.'));
          H.note = t('Deleted.'); await loadNotes();
        });
      }
      case 'hxKundo': {
        const a = (K.undo || []).find(x => x.id === v), plan = a && undoPlan(a); if (!plan) return;
        return ask('undo:' + a.id, 'Undo this save?', [t(KIND[a.kind] || a.kind) + (what(a) ? ': ' + what(a) : ''), t(plan.say)], async () => {
          const r = await plan.run(); if (r && r.error) throw new Error(r.error.message && /more than one/.test(r.error.message) ? r.error.message : t('Couldn’t undo it. Nothing was changed.'));
          await sb(db().from('assistant_actions').update({ status:'undone', undone_at:new Date().toISOString() }).eq('id', a.id));
          H.note = t('Undone.'); K.tpl = null; K.loaded.templates = false; K.people = null; K.loaded.people = false; K.notes = null; K.loaded.notes = false; await loadUndo();
          if (a.kind === 'reminder' && C.reloadRems) C.reloadRems();
        });
      }
      case 'hxKureload': return loadUndo();
    }
  };
  X.input = function(el){
    const d = el.dataset;
    if (d.hxKpq) { K.pq = el.value; const pos = el.selectionStart; A.redraw(); const n = C.panel.querySelector('[data-hx-kpq]'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (_) {} } return; }
    if (d.hxKkeep) { const [a, b] = d.hxKkeep.split('.'); if (a === 'tr') K.edit.tr = Object.assign({}, K.edit.tr, { [b]:el.value }); else K.edit[a] = el.value; return; }
    return base.input(el);
  };
  X.confirm = async function(c){
    if (c.kind !== 'h4') return base.confirm(c);
    await c.run();
  };

  // For the home screen and other Atlas files: today's learning card and the focus state.
  window.AtlasKit = {
    learnCard:() => C ? card() : Promise.resolve(null),
    learnCardHtml:r => C ? cardHtml(r) : '',
    focus:() => fs(),
    open:id => openTab(id),
    notesWaiting:() => queue().length,
  };
})();

// Arabic for this file (kept here so it doesn't clash with the other Atlas threads' edits to ar-more.js).
(function(){
  'use strict';
  const L = window.AppLang;
  if (!L || !L.AR) return;
  Object.assign(L.AR, {
    "saved together":"حُفظت معًا",
    "Waiting for Atlas on this device: {}":"في انتظار أطلس على هذا الجهاز: {}",
    "Type a note first.":"اكتب ملاحظة أولًا.",
    "This browser didn’t let the page keep the note. Copy it instead.":"هذا المتصفح لم يسمح للصفحة بحفظ الملاحظة. انسخها بدلًا من ذلك.",
    "Open Atlas and it goes to your Library.":"افتح أطلس وستذهب إلى مكتبتك.",
    "You are offline. Open Atlas when you are back online and it goes to your Library.":"أنت غير متصل. افتح أطلس عند عودة الاتصال وستذهب إلى مكتبتك.",
    "days ago":"أيام مضت",
    "This one isn’t switched on yet on the Atlas server. It starts working once the server update goes live.":"هذه الأداة لم تُفعَّل بعد على خادم أطلس. ستعمل بمجرد نشر تحديث الخادم.",
    "Teach me":"علّمني",
    "Learning card":"بطاقة التعلّم",
    "Recent saves":"آخر ما تم حفظه",
    "Saved prompts in one tap":"طلبات محفوظة بلمسة واحدة",
    "Two things side by side":"شيئان جنبًا إلى جنب",
    "A short lesson and a quiz":"درس قصير واختبار",
    "Arabic and English, or polish":"عربي وإنجليزي، أو تحسين النص",
    "25 minutes on one thing":"25 دقيقة على شيء واحد",
    "One thing to learn each day":"شيء تتعلّمه كل يوم",
    "People you mention":"الأشخاص الذين تذكرهم",
    "Notes that work offline":"ملاحظات تعمل بدون إنترنت",
    "Undo a save, up to a day later":"تراجع عن الحفظ خلال يوم",
    "Everyday":"كل يوم",
    "Couldn’t load your templates. Try again in a minute.":"تعذّر تحميل القوالب. حاول مرة أخرى بعد دقيقة.",
    "Prompts you use often, saved once and run in one tap. Running one sends it to Talk as if you typed it.":"طلبات تستخدمها كثيرًا، تحفظها مرة وتشغّلها بلمسة. تشغيل القالب يرسله إلى المحادثة كأنك كتبته.",
    "not used yet":"لم يُستخدم بعد",
    "No templates yet. Save your first one below.":"لا توجد قوالب بعد. احفظ أول قالب بالأسفل.",
    "Prompt":"الطلب",
    "Plan my day from my tasks and calendar, three things first.":"خطّط يومي من مهامي وتقويمي، وابدأ بثلاثة أشياء.",
    "Use my last question":"استخدم آخر سؤال لي",
    "Atlas is still answering. Try again when it finishes.":"أطلس ما زال يجيب. حاول مرة أخرى عندما ينتهي.",
    "Paste two offers, deals, jobs or anything else, or a link for each. Atlas lines them up point by point and says which fits what matters to you. It only uses what you give it, so no made-up prices.":"الصق عرضين أو صفقتين أو وظيفتين أو أي شيئين، أو رابطًا لكل منهما. أطلس يضعهما جنبًا إلى جنب نقطة بنقطة ويقول أيهما يناسب ما يهمك. يستخدم فقط ما تعطيه، فلا أسعار مختلقة.",
    "First one (text or a link)":"الأول (نص أو رابط)",
    "Second one (text or a link)":"الثاني (نص أو رابط)",
    "What matters most to you (optional)":"ما الذي يهمك أكثر (اختياري)",
    "Pay, hours and how close it is":"الراتب والساعات والمسافة",
    "Keep it in Drafts":"احفظه في المسودات",
    "Compare them":"قارن بينهما",
    "Comparison":"مقارنة",
    "Better fit":"الأنسب",
    "It depends":"يعتمد على الظروف",
    "Name a topic. Atlas teaches it as a short lesson, using your own Library notes when it has them, then quizzes you. The lesson is kept in Drafts.":"اكتب موضوعًا. أطلس يشرحه في درس قصير، من ملاحظات مكتبتك إن وُجدت، ثم يختبرك. الدرس يُحفظ في المسودات.",
    "How land comps work":"كيف تعمل مقارنات أسعار الأراضي",
    "How much you know":"كم تعرف عنه",
    "New to it":"جديد عليّ",
    "Know some":"أعرف القليل",
    "Know it well":"أعرفه جيدًا",
    "Uses your Library notes.":"يستخدم ملاحظات مكتبتك.",
    "Not quite.":"ليس تمامًا.",
    "Try the quiz again":"أعد الاختبار",
    "Translate between Arabic and English, or polish text in the same language so it reads clean. Like me writes it the way you write. Names and numbers stay exact, and any number that goes missing is flagged.":"ترجم بين العربية والإنجليزية، أو حسّن النص بنفس اللغة ليصبح واضحًا. «بأسلوبي» يكتبه كما تكتب أنت. الأسماء والأرقام تبقى كما هي، وأي رقم يختفي يتم التنبيه عليه.",
    "Polish (same language)":"تحسين (نفس اللغة)",
    "Like me":"بأسلوبي",
    "Standard (MSA)":"الفصحى",
    "Polished":"النص المحسَّن",
    "Polish again":"حسّنه مرة أخرى",
    "Translate it back":"ترجمه للغة الأصلية",
    "Ask about it in Talk":"اسأل عنه في المحادثة",
    "Stop and log it":"أوقف وسجّل",
    "Time’s up.":"انتهى الوقت.",
    "Log what you worked on?":"هل تسجّل ما عملت عليه؟",
    "What got done":"ما الذي أنجزته",
    "Log it":"سجّله",
    "Don’t log it":"لا تسجّله",
    "Something else (type it below)":"شيء آخر (اكتبه بالأسفل)",
    "Or type it":"أو اكتبه",
    "Write the lesson 4 script":"كتابة نص الدرس 4",
    "A focus session on one thing. The timer keeps running while you use the rest of Atlas, and you log it to your focus log when it ends. Totals are on Me, Focus timer.":"جلسة تركيز على شيء واحد. المؤقت يستمر بينما تستخدم باقي أطلس، وتسجّلها في سجل التركيز عند انتهائها. المجاميع في صفحة أنا، مؤقت التركيز.",
    "Focused today":"وقت التركيز اليوم",
    "Focus done: log it":"انتهى التركيز: سجّله",
    "Focus session done. Open it to log it.":"انتهت جلسة التركيز. افتحها لتسجيلها.",
    "Focus timer running":"مؤقت التركيز يعمل",
    "One idea a day from your own Library: your courses, notes and anything you saved. Atlas picks it, and it stays the same all day.":"فكرة واحدة كل يوم من مكتبتك: كورساتك وملاحظاتك وأي شيء حفظته. أطلس يختارها، وتبقى كما هي طوال اليوم.",
    "Teach me more":"علّمني المزيد",
    "Today’s card":"بطاقة اليوم",
    "Couldn’t load your contacts. Try again in a minute.":"تعذّر تحميل جهات الاتصال. حاول مرة أخرى بعد دقيقة.",
    "Everyone in your contact book with notes and when you last talked. The same contacts as Me, Networking contacts. Names you mention in Talk show up below so you can add them.":"كل من في دفتر جهات الاتصال مع الملاحظات وآخر مرة تحدثتما. هي نفس جهات الاتصال في صفحة أنا، جهات التواصل. الأسماء التي تذكرها في المحادثة تظهر بالأسفل لتضيفها.",
    "Search people":"ابحث عن شخص",
    "Nobody matches that.":"لا أحد يطابق ذلك.",
    "No contacts yet. Add the first one below.":"لا توجد جهات اتصال بعد. أضف أول شخص بالأسفل.",
    "Where you met (optional)":"أين تقابلتما (اختياري)",
    "We talked today":"تحدثنا اليوم",
    "not yet":"ليس بعد",
    "Met":"تقابلتما",
    "Open their link":"افتح رابطه",
    "Less":"أقل",
    "Draft a message":"اكتب مسودة رسالة",
    "Mentioned in your chats lately":"ذُكروا في محادثاتك مؤخرًا",
    "Not in your contacts yet":"ليسوا في جهات اتصالك بعد",
    "note went to your Library.":"ملاحظة أُضيفت إلى مكتبتك.",
    "notes went to your Library.":"ملاحظات أُضيفت إلى مكتبتك.",
    "Couldn’t load your saved notes. Try again in a minute.":"تعذّر تحميل ملاحظاتك المحفوظة. حاول مرة أخرى بعد دقيقة.",
    "Jot a note even with no internet. It waits on this device and goes to your Library when you are back online, so Atlas can use it in answers.":"اكتب ملاحظة حتى بدون إنترنت. تنتظر على هذا الجهاز وتذهب إلى مكتبتك عند عودة الاتصال، ليستخدمها أطلس في إجاباته.",
    "Keep note":"احفظ الملاحظة",
    "Waiting to sync":"في انتظار المزامنة",
    "Sync now":"زامن الآن",
    "Offline: it syncs when you are back":"بدون اتصال: ستتم المزامنة عند عودتك",
    "In your Library":"في مكتبتك",
    "Open the page":"افتح الصفحة",
    "Quick capture from any page":"حفظ سريع من أي صفحة",
    "On a computer: drag this button to your bookmarks bar. On any page, select some text (or nothing, to keep the whole page) and press it.":"على الكمبيوتر: اسحب هذا الزر إلى شريط الإشارات المرجعية. في أي صفحة، حدّد نصًا (أو لا شيء لحفظ الصفحة كلها) واضغطه.",
    "Drag me to your bookmarks bar":"اسحبني إلى شريط الإشارات المرجعية",
    "Save to Atlas":"احفظ في أطلس",
    "On your phone: add Atlas to your home screen, then use Share on any page and pick Atlas. Or open the capture page directly":"على هاتفك: أضف أطلس إلى الشاشة الرئيسية، ثم استخدم المشاركة في أي صفحة واختر أطلس. أو افتح صفحة الحفظ مباشرة",
    "Atlas note":"ملاحظة أطلس",
    "Reminder":"تذكير",
    "Calendar block":"فترة في التقويم",
    "Client note":"ملاحظة عميل",
    "Cash entry":"قيد مالي",
    "Habit tick":"علامة عادة",
    "Workout":"تمرين",
    "Focus session":"جلسة تركيز",
    "Library item":"عنصر في المكتبة",
    "Watch":"متابعة",
    "Deal update":"تحديث صفقة",
    "Call goal":"هدف المكالمات",
    "Sleep log":"سجل النوم",
    "Voice Studio job":"مهمة في استوديو الصوت",
    "Student answer":"إجابة طالب",
    "Quiz review":"مراجعة اختبار",
    "Deal steps":"خطوات الصفقة",
    "Deal note":"ملاحظة صفقة",
    "Couldn’t load your recent saves. Try again in a minute.":"تعذّر تحميل آخر ما تم حفظه. حاول مرة أخرى بعد دقيقة.",
    "Removes it again.":"يحذفه مرة أخرى.",
    "Removes them again.":"يحذفها مرة أخرى.",
    "Puts back what it was before.":"يعيده كما كان.",
    "Brings it back.":"يعيده.",
    "Unticks the habit for that day.":"يلغي علامة العادة لذلك اليوم.",
    "Removes that workout.":"يحذف ذلك التمرين.",
    "There is more than one workout that day, so undo it on your Me page.":"يوجد أكثر من تمرين في ذلك اليوم، فتراجع عنه من صفحة أنا.",
    "Everything Atlas saved for you in the last 24 hours. Undo takes a save back. A change to a deal, a goal or a log is undone on its own page, because Atlas didn’t keep the old value.":"كل ما حفظه أطلس لك في آخر 24 ساعة. التراجع يلغي الحفظ. تعديل صفقة أو هدف أو سجل يُلغى من صفحته، لأن أطلس لم يحتفظ بالقيمة القديمة.",
    "Change it on its own page.":"غيّره من صفحته.",
    "Nothing saved in the last 24 hours.":"لم يُحفظ شيء في آخر 24 ساعة.",
    "Save the changes to this template?":"حفظ التغييرات على هذا القالب؟",
    "Save this template?":"حفظ هذا القالب؟",
    "Couldn’t save it. Nothing was changed.":"تعذّر الحفظ. لم يتغير شيء.",
    "Template saved.":"تم حفظ القالب.",
    "Pick a task or type what you will work on.":"اختر مهمة أو اكتب ما ستعمل عليه.",
    "Add this person to your contacts?":"إضافة هذا الشخص إلى جهات اتصالك؟",
    "Added to your contacts.":"تمت الإضافة إلى جهات اتصالك.",
    "Save these notes?":"حفظ هذه الملاحظات؟",
    "No notes":"لا ملاحظات",
    "Keep this note and add it to your Library?":"حفظ هذه الملاحظة وإضافتها إلى مكتبتك؟",
    "You are offline. It syncs when you are back.":"أنت غير متصل. ستتم المزامنة عند عودة الاتصال.",
    "Kept.":"تم الحفظ.",
    "Log this focus session?":"تسجيل جلسة التركيز هذه؟",
    "Logged.":"تم التسجيل.",
    "There is no question in Talk yet. Ask one first.":"لا يوجد سؤال في المحادثة بعد. اسأل أولًا.",
    "Delete this template?":"حذف هذا القالب؟",
    "Couldn’t delete it. Nothing was changed.":"تعذّر الحذف. لم يتغير شيء.",
    "Template deleted. You can undo it in Recent saves.":"تم حذف القالب. يمكنك التراجع من آخر ما تم حفظه.",
    "About this text":"عن هذا النص",
    "Session discarded. Nothing was logged.":"تم تجاهل الجلسة. لم يُسجَّل شيء.",
    "Mark that you talked today?":"تسجيل أنكما تحدثتما اليوم؟",
    "Draft a short friendly message I can send to":"اكتب رسالة قصيرة ودودة أرسلها إلى",
    "Fill in the rest below, then press Add.":"أكمل الباقي بالأسفل، ثم اضغط إضافة.",
    "Delete this from your Library?":"حذف هذا من مكتبتك؟",
    "Undo this save?":"التراجع عن هذا الحفظ؟",
    "Couldn’t undo it. Nothing was changed.":"تعذّر التراجع. لم يتغير شيء."
  });
})();
