// Lane 6 batch 5 (Dec 22 2026), Me area (Amr only).
//   #career   Upwork earnings and goal chart, interview prep per company, pay and rate history.
//   #rituals  daily intention, evening shutdown, weekly (Saturday) and monthly (1st) planning, life wheel,
//             annual goals with quarterly check-ins, personal numbers. Plus a small card on the owner home.
// Database (owner only): me_growth. Numbers read the tables the other Me pages and Cash already write.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { esc, safe, isOwner, fmtDay, card, empty, failed, bar, widths } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => PX.T().db;
  const q = p => safe(p);
  const CAI = 'Africa/Cairo';
  const dayIn = d => new Intl.DateTimeFormat('en-CA', { timeZone:CAI, year:'numeric', month:'2-digit', day:'2-digit' }).format(d);
  const today = () => dayIn(new Date());
  // The shift runs past midnight, so the "shift day" turns over at 5 AM Cairo
  const shiftDay = () => dayIn(new Date(Date.now() - 5 * 36e5));
  const date = iso => new Date(iso + 'T12:00:00Z');
  const addDays = (iso, n) => { const d = date(iso); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const saturday = iso => addDays(iso, -((date(iso).getUTCDay() + 1) % 7));
  const day = d => d ? fmtDay(d, { month:'short', day:'numeric', year:'numeric' }) : '';
  const monthName = m => fmtDay(m.slice(0, 7) + '-01', { month:'long', year:'numeric' });
  const lastMonths = n => { const out = [], d = date(today().slice(0, 8) + '01'); for (let i = 0; i < n; i++) { out.unshift(d.toISOString().slice(0, 7)); d.setUTCMonth(d.getUTCMonth() - 1); } return out; };
  const n0 = v => (Number(v) || 0).toLocaleString('en-US', { maximumFractionDigits:2 });

  // ---------- small pieces ----------
  const inp = (name, label, attrs, val) => '<input name="' + name + '" aria-label="' + label + '" placeholder="' + label + '" value="' + esc(val == null ? '' : val) + '" ' + (attrs || '') + '>';
  const dated = (name, label, val, attrs) => '<label class="l6-when"><span>' + label + '</span><input type="date" name="' + name + '" value="' + esc(val || '') + '" ' + (attrs || '') + '></label>';
  const sel = (name, label, list, val) => '<select name="' + name + '" aria-label="' + label + '">' + list.map(o => '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(val) ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>';
  const area = (name, label, val, rows) => '<label class="l6-full l6-area"><span>' + label + '</span><textarea name="' + name + '" rows="' + (rows || 3) + '" maxlength="4000">' + esc(val || '') + '</textarea></label>';
  const form = (what, inner, btnText) => '<form class="l6-form" data-l6-g="' + what + '">' + inner + '<button class="p-btn" type="submit">' + (btnText || 'Save') + '</button></form>';
  const btn = (act, id, label) => '<button type="button" class="p-btn is-ghost" data-l6-gact="' + act + '" data-id="' + id + '">' + label + '</button>';
  const tile = (v, label, sub) => '<div class="p-tile"><b>' + esc(v) + '</b><span>' + esc(label) + '</span>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</div>';
  const row = (main, side) => '<div class="p-row l6-row"><span class="l6-grow">' + main + '</span>' + (side ? '<span class="l6-acts">' + side + '</span>' : '') + '</div>';
  const pre = (label, s) => s ? '<br><b>' + label + '</b><br><span class="l6-pre">' + esc(s) + '</span>' : '';
  const tabbar = (page, tabs, tab) => '<nav class="l6-tabs" aria-label="Sections">' + tabs.map(t => '<a class="p-btn' + (t[0] === tab ? '' : ' is-ghost') + '" href="#' + page + '/' + t[0] + '"' + (t[0] === tab ? ' aria-current="page"' : '') + '>' + t[1] + '</a>').join('') + '</nav>';

  const SHUT = ['Report sent or draft saved', 'Work log closed', 'First task for tomorrow written down', 'Follow-ups noted', 'Laptop and headset put away'];
  const AREAS = [['work', 'Work'], ['health', 'Health'], ['money', 'Money'], ['family', 'Family'], ['learning', 'Learning']];
  const WEEK = [['good', 'What went well'], ['bad', 'What did not'], ['top', 'Top three for next week'], ['drop', 'What to move or drop'], ['money', 'Money and calendar check']];
  const MONTH = [['good', 'What last month gave me'], ['theme', 'Theme for this month'], ['top', 'Three goals for this month'], ['money', 'Money check: bills, savings and debts'], ['stop', 'One thing to stop']];
  const QSTATE = [['', 'Not checked'], ['ontrack', 'On track'], ['behind', 'Behind'], ['done', 'Done']];

  // ---------- one page builder for both ----------
  function page(name, title, lead, tabs, views, loaders){
    V[name] = { title, sec:'owner', async open(el, ok){
      if (!isOwner()) { el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return; }
      const part = location.hash.split('/')[1];
      const tab = tabs.some(t => t[0] === part) ? part : tabs[0][0];
      const body = PX.page(el, 'Me', title, lead);
      const S = { list:[], extra:null, edit:null, sure:'', note:'' };
      S.of = k => S.list.filter(x => x.kind === k);
      S.del = id => btn('del', id, S.sure === String(id) ? 'Tap again to remove' : 'Remove');
      async function load(){
        const kinds = loaders[tab].kinds;
        const r = kinds.length ? await q(db().from('me_growth').select('*').in('kind', kinds).order('day', { ascending:false }).order('created_at', { ascending:false }).limit(1000)) : { data:[] };
        if (r.error) { if (ok()) body.innerHTML = failed(r.error); return; }
        S.list = r.data || [];
        S.extra = loaders[tab].more ? await loaders[tab].more() : null;
        if (ok()) draw();
      }
      function draw(){
        body.innerHTML = tabbar(name, tabs, tab) + '<p class="p-hint" role="status">' + esc(S.note) + '</p>' + views[tab](S);
        widths(body);
      }
      const save = async (rowData, id) => {
        const r = await q(id ? db().from('me_growth').update(rowData).eq('id', id) : db().from('me_growth').insert(rowData));
        S.note = r.error ? 'Couldn’t save it. Try again.' : 'Saved.';
        return !r.error;
      };
      body.addEventListener('submit', async e => {
        const f = e.target.closest('[data-l6-g]'); if (!f) return;
        e.preventDefault();
        const what = f.dataset.l6G, v = n => (f.elements[n] ? f.elements[n].value.trim() : '');
        const b = f.querySelector('button[type=submit]'); b.disabled = true;
        const one = (kind, d) => S.of(kind).find(x => x.day === d);
        let done = false;
        if (what === 'earn') done = await save({ kind:'earn', day:v('day'), num:+v('num'), title:v('title') });
        else if (what === 'earngoal') { const d = today().slice(0, 4) + '-01-01', x = one('earngoal', d); done = await save({ kind:'earngoal', day:d, num:+v('num') }, x && x.id); }
        else if (what === 'prep') done = await save({ kind:'prep', day:v('day') || today(), title:v('title'), body:v('about'), data:{ role:v('role'), dated:!!v('day'), questions:v('questions'), ask:v('ask') } }, S.edit);
        else if (what === 'pay') done = await save({ kind:'pay', day:v('day'), title:v('title'), num:+v('num'), data:{ unit:v('unit'), currency:v('currency'), note:v('note') } });
        else if (what === 'intent') { const d = shiftDay(), x = one('intent', d); done = await save({ kind:'intent', day:d, title:v('title') }, x && x.id); }
        else if (what === 'shutitem') done = await save({ kind:'shutitem', day:today(), title:v('title') });
        else if (what === 'week' || what === 'month') {
          const d = what === 'week' ? saturday(today()) : today().slice(0, 8) + '01', x = one(what, d), data = {};
          (what === 'week' ? WEEK : MONTH).forEach(k => { data[k[0]] = v(k[0]); });
          done = await save({ kind:what, day:d, data }, x && x.id);
        }
        else if (what === 'wheel') { const d = today().slice(0, 8) + '01', x = one('wheel', d), data = {}; AREAS.forEach(a => { data[a[0]] = +v(a[0]); }); done = await save({ kind:'wheel', day:d, data, body:v('body') }, x && x.id); }
        else if (what === 'year') done = await save({ kind:'year', day:v('year') + '-01-01', title:v('title'), body:v('body') });
        else if (what === 'check') { const pid = f.dataset.goal, d = f.dataset.day, x = S.of('check').find(c => String(c.parent_id) === pid && c.day === d); done = await save({ kind:'check', parent_id:pid, day:d, body:v('body'), data:{ state:v('state') } }, x && x.id); }
        if (done) { S.edit = null; await load(); } else { b.disabled = false; const p = body.querySelector('[role=status]'); if (p) p.textContent = S.note; }
      });
      body.addEventListener('change', async e => {
        const t = e.target.closest('[data-l6-shut]'); if (!t) return;
        const d = shiftDay(), x = S.of('shutdown').find(r => r.day === d), data = Object.assign({}, x && x.data);
        if (t.checked) data[t.dataset.l6Shut] = true; else delete data[t.dataset.l6Shut];
        t.disabled = true;
        await save({ kind:'shutdown', day:d, data }, x && x.id);
        await load();
      });
      body.addEventListener('click', async e => {
        const b = e.target.closest('[data-l6-gact]'); if (!b) return;
        const act = b.dataset.l6Gact, id = b.dataset.id;
        if (act === 'del') {
          if (S.sure !== id) { S.sure = id; draw(); return; }
          S.sure = ''; const r = await q(db().from('me_growth').delete().eq('id', id)); S.note = r.error ? 'Couldn’t remove it. Try again.' : ''; await load();
        } else if (act === 'edit') { S.edit = id; draw(); const f = body.querySelector('[data-l6-g=prep]'); if (f) f.scrollIntoView({ block:'start' }); }
        else if (act === 'cancel') { S.edit = null; draw(); }
        else if (act === 'usual') { b.disabled = true; for (const title of SHUT) await save({ kind:'shutitem', day:today(), title }); await load(); }
        else if (act === 'yeardone') { const g = S.list.find(x => String(x.id) === id); await save({ done_at:g.done_at ? null : new Date().toISOString() }, id); await load(); }
      });
      await load();
    } };
  }

  // ---------- #career ----------
  const UNITS = [['hour', 'an hour'], ['week', 'a week'], ['month', 'a month'], ['year', 'a year']], CUR = [['USD', 'USD'], ['EGP', 'EGP']];
  page('career', 'Career and pay', 'Upwork earnings, interviews and how your rate has grown. Only you can see them.',
    [['earnings', 'Upwork earnings'], ['interviews', 'Interview prep'], ['pay', 'Pay history']], {
    earnings(S){
      const months = lastMonths(12), got = {}, fromCash = {};
      S.of('earn').forEach(x => { const m = x.day.slice(0, 7); got[m] = (got[m] || 0) + (+x.num || 0); });
      const X = S.extra || { cash:[], rate:0 };
      let noRate = 0;
      X.cash.forEach(e => {
        const rate = Number(e.fx_rate) || X.rate, m = e.entry_date.slice(0, 7);
        if (e.currency === 'EGP' && !rate) { noRate++; return; }
        const usd = e.currency === 'EGP' ? Number(e.amount) / rate : Number(e.amount);
        got[m] = (got[m] || 0) + usd; fromCash[m] = (fromCash[m] || 0) + usd;
      });
      const g = S.of('earngoal').find(x => x.day.slice(0, 4) === today().slice(0, 4)), goal = g ? +g.num : 0;
      const max = Math.max(goal, ...months.map(m => got[m] || 0), 1), total = months.reduce((a, m) => a + (got[m] || 0), 0), cur = got[months[11]] || 0;
      const usd = v => '$' + n0(Math.round(v));
      return '<div class="p-tiles">' + tile(usd(cur), 'this month') + tile(goal ? usd(goal) : '–', 'monthly goal') + tile(usd(total), 'last 12 months') + '</div>' +
        card('Month by month', '', months.map(m => '<div class="p-row l6-bar"><span>' + esc(monthName(m)) + '</span>' + bar(got[m] || 0, max) + '<b>' + usd(got[m] || 0) + (goal && (got[m] || 0) >= goal ? ' ✓' : '') + '</b></div>').join('') +
          '<p class="p-hint">Adds Cash income that mentions Upwork to what you add here, so add only what is not in Cash.</p>' + (noRate ? '<p class="p-hint">Some pound entries have no exchange rate and are not counted.</p>' : '')) +
        card('Monthly goal', '', form('earngoal', inp('num', 'Goal in US dollars', 'type="number" min="0" step="1" required', goal || ''))) +
        card('Add earnings', '', form('earn', dated('day', 'Date', today(), 'required') + inp('num', 'US dollars', 'type="number" min="0" step="0.01" required') + inp('title', 'Client or note', 'maxlength="200"'), 'Add') +
          S.of('earn').map(x => row('<b>' + usd(+x.num) + '</b> ' + esc(x.title) + '<br><small>' + esc(day(x.day)) + '</small>', S.del(x.id))).join(''));
    },
    interviews(S){
      const e = S.of('prep').find(x => String(x.id) === S.edit) || {}, d = e.data || {};
      return card(e.id ? 'Edit notes' : 'New company', '', form('prep', inp('title', 'Company', 'maxlength="200" required', e.title) + inp('role', 'Role', 'maxlength="200"', d.role) + dated('day', 'Interview date', d.dated ? e.day : '') +
          area('about', 'About the company', e.body) + area('questions', 'Likely questions and my answers', d.questions, 5) + area('ask', 'Questions to ask them', d.ask)) + (e.id ? btn('cancel', e.id, 'Cancel') : '')) +
        (S.of('prep').length ? S.of('prep').map(x => { const m = x.data || {}; return card(x.title, m.dated ? '<span>' + esc(day(x.day)) + '</span>' : '',
          '<p>' + esc(m.role || '') + pre('About the company', x.body) + pre('Likely questions and my answers', m.questions) + pre('Questions to ask them', m.ask) + '</p><div class="l6-chips">' + btn('edit', x.id, 'Edit') + S.del(x.id) + '</div>'); }).join('') : empty('Nothing here yet.')) +
        '<p class="p-hint"><a href="#clientdesk/offers">Compare job offers side by side</a></p>';
    },
    pay(S){
      const list = S.of('pay').slice().sort((a, b) => b.day.localeCompare(a.day));
      const uname = u => (UNITS.find(x => x[0] === u) || UNITS[0])[1];
      return card('Add a pay or rate change', '', form('pay', dated('day', 'From', today(), 'required') + inp('title', 'Employer, client or role', 'maxlength="200" required') + inp('num', 'Amount', 'type="number" min="0" step="0.01" required') + sel('currency', 'Currency', CUR, 'USD') + sel('unit', 'Per', UNITS, 'hour') + inp('note', 'Note', 'maxlength="300"'), 'Add')) +
        card('Over the years', '', list.length ? list.map((x, i) => {
          const m = x.data || {}, prev = list.slice(i + 1).find(p => (p.data || {}).unit === m.unit && (p.data || {}).currency === m.currency);
          const change = prev && +prev.num ? Math.round((x.num - prev.num) / prev.num * 100) : null;
          return row('<b>' + n0(x.num) + ' ' + esc(m.currency) + '</b> <span>' + esc(uname(m.unit)) + '</span>' + (change == null ? '' : ' <span class="p-pill ' + (change >= 0 ? 'is-ok' : 'is-no') + '">' + (change > 0 ? '+' : '') + change + '%</span>') + '<br>' + esc(x.title) + '<br><small>' + esc(day(x.day)) + (m.note ? ' · ' + esc(m.note) : '') + '</small>', S.del(x.id));
        }).join('') : empty('Nothing here yet.'));
    }
  }, {
    earnings:{ kinds:['earn', 'earngoal'], async more(){
      const from = lastMonths(12)[0] + '-01';
      const [c, f] = await Promise.all([
        q(db().from('cash_entries').select('entry_date,title,party,category,amount,currency,fx_rate').eq('kind', 'income').gte('entry_date', from).or('title.ilike.%upwork%,party.ilike.%upwork%,category.ilike.%upwork%').limit(1000)),
        q(db().from('fx_rates').select('from_date,rate').order('from_date', { ascending:false }).limit(1))]);
      return { cash:(c.data || []).filter(e => /upwork/i.test([e.title, e.party, e.category].join(' '))), rate:f.data && f.data[0] ? Number(f.data[0].rate) : 0 };
    } },
    interviews:{ kinds:['prep'] }, pay:{ kinds:['pay'] }
  });

  // ---------- #rituals ----------
  function wheelSvg(data){
    const n = AREAS.length, C = 120, R = 90, at = (i, r) => { const a = (i / n) * 2 * Math.PI - Math.PI / 2; return (C + r * Math.cos(a)).toFixed(1) + ' ' + (C + r * Math.sin(a)).toFixed(1); };
    const slices = AREAS.map((a, i) => { const r = R * (Number(data[a[0]]) || 0) / 10; return r ? '<path class="l6-slice" d="M' + C + ' ' + C + 'L' + at(i - .5, r) + 'A' + r + ' ' + r + ' 0 0 1 ' + at(i + .5, r) + 'Z"/>' : ''; }).join('');
    return '<svg class="l6-wheel" viewBox="0 0 240 240" role="img" aria-label="Life areas wheel">' + slices + [R / 2, R].map(r => '<circle cx="' + C + '" cy="' + C + '" r="' + r + '"/>').join('') +
      AREAS.map((a, i) => '<line x1="' + C + '" y1="' + C + '" x2="' + at(i - .5, R).replace(' ', '" y2="') + '"/>').join('') +
      AREAS.map((a, i) => { const p = at(i, R + 16).split(' '); return '<text x="' + p[0] + '" y="' + p[1] + '" text-anchor="middle">' + a[1] + '</text>'; }).join('') + '</svg>';
  }
  function ritual(S, kind, fields, d, title, steps){
    const list = S.of(kind), cur = list.find(x => x.day === d), data = (cur && cur.data) || {};
    return card(title, '<span>' + esc(kind === 'week' ? day(d) : monthName(d)) + '</span>', '<div class="l6-chips">' + steps.map(s => '<a class="p-btn is-ghost" href="' + s[0] + '">' + s[1] + '</a>').join('') + '</div>' +
        form(kind, fields.map(k => area(k[0], k[1], data[k[0]], 2)).join(''))) +
      list.filter(x => x.day !== d).map(x => '<details class="p-card"><summary>' + esc(kind === 'week' ? day(x.day) : monthName(x.day)) + '</summary><p>' + fields.map(k => pre(k[1], (x.data || {})[k[0]])).join('') + '</p>' + S.del(x.id) + '</details>').join('');
  }
  page('rituals', 'Rituals and scores', 'Start and close the shift, plan the week and the month, and score how life is going. Only you can see them.',
    [['today', 'Today'], ['week', 'Week'], ['month', 'Month'], ['wheel', 'Life wheel'], ['goals', 'Annual goals'], ['numbers', 'My numbers']], {
    today(S){
      const d = shiftDay(), intent = S.of('intent').find(x => x.day === d), items = S.of('shutitem').slice().sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)) || String(a.id).localeCompare(String(b.id))),
        done = (S.of('shutdown').find(x => x.day === d) || {}).data || {}, n = items.filter(x => done[x.id]).length;
      return card('Intention for this shift', '<span>' + esc(day(d)) + '</span>', form('intent', inp('title', 'One line: what matters most today', 'maxlength="200" required', intent && intent.title))) +
        card('Evening shutdown', items.length ? '<b>' + n + ' / ' + items.length + '</b>' : '', (items.length ? bar(n, items.length) : '') + items.map(x => row('<label><input type="checkbox" data-l6-shut="' + x.id + '"' + (done[x.id] ? ' checked' : '') + '> <span>' + esc(x.title) + '</span></label>', S.del(x.id))).join('') +
          (items.length ? '' : '<div class="l6-chips">' + btn('usual', 0, 'Add the usual list') + '</div>') + form('shutitem', inp('title', 'Add a step', 'maxlength="200" required'), 'Add')) +
        (S.of('intent').filter(x => x.day !== d).length ? card('Earlier intentions', '', S.of('intent').filter(x => x.day !== d).slice(0, 14).map(x => row(esc(x.title) + '<br><small>' + esc(day(x.day)) + '</small>')).join('')) : '');
    },
    week(S){ return '<p class="p-hint">Saturday planning. Each week starts on Saturday.</p>' + ritual(S, 'week', WEEK, saturday(today()), 'Plan the week', [['#weekreview', 'Weekly review'], ['#dayplan', 'Day planner'], ['#goals', 'Goals']]); },
    month(S){ return '<p class="p-hint">Do this on the 1st of the month.</p>' + ritual(S, 'month', MONTH, today().slice(0, 8) + '01', 'Plan the month', [['#goals', 'Goals'], ['#overview', 'Cash'], ['#rituals/wheel', 'Life wheel']]); },
    wheel(S){
      const d = today().slice(0, 8) + '01', list = S.of('wheel'), cur = list.find(x => x.day === d), shown = cur || list[0], data = (cur && cur.data) || {};
      const avg = o => AREAS.reduce((a, k) => a + (Number(o[k[0]]) || 0), 0) / AREAS.length;
      return (shown ? card('Latest scores', '<span>' + esc(monthName(shown.day)) + '</span>', wheelSvg(shown.data || {})) : '') +
        card('Score this month', '<span>' + esc(monthName(d)) + '</span>', form('wheel', AREAS.map(a => '<label class="l6-when"><span>' + a[1] + '</span>' + sel(a[0], a[1], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => [n, String(n)]), data[a[0]] || 5) + '</label>').join('') + area('body', 'Why, and one thing to improve', cur && cur.body, 2))) +
        card('Month by month', '', list.length ? list.map(x => row('<b>' + esc(monthName(x.day)) + '</b> <span class="p-pill is-plain">' + avg(x.data || {}).toFixed(1) + '</span><br><small>' + AREAS.map(a => '<span>' + a[1] + '</span> ' + (Number((x.data || {})[a[0]]) || '–')).join(' · ') + '</small>' + (x.body ? '<br><span class="l6-pre">' + esc(x.body) + '</span>' : ''), S.del(x.id))).join('') : empty('Nothing here yet.'));
    },
    goals(S){
      const y = today().slice(0, 4), goals = S.of('year').slice().sort((a, b) => b.day.localeCompare(a.day)), checks = S.of('check');
      const nowQ = Math.floor((+today().slice(5, 7) - 1) / 3);
      return card('New annual goal', '', form('year', sel('year', 'Year', [[y, y], [String(+y + 1), String(+y + 1)]], y) + inp('title', 'Goal', 'maxlength="200" required') + inp('body', 'Why it matters', 'maxlength="1000"'), 'Add')) +
        (goals.length ? goals.map(g => { const gy = g.day.slice(0, 4);
          return card(g.title, '<span>' + gy + '</span>', (g.done_at ? '<p><span class="p-pill is-ok">Reached</span></p>' : '') + (g.body ? '<p>' + esc(g.body) + '</p>' : '') +
            [0, 1, 2, 3].map(i => { const qd = gy + '-' + String(i * 3 + 1).padStart(2, '0') + '-01', c = checks.find(x => String(x.parent_id) === String(g.id) && x.day === qd), state = ((c && c.data) || {}).state || '';
              return '<details' + (gy === y && i === nowQ ? ' open' : '') + '><summary><b>Q' + (i + 1) + '</b> <span>' + esc((QSTATE.find(s => s[0] === state) || QSTATE[0])[1]) + '</span></summary>' +
                '<form class="l6-form" data-l6-g="check" data-goal="' + g.id + '" data-day="' + qd + '">' + sel('state', 'How it is going', QSTATE, state) + inp('body', 'Check-in note', 'maxlength="1000"', c && c.body) + '<button class="p-btn" type="submit">Save</button></form></details>'; }).join('') +
            '<div class="l6-chips">' + btn('yeardone', g.id, g.done_at ? 'Not reached yet' : 'Mark as reached') + S.del(g.id) + '</div>'); }).join('') : empty('Nothing here yet.'));
    },
    numbers(S){
      const X = S.extra;
      return card('This month', '<span>' + esc(monthName(today())) + '</span>', '<div class="p-tiles">' + tile(X.dials == null ? '–' : n0(X.dials), 'dials') + tile(X.study == null ? '–' : (X.study / 60).toFixed(1), 'study hours') +
        tile(X.gym == null ? '–' : X.gym, 'gym days') + tile(X.saving == null ? '–' : X.saving + '%', 'saving rate') + '</div>' +
        '<p class="p-hint">Saving rate is money in minus money out, as a share of money in, from Cash. Savings entries are not counted as money out.</p>');
    }
  }, {
    today:{ kinds:['intent', 'shutitem', 'shutdown'] }, week:{ kinds:['week'] }, month:{ kinds:['month'] }, wheel:{ kinds:['wheel'] }, goals:{ kinds:['year', 'check'] },
    numbers:{ kinds:[], async more(){
      const from = today().slice(0, 8) + '01', at = from + 'T00:00:00Z', uid = (PX.T().user || {}).id;
      const [dl, calls, study, gym, cash, fx] = await Promise.all([
        q(db().from('me_dial_log').select('day,dials').gte('day', from).limit(100)),
        q(db().from('portal_call_log').select('at').eq('user_id', uid).gte('at', at).limit(1000)),
        q(db().from('me_study_blocks').select('day,minutes,done,done_minutes').gte('day', from).lte('day', today()).limit(1000)),
        q(db().from('me_gym_sessions').select('day').gte('day', from).limit(200)),
        q(db().from('cash_entries').select('kind,category,amount,currency,fx_rate,entry_date').gte('entry_date', from).lte('entry_date', today()).limit(1000)),
        q(db().from('fx_rates').select('from_date,rate').order('from_date', { ascending:false }).limit(1))]);
      // Dials come from two places, so each day takes the larger of the two
      const per = {}, logged = {};
      (calls.data || []).forEach(c => { const d = dayIn(new Date(c.at)); logged[d] = (logged[d] || 0) + 1; });
      (dl.data || []).forEach(r => { per[r.day] = +r.dials || 0; });
      Object.keys(logged).forEach(d => { per[d] = Math.max(per[d] || 0, logged[d]); });
      const rate = fx.data && fx.data[0] ? Number(fx.data[0].rate) : 0;
      let came = 0, out = 0;
      (cash.data || []).forEach(e => { const v = e.currency === 'EGP' ? Number(e.amount) : Number(e.amount) * (Number(e.fx_rate) || rate);
        if (e.kind === 'income') came += v; else if (String(e.category || '').trim().toLowerCase() !== 'savings') out += v; });
      return { dials:dl.error && calls.error ? null : Object.values(per).reduce((a, x) => a + x, 0),
        study:study.error ? null : (study.data || []).reduce((a, x) => a + (+x.done_minutes || (x.done ? +x.minutes || 0 : 0)), 0),
        gym:gym.error ? null : new Set((gym.data || []).map(x => x.day)).size,
        saving:cash.error || came <= 0 ? null : Math.round((came - out) / came * 100) };
    } }
  });

  // ---------- card on the owner home: intention, and the planning days ----------
  let busy = false;
  async function homeCard(){
    if (busy || !isOwner() || !['', '#admin', '#home'].includes(location.hash)) return;
    const wrap = document.querySelector('#pView:not([hidden]) #pViewBody .p-wrap');
    if (!wrap || wrap.querySelector('.l6-intent') || !wrap.children.length || wrap.querySelector('.p-loading, .px-loading')) return;
    busy = true;
    const d = shiftDay(), t = today();
    const r = await q(db().from('me_growth').select('id,kind,day,title').in('kind', ['intent', 'week', 'month']).gte('day', addDays(t, -40)).limit(100));
    busy = false;
    if (r.error || !wrap.isConnected || wrap.querySelector('.l6-intent')) return;
    const has = (k, on) => (r.data || []).find(x => x.kind === k && x.day === on);
    const intent = has('intent', d), week = date(t).getUTCDay() === 6 && !has('week', t), month = t.slice(8) === '01' && !has('month', t);
    const box = document.createElement('section'); box.className = 'l6-intent'; box.classList.add('p-card');
    box.innerHTML = '<div class="p-card-head"><h2>Intention for this shift</h2><a href="#rituals/today">Shutdown list</a></div>' +
      (intent ? '<p class="l6-big">' + esc(intent.title) + '</p>' : '<form class="l6-form">' + inp('title', 'One line: what matters most today', 'maxlength="200" required') + '<button class="p-btn" type="submit">Save</button></form>') +
      (week || month ? '<div class="l6-chips">' + (week ? '<a class="p-btn is-ghost" href="#rituals/week">Saturday: plan the week</a>' : '') + (month ? '<a class="p-btn is-ghost" href="#rituals/month">The 1st: plan the month</a>' : '') + '</div>' : '') + '<p class="p-hint" role="status"></p>';
    const f = box.querySelector('form');
    if (f) f.addEventListener('submit', async e => {
      e.preventDefault();
      const title = f.elements.title.value.trim(); if (!title) return;
      const x = await q(db().from('me_growth').insert({ kind:'intent', day:d, title }));
      if (x.error) { box.querySelector('[role=status]').textContent = 'Couldn’t save it. Try again.'; return; }
      const p = document.createElement('p'); p.className = 'l6-big'; p.textContent = title; f.replaceWith(p);
    });
    wrap.appendChild(box);
  }
  let timer = 0;
  new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(homeCard, 600); }).observe(document.body, { childList:true, subtree:true });
})();
