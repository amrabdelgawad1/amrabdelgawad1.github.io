// Lane 3 batch 2.
//   #teamhealth (Amr)        a health score per rep and for the team from attendance, call scores and kudos.
//   #wallboard (Live access) who is working and who is on a call, large, for a second screen. #live gets the calls too.
//   #surveys (everyone)      team surveys with anonymous answers (results only once closed with 3 or more answers).
//   #feedback360 (everyone)  peer feedback once a quarter; only Amr and the writer can read it.
//   Added to existing pages: announcement reactions and who has not read (#announcements, home), exit interview (person
//   file), where everyone is (#teammap, #mygrowth/details), two months side by side and self-reviews (#monthly, #myreview).
// Calls in progress hold only the US state, the stage and the outcome: never a name or a number.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner, card, empty, failed, pill, f, opt, table, errText, isoDay } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const me = () => (T().user || {}).id;

  const cairoToday = () => new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo' }).format(new Date());
  const noon = d => new Date(String(d).slice(0, 10) + 'T12:00:00');
  const day = d => d ? noon(d).toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric' }) : '';
  const month = d => noon(String(d).slice(0, 7) + '-01').toLocaleDateString('en-US', { month:'long', year:'numeric' });
  const addMonths = (ym, n) => { const d = noon(ym + '-01'); d.setMonth(d.getMonth() + n); return isoDay(d).slice(0, 7); };
  const clock = (at, tz) => new Intl.DateTimeFormat('en-US', { timeZone:tz || 'Africa/Cairo', hour:'numeric', minute:'2-digit' }).format(new Date(at));
  const input = (name, type, v, extra) => '<input type="' + type + '" name="' + name + '" value="' + esc(v == null ? '' : v) + '" ' + (extra || '') + '>';
  const area = (name, v, rows, max) => '<textarea name="' + name + '" rows="' + (rows || 3) + '" maxlength="' + (max || 2000) + '">' + esc(v || '') + '</textarea>';
  const btn = (t, attrs, ghost) => '<button type="button" class="p-btn' + (ghost ? ' is-ghost' : '') + '" ' + (attrs || '') + '>' + esc(t) + '</button>';
  const submit = t => '<button class="p-btn" type="submit">' + esc(t) + '</button>';
  const msg = '<p class="p-empty" data-msg role="status"></p>';
  const val = (form, n) => String((form.elements[n] || {}).value || '').trim();
  const say = (form, t) => { const m = form.querySelector('[data-msg]'); if (m) m.textContent = t; };
  async function run(form, work, done){
    say(form, 'Saving…');
    const r = await safe(work);
    if (r.error) { say(form, errText(r, 'Couldn’t save. Try again.')); return false; }
    if (done) done(); else say(form, 'Saved.');
    return true;
  }
  const onForm = (host, name, fn) => host.querySelectorAll('form[data-form="' + name + '"]').forEach(form => form.addEventListener('submit', e => { e.preventDefault(); fn(form, form.dataset.id); }));
  const item = html => '<div class="l3p-item">' + html + '</div>';
  async function load(wanted){
    const res = await Promise.all(wanted.map(q => safe(q)));
    const bad = res.find(r => r.error);
    return { err:bad && bad.error, data:res.map(r => r.data || []) };
  }
  const qMembers = () => db().from('members').select('user_id,name,role,active').eq('active', true).order('name');
  // Add cards to a page another file draws: run its open first, then ours.
  function after(name, mark, add){
    const view = V[name]; if (!view) return;
    const orig = view.open;
    view.open = async function(el, ok){
      await orig.call(this, el, ok);
      if (!ok()) return;
      const body = el.querySelector('.px-body') || el;
      if (body.querySelector('[data-l3p="' + mark + '"]')) return;
      const host = document.createElement('div'); host.dataset.l3p = mark;
      await add(host, body, el, ok);
    };
  }

  // ---------- team health ----------
  V.teamhealth = { title:'Team health', sec:'owner', async open(el, ok){
    const body = PX.page(el, 'Team', 'Team health', 'The last 30 days: attendance, call scores and kudos in one number.');
    const r = await safe(db().rpc('team_health'));
    if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    const reps = r.data || [], scored = reps.filter(x => x.score != null);
    const avg = scored.length ? Math.round(scored.reduce((t, x) => t + Number(x.score), 0) / scored.length) : null;
    const tone = v => v >= 80 ? 'ok' : v >= 60 ? 'plain' : 'no';
    body.innerHTML = '<div class="px-tiles"><div class="px-tile"><b>' + (avg == null ? '–' : avg + ' / 100') + '</b><span>Team health score</span></div></div>' +
      card('Each rep', '', reps.length ? table(['Name', 'Score', 'Attendance', 'Call score', 'Kudos'], reps.map(x => '<tr><td><a href="#person/' + x.user_id + '">' + esc(x.name) + '</a></td><td>' + (x.score == null ? '–' : pill(String(x.score), tone(x.score))) +
        '</td><td>' + (x.attendance == null ? '–' : x.attendance + '%') + '</td><td>' + (x.call_score == null ? '–' : x.call_score + ' / 50') + '</td><td>' + x.kudos + '</td></tr>')) : empty('No team members yet.')) +
      '<p class="p-hint">Attendance counts for 50 parts, call scores 35 and kudos 15 (4 kudos is full marks). A part with no data is left out. No score shows until there is attendance or a scored call.</p>';
  }};

  // ---------- calls in progress: the rep's own device tells the database ----------
  let calling = null;
  const stateIn = t => { const all = [...String(t || '').matchAll(/(?:^|, )([A-Z]{2})(?=,|\s·|$)/g)]; return all.length ? all[all.length - 1][1] : null; };
  const onCallPage = () => /^#(queue|mylists)/.test(location.hash) && T() && T().role === 'member';
  const tell = patch => { if (!calling || !me()) return; Object.assign(calling, patch, { updated_at:new Date().toISOString() }); safe(db().from('live_calls').upsert(Object.assign({ user_id:me() }, calling), { onConflict:'user_id' })); };
  document.addEventListener('click', e => {
    if (!onCallPage()) return;
    const out = e.target.closest('[data-r28out]'); if (out) { tell({ stage:'done', result:out.getAttribute('data-r28out').slice(0, 40) }); calling = null; return; }
    const a = e.target.closest('a[href^="tel:"]'); if (!a || e.defaultPrevented) return;
    const lead = a.closest('.r28-lead'), row = a.closest('tr');
    const where = lead ? (lead.querySelector('.r28-who p') || {}).textContent : row && row.cells[2] ? row.cells[2].textContent : '';
    calling = { stage:'calling', state:stateIn(where), result:null, started_at:new Date().toISOString() };
    tell({});
  });
  document.addEventListener('change', e => { const s = onCallPage() && e.target.closest && e.target.closest('select[data-out]'); if (s && s.value && calling) { tell({ stage:'done', result:s.value.slice(0, 40) }); calling = null; } });
  let left = false;
  document.addEventListener('visibilitychange', () => { if (!calling) return; if (document.hidden) { left = true; return; } if (left && calling.stage === 'calling') tell({ stage:'wrapup' }); left = false; });

  // Rows older than 20 minutes are stale (a closed tab never says it finished).
  const fresh = c => c.stage !== 'done' && Date.now() - new Date(c.updated_at).getTime() < 20 * 60e3;
  const STAGE = { calling:'On a call', wrapup:'Writing up the call' };

  async function liveData(){
    const { err, data:[mem, st, calls] } = await load([qMembers(), db().from('live_status').select('*'), db().from('live_calls').select('*')]);
    const names = {}; mem.forEach(m => { names[m.user_id] = m.name; });
    return { err, mem, st, calls, names };
  }

  // The live page is drawn by app.js; add a calls card above its list.
  let liveTimer = null;
  async function liveCard(){
    const p = document.getElementById('pLive');
    if (!p || p.hidden || !T() || !T().db) { clearInterval(liveTimer); liveTimer = null; return; }
    let box = p.querySelector('.l3p-live');
    if (!box) { box = document.createElement('section'); box.className = 'card'; box.classList.add('l3p-live'); p.insertBefore(box, p.querySelector('#liveList')); }
    const d = await liveData();
    if (d.err) { box.hidden = true; return; }
    const on = d.calls.filter(c => fresh(c) && d.names[c.user_id]);
    box.hidden = false;
    box.innerHTML = '<div class="l3p-head"><h2>Calls in progress</h2><a href="#wallboard">Wallboard</a></div>' + (on.length ? on.map(c => item('<div class="l3p-head"><b>' + esc(d.names[c.user_id]) + '</b><span><span>' + esc(STAGE[c.stage]) + '</span>' + (c.state ? ' · ' + esc(c.state) : '') + ' · ' + esc(clock(c.started_at)) + '</span></div>')).join('') : empty('Nobody is on a call right now.'));
  }
  function watchLive(){ clearInterval(liveTimer); liveTimer = null; if (location.hash.split('/')[0] !== '#live') return; setTimeout(() => { liveCard(); liveTimer = setInterval(liveCard, 15000); }, 300); }
  window.addEventListener('hashchange', watchLive);
  document.addEventListener('talents-signed-in', () => setTimeout(watchLive, 500));

  // ---------- wallboard ----------
  let boardTimer = null;
  V.wallboard = { title:'Live wallboard', sec:'live', async open(el, ok){
    clearInterval(boardTimer);
    const body = PX.page(el, 'Team', 'Live wallboard', 'Put this on a second screen. It refreshes every 10 seconds.');
    body.innerHTML = '<section class="p-card l3p-board"><div class="l3p-head"><span class="l3p-clock" data-clock></span>' + btn('Full screen', 'data-full') + '</div><p class="p-hint">Cairo time</p><div class="l3p-tiles" data-tiles><p class="p-loading">Loading…</p></div></section>';
    const board = body.querySelector('.l3p-board'), tiles = body.querySelector('[data-tiles]');
    body.querySelector('[data-full]').addEventListener('click', () => { if (document.fullscreenElement) document.exitFullscreen(); else if (board.requestFullscreen) board.requestFullscreen().catch(() => {}); });
    const MODE = { run:'Working', brk:'On break', pau:'Paused', off:'Not clocked in' };
    const draw = async () => {
      if (!board.isConnected || !ok() || location.hash.split('/')[0] !== '#wallboard') { clearInterval(boardTimer); return; }
      body.querySelector('[data-clock]').textContent = clock(Date.now());
      const d = await liveData();
      if (!board.isConnected) return;
      if (d.err) { tiles.innerHTML = failed(d.err); return; }
      const rank = { call:0, run:1, brk:2, pau:3, off:4 };
      const rows = d.mem.map(m => { const s = d.st.find(x => x.user_id === m.user_id), c = d.calls.find(x => x.user_id === m.user_id && fresh(x)), last = d.calls.find(x => x.user_id === m.user_id && x.stage === 'done');
        const mode = s ? s.mode : 'off'; return { m, s, c, last, mode, k:c ? 'call' : mode }; }).sort((a, b) => rank[a.k] - rank[b.k] || a.m.name.localeCompare(b.m.name));
      tiles.innerHTML = rows.length ? rows.map(x => '<div class="l3p-tile is-' + x.k + '"><b>' + esc(x.m.name) + '</b><span>' + esc(x.c ? STAGE[x.c.stage] : MODE[x.mode]) + '</span>' + (x.c && x.c.state ? ' · ' + esc(x.c.state) : '') +
        '<br><small>' + (x.c ? '<span>Since</span> ' + esc(clock(x.c.started_at)) : x.s ? '<span>Clocked in at</span> ' + esc(clock(x.s.started_at)) : '') + (!x.c && x.last && x.s ? ' · <span>Last call:</span> <span>' + esc(x.last.result || '') + '</span>' : '') + '</small></div>').join('') : empty('No team members yet.');
    };
    await draw();
    boardTimer = setInterval(draw, 10000);
  }};

  // ---------- surveys ----------
  V.surveys = { title:'Team surveys', sec:'everyone', async open(el, ok){
    const admin = isOwner();
    const body = PX.page(el, 'Team', 'Team surveys', admin ? 'Ask the team. Answers come back without names.' : 'Answers are saved without your name or the time. Amr only sees them all together.');
    const { err, data:[list, taken] } = await load([db().from('team_surveys').select('*').order('created_at', { ascending:false }),
      admin ? db().from('team_survey_taken').select('survey_id') : db().from('team_survey_taken').select('survey_id').eq('user_id', me())]);
    if (!ok()) return;
    if (err) { body.innerHTML = failed(err); return; }
    const reload = () => V.surveys.open(el, ok);
    const count = id => taken.filter(t => t.survey_id === id).length;
    if (!admin) {
      const open = list.filter(s => !s.closed_at);
      body.innerHTML = open.length ? open.map(s => card(s.title, '', count(s.id) ? empty('You answered this one. Thank you.') : '<form class="px-form" data-form="answer" data-id="' + s.id + '" novalidate>' +
        s.questions.map((q, i) => f(q.q, q.type === 'scale' ? '<select name="q' + i + '">' + opt('', 'Pick 1 to 5', true) + [1, 2, 3, 4, 5].map(n => opt(n, n)).join('') + '</select>' : area('q' + i, '', 3, 1000), 'px-wide')).join('') + submit('Send without my name') + msg + '</form>')).join('') : card('Surveys', '', empty('No survey is open right now.'));
      onForm(body, 'answer', (fm, id) => { const s = list.find(x => x.id === +id), a = s.questions.map((q, i) => val(fm, 'q' + i));
        if (a.some((v, i) => s.questions[i].type === 'scale' && !v) || !a.some(Boolean)) return say(fm, 'Answer the questions first.');
        run(fm, db().rpc('survey_answer', { p_id:+id, p_answers:a }), reload); });
      return;
    }
    body.innerHTML = card('New survey', '', '<form class="px-form" data-form="new" novalidate>' + f('Title', input('title', 'text', '', 'maxlength="160"'), 'px-wide') +
        f('Questions (one per line, up to 12)', area('qs', '', 5, 2000), 'px-wide') + f('Questions answered 1 to 5 (one per line)', area('scales', '', 3, 1000), 'px-wide') + submit('Open survey') + msg + '</form>') +
      (list.length ? list.map(s => card(s.title, s.closed_at ? pill('Closed', 'plain') : pill('Open', 'ok'), '<p><span>Answered:</span> <b>' + count(s.id) + '</b></p><ol>' + s.questions.map(q => '<li>' + esc(q.q) + '</li>').join('') + '</ol>' +
        '<div class="l3p-actions">' + (s.closed_at ? btn('Show results', 'data-results="' + s.id + '"') : btn('Close and show results', 'data-close="' + s.id + '"', true)) + btn('Delete', 'data-del="' + s.id + '"', true) + '</div><div data-out="' + s.id + '"></div>')).join('') : card('Surveys', '', empty('No surveys yet.'))) +
      '<p class="p-hint">Results show only after you close a survey, and only when 3 or more people answered. A closed survey cannot be reopened.</p>';
    onForm(body, 'new', fm => { const lines = n => val(fm, n).split('\n').map(x => x.trim().slice(0, 200)).filter(Boolean);
      const qs = lines('scales').map(q => ({ q, type:'scale' })).concat(lines('qs').map(q => ({ q, type:'text' }))).slice(0, 12);
      if (!val(fm, 'title') || !qs.length) return say(fm, 'Write a title and at least one question.');
      run(fm, db().from('team_surveys').insert({ title:val(fm, 'title'), questions:qs }), reload); });
    const sure = (b, t) => { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = t; return false; } return true; };
    body.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', async () => { if (!sure(b, 'Sure?')) return; await safe(db().from('team_surveys').update({ closed_at:new Date().toISOString() }).eq('id', +b.dataset.close)); reload(); }));
    body.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', async () => { if (!sure(b, 'Sure?')) return; await safe(db().from('team_surveys').delete().eq('id', +b.dataset.del)); reload(); }));
    body.querySelectorAll('[data-results]').forEach(b => b.addEventListener('click', async () => {
      const id = +b.dataset.results, s = list.find(x => x.id === id), out = body.querySelector('[data-out="' + id + '"]');
      const r = await safe(db().rpc('survey_results', { p_id:id }));
      if (r.error || !r.data) { out.innerHTML = failed(r.error); return; }
      const a = r.data.answers;
      out.innerHTML = !a ? empty('Fewer than 3 people answered, so the answers stay hidden.') : s.questions.map((q, i) => {
        const got = a.map(x => x[i]).filter(Boolean);
        return item('<b>' + esc(q.q) + '</b>' + (q.type === 'scale' ? '<p><span>Average:</span> <b>' + (got.length ? (got.reduce((t, v) => t + Number(v), 0) / got.length).toFixed(1) : '–') + ' / 5</b></p>' : '<ul>' + got.map(v => '<li>' + esc(v) + '</li>').join('') + '</ul>')); }).join('');
    }));
  }};

  // ---------- 360 peer feedback ----------
  const quarterOf = d => d.slice(0, 4) + '-' + String(Math.floor((+d.slice(5, 7) - 1) / 3) * 3 + 1).padStart(2, '0') + '-01';
  const qLabel = q => 'Q' + (Math.floor((+String(q).slice(5, 7) - 1) / 3) + 1) + ' ' + String(q).slice(0, 4);
  V.feedback360 = { title:'Peer feedback', sec:'everyone', async open(el, ok){
    const admin = isOwner(), q = quarterOf(cairoToday());
    const body = PX.page(el, 'Team', 'Peer feedback', admin ? 'What teammates wrote about each other, once a quarter. Only you see all of it.' : 'Once a quarter, tell Amr what a teammate does well and what would help them. They never see it.');
    const query = db().from('team_peer_feedback').select('*').order('quarter', { ascending:false }).limit(500);
    const { err, data:[ppl, rows] } = await load([db().rpc('mention_people'), admin ? query : query.eq('from_user', me())]);
    if (!ok()) return;
    if (err) { body.innerHTML = failed(err); return; }
    const names = {}; ppl.forEach(p => { names[p.user_id] = p.name; });
    const line = x => item('<b>' + esc(names[x.about_user] || 'Former teammate') + '</b> <small>' + esc(qLabel(x.quarter)) + (admin ? ' · <span>From</span> ' + esc(names[x.from_user] || 'Former teammate') : '') + '</small><p class="px-pre"><b>Does well:</b> ' + esc(x.strength) + '</p>' + (x.improve ? '<p class="px-pre"><b>Would help:</b> ' + esc(x.improve) + '</p>' : ''));
    if (admin) {
      const about = [...new Set(rows.map(x => x.about_user))];
      body.innerHTML = about.length ? about.map(id => card(names[id] || 'Former teammate', '', rows.filter(x => x.about_user === id).map(line).join(''))).join('') : card('Peer feedback', '', empty('Nothing yet. The team writes it on this page.'));
      return;
    }
    // Amr is not a member, so he is left out of the list
    const mates = ppl.filter(p => p.user_id !== me() && p.name !== 'Amr');
    body.innerHTML = card('This quarter', qLabel(q), mates.length ? '<form class="px-form" data-form="peer" novalidate>' + f('Who', '<select name="about">' + mates.map(p => opt(p.user_id, p.name)).join('') + '</select>') +
        f('What they do well', area('strength', '', 3, 1000), 'px-wide') + f('What would help them (optional)', area('improve', '', 3, 1000), 'px-wide') + submit('Save') + msg + '</form>' : empty('There is nobody else on the team yet.')) +
      card('What you wrote', '', rows.length ? rows.map(line).join('') : empty('Nothing yet.'));
    const fm = body.querySelector('form');
    if (fm) { const fill = () => { const x = rows.find(r => r.quarter === q && r.about_user === fm.elements.about.value) || {}; fm.elements.strength.value = x.strength || ''; fm.elements.improve.value = x.improve || ''; };
      fm.elements.about.addEventListener('change', fill); fill(); }
    onForm(body, 'peer', fm2 => { if (val(fm2, 'strength').length < 3) return say(fm2, 'Write what they do well first.');
      run(fm2, db().rpc('team_peer_save', { p_about:val(fm2, 'about'), p_strength:val(fm2, 'strength'), p_improve:val(fm2, 'improve') }), () => V.feedback360.open(el, ok)); });
  }};

  // ---------- announcement reactions (home cards) ----------
  const EMOJI = ['👍', '❤️', '🎉', '👀'];
  let reacting = false;
  async function reactions(){
    if (reacting || !T() || T().role !== 'member' || !me()) return;
    const arts = [...document.querySelectorAll('[data-ann]:not([data-react])')];
    if (!arts.length) return;
    reacting = true;
    arts.forEach(a => a.setAttribute('data-react', ''));
    const r = await safe(db().from('announcement_reactions').select('announcement_id,user_id,emoji').in('announcement_id', arts.map(a => +a.dataset.ann)));
    reacting = false;
    if (r.error) return;
    const rows = r.data || [];
    arts.forEach(art => {
      const id = +art.dataset.ann, bar = document.createElement('div'); bar.className = 'l3p-react';
      const draw = () => { const mine = (rows.find(x => x.announcement_id === id && x.user_id === me()) || {}).emoji;
        bar.innerHTML = EMOJI.map(e => { const n = rows.filter(x => x.announcement_id === id && x.emoji === e).length; return '<button type="button" data-emoji="' + e + '" aria-pressed="' + (mine === e) + '">' + e + (n ? ' ' + n : '') + '</button>'; }).join(''); };
      bar.addEventListener('click', async ev => {
        const b = ev.target.closest('[data-emoji]'); if (!b) return;
        ev.preventDefault();
        const e = b.dataset.emoji, i = rows.findIndex(x => x.announcement_id === id && x.user_id === me()), had = i >= 0 && rows[i].emoji === e;
        const x = had ? await safe(db().from('announcement_reactions').delete().eq('announcement_id', id).eq('user_id', me()))
          : await safe(db().from('announcement_reactions').upsert({ announcement_id:id, user_id:me(), emoji:e }, { onConflict:'announcement_id,user_id' }));
        if (x.error) return;
        if (i >= 0) rows.splice(i, 1);
        if (!had) rows.push({ announcement_id:id, user_id:me(), emoji:e });
        draw();
      });
      draw(); art.appendChild(bar);
    });
  }
  let queued = false;
  new MutationObserver(() => { if (queued) return; queued = true; setTimeout(() => { queued = false; reactions(); }, 300); }).observe(document.body, { childList:true, subtree:true });

  // ---------- Amr: reactions and who has not read, under each announcement ----------
  after('announcements', 'ann', async (host, body) => {
    const { err, data:[ppl, reads, reacts] } = await load([qMembers(), db().from('announcement_reads').select('announcement_id,user_id').limit(5000), db().from('announcement_reactions').select('announcement_id,user_id,emoji').limit(5000)]);
    if (err) return;
    const posts = [...body.querySelectorAll('article[data-ann]')];
    posts.forEach(art => {
      if (art.querySelector('.l3p-stat')) return;
      const id = +art.dataset.ann, got = new Set(reads.filter(x => x.announcement_id === id).map(x => x.user_id));
      const single = /^For /.test((art.querySelector('.px-for') || {}).textContent || '');
      const miss = single ? [] : ppl.filter(p => !got.has(p.user_id)).map(p => p.name);
      const counts = EMOJI.map(e => [e, reacts.filter(x => x.announcement_id === id && x.emoji === e).length]).filter(x => x[1]);
      if (!counts.length && !miss.length) return;
      art.insertAdjacentHTML('beforeend', '<div class="l3p-stat">' + (counts.length ? '<p>' + counts.map(x => x[0] + ' ' + x[1]).join('  ') + '</p>' : '') + (miss.length ? '<small><span>Not read yet:</span> ' + esc(miss.join(', ')) + '</small>' : '') + '</div>');
    });
    const ids = posts.map(a => +a.dataset.ann);
    if (!ids.length || !ppl.length) return;
    host.innerHTML = card('Read rate by person', '', table(['Name', 'Read'], ppl.map(p => { const n = new Set(reads.filter(x => x.user_id === p.user_id && ids.includes(x.announcement_id)).map(x => x.announcement_id)).size;
      return '<tr><td>' + esc(p.name) + '</td><td>' + n + ' / ' + ids.length + '</td></tr>'; })) + '<p class="p-hint">Counts the announcements listed on this page.</p>');
    body.appendChild(host);
  });

  // ---------- exit interview on the person file ----------
  const EXIT_TALK = [['why', 'Main reason for leaving'], ['good', 'What worked well'], ['change', 'What we should change'], ['handover', 'What still needs handing over'], ['rehire', 'Would we take them back, and why']];
  after('person', 'exit', async (host, body, el, ok) => {
    const id = decodeURIComponent(location.hash.split('/')[1] || ''); if (!id || !body.querySelector('.tp-links')) return;
    const { err, data:[talk, survey] } = await load([db().from('exit_interviews').select('*').eq('user_id', id), db().from('exit_surveys').select('submitted_at,answers').eq('user_id', id)]);
    if (err || !ok() || body.querySelector('[data-l3p="exit"]')) return;
    const x = talk[0] || {}, a = x.answers || {}, s = survey[0];
    const qs = PX.EXIT_Q || [];
    host.innerHTML = card('Exit interview', x.held_on ? day(x.held_on) : '', '<details' + (x.held_on || s ? ' open' : '') + '><summary>Record the interview</summary><form class="px-form" data-form="exit" novalidate>' + f('Held on', input('held', 'date', x.held_on || cairoToday())) +
      EXIT_TALK.map(q => f(q[1], area(q[0], a[q[0]], 3), 'px-wide')).join('') + submit('Save to their file') + msg + '</form></details>' +
      (s ? '<h4>Their exit survey</h4>' + Object.entries(s.answers || {}).map(([k, v]) => item('<b>' + esc((qs.find(q => q[0] === k) || [k, k])[1]) + '</b><p class="px-pre">' + esc(v) + '</p>')).join('') : ''));
    body.appendChild(host);
    onForm(host, 'exit', fm => { const answers = {}; EXIT_TALK.forEach(q => { if (val(fm, q[0])) answers[q[0]] = val(fm, q[0]); });
      run(fm, db().from('exit_interviews').upsert({ user_id:id, held_on:val(fm, 'held') || cairoToday(), answers, updated_at:new Date().toISOString() }, { onConflict:'user_id' })); });
  });

  // ---------- team map: by country and city, with local times ----------
  after('teammap', 'places', async (host, body, el, ok) => {
    const { err, data:[ppl, rows, apps] } = await load([qMembers(), db().from('rep_people').select('user_id,country,city,time_zone'),
      db().from('job_applications').select('hired_user,country,city').not('hired_user', 'is', null)]);
    if (err || !ok() || body.querySelector('[data-l3p="places"]')) return;
    // What they wrote when they applied fills the gap until a place is saved here
    const place = p => { const x = rows.find(r => r.user_id === p.user_id) || {}, a = apps.find(r => r.hired_user === p.user_id) || {};
      return { country:x.country || a.country || '', city:x.city || (x.country ? '' : a.city) || '', tz:x.time_zone || '' }; };
    const tree = {};
    ppl.forEach(p => { const w = place(p), c = w.country || 'No country set', t = w.city || 'No city set'; ((tree[c] = tree[c] || {})[t] = tree[c][t] || []).push({ p, w }); });
    host.innerHTML = card('Where everyone is', '', ppl.length ? Object.keys(tree).sort().map(c => item('<h4>' + esc(c) + '</h4>' + Object.keys(tree[c]).sort().map(t => '<p><b>' + esc(t) + '</b></p>' +
        tree[c][t].map(x => '<div class="l3p-head"><span>' + esc(x.p.name) + '</span><span>' + (x.w.tz ? esc(clock(Date.now(), x.w.tz)) : '<small>Time zone not set</small>') + '</span></div>').join('')).join(''))).join('') +
      '<form class="px-form" data-form="place" novalidate>' + f('Rep', '<select name="who">' + ppl.map(p => opt(p.user_id, p.name)).join('') + '</select>') + f('Country', input('country', 'text', '', 'maxlength="60"')) +
      f('City', input('city', 'text', '', 'maxlength="80"')) + submit('Save place') + msg + '</form><p class="p-hint">Time zones are set in Team records.</p>' : empty('No team members yet.'));
    body.appendChild(host);
    const fm = host.querySelector('form'); if (!fm) return;
    const fill = () => { const w = place({ user_id:fm.elements.who.value }); fm.elements.country.value = w.country; fm.elements.city.value = w.city; };
    fm.elements.who.addEventListener('change', fill); fill();
    onForm(host, 'place', form => run(form, db().from('rep_people').upsert({ user_id:val(form, 'who'), country:val(form, 'country') || null, city:val(form, 'city') || null, updated_at:new Date().toISOString() }, { onConflict:'user_id' }), () => V.teammap.open(el, ok)));
  });
  after('mygrowth', 'place', async (host, body, el, ok) => {
    if (location.hash.split('/')[1] !== 'details') return;
    const { err, data:[rows] } = await load([db().from('rep_people').select('country,city').eq('user_id', me())]);
    if (err || !ok() || body.querySelector('[data-l3p="place"]')) return;
    const x = rows[0] || {};
    host.innerHTML = card('Where I live', '', '<form class="px-form" data-form="myplace" novalidate>' + f('Country', input('country', 'text', x.country, 'maxlength="60"')) + f('City', input('city', 'text', x.city, 'maxlength="80"')) + submit('Save place') + msg + '</form>');
    body.appendChild(host);
    onForm(host, 'myplace', fm => run(fm, db().rpc('rep_self_place', { p_country:val(fm, 'country'), p_city:val(fm, 'city') })));
  });

  // ---------- monthly review: two months side by side, and the reps' self-reviews ----------
  const NUMS = [['hours', 'Hours worked'], ['shifts', 'Shifts'], ['dials', 'Dials'], ['conversations', 'Conversations'], ['offers', 'Offers'], ['appointments', 'Appointments'], ['att_score', 'Attendance score'], ['avg_score', 'Average call score'], ['coached', 'Coaching items done']];
  after('monthly', 'compare', async (host, body, el, ok) => {
    const h = location.hash.split('/')[1], ym = /^\d{4}-\d\d$/.test(h || '') ? h : cairoToday().slice(0, 7);
    const self = await safe(db().from('self_reviews').select('*').eq('month', ym + '-01'));
    const ppl = await safe(qMembers());
    if (!ok() || body.querySelector('[data-l3p="compare"]')) return;
    const names = {}; (ppl.data || []).forEach(p => { names[p.user_id] = p.name; });
    const selfCard = self.error ? '' : card('Self-reviews', month(ym), (self.data || []).length ? self.data.map(x => item('<b>' + esc(names[x.user_id] || 'Former teammate') + '</b> ' + pill(x.rating + ' / 5', 'plain') +
      [['Went well', x.went_well], ['Was hard', x.was_hard], ['Next focus', x.next_focus]].filter(y => y[1]).map(y => '<p class="px-pre"><b><span>' + y[0] + '</span>:</b> ' + esc(y[1]) + '</p>').join(''))).join('') : empty('No self-reviews for this month yet.'));
    host.innerHTML = selfCard + card('Two months side by side', '', '<form class="px-form" data-form="cmp" novalidate>' + f('First month', input('a', 'month', addMonths(ym, -1))) + f('Second month', input('b', 'month', ym)) + submit('Compare') + msg + '</form><div data-cmp></div>');
    body.insertBefore(host, body.querySelector('.r51-pick') ? body.querySelector('.r51-pick').nextSibling : body.firstChild);
    onForm(host, 'cmp', async fm => {
      const a = val(fm, 'a'), b = val(fm, 'b'), out = host.querySelector('[data-cmp]');
      if (!/^\d{4}-\d\d$/.test(a) || !/^\d{4}-\d\d$/.test(b)) return say(fm, 'Pick both months.');
      say(fm, 'Loading…');
      const [ra, rb] = await Promise.all([safe(db().rpc('monthly_review_data', { p_month:a + '-01' })), safe(db().rpc('monthly_review_data', { p_month:b + '-01' }))]);
      if (ra.error || rb.error) return say(fm, errText(ra.error ? ra : rb, 'Couldn’t load. Try again.'));
      say(fm, '');
      const show = v => v == null ? '–' : v;
      const change = (x, y) => x == null || y == null ? '–' : (d => (d > 0 ? '+' : '') + d)(Math.round((y - x) * 10) / 10);
      out.innerHTML = (rb.data || []).map(r => { const before = ((ra.data || []).find(z => z.user_id === r.user_id) || {}).cur || {}, now = r.cur || {};
        return '<h4>' + esc(r.name) + '</h4>' + table(['Numbers', month(a), month(b), 'Change'], NUMS.map(n => '<tr><td>' + esc(n[1]) + '</td><td>' + show(before[n[0]]) + '</td><td>' + show(now[n[0]]) + '</td><td>' + change(before[n[0]], now[n[0]]) + '</td></tr>')); }).join('') || empty('No team members yet.');
    });
  });
  after('myreview', 'self', async (host, body, el, ok) => {
    const now = cairoToday().slice(0, 7), months = [now, addMonths(now, -1)];
    const [mine, shared] = await Promise.all([safe(db().from('self_reviews').select('*').eq('user_id', me()).in('month', months.map(m => m + '-01'))),
      safe(db().from('monthly_reviews').select('month').eq('user_id', me()).eq('shared', true).in('month', months.map(m => m + '-01')))]);
    if (mine.error || !ok() || body.querySelector('[data-l3p="self"]')) return;
    const locked = new Set((shared.data || []).map(x => String(x.month).slice(0, 7)));
    const open = months.filter(m => !locked.has(m));
    host.innerHTML = card('My self-review', '', open.length ? '<form class="px-form" data-form="self" novalidate>' + f('Month', '<select name="m">' + open.map(m => opt(m, month(m))).join('') + '</select>') +
      f('How was the month, 1 to 5', '<select name="rating">' + [1, 2, 3, 4, 5].map(n => opt(n, n, n === 3)).join('') + '</select>') + f('What went well', area('well', ''), 'px-wide') + f('What was hard', area('hard', ''), 'px-wide') +
      f('What I will focus on next', area('next', ''), 'px-wide') + submit('Save my self-review') + msg + '</form><p class="p-hint">Write it before your review. Amr reads it, and it locks once your review is shared.</p>' : empty('Your reviews for these months are already shared.'));
    body.insertBefore(host, body.firstChild);
    const fm = host.querySelector('form'); if (!fm) return;
    const fill = () => { const x = (mine.data || []).find(r => String(r.month).slice(0, 7) === fm.elements.m.value) || {};
      fm.elements.rating.value = x.rating || 3; fm.elements.well.value = x.went_well || ''; fm.elements.hard.value = x.was_hard || ''; fm.elements.next.value = x.next_focus || ''; };
    fm.elements.m.addEventListener('change', fill); fill();
    onForm(host, 'self', form => { const row = { user_id:me(), month:val(form, 'm') + '-01', rating:+val(form, 'rating'), went_well:val(form, 'well') || null, was_hard:val(form, 'hard') || null, next_focus:val(form, 'next') || null, updated_at:new Date().toISOString() };
      run(form, db().from('self_reviews').upsert(row, { onConflict:'user_id,month' })).then(done => { if (done) { const list = mine.data || (mine.data = []), i = list.findIndex(r => r.month === row.month); if (i >= 0) list[i] = row; else list.push(row); } }); });
  });
})();
