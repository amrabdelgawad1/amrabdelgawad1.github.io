// Lane 3 batch 7: read-only records and reports for Amr. No new tables; nothing here saves or sends.
//   #teamrecords   coaching history per rep, person timeline, sign-in history, time off calendar
//   #hirereports   applicant search, where applicants drop off, time to hire
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, card, empty, failed, f, opt, table, plural } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const CAIRO = 'Africa/Cairo';
  const fmt = (at, o) => new Intl.DateTimeFormat('en-US', Object.assign({ timeZone:CAIRO }, o)).format(new Date(at));
  const stamp = at => fmt(at, { month:'short', day:'numeric', year:'numeric', hour:'numeric', minute:'2-digit' });
  const dayOnly = d => fmt(String(d).slice(0, 10) + 'T12:00:00Z', { month:'short', day:'numeric', year:'numeric' });
  const item = html => '<div class="l3r-item">' + html + '</div>';
  const line = (when, what, more) => item('<small>' + esc(when) + '</small><br><span>' + esc(what) + '</span>' + (more ? '<br><span dir="auto">' + esc(more) + '</span>' : ''));
  const list = (rows, none) => rows.length ? rows.sort((a, b) => b.at - a.at).map(r => line(r.when, r.what, r.more)).join('') : empty(none);
  const ev = (raw, what, more, isDay) => ({ at:+new Date(isDay ? String(raw).slice(0, 10) + 'T12:00:00Z' : raw), when:isDay ? dayOnly(raw) : stamp(raw), what, more });

  // Loads every query; shows the first error instead of a half-true page.
  async function get(c, wanted){
    const res = await Promise.all(wanted.map(q => safe(q)));
    if (!c.ok()) return null;
    const bad = res.find(r => r.error);
    if (bad) { c.host.innerHTML = failed(bad.error); return null; }
    return res.map(r => r.data || []);
  }
  const qMembers = () => db().from('members').select('user_id,name,role,active').order('name');

  let who = null;
  async function person(c){
    const d = await get(c, [qMembers()]); if (!d) return null;
    const ppl = d[0].filter(p => p.role !== 'owner');
    if (!ppl.length) { c.host.innerHTML = empty('No team members yet. Invite them in Invite and access.'); return null; }
    const p = ppl.find(x => x.user_id === who) || ppl[0]; who = p.user_id;
    return { p, pick:card('Team member', '', f('Pick one', '<select id="l3rWho">' + ppl.map(x => opt(x.user_id, x.name + (x.active ? '' : ' (inactive)'), x.user_id === p.user_id)).join('') + '</select>')) };
  }
  function paint(c, html){
    c.host.innerHTML = html;
    const s = c.host.querySelector('#l3rWho'); if (s) s.addEventListener('change', () => { who = s.value; c.reload(); });
  }

  // ---------- coaching history ----------
  async function coachingTab(c){
    const w = await person(c); if (!w) return;
    const id = w.p.user_id;
    const d = await get(c, [db().from('coach_plans').select('*').eq('user_id', id), db().from('coach_slots').select('*').eq('booked_by', id), db().rpc('portal_coaching', { p_limit:200 }),
      db().from('coach_pairs').select('*')]); if (!d) return;
    const [plans, slots, posts] = d, pairs = d[3].filter(x => x.a === id || x.b === id);
    const e = await get(c, [plans.length ? db().from('coach_plan_steps').select('*').in('plan_id', plans.map(p => p.id)) : Promise.resolve({ data:[] })]); if (!e) return;
    const rows = [];
    plans.forEach(p => rows.push(ev(p.started_on || p.created_at, 'Plan started', p.title, true)));
    e[0].filter(s => s.done_at && plans.some(p => p.id === s.plan_id)).forEach(s => rows.push(ev(s.done_at, 'Plan step done', s.body)));
    slots.forEach(s => rows.push(ev(s.starts_at, +new Date(s.starts_at) > Date.now() ? 'Session booked' : 'Coaching session', s.topic)));
    posts.filter(p => p.user_id === id).forEach(p => rows.push(ev(p.at, 'Coaching post', p.title || p.body)));
    pairs.forEach(x => rows.push(ev(x.created_at, 'Peer pairing', (x.a === id ? x.b_name : x.a_name) || '')));
    paint(c, w.pick + card('Coaching history', String(rows.length), list(rows, 'No coaching recorded for this person yet.')));
  }

  // ---------- person timeline ----------
  const show = v => v == null ? '' : typeof v === 'object' ? Object.entries(v).map(([k, x]) => k + ' ' + (x == null ? '-' : typeof x === 'object' ? JSON.stringify(x) : x)).join(', ') : String(v);
  async function timelineTab(c){
    const w = await person(c); if (!w) return;
    const id = w.p.user_id;
    const d = await get(c, [db().from('audit_log').select('at,area,target,target_name,what,before,after').order('at', { ascending:false }).limit(1000),
      db().from('person_docs').select('*').eq('user_id', id), db().from('rep_certs').select('*').eq('user_id', id), db().from('time_off').select('*').eq('user_id', id)]); if (!d) return;
    const [log, docs, certs, off] = d, rows = [];
    const REC = { rep_people:'Personal details', rep_profiles:'Skills', person_docs:'File', rep_certs:'Certification', rep_equipment:'Equipment' }, OP = { insert:'added', update:'changed', delete:'removed' };
    const label = r => { const [t, o] = String(r.what).split(':'); return r.area === 'Person' && REC[t] ? REC[t] + ' ' + (OP[o] || o) : r.area + ': ' + r.what; };
    log.filter(r => (r.target === id || r.target_name === w.p.name) && !/^(person_docs|rep_certs):insert$/.test(r.what)).forEach(r => rows.push(ev(r.at, label(r), [show(r.before), show(r.after)].filter(Boolean).join(' → ').slice(0, 240))));
    docs.forEach(x => x.created_at && rows.push(ev(x.created_at, 'File added', x.title)));
    certs.forEach(x => { const at = x.issued_on || x.created_at; if (at) rows.push(ev(at, 'Certification', x.name, true)); });
    off.forEach(x => x.created_at && rows.push(ev(x.created_at, 'Time off requested', dayOnly(x.starts_on) + ' - ' + dayOnly(x.ends_on) + ' · ' + x.status)));
    paint(c, w.pick + card('Person timeline', String(rows.length), list(rows, 'Nothing recorded for this person yet.')) +
      '<p class="p-hint">Shows logged changes to access, pay and personal records (from the latest 1,000), files, certifications and time off.</p>');
  }

  // ---------- sign-ins ----------
  async function signinsTab(c){
    const w = await person(c); if (!w) return;
    const d = await get(c, [db().rpc('portal_activity', { p_days:90 })]); if (!d) return;
    const all = d[0], mine = all.filter(r => r.kind === 'signed_in' && r.who === w.p.name);
    const days = new Set(mine.map(r => fmt(r.at, { year:'numeric', month:'2-digit', day:'2-digit' }))).size;
    paint(c, w.pick + card('Sign-in history', String(mine.length), mine.length ? '<p><span>Days signed in:</span> <b>' + days + '</b></p>' + mine.map(r => item(esc(stamp(r.at)))).join('') : empty('No sign-ins in the last 90 days.')) +
      '<p class="p-hint">Cairo time, last 90 days. The portal notes at most one sign-in every 6 hours.</p>' + (all.length >= 400 ? '<p class="p-hint">The activity log is full, so older sign-ins may be missing.</p>' : ''));
  }

  // ---------- time off calendar ----------
  let month = null;
  async function calendarTab(c){
    if (!month) month = fmt(Date.now(), { year:'numeric', month:'2-digit' }).replace(/(\d+)\/(\d+)/, '$2-$1');
    const [y, m] = month.split('-').map(Number), n = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const first = month + '-01', last = month + '-' + String(n).padStart(2, '0');
    const d = await get(c, [qMembers(), db().from('time_off').select('*').in('status', ['pending', 'approved']).lte('starts_on', last).gte('ends_on', first).order('starts_on'),
      db().from('team_holidays').select('country,day,name').gte('day', first).lte('day', last)]); if (!d) return;
    const [ppl, off, hols] = d, name = id => (ppl.find(p => p.user_id === id) || {}).name || 'Former teammate';
    const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
    let cells = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(x => '<div class="l3r-head">' + x + '</div>').join('') + '<div class="l3r-blank"></div>'.repeat(lead);
    for (let i = 1; i <= n; i++) {
      const k = month + '-' + String(i).padStart(2, '0');
      cells += '<div><b>' + i + '</b>' + off.filter(o => k >= o.starts_on && k <= o.ends_on).map(o => '<span class="l3r-chip is-' + esc(o.status) + '" title="' + esc(name(o.user_id)) + '">' + esc(name(o.user_id).split(' ')[0]) + '</span>').join('') +
        hols.filter(h => h.day === k).map(h => '<span class="l3r-chip is-holiday" title="' + esc(h.name + ' · ' + h.country) + '">' + esc(h.name) + '</span>').join('') + '</div>';
    }
    const title = fmt(first + 'T12:00:00Z', { month:'long', year:'numeric' });
    c.host.innerHTML = card(title, '', '<div class="px-tools"><button type="button" class="p-btn is-ghost" data-m="-1">Month before</button><button type="button" class="p-btn is-ghost" data-m="1">Month after</button></div>' +
        '<div class="l3r-cal">' + cells + '</div><p class="p-hint">Filled means approved, dashed means waiting, slanted means a holiday.</p>') +
      card('Requests this month', String(off.length), off.length ? off.map(o => item('<b>' + esc(name(o.user_id)) + '</b> · <span>' + esc(o.status === 'approved' ? 'Approved' : 'Waiting') + '</span><br><small>' + esc(dayOnly(o.starts_on) + ' - ' + dayOnly(o.ends_on)) + '</small>' + (o.reason ? '<br><span dir="auto">' + esc(o.reason) + '</span>' : ''))).join('') + '<p><a href="#schedule">Decide requests on the Schedule</a></p>' : empty('No time off this month.'));
    c.host.querySelectorAll('[data-m]').forEach(b => b.addEventListener('click', () => { const t = new Date(Date.UTC(y, m - 1 + +b.dataset.m, 1)); month = t.toISOString().slice(0, 7); c.reload(); }));
  }

  // ---------- applicants ----------
  const qApps = () => db().from('job_applications').select('id,name,email,country,city,english,experience,why,note,hours,stage,stage_at,created_at,post_id,voice_at,quiz_at,interview_at,roleplay_at,offer_at').order('created_at', { ascending:false }).limit(1000);
  const qPosts = () => db().from('job_posts').select('id,title');
  const jobOf = (posts, a) => (posts.find(p => p.id === a.post_id) || {}).title || 'No job picked';
  const S = { q:'', english:'', stage:'', post:'' };
  async function searchTab(c){
    const d = await get(c, [qApps(), qPosts()]); if (!d) return;
    const [apps, posts] = d;
    const uniq = k => [...new Set(apps.map(a => a[k]).filter(Boolean))].sort();
    c.host.innerHTML = card('Search', '', '<div class="px-form">' +
        f('Skill or language words', '<input type="search" data-k="q" value="' + esc(S.q) + '" placeholder="closing, real estate, Arabic">', 'px-wide') +
        f('English level', '<select data-k="english">' + opt('', 'Any', !S.english) + uniq('english').map(x => opt(x, x, x === S.english)).join('') + '</select>') +
        f('Stage', '<select data-k="stage">' + opt('', 'Any', !S.stage) + uniq('stage').map(x => opt(x, x, x === S.stage)).join('') + '</select>') +
        f('Job', '<select data-k="post">' + opt('', 'Any', !S.post) + posts.map(p => opt(p.id, p.title, String(p.id) === S.post)).join('') + '</select>') + '</div>' +
        '<p class="p-hint">Every word must appear in their experience, reason, your note, name or place. Applications have no separate language field.</p>') + '<div data-out></div>';
    const draw = () => {
      const words = S.q.toLowerCase().split(/[\s,]+/).filter(Boolean);
      const hit = apps.filter(a => (!S.english || a.english === S.english) && (!S.stage || a.stage === S.stage) && (!S.post || String(a.post_id) === S.post) &&
        words.every(x => [a.name, a.experience, a.why, a.note, a.country, a.city].join(' ').toLowerCase().includes(x)));
      c.host.querySelector('[data-out]').innerHTML = card('Matches', String(hit.length), hit.length ? hit.slice(0, 50).map(a => item('<b>' + esc(a.name) + '</b> · <span>' + esc(a.stage) + '</span><br><small>' +
          esc([jobOf(posts, a), a.english, a.country, a.email].filter(Boolean).join(' · ')) + '</small>' + (a.experience ? '<br><span dir="auto">' + esc(a.experience.slice(0, 200)) + '</span>' : ''))).join('') +
          (hit.length > 50 ? '<p class="p-hint">Showing the first 50. Add a word to narrow it.</p>' : '') : empty('No one matches.'));
    };
    c.host.querySelectorAll('[data-k]').forEach(el => el.addEventListener('input', () => { S[el.dataset.k] = el.value; draw(); }));
    draw();
  }

  // Furthest step each applicant reached, from the stage and from what is on file (a rejected one keeps only the evidence).
  const STEPS = [['Applied'], ['Screened', 'screened'], ['Voice test', 'voice_test', 'voice_at'], ['Roleplay', 'roleplay', 'roleplay_at', 'interview_at'], ['Offer', 'offer', 'offer_at'], ['Hired', 'hired']];
  const reached = a => { let top = 0; STEPS.forEach((s, i) => { if (s[1] && (a.stage === s[1] || s.slice(2).some(k => a[k]))) top = i; }); return top; };
  async function dropTab(c){
    const d = await get(c, [qApps(), qPosts()]); if (!d) return;
    const [apps, posts] = d;
    const tableFor = rows => table(['Step', 'Reached', 'Stopped here', 'Of those who reached it'], STEPS.map((s, i) => {
      const got = rows.filter(a => reached(a) >= i).length, lost = rows.filter(a => reached(a) === i && a.stage === 'rejected').length;
      return '<tr><td>' + s[0] + '</td><td>' + got + '</td><td>' + (i === STEPS.length - 1 ? '-' : lost) + '</td><td>' + (i === STEPS.length - 1 || !got ? '-' : Math.round(lost / got * 100) + '%') + '</td></tr>';
    }));
    const jobs = [...new Set(apps.map(a => jobOf(posts, a)))];
    c.host.innerHTML = apps.length ? card('All applicants', String(apps.length), tableFor(apps)) + (jobs.length > 1 ? jobs.map(j => { const rows = apps.filter(a => jobOf(posts, a) === j); return card(j, String(rows.length), tableFor(rows)); }).join('') : '') +
      '<p class="p-hint">Stopped here counts rejected applicants by the furthest step on file for them.</p>' : empty('No applications yet.');
  }
  async function timeTab(c){
    const d = await get(c, [qApps(), qPosts()]); if (!d) return;
    const [apps, posts] = d;
    const hired = apps.filter(a => a.stage === 'hired' && a.stage_at).map(a => ({ a, days:Math.max(0, Math.round((new Date(a.stage_at) - new Date(a.created_at)) / 864e5)) }));
    if (!hired.length) { c.host.innerHTML = empty('Nobody is marked hired yet.'); return; }
    const sorted = hired.map(h => h.days).sort((a, b) => a - b), mid = sorted.length >> 1;
    const median = sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2), avg = Math.round(sorted.reduce((s, x) => s + x, 0) / sorted.length);
    c.host.innerHTML = card('Time to hire', plural(hired.length, 'hire'), '<p><span>Typical (median) days:</span> <b>' + median + '</b><br><span>Average days:</span> <b>' + avg + '</b><br><span>Fastest and slowest:</span> <b>' + sorted[0] + ' / ' + sorted[sorted.length - 1] + '</b></p>') +
      card('Each hire', '', table(['Name', 'Job', 'Applied', 'Days'], hired.map(h => '<tr><td>' + esc(h.a.name) + '</td><td>' + esc(jobOf(posts, h.a)) + '</td><td>' + esc(dayOnly(h.a.created_at)) + '</td><td>' + h.days + '</td></tr>'))) +
      '<p class="p-hint">Days from applying to the last stage change.</p>';
  }

  function pageWith(name, title, group, sub, tabs){
    V[name] = { title, sec:'owner', async open(el, ok){
      const cur = location.hash.split('/')[1], tab = tabs.find(t => t[0] === cur) || tabs[0];
      const box = PX.page(el, group, title, sub);
      const body = document.createElement('div');
      body.innerHTML = '<nav class="l3r-tabs">' + tabs.map(t => '<a href="#' + name + '/' + t[0] + '"' + (t === tab ? ' aria-current="page"' : '') + '>' + esc(t[1]) + '</a>').join('') + '</nav><div><p class="p-loading">Loading…</p></div>';
      box.replaceChildren(body);
      await tab[2]({ host:body.lastChild, ok, reload:() => V[name].open(el, ok) });
    }};
  }
  pageWith('teamrecords', 'Team history', 'People', 'What happened with each person. Nothing here changes anything.',
    [['coaching', 'Coaching', coachingTab], ['timeline', 'Person timeline', timelineTab], ['signins', 'Sign-ins', signinsTab], ['timeoff', 'Time off calendar', calendarTab]]);
  pageWith('hirereports', 'Hiring reports', 'People', 'Find past applicants and see how hiring is going.',
    [['search', 'Search applicants', searchTab], ['dropoff', 'Drop-off', dropTab], ['time', 'Time to hire', timeTab]]);
})();
