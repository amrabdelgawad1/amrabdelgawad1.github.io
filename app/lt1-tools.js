// Round LT1 (Dec 15 2026): Study tools, one page in the portal for learners (#studytools/<tab>). Ideas 31 to 51 of Amr's list.
//   home       learner dashboard (45): minutes studied, streak, certificates, next live session, office hours, your group (46)
//   placement  placement test (31): 12 questions, then which course to start with and where
//   paths      career paths (32): caller to closer, and running your own deals
//   glossary   one glossary across your open courses (34), English and Arabic (Arabic from the course or the nightly fill)
//   cards      flashcards across your open courses (33), spaced repetition (1, 3, 7, 14, 30 days)
//   scripts    script cards you can copy (36), from Scripts and objections
//   board      weekly AI roleplay leaderboard (38), first names, best score this week (Cairo week)
//   badges     badges for streaks, modules, drills, certificates, roleplay and peer reviews (39)
//   saved      Save for later list (43), from the button on every lesson part
//   notes      all your highlights and notes from every course, to print or save as PDF (42)
//   live       live session calendar with replays (47); Amr adds them and can ring the bell for learners (inside the portal only)
//   office     office hours booking (48), inside the portal only; Amr adds the open times
//   peer       peer review (49): share one of your practice calls; others score it 1 to 5 and leave a note. Only what you share is
//              shown: the title, your question, the recording or the roleplay transcript. Your private notes never are.
//   dial       practice dial sheet with made-up leads (50): log each call, then practice the hard ones with AI roleplay
//   trailers   (Amr) a trailer link per course (44), shown as Watch trailer on the Learning Hub cards
// Also: window.LT1.searchItems() feeds every course lesson into the portal search (51), see team-plus.js.
// Database: Round LT1 migration (learn_bookmarks, learn_study_time, learn_placement, learn_trailers, live_sessions, office_slots,
//   peer_shares, peer_feedback, learn_glossary, lt_my_stats, rp_week_board, office_*, peer_*, live_tell, lt_scripts).
(function(){
  'use strict';
  const PX = window.PX;
  if (!PX) return;
  const { T, esc, safe, isOwner, plural, card, empty, failed, pill, table, tr } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const uid = () => (T().user || {}).id;
  const Z = 'Africa/Cairo';

  // ---------- courses ----------
  const COURSES = {
    acq:{ name:'Real Estate Acquisitions', short:'Acquisitions', href:'/course/', key:'course' },
    cold:{ name:'The Cold Calling Playbook', short:'Cold Calling', href:'/app/cold/', key:'cold', player:true },
    lead:{ name:'The Lead Management Playbook', short:'Lead Management', href:'/app/lead/', key:'lead', player:true },
    hts:{ name:'High-Ticket Sales', short:'High-Ticket Sales', href:'/app/hts/', key:'hts' },
    dsp:{ name:'Real Estate Dispositions', short:'Dispositions', href:'/app/dispo/', key:'dsp', player:true },
    own:{ name:'Wholesaling Your Own Deals', short:'Own Deals', href:'/app/own/', key:'own', player:true },
    mkt:{ name:'Marketing', short:'Marketing', href:'/app/course/', key:'mkt', player:true },
    psy:{ name:'Psychology and Therapy', short:'Psychology', href:'/app/psychology/', key:'psy' }
  };
  const cname = id => (COURSES[id] || {}).short || id || 'All courses';
  const access = {};
  async function canOpen(id){
    if (isOwner()) return true;
    if (id in access) return access[id];
    const c = COURSES[id]; if (!c) return false;
    const r = id === 'acq' ? await safe(db().rpc('course_has_access')) : await safe(db().rpc('learn_can_open', { p_course:c.key }));
    return (access[id] = r.data === true);
  }
  async function openList(){ const ids = Object.keys(COURSES); const ok = await Promise.all(ids.map(canOpen)); return ids.filter((_, i) => ok[i]); }

  // ---------- course content (the same device copy the course player keeps) ----------
  const mem = {};
  async function content(id){
    if (mem[id]) return mem[id];
    const c = COURSES[id]; if (!c || !c.player) return null;
    const b = db().storage.from('course-content'), name = 'content.json';
    let text = null;
    try {
      const l = await b.list(c.key, { search:name }), f = ((l && l.data) || []).find(x => x.name === name);
      const stamp = f ? (f.updated_at || (f.metadata || {}).lastModified || '') : '';
      let cache = null; try { cache = await caches.open('course-content-v1'); } catch(e) {}
      const k = '/_course-cache/' + c.key + '/' + name + '/' + encodeURIComponent(stamp);
      if (cache && stamp) { const hit = await cache.match(k); if (hit) text = await hit.text(); }
      if (!text) {
        const x = await b.download(c.key + '/' + name + (stamp ? '?v=' + encodeURIComponent(stamp) : ''));
        if (x.error || !x.data) return null;
        text = await x.data.text();
        if (cache && stamp) { try { (await cache.keys()).filter(r => r.url.includes('/_course-cache/' + c.key + '/' + name + '/')).forEach(r => cache.delete(r)); await cache.put(k, new Response(text, { headers:{ 'Content-Type':'application/json' } })); } catch(e) {} }
      }
      return (mem[id] = JSON.parse(text));
    } catch(e) { return null; }
  }
  const strip = h => String(h || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
  function eachPart(C, fn){
    Object.values(C.modules || {}).forEach(m => (m.parts || []).forEach((p, i) => fn(m, p, i)));
  }

  // glossary terms from every open player course, with Arabic from the course where it has it, else from learn_glossary
  let glossCache = null;
  async function glossary(){
    if (glossCache) return glossCache;
    const ids = (await openList()).filter(id => COURSES[id].player), out = [];
    const [contents, g] = await Promise.all([Promise.all(ids.map(content)), safe(db().from('learn_glossary').select('key,term_ar,def_ar').limit(5000))]);
    const ar = {}; (g.data || []).forEach(r => ar[r.key] = r);
    const seen = new Set();
    ids.forEach((id, n) => {
      const C = contents[n]; if (!C) return;
      const A = (C.ar && C.ar.modules) || {};
      eachPart(C, (m, p, i) => (p.terms || []).forEach(([term, def], j) => {
        const key = id + '|' + String(term).toLowerCase().trim().slice(0, 200);
        if (seen.has(key)) return; seen.add(key);
        const a = ((((A[m.id] || {}).parts || [])[i] || {}).terms || [])[j];
        const r = ar[key] || {};
        out.push({ key, course:id, term:String(term), def:String(def), term_ar:(a && a[0]) || r.term_ar || '', def_ar:(a && a[1]) || r.def_ar || '',
          where:'M' + m.n + '.' + (i + 1), href:COURSES[id].href + '#/' + m.id + '/' + (i + 1) });
      }));
    });
    out.sort((a, b) => a.term.localeCompare(b.term));
    return (glossCache = out);
  }

  // ---------- small helpers ----------
  const when = (d, o) => { try { return new Date(d).toLocaleString('en-US', Object.assign({ timeZone:Z, weekday:'short', month:'short', day:'numeric', hour:'numeric', minute:'2-digit', hour12:true }, o || {})); } catch(e) { return ''; } };
  const dayOnly = d => { try { return new Date(String(d).length === 10 ? d + 'T12:00:00Z' : d).toLocaleDateString('en-US', { timeZone:Z, weekday:'short', month:'short', day:'numeric' }); } catch(e) { return ''; } };
  const cairoDay = (t = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone:Z, year:'numeric', month:'2-digit', day:'2-digit' }).format(t);
  // a date and time typed as Cairo time, to a UTC ISO string (handles Egypt's summer time)
  function cairoToIso(day, time){
    const [y, mo, d] = day.split('-').map(Number), [h, mi] = time.split(':').map(Number);
    let guess = Date.UTC(y, mo - 1, d, h, mi) - 2 * 3600e3;
    for (let k = 0; k < 2; k++) {
      const p = new Intl.DateTimeFormat('en-US', { timeZone:Z, hourCycle:'h23', year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit' }).formatToParts(new Date(guess));
      const g = t => +p.find(x => x.type === t).value, shown = Date.UTC(g('year'), g('month') - 1, g('day'), g('hour') % 24, g('minute'));
      guess += Date.UTC(y, mo - 1, d, h, mi) - shown;
    }
    return new Date(guess).toISOString();
  }
  const mins = m => { m = +m || 0; return m >= 60 ? Math.floor(m / 60) + 'h ' + (m % 60) + 'm' : m + ' min'; };
  const btn = (label, attrs, ghost) => '<button type="button" class="p-btn' + (ghost ? ' is-ghost' : '') + '" ' + attrs + '>' + esc(label) + '</button>';
  const note = (el, t) => { if (el) el.textContent = t; };
  const errMsg = e => (e && e.message) || 'Something went wrong. Try again.';
  async function notes(tool, fallback){
    const r = await safe(db().from('learn_notes').select('data').eq('user_id', uid()).eq('course', 'tools').eq('tool', tool).maybeSingle());
    const d = r.data && r.data.data; return (d && 'v' in d ? d.v : d) || fallback;
  }
  function saveNotes(tool, data){
    return safe(db().from('learn_notes').upsert({ user_id:uid(), course:'tools', tool, data:{ v:data, at:Date.now() }, updated_at:new Date().toISOString() }));
  }

  const TABS = [
    ['home', 'Overview'], ['placement', 'Placement test'], ['paths', 'Career paths'], ['glossary', 'Glossary'], ['cards', 'Flashcards'],
    ['scripts', 'Script cards'], ['board', 'Roleplay leaderboard'], ['badges', 'Badges'], ['saved', 'Saved for later'], ['notes', 'Notes export'],
    ['live', 'Live sessions'], ['office', 'Office hours'], ['peer', 'Peer review'], ['dial', 'Practice dial sheet'], ['trailers', 'Course trailers', true]
  ];
  const BLURB = {
    placement:'Answer 12 questions and get the course to start with.', paths:'The order to take the courses in for the job you want.', glossary:'Every key term from your courses in one place, English and Arabic.',
    cards:'Flashcards from all your courses. Cards you miss come back sooner.', scripts:'Scripts and objection answers you can copy in one tap.', board:'Best AI roleplay score this week.',
    badges:'Streaks, modules, drills, certificates and practice calls.', saved:'Lesson parts you saved to come back to.', notes:'Your highlights and notes from every course, ready to print.',
    live:'Upcoming live sessions and replays.', office:'Book a short call with Amr inside the portal.', peer:'Share a practice call and review others.', dial:'Made-up leads to practice your dial flow.'
  };

  V.studytools = { title:'Study tools', sec:'hub', async open(el, ok){
    const tab = (location.hash.split('/')[1] || 'home'), owner = isOwner();
    const tabs = TABS.filter(t => !t[2] || owner);
    const cur = tabs.find(t => t[0] === tab) ? tab : 'home';
    el.innerHTML = '<div class="p-wrap px lt1"><nav class="lp-crumb" aria-label="Breadcrumb"><a href="/app/learn/">Learning Hub</a><span>/</span><span>Study tools</span></nav>' +
      '<section class="p-hero"><div><span class="p-hero-bar"></span><span class="p-hero-kick">Learning</span><h1>' + esc((tabs.find(t => t[0] === cur) || [])[1] === 'Overview' ? 'Study tools' : (tabs.find(t => t[0] === cur) || [])[1]) + '</h1><p>' + esc(cur === 'home' ? 'Your study time, what is next, and every learning tool in one place.' : BLURB[cur] || '') + '</p></div></section>' +
      '<div class="lp-tabs lt1-tabs" role="navigation" aria-label="Study tools">' + tabs.map(t => '<a href="#studytools/' + t[0] + '" class="wk-seg' + (t[0] === cur ? ' on' : '') + '"' + (t[0] === cur ? ' aria-current="page"' : '') + '>' + esc(t[1]) + '</a>').join('') + '</div>' +
      '<div class="px-body">' + PX.loading + '</div></div>';
    const body = el.querySelector('.px-body');
    try { await (PAGES[cur] || PAGES.home)(body, ok, owner); }
    catch(e) { console.warn('studytools', e); if (ok()) body.innerHTML = failed(e); }
  } };

  const PAGES = {};

  // ======================================================================
  // Overview (45, 46)
  // ======================================================================
  function streakOf(days, today){
    const set = new Set(days || []); let n = 0; const d = new Date(today + 'T12:00:00Z');
    if (!set.has(today)) d.setUTCDate(d.getUTCDate() - 1);
    while (set.has(d.toISOString().slice(0, 10))) { n++; d.setUTCDate(d.getUTCDate() - 1); }
    return n;
  }
  PAGES.home = async (body, ok) => {
    const [s, x] = await Promise.all([safe(db().rpc('lt_my_stats')), safe(db().rpc('learn_my_extras'))]);
    if (!ok()) return;
    if (s.error) { body.innerHTML = failed(s.error); return; }
    const S = s.data || {}, X = x.data || {}, today = S.today || cairoDay();
    const byDay = {}; (S.minutes || []).forEach(r => byDay[r.day] = (byDay[r.day] || 0) + (+r.m || 0));
    const days14 = [...Array(14)].map((_, i) => { const d = new Date(today + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - 13 + i); return d.toISOString().slice(0, 10); });
    const max = Math.max(30, ...days14.map(d => byDay[d] || 0)), week = days14.slice(7).reduce((a, d) => a + (byDay[d] || 0), 0);
    const streak = streakOf(X.days, today), passed = (X.passed || []).length;
    const chart = '<div class="lt1-bars" role="img" aria-label="Minutes studied each day, last 14 days">' + days14.map(d => '<span title="' + esc(dayOnly(d) + ': ' + mins(byDay[d] || 0)) + '"><i style="height:' + Math.round((byDay[d] || 0) / max * 100) + '%"></i><small>' + esc(dayOnly(d).split(' ')[0].slice(0, 2)) + '</small></span>').join('') + '</div>';
    const next = S.next_live, slots = S.my_slots || [], certs = S.certs || [], cohorts = S.cohorts || [], pl = S.placement;
    body.innerHTML = '<div class="lt1-stats">' +
      [['This week', mins(week)], ['All time', mins(S.total_minutes)], ['Day streak', String(streak)], ['Modules passed', String(passed)]].map(([a, b]) => '<div class="p-card lt1-stat"><small>' + esc(a) + '</small><b>' + esc(b) + '</b></div>').join('') + '</div>' +
      card('Study time', 'last 14 days', chart + '<p class="p-hint">Counted while a course page is open and you are using it. Time before Dec 15 2026 is not counted.</p>') +
      card('What is next', '', '<div class="lt1-list">' +
        '<a class="p-row" href="/app/learn/"><span><b>Continue where you left off</b><br><small>Your courses and your next lesson are in the Learning Hub</small></span></a>' +
        (next ? '<a class="p-row" href="#studytools/live"><span><b>Live: ' + esc(next.title) + '</b><br><small>' + esc(when(next.starts_at)) + ' Cairo time</small></span></a>' : '') +
        slots.map(o => '<a class="p-row" href="#studytools/office"><span><b>Office hours with Amr</b><br><small>' + esc(when(o.starts_at)) + ' Cairo time · ' + o.minutes + ' min</small></span></a>').join('') +
        (pl ? '<a class="p-row" href="#studytools/placement"><span><b>Your placement: start with ' + esc(cname(pl.course)) + '</b><br><small>' + esc(pl.level || '') + '</small></span></a>'
            : '<a class="p-row" href="#studytools/placement"><span><b>Take the placement test</b><br><small>12 questions, about 3 minutes</small></span></a>') +
        (S.bookmarks ? '<a class="p-row" href="#studytools/saved"><span><b>' + esc(plural(+S.bookmarks, 'saved part')) + '</b><br><small>Lesson parts you saved for later</small></span></a>' : '') + '</div>') +
      (cohorts.length ? card('Your group', '', cohorts.map(c => '<div class="p-row"><span><b>' + esc(c.name) + '</b><br><small>' + esc(cname(c.course) + (c.starts_on ? ' · started ' + dayOnly(c.starts_on) : '') + ' · ' + plural(+c.members, 'learner')) + '</small></span></div>').join('')) : '') +
      (certs.length ? card('Certificates', '', certs.map(c => '<div class="p-row"><span><b>' + esc(cname(c.course)) + '</b><br><small>' + esc(c.code + (c.valid_until ? ' · valid until ' + dayOnly(c.valid_until) : '')) + '</small></span><a class="p-btn is-ghost" href="/cert/?c=' + encodeURIComponent(c.code) + '">View</a></div>').join('')) : '') +
      card('All study tools', '', '<div class="lt1-tiles">' + TABS.filter(t => t[0] !== 'home' && !t[2]).map(t => '<a class="p-card lt1-tile" href="#studytools/' + t[0] + '"><b>' + esc(t[1]) + '</b><small>' + esc(BLURB[t[0]] || '') + '</small></a>').join('') + '</div>');
  };

  // ======================================================================
  // Placement test (31)
  // ======================================================================
  // Each answer adds points to the jobs it fits: call (cold calling), lead (lead management), acq (acquisitions), close (closing),
  // dispo (dispositions), own (running your own company), mkt (marketing). The last two questions measure experience.
  const PQ = [
    ['What part of the work sounds most like you?', [['Talking to new people on the phone all day', { call:3 }], ['Keeping a list of leads organized and following up', { lead:3 }], ['Working out what a property is worth and making offers', { acq:3 }], ['Helping someone make a big decision and say yes', { close:3 }]]],
    ['A seller says "not interested" in the first ten seconds. You:', [['Stay calm, ask one easy question and keep going', { call:2, close:1 }], ['Note it and set a follow-up for later', { lead:2 }], ['Thank them and move to the next call', { call:1 }], ['Not sure yet', {}]]],
    ['Which number would you rather own every week?', [['Dials and conversations', { call:2 }], ['Leads worked and appointments set', { lead:2 }], ['Offers made and contracts signed', { acq:2 }], ['Deals sold to buyers', { dispo:2 }]]],
    ['How do you feel about numbers like comps, repairs and offer prices?', [['I like them', { acq:2, dispo:1 }], ['I can learn them', { acq:1 }], ['I would rather someone else does that', { call:1, lead:1 }]]],
    ['What do you want to be doing a year from now?', [['A top caller', { call:2 }], ['Running the lead pipeline for a team', { lead:2 }], ['An acquisitions manager or closer', { acq:2, close:2 }], ['Running my own wholesaling company', { own:3 }]]],
    ['Buyers: how much do you know about finding and keeping cash buyers?', [['Nothing yet', {}], ['A little', { dispo:1 }], ['I want to build a buyers list', { dispo:2, own:1 }]]],
    ['Where do your leads come from today?', [['Someone gives me a list to call', { call:1, lead:1 }], ['I pull my own lists or run ads', { mkt:2, own:1 }], ['I do not work leads yet', { call:1 }]]],
    ['Which sounds more fun?', [['Writing an ad or a text campaign that gets replies', { mkt:3 }], ['Getting a seller to open up about why they want to sell', { call:1, lead:2 }], ['Negotiating the final price', { acq:2, close:1 }]]],
    ['How do you handle a long qualifying call (20 to 40 minutes)?', [['I enjoy it', { lead:2, close:1 }], ['I keep calls short', { call:2 }], ['I have never done one', {}]]],
    ['Selling coaching, software or services over the phone:', [['That is what I want to do', { close:3 }], ['Maybe later', { close:1 }], ['Not for me', {}]]],
    ['How long have you worked in real estate calls or sales?', [['Never', { lvl:0 }], ['Under 6 months', { lvl:1 }], ['6 months to 2 years', { lvl:2 }], ['More than 2 years', { lvl:3 }]]],
    ['Have you already closed a deal or set paid appointments?', [['No', { lvl:0 }], ['A few times', { lvl:1 }], ['Many times', { lvl:2 }]]]
  ];
  const TRACK = { call:'cold', lead:'lead', acq:'acq', close:'hts', dispo:'dsp', own:'own', mkt:'mkt' };
  // recommend(scores) picks the course and where to start. scores = { call, lead, acq, close, dispo, own, mkt, lvl }.
  // Default rule: the highest job score wins; on a tie the earlier job on the caller-to-closer path wins (a safer start).
  // Experience (lvl 0 to 5) changes where to start, not which course: 0 to 1 start at Module 1, 2 to 3 skim Module 1, 4+ go to the checkpoint.
  function recommend(sc){
    const order = ['call', 'lead', 'acq', 'close', 'dispo', 'own', 'mkt'];
    let best = order[0]; order.forEach(k => { if ((sc[k] || 0) > (sc[best] || 0)) best = k; });
    const lvl = sc.lvl || 0;
    const level = lvl <= 1 ? 'Start at Module 1 and take every part.' : lvl <= 3 ? 'Read Module 1 quickly, then take its checkpoint.' : 'Go straight to the Module 1 checkpoint; if you pass, keep going.';
    return { course:TRACK[best], job:best, level, then:best === 'call' ? 'lead' : best === 'lead' ? 'acq' : best === 'acq' ? 'hts' : null };
  }
  PAGES.placement = async (body, ok, owner) => {
    const [mine, list] = await Promise.all([safe(db().from('learn_placement').select('*').eq('user_id', uid()).maybeSingle()), owner ? safe(db().rpc('lt_placement_list')) : Promise.resolve({ data:[] })]);
    if (!ok()) return;
    const res = mine.data && mine.data.result;
    const resultHtml = r => '<div class="lt1-result"><span class="p-hero-kick">Your result</span><h2>Start with ' + esc(COURSES[r.course] ? COURSES[r.course].name : r.course) + '</h2><p>' + esc(r.level) + '</p>' +
      (r.then ? '<p>After that: ' + esc(COURSES[r.then].name) + '.</p>' : '') + '<a class="p-btn" href="/app/learn/">Open the Learning Hub</a></div>';
    const form = '<form class="px-form lt1-quiz" id="ltPlace">' + PQ.map((q, i) => '<fieldset><legend><b>' + (i + 1) + '.</b> ' + esc(q[0]) + '</legend>' +
      q[1].map((a, j) => '<label class="lt1-opt"><input type="radio" name="q' + i + '" value="' + j + '"> ' + esc(a[0]) + '</label>').join('') + '</fieldset>').join('') +
      '<div class="px-tools"><button class="p-btn" type="submit">See my result</button><span class="p-hint" role="status" id="ltPlMsg"></span></div></form>';
    body.innerHTML = (res ? card('Your placement', 'taken ' + dayOnly(mine.data.taken_at), resultHtml(res) + '<p><button type="button" class="p-btn is-ghost" id="ltRetake">Take it again</button></p>') : card('12 questions', 'about 3 minutes', form)) +
      (owner ? card('Placement results', 'only you see this', (list.data || []).length ? table(['Name', 'Start with', 'Where', 'Taken'], list.data.map(r => tr([esc(r.name), esc(cname((r.result || {}).course)), esc((r.result || {}).level || ''), esc(dayOnly(r.taken_at))]))) : empty('No one has taken it yet.')) : '');
    const rt = body.querySelector('#ltRetake'); if (rt) rt.addEventListener('click', () => { rt.closest('.p-card').outerHTML = card('12 questions', 'about 3 minutes', form); wire(); });
    function wire(){
      const f = body.querySelector('#ltPlace'); if (!f) return;
      f.addEventListener('submit', async e => {
        e.preventDefault();
        const ans = PQ.map((q, i) => { const c = f.querySelector('input[name="q' + i + '"]:checked'); return c ? +c.value : null; });
        if (ans.some(a => a == null)) { note(body.querySelector('#ltPlMsg'), 'Answer all 12 questions first.'); return; }
        const sc = {}; ans.forEach((a, i) => Object.entries(PQ[i][1][a][1]).forEach(([k, v]) => sc[k] = (sc[k] || 0) + v));
        const r = recommend(sc); r.scores = sc;
        const w = await safe(db().from('learn_placement').upsert({ user_id:uid(), answers:ans, result:r, taken_at:new Date().toISOString() }));
        if (w.error) { note(body.querySelector('#ltPlMsg'), errMsg(w.error)); return; }
        f.closest('.p-card').outerHTML = card('Your placement', 'just now', resultHtml(r));
      });
    }
    wire();
  };

  // ======================================================================
  // Career paths (32)
  // ======================================================================
  const PATHS = [
    { name:'Caller to closer', blurb:'Start on the phone, run the lead list, take deals to contract, then close big decisions.', steps:[['Cold caller', 'cold'], ['Lead manager', 'lead'], ['Acquisitions', 'acq'], ['Closer', 'hts']] },
    { name:'Run your own deals', blurb:'Buy right, sell to buyers, then run the whole company and its marketing.', steps:[['Acquisitions', 'acq'], ['Dispositions', 'dsp'], ['Your own company', 'own'], ['Marketing', 'mkt']] }
  ];
  PAGES.paths = async (body, ok) => {
    const [s, open] = await Promise.all([safe(db().rpc('lt_my_stats')), openList()]);
    if (!ok()) return;
    const certs = new Set(((s.data || {}).certs || []).map(c => c.course)), pl = (s.data || {}).placement;
    body.innerHTML = PATHS.map(p => {
      let next = true;
      return card(p.name, '', '<p class="p-hint">' + esc(p.blurb) + '</p><ol class="lt1-path">' + p.steps.map(([n, id], i) => {
        const done = certs.has(id), op = open.includes(id), cur = !done && next; if (!done) next = false;
        return '<li class="' + (done ? 'is-done' : '') + (cur ? ' is-next' : '') + '"><span class="lt1-pn">' + (i + 1) + '</span><span><b>' + esc(n) + '</b><br><small>' + esc(COURSES[id].name) + '</small></span>' +
          '<span>' + (done ? pill('Certified', 'ok') : op ? '<a class="p-btn is-ghost" href="/app/#coursehome/' + id + '">Open</a>' : pill('Locked')) + '</span></li>';
      }).join('') + '</ol>');
    }).join('') + (pl ? '' : '<p class="p-hint">Not sure where to start? <a href="#studytools/placement">Take the placement test</a>.</p>') +
      '<p class="p-hint">A step counts as done when you hold that course’s certificate. Ask Amr to open a locked course.</p>' +
      '<p class="p-hint"><a href="#studyplan/paths">See a path for each job, with path certificates</a></p>';
  };

  // ======================================================================
  // Glossary (34)
  // ======================================================================
  PAGES.glossary = async (body, ok) => {
    const all = await glossary(); if (!ok()) return;
    if (!all.length) { body.innerHTML = card('Glossary', '', empty('No terms yet. Terms come from the lessons in your open courses.')); return; }
    const S = { q:'', c:'', ar:true };
    const courses = [...new Set(all.map(x => x.course))];
    body.innerHTML = '<div class="px-tools"><input type="search" id="ltGq" placeholder="Search terms, English or Arabic" aria-label="Search the glossary">' +
      '<select id="ltGc" aria-label="Course"><option value="">All courses</option>' + courses.map(c => '<option value="' + c + '">' + esc(cname(c)) + '</option>').join('') + '</select>' +
      '<label class="r17-check"><input type="checkbox" id="ltGa" checked> Show Arabic</label></div><div id="ltGl"></div>';
    const draw = () => {
      const q = S.q.toLowerCase(), list = all.filter(x => (!S.c || x.course === S.c) && (!q || (x.term + ' ' + x.def + ' ' + x.term_ar + ' ' + x.def_ar).toLowerCase().includes(q)));
      const noAr = list.filter(x => !x.term_ar).length;
      body.querySelector('#ltGl').innerHTML = card(plural(list.length, 'term'), list.length !== all.length ? 'of ' + all.length : '',
        list.length ? '<dl class="lt1-gloss">' + list.slice(0, 400).map(x => '<div><dt>' + esc(x.term) + (S.ar && x.term_ar ? ' <span lang="ar" dir="rtl">· ' + esc(x.term_ar) + '</span>' : '') + '</dt><dd>' + esc(x.def) +
          (S.ar && x.def_ar ? '<br><span lang="ar" dir="rtl" class="lt1-ar">' + esc(x.def_ar) + '</span>' : '') + '<br><small><a href="' + esc(x.href) + '">' + esc(cname(x.course) + ' ' + x.where) + '</a></small></dd></div>').join('') + '</dl>' +
          (list.length > 400 ? '<p class="p-hint">Showing the first 400. Search to narrow it down.</p>' : '') + (S.ar && noAr ? '<p class="p-hint">' + esc(plural(noAr, 'term')) + ' in this list have no Arabic yet. Arabic is added a little each night.</p>' : '')
          : empty('No terms match.'));
    };
    body.addEventListener('input', e => { if (e.target.id === 'ltGq') { S.q = e.target.value.trim(); draw(); } });
    body.addEventListener('change', e => { if (e.target.id === 'ltGc') { S.c = e.target.value; draw(); } if (e.target.id === 'ltGa') { S.ar = e.target.checked; draw(); } });
    draw();
  };

  // ======================================================================
  // Flashcards (33)
  // ======================================================================
  const BOX_DAYS = [0, 1, 3, 7, 14, 30];
  PAGES.cards = async (body, ok) => {
    const [all, st0] = await Promise.all([glossary(), notes('cards', {})]); if (!ok()) return;
    if (!all.length) { body.innerHTML = card('Flashcards', '', empty('No cards yet. Cards are made from the key terms in your open courses.')); return; }
    const st = st0 || {}, S = { c:'', flip:false, ar:false, i:0, done:0 };
    const courses = [...new Set(all.map(x => x.course))];
    const due = () => all.filter(x => (!S.c || x.course === S.c) && (!st[x.key] || (st[x.key].d || 0) <= Date.now()))
      .sort((a, b) => ((st[a.key] || {}).b || 0) - ((st[b.key] || {}).b || 0));
    let queue = due();
    function draw(){
      const x = queue[S.i];
      const learned = all.filter(y => (!S.c || y.course === S.c) && st[y.key] && st[y.key].b >= 3).length;
      body.innerHTML = '<div class="px-tools"><select id="ltCc" aria-label="Course"><option value="">All courses</option>' + courses.map(c => '<option value="' + c + '"' + (S.c === c ? ' selected' : '') + '>' + esc(cname(c)) + '</option>').join('') + '</select>' +
        '<label class="r17-check"><input type="checkbox" id="ltCa"' + (S.ar ? ' checked' : '') + '> Arabic side</label><span class="p-hint">' + esc(queue.length - S.i) + ' due now · ' + esc(learned) + ' learned well</span></div>' +
        (x ? '<div class="p-card lt1-flash' + (S.flip ? ' is-flip' : '') + '" tabindex="0" role="button" aria-label="Flip the card" id="ltCard"><small>' + esc(cname(x.course) + ' ' + x.where) + '</small>' +
          '<h2>' + esc(S.ar && x.term_ar ? x.term_ar : x.term) + '</h2>' + (S.flip ? '<p>' + esc(S.ar && x.def_ar ? x.def_ar : x.def) + '</p>' : '<p class="p-hint">Say the meaning, then tap to check.</p>') + '</div>' +
          '<div class="px-tools">' + (S.flip ? btn('I knew it', 'data-k="1"') + btn('Not yet', 'data-k="0"', true) : btn('Show the answer', 'data-flip')) + '</div>'
          : card('All done', '', empty(S.done ? 'You went through ' + plural(S.done, 'card') + '. The ones you missed come back tomorrow.' : 'Nothing due right now. Come back tomorrow.')));
    }
    body.addEventListener('click', e => {
      if (e.target.closest('[data-flip]') || e.target.closest('#ltCard')) { S.flip = !S.flip; draw(); return; }
      const k = e.target.closest('[data-k]'); if (!k) return;
      const x = queue[S.i], s = st[x.key] || { b:0 };
      s.b = k.dataset.k === '1' ? Math.min(5, (s.b || 0) + 1) : 0;
      s.d = Date.now() + BOX_DAYS[s.b] * 864e5 + (s.b ? 0 : 10 * 60e3);
      st[x.key] = s; S.i++; S.done++; S.flip = false; draw();
      clearTimeout(PAGES._ct); PAGES._ct = setTimeout(() => saveNotes('cards', st), 800);
    });
    body.addEventListener('keydown', e => { if (e.target.id === 'ltCard' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); S.flip = !S.flip; draw(); } });
    body.addEventListener('change', e => { if (e.target.id === 'ltCc') { S.c = e.target.value; queue = due(); S.i = 0; draw(); } if (e.target.id === 'ltCa') { S.ar = e.target.checked; draw(); } });
    draw();
  };

  // ======================================================================
  // Script cards (36)
  // ======================================================================
  PAGES.scripts = async (body, ok) => {
    const r = await safe(db().rpc('lt_scripts')); if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    const all = r.data || [], S = { k:'', q:'' };
    if (!all.length) { body.innerHTML = card('Script cards', '', empty('No scripts yet.')); return; }
    body.innerHTML = '<div class="px-tools"><select id="ltSk" aria-label="Type"><option value="">Scripts and objections</option><option value="script">Scripts</option><option value="objection">Objections</option></select>' +
      '<input type="search" id="ltSq" placeholder="Search" aria-label="Search scripts"></div><div id="ltSl"></div>';
    const draw = () => {
      const q = S.q.toLowerCase(), list = all.filter(x => (!S.k || x.kind === S.k) && (!q || (x.title + ' ' + (x.section || '') + ' ' + x.body).toLowerCase().includes(q)));
      body.querySelector('#ltSl').innerHTML = list.length ? '<div class="lt1-scripts">' + list.map(x => '<article class="p-card lt1-script"><div class="p-card-head"><h2>' + esc(x.title) + '</h2><span>' + pill(x.kind === 'objection' ? 'Objection' : 'Script', x.kind === 'objection' ? 'warn' : '') + '</span></div>' +
        (x.section ? '<small>' + esc(x.section) + '</small>' : '') + '<p class="lt1-pre">' + esc(x.body) + '</p>' + (x.why ? '<details><summary>Why it works</summary><p>' + esc(x.why) + '</p></details>' : '') +
        '<div class="px-tools">' + btn('Copy', 'data-copy="' + x.id + '"') + '<span class="p-hint" role="status"></span></div></article>').join('') + '</div>' : empty('Nothing matches.');
    };
    body.addEventListener('input', e => { if (e.target.id === 'ltSq') { S.q = e.target.value.trim(); draw(); } });
    body.addEventListener('change', e => { if (e.target.id === 'ltSk') { S.k = e.target.value; draw(); } });
    body.addEventListener('click', async e => {
      const b = e.target.closest('[data-copy]'); if (!b) return;
      const x = all.find(y => String(y.id) === b.dataset.copy), m = b.parentElement.querySelector('.p-hint');
      try { await navigator.clipboard.writeText(x.body); note(m, 'Copied.'); } catch(err) { note(m, 'Couldn’t copy. Select the text and copy it.'); }
    });
    draw();
  };

  // ======================================================================
  // Weekly roleplay leaderboard (38)
  // ======================================================================
  PAGES.board = async (body, ok) => {
    const w = +(location.hash.split('/')[2] || 0) ? 1 : 0;
    const r = await safe(db().rpc('rp_week_board', { p_weeks_ago:w })); if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    const rows = r.data || [], start = rows[0] ? rows[0].week_start : null;
    body.innerHTML = '<div class="lp-tabs"><a class="wk-seg' + (w ? '' : ' on') + '" href="#studytools/board">This week</a><a class="wk-seg' + (w ? ' on' : '') + '" href="#studytools/board/1">Last week</a></div>' +
      card(w ? 'Last week' : 'This week', start ? 'from ' + dayOnly(start) : 'Monday to Sunday, Cairo time', rows.length ? table(['#', 'Name', 'Best score', 'Calls'], rows.map(x => tr([String(x.rank), esc(x.who) + (x.mine ? ' ' + pill('You', 'ok') : ''), x.best + ' / 50', String(x.calls)])))
        : empty('No AI roleplay calls yet ' + (w ? 'last week.' : 'this week. Be the first.'))) +
      '<p class="p-hint">Ranked by the best score of the week, then by number of calls. Only first names show. <a href="/app/#roleplay">Start an AI roleplay call</a>.</p>';
  };

  // ======================================================================
  // Badges (39)
  // ======================================================================
  PAGES.badges = async (body, ok) => {
    const [s, x] = await Promise.all([safe(db().rpc('lt_my_stats')), safe(db().rpc('learn_my_extras'))]); if (!ok()) return;
    if (s.error) { body.innerHTML = failed(s.error); return; }
    const S = s.data || {}, X = x.data || {}, today = S.today || cairoDay();
    const streak = streakOf(X.days, today), days = (X.days || []).length, passed = (X.passed || []).length, rp = S.roleplay || {}, peer = S.peer || {}, hours = Math.floor((+S.total_minutes || 0) / 60);
    const B = [
      ['Streaks', [[3, '3-day streak'], [7, 'One week'], [14, 'Two weeks'], [30, 'One month'], [60, 'Two months'], [100, '100 days']].map(([n, t]) => [t, 'Study ' + n + ' days in a row', streak >= n || longest(X.days) >= n])],
      ['Modules', [[1, 'First module'], [5, '5 modules'], [10, '10 modules'], [25, '25 modules'], [50, '50 modules']].map(([n, t]) => [t, 'Pass ' + plural(n, 'module checkpoint'), passed >= n])],
      ['Study time', [[1, 'First hour'], [10, '10 hours'], [50, '50 hours'], [100, '100 hours']].map(([n, t]) => [t, 'Study ' + plural(n, 'hour') + ' in total', hours >= n])],
      ['Daily drills', [[1, 'First drill'], [10, '10 drill days'], [30, '30 drill days']].map(([n, t]) => [t, 'Finish the daily drill on ' + plural(n, 'day'), (+S.drill_days || 0) >= n])],
      ['Practice calls', [['First AI call', 'Finish one AI roleplay call', (+rp.calls || 0) >= 1], ['10 AI calls', 'Finish 10 AI roleplay calls', (+rp.calls || 0) >= 10], ['Strong call', 'Score 40 or more on an AI call', (+rp.best || 0) >= 40], ['Top call', 'Score 45 or more on an AI call', (+rp.best || 0) >= 45]]],
      ['Team', [['Shared a call', 'Share a practice call for peer review', (+peer.shared || 0) >= 1], ['Reviewer', 'Review a teammate’s call', (+peer.given || 0) >= 1], ['Coach', 'Review 10 calls', (+peer.given || 0) >= 10], ['Placed', 'Take the placement test', !!S.placement]]],
      ['Certificates', (S.certs || []).length ? S.certs.map(c => [cname(c.course), 'Certificate ' + c.code, true]) : [['First certificate', 'Earn a course certificate', false]]]
    ];
    const got = B.reduce((a, g) => a + g[1].filter(b => b[2]).length, 0), total = B.reduce((a, g) => a + g[1].length, 0);
    body.innerHTML = '<p class="p-hint">' + esc(got + ' of ' + total + ' earned · ' + days + ' study days in all') + '</p>' + B.map(([g, list]) => card(g, '', '<div class="lt1-badges">' + list.map(([t, d, on]) =>
      '<div class="lt1-badge' + (on ? ' is-on' : '') + '"><span aria-hidden="true">' + (on ? '★' : '☆') + '</span><b>' + esc(t) + '</b><small>' + esc(d) + '</small><span class="vh">' + (on ? 'Earned' : 'Not yet') + '</span></div>').join('') + '</div>')).join('');
  };
  function longest(days){
    const s = [...new Set(days || [])].sort(); let best = 0, run = 0, prev = null;
    s.forEach(d => { const t = Date.parse(d + 'T12:00:00Z'); run = prev && t - prev === 864e5 ? run + 1 : 1; prev = t; best = Math.max(best, run); });
    return best;
  }

  // ======================================================================
  // Saved for later (43)
  // ======================================================================
  PAGES.saved = async (body, ok) => {
    const r = await safe(db().from('learn_bookmarks').select('*').eq('user_id', uid()).order('created_at', { ascending:false })); if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    let rows = r.data || [];
    const draw = () => { body.innerHTML = card(plural(rows.length, 'saved part'), '', rows.length ? rows.map(x => '<div class="p-row lt1-mark"><span><a href="' + esc(x.href) + '"><b>' + esc(x.title) + '</b></a><br><small>' + esc(cname(x.course) + ' · saved ' + dayOnly(x.created_at)) + '</small>' +
      '<input type="text" maxlength="500" class="lt1-note" data-note="' + esc(x.course + '|' + x.ref) + '" value="' + esc(x.note || '') + '" placeholder="Add a note (why you saved it)" aria-label="Note"></span>' + btn('Remove', 'data-del="' + esc(x.course + '|' + x.ref) + '"', true) + '</div>').join('')
      : empty('Nothing saved yet. Tap Save for later on any lesson part in Marketing, Dispositions, Own Deals, Cold Calling or Lead Management.')); };
    body.addEventListener('click', async e => {
      const d = e.target.closest('[data-del]'); if (!d) return;
      const [c, ref] = d.dataset.del.split('|'); const w = await safe(db().from('learn_bookmarks').delete().eq('user_id', uid()).eq('course', c).eq('ref', ref));
      if (!w.error) { rows = rows.filter(x => !(x.course === c && x.ref === ref)); draw(); }
    });
    body.addEventListener('change', async e => {
      const n = e.target.closest('[data-note]'); if (!n) return;
      const [c, ref] = n.dataset.note.split('|'); await safe(db().from('learn_bookmarks').update({ note:n.value.trim() || null }).eq('user_id', uid()).eq('course', c).eq('ref', ref));
    });
    draw();
  };

  // ======================================================================
  // Notes export (42)
  // ======================================================================
  PAGES.notes = async (body, ok) => {
    const r = await safe(db().from('learn_notes').select('course,data,updated_at').eq('user_id', uid()).eq('tool', 'hl')); if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    const rows = (r.data || []).map(x => ({ course:x.course, data:(x.data && 'v' in x.data ? x.data.v : x.data) || {} })).filter(x => Object.keys(x.data).length);
    const total = rows.reduce((a, x) => a + Object.values(x.data).reduce((b, l) => b + (l || []).length, 0), 0);
    body.innerHTML = '<div class="px-tools lt1-noprint">' + btn('Print or save as PDF', 'id="ltPrint"') + '<span class="p-hint">' + esc(plural(total, 'highlight')) + ' from ' + esc(plural(rows.length, 'course')) + '</span></div>' +
      (rows.length ? rows.map(x => card(cname(x.course), '', Object.entries(x.data).sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric:true })).map(([k, list]) =>
        '<h3 class="lt1-nh">' + esc((list[0] && list[0].w) || k) + '</h3><ul class="lt1-nl">' + (list || []).map(h => '<li><mark>' + esc(h.t) + '</mark>' + (h.n ? '<br><span>' + esc(h.n) + '</span>' : '') + '</li>').join('') + '</ul>').join(''))).join('')
        : card('Notes', '', empty('No highlights yet. Select text in a lesson and tap Highlight to save it with a note.'))) +
      '<p class="p-hint">Psychology and Acquisitions keep their notes on their own pages.</p>';
    const p = body.querySelector('#ltPrint'); if (p) p.addEventListener('click', () => { document.body.classList.add('lt1-printing'); window.print(); setTimeout(() => document.body.classList.remove('lt1-printing'), 500); });
  };

  // ======================================================================
  // Live sessions (47)
  // ======================================================================
  PAGES.live = async (body, ok, owner) => {
    const r = await safe(db().from('live_sessions').select('*').order('starts_at', { ascending:true })); if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    let rows = r.data || [], edit = null;
    const now = Date.now(), end = x => Date.parse(x.starts_at) + x.minutes * 60e3;
    const row = x => '<div class="p-row lt1-live' + (x.cancelled ? ' is-off' : '') + '"><span><b>' + esc(x.title) + '</b> ' + (x.cancelled ? pill('Cancelled', 'no') : end(x) > now && Date.parse(x.starts_at) <= now ? pill('Live now', 'ok') : '') + (owner && x.repeat_weekly && !x.repeat_made ? ' ' + pill('Every week', 'plain') : '') +
      '<br><small>' + esc(when(x.starts_at) + ' Cairo time · ' + x.minutes + ' min · ' + cname(x.course)) + '</small>' + (x.notes ? '<br><small>' + esc(x.notes) + '</small>' : '') + '</span><span class="lt1-acts">' +
      (!x.cancelled && x.join_url && end(x) > now ? '<a class="p-btn" href="' + esc(x.join_url) + '" target="_blank" rel="noopener">Join</a>' : '') + (x.replay_url ? '<a class="p-btn is-ghost" href="' + esc(x.replay_url) + '" target="_blank" rel="noopener">Watch replay</a>' : '') +
      (owner ? btn('Edit', 'data-edit="' + x.id + '"', true) + (!x.cancelled && end(x) > now ? btn(x.told_at ? 'Ring the bell again' : 'Ring the bell for learners', 'data-tell="' + x.id + '"', true) : '') : '') + '</span></div>';
    const form = x => { x = x || {}; const d = x.starts_at ? new Date(x.starts_at) : null;
      const dd = d ? cairoDay(d) : '', tt = d ? new Intl.DateTimeFormat('en-GB', { timeZone:Z, hour:'2-digit', minute:'2-digit', hourCycle:'h23' }).format(d) : '';
      return '<form class="px-form" id="ltLiveF">' + PX.f('Title', '<input name="title" required maxlength="160" value="' + esc(x.title || '') + '">', 'px-wide') +
        PX.f('Course', '<select name="course"><option value="">All learners</option>' + Object.keys(COURSES).map(c => PX.opt(c, COURSES[c].name, x.course === c)).join('') + '</select>') +
        PX.f('Date (Cairo)', '<input type="date" name="day" required value="' + dd + '">') + PX.f('Start time (Cairo)', '<input type="time" name="time" required value="' + tt + '">') +
        PX.f('Minutes', '<input type="number" name="minutes" min="10" max="300" value="' + (x.minutes || 60) + '">') +
        PX.f('Join link (https)', '<input type="url" name="join_url" placeholder="https://meet.google.com/..." value="' + esc(x.join_url || '') + '">', 'px-wide') +
        PX.f('Replay link (https, after the session)', '<input type="url" name="replay_url" value="' + esc(x.replay_url || '') + '">', 'px-wide') +
        PX.f('Notes for learners', '<input name="notes" maxlength="1000" value="' + esc(x.notes || '') + '">', 'px-wide') +
        '<label class="r17-check"><input type="checkbox" name="repeat_weekly"' + (x.repeat_weekly ? ' checked' : '') + '> Repeat every week</label>' +
        (x.repeat_weekly ? '<p class="p-hint">After this session ends, next week’s is added with the same time and join link. Untick to stop.</p>' : '') +
        (x.id ? '<label class="r17-check"><input type="checkbox" name="cancelled"' + (x.cancelled ? ' checked' : '') + '> Cancelled</label>' : '') +
        '<div class="px-tools"><button class="p-btn" type="submit">' + (x.id ? 'Save' : 'Add session') + '</button>' + (x.id ? btn('Delete', 'data-ldel="' + x.id + '"', true) + btn('Close', 'data-lclose', true) : '') + '<span class="p-hint" role="status" id="ltLiveMsg"></span></div></form>'; };
    const draw = () => {
      const up = rows.filter(x => end(x) > now), past = rows.filter(x => end(x) <= now).reverse();
      body.innerHTML = (owner ? card(edit ? 'Edit session' : 'Add a live session', 'only you see this', form(edit)) : '') +
        card('Coming up', plural(up.length, 'session'), up.length ? up.map(row).join('') : empty('No live sessions planned yet.')) +
        card('Replays and past sessions', '', past.length ? past.map(row).join('') : empty('Nothing here yet.')) +
        (owner ? '<p class="p-hint">Ring the bell sends a portal notification to learners who can open the session’s course. Nothing is emailed or texted.</p>' : '');
    };
    body.addEventListener('submit', async e => {
      if (e.target.id !== 'ltLiveF') return; e.preventDefault();
      const f = new FormData(e.target), m = body.querySelector('#ltLiveMsg');
      const rec = { title:f.get('title').trim(), course:f.get('course') || null, starts_at:cairoToIso(f.get('day'), f.get('time')), minutes:+f.get('minutes') || 60,
        join_url:f.get('join_url').trim() || null, replay_url:f.get('replay_url').trim() || null, notes:f.get('notes').trim() || null };
      if ([rec.join_url, rec.replay_url].some(u => u && !/^https:\/\//.test(u))) { note(m, 'Links must start with https://'); return; }
      if (edit) rec.cancelled = !!f.get('cancelled');
      const rep = !!f.get('repeat_weekly'); if (rep || (edit && 'repeat_weekly' in edit)) rec.repeat_weekly = rep;
      const w = edit ? await safe(db().from('live_sessions').update(rec).eq('id', edit.id).select().single()) : await safe(db().from('live_sessions').insert(rec).select().single());
      if (w.error) { note(m, errMsg(w.error)); return; }
      rows = rows.filter(x => x.id !== w.data.id).concat([w.data]).sort((a, b) => a.starts_at < b.starts_at ? -1 : 1); edit = null; draw();
    });
    body.addEventListener('click', async e => {
      const ed = e.target.closest('[data-edit]'); if (ed) { edit = rows.find(x => String(x.id) === ed.dataset.edit); draw(); window.scrollTo(0, 0); return; }
      if (e.target.closest('[data-lclose]')) { edit = null; draw(); return; }
      const del = e.target.closest('[data-ldel]'); if (del && confirm('Delete this session?')) { const w = await safe(db().from('live_sessions').delete().eq('id', del.dataset.ldel)); if (!w.error) { rows = rows.filter(x => String(x.id) !== del.dataset.ldel); edit = null; draw(); } return; }
      const tell = e.target.closest('[data-tell]'); if (tell) { tell.disabled = true; const w = await safe(db().rpc('live_tell', { p_id:+tell.dataset.tell }));
        tell.textContent = w.error ? errMsg(w.error) : 'Sent to ' + plural(+w.data || 0, 'learner'); }
    });
    draw();
  };

  // ======================================================================
  // Office hours (48)
  // ======================================================================
  PAGES.office = async (body, ok, owner) => {
    let r = await safe(db().rpc('office_list')); if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    let rows = r.data || [], book = null;
    const reload = async () => { r = await safe(db().rpc('office_list')); rows = r.data || []; draw(); };
    const draw = () => {
      const mine = rows.filter(x => x.mine && Date.parse(x.starts_at) > Date.now()), free = rows.filter(x => x.free && Date.parse(x.starts_at) > Date.now() + 30 * 60e3);
      const byDay = {}; free.forEach(x => (byDay[cairoDay(new Date(x.starts_at))] = byDay[cairoDay(new Date(x.starts_at))] || []).push(x));
      body.innerHTML = (owner ? card('Add open times', 'only you see this', '<form class="px-form" id="ltOfF">' + PX.f('Date (Cairo)', '<input type="date" name="day" required>') + PX.f('First time (Cairo)', '<input type="time" name="time" required value="18:00">') +
          PX.f('Minutes each', '<input type="number" name="minutes" min="10" max="120" value="20">') + PX.f('How many in a row', '<input type="number" name="count" min="1" max="12" value="3">') + PX.f('Repeat weekly for', '<select name="weeks">' + [1, 2, 3, 4, 6, 8].map(n => PX.opt(n, plural(n, 'week'), n === 1)).join('') + '</select>') +
          '<div class="px-tools"><button class="p-btn" type="submit">Add times</button><span class="p-hint" role="status" id="ltOfMsg"></span></div></form>') +
          card('Booked', '', rows.filter(x => !x.free).length ? rows.filter(x => !x.free).map(x => '<div class="p-row"><span><b>' + esc(x.who || 'Someone') + '</b> · ' + esc(when(x.starts_at)) + '<br><small>' + esc(x.topic || 'No topic given') + '</small></span>' + btn('Cancel it', 'data-ocancel="' + x.id + '"', true) + '</div>').join('') : empty('No bookings yet.')) : '') +
        (!owner ? card('Your booked times', '', mine.length ? mine.map(x => '<div class="p-row"><span><b>' + esc(when(x.starts_at)) + ' Cairo time</b> · ' + x.minutes + ' min<br><small>' + esc(x.topic || '') + '</small></span>' + btn('Cancel', 'data-ocancel="' + x.id + '"', true) + '</div>').join('') + '<p class="p-hint">Amr will reach you in the portal at that time. You can hold 2 times at once.</p>' : empty('You have no booked times.')) : '') +
        card('Open times', 'Cairo time', Object.keys(byDay).length ? Object.entries(byDay).map(([d, list]) => '<h3 class="lt1-nh">' + esc(dayOnly(d)) + '</h3><div class="lt1-slots">' + list.map(x =>
          (book === x.id ? '<form class="lt1-book" data-bookf="' + x.id + '"><b>' + esc(when(x.starts_at, { weekday:undefined, month:undefined, day:undefined })) + '</b><input name="topic" maxlength="300" placeholder="What do you want to talk about?" aria-label="Topic"><button class="p-btn" type="submit">Book</button>' + btn('Back', 'data-bback', true) + '<span class="p-hint" role="status"></span></form>'
            : owner ? '<span class="lt1-slot">' + esc(when(x.starts_at, { weekday:undefined, month:undefined, day:undefined })) + ' ' + btn('Remove', 'data-odel="' + x.id + '"', true) + '</span>'
            : '<button type="button" class="p-btn is-ghost lt1-slot" data-book="' + x.id + '">' + esc(when(x.starts_at, { weekday:undefined, month:undefined, day:undefined })) + ' · ' + x.minutes + ' min</button>')).join('') + '</div>').join('') : empty(owner ? 'No open times. Add some above.' : 'No open times right now. Check back soon.'));
    };
    body.addEventListener('click', async e => {
      const b = e.target.closest('[data-book]'); if (b) { book = +b.dataset.book; draw(); return; }
      if (e.target.closest('[data-bback]')) { book = null; draw(); return; }
      const c = e.target.closest('[data-ocancel]'); if (c && confirm('Cancel this time?')) { const w = await safe(db().rpc('office_cancel', { p_id:+c.dataset.ocancel })); if (w.error) alert(errMsg(w.error)); await reload(); return; }
      const d = e.target.closest('[data-odel]'); if (d) { const w = await safe(db().from('office_slots').delete().eq('id', d.dataset.odel).is('booked_by', null)); if (w.error) alert(errMsg(w.error)); await reload(); }
    });
    body.addEventListener('submit', async e => {
      e.preventDefault();
      const bf = e.target.closest('[data-bookf]');
      if (bf) { const w = await safe(db().rpc('office_book', { p_id:+bf.dataset.bookf, p_topic:bf.topic.value })); if (w.error) { note(bf.querySelector('.p-hint'), errMsg(w.error)); return; } book = null; await reload(); return; }
      if (e.target.id === 'ltOfF') {
        const f = new FormData(e.target), m = body.querySelector('#ltOfMsg'), len = +f.get('minutes') || 20, n = +f.get('count') || 1, weeks = +f.get('weeks') || 1, recs = [];
        const first = Date.parse(cairoToIso(f.get('day'), f.get('time')));
        for (let w = 0; w < weeks; w++) { const day = cairoDay(new Date(first + w * 7 * 864e5)), base = Date.parse(cairoToIso(day, f.get('time'))); for (let i = 0; i < n; i++) recs.push({ starts_at:new Date(base + i * len * 60e3).toISOString(), minutes:len }); }
        const w = await safe(db().from('office_slots').upsert(recs, { onConflict:'starts_at', ignoreDuplicates:true }));
        if (w.error) { note(m, errMsg(w.error)); return; }
        await reload();
      }
    });
    draw();
  };

  // ======================================================================
  // Peer review (49)
  // ======================================================================
  PAGES.peer = async (body, ok) => {
    const [l, m] = await Promise.all([safe(db().rpc('peer_list')), safe(db().rpc('peer_mine_to_share'))]); if (!ok()) return;
    if (l.error) { body.innerHTML = failed(l.error); return; }
    let list = l.data || [], mine = m.data || [], open = null, fb = {}, tx = {}, urls = {};
    const reload = async () => { const [a, b] = await Promise.all([safe(db().rpc('peer_list')), safe(db().rpc('peer_mine_to_share'))]); list = a.data || []; mine = b.data || []; draw(); };
    const scoreSel = (name, label) => PX.f(label, '<select name="' + name + '" required><option value="">Pick 1 to 5</option>' + [1, 2, 3, 4, 5].map(n => PX.opt(n, n + (n === 1 ? ' (needs work)' : n === 5 ? ' (great)' : ''), false)).join('') + '</select>');
    const item = x => {
      const isOpen = open === x.id, f = fb[x.id] || [], t = tx[x.id];
      return '<div class="p-card lt1-peer"><div class="p-row"><span><b>' + esc(x.title) + '</b> ' + pill(x.kind === 'roleplay' ? 'AI roleplay' : 'Recording') + '<br><small>' + esc((x.mine ? 'You' : x.who) + ' · ' + dayOnly(x.created_at) + ' · ' + plural(x.reviews, 'review') + (x.avg_score != null ? ' · average ' + x.avg_score + ' / 5' : '')) + '</small>' +
        (x.ask ? '<br><small>Asks: ' + esc(x.ask) + '</small>' : '') + '</span><span class="lt1-acts">' + btn(isOpen ? 'Close' : x.mine ? 'See reviews' : x.reviewed_by_me ? 'See or change your review' : 'Review', 'data-open="' + x.id + '"', !(!x.mine && !x.reviewed_by_me)) +
        (x.mine ? btn('Stop sharing', 'data-unshare="' + x.id + '"', true) : '') + '</span></div>' +
        (isOpen ? '<div class="lt1-peerbody">' + (x.kind === 'recording' ? (urls[x.id] ? '<audio controls preload="none" src="' + esc(urls[x.id]) + '"></audio>' : '<p class="p-hint">Loading the recording…</p>')
            : t ? '<details open><summary>Read the call (score ' + esc(t.total != null ? t.total + ' / 50' : 'not scored') + ')</summary><div class="rp-log">' + (t.transcript || []).map(ln => '<div class="rp-line is-' + (ln.r === 'rep' ? 'rep' : 'seller') + '"><b>' + (ln.r === 'rep' ? esc(x.mine ? 'You' : x.who) : 'Seller') + '</b><p>' + esc(ln.t) + '</p></div>').join('') + '</div></details>' : '<p class="p-hint">Loading the call…</p>') +
          (f.length ? '<h3 class="lt1-nh">Reviews</h3>' + f.map(r => '<div class="lt1-fb"><b>' + esc(r.mine ? 'You' : r.who) + '</b> · clarity ' + r.clarity + ', control ' + r.control + ', next step ' + r.next_step + (r.good ? '<br>Did well: ' + esc(r.good) : '') + (r.better ? '<br>Try next time: ' + esc(r.better) : '') + '</div>').join('') : '<p class="p-hint">No reviews yet.</p>') +
          (!x.mine ? '<form class="px-form" data-give="' + x.id + '">' + scoreSel('clarity', 'Clear and easy to follow') + scoreSel('control', 'Kept control of the call') + scoreSel('next', 'Got a clear next step') +
            PX.f('What they did well', '<input name="good" maxlength="600">', 'px-wide') + PX.f('One thing to try next time', '<input name="better" maxlength="600">', 'px-wide') +
            '<div class="px-tools"><button class="p-btn" type="submit">Send review</button><span class="p-hint" role="status"></span></div></form>' : '') + '</div>' : '') + '</div>';
    };
    const draw = () => {
      const can = mine.filter(x => !x.shared);
      body.innerHTML = card('Share one of your calls', '', can.length ? '<form class="px-form" id="ltShare">' + PX.f('Call', '<select name="ref" required>' + can.map(x => PX.opt(x.kind + '|' + x.ref, (x.kind === 'roleplay' ? 'AI roleplay: ' : 'Recording: ') + x.title + ' · ' + dayOnly(x.created_at) + (x.total != null ? ' · score ' + x.total : ''), false)).join('') + '</select>', 'px-wide') +
          PX.f('Title others see', '<input name="title" maxlength="160" placeholder="e.g. Price objection on a land call">', 'px-wide') + PX.f('What do you want feedback on? (optional)', '<input name="ask" maxlength="500">', 'px-wide') +
          '<div class="px-tools"><button class="p-btn" type="submit">Share for review</button><span class="p-hint" role="status" id="ltShMsg"></span></div>' +
          '<p class="p-hint">Teammates see the title, your question and the call (the recording, or the roleplay conversation and its score). Your notes and Amr’s notes stay private. Stop sharing at any time.</p></form>'
          : empty(mine.length ? 'All your calls are shared already.' : 'No calls to share yet. Record a practice call in a course or finish an AI roleplay call first.')) +
        card('Calls to review', plural(list.length, 'call'), list.length ? list.map(item).join('') : empty('No one has shared a call yet.'));
    };
    async function loadOpen(x){
      const [f] = await Promise.all([safe(db().rpc('peer_feedback_for', { p_id:x.id }))]); fb[x.id] = f.data || [];
      if (x.kind === 'roleplay' && !tx[x.id]) { const t = await safe(db().rpc('peer_transcript', { p_id:x.id })); tx[x.id] = t.data || { transcript:[] }; }
      if (x.kind === 'recording' && !urls[x.id] && x.path) { const u = await safe(db().storage.from('hub-uploads').createSignedUrl(x.path, 3600)); if (u.data && u.data.signedUrl) urls[x.id] = u.data.signedUrl; }
      draw();
    }
    body.addEventListener('click', async e => {
      const o = e.target.closest('[data-open]'); if (o) { const id = +o.dataset.open; open = open === id ? null : id; draw(); if (open) loadOpen(list.find(x => x.id === id)); return; }
      const u = e.target.closest('[data-unshare]'); if (u && confirm('Stop sharing this call? Its reviews are kept for you.')) { await safe(db().rpc('peer_remove', { p_id:+u.dataset.unshare })); open = null; await reload(); }
    });
    body.addEventListener('submit', async e => {
      e.preventDefault();
      if (e.target.id === 'ltShare') {
        const f = new FormData(e.target), [kind, ref] = String(f.get('ref')).split('|'), pick = mine.find(x => x.kind === kind && x.ref === ref);
        const w = await safe(db().rpc('peer_share', { p_kind:kind, p_ref:ref, p_title:f.get('title').trim() || (pick && pick.title) || 'Practice call', p_ask:f.get('ask') }));
        if (w.error) { note(body.querySelector('#ltShMsg'), errMsg(w.error)); return; }
        await reload(); return;
      }
      const g = e.target.closest('[data-give]'); if (!g) return;
      const f = new FormData(g), w = await safe(db().rpc('peer_give', { p_id:+g.dataset.give, p_clarity:+f.get('clarity'), p_control:+f.get('control'), p_next:+f.get('next'), p_good:f.get('good'), p_better:f.get('better') }));
      if (w.error) { note(g.querySelector('.p-hint'), errMsg(w.error)); return; }
      const x = list.find(y => y.id === +g.dataset.give); await reload(); if (x) { open = x.id; loadOpen(list.find(y => y.id === x.id) || x); }
    });
    draw();
  };

  // ======================================================================
  // Practice dial sheet (50): made-up leads, nothing is dialed
  // ======================================================================
  const FIRST = ['Linda', 'Brenda', 'Robert', 'James', 'Patricia', 'Michael', 'Barbara', 'William', 'Susan', 'David', 'Karen', 'Richard', 'Nancy', 'Joseph', 'Betty', 'Thomas', 'Sandra', 'Charles', 'Donna', 'Gary'];
  const LAST = ['Walker', 'Hughes', 'Price', 'Bennett', 'Coleman', 'Foster', 'Bryant', 'Russell', 'Griffin', 'Hayes', 'Myers', 'Ford', 'Hamilton', 'Graham', 'Sullivan', 'Wallace', 'Woods', 'Cole', 'West', 'Jordan'];
  const PLACES = [['Wayne County', 'MI'], ['Polk County', 'FL'], ['Harris County', 'TX'], ['Jefferson County', 'AL'], ['Shelby County', 'TN'], ['Marion County', 'IN'], ['Cuyahoga County', 'OH'], ['Pinal County', 'AZ'], ['Genesee County', 'MI'], ['Volusia County', 'FL']];
  const KINDS = [['5.2 acres of vacant land', 'Inherited it, lives out of state, pays taxes every year on land they never see'], ['3-bed house, needs a roof', 'Tired landlord, last tenant left it in rough shape'], ['10 acres, no road access yet', 'Bought it years ago for retirement, plans changed'],
    ['2-bed house, vacant', 'Behind on property taxes, wants it gone before the next bill'], ['1.1 acre lot near a lake', 'Divorce, both owners want to split the money'], ['4-bed house, older owner', 'Moving in with family, house is too much to keep up'], ['20 acres of farmland', 'Siblings inherited it, one wants to sell, one is unsure'],
    ['Duplex, one side empty', 'Owner is worn out by repairs and late rent'], ['0.5 acre infill lot', 'Got a city notice about mowing and wants to be done'], ['3-bed house, code violations', 'Out-of-state owner, got fined twice this year']];
  const DISPO = [['na', 'No answer'], ['vm', 'Voicemail'], ['ni', 'Not interested'], ['cb', 'Call back'], ['ap', 'Appointment set'], ['wn', 'Wrong number']];
  function leads(seed){
    let s = seed; const rnd = n => { s = (s * 9301 + 49297) % 233280; return Math.floor(s / 233280 * n); };
    return [...Array(25)].map((_, i) => { const k = KINDS[rnd(KINDS.length)], p = PLACES[rnd(PLACES.length)];
      return { id:'L' + (i + 1), name:FIRST[rnd(FIRST.length)] + ' ' + LAST[rnd(LAST.length)], phone:'(555) 01' + String(10 + i).padStart(2, '0'), place:p[0] + ', ' + p[1], prop:k[0], why:k[1] }; });
  }
  PAGES.dial = async (body, ok) => {
    const today = cairoDay(), st = await notes('dial', {}); if (!ok()) return;
    const S = st && st.day === today ? st : { day:today, seed:Math.floor(Math.random() * 99999) + 1, log:{}, history:(st && st.history) || [] };
    if (st && st.day && st.day !== today && st.log && Object.keys(st.log).length) S.history = [{ day:st.day, n:Object.keys(st.log).length, ap:Object.values(st.log).filter(x => x.d === 'ap').length }].concat(S.history || []).slice(0, 30);
    const L = leads(S.seed); let cur = null;
    const save = () => { clearTimeout(PAGES._dt); PAGES._dt = setTimeout(() => saveNotes('dial', S), 600); };
    const draw = () => {
      const log = S.log, n = Object.keys(log).length, conv = Object.values(log).filter(x => ['ni', 'cb', 'ap'].includes(x.d)).length, ap = Object.values(log).filter(x => x.d === 'ap').length;
      body.innerHTML = '<p class="p-hint">These leads are made up for practice. The numbers are not real and nothing is dialed. Read the lead, run your opener out loud or with a partner, then log what happened.</p>' +
        '<div class="lt1-stats">' + [['Dials', n], ['Conversations', conv], ['Appointments', ap], ['Left', L.length - n]].map(([a, b]) => '<div class="p-card lt1-stat"><small>' + a + '</small><b>' + b + '</b></div>').join('') + '</div>' +
        card('Today’s list', '25 leads', L.map(x => { const g = log[x.id];
          return '<div class="p-row lt1-lead' + (g ? ' is-done' : '') + (cur === x.id ? ' is-cur' : '') + '"><span><b>' + esc(x.name) + '</b> · ' + esc(x.phone) + (g ? ' ' + pill(DISPO.find(d => d[0] === g.d)[1], g.d === 'ap' ? 'ok' : '') : '') + '<br><small>' + esc(x.prop + ' · ' + x.place) + '</small>' +
            (cur === x.id ? '<br><small><b>Why they might sell:</b> ' + esc(x.why) + '</small><div class="lt1-dispo">' + DISPO.map(d => btn(d[1], 'data-d="' + d[0] + '"', d[0] !== 'ap')).join('') + '</div><input class="lt1-note" maxlength="300" id="ltDn" placeholder="Note (what they said, best time to call back)" value="' + esc((g && g.n) || '') + '">' +
              '<a class="p-btn is-ghost" href="/app/#roleplay">Practice this call with AI roleplay</a>' : '') + '</span>' + (cur === x.id ? '' : btn(g ? 'Change' : 'Call', 'data-call="' + x.id + '"', !!g)) + '</div>'; }).join('')) +
        '<div class="px-tools">' + btn('New list', 'data-new', true) + '</div>' +
        ((S.history || []).length ? card('Past days', '', table(['Day', 'Dials', 'Appointments'], S.history.map(h => tr([esc(dayOnly(h.day)), String(h.n), String(h.ap)])))) : '');
    };
    body.addEventListener('click', e => {
      const c = e.target.closest('[data-call]'); if (c) { cur = c.dataset.call; draw(); return; }
      const d = e.target.closest('[data-d]'); if (d && cur) { const nEl = body.querySelector('#ltDn'); S.log[cur] = { d:d.dataset.d, n:nEl ? nEl.value.trim() : '', at:Date.now() }; const i = L.findIndex(x => x.id === cur); cur = (L.slice(i + 1).find(x => !S.log[x.id]) || {}).id || null; save(); draw(); return; }
      if (e.target.closest('[data-new]') && confirm('Start a new list? Today’s count is kept in Past days.')) {
        const n = Object.keys(S.log).length; if (n) S.history = [{ day:S.day, n, ap:Object.values(S.log).filter(x => x.d === 'ap').length }].concat(S.history || []).slice(0, 30);
        S.seed = Math.floor(Math.random() * 99999) + 1; S.log = {}; cur = null; save(); PAGES.dial(body, ok);
      }
    });
    draw();
  };

  // ======================================================================
  // Course trailers (44), Amr only
  // ======================================================================
  PAGES.trailers = async (body, ok, owner) => {
    if (!owner) { body.innerHTML = empty('Only Amr can change trailers.'); return; }
    const r = await safe(db().from('learn_trailers').select('*')); if (!ok()) return;
    const by = {}; (r.data || []).forEach(x => by[x.course] = x);
    body.innerHTML = card('Trailer links', '', '<p class="p-hint">Paste a link to each course’s trailer video (YouTube, Google Drive, Loom or any https link). It shows as Watch trailer on the course card in the Learning Hub, also for people who can’t open the course yet, and opens in a new tab.</p>' +
      Object.keys(COURSES).map(c => '<form class="px-form lt1-trailer" data-tr="' + c + '">' + PX.f(COURSES[c].name, '<input type="url" name="url" placeholder="https://" value="' + esc((by[c] || {}).video_url || '') + '">', 'px-wide') +
        '<div class="px-tools"><button class="p-btn" type="submit">Save</button><span class="p-hint" role="status"></span></div></form>').join(''));
    body.addEventListener('submit', async e => {
      e.preventDefault(); const f = e.target.closest('[data-tr]'); if (!f) return;
      const url = f.url.value.trim(), m = f.querySelector('.p-hint');
      if (url && !/^https:\/\//.test(url)) { note(m, 'The link must start with https://'); return; }
      const w = url ? await safe(db().from('learn_trailers').upsert({ course:f.dataset.tr, video_url:url, updated_at:new Date().toISOString() })) : await safe(db().from('learn_trailers').delete().eq('course', f.dataset.tr));
      note(m, w.error ? errMsg(w.error) : url ? 'Saved.' : 'Removed.');
    });
  };

  // ======================================================================
  // Cross-course search (51): lessons from every open course for the portal search (team-plus.js buildIndex)
  // ======================================================================
  async function searchItems(){
    const ids = (await openList()).filter(id => COURSES[id].player), out = [];
    const cs = await Promise.all(ids.map(content));
    ids.forEach((id, n) => { const C = cs[n]; if (!C) return;
      eachPart(C, (m, p, i) => out.push({ kind:'Lesson', title:p.t, sub:cname(id) + ' · Module ' + m.n, text:(p.s || []).map(x => x.h + ' ' + strip(x.b)).join(' ') + ' ' + strip(p.ex) + ' ' + (p.terms || []).map(t => t.join(' ')).join(' '), href:COURSES[id].href + '#/' + m.id + '/' + (i + 1) })); });
    return out;
  }
  window.LT1 = { searchItems, glossary, content, COURSES };
})();
