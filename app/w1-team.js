// Round W1 (Dec 15 2026, ideas 83 to 94 and 100 from the website list): team pages and the owner's outside-portal tools.
//   #path30      My first 30 days: a day by day path for new reps (steps in w1_path_steps, ticks in w1_path_ticks).
//                Day 1 is the onboarding plan's start date, or the day the person joined. Amr and managers see everyone.
//   #huddles     Daily huddle notes: wins, focus, notes and action items with who owns each one (w1_huddles).
//   #sops        How-to videos: short SOP videos with steps, each person ticks what they watched (w1_sops, w1_sop_watched).
//   #scorecards  Rep scorecards: hours, dials, conversations, appointments, offers, deals, checkpoint, roleplay and call
//                scores for a period (w1_scorecards). Reps see their own card, Amr and managers see everyone.
//   #commcalc    Commission calculator: what a month of appointments and closed deals pays (rate from w1_my_rate()).
//   #heatmap     Team activity heatmap: dials and shift hours by weekday and hour, Cairo time (w1_heatmap).
//   #leadsources Lead sources with cost per deal (owner): lead lists by source, the website seller form and extra spend.
//   #portals     Outside portals (owner): seller status links (/status-update/), buyer portal links (/buyer/),
//                JV partner pages (/jv/, grouping existing per-deal partner links) and the Deal of the week pick.
//   #contentqa   Content checks (owner): lesson ratings from under each lesson, the yearly state law checks,
//                the fact check reports and the welcome video for each course.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, $, esc, safe, usd, num, card, empty, pill, f, opt, table, tr, bar, widths, isoDay, fmtDay, errText, failed } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const toast = t => { if (T().toast) T().toast(t); };
  const owner = () => T().role === 'owner';
  const cairoToday = () => new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo' }).format(new Date());
  const addDays = (d, k) => { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() + k); return isoDay(x); };
  const btn = (id, t, ghost) => '<button class="p-btn' + (ghost ? ' is-ghost' : '') + '" type="button" id="' + id + '">' + esc(t) + '</button>';
  const short = s => { const p = String(s || '').trim().split(/\s+/); return p[0] + (p[1] ? ' ' + p[1][0] + '.' : ''); };
  const SITE = 'https://amrabdelgawad.site';
  async function copy(t){ try { await navigator.clipboard.writeText(t); toast('Link copied'); } catch(e) { window.prompt('Copy this link', t); } }
  const safeUrl = u => /^https:\/\/[^\s"'<>]+$/i.test(String(u || '')) ? u : '';

  // ======================================================================
  // #path30  My first 30 days
  // ======================================================================
  V.path30 = { title:'My first 30 days', sec:'everyone', async open(el){
    const lead = owner() || ((T().me || {}).role === 'manager');
    const body = PX.page(el, 'People', 'My first 30 days', lead ? 'The day by day path for new reps. Pick a person to see where they are, or change the steps.' : 'What to do each day in your first month. Tick each step when it’s done.');
    const S = { who:null, team:null };
    async function load(){
      if (lead && S.team === null) { const t = await safe(db().rpc('w1_path_team')); S.team = t.error ? [] : (t.data || []); }
      const r = await safe(db().rpc('w1_path', S.who ? { p_user:S.who } : {}));
      if (r.error) { body.innerHTML = failed(r.error); return; }
      draw(r.data || {});
    }
    function draw(p){
      const steps = p.steps || [], today = Math.max(1, p.today || 1), done = steps.filter(s => s.done).length;
      const due = steps.filter(s => s.day <= today), late = due.filter(s => !s.done).length;
      let h = '';
      if (lead && S.team) h += card('Where everyone is', S.team.length + ' people', S.team.length ? table(['Person', 'Day', 'Done', 'Behind'], S.team.map(m => {
        const day = Math.max(1, Math.round((new Date(cairoToday() + 'T12:00') - new Date(m.start + 'T12:00')) / 864e5) + 1), behind = Math.max(0, m.due - m.done);
        return tr(['<button class="r21-link" type="button" data-who="' + esc(m.user_id) + '">' + esc(m.name || 'Team member') + '</button>', day > 30 ? 'Past day 30' : 'Day ' + day, m.done + ' of ' + steps.length, behind ? pill(behind + ' behind', 'no') : pill('On track', 'ok')]);
      })) : empty('No active team members yet.'));
      h += card(S.who ? 'Their path' : 'Your path', today > 30 ? 'Past day 30' : 'Day ' + today + ' of 30',
        '<p class="p-hint">' + done + ' of ' + steps.length + ' steps done' + (late ? ', ' + late + ' from earlier days still open' : '') + '. Day 1 was ' + esc(fmtDay(p.start, { month:'long', day:'numeric' })) + '.</p>' + bar(done, steps.length || 1) +
        '<ol class="w1-path">' + [...new Set(steps.map(s => s.day))].map(d => '<li class="w1-day' + (d === today ? ' is-today' : '') + (d > today ? ' is-later' : '') + '"><h3>Day ' + d + (d === today ? ' · today' : '') + '</h3>' +
          steps.filter(s => s.day === d).map(s => '<label class="w1-step"><input type="checkbox" data-step="' + s.id + '"' + (s.done ? ' checked' : '') + (S.who ? ' disabled' : '') + '><span><b>' + esc(s.title) + '</b>' + (s.detail ? '<small>' + esc(s.detail) + '</small>' : '') + '</span>' +
            (s.link && /^\/[a-z0-9\/#._-]*$/i.test(s.link) ? '<a class="r21-link" href="' + esc(s.link) + '">Open</a>' : '') + '</label>').join('') + '</li>').join('') + '</ol>');
      if (owner() && !S.who) h += card('Change the steps', 'Owner', '<div class="px-form"><label class="sc-f">Day<input id="w1pD" type="number" min="1" max="30" value="1"></label>' + f('Step', '<input id="w1pT" maxlength="120">') + f('Link (optional, like /app/cold/)', '<input id="w1pL" maxlength="120">') + f('Details', '<textarea id="w1pX" rows="2" maxlength="400"></textarea>', 'px-wide') + '<div>' + btn('w1pAdd', 'Add the step') + '</div></div><p class="p-hint">Remove a step from everyone’s path:</p><div class="px-tools"><select id="w1pDel">' + steps.map(s => opt(s.id, 'Day ' + s.day + ': ' + s.title)).join('') + '</select>' + btn('w1pRm', 'Remove this step', true) + '</div>');
      if (S.who) h = '<p><button class="r21-link" type="button" id="w1pBack">Back to your own path</button></p>' + h;
      body.innerHTML = h; widths(body);
      body.querySelectorAll('[data-who]').forEach(b => b.onclick = () => { S.who = b.dataset.who; load(); });
      const back = $('w1pBack'); if (back) back.onclick = () => { S.who = null; load(); };
      body.querySelectorAll('[data-step]').forEach(c => c.onchange = async () => {
        const id = +c.dataset.step, me = T().user && T().user.id;
        const r = c.checked ? await safe(db().from('w1_path_ticks').upsert({ user_id:me, step_id:id })) : await safe(db().from('w1_path_ticks').delete().eq('step_id', id).eq('user_id', me));
        if (r.error) { c.checked = !c.checked; toast('Couldn’t save that. Try again.'); return; }
        load();
      });
      const add = $('w1pAdd'); if (add) add.onclick = async () => {
        const row = { day:Math.min(30, Math.max(1, +$('w1pD').value || 1)), title:$('w1pT').value.trim(), link:$('w1pL').value.trim() || null, detail:$('w1pX').value.trim() || null, sort:9 };
        if (!row.title) { toast('Type the step first.'); return; }
        if (row.link && !/^\/[a-z0-9\/#._-]*$/i.test(row.link)) { toast('Links start with a slash, like /app/cold/.'); return; }
        const r = await safe(db().from('w1_path_steps').insert(row)); if (r.error) { toast(errText(r, 'Couldn’t add it.')); return; } load();
      };
      const rm = $('w1pRm'); if (rm) rm.onclick = async () => { const id = +$('w1pDel').value; if (!id || !confirm('Remove this step from everyone’s path?')) return; const r = await safe(db().from('w1_path_steps').update({ active:false }).eq('id', id)); if (r.error) { toast('Couldn’t remove it.'); return; } load(); };
    }
    load();
  } };

  // ======================================================================
  // #huddles  Daily huddle notes
  // ======================================================================
  V.huddles = { title:'Daily huddle', sec:'everyone', async open(el){
    const lead = owner() || ((T().me || {}).role === 'manager'), me = T().user && T().user.id;
    const body = PX.page(el, 'Work', 'Daily huddle', lead ? 'Write down the huddle: wins, today’s focus and who does what. The team reads it here.' : 'Notes from the team huddles, and anything you were asked to do.');
    const S = { rows:[], people:[], edit:null };
    async function load(){
      const [r, p] = await Promise.all([safe(db().from('w1_huddles').select('*').order('day', { ascending:false }).limit(40)), lead ? safe(db().rpc('w1_scorecards', { p_days:1 })) : Promise.resolve({})]);
      if (r.error) { body.innerHTML = failed(r.error); return; }
      S.rows = r.data || []; S.people = (p.data || []).map(x => ({ id:x.user_id, name:x.name }));
      draw();
    }
    const itemHtml = (h, it, i) => '<li class="w1-item' + (it.done ? ' is-done' : '') + '"><label><input type="checkbox" data-h="' + h.id + '" data-i="' + i + '"' + (it.done ? ' checked' : '') + ((lead || it.who === me) ? '' : ' disabled') + '> ' + esc(it.text) + '</label>' + (it.name ? ' ' + pill(short(it.name), it.who === me ? 'ok' : 'plain') : '') + '</li>';
    function draw(){
      const mine = [];
      S.rows.forEach(h => (h.items || []).forEach((it, i) => { if (it.who === me && !it.done) mine.push({ h, it, i }); }));
      let out = '';
      if (mine.length) out += card('Asked of you', mine.length + ' open', '<ul class="w1-items">' + mine.map(x => itemHtml(x.h, x.it, x.i).replace('</li>', ' <small>from ' + esc(fmtDay(x.h.day)) + '</small></li>')).join('') + '</ul>');
      if (lead) {
        const e = S.edit || { day:cairoToday(), title:'', wins:'', focus:'', notes:'', items:[] };
        out += card(S.edit && S.edit.id ? 'Change this huddle' : 'Write today’s huddle', 'Notes', '<div class="px-form">' +
          f('Date', '<input id="w1hD" type="date" value="' + esc(e.day) + '">') + f('Title (optional)', '<input id="w1hT" maxlength="120" value="' + esc(e.title || '') + '">') +
          f('Wins', '<textarea id="w1hW" rows="2" maxlength="1500">' + esc(e.wins || '') + '</textarea>', 'px-wide') + f('Today’s focus', '<textarea id="w1hF" rows="2" maxlength="1500">' + esc(e.focus || '') + '</textarea>', 'px-wide') +
          f('Notes', '<textarea id="w1hN" rows="4" maxlength="6000">' + esc(e.notes || '') + '</textarea>', 'px-wide') +
          '<div class="px-wide"><p class="p-h2">Action items</p><ul class="w1-items" id="w1hItems">' + (e.items || []).map((it, i) => '<li>' + esc(it.text) + (it.name ? ' ' + pill(short(it.name), 'plain') : '') + ' <button class="r21-link" type="button" data-rmi="' + i + '">Remove</button></li>').join('') + '</ul></div>' +
          f('New action item', '<input id="w1hI" maxlength="300">') + f('Who', '<select id="w1hP">' + opt('', 'Anyone') + S.people.map(p => opt(p.id, p.name)).join('') + '</select>') + '<div>' + btn('w1hAddI', 'Add the item', true) + '</div>' +
          '<div class="px-wide">' + btn('w1hSave', 'Save the huddle') + (S.edit && S.edit.id ? ' ' + btn('w1hNew', 'Start a new one', true) : '') + '</div></div>');
      }
      out += card('Past huddles', S.rows.length ? S.rows.length + ' notes' : '', S.rows.length ? S.rows.map(h => '<article class="w1-huddle"><h3>' + esc(fmtDay(h.day, { weekday:'long', month:'long', day:'numeric' })) + (h.title ? ' · ' + esc(h.title) : '') + '</h3>' +
        (h.wins ? '<p><b>Wins:</b> ' + esc(h.wins) + '</p>' : '') + (h.focus ? '<p><b>Focus:</b> ' + esc(h.focus) + '</p>' : '') + (h.notes ? '<p class="w1-pre">' + esc(h.notes) + '</p>' : '') +
        ((h.items || []).length ? '<ul class="w1-items">' + h.items.map((it, i) => itemHtml(h, it, i)).join('') + '</ul>' : '') +
        (lead ? '<p><button class="r21-link" type="button" data-edit="' + h.id + '">Change</button></p>' : '') + '</article>').join('') : empty('No huddle notes yet.'));
      body.innerHTML = out;
      body.querySelectorAll('[data-h]').forEach(c => c.onchange = () => tick(+c.dataset.h, +c.dataset.i, c.checked, c));
      body.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => { S.edit = JSON.parse(JSON.stringify(S.rows.find(x => x.id === +b.dataset.edit))); draw(); window.scrollTo(0, 0); });
      body.querySelectorAll('[data-rmi]').forEach(b => b.onclick = () => { keep(); S.edit.items.splice(+b.dataset.rmi, 1); draw(); });
      const ai = $('w1hAddI'); if (ai) ai.onclick = () => { keep(); const t = $('w1hI').value.trim(); if (!t) return; const p = S.people.find(x => x.id === $('w1hP').value); S.edit.items.push({ text:t, who:p ? p.id : null, name:p ? p.name : null, done:false }); draw(); };
      const nw = $('w1hNew'); if (nw) nw.onclick = () => { S.edit = null; draw(); };
      const sv = $('w1hSave'); if (sv) sv.onclick = save;
      if (window.L2Huddle) L2Huddle.after(body, { S, lead, me });
    }
    function keep(){
      const e = S.edit || { items:[] };
      S.edit = Object.assign(e, { day:$('w1hD').value || cairoToday(), title:$('w1hT').value.trim(), wins:$('w1hW').value.trim(), focus:$('w1hF').value.trim(), notes:$('w1hN').value.trim() });
    }
    async function save(){
      keep(); const e = S.edit;
      if (!e.wins && !e.focus && !e.notes && !e.items.length) { toast('Write something first.'); return; }
      const row = { day:e.day, title:e.title || null, wins:e.wins || null, focus:e.focus || null, notes:e.notes || null, items:e.items, updated_at:new Date().toISOString() };
      const r = e.id ? await safe(db().from('w1_huddles').update(row).eq('id', e.id)) : await safe(db().from('w1_huddles').insert(row));
      if (r.error) { toast(errText(r, 'Couldn’t save the huddle.')); return; }
      S.edit = null; toast('Huddle saved. Anyone given an item gets a bell.'); load();
    }
    async function tick(hid, i, on, c){
      const h = S.rows.find(x => x.id === hid); if (!h) return;
      const items = JSON.parse(JSON.stringify(h.items || [])); if (!items[i]) return; items[i].done = on;
      const r = lead ? await safe(db().from('w1_huddles').update({ items }).eq('id', hid)) : await safe(db().rpc('w1_huddle_tick', { p_id:hid, p_i:i, p_done:on }));
      if (r.error) { c.checked = !on; toast('Couldn’t save that.'); return; }
      h.items = items; draw();
    }
    load();
  } };

  // ======================================================================
  // #sops  How-to videos
  // ======================================================================
  const embed = u => {
    u = safeUrl(u); if (!u) return '';
    let m = u.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{6,})/); if (m) return 'https://www.youtube-nocookie.com/embed/' + m[1];
    m = u.match(/loom\.com\/share\/([\w]+)/); if (m) return 'https://www.loom.com/embed/' + m[1];
    m = u.match(/vimeo\.com\/(\d+)/); if (m) return 'https://player.vimeo.com/video/' + m[1];
    return '';
  };
  V.sops = { title:'How-to videos', sec:'everyone', async open(el){
    const lead = owner() || ((T().me || {}).role === 'manager'), me = T().user && T().user.id;
    const body = PX.page(el, 'Work', 'How-to videos', 'Short videos that show how we do each job, with the steps written under each one.');
    async function load(){
      const [r, w] = await Promise.all([safe(db().from('w1_sops').select('*').eq('active', true).order('area').order('sort').order('id')), safe(db().from('w1_sop_watched').select('sop_id').eq('user_id', me))]);
      if (r.error) { body.innerHTML = failed(r.error); return; }
      const rows = r.data || [], seen = new Set((w.data || []).map(x => x.sop_id)), areas = [...new Set(rows.map(x => x.area || 'General'))];
      let h = rows.length ? '<p class="p-hint">' + seen.size + ' of ' + rows.length + ' watched.</p>' : '';
      h += areas.map(a => card(a, '', rows.filter(x => (x.area || 'General') === a).map(s => {
        const e = embed(s.url);
        return '<article class="w1-sop"><h3>' + esc(s.title) + ' ' + (seen.has(s.id) ? pill('Watched', 'ok') : '') + '</h3>' +
          (e ? '<div class="w1-frame"><iframe src="' + esc(e) + '" title="' + esc(s.title) + '" loading="lazy" allow="fullscreen; picture-in-picture" allowfullscreen></iframe></div>' : safeUrl(s.url) ? '<p><a class="r21-link" href="' + esc(s.url) + '" target="_blank" rel="noopener">Open the video</a></p>' : '<p class="p-hint">Video coming soon.</p>') +
          (s.steps ? '<ol class="w1-steps">' + s.steps.split(/\n+/).filter(Boolean).map(x => '<li>' + esc(x.replace(/^\s*\d+[.)]\s*/, '')) + '</li>').join('') + '</ol>' : '') +
          '<label class="w1-step"><input type="checkbox" data-sop="' + s.id + '"' + (seen.has(s.id) ? ' checked' : '') + '> I watched this</label>' +
          (lead ? ' <button class="r21-link" type="button" data-hide="' + s.id + '">Remove</button>' : '') + '</article>';
      }).join(''))).join('') || card('Videos', '', empty('No how-to videos yet.' + (lead ? ' Add the first one below.' : '')));
      if (lead) h += card('Add a video', 'Loom, YouTube, Vimeo or any https link', '<div class="px-form">' + f('Title', '<input id="w1sT" maxlength="120">') + f('Area', '<input id="w1sA" maxlength="60" placeholder="Dialer, CRM, Reports" list="w1sAreas"><datalist id="w1sAreas">' + areas.map(a => opt(a, a)).join('') + '</datalist>') +
        f('Video link', '<input id="w1sU" type="url" maxlength="400" placeholder="https://">') + f('Steps, one per line', '<textarea id="w1sS" rows="4" maxlength="3000"></textarea>', 'px-wide') + '<div>' + btn('w1sAdd', 'Add the video') + '</div></div>');
      body.innerHTML = h;
      body.querySelectorAll('[data-sop]').forEach(c => c.onchange = async () => { const id = +c.dataset.sop; const r2 = c.checked ? await safe(db().from('w1_sop_watched').upsert({ user_id:me, sop_id:id })) : await safe(db().from('w1_sop_watched').delete().eq('user_id', me).eq('sop_id', id)); if (r2.error) { c.checked = !c.checked; toast('Couldn’t save that.'); } else load(); });
      body.querySelectorAll('[data-hide]').forEach(b => b.onclick = async () => { if (!confirm('Remove this video for everyone?')) return; const r2 = await safe(db().from('w1_sops').update({ active:false }).eq('id', +b.dataset.hide)); if (r2.error) toast('Couldn’t remove it.'); else load(); });
      const add = $('w1sAdd'); if (add) add.onclick = async () => {
        const row = { title:$('w1sT').value.trim(), area:$('w1sA').value.trim() || null, url:$('w1sU').value.trim() || null, steps:$('w1sS').value.trim() || null };
        if (!row.title) { toast('Give the video a title.'); return; }
        if (row.url && !safeUrl(row.url)) { toast('The link has to start with https://'); return; }
        const r2 = await safe(db().from('w1_sops').insert(row)); if (r2.error) { toast(errText(r2, 'Couldn’t add it.')); return; } load();
      };
    }
    load();
  } };

  // ======================================================================
  // #scorecards  Rep scorecards
  // ======================================================================
  V.scorecards = { title:'Scorecards', sec:'everyone', async open(el){
    const body = PX.page(el, 'Numbers', 'Scorecards', 'Calls, appointments, deals and course scores for each rep over the period you pick.');
    const S = { days:30 };
    async function load(){
      body.innerHTML = PX.loading;
      const r = await safe(db().rpc('w1_scorecards', { p_days:S.days }));
      if (r.error) { body.innerHTML = failed(r.error); return; }
      const rows = r.data || [];
      const tools = '<div class="px-tools"><label class="sc-f">Period<select id="w1cP">' + [[7, 'Last 7 days'], [30, 'Last 30 days'], [90, 'Last 90 days'], [365, 'Last 12 months']].map(x => opt(x[0], x[1], x[0] === S.days)).join('') + '</select></label></div>';
      const rate = (a, b) => b ? Math.round(a / b * 1000) / 10 + '%' : '–';
      const cardFor = x => '<article class="w1-score"><h3>' + esc(x.name || 'Team member') + (x.me ? ' ' + pill('You', 'ok') : '') + '</h3><div class="p-tiles">' +
        [['Hours', x.hours], ['Dials', num(x.dials)], ['Conversations', num(x.convos)], ['Appointments', num(x.appts)], ['Offers', num(x.offers)], ['Deals closed', num(x.deals_closed)]].map(t => '<div class="p-tile"><b>' + esc(t[1]) + '</b><span>' + esc(t[0]) + '</span></div>').join('') + '</div>' +
        '<ul class="w1-facts"><li>Dials to conversations: <b>' + rate(x.convos, x.dials) + '</b></li><li>Conversations to appointments: <b>' + rate(x.appts, x.convos) + '</b></li><li>Open deals: <b>' + num(x.deals_open) + '</b></li>' +
        '<li>Course checkpoints: <b>' + (x.checkpoints ? x.checkpoint_avg + '% average over ' + x.checkpoints : 'none yet') + '</b></li>' +
        '<li>AI practice calls: <b>' + (x.roleplays ? x.roleplay_avg + ' of 50 average over ' + x.roleplays : 'none yet') + '</b></li>' +
        '<li>Scored real calls: <b>' + (x.call_avg != null ? x.call_avg + ' of 50 average' : 'none yet') + '</b></li><li>Days with learning: <b>' + num(x.learn_days) + '</b></li></ul></article>';
      body.innerHTML = tools + (rows.length > 1 ? card('Side by side', '', table(['Rep', 'Hours', 'Dials', 'Convos', 'Appts', 'Deals', 'Checkpoints', 'Roleplay'], rows.map(x => tr([esc(x.name || ''), esc(x.hours), num(x.dials), num(x.convos), num(x.appts), num(x.deals_closed), x.checkpoints ? x.checkpoint_avg + '%' : '–', x.roleplays ? x.roleplay_avg + '/50' : '–'])))) : '') +
        (rows.length ? rows.map(x => card('', '', cardFor(x))).join('') : card('Scorecards', '', empty('No active reps yet.')));
      $('w1cP').onchange = e => { S.days = +e.target.value; load(); };
    }
    load();
  } };

  // ======================================================================
  // #commcalc  Commission calculator
  // ======================================================================
  V.commcalc = { title:'Commission calculator', sec:'everyone', async open(el){
    const body = PX.page(el, 'Money', 'Commission calculator', 'Work out what a month could pay you. Change any number to try it.');
    const r = await safe(db().rpc('w1_my_rate'));
    const rate = r.error || r.data == null ? '' : r.data;
    body.innerHTML = card('Your numbers', rate !== '' ? 'Your rate is ' + usd(rate) + ' a set appointment' : 'Type your rate', '<div class="px-form">' +
      f('Shifts a week', '<input id="w1kS" type="number" min="0" step="1" value="5">') + f('Dials a shift', '<input id="w1kD" type="number" min="0" value="250">') +
      f('Conversation rate (%)', '<input id="w1kC" type="number" min="0" step="0.1" value="8">') + f('Appointments per 100 conversations', '<input id="w1kA" type="number" min="0" step="0.1" value="6">') +
      f('Pay per appointment ($)', '<input id="w1kR" type="number" min="0" step="0.5" value="' + esc(rate !== '' ? rate : 0) + '">') + f('Bonus per closed deal ($, if any)', '<input id="w1kB" type="number" min="0" step="1" value="0">') +
      f('Appointments that close (%)', '<input id="w1kX" type="number" min="0" step="0.5" value="10">') + '</div><div id="w1kOut" class="w1-calc"></div>' +
      '<p class="p-hint">This is a guide, not a payslip. Your real pay is on your Earnings page.</p>');
    const v = id => Math.max(0, parseFloat($(id).value) || 0);
    function calc(){
      const dials = v('w1kS') * 4.33 * v('w1kD'), convos = dials * v('w1kC') / 100, appts = convos * v('w1kA') / 100, deals = appts * v('w1kX') / 100;
      const pay = appts * v('w1kR'), bonus = deals * v('w1kB');
      $('w1kOut').innerHTML = '<div class="p-tiles">' + [['Dials a month', num(Math.round(dials))], ['Conversations', num(Math.round(convos))], ['Appointments', (Math.round(appts * 10) / 10).toString()], ['Appointment pay', usd(pay)], ['Deal bonuses', usd(bonus)], ['Month total', usd(pay + bonus)]].map(t => '<div class="p-tile"><b>' + esc(t[1]) + '</b><span>' + esc(t[0]) + '</span></div>').join('') + '</div>';
    }
    body.querySelectorAll('input').forEach(i => i.oninput = calc); calc();
  } };

  // ======================================================================
  // #heatmap  Team activity heatmap
  // ======================================================================
  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const hourLabel = h => (h % 12 || 12) + (h < 12 ? ' AM' : ' PM');
  V.heatmap = { title:'Activity heatmap', sec:'everyone', async open(el){
    const lead = owner() || ((T().me || {}).role === 'manager');
    const body = PX.page(el, 'Numbers', 'Activity heatmap', lead ? 'When the team dials and works, by weekday and hour in Cairo time. Darker means busier.' : 'When you dial and work, by weekday and hour in Cairo time. Darker means busier.');
    const S = { weeks:12, kind:'calls', who:'' };
    let people = [];
    if (lead) { const p = await safe(db().rpc('w1_scorecards', { p_days:1 })); people = (p.data || []).map(x => ({ id:x.user_id, name:x.name })); }
    async function load(){
      const r = await safe(db().rpc('w1_heatmap', { p_weeks:S.weeks, p_user:S.who || null }));
      if (r.error) { body.innerHTML = failed(r.error); return; }
      const d = r.data || {}, grid = {}; let max = 0;
      (d[S.kind] || []).forEach(x => { grid[x[0] + '-' + x[1]] = x[2]; max = Math.max(max, x[2]); });
      const hours = []; for (let h = 0; h < 24; h++) hours.push(h);
      const level = n => !n ? 0 : Math.min(4, Math.ceil(n / max * 4));
      const total = Object.values(grid).reduce((a, b) => a + b, 0);
      let best = null; Object.keys(grid).forEach(k => { if (!best || grid[k] > grid[best]) best = k; });
      const tools = '<div class="px-tools"><select id="w1mK" aria-label="What to show">' + opt('calls', 'Dials and conversations', S.kind === 'calls') + opt('shifts', 'Hours on shift', S.kind === 'shifts') + '</select>' +
        '<select id="w1mW" aria-label="Period">' + [[4, 'Last 4 weeks'], [12, 'Last 12 weeks'], [26, 'Last 6 months']].map(x => opt(x[0], x[1], x[0] === S.weeks)).join('') + '</select>' +
        (lead ? '<select id="w1mP" aria-label="Person">' + opt('', 'Everyone', !S.who) + people.map(p => opt(p.id, p.name, p.id === S.who)).join('') + '</select>' : '') + '</div>';
      const tbl = '<div class="p-tablewrap"><table class="w1-heat"><caption class="p-hint">' + (total ? (S.kind === 'calls' ? num(total) + ' call events.' : num(total) + ' shift hours.') + (best ? ' Busiest: ' + DAYS[+best.split('-')[0]] + ' at ' + hourLabel(+best.split('-')[1]) + '.' : '') : 'Nothing logged in this period yet.') + '</caption><thead><tr><th scope="col">Hour</th>' + DAYS.map(x => '<th scope="col">' + x + '</th>').join('') + '</tr></thead><tbody>' +
        hours.filter(h => DAYS.some((x, di) => grid[di + '-' + h]) || (h >= 14 || h < 3)).map(h => '<tr><th scope="row">' + hourLabel(h) + '</th>' + DAYS.map((x, di) => { const n = grid[di + '-' + h] || 0; return '<td class="h' + level(n) + '" title="' + x + ' ' + hourLabel(h) + ': ' + n + '"><span class="w1-sr">' + n + '</span></td>'; }).join('') + '</tr>').join('') + '</tbody></table></div>';
      const learn = (d.learn || []).sort((a, b) => a[0] - b[0]);
      body.innerHTML = tools + card(S.kind === 'calls' ? 'Dials by hour' : 'Shift hours by hour', 'Cairo time', tbl) +
        (learn.length ? card('Learning by weekday', '', '<ul class="w1-facts">' + learn.map(x => '<li>' + DAYS[x[0]] + ': <b>' + num(x[1]) + '</b> lesson actions</li>').join('') + '</ul>') : '');
      $('w1mK').onchange = e => { S.kind = e.target.value; load(); };
      $('w1mW').onchange = e => { S.weeks = +e.target.value; load(); };
      const p = $('w1mP'); if (p) p.onchange = e => { S.who = e.target.value; load(); };
    }
    load();
  } };

  // ======================================================================
  // #leadsources  Lead sources with cost per deal (owner)
  // ======================================================================
  V.leadsources = { title:'Lead sources', sec:'owner', async open(el){
    const body = PX.page(el, 'Numbers', 'Lead sources', 'What each lead source cost, what it turned into and the cost per closed deal. Lead lists come from Lead lists, deals from the Deal CRM.');
    const y = cairoToday().slice(0, 4);
    const S = { from:y + '-01-01', to:cairoToday() };
    async function load(){
      body.innerHTML = PX.loading;
      const [r, e] = await Promise.all([safe(db().rpc('w1_lead_sources', { p_from:S.from, p_to:S.to })), safe(db().from('w1_lead_spend').select('*').order('month', { ascending:false }).limit(50))]);
      if (r.error) { body.innerHTML = failed(r.error); return; }
      const rows = r.data || [], tot = rows.reduce((a, x) => ({ cost:a.cost + (+x.cost || 0), closed:a.closed + (+x.closed || 0), profit:a.profit + (+x.profit || 0) }), { cost:0, closed:0, profit:0 });
      body.innerHTML = '<div class="px-tools">' + f('From', '<input id="w1lF" type="date" value="' + S.from + '">') + f('To', '<input id="w1lT" type="date" value="' + S.to + '">') + btn('w1lGo', 'Show', true) + '</div>' +
        '<div class="p-tiles">' + [['Spend', usd(tot.cost)], ['Deals closed', num(tot.closed)], ['Cost per deal', tot.closed ? usd(tot.cost / tot.closed) : '–'], ['Profit', usd(tot.profit)]].map(t => '<div class="p-tile"><b>' + esc(t[1]) + '</b><span>' + esc(t[0]) + '</span></div>').join('') + '</div>' +
        card('By source', rows.length + ' sources', rows.length ? table(['Source', 'Records', 'Spend', 'Dials', 'Convos', 'Deals', 'Closed', 'Cost per deal', 'Profit'], rows.map(x => tr([esc(x.source), num(x.records), usd(x.cost), num(x.dials), num(x.convos), num(x.deals), num(x.closed), x.closed ? usd(x.cost / x.closed) : '–', usd(x.profit)]))) : empty('No lead lists or spend in this period.')) +
        card('Spend that isn’t a lead list', 'Mail, ads, PPC, driving for dollars', '<div class="px-form">' + f('Source', '<input id="w1eS" maxlength="80" placeholder="Direct mail">') + f('Month', '<input id="w1eM" type="month" value="' + cairoToday().slice(0, 7) + '">') + f('Amount ($)', '<input id="w1eA" type="number" min="0" step="0.01">') + f('Note', '<input id="w1eN" maxlength="200">') + '<div>' + btn('w1eAdd', 'Add the spend') + '</div></div>' +
          ((e.data || []).length ? table(['Month', 'Source', 'Amount', 'Note', ''], e.data.map(x => tr([esc(fmtDay(x.month, { month:'short', year:'numeric' })), esc(x.source), usd(x.amount), esc(x.note || ''), '<button class="r21-link" type="button" data-del="' + x.id + '">Remove</button>']))) : ''));
      $('w1lGo').onclick = () => { S.from = $('w1lF').value || S.from; S.to = $('w1lT').value || S.to; load(); };
      $('w1eAdd').onclick = async () => { const row = { source:$('w1eS').value.trim(), month:($('w1eM').value || cairoToday().slice(0, 7)) + '-01', amount:+$('w1eA').value || 0, note:$('w1eN').value.trim() || null }; if (!row.source || !row.amount) { toast('Type the source and the amount.'); return; } const x = await safe(db().from('w1_lead_spend').insert(row)); if (x.error) { toast(errText(x, 'Couldn’t save it.')); return; } load(); };
      body.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { if (!confirm('Remove this spend?')) return; const x = await safe(db().from('w1_lead_spend').delete().eq('id', +b.dataset.del)); if (x.error) toast('Couldn’t remove it.'); else load(); });
    }
    load();
  } };

  // ======================================================================
  // #portals  Outside portals (owner)
  // ======================================================================
  const STAGES = [['talking', 'We’re talking'], ['offer', 'Offer sent'], ['contract', 'Under contract'], ['title', 'Title and paperwork'], ['closing', 'Closing scheduled'], ['closed', 'Closed']];
  V.portals = { title:'Outside portals', sec:'owner', async open(el){
    const body = PX.page(el, 'Deals', 'Outside portals', 'Private links for sellers, buyers and JV partners, and the Deal of the week on the public site. Nobody sees anything until you send them a link.');
    async function load(){
      const [s, b, bs, j, pl, dp, dw, pv] = await Promise.all([
        safe(db().from('w1_seller_links').select('*').order('created_at', { ascending:false })),
        safe(db().from('w1_buyer_links').select('*').order('created_at', { ascending:false })),
        safe(db().rpc('portal_buyer_signups')),
        safe(db().from('w1_jv_partners').select('*').order('created_at', { ascending:false })),
        safe(db().from('deal_partner_links').select('token,label,deal_id,jv_partner_id,revoked_at').is('revoked_at', null)),
        safe(db().from('deal_pages').select('slug,title,place,price,published_at').not('published_at', 'is', null).order('published_at', { ascending:false })),
        safe(db().rpc('w1_deal_of_week')),
        safe(db().from('tracker_settings').select('value').eq('key', 'public_videos').maybeSingle())
      ]);
      if (s.error) { body.innerHTML = failed(s.error); return; }
      const signups = Array.isArray(bs.data) ? bs.data : [], links = b.data || [], jvs = j.data || [], plinks = pl.data || [], pages = dp.data || [], dow = dw.data || {};
      const stageName = k => (STAGES.find(x => x[0] === k) || [k, k])[1];
      let h = '';
      h += card('Seller status pages', 'Sellers see only the stage, your note and the next step', '<div class="px-form">' + f('Who it’s for (only you see this)', '<input id="w1sL" maxlength="80" placeholder="Seller name and street">') + '<div>' + btn('w1sNew', 'Make a link') + '</div></div>' +
        ((s.data || []).length ? (s.data || []).map(x => '<article class="w1-link' + (x.revoked_at ? ' is-off' : '') + '"><h3>' + esc(x.label) + ' ' + (x.revoked_at ? pill('Turned off', 'no') : pill(stageName(x.stage), 'plain')) + ' <small>' + num(x.views) + ' views</small></h3>' +
          (x.revoked_at ? '' : '<div class="px-form"><label class="sc-f">Stage<select data-sst="' + esc(x.token) + '">' + STAGES.map(t => opt(t[0], t[1], t[0] === x.stage)).join('') + '</select></label>' + f('Note for the seller', '<input data-snote="' + esc(x.token) + '" maxlength="400" value="' + esc(x.note || '') + '">') + f('Next step', '<input data-snext="' + esc(x.token) + '" maxlength="300" value="' + esc(x.next_step || '') + '">') +
            '<div><button class="p-btn" type="button" data-ssave="' + esc(x.token) + '">Save</button> <button class="p-btn is-ghost" type="button" data-copy="' + esc(SITE + '/status-update/#t=' + x.token) + '">Copy link</button> <button class="r21-link" type="button" data-soff="' + esc(x.token) + '">Turn off</button></div></div>') + '</article>').join('') : empty('No seller links yet.')));
      h += card('Buyer portal', 'Buyers see your published deals and can change their buy box', signups.length ? '<div class="px-tools"><select id="w1bS" aria-label="Buyer">' + signups.map(x => opt(x.id, (x.name || 'Buyer') + (x.company ? ', ' + x.company : ''))).join('') + '</select>' + btn('w1bNew', 'Make a link') + '</div>' +
        (links.length ? table(['Buyer', 'Views', 'Last seen', ''], links.map(x => { const bb = signups.find(y => y.id === x.signup_id) || {}; return tr([esc(bb.name || 'Buyer #' + x.signup_id) + (x.revoked_at ? ' ' + pill('Off', 'no') : ''), num(x.views), x.last_view_at ? esc(fmtDay(x.last_view_at)) : '–', x.revoked_at ? '' : '<button class="r21-link" type="button" data-copy="' + esc(SITE + '/buyer/#t=' + x.token) + '">Copy link</button> <button class="r21-link" type="button" data-boff="' + esc(x.token) + '">Turn off</button>']); })) : '') : empty('Buyers who fill in the form on /buyers/ show up here.'));
      h += card('JV partner pages', 'One link per partner with every deal you shared with them', '<div class="px-form">' + f('Partner name', '<input id="w1jN" maxlength="80">') + f('Company (optional)', '<input id="w1jC" maxlength="80">') + '<div>' + btn('w1jNew', 'Add the partner') + '</div></div>' +
        (jvs.length ? jvs.map(x => '<article class="w1-link' + (x.revoked_at ? ' is-off' : '') + '"><h3>' + esc(x.name) + (x.company ? ', ' + esc(x.company) : '') + ' <small>' + num(x.views) + ' views</small></h3>' +
          '<p class="p-hint">Deals on this page come from the partner links you make inside each deal in the Deal CRM.</p>' +
          (plinks.length ? '<ul class="w1-items">' + plinks.map(l => '<li><label><input type="checkbox" data-jv="' + x.id + '" data-pl="' + esc(l.token) + '"' + (l.jv_partner_id === x.id ? ' checked' : '') + (x.revoked_at ? ' disabled' : '') + '> ' + esc(l.label || 'Deal link') + '</label></li>').join('') + '</ul>' : empty('No partner links in the Deal CRM yet.')) +
          (x.revoked_at ? pill('Turned off', 'no') : '<p><button class="p-btn is-ghost" type="button" data-copy="' + esc(SITE + '/jv/#t=' + x.token) + '">Copy link</button> <button class="r21-link" type="button" data-joff="' + x.id + '">Turn off</button></p>') + '</article>').join('') : ''));
      h += card('Deal of the week', 'Shows on amrabdelgawad.site/deal-of-the-week/', pages.length ? '<p class="p-hint">' + (dow.ok ? 'Now showing: ' + esc(dow.title || dow.place || dow.slug) + '.' : 'Nothing is showing right now.') + '</p><div class="px-tools"><select id="w1dS" aria-label="Deal page">' + opt('', 'Show nothing') + pages.map(p => opt(p.slug, (p.title || p.place || p.slug) + (p.price ? ' · ' + usd(p.price) : ''), dow.slug === p.slug)).join('') + '</select>' + btn('w1dSave', 'Save') + '</div>' : empty('Publish a deal page from the Deal CRM first.'));
      let vids = []; try { vids = JSON.parse((pv.data && pv.data.value) || '[]'); } catch (e) { vids = []; } if (!Array.isArray(vids)) vids = [];
      h += card('Videos on the Watch page', 'Shows on amrabdelgawad.site/watch/', '<p class="p-hint">One video per line, as Title | YouTube link. Only YouTube links play on the page.</p>' + f('Videos', '<textarea id="w1vT" rows="5" placeholder="How I open a cold call | https://www.youtube.com/watch?v=...">' + esc(vids.map(v => (v.title || '') + ' | ' + (v.url || '')).join('\n')) + '</textarea>') + '<div>' + btn('w1vSave', 'Save the videos') + '</div>');
      body.innerHTML = h;
      body.querySelectorAll('[data-copy]').forEach(x => x.onclick = () => copy(x.dataset.copy));
      const go = async (p, ok) => { const r = await safe(p); if (r.error) { toast(errText(r, 'Couldn’t save that.')); return false; } if (ok) toast(ok); load(); return true; };
      $('w1sNew').onclick = () => { const l = $('w1sL').value.trim(); if (!l) { toast('Type who it’s for.'); return; } go(db().from('w1_seller_links').insert({ label:l }), 'Link made. Copy it below.'); };
      body.querySelectorAll('[data-ssave]').forEach(x => x.onclick = () => { const t = x.dataset.ssave; go(db().from('w1_seller_links').update({ stage:body.querySelector('[data-sst="' + t + '"]').value, note:body.querySelector('[data-snote="' + t + '"]').value.trim() || null, next_step:body.querySelector('[data-snext="' + t + '"]').value.trim() || null, updated_at:new Date().toISOString() }).eq('token', t), 'Saved. The seller sees it now.'); });
      body.querySelectorAll('[data-soff]').forEach(x => x.onclick = () => { if (confirm('Turn this link off? The seller won’t be able to open it.')) go(db().from('w1_seller_links').update({ revoked_at:new Date().toISOString() }).eq('token', x.dataset.soff)); });
      const bn = $('w1bNew'); if (bn) bn.onclick = () => go(db().from('w1_buyer_links').insert({ signup_id:+$('w1bS').value }), 'Link made. Copy it in the list.');
      body.querySelectorAll('[data-boff]').forEach(x => x.onclick = () => { if (confirm('Turn this buyer link off?')) go(db().from('w1_buyer_links').update({ revoked_at:new Date().toISOString() }).eq('token', x.dataset.boff)); });
      $('w1jNew').onclick = () => { const n = $('w1jN').value.trim(); if (!n) { toast('Type the partner’s name.'); return; } go(db().from('w1_jv_partners').insert({ name:n, company:$('w1jC').value.trim() || null }), 'Partner added.'); };
      body.querySelectorAll('[data-joff]').forEach(x => x.onclick = () => { if (confirm('Turn this partner page off?')) go(db().from('w1_jv_partners').update({ revoked_at:new Date().toISOString() }).eq('id', +x.dataset.joff)); });
      body.querySelectorAll('[data-jv]').forEach(c => c.onchange = () => go(db().from('deal_partner_links').update({ jv_partner_id:c.checked ? +c.dataset.jv : null }).eq('token', c.dataset.pl)));
      $('w1vSave').onclick = () => { const out = []; let bad = 0; $('w1vT').value.split('\n').forEach(line => { const t = line.trim(); if (!t) return; const i = t.lastIndexOf('|'); const title = (i > -1 ? t.slice(0, i) : '').trim(), url = (i > -1 ? t.slice(i + 1) : t).trim(); if (!/^https:\/\/(www\.)?(youtube\.com|youtu\.be)\//i.test(url)) { bad++; return; } out.push({ title:title.slice(0, 120) || 'Video', url:url.slice(0, 300) }); }); if (bad) { toast(bad === 1 ? 'One line has no YouTube link.' : bad + ' lines have no YouTube link.'); return; } go(db().from('tracker_settings').upsert({ key:'public_videos', value:JSON.stringify(out.slice(0, 24)) }), 'Videos saved.'); };
      const ds = $('w1dSave'); if (ds) ds.onclick = () => go(db().rpc('w1_deal_of_week_set', { p_slug:$('w1dS').value }), 'Deal of the week saved.');
    }
    load();
  } };

  // ======================================================================
  // #contentqa  Content checks (owner)
  // ======================================================================
  const COURSES = [['acq', 'Acquisitions Playbook'], ['cold', 'Cold Calling'], ['lead', 'Lead Management'], ['own', 'Wholesaling Your Own Deals'], ['dsp', 'Dispositions'], ['mkt', 'Marketing'], ['psy', 'Psychology'], ['hts', 'High-Ticket Sales']];
  V.contentqa = { title:'Content checks', sec:'owner', async open(el){
    const body = PX.page(el, 'Learning', 'Content checks', 'Lesson ratings, the yearly state law checks, the figure checks and each course’s welcome video.');
    async function load(){
      const [r, l, rep, wv] = await Promise.all([safe(db().rpc('w1_lesson_ratings_summary')), safe(db().from('w1_law_checks').select('*').order('next_due', { nullsFirst:true })), safe(db().from('assistant_reports').select('*').in('kind', ['factcheck', 'lawcheck', 'a11y']).order('made_at', { ascending:false }).limit(6)), safe(db().from('tracker_settings').select('value').eq('key', 'welcome_videos').maybeSingle())]);
      const ratings = r.data || [], laws = l.data || [], reps = rep.data || [];
      let wvs = {}; try { wvs = JSON.parse((wv.data && wv.data.value) || '{}') || {}; } catch(e) {}
      const today = cairoToday(), due = laws.filter(x => !x.next_due || x.next_due <= today);
      const cname = k => (COURSES.find(c => c[0] === k) || [k, k])[1];
      let h = '<div class="p-tiles">' + [['Lessons rated', num(ratings.length)], ['Low rated (under 3.5)', num(ratings.filter(x => x.avg < 3.5).length)], ['Law checks due', num(due.length)], ['Law lessons tracked', num(laws.length)]].map(t => '<div class="p-tile"><b>' + esc(t[1]) + '</b><span>' + esc(t[0]) + '</span></div>').join('') + '</div>';
      h += card('Lesson ratings', 'Lowest first', ratings.length ? table(['Course', 'Lesson', 'Stars', 'Ratings', 'Comments'], ratings.slice(0, 40).map(x => tr([esc(cname(x.course)), esc(x.title || x.lesson), esc(x.avg) + ' of 5', num(x.n), (x.comments || []).slice(0, 3).map(c => '<small>' + esc(c.stars + '★ ' + c.comment) + '</small>').join('<br>')]))) : empty('Ratings show here once learners rate lessons.'));
      h += card('State law checks', 'Every law lesson gets checked once a year', laws.length ? table(['Course', 'Lesson', 'State', 'Checked', 'Next check', 'Result'], laws.map(x => tr([esc(cname(x.course)), esc(x.title || x.lesson), esc(x.state || ''), x.checked_on ? esc(fmtDay(x.checked_on, { month:'short', day:'numeric', year:'numeric' })) : '–', x.next_due ? esc(fmtDay(x.next_due, { month:'short', day:'numeric', year:'numeric' })) + (x.next_due <= today ? ' ' + pill('Due', 'no') : '') : pill('Not checked', 'no'), esc(x.result || '') + (x.notes ? '<br><small>' + esc(x.notes) + '</small>' : '') + ((x.sources || []).length ? '<br><small>' + x.sources.filter(s => safeUrl(s.url)).map(s => '<a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.name || 'Source') + '</a>').join(' · ') + '</small>' : '')]))) : empty('No law lessons listed yet.') + '<p class="p-hint">The checks cite current sources. An attorney should confirm before you rely on them.</p>');
      h += card('Figure and accessibility checks', 'Latest reports', reps.length ? reps.map(x => '<article class="w1-huddle"><h3>' + esc(x.title || x.kind) + ' <small>' + esc(fmtDay(x.made_at)) + '</small></h3><ul class="w1-facts">' + (Array.isArray(x.lines) ? x.lines : []).slice(0, 30).map(t => '<li>' + esc(typeof t === 'string' ? t : (t.text || (t.label ? t.label + (t.value != null && t.value !== '' ? ': ' + t.value : '') + (t.note ? ' (' + t.note + ')' : '') : JSON.stringify(t)))) + '</li>').join('') + '</ul></article>').join('') : empty('No reports yet.'));
      h += card('Welcome video when someone finishes a course', 'Shows on their Learning Hub', '<p class="p-hint">Until you add your own video, learners see a short written note from you instead. Paste a Loom, YouTube or Vimeo link.</p><div class="px-form">' + COURSES.map(c => f(c[1], '<input type="url" data-wv="' + c[0] + '" maxlength="400" placeholder="https://" value="' + esc(wvs[c[0]] || '') + '">')).join('') + '<div>' + btn('w1wSave', 'Save the videos') + '</div></div>');
      body.innerHTML = h;
      $('w1wSave').onclick = async () => {
        const out = {}; let bad = false;
        body.querySelectorAll('[data-wv]').forEach(i => { const v = i.value.trim(); if (v && !safeUrl(v)) bad = true; if (v) out[i.dataset.wv] = v; });
        if (bad) { toast('Links have to start with https://'); return; }
        const x = await safe(db().from('tracker_settings').upsert({ key:'welcome_videos', value:JSON.stringify(out) }));
        toast(x.error ? 'Couldn’t save them.' : 'Saved');
      };
    }
    load();
  } };
})();
