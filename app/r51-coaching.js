// Round 51 of the plan (Dec 3 2026): coaching and reviews.
//   T12  #monthly   Monthly review (Amr): one card per rep per month with hours, attendance score, numbers against the month's goal,
//                   average call score and coaching items done; a 6 month trend; an owner comment; "Let the rep see this" (bell only when shared).
//        #myreview  The rep's own shared reviews (read only).
//   T14  #coaching  Coaching queue (Amr): scored calls under the mark (default 35 of 50), oldest first. Coached (note can become a 1:1 note
//                   and a task) or Skip. Portal recordings play here; Deal CRM recordings are encrypted, so those link to the Deal CRM.
//   T19  #teammap   Team map (Amr): clients and their reps, hours this week and shift times. Read only. Reps with no client show at the bottom.
//   I15  #leaderboard  A picker (dials, conversations, offers, appointments, average call score; this week or this month), remembered per device.
// Database: monthly_reviews, coaching_settings, coaching_actions, monthly_review_data(), coaching_queue_list(), coaching_act(),
// portal_leaderboard_scores() (20261203 migrations). Call scores are only read; the Deal CRM build is not touched. Nothing here moves money or changes pay.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner, isoDay, plural, card, empty, failed, pill, f, opt, table, page, say, errText } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const uid = () => (T().user || {}).id;
  const num = v => Number(v) || 0;
  const monthName = ym => { const p = String(ym).slice(0, 7).split('-'); return new Date(+p[0], +p[1] - 1, 1).toLocaleDateString('en-US', { month:'long', year:'numeric' }); };
  const monthShort = ym => { const p = String(ym).slice(0, 7).split('-'); return new Date(+p[0], +p[1] - 1, 1).toLocaleDateString('en-US', { month:'short' }); };
  const mondayIso = () => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return isoDay(d); };
  const addDaysIso = (iso, n) => { const d = new Date(iso + 'T12:00'); d.setDate(d.getDate() + n); return isoDay(d); };
  const cairoDay = t => new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo', year:'numeric', month:'2-digit', day:'2-digit' }).format(new Date(t));
  const cairoWd = t => new Intl.DateTimeFormat('en-US', { timeZone:'Africa/Cairo', weekday:'short' }).format(new Date(t));
  const cairoTime = t => new Intl.DateTimeFormat('en-US', { timeZone:'Africa/Cairo', hour:'numeric', minute:'2-digit', hour12:true }).format(new Date(t));
  const dayLabel = t => new Date(t).toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric' });
  const hm = h => { const s = Math.round(num(h) * 3600); return Math.floor(s / 3600) + 'h ' + String(Math.floor(s % 3600 / 60)).padStart(2, '0') + 'm'; };
  const store = { get(k){ try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }, set(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };

  // ---------- small drawing helpers ----------
  const spark = (vals, label) => {
    const v = vals.map(x => x == null ? null : num(x)), ok = v.filter(x => x != null);
    if (!ok.length) return '<span class="r51-spark-na">–</span>';
    const mx = Math.max(1, ...ok), mn = Math.min(0, ...ok), W = 120, H = 30, step = v.length > 1 ? W / (v.length - 1) : 0;
    const pts = v.map((x, i) => x == null ? null : (Math.round(i * step * 10) / 10) + ',' + (Math.round((H - 3 - (x - mn) / ((mx - mn) || 1) * (H - 6)) * 10) / 10)).filter(Boolean);
    return '<svg class="r51-spark" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(label + ': ' + v.map(x => x == null ? 'none' : x).join(', ')) + '"><polyline fill="none" stroke="currentColor" stroke-width="2" points="' + pts.join(' ') + '"/></svg>';
  };
  const goalCell = (got, goal) => goal ? '<span class="r17-goal"><b>' + got + '</b> / ' + goal + '<span class="px-bar"><i data-w="' + Math.min(100, Math.max(2, Math.round(got / goal * 100))) + '"' + (got >= goal ? ' class="ok"' : '') + '></i></span></span>' : '<b>' + got + '</b>';
  const tile = (v, l) => '<div class="px-tile"><b>' + esc(v) + '</b>' + esc(l) + '</div>';
  const KPIS = [['dials', 'Dials'], ['conversations', 'Conversations'], ['offers', 'Offers'], ['appointments', 'Appointments']];

  // The card body, used for the owner and for the rep's own view (the rep sees a saved copy of the numbers)
  function reviewBody(snap){
    const c = snap.cur || {}, g = c.goal || {}, tr6 = snap.trend || [];
    const tiles = '<div class="px-tiles">' + tile(hm(c.hours), 'hours worked') + tile(c.att_score == null ? '–' : c.att_score + '%', 'attendance score') +
      tile(c.avg_score == null ? '–' : c.avg_score + ' / 50', c.scored ? plural(num(c.scored), 'scored call') : 'scored calls') + tile(String(num(c.coached)), 'coaching items done') + '</div>';
    const kpi = table(['Numbers', 'Month against the goal'], KPIS.map(k => '<tr><td>' + k[1] + '</td><td>' + goalCell(num(c[k[0]]), num(g[k[0]])) + '</td></tr>')) + '<p class="p-hint">The month goal is each weekly target spread over the days in the month.</p>';
    const trend = '<div class="r51-trend"><h4>Last 6 months</h4><div class="r51-trend-grid">' + [['Hours', 'hours'], ['Dials', 'dials'], ['Appointments', 'appointments'], ['Average call score', 'avg_score']].map(t =>
      '<div><span class="p-hint">' + t[0] + '</span>' + spark(tr6.map(m => m[t[1]]), t[0]) + '<small>' + esc(tr6.length ? monthShort(tr6[0].month) + ' to ' + monthShort(tr6[tr6.length - 1].month) : '') + '</small></div>').join('') + '</div></div>';
    return tiles + kpi + trend;
  }

  // ======================================================================
  // T12: Monthly review (Amr)
  // ======================================================================
  V.monthly = { title:'Monthly review', sec:'owner', async open(el, ok){
    const ym = (/^\d{4}-\d{2}$/.test(location.hash.split('/')[1] || '') ? location.hash.split('/')[1] : isoDay(new Date()).slice(0, 7));
    const body = page(el, 'Team', 'Monthly review', 'One card per rep for the month. Add a comment, then choose whether the rep sees it.');
    const r = await safe(db().rpc('monthly_review_data', { p_month:ym + '-01' }));
    if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    const reps = r.data || [];
    body.innerHTML = '<div class="wk-row r51-pick"><label class="sc-f">Month<input type="month" id="mrMonth" value="' + esc(ym) + '" max="' + esc(isoDay(new Date()).slice(0, 7)) + '"></label></div>' +
      (reps.length ? reps.map((x, i) => {
        const rv = x.review || {};
        return '<section class="p-card r51-rep" data-i="' + i + '"><div class="p-card-head"><h2>' + esc(x.name) + '</h2><span>' + esc(monthName(ym)) + (rv.shared ? ' ' + pill('Shared with ' + (x.name || '').split(' ')[0], 'ok') : '') + '</span></div>' + reviewBody(x) +
          '<form class="px-form r51-mrform" novalidate>' + f('Your comment', '<textarea rows="3" maxlength="4000" data-k="comment">' + esc(rv.comment || '') + '</textarea>', 'px-wide') +
          '<div class="wk-row px-wide"><label class="px-check"><input type="checkbox" data-k="shared"' + (rv.shared ? ' checked' : '') + '> Let the rep see this</label><button class="p-btn" type="submit">Save review</button></div><p class="p-empty" role="status" data-msg></p></form></section>';
      }).join('') : card('Monthly review', '', empty('No team members yet.')));
    PX.widths(body);
    const pickM = body.querySelector('#mrMonth');
    if (pickM) pickM.addEventListener('change', () => { if (/^\d{4}-\d{2}$/.test(pickM.value)) location.hash = '#monthly/' + pickM.value; });
    body.querySelectorAll('.r51-rep').forEach(sec => {
      const x = reps[+sec.dataset.i], msg = sec.querySelector('[data-msg]');
      sec.querySelector('form').addEventListener('submit', async e => {
        e.preventDefault();
        const comment = sec.querySelector('[data-k="comment"]').value.trim() || null, shared = sec.querySelector('[data-k="shared"]').checked;
        const prev = x.review || {}, firstShare = shared && !prev.shared_at;
        msg.textContent = 'Saving…';
        const row = { user_id:x.user_id, month:ym + '-01', comment, shared, shared_at:shared ? (prev.shared_at || new Date().toISOString()) : null,
          snapshot:{ name:x.name, cur:x.cur, trend:x.trend }, updated_at:new Date().toISOString() };
        const w = await safe(db().from('monthly_reviews').upsert(row, { onConflict:'user_id,month' }));
        if (w.error) { msg.textContent = errText(w, 'Couldn’t save. Try again.'); return; }
        x.review = Object.assign({}, prev, { comment, shared, shared_at:row.shared_at });
        if (firstShare) await safe(db().rpc('notify', { p_user:x.user_id, p_kind:'monthly_review', p_title:('Your review for ' + monthName(ym) + ' is ready').slice(0, 160), p_body:'Open it to see your hours, numbers and call scores.', p_link:'/app/#myreview' }));
        msg.textContent = shared ? (firstShare ? 'Saved and shared. They got a bell.' : 'Saved. They can see it.') : 'Saved. Only you can see it.';
      });
    });
  } };

  // The rep's own shared reviews
  V.myreview = { title:'My monthly review', sec:'member', async open(el, ok){
    const body = page(el, 'Me', 'My monthly review', 'What your manager shared with you about each month.');
    const r = await safe(db().from('monthly_reviews').select('month,comment,snapshot,shared_at').eq('user_id', uid()).eq('shared', true).order('month', { ascending:false }).limit(24));
    if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    const rows = r.data || [];
    body.innerHTML = rows.length ? rows.map(x => '<section class="p-card"><div class="p-card-head"><h2>' + esc(monthName(x.month)) + '</h2><span>Shared ' + esc(dayLabel(x.shared_at)) + '</span></div>' +
      (x.snapshot ? reviewBody(x.snapshot) : '') + (x.comment ? '<h4>Comment from your manager</h4><p>' + esc(x.comment) + '</p>' : '') + '</section>').join('')
      : card('My monthly review', '', empty('Nothing has been shared with you yet.'));
    PX.widths(body);
  } };

  // ======================================================================
  // T14: Coaching queue (Amr)
  // ======================================================================
  V.coaching = { title:'Coaching queue', sec:'owner', async open(el, ok){
    const body = page(el, 'Team', 'Coaching queue', 'Scored calls under your mark, oldest first.');
    const [q, st] = await Promise.all([safe(db().rpc('coaching_queue_list')), safe(db().from('coaching_settings').select('mark').eq('id', 1).maybeSingle())]);
    if (!ok()) return;
    if (q.error) { body.innerHTML = failed(q.error); return; }
    const mark = st.data && st.data.mark != null ? st.data.mark : 35, items = q.data || [];
    body.innerHTML = '<section class="p-card"><div class="p-card-head"><h2>The mark</h2><span>out of 50</span></div><form class="px-form" id="cqMark" novalidate>' +
      f('Calls scored under', '<input type="number" id="cqMarkN" min="0" max="50" step="1" inputmode="numeric" value="' + mark + '">') +
      '<div class="wk-row"><button class="p-btn" type="submit">Save mark</button></div><p class="p-empty" id="cqMarkMsg" role="status"></p></form></section>' +
      card('To coach', plural(items.length, 'call'), items.length ? items.map((x, i) =>
        '<article class="r51-q" data-i="' + i + '"><div class="r51-q-top"><b>' + esc(x.rep_name) + '</b> ' + pill(num(x.total) + ' of 50', 'no') + ' <small>' + esc(dayLabel(x.call_at)) + '</small></div>' +
        '<p>Weakest step: <b>' + esc(x.weakest || 'Not scored by step') + '</b>' + (x.weakest_score != null ? ' (' + x.weakest_score + ' of 5)' : '') + '</p>' +
        '<div class="wk-row">' + (x.source === 'hub' ? '<button type="button" class="p-btn is-ghost" data-listen>Listen</button>' : '<a class="p-btn is-ghost" href="/crm/">Open in the Deal CRM</a>') +
        '<button type="button" class="p-btn" data-coach>Coached</button><button type="button" class="p-btn is-ghost" data-skip>Skip</button></div>' +
        '<div class="r51-audio" data-audio></div>' +
        '<form class="px-form r51-coachform" hidden novalidate>' + f('Coaching note', '<textarea rows="3" maxlength="2000" data-k="note"></textarea>', 'px-wide') +
        '<label class="px-check px-wide"><input type="checkbox" data-k="oo"> Add it to this week’s one-to-one note</label><label class="px-check px-wide"><input type="checkbox" data-k="task"> Give ' + esc((x.rep_name || 'them').split(' ')[0]) + ' a task with it</label>' +
        '<div class="wk-row px-wide"><button class="p-btn" type="submit">Save as coached</button></div></form><p class="p-empty" role="status" data-msg></p></article>').join('')
        : empty('Nothing to coach. Every scored call is at or above ' + mark + '.'));
    body.querySelector('#cqMark').addEventListener('submit', async e => {
      e.preventDefault();
      const n = Math.max(0, Math.min(50, Math.round(+body.querySelector('#cqMarkN').value)));
      say('cqMarkMsg', 'Saving…');
      const w = await safe(db().from('coaching_settings').upsert({ id:1, mark:n, updated_at:new Date().toISOString() }, { onConflict:'id' }));
      say('cqMarkMsg', w.error ? errText(w, 'Couldn’t save. Try again.') : 'Saved.');
      if (!w.error) setTimeout(() => V.coaching.open(el, ok), 500);
    });
    const finish = async (art, x, status, note, toOO, toTask) => {
      const msg = art.querySelector('[data-msg]'); msg.textContent = 'Saving…';
      let taskId = null;
      if (status === 'coached' && note) {
        const line = 'Coaching on a call scored ' + num(x.total) + ' of 50' + (x.weakest ? ' (weakest: ' + x.weakest + ')' : '') + ': ' + note;
        if (toOO) {
          const wk = mondayIso(), ex = await safe(db().from('one_on_ones').select('work_on').eq('user_id', x.rep_id).eq('week', wk).maybeSingle());
          const w = await safe(db().from('one_on_ones').upsert({ user_id:x.rep_id, week:wk, work_on:((ex.data && ex.data.work_on ? ex.data.work_on + '\n' : '') + line).slice(0, 4000), updated_at:new Date().toISOString() }, { onConflict:'user_id,week' }));
          if (w.error) { msg.textContent = errText(w, 'Couldn’t add it to the one-to-one. Nothing was saved.'); return; }
        }
        if (toTask) {
          const t = await safe(db().from('portal_tasks').insert({ title:('Coaching: ' + note).slice(0, 300), assigned_to:x.rep_id, created_by:uid(), due_on:addDaysIso(isoDay(new Date()), 7) }).select('id').single());
          if (t.error) { msg.textContent = errText(t, 'Couldn’t create the task. Nothing was saved.'); return; }
          taskId = t.data && t.data.id;
        }
      }
      const w = await safe(db().rpc('coaching_act', { p_source:x.source, p_source_id:x.source_id, p_status:status, p_note:note || null, p_task_id:taskId }));
      if (w.error) { msg.textContent = errText(w, 'Couldn’t save. Try again.'); return; }
      art.remove();
    };
    body.querySelectorAll('.r51-q').forEach(art => {
      const x = items[+art.dataset.i], form = art.querySelector('.r51-coachform');
      art.querySelector('[data-skip]').addEventListener('click', () => finish(art, x, 'skipped', null, false, false));
      art.querySelector('[data-coach]').addEventListener('click', () => { form.hidden = !form.hidden; });
      form.addEventListener('submit', e => { e.preventDefault(); const v = k => form.querySelector('[data-k="' + k + '"]'); finish(art, x, 'coached', v('note').value.trim(), v('oo').checked, v('task').checked); });
      const lb = art.querySelector('[data-listen]');
      if (lb) lb.addEventListener('click', async () => {
        const box = art.querySelector('[data-audio]');
        if (box.firstChild) { box.replaceChildren(); return; }
        const s = await safe(db().storage.from('hub-uploads').createSignedUrl(x.path, 3600));
        if (s.error || !s.data) { box.textContent = 'Couldn’t open the recording.'; return; }
        const a = document.createElement('audio'); a.controls = true; a.preload = 'none'; a.src = s.data.signedUrl; box.appendChild(a);
      });
    });
  } };

  // ======================================================================
  // T19: Team map (Amr, read only)
  // ======================================================================
  let mapView = 'cards';
  V.teammap = { title:'Team map', sec:'owner', async open(el, ok){
    const body = page(el, 'Team', 'Team map', 'Who works for which client, with hours this week and shift times.');
    const wk = mondayIso(), wkEnd = addDaysIso(wk, 6);
    const [co, mem, sh, hr] = await Promise.all([
      safe(db().from('companies').select('id,name').order('name')),
      safe(db().from('members').select('user_id,name,company_id,role').eq('active', true).order('name')),
      safe(db().from('schedule_shifts').select('user_id,starts_at,ends_at').gte('starts_at', addDaysIso(wk, -1) + 'T00:00:00Z').lt('starts_at', addDaysIso(wk, 8) + 'T00:00:00Z').order('starts_at')),
      safe(db().from('shifts').select('user_id,work_seconds').gte('shift_date', wk))
    ]);
    if (!ok()) return;
    const err = co.error || mem.error || sh.error || hr.error;
    if (err) { body.innerHTML = failed(err); return; }
    const hours = {}; (hr.data || []).forEach(s => { hours[s.user_id] = (hours[s.user_id] || 0) + num(s.work_seconds) / 3600; });
    const times = {}; (sh.data || []).filter(s => cairoDay(s.starts_at) >= wk && cairoDay(s.starts_at) <= wkEnd).forEach(s => { (times[s.user_id] = times[s.user_id] || []).push(cairoWd(s.starts_at) + ' ' + cairoTime(s.starts_at) + ' to ' + cairoTime(s.ends_at)); });
    const clients = co.data || [], ids = new Set(clients.map(c => c.id)), reps = mem.data || [];
    const by = {}; reps.forEach(r => { if (ids.has(r.company_id)) (by[r.company_id] = by[r.company_id] || []).push(r); });
    const unplaced = reps.filter(r => !ids.has(r.company_id));
    const repLine = r => '<li><b>' + esc(r.name) + '</b> · ' + esc(hm(hours[r.user_id] || 0)) + ' this week' + (times[r.user_id] ? '<br><small>' + times[r.user_id].map(esc).join(' · ') + '</small>' : '<br><small>No shifts planned this week</small>') + '</li>';
    let main;
    if (mapView === 'table') {
      const placed = reps.filter(r => ids.has(r.company_id));
      main = placed.length ? table(['Client'].concat(placed.map(r => r.name)), clients.map(c => '<tr><th scope="row">' + esc(c.name) + '</th>' + placed.map(r => '<td>' + (r.company_id === c.id ? '<b>' + esc(hm(hours[r.user_id] || 0)) + '</b>' : '') + '</td>').join('') + '</tr>')) : empty('No reps are placed with a client yet.');
      main = card('Clients and reps', 'Hours this week where a rep works for the client', main);
    } else {
      main = clients.length ? clients.map(c => card(c.name, plural((by[c.id] || []).length, 'rep'), (by[c.id] || []).length ? '<ul class="r40-list">' + by[c.id].map(repLine).join('') + '</ul>' : empty('No reps placed yet.'))).join('') : card('Clients', '', empty('No clients yet.'));
    }
    body.innerHTML = '<div class="p-seg np-seg" role="group" aria-label="View"><button type="button" class="wk-seg' + (mapView === 'cards' ? ' on' : '') + '" data-v="cards" aria-pressed="' + (mapView === 'cards') + '">Cards</button><button type="button" class="wk-seg' + (mapView === 'table' ? ' on' : '') + '" data-v="table" aria-pressed="' + (mapView === 'table') + '">Table</button></div>' +
      main + card('Not placed with a client', plural(unplaced.length, 'rep'), unplaced.length ? '<ul class="r40-list">' + unplaced.map(repLine).join('') + '</ul>' : empty('Everyone is placed.')) +
      '<p class="p-hint">Placement comes from each person’s “Works for” in People. Times are Cairo time. This page only reads.</p>';
    body.querySelectorAll('[data-v]').forEach(b => b.addEventListener('click', () => { mapView = b.dataset.v; V.teammap.open(el, ok); }));
  } };

  // ======================================================================
  // I15: Leaderboard picker (everyone; a rep's own call score only)
  // ======================================================================
  const LB = [['dials', 'Dials'], ['conversations', 'Conversations'], ['offers', 'Offers'], ['appointments', 'Appointments'], ['avg_score', 'Average call score']];
  const lbw = V.leaderboard;
  if (lbw && !lbw.r51) {
    const prev = lbw.open;
    V.leaderboard = Object.assign({}, lbw, { r51:true, async open(el, ok){
      await prev.call(this, el, ok);
      if (!ok()) return;
      const host = el.querySelector('.px-body') || el.querySelector('.p-wrap') || el;
      let box = host.querySelector('#lbPick');
      if (!box) { box = document.createElement('div'); box.id = 'lbPick'; host.insertBefore(box, host.firstChild); }
      const saved = store.get('r51-lb-pick') || {};
      const pick = { m:LB.some(x => x[0] === saved.m) ? saved.m : 'appointments', p:saved.p === 'month' ? 'month' : 'week' };
      const draw = async () => {
        const today = isoDay(new Date()), from = pick.p === 'month' ? today.slice(0, 8) + '01' : mondayIso();
        box.innerHTML = card('Pick the numbers', '', '<form class="px-form" novalidate>' +
          f('Rank by', '<select id="lbPickM">' + LB.map(x => opt(x[0], x[1], x[0] === pick.m)).join('') + '</select>') +
          f('Period', '<select id="lbPickP">' + opt('week', 'This week', pick.p === 'week') + opt('month', 'This month', pick.p === 'month') + '</select>') + '</form><div id="lbPickOut"><p class="p-loading">Loading…</p></div>');
        const out = box.querySelector('#lbPickOut');
        box.querySelector('#lbPickM').addEventListener('change', e => { pick.m = e.target.value; store.set('r51-lb-pick', pick); draw(); });
        box.querySelector('#lbPickP').addEventListener('change', e => { pick.p = e.target.value; store.set('r51-lb-pick', pick); draw(); });
        const score = pick.m === 'avg_score';
        const [r, s] = await Promise.all([safe(db().rpc('portal_leaderboard', { p_from:from, p_to:today })), score ? safe(db().rpc('portal_leaderboard_scores', { p_from:from, p_to:today })) : Promise.resolve({ data:[] })]);
        if (!box.isConnected) return;
        if (r.error || s.error) { out.innerHTML = failed(r.error || s.error); return; }
        let rows = (r.data || []).map(x => Object.assign({}, x));
        if (score) {
          const sc = s.data || [];
          rows.forEach(x => { const m = sc.find(y => y.name === x.name && !!y.me === !!x.me); x.avg_score = m && m.avg_score != null ? +m.avg_score : null; x.scored = m ? m.scored : 0; });
          rows = rows.filter(x => x.avg_score != null);
        }
        rows.sort((a, b) => num(b[pick.m]) - num(a[pick.m]) || String(a.name).localeCompare(String(b.name)));
        const label = LB.find(x => x[0] === pick.m)[1], medal = i => i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : String(i + 1);
        out.innerHTML = (rows.length ? table(['#', 'Name', label], rows.map((x, i) => '<tr' + (x.me ? ' class="np-me"' : '') + '><td>' + medal(i) + '</td><td>' + esc(x.name) + (x.me ? ' ' + pill('You', 'ok') : '') + '</td><td><b>' + (score ? x.avg_score + ' / 50' : num(x[pick.m])) + '</b></td></tr>')) : empty(score ? 'No scored calls in this period yet.' : 'No numbers yet.')) +
          (score && !isOwner() ? '<p class="p-hint">Call scores are private. You only see your own.</p>' : '');
      };
      draw();
    } });
  }
})();
