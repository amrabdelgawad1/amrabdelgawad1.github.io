// Learning Hub home (/app/learn/): every course on one page, in the same look as the course players.
// Each card opens its course for Amr and for people who have that course switched on in /app > Invite and access
// (plus Learning Hub). Everyone else sees the card locked, with "Request access" (round 29, E2).
// Round 29 also adds "Continue where you left off" (I16) and the Practice call scoring link (E8). Amr also gets the Review center and access counts.
// New course? Add it to COURSES below, give it an access switch in app.js (SECTION_NAMES) and its own player.
// Later, a locked card can show a price and a Buy button: see lockedFoot().
(function(){
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const MKT = window.COURSE || {}, PSY = window.PSY_COURSE || {}, DSP = window.DSP_COURSE || {}, HTS = window.HTS_COURSE || {}, OWN = window.OWN_COURSE || {}, COLD = window.COLD_COURSE || {}, LEAD = window.LEAD_COURSE || {};

  // Only the public facts live here (titles, blurbs, module counts). Lessons stay in the private storage bucket.
  const COURSES = [
    { id:'acq', key:'course', letter:'A', title:'Real Estate Acquisitions', href:'/course/', modules:15,
      sub:'From the first cold call to a signed contract: finding sellers, running the numbers, making offers and closing.',
      tags:['Calls and scripts', 'Deal math', 'Land and house calculators'] },
    { id:'mkt', key:MKT.access || 'mkt', team:MKT.team !== false, letter:'M', title:'Marketing', href:'/app/course/', modules:(MKT.plan || []).length || 16,
      sub:'From knowing your customer to running a full growth system: positioning, copy, brand, content, ads and analytics.',
      tags:['English and Arabic', 'Cost per deal calculator'] },
    { id:'psy', key:PSY.access || 'psy', team:PSY.team !== false, letter:'P', title:'Psychology and Therapy', href:'/app/psychology/', modules:PSY.modules || 30,
      sub:'From the foundations of psychology to therapy models, crisis skills, ethics and coaching practice.',
      tags:['English and Arabic', 'Thought record', 'Goal planner'] },
    { id:'dsp', key:DSP.access || 'dsp', team:DSP.team !== false, letter:'D', title:'Real Estate Dispositions', href:DSP.path || '/app/dispo/', modules:(DSP.plan || []).length || 10,
      sub:'Sell the contract acquisitions signed: from the handoff to a funded closing, with buyers who trust your numbers.',
      tags:['Module 1 open', 'Linda and Brenda cases'] },
    { id:'hts', key:HTS.access || 'hts', team:HTS.team !== false, letter:'H', title:'High-Ticket Sales', href:HTS.path || '/app/hts/', modules:(HTS.plan || []).length || 10,
      sub:'Close big purchases honestly: coaching programs, software and done-for-you services, from the first question to a clear decision.',
      tags:['Module 1 open', 'Coaching, SaaS and services'] },
    { id:'own', key:OWN.access || 'own', team:OWN.team !== false, letter:'O', title:'Wholesaling Your Own Deals', href:OWN.path || '/app/own/', modules:(OWN.plan || []).length || 15,
      sub:'Run your own wholesaling company from Egypt: set up legally, build the lead machine and the team, close deals and manage the money.',
      tags:['Module 1 open', 'Wexley and Wexley Talent'] },
    { id:'cold', key:COLD.access || 'cold', team:COLD.team !== false, letter:'C', title:'The Cold Calling Playbook', href:COLD.path || '/app/cold/', modules:(COLD.plan || []).length || 8,
      sub:'Call motivated sellers the right way: openers, discovery, objections, a clean handoff, follow-up and your numbers.',
      tags:['All 8 modules open', 'Scripts you can read word for word'] },
    { id:'lead', key:LEAD.access || 'lead', team:LEAD.team !== false, letter:'L', title:'The Lead Management Playbook', href:LEAD.path || '/app/lead/', modules:(LEAD.plan || []).length || 6,
      sub:'Work every lead the right way: fast first calls, a deep qualifying call, honest price talk, a clean handoff and a pipeline you own.',
      tags:['All 6 modules open', 'Calls and notes you can copy'] }
  ];
  // Dec 2026 team courses (Closing, Objection Handling and the rest) come from /app/course-list.js, live ones only.
  // Their covers use the course's own colors from that list (style added below), so nothing else changes here.
  const EXTRA = window.EXTRA_COURSES || [];
  EXTRA.forEach(x => COURSES.push({ id:x.key, key:x.key, team:true, letter:x.letter, title:x.title, href:x.path, modules:x.modules, sub:x.sub, tags:x.tags, extra:x }));

  let db = null, uid = null, owner = false, asLearner = false;
  const open = {}, prog = {}, people = {};
  // Round 66: add-ons (badges and streak, group deadlines, time left, ratings) plug in here; see app/learn/r66-hub.js
  const HUB = window.LearnHub = window.LearnHub || {};
  Object.assign(HUB, { COURSES, prog, open, canOpen:c => canOpen(c), redraw:() => draw() });
  // db, uid and owner are read live (Object.assign would copy their values once, while still null)
  Object.defineProperties(HUB, { db:{ get:() => db, configurable:true, enumerable:true }, uid:{ get:() => uid, configurable:true, enumerable:true }, owner:{ get:() => owner && !asLearner, configurable:true, enumerable:true } });
  const hook = (name, ...a) => { try { return typeof HUB[name] === 'function' ? (HUB[name](...a) || '') : ''; } catch(e) { console.warn('hub ' + name, e); return ''; } };

  // ---------- progress, read the same way each course saves it ----------
  // Marketing and Psychology save to learn_progress; Acquisitions keeps its own tables (course_state).
  function mktDone(d){
    const pass = MKT.pass || 80;
    return d && d.m ? Object.values(d.m).filter(m => ((m.quiz || {}).best || 0) >= pass).length : 0;
  }
  function psyDone(d){
    const kv = (d && d.kv) || {};
    const ids = new Set(Object.keys(kv).map(k => (k.match(/^(?:exam|best):(m\d+)$|^done:(m\d+):exam$/) || []).slice(1).find(Boolean)).filter(Boolean));
    return [...ids].filter(id => kv['done:' + id + ':exam'] === '1' || Math.max(+kv['exam:' + id] || 0, +kv['best:' + id] || 0) >= 16).length;   // 16 of 20 passes
  }
  // A module counts as passed when the module after it has opened (it opens only once the checkpoint is passed)
  function acqDone(s){
    const mods = (s && s.modules) || [], byNum = {};
    mods.forEach(m => byNum[m.number] = m);
    return mods.filter(m => byNum[m.number + 1] && byNum[m.number + 1].openForLearners).length;
  }
  const local = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch(e){ return null; } };

  async function loadProgress(){
    if (window.HUB_TEST) { Object.assign(prog, window.HUB_TEST.prog || {}); return; }
    const jobs = [];
    if (open.mkt || open.psy || open.dsp || open.own || open.cold || open.lead || EXTRA.some(x => open[x.key])) jobs.push(db.from('learn_progress').select('course,data').eq('user_id', uid).in('course', [MKT.id || 'mkt2', PSY.id || 'psy', DSP.id || 'dsp1', OWN.id || 'own1', COLD.id || 'cold1', LEAD.id || 'lead1'].concat(EXTRA.map(x => x.id))).then(({ data }) => {
      const row = id => ((data || []).find(r => r.course === id) || {}).data;
      // The device copy wins when it's newer (it saves first, the table a moment later)
      const pick = (a, b) => (b && (b.at || 0) > ((a && a.at) || 0)) ? b : a;
      if (open.mkt) prog.mkt = { done:mktDone(pick(row(MKT.id || 'mkt2'), local('cp1:' + uid + ':' + (MKT.id || 'mkt2')))), total:COURSES[1].modules };
      if (open.psy) prog.psy = { done:psyDone(pick(row(PSY.id || 'psy'), local('lh-psy-sync:' + uid))), total:COURSES[2].modules };
      if (open.dsp) { const d = pick(row(DSP.id || 'dsp1'), local('cp1:' + uid + ':' + (DSP.id || 'dsp1'))); prog.dsp = { done:d && d.m ? Object.values(d.m).filter(m => ((m.quiz || {}).best || 0) >= (DSP.pass || 85)).length : 0, total:COURSES[3].modules }; }
      if (open.own) { const d = pick(row(OWN.id || 'own1'), local('cp1:' + uid + ':' + (OWN.id || 'own1'))); prog.own = { done:d && d.m ? Object.values(d.m).filter(m => ((m.quiz || {}).best || 0) >= (OWN.pass || 85)).length : 0, total:(COURSES.find(c => c.id === 'own') || {}).modules || 15 }; }
      if (open.cold) { const d = pick(row(COLD.id || 'cold1'), local('cp1:' + uid + ':' + (COLD.id || 'cold1'))); prog.cold = { done:d && d.m ? Object.values(d.m).filter(m => ((m.quiz || {}).best || 0) >= (COLD.pass || 85)).length : 0, total:(COURSES.find(c => c.id === 'cold') || {}).modules || 8 }; }
      if (open.lead) { const d = pick(row(LEAD.id || 'lead1'), local('cp1:' + uid + ':' + (LEAD.id || 'lead1'))); prog.lead = { done:d && d.m ? Object.values(d.m).filter(m => ((m.quiz || {}).best || 0) >= (LEAD.pass || 85)).length : 0, total:(COURSES.find(c => c.id === 'lead') || {}).modules || 6 }; }
      EXTRA.forEach(x => { if (!open[x.key]) return; const d = pick(row(x.id), local('cp1:' + uid + ':' + x.id)); prog[x.key] = { done:d && d.m ? Object.values(d.m).filter(m => ((m.quiz || {}).best || 0) >= (x.pass || 85)).length : 0, total:x.modules }; });
    }, () => {}));
    if (open.acq) jobs.push(db.rpc('course_state', { p_content:false }).then(({ data, error }) => {
      if (!error && data) prog.acq = { done:acqDone(data), total:data.totalModules || (data.modules || []).length };
    }, () => {}));
    await Promise.all(jobs);
  }

  // Amr only: how many people can open each course (role plus extras, from portal_people()), and how much is waiting in the Review center
  let waiting = null;
  async function loadOwner(){
    if (window.HUB_TEST) { Object.assign(people, window.HUB_TEST.people || {}); waiting = window.HUB_TEST.waiting; return; }
    const [m, u, w] = await Promise.all([
      db.rpc('portal_people').then(r => r.error ? db.from('members').select('access,active') : r, () => ({})),   // older database: the extras list
      db.from('hub_uploads').select('id', { count:'exact', head:true }).eq('status', 'waiting').then(r => r, () => ({})),
      db.rpc('course_admin_waiting').then(r => r, () => ({}))
    ]);
    // Same rules as the access checks above: Acquisitions needs only its own switch, the others need Learning Hub too
    (m.data || []).filter(x => x.active).forEach(x => { const a = x.keys || x.access || []; COURSES.forEach(c => { if (a.includes(c.key) && (c.id === 'acq' || a.includes('learn'))) people[c.id] = (people[c.id] || 0) + 1; }); });
    if (u.count != null || w.data) waiting = (u.count || 0) + ((w.data || []).length);
  }

  // ---------- drawing ----------
  const lockIc = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
  const arrowIc = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  const canOpen = c => open[c.id] && !(owner && asLearner);

  // Course covers live in /app/course-art.js so the course pages can show the same ones
  const art = (c, locked, mods) => window.CourseArt.art(c, locked, mods);
  const lockIcon = window.CourseArt.lockIc;
  // When a price is added later, this is where the price and a Buy button go
  // Round 29 (E2): "Request access" sends Amr the same bell alert as before (request_course_access, once a day per course;
  // it also shows on his command center under Waiting for you). The card then shows when this person last asked
  // (my_course_requests). Nothing here changes who can open what: Amr still switches courses on in Invite and access.
  const LABEL = { course:'Real Estate Acquisitions', mkt:'Marketing', psy:'Psychology and Therapy', dsp:'Real Estate Dispositions', hts:'High-Ticket Sales', own:'Wholesaling Your Own Deals', cold:'The Cold Calling Playbook', lead:'The Lead Management Playbook' };
  EXTRA.forEach(x => LABEL[x.key] = x.title);
  const labelOf = key => LABEL[key] || key.replace(/_/g, ' ').replace(/\b\w/g, x => x.toUpperCase());
  const asked = {};   // label -> last time this person asked
  const fmtWhen = at => { if (window.PortalUI && window.PortalUI.when) return window.PortalUI.when(at, { zone:false });
    try { return new Date(at).toLocaleString('en-US', { month:'short', day:'numeric', hour:'numeric', minute:'2-digit', hour12:true }); } catch (e) { return ''; } };
  function lockedFoot(c){
    const at = c && asked[labelOf(c.key)], recent = at && Date.now() - new Date(at).getTime() < 864e5;
    return `<p class="lh-lockmsg">${lockIcon}<span>Locked.</span>${c && c.key && !owner
      ? `<button type="button" class="btn lh-ask" data-ask="${esc(c.key)}"${recent ? ' disabled' : ''}>${recent ? 'Requested' : at ? 'Ask again' : 'Request access'}</button>`
      : '<span>Ask Amr to open this course for you.</span>'}</p>${at ? `<span class="lh-asked">You asked Amr on ${esc(fmtWhen(at))}. He opens courses in Invite and access.</span>` : ''}`;
  }
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-ask]'); if (!b || !db || b.disabled) return;
    e.preventDefault(); b.disabled = true; b.textContent = 'Sending…';
    const r = await db.rpc('request_course_access', { p_course:b.dataset.ask }).then(x => x, () => ({ error:{} }));
    if (r.error) { b.textContent = 'Couldn’t send. Try again'; b.disabled = false; return; }
    const k = labelOf(b.dataset.ask);
    if (!(asked[k] && r.data === 'already')) asked[k] = new Date().toISOString();
    draw();
  });
  function loadAsked(){
    if (!db || owner || window.HUB_TEST) return Promise.resolve();
    return db.rpc('my_course_requests').then(r => { (r.data || []).forEach(x => asked[x.label] = x.asked_at); }, () => {});
  }

  // Round 29 (I16): "Continue where you left off", one row per course in progress (my_resume). Each row opens the exact
  // lesson; the course's own video player then picks up at the saved time, shown here as "Video at 4:12".
  let resume = [];
  function loadResume(){
    if (!db || window.HUB_TEST) { resume = (window.HUB_TEST && window.HUB_TEST.resume) || []; return Promise.resolve(); }
    return db.rpc('my_resume').then(r => { resume = Array.isArray(r.data) ? r.data : []; }, () => {});
  }
  const clock = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  function resumeHtml(){
    const list = resume.map(r => [r, COURSES.find(c => c.id === r.course)]).filter(([r, c]) => c && canOpen(c) && /^\/[^\/\\]/.test(r.href || ''));
    if (!list.length) return '';
    return `<section aria-labelledby="lhResH"><h2 class="lh-h2" id="lhResH">Continue where you left off</h2><div class="lh-resume">${list.map(([r, c]) =>
      `<a class="lh-res" href="${esc(r.href)}"><span class="lh-res-l lh-res-${c.id}" aria-hidden="true">${c.letter}</span>
        <span class="lh-res-t"><small>${esc(c.title)}${r.sub ? ' · ' + esc(r.sub) : ''}${r.at ? ' · ' + esc(fmtWhen(r.at)) : ''}</small><b>${esc(r.title || 'Your last lesson')}</b></span>
        ${r.pos ? `<span class="lh-res-v">Video at ${clock(r.pos)}</span>` : ''}${arrowIc}</a>`).join('')}</div></section>`;
  }
  const chev = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  const N = window.CourseNav;
  function card(c){
    const ok = canOpen(c), p = prog[c.id], mods = (p && p.total) || c.modules;
    const pct = p && p.total ? Math.round(p.done / p.total * 100) : 0;
    const extra = hook('cardExtra', c, ok, p);
    const inner = `${art(c, !ok, mods)}<span class="hb-name">${esc(c.title)}</span><span class="hb-meta">${mods ? mods + ' modules' : ''}${ok && p && p.done ? ' · ' + p.done + ' passed' : ''}</span>`;
    return `<article class="lh-course hb-card${ok ? '' : ' is-locked'}" data-course="${c.id}">
      ${ok ? `<a class="hb-link" href="/app/#coursehome/${c.id}" title="${esc(c.sub)}">${inner}</a>` : `<div class="hb-link">${inner}</div>`}
      ${ok && p && p.done ? `<span class="lh-prog" role="progressbar" aria-label="${esc(c.title)} progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><span class="cp-bar"><i style="width:${pct}%"></i></span><b>${pct}%</b></span>` : ''}
      ${ok ? `<button type="button" class="hb-open" data-open="${c.id}" aria-expanded="false" aria-label="Show the modules in ${esc(c.title)}">${chev}<span>Modules</span></button>` : lockedFoot(c)}
      ${extra ? `<div class="hb-extra">${extra}</div>` : ''}
      ${owner && !asLearner ? `<span class="lh-own">${people[c.id] ? `<b>${people[c.id]}</b> with access` : 'Only you'}</span>` : ''}
    </article>`;
  }

  // ---------- search and topic filter (they hide cards, so typing never redraws the page) ----------
  let query = '', topic = 'all', openId = '', openMod = 0, deep = false;
  const titles = {};   // course id -> modules with lessons, once loaded
  const groups = () => {
    const used = new Set(), out = N.TOPICS.map(t => ({ ...t, list:t.keys.map(k => COURSES.find(c => c.id === k)).filter(Boolean) }));
    out.forEach(g => g.list.forEach(c => used.add(c.id)));
    const rest = COURSES.filter(c => !used.has(c.id));
    if (rest.length) out[out.length - 1].list.push(...rest);
    return out.filter(g => g.list.length);
  };
  const BIG = ['mkt', 'psy', 'dsp'];   // large course files: searched only when asked
  async function loadTitles(all){
    const list = COURSES.filter(c => canOpen(c) && !titles[c.id] && (all || !BIG.includes(c.id)));
    for (let i = 0; i < list.length; i += 5) {
      await Promise.all(list.slice(i, i + 5).map(c => N.modules(db, c.id).then(m => { titles[c.id] = m; }, () => {})));
      results();
    }
  }
  function results(){
    const box = $('hbHits'); if (!box) return;
    const q = query.trim().toLowerCase();
    if (q.length < 2) { box.innerHTML = ''; return; }
    const hits = [];
    COURSES.filter(canOpen).forEach(c => (titles[c.id] || []).forEach(m => {
      if (String(m.title).toLowerCase().includes(q)) hits.push({ href:m.href, t:m.title, w:c.title + ' · module ' + m.n });
      m.lessons.forEach(l => { if (String(l.t).toLowerCase().includes(q)) hits.push({ href:l.href, t:l.t, w:c.title + ' · ' + m.title }); });
    }));
    const waiting = COURSES.some(c => canOpen(c) && !titles[c.id] && !BIG.includes(c.id));
    const big = !deep && COURSES.some(c => canOpen(c) && BIG.includes(c.id) && !titles[c.id]);
    box.innerHTML = `<h2 class="cn-h">Modules and lessons</h2>` +
      (hits.length ? `<ul>${hits.slice(0, 40).map(h => `<li><a href="${esc(h.href)}"><b>${esc(h.t)}</b><small>${esc(h.w)}</small></a></li>`).join('')}</ul>${hits.length > 40 ? `<p class="hb-note">${hits.length - 40} more. Type a longer word to narrow it.</p>` : ''}`
        : `<p class="hb-note">${waiting ? 'Looking inside the lessons…' : 'No module or lesson title matches.'}</p>`) +
      (big ? '<button type="button" class="btn hb-deep">Also search Marketing, Psychology and Dispositions (a bigger download the first time)</button>' : '');
  }
  function filter(){
    const q = query.trim().toLowerCase();
    let shown = 0;
    document.querySelectorAll('.hb-group').forEach(g => {
      let n = 0;
      g.querySelectorAll('.hb-card').forEach(el => {
        const c = COURSES.find(x => x.id === el.dataset.course);
        const match = !q || (c.title + ' ' + c.sub + ' ' + (c.tags || []).join(' ')).toLowerCase().includes(q);
        el.hidden = !match; if (match) n++;
      });
      g.hidden = !n || (topic !== 'all' && g.dataset.topic !== topic);
      if (!g.hidden) shown += n;
    });
    const none = $('hbNone'); if (none) none.hidden = !!shown;
    document.querySelectorAll('.hb-extraBlocks').forEach(x => x.hidden = !!q);
    document.querySelectorAll('[data-topic-btn]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.topicBtn === topic)));
    results();
  }

  // ---------- a card's modules and lessons, opened under its row ----------
  async function panel(){
    document.querySelectorAll('.hb-panel').forEach(x => x.remove());
    document.querySelectorAll('[data-open]').forEach(b => b.setAttribute('aria-expanded', String(b.dataset.open === openId)));
    const c = COURSES.find(x => x.id === openId);
    const el = c && document.querySelector('.hb-card[data-course="' + openId + '"]');
    if (!el || el.hidden) return;
    const row = [...el.parentNode.children].filter(x => x.classList.contains('hb-card') && !x.hidden && x.offsetTop === el.offsetTop);
    const box = document.createElement('div'); box.className = 'hb-panel'; box.setAttribute('role', 'region'); box.setAttribute('aria-label', c.title + ' modules');
    box.innerHTML = '<p class="hb-note">Loading the modules…</p>';
    row[row.length - 1].after(box);
    const paint = list => {
      openMod = Math.min(openMod, list.length - 1);
      const m = list[openMod];
      box.innerHTML = m ? `<ol class="hb-mods">${list.map((x, i) => `<li><button type="button" data-mod="${i}" aria-pressed="${i === openMod}"><b>${x.n}</b><span>${esc(x.title)}</span></button></li>`).join('')}</ol>
        <div class="hb-less"><h3>${esc(m.title)}</h3><div class="cn-lessons">${N.lessonsHtml(m)}</div></div>` : '<p class="hb-note">No modules yet.</p>';
    };
    try {
      const list = titles[c.id] || (titles[c.id] = await N.modules(db, c.id));
      if (box.isConnected) paint(list);
      box.addEventListener('click', e => { const b = e.target.closest('[data-mod]'); if (!b) return; openMod = +b.dataset.mod; paint(list); box.querySelector('[data-mod="' + openMod + '"]').focus(); });
    } catch(e) {
      if (box.isConnected) box.innerHTML = `<p class="hb-note">Couldn’t load the modules. <a href="/app/#coursehome/${c.id}">Open the course page</a></p>`;
    }
  }
  document.addEventListener('click', e => {
    const o = e.target.closest('[data-open]');
    if (o) { openId = openId === o.dataset.open ? '' : o.dataset.open; openMod = 0; panel(); return; }
    const t = e.target.closest('[data-topic-btn]');
    if (t) { topic = t.dataset.topicBtn; openId = ''; filter(); panel(); return; }
    if (e.target.closest('.hb-deep')) { deep = true; e.target.closest('.hb-deep').textContent = 'Searching…'; loadTitles(true).then(results); }
  });
  document.addEventListener('input', e => {
    if (e.target.id !== 'hbQ') return;
    query = e.target.value; openId = ''; filter(); panel();
    if (query.trim().length >= 2 && db) loadTitles(deep);
  });

  let review = null;
  function loadReview(){
    if (!db || window.HUB_TEST) return;
    // Acquisitions cards come from portal_review_today; Marketing and Psychology cards are rows in review_cards (due_on is the learner's own day).
    // The Daily review page shows at most 20 of those, so the same cap applies here.
    const d = new Date(), p = n => String(n).padStart(2, '0'), today = d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
    Promise.all([
      db.rpc('portal_review_today').then(r => r, () => ({})),
      db.from('review_cards').select('card', { count:'exact', head:true }).eq('user_id', uid).or('module_id.like.mkt:%,module_id.like.psy:%').lte('due_on', today).then(r => r, () => ({}))
    ]).then(([a, b]) => {
      if (!a || a.error || !a.data) return;
      review = (a.data.cards || []).length + Math.min(20, (b && !b.error && b.count) || 0); draw();
    });
  }
  function draw(){
    const mine = COURSES.filter(canOpen).length;
    const cover = k => { const c = COURSES.find(x => x.id === k); return c ? art(c, !canOpen(c), 0) : ''; };
    const focus = document.activeElement && document.activeElement.id === 'hbQ';
    $('lhMain').innerHTML = `<div class="lh-wrap">
      <h1 class="sr">Your courses</h1>
      <div class="hb-bar">
        <label class="hb-q"><span class="sr">Search</span><input id="hbQ" type="search" autocomplete="off" placeholder="Search a course, module or lesson" value="${esc(query)}"></label>
        <div class="hb-chips" role="group" aria-label="Topic">${[{ id:'all', name:'All' }, ...N.TOPICS].map(t => `<button type="button" data-topic-btn="${t.id}" aria-pressed="false">${esc(t.name)}</button>`).join('')}</div>
      </div>
      <div class="hb-extraBlocks">${resumeHtml()}${N.pathHtml(N.PATHS[0], '', cover)}${N.pathHtml(N.PATHS[1], '', cover)}</div>
      ${groups().map(g => `<section class="hb-group" data-topic="${g.id}" aria-label="${esc(g.name)}"><h2 class="cn-h">${esc(g.name)}</h2><div class="hb-grid">${g.list.map(card).join('')}</div></section>`).join('')}
      <p class="hb-note" id="hbNone" hidden>No course matches that search.</p>
      <section id="hbHits" class="hb-hits" aria-live="polite"></section>
      <div class="hb-extraBlocks">${hook('topHtml')}
      ${hook('afterGridHtml')}</div>
      ${mine ? `<section aria-label="Daily review"><div class="lh-tools">
          <a class="lh-tool" href="/app/#daily"><span class="lh-ic"><svg viewBox="0 0 24 24"><rect x="3" y="6" width="13" height="14" rx="2"/><path d="M8 3h11a2 2 0 0 1 2 2v12"/></svg></span>
            <span><b>Daily review</b><small>${review == null ? 'Questions you missed come back until they stick' : review ? review + ' card' + (review === 1 ? '' : 's') + ' today · about ' + Math.max(1, Math.round(review / 2)) + ' min' : 'Nothing due today'}</small></span>${review ? `<span class="lh-count">${review} today</span>` : ''}</a>
          ${canOpen(COURSES[0]) ? `<a class="lh-tool" href="/app/#scoring"><span class="lh-ic"><svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></span>
            <span><b>Practice call scoring</b><small>Upload a practice call, score yourself on the 50-point scorecard, then see Amr’s score and notes</small></span></a>` : ''}
        </div></section>` : ''}
      ${owner && !asLearner ? `
      <section aria-label="For Amr"><h2 class="lh-h2">For you</h2>
        <div class="lh-tools">
          <a class="lh-tool" href="/app/#review"><span class="lh-ic"><svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></span>
            <span><b>Review center</b><small>Recordings, files and written drills from every course</small></span>${waiting ? `<span class="lh-count">${waiting} waiting</span>` : ''}</a>
          <a class="lh-tool" href="/app/#builder"><span class="lh-ic"><svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg></span>
            <span><b>Course builder</b><small>Edit any course without code, publish when ready</small></span></a>
          <a class="lh-tool" href="/app/#people"><span class="lh-ic"><svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="4"/><path d="M2 21c1.2-3.6 3.8-5.5 7-5.5s5.8 1.9 7 5.5M17 11h6M20 8v6"/></svg></span>
            <span><b>Invite and access</b><small>Choose who opens which course</small></span></a>
        </div></section>` : ''}
    </div>`;
    filter(); panel();
    if (focus) { const q = $('hbQ'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
  }

  function msg(text, link){
    $('lhMain').innerHTML = `<div class="cp-msg cp-card"><p>${text}</p>${link ? `<p><a class="btn" href="${link[0]}">${link[1]}</a></p>` : ''}</div>`;
  }

  async function start(){
    if (window.HUB_TEST) {
      owner = !!window.HUB_TEST.owner; COURSES.forEach(c => open[c.id] = owner || (window.HUB_TEST.open || []).includes(c.id));
    } else {
      const cfg = window.TRACKER_CONFIG || {};
      if (!window.supabase || !/^https:\/\//.test(cfg.supabaseUrl || '')) return msg('Couldn’t connect. Check your internet and reload.');
      db = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);
      const { data:{ session } } = await db.auth.getSession();
      if (!session) return msg('Sign in to the app first, then come back here.', ['/app/', 'Go to sign in']);
      uid = session.user.id;
      let res;
      // Marketing and Psychology need "Learning Hub" plus their own switch (learn_can_open).
      // Acquisitions has always opened on its own switch alone (course_has_access), so it keeps that rule.
      const check = c => c.id === 'acq' ? db.rpc('course_has_access') : db.rpc('learn_can_open', { p_course:c.key });
      try { res = await Promise.all([db.rpc('is_tracker_admin'), db.rpc('learn_can_open', { p_course:'learn' }), ...COURSES.map(check)]); }
      catch(e) { return msg('Couldn’t load the Learning Hub. Check your internet and reload.'); }
      owner = res[0].data === true;
      // A course with team:false in its course.js is Amr-only for now (its player refuses everyone else)
      COURSES.forEach((c, i) => open[c.id] = owner || (c.team !== false && res[i + 2].data === true));
      // Round 29 (E2): with nothing open yet, people still see every course, locked, each with its Request access button
    }
    if (owner) { $('lhView').hidden = false; $('lhAsLearner').addEventListener('change', e => { asLearner = e.target.checked; draw(); }); }
    // The shared top bar (portal-shell.js): Apps menu and the person's name. "Back to app" moves into the Apps menu.
    if (window.PortalShell) window.PortalShell.start({ db, header:document.querySelector('.cp-top'), page:'learn', brand:document.querySelector('.cp-brand'),
      hide:[document.querySelector('.lh-back')],
      test:window.HUB_TEST ? { role:owner ? 'owner' : 'agent', keys:[].concat(open.acq ? ['course'] : [], open.mkt ? ['learn', 'mkt'] : [], open.psy ? ['learn', 'psy'] : [], open.dsp ? ['learn', 'dsp'] : [], open.own ? ['learn', 'own'] : [], open.cold ? ['learn', 'cold'] : [], open.lead ? ['learn', 'lead'] : [], open.hts ? ['learn', 'hts'] : []).concat(...EXTRA.map(x => open[x.key] ? ['learn', x.key] : [])) } : null });
    const bar = document.querySelector('.cp-top');
    if (bar) bar.insertBefore(N.moodButton(), bar.querySelector('.p-me'));
    draw();                                         // show the cards at once, then fill in progress
    loadReview();
    await Promise.all([loadProgress(), owner ? loadOwner() : null, loadResume(), loadAsked(), typeof HUB.load === 'function' ? Promise.resolve(HUB.load()).catch(e => console.warn('hub load', e)) : null]).catch(() => {});
    draw();
  }
  start();
})();
