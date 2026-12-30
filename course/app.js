// Acquisitions Playbook course app (/course).
// One page, hash routes:
//   #/                      course home
//   #/m/<module>            module page
//   #/m/<module>/l/<item>   lesson
//   #/m/<module>/q/<item>   quiz (resumes an unfinished attempt; /new starts over)
//   #/m/<module>/r/<id>     quiz result
//   #/m/<module>/c/<item>   checkpoint (gate and start)
//   #/m/<module>/a/<item>   written drill
//   #/locked/<number>       a locked module
//   #/install               add to home screen
//   #/admin...              Amr only (admin.js)
// All content and progress come from Supabase functions (supabase/migrations). Answers are graded there;
// this page never sees a correct option.
(function(){
  'use strict';
  const cfg = window.TRACKER_CONFIG || {};
  const MD = window.CourseMarkdown, esc = MD.esc;
  const $ = id => document.getElementById(id);
  const appEl = $('app');

  // ---------- icons ----------
  const svg = (d, extra) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' + (extra || '') + '>' + d + '</svg>';
  const IC = {
    back: svg('<path d="M15 18l-6-6 6-6"/>'),
    close: svg('<path d="M18 6L6 18M6 6l12 12"/>'),
    menu: svg('<path d="M4 7h16M4 12h16M4 17h16"/>'),
    next: svg('<path d="M9 6l6 6-6 6"/>', ' stroke-width="2.2"'),
    lock: svg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>'),
    quiz: svg('<path d="M9 11l2 2 4-4"/><rect x="4" y="4" width="16" height="16" rx="3"/>'),
    chev: svg('<path d="M6 9l6 6 6-6"/>'),
    image: svg('<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="M21 15l-5-5L5 21"/>'),
    file: svg('<path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z"/><path d="M14 3v5h5"/>'),
    check: svg('<path d="M5 12l5 5 9-10"/>', ' stroke-width="3"'),
    dot: svg('<circle cx="12" cy="12" r="3" fill="currentColor"/>'),
    home: svg('<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>'),
    users: svg('<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.8-3.2 3-5 5.5-5s4.7 1.8 5.5 5"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.2c2.2.1 3.8 1.6 4.5 4.3"/>'),
    install: svg('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>'),
    app: svg('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M9 12h6"/>'),
    out: svg('<path d="M15 4h3a2 2 0 012 2v12a2 2 0 01-2 2h-3M10 17l-5-5 5-5M5 12h11"/>'),
    share: svg('<path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 00-1 1v8a1 1 0 001 1h14a1 1 0 001-1v-8a1 1 0 00-1-1h-1"/>'),
    zoom: svg('<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3M11 8v6M8 11h6"/>')
  };

  // ---------- small helpers ----------
  const plural = (n, w, ws) => n + ' ' + (n === 1 ? w : (ws || w + 's'));
  const pct = (a, b) => b ? Math.round(a * 100 / b) : 0;
  let toastTimer;
  function toast(msg){ const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 3200); }
  const announce = msg => { $('announce').textContent = ''; setTimeout(() => $('announce').textContent = msg, 30); };
  function when(ts){
    if (!ts) return '';
    const d = new Date(ts), s = (Date.now() - d) / 1000;
    if (s < 60) return 'just now';
    if (s < 3600) return plural(Math.floor(s / 60), 'minute') + ' ago';
    if (s < 86400) return plural(Math.floor(s / 3600), 'hour') + ' ago';
    if (s < 86400 * 7) return plural(Math.floor(s / 86400), 'day') + ' ago';
    return d.toLocaleDateString('en-US', { month:'short', day:'numeric', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
  }
  const dateTime = ts => ts ? new Date(ts).toLocaleString('en-US', { month:'short', day:'numeric', hour:'numeric', minute:'2-digit' }) : '';
  function errText(e){
    const m = (e && (e.message || e.msg || e.error_description)) || '';
    if (/no access/.test(m)) return 'Your account doesn’t have the course.';
    if (/module locked/.test(m)) return 'This module is still locked.';
    if (/checkpoint locked/.test(m)) return 'The checkpoint is still locked.';
    if (/already approved/.test(m)) return 'This was already approved, so it can’t change.';
    if (/answer every task/.test(m)) return 'Answer every task before you submit.';
    const cd = m.match(/cooldown until (\S+)/);
    if (cd) { const t = new Date(cd[1]); return 'You can try again ' + (isNaN(t) ? 'later' : (t - Date.now() > 12 * 3600e3 ? t.toLocaleString([], { weekday:'short', hour:'numeric', minute:'2-digit' }) : 'at ' + t.toLocaleTimeString([], { hour:'numeric', minute:'2-digit' }))) + '. Use the time to review the lessons.'; }
    if (/time is up/.test(m)) return 'Time ran out on this try.';
    if (/final needs unlock/.test(m)) return 'You’ve used three tries on the final exam. Amr reviews your results and unlocks the next try.';
    if (/Failed to fetch|NetworkError|network/i.test(m)) return 'You seem to be offline. Check your connection and try again.';
    return 'Something went wrong. Try again.';
  }

  // ---------- Supabase ----------
  if (!/^https?:\/\//.test(cfg.supabaseUrl || '') || !window.supabase) {
    appEl.innerHTML = '<div class="center-msg"><p>The course couldn’t connect. Check your internet and refresh.</p></div>';
    return;
  }
  const db = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);
  // Lesson videos and narration live in Cloudflare R2 since Nov 25, 2026 (/media.js, amr-media Worker)
  const MEDIA = window.AmrMedia ? window.AmrMedia(db) : null;
  async function rpc(fn, args){
    const { data, error } = await db.rpc(fn, args || {});
    if (error) throw error;
    return data;
  }

  // ---------- state ----------
  let S = null;            // course_state(): { title, totalModules, isAdmin, me, modules, done, quizzes, submissions }
  let user = null;
  // Pen on the page and scratch pad (/app/course/ink.js, shared with the Psychology course).
  // Saved on this device at once and to the learner's own row in learn_progress (course 'acq-ink') a moment later,
  // so marks follow the learner to their other devices. Row rules let each person read and write only their own row.
  const inkStore = (() => {
    const COURSE = 'acq-ink';
    let kv = {}, at = 0, timer = null, uid = null, off = false;
    const lkey = () => 'ap-ink:' + (uid || 'me');
    const keep = () => { try { localStorage.setItem(lkey(), JSON.stringify({ kv, at })); } catch(e){} };
    async function push(){
      timer = null;
      if (!uid || off) return;
      const { error } = await db.from('learn_progress').upsert({ user_id:uid, course:COURSE, data:{ kv, at }, updated_at:new Date().toISOString() });
      if (error && /learn_progress/.test(error.message || '')) off = true;
    }
    const flush = () => { if (timer) { clearTimeout(timer); push(); } };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
    return {
      // after sign-in: this device first, then the account if it has newer marks
      async start(id){
        uid = id; kv = {}; at = 0;
        try { const l = JSON.parse(localStorage.getItem(lkey()) || 'null'); if (l && l.kv) { kv = l.kv; at = l.at || 0; } } catch(e){}
        try {
          const { data:row, error } = await db.from('learn_progress').select('data').eq('user_id', uid).eq('course', COURSE).maybeSingle();
          if (error) { if (/learn_progress/.test(error.message || '')) off = true; return; }
          const d = row && row.data;
          if (d && d.kv && (d.at || 0) > at) { kv = d.kv; at = d.at || 0; keep(); }
          else if (at && (!d || (d.at || 0) < at)) push();
        } catch(e){}
      },
      get(k){ return Object.prototype.hasOwnProperty.call(kv, k) ? kv[k] : null; },
      set(k, v){
        if (v) kv[k] = v; else delete kv[k];
        at = Date.now(); keep();
        if (timer) clearTimeout(timer); timer = setTimeout(push, 1500);
      }
    };
  })();
  const PEN = window.CourseInk ? window.CourseInk({ store:inkStore, rtl:() => false }) : null;
  const signed = new Map(); // storage path -> { url, exp }

  // Paid students (l7_my_drip): the first module opens on the day of purchase, each next one N days later
  let DRIP;
  function drip(){
    if (!DRIP || !DRIP.every || !DRIP.start || S.isAdmin) return;
    const today = new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo' }).format(new Date());
    S.modules.forEach(m => {
      const day = new Date(Date.parse(DRIP.start) + (m.number - 1) * DRIP.every * 864e5).toISOString().slice(0, 10);
      m.drip = day > today ? day : null;
      if (m.drip) { m.open = false; m.checkpointOpen = false; }
    });
  }
  // "View as learner" (owner only, this tab): modules and checkpoints lock the way they would for a student,
  // and the admin boxes are hidden. It only changes what is shown; answers you give are still saved to your account.
  let asLearner = false;
  try { asLearner = sessionStorage.getItem('ap-as-learner') === '1'; } catch(e){}
  function learnerView(){
    S.isOwner = !!S.isAdmin;
    if (!S.isOwner || !asLearner) return;
    S.isAdmin = false;
    S.modules.forEach(m => {
      m.open = !!m.openForLearners;
      const es = entries(m);
      m.checkpointOpen = m.open && es.every(e => e.it.type === 'lesson' ? !e.it.quiz || quizPassed(m, e.it) : e.it.type === 'assignment' ? !!(sub(m, e.it) || {}).submittedAt : true);
    });
  }
  let XA;
  async function loadState(){
    if (DRIP === undefined) DRIP = await rpc('l7_my_drip', { p_course:'course' }).catch(() => null);
    S = await rpc('course_state', { p_content:true }); learnerView(); drip();
    if (XA === undefined && window.CourseIX && CourseIX.extras) XA = await CourseIX.extras(db, 'acq');   // end-of-module scenarios
  }
  // A lesson's flip cards, and the module's closing scenario under its last lesson
  function closing(mod, n, total, it){
    const x = (XA || {})[mod.id];
    if (!x || !window.CourseIX) return '';
    const cards = x.flip && x.flip[it.id] && !/(^|\n):::flip/.test(it.bodyMarkdown || '') ? CourseIX.expand(x.flip[it.id]) : '';
    if (n !== total || !x.scenario) return cards;
    return cards + CourseIX.expand(x.scenario) + (x.scenario_ar ? '<details dir="rtl" lang="ar"><summary>الموقف بالعربية</summary>' + CourseIX.expand(x.scenario_ar) + '</details>' : '');
  }
  // After an action: progress only, and the full content again if a module just opened
  async function refresh(){
    const fresh = await rpc('course_state', { p_content:false });
    if (asLearner && S.isOwner) { fresh.modules.forEach(m => m.open = !!m.openForLearners); }
    const reopen = fresh.modules.some(m => { const old = S.modules.find(x => x.id === m.id); return !old || (!old.drip && old.open !== m.open); });
    if (reopen) { await loadState(); return; }
    fresh.modules.forEach(m => { const old = S.modules.find(x => x.id === m.id); Object.assign(old, { open:m.open, openForLearners:m.openForLearners, checkpointOpen:m.checkpointOpen }); });
    ['done', 'quizzes', 'submissions', 'isAdmin'].forEach(k => S[k] = fresh[k]);
    learnerView(); drip();
  }

  // While the course is on screen, look for progress made on another device every 20 seconds. Only the course home,
  // a module page and a lesson are redrawn; quizzes and assignments are left alone.
  const seen = () => JSON.stringify([S.done, S.quizzes, S.submissions]);
  setInterval(async () => {
    const calm = () => /^#?\/?$|^#\/m\/[^/]+(\/l\/[^/]+)?\/?$/.test(location.hash)
      && !/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '')
      && ![...document.querySelectorAll('video,audio')].some(v => !v.paused);
    if (!S || !user || document.visibilityState !== 'visible' || !calm()) return;
    const was = seen();
    try { await refresh(); } catch(e) { return; }
    if (seen() === was || !calm()) return;
    const y = window.scrollY; await route(); window.scrollTo(0, y);
  }, 20000);

  const MOD = id => S.modules.find(m => m.id === id);
  // Items in order, groups flattened: { it, group }
  function entries(mod){
    const out = [];
    (mod.items || []).forEach(it => it.type === 'group' ? (it.items || []).forEach(c => out.push({ it:c, group:it })) : out.push({ it, group:null }));
    return out;
  }
  const lessonsOf = mod => entries(mod).filter(e => e.it.type === 'lesson');
  const find = (mod, id) => entries(mod).find(e => e.it.id === id);
  const key = (mod, it) => mod.id + '/' + it.id;

  // One-time move of browser-saved state after the Nov 2026 module reorder.
  // Module ids (m5...) stayed the same; only the number at the front of item ids changed,
  // e.g. "m5/5.8" is now "m5/7.8". Drafts and open/closed groups move to the new ids so nothing is lost.
  (function migrateLocal(){
    const MARK = 'ap-state-v', NOW = '2';
    const NEW_NUM = { m5:7, m6:5, m7:6, m13:16, m16:17, m17:18, m18:13 };
    try {
      if (localStorage.getItem(MARK) === NOW) return;
      const moves = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        // ap-draft:<user>:m5/5.8   and   ap-group:m5:5.g1
        const m = k && (k.match(/^(ap-draft:[^:]*:)(m\d+)\/(\d+)(\..*)$/) || k.match(/^(ap-group:)(m\d+):(\d+)(\..*)$/));
        if (!m) continue;
        const n = NEW_NUM[m[2]], oldNum = m[2].slice(1);
        if (!n || m[3] !== oldNum) continue; // not a moved module, or already on the new number
        const sep = m[1].indexOf('ap-draft') === 0 ? '/' : ':';
        moves.push([k, m[1] + m[2] + sep + n + m[4]]);
      }
      moves.forEach(([from, to]) => {
        if (localStorage.getItem(to) == null) localStorage.setItem(to, localStorage.getItem(from));
        localStorage.removeItem(from);
      });
      localStorage.setItem(MARK, NOW);
    } catch(e){}
  })();
  const qState = (mod, it) => S.quizzes[key(mod, it)] || {};
  const sub = (mod, it) => S.submissions[key(mod, it)] || null;
  const isDone = (mod, it) => !!S.done[key(mod, it)];
  const quizPassed = (mod, it) => { const q = qState(mod, it); return !!(q.passed || (q.latest && q.latest.passed)); }; // passed once = stays passed
  const qCount = it => it.quiz ? (it.quiz.questions ? it.quiz.questions.length : it.quiz.count || 0) : 0;
  const passMark = it => (it.quiz && it.quiz.passMark) || 80;
  const needCount = (mark, total) => Math.ceil(mark * total / 100); // scores round down, so 85% of 25 needs 22
  const passText = it => 'Pass: ' + needCount(passMark(it), qCount(it)) + ' of ' + qCount(it);

  // Labels: "1.1", "1.2 Session 2", and the lesson heading without its number
  const idLabel = (e) => e.it.type === 'lesson' ? (e.group ? e.it.title.split(':')[0].trim() : e.it.id) : e.it.title;
  const shortLabel = (e) => e.it.shortTitle || idLabel(e);
  const inGroupLabel = e => e.it.title.replace(/^[\d.]+\s+/, '').split(':')[0].trim();
  const heading = it => it.title.includes(':') ? it.title.split(':').slice(1).join(':').trim() : it.title.replace(/^[\d.]+\s+/, '');
  const quizLabel = e => 'Quiz ' + idLabel(e);

  // The 24 things that count toward a module (each lesson, each lesson quiz, the drill, the checkpoint)
  function units(mod){
    const u = [];
    entries(mod).forEach(e => {
      const it = e.it;
      if (it.type === 'lesson') {
        u.push({ kind:'lesson', e, done:isDone(mod, it), label:shortLabel(e), href:'#/m/' + mod.id + '/l/' + it.id });
        if (it.quiz) u.push({ kind:'quiz', e, done:quizPassed(mod, it), label:quizLabel(e), href:quizHref(mod, it) });
      } else if (it.type === 'assignment') {
        const s = sub(mod, it);
        u.push({ kind:'assignment', e, done:!!s && (s.status === 'submitted' || s.status === 'approved'), label:'Written drill', href:'#/m/' + mod.id + '/a/' + it.id });
      } else if (it.type === 'checkpoint') {
        u.push({ kind:'checkpoint', e, done:quizPassed(mod, it), locked:!mod.checkpointOpen, label:'Checkpoint', href:'#/m/' + mod.id + '/c/' + it.id });
      }
    });
    return u;
  }
  function quizHref(mod, it){
    const q = qState(mod, it);
    return q.latest && !q.open ? '#/m/' + mod.id + '/r/' + q.latest.id : '#/m/' + mod.id + '/q/' + it.id;
  }
  const progressOf = mod => { const u = units(mod); return { done:u.filter(x => x.done).length, total:u.length }; };
  const nextUnit = mod => units(mod).find(x => !x.done && !x.locked) || null;
  const moduleDone = mod => { const cp = entries(mod).find(e => e.it.type === 'checkpoint'); return !!cp && quizPassed(mod, cp.it); };
  // Current module: the first open module whose checkpoint isn't passed, else the last open one
  function currentModule(){
    const open = S.modules.filter(m => m.open);
    return open.find(m => !moduleDone(m)) || open[open.length - 1] || null;
  }

  // ---------- images (private bucket, signed links) ----------
  const contentPath = (mod, file) => 'content/' + mod.id + '/' + file;
  async function signAll(paths){
    const now = Date.now(), need = [...new Set(paths)].filter(p => p && !(signed.get(p) && signed.get(p).exp > now + 60e3));
    if (need.length) {
      const { data } = await db.storage.from('course').createSignedUrls(need, 6 * 3600);
      (data || []).forEach(d => { if (d.signedUrl) signed.set(d.path, { url:d.signedUrl, exp:now + 6 * 3600e3 }); });
    }
  }
  async function hydrateImages(root){
    const imgs = [...(root || appEl).querySelectorAll('img[data-src]')];
    if (!imgs.length) return;
    try { await signAll(imgs.map(i => i.dataset.src)); } catch(e){}
    imgs.forEach(i => { const s = signed.get(i.dataset.src); if (s) { i.src = s.url; i.removeAttribute('data-src'); } });
  }
  window.CourseSigned = async path => { await signAll([path]); const s = signed.get(path); return s && s.url; };
  const img = (path, cls, alt) => '<img class="' + cls + '" data-src="' + esc(path) + '" alt="' + esc(alt || '') + '" loading="lazy" decoding="async">';
  // Thumbnails are drawn, not loaded: a dark card with an orange rule, a kicker and the title (the Learning Hub look).
  const tcard = (cls, kicker, title, alt) => '<span class="tcard ' + cls + '"' + (alt ? ' role="img" aria-label="' + esc(alt) + '"' : ' aria-hidden="true"') + '>' +
    '<i></i><span class="tk">' + esc(kicker) + '</span><span class="tt">' + esc(title) + '</span></span>';
  const kickerOf = (mod, it) => !it ? 'Module ' + mod.number : it.type === 'checkpoint' ? 'Module ' + mod.number + ' checkpoint' :
    it.type === 'assignment' ? 'Module ' + mod.number + ' drill' : it.type === 'group' ? 'Module ' + mod.number + ' · ' + it.id : 'Lesson ' + it.id.replace(/\.s(\d+)$/, ' · Session $1');
  const thumbOf = (mod, it, cls, alt) => tcard(cls, kickerOf(mod, it), it ? (it.type === 'lesson' ? heading(it) : it.title.replace(/^[\d.]+\s+/, '')) : mod.title, alt);

  // ---------- rendering ----------
  let acts = {}, lastRoute = '', onInput = null, leaving = null; // leaving: stops a recording when the page changes
  // The page's own title row, under the course top bar: a back link, where you are, and an aside (a quiz's pass mark)
  function header(o){
    // o: { back, backLabel, close, ctx, title, aside, home }
    if (o.home) return '';
    return '<nav class="crumb" aria-label="Breadcrumb"><div class="col">' +
      '<a class="crumb-back" href="' + esc(o.back || '#/') + '" aria-label="' + esc(o.backLabel || 'Back') + '">' + (o.close ? IC.close : IC.back) + '</a>' +
      '<span class="ttl">' + (o.ctx ? '<span class="ctx">' + esc(o.ctx) + '</span>' : '') + '<span class="t">' + esc(o.title) + '</span></span>' +
      (o.aside ? '<span class="aside">' + esc(o.aside) + '</span>' : '') +
      '</div></nav>';
  }
  const bar = (n, cls) => '<div class="' + (cls || 'progress') + '"><i data-w="' + Math.max(0, Math.min(100, n)) + '"></i></div>';
  const chip = (text, tone) => '<span class="chip' + (tone ? ' ' + tone : '') + '">' + esc(text) + '</span>';

  // o.at: the route a slow view was started for. If the person has moved on since, don't draw over the new page.
  function mount(html, o){
    o = o || {};
    if (o.at && o.at !== location.hash) return false;
    acts = o.acts || {};
    onInput = null;
    if (leaving) { try { leaving(); } catch(e){} leaving = null; }
    if (PEN) { PEN.Ink.detach(); PEN.Pad.close(); }
    document.body.classList.remove('has-fabs');
    document.body.classList.toggle('white', !!o.white);
    // Signed in with the course loaded: the Learning Hub frame (top bar, course content sidebar, page). Sign-in pages stand alone.
    const framed = !!S && !o.bare;
    document.body.classList.toggle('framed', framed);
    if (framed) { frame(); if (document.body.classList.contains('side-open')) setSide(false); $('cpMain').innerHTML = html; drawSide(); drawProgress(); }
    else appEl.innerHTML = html;
    appEl.querySelectorAll('[data-w]').forEach(el => el.style.width = el.dataset.w + '%');
    document.title = (o.title ? o.title + ' · ' : '') + 'Acquisitions Playbook';
    const here = location.hash;
    if (here !== lastRoute && !o.keepFocus) {
      window.scrollTo(0, 0);
      const h = appEl.querySelector('h1') || appEl.querySelector('main');
      if (h && lastRoute) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll:true }); }
    }
    lastRoute = here;
    hydrateImages();
  }
  // ---------- the Learning Hub frame ----------
  // Stages group the modules in the sidebar, as in the Marketing course
  const STAGES = [[1, 'Foundations'], [5, 'On the phones'], [8, 'Winning the deal'], [12, 'Deal types, law and closing'], [17, 'The business'], [20, 'Certification']];
  const TOOLS = [['/land-calculator/', 'Land calculator'], ['/house-calculator/', 'House calculator']];
  const ICK = {
    lesson: svg('<path d="M4 5a2 2 0 012-2h12v16H6a2 2 0 00-2 2z"/><path d="M4 19V5"/>'),
    quiz: svg('<path d="M9 11l2 2 4-4"/><rect x="4" y="4" width="16" height="16" rx="3"/>'),
    assignment: svg('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/>'),
    checkpoint: svg('<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>'),
    tool: svg('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 11h2M12 11h2M8 15h2M12 15h2"/>'),
    search: svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>'),
    done: svg('<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16 9.8"/>'),
    todo: svg('<circle cx="12" cy="12" r="9"/>'),
    user: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.4-6 8-6s6.5 2 8 6"/>')
  };
  let sideOpen = {};
  try { sideOpen = JSON.parse(localStorage.getItem('ap-side') || '{}') || {}; } catch(e){}
  function frame(){
    if ($('cpMain')) return;
    appEl.innerHTML =
      '<header class="cp-top">' +
        '<button class="cp-menu" type="button" id="cpMenu" aria-label="Course content" aria-expanded="false" aria-controls="cpSide">' + IC.menu + '</button>' +
        '<a class="cp-brand" href="#/"><span class="cp-logo" aria-hidden="true">A</span><span class="cp-name">Acquisitions</span></a>' +
        '<div class="cp-find" id="cpFind" role="search">' + ICK.search + '<input type="search" id="cpQ" autocomplete="off" spellcheck="false" placeholder="Search the course" aria-label="Search the course" aria-describedby="cpCount"><div class="cp-results" id="cpRes" hidden></div><span class="vh" id="cpCount" aria-live="polite"></span></div>' +
        '<button class="cp-findbtn" type="button" id="cpFindBtn" aria-label="Search the course" aria-expanded="false" aria-controls="cpFind">' + ICK.search + '</button>' +
        '<div class="cp-prog" id="cpProg" role="progressbar" aria-label="Course progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span class="cp-bar"><i></i></span><b>0%</b></div>' +
        '<button class="cp-acct" type="button" data-act="menu" aria-label="Your account" aria-haspopup="dialog">' + ICK.user + '</button>' +
        '<a class="cp-back" href="/app/learn/">All courses</a>' +
      '</header>' +
      '<div class="cp-body"><aside class="cp-side" id="cpSide" aria-label="Course content"></aside><div class="cp-scrim" id="cpScrim" hidden></div>' +
      '<div class="cp-main" id="cpMain"></div></div>';
    // The shared top bar (portal-shell.js): Apps menu, and the account button shows the person's name. "All courses" moves into the Apps menu.
    if (window.PortalShell) window.PortalShell.start({ db, header:appEl.querySelector('.cp-top'), page:'learn', brand:appEl.querySelector('.cp-brand'),
      me:appEl.querySelector('.cp-acct'), hide:[appEl.querySelector('.cp-back')] });
    $('cpMenu').addEventListener('click', () => setSide(!document.body.classList.contains('side-open')));
    $('cpScrim').addEventListener('click', () => setSide(false, true));
    setSide(false);
    $('cpSide').addEventListener('click', e => {
      const b = e.target.closest('button[data-mod]');
      if (b) {
        const open = b.getAttribute('aria-expanded') !== 'true';
        b.setAttribute('aria-expanded', open); b.parentElement.classList.toggle('open', open);
        sideOpen[b.dataset.mod] = open; try { localStorage.setItem('ap-side', JSON.stringify(sideOpen)); } catch(err){}
        return;
      }
      if (e.target.closest('a')) setSide(false);
    });
    $('cpFindBtn').addEventListener('click', () => { const open = !document.body.classList.contains('find-open'); setFind(open); if (open) $('cpQ').focus(); });
    searchSetup();
    if (S.isOwner) {
      const lab = document.createElement('label'); lab.className = 'cp-view ap-view';
      lab.innerHTML = '<input type="checkbox" id="cpAsLearner" aria-label="View as learner" title="View as learner"' + (asLearner ? ' checked' : '') + '> <span>View as learner</span>';
      appEl.querySelector('.cp-top').insertBefore(lab, $('cpProg'));
      $('cpAsLearner').addEventListener('change', async e => {
        asLearner = e.target.checked;
        try { if (asLearner) sessionStorage.setItem('ap-as-learner', '1'); else sessionStorage.removeItem('ap-as-learner'); } catch(err){}
        Q = null;
        try { await loadState(); } catch(err) { toast(errText(err)); return; }
        route();
      });
    }
  }
  // The phone drawer: off screen and out of the Tab order when closed (inert); the page behind is inert while it's open
  const narrow = () => window.matchMedia('(max-width:860px)').matches;
  function setSide(open, refocus){
    setFind(false);
    document.body.classList.toggle('side-open', open);
    const side = $('cpSide'), main = $('cpMain'), menu = $('cpMenu');
    if (!side) return;
    menu.setAttribute('aria-expanded', open); $('cpScrim').hidden = !open;
    side.inert = narrow() && !open;
    if (main) main.inert = narrow() && open;
    if (open) { const f = side.querySelector('[aria-current="page"]') || side.querySelector('a,button'); if (f) f.focus({ preventScroll:false }); }
    else if (refocus) menu.focus();
  }
  function setFind(open){
    document.body.classList.toggle('find-open', open);
    const b = $('cpFindBtn'); if (b) b.setAttribute('aria-expanded', open);
    if (!open) { const r = $('cpRes'); if (r) r.hidden = true; }
  }
  // Listeners on the whole document are added once, not each time the frame is drawn
  // Skip link: move focus to the page content without touching the hash (the hash is the router)
  const skip = document.querySelector('.skip');
  if (skip) skip.addEventListener('click', e => { e.preventDefault(); const m = document.getElementById('main'); if (m) { m.setAttribute('tabindex', '-1'); m.focus(); } });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (document.body.classList.contains('side-open')) setSide(false, true);
  });
  document.addEventListener('click', e => { if (!e.target.closest('.cp-find')) { const r = $('cpRes'); if (r) r.hidden = true; } });
  window.addEventListener('resize', () => { if ($('cpSide') && !document.body.classList.contains('side-open')) { $('cpSide').inert = narrow(); if ($('cpMain')) $('cpMain').inert = false; } });
  // Which sidebar row is this page? Lessons, quizzes, results, drills and checkpoints all map back to one row.
  function hereKey(){
    const p = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
    if (p[0] !== 'm' || !p[2]) return p[0] === 'm' ? 'mod:' + p[1] : '';
    if (p[2] === 'r') return resultCache && resultCache.attempt === p[3] ? p[1] + '/q/' + resultCache.itemId : '';
    if (p[2] === 'q') { const mod = MOD(p[1]), e = mod && find(mod, p[3]); return p[1] + '/' + (e && e.it.type === 'checkpoint' ? 'c' : 'q') + '/' + p[3]; }
    return p[1] + '/' + p[2] + '/' + p[3];
  }
  function drawSide(){
    const side = $('cpSide'); if (!side || !S) return;
    const here = hereKey(), cur = currentModule();
    const top = side.scrollTop;
    let h = '<h2>Course content</h2>';
    if (S.isAdmin) h += '<a class="cp-tool" href="#/admin"' + (location.hash.startsWith('#/admin') ? ' aria-current="page"' : '') + '>' + IC.users + '<span>Admin: learners and reviews</span></a>';
    h += '<div class="cp-stage">Tools</div>' + (window.CourseExtras ? '<a class="cp-tool" href="#/drill"' + (location.hash === '#/drill' ? ' aria-current="page"' : '') + '>' + ICK.quiz + '<span>Daily drill</span></a>' : '') + TOOLS.map(t => '<a class="cp-tool" href="' + t[0] + '">' + ICK.tool + '<span>' + esc(t[1]) + '</span></a>').join('');
    const last = Math.max(S.totalModules, S.modules.length ? S.modules[S.modules.length - 1].number : 0);
    for (let n = 1; n <= last; n++) {
      const st = STAGES.find(s => s[0] === n);
      if (st) h += '<div class="cp-stage">' + esc(st[1]) + '</div>';
      const m = S.modules.find(x => x.number === n);
      if (!m || !m.open) {
        h += '<div class="cp-mod locked"><a class="cp-modbtn" href="#/locked/' + n + '"><span class="n">' + n + '</span><span><b>' + esc(m ? m.title : 'Module ' + n) + '</b><small>' + (m ? 'Locked' : 'Coming soon') + '</small></span>' + IC.lock + '</a></div>';
        continue;
      }
      const us = units(m), p = { done:us.filter(u => u.done).length, total:us.length };
      const isHere = here === 'mod:' + m.id || here.startsWith(m.id + '/');
      const open = sideOpen[m.id] != null ? sideOpen[m.id] : (isHere || (cur && cur.id === m.id));
      h += '<div class="cp-mod' + (open ? ' open' : '') + (cur && cur.id === m.id ? ' on' : '') + '">' +
        '<button class="cp-modbtn" type="button" data-mod="' + esc(m.id) + '" aria-expanded="' + open + '" aria-controls="side-' + esc(m.id) + '"><span class="n">' + n + '</span><span><b>' + esc(m.title) + '</b><small>' + (moduleDone(m) ? 'Done · ' : '') + p.done + ' of ' + p.total + ' done</small></span>' + IC.chev + '</button>' +
        '<div class="cp-items" id="side-' + esc(m.id) + '"><a class="cp-item ov" href="#/m/' + esc(m.id) + '"' + (here === 'mod:' + m.id ? ' aria-current="page"' : '') + '><span class="st">' + ICK.lesson + '</span><span>Module overview</span></a>' +
        us.map(u => {
          const k = m.id + '/' + (u.kind === 'quiz' ? 'q' : u.kind === 'lesson' ? 'l' : u.kind === 'assignment' ? 'a' : 'c') + '/' + u.e.it.id;
          const lbl = u.kind === 'lesson' ? (u.e.it.shortTitle || heading(u.e.it)) : u.kind === 'quiz' ? 'Quiz ' + idLabel(u.e).replace(/^[\d.]+ (?=Session)/, '') : u.label;
          return '<a class="cp-item k-' + u.kind + (u.locked ? ' locked' : '') + '" href="' + esc(u.href) + '"' + (here === k ? ' aria-current="page"' : '') + '>' +
            '<span class="st' + (u.done ? ' done' : u.locked ? ' lock' : '') + '">' + (u.done ? ICK.done : u.locked ? IC.lock : ICK[u.kind]) + '</span>' +
            '<span><span class="vh">' + (u.done ? 'Done: ' : u.locked ? 'Locked: ' : '') + '</span>' + esc(lbl) + '</span></a>';
        }).join('') + '</div></div>';
    }
    side.innerHTML = h;
    side.scrollTop = top;
    const cur2 = side.querySelector('[aria-current="page"]');
    if (cur2 && !top) cur2.scrollIntoView({ block:'nearest' });
  }
  function drawProgress(){
    const el = $('cpProg'); if (!el || !S) return;
    let d = 0, t = 0;
    S.modules.forEach(m => { if (m.open) { const us = units(m); d += us.filter(u => u.done).length; t += us.length; } });
    // Modules not open yet still count toward the whole course: estimate them at the size of the ones you can see
    const per = S.modules.filter(m => m.open).length ? t / S.modules.filter(m => m.open).length : 24;
    const all = t + Math.max(0, S.totalModules - S.modules.filter(m => m.open).length) * per;
    const v = all ? Math.floor(d * 100 / all) : 0;
    el.querySelector('i').style.width = v + '%'; el.querySelector('b').textContent = v + '%';
    el.setAttribute('aria-valuenow', v); el.setAttribute('title', 'Course progress: ' + v + '%');
  }
  // Plan A4 (free lesson helper): paragraphs of the lessons this person can open, ranked by the words in a question (/course-find.js)
  let findIdx = null, findKey = '';
  function askFind(q, n){
    if (!window.CourseFind) return [];
    const open = S.modules.filter(m => m.open), key = open.map(m => m.id).join(',');
    if (!findIdx || key !== findKey) {
      const ps = [];
      open.forEach(m => entries(m).forEach(e => {
        if (e.it.type !== 'lesson') return;
        const href = '#/m/' + m.id + '/l/' + e.it.id, nm = e.it.shortTitle || heading(e.it), title = nm.indexOf(String(e.it.id)) === 0 ? 'Lesson ' + nm : 'Lesson ' + e.it.id + ' · ' + nm;
        let sub = '';
        String(e.it.bodyMarkdown || '').split(/\n\s*\n/).forEach(block => {
          const h = /^\s*#{1,6}\s+(.+)/.exec(block);
          if (h && block.trim().split('\n').length === 1) { sub = h[1].replace(/[*_]/g, '').trim(); return; }
          const text = (window.CourseIX ? CourseIX.plain(block) : block).replace(/[*_|#\\]|-{2,}/g, ' ').replace(/\s+/g, ' ').trim();
          ps.push({ text, title, head:sub, where:'Module ' + m.number + (sub ? ' · ' + sub : ''), href });
        });
      }));
      findIdx = CourseFind.build(ps); findKey = key;
    }
    return CourseFind.search(findIdx, q, n || 3);
  }
  // Search: lesson titles and text in the modules you can open
  function searchSetup(){
    const q = $('cpQ'), res = $('cpRes');
    const index = () => {
      const out = [];
      S.modules.filter(m => m.open).forEach(m => entries(m).forEach(e => {
        if (e.it.type !== 'lesson') return;
        out.push({ mod:m, e, title:(e.it.shortTitle || heading(e.it)), text:(window.CourseIX ? CourseIX.plain(e.it.bodyMarkdown || '') : (e.it.bodyMarkdown || '')).replace(/[*_|#\\]|-{2,}/g, ' ').replace(/\s+/g, ' '), href:'#/m/' + m.id + '/l/' + e.it.id });
      }));
      return out;
    };
    let idx = null;
    q.addEventListener('focus', () => { idx = index(); });
    q.addEventListener('input', () => {
      const v = q.value.trim().toLowerCase();
      if (v.length < 2) { res.hidden = true; $('cpCount').textContent = ''; return; }
      idx = idx || index();
      const hits = idx.map(x => {
        const t = x.title.toLowerCase().indexOf(v), b = x.text.toLowerCase().indexOf(v);
        return t < 0 && b < 0 ? null : Object.assign({ rank:t >= 0 ? 0 : 1, at:b }, x);
      }).filter(Boolean).sort((a, b) => a.rank - b.rank).slice(0, 8);
      res.innerHTML = hits.length ? hits.map(x => {
        const snip = x.at >= 0 ? x.text.slice(Math.max(0, x.at - 40), x.at + 80) : '';
        return '<a class="cp-hit" href="' + esc(x.href) + '"><b>' + esc(x.title) + '</b><small>Module ' + x.mod.number + (snip ? ' · …' + esc(snip) + '…' : '') + '</small></a>';
      }).join('') : '<p class="cp-none">No lessons match “' + esc(q.value.trim()) + '”.</p>';
      res.hidden = false;
      $('cpCount').textContent = hits.length ? plural(hits.length, 'lesson') + ' found' : 'No lessons found';
    });
    const done = () => { q.value = ''; q.blur(); setFind(false); $('cpCount').textContent = ''; };
    res.addEventListener('click', e => { if (e.target.closest('a')) done(); });
    q.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.stopPropagation(); done(); }
      if (e.key === 'Enter') { const a = res.querySelector('a'); if (a) { location.hash = a.getAttribute('href'); done(); } }
    });
  }

  appEl.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b || !appEl.contains(b)) return;
    const f = acts[b.dataset.act] || GLOBAL_ACTS[b.dataset.act];
    if (f) { e.preventDefault(); f(b, e); }
  });
  appEl.addEventListener('input', e => { if (onInput) onInput(e); });
  const GLOBAL_ACTS = { menu: () => openMenu() };

  function msgView(text, o){
    mount((o && o.header ? o.header : '') + '<main id="main" class="col"><div class="center-msg"><p>' + esc(text) + '</p>' +
      (o && o.retry ? '<button class="btn dark" type="button" data-act="retry">Try again</button>' : '') +
      (o && o.link ? '<a class="btn line" href="' + esc(o.link[0]) + '">' + esc(o.link[1]) + '</a>' : '') + '</div></main>',
      { at:o && o.at, acts:{ retry: () => start() } });
  }

  // ==================================================================
  // Course home
  // ==================================================================
  function homeView(){
    const cur = currentModule();
    const total = S.totalModules;
    let top = '';
    if (cur) {
      const p = progressOf(cur), nx = nextUnit(cur);
      const go = nx ? '<a class="btn dark go" href="' + esc(nx.href) + '"><span>' + (p.done ? 'Continue: ' : 'Start: ') + esc(nx.label) + '</span>' + IC.next + '</a>'
                    : '<a class="btn dark go" href="#/m/' + esc(cur.id) + '"><span>Review Module ' + cur.number + '</span>' + IC.next + '</a>';
      top = '<section class="card prog-card" aria-labelledby="progLbl">' +
          '<div class="between"><span class="label" id="progLbl">Your progress</span><span class="small muted">Module ' + cur.number + ' of ' + total + '</span></div>' +
          '<div class="row" data-s="baseline"><span class="big-pct">' + pct(p.done, p.total) + '%</span><span class="small" data-s="ofmod">of Module ' + cur.number + ' done · ' + p.done + ' of ' + p.total + ' items</span></div>' +
          '<div role="progressbar" aria-label="Module ' + cur.number + ' progress" aria-valuemin="0" aria-valuemax="' + p.total + '" aria-valuenow="' + p.done + '">' + bar(pct(p.done, p.total)) + '</div>' +
          go +
        '</section>';
    } else {
      top = '<section class="card"><p class="lead">No modules have been added yet.</p></section>';
    }
    // Modules: the open ones, then the next two locked, then "+ N more"
    const rows = [];
    let lockedShown = 0, hidden = 0, firstLocked = true;
    for (let n = 1; n <= Math.max(total, S.modules.length ? S.modules[S.modules.length - 1].number : 0); n++) {
      const m = S.modules.find(x => x.number === n);
      if (m && m.open) {
        const p = progressOf(m), lc = lessonsOf(m).length, qz = units(m).filter(u => u.kind === 'quiz' || u.kind === 'checkpoint').length, as = units(m).filter(u => u.kind === 'assignment').length;
        const st = moduleDone(m) ? ['Done', 'ok'] : p.done ? ['In progress', 'warm'] : ['Not started', 'neutral'];
        rows.push('<li><a class="mod' + (cur && cur.id === m.id ? ' cur' : '') + '" href="#/m/' + esc(m.id) + '">' + thumbOf(m, null, 'thumb') +
          '<span class="txt"><span class="n">Module ' + n + ': ' + esc(m.title) + '</span><span class="m">' + [plural(lc, 'lesson'), plural(qz, 'quiz', 'quizzes'), plural(as, 'assignment')].join(' · ') + '</span>' +
          '<span class="s ' + st[1] + '">' + st[0] + '</span></span></a></li>');
        continue;
      }
      const why = firstLocked ? 'Unlocks after the Module ' + (n - 1) + ' checkpoint' : 'Locked';
      firstLocked = false;
      const row = '<li' + (lockedShown >= 2 ? ' class="more-row" hidden' : '') + '><a class="mod locked" href="#/locked/' + n + '"><span class="lock-tile" aria-hidden="true">' + IC.lock + '</span>' +
        '<span class="txt"><span class="n">Module ' + n + (m ? ': ' + esc(m.title) : '') + '</span><span class="m">' + why + '</span></span></a></li>';
      if (lockedShown >= 2) hidden++;
      lockedShown++;
      rows.push(row);
    }
    const hero = '<section class="course-hero" aria-labelledby="heroT"><i></i><span class="k">Course</span>' +
      '<h1 id="heroT">' + esc(S.title) + '</h1><p>' + total + ' modules · from the first call to a signed contract</p></section>';
    mount(header({ home:true, title:S.title }) +
      '<main id="main" class="col"><div class="page">' + hero + top + '<div id="drillCard"></div>' +
        '<section class="stack" aria-labelledby="modsH"><h2 class="sect" id="modsH">Modules</h2><ul class="mod-list">' + rows.join('') + '</ul>' +
        (hidden ? '<button class="link-btn more" type="button" data-act="more" aria-expanded="false">+ ' + plural(hidden, 'more module') + '</button>' : '') + '</section>' +
        installCard() +
      '</div></main>',
      { title:'Home', acts:{
        more: b => { appEl.querySelectorAll('.more-row').forEach(r => r.hidden = false); b.remove(); },
        install: () => promptInstall(), installNo: () => { try { localStorage.setItem('ap-install-no', '1'); } catch(e){} homeView(); }
      } });
    if (window.CourseExtras) window.CourseExtras.card($('drillCard'));   // Round 77: today's drill and the fast track note
  }

  // ==================================================================
  // Module page
  // ==================================================================
  function moduleView(mod){
    const p = progressOf(mod), nx = nextUnit(mod), curHref = nx && nx.href;
    const lc = lessonsOf(mod).length;
    const row = (cls, href, media, title, meta, status, isCur) =>
      '<li><a class="' + cls + (isCur ? ' cur' : '') + '" href="' + esc(href) + '"' + (isCur ? ' aria-current="step"' : '') + '>' + media +
      '<span class="txt"><span class="n">' + esc(title) + '</span><span class="m">' + esc(meta) + '</span></span>' + status + '</a></li>';
    const quizTile = '<span class="quiz-tile" aria-hidden="true">' + IC.quiz + '</span>';
    const lessonStatus = (it, isCur) => isDone(mod, it) ? chip('Done', 'ok') : isCur ? chip('In progress', 'warm') : chip('Not started');
    const quizStatus = it => { const q = qState(mod, it); return quizPassed(mod, it) ? chip('Passed', 'ok') : (q.open || q.latest) ? chip('In progress', 'warm') : chip('Not started'); };
    const quizMeta = it => { const q = qState(mod, it); return plural(qCount(it), 'question') + (q.latest ? ' · scored ' + q.latest.score + '%' + (q.best > q.latest.score ? ' · best ' + q.best + '%' : '') : q.open ? ' · ' + q.open.answered + ' answered' : ''); };
    // A lesson's quiz gets its own row once the lesson is started; before that it's folded into the lesson's line
    const showQuizRow = it => isDone(mod, it) || curHref === '#/m/' + mod.id + '/l/' + it.id || !!(qState(mod, it).latest || qState(mod, it).open) || (nx && nx.e.it.id === it.id);
    const lessonLines = (e, cls) => {
      const it = e.it, lessonHref = '#/m/' + mod.id + '/l/' + it.id, isCur = curHref === lessonHref, sep = showQuizRow(it);
      const title = it.shortTitle || (cls === 'srow' ? inGroupLabel(e) + ': ' + heading(it) : it.title);
      const meta = sep || !it.quiz ? 'Lesson' : 'Lesson + ' + qCount(it) + '-question quiz';
      let h = row(cls, lessonHref, thumbOf(mod, it, 'thumb'), title, meta, lessonStatus(it, isCur), isCur);
      if (it.quiz && sep) {
        const qh = quizHref(mod, it);
        h += row(cls, qh, quizTile, cls === 'srow' ? 'Quiz: ' + inGroupLabel(e) : quizLabel(e), quizMeta(it), quizStatus(it), curHref === qh);
      }
      return h;
    };
    const parts = [];
    (mod.items || []).forEach(it => {
      if (it.type === 'lesson') parts.push(lessonLines({ it, group:null }, 'item'));
      else if (it.type === 'group') {
        const kids = (it.items || []).filter(c => c.type === 'lesson');
        const hasCur = !!nx && nx.e.group && nx.e.group.id === it.id;
        const open = groupOpen(mod, it, hasCur);
        const qs = kids.reduce((a, c) => a + qCount(c), 0);
        parts.push('<li class="group' + (hasCur ? ' cur' : '') + '"><button class="group-btn" type="button" data-act="group" data-id="' + esc(it.id) + '" aria-expanded="' + open + '" aria-controls="g-' + esc(it.id) + '">' +
          thumbOf(mod, it, 'thumb') + '<span class="txt"><span class="n">' + esc(it.title) + '</span><span class="m">' +
          [plural(kids.length, 'session'), plural(kids.filter(c => c.quiz).length, 'quiz', 'quizzes'), plural(qs, 'question')].join(' · ') + '</span></span>' +
          '<span class="chev">' + IC.chev + '</span></button>' +
          '<ul class="sub-items" id="g-' + esc(it.id) + '"' + (open ? '' : ' hidden') + '>' + kids.map(c => lessonLines({ it:c, group:it }, 'srow')).join('') + '</ul></li>');
      } else if (it.type === 'assignment') {
        const s = sub(mod, it), href = '#/m/' + mod.id + '/a/' + it.id;
        const st = !s ? chip('Not started') : s.status === 'approved' ? chip('Approved', 'ok') : s.status === 'submitted' ? chip('Submitted', 'ok') : s.status === 'needs_changes' ? chip('Needs changes', 'warm') : chip('In progress', 'warm');
        parts.push(row('item', href, thumbOf(mod, it, 'thumb'), it.title, 'Assignment · ' + plural((it.tasks || []).length || 12, 'task'), st, curHref === href));
      } else if (it.type === 'checkpoint') {
        const href = '#/m/' + mod.id + '/c/' + it.id, locked = !mod.checkpointOpen;
        const q = qState(mod, it);
        const st = locked ? chip('Locked') : quizPassed(mod, it) ? chip('Passed', 'ok') : (q.open || q.latest) ? chip('In progress', 'warm') : chip('Not started');
        parts.push(row('item' + (locked ? ' locked' : ''), href, thumbOf(mod, it, 'thumb'), it.title,
          'Quiz · ' + plural(qCount(it), 'question') + ' · ' + passText(it).toLowerCase() + (q.latest ? ' · scored ' + q.latest.score + '%' : ''), st, curHref === href));
      }
    });
    mount(header({ back:'#/', backLabel:'Back to course home', title:'Module ' + mod.number }) +
      '<main id="main" class="col"><div class="page tight">' +
        '<div class="stack" data-s="g8">' +
          '<span class="label o">Skill focus · ' + esc(mod.skillFocus || '') + '</span>' +
          '<h1 class="display">' + esc(mod.title) + '</h1>' +
          '<p class="lead">' + esc(mod.shortDescription || mod.description || '') + '</p>' +
          '<div class="row" role="progressbar" aria-label="Module progress" aria-valuemin="0" aria-valuemax="' + p.total + '" aria-valuenow="' + p.done + '">' + bar(pct(p.done, p.total)) + '<span class="small muted">' + p.done + ' of ' + p.total + '</span></div>' +
          (S.isAdmin && !mod.openForLearners ? '<p class="note">Admin view: this module is still locked for you as a learner.</p>' : '') +
          (S.isAdmin ? '<div id="narrModBox"></div>' : '') +
        '</div>' +
        '<ul class="items" aria-label="Lessons and quizzes, in order">' + parts.join('') + '</ul>' +
      '</div></main>',
      { title:'Module ' + mod.number, acts:{
        group: b => {
          const open = b.getAttribute('aria-expanded') !== 'true';
          b.setAttribute('aria-expanded', open); $('g-' + b.dataset.id).hidden = !open;
          try { localStorage.setItem('ap-group:' + mod.id + ':' + b.dataset.id, open ? '1' : '0'); } catch(e){}
        }
      } });
    if (S.isAdmin && window.CourseNarrate) CourseNarrate.module(db, mod, lessonsOf(mod).map(e => e.it), $('narrModBox'));
  }
  function groupOpen(mod, g, hasCur){
    try { const v = localStorage.getItem('ap-group:' + mod.id + ':' + g.id); if (v) return v === '1'; } catch(e){}
    return true; // open by default, as in the approved design
  }

  // ==================================================================
  // Lesson
  // ==================================================================
  function titleBlock(mod, e, n, total){
    const it = e.it, q = it.quiz ? qCount(it) : 0, mins = it.minutes || Math.max(3, Math.round(String(it.bodyMarkdown || '').split(/\s+/).length / 200));
    const cell = (k, v) => '<div><span class="k">' + k + '</span><span class="v">' + esc(v) + '</span></div>';
    return '<div class="titleblock">' + cell('Module', mod.number + ' · ' + mod.title) + cell('Lesson', n + ' of ' + total) +
      cell('Reading', 'About ' + mins + ' min') + cell('Quiz', q ? plural(q, 'question') : 'None') + '</div>';
  }
  function inkTools(mod, it){
    const text = $('lessonText');
    if (!PEN || !text) return;
    const box = document.createElement('div'); box.className = 'fabs';
    box.innerHTML = '<button class="fab ink' + (PEN.Ink.has(mod, it) ? ' has' : '') + '" id="inkBtn" type="button" aria-label="Pen">' + PEN.icons.marker + '<span class="lbl">Pen</span><span class="dot"></span></button>' +
      '<button class="fab' + (PEN.Pad.hasInk(mod, it) ? ' has' : '') + '" id="fab" type="button" aria-label="Scratch pad">' + PEN.icons.pad + '<span class="lbl">Scratch pad</span><span class="dot"></span></button>';
    $('cpMain').appendChild(box);
    document.body.classList.add('has-fabs');
    PEN.Ink.attach(mod, it, text);
    $('inkBtn').onclick = () => PEN.Ink.toggle();
    $('fab').onclick = () => { PEN.Ink.stop(); PEN.Pad.open(mod, it, heading(it)); };
  }
  function lessonView(mod, e){
    const it = e.it, ls = lessonsOf(mod), n = ls.findIndex(x => x.it.id === it.id) + 1;
    const done = isDone(mod, it);
    const files = (it.sourceImages || []).map(f => {
      const num = parseInt((f.match(/(\d+)\.\w+$/) || [])[1], 10);
      return '<button class="file" type="button" data-act="view" data-file="' + esc(f) + '" data-name="Guide page ' + (num || '') + '">' + IC.image + 'Guide page ' + (num || esc(f)) + (it.source ? ' · ' + esc(it.source) : '') + '</button>';
    });
    mount(header({ back:'#/m/' + mod.id, backLabel:'Back to Module ' + mod.number, ctx:'Module ' + mod.number + (e.group ? ' · ' + e.group.title : ''), title:e.group ? inGroupLabel(e) : 'Lesson ' + it.id }) +
      '<main id="main" class="col">' + thumbOf(mod, it, 'banner', it.title) +
      '<article class="lesson page has-bar">' +
        '<div class="between"><span class="label o">Lesson ' + n + ' of ' + ls.length + (it.subtitle ? ' · ' + esc(it.subtitle) : '') + '</span>' +
          '<button class="link-btn print-btn" type="button" data-act="print">Print</button></div>' +
        '<h1>' + esc(heading(it)) + '</h1>' +
        titleBlock(mod, e, n, ls.length) +
        '<div id="videoBox"></div>' +
        (S.isAdmin ? '<div id="narrBox"></div>' : '') +
        '<div class="prose" id="lessonText">' + (window.CourseIX ? CourseIX.render(it.bodyMarkdown, MD.render) : MD.render(it.bodyMarkdown)) + closing(mod, n, ls.length, it) + '</div>' +
        '<div id="stateBox"></div>' +
        '<p class="endmark" aria-hidden="true">End of lesson</p>' +
        '<div id="renewBox"></div>' +
        '<div id="practiceBox"></div>' +
        '<div id="qaBox"></div>' +
        '<div id="extrasBox"></div>' +
        (files.length ? '<section class="stack" aria-labelledby="filesH"><h2 class="sub" id="filesH" data-s="fs16">Files</h2><p class="note">Original guide page. Where it differs from the lesson, the lesson is correct.</p><div class="files">' + files.join('') + '</div></section>' : '') +
      '</article></main>' +
      '<div class="bar-foot lesson-foot" role="region" aria-label="Lesson actions"><div class="col">' +
        '<button class="btn ' + (done ? 'done' : 'line') + '" type="button" data-act="done" aria-pressed="' + done + '">' + (done ? 'Completed ✓' : 'Mark complete') + '</button>' +
        (it.quiz ? '<a class="btn dark wide" href="' + esc(quizHref(mod, it).includes('/r/') ? '#/m/' + mod.id + '/q/' + it.id + '/new' : quizHref(mod, it)) + '">' + (qState(mod, it).latest && !qState(mod, it).open ? 'Retake the quiz' : qState(mod, it).open ? 'Continue the quiz' : 'Take the quiz') + '</a>' : '') +
      '</div></div>',
      { white:true, title:heading(it), acts:{
        done: async b => {
          const now = b.getAttribute('aria-pressed') !== 'true';
          b.setAttribute('aria-busy', 'true');
          try { await rpc('course_mark_done', { p_module:mod.id, p_item:it.id, p_done:now }); await refresh(); }
          catch(err){ b.removeAttribute('aria-busy'); toast(errText(err)); return; }
          b.removeAttribute('aria-busy');
          b.className = 'btn ' + (now ? 'done' : 'line'); b.setAttribute('aria-pressed', now); b.textContent = now ? 'Completed ✓' : 'Mark complete';
          announce(now ? 'Marked complete' : 'Marked not complete');
        },
        view: b => openViewer(contentPath(mod, b.dataset.file), b.dataset.name),
        print: () => window.print()
      } });
    // Round 32 (I17): "Why it matters" and example boxes fold away; open on the first visit, then each box keeps the learner's choice.
    // Saved with the pen marks (learn_progress, course 'acq-ink'), so it follows the learner to other devices.
    if (window.LessonFold) { const fk = 'fold:' + mod.id + ':' + it.id;
      LessonFold.apply($('lessonText'), { lang:'en', get:() => inkStore.get(fk), set:v => inkStore.set(fk, v ? JSON.stringify(v) : null) }); }
    if (window.CourseIX) CourseIX.mount($('lessonText'));   // flip cards, steppers, hotspots and the rest (/course-ix.js)
    inkTools(mod, it);
    if (window.CoursePractice && user) CoursePractice.mount($('practiceBox'), { db, user, mod, it, title:it.shortTitle || heading(it), toast }).then(f => { leaving = f; }).catch(() => {});
    if (mod.number === S.totalModules && /staying certified/i.test(it.title || '')) renewCard(it);
    lessonVideo(mod, it);
    lessonDiagrams(mod, it);
    lessonExtras(mod, it);
    if (window.AmrMediaFill) window.AmrMediaFill(db, $('lessonText'));   // pictures added in the course builder (R2)
    stateSheets(mod, it);
    // Round 29: questions under the lesson (E1), and this lesson saved as the learner's place in the course (I16)
    if (window.LessonQA && user) LessonQA.mount($('qaBox'), { db, course:'acq', module:mod.id, item:it.id, title:'Lesson ' + it.id + ' · ' + heading(it), sub:'Module ' + mod.number, link:'/course/#/m/' + mod.id + '/l/' + it.id, owner:!!S.isAdmin, lang:'en', find:askFind });
    if (S.isAdmin && window.CourseNarrate) CourseNarrate.lesson(db, mod, it, $('narrBox'));
  }

  // ---------- Round 54 (E11): the owner's voice reply on a drill, played with a 10-minute signed link ----------
  async function loadFeedback(mod, it){
    try {
      const path = await rpc('course_feedback_audio', { p_module:mod.id, p_item:it.id });
      if (!path || !$('fbBox')) return;
      const r = await db.storage.from('course').createSignedUrl(path, 600);
      if (r.error || !r.data || !$('fbBox')) return;
      $('fbBox').innerHTML = '<section class="task" aria-labelledby="fbH"><span class="label">From Amr</span><h2 class="sub" id="fbH">Voice reply on your drill</h2>' +
        '<p class="note">Listen first, then make the changes in your written answers.</p><audio controls preload="none" src="' + esc(r.data.signedUrl) + '"></audio></section>';
    } catch(err){ /* no voice reply yet */ }
  }

  // ---------- Round 54 (E13 worksheets, E20 call examples) on each lesson ----------
  // Worksheets sit in the course bucket (content/worksheets/...). Call examples are consented real calls from the hub,
  // linked to this lesson by course_lesson_clips and played with a 10-minute signed link.
  async function lessonExtras(mod, it){
    const box = $('extrasBox'); if (!box) return;
    const admin = !!S.isAdmin;
    const fmt = s => { s = Math.floor(Number(s) || 0); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
    const safe = n => String(n || 'file').replace(/[^A-Za-z0-9._-]+/g, '_').slice(-80);
    async function draw(){
      const [wsRes, clips] = await Promise.all([
        db.from('course_worksheets').select('id,title,file_path,file_name').eq('module_id', mod.id).eq('item_id', it.id).order('sort').order('created_at'),
        rpc('course_lesson_clip_list', { p_module:mod.id, p_item:it.id }).catch(() => [])
      ]);
      const ws = (wsRes && wsRes.data) || [];
      const list = clips || [];
      const wsHtml = ws.map(w => '<li class="ws-row"><button class="link-btn" type="button" data-ws="' + esc(w.file_path) + '" data-name="' + esc(w.file_name || w.title) + '">' + esc(w.title) + '</button>' +
        (admin ? ' <button class="link-btn" type="button" data-wsdel="' + esc(w.id) + '" data-path="' + esc(w.file_path) + '">Remove</button>' : '') + '</li>').join('');
      const clipRows = await Promise.all(list.map(async c => {
        let src = '';
        try { const r = await db.storage.from('hub-uploads').createSignedUrl(c.path, 600); src = (r.data && r.data.signedUrl) || ''; } catch(err){}
        return '<li class="clip"><p class="small">' + esc(c.title || 'Call example') + (c.duration ? ' · ' + fmt(c.duration) : '') + '</p>' +
          (src ? '<audio controls preload="none" src="' + esc(src) + '"></audio>' : '<p class="note">This recording could not be loaded.</p>') +
          (admin ? ' <button class="link-btn" type="button" data-clipdel="' + esc(c.id) + '">Remove from this lesson</button>' : '') + '</li>';
      }));
      let adminHtml = '';
      if (admin) {
        const pick = await db.from('hub_uploads').select('id,title,duration_s').eq('course', 'calls').eq('real_call', true).eq('consent', true).order('created_at', { ascending:false }).limit(200);
        const opts = ((pick && pick.data) || []).map(u => '<option value="' + esc(u.id) + '">' + esc(u.title || 'Untitled call') + (u.duration_s ? ' (' + fmt(u.duration_s) + ')' : '') + '</option>').join('');
        adminHtml = '<div class="stack admin-extras"><span class="label">Owner only</span>' +
          '<label class="field-lbl" for="wsTitle">New worksheet title</label><input id="wsTitle" type="text" maxlength="200">' +
          '<label class="field-lbl" for="wsFile">Worksheet file (PDF, Word, Excel or image, up to 10 MB)</label><input id="wsFile" type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,image/*">' +
          '<div class="row"><button class="btn line" type="button" id="wsUp">Upload worksheet</button></div><p class="err" id="wsErr" role="alert"></p>' +
          '<label class="field-lbl" for="clipPick">Add a consented call example</label>' +
          '<div class="row"><select id="clipPick"><option value="">Choose a call</option>' + opts + '</select><button class="btn line" type="button" id="clipAdd">Add to lesson</button></div>' +
          '<p class="err" id="clipErr" role="alert"></p></div>';
      }
      box.innerHTML = (ws.length || list.length || admin ?
        (ws.length || admin ? '<section class="stack" aria-labelledby="wsH"><h2 class="sub" id="wsH">Worksheets</h2>' +
          (wsHtml ? '<ul class="plain">' + wsHtml + '</ul>' : '<p class="note">No worksheets for this lesson yet.</p>') + adminHtml + '</section>' : '') +
        (list.length || admin ? '<section class="stack" aria-labelledby="clH"><h2 class="sub" id="clH">Call examples</h2>' +
          '<p class="note">Real calls with the owner\'s consent. Listen, then compare with the lesson.</p>' +
          (clipRows.length ? '<ul class="plain">' + clipRows.join('') + '</ul>' : '<p class="note">No call examples for this lesson yet.</p>') + '</section>' : '') : '');
      box.dataset.ready = '1';
      box.querySelectorAll('#clipPick, #wsFile').forEach(el => el.style.setProperty('min-height', '44px', 'important'));
    }
    box.addEventListener('click', async ev => {
      const t = ev.target.closest('button'); if (!t) return;
      try {
        if (t.dataset.ws) {
          const r = await db.storage.from('course').createSignedUrl(t.dataset.ws, 600);
          if (r.error || !r.data) { toast('Could not open that worksheet'); return; }
          window.open(r.data.signedUrl, '_blank', 'noopener');
        } else if (t.dataset.wsdel && confirm('Remove this worksheet from the lesson?')) {
          await db.from('course_worksheets').delete().eq('id', t.dataset.wsdel);
          await db.storage.from('course').remove([t.dataset.path]).catch(() => {});
          toast('Worksheet removed'); draw();
        } else if (t.id === 'wsUp') {
          const title = ($('wsTitle').value || '').trim(), f = $('wsFile').files[0];
          if (!title) { $('wsErr').textContent = 'Give the worksheet a title.'; return; }
          if (!f) { $('wsErr').textContent = 'Choose a file.'; return; }
          if (f.size > 10 * 1024 * 1024) { $('wsErr').textContent = 'Keep worksheets under 10 MB.'; return; }
          t.setAttribute('aria-busy', 'true');
          const path = 'content/worksheets/' + mod.id + '/' + it.id + '/' + Date.now() + '-' + safe(f.name);
          const up = await db.storage.from('course').upload(path, f, { contentType: f.type || 'application/octet-stream' });
          if (up.error) { t.removeAttribute('aria-busy'); $('wsErr').textContent = 'Upload failed. ' + (up.error.message || ''); return; }
          const ins = await db.from('course_worksheets').insert({ module_id:mod.id, item_id:it.id, title, file_path:path, file_name:f.name });
          if (ins.error) { await db.storage.from('course').remove([path]).catch(() => {}); t.removeAttribute('aria-busy'); $('wsErr').textContent = 'Could not save the worksheet.'; return; }
          toast('Worksheet added'); draw();
        } else if (t.id === 'clipAdd') {
          const id = $('clipPick').value;
          if (!id) { $('clipErr').textContent = 'Choose a call first.'; return; }
          const ins = await db.from('course_lesson_clips').insert({ module_id:mod.id, item_id:it.id, upload_id:id });
          if (ins.error) { $('clipErr').textContent = 'Could not add that call.'; return; }
          toast('Call example added'); draw();
        } else if (t.dataset.clipdel) {
          await db.from('course_lesson_clips').delete().eq('module_id', mod.id).eq('item_id', it.id).eq('upload_id', t.dataset.clipdel);
          toast('Call example removed'); draw();
        }
      } catch(err){ toast(errText(err)); }
    });
    try { await draw(); } catch(err){ box.innerHTML = ''; }
  }

  // ---------- Lesson diagrams (Nov 2026) ----------
  // Pictures of what a lesson already says, kept in course_diagrams so the lesson text never changes.
  // Each one goes right after the paragraph whose text starts with spec.after (or at the top of the lesson).
  async function lessonDiagrams(mod, it){
    let rows = [];
    try { const r = await db.from('course_diagrams').select('position,spec').eq('module_id', mod.id).eq('item_id', it.id).order('position'); rows = r.data || []; } catch(e){ return; }
    const text = $('lessonText'); if (!rows.length || !text || !document.contains(text)) return;
    rows.forEach(({ spec:d }) => {
      if (!d || !d.kind) return;
      const fig = document.createElement('figure');
      fig.className = 'dg dg-' + d.kind;
      fig.innerHTML = drawDiagram(d) + (d.title ? '<figcaption>' + esc(d.title) + '</figcaption>' : '');
      // a heading that became an interactive block's title (course-ix.js) still anchors its diagram
      const at = d.after && [...text.children].find(el => el.textContent.trim().startsWith(d.after) || ((el.querySelector && el.querySelector(':scope > .ix-h > b')) || {}).textContent === d.after);
      if (at) at.after(fig); else text.prepend(fig);
    });
  }
  function drawDiagram(d){
    const arrow = '<span class="dg-arrow" aria-hidden="true"></span>';
    if (d.kind === 'chain') return '<ol class="dg-chain">' + (d.steps || []).map(s => '<li class="dg-step' + (s.hi ? ' hi' : '') + '"><span class="dg-l">' + esc(s.label) + '</span>' +
      (s.math ? '<span class="dg-m">' + esc(s.math) + '</span>' : '') + '<b class="dg-v">' + esc(s.value) + '</b>' + (s.note ? '<span class="dg-n">' + esc(s.note) + '</span>' : '') + '</li>').join('') + '</ol>';
    if (d.kind === 'ladder') return '<ol class="dg-ladder">' + (d.steps || []).map(s => '<li><b>' + esc(s.t) + '</b><span>' + esc(s.s) + '</span></li>').join('') + '</ol>';
    if (d.kind === 'flow') return '<div class="dg-flow">' + (d.nodes || []).map((n, i) => (i ? '<span class="dg-link">' + arrow + '<small>' + esc((d.links || [])[i - 1] || '') + '</small></span>' : '') +
      '<div class="dg-node"><b>' + esc(n.t) + '</b><span>' + esc(n.s || '') + '</span></div>').join('') + '</div>' + (d.foot ? '<p class="dg-foot">' + esc(d.foot) + '</p>' : '');
    if (d.kind === 'columns') return '<div class="dg-cols">' + (d.cols || []).map(c => '<div class="dg-col"><b>' + esc(c.t) + '</b><span class="dg-cs">' + esc(c.s || '') + '</span><ul>' +
      (c.items || []).map(x => '<li>' + esc(x) + '</li>').join('') + '</ul></div>').join('') + '</div>';
    if (d.kind === 'timeline') return '<ol class="dg-time">' + (d.points || []).map(p => '<li class="' + (p.hi ? 'hi' : '') + '"><b>' + esc(p.when) + '</b><span>' + esc(p.what) + '</span>' + (p.who ? '<small>' + esc(p.who) + '</small>' : '') + '</li>').join('') + '</ol>';
    if (d.kind === 'steps') return '<ol class="dg-steps">' + (d.steps || []).map((s, i) => '<li' + (s.hi ? ' class="hi"' : '') + '><i>' + (i + 1) + '</i><b>' + esc(s.t) + '</b>' + (s.s ? '<span>' + esc(s.s) + '</span>' : '') + '</li>').join('') + '</ol>';
    if (d.kind === 'scale') return '<ol class="dg-scale">' + (d.bands || []).map(b => '<li' + (b.hi ? ' class="hi"' : '') + '><i>' + esc(b.range) + '</i><b>' + esc(b.t) + '</b><span>' + esc(b.s || '') + '</span></li>').join('') + '</ol>';
    return '';
  }

  // ---------- Module 13: live state sheets ----------
  // Lessons 13.2 (Ohio), 13.2b (Michigan) and 13.3 (state map) show the state sheets kept on the portal's
  // Contracts page, so the course and the CRM never disagree. Read only, through course_state_sheets().
  const STATE_LESSONS = { '13.2':'OH', '13.2b':'MI', '13.3':'*' };
  let stateCache = null;
  async function stateSheets(mod, it){
    const box = $('stateBox'), want = STATE_LESSONS[it.id];
    if (!box || mod.number !== 13 || !want) return;
    let rows;
    try { rows = stateCache || (stateCache = await rpc('course_state_sheets', {})); } catch(e){ return; }
    if (!Array.isArray(rows) || !rows.length || !document.body.contains(box)) return;
    const day = d => { const t = new Date(String(d).slice(0, 10) + 'T12:00:00'); return isNaN(t) ? '' : t.toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric' }); };
    const line = (k, v) => v ? '<div class="ss-row"><span class="k">' + k + '</span><span class="v">' + MD.inline(String(v)) + '</span></div>' : '';
    const card = r => '<div class="ss-card">' +
      '<div class="between"><b>' + esc(r.name || r.state) + '</b>' + (r.checked_on ? '<span class="note">Checked ' + esc(day(r.checked_on)) + '</span>' : '') + '</div>' +
      (line('Wholesaling rule', r.wholesaling) + line('Disclosure state?', r.disclosure) + line('Who closes', r.closing) + line('Usual deed', r.deed) ||
        '<p class="note">No details on this sheet yet.</p>') +
      ((r.sources || []).length ? '<p class="note">Sources: ' + r.sources.map((u, i) => { const url = typeof u === 'string' ? u : (u && u.url); return /^https:\/\//.test(url || '') ? '<a href="' + esc(url) + '" target="_blank" rel="noopener">' + (i + 1) + '</a>' : ''; }).filter(Boolean).join(', ') + '</p>' : '') +
      '</div>';
    const head = '<h2 class="sub" data-s="fs16">State sheet from the Contracts page</h2>' +
      '<p class="note">This is the same sheet the team uses in the Deal CRM. When a law changes, the sheet is updated there and shows here. Laws change fast: confirm with compliance before you work a new state.</p>';
    if (want !== '*'){
      const r = rows.find(x => x.state === want);
      if (!r) return;
      box.innerHTML = '<section class="stack ss" aria-label="State sheet">' + head + card(r) + '</section>';
      return;
    }
    box.innerHTML = '<section class="stack ss" aria-label="State sheets">' + head.replace('State sheet from', 'State sheets from') +
      '<label class="ss-pick"><span class="k">State</span> <select id="ssSel">' + rows.map(r => '<option value="' + esc(r.state) + '">' + esc(r.name || r.state) + '</option>').join('') + '</select></label>' +
      '<div id="ssOne"></div></section>';
    const sel = $('ssSel'), one = $('ssOne');
    const show = () => { const r = rows.find(x => x.state === sel.value); one.innerHTML = r ? card(r) : ''; };
    sel.onchange = show; show();
  }

  // ---------- Lesson video ----------
  // A lesson has a video when content/<module>/videos/<lesson id>.mp4 is in the private bucket.
  // Learners get a 15-minute link, our own player (no download or picture-in-picture menu; speed control; full screen that keeps the badge), and a fixed brand badge.
  // Admins can upload or replace the video from the lesson page.
  const videoPath = (mod, it) => contentPath(mod, 'videos/' + it.id + '.mp4');
  async function videoUrl(path, check = true){
    if (MEDIA) { const u = await MEDIA.url('course/' + path, check); if (u) return u; }
    try { const { data, error } = await db.storage.from('course').createSignedUrl(path, 15 * 60); return error ? null : data.signedUrl; }
    catch(e){ return null; }
  }
  async function lessonVideo(mod, it){
    const box = $('videoBox'), path = videoPath(mod, it);
    if (!box) return;
    // Next to each video: <id>.json (captions in English and Arabic, chapters) and <id>.jpg (cover). Both optional.
    const base = path.replace(/\.mp4$/, '');
    // Only the video is checked first; the captions and cover just load (a missing one is skipped), so the player shows sooner
    const [url, extraUrl, posterUrl] = await Promise.all([videoUrl(path), videoUrl(base + '.json', false), videoUrl(base + '.jpg', false)]);
    let X = null, prog = null;
    if (url) {
      [X, prog] = await Promise.all([
        extraUrl ? fetch(extraUrl).then(r => r.ok ? r.json() : null).catch(() => null) : null,
        db.from('course_video_progress').select('position,duration,completed_at').eq('user_id', user && user.id).eq('module_id', mod.id).eq('item_id', it.id).maybeSingle().then(r => r.data).catch(() => null)
      ]);
    }
    if (!document.contains(box)) return; // the learner moved to another page while the link was loading
    const up = S.isAdmin ? '<label class="link-btn vup"><input type="file" class="vh" id="vidFile" accept="video/mp4">' + (url ? 'Replace video' : 'Upload a video for this lesson (MP4)') + '</label><span class="note" id="vidState" role="status"></span>' : '';
    if (!url) { box.innerHTML = up ? '<div class="vbox">' + up + '</div>' : ''; return bindVideoUpload(mod, it, path, box); }
    // The video stands in for the drawn banner, so the lesson text starts higher on a phone
    const ban = document.querySelector('#main > .tcard.banner'); if (ban) ban.remove();
    const svg = d => '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="' + d + '"/></svg>';
    const P = {
      play:'M8 5v14l11-7z', pause:'M6 5h4v14H6zM14 5h4v14h-4z',
      back:'M11.5 7V3L6 8.5l5.5 5.5V10a5 5 0 1 1-5 5H4.5a7 7 0 1 0 7-8z', fwd:'M12.5 7V3L18 8.5 12.5 14V10a5 5 0 1 0 5 5h2a7 7 0 1 1-7-8z',
      vol:'M4 9v6h4l5 4V5L8 9zm11.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4z', mute:'M4 9v6h4l5 4V5L8 9zm16.6 0L19.2 7.6 17 9.8l-2.2-2.2L13.4 9l2.2 2.2-2.2 2.2 1.4 1.4 2.2-2.2 2.2 2.2 1.4-1.4-2.2-2.2z',
      fs:'M4 4h6v2H6v4H4zM14 4h6v6h-2V6h-4zM4 14h2v4h4v2H4zM18 14h2v6h-6v-2h4z', fsx:'M8 4h2v6H4V8h4zM14 4h2v4h4v2h-6zM4 14h6v6H8v-4H4zM14 14h6v2h-4v4h-2z',
      cc:'M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zm0 2v10h16V7zm2 3h5v1.5H7.5v1H11V14H6zm7 0h5v1.5h-3.5v1H18V14h-5z',
      list:'M4 6h2v2H4zm4 0h12v2H8zM4 11h2v2H4zm4 0h12v2H8zM4 16h2v2H4zm4 0h12v2H8z'
    };
    // Sidecar data is uploaded by the admin; keep only well-formed rows so one bad line can't break the player.
    const okRow = r => Array.isArray(r) && Number.isFinite(+r[0]) && r[1] != null;
    const CAP = {};
    if (X && X.captions) ['en', 'ar'].forEach(k => { if (Array.isArray(X.captions[k])) CAP[k] = X.captions[k].filter(okRow).map(r => [+r[0], String(r[1])]); });
    const CH = X && Array.isArray(X.chapters) ? X.chapters.filter(okRow).map(r => [Math.max(0, Math.round(+r[0])), String(r[1]), String(r[2] || r[1])]) : [];
    const capLangs = [['en', 'English'], ['ar', 'العربية']].filter(([k]) => Array.isArray(CAP[k]) && CAP[k].length);
    const SPEEDS = [0.75, 1, 1.25, 1.5, 1.75, 2];
    const fmt = s => { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
    box.innerHTML = '<section class="vbox" aria-label="Lesson video"><div class="vwrap" id="vwrap" tabindex="-1">' +
      '<video id="lv" playsinline webkit-playsinline disablepictureinpicture disableremoteplayback preload="metadata"' + (posterUrl ? ' poster="' + esc(posterUrl) + '"' : '') + '></video>' +
      '<div class="vcap" id="vcap" aria-hidden="true"><span></span></div>' +
      '<div class="vresume" id="vresume" hidden><span id="vresumeT"></span><button type="button" id="vrestart">Start over</button></div>' +
      '<div class="wm" aria-hidden="true"><span class="wm-logo">A</span><span class="wm-txt"><b>Amr Abdelgawad</b><small>amr@amrabdelgawad.site</small></span></div>' +
      '<button class="vbig" type="button" id="vbig" aria-label="Play">' + svg(P.play) + '</button>' +
      '<div class="vbar" id="vbar">' +
        '<div class="vseekw"><div class="vticks" aria-hidden="true">' + CH.filter(c => c[0] > 0).map(c => '<i data-t="' + c[0] + '"></i>').join('') + '</div>' +
        '<input class="vseek" id="vseek" type="range" min="0" max="1000" value="0" step="1" aria-label="Seek"></div>' +
        '<div class="vrow">' +
          '<button class="vb" type="button" id="vplay" aria-label="Play">' + svg(P.play) + '</button>' +
          '<button class="vb" type="button" id="vback" aria-label="Back 10 seconds">' + svg(P.back) + '</button>' +
          '<button class="vb" type="button" id="vfwd" aria-label="Forward 10 seconds">' + svg(P.fwd) + '</button>' +
          '<div class="vvol" id="vvol"><button class="vb" type="button" id="vmute" aria-label="Mute">' + svg(P.vol) + '</button>' +
            '<input class="vvolr" id="vvolr" type="range" min="0" max="100" step="1" value="100" aria-label="Volume"></div>' +
          '<span class="vtime" id="vtime">0:00 / 0:00</span>' +
          '<span class="vchap" id="vchap"></span><span class="vsp"></span>' +
          (CH.length > 1 ? '<div class="vspeedw"><button class="vb" type="button" id="vchapB" aria-label="Chapters" aria-haspopup="true" aria-expanded="false">' + svg(P.list) + '</button>' +
            '<div class="vmenu vchapm" id="vchapM" role="menu" hidden>' + CH.map(c => '<button type="button" role="menuitem" data-t="' + c[0] + '"><span class="ct">' + fmt(c[0] / 1000) + '</span>' + esc(c[1]) + '</button>').join('') + '</div></div>' : '') +
          (capLangs.length ? '<div class="vspeedw"><button class="vb" type="button" id="vccB" aria-label="Captions" aria-haspopup="true" aria-expanded="false">' + svg(P.cc) + '</button>' +
            '<div class="vmenu" id="vccM" role="menu" hidden><button type="button" role="menuitemradio" data-l="off">Off</button>' + capLangs.map(([k, n]) => '<button type="button" role="menuitemradio" data-l="' + k + '"' + (k === 'ar' ? ' lang="ar"' : '') + '>' + n + '</button>').join('') + '</div></div>' : '') +
          '<div class="vspeedw"><button class="vb vspeed" type="button" id="vspeed" aria-label="Playback speed, 1x" aria-haspopup="true" aria-expanded="false">1x</button>' +
            '<div class="vmenu" id="vmenu" role="menu" hidden>' + SPEEDS.map(s => '<button type="button" role="menuitemradio" data-s="' + s + '" aria-checked="' + (s === 1) + '">' + s + 'x</button>').join('') + '</div></div>' +
          '<button class="vb" type="button" id="vfs" aria-label="Full screen">' + svg(P.fs) + '</button>' +
        '</div>' +
      '</div>' +
      '</div>' + up + '</section>';
    const wrap = $('vwrap'), v = $('lv'), bar = $('vbar'), seek = $('vseek'), big = $('vbig'),
          playB = $('vplay'), muteB = $('vmute'), timeEl = $('vtime'), spB = $('vspeed'), menu = $('vmenu'), fsBtn = $('vfs');
    v.src = url;
    if (window.L7Transcript) window.L7Transcript(box, CAP);
    wrap.addEventListener('contextmenu', ev => ev.preventDefault());
    const alive = () => document.contains(wrap);
    // Controls fade out while playing and come back on any touch, click or mouse move.
    // In full screen they also hide while paused, so the video shows on its own.
    let hideT = 0;
    let dragging = false;
    const anyMenu = () => !!wrap.querySelector('.vmenu:not([hidden])');
    const canHide = () => !anyMenu() && !dragging && (!v.paused || wrap.classList.contains('isfs'));
    const hideBar = () => { if (canHide()) { wrap.classList.add('idle'); volW.classList.remove('open'); } };
    const showBar = () => { wrap.classList.remove('idle'); clearTimeout(hideT); hideT = setTimeout(hideBar, 2600); };
    const toggle = () => { if (v.paused || v.ended) v.play().catch(() => {}); else v.pause(); };
    const syncPlay = () => {
      const p = v.paused || v.ended;
      playB.innerHTML = svg(p ? P.play : P.pause); playB.setAttribute('aria-label', p ? 'Play' : 'Pause');
      big.hidden = !p; wrap.classList.toggle('paused', p); showBar();
    };
    const syncTime = () => {
      timeEl.textContent = fmt(v.currentTime) + ' / ' + fmt(v.duration);
      if (!seeking && v.duration) seek.value = Math.round(v.currentTime / v.duration * 1000);
      seek.style.setProperty('--p', (seek.value / 10) + '%');
    };
    let seeking = false;
    seek.addEventListener('input', () => { seeking = true; if (v.duration) { v.currentTime = seek.value / 1000 * v.duration; } seek.style.setProperty('--p', (seek.value / 10) + '%'); timeEl.textContent = fmt(v.currentTime) + ' / ' + fmt(v.duration); showBar(); });
    seek.addEventListener('change', () => { seeking = false; });
    ['play', 'pause', 'ended'].forEach(e => v.addEventListener(e, syncPlay));
    ['timeupdate', 'loadedmetadata', 'durationchange'].forEach(e => v.addEventListener(e, syncTime));
    big.addEventListener('click', toggle);
    playB.addEventListener('click', toggle);
    // Mouse: clicking the picture plays or pauses. Touch: a tap shows the controls, a second tap hides them.
    let ptr = 'mouse', wasIdle = false;
    wrap.addEventListener('pointerdown', ev => { ptr = ev.pointerType || 'mouse'; wasIdle = wrap.classList.contains('idle'); }, true);
    v.addEventListener('click', () => {
      if (ptr !== 'mouse') { if (wasIdle) return showBar(); clearTimeout(hideT); return void wrap.classList.add('idle'); }
      if (wasIdle) return showBar();
      toggle();
    });
    v.addEventListener('dblclick', ev => { ev.preventDefault(); if (ptr === 'mouse') goFs(); });
    $('vback').addEventListener('click', () => { v.currentTime = Math.max(0, v.currentTime - 10); showBar(); });
    $('vfwd').addEventListener('click', () => { v.currentTime = Math.min(v.duration || 0, v.currentTime + 10); showBar(); });
    // Volume: a slider slides out from the speaker (hover or tap). iPhones only allow the phone's own buttons,
    // so there the speaker just mutes and the slider stays hidden.
    const volW = $('vvol'), volR = $('vvolr');
    const canVol = (() => { try { const o = v.volume; v.volume = 0.5; const ok = Math.abs(v.volume - 0.5) < 0.01; v.volume = o; return ok; } catch(e){ return false; } })();
    if (!canVol) volW.classList.add('novol');
    const syncVol = () => {
      const lv = v.muted ? 0 : Math.round(v.volume * 100);
      muteB.innerHTML = svg(lv === 0 ? P.mute : P.vol); muteB.setAttribute('aria-label', lv === 0 ? 'Unmute' : 'Mute');
      volR.value = lv; volR.style.setProperty('--p', lv + '%');
    };
    let lastVol = 1; try { lastVol = Math.min(1, Math.max(0.05, +(localStorage.getItem('lessonVolume') || 1))); } catch(e){}
    if (canVol) v.volume = lastVol;
    volR.addEventListener('input', () => {
      const x = volR.value / 100; v.volume = x; v.muted = x === 0;
      if (x > 0) { lastVol = x; try { localStorage.setItem('lessonVolume', String(x)); } catch(e){} }
      showBar();
    });
    v.addEventListener('volumechange', syncVol);
    muteB.addEventListener('click', () => {
      if (canVol && ptr !== 'mouse' && !volW.classList.contains('open')) { volW.classList.add('open'); return showBar(); }
      if (v.muted || v.volume === 0) { v.muted = false; if (canVol && v.volume === 0) v.volume = lastVol; } else v.muted = true;
      showBar();
    });
    syncVol();
    // Speed: remembered for the learner on this device.
    const setSpeed = s => {
      v.playbackRate = s; spB.textContent = s + 'x'; spB.setAttribute('aria-label', 'Playback speed, ' + s + 'x');
      menu.querySelectorAll('button').forEach(b => b.setAttribute('aria-checked', String(+b.dataset.s === s)));
      try { localStorage.setItem('lessonSpeed', String(s)); } catch(e){}
    };
    let saved = 1; try { saved = +localStorage.getItem('lessonSpeed') || 1; } catch(e){}
    if (SPEEDS.includes(saved)) { setSpeed(saved); v.addEventListener('loadedmetadata', () => { v.playbackRate = saved; }, { once:true }); }
    // One menu open at a time (speed, chapters, captions).
    const closeMenu = () => {
      const opener = wrap.querySelector('[aria-haspopup][aria-expanded="true"]');
      const had = opener && wrap.querySelector('.vmenu:not([hidden])') && wrap.querySelector('.vmenu:not([hidden])').contains(document.activeElement);
      wrap.querySelectorAll('.vmenu').forEach(m => { m.hidden = true; }); wrap.querySelectorAll('[aria-haspopup]').forEach(b => b.setAttribute('aria-expanded', 'false'));
      if (had) opener.focus();
      showBar();
    };
    const openMenu = (btn, m) => { const was = !m.hidden; closeMenu(); if (!was) { m.hidden = false; btn.setAttribute('aria-expanded', 'true'); const f = m.querySelector('[aria-checked="true"]') || m.querySelector('button'); if (f && ptr !== 'touch') f.focus(); } showBar(); };
    spB.addEventListener('click', ev => { ev.stopPropagation(); openMenu(spB, menu); });
    menu.addEventListener('click', ev => { const b = ev.target.closest('button[data-s]'); if (!b) return; ev.stopPropagation(); setSpeed(+b.dataset.s); closeMenu(); });
    document.addEventListener('click', function outside(ev){ if (!alive()) return document.removeEventListener('click', outside); if (anyMenu() && !ev.target.closest('.vspeedw')) closeMenu(); });
    // Full screen on the whole player (so the badge and our controls stay). Phones without element
    // full screen (iPhone) get a full-window view instead, turned sideways where the phone allows it.
    const isFs = () => document.fullscreenElement === wrap || document.webkitFullscreenElement === wrap || wrap.classList.contains('vfill');
    const syncFs = () => {
      const on = isFs();
      fsBtn.innerHTML = svg(on ? P.fsx : P.fs); fsBtn.setAttribute('aria-label', on ? 'Exit full screen' : 'Full screen');
      wrap.classList.toggle('isfs', on); document.documentElement.classList.toggle('vfill-lock', wrap.classList.contains('vfill'));
      showBar();
    };
    const goFs = async () => {
      if (isFs()) {
        if (wrap.classList.contains('vfill')) { wrap.classList.remove('vfill'); try { screen.orientation.unlock(); } catch(e){} return syncFs(); }
        try { await (document.exitFullscreen ? document.exitFullscreen() : document.webkitExitFullscreen()); } catch(e){}
        return;
      }
      try {
        if (wrap.requestFullscreen) await wrap.requestFullscreen({ navigationUI:'hide' });
        else if (wrap.webkitRequestFullscreen) wrap.webkitRequestFullscreen();
        else throw 0;
      } catch(e) { wrap.classList.add('vfill'); syncFs(); }
      try { await screen.orientation.lock('landscape'); } catch(e){}
      showBar();
    };
    fsBtn.addEventListener('click', goFs);
    ['fullscreenchange', 'webkitfullscreenchange'].forEach(e => document.addEventListener(e, function f(){
      if (!alive()) return document.removeEventListener(e, f);
      if (!document.fullscreenElement && !document.webkitFullscreenElement) { try { screen.orientation.unlock(); } catch(x){} }
      syncFs();
    }));
    wrap.querySelectorAll('input[type=range]').forEach(r => {
      r.addEventListener('pointerdown', () => { dragging = true; });
      ['pointerup', 'pointercancel', 'change'].forEach(e => r.addEventListener(e, () => { dragging = false; showBar(); }));
    });
    wrap.addEventListener('mousemove', showBar, { passive:true });
    wrap.addEventListener('focusin', showBar);
    bar.addEventListener('pointerdown', showBar);
    wrap.addEventListener('keydown', ev => {
      const k = ev.key;
      if (ev.target === seek && (k === 'ArrowLeft' || k === 'ArrowRight')) return;
      if (k === ' ' || k === 'k') { if (ev.target.tagName === 'BUTTON') return; ev.preventDefault(); toggle(); }
      else if (k === 'ArrowLeft') { v.currentTime = Math.max(0, v.currentTime - 5); }
      else if (k === 'ArrowRight') { v.currentTime = Math.min(v.duration || 0, v.currentTime + 5); }
      else if (k === 'f') goFs();
      else if (k === 'm') muteB.click();
      else if (k === 'Escape' && anyMenu()) closeMenu();
      else if (k === 'Escape' && wrap.classList.contains('vfill')) goFs();
      else return;
      showBar();
    });
    // Captions: drawn by the player (not burned into the video), English or Arabic, remembered per device.
    const capEl = $('vcap'), capSpan = capEl.firstChild, ccB = $('vccB'), ccM = $('vccM');
    let capLang = 'en'; try { capLang = localStorage.getItem('lessonCaptions') || 'en'; } catch(e){}
    if (capLang !== 'off' && !capLangs.some(([k]) => k === capLang)) capLang = capLangs.length ? capLangs[0][0] : 'off';
    // Music-only videos (no narration yet): the captions carry the words, so start with them on,
    // without changing the learner's saved choice for other videos.
    const musicOnly = !!(X && X.musicOnly);
    if (musicOnly && capLang === 'off' && capLangs.length) capLang = capLangs[0][0];
    let capShown = null;
    const syncCap = () => {
      const list = capLang === 'off' ? null : CAP[capLang], ms = v.currentTime * 1000;
      let txt = '';
      if (list && !(X && X.end && ms > X.end)) for (const c of list) { if (c[0] <= ms) txt = c[1]; else break; }
      if (txt === capShown) return;
      capShown = txt; capSpan.textContent = txt; capEl.hidden = !txt;
      capEl.dir = capLang === 'ar' ? 'rtl' : 'ltr'; capEl.lang = capLang === 'ar' ? 'ar' : 'en';
    };
    const setCap = (l, save = true) => {
      capLang = l; capShown = null; syncCap();
      if (ccB) { ccB.classList.toggle('on', l !== 'off'); ccB.setAttribute('aria-label', l === 'off' ? 'Captions off' : 'Captions on'); }
      if (ccM) ccM.querySelectorAll('button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.l === l)));
      if (save) try { localStorage.setItem('lessonCaptions', l); } catch(e){}
    };
    if (ccB) {
      ccB.addEventListener('click', ev => { ev.stopPropagation(); openMenu(ccB, ccM); });
      ccM.addEventListener('click', ev => { const b = ev.target.closest('button[data-l]'); if (!b) return; ev.stopPropagation(); setCap(b.dataset.l); closeMenu(); });
    }
    setCap(capLang, !musicOnly);
    ['timeupdate', 'seeked'].forEach(e => v.addEventListener(e, syncCap));
    // Chapters: ticks on the seek bar, the current chapter's name next to the time, and a list to jump to.
    const chapEl = $('vchap'), chB = $('vchapB'), chM = $('vchapM');
    const placeTicks = () => { if (!v.duration) return; wrap.querySelectorAll('.vticks i').forEach(i => { i.style.left = Math.min(100, i.dataset.t / 10 / v.duration) + '%'; }); };
    let chapShown = null;
    const syncChap = () => {
      if (!CH.length) return;
      const ms = v.currentTime * 1000; let c = CH[0];
      for (const x of CH) if (x[0] <= ms + 250) c = x;
      if (c === chapShown) return; chapShown = c;
      chapEl.textContent = c[1];
      if (chM) chM.querySelectorAll('button').forEach(b => b.classList.toggle('cur', +b.dataset.t === c[0]));
    };
    v.addEventListener('loadedmetadata', placeTicks);
    ['timeupdate', 'seeked'].forEach(e => v.addEventListener(e, syncChap));
    if (chB) {
      chB.addEventListener('click', ev => { ev.stopPropagation(); openMenu(chB, chM); });
      chM.addEventListener('click', ev => {
        const b = ev.target.closest('button[data-t]'); if (!b) return; ev.stopPropagation();
        v.currentTime = b.dataset.t / 1000; closeMenu(); if (v.paused) v.play().catch(() => {});
      });
    }
    // Resume where they stopped (saved on the account, so it follows them to another device).
    const rKey = 'lessonPos:' + mod.id + ':' + it.id;
    let startAt = prog && prog.position || 0;
    if (!startAt) { try { startAt = +localStorage.getItem(rKey) || 0; } catch(e){} }
    const resumeEl = $('vresume'), resumeT = $('vresumeT');
    v.addEventListener('loadedmetadata', () => {
      // the lesson may have been left before the video loaded: its resume note is gone then
      if (!resumeEl || !resumeT || !resumeEl.isConnected) return;
      if (startAt > 10 && v.duration && startAt < v.duration - 15) {
        v.currentTime = startAt;
        resumeT.textContent = 'Picking up at ' + fmt(startAt);
        resumeEl.hidden = false;
        setTimeout(() => { resumeEl.hidden = true; }, 9000);
      }
    }, { once:true });
    $('vrestart').addEventListener('click', ev => { ev.stopPropagation(); v.currentTime = 0; resumeEl.hidden = true; v.play().catch(() => {}); });
    // Watch tracking: only seconds actually played count (jumps are ignored), saved every 15 seconds,
    // on pause and when the page is left. The admin page shows it per learner.
    let lastT = null, acc = 0, lastSave = Date.now(), saving = false;
    const save = async force => {
      if (saving || !v.duration) return;
      if (!force && acc < 15 && Date.now() - lastSave < 15000) return;
      const add = Math.round(acc * 10) / 10; acc = 0; lastSave = Date.now(); saving = true;
      try { localStorage.setItem(rKey, String(v.ended ? 0 : Math.floor(v.currentTime))); } catch(e){}
      try { await rpc('course_video_save', { p_module:mod.id, p_item:it.id, p_position:v.ended ? 0 : v.currentTime, p_duration:v.duration, p_add:add }); }
      catch(e){ acc += add; }
      finally { saving = false; }
    };
    v.addEventListener('timeupdate', () => {
      const t = v.currentTime;
      if (!v.paused && lastT !== null) { const d = t - lastT; if (d > 0 && d < 3) acc += d; }
      lastT = t;
      save(false);
    });
    v.addEventListener('seeking', () => { lastT = null; });
    ['pause', 'ended'].forEach(e => v.addEventListener(e, () => save(true)));
    const onHide = ev => { if (!alive()) { document.removeEventListener('visibilitychange', onHide); window.removeEventListener('pagehide', onHide); return; } if (document.visibilityState === 'hidden' || ev.type === 'pagehide') save(true); };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onHide);
    window.addEventListener('hashchange', function leave(){ window.removeEventListener('hashchange', leave); if (acc > 0.5) save(true); });
    syncPlay(); syncTime();
    // The link carries the sign-in, which renews about every hour; if it runs out mid-lesson, get a fresh one and carry on from the same spot.
    let lastFix = 0;
    v.addEventListener('error', async () => {
      if (Date.now() - lastFix < 30e3) return; lastFix = Date.now();
      const t = v.currentTime, playing = !v.paused, u = await videoUrl(path);
      if (!u || !document.contains(v)) return;
      v.src = u; v.addEventListener('loadedmetadata', () => { v.currentTime = t; if (playing) v.play().catch(() => {}); }, { once:true });
    });
    bindVideoUpload(mod, it, path, box);
  }
  function bindVideoUpload(mod, it, path, box){
    const inp = $('vidFile'); if (!inp) return;
    inp.addEventListener('change', async () => {
      const f = inp.files[0]; if (!f) return;
      const st = $('vidState');
      inp.value = '';
      if (!/\.mp4$/i.test(f.name) || (f.type && f.type !== 'video/mp4')) { st.textContent = 'Use an MP4 video.'; return; }
      if (f.size > 95 * 1024 * 1024) { st.textContent = 'That video is over 95 MB.'; return; }
      inp.disabled = true; st.textContent = 'Uploading…';
      const { error } = MEDIA ? await MEDIA.put('course/' + path, f, 'video/mp4') : { error:{ message:'Media helper missing' } };
      inp.disabled = false;
      if (error) { if (document.contains(st)) st.textContent = 'The upload didn’t work. Check your connection and try again.'; return; }
      toast('Video uploaded');
      if (document.contains(box)) lessonVideo(mod, it);
    });
  }
  // Lesson 20.5: where the learner stands on renewing their certificate
  async function renewCard(it){
    const at = location.hash;
    let r; try { r = await rpc('certificate_renewal_status', {}); } catch(e){ return; }
    const box = $('renewBox'); if (!box || location.hash !== at || !r || !r.certified) return;
    const step = (ok, text) => '<li class="between"><span class="small">' + esc(text) + '</span>' + chip(ok ? 'Done' : 'To do', ok ? 'ok' : 'warm') + '</li>';
    box.innerHTML = '<section class="card stack" data-s="g8" aria-labelledby="rnH"><h2 class="sub" id="rnH">Your renewal</h2>' +
      '<p class="note">Your certificate ' + esc(r.code) + ' is valid until ' + esc(new Date(r.validUntil + 'T12:00:00').toLocaleDateString([], { year:'numeric', month:'long', day:'numeric' })) + (r.due ? ', so it’s due for renewal now.' : '.') + '</p>' +
      '<ul class="stack" data-s="g6">' + step(r.callOk, 'Send one new recorded call that scores 40 or more') + step(r.quizOk, 'Pass this lesson’s quiz') + '</ul>' +
      '<p class="note">' + (r.canRenew ? 'Both done. Amr renews your certificate for another year.' : 'Both have to come after your last renewal date.') + '</p>' +
      '<a class="btn line" href="/cert/?c=' + encodeURIComponent(r.code) + '" target="_blank" rel="noopener">View your certificate</a></section>';
  }

  // Guide page viewer: full screen, pinch to zoom on phones, a zoom button for everyone
  function openViewer(path, name){
    const d = document.createElement('dialog');
    d.className = 'viewer'; d.setAttribute('aria-label', name);
    d.innerHTML = '<div class="viewer-top"><button class="icon-btn" type="button" data-v="close" aria-label="Close">' + IC.close + '</button>' +
      '<span class="ttl"><span class="t">' + esc(name) + '</span><span class="ctx">Original guide page. Where it differs from the lesson, the lesson is correct.</span></span>' +
      '<button class="icon-btn" type="button" data-v="zoom" aria-label="Zoom in" aria-pressed="false">' + IC.zoom + '</button></div>' +
      '<div class="viewer-body"><img data-src="' + esc(path) + '" alt="' + esc(name) + '"></div>';
    document.body.appendChild(d);
    d.addEventListener('click', e => {
      const b = e.target.closest('[data-v]'); if (!b) return;
      if (b.dataset.v === 'close') d.close();
      else { const z = d.querySelector('.viewer-body').classList.toggle('zoom'); b.setAttribute('aria-pressed', z); b.setAttribute('aria-label', z ? 'Zoom out' : 'Zoom in'); }
    });
    d.addEventListener('close', () => d.remove());
    d.showModal();
    hydrateImages(d);
  }

  // ==================================================================
  // Quiz
  // ==================================================================
  let Q = null; // { mod, e, attempt, answered, idx, picks:Set, submitted }
  async function quizStart(mod, e, restart){
    msgView('Loading the quiz…');
    let r;
    try { r = await rpc('course_quiz_start', { p_module:mod.id, p_item:e.it.id, p_restart:!!restart }); }
    catch(err){ return msgView(errText(err), { header:header({ back:'#/m/' + mod.id, title:'Quiz' }), link:['#/m/' + mod.id, 'Back to Module ' + mod.number] }); }
    if (!location.hash.startsWith('#/m/' + mod.id + '/q/' + e.it.id)) return; // they left while it loaded
    if (restart) history.replaceState(null, '', '#/m/' + mod.id + '/q/' + e.it.id);
    if (r.expired) { // the time limit ran out while they were away: the server graded what was answered
      resultCache = null; await refresh().catch(() => {});
      toast('Time ran out on that try, so it was graded as it stood.');
      location.replace('#/m/' + mod.id + '/r/' + r.attempt); return;
    }
    const qs = r.questions || (e.it.quiz && e.it.quiz.questions) || [];
    Q = { mod, e, qs, exam:!!r.mode && r.mode !== 'practice', attempt:r.attempt, answered:r.answered || {}, idx:0, picks:new Set(), submitted:false,
      deadline:r.deadline ? Date.parse(r.deadline) - (Date.parse(r.now) - Date.now()) : null, limit:r.timeLimit || null, warned:{} };
    Q.idx = qs.findIndex(q => !Q.answered[q.id]);
    if (Q.idx < 0) return quizFinish();
    await refresh().catch(() => {});
    questionView();
  }
  function questionView(){
    const { mod, e } = Q, it = e.it, qs = Q.qs, q = qs[Q.idx], multi = q.type === 'multiple';
    const fb = Q.submitted ? Q.answered[q.id] : null;
    const graded = fb && !Q.exam; // exams: no right/wrong until the attempt is finished
    const back = it.type === 'checkpoint' ? '#/m/' + mod.id + '/c/' + it.id : '#/m/' + mod.id + '/l/' + it.id;
    const ctx = it.type === 'checkpoint' ? 'Module ' + mod.number + ' checkpoint' : 'Quiz · ' + idLabel(e);
    const opts = q.options.map((o, oi) => {
      const L = String.fromCharCode(65 + oi);
      const sel = fb ? fb.picks.includes(o.id) : Q.picks.has(o.id);
      const cls = graded && sel ? (fb.right ? ' right' : ' wrong') : sel ? ' sel' : '';
      return '<label class="opt' + cls + '"><input type="' + (multi ? 'checkbox' : 'radio') + '" name="opt" value="' + esc(o.id) + '"' + (sel ? ' checked' : '') + (fb ? ' disabled' : '') + '>' +
        '<span class="bdg" aria-hidden="true">' + L + '</span><span><span class="vh">Option ' + L + ': </span>' + esc(o.text) + '</span></label>';
    }).join('');
    const last = Q.idx === qs.length - 1;
    mount(header({ back, close:true, backLabel:Q.deadline ? 'Leave the quiz. Your answers are saved, and the clock keeps running.' : 'Leave the quiz. Your answers so far are saved.', ctx, title:'Question ' + (Q.idx + 1) + ' of ' + qs.length, aside:Q.deadline ? clockText() : passText(it) }) +
      bar(pct(Q.idx + 1, qs.length), 'qbar') +
      '<main id="main" class="col"><div class="page has-bar" data-s="quizpage">' +
        '<span class="label">' + (multi ? 'Multiple choice' : 'Single choice') + '</span>' +
        '<h1 class="q-prompt" id="qp">' + esc(q.prompt) + '</h1>' +
        (multi && !fb ? '<p class="hint">Pick every answer that’s right.</p>' : '') +
        '<fieldset class="opts' + (multi ? ' multi' : '') + (fb ? ' locked-opts' : '') + '" aria-labelledby="qp"><legend class="vh">' + esc(q.prompt) + '</legend>' + opts + '</fieldset>' +
        '<div id="fb" aria-live="polite">' + (graded ? '<div class="verdict ' + (fb.right ? 'ok' : 'no') + '"><b>' + (fb.right ? 'Correct' : 'Not quite') + '</b><p>' + esc(fb.explanation || '') + '</p></div>' : fb ? '<p class="note">Answer saved. You’ll see what you got right when you finish.</p>' : '') + '</div>' +
      '</div></main>' +
      '<div class="bar-foot"><div class="col">' + (fb
        ? '<button class="btn dark lg" type="button" data-act="next" id="qNext">' + (last ? 'See your result' : 'Next question') + '</button>'
        : '<button class="btn orange lg" type="button" data-act="submit" id="qSubmit"' + (Q.picks.size ? '' : ' disabled') + '>Submit answer</button>') +
      '</div></div>',
      { title:'Question ' + (Q.idx + 1), keepFocus:Q.submitted, acts:{
        submit: async b => {
          if (!Q.picks.size) return;
          b.setAttribute('aria-busy', 'true');
          try {
            const r = await rpc('course_quiz_answer', { p_attempt:Q.attempt, p_question:q.id, p_picks:[...Q.picks] });
            Q.answered[q.id] = r; Q.submitted = true;
          } catch(err){ b.removeAttribute('aria-busy'); if (/time is up/.test(err && err.message || '')) return timeUp(); toast(errText(err)); return; }
          questionView();
          const n = $('qNext'); if (n) n.focus();
          announce(Q.exam ? 'Answer saved.' : Q.answered[q.id].right ? 'Correct. ' + Q.answered[q.id].explanation : 'Not quite. ' + Q.answered[q.id].explanation);
        },
        next: () => {
          if (last) return quizFinish();
          Q.idx++; Q.picks = new Set(); Q.submitted = false;
          lastRoute = ''; // move focus to the new question
          questionView();
        }
      } });
    if (Q.deadline) startClock();
    if (!fb) appEl.querySelector('.opts').addEventListener('change', ev => {
      const inp = ev.target;
      if (multi) inp.checked ? Q.picks.add(inp.value) : Q.picks.delete(inp.value); else Q.picks = new Set([inp.value]);
      appEl.querySelectorAll('.opt').forEach(l => l.classList.toggle('sel', l.querySelector('input').checked));
      $('qSubmit').disabled = !Q.picks.size;
    });
  }
  // E16 time limit: the clock follows the server's deadline (corrected for this device's clock)
  let clockTimer = null;
  function clockText(){
    const s = Math.max(0, Math.ceil((Q.deadline - Date.now()) / 1000));
    return 'Time left ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }
  function startClock(){
    clearInterval(clockTimer);
    const asideEl = appEl.querySelector('.crumb .aside');
    if (asideEl) { asideEl.id = 'qClock'; asideEl.setAttribute('role', 'timer'); }
    const tick = () => {
      const el = $('qClock');
      if (!Q || !Q.deadline || !el || !el.isConnected) { clearInterval(clockTimer); return; }
      const left = Q.deadline - Date.now();
      el.textContent = clockText();
      el.classList.toggle('low', left < 60e3);
      [[300e3, '5 minutes left.'], [60e3, '1 minute left.']].forEach(([ms, msg]) => { if (left <= ms && left > ms - 30e3 && !Q.warned[ms]) { Q.warned[ms] = 1; announce(msg); } });
      if (left <= 0) { clearInterval(clockTimer); timeUp(); }
    };
    tick(); clockTimer = setInterval(tick, 1000);
  }
  let finishing = false;
  async function timeUp(){
    if (finishing || !Q) return;
    finishing = true; clearInterval(clockTimer);
    announce('Time is up. Your answers are being graded.');
    msgView('Time is up. Grading what you answered…');
    await new Promise(r => setTimeout(r, 1200));
    try { await quizFinish(); } finally { finishing = false; }
  }
  // Exam settings (time limit), set by Amr on each checkpoint page
  // Kyle, Dec 11 2026: keep Round 71 off for now. Set to true to bring back the time limits and the settings card.
  const EXAM_ON = false;
  let EXS = null;
  async function loadExs(force){
    if (EXS && !force) return EXS;
    try { EXS = await rpc('course_exam_settings_get', { p_course:'acq' }) || {}; } catch(err){ EXS = EXS || {}; }
    return EXS;
  }
  const exOf = (mod, it) => (EXAM_ON && EXS && (EXS[mod.id + '/' + it.id] || EXS[mod.id])) || null;

  // Starting over with an unfinished attempt: the server keeps that attempt on record (it never counts)
  function startOverView(mod, e){
    const it = e.it, q = qState(mod, it), isCp = it.type === 'checkpoint';
    const name = isCp ? 'the checkpoint' : 'this quiz';
    mount(header({ back:isCp ? '#/m/' + mod.id + '/c/' + it.id : '#/m/' + mod.id + '/l/' + it.id, backLabel:'Back', ctx:isCp ? 'Module ' + mod.number + ' checkpoint' : 'Quiz · ' + idLabel(e), title:'Start over?' }) +
      '<main id="main" class="col"><div class="page has-bar"><div class="stack" data-s="g8">' +
        '<h1 data-s="h22">Start ' + name + ' over?</h1>' +
        '<p class="lead" data-s="fs15">You’ve answered ' + plural(q.open.answered, 'question') + ' so far. ' + (isCp ? 'Starting over counts as a try that didn’t pass, so the wait before the next try applies. You’ll get a new set of questions.' : 'Your answers so far stay on record but won’t count. You’ll start again from question 1.') + '</p>' +
      '</div></div></main>' +
      '<div class="bar-foot"><div class="col">' +
        '<a class="btn line lg" href="#/m/' + esc(mod.id) + '/q/' + esc(it.id) + '">Continue where I left off</a>' +
        '<button class="btn orange lg wider" type="button" data-act="restart">Start over</button>' +
      '</div></div>', { title:'Start over?', acts:{ restart: () => location.replace('#/m/' + mod.id + '/q/' + it.id + '/new/ok') } });
  }
  let resultCache = null;
  async function quizFinish(){
    const { mod } = Q;
    try { resultCache = await rpc('course_quiz_finish', { p_attempt:Q.attempt }); }
    catch(err){ return msgView(errText(err), { retry:true }); }
    await refresh().catch(() => {});
    location.hash = '#/m/' + mod.id + '/r/' + Q.attempt;
  }

  // ==================================================================
  // Result
  // ==================================================================
  async function resultView(mod, id){
    const at = location.hash;
    let r = resultCache && resultCache.attempt === id ? resultCache : null;
    if (!r) {
      msgView('Loading your result…');
      try { r = await rpc('course_attempt_result', { p_attempt:id }); } catch(err){ return msgView(errText(err), { at, link:['#/m/' + mod.id, 'Back to Module ' + mod.number] }); }
    }
    resultCache = r;
    const e = find(mod, r.itemId);
    if (!e) return msgView('That quiz isn’t in this module.', { link:['#/', 'Course home'] });
    const it = e.it, isCp = it.type === 'checkpoint';
    if (!r.finished) { location.hash = '#/m/' + mod.id + '/q/' + it.id; return; }
    const nextMod = S.modules.find(m => m.number === mod.number + 1);
    const msg = r.passed
      ? (isCp ? (nextMod && nextMod.open ? 'Passed. Module ' + (mod.number + 1) + ' is open.' : 'Passed. You’ve finished Module ' + mod.number + '.') : 'Passed. Move to the next lesson.')
      : quizPassed(mod, it) ? 'This try was under ' + r.passMark + '%. You already passed this quiz, so nothing is locked.'
      : 'Not passed yet. You need ' + needCount(r.passMark, r.total) + ' of ' + r.total + '.';
    // Next: the unit after this quiz (or the next module after the checkpoint)
    const us = units(mod), i = us.findIndex(u => (u.kind === 'quiz' || u.kind === 'checkpoint') && u.e.it.id === it.id);
    let nx = us.slice(i + 1).find(u => !u.locked);
    let nextHref, nextLabel;
    if (isCp) { nextHref = nextMod && nextMod.open ? '#/m/' + nextMod.id : '#/'; nextLabel = nextMod && nextMod.open ? 'Next: Module ' + nextMod.number : 'Course home'; }
    else if (nx) { nextHref = nx.href; nextLabel = 'Next: ' + (nx.e.group && nx.kind === 'lesson' && e.group && nx.e.group.id === e.group.id ? (nx.e.it.shortTitle || inGroupLabel(nx.e)) : nx.label); }
    else { nextHref = '#/m/' + mod.id; nextLabel = 'Back to Module ' + mod.number; }
    const review = r.review.map(x => '<li class="rv' + (x.right ? '' : ' wrong') + '"><div class="between"><span class="q">Q' + x.number + ' · ' + esc(x.prompt) + '</span><span class="v ' + (x.right ? 'ok' : 'no') + '">' + (x.right ? 'Right' : 'Wrong') + '</span></div><p class="e">' + esc(x.explanation || '') + '</p></li>').join('');
    mount(header({ back:'#/m/' + mod.id, backLabel:'Back to Module ' + mod.number, ctx:isCp ? 'Module ' + mod.number + ' checkpoint' : 'Quiz · ' + idLabel(e), title:'Your result' }) +
      '<main id="main" class="col"><div class="page has-bar" data-s="pt22">' +
        '<section class="score" aria-labelledby="scoreMsg">' +
          '<span class="label">' + r.correct + ' of ' + r.total + ' correct · Pass mark ' + r.passMark + '%</span>' +
          '<span class="num" aria-hidden="true">' + r.score + '%</span>' +
          '<h1 class="msg" id="scoreMsg" data-s="m0"><span class="vh">You scored ' + r.score + '%. </span>' + esc(msg) + '</h1>' +
          (r.timedOut ? '<p class="note" role="status">Time ran out' + (r.timeLimit ? ' (' + plural(r.timeLimit, 'minute') + ')' : '') + '. Questions you didn’t answer count as wrong.</p>' : '') +
          '<span class="fine">' + (r.passed || quizPassed(mod, it) ? 'Retake it anytime to practise. Once you’ve passed, a lower score won’t lock anything.' : 'Review the lesson, then retake it.') + '</span>' +
        '</section>' +
        '<section class="stack" aria-labelledby="rvH"><h2 class="sub" id="rvH">Review</h2><ol class="stack" data-s="list">' + review + '</ol>' +
          '<p class="note">Each answer is marked right or wrong. The correct option isn’t shown, but every explanation is.</p></section>' +
      '</div></main>' +
      '<div class="bar-foot"><div class="col">' +
        '<a class="btn line lg" href="#/m/' + esc(mod.id) + '/q/' + esc(it.id) + '/new">Retake</a>' +
        '<a class="btn orange lg wider" href="' + esc(nextHref) + '">' + esc(nextLabel) + '</a>' +
      '</div></div>',
      { title:'Your result', at });
  }

  // ==================================================================
  // Checkpoint (gate)
  // ==================================================================
  function checkpointView(mod, e){
    const it = e.it, open = mod.checkpointOpen, q = qState(mod, it);
    const nextMod = mod.number >= S.totalModules ? 'your certification' : 'Module ' + (mod.number + 1);
    if (EXAM_ON && !EXS) { const at = location.hash; loadExs().then(() => { if (location.hash === at && EXS) checkpointView(mod, e); }); }
    const ex = exOf(mod, it), lim = ex && ex.timeLimit;
    let body;
    if (!open) {
      const reqs = lessonsOf(mod).filter(x => x.it.quiz).map(x => ({ ok:quizPassed(mod, x.it), text:'Pass ' + quizLabel(x), href:quizHref(mod, x.it) }));
      const drill = entries(mod).find(x => x.it.type === 'assignment');
      if (drill) { const s = sub(mod, drill.it); reqs.push({ ok:!!(s && s.submittedAt), text:'Submit the written drill', href:'#/m/' + mod.id + '/a/' + drill.it.id }); }
      const left = reqs.filter(x => !x.ok);
      body = '<section class="card stack" aria-labelledby="reqH"><h2 class="sub" id="reqH">Opens when you’ve done all of this</h2>' +
        '<p class="note">' + (reqs.length - left.length) + ' of ' + reqs.length + ' done</p><ul class="checklist">' +
        reqs.map(x => '<li class="' + (x.ok ? 'yes' : '') + '"><span class="ic" aria-hidden="true">' + (x.ok ? IC.check : '') + '</span>' +
          (x.ok ? '<span><span class="vh">Done: </span>' + esc(x.text) + '</span>' : '<a href="' + esc(x.href) + '"><span class="vh">Not done yet: </span>' + esc(x.text) + '</a>') + '</li>').join('') + '</ul></section>';
      body += '</div></main><div class="bar-foot"><div class="col"><a class="btn dark lg go" href="' + esc(left[0] ? left[0].href : '#/m/' + mod.id) + '"><span>' + esc(left[0] ? 'Next: ' + left[0].text : 'Back to the module') + '</span>' + IC.next + '</a></div></div>';
    } else {
      body = '<p class="lead" data-s="fs15">' + plural(qCount(it), 'mixed question') + ' from the whole module. Get ' + needCount(passMark(it), qCount(it)) + ' of ' + qCount(it) + ' right (' + passMark(it) + '%) to unlock ' + nextMod + '. Retake it as often as you like.' +
        (lim ? ' You have ' + plural(lim, 'minute') + ' once you start. The clock keeps running if you leave, and questions you haven’t answered when it runs out count as wrong.' : '') + '</p>' +
        (q.latest ? '<section class="card stack"><span class="label">Your last try</span><p data-s="p15"><b>' + q.latest.score + '%</b> · ' + (q.latest.passed ? 'Passed' : quizPassed(mod, it) ? 'Under the mark, but you’ve already passed' : 'Not passed yet') + ' · ' + when(q.latest.finishedAt) + '</p><a href="#/m/' + esc(mod.id) + '/r/' + esc(q.latest.id) + '">See that result</a></section>' : '') +
        '</div></main><div class="bar-foot"><div class="col"><a class="btn dark lg" href="#/m/' + esc(mod.id) + '/q/' + esc(it.id) + (q.open ? '' : q.latest ? '/new' : '') + '">' +
        (q.open ? 'Continue the checkpoint (' + q.open.answered + ' of ' + qCount(it) + ' answered)' : q.latest ? 'Take it again' : 'Start the checkpoint') + '</a></div></div>';
    }
    if (S.isAdmin && EXAM_ON) {
      const opts = [0, 10, 15, 20, 30, 45, 60, 90].map(n => '<option value="' + n + '"' + ((lim || 0) === n ? ' selected' : '') + '>' + (n ? n + ' minutes' : 'No time limit') + '</option>').join('');
      body = body.replace('</div></main>', '<section class="card stack ex-set" aria-labelledby="exH"><h2 class="sub" id="exH">Exam settings</h2>' +
        '<p class="note">Only you see this. Questions are drawn fresh and the answer order is shuffled on every try already.</p>' +
        '<label class="field-lbl" for="exLim">Time limit</label><select id="exLim">' + opts + '</select>' +
        '<div><button class="btn line" type="button" data-act="exSave">Save settings</button></div></section></div></main>');
    }
    mount(header({ back:'#/m/' + mod.id, backLabel:'Back to Module ' + mod.number, ctx:'Module ' + mod.number, title:'Checkpoint' }) +
      '<main id="main" class="col"><div class="page gate has-bar">' +
        thumbOf(mod, it, open ? 'hero-img' : 'faded') +
        '<span class="label o">Checkpoint · ' + plural(qCount(it), 'question') + ' · ' + passText(it) + (lim ? ' · ' + lim + ' min' : '') + '</span>' +
        '<h1 class="display" data-s="fs30">' + esc(it.title) + '</h1>' +
        (open ? '' : '<p class="lead" data-s="fs15">' + IC.lock.replace('<svg', '<svg width="16" height="16" data-s="va"') + ' Locked for now. Pass every lesson quiz and submit the written drill to open it.</p>') +
        body,
      { title:'Checkpoint', acts:{ exSave: async b => {
        const n = +$('exLim').value || null;
        b.setAttribute('aria-busy', 'true');
        try { EXS = await rpc('course_exam_settings_set', { p_course:'acq', p_module:mod.id, p_item:it.id, p_minutes:n, p_shuffle:false }) || {}; }
        catch(err){ b.removeAttribute('aria-busy'); toast(errText(err)); return; }
        toast(n ? 'Saved. New tries get ' + n + ' minutes.' : 'Saved. No time limit.');
        checkpointView(mod, e);
      } } });
  }

  // ==================================================================
  // Written drill
  // ==================================================================
  function assignmentView(mod, e){
    const it = e.it, tasks = it.tasks || [];
    const s = sub(mod, it) || { status:null, answers:{} };
    const lsKey = 'ap-draft:' + (user && user.id) + ':' + key(mod, it);
    let answers = Object.assign({}, s.answers || {});
    // A draft kept on this phone that never reached the server wins over an older server copy
    try { const loc = JSON.parse(localStorage.getItem(lsKey) || 'null'); if (loc && (!s.updatedAt || loc.at > Date.parse(s.updatedAt)) && s.status !== 'approved') answers = Object.assign(answers, loc.answers); } catch(err){}
    const ro = s.status === 'approved';
    const statusBox = !s.status ? '' :
      s.status === 'approved' ? '<div class="status ok" role="status"><b>Approved</b><p>Amr approved your drill ' + when(s.reviewedAt) + '.</p>' + (s.comment ? '<p class="cm">' + esc(s.comment) + '</p>' : '') + '</div>' :
      s.status === 'submitted' ? '<div class="status ok" role="status"><b>Submitted</b><p>Sent ' + when(s.lastSubmittedAt) + '. Amr will review it. You can still change your answers and submit again.</p></div>' :
      s.status === 'needs_changes' ? '<div class="status warm" role="status"><b>Needs changes</b><p>Amr sent it back ' + when(s.reviewedAt) + ' with this note:</p><p class="cm">' + esc(s.comment || '') + '</p><p>Fix your answers, then submit again.</p></div>' :
      s.submittedAt ? '<div class="status neutral" role="status"><b>Changed since you submitted</b><p>Submit again so Amr sees the new version.</p></div>' : '';
    const fileBox = '<section class="task upload" aria-labelledby="upH"><span class="label">File</span><h2 class="sub" id="upH">' + esc(it.attachTemplate ? 'Your filled-in ' + it.attachTemplate.replace(/^CRM/, 'CRM') : 'Attach a file') + '</h2>' +
      '<p class="note">PDF, image, Word or Excel, up to 10 MB. One file; a new one replaces the old.</p>' +
      (s.fileName ? '<div class="fname">' + IC.file + '<span>' + esc(s.fileName) + '</span></div>' : '') +
      (ro ? '' : '<div class="acts"><label class="btn line"><input type="file" class="vh" id="upFile" accept=".pdf,.png,.jpg,.jpeg,.webp,.heic,.gif,.doc,.docx,.xls,.xlsx,application/pdf,image/*">' + (s.fileName ? 'Replace file' : 'Choose a file') + '</label>' +
        (s.fileName ? '<button class="btn line" type="button" data-act="rmfile">Remove</button>' : '') + '</div><p class="err" id="upErr" role="alert"></p>') + '</section>';
    mount(header({ back:'#/m/' + mod.id, backLabel:'Back to Module ' + mod.number, ctx:'Module ' + mod.number, title:'Written drill' }) +
      '<main id="main" class="col">' + thumbOf(mod, it, 'banner') +
      '<div class="page has-bar">' +
        '<div class="stack" data-s="g8"><span class="label o">Assignment · ' + plural(tasks.length, 'task') + ' · Reviewed by Amr</span><h1 data-s="h22">' + esc(it.title) + '</h1>' +
        '<p class="lead" data-s="fs15">' + esc(it.instructions || '') + '</p></div>' +
        statusBox + '<div id="fbBox"></div>' +
        '<ol class="stack" data-s="list12">' + tasks.map((t, i) =>
          '<li class="task"><span class="label">Task ' + (i + 1) + ' of ' + tasks.length + '</span><p id="t' + (i + 1) + '">' + MD.inline(t) + '</p>' +
          '<label class="field-lbl" for="a' + (i + 1) + '">Your answer</label>' +
          '<textarea id="a' + (i + 1) + '" data-n="' + (i + 1) + '" aria-describedby="t' + (i + 1) + '" rows="5"' + (ro ? ' readonly' : '') + '>' + esc(answers[String(i + 1)] || '') + '</textarea></li>').join('') + '</ol>' +
        fileBox +
        '<p class="save-state" id="saveState" aria-live="polite"></p><p class="err" id="subErr" role="alert"></p>' +
      '</div></main>' +
      (ro ? '' : '<div class="bar-foot"><div class="col"><button class="btn line lg" type="button" data-act="save">Save draft</button><button class="btn orange lg wider" type="button" data-act="submitDrill" id="subBtn"' + (s.status === 'submitted' ? ' disabled' : '') + '>' + (s.status === 'submitted' ? 'Submitted ✓' : s.submittedAt ? 'Submit again' : 'Submit for review') + '</button></div></div>'),
      { title:'Written drill', acts:{
        save: async b => { b.setAttribute('aria-busy', 'true'); await save(false); b.removeAttribute('aria-busy'); },
        submitDrill: async b => {
          const missing = tasks.map((t, i) => i + 1).filter(n => !(collect()[String(n)] || '').trim());
          if (missing.length) { $('subErr').textContent = 'Answer every task before you submit. Still empty: task ' + missing.join(', ') + '.'; $('a' + missing[0]).focus(); return; }
          b.setAttribute('aria-busy', 'true');
          const ok = await save(true);
          b.removeAttribute('aria-busy');
          if (ok) { toast('Submitted for review'); await refresh().catch(() => {}); assignmentView(mod, e); }
        },
        rmfile: async b => {
          b.setAttribute('aria-busy', 'true');
          try {
            const old = (sub(mod, it) || {}).filePath;
            await rpc('course_set_file', { p_module:mod.id, p_item:it.id, p_path:null, p_name:null });
            if (old) await db.storage.from('course').remove([old]);
            await refresh(); assignmentView(mod, e); toast('File removed');
          } catch(err){ b.removeAttribute('aria-busy'); toast(errText(err)); }
        }
      } });
    loadFeedback(mod, it);
    if (ro) return;
    const collect = () => { const o = {}; appEl.querySelectorAll('textarea[data-n]').forEach(t => o[t.dataset.n] = t.value); return o; };
    let timer = null, dirty = false;
    async function save(submit){
      clearTimeout(timer);
      const a = collect();
      try { localStorage.setItem(lsKey, JSON.stringify({ at:Date.now(), answers:a })); } catch(err){}
      $('saveState').textContent = submit ? 'Submitting…' : 'Saving…'; $('subErr').textContent = '';
      try {
        await rpc('course_save_answers', { p_module:mod.id, p_item:it.id, p_answers:a, p_submit:submit });
        dirty = false;
        try { localStorage.removeItem(lsKey); } catch(err){}
        $('saveState').textContent = submit ? '' : 'Draft saved ' + new Date().toLocaleTimeString('en-US', { hour:'numeric', minute:'2-digit' });
        if (!submit) refresh().catch(() => {});
        return true;
      } catch(err){
        $('saveState').textContent = 'Not saved yet. It’s kept on this device and will save when you’re back online.';
        if (submit) $('subErr').textContent = errText(err);
        return false;
      }
    }
    onInput = ev => {
      if (!ev.target.matches('textarea[data-n]')) return;
      dirty = true; $('saveState').textContent = 'Editing…';
      const sb = $('subBtn'); if (sb && sb.disabled) { sb.disabled = false; sb.textContent = 'Submit again'; }
      try { localStorage.setItem(lsKey, JSON.stringify({ at:Date.now(), answers:collect() })); } catch(err){}
      clearTimeout(timer); timer = setTimeout(() => save(false), 1500);
    };
    window.addEventListener('pagehide', () => { if (dirty) save(false); }, { once:true });
    $('upFile').addEventListener('change', async ev => {
      const f = ev.target.files[0]; if (!f) return;
      $('upErr').textContent = '';
      if (f.size > 10 * 1024 * 1024) { $('upErr').textContent = 'That file is over 10 MB. Try a smaller one, or save it as a PDF.'; return; }
      if (!/\.(pdf|png|jpe?g|webp|heic|heif|gif|docx?|xlsx?)$/i.test(f.name)) { $('upErr').textContent = 'Use a PDF, an image, or a Word or Excel file.'; return; }
      if (dirty) await save(false);
      $('saveState').textContent = 'Uploading ' + f.name + '…';
      const safe = f.name.replace(/[^\w.\-]+/g, '_').slice(-80);
      const path = 'uploads/' + user.id + '/' + it.id + '/' + Date.now() + '-' + safe;
      const old = (sub(mod, it) || {}).filePath;
      const up = await db.storage.from('course').upload(path, f, { contentType:f.type || undefined, upsert:false });
      if (up.error) { $('saveState').textContent = ''; $('upErr').textContent = /size|large/i.test(up.error.message || '') ? 'That file is over 10 MB.' : /mime|type/i.test(up.error.message || '') ? 'That kind of file isn’t allowed. Use a PDF, an image, or a Word or Excel file.' : 'The upload didn’t work. Check your connection and try again.'; return; }
      try {
        await rpc('course_set_file', { p_module:mod.id, p_item:it.id, p_path:path, p_name:f.name });
        if (old && old !== path) db.storage.from('course').remove([old]);
        await refresh(); assignmentView(mod, e); toast('File attached');
      } catch(err){ $('saveState').textContent = ''; $('upErr').textContent = errText(err); }
    });
  }

  // ==================================================================
  // Locked module
  // ==================================================================
  function lockedView(n){
    const m = S.modules.find(x => x.number === n), prev = S.modules.find(x => x.number === n - 1);
    const prevOpen = prev && prev.open;
    const p = prevOpen ? progressOf(prev) : null;
    mount(header({ back:'#/', backLabel:'Back to course home', title:'Module ' + n }) +
      '<main id="main" class="col"><div class="page gate">' +
        '<div class="lock-big" aria-hidden="true">' + IC.lock + '</div>' +
        '<span class="label">Module ' + n + ' of ' + S.totalModules + ' · Locked</span>' +
        '<h1 class="display">' + esc(m ? m.title : 'Module ' + n) + '</h1>' +
        '<p class="lead" data-s="fs15">' + (m && m.drip ? 'This module opens on ' + esc(m.drip) + '.' : prevOpen ? 'Unlocks after the Module ' + (n - 1) + ' checkpoint. Pass it at 85% or higher and this module opens.' :
          'Unlocks after the Module ' + (n - 1) + ' checkpoint. Modules open one at a time, in order.') + (m ? '' : ' Its lessons haven’t been added yet.') + '</p>' +
        (m && m.description ? '<p class="lead">' + esc(m.description) + '</p>' : '') +
        (p ? '<section class="card stack"><span class="label">Module ' + (n - 1) + ' so far</span><div class="row">' + bar(pct(p.done, p.total)) + '<span class="small muted">' + p.done + ' of ' + p.total + '</span></div>' +
          '<a class="btn dark go" href="#/m/' + esc(prev.id) + '"><span>Go to Module ' + (n - 1) + '</span>' + IC.next + '</a></section>' : '') +
      '</div></main>', { title:'Module ' + n });
  }

  // ==================================================================
  // Install (Android button, iPhone steps)
  // ==================================================================
  let deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredPrompt = e; if (/^#?\/?$/.test(location.hash.replace('#', '')) || location.hash === '#/install') route(); });
  window.addEventListener('appinstalled', () => { deferredPrompt = null; toast('Installed. Open it from your home screen.'); });
  const standalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  async function promptInstall(){
    if (!deferredPrompt) { location.hash = '#/install'; return; }
    deferredPrompt.prompt();
    const c = await deferredPrompt.userChoice.catch(() => null);
    deferredPrompt = null;
    if (c && c.outcome === 'accepted') toast('Installing…');
    route();
  }
  function installSteps(){
    if (standalone()) return '<p class="lead">You’re using the installed app.</p>';
    if (deferredPrompt) return '<p class="lead">Add the course to your home screen. It opens full screen, like an app.</p><div class="acts"><button class="btn orange" type="button" data-act="install">Install the app</button></div>';
    if (isIOS()) return '<p class="lead">On iPhone, add it from Safari:</p><ol><li>Tap the Share button ' + IC.share.replace('<svg', '<svg class="share"') + ' at the bottom of Safari.</li><li>Scroll down and tap <b>Add to Home Screen</b>.</li><li>Tap <b>Add</b>. The course opens from its own icon, full screen.</li></ol><p class="note">In another browser on iPhone, open amrabdelgawad.site/course in Safari first.</p>';
    return '<p class="lead">On Android, open this page in Chrome. Tap the menu (three dots), then <b>Install app</b> or <b>Add to Home screen</b>.</p>';
  }
  function installCard(){
    let no = false; try { no = localStorage.getItem('ap-install-no') === '1'; } catch(e){}
    if (standalone() || no) return '';
    if (!deferredPrompt && !isIOS()) return '';
    return '<section class="card install" aria-labelledby="instH"><h2 class="sub" id="instH">Put the course on your home screen</h2>' + installSteps() +
      '<button class="link-btn" type="button" data-act="installNo" data-s="start">Not now</button></section>';
  }
  function installView(){
    mount(header({ back:'#/', backLabel:'Back to course home', title:'Install the app' }) +
      '<main id="main" class="col"><div class="page"><h1 class="display">On your home screen</h1><section class="card install">' + installSteps() + '</section></div></main>',
      { title:'Install', acts:{ install: () => promptInstall() } });
  }

  // ==================================================================
  // Menu
  // ==================================================================
  function openMenu(){
    const d = document.createElement('dialog');
    d.className = 'sheet'; d.setAttribute('aria-label', 'Course menu');
    d.innerHTML = '<div class="in"><div class="who"><b>' + esc((S.me && S.me.name) || (user && user.email) || '') + '</b><span>' + esc(user ? user.email : '') + '</span></div>' +
      '<a class="mi" href="#/">' + IC.home + 'Course home</a>' +
      (S.isAdmin ? '<a class="mi" href="#/admin">' + IC.users + 'Admin<span class="cnt" id="menuCnt"></span></a>' : '') +
      (standalone() ? '' : '<a class="mi" href="#/install">' + IC.install + 'Install the app</a>') +
      '<a class="mi" href="/app/">' + IC.app + 'Talents app</a>' +
      '<button class="mi" type="button" data-m="out">' + IC.out + 'Sign out</button>' +
      '<button class="mi" type="button" data-m="close">' + IC.close + 'Close</button></div>';
    document.body.appendChild(d);
    d.addEventListener('click', async e => {
      if (e.target === d) return d.close();
      const b = e.target.closest('a,[data-m]'); if (!b) return;
      if (b.dataset.m === 'out') { d.close(); await db.auth.signOut(); S = null; return start(); }
      d.close();
    });
    d.addEventListener('close', () => d.remove());
    d.showModal();
    if (S.isAdmin && window.CourseAdmin) window.CourseAdmin.waiting().then(n => { const c = d.querySelector('#menuCnt'); if (c && n) c.outerHTML = chip(n + ' waiting', 'warm').replace('class="chip', 'class="cnt chip'); }).catch(() => {});
  }

  // ==================================================================
  // Sign in, authenticator, no access
  // ==================================================================
  function signInView(err){
    mount('<main id="main" class="signin"><div class="box">' +
      '<div class="brand-mark" aria-hidden="true">AP</div>' +
      '<div class="stack" data-s="g6"><h1 class="display" data-s="fs34">Acquisitions Playbook</h1><p class="lead">Sign in with the email and password you use for the Talents app.</p></div>' +
      '<form id="signForm" novalidate><label>Email<input type="email" id="em" autocomplete="username" inputmode="email" required></label>' +
      '<label>Password<input type="password" id="pw" autocomplete="current-password" required></label>' +
      '<p class="err" id="signErr" role="alert">' + esc(err || '') + '</p>' +
      '<button class="btn dark lg" type="submit" id="signBtn">Sign in</button></form>' +
      '<p class="note">Forgot your password, or new here? Ask Amr for a sign-in link.</p></div></main>', { title:'Sign in' });
    $('signForm').addEventListener('submit', async e => {
      e.preventDefault();
      const em = $('em').value.trim(), pw = $('pw').value;
      if (!em.includes('@')) { $('signErr').textContent = 'Enter your email address.'; $('em').focus(); return; }
      if (!pw) { $('signErr').textContent = 'Enter your password.'; $('pw').focus(); return; }
      $('signBtn').setAttribute('aria-busy', 'true');
      const { error } = await db.auth.signInWithPassword({ email:em, password:pw });
      $('signBtn').removeAttribute('aria-busy');
      if (error) { $('pw').value = ''; $('signErr').textContent = /invalid/i.test(error.message) ? 'That email and password don’t match.' : /banned/i.test(error.message) ? 'Your access was switched off. Ask Amr if that’s a mistake.' : 'Couldn’t sign in. Check your connection and try again.'; return; }
      start();
    });
  }
  function mfaView(factors){
    mount('<main id="main" class="signin"><div class="box"><div class="brand-mark" aria-hidden="true">AP</div>' +
      '<div class="stack" data-s="g6"><h1 class="display" data-s="fs30">Authenticator code</h1><p class="lead">Enter the 6-digit code from your authenticator app.</p></div>' +
      '<form id="mfaForm" novalidate><label>Code<input type="text" id="code" inputmode="numeric" autocomplete="one-time-code" maxlength="8" required></label>' +
      '<p class="err" id="mfaErr" role="alert"></p><button class="btn dark lg" type="submit" id="mfaBtn">Continue</button></form>' +
      '<button class="link-btn" type="button" data-act="out" data-s="start">Sign out</button></div></main>',
      { title:'Authenticator code', acts:{ out: async () => { await db.auth.signOut(); start(); } } });
    $('code').focus();
    $('mfaForm').addEventListener('submit', async e => {
      e.preventDefault();
      const code = $('code').value.replace(/\D/g, '');
      if (code.length !== 6) { $('mfaErr').textContent = 'Enter the 6-digit code from your app.'; return; }
      $('mfaBtn').setAttribute('aria-busy', 'true');
      const { error } = await db.auth.mfa.challengeAndVerify({ factorId:factors[0].id, code });
      $('mfaBtn').removeAttribute('aria-busy');
      if (error) { $('mfaErr').textContent = 'That code didn’t work. Codes change every 30 seconds, so try the one showing now.'; $('code').select(); return; }
      start();
    });
  }
  function noAccessView(){
    mount('<main id="main" class="signin"><div class="box"><div class="brand-mark" aria-hidden="true">AP</div>' +
      '<h1 class="display" data-s="fs30">Not on the course yet</h1>' +
      '<p class="lead">You’re signed in as ' + esc(user.email) + ', but this account doesn’t have the Acquisitions course. Ask Amr to switch it on for you.</p>' +
      '<a class="btn line lg" href="/app/">Go to the Talents app</a><button class="link-btn" type="button" data-act="out" data-s="start">Sign out</button></div></main>',
      { title:'No access', acts:{ out: async () => { await db.auth.signOut(); start(); } } });
  }

  // ==================================================================
  // Router
  // ==================================================================
  async function route(){
    if (!S) return;
    const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
    if (parts[0] === 'admin') {
      if (!S.isAdmin || !window.CourseAdmin) { location.hash = '#/'; return; }
      return window.CourseAdmin.route(parts.slice(1));
    }
    if (parts[0] === 'install') return installView();
    if (parts[0] === 'drill') return window.CourseExtras ? window.CourseExtras.drill() : homeView();
    if (parts[0] === 'locked') return lockedView(parseInt(parts[1], 10) || 2);
    if (parts[0] === 'm') {
      const mod = MOD(parts[1]);
      if (!mod) return msgView('That module isn’t here.', { header:header({ back:'#/', title:'Not found' }), link:['#/', 'Course home'] });
      if (!mod.open) return lockedView(mod.number);
      if (!parts[2]) return moduleView(mod);
      if (parts[2] === 'r') return resultView(mod, parts[3]);
      const e = find(mod, parts[3]);
      if (!e) return msgView('That lesson isn’t here.', { header:header({ back:'#/m/' + mod.id, title:'Not found' }), link:['#/m/' + mod.id, 'Back to Module ' + mod.number] });
      if (parts[2] === 'l' && e.it.type === 'lesson') return lessonView(mod, e);
      if (parts[2] === 'q' && e.it.quiz) {
        if (e.it.type === 'checkpoint' && !mod.checkpointOpen) { location.replace('#/m/' + mod.id + '/c/' + e.it.id); return; }
        if (Q && Q.attempt && Q.e.it.id === e.it.id && parts[4] !== 'new') return questionView();
        const openTry = qState(mod, e.it).open;
        // Start over only asks when there are answers to give up; an empty unfinished try is simply resumed
        if (parts[4] === 'new' && openTry && openTry.answered > 0 && parts[5] !== 'ok') return startOverView(mod, e);
        return quizStart(mod, e, parts[4] === 'new' && !(openTry && openTry.answered === 0));
      }
      if (parts[2] === 'c' && e.it.type === 'checkpoint') return checkpointView(mod, e);
      if (parts[2] === 'a' && e.it.type === 'assignment') return assignmentView(mod, e);
      return moduleView(mod);
    }
    homeView();
  }
  window.addEventListener('hashchange', () => { if (!/\/q\//.test(location.hash)) Q = null; route(); });

  async function start(){
    const { data:{ session } } = await db.auth.getSession();
    if (!session) { user = null; return signInView(); }
    user = session.user;
    try {
      const { data:aal } = await db.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aal && aal.nextLevel === 'aal2' && aal.currentLevel !== 'aal2') {
        const { data:f } = await db.auth.mfa.listFactors();
        const apps = ((f && f.totp) || []).filter(x => x.status === 'verified');
        if (apps.length) return mfaView(apps);
      }
    } catch(e){}
    try { await Promise.all([loadState(), inkStore.start(user.id)]); }
    catch(e){
      if (/no access/.test(e.message || '')) return noAccessView();
      if (/JWT|expired|401/.test(e.message || '')) { await db.auth.signOut(); return signInView('Please sign in again.'); }
      return msgView(errText(e), { retry:true });
    }
    lastRoute = '';
    route();
  }

  // What admin.js needs
  window.CourseApp = { db, rpc, esc, IC, header, mount, msgView, chip, bar, pct, plural, when, dateTime, toast, errText, img, contentPath,
    get S(){ return S; }, get user(){ return user; }, refresh, loadState, entries, heading, inGroupLabel, shortLabel, hydrateImages };

  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  start();
})();
