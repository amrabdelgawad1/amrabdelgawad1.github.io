// Atlas Helpers, course and client upgrades (Dec 2026, Atlas ideas 6 to 14). Amr only, plugged into assistant-helpers2.js.
//   Course: pick any lesson of the Acquisitions Playbook as the source for the lesson builder, the quiz maker, the Arabic
//   version and the new content maker; practise a quiz right here and log the score; draft answers for every waiting
//   student question at once (students never see a draft: Amr posts each answer himself).
//   Clients: the proposal writer's screening answers and "I applied" (adds the job to the job tracker on Confirm), the
//   CV keyword match, the new lead tracker (paste a conversation, check the plan, Confirm to save) and an interview prep
//   pack with a mock interview from its questions.
//   Every save waits for Confirm. Nothing here sends, posts or pays: messages are drafts he sends himself.
(function(){
  'use strict';
  const X = window.AtlasHelpers2; if (!X) return;
  let A = null, C = null, H = null, hooked = false;
  const e = s => C.esc(s), t = s => C.tr(s);
  // a few styles for the practice quiz and the lesson picker (kept here so no other stylesheet changes)
  try {
    const st = document.createElement('style');
    st.textContent = '.cc-pick{gap:8px;flex-wrap:wrap}.cc-pick .as-sel{min-width:0;max-width:100%}.cc-opts{display:grid;gap:8px;margin:10px 0}'
      + '.cc-opt{text-align:start;justify-content:flex-start;white-space:normal;line-height:1.4}.cc-opt.is-on{border-color:var(--acc);box-shadow:0 0 0 1px var(--acc) inset}'
      + '.cc-opt.is-right{border-color:var(--ok);box-shadow:0 0 0 1px var(--ok) inset}.cc-opt.is-wrong{border-color:var(--bad);box-shadow:0 0 0 1px var(--bad) inset}.cc-box{margin-top:14px}';
    document.head.appendChild(st);
  } catch (_) {}
  const K = { mods:null, items:{}, src:{}, keep:{}, prac:null, batch:null, cl:null, plan:null, mock:null, applied:{}, busy:{}, err:{} };

  // ---------- two new tiles
  const addTile = (gid, id, lab, after) => {
    const g = X.GROUPS.find(x => x[0] === gid); if (!g || g[2].some(h => h[0] === id)) return;
    const i = after ? g[2].findIndex(h => h[0] === after) : -1; g[2].splice(i < 0 ? g[2].length : i + 1, 0, [id, lab]);
  };
  addTile('content', 'repurpose', 'From a lesson', 'captions');
  addTile('career', 'clients', 'Clients', 'propfollow');
  Object.assign(X.LAB, { repurpose:'Lesson into posts and video scripts', clients:'Lead tracker and follow-ups' });

  const base = { init:X.init, submit:X.submit, click:X.click, input:X.input, confirm:X.confirm, settingsHtml:X.settingsHtml, settingsBody:X.settingsBody, textFor:X.textFor, leave:X.leave || (() => {}) };
  X.init = function(api){ base.init(api); A = api; C = api.C; H = api.H; hook(); };
  X.leave = function(){ base.leave(); };

  const busyBtn = (attr, lab, on, cls) => A.b(attr + (on ? ' disabled' : ''), on ? 'Working on it…' : lab, cls || 'as-btn');
  const confirmHere = ref => H.confirm && H.confirm.kind === 'cc' && H.confirm.ref === ref ? A.confirmBox() : '';
  const ask = (ref, head, lines, run) => { H.confirm = { kind:'cc', ref, head, lines:lines.filter(Boolean), run }; A.redraw(); };
  const help = id => '<p class="am-hint">' + e(t(id)) + '</p>';
  const list = (head, xs) => xs && xs.length ? '<p class="am-hint"><b>' + e(t(head)) + '</b> <span translate="no">' + e(xs.join(', ')) + '</span></p>' : '';
  const sel = (attr, opts, cur) => '<select class="as-sel" ' + attr + '>' + opts.map(o => '<option value="' + e(o[0]) + '"' + (String(cur == null ? '' : cur) === String(o[0]) ? ' selected' : '') + '>' + e(o[2] ? o[1] : t(o[1])) + '</option>').join('') + '</select>';

  // ---------- a lesson from the course as the source
  function loadMods(){
    if (K.mods) return; K.mods = 'loading';
    A.call('/helper', { id:'lesson', input:{ lessons:true } }).then(r => { K.mods = r.modules || []; A.redraw(); }).catch(er => { K.mods = { err:er.message }; A.redraw(); });
  }
  function loadItems(m){
    if (!m || K.items[m]) return; K.items[m] = 'loading';
    A.call('/helper', { id:'lesson', input:{ lessons:true, module:m } }).then(r => { K.items[m] = r.items || []; A.redraw(); }).catch(() => { K.items[m] = []; A.redraw(); });
  }
  function picker(id){
    loadMods();
    const s = K.src[id] || {}, mods = Array.isArray(K.mods) ? K.mods : [], items = Array.isArray(K.items[s.module]) ? K.items[s.module] : [];
    if (K.mods && K.mods.err) return A.failNote(t('Couldn’t load the course lessons. Try again in a minute.'));
    return '<div class="as-itm cc-pick">' + sel('data-hx-cmod="' + id + '" aria-label="' + e(t('Module')) + '"', [['', K.mods === 'loading' ? 'Loading…' : 'Pick a module']].concat(mods.map(m => [m.id, m.title, 1])), s.module) +
      (s.module ? sel('data-hx-citem="' + id + '" aria-label="' + e(t('Lesson')) + '"', [['', K.items[s.module] === 'loading' ? 'Loading…' : 'Pick a lesson']].concat(items.map(x => [x.id, x.id + ' ' + x.title, 1])), s.item) : '') + '</div>';
  }
  const picked = id => { const s = K.src[id] || {}; return s.module && s.item ? { module:s.module, item:s.item } : null; };
  const needPick = id => { H.note = t('Pick a module and a lesson first.'); A.redraw(); return null; };
  const keep = (key, def) => K.keep[key] != null ? K.keep[key] : def;

  // ---------- wiring into the existing helper views (once)
  function hook(){
    if (hooked) return; hooked = true;
    const V = A.views ? A.views() : {}, E = A.extras ? A.extras() : {};
    // 7. Lesson builder: rebuild a lesson from the course
    if (V.lesson) { const b = V.lesson; V.lesson = () => b() + '<section class="as-grp cc-box"><h3>' + e(t('Rebuild a lesson from your course')) + '</h3>' +
      help('Atlas keeps every idea and example in the lesson, explains each one fully and adds what is missing (flip cards, steps, a call scenario, drills, a quiz). Then it checks the result and fixes any gaps once. Nothing is published.') +
      picker('lesson') + '<div class="as-addrow">' + busyBtn('data-hx-crun="lesson"', 'Rebuild this lesson', H.busy.lesson, 'as-go') + '</div></section>'; }
    if (E.lesson) { const b = E.lesson; E.lesson = r => (r.fixed ? '<p class="am-hint">' + e(t('Atlas found gaps in the first version and fixed them.')) + '</p>' : '') + b(r); }
    // 11. Proposal writer: screening answers and "I applied"
    if (E.upwork) { const b = E.upwork; E.upwork = r => b(r) + (r.drafts || []).map((d, i) => d.id ? '<div class="am-card cc-apply"><b translate="no">' + e(d.title) + '</b>' +
      (d.client ? '<p class="am-hint">' + e(t('Starts with the client’s name:')) + ' <span translate="no">' + e(d.client) + '</span></p>' : '') +
      ((d.answers || []).some(x => x.check) ? '<p class="am-need">' + e(t('I took a number out of a screening answer because it isn’t in your profile facts. Fill any [blanks] before you send.')) + '</p>' : (d.answers || []).length ? '<p class="am-hint">' + e(t('Screening answers are under the proposal. Fill any [blanks] before you send.')) + '</p>' : '') +
      '<div class="as-itm">' + (K.applied[d.id] ? '<span class="am-hint">' + e(t('Added to your job tracker. Atlas reminds you to follow up in 5 days.')) + '</span>' : A.b('data-hx-capply="' + i + '"', 'I applied, add to job tracker', 'as-link')) + '</div>' + confirmHere('apply:' + i) + '</div>' : '').join(''); }
    // 8. Quiz maker
    if (X.views.exam) { const b = X.views.exam; X.views.exam = () => b() + '<section class="as-grp cc-box"><h3>' + e(t('Quiz from a course lesson')) + '</h3>' +
      help('Mixed questions (one answer, scenarios, and pick all that apply), each checked against the lesson. Practise it here or download it for the course quiz page.') + picker('exam') +
      A.field('Questions', '<input class="am-in" type="number" min="3" max="30" data-hx-ckeep="exam.count" value="' + e(keep('exam.count', 10)) + '">') +
      '<div class="as-addrow">' + busyBtn('data-hx-crun="exam"', 'Make the quiz', H.busy.exam, 'as-go') + '</div></section>'; }
    { const b = X.extra.exam; X.extra.exam = r => (b ? b(r) : A.pre(r.body || '')) + (r.quiz ? quizTools(r) : ''); }
    // 9. Arabic version: any lesson, his dialect
    if (X.views.arabic) { const b = X.views.arabic; X.views.arabic = () => b() + '<section class="as-grp cc-box"><h3>' + e(t('Arabic version of a course lesson')) + '</h3>' +
      help('Translates the whole lesson in your teaching style and keeps the flip cards, steps and other interactive parts working. Numbers that go missing are flagged. When the lesson has a quiz and drills, they are translated too.') + picker('arabic') +
      A.field('Arabic', sel('data-hx-ckeep="arabic.dialect"', [['', 'Your default (Settings)'], ['msa', 'Modern Standard'], ['egy', 'Egyptian']], keep('arabic.dialect', ''))) +
      '<div class="as-addrow">' + busyBtn('data-hx-crun="arabic"', 'Write the Arabic version', H.busy.arabic, 'as-go') + '</div></section>'; }
    { const b = X.extra.arabic; X.extra.arabic = r => (b ? b(r) : '<div class="am-reph"><b translate="no">' + e(r.title || '') + '</b>' + A.copyBtn('out:arabic') + '</div><div class="ah-pre" translate="no" dir="rtl" lang="ar">' + e(r.body || '') + '</div>') +
      ((r.check || []).length ? '<ul class="am-steps">' + r.check.map(x => '<li class="am-need">' + e(t(x)) + '</li>').join('') + '</ul>' : '') + (r.quiz_ar ? '<p class="am-hint">' + e(t('The quiz and drills are in Arabic too.')) + '</p>' : ''); }
    // 6. Student helper: draft answers for every waiting question
    if (X.views.tutor) { const b = X.views.tutor; X.views.tutor = () => tutorBox() + b(); }
    // 12. CV tailor: keyword match
    { const b = X.extra.cv; X.extra.cv = r => (b ? b(r) : A.pre(r.body || '')) + matchHtml(r.match); }
    // 14. Interview prep: a prep pack and a mock interview from it
    if (X.views.interview) { const b = X.views.interview; X.views.interview = () => packBox() + '<section class="as-grp"><h3>' + e(t('Mock interview by role')) + '</h3>' + b() + '</section>'; }
  }

  // ======================================================================
  // 8. Practice a quiz here
  function quizTools(r){
    const q = r.quiz, c = r.counts || {};
    return '<p class="am-hint">' + e(q.questions.length + ' ' + t('questions') + ' · ' + t('pass at') + ' ' + q.passMark + '%' + (c.scenario || c.multiple ? ' · ' + (c.scenario || 0) + ' ' + t('scenarios') + ', ' + (c.multiple || 0) + ' ' + t('pick all that apply') : '')) + '</p>' +
      '<div class="as-itm">' + A.b('data-hx-cprac="1"', K.prac && !K.prac.done ? 'Start over' : 'Practise it now', 'as-btn') + A.b('data-hx-cquizjson="1"', 'Download for the course quiz page', 'as-link') + '</div>' + (K.prac ? pracHtml() : '');
  }
  function pracHtml(){
    const p = K.prac, qs = p.quiz.questions;
    if (p.done) {
      const score = Math.round(p.right / qs.length * 100), pass = score >= p.quiz.passMark;
      return '<div class="am-card cc-prac"><p class="ah-big">' + e(score + '%') + '</p><p class="am-hint">' + e(p.right + ' / ' + qs.length + ' ' + t('right') + ' · ' + t(pass ? 'You passed.' : 'Not a pass yet. Go over the lesson and try again.')) + '</p>' +
        (p.logged ? '<p class="am-hint">' + e(t('Score saved to your practice log.')) + '</p>' : '') + '</div>';
    }
    const q = qs[p.i], multi = q.type === 'multiple', mine = p.picks[q.id] || [];
    const right = q.options.filter(o => o.correct).map(o => o.id), ok = p.checked && right.length === mine.length && right.every(x => mine.includes(x));
    return '<div class="am-card cc-prac"><p class="am-hint">' + e(t('Question') + ' ' + (p.i + 1) + ' / ' + qs.length + (multi ? ' · ' + t('pick all that apply') : '')) + '</p>' +
      '<p class="ah-big" translate="no">' + e(q.prompt) + '</p><div class="cc-opts">' + q.options.map(o => {
        const on = mine.includes(o.id), cls = p.checked ? (o.correct ? ' is-right' : on ? ' is-wrong' : '') : on ? ' is-on' : '';
        return '<button type="button" class="as-btn cc-opt' + cls + '" data-hx-copt="' + e(o.id) + '" aria-pressed="' + on + '"' + (p.checked ? ' disabled' : '') + '><b>' + e(o.id) + '</b> <span translate="no">' + e(o.text) + '</span></button>';
      }).join('') + '</div>' +
      (p.checked ? '<p class="' + (ok ? 'am-hint' : 'am-need') + '">' + e(t(ok ? 'Right.' : 'Not quite.')) + (q.explanation ? ' <span translate="no">' + e(q.explanation) + '</span>' : '') + '</p>' : '') +
      '<div class="as-addrow">' + (p.checked ? A.b('data-hx-cnext="1"', p.i + 1 < qs.length ? 'Next question' : 'See my score', 'as-go') : A.b('data-hx-ccheck="1"' + (mine.length ? '' : ' disabled'), 'Check', 'as-go')) + '</div></div>';
  }
  async function finishPrac(){
    const p = K.prac, r = H.out.exam || {}; p.done = true; A.redraw();
    try { await A.call('/helper', { id:'exam', input:{ score:Math.round(p.right / p.quiz.questions.length * 100), right:p.right, total:p.quiz.questions.length, title:p.quiz.title, draft_id:r.id || undefined } }); p.logged = true; } catch (_) {}
    A.redraw();
  }

  // ======================================================================
  // 6. Student questions: one press drafts answers for all of them
  function tutorBox(){
    const s = H.settings || {}, direct = s.tutor_mode === 'direct', bt = K.batch;
    return '<section class="as-grp cc-box"><h3>' + e(t('Answer drafts for waiting questions')) + '</h3>' +
      help(direct ? 'Students who ask Atlas inside a lesson get an answer right away (you can change this in Settings).' : 'Students’ questions wait for you. Atlas drafts each answer from the lesson, and nothing reaches a student until you post it here or on the Questions page.') +
      '<div class="as-addrow">' + busyBtn('data-hx-cbatch="1"', 'Draft answers for waiting questions', K.busy.batch, 'as-go') + '</div>' + (K.err.batch ? A.failNote(K.err.batch) : '') +
      (bt ? '<p class="am-hint">' + e(bt.body) + '</p>' + ((bt.drafts || []).filter(d => d.body).length ? '<ul class="am-list">' + bt.drafts.filter(d => d.body).map(d => '<li><b translate="no">' + e(d.name || t('Student')) + ':</b> <span translate="no">' + e(d.question || '') + '</span>' +
        (/^\[Check\]/.test(d.body) ? '<p class="am-need">' + e(t('Atlas isn’t sure about this one. Check it against the lesson.')) + '</p>' : '') + A.pre(d.body) + '</li>').join('') + '</ul>' + help('Open each question below (or on the Questions page) to edit and post it.') : '') : '') + '</section>';
  }

  // ======================================================================
  // 12. CV keyword match
  function matchHtml(m){
    if (!m || m.score == null) return '';
    return '<div class="am-card cc-match"><p class="am-hint"><b>' + e(t('Keyword match')) + ':</b> ' + e(m.score + '% · ' + m.in_cv.length + ' / ' + m.total) + '</p>' +
      list('In the CV:', m.in_cv) + list('In your facts but not in the CV:', m.add) + list('Not in your facts (only add if true):', m.missing) + '</div>';
  }

  // ======================================================================
  // 14. Interview prep pack and a mock interview with its questions
  function packBox(){
    const r = H.out.interview && H.out.interview.pack ? H.out.interview : null, m = K.mock;
    return '<section class="as-grp cc-box"><h3>' + e(t('Prep pack from a job post')) + '</h3>' +
      help('Paste the job post. Atlas writes the questions this interviewer is likely to ask, your answers from your own facts, a 60 second intro, questions to ask them and how to handle weak spots.') +
      '<form class="as-add as-iform" data-h-form="cc:ivpack">' + A.field('Job post', '<textarea name="post" rows="5" maxlength="6000" required></textarea>') + A.go('Make the prep pack', 'interview') + '</form>' +
      (H.err.interview && !m ? A.failNote(H.err.interview) : '') +
      (r ? '<div class="am-jobl"><div class="am-reph"><b translate="no">' + e(r.title) + '</b>' + A.copyBtn('out:interview') + '</div>' + ((r.check || []).length ? '<p class="am-need">' + e(t(r.check[0])) + '</p>' : '') + A.pre(r.body) +
        '<div class="as-addrow">' + A.b('data-hx-cmock="1"', m ? 'Start the mock again' : 'Practise with these questions', 'as-btn') + '</div></div>' : '') + (m ? mockHtml() : '') + '</section>';
  }
  function mockHtml(){
    const m = K.mock;
    return '<div class="am-jobl"><ul class="am-list">' + m.lines.map(x => '<li class="' + (x.r === 'me' ? 'ah-me' : 'ah-them') + '"><b>' + e(t(x.r === 'me' ? 'You' : 'Interviewer')) + ':</b> <span translate="no">' + e(x.t) + '</span></li>').join('') + '</ul>' +
      (m.result ? A.pre(m.result.body) : '<form class="as-add as-iform" data-h-form="cc:mocksay">' + (m.done ? '' : A.field('Your answer', '<textarea name="say" rows="3" maxlength="800"></textarea>') +
        '<div class="as-addrow"><button type="submit" class="as-go"' + (m.busy ? ' disabled' : '') + '>' + e(t(m.busy ? 'Working on it…' : 'Answer')) + '</button>') + (m.done ? '<div class="as-addrow">' : '') +
        A.b('data-hx-cmockend="1"' + (m.busy || !m.lines.some(x => x.r === 'me') ? ' disabled' : ''), 'Finish and score me', m.done ? 'as-go' : 'as-link') + '</div></form>') + (m.err ? A.failNote(m.err) : '') + '</div>';
  }
  async function mockTurn(){
    const m = K.mock; m.busy = true; m.err = ''; A.redraw();
    try { const r = await A.call('/helper', { id:'interview', input:{ questions:m.qs, transcript:m.lines } }); if (r.say) m.lines.push({ r:'them', t:r.say }); m.done = !!r.done; }
    catch (er) { m.err = er.message; }
    m.busy = false; A.redraw();
  }

  // ======================================================================
  // 10. Content maker (new tile) and 13. Lead tracker (new tile)
  const PLATS = [['linkedin', 'LinkedIn'], ['instagram', 'Instagram'], ['facebook', 'Facebook'], ['x', 'X'], ['tiktok', 'TikTok']];
  X.views.repurpose = () => {
    const ls = (H.drafts || []).filter(d => /^(lesson|arabic|vscript)$/.test(d.helper));
    return A.hint('Turns one lesson into posts for your channels and short video scripts you can send to Voice Studio. Pick a course lesson, a lesson draft, or paste a lesson. Nothing is posted: you post it yourself.') +
      '<form class="as-add as-iform" data-h-form="cc:repurpose"><p class="am-hint">' + e(t('From your course')) + '</p>' + picker('repurpose') +
      (ls.length ? A.field('Or a lesson draft', '<select class="as-sel" name="draft_id"><option value="">' + e(t('None')) + '</option>' + ls.slice(0, 30).map(d => '<option value="' + e(d.id) + '">' + e(d.title) + '</option>').join('') + '</select>') : '') +
      A.field('Or paste the lesson', '<textarea name="text" rows="5" maxlength="30000"></textarea>') +
      '<p class="am-hint">' + e(t('Platforms')) + '</p><div class="as-itm">' + PLATS.map((p, i) => '<label class="am-chk"><input type="checkbox" name="platforms" value="' + p[0] + '"' + (i < 3 ? ' checked' : '') + '> ' + e(p[1]) + '</label>').join('') + '</div>' +
      A.field('Posts', '<input class="am-in" type="number" name="posts" min="1" max="6" value="3">') + A.field('Video scripts', '<input class="am-in" type="number" name="scripts" min="0" max="4" value="2">') +
      A.go('Make the posts and scripts', 'repurpose') + '</form>' + A.resultBox('repurpose') + A.recent('repurpose', 3);
  };
  X.extra.repurpose = r => '<div class="am-reph"><b translate="no">' + e(r.title || '') + '</b>' + A.copyBtn('out:repurpose') + '</div>' +
    ((r.check || []).length ? '<ul class="am-steps">' + r.check.map(x => '<li class="am-need">' + e(t(x)) + '</li>').join('') + '</ul>' : '') +
    (r.posts || []).map((p, i) => '<div class="am-card"><div class="am-reph"><b>' + e(p.platform) + '</b><span>' + e(String(p.text || '').length + ' ' + t('characters')) + '</span>' + A.copyBtn('ccpost:' + i) + '</div>' + A.pre(p.text) + '</div>').join('') +
    (r.scripts || []).map((s, i) => '<div class="am-card"><div class="am-reph"><b translate="no">' + e(s.title) + '</b><span>' + e((s.words || 0) + ' ' + t('words')) + '</span>' + A.copyBtn('ccscript:' + i) + '</div>' +
      (s.hook ? '<p class="am-hint"><b>' + e(t('Hook')) + ':</b> <span translate="no">' + e(s.hook) + '</span></p>' : '') + A.pre(s.narration) +
      ((s.on_screen || []).length ? '<p class="am-hint"><b>' + e(t('On screen')) + ':</b> <span translate="no">' + e(s.on_screen.join(' · ')) + '</span></p>' : '') +
      '<div class="as-itm">' + A.b('data-hx-cvoice="' + i + '"', 'Send to Voice Studio', 'as-link') + '</div>' + (H.confirm && H.confirm.kind === 'voice' && H.confirm.cc === 'rep:' + i ? A.confirmBox() : '') + '</div>').join('');

  X.views.clients = () => {
    if (K.cl == null && !K.busy.cl) loadClients();
    const c = K.cl, p = K.plan;
    return A.hint('Your client conversations and who to follow up with, from your lead tracker, job tracker and contacts. Paste a conversation and Atlas fills in the lead for you to check. Nothing is saved until you press Confirm, and follow-up messages are drafts you send yourself.') +
      (K.err.cl ? A.failNote(K.err.cl) : '') + (c ? A.pre(c.body) : '<p class="as-none">' + e(t('Loading…')) + '</p>') +
      (c && (c.leads || []).length ? '<section class="as-grp"><h3>' + e(t('Open leads')) + '</h3><ul class="am-list">' + c.leads.slice(0, 40).map(l => '<li><div class="am-reph"><b translate="no">' + e(l.name) + '</b><span>' + e(t(l.stage)) + '</span></div>' +
        '<div class="as-itm">' + busyBtn('data-hx-cdraft="' + e(l.id) + '"', 'Draft a follow-up', H.busy.clients && K.drafting === String(l.id), 'as-link') + '</div></li>').join('') + '</ul></section>' : '') +
      A.resultBox('clients') + '<div class="as-itm">' + busyBtn('data-hx-creload="1"', 'Refresh', K.busy.cl, 'as-link') + '</div>' +
      '<form class="as-add as-iform" data-h-form="cc:clog"><h3 class="ak-h">' + e(t('Log a conversation')) + '</h3>' +
      A.field('Paste messages, an email thread or your call notes', '<textarea name="text" rows="6" maxlength="12000" required></textarea>') +
      '<div class="as-addrow"><button type="submit" class="as-go"' + (K.busy.plan ? ' disabled' : '') + '>' + e(t(K.busy.plan ? 'Working on it…' : 'Read it')) + '</button></div></form>' + (K.err.plan ? A.failNote(K.err.plan) : '') +
      (p ? '<div class="am-jobl">' + A.pre(p.body) + '<div class="as-addrow">' + A.b('data-hx-csave="1"', 'Save to my lead tracker', 'as-go') + A.b('data-hx-cplanx="1"', 'Cancel', 'as-link') + '</div>' + confirmHere('csave') + '</div>' : '');
  };
  async function loadClients(){
    K.busy.cl = true; K.err.cl = ''; A.redraw();
    try { K.cl = await A.call('/helper', { id:'clients', input:{ mode:'today' } }); } catch (er) { K.err.cl = er.message; K.cl = K.cl || { body:'' }; }
    K.busy.cl = false; A.redraw();
  }

  // ---------- forms
  X.submit = async function(id, fd, val){
    if (!/^cc:/.test(id)) return base.submit(id, fd, val);
    switch (id.slice(3)) {
      case 'repurpose': {
        const s = picked('repurpose') || {}, o = { ...s, platforms:fd.getAll('platforms'), posts:+val('posts') || 3, scripts:val('scripts') === '' ? 2 : +val('scripts') };
        if (!s.module) { if (val('draft_id')) o.draft_id = val('draft_id'); else if (val('text')) o.text = String(fd.get('text')); else { H.note = t('Pick a course lesson, a lesson draft, or paste a lesson first.'); return A.redraw(); } }
        return A.run('repurpose', o);
      }
      case 'ivpack': K.mock = null; return A.run('interview', { pack:true, post:String(fd.get('post') || '') });
      case 'mocksay': { const m = K.mock, s = val('say'); if (!m || !s || m.busy) return; m.lines.push({ r:'me', t:s }); return mockTurn(); }
      case 'clog': {
        K.busy.plan = true; K.err.plan = ''; K.plan = null; H.confirm = null; A.redraw();
        try { K.plan = await A.call('/helper', { id:'clients', input:{ mode:'log', text:String(fd.get('text') || '') } }); } catch (er) { K.err.plan = er.message; }
        K.busy.plan = false; return A.redraw();
      }
    }
  };
  // ---------- buttons
  X.click = async function(k, v, el){
    switch (k) {
      case 'hxCrun': {
        const s = picked(v); if (!s) return needPick(v);
        if (v === 'lesson') return A.run('lesson', s);
        if (v === 'exam') { K.prac = null; return A.run('exam', { ...s, count:Math.min(30, Math.max(3, +keep('exam.count', 10) || 10)) }); }
        if (v === 'arabic') { const d = keep('arabic.dialect', ''); return A.run('arabic', d ? { ...s, dialect:d } : s); }
        return;
      }
      case 'hxCprac': { const r = H.out.exam; if (r && r.quiz) K.prac = { quiz:r.quiz, i:0, picks:{}, checked:false, right:0, done:false }; return A.redraw(); }
      case 'hxCopt': {
        const p = K.prac; if (!p || p.checked) return; const q = p.quiz.questions[p.i], cur = p.picks[q.id] || [];
        p.picks[q.id] = q.type === 'multiple' ? (cur.includes(v) ? cur.filter(x => x !== v) : cur.concat(v)) : [v]; return A.redraw();
      }
      case 'hxCcheck': {
        const p = K.prac; if (!p) return; const q = p.quiz.questions[p.i], mine = p.picks[q.id] || [], right = q.options.filter(o => o.correct).map(o => o.id);
        p.checked = true; if (right.length === mine.length && right.every(x => mine.includes(x))) p.right++; return A.redraw();
      }
      case 'hxCnext': { const p = K.prac; if (!p) return; if (p.i + 1 < p.quiz.questions.length) { p.i++; p.checked = false; return A.redraw(); } return finishPrac(); }
      case 'hxCquizjson': { const r = H.out.exam; if (r && r.quiz) A.save(new Blob([JSON.stringify(r.quiz, null, 2)], { type:'application/json' }), A.fileName(r.quiz.title) + '.json'); return; }
      case 'hxCbatch': {
        K.busy.batch = true; K.err.batch = ''; A.redraw();
        try { K.batch = await A.call('/helper', { id:'tutor', input:{ batch:true } }); } catch (er) { K.err.batch = er.message; }
        K.busy.batch = false; A.redraw();
        try { await base.click('hxReload', 'questions', el); } catch (_) {}
        return;
      }
      case 'hxCapply': {
        const d = ((H.out.upwork || {}).drafts || [])[+v]; if (!d) return;
        return ask('apply:' + v, 'Add this job to your job tracker?', [String(d.title || '').replace(/^Upwork:\s*/, ''), t('Status: sent. Follow-up reminder in 5 days.')], async () => {
          await A.call('/helper', { id:'upwork', input:{ applied:true, confirmed:true, title:d.title, draft_id:d.id || undefined, client:d.client || undefined, rate:d.rate ? '$' + d.rate + '/hr' : undefined } });
          K.applied[d.id] = true; H.note = t('Added to your job tracker.');
        });
      }
      case 'hxCvoice': {
        const s = ((H.out.repurpose || {}).scripts || [])[+v]; if (!s || !s.narration) return;
        H.confirm = { kind:'voice', cc:'rep:' + v, head:'Send this script to Voice Studio?', lines:[s.title, (s.words || 0) + ' ' + t('words')], title:s.title, text:s.narration }; return A.redraw();
      }
      case 'hxCmock': { const r = H.out.interview; if (!r || !r.pack) return; K.mock = { qs:r.pack.questions, role:r.pack.role, post:'', lines:[] }; return mockTurn(); }
      case 'hxCmockend': {
        const m = K.mock; if (!m || m.busy) return; m.busy = true; A.redraw();
        try { m.result = await A.call('/helper', { id:'interview', input:{ role:m.role, transcript:m.lines, feedback:true } }); } catch (er) { m.err = er.message; }
        m.busy = false; return A.redraw();
      }
      case 'hxCdraft': K.drafting = String(v); return A.run('clients', { mode:'draft', lead_id:+v });
      case 'hxCreload': return loadClients();
      case 'hxCplanx': K.plan = null; H.confirm = null; return A.redraw();
      case 'hxCsave': {
        const p = K.plan; if (!p || !p.plan) return;
        return ask('csave', 'Save this to your lead tracker?', String(p.body || '').split('\n').slice(0, 4), async () => {
          await A.call('/helper', { id:'clients', input:{ mode:'save', plan:p.plan, confirmed:true } });
          K.plan = null; H.note = t('Saved to your lead tracker.'); loadClients();
        });
      }
    }
    return base.click(k, v, el);
  };
  X.input = function(el){
    const d = el.dataset;
    if (d.hxCmod) { K.src[d.hxCmod] = { module:el.value, item:'' }; loadItems(el.value); return A.redraw(); }
    if (d.hxCitem) { K.src[d.hxCitem] = Object.assign({}, K.src[d.hxCitem], { item:el.value }); return; }
    if (d.hxCkeep) { K.keep[d.hxCkeep] = el.value; return; }
    return base.input(el);
  };
  X.confirm = async function(c){ if (c.kind !== 'cc') return base.confirm(c); await c.run(); };
  X.textFor = key => {
    const [k, v] = String(key).split(/:(.+)/);
    if (k === 'ccpost') { const p = ((H.out.repurpose || {}).posts || [])[+v]; return p ? p.text : ''; }
    if (k === 'ccscript') { const s = ((H.out.repurpose || {}).scripts || [])[+v]; return s ? [s.title, s.hook, s.narration].filter(Boolean).join('\n\n') : ''; }
    return base.textFor ? base.textFor(key) : '';
  };

  // ---------- settings
  X.settingsHtml = s => base.settingsHtml(s) + '<h3 class="am-hint"><b>' + e(t('Course questions and clients')) + '</b></h3>' +
    A.field('Student questions', sel('name="tutor_mode"', [['review', 'Wait for me: Atlas drafts, I post each answer'], ['direct', 'Atlas answers students right away']], s.tutor_mode || 'review')) +
    A.field('Arabic lessons in', sel('name="arabic_dialect"', [['msa', 'Modern Standard'], ['egy', 'Egyptian']], s.arabic_dialect || 'msa')) +
    '<label class="am-chk"><input type="checkbox" name="clients_on"' + (s.clients_on !== false ? ' checked' : '') + '> ' + e(t('Ring the bell once a day when client follow-ups are due')) + '</label>' +
    A.field('Follow-up bell time (Cairo time)', '<input class="am-in" type="time" name="clients_time" value="' + e(s.clients_time || '16:30') + '">') +
    A.field('A lead counts as gone quiet after (days)', '<input class="am-in" type="number" name="clients_quiet" min="3" max="60" value="' + e(s.clients_quiet || 10) + '">');
  X.settingsBody = (fd, val, body) => {
    base.settingsBody(fd, val, body);
    Object.assign(body, { tutor_mode:val('tutor_mode') || 'review', arabic_dialect:val('arabic_dialect') || 'msa', clients_on:!!fd.get('clients_on') });
    if (val('clients_time')) body.clients_time = val('clients_time');
    if (val('clients_quiet') !== '') body.clients_quiet = +val('clients_quiet');
  };
})();

// Arabic for this file (kept here so it doesn't clash with the other Atlas threads' edits to ar-more.js).
(function(){
  'use strict';
  const L = window.AppLang;
  if (!L || !L.AR) return;
  Object.assign(L.AR, {
    "From a lesson":"من درس", "Clients":"العملاء", "Lesson into posts and video scripts":"درس إلى منشورات ونصوص فيديو", "Lead tracker and follow-ups":"متابعة العملاء المحتملين",
    "Module":"الوحدة", "Lesson":"الدرس", "Pick a module":"اختر وحدة", "Pick a lesson":"اختر درسًا", "Pick a module and a lesson first.":"اختر وحدة ودرسًا أولًا.",
    "Couldn’t load the course lessons. Try again in a minute.":"تعذّر تحميل دروس الكورس. حاول مرة أخرى بعد دقيقة.",
    "Rebuild a lesson from your course":"أعد بناء درس من الكورس", "Rebuild this lesson":"أعد بناء هذا الدرس",
    "Atlas keeps every idea and example in the lesson, explains each one fully and adds what is missing (flip cards, steps, a call scenario, drills, a quiz). Then it checks the result and fixes any gaps once. Nothing is published.":"يحتفظ أطلس بكل فكرة ومثال في الدرس، ويشرح كل واحدة كاملة، ويضيف الناقص (بطاقات قلب، خطوات، سيناريو مكالمة، تدريبات، اختبار). ثم يراجع النتيجة ويصلح أي نقص مرة واحدة. لا يُنشر شيء.",
    "Atlas found gaps in the first version and fixed them.":"وجد أطلس نقصًا في النسخة الأولى وأصلحه.",
    "Starts with the client’s name:":"يبدأ باسم العميل:", "I applied, add to job tracker":"قدّمت، أضفها إلى متابعة الوظائف",
    "Added to your job tracker. Atlas reminds you to follow up in 5 days.":"أُضيفت إلى متابعة الوظائف. سيذكّرك أطلس بالمتابعة بعد 5 أيام.",
    "I took a number out of a screening answer because it isn’t in your profile facts. Fill any [blanks] before you send.":"حذفت رقمًا من إجابة سؤال لأنه ليس في معلوماتك. املأ أي [فراغات] قبل الإرسال.",
    "Screening answers are under the proposal. Fill any [blanks] before you send.":"إجابات الأسئلة تحت العرض. املأ أي [فراغات] قبل الإرسال.",
    "Add this job to your job tracker?":"إضافة هذه الوظيفة إلى متابعة الوظائف؟", "Status: sent. Follow-up reminder in 5 days.":"الحالة: أُرسل. تذكير بالمتابعة بعد 5 أيام.", "Added to your job tracker.":"أُضيفت إلى متابعة الوظائف.",
    "Quiz from a course lesson":"اختبار من درس في الكورس", "Make the quiz":"اصنع الاختبار", "Questions":"الأسئلة",
    "Mixed questions (one answer, scenarios, and pick all that apply), each checked against the lesson. Practise it here or download it for the course quiz page.":"أسئلة متنوعة (إجابة واحدة، سيناريوهات، واختر كل ما ينطبق)، كل منها مراجَع مع الدرس. تدرّب عليه هنا أو نزّله لصفحة اختبار الكورس.",
    "questions":"أسئلة", "pass at":"النجاح عند", "scenarios":"سيناريوهات", "pick all that apply":"اختر كل ما ينطبق", "Practise it now":"تدرّب عليه الآن", "Start over":"ابدأ من جديد",
    "Download for the course quiz page":"نزّله لصفحة اختبار الكورس", "Question":"سؤال", "Check":"تحقّق", "Next question":"السؤال التالي", "See my score":"اعرض نتيجتي",
    "Right.":"صحيح.", "Not quite.":"ليس تمامًا.", "right":"صحيحة", "You passed.":"نجحت.", "Not a pass yet. Go over the lesson and try again.":"لم تنجح بعد. راجع الدرس وحاول مرة أخرى.", "Score saved to your practice log.":"حُفظت النتيجة في سجل تدريبك.",
    "Arabic version of a course lesson":"نسخة عربية من درس في الكورس", "Write the Arabic version":"اكتب النسخة العربية", "Your default (Settings)":"الافتراضي (الإعدادات)", "Modern Standard":"الفصحى", "Egyptian":"المصرية",
    "Translates the whole lesson in your teaching style and keeps the flip cards, steps and other interactive parts working. Numbers that go missing are flagged. When the lesson has a quiz and drills, they are translated too.":"يترجم الدرس كاملًا بأسلوبك في الشرح ويُبقي بطاقات القلب والخطوات والأجزاء التفاعلية تعمل. تُعلَّم الأرقام التي تضيع. إذا كان في الدرس اختبار وتدريبات تُترجم أيضًا.",
    "The quiz and drills are in Arabic too.":"الاختبار والتدريبات بالعربية أيضًا.",
    "Answer drafts for waiting questions":"مسودات إجابات للأسئلة المنتظرة", "Draft answers for waiting questions":"اكتب مسودات إجابات للأسئلة المنتظرة",
    "Students who ask Atlas inside a lesson get an answer right away (you can change this in Settings).":"الطلاب الذين يسألون أطلس داخل الدرس يحصلون على إجابة فورًا (يمكنك تغيير ذلك من الإعدادات).",
    "Students’ questions wait for you. Atlas drafts each answer from the lesson, and nothing reaches a student until you post it here or on the Questions page.":"أسئلة الطلاب تنتظرك. يكتب أطلس مسودة كل إجابة من الدرس، ولا يصل شيء لطالب حتى تنشره هنا أو في صفحة الأسئلة.",
    "Atlas isn’t sure about this one. Check it against the lesson.":"أطلس غير متأكد من هذه. راجعها مع الدرس.", "Open each question below (or on the Questions page) to edit and post it.":"افتح كل سؤال بالأسفل (أو في صفحة الأسئلة) لتعديله ونشره.", "Student":"طالب",
    "Keyword match":"تطابق الكلمات المفتاحية", "In the CV:":"في السيرة الذاتية:", "In your facts but not in the CV:":"في معلوماتك وليس في السيرة الذاتية:", "Not in your facts (only add if true):":"ليس في معلوماتك (أضفه فقط إن كان صحيحًا):",
    "Prep pack from a job post":"حزمة تحضير من إعلان الوظيفة", "Job post":"إعلان الوظيفة", "Make the prep pack":"اصنع حزمة التحضير", "Practise with these questions":"تدرّب بهذه الأسئلة", "Start the mock again":"ابدأ المقابلة التجريبية من جديد", "Mock interview by role":"مقابلة تجريبية حسب الدور",
    "Paste the job post. Atlas writes the questions this interviewer is likely to ask, your answers from your own facts, a 60 second intro, questions to ask them and how to handle weak spots.":"الصق إعلان الوظيفة. يكتب أطلس الأسئلة المتوقعة من هذا المُقابِل، وإجاباتك من معلوماتك، ومقدمة 60 ثانية، وأسئلة تطرحها عليهم، وكيف تتعامل مع نقاط الضعف.",
    "Platforms":"المنصات", "From your course":"من الكورس", "Or a lesson draft":"أو مسودة درس", "Or paste the lesson":"أو الصق الدرس", "Posts":"المنشورات", "Video scripts":"نصوص الفيديو", "Make the posts and scripts":"اصنع المنشورات والنصوص",
    "Turns one lesson into posts for your channels and short video scripts you can send to Voice Studio. Pick a course lesson, a lesson draft, or paste a lesson. Nothing is posted: you post it yourself.":"يحوّل درسًا واحدًا إلى منشورات لقنواتك ونصوص فيديو قصيرة ترسلها إلى استوديو الصوت. اختر درسًا من الكورس أو مسودة أو الصق درسًا. لا يُنشر شيء: أنت من ينشر.",
    "Pick a course lesson, a lesson draft, or paste a lesson first.":"اختر درسًا من الكورس أو مسودة درس أو الصق درسًا أولًا.", "Hook":"الافتتاحية", "On screen":"على الشاشة", "characters":"حرف", "Send this script to Voice Studio?":"إرسال هذا النص إلى استوديو الصوت؟",
    "Your client conversations and who to follow up with, from your lead tracker, job tracker and contacts. Paste a conversation and Atlas fills in the lead for you to check. Nothing is saved until you press Confirm, and follow-up messages are drafts you send yourself.":"محادثاتك مع العملاء ومن تتابع معه، من متابعة العملاء والوظائف وجهات الاتصال. الصق محادثة وسيملأ أطلس بيانات العميل لتراجعها. لا يُحفظ شيء حتى تضغط تأكيد، ورسائل المتابعة مسودات ترسلها بنفسك.",
    "Open leads":"العملاء المفتوحون", "Draft a follow-up":"اكتب مسودة متابعة", "Log a conversation":"سجّل محادثة", "Paste messages, an email thread or your call notes":"الصق الرسائل أو سلسلة بريد أو ملاحظات مكالمتك", "Read it":"اقرأها",
    "Save to my lead tracker":"احفظ في متابعة العملاء", "Save this to your lead tracker?":"حفظ هذا في متابعة العملاء؟", "Saved to your lead tracker.":"حُفظ في متابعة العملاء.",
    "new":"جديد", "contacted":"تم التواصل", "talking":"في نقاش", "proposal":"عرض مُرسل",
    "Course questions and clients":"أسئلة الكورس والعملاء", "Student questions":"أسئلة الطلاب", "Wait for me: Atlas drafts, I post each answer":"تنتظرني: أطلس يكتب المسودة وأنا أنشر كل إجابة", "Atlas answers students right away":"أطلس يجيب الطلاب فورًا",
    "Arabic lessons in":"الدروس العربية بـ", "Ring the bell once a day when client follow-ups are due":"نبّهني مرة يوميًا عندما تحين متابعات العملاء", "Follow-up bell time (Cairo time)":"وقت تنبيه المتابعة (بتوقيت القاهرة)", "A lead counts as gone quiet after (days)":"يُعتبر العميل متوقفًا بعد (أيام)"
  });
})();
