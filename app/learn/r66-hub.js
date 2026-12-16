// Round 66 of the Portal Master Feature Plan (Dec 8 2026): learning extras on the Learning Hub home.
//   E9   Badges and streaks: a badge for every module passed (same pass rules as the course players), a day streak
//        (any lesson, quiz or video counts; Cairo days) with the last two weeks and streak milestones.
//   E10  Cohorts and deadlines: when Amr puts someone in a group (#cohorts), their course card shows the next module due.
//        On screen only: no reminder emails or messages are sent.
//   E19  Course ratings: "Rate the modules you finished", 1 to 5 stars and an optional comment. Amr sees them in #learnstats.
//   I18  Time left: each open course card shows about how long is left. Acquisitions is worked out from the lesson text
//        (200 words a minute plus video minutes); High-Ticket Sales uses its plan minutes; the others are labelled estimates.
// Database: learn_my_extras() (one call), course_ratings (own rows). Plugs into hub.js through window.LearnHub.
(function(){
  'use strict';
  const H = window.LearnHub; if (!H) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const plural = (n, a, b) => n + ' ' + (n === 1 ? a : (b || a + 's'));
  let X = null;   // learn_my_extras()
  const NAMES = { acq:'Real Estate Acquisitions', mkt:'Marketing', psy:'Psychology and Therapy', dsp:'Real Estate Dispositions', hts:'High-Ticket Sales', own:'Wholesaling Your Own Deals', cold:'The Cold Calling Playbook', lead:'The Lead Management Playbook' };
  const CODE = { acq:'ACQ', mkt:'MKT', psy:'PSY', dsp:'DSP', hts:'HTS', own:'OWN', cold:'CALL', lead:'LEAD' };
  const PLAN = { mkt:(window.COURSE || {}).plan, dsp:(window.DSP_COURSE || {}).plan, own:(window.OWN_COURSE || {}).plan, cold:(window.COLD_COURSE || {}).plan, lead:(window.LEAD_COURSE || {}).plan, hts:(window.HTS_COURSE || {}).plan };
  // minutes per module where the course gives no figure (labelled as an estimate on screen)
  const EST = { mkt:75, psy:60, dsp:60, own:60, cold:50, lead:50, hts:90, acq:45 };
  (window.EXTRA_COURSES || []).forEach(c => { NAMES[c.key] = c.title; CODE[c.key] = c.code; EST[c.key] = 50; });   // Dec 2026 team courses (course-list.js)
  const modTitle = (course, n) => { const p = PLAN[course]; const m = p && p.find(x => +String(x.id).replace(/\D/g, '') === +n); return m && m.t ? m.t : ''; };
  const dayStr = d => d.toISOString().slice(0, 10);
  const addDays = (s, n) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return dayStr(d); };
  const fmtDay = s => { try { return new Date(s + 'T12:00:00Z').toLocaleDateString('en-US', { month:'short', day:'numeric', timeZone:'UTC' }); } catch(e) { return s; } };
  const hm = m => { m = Math.max(0, Math.round(m)); const h = Math.floor(m / 60), r = m % 60; return h ? h + ' h' + (r ? ' ' + r + ' min' : '') : r + ' min'; };

  H.load = async function(){
    if (window.HUB_TEST) { X = window.HUB_TEST.extras || null; return; }
    if (!H.db) return;
    const r = await H.db.rpc('learn_my_extras').then(x => x, () => ({}));
    if (!r.error && r.data) X = r.data;
  };

  // ---------- streak ----------
  function streak(){
    const days = new Set((X && X.days) || []), today = (X && X.today) || dayStr(new Date());
    let cur = 0, d = days.has(today) ? today : addDays(today, -1);
    while (days.has(d)) { cur++; d = addDays(d, -1); }
    let best = 0, run = 0, prev = null;
    [...days].sort().forEach(x => { run = prev && addDays(prev, 1) === x ? run + 1 : 1; best = Math.max(best, run); prev = x; });
    const last14 = Array.from({ length:14 }, (_, i) => { const x = addDays(today, i - 13); return { day:x, on:days.has(x), today:x === today }; });
    return { cur, best, today:days.has(today), last14, total:days.size };
  }
  const MILES = [3, 7, 14, 30, 60, 100];

  // ---------- passed modules ----------
  const passed = course => ((X && X.passed) || []).filter(p => p.course === course).map(p => +p.module);

  // ---------- E9 + E10 summary above the course cards ----------
  H.topHtml = function(){
    if (!X || !H.COURSES.some(H.canOpen)) return '';
    const s = streak(), list = (X.passed || []).filter(p => H.COURSES.find(c => c.id === p.course && H.canOpen(c)));
    const miles = MILES.map(n => `<li class="r66-mile${s.best >= n ? ' is-on' : ''}" title="${esc(plural(n, 'day'))} in a row"><b>${n}</b><small>days</small></li>`).join('');
    const badges = list.slice(-12).reverse().map(p => `<li class="r66-badge r66-b-${esc(p.course)}" title="${esc(NAMES[p.course] + ', module ' + p.module + (modTitle(p.course, p.module) ? ': ' + modTitle(p.course, p.module) : ''))}">
        <span class="r66-bi" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 2l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 15.6 6.6 18.5l1.2-6L3.3 8.3l6.1-.7z"/></svg></span>
        <b>${esc(CODE[p.course])} M${esc(p.module)}</b><small>${esc(modTitle(p.course, p.module) || 'Module passed')}</small></li>`).join('');
    return `<section class="r66-wins" aria-labelledby="r66WinsH">
      <div class="r66-streak">
        <span class="cp-kick">Your streak</span>
        <h2 class="lh-h2" id="r66WinsH"><span class="r66-num">${s.cur}</span> ${s.cur === 1 ? 'day' : 'days'} in a row</h2>
        <p class="lh-sub">${s.cur ? (s.today ? 'You studied today. Come back tomorrow to keep it going.' : 'Study today to keep your streak.') : 'Open any lesson, quiz or video today to start a streak.'} Best: ${esc(plural(s.best, 'day'))}.</p>
        <ol class="r66-days" aria-label="The last 14 days">${s.last14.map(d => `<li class="${d.on ? 'is-on' : ''}${d.today ? ' is-today' : ''}" title="${esc(fmtDay(d.day))}${d.on ? ', studied' : ''}"><span class="sr">${esc(fmtDay(d.day))}${d.on ? ', studied' : ', no study'}</span></li>`).join('')}</ol>
        <ul class="r66-miles" aria-label="Streak milestones">${miles}</ul>
      </div>
      <div class="r66-badges">
        <span class="cp-kick">Badges</span>
        <h2 class="lh-h2">${list.length ? esc(plural(list.length, 'module')) + ' passed' : 'No badges yet'}</h2>
        ${list.length ? `<ul class="r66-blist">${badges}</ul>${list.length > 12 ? `<p class="lh-sub">Showing your 12 latest of ${list.length}.</p>` : ''}`
          : '<p class="lh-sub">Pass a module’s quiz or checkpoint to earn its badge.</p>'}
      </div>
    </section>`;
  };

  // ---------- I18 time left + E10 group deadline on each card ----------
  function timeLeft(c, p){
    const total = (p && p.total) || c.modules || 0; if (!total) return null;
    const done = new Set(passed(c.id)), doneCount = Math.max(done.size, (p && p.done) || 0);
    if (doneCount >= total) return { done:true };
    let mins = 0, est = false;
    if (c.id === 'acq' && X && (X.acq_minutes || []).length) {
      const by = {}; X.acq_minutes.forEach(m => by[m.module] = +m.minutes);
      for (let n = 1; n <= total; n++) if (!done.has(n)) { if (by[n] != null) mins += by[n]; else { mins += EST.acq; est = true; } }
    } else if (c.id === 'hts' && PLAN.hts) {
      PLAN.hts.slice(0, total).forEach(m => { if (!done.has(+String(m.id).replace(/\D/g, ''))) { if (m.mins) mins += +m.mins; else { mins += EST.hts; est = true; } } });
    } else { mins = (total - doneCount) * (EST[c.id] || 60); est = true; }
    return { mins, est };
  }
  function cohortLine(c){
    const today = (X && X.today) || dayStr(new Date()), done = new Set(passed(c.id));
    const groups = ((X && X.cohorts) || []).filter(g => g.course === c.id);
    return groups.map(g => {
      const next = (g.due || []).find(d => !done.has(+d.module));
      if (!next) return (g.due || []).length ? `<span class="r66-due is-ok">${esc(g.name)}: every due module passed</span>` : '';
      const late = next.due_on < today, soon = !late && next.due_on <= addDays(today, 3);
      return `<span class="r66-due${late ? ' is-late' : soon ? ' is-soon' : ''}">Your group ${esc(g.name)}: Module ${esc(next.module)} due ${esc(fmtDay(next.due_on))}${late ? ' · overdue' : ''}</span>`;
    }).join('');
  }
  H.cardExtra = function(c, ok, p){
    if (!ok || !X) return '';
    const t = timeLeft(c, p), parts = [];
    if (t) parts.push(t.done ? '<span class="r66-left is-done">Course finished</span>' : `<span class="r66-left">About ${esc(hm(t.mins))} left${t.est ? ' <small>(estimate)</small>' : ''}</span>`);
    const g = cohortLine(c); if (g) parts.push(g);
    return parts.length ? `<span class="r66-cardx">${parts.join('')}</span>` : '';
  };

  // ---------- E19 ratings ----------
  const rated = (course, n) => ((X && X.ratings) || []).find(r => r.course === course && +r.module === +n);
  let showRated = false;
  H.afterGridHtml = function(){
    if (!X) return '';
    const list = (X.passed || []).filter(p => H.COURSES.find(c => c.id === p.course && H.canOpen(c)));
    if (!list.length) return '';
    const todo = list.filter(p => !rated(p.course, p.module)), done = list.filter(p => rated(p.course, p.module));
    const row = p => { const r = rated(p.course, p.module) || {}, k = p.course + ':' + p.module, t = modTitle(p.course, p.module);
      return `<li class="r66-rate" data-k="${esc(k)}"><span class="r66-rt"><b>${esc(NAMES[p.course])} · Module ${esc(p.module)}</b>${t ? `<small>${esc(t)}</small>` : ''}</span>
        <span class="r66-stars" role="radiogroup" aria-label="Stars for ${esc(NAMES[p.course])} module ${esc(p.module)}">${[1, 2, 3, 4, 5].map(n =>
          `<button type="button" role="radio" aria-checked="${r.stars === n}" aria-label="${n} ${n === 1 ? 'star' : 'stars'}" data-r66star="${n}" class="${(r.stars || 0) >= n ? 'is-on' : ''}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 15.6 6.6 18.5l1.2-6L3.3 8.3l6.1-.7z"/></svg></button>`).join('')}</span>
        <label class="r66-cm"><span class="sr">Comment (optional)</span><textarea rows="2" maxlength="1000" placeholder="What helped, what was unclear (optional)" data-r66cm="1">${esc(r.comment || '')}</textarea></label>
        <span class="r66-ra"><button type="button" class="btn" data-r66save="1">${r.stars ? 'Update' : 'Save'}</button><span class="r66-msg" role="status"></span></span></li>`; };
    return `<section class="r66-ratings" aria-labelledby="r66RateH"><span class="cp-kick">Your feedback</span>
      <h2 class="lh-h2" id="r66RateH">Rate the modules you finished</h2>
      <p class="lh-sub">Amr reads every rating and comment to make the lessons better.</p>
      ${todo.length ? `<ul class="r66-rlist">${todo.slice(0, 5).map(row).join('')}</ul>${todo.length > 5 ? `<p class="lh-sub">${todo.length - 5} more after these.</p>` : ''}` : '<p class="lh-sub">You rated every module you finished. Thank you.</p>'}
      ${done.length ? `<details class="r66-done"${showRated ? ' open' : ''}><summary>${esc(plural(done.length, 'module'))} you rated</summary><ul class="r66-rlist">${done.map(row).join('')}</ul></details>` : ''}
    </section>`;
  };
  const pick = {};
  document.addEventListener('click', async e => {
    const st = e.target.closest('[data-r66star]'), sv = e.target.closest('[data-r66save]');
    if (!st && !sv) return;
    const li = e.target.closest('.r66-rate'); if (!li) return;
    const k = li.dataset.k;
    if (st) { pick[k] = +st.dataset.r66star; li.querySelectorAll('[data-r66star]').forEach(b => { const on = +b.dataset.r66star <= pick[k]; b.classList.toggle('is-on', on); b.setAttribute('aria-checked', String(+b.dataset.r66star === pick[k])); }); return; }
    const [course, mod] = k.split(':'), old = rated(course, mod), stars = pick[k] || (old && old.stars), msg = li.querySelector('.r66-msg');
    if (!stars) { msg.textContent = 'Pick 1 to 5 stars first.'; return; }
    const comment = (li.querySelector('[data-r66cm]').value || '').trim().slice(0, 1000) || null;
    sv.disabled = true; msg.textContent = 'Saving…';
    const row = { user_id:H.uid, course, module_no:+mod, stars, comment, updated_at:new Date().toISOString() };
    const r = window.HUB_TEST ? {} : await H.db.from('course_ratings').upsert(row).then(x => x, () => ({ error:{} }));
    sv.disabled = false;
    if (r.error) { msg.textContent = 'Couldn’t save. Try again.'; return; }
    X.ratings = (X.ratings || []).filter(x => !(x.course === course && +x.module === +mod)).concat([{ course, module:+mod, stars, comment }]);
    delete pick[k]; showRated = !!old; H.redraw();
  });
  window.R66Hub = { streak, timeLeft, get X(){ return X; }, set X(v){ X = v; } };
})();
