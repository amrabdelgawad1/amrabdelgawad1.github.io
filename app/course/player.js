// Course player (/app/course): a GoHighLevel-style course in the Marketing look, in English and Arabic.
// Routes: #/ home · #/m01 module overview · #/m01/2 part 1.2 · #/m01/recap · #/m01/assignment · #/m01/quiz · #/m01/results
// Each person's progress saves on the device at once and to the learn_progress table (course "mkt2"),
// so it follows them to other devices. Module n+1 opens once module n's checkpoint quiz is passed.
// Progress (parts got, assignments, quizzes) is shared by both languages; typed answers and drawings are kept per language.
(function(){
  const C = window.COURSE, cfg = window.TRACKER_CONFIG || {}, UI = window.COURSE_UI;
  // A course can change some words (COURSE.ui) and its thumbnail look (COURSE.look); Marketing uses neither
  if (C.ui) Object.keys(C.ui).forEach(l => { UI[l] = Object.assign({}, UI[l] || {}, C.ui[l]); });
  const BASE = C.path || '/app/course/';
  const OWNER_ONLY = !C.team; // COURSE.team in marketing/course.js switches it on for the team
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const IXE = h => window.CourseIX ? window.CourseIX.expand(h) : h;   // interactive blocks inside lesson HTML (/course-ix.js)
  let db = null, uid = 'me', owner = false, asLearner = false;
  // Kyle, Dec 11 2026: keep Round 71 off for now. Set to true to bring back the time limits, shuffle, tries list and settings card.
  const EXAM_ON = false;
  let EXS = {};   // Round 71 (E16): exam settings per module from course_exam_settings_get: { m01:{ timeLimit, shuffle } }

  // ---------- language ----------
  // lang: what the person chose. PL: the language of the page being drawn (English when a module isn't translated yet).
  let lang = 'en', PL = 'en';
  try { lang = localStorage.getItem('cp-lang') === 'ar' ? 'ar' : 'en'; } catch(e){}
  if (C.noAr) lang = 'en';   // an English-only course (COURSE.noAr)
  const t = (k, ...a) => { const v = (UI[PL] || UI.en)[k]; const x = v == null ? UI.en[k] : v; return typeof x === 'function' ? x(...a) : x; };
  let AR = C.ar || { modules:{} };   // filled again once the locked content has loaded
  const hasAr = m => !!(AR.modules && AR.modules[m.id]);
  const pageLang = m => lang === 'ar' && (!m || hasAr(m)) ? 'ar' : 'en';
  const planT = p => PL === 'ar' && AR.plan && AR.plan[p.id] || p.t;
  const stageT = i => PL === 'ar' && AR.stages ? AR.stages[i] : C.stages[i];
  // The module in the page's language: Arabic text laid over the English structure (levels, keys order, right answers, sources).
  const cache = {};
  let EX = {};   // end-of-module scenarios, step-throughs and Arabic summaries (extras.json)
  function loc(m){
    if (PL !== 'ar' || !hasAr(m)) return m;
    if (cache[m.id]) return cache[m.id];
    const a = AR.modules[m.id], o = Object.assign({}, m, { t:a.t, skill:a.skill, covers:a.covers, outcomes:a.outcomes });
    o.parts = m.parts.map((p, i) => { const x = a.parts[i];
      return Object.assign({}, p, { t:x.t, ex:x.ex, b2b:x.b2b, terms:x.terms, s:p.s.map((s, j) => Object.assign({}, s, x.s[j])), q:p.q.map((q, j) => Object.assign({}, q, x.q[j])) }); });
    o.assignment = Object.assign({}, m.assignment, { t:a.assignment.t, brief:a.assignment.brief, tasks:a.assignment.tasks, key:a.assignment.key, rubric:m.assignment.rubric.map((r, i) => [a.assignment.rubric[i], r[1]]) });
    o.quiz = m.quiz.map((q, i) => Object.assign({}, q, a.quiz[i]));
    const r = m.recap, ra = a.recap;                         // a recap not translated yet stays in English
    if (r && ra) o.recap = { ideas:r.ideas.map((pt, i) => pt.map((x, j) => [ra.ideas[i][j]].concat(x.slice(1)))), nums:r.nums.map((x, i) => ra.nums[i].concat(x.slice(2))),
      traps:r.traps.map((x, i) => [ra.traps[i]].concat(x.slice(1))), check:r.check.map((x, i) => ra.check[i].concat(x.slice(2))) };
    return cache[m.id] = o;
  }

  // ---------- saved progress ----------
  let D = { m:{} };
  const key = () => 'cp1:' + uid + ':' + C.id;
  const M = id => D.m[id] || (D.m[id] = { parts:{}, asg:{ ans:{} }, quiz:{ tries:0 } });
  const P = (id, i) => { const m = M(id); return m.parts[i] || (m.parts[i] = { qa:{} }); };
  const QA = (id, i) => { const s = P(id, i); return PL === 'ar' ? (s.qaAr = s.qaAr || {}) : s.qa; };           // typed answers, per language
  const ANS = id => { const s = M(id).asg; return PL === 'ar' ? (s.ansAr = s.ansAr || {}) : s.ans; };            // assignment answers, per language
  let timer, noTable = false, dirty = false, quietUntil = 0;
  function save(){
    if (Date.now() < quietUntil) { bar(); return; }   // redrawing after another device's progress: don't send it back
    D.at = Date.now(); dirty = true;
    try { localStorage.setItem(key(), JSON.stringify(D)); } catch(e){}
    clearTimeout(timer); timer = setTimeout(push, 1200);
    bar();
  }
  async function push(){
    if (!db || noTable) return;
    const at = D.at;
    const { error } = await db.from('learn_progress').upsert({ user_id:uid, course:C.id, data:D, updated_at:new Date().toISOString() });
    if (error && /learn_progress/.test(error.message || '')) noTable = true;
    if (!error && D.at === at) dirty = false;
  }
  async function pull(){
    try { const d = JSON.parse(localStorage.getItem(key()) || 'null'); if (d && d.m) D = d; } catch(e){}
    if (!db) return;
    const { data:row, error } = await db.from('learn_progress').select('data').eq('user_id', uid).eq('course', C.id).maybeSingle();
    if (error) { if (/learn_progress/.test(error.message || '')) noTable = true; return; }
    if (row && row.data && row.data.m && (row.data.at || 0) > (D.at || 0)) { D = row.data; try { localStorage.setItem(key(), JSON.stringify(D)); } catch(e){} }
  }
  // Only unsaved work is sent on the way out, so a stale tab can't overwrite what another device saved since.
  window.addEventListener('pagehide', () => { clearTimeout(timer); if (dirty) push(); });
  // Back on this tab or phone: pick up progress saved on another device. Skipped while typing or inside a quiz.
  async function refresh(){
    if (!db || noTable || lastHash === null) return;
    if (dirty) { clearTimeout(timer); await push(); return; }
    const busy = () => Q || /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '') || [...document.querySelectorAll('video,audio')].some(v => !v.paused);
    if (busy()) return;
    const seen = await db.from('learn_progress').select('at:data->at').eq('user_id', uid).eq('course', C.id).maybeSingle();
    if (seen.error || !(seen.data && +seen.data.at > (D.at || 0))) return;
    const { data:row, error } = await db.from('learn_progress').select('data').eq('user_id', uid).eq('course', C.id).maybeSingle();
    if (error || dirty || busy() || !(row && row.data && row.data.m && (row.data.at || 0) > (D.at || 0))) return;
    D = row.data; try { localStorage.setItem(key(), JSON.stringify(D)); } catch(e){}
    const y = window.scrollY; quietUntil = Date.now() + 1000; route(); window.scrollTo(0, y);
  }
  // While the course is on screen, look for progress made on another device every 10 seconds.
  setInterval(() => { if (document.visibilityState === 'visible' && !dirty) refresh(); }, 10000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refresh(); });

  // ---------- course structure and progress ----------
  const built = () => C.plan.filter(p => C.modules[p.id]).map(p => C.modules[p.id]);
  if (window.LH_STUDY) LH_STUDY.terms(C.access || 'mkt', () => built().flatMap(m => loc(m).parts.flatMap(p => (p.terms || []).map(([a, b]) => ({ term: a, def: b, where: loc(m).t })))));
  const qCount = m => m.parts.reduce((a, p) => a + p.q.length, 0) + m.quiz.length;
  const keys = m => ['overview'].concat(m.parts.map((p, i) => String(i + 1)), hasQa(m) ? ['qa'] : [], m.recap ? ['recap'] : [], ['assignment', 'quiz']);
  // Lessons hold the teaching and the examples; every question and quiz of a module sits on one page of its own, #/m01/qa.
  const qaT = () => PL === 'ar' ? 'أسئلة وأجوبة' : 'Questions and answers';
  const QUIZ = '.dw[data-w="quiz"]';
  function splitQuiz(html){   // [the lesson text without its quiz pieces, the quiz pieces]
    html = String(html || ''); if (html.indexOf('data-w="quiz"') < 0) return [html, ''];
    const d = document.createElement('template'); d.innerHTML = html; let q = '';
    d.content.querySelectorAll(QUIZ).forEach(x => { q += x.outerHTML; x.remove(); });
    return [d.innerHTML, q];
  }
  const lessonOnly = h => splitQuiz(h)[0];
  // a section that held only the quiz moves to the questions page with it, heading and all
  const quizOnly = h => { const [rest, q] = splitQuiz(h); return !!q && !rest.replace(/<(?!img|video|iframe|svg|div class="dw)[^>]*>|&nbsp;|\s/g, ''); };
  const partQuiz = p => p.s.map(x => x.b).concat(p.ex, p.b2b).map(h => splitQuiz(h)[1]).join('');
  const hasQa = m => m.parts.some(p => p.q.length || partQuiz(p));
  const items = m => { const L = loc(m); return [{ k:'overview', t:t('overviewItem') }].concat(L.parts.map((p, i) => ({ k:String(i + 1), t:p.t, n:m.n + '.' + (i + 1) })), hasQa(m) ? [{ k:'qa', t:qaT() }] : [], m.recap ? [{ k:'recap', t:t('recapItem') }] : [], [{ k:'assignment', t:t('asgItem') }, { k:'quiz', t:t('quizItem') }]); };
  const passed = m => (M(m.id).quiz.best || 0) >= C.pass;
  // ---------- Round AU8 (Dec 15 2026): weak-spot drill and recap questions, inside the course only ----------
  // D.miss = { m01:{ 3:2 } } counts how often each checkpoint question was missed (right answers count it down).
  // A part's "Got it" keeps the time (gotAt). 3 and 7 days later the course home offers 3 recap questions from that module (D.rc).
  const DT = {
    en:{ head:'Practice', weak:n => n === 1 ? '1 question you missed' : n + ' questions you missed', weakBtn:'Practice weak spots',
         recap:(n, d) => '3 recap questions from Module ' + n + ', ' + d + ' days after you studied it', recapBtn:'Start recap',
         weakH:'Weak spots', recapH:() => 'Recap', of:(i, n) => 'Question ' + i + ' of ' + n, done:'Done for now',
         doneP:(r, n) => r + ' of ' + n + ' right. Missed ones come back in your weak spots.', back:'Back to the course', none:'Nothing to practice right now.' },
    ar:{ head:'تدريب', weak:n => n === 1 ? 'سؤال واحد أخطأت فيه' : n + ' أسئلة أخطأت فيها', weakBtn:'تدرّب على نقاط الضعف',
         recap:(n, d) => '3 أسئلة مراجعة من الوحدة ' + n + ' بعد ' + d + ' أيام من دراستها', recapBtn:'ابدأ المراجعة',
         weakH:'نقاط الضعف', recapH:() => 'مراجعة', of:(i, n) => 'السؤال ' + i + ' من ' + n, done:'انتهيت الآن',
         doneP:(r, n) => r + ' من ' + n + ' صحيحة. الأسئلة الخاطئة ترجع في نقاط الضعف.', back:'العودة إلى الكورس', none:'لا يوجد تدريب الآن.' }
  };
  const dt = (k, ...a) => { const v = (DT[PL] || DT.en)[k]; return typeof v === 'function' ? v(...a) : v; };
  function missSeed(){
    if (D.miss) return D.miss;
    D.miss = {};
    built().forEach(m => { const l = M(m.id).quiz.last; if (l && l.ok) l.ok.forEach((ok, i) => { if (!ok) (D.miss[m.id] = D.miss[m.id] || {})[i] = 1; }); });
    return D.miss;
  }
  function missMark(m, qi, ok){
    const mm = (missSeed()[m.id] = missSeed()[m.id] || {});
    if (!ok) mm[qi] = (mm[qi] || 0) + 1; else if (mm[qi]) { mm[qi]--; if (!mm[qi]) delete mm[qi]; }
  }
  function weakList(){
    const out = [];
    built().forEach(m => { if (!isOpen(m)) return; const mm = missSeed()[m.id] || {}; Object.keys(mm).forEach(qi => { if (m.quiz[+qi]) out.push({ m, qi:+qi, n:mm[qi] }); }); });
    return out.sort((a, b) => b.n - a.n);
  }
  function recapDue(){
    const now = Date.now(), rc = D.rc || {};
    for (const m of built()) {
      if (!isOpen(m) || !m.quiz.length) continue;
      const at = Math.max(0, ...Object.values(M(m.id).parts).map(p => p && p.gotAt || 0));
      if (!at) continue;
      for (const d of [7, 3]) if (now - at >= d * 864e5 && now - at < (d + 14) * 864e5 && !rc[m.id + ':' + d]) return { m, d };
    }
    return null;
  }
  function drillCard(){
    if (owner && !asLearner) return '';
    const w = weakList(), r = recapDue();
    if (!w.length && !r) return '';
    return `<section class="cp-card" data-a="drills"><span class="cp-kick">${esc(dt('head'))}</span>
      ${w.length ? `<p class="cp-sub">${esc(dt('weak', w.length))}</p><p><a class="btn ghost" href="#/drill/weak">${esc(dt('weakBtn'))}</a></p>` : ''}
      ${r ? `<p class="cp-sub">${esc(dt('recap', r.m.n, r.d))}</p><p><a class="btn ghost" href="#/drill/recap">${esc(dt('recapBtn'))}</a></p>` : ''}</section>`;
  }
  let DR = null;   // the drill in progress: { kind, list:[{ m, qi }], i, pick, shown, right, due }
  function drillStart(kind){
    if (kind === 'weak') {
      const list = weakList().slice(0, 5).map(x => ({ m:x.m, qi:x.qi }));
      return list.length ? { kind, list, i:0, pick:[], shown:false, right:0 } : null;
    }
    const r = recapDue(); if (!r) return null;
    const idx = shuffle(r.m.quiz.length, (Date.now() % 997) + 3).slice(0, 3);
    return { kind, list:idx.map(qi => ({ m:r.m, qi })), i:0, pick:[], shown:false, right:0, due:r };
  }
  function drillHtml(){
    if (!DR) return `<div class="cp-wrap"><div class="cp-card"><p class="cp-sub">${esc(dt('none'))}</p><p><a class="btn" href="#/">${esc(dt('back'))}</a></p></div></div>`;
    const head = DR.kind === 'weak' ? dt('weakH') : dt('recapH', DR.due.m.n);
    if (DR.i >= DR.list.length) return `<div class="cp-wrap"><div class="cp-card cp-quiz" data-a="top"><span class="cp-kick">${esc(head)}</span><h2>${esc(dt('done'))}</h2>
      <p class="cp-sub">${esc(dt('doneP', DR.right, DR.list.length))}</p><p><a class="btn" href="#/">${esc(dt('back'))}</a></p></div></div>`;
    const { m, qi } = DR.list[DR.i]; PL = pageLang(m);
    const q = loc(m).quiz[qi], multi = q.c.length > 1, right = new Set(q.c), pick = DR.pick, shown = DR.shown;
    const ok = shown && pick.length === q.c.length && pick.every(x => right.has(x));
    return `<div class="cp-wrap"><div class="cp-card cp-quiz" data-a="top"><div class="cp-qcount"><span>${esc(dt('of', DR.i + 1, DR.list.length))}</span><span>${esc(head)} · ${t('module', m.n)}</span></div>
      <span class="pbar"><i style="width:${Math.round(DR.i / DR.list.length * 100)}%"></i></span>
      <h2>${esc(q.q)}</h2>${multi ? '<span class="chip a" style="justify-self:start">' + t('pickAll') + '</span>' : ''}
      <div class="cp-opts" role="${multi ? 'group' : 'radiogroup'}">${q.o.map((o, j) => {
        const sel = pick.includes(j), cls = shown ? (C.hideRight ? (sel ? (right.has(j) ? ' right' : ' wrong') : '') : right.has(j) ? ' right' : sel ? ' wrong' : '') : sel ? ' sel' : '';
        return `<label class="cp-opt${cls}${shown ? ' locked' : ''}"><input type="${multi ? 'checkbox' : 'radio'}" name="dq" value="${j}"${sel ? ' checked' : ''}${shown ? ' disabled' : ''}><span>${esc(o)}</span></label>`; }).join('')}</div>
      ${shown ? `<div class="cp-verdict ${ok ? 'ok' : 'no'}"><b>${ok ? t('correct') : t('notQuite')}</b><p>${ok || C.hideRight ? '' : t('rightAns') + esc(q.c.map(x => q.o[x]).join(' + ')) + '. '}${!ok && C.hideRight ? esc(t('wrongWhy')) : esc(q.why)}</p></div>
        <button class="btn" type="button" data-dnext>${DR.i + 1 < DR.list.length ? t('nextQ') : esc(dt('done'))}</button>`
      : `<button class="btn" type="button" data-dsubmit${pick.length ? '' : ' disabled'}>${t('submitAns')}</button>`}</div></div>`;
  }
  function drillWire(main){
    if (!DR || DR.i >= DR.list.length) return;
    const { m, qi } = DR.list[DR.i], q = m.quiz[qi];
    const redraw = () => { main.innerHTML = drillHtml(); drillWire(main); };
    main.querySelectorAll('input[name="dq"]').forEach(inp => inp.addEventListener('change', () => {
      const v = +inp.value; DR.pick = q.c.length > 1 ? (inp.checked ? [...DR.pick, v] : DR.pick.filter(x => x !== v)) : [v]; redraw();
    }));
    const sb = main.querySelector('[data-dsubmit]'); if (sb) sb.addEventListener('click', () => {
      const ok = DR.pick.length === q.c.length && DR.pick.every(x => q.c.includes(x));
      DR.shown = true; if (ok) DR.right++;
      missMark(m, qi, ok); save(); redraw();
    });
    const nx = main.querySelector('[data-dnext]'); if (nx) nx.addEventListener('click', () => {
      DR.i++; DR.pick = []; DR.shown = false;
      if (DR.i >= DR.list.length && DR.kind === 'recap') { D.rc = D.rc || {}; D.rc[DR.due.m.id + ':' + DR.due.d] = Date.now(); if (DR.due.d === 7) D.rc[DR.due.m.id + ':3'] = D.rc[DR.due.m.id + ':3'] || Date.now(); save(); }
      redraw(); window.scrollTo(0, 0);
    });
  }
  function itemDone(m, k){
    const s = M(m.id);
    if (k === 'overview') return !!s.seen;
    if (k === 'recap') return !!s.recap;
    if (k === 'assignment') return !!s.asg.done;
    if (k === 'qa') return m.parts.every((p, i) => p.q.every((q, j) => (((s.parts[i] || {})[PL === 'ar' ? 'qaAr' : 'qa'] || {})[j] || {}).checked));
    if (k === 'quiz' || k === 'results') return passed(m);
    return !!(s.parts[+k - 1] && s.parts[+k - 1].got);
  }
  const modDone = m => items(m).filter(x => itemDone(m, x.k)).length;
  // Modules with an opening day (l7_module_dates): the latest of everyone's date and this learner's cohort date
  const HOLD = {};
  const held = id => !!HOLD[id] && HOLD[id] > new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo' }).format(new Date());
  // Paid students (l7_my_drip): the first module opens on the day of purchase, each next one N days later
  function drip(d){
    if (!d || !d.every || !d.start) return;
    C.plan.forEach((p, i) => { const day = new Date(Date.parse(d.start) + i * d.every * 864e5).toISOString().slice(0, 10); if (!HOLD[p.id] || day > HOLD[p.id]) HOLD[p.id] = day; });
  }
  function isOpen(m){
    if (owner && !asLearner) return true;
    if (held(m.id)) return false;
    const list = C.plan.map(p => p.id), i = list.indexOf(m.id);
    if (i <= 0) return true;
    const prev = C.modules[list[i - 1]];
    return !!prev && passed(prev);
  }
  function bar(){
    const ms = built(), all = ms.reduce((a, m) => a + keys(m).length, 0), done = ms.reduce((a, m) => a + keys(m).filter(k => itemDone(m, k)).length, 0);
    const pc = all ? Math.round(done / all * 100) : 0;
    $('cpProg').querySelector('i').style.width = pc + '%'; $('cpProg').querySelector('b').textContent = pc + '%';
  }

  // ---------- thumbnails: one 1280×720 template for the course, every module and every part ----------
  const ctx = document.createElement('canvas').getContext('2d');
  const FONT = () => PL === 'ar' ? '"IBM Plex Sans Arabic"' : '"Anton"';
  function wrap(text, size, max){
    ctx.font = `${PL === 'ar' ? 700 : 400} ${size}px ${FONT()}`;
    const words = text.split(' '), lines = []; let line = '';
    for (const w of words) { const s = line ? line + ' ' + w : w; if (ctx.measureText(s).width > max && line) { lines.push(line); line = w; } else line = s; }
    if (line) lines.push(line);
    return lines;
  }
  // Thumbnails in the Marketing course look (Nov 2026): a yellow poster, poster type, and the course emblem
  // (a megaphone) instead of a plain dark card. Only the drawing changes; titles and numbers are the same.
  const MKT_EMBLEM = '<circle cx="100" cy="80" r="96" fill="#fff" stroke="#111" stroke-width="5"/><rect x="36" y="62" width="22" height="38" fill="#111"/><polygon points="58,62 138,28 138,134 58,100" fill="#E4007C" stroke="#111" stroke-width="4" stroke-linejoin="round"/><path d="M78 104L86 134H100L94 108" fill="#FFD400" stroke="#111" stroke-width="4" stroke-linejoin="round"/><path d="M154 60Q168 81 154 102M168 46Q190 81 168 116" fill="none" stroke="#111" stroke-width="4" stroke-linecap="round"/>';
  const LOOK = Object.assign({ bg:'#FFD400', kick:'#B0005F', num:'#E4007C', emblem:MKT_EMBLEM }, C.look || {});
  function thumb(o){
    const rtl = PL === 'ar', max = o.num ? 760 : 820, title = rtl ? o.title : o.title.toUpperCase(); let size = 88, lines = wrap(title, size, max);
    while ((lines.length > 3 || lines.some(l => (ctx.measureText(l).width > max))) && size > 50) { size -= 4; lines = wrap(title, size, max); }
    const lh = Math.round(size * (rtl ? 1.3 : 1.02)), top = 380 - (lines.length * lh) / 2 + size * .8;
    const X = rtl ? 1184 : 96, dir = rtl ? ' direction="rtl"' : ' direction="ltr"', disp = rtl ? 'IBM Plex Sans Arabic, sans-serif' : 'Anton, Impact, sans-serif', body = rtl ? 'IBM Plex Sans Arabic, sans-serif' : 'Inter, sans-serif';
    const ex = rtl ? 40 : 930;
    return `<svg viewBox="0 0 1280 720" role="img" aria-label="${esc(o.kick + ': ' + o.title)}" xmlns="http://www.w3.org/2000/svg">
      <rect width="1280" height="720" fill="${LOOK.bg}"/>
      <g transform="translate(${ex} 50) scale(1.55)">${LOOK.emblem}</g>
      <rect x="${rtl ? 1120 : 96}" y="96" width="64" height="8" fill="#111" stroke="none"/>
      <text x="${X}" y="150"${dir} fill="${LOOK.kick}" stroke="none" font-family="${body}" font-weight="700" font-size="26"${rtl ? '' : ' letter-spacing="4"'}>${esc(rtl ? o.kick : o.kick.toUpperCase())}</text>
      ${o.num ? `<text x="${rtl ? 96 : 1184}" y="660" direction="ltr" text-anchor="${rtl ? 'start' : 'end'}" fill="${LOOK.num}" stroke="none" font-family="Anton, Impact, sans-serif" font-size="210">${esc(o.num)}</text>` : ''}
      <g fill="#111111" stroke="none" font-family="${disp}" font-weight="${rtl ? 700 : 400}" font-size="${size}">${lines.map((l, i) => `<text x="${X}" y="${Math.round(top + i * lh)}"${dir}>${esc(l)}</text>`).join('')}</g>
      ${o.foot ? `<text x="${X}" y="650"${dir} fill="#3A372F" stroke="none" font-family="${body}" font-weight="600" font-size="28">${esc(o.foot)}</text>` : ''}
    </svg>`;
  }
  const modTitle = m => PL === 'ar' && !hasAr(m) ? planT(C.plan.find(p => p.id === m.id)) : loc(m).t;
  const modThumb = m => thumb({ kick:t('modKick', m.n), num:String(m.n).padStart(2, '0'), title:modTitle(m), foot:m.parts.length + ' ' + t('parts') + ' · ' + qCount(m) + ' ' + t('questions') });
  const partThumb = (m, i) => thumb({ kick:t('module', m.n) + ' · ' + t('partCrumb', m.n + '.' + (i + 1)), num:m.n + '.' + (i + 1), title:loc(m).parts[i].t, foot:t('partLine', m.parts[i].mins, m.parts[i].q.length).replace(/^· /, '') });

  // ---------- sidebar ----------
  const ICON = { done:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="currentColor" stroke="none"/><path d="M7.5 12.5l3 3 6-6.5" stroke="#fff"/></svg>',
    todo:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/></svg>', lock:'<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    chev:'<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>',
    tool:'<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h2M12 12h2M8 16h2M12 16h2"/></svg>' };
  function side(here){
    const [mid, k] = here, keep = PL; PL = lang;
    let h = '<h2>' + t('content') + '</h2>' + (owner ? `<label class="cp-sideview"><input type="checkbox" data-learner${asLearner ? ' checked' : ''}> ${t('asLearnerSide')}</label>` : ''), st = -1;
    if (window.LH_TOOLS) {           // the course tools (app/course/tools.js), open to anyone who can open the course
      h += `<div class="cp-stage">${esc(LH_TOOLS.label(lang))}</div>`;
      LH_TOOLS.list(C.access, lang).forEach(x => { h += `<a class="cp-item" href="${x.href}"${mid === 'tools' && k === x.href.split('/').pop() ? ' aria-current="page"' : ''}><span class="st">${ICON.tool}</span><span>${esc(x.title)}</span></a>`; });
    }
    C.plan.forEach((p, i) => {
      if (p.stage !== st) { st = p.stage; h += `<div class="cp-stage">${esc(stageT(st))}</div>`; }
      const m = C.modules[p.id], open = m && isOpen(m), on = p.id === mid;
      h += `<div class="cp-mod${on ? ' on open' : ''}" data-mod="${p.id}"><button type="button" aria-expanded="${on}"><span class="n">${i + 1}</span><span><b>${esc(m ? modTitle(m) : planT(p))}</b><small>${m ? (open ? t('ofDone', modDone(m), items(m).length) : t('locked')) : t('rebuilt')}</small></span>${ICON.chev}</button><div class="cp-items">`;
      if (!m) h += '<p class="cp-soon">' + t('rebuiltNote') + '</p>';
      else items(m).forEach(x => {
        const done = itemDone(m, x.k), cur = on && (k || 'overview') === x.k || (on && k === 'results' && x.k === 'quiz');
        h += `<a class="cp-item${open ? '' : ' locked'}" href="#/${m.id}${x.k === 'overview' ? '' : '/' + x.k}"${cur ? ' aria-current="page"' : ''}${lang === 'ar' && !hasAr(m) && x.n ? ' dir="auto"' : ''}><span class="st ${open ? (done ? 'done' : '') : 'lock'}">${open ? (done ? ICON.done : ICON.todo) : ICON.lock}</span><span>${x.n ? `<em>${x.n}</em>` : ''}${esc(x.t)}</span></a>`;
      });
      h += '</div></div>';
    });
    $('cpSide').innerHTML = h; PL = keep;
  }
  $('cpSide').addEventListener('change', e => { if (e.target.matches('[data-learner]')) { asLearner = e.target.checked; $('cpAsLearner').checked = asLearner; route(); } });
  $('cpSide').addEventListener('click', e => {
    const b = e.target.closest('.cp-mod > button'); if (b) { const box = b.parentElement; box.classList.toggle('open'); b.setAttribute('aria-expanded', box.classList.contains('open')); return; }
    if (e.target.closest('.cp-item')) menu(false);
  });
  function menu(on){ $('cpSide').classList.toggle('open', on); $('cpScrim').hidden = !on; $('cpMenu').setAttribute('aria-expanded', on); }
  $('cpMenu').addEventListener('click', () => menu(!$('cpSide').classList.contains('open')));
  $('cpScrim').addEventListener('click', () => menu(false));

  // ---------- pages ----------
  const srcChips = list => (list || []).map(s => C.sources[s] ? `<span class="chip src" title="${esc(PL === 'ar' && AR.sources && AR.sources[s] || C.sources[s].d)}" dir="auto">${esc(PL === 'ar' && AR.sourceNames && AR.sourceNames[s] || C.sources[s].t)}</span>` : '').join('');
  const crumb = parts => `<nav class="cp-crumb" aria-label="${t('brand')}"><a href="#/">${t('brand')}</a>${parts.map(p => `<span>${t('crumbSep')}</span>` + (p[1] ? `<a href="${p[1]}">${esc(p[0])}</a>` : `<span>${esc(p[0])}</span>`)).join('')}</nav>`;
  const caseT = () => PL === 'ar' && AR.case ? AR.case : C.case;

  function home(){
    const ms = built(), next = ms.find(m => isOpen(m) && modDone(m) < items(m).length) || ms[0];
    const cs = caseT(), title = PL === 'ar' && AR.title || C.title, sub = PL === 'ar' && AR.sub || C.sub;
    let h = `<div class="cp-wrap">
      <section class="cp-hero"><span class="cp-thumb">${thumb({ kick:t('courseKick'), title, foot:t('homeFoot', C.plan.length) })}</span>
        <h1 class="cp-h1">${esc(title)}</h1><p class="cp-sub">${esc(sub)}</p>
        <div class="row">${next ? `<a class="btn" href="#/${next.id}">${modDone(next) ? t('cont', next.n) : t('start', next.n)}</a>` : ''}${window.LH_TOOLS ? `<a class="btn ghost" href="#/tools">${esc(LH_TOOLS.label(lang))}</a>` : ''}${window.LH_STUDY ? LH_STUDY.links(C.access || 'mkt', lang) + `<a class="btn ghost" href="#/glossary">${esc(LH_STUDY.label('gloss', lang))}</a>` : ''}${window.LH_PLUG && LH_PLUG.homeLinks ? LH_PLUG.homeLinks(plugCtx()) : ''}<span class="cp-meta"><span><b>${C.plan.length}</b> ${t('modules')}</span><span><b>${ms.length}</b> ${t('ready')}</span><span>${t('passMark', C.pass)}</span></span></div></section>
      <section class="cp-card cp-case" data-a="case"><span class="cp-kick">${t('caseKick')}</span><h2>${esc(cs.main.name)}</h2><p class="cp-sub">${esc(cs.main.about)}</p>
        <dl>${cs.main.facts.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl>
        <p class="cp-sub"><b>${t('b2bCase')}</b> ${esc(cs.b2b.about)}</p></section>`;
    h += drillCard();
    let st = -1;
    C.plan.forEach((p, i) => {
      if (p.stage !== st) { if (st > -1) h += '</div>'; st = p.stage; h += `<h2 class="cp-stagehead">${esc(stageT(st))}</h2><div class="cp-grid">`; }
      const m = C.modules[p.id];
      if (!m) { h += `<div class="cp-mcard soon"><span class="cp-thumb">${thumb({ kick:t('modKick', i + 1), num:String(i + 1).padStart(2, '0'), title:planT(p), foot:t('rebuilt') })}</span><h3>${esc(planT(p))}</h3><span class="chip tag">${t('rebuilt')}</span></div>`; return; }
      const open = isOpen(m), d = modDone(m), n = items(m).length;
      h += `<a class="cp-mcard${open ? '' : ' locked'}" href="#/${m.id}"><span class="cp-thumb">${modThumb(m)}</span><h3>${esc(modTitle(m))}</h3>
        <p class="cp-meta"><span><b>${m.parts.length}</b> ${t('parts')}</span><span><b>${qCount(m)}</b> ${t('questions')}</span><span>${open ? t('ofDone', d, n) : t('locked')}</span></p><span class="pbar"><i style="width:${Math.round(d / n * 100)}%"></i></span></a>`;
    });
    return h + '</div></div>';
  }

  function locked(m){
    if (held(m.id)) return `<div class="cp-wrap"><span class="cp-thumb">${modThumb(m)}</span><div class="cp-card"><h1 class="cp-h1">${t('lockedH', m.n)}</h1>
      <p class="cp-sub">${PL === 'ar' ? 'تفتح هذه الوحدة يوم ' : 'This module opens on '}<bdi>${esc(HOLD[m.id])}</bdi></p><p><a class="btn" href="#/">←</a></p></div></div>`;
    const prev = C.plan[C.plan.findIndex(p => p.id === m.id) - 1];
    return `<div class="cp-wrap"><span class="cp-thumb">${modThumb(m)}</span><div class="cp-card"><h1 class="cp-h1">${t('lockedH', m.n)}</h1>
      <p class="cp-sub">${t('lockedP', m.n - 1, C.pass)}</p><p><a class="btn" href="#/${prev.id}/quiz">${t('lockedBtn', m.n - 1)}</a></p></div></div>`;
  }

  function overview(m){
    M(m.id).seen = true; save();
    const L = loc(m), pq = m.parts.reduce((a, p) => a + p.q.length, 0);
    return `<div class="cp-wrap">${crumb([[t('module', m.n)]])}
      <span class="cp-thumb">${modThumb(m)}</span>
      <span class="cp-kick">${t('ovKick', m.n, stageT(m.stage))}</span><h1 class="cp-h1" data-a="top">${esc(L.t)}</h1>
      <div class="cp-card cp-cols" data-a="ov"><div><h3>${t('covers')}</h3><p class="cp-sub">${esc(L.covers)}</p><h3 style="margin-top:14px">${t('skill')}</h3><p class="cp-sub">${esc(L.skill)}</p></div>
        <div><h3>${t('glance')}</h3><ul><li>${t('gl1', m.parts.length)}</li><li>${t('gl2', pq)}</li><li>${t('gl3')}</li>${m.recap ? '<li>' + t('gl6') + '</li>' : ''}<li>${t('gl4', m.quiz.length, C.pass)}</li><li>${t('gl5', qCount(m), m.parts.reduce((a, p) => a + p.mins, 0))}</li></ul></div></div>
      <div class="cp-card" data-a="out"><h3>${t('byEnd')}</h3><ul>${L.outcomes.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
      ${window.LH_PLUG && LH_PLUG.overviewLinks ? LH_PLUG.overviewLinks(plugCtx(), m) : ''}
      <div class="cp-card" data-a="parts"><h3>${t('partsH')}</h3><ol>${L.parts.map((p, i) => `<li><a href="#/${m.id}/${i + 1}">${m.n}.${i + 1} ${esc(p.t)}</a> <span class="cp-meta" style="display:inline">${t('partLine', p.mins, p.q.length)}</span></li>`).join('')}</ol></div>
      ${foot(m, 'overview')}</div>`;
  }

  function part(m, i){
    const L = loc(m), p = L.parts[i], s = P(m.id, i);
    const ar = pageLang(m) === 'ar', xm = EX[m.id] || {}, xp = (xm.parts || {})[i] || {};
    const xSteps = ar ? xp.steps_ar : xp.steps, xScen = i === L.parts.length - 1 ? (ar ? xm.scenario_ar : xm.scenario) : '';
    return `<div class="cp-wrap">${crumb([[t('module', m.n), '#/' + m.id], [t('partCrumb', m.n + '.' + (i + 1))]])}
      <span class="cp-thumb">${partThumb(m, i)}</span>
      <div data-a="top"><span class="cp-kick">${t('partKick', m.n + '.' + (i + 1), m.n + '.' + m.parts.length, p.mins)}</span><h1 class="cp-h1">${esc(p.t)}</h1></div>
      <div class="cp-tools"><span class="cp-meta">${s.got ? '<span class="chip b">' + t('gotIt') + '</span>' : ''}</span></div>
      ${!ar && xp.ar ? `<details class="cp-box" dir="rtl" lang="ar" data-a="xar"><summary>ملخص الدرس بالعربية</summary><p>${esc(xp.ar)}</p></details>` : ''}
      <article class="cp-card cp-lesson"><div class="cp-page">
        ${p.s.map((x, j) => quizOnly(x.b) ? '' : `<section class="cp-sec" data-a="s${j}"><h3>${esc(x.h)} ${srcChips(x.src)}</h3>${IXE(lessonOnly(x.b))}</section>`).join('')}
        ${p.ex ? `<section class="cp-box case" data-a="ex"><span class="cp-kick">${t('caseBox')}</span>${IXE(lessonOnly(p.ex))}</section>` : ''}
        ${p.b2b ? `<section class="cp-box" data-a="b2b"><span class="cp-kick">${t('b2bBox')}</span>${IXE(lessonOnly(p.b2b))}</section>` : ''}
        ${xSteps ? `<section class="cp-sec" data-a="xsteps">${IXE(xSteps)}</section>` : ''}
        <section class="cp-sec" data-a="terms"><h3>${t('terms')}</h3><dl class="cp-terms">${p.terms.map(([a, b], j) => `<dt data-a="t${j}">${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl></section>
        ${xScen ? `<section class="cp-sec" data-a="xscen">${IXE(xScen)}</section>` : ''}
      </div></article>
      ${foot(m, String(i + 1))}</div>`;
  }

  // ---------- questions and answers: everything the module asks, grouped by part ----------
  function qaPage(m){
    const L = loc(m);
    const groups = L.parts.map((p, i) => {
      const quiz = partQuiz(p); if (!p.q.length && !quiz) return '';
      const qa = QA(m.id, i), on = q => q.on === 'ex' ? t('caseBox') : (p.s[q.on] || {}).h || '';
      return `<section class="cp-qs" data-a="p${i}"><div class="cp-qhead"><h2>${m.n}.${i + 1} ${esc(p.t)}</h2><a class="cp-rlink" href="#/${m.id}/${i + 1}">${esc(t('partCrumb', m.n + '.' + (i + 1)))}</a></div>` +
        p.q.map((q, j) => {
          const a = qa[j] || {};
          return `<div class="cp-q${a.checked ? ' done' : ''}" data-p="${i}" data-q="${j}" data-l="${q.l}" data-a="p${i}q${j}"><div class="row"><span class="chip ${q.l}">${t('lv')[q.l]}</span><span class="cp-meta">${t('qOf', j + 1, p.q.length)}${on(q) ? ' · ' + t('on') + esc(on(q)) : ''}</span></div>
            <p>${esc(q.q)}</p><textarea placeholder="${esc(t('typeAns'))}" aria-label="${esc(t('yourAns'))}"></textarea>
            <div class="row"><button class="btn" type="button">${a.checked ? t('checkAgain') : t('check')}</button></div>
            <div class="cp-fb" data-fb="${j}"${a.checked ? '' : ' hidden'}>${a.checked ? feedback(q, a.text || '', a.self) : ''}</div></div>`;
        }).join('') + (quiz ? `<div class="cp-page">${IXE(quiz)}</div>` : '') + '</section>';
    }).join('');
    return `<div class="cp-wrap">${crumb([[t('module', m.n), '#/' + m.id], [qaT()]])}
      <div data-a="top"><span class="cp-kick">${t('module', m.n)}</span><h1 class="cp-h1">${qaT()}</h1></div>${groups}${foot(m, 'qa')}</div>`;
  }
  function wireQa(m){
    $('cpMain').querySelectorAll('.cp-q[data-p]').forEach(card => {
      const i = +card.dataset.p, j = card.dataset.q, qa = QA(m.id, i), q = loc(m).parts[i].q[j], box = card.querySelector('textarea'), b = card.querySelector('.row .btn'), fb = card.querySelector('[data-fb]');
      box.value = (qa[j] || {}).text || '';
      box.addEventListener('input', () => { (qa[j] = qa[j] || {}).text = box.value; save(); });
      b.addEventListener('click', () => {
        const a = qa[j] = qa[j] || {};
        if (!(a.text || '').trim()) { box.focus(); box.placeholder = t('typeFirst'); return; }
        a.checked = true; save(); fb.hidden = false; fb.innerHTML = feedback(q, a.text, a.self); card.classList.add('done'); b.textContent = t('checkAgain'); side([m.id, 'qa']);
      });
      fb.addEventListener('click', e => { const x = e.target.closest('[data-self]'); if (!x) return; const a = qa[j] = qa[j] || {}; a.self = x.dataset.self; save(); fb.innerHTML = feedback(q, a.text || '', a.self); });
    });
  }

  // The part as one piece of HTML for narration: title, sections, the case box, the B2B box and the key terms (no questions).
  function arPartHtml(p){
    const box = (h, b) => b ? `<h3>${esc(h)}</h3>${b}` : '';
    return `<h2>${esc(p.t)}</h2>` + p.s.map(x => `<h3>${esc(x.h)}</h3>${x.b || ''}`).join('') + box(t('caseBox'), p.ex) + box(t('b2bBox'), p.b2b) +
      ((p.terms || []).length ? `<h3>${esc(t('terms'))}</h3><dl>` + p.terms.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('') + '</dl>' : '');
  }

  // ---------- type-and-check ----------
  // Folding makes spellings that mean the same match: أ إ آ ٱ → ا, ة → ه, ى → ي, ؤ → و, ئ → ي, no vowel marks or tatweel,
  // Arabic numerals → 0-9. The same folding is used by the course search.
  const FOLD = { 'أ':'ا', 'إ':'ا', 'آ':'ا', 'ٱ':'ا', 'ة':'ه', 'ى':'ي', 'ؤ':'و', 'ئ':'ي', '٫':'.', '٬':',', '٪':'%', '،':',', '’':"'", '‘':"'", '`':"'" };
  function foldChar(ch){
    const l = ch.toLowerCase(), c = l.charCodeAt(0);
    if ((c >= 0x64B && c <= 0x65F) || c === 0x670 || c === 0x640) return '';
    if (c >= 0x660 && c <= 0x669) return String(c - 0x660);
    if (c >= 0x6F0 && c <= 0x6F9) return String(c - 0x6F0);
    return FOLD[l] || l;
  }
  const fold = s => { let o = ''; for (const ch of String(s)) o += foldChar(ch); return o; };
  const norm = s => ' ' + fold(s).replace(/'/g, ' ').replace(/(\d),(?=\d)/g, '$1').replace(/[^a-z0-9.%\sء-ي]/g, ' ').replace(/\.(?!\d)/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
  // An answer that is only filler earns nothing; neither does a bare verdict with no reason ("yes", "no", "لا").
  const BLANK = / (i )?(don t|do not) know | no idea | not sure | (انا )?(مش عارف|معرفش|ماعرفش|مش متاكد|لا اعرف|مش فاكر|معنديش فكره) /g;
  const VERDICT = /^ (yes|no|yeah|yep|nope|nah|not really|maybe|true|false|correct|نعم|لا|اه|ايوه|ايوا|اكيد|لا طبعا|ممكن)( (yes|no|لا|نعم))? $/;
  function hit(ans, w){
    const s = norm(w).trim();
    if (!s) return false;                                    // a key of only symbols never matches
    if (w[0] === '=') return ans.includes(' ' + s + ' ');   // "=ad": whole word only
    if (/^[\d.]+%?$/.test(s)) return new RegExp('(^|[^\\d.])' + s.replace(/[.%]/g, m => '\\' + m) + '(?![\\d])').test(ans);
    return ans.includes(s);
  }
  function feedback(q, text, self){
    const raw = norm(text), core = raw.replace(BLANK, ' ').replace(/\s+/g, ' ');
    const ans = core.trim() && !VERDICT.test(core) ? raw : ' ';
    const hits = q.k.map(([label, any]) => [label, any.some(w => hit(ans, w))]), n = hits.filter(x => x[1]).length;
    return `<p><b>${t('covered', n, q.k.length)}</b></p><ul class="cp-keys">${hits.map(([l, h]) => `<li class="${h ? 'hit' : ''}">${esc(l)}</li>`).join('')}</ul>
      <div class="cp-model"><b>${t('model')}</b> ${esc(q.a)}</div><p class="cp-why"><b>${t('why')}</b> ${esc(q.why)}</p>
      <div class="row"><span class="cp-meta">${t('how')}</span><button class="btn ${self === 'yes' ? 'ok' : 'ghost'}" type="button" data-self="yes" aria-pressed="${self === 'yes'}">${t('hadIt')}</button><button class="btn ghost" type="button" data-self="no" aria-pressed="${self === 'no'}">${self === 'no' ? t('reviewMarked') : t('review')}</button></div>`;
  }

  // ---------- recap: the module on one page, each point linked to where it's taught ----------
  // Data (marketing/m01r.js): ideas[part][j] = [text, section], nums[i] = [label, value, part, section],
  // traps[i] = [text, part, section], check[i] = [question, answer, part, section]. Parts count from 1; section is j or 'ex'.
  function recap(m){
    M(m.id).recap = true; save();
    const L = loc(m), r = L.recap || m.recap;
    const nT = L.parts.reduce((a, p) => a + p.terms.length, 0);   // the glossary is folded away at the end: the key ideas already cover the main terms
    const to = (p, sec) => `<a class="cp-rlink" href="#/${m.id}/${p}" data-go="${sec === 'ex' ? 'ex' : 's' + sec}" title="${esc(t('seeIt') + m.n + '.' + p)}">${m.n}.${p}</a>`;
    return `<div class="cp-wrap">${crumb([[t('module', m.n), '#/' + m.id], [t('recapCrumb')]])}
      <span class="cp-thumb">${thumb({ kick:t('recapKick', m.n), title:t('recapThumb', L.t), foot:t('recapFoot') })}</span>
      <div data-a="top"><span class="cp-kick">${t('recapTitleKick', m.n)}</span><h1 class="cp-h1">${esc(L.t)}</h1><p class="cp-sub">${t('recapSub')}</p></div>
      <section class="cp-card cp-recap" data-a="ideas"><h2>${t('ideasH')}</h2>${r.ideas.map((pt, i) => `<h3><a href="#/${m.id}/${i + 1}">${m.n}.${i + 1} ${esc(L.parts[i].t)}</a></h3>
        <ul>${pt.map((x, j) => `<li data-a="i${i}_${j}">${esc(x[0])} ${to(i + 1, x[1])}</li>`).join('')}</ul>`).join('')}</section>
      <section class="cp-card cp-recap" data-a="nums"><h2>${t('numsH')}</h2><dl class="cp-terms">${r.nums.map((x, i) => `<dt data-a="n${i}">${esc(x[0])}</dt><dd>${esc(x[1])} ${to(x[2], x[3])}</dd>`).join('')}</dl></section>
      <section class="cp-card cp-recap" data-a="traps"><h2>${t('trapsH')}</h2><ul>${r.traps.map((x, i) => `<li data-a="x${i}">${esc(x[0])} ${to(x[1], x[2])}</li>`).join('')}</ul></section>
      <section class="cp-card cp-recap" data-a="check"><h2>${t('checkH')}</h2><p class="cp-sub">${t('checkP')}</p>
        <div class="cp-checks">${r.check.map((x, i) => `<details data-a="c${i}"><summary>${esc(x[0])}</summary><p>${esc(x[1])} ${to(x[2], x[3])}</p></details>`).join('')}</div></section>
      <section class="cp-card cp-recap" data-a="rterms"><details class="cp-tdet"><summary><h2>${t('allTermsH')}</h2><span class="cp-sub">${t('showTerms', nT)}</span></summary><dl class="cp-terms">${L.parts.map((p, i) => p.terms.map(([a, b], j) => `<dt>${esc(a)}</dt><dd>${esc(b)} <a class="cp-rlink" href="#/${m.id}/${i + 1}" data-go="t${j}">${m.n}.${i + 1}</a></dd>`).join('')).join('')}</dl></details></section>
      ${foot(m, 'recap')}</div>`;
  }
  // A recap link opens the part and lands on the section it came from.
  $('cpMain').addEventListener('click', e => {
    const a = e.target.closest('a[data-go]'); if (!a) return;
    e.preventDefault(); const j = { a:a.dataset.go, q:'' };
    if (location.hash === a.getAttribute('href')) land(j); else { jump = j; location.hash = a.getAttribute('href'); }
  });

  function assignment(m){
    const a = loc(m).assignment, s = M(m.id).asg, total = a.rubric.reduce((x, r) => x + r[1], 0);
    const got = a.rubric.reduce((x, r, i) => x + (Number((s.score || {})[i]) || 0), 0);
    return `<div class="cp-wrap">${crumb([[t('module', m.n), '#/' + m.id], [t('asgCrumb')]])}
      <span class="cp-thumb">${thumb({ kick:t('asgKick', m.n), title:a.t, foot:t('asgFoot', a.tasks.length) })}</span>
      <div data-a="top"><span class="cp-kick">${t('asgTitleKick', m.n)}</span><h1 class="cp-h1">${esc(a.t)}</h1></div>
      <div class="cp-card" data-a="brief">${a.brief}<ol>${a.tasks.map(x => `<li>${esc(x)}</li>`).join('')}</ol></div>
      <article class="cp-card cp-lesson"><div class="cp-page">${a.tasks.map((x, i) => `<label class="cp-task" data-a="task${i}"><span>${i + 1}. ${esc(x)}</span><textarea data-task="${i}"></textarea></label>`).join('')}
        <div class="row">${s.done ? '<span class="chip b">' + t('submitted') + '</span>' : '<button class="btn" type="button" data-submit>' + t('submit') + '</button>'}</div></div></article>
      ${s.done ? `<div class="cp-card" data-a="key"><h2>${t('key')}</h2>${a.key}</div>
        <div class="cp-card"><h2>${t('markSelf')}</h2><p class="cp-sub">${t('markSelfP')}</p>
          <table class="cp-rubric">${a.rubric.map(([c, pts], i) => `<tr><td>${esc(c)}</td><td><input type="number" min="0" max="${pts}" inputmode="numeric" data-score="${i}" value="${esc((s.score || {})[i] || '')}" aria-label="${esc(t('scoreFor', c))}"> / ${pts}</td></tr>`).join('')}
          <tr><td><b>${t('total')}</b></td><td><b data-total>${got}</b> / ${total}</td></tr></table></div>` : ''}
      ${foot(m, 'assignment')}</div>`;
  }

  // ---------- checkpoint quiz: one question at a time, instant feedback, results page ----------
  let Q = null; // the attempt in progress: { m, i, qo:[question order], ans:[] by question, order:[option order by question], shown, deadline }
  const exOf = m => (EXAM_ON && EXS[m.id]) || null;
  // Round LT1: add-ons (app/course/lt-player.js) get one object with what they need: bookmarks, module workbooks, the final exam
  function plugCtx(){
    return { C, BASE, esc, t, lang, get PL(){ return PL; }, loc, built, passed, isOpen, save, db, uid, owner:owner && !asLearner, get EXS(){ return EXS; }, setEXS:v => { EXS = v || {}; }, D:() => D,
      setPL:v => { PL = v; }, say:msg => say(msg) };
  }
  const mins = s => s < 60 ? t('exUnder') : t('exMin', Math.round(s / 60));
  const whenAt = ms => new Date(ms).toLocaleString(PL === 'ar' ? 'ar-EG' : 'en-US', { month:'short', day:'numeric', hour:'numeric', minute:'2-digit' });
  function shuffle(n, seed){ const a = [...Array(n).keys()]; let x = seed * 9301 + 49297; for (let i = n - 1; i > 0; i--) { x = (x * 9301 + 49297) % 233280; const j = Math.floor(x / 233280 * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function quizStart(m){
    const s = M(m.id).quiz, L = loc(m), ex = exOf(m), log = s.log || [];
    return `<div class="cp-wrap">${crumb([[t('module', m.n), '#/' + m.id], [t('quizCrumb')]])}
      <span class="cp-thumb">${thumb({ kick:t('quizKick', m.n), title:t('quizThumb', L.t), foot:t('quizFoot', m.quiz.length, C.pass) })}</span>
      <div class="cp-card cp-quiz" data-a="top"><h1 class="cp-h1">${t('quiz')}</h1><p class="cp-sub">${t('quizDesc', m.quiz.length, m.n, C.pass, m.n >= C.plan.length)}</p>
        <p class="cp-meta"><span>${t('tries')}: <b>${s.tries || 0}</b></span>${s.best != null ? `<span>${t('best')}: <b>${s.best}%</b></span>` : ''}${passed(m) ? '<span class="chip b">' + t('passedChip') + '</span>' : ''}</p>
        ${ex && ex.timeLimit ? `<p class="cp-sub" data-a="limit"><b>${t('exTime', ex.timeLimit)}</b></p>` : ''}${ex && ex.shuffle ? `<p class="cp-sub">${t('exShuf')}</p>` : ''}
        <div class="row" style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn" type="button" data-qstart>${s.tries ? t('retake') : t('startQuiz')}</button>${s.last ? `<a class="btn ghost" href="#/${m.id}/results">${t('lastRes')}</a>` : ''}</div></div>
      ${EXAM_ON && log.length ? `<div class="cp-card" data-a="log"><h2>${t('exLog')}</h2><ul class="cp-review cp-log">${log.slice().reverse().map(x => `<li class="${x.score >= C.pass ? '' : 'no'}"><b>${x.score}%</b> ${esc(t('exRow', whenAt(x.at), x.right, x.total, mins(x.secs || 0), x.to))}</li>`).join('')}</ul></div>` : ''}
      ${EXAM_ON && owner && !asLearner && db ? `<div class="cp-card cp-exset" data-a="exset"><h2>${t('exSet')}</h2><p class="cp-sub">${t('exOwner')}</p>
        <label class="cp-exrow"><span>${t('exLimit')}</span><select data-exlim>${[0, 10, 15, 20, 30, 45, 60, 90].map(n => `<option value="${n}"${((ex && ex.timeLimit) || 0) === n ? ' selected' : ''}>${n ? t('exMin', n) : t('exOff')}</option>`).join('')}</select></label>
        <label class="cp-exrow"><input type="checkbox" data-exshuf${ex && ex.shuffle ? ' checked' : ''}> <span>${t('exShufL')}</span></label>
        <div class="row"><button class="btn ghost" type="button" data-exsave>${t('exSave')}</button> <span class="cp-sub" data-exmsg aria-live="polite"></span></div></div>` : ''}</div>`;
  }
  function quizQ(){
    const { m, i } = Q, qi = Q.qo[i], q = loc(m).quiz[qi], multi = q.c.length > 1, order = Q.order[qi], pick = Q.pick || [], shown = Q.shown;
    const right = new Set(q.c), ok = shown && pick.length === q.c.length && pick.every(x => right.has(x));
    return `<div class="cp-wrap"><div class="cp-card cp-quiz" data-a="top"><div class="cp-qcount"><span>${t('qCount', i + 1, m.quiz.length)}</span>${Q.deadline ? `<span class="cp-clock" id="cpClock" role="timer">${clock()}</span>` : `<span>${t('modCheck', m.n)}</span>`}</div>
      <span class="pbar"><i style="width:${Math.round(i / m.quiz.length * 100)}%"></i></span>
      <h2>${esc(q.q)}</h2>${multi ? '<span class="chip a" style="justify-self:start">' + t('pickAll') + '</span>' : ''}
      <div class="cp-opts" role="${multi ? 'group' : 'radiogroup'}">${order.map(j => {
        const sel = pick.includes(j), cls = shown ? (C.hideRight ? (sel ? (right.has(j) ? ' right' : ' wrong') : '') : right.has(j) ? ' right' : sel ? ' wrong' : '') : sel ? ' sel' : '';
        return `<label class="cp-opt${cls}${shown ? ' locked' : ''}"><input type="${multi ? 'checkbox' : 'radio'}" name="qo" value="${j}"${sel ? ' checked' : ''}${shown ? ' disabled' : ''}><span>${esc(q.o[j])}</span></label>`; }).join('')}</div>
      ${shown ? `<div class="cp-verdict ${ok ? 'ok' : 'no'}"><b>${ok ? t('correct') : t('notQuite')}</b><p>${ok || C.hideRight ? '' : t('rightAns') + esc(q.c.map(x => q.o[x]).join(' + ')) + '. '}${!ok && C.hideRight ? esc(t('wrongWhy')) : esc(q.why)}</p></div>
        <button class="btn" type="button" data-qnext>${i + 1 < m.quiz.length ? t('nextQ') : t('seeRes')}</button>`
      : `<button class="btn" type="button" data-qsubmit${pick.length ? '' : ' disabled'}>${t('submitAns')}</button>`}</div></div>`;
  }
  function results(m){
    const s = M(m.id).quiz, last = s.last; if (!last) return quizStart(m);
    const L = loc(m), pass = last.score >= C.pass, nx = C.plan[m.n] && C.modules[C.plan[m.n].id];
    return `<div class="cp-wrap">${crumb([[t('module', m.n), '#/' + m.id], [t('resCrumb')]])}
      <div class="cp-card cp-quiz" data-a="top"><span class="cp-kick">${t('resKick', m.n)}</span><span class="cp-score" style="color:${pass ? 'var(--ok)' : 'var(--no)'}">${last.score}%</span>
        <h2>${!pass ? t('notYet', C.pass) : nx ? t('passOpen', nx.n) : m.n < C.plan.length ? t('passSoon', m.n + 1) : t('passDone')}</h2>
        ${last.to ? `<p class="cp-sub" role="status">${t('exUp')}</p>` : ''}<p class="cp-meta"><span>${t('ofRight', last.right, m.quiz.length)}</span><span>${t('best')}: <b>${s.best}%</b></span><span>${t('tries')}: <b>${s.tries}</b></span></p>
        <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn ${pass ? 'ghost' : ''}" type="button" data-qstart>${t('retake')}</button>${pass ? (nx ? `<a class="btn" href="#/${nx.id}">${t('startMod', nx.n)}</a>` : `<a class="btn" href="#/">${t('backCourse')}</a>`) : `<a class="btn ghost" href="#/${m.id}">${t('reviewMod')}</a>`}</div></div>
      <div class="cp-card" data-a="review"><h2>${t('reviewH')}</h2><ul class="cp-review">${L.quiz.map((q, i) => { const ok = last.ok[i]; return `<li class="${ok ? '' : 'no'}"><b>${ok ? '✓' : '✕'}</b> ${esc(q.q)}<br><span class="cp-why">${esc(q.why)}</span></li>`; }).join('')}</ul></div></div>`;
  }

  // Grade the attempt. Unanswered questions (time ran out) count as wrong. Each try goes in a short log (last 20).
  function finishQuiz(timedOut){
    const m = Q.m;
    const ok = m.quiz.map((q, i) => { const a = Q.ans[i] || []; return a.length === q.c.length && a.every(x => q.c.includes(x)); });
    const right = ok.filter(Boolean).length, score = Math.round(right / m.quiz.length * 100), s = M(m.id).quiz, now = Date.now();
    missSeed(); ok.forEach((x, i) => missMark(m, i, x));   // Round AU8: weak spots
    s.tries = (s.tries || 0) + 1; s.last = { score, right, ok, at:now, to:!!timedOut }; s.best = Math.max(s.best || 0, score);
    s.log = (s.log || []).concat([{ at:now, score, right, total:m.quiz.length, secs:Math.round((now - (Q.started || now)) / 1000), to:!!timedOut }]).slice(-20);
    save(); clearInterval(clockTimer);
    Q = null; location.hash = '#/' + m.id + '/results';
  }
  let clockTimer = null;
  function clock(){ const s = Math.max(0, Math.ceil((Q.deadline - Date.now()) / 1000)); return t('exLeft') + ' ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  function startClock(){
    clearInterval(clockTimer);
    const tick = () => {
      const el = $('cpClock');
      if (!Q || !Q.deadline || !el) { clearInterval(clockTimer); return; }
      const left = Q.deadline - Date.now();
      el.textContent = clock(); el.classList.toggle('low', left < 60e3);
      [[300e3, 5], [60e3, 1]].forEach(([ms, n]) => { if (left <= ms && left > ms - 30e3 && !Q.warned[ms]) { Q.warned[ms] = 1; say(t('exWarn', n)); } });
      if (left <= 0) { clearInterval(clockTimer); finishQuiz(true); }   // an answer picked but not submitted doesn't count
    };
    tick(); clockTimer = setInterval(tick, 1000);
  }
  function say(msg){ let a = $('cpSay'); if (!a) { a = document.createElement('p'); a.id = 'cpSay'; a.className = 'vh'; a.setAttribute('aria-live', 'assertive'); document.body.appendChild(a); a.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)'; } a.textContent = ''; setTimeout(() => a.textContent = msg, 30); }

  // ---------- footer: previous / mark complete / next across the whole course ----------
  function seq(){ const out = []; built().forEach(m => keys(m).forEach(k => out.push([m, k]))); return out; }
  function foot(m, k){
    const all = seq(), i = all.findIndex(([a, b]) => a.id === m.id && b === k), prev = all[i - 1], next = all[i + 1];
    const href = x => '#/' + x[0].id + (x[1] === 'overview' ? '' : '/' + x[1]);
    const mid = /^\d+$/.test(k) ? `<button class="btn ${P(m.id, +k - 1).got ? 'ok' : ''}" type="button" data-got>${P(m.id, +k - 1).got ? t('gotIt') : t('markGot')}</button>` : '';
    return `<nav class="cp-foot">${prev ? `<a class="btn ghost" href="${href(prev)}">${t('prev')}</a>` : '<span></span>'}${mid}${next ? `<a class="btn ${mid ? 'ghost' : ''}" href="${href(next)}">${t('next')}</a>` : '<span></span>'}</nav>`;
  }

  // ---------- render ----------
  let lastHash = null, jump = null;
  function route(){
    const [mid, k] = location.hash.replace(/^#\/?/, '').split('/');
    if (mid === 'tools' && window.LH_TOOLS) {
      PL = lang; Q = null; lastHash = location.hash;
      const main = $('cpMain'); side([mid, k]); bar(); menu(false); window.scrollTo(0, 0);
      LH_TOOLS.render(main, { course:C.access, lang, path:location.hash.replace(/^#\/?/, '').split('/').slice(1) });
      Pen.mount(pageKey()); document.title = LH_TOOLS.label(lang) + ' · ' + t('docTitle');
      return;
    }
    if ((mid === 'cards' || mid === 'notes' || mid === 'glossary') && window.LH_STUDY) {
      PL = lang; Q = null; lastHash = location.hash;
      const main = $('cpMain'); side([mid]); bar(); menu(false); window.scrollTo(0, 0);
      LH_STUDY.page(main, mid, C.access || 'mkt', lang); Pen.mount(pageKey());
      document.title = t('docTitle'); return;
    }
    if (window.LH_PLUG && LH_PLUG.pages && LH_PLUG.pages[mid]) {
      PL = lang; Q = null; lastHash = location.hash;
      const main = $('cpMain'); main.lang = PL; main.dir = PL === 'ar' ? 'rtl' : 'ltr';
      side([mid, k]); bar(); menu(false); window.scrollTo(0, 0);
      LH_PLUG.pages[mid](main, plugCtx(), k); document.title = t('docTitle');
      return;
    }
    if (mid === 'drill') {
      Q = null; lastHash = location.hash;
      if (!DR || DR.kind !== k || DR.i >= DR.list.length) DR = drillStart(k === 'recap' ? 'recap' : 'weak');
      PL = DR && DR.list[DR.i] ? pageLang(DR.list[DR.i].m) : lang;
      const main = $('cpMain'); main.lang = PL; main.dir = PL === 'ar' ? 'rtl' : 'ltr';
      main.innerHTML = drillHtml(); drillWire(main); side([mid]); bar(); menu(false); window.scrollTo(0, 0);
      document.title = t('docTitle'); return;
    }
    DR = null;
    const m = C.modules[mid];
    PL = pageLang(m);
    let html;
    if (!m) html = home();
    else if (!isOpen(m)) html = locked(m);
    else if (!k) html = overview(m);
    else if (k === 'assignment') html = assignment(m);
    else if (k === 'qa' && hasQa(m)) html = qaPage(m);
    else if (k === 'recap' && m.recap) html = recap(m);
    else if (k === 'quiz') html = Q && Q.m === m ? quizQ() : quizStart(m);
    else if (k === 'results') html = results(m);
    else if (m.parts[+k - 1]) html = part(m, +k - 1);
    else html = overview(m);
    if (!(m && k === 'quiz' && Q && Q.m === m)) Q = null;
    if (lang === 'ar' && PL === 'en') html = `<p class="cp-trans" lang="ar" dir="rtl">${UI.ar.untranslated}</p>` + html;
    const same = location.hash === lastHash, y = window.scrollY; lastHash = location.hash;
    const main = $('cpMain'); main.lang = PL; main.dir = PL === 'ar' ? 'rtl' : 'ltr';
    main.innerHTML = html;
    if (window.CourseIX) window.CourseIX.mount(main);   // flip cards, steppers, hotspots and the rest
    // Round 32 (I17): the example boxes fold away; open on the first visit, then each box keeps the learner's choice (saved with progress)
    if (m && /^\d+$/.test(k || '') && m.parts[+k - 1] && isOpen(m) && window.LessonFold) {
      const ps = P(m.id, +k - 1);
      window.LessonFold.apply(main.querySelector('.cp-page'), { lang:PL, get:() => ps.fold || null, set:v => { if (v) ps.fold = v; else delete ps.fold; save(); } });
    }
    side([mid, k]); bar(); wire(m, k); if (!same) menu(false);
    // Round 29: questions under each part (E1), and the part saved as this person's place in the course (I16)
    if (m && /^\d+$/.test(k || '') && m.parts[+k - 1] && db && window.LessonQA && isOpen(m)) {
      const qa = document.createElement('div'); (main.querySelector('.cp-wrap') || main).appendChild(qa);
      window.LessonQA.mount(qa, { db, course:C.access || 'mkt', module:m.id, item:k, title:m.n + '.' + k + ' · ' + loc(m).parts[+k - 1].t, sub:t('module', m.n),
        link:BASE + '#/' + m.id + '/' + k, owner:owner && !asLearner, lang:PL });
    }
    if (window.LH_PLUG && LH_PLUG.afterPart && m && /^\d+$/.test(k || '') && m.parts[+k - 1] && isOpen(m)) LH_PLUG.afterPart(main, plugCtx(), m, +k - 1);
    if (window.LH_STUDY && m && /^\d+$/.test(k || '') && m.parts[+k - 1] && isOpen(m)) LH_STUDY.attach(main.querySelector('.cp-page') || main, m.id + '/' + k, C.access || 'mkt', PL, loc(m).t + ' · ' + loc(m).parts[+k - 1].t);
    // Round 70 (Cold Calling, Lead Management and Own Deals added Dec 16 2026): narration and video for this part, made from its approved script (course-narrate.js). Owner sends it to Voice Studio; everyone with access sees the live video.
    if (window.CourseNarrate && /^(dsp|mkt|cold|lead|own)$/.test(C.access || 'mkt') && m && /^\d+$/.test(k || '') && m.parts[+k - 1] && db && isOpen(m)) {
      const nb = document.createElement('div'); nb.style.margin = '18px 0'; (main.querySelector('.cp-wrap') || main).insertBefore(nb, (main.querySelector('.cp-wrap') || main).firstChild.nextSibling);
      window.CourseNarrate.mount(nb, { db, course:C.access || 'mkt', moduleId:m.id, partId:((C.access || 'mkt') === 'dsp' ? 'l' : 'p') + k, owner:owner && !asLearner, title:m.n + '.' + k + ' ' + loc(m).parts[+k - 1].t });
    }
    // Dec 2026: Arabic narration in Amr's voice for this part (/course-narrate-ar.js). Everyone reading in Arabic gets the player once the
    // MP3 is in R2; the owner can send the part, or the whole module, to Voice Studio.
    if (window.ArNarrate && PL === 'ar' && m && hasAr(m) && /^\d+$/.test(k || '') && m.parts[+k - 1] && db && isOpen(m)) {
      const wrap = main.querySelector('.cp-wrap') || main, page = main.querySelector('.cp-lesson') || wrap.firstChild;
      const ab = document.createElement('div'); page.parentNode.insertBefore(ab, page);
      const base = { db, course:C.access || 'mkt', module:m.id }, pre = base.course === 'dsp' ? 'l' : 'p';
      window.ArNarrate.listen(ab, Object.assign({ lesson:pre + k, lang:'ar' }, base));
      if (owner && !asLearner) {
        const ob = document.createElement('div'); ab.after(ob);
        const parts = loc(m).parts.map((p, j) => ({ lesson:pre + (j + 1), title:m.n + '.' + (j + 1) + ' ' + p.t, html:arPartHtml(p) }));
        window.ArNarrate.owner(ob, Object.assign({ lesson:pre + k, html:parts[+k - 1].html, title:parts[+k - 1].title, all:parts, titlePrefix:C.title || 'Marketing' }, base));
      }
    }
    window.scrollTo(0, same ? y : 0); Pen.mount(pageKey());
    document.title = (m ? t('module', m.n) + ' · ' : '') + t('docTitle');
    if (jump) { const j = jump; jump = null; requestAnimationFrame(() => land(j)); }
  }
  function show(){ const y = window.scrollY; PL = pageLang(Q.m); $('cpMain').innerHTML = quizQ(); window.scrollTo(0, y); wire(Q.m, 'quiz'); Pen.mount(pageKey()); }
  const pageKey = () => (location.hash.replace(/^#\/?/, '') || 'home') + (PL === 'ar' ? '@ar' : '');   // drawings are kept per language

  let CUR = null; // the part on screen, for the self-mark buttons
  $('cpMain').addEventListener('click', e => {
    const b = e.target.closest('[data-self]'); if (!b || !CUR) return;
    const card = b.closest('.cp-q'), j = card.dataset.q, qa = QA(CUR.m.id, CUR.i), a = qa[j] = qa[j] || {};
    a.self = b.dataset.self; save(); card.querySelector('[data-fb]').innerHTML = feedback(loc(CUR.m).parts[CUR.i].q[j], a.text || '', a.self);
  });
  function wire(m, k){
    const box = $('cpMain');
    if (window.AmrMediaFill && db) window.AmrMediaFill(db, box);   // pictures added in the course builder (R2)
    CUR = m && /^\d+$/.test(k || '') ? { m, i:+k - 1 } : null;
    if (m && k === 'qa' && isOpen(m)) wireQa(m);
    if (m && /^\d+$/.test(k || '') && m.parts[+k - 1]) {
      const i = +k - 1, s = P(m.id, i), qa = QA(m.id, i), p = loc(m).parts[i];
      box.querySelectorAll('[data-ans]').forEach(x => { const j = x.dataset.ans; x.value = (qa[j] || {}).text || ''; x.addEventListener('input', () => { (qa[j] = qa[j] || {}).text = x.value; save(); }); });
      box.querySelectorAll('[data-check]').forEach(b => b.addEventListener('click', () => {
        const j = b.dataset.check, a = qa[j] = qa[j] || {}, card = b.closest('.cp-q'), fb = card.querySelector('[data-fb]');
        if (!(a.text || '').trim()) { card.querySelector('textarea').focus(); card.querySelector('textarea').placeholder = t('typeFirst'); return; }
        a.checked = true; save(); fb.hidden = false; fb.innerHTML = feedback(p.q[j], a.text, a.self); card.classList.add('done'); b.textContent = t('checkAgain'); counts();
      }));
      box.querySelectorAll('[data-lv]').forEach(f => f.addEventListener('click', () => {
        box.querySelectorAll('[data-lv]').forEach(x => x.setAttribute('aria-pressed', x === f));
        box.querySelectorAll('.cp-q').forEach(c => c.hidden = f.dataset.lv !== 'all' && c.dataset.l !== f.dataset.lv);
      }));
      const got = box.querySelector('[data-got]'); if (got) got.addEventListener('click', () => { s.got = !s.got; if (s.got && !s.gotAt) s.gotAt = Date.now(); save(); route(); });
      const counts = () => { const n = Object.values(qa).filter(x => x.checked).length; const el = box.querySelector('.cp-tools .cp-meta b'); if (el) el.textContent = n; };
    }
    if (m && k === 'assignment') {
      const s = M(m.id).asg, ans = ANS(m.id);
      box.querySelectorAll('[data-task]').forEach(x => { x.value = ans[x.dataset.task] || ''; x.addEventListener('input', () => { ans[x.dataset.task] = x.value; save(); }); });
      const sub = box.querySelector('[data-submit]'); if (sub) sub.addEventListener('click', () => {
        const empty = m.assignment.tasks.findIndex((x, i) => !(ans[i] || '').trim());
        const go = () => { s.done = true; save(); route(); };
        if (empty > -1) { const m = t('emptyTask', empty + 1); (window.PortalUI ? PortalUI.confirm({ msg:m, ok:undefined, danger:false }) : Promise.resolve(confirm(m))).then(y => { if (y) go(); }); return; }
        go();
      });
      box.querySelectorAll('[data-score]').forEach(inp => inp.addEventListener('input', () => {
        const max = +inp.max; let v = Math.max(0, Math.min(max, Number(inp.value) || 0)); if (inp.value !== '' && String(v) !== inp.value) inp.value = v;
        (s.score = s.score || {})[inp.dataset.score] = inp.value === '' ? '' : v; save();
        box.querySelector('[data-total]').textContent = m.assignment.rubric.reduce((x, r, i) => x + (Number(s.score[i]) || 0), 0);
      }));
    }
    if (m && (k === 'quiz' || k === 'results')) {
      const st = box.querySelector('[data-qstart]');
      if (st) st.addEventListener('click', () => {
        const s = M(m.id).quiz, ex = exOf(m), n = m.quiz.length, seed = Date.now() % 100000;
        Q = { m, i:0, ans:[], pick:[], shown:false, order:m.quiz.map((q, i) => shuffle(q.o.length, (s.tries || 0) * 31 + i + 7)),
          qo:ex && ex.shuffle ? shuffle(n, seed) : [...Array(n).keys()], started:Date.now(), deadline:ex && ex.timeLimit ? Date.now() + ex.timeLimit * 60e3 : null, warned:{} };
        if (k !== 'quiz') location.hash = '#/' + m.id + '/quiz'; else show();
      });
      const es = box.querySelector('[data-exsave]'); if (es) es.addEventListener('click', async () => {
        const lim = +box.querySelector('[data-exlim]').value || null, shuf = box.querySelector('[data-exshuf]').checked, msgEl = box.querySelector('[data-exmsg]');
        es.disabled = true;
        const { data, error } = await db.rpc('course_exam_settings_set', { p_course:C.access || 'mkt', p_module:m.id, p_item:'', p_minutes:lim, p_shuffle:shuf });
        es.disabled = false;
        if (error) { msgEl.textContent = t('exSaveFail'); return; }
        EXS = data || {}; route();
        const after = document.querySelector('[data-exmsg]'); if (after) after.textContent = t('exSaved');
      });
      if (Q && Q.m === m) {
        const q = m.quiz[Q.qo[Q.i]];
        if (Q.deadline) startClock();
        box.querySelectorAll('.cp-opt input').forEach(inp => inp.addEventListener('change', () => {
          const v = +inp.value; Q.pick = q.c.length > 1 ? (inp.checked ? [...Q.pick, v] : Q.pick.filter(x => x !== v)) : [v]; show();
        }));
        const sb = box.querySelector('[data-qsubmit]'); if (sb) sb.addEventListener('click', () => { Q.shown = true; Q.ans[Q.qo[Q.i]] = Q.pick.slice(); show(); });
        const nx = box.querySelector('[data-qnext]'); if (nx) nx.addEventListener('click', () => {
          if (Q.i + 1 < m.quiz.length) { Q.i++; Q.pick = []; Q.shown = false; show(); window.scrollTo(0, 0); return; }
          finishQuiz(false);
        });
      }
    }
  }

  // ---------- language switch: swaps the page in place, keeping your spot ----------
  function chrome(){
    const keep = PL; PL = lang;
    document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === lang));
    $('cpLangs').setAttribute('aria-label', t('langGroup'));
    $('cpBack').textContent = t('back'); $('cpBack').setAttribute('aria-label', t('back'));
    $('cpProg').title = t('progress'); $('cpViewText').textContent = ' ' + t('asLearner');
    $('cpQ').placeholder = t('find'); $('cpQ').setAttribute('aria-label', t('find')); $('cpFindBtn').setAttribute('aria-label', t('findBtn'));
    $('cpBrandName').textContent = t('brand');
    Pen.label(); PL = keep;
  }
  function setLang(l){
    if (l === lang) return;
    // the innermost marked spot on screen (a single recap point rather than its whole card)
    const spot = (() => { let best = null; for (const el of $('cpMain').querySelectorAll('[data-a]')) { if (el.getBoundingClientRect().bottom <= 70) continue; if (!best || best.contains(el)) best = el; else break; } return best && { a:best.dataset.a, off:best.getBoundingClientRect().top }; })();
    lang = l; try { localStorage.setItem('cp-lang', l); } catch(e){}
    D.lang = l; save(); chrome(); closeFind();
    if (Q) { show(); } else { lastHash = location.hash; route(); }
    if (spot) { const el = $('cpMain').querySelector(`[data-a="${spot.a}"]`); if (el) window.scrollTo(0, window.scrollY + el.getBoundingClientRect().top - spot.off); }
  }
  document.querySelectorAll('[data-lang]').forEach(b => b.addEventListener('click', () => setLang(b.dataset.lang)));

  // ---------- course search: glossary terms first, then lessons, cases and questions ----------
  const idx = {};
  function textOf(html){ if (window.CourseIX) html = window.CourseIX.plain(html || ''); const d = document.createElement('div'); d.innerHTML = html.replace(/</g, ' <'); return d.textContent.replace(/\s+/g, ' ').trim(); }
  function entry(list, o){ o.text = o.text.replace(/\s+/g, ' ').trim(); o.f = fold(o.text); o.ft = fold(o.title); list.push(o); }
  function buildIndex(){
    const keep = PL, list = [];
    PL = lang; const cs = caseT();
    entry(list, { mid:'', k:'', a:'case', kind:'home', title:cs.main.name, where:t('caseKick'), text:cs.main.facts.map(f => f.join(': ')).join('. '), w:1 });
    built().forEach(m => {
      PL = pageLang(m); const L = loc(m), mk = t('module', m.n);
      entry(list, { mid:m.id, k:'', a:'top', kind:'mod', title:L.t, where:mk, text:L.t + '. ' + L.covers + '. ' + L.skill, w:2 });
      L.parts.forEach((p, i) => {
        const pk = String(i + 1), where = m.n + '.' + pk + ' ' + p.t;
        entry(list, { mid:m.id, k:pk, a:'top', kind:'part', title:p.t, where:mk + ' · ' + m.n + '.' + pk, text:p.t, w:2 });
        p.terms.forEach(([a, b], j) => entry(list, { mid:m.id, k:pk, a:'t' + j, kind:'term', title:a, where, text:a + ': ' + b, w:4 }));
        p.s.forEach((s, j) => entry(list, { mid:m.id, k:pk, a:'s' + j, kind:'sec', title:s.h, where, text:s.h + '. ' + textOf(s.b), w:2 }));
        entry(list, { mid:m.id, k:pk, a:'ex', kind:'case', title:t('caseBox'), where, text:textOf(p.ex), w:1 });
        if (p.b2b) entry(list, { mid:m.id, k:pk, a:'b2b', kind:'b2b', title:t('b2bBox'), where, text:textOf(p.b2b), w:1 });
        p.q.forEach((q, j) => entry(list, { mid:m.id, k:pk, a:'q' + j, kind:'q', title:t('qOf', j + 1, p.q.length), where, text:q.q, w:1 }));
      });
      const r = L.recap || m.recap;
      if (r) { r.ideas.forEach((pt, i) => pt.forEach((x, j) => entry(list, { mid:m.id, k:'recap', a:'i' + i + '_' + j, kind:'recap', title:t('recapCrumb'), where:mk, text:x[0], w:1 })));
        r.nums.forEach((x, i) => entry(list, { mid:m.id, k:'recap', a:'n' + i, kind:'recap', title:x[0], where:mk, text:x[0] + ': ' + x[1], w:1 }));
        r.traps.forEach((x, i) => entry(list, { mid:m.id, k:'recap', a:'x' + i, kind:'recap', title:t('trapsH'), where:mk, text:x[0], w:1 }));
        r.check.forEach((x, i) => entry(list, { mid:m.id, k:'recap', a:'c' + i, kind:'recap', title:t('checkH'), where:mk, text:x[0], w:1 })); }
      entry(list, { mid:m.id, k:'assignment', a:'top', kind:'asg', title:L.assignment.t, where:mk, text:L.assignment.t + '. ' + L.assignment.tasks.join(' '), w:1 });
      PL = lang;
    });
    PL = keep; return list;
  }
  function search(raw){
    const q = fold(raw).replace(/\s+/g, ' ').trim(); if (q.length < 2) return [];
    const list = idx[lang] || (idx[lang] = buildIndex()), out = [];
    for (const e of list) {
      const p = e.f.indexOf(q); if (p < 0) continue;
      const inTitle = e.ft.indexOf(q) > -1, exact = e.ft === q;
      out.push({ e, p, s:e.w * 10 + (inTitle ? 6 : 0) + (exact ? 20 : 0) + (e.ft.startsWith(q) ? 4 : 0) });
    }
    return out.sort((a, b) => b.s - a.s).slice(0, 40).map(x => Object.assign({ p:x.p, ql:q.length }, x.e));
  }
  // The snippet shows the words as written, with the match marked; positions are mapped back through the folding.
  function snippet(e){
    const map = [], chars = [...e.text]; chars.forEach((ch, i) => { for (const c of foldChar(ch)) map.push(i); });
    const a = map[e.p] || 0, b = (map[e.p + e.ql - 1] || a) + 1, s = Math.max(0, a - 50), en = Math.min(chars.length, b + 80);
    return (s ? '…' : '') + esc(chars.slice(s, a).join('')) + '<mark>' + esc(chars.slice(a, b).join('')) + '</mark>' + esc(chars.slice(b, en).join('')) + (en < chars.length ? '…' : '');
  }
  let hits = [], sel = -1;
  function showHits(){
    const keep = PL; PL = lang; const q = $('cpQ').value.trim(), box = $('cpRes');
    if (!q) { box.innerHTML = `<p class="cp-rhint">${t('findHint')}</p>`; box.hidden = false; PL = keep; return; }
    hits = search(q); sel = -1;
    box.innerHTML = hits.length ? hits.map((h, i) => `<a class="cp-hit" href="#/${h.mid}${h.k ? '/' + h.k : ''}" data-i="${i}" role="option"><span class="cp-rk">${esc(t('kinds')[h.kind])}</span><b dir="auto">${esc(h.title)}</b><small dir="auto">${esc(h.where)}</small><span class="cp-rs" dir="auto">${snippet(h)}</span></a>`).join('')
      : `<p class="cp-rhint">${t('noHits', esc(q))}</p>`;
    box.hidden = false; PL = keep;
  }
  function openFind(){ document.body.classList.add('cp-finding'); $('cpQ').focus(); showHits(); }
  function closeFind(){ document.body.classList.remove('cp-finding'); $('cpRes').hidden = true; }
  function go(i){
    const h = hits[i]; if (!h) return;
    jump = { a:h.a, q:$('cpQ').value.trim() }; closeFind(); $('cpQ').blur();
    const target = '#/' + h.mid + (h.k ? '/' + h.k : '');
    if (location.hash === target || (!h.mid && (location.hash === '' || location.hash === '#/'))) { const j = jump; jump = null; land(j); } else location.hash = target;
  }
  // After a jump: scroll to the spot, flash it and mark the words searched for.
  function land(j){
    const main = $('cpMain'), el = main.querySelector(`[data-a="${j.a}"]`) || main;
    if (el.matches('.cp-q') && el.hidden) el.hidden = false;
    if (el.matches('details')) el.open = true;
    if (window.LessonFold) window.LessonFold.reveal(el);   // a jump to a folded box opens it
    window.scrollTo(0, Math.max(0, el.getBoundingClientRect().top + window.scrollY - 84));
    el.classList.remove('cp-flash'); void el.offsetWidth; el.classList.add('cp-flash');
    const fq = fold(j.q).replace(/\s+/g, ' ').trim(); if (!fq) return;
    const scope = el.matches('dt') ? el.parentElement : el, walk = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT), nodes = [];
    while (walk.nextNode()) if (!walk.currentNode.parentElement.closest('textarea,button,mark,.chip')) nodes.push(walk.currentNode);
    for (const n of nodes) {
      const map = []; let f = ''; [...n.data].forEach((ch, i) => { for (const c of foldChar(ch)) { f += c; map.push(i); } });
      f = f.replace(/\s/g, ' '); const p = f.indexOf(fq); if (p < 0) continue;
      const chars = [...n.data], a = map[p], b = map[p + fq.length - 1] + 1;
      const pre = chars.slice(0, a).join(''), mid = chars.slice(a, b).join(''), post = chars.slice(b).join('');
      const mk = document.createElement('mark'); mk.className = 'cp-mark'; mk.textContent = mid;
      n.replaceWith(document.createTextNode(pre), mk, document.createTextNode(post));
    }
  }
  $('cpQ').addEventListener('input', showHits);
  $('cpQ').addEventListener('focus', () => { document.body.classList.add('cp-finding'); showHits(); });
  $('cpQ').addEventListener('keydown', e => {
    const links = [...$('cpRes').querySelectorAll('.cp-hit')];
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!links.length) return; sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + links.length) % links.length; links.forEach((l, i) => l.classList.toggle('on', i === sel)); links[sel].scrollIntoView({ block:'nearest' }); }
    else if (e.key === 'Enter') { e.preventDefault(); go(sel > -1 ? sel : 0); }
    else if (e.key === 'Escape') { closeFind(); $('cpQ').blur(); }
  });
  $('cpRes').addEventListener('click', e => { const a = e.target.closest('.cp-hit'); if (!a) return; e.preventDefault(); go(+a.dataset.i); });
  $('cpFindBtn').addEventListener('click', () => document.body.classList.contains('cp-finding') ? closeFind() : openFind());
  document.addEventListener('click', e => { if (!e.target.closest('.cp-find, #cpFindBtn')) closeFind(); });
  document.addEventListener('keydown', e => { if (e.key === '/' && !e.target.closest('input, textarea')) { e.preventDefault(); openFind(); } });

  // ---------- scratch pad: pen, highlighter and eraser over the whole page, margins included ----------
  // Points are stored against the content column (its centre line, its top, and its width as the unit),
  // so drawings scroll with the lesson and stay next to the same content, in the margins too.
  // Saved per person, per page and per language (D.pg[page]). The pen button floats at the bottom left.
  const Pen = (() => {
    const INKS = [['#14161B', 2.6], ['#DC2626', 2.6], ['#FF5A1F', 2.6], ['rgba(255,214,0,.45)', 20]];
    const main = $('cpMain'), btn = $('cpPen');
    let cv, c2, strokes = [], on = false, ink = 0, mode = 'draw', cur = null, ro;
    const col = () => main.querySelector('.cp-wrap') || main;
    function frame(){ const w = col(), r = main.getBoundingClientRect(), c = w.getBoundingClientRect(); return { cx:c.left - r.left + c.width / 2, top:c.top - r.top, u:Math.max(c.width, 1) }; }
    function size(){
      if (!cv) return; const dpr = window.devicePixelRatio || 1, w = main.clientWidth, h = main.clientHeight; // the canvas is positioned, so it never stretches main itself
      cv.style.width = w + 'px'; cv.style.height = h + 'px'; cv.width = w * dpr; cv.height = h * dpr; c2.setTransform(dpr, 0, 0, dpr, 0, 0); draw();
    }
    function line(s, f){ const [colr, wd] = INKS[s.k]; c2.strokeStyle = colr; c2.lineWidth = wd; c2.lineCap = c2.lineJoin = 'round'; c2.beginPath();
      s.p.forEach(([x, y], i) => { const X = f.cx + x * f.u, Y = f.top + y * f.u; i ? c2.lineTo(X, Y) : c2.moveTo(X, Y); }); if (s.p.length === 1) c2.lineTo(f.cx + s.p[0][0] * f.u + .1, f.top + s.p[0][1] * f.u); c2.stroke(); }
    function draw(){ if (!cv) return; c2.clearRect(0, 0, cv.width, cv.height); const f = frame(); strokes.forEach(s => line(s, f)); }
    const pt = e => { const f = frame(), r = main.getBoundingClientRect(); return [Math.round((e.clientX - r.left - f.cx) / f.u * 1e4) / 1e4, Math.round((e.clientY - r.top - f.top) / f.u * 1e4) / 1e4]; };
    function rub(p){ const f = frame(); for (let i = strokes.length - 1; i >= 0; i--) if (strokes[i].p.some(([x, y]) => Math.hypot((x - p[0]) * f.u, (y - p[1]) * f.u) < 14)) { strokes.splice(i, 1); save(); draw(); return; } }
    function down(e){ if (!on || mode === 'scroll') return; e.preventDefault(); cv.setPointerCapture(e.pointerId); const p = pt(e); if (mode === 'erase') { cur = 'x'; rub(p); return; } cur = { k:ink, p:[p] }; strokes.push(cur); draw(); }
    function move(e){ if (!on || !cur) return; const p = pt(e); if (cur === 'x') return rub(p); cur.p.push(p); draw(); }
    function up(){ if (cur && cur !== 'x') save(); cur = null; }
    const tools = document.createElement('div'); tools.className = 'cp-pen'; tools.hidden = true; tools.setAttribute('role', 'toolbar');
    document.body.appendChild(tools);
    function label(){
      const keep = PL; PL = lang;
      tools.setAttribute('aria-label', t('padTools'));
      tools.innerHTML = INKS.map(([c], i) => `<button type="button" data-ink="${i}" style="--ink-c:${c}" aria-label="${esc(t('pen', t('inks')[i]))}" title="${esc(t('inks')[i])}"></button>`).join('') +
        `<button type="button" data-mode="erase">${t('eraser')}</button><button type="button" data-mode="scroll" title="${esc(t('scrollTip'))}">${t('scroll')}</button><button type="button" data-undo>${t('undo')}</button><button type="button" data-clear>${t('clear')}</button><button type="button" data-done>${t('done')}</button>`;
      PL = keep; apply();
    }
    function apply(){
      const keep = PL; PL = lang;
      btn.setAttribute('aria-pressed', on); btn.title = on ? t('padOn') : t('padBtn'); btn.setAttribute('aria-label', btn.title); tools.hidden = !on;
      tools.querySelectorAll('[data-ink]').forEach(b => b.setAttribute('aria-pressed', mode === 'draw' && +b.dataset.ink === ink));
      const er = tools.querySelector('[data-mode="erase"]'), sc = tools.querySelector('[data-mode="scroll"]'); if (er) { er.setAttribute('aria-pressed', mode === 'erase'); sc.setAttribute('aria-pressed', mode === 'scroll'); }
      PL = keep;
      if (!cv) return; const live = on && mode !== 'scroll';
      cv.hidden = !on && !strokes.length; cv.style.pointerEvents = live ? 'auto' : 'none'; cv.style.touchAction = live ? 'none' : 'auto'; main.classList.toggle('cp-drawing', on);
    }
    tools.addEventListener('click', e => { const x = e.target.closest('button'); if (!x) return;
      if (x.dataset.ink) { ink = +x.dataset.ink; mode = 'draw'; }
      if (x.dataset.mode) mode = mode === x.dataset.mode ? 'draw' : x.dataset.mode;
      if (x.hasAttribute('data-undo') && strokes.length) { strokes.pop(); save(); draw(); }
      if (x.hasAttribute('data-clear') && strokes.length) (window.PortalUI ? PortalUI.confirm({ msg:t('clearAsk'), ok:undefined, danger:true }) : Promise.resolve(confirm(t('clearAsk')))).then(y => { if (y) { strokes.length = 0; save(); draw(); } });
      if (x.hasAttribute('data-done')) on = false;
      apply(); });
    btn.addEventListener('click', () => { on = !on; if (on) mode = 'draw'; apply(); });
    function mount(k){
      on = false; mode = 'draw'; if (ro) ro.disconnect();
      strokes = (D.pg = D.pg || {})[k] || (D.pg[k] = []);
      cv = document.createElement('canvas'); cv.className = 'cp-ink'; cv.setAttribute('aria-hidden', 'true'); c2 = cv.getContext('2d'); main.appendChild(cv);
      cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
      ro = new ResizeObserver(size); ro.observe(main); ro.observe(col()); size(); apply();
    }
    return { mount, label };
  })();

  // ---------- the locked content, kept on this device until it changes ----------
  // Saves Supabase egress: a small file listing tells when content.json last changed; the device copy is used while it is the
  // same (Cache Storage, the same cache the Learning Hub uses). The listing obeys the same access rule as the file itself.
  async function content(){
    const b = db.storage.from('course-content'), name = 'content.json', path = C.access + '/' + name;
    try {
      const l = await b.list(C.access, { search:name }), f = (l.data || []).find(x => x.name === name);
      const stamp = f ? (f.updated_at || (f.metadata || {}).lastModified || '') : '';
      if (stamp && window.caches) {
        const cache = await caches.open('course-content-v1'), key = '/_course-cache/' + C.access + '/' + name + '/' + encodeURIComponent(stamp);
        const hit = await cache.match(key);
        if (hit) { const text = await hit.text(); return { data:{ text:async () => text } }; }
        const x = await b.download(path + '?v=' + encodeURIComponent(stamp)); // skips a stale CDN copy right after an upload
        if (x.error || !x.data) return x;
        const text = await x.data.text();
        try { (await cache.keys()).filter(r => r.url.includes('/_course-cache/' + C.access + '/' + name + '/')).forEach(r => cache.delete(r));
          await cache.put(key, new Response(text, { headers:{ 'Content-Type':'application/json' } })); } catch(e){}
        return { data:{ text:async () => text } };
      }
    } catch(e){}
    return b.download(path).catch(e => ({ error:e }));
  }

  // ---------- start: sign-in and access ----------
  async function start(){
    chrome();
    const msg = k => { PL = lang; $('cpMain').innerHTML = `<div class="cp-msg cp-card"><p>${t(k)}</p><p><a class="btn" href="/app/">${t('openApp')}</a></p></div>`; };
    PL = lang; $('cpMain').innerHTML = `<p class="cp-msg">${t('checking')}</p>`;
    let body = null;
    if (window.COURSE_TEST) { uid = 'test'; owner = !!window.COURSE_TEST.owner; }
    else {
      if (!window.supabase || !/^https:\/\//.test(cfg.supabaseUrl || '')) return msg('connect');
      db = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);
      const { data:{ session } } = await db.auth.getSession();
      if (!session) return msg('signIn');
      uid = session.user.id;
      // Ask everything at once: the access checks, the locked content and saved progress. The storage bucket
      // refuses the content on its own to anyone without access, so starting the download early gives nothing away.
      let own, ok, f;
      try {
        [own, ok, f] = await Promise.all([
          db.rpc('is_tracker_admin'),
          db.rpc('learn_can_open', { p_course:C.access }),       // Learning Hub plus this course's own switch (always true for Amr)
          content(),
          pull(),
          db.rpc('course_exam_settings_get', { p_course:C.access || 'mkt' }).then(r => { EXS = (r && r.data) || {}; }, () => {}),
          db.from('l7_module_dates').select('module_id,opens_on').eq('course', C.access || 'mkt').then(r => { ((r && r.data) || []).forEach(x => { if (!HOLD[x.module_id] || x.opens_on > HOLD[x.module_id]) HOLD[x.module_id] = x.opens_on; }); }, () => {}),
          db.rpc('l7_my_drip', { p_course:C.access || 'mkt' }).then(r => drip(r && r.data), () => {})
        ]);
      } catch(e) { return msg('loadFail'); }   // a dropped connection mid-request: say so instead of hanging on "Checking"
      owner = own.data === true;
      if (!owner) {
        if (OWNER_ONLY) return msg('noAccess');
        if (ok.error) return msg(/not find|404|does not exist/i.test(ok.error.message || '') ? 'notSetUp' : 'loadFail');
        if (ok.data !== true) return msg('noAccess');
      }
      if (f.error || !f.data) return msg(f.error && /not found|404/i.test(f.error.message || '') ? 'notSetUp' : 'loadFail');
      $('cpMain').innerHTML = `<p class="cp-msg">${t('loading')}</p>`;
      try { body = JSON.parse(await f.data.text()); } catch(e) { return msg('loadFail'); }
    }
    // Test mode: the content comes from the local build instead of the bucket
    if (window.COURSE_TEST) {
      try { body = await (await fetch(window.COURSE_TEST.content || '_test-content.json', { cache:'no-store' })).json(); } catch(e) { return msg('loadFail'); }
      await pull();
    }
    window.LH_DB = { db, uid };       // the course tools save to learn_notes with this (db is null in test mode)
    // The lessons are data, never run as code
    if (!body || !body.modules) return msg('loadFail');
    const pub = new Set(['id', 'title', 'pass', 'team', 'access', 'sub', 'stages', 'plan']);
    Object.keys(body).forEach(k => { if (!pub.has(k)) C[k] = body[k]; });
    AR = C.ar || { modules:{} };
    // Dec 27 2026: an English-only course (noAr) opens in Arabic by itself once its Arabic has arrived (the nightly Arabic job)
    if (C.noAr && AR.modules && Object.keys(AR.modules).length) { try { if (localStorage.getItem('cp-lang') === 'ar') { lang = 'ar'; chrome(); } } catch(e){} }
    if (db && window.CourseIX && window.CourseIX.extras) EX = await window.CourseIX.extras(db, C.access);
    let chosen = null; try { chosen = localStorage.getItem('cp-lang'); } catch(e){}
    if (!chosen && D.lang) { lang = D.lang; chrome(); }
    if (owner) { $('cpView').hidden = false; $('cpAsLearner').addEventListener('change', e => { asLearner = e.target.checked; route(); }); }
    // The shared top bar (portal-shell.js) around this course's own controls. "All courses" moves into the Apps menu.
    if (window.PortalShell) window.PortalShell.start({ db, header:document.querySelector('#cp .cp-top'), page:'learn', brand:document.querySelector('#cp .cp-brand'),
      hide:[$('cpBack')], test:window.COURSE_TEST ? { role:owner ? 'owner' : 'agent', keys:['learn', 'mkt'] } : null });
    try { await Promise.all([document.fonts.load('800 80px "Bricolage Grotesque"'), document.fonts.load('700 26px Inter'), document.fonts.load('700 80px "IBM Plex Sans Arabic"')]); } catch(e){}
    window.addEventListener('hashchange', route); route();
  }
  window.COURSE_PLAYER = { fold, norm, feedback:(q, s) => feedback(q, s), setLang };   // for the content checks and tests
  start();
})();
