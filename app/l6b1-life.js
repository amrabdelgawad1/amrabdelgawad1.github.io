// Lane 6 batch 1 (Dec 22 2026), Me area (Amr only): #life (dashboard), #year (habit year), #vision (vision board),
// #quarters (quarter, month and week steps) and habit templates on #routine.
// Database (owner only): reads me_habits, me_habit_log, me_goals, me_goal_steps, me_gym_sessions, me_study_blocks, me_sleep_log,
// cash_entries. Writes me_habits (templates), me_vision and me_plan.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, $, esc, safe, isOwner, isoDay, fmtDay, card, empty, failed, bar, widths } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const q = p => safe(p);
  const today = () => new Date().toLocaleDateString('en-CA', { timeZone:'Africa/Cairo' });
  const date = iso => new Date(iso + 'T12:00');
  const addDays = (iso, n) => { const d = date(iso); d.setDate(d.getDate() + n); return isoDay(d); };
  const ownerOnly = el => { if (isOwner()) return false; el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return true; };
  const tile = (v, label, href) => '<a class="p-tile" href="' + href + '"><b>' + esc(v) + '</b><span>' + esc(label) + '</span></a>';
  // Due on that day: picked weekdays, or any day for a times-a-week habit
  const dueOn = (h, d) => h.per_week ? true : (h.days || []).includes(date(d).getDay());
  const doneSet = log => new Set((log || []).filter(x => x.done !== false).map(x => x.habit_id + '|' + x.day));

  // ---------- #life ----------
  V.life = { title:'Life dashboard', sec:'owner', async open(el, ok){
    if (ownerOnly(el)) return;
    const body = PX.page(el, 'Me', 'Life dashboard', 'Routine, goals, money and health on one screen.');
    const t = today(), week = addDays(t, -6), month = t.slice(0, 8) + '01';
    const [h, l, g, s, cash, gym, sleep, study] = await Promise.all([
      q(db().from('me_habits').select('id,name,days,per_week,active')),
      q(db().from('me_habit_log').select('habit_id,day,done').gte('day', week).lte('day', t)),
      q(db().from('me_goals').select('id,title,status,due').order('sort')),
      q(db().from('me_goal_steps').select('goal_id,done')),
      q(db().from('cash_entries').select('kind,amount,currency,fx_rate,category').gte('entry_date', month).lte('entry_date', t)),
      q(db().from('me_gym_sessions').select('day,minutes').gte('day', week)),
      q(db().from('me_sleep_log').select('day,slept_at,woke_at').gte('day', week)),
      q(db().from('me_study_blocks').select('done_minutes').gte('day', week).lte('day', t))
    ]);
    if (!ok()) return;
    if (h.error && g.error) { body.innerHTML = failed(h.error); return; }
    const done = doneSet(l.data), habits = (h.data || []).filter(x => x.active !== false);
    const rows = habits.map(x => {
      let n = 0, due = 0;
      for (let i = 0; i < 7; i++) { const d = addDays(week, i); if (!x.per_week && dueOn(x, d)) due++; if (done.has(x.id + '|' + d)) n++; }
      if (x.per_week) due = x.per_week;
      return { name:x.name, n:Math.min(n, due), due };
    });
    const kept = rows.reduce((a, r) => a + r.n, 0), due = rows.reduce((a, r) => a + r.due, 0);
    const goals = (g.data || []).filter(x => x.status === 'active');
    // Money is shown in EGP when every USD line has a rate, otherwise the two currencies side by side
    const sum = k => {
      const list = (cash.data || []).filter(x => x.kind === k);
      const egp = list.filter(x => x.currency === 'EGP').reduce((a, x) => a + Number(x.amount), 0);
      const dollars = list.filter(x => x.currency !== 'EGP').reduce((a, x) => a + Number(x.amount), 0);
      return [egp || !dollars ? Math.round(egp).toLocaleString('en-US') + ' EGP' : '', dollars ? '$' + Math.round(dollars).toLocaleString('en-US') : ''].filter(Boolean).join(' + ');
    };
    const nights = (sleep.data || []).filter(x => x.slept_at && x.woke_at).map(x => (new Date(x.woke_at) - new Date(x.slept_at)) / 36e5).filter(x => x > 0 && x < 24);
    const gymList = gym.data || [];
    body.innerHTML =
      card('Routine', '<span>last 7 days</span>', '<div class="p-tiles">' + tile(due ? Math.round(kept / due * 100) + '%' : '–', 'habits kept', '#routine') + tile(Math.round((study.data || []).reduce((a, x) => a + (x.done_minutes || 0), 0)), 'study minutes', '#study') + '</div>' +
        (rows.length ? rows.map(r => '<div class="p-row l6-bar"><span>' + esc(r.name) + '</span>' + bar(r.n, r.due || 1) + '<b>' + r.n + ' / ' + r.due + '</b></div>').join('') : empty('No habits yet.'))) +
      card('Goals', '<span>active</span>', goals.length ? goals.map(x => { const st = (s.data || []).filter(y => y.goal_id === x.id), n = st.filter(y => y.done).length;
        return '<a class="p-row l6-bar" href="#goals"><span>' + esc(x.title) + '</span>' + bar(n, st.length || 1) + '<b>' + n + ' / ' + st.length + '</b></a>'; }).join('') : empty('No active goals.')) +
      card('Money', '<span>this month</span>', cash.error ? empty('Couldn’t load money.') : '<div class="p-tiles">' + tile(sum('income'), 'money in', '#overview') + tile(sum('expense'), 'money out', '#overview') + '</div>') +
      card('Health', '<span>last 7 days</span>', '<div class="p-tiles">' + tile(gymList.length, 'gym sessions', '#gym') + tile(gymList.reduce((a, x) => a + (x.minutes || 0), 0), 'gym minutes', '#gym') +
        tile(nights.length ? (nights.reduce((a, x) => a + x, 0) / nights.length).toFixed(1) : '–', 'hours of sleep a night', '#routine') + '</div>');
    widths(body);
  } };

  // ---------- #year ----------
  V.year = { title:'Year at a glance', sec:'owner', async open(el, ok){
    if (ownerOnly(el)) return;
    const body = PX.page(el, 'Me', 'Year at a glance', 'Every day of the year, colored by the habits you kept.');
    let year = +today().slice(0, 4), pick = '', habits = [], log = [];
    async function load(){
      const h = await q(db().from('me_habits').select('id,name,days,per_week,active').order('sort'));
      let all = [], r;
      for (let from = 0; from < 20000; from += 1000) {
        r = await q(db().from('me_habit_log').select('habit_id,day,done').gte('day', year + '-01-01').lte('day', year + '-12-31').order('day').order('habit_id').range(from, from + 999));
        all = all.concat(r.data || []);
        if (r.error || (r.data || []).length < 1000) break;
      }
      if (!ok()) return;
      if (h.error || r.error) { body.innerHTML = failed(h.error || r.error); return; }
      habits = h.data || []; log = all; draw();
    }
    function draw(){
      const t = today(), done = doneSet(log), list = habits.filter(x => !pick || x.id === pick);
      const count = d => list.filter(x => done.has(x.id + '|' + d)).length;
      const top = Math.max(1, list.filter(x => x.active !== false).length);
      // Streak: days in a row, counting back from today (today not ticked yet does not break it). Days a habit is not due are skipped.
      let streak = 0, best = 0, run = 0, total = 0, days = 0;
      const all = [];
      for (let d = year + '-01-01'; d <= year + '-12-31' && d <= t; d = addDays(d, 1)) all.push(d);
      all.forEach(d => {
        const n = count(d); total += n; if (n) days++;
        const needed = pick ? dueOn(list[0] || {}, d) : true;
        if (n) { run++; best = Math.max(best, run); } else if (needed && d !== t) run = 0;
      });
      streak = run;
      const months = Array.from({ length:12 }, (_, m) => {
        const first = new Date(year, m, 1, 12), n = new Date(year, m + 1, 0).getDate();
        let cells = '<i class="l6-pad"></i>'.repeat(first.getDay());
        for (let i = 1; i <= n; i++) {
          const d = isoDay(new Date(year, m, i, 12)), c = count(d), level = c ? Math.max(1, Math.min(4, Math.ceil(c / top * 4))) : 0;
          cells += '<i class="l6-d l6-l' + level + (d === t ? ' is-today' : '') + (d > t ? ' is-next' : '') + '" title="' + esc(fmtDay(d, { month:'short', day:'numeric' })) + ': ' + c + '"></i>';
        }
        return '<div class="l6-month"><h3>' + esc(fmtDay(isoDay(first), { month:'long' })) + '</h3><div class="l6-grid">' + cells + '</div></div>';
      }).join('');
      body.innerHTML =
        '<div class="l6-form"><button type="button" class="p-btn is-ghost" data-l6-year="-1" aria-label="Previous year">‹</button><b>' + year + '</b><button type="button" class="p-btn is-ghost" data-l6-year="1" aria-label="Next year">›</button>' +
        '<select aria-label="Habit" data-l6-habit><option value="">All habits</option>' + habits.map(x => '<option value="' + esc(x.id) + '"' + (x.id === pick ? ' selected' : '') + '>' + esc(x.name) + '</option>').join('') + '</select></div>' +
        '<div class="p-tiles">' + tile(streak, 'day streak now', '#routine') + tile(best, 'best streak this year', '#routine') + tile(days, 'days with a tick', '#routine') + tile(total, 'ticks this year', '#routine') + '</div>' +
        (habits.length ? '<section class="p-card"><div class="l6-year">' + months + '</div></section>' : '<p class="p-card p-empty">No habits yet.</p>');
    }
    body.addEventListener('click', e => { const b = e.target.closest('[data-l6-year]'); if (b) { year += +b.dataset.l6Year; load(); } });
    body.addEventListener('change', e => { if (e.target.matches('[data-l6-habit]')) { pick = e.target.value; draw(); } });
    await load();
  } };

  // ---------- #vision ----------
  // A picture is redrawn small in the browser before it is saved, so a row stays light.
  function shrink(file){
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        let side = 900, out = '';
        for (const quality of [0.8, 0.65, 0.5, 0.35]) {
          const k = Math.min(1, side / Math.max(img.width, img.height));
          const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
          const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
          out = c.toDataURL('image/jpeg', quality);
          if (out.length <= 390000) break;
          side = Math.round(side * 0.75);
        }
        URL.revokeObjectURL(url); out.length <= 390000 ? res(out) : rej(new Error('big'));
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('image')); };
      img.src = url;
    });
  }
  V.vision = { title:'Vision board', sec:'owner', async open(el, ok){
    if (ownerOnly(el)) return;
    const body = PX.page(el, 'Me', 'Vision board', 'A picture for each big goal. Only you can see them.');
    let list = [], goals = [], note = '', sure = '';
    async function load(){
      const [v, g] = await Promise.all([q(db().from('me_vision').select('*').order('created_at', { ascending:false }).limit(60)), q(db().from('me_goals').select('id,title,status').order('sort'))]);
      if (!ok()) return;
      if (v.error) { body.innerHTML = failed(v.error); return; }
      list = v.data || []; goals = g.data || []; draw();
    }
    function draw(){
      body.innerHTML = '<p class="note" role="status">' + esc(note) + '</p>' + card('Add a picture', '',
        '<form class="l6-form" data-l6-vision><input name="caption" required maxlength="160" placeholder="What is this goal?" aria-label="Caption">' +
        '<select name="goal" aria-label="Goal"><option value="">No linked goal</option>' + goals.filter(x => x.status === 'active').map(x => '<option value="' + esc(x.id) + '">' + esc(x.title) + '</option>').join('') + '</select>' +
        '<input type="file" name="pic" accept="image/*" aria-label="Picture"><button class="p-btn" type="submit">Add</button></form>') +
        (list.length ? '<div class="l6-board">' + list.map(v => { const g = goals.find(x => x.id === v.goal_id);
          return '<figure class="p-card l6-vis">' + (/^data:image\//.test(v.image || '') ? '<img src="' + esc(v.image) + '" alt="' + esc(v.caption) + '">' : '') +
            '<figcaption><b>' + esc(v.caption) + '</b>' + (g ? '<a href="#goals">' + esc(g.title) + '</a>' : '') + '</figcaption>' +
            '<button type="button" class="p-btn is-ghost" data-l6-del="' + v.id + '">' + (sure === v.id ? 'Tap again to remove' : 'Remove') + '</button></figure>'; }).join('') + '</div>' : '<p class="p-card p-empty">No pictures yet.</p>');
    }
    body.addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target, btn = f.querySelector('button'), file = f.elements.pic.files[0];
      const caption = f.elements.caption.value.trim(); if (!caption) return;
      btn.disabled = true;
      let image = null;
      try { if (file) image = await shrink(file); } catch(err) { btn.disabled = false; note = 'That picture could not be read. Try a JPG or PNG.'; const m = body.querySelector('[role=status]'); if (m) m.textContent = note; return; }
      const r = await q(db().from('me_vision').insert({ caption, goal_id:f.elements.goal.value || null, image }));
      note = r.error ? 'Couldn’t save. Try again.' : 'Saved.';
      await load();
    });
    body.addEventListener('click', async e => {
      const b = e.target.closest('[data-l6-del]'); if (!b) return;
      if (sure !== b.dataset.l6Del) { sure = b.dataset.l6Del; return draw(); }
      b.disabled = true;
      const r = await q(db().from('me_vision').delete().eq('id', sure));
      sure = ''; note = r.error ? 'Couldn’t remove it. Try again.' : ''; await load();
    });
    await load();
  } };

  // ---------- #quarters ----------
  const quarterStart = iso => { const y = iso.slice(0, 4), m = Math.floor((+iso.slice(5, 7) - 1) / 3) * 3 + 1; return y + '-' + String(m).padStart(2, '0') + '-01'; };
  const shiftMonths = (iso, n) => { const d = date(iso); d.setMonth(d.getMonth() + n, 1); return isoDay(d); };
  const monday = iso => addDays(iso, -((date(iso).getDay() + 6) % 7));
  const qName = iso => 'Q' + (Math.floor((+iso.slice(5, 7) - 1) / 3) + 1) + ' ' + iso.slice(0, 4);
  // The Mondays of one month, for its week steps
  const weeksOf = month => { const out = []; let d = monday(month); if (d < month) d = addDays(d, 7); for (; d.slice(0, 7) === month.slice(0, 7); d = addDays(d, 7)) out.push(d); return out; };
  V.quarters = { title:'Quarterly plan', sec:'owner', async open(el, ok){
    if (ownerOnly(el)) return;
    const body = PX.page(el, 'Me', 'Quarterly plan', 'Goals for the quarter that roll down into month and week steps.');
    let start = quarterStart(today()), list = [], note = '', sure = '';
    async function load(){
      const r = await q(db().from('me_plan').select('*').order('starts').order('created_at').limit(1000));
      if (!ok()) return;
      if (r.error) { body.innerHTML = failed(r.error); return; }
      list = r.data || []; draw();
    }
    const kids = id => list.filter(x => x.parent_id === id);
    const progress = x => { const k = kids(x.id); if (!k.length) return [x.done_at ? 1 : 0, 1]; return k.map(progress).reduce((a, p) => [a[0] + p[0], a[1] + p[1]], [0, 0]); };
    const addForm = (parent, level, options, label) => '<form class="l6-form" data-l6-plan="' + level + '" data-parent="' + (parent || '') + '"><input name="title" required maxlength="200" placeholder="' + label + '" aria-label="' + label + '">' +
      (options ? '<select name="starts" aria-label="When">' + options.map(o => '<option value="' + o[0] + '"' + (o[2] ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>' : '') + '<button class="p-btn is-ghost" type="submit">Add</button></form>';
    function item(x){
      const month = x.level === 'month', week = x.level === 'week';
      const when = week ? 'Week of ' : '';
      const k = kids(x.id), p = progress(x);
      return '<div class="l6-plan l6-' + x.level + '"><div class="p-row l6-row"><label class="l6-grow"><input type="checkbox" data-l6-done="' + x.id + '"' + (x.done_at ? ' checked' : '') + '> <span>' + esc(x.title) + '</span>' +
        (x.level !== 'quarter' ? '<br><small>' + (when ? '<span>Week of</span> ' : '') + esc(fmtDay(x.starts, week ? { month:'short', day:'numeric' } : { month:'long' })) + '</small>' : '') + '</label>' +
        (k.length ? '<b>' + p[0] + ' / ' + p[1] + '</b>' : '') + '<button type="button" class="p-btn is-ghost" data-l6-del="' + x.id + '">' + (sure === x.id ? 'Tap again to remove' : 'Remove') + '</button></div>' +
        k.map(item).join('') +
        (x.level === 'quarter' ? addForm(x.id, 'month', [0, 1, 2].map(i => { const m = shiftMonths(start, i); return [m, fmtDay(m, { month:'long' }), m.slice(0, 7) === today().slice(0, 7)]; }), 'Add a month step') : '') +
        (month ? addForm(x.id, 'week', weeksOf(x.starts).map(w => [w, fmtDay(w, { month:'short', day:'numeric' }), w === monday(today())]), 'Add a week step') : '') + '</div>';
    }
    function draw(){
      const top = list.filter(x => x.level === 'quarter' && x.starts === start), wk = list.filter(x => x.level === 'week' && x.starts === monday(today()));
      body.innerHTML = '<p class="note" role="status">' + esc(note) + '</p>' +
        card('This week', '', wk.length ? wk.map(x => '<label class="p-row l6-row"><span class="l6-grow"><input type="checkbox" data-l6-done="' + x.id + '"' + (x.done_at ? ' checked' : '') + '> ' + esc(x.title) + '</span></label>').join('') : empty('No week steps for this week.')) +
        '<div class="l6-form"><button type="button" class="p-btn is-ghost" data-l6-q="-3" aria-label="Previous quarter">‹</button><b>' + esc(qName(start)) + '</b><button type="button" class="p-btn is-ghost" data-l6-q="3" aria-label="Next quarter">›</button></div>' +
        top.map(x => '<section class="p-card">' + item(x) + '</section>').join('') +
        card('New quarterly goal', '', addForm('', 'quarter', null, 'Goal for this quarter'));
    }
    body.addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target, title = f.elements.title.value.trim(); if (!title) return;
      const btn = f.querySelector('button'); btn.disabled = true;
      const r = await q(db().from('me_plan').insert({ level:f.dataset.l6Plan, parent_id:f.dataset.parent || null, title, starts:f.elements.starts ? f.elements.starts.value : start }));
      note = r.error ? 'Couldn’t save. Try again.' : ''; await load();
    });
    body.addEventListener('change', async e => {
      const c = e.target.closest('[data-l6-done]'); if (!c) return;
      const r = await q(db().from('me_plan').update({ done_at:c.checked ? new Date().toISOString() : null }).eq('id', c.dataset.l6Done));
      note = r.error ? 'Couldn’t save. Try again.' : ''; await load();
    });
    body.addEventListener('click', async e => {
      const s = e.target.closest('[data-l6-q]'); if (s) { start = shiftMonths(start, +s.dataset.l6Q); sure = ''; return draw(); }
      const b = e.target.closest('[data-l6-del]'); if (!b) return;
      if (sure !== b.dataset.l6Del) { sure = b.dataset.l6Del; return draw(); }
      b.disabled = true;
      const r = await q(db().from('me_plan').delete().eq('id', sure));
      sure = ''; note = r.error ? 'Couldn’t remove it. Try again.' : ''; await load();
    });
    await load();
  } };

  // ---------- habit templates, on the Routine page ----------
  const HABITS = ['Prayer on time', 'Read 20 pages', 'Walk 20 minutes', 'No phone in bed'];
  let adding = false;
  async function templates(){
    if (adding || !isOwner() || !/^#routine/.test(location.hash)) return;
    const wrap = document.querySelector('#pView:not([hidden]) #pViewBody .px-body');
    if (!wrap || wrap.querySelector('.l6-habits') || wrap.querySelector('.p-loading, .px-loading') || !wrap.children.length) return;
    const box = document.createElement('section'); box.className = 'l6-habits'; box.classList.add('p-card');
    const ar = document.documentElement.lang === 'ar';
    box.innerHTML = '<div class="p-card-head"><h2>Habit templates</h2><span>one tap adds it, every day</span></div><div class="l6-chips">' +
      HABITS.map(h => '<button type="button" class="p-btn is-ghost" data-l6-habit-add="' + esc(h) + '">' + esc(h) + '</button>').join('') + '</div><p class="note" role="status"></p>';
    box.addEventListener('click', async e => {
      const b = e.target.closest('[data-l6-habit-add]'); if (!b) return;
      adding = true; b.disabled = true;
      const say = t => { box.querySelector('[role=status]').textContent = t; };
      // Saved in the language you see it in
      const name = (ar ? b.textContent : b.dataset.l6HabitAdd).trim().slice(0, 80);
      const have = await q(db().from('me_habits').select('id').in('name', Array.from(new Set([name, b.dataset.l6HabitAdd]))).limit(1));
      if (have.data && have.data.length) say('You already have that habit.');
      else {
        const r = await q(db().from('me_habits').insert({ name, days:[0, 1, 2, 3, 4, 5, 6] }));
        if (r.error) { say('Couldn’t save. Try again.'); b.disabled = false; }
        else window.PortalHome.open('routine');
      }
      adding = false;
    });
    wrap.appendChild(box);
  }
  let timer = 0;
  new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(templates, 400); }).observe(document.body, { childList:true, subtree:true });
})();
