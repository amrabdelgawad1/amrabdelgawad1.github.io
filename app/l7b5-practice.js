// Lane 7 batch 5: Practice room (#practicelab/<tab>), next to AI roleplay.
//   progress   your scores over time, streak, practice minutes and each skill (Amr: any rep)
//   board      this week's team practice leaderboard            assigned   practice calls Amr asked for, with a due date
//   cert       practice certificate for passing the set sellers  daily     one objection a day
//   works      which objection answers worked on real calls     playlists  calls grouped by skill, best openers
//   scripts    what changed in each script and why              say        US place names and terms, said out loud
//   gap        (Amr) where his score and the rep's own score differ
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner, num, plural, card, empty, failed, pill, f, opt, table, tr, page, errText } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const uid = () => (T().user || {}).id;
  const PARTS = ['Opening and upfront agreement', 'Rapport', 'Property discovery', 'Pain depth', 'Timeline, money, decision makers',
    'Getting their number', 'Offer framing', 'Objection handling', 'Listening and talk ratio', 'Close and next step'];
  const isTeam = () => isOwner() || ['agent', 'manager'].includes((T().me || {}).role);
  const cairo = d => new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo' }).format(d ? new Date(d) : new Date());
  const addDays = (s, n) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const shortDay = s => new Date(String(s).slice(0, 10) + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone:'UTC', month:'short', day:'numeric' });
  const btn = (label, attrs, ghost) => '<button type="button" class="p-btn' + (ghost ? ' is-ghost' : '') + '" ' + attrs + '>' + esc(label) + '</button>';
  const sel = (name, pairs, cur, attrs) => '<select name="' + name + '" ' + (attrs || '') + '>' + pairs.map(([v, l]) => opt(v, l, String(v) === String(cur))).join('') + '</select>';
  const S = { who:'', back:0, list:0 };

  async function members(){
    if (!isOwner()) return [];
    const r = await safe(db().from('members').select('user_id,name,role,active').eq('active', true).order('name'));
    return (r.data || []).filter(m => m.role === 'agent' || m.role === 'manager');
  }
  async function sessions(user){
    const r = await safe(db().from('roleplay_sessions').select('user_id,who,scenario_id,scenario_title,total,marks,seconds,created_at,server').eq('user_id', user).order('created_at', { ascending:true }).limit(500));
    if (r.error) throw r.error;
    return (r.data || []).filter(x => x.total != null);
  }
  function streak(days){
    const have = new Set(days); let d = cairo(), n = 0;
    if (!have.has(d)) d = addDays(d, -1);
    while (have.has(d)) { n++; d = addDays(d, -1); }
    return n;
  }
  // a small line of scores out of 50, drawn as SVG
  function chart(values){
    const v = values.slice(-30), w = 320, h = 110, x = i => v.length > 1 ? 8 + i * (w - 16) / (v.length - 1) : w / 2, y = s => h - 8 - (Math.max(0, Math.min(50, s)) / 50) * (h - 16);
    return '<svg class="l7-chart" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="Practice scores, oldest to newest">' +
      [0, 25, 38, 50].map(s => '<line x1="0" x2="' + w + '" y1="' + y(s) + '" y2="' + y(s) + '" class="l7-grid"></line>').join('') +
      '<polyline points="' + v.map((s, i) => x(i) + ',' + y(s)).join(' ') + '" class="l7-line"></polyline>' +
      v.map((s, i) => '<circle cx="' + x(i) + '" cy="' + y(s) + '" r="3" class="l7-dot"></circle>').join('') + '</svg>';
  }
  const PAGES = {};

  PAGES.progress = async (body, ok) => {
    const people = await members(), who = isOwner() && people.some(p => p.user_id === S.who) ? S.who : uid();
    const [list, up] = await Promise.all([sessions(who), safe(db().from('hub_uploads').select('score,created_at').eq('course', 'calls').eq('user_id', who).not('score', 'is', null).order('created_at', { ascending:true }).limit(200))]);
    if (!ok()) return;
    const week = addDays(cairo(), -6), mins = a => Math.round(a.reduce((t, x) => t + (+x.seconds || 0), 0) / 60);
    const marks = list.map(x => x.marks).concat((up.data || []).map(u => u.score && u.score.cats)).filter(m => Array.isArray(m) && m.length === 10);
    const avg = (a, i) => a.length ? a.reduce((t, m) => t + (+m[i] || 0), 0) / a.length : 0;
    const scored = list.map(x => ({ at:x.created_at, m:x.marks })).concat((up.data || []).map(u => ({ at:u.created_at, m:u.score && u.score.cats }))).filter(x => Array.isArray(x.m) && x.m.length === 10).sort((a, b) => String(a.at).localeCompare(String(b.at))).map(x => x.m);
    const recent = scored.slice(-5), before = scored.slice(-10, -5);
    body.innerHTML = (people.length ? '<div class="px-form">' + f('Person', sel('who', [[uid(), 'Me']].concat(people.map(p => [p.user_id, p.name])), who, 'data-who')) + '</div>' : '') +
      card('Practice', esc(plural(streak(list.map(x => cairo(x.created_at))), 'day') + ' in a row'), '<p>' + esc(list.length + ' practice calls · ' + mins(list) + ' minutes in all · ' + mins(list.filter(x => cairo(x.created_at) >= week)) + ' minutes in the last 7 days') + '</p>') +
      card('Roleplay scores', 'last 30', list.length ? chart(list.map(x => +x.total)) + '<p class="p-hint">' + esc('Newest ' + list[list.length - 1].total + ' of 50 · best ' + Math.max(...list.map(x => +x.total))) + '</p>' : empty('No scored practice calls yet.')) +
      card('Each skill', esc(plural(marks.length, 'scored call')), scored.length ? table(['Skill', 'Last 5 calls', 'The 5 before', 'Trend'], PARTS.map((p, i) => {
        const a = avg(recent, i), b = avg(before, i), d = a - b;
        return tr([esc(p), a.toFixed(1), before.length ? b.toFixed(1) : '–', !before.length ? '–' : d > 0.2 ? pill('Up', 'ok') : d < -0.2 ? pill('Down', 'no') : pill('Same', 'plain')]);
      })) + '<p class="p-hint">Roleplay and reviewed recordings together, out of 5.</p>' : empty('Score a call to see each skill.'));
    body.onchange = e => { if (e.target.matches('[data-who]')) { S.who = e.target.value; PAGES.progress(body, ok); } };
  };

  PAGES.board = async (body, ok) => {
    if (!isTeam()) { body.innerHTML = card('Team leaderboard', '', empty('The leaderboard is for the team.')); return; }
    const r = await safe(db().rpc('l7_rp_board', { p_back:S.back })); if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    const d = r.data || {}, rows = d.rows || [];
    body.innerHTML = '<div class="px-form">' + f('Week', sel('back', [[0, 'This week'], [1, 'Last week'], [2, '2 weeks ago'], [3, '3 weeks ago']], S.back, 'data-back')) + '</div>' +
      card('Practice leaderboard', esc(d.week ? 'From ' + shortDay(d.week) : ''), rows.length ? table(['#', 'Name', 'Best', 'Average', 'Calls', 'Minutes'], rows.map((x, i) => tr([String(i + 1), '<b>' + esc(x.name || 'Someone') + '</b>' + (x.me ? ' ' + pill('You', 'ok') : ''), num(x.best), esc(x.avg), num(x.calls), num(x.minutes)]))) : empty('No practice calls that week.'));
    body.onchange = e => { if (e.target.matches('[data-back]')) { S.back = +e.target.value; PAGES.board(body, ok); } };
  };

  PAGES.assigned = async (body, ok) => {
    const [a, sc, people, mine] = await Promise.all([safe(db().from('l7_rp_assign').select('*').order('due_on', { ascending:false }).limit(200)), safe(db().rpc('roleplay_list')), members(),
      isOwner() ? safe(db().from('roleplay_sessions').select('user_id,scenario_id,total,created_at,server').order('created_at', { ascending:false }).limit(1000)) : safe(db().from('roleplay_sessions').select('user_id,scenario_id,total,created_at,server').eq('user_id', uid()).limit(500))]);
    if (!ok()) return;
    if (a.error) { body.innerHTML = failed(a.error); return; }
    const scen = Array.isArray(sc.data) ? sc.data : [], title = id => (scen.find(s => +s.id === +id) || {}).title || 'Practice call';
    const name = id => (people.find(p => p.user_id === id) || {}).name || 'Rep', today = cairo();
    const state = x => {
      const hits = (mine.data || []).filter(s => s.user_id === x.user_id && +s.scenario_id === +x.scenario_id && s.server && s.created_at >= x.created_at);
      const best = hits.length ? Math.max(...hits.map(s => +s.total || 0)) : null;
      return { best, done:best != null && best >= x.pass };
    };
    const rows = (a.data || []).map(x => {
      const s = state(x), tag = s.done ? pill('Passed', 'ok') : x.due_on < today ? pill('Overdue', 'no') : pill('To do', 'plain');
      const cells = [esc(title(x.scenario_id)) + (x.note ? '<br><small dir="auto">' + esc(x.note) + '</small>' : ''), esc(shortDay(x.due_on)), esc(s.best == null ? '–' : s.best + ' of 50') + ' ' + tag];
      return tr(isOwner() ? [esc(name(x.user_id))].concat(cells, [btn('Remove', 'data-del="' + x.id + '"', true)]) : cells.concat([s.done ? '' : '<a class="p-btn is-ghost" href="#roleplay/' + (+x.scenario_id) + '">Practice</a>']));
    });
    body.innerHTML = (isOwner() ? card('Ask a rep to practice', '', people.length && scen.length ? '<form class="px-form">' + f('Rep', sel('user', people.map(p => [p.user_id, p.name]))) + f('Seller', sel('scenario', scen.map(s => [s.id, s.title]))) +
        f('Due', '<input type="date" name="due" value="' + addDays(today, 3) + '" required>') + f('Pass mark out of 50', '<input type="number" name="pass" min="1" max="50" value="38" required>') + f('Note (optional)', '<input name="note" maxlength="300">', 'px-wide') + '<button class="p-btn" type="submit">Assign</button><p role="status" data-msg></p></form>' : empty('Add a rep and a practice scenario first.')) : '') +
      card('Practice calls to pass', '', rows.length ? table(isOwner() ? ['Rep', 'Seller', 'Due', 'Best so far', ''] : ['Seller', 'Due', 'Best so far', ''], rows) : empty('Nothing assigned.'));
    body.onsubmit = async e => {
      e.preventDefault();
      const el = e.target.elements, msg = e.target.querySelector('[data-msg]');
      const w = await safe(db().from('l7_rp_assign').insert({ user_id:el.user.value, scenario_id:+el.scenario.value, due_on:el.due.value, pass:+el.pass.value, note:el.note.value.trim() || null }));
      if (w.error) { msg.textContent = errText(w, 'Couldn’t save. Try again.'); return; }
      PAGES.assigned(body, ok);
    };
    body.onclick = async e => {
      const d = e.target.closest('[data-del]'); if (!d) return;
      const w = await safe(db().from('l7_rp_assign').delete().eq('id', +d.dataset.del));
      if (!w.error) PAGES.assigned(body, ok);
    };
  };

  PAGES.cert = async (body, ok) => {
    const [set, sc, list] = await Promise.all([safe(db().from('l7_rp_cert_set').select('*')), safe(db().rpc('roleplay_list')), sessions(uid())]);
    if (!ok()) return;
    if (set.error) { body.innerHTML = failed(set.error); return; }
    const scen = Array.isArray(sc.data) ? sc.data : [], need = (set.data || []).filter(s => scen.some(x => +x.id === +s.scenario_id));
    const rows = need.map(s => {
      const hits = list.filter(x => x.server && +x.scenario_id === +s.scenario_id), best = hits.length ? Math.max(...hits.map(x => +x.total)) : null;
      return { title:(scen.find(x => +x.id === +s.scenario_id) || {}).title, pass:s.pass, best, done:best != null && best >= s.pass };
    });
    const all = rows.length && rows.every(r => r.done);
    body.innerHTML = card('Practice certificate', esc(rows.filter(r => r.done).length + ' of ' + rows.length), rows.length ? table(['Seller', 'Pass mark', 'Your best'], rows.map(r => tr([esc(r.title), num(r.pass), (r.best == null ? '–' : num(r.best)) + ' ' + (r.done ? pill('Passed', 'ok') : pill('Not yet', 'plain'))]))) + (all ? '<div class="px-tools">' + btn('Print your certificate', 'data-cert') + '</div>' : '') : empty('No sellers are set for the certificate yet.')) +
      (isOwner() ? card('Sellers in the certificate', 'only you see this', scen.length ? table(['Seller', 'In the set', 'Pass mark'], scen.map(x => { const s = (set.data || []).find(y => +y.scenario_id === +x.id); return tr([esc(x.title), '<input type="checkbox" data-in="' + x.id + '" aria-label="In the set"' + (s ? ' checked' : '') + '>', '<input type="number" class="l7-tag" data-pass="' + x.id + '" min="1" max="50" aria-label="Pass mark" value="' + (s ? s.pass : 38) + '">']); })) + '<p role="status" data-msg></p>' : empty('Add practice scenarios first.')) : '');
    body.onchange = async e => {
      const id = e.target.dataset.in || e.target.dataset.pass; if (!id) return;
      const on = body.querySelector('[data-in="' + id + '"]').checked, pass = Math.min(50, Math.max(1, +body.querySelector('[data-pass="' + id + '"]').value || 38));
      const w = await safe(on ? db().from('l7_rp_cert_set').upsert({ scenario_id:+id, pass }) : db().from('l7_rp_cert_set').delete().eq('scenario_id', +id));
      if (w.error) { body.querySelector('[data-msg]').textContent = errText(w, 'Couldn’t save. Try again.'); return; }
      PAGES.cert(body, ok);
    };
    body.onclick = e => {
      if (!e.target.closest('[data-cert]') || !all) return;
      const sheet = document.createElement('div'); sheet.id = 'l7Cert';
      sheet.innerHTML = '<h1>Practice certificate</h1><p class="l7-cname">' + esc((T().me || {}).name || '') + '</p><p>passed every practice seller in this set:</p><ul>' + rows.map(r => '<li>' + esc(r.title + ': ' + r.best + ' of 50') + '</li>').join('') + '</ul><p>' + esc(shortDay(cairo()) + ', ' + cairo().slice(0, 4)) + '</p>';
      document.body.appendChild(sheet); document.body.classList.add('l7-certing');
      const done = () => { sheet.remove(); document.body.classList.remove('l7-certing'); removeEventListener('afterprint', done); };
      addEventListener('afterprint', done); window.print();
    };
  };

  const entries = async kind => {
    let q = db().from('library_entries').select('id,kind,title,body,why,version,section').eq('active', true).order('sort').order('id');
    if (kind) q = q.eq('kind', kind);
    const r = await safe(q); if (r.error) throw r.error; return r.data || [];
  };
  PAGES.daily = async (body, ok) => {
    const [list, note] = await Promise.all([entries('objection'), safe(db().from('learn_notes').select('data').eq('user_id', uid()).eq('course', 'tools').eq('tool', 'objday').maybeSingle())]);
    if (!ok()) return;
    if (!list.length) { body.innerHTML = card('Objection of the day', '', empty('No objections to practice yet.')); return; }
    const today = cairo(), e = list[Math.floor(Date.parse(today + 'T00:00:00Z') / 864e5) % list.length];
    const days = ((note.data && note.data.data && note.data.data.v) || []).slice(-400);
    const draw = shown => {
      body.innerHTML = card('Objection of the day', esc(plural(streak(days), 'day') + ' in a row'), '<p class="l7-big" dir="auto">' + esc(e.title) + '</p><p>Say your answer out loud first.</p>' +
        (shown ? '<h3>A good answer</h3><p class="px-pre" dir="auto">' + esc(e.body) + '</p>' + (e.why ? '<p class="p-hint" dir="auto">' + esc(e.why) + '</p>' : '') : '') +
        '<div class="px-tools">' + (days.includes(today) ? pill('Done for today', 'ok') : shown ? btn('I practiced it', 'data-did') : '') + (shown ? '' : btn('Show a good answer', 'data-show')) + '</div><p role="status" data-msg></p>');
    };
    draw(days.includes(today));
    body.onclick = async ev => {
      if (ev.target.closest('[data-show]')) return draw(true);
      if (!ev.target.closest('[data-did]')) return;
      days.push(today); draw(true);
      const w = await safe(db().from('learn_notes').upsert({ user_id:uid(), course:'tools', tool:'objday', data:{ v:days, at:Date.now() }, updated_at:new Date().toISOString() }));
      if (w.error) body.querySelector('[data-msg]').textContent = 'Couldn’t save your streak.';
    };
  };

  PAGES.works = async (body, ok) => {
    if (!isTeam()) { body.innerHTML = card('What works', '', empty('This is for the team.')); return; }
    const [list, r] = await Promise.all([entries('objection'), safe(db().rpc('l7_obj_rates'))]);
    if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    const rates = r.data || {};
    const rows = list.map(e => Object.assign({ e }, rates[e.id] || { n:0, worked:0 })).sort((a, b) => b.n - a.n);
    body.innerHTML = '<p class="p-hint">After a real call, tap whether the answer worked. No names are shown.</p>' + card('Objection answers', 'success rate', rows.length ? rows.map(x => '<div class="p-row"><span><b dir="auto">' + esc(x.e.title) + '</b><br><small>' + esc(x.n ? Math.round(x.worked / x.n * 100) + '% worked, from ' + x.n + ' reports' : 'No reports yet') + '</small></span><span>' + btn('Worked', 'data-out="' + x.e.id + '" data-w="1"', true) + ' ' + btn('Did not work', 'data-out="' + x.e.id + '"', true) + '</span></div>').join('') : empty('No objections yet.')) + '<p role="status" data-msg></p>';
    body.onclick = async ev => {
      const b = ev.target.closest('[data-out]'); if (!b) return;
      b.disabled = true;
      const w = await safe(db().from('l7_obj_outcomes').insert({ entry_id:+b.dataset.out, worked:!!b.dataset.w }));
      if (w.error) { b.disabled = false; body.querySelector('[data-msg]').textContent = errText(w, 'Couldn’t save. Try again.'); return; }
      PAGES.works(body, ok);
    };
  };

  PAGES.playlists = async (body, ok) => {
    const [p, c] = await Promise.all([safe(db().from('l7_call_playlists').select('*').order('name')), safe(db().rpc('library_calls'))]);
    if (!ok()) return;
    if (p.error || c.error) { body.innerHTML = failed(p.error || c.error); return; }
    const lists = p.data || [], calls = c.data || [], cur = lists.find(x => +x.id === S.list) || lists[0];
    S.list = cur ? +cur.id : 0;
    // only calls this person is already allowed to hear show up
    const inside = cur ? (cur.upload_ids || []).map(id => calls.find(x => x.upload_id === id)).filter(Boolean) : [];
    body.innerHTML = (lists.length ? '<div class="px-form">' + f('Playlist', sel('list', lists.map(x => [x.id, x.name]), S.list, 'data-list')) + '</div>' : '') +
      (cur ? card(cur.name, esc(plural(inside.length, 'call')), (cur.about ? '<p dir="auto">' + esc(cur.about) + '</p>' : '') + (inside.length ? inside.map(x => '<div class="p-row l7-call"><span><b dir="auto">' + esc(x.title) + '</b><br><small>' + esc((x.rep || '') + (x.total != null ? ' · ' + x.total + ' of 50' : '')) + '</small></span><span>' + btn('Play', 'data-play="' + esc(x.upload_id) + '"', true) + (isOwner() ? ' ' + btn('Take out', 'data-out="' + esc(x.upload_id) + '"', true) : '') + '</span></div>').join('') : empty('No calls in this playlist yet.')) + '<audio controls preload="none" data-audio hidden></audio>') : card('Playlists', '', empty('No playlists yet.'))) +
      (isOwner() ? card('Manage playlists', 'only you see this', (cur && calls.length ? '<form class="px-form" data-add>' + f('Add a call to this playlist', sel('call', calls.map(x => [x.upload_id, (x.rep || '') + ' · ' + x.title])), 'px-wide') + '<button class="p-btn" type="submit">Add</button></form>' : '') +
        '<form class="px-form" data-newlist>' + f('New playlist name', '<input name="name" maxlength="80" required>') + f('What to listen for (optional)', '<input name="about" maxlength="400">', 'px-wide') + '<button class="p-btn is-ghost" type="submit">Create</button></form>' +
        (lists.some(x => x.name === 'Best openers') ? '' : btn('Make a “Best openers” playlist', 'data-openers', true)) + (cur ? ' ' + btn('Delete this playlist', 'data-drop', true) : '') + '<p role="status" data-msg></p>') : '');
    const say = w => { const m = body.querySelector('[data-msg]'); if (m) m.textContent = errText(w, 'Couldn’t save. Try again.'); };
    const again = async q => { const w = await safe(q); if (w.error) say(w); else PAGES.playlists(body, ok); };
    body.onchange = e => { if (e.target.matches('[data-list]')) { S.list = +e.target.value; PAGES.playlists(body, ok); } };
    body.onsubmit = e => {
      e.preventDefault();
      const el = e.target.elements;
      if (e.target.matches('[data-add]')) return again(db().from('l7_call_playlists').update({ upload_ids:[...new Set((cur.upload_ids || []).concat(el.call.value))] }).eq('id', cur.id));
      if (el.name.value.trim().length >= 2) again(db().from('l7_call_playlists').insert({ name:el.name.value.trim(), about:el.about.value.trim() || null }));
    };
    body.onclick = async e => {
      const t = e.target.closest('button'); if (!t) return;
      if (t.dataset.play) {
        const x = calls.find(y => y.upload_id === t.dataset.play), url = x && await PX.signed(db(), x.path), a = body.querySelector('[data-audio]');
        if (url && a) { a.src = url; a.hidden = false; a.play().catch(() => {}); }
      } else if (t.dataset.out) again(db().from('l7_call_playlists').update({ upload_ids:(cur.upload_ids || []).filter(i => i !== t.dataset.out) }).eq('id', cur.id));
      else if (t.matches('[data-openers]')) again(db().from('l7_call_playlists').insert({ name:'Best openers', about:'Openers that kept the seller on the line.' }));
      else if (t.matches('[data-drop]')) { if (!t.dataset.sure) { t.dataset.sure = '1'; t.textContent = 'Tap again to delete'; return; } again(db().from('l7_call_playlists').delete().eq('id', cur.id)); }
    };
  };

  PAGES.scripts = async (body, ok) => {
    const [list, ver, notes] = await Promise.all([entries(''), safe(db().from('library_versions').select('entry_id,version,replaced_at').order('replaced_at', { ascending:false }).limit(200)), safe(db().from('l7_script_notes').select('*'))]);
    if (!ok()) return;
    if (notes.error) { body.innerHTML = failed(notes.error); return; }
    const note = {}; (notes.data || []).forEach(n => { note[n.entry_id + '|' + n.version] = n.note; });
    // a change made when version v was replaced produced version v + 1
    const rows = (ver.data || []).map(v => ({ e:list.find(x => +x.id === +v.entry_id), v:+v.version + 1, at:v.replaced_at })).filter(x => x.e);
    body.innerHTML = card('Script changes', esc(plural(rows.length, 'change')), rows.length ? table(['Script', 'Version', 'Changed', 'Why'], rows.map(x => { const n = note[x.e.id + '|' + x.v] || ''; return tr(['<span dir="auto">' + esc(x.e.title) + '</span>', num(x.v), esc(shortDay(cairo(x.at))),
      isOwner() ? '<input class="l7-tag" maxlength="600" aria-label="Change note" data-e="' + x.e.id + '" data-v="' + x.v + '" value="' + esc(n) + '">' : '<span dir="auto">' + esc(n || '–') + '</span>']); })) + '<p role="status" data-msg></p><p><a href="#library">Open the scripts</a></p>' : empty('No script has changed yet.'));
    body.onchange = async e => {
      const t = e.target.closest('[data-e]'); if (!t) return;
      const text = t.value.trim(), msg = body.querySelector('[data-msg]');
      const w = await safe(text ? db().from('l7_script_notes').upsert({ entry_id:+t.dataset.e, version:+t.dataset.v, note:text, at:new Date().toISOString() }) : db().from('l7_script_notes').delete().eq('entry_id', +t.dataset.e).eq('version', +t.dataset.v));
      msg.textContent = w.error ? errText(w, 'Couldn’t save. Try again.') : 'Saved.';
    };
  };

  const SAY = [['Arkansas', 'AR-kuhn-saw'], ['Illinois', 'il-uh-NOY'], ['Louisville', 'LOO-uh-vul'], ['Houston', 'HYOO-stuhn'], ['Tucson', 'TOO-sahn'], ['Albuquerque', 'AL-buh-kur-kee'],
    ['Worcester', 'WUSS-ter'], ['Gloucester', 'GLOSS-ter'], ['Spokane', 'spoh-KAN'], ['Boise', 'BOY-see'], ['Des Moines', 'duh MOYN'], ['Ypsilanti', 'ip-suh-LAN-tee'], ['Wilkes-Barre', 'WILKS bair-ee'],
    ['Kissimmee', 'kuh-SIM-ee'], ['Ocala', 'oh-KAL-uh'], ['Macon', 'MAY-kuhn'], ['Mobile', 'moh-BEEL'], ['Baton Rouge', 'BAT-uhn ROOZH'], ['Cuyahoga', 'ky-uh-HOG-uh'], ['Schaumburg', 'SHAWM-burg'],
    ['escrow', 'ES-kroh'], ['lien', 'LEEN'], ['debt', 'DET'], ['appraisal', 'uh-PRAY-zul'], ['easement', 'EEZ-muhnt'], ['mortgage', 'MOR-gij'], ['foreclosure', 'for-KLOH-zher'], ['realtor', 'REEL-ter'], ['probate', 'PROH-bayt'], ['comparable', 'KOM-per-uh-bul']];
  PAGES.say = async (body) => {
    const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
    let got = []; try { got = JSON.parse(localStorage.getItem('l7said') || '[]'); } catch (e) {}
    body.innerHTML = card('Say it like a local', esc(got.filter(w => SAY.some(s => s[0] === w)).length + ' of ' + SAY.length + ' said right'), '<p class="p-hint">Listen, then say it. The check uses your browser’s speech recognition, which may send your voice to the browser maker.</p>' +
      SAY.map(([w, how], i) => '<div class="p-row l7-say"><span><b dir="ltr">' + esc(w) + '</b> ' + (got.includes(w) ? pill('Got it', 'ok') : '') + '<br><small dir="ltr">' + esc(how) + '</small><br><small data-heard="' + i + '"></small></span><span>' + btn('Hear', 'data-hear="' + i + '"', true) + (Rec ? ' ' + btn('Say it', 'data-mic="' + i + '"', true) : '') + '</span></div>').join(''));
    body.onclick = e => {
      const h = e.target.closest('[data-hear]'), m = e.target.closest('[data-mic]');
      if (h && window.speechSynthesis) { const u = new SpeechSynthesisUtterance(SAY[+h.dataset.hear][0]); u.lang = 'en-US'; u.rate = 0.85; speechSynthesis.cancel(); speechSynthesis.speak(u); }
      if (!m || !Rec) return;
      const i = +m.dataset.mic, word = SAY[i][0], out = body.querySelector('[data-heard="' + i + '"]'), r = new Rec();
      const flat = s => s.toLowerCase().replace(/[^a-z]/g, '');
      r.lang = 'en-US'; r.maxAlternatives = 3;
      out.textContent = 'Listening…'; m.disabled = true;
      r.onresult = ev => {
        const heard = Array.from(ev.results[0]).map(a => a.transcript);
        const right = heard.some(t => flat(t).includes(flat(word)));
        out.textContent = right ? 'Right.' : 'I heard: ' + heard[0];
        if (right && !got.includes(word)) { got.push(word); try { localStorage.setItem('l7said', JSON.stringify(got)); } catch (x) {} }
      };
      r.onerror = () => { out.textContent = 'Couldn’t hear you. Check the microphone.'; };
      r.onend = () => { m.disabled = false; if (out.textContent === 'Listening…') out.textContent = ''; };
      try { r.start(); } catch (x) { m.disabled = false; out.textContent = 'Couldn’t hear you. Check the microphone.'; }
    };
  };

  PAGES.gap = async (body, ok) => {
    const [u, people] = await Promise.all([safe(db().from('hub_uploads').select('id,user_id,title,score,self_score,created_at').eq('course', 'calls').not('score', 'is', null).not('self_score', 'is', null).order('created_at', { ascending:false }).limit(200)), members()]);
    if (!ok()) return;
    if (u.error) { body.innerHTML = failed(u.error); return; }
    const sum = a => a.reduce((t, x) => t + (+x || 0), 0);
    const rows = (u.data || []).filter(x => x.score && x.self_score && Array.isArray(x.score.cats) && Array.isArray(x.self_score.cats) && x.user_id !== uid());
    const skill = PARTS.map((p, i) => ({ p, d:rows.length ? sum(rows.map(x => (+x.self_score.cats[i] || 0) - (+x.score.cats[i] || 0))) / rows.length : 0 }));
    const signed = n => (n > 0 ? '+' : '') + n;
    body.innerHTML = card('Their score against yours', esc(plural(rows.length, 'call')), rows.length ?
      table(['Skill', 'Their score minus yours'], skill.sort((a, b) => Math.abs(b.d) - Math.abs(a.d)).map(s => tr([esc(s.p), esc(signed(+s.d.toFixed(1))) + ' ' + (s.d >= 0.75 ? pill('Scores too high', 'no') : s.d <= -0.75 ? pill('Scores too low', 'no') : pill('Close', 'ok'))]))) +
      table(['Rep', 'Call', 'Theirs', 'Yours', 'Gap'], rows.slice(0, 50).map(x => { const a = sum(x.self_score.cats), b = sum(x.score.cats); return tr([esc((people.find(m => m.user_id === x.user_id) || {}).name || 'Rep'), '<span dir="auto">' + esc(x.title || '') + '</span>', num(a), num(b), esc(signed(a - b))]); }))
      : empty('No reviewed calls with a self score yet.'));
  };

  const TABS = [['progress', 'My progress'], ['board', 'Leaderboard'], ['assigned', 'Assigned'], ['cert', 'Certificate'], ['daily', 'Objection of the day'],
    ['works', 'What works'], ['playlists', 'Playlists'], ['scripts', 'Script changes'], ['say', 'Say it'], ['gap', 'Score gaps', true]];
  V.practicelab = { title:'Practice room', sec:'roleplay', async open(el, ok){
    const want = location.hash.split('/')[1], tabs = TABS.filter(t => !t[2] || isOwner()), cur = tabs.some(t => t[0] === want) ? want : 'progress';
    const root = page(el, 'Practice', 'Practice room', 'Your practice scores, what to work on next, and calls worth copying.');
    root.innerHTML = '<nav class="l7-tabs" aria-label="Practice room">' + tabs.map(t => '<a href="#practicelab/' + t[0] + '" class="wk-seg' + (t[0] === cur ? ' on' : '') + '"' + (t[0] === cur ? ' aria-current="page"' : '') + '>' + esc(t[1]) + '</a>').join('') + '</nav><div class="l7-room"><p class="p-loading">Loading…</p></div>';
    const body = root.querySelector('.l7-room');
    const here = () => body.isConnected && (!ok || ok());
    try { await PAGES[cur](body, here); }
    catch(e) { console.warn('practicelab', e); if (here()) body.innerHTML = failed(e); }
  } };
})();
