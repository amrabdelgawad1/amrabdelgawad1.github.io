// Lane 6 batch 3 (Dec 22 2026), Me area (Amr only): #trackers with one tab per tracker, and a "Coming up for you" card on home.
//   new words, speaking practice, gym program, body measurements, water, steps, checkups, medicine, personal budget,
//   wishlist, important dates, check-ins.
// Database (owner only): me_tracks. The budget reads cash_entries marked Personal. Reminders show only while the portal is open.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { $, esc, safe, isOwner, fmtDay, card, empty, failed, bar, widths } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => PX.T().db;
  const q = p => safe(p);
  const cairo = (opt, d) => new Intl.DateTimeFormat('en-CA', Object.assign({ timeZone:'Africa/Cairo' }, opt)).format(d || new Date());
  const today = () => cairo({ year:'numeric', month:'2-digit', day:'2-digit' });
  const clock = () => cairo({ hour:'2-digit', minute:'2-digit', hourCycle:'h23' });
  const date = iso => new Date(iso + 'T12:00:00Z');
  const addDays = (iso, n) => { const d = date(iso); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const between = (a, b) => Math.round((date(b) - date(a)) / 864e5);
  const day = d => d ? fmtDay(d, { month:'short', day:'numeric', year:'numeric' }) : '';
  const t12 = t => { const [h, m] = String(t).split(':').map(Number); return ((h % 12) || 12) + ':' + String(m || 0).padStart(2, '0') + ' ' + (h < 12 ? 'AM' : 'PM'); };
  const n0 = v => (Number(v) || 0).toLocaleString('en-US', { maximumFractionDigits:2 });
  const okUrl = u => /^https?:\/\/\S+$/i.test(u || '') ? u : '';
  // The next time a yearly date comes round (Feb 29 falls on Mar 1 in other years)
  const nextYearly = iso => { const t = today(); const at = y => new Date(Date.UTC(y, +iso.slice(5, 7) - 1, +iso.slice(8, 10), 12)).toISOString().slice(0, 10); const a = at(+t.slice(0, 4)); return a >= t ? a : at(+t.slice(0, 4) + 1); };
  const addMonths = (iso, n) => { const d = date(iso), want = d.getUTCDate(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n); const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate(); d.setUTCDate(Math.min(want, last)); return d.toISOString().slice(0, 10); };
  const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  const TABS = [['words', 'New words'], ['speaking', 'Speaking'], ['gym', 'Gym program'], ['body', 'Body'], ['water', 'Water'], ['steps', 'Steps'], ['checkups', 'Checkups'], ['medicine', 'Medicine'], ['budget', 'Personal budget'], ['wishlist', 'Wishlist'], ['dates', 'Dates'], ['people', 'Check-ins']];
  const KINDS = { words:['word'], speaking:['speech'], gym:['gymplan', 'gymline'], body:['body'], water:['water', 'setting'], steps:['steps'], checkups:['checkup'], medicine:['med', 'medtake'], budget:['budget'], wishlist:['wish'], dates:['date'], people:['person'] };

  // ---------- small pieces ----------
  const inp = (name, label, attrs, val) => '<input name="' + name + '" aria-label="' + label + '" placeholder="' + label + '" value="' + esc(val == null ? '' : val) + '" ' + (attrs || '') + '>';
  const dated = (name, label, val, attrs, type) => '<label class="l6-when"><span>' + label + '</span><input type="' + (type || 'date') + '" name="' + name + '" value="' + esc(val || '') + '" ' + (attrs || '') + '></label>';
  const sel = (name, label, list, val) => '<select name="' + name + '" aria-label="' + label + '">' + list.map(o => '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(val) ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>';
  const area = (name, label, val) => '<textarea name="' + name + '" rows="3" maxlength="4000" aria-label="' + label + '" placeholder="' + label + '">' + esc(val || '') + '</textarea>';
  const form = (what, inner, btn) => '<form class="l6-form" data-l6-t="' + what + '">' + inner + '<button class="p-btn" type="submit">' + (btn || 'Save') + '</button></form>';
  const num = (name, label, val, extra) => inp(name, label, 'type="number" min="0" step="any" ' + (extra || ''), val);
  const text = s => s ? '<br><span class="l6-pre">' + esc(s) + '</span>' : '';
  const btn = (act, id, label, more) => '<button type="button" class="p-btn is-ghost" data-l6-act="' + act + '" data-id="' + id + '"' + (more || '') + '>' + label + '</button>';

  V.trackers = { title:'Trackers', sec:'owner', async open(el, ok){
    if (!isOwner()) { el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return; }
    const part = location.hash.split('/')[1];
    const tab = KINDS[part] ? part : 'words';
    const body = PX.page(el, 'Me', 'Trackers', 'Small personal logs and reminders. Only you can see them.');
    let list = [], money = [], note = '', sure = '', edit = null, show = '';

    async function load(){
      const r = await q(db().from('me_tracks').select('*').in('kind', KINDS[tab]).order('day', { ascending:false }).order('created_at', { ascending:false }).limit(1000));
      if (tab === 'budget' && !r.error) {
        const c = await q(db().from('cash_entries').select('category,amount,currency,fx_rate').eq('kind', 'expense').eq('personal', true).gte('entry_date', today().slice(0, 8) + '01').lte('entry_date', today()).limit(2000));
        if (c.error) r.error = c.error; else money = c.data || [];
      }
      if (!ok()) return;
      if (r.error) { body.innerHTML = failed(r.error); return; }
      list = r.data || []; draw();
    }
    const of = k => list.filter(x => x.kind === k);
    const find = id => list.find(x => String(x.id) === String(id));
    const del = x => btn('del', x.id, sure === String(x.id) ? 'Tap again to remove' : 'Remove');
    const rows = (items, html) => items.length ? items.map(x => '<div class="p-row l6-row"><span class="l6-grow">' + html(x) + '</span><span class="l6-acts">' + del(x) + '</span></div>').join('') : empty('Nothing here yet.');

    const VIEW = {
      words(){
        const due = of('word').filter(x => !x.due || x.due <= today()), w = due[0];
        return (w ? card('Practice', '<span><b>' + due.length + '</b> <span>to practice</span></span>', '<p class="l6-big"><b>' + esc(w.title) + '</b></p>' + (show === w.id ? '<p>' + esc(w.body || '') + ((w.data || {}).say ? '<br><small>' + esc(w.data.say) + '</small>' : '') + '</p><div class="l6-chips">' + btn('knew', w.id, 'I knew it') + btn('again', w.id, 'Practice again') + '</div>' : btn('show', w.id, 'Show meaning'))) : '') +
          card('Add a word', '<a href="#pron">Record it</a>', form('word', inp('title', 'Word or phrase', 'maxlength="200" required') + inp('body', 'Meaning', 'maxlength="500"') + inp('say', 'How to say it', 'maxlength="200"'))) +
          card('Your words', '', rows(of('word'), x => '<b>' + esc(x.title) + '</b> ' + esc(x.body || '') + (x.due ? '<br><small><span>Next practice</span> ' + esc(day(x.due)) + '</small>' : '')));
      },
      speaking(){
        const l = of('speech'), mins = l.filter(x => x.day >= addDays(today(), -29)).reduce((a, x) => a + Number(x.num || 0), 0);
        return card('Log a practice', '<span><b>' + n0(mins) + '</b> <span>minutes in 30 days</span></span>', form('speech', inp('title', 'What you practiced', 'maxlength="200" required') + num('num', 'Minutes', '') + sel('rating', 'How it went', [['', 'How it went'], [1, '1 Hard'], [2, '2 Shaky'], [3, '3 Okay'], [4, '4 Good'], [5, '5 Strong']], '') + area('body', 'What to improve') + dated('day', 'Day', today(), 'required'))) +
          card('Practice log', '', rows(l, x => '<b>' + esc(x.title) + '</b> <small>' + esc(day(x.day)) + (x.num ? ' · ' + n0(x.num) + ' <span>minutes</span>' : '') + ((x.data || {}).rating ? ' · ' + esc(x.data.rating) + '/5' : '') + '</small>' + text(x.body)));
      },
      gym(){
        const plans = of('gymplan');
        return plans.map(p => {
          const weeks = Number(p.num) || 1, now = Math.min(weeks, Math.max(1, Math.floor(between(p.day, today()) / 7) + 1));
          const wk = show && show.split(':')[0] === p.id ? +show.split(':')[1] : now;
          const lines = of('gymline').filter(x => x.parent_id === p.id).sort((a, b) => (a.data.wd - b.data.wd) || a.created_at.localeCompare(b.created_at));
          return card(p.title, '<span><span>Week</span> <b>' + wk + ' / ' + weeks + '</b></span>',
            '<div class="l6-chips">' + btn('week', p.id, 'Previous week', ' data-w="' + Math.max(1, wk - 1) + '"') + btn('week', p.id, 'Next week', ' data-w="' + Math.min(weeks, wk + 1) + '"') + '</div>' +
            (lines.length ? lines.map(x => '<div class="p-row l6-row"><span class="l6-grow"><small>' + WD[x.data.wd] + '</small><br><b>' + esc(x.title) + '</b> ' + esc(x.data.sets) + ' × ' + esc(x.data.reps) + (Number(x.num) || Number(x.data.step) ? ' · ' + n0(Number(x.num || 0) + Number(x.data.step || 0) * (wk - 1)) + ' <span>kg</span>' : '') + '</span><span class="l6-acts">' + del(x) + '</span></div>').join('') : empty('Add the first exercise.')) +
            form('gymline', '<input type="hidden" name="plan" value="' + p.id + '">' + inp('title', 'Exercise', 'maxlength="200" required') + sel('wd', 'Day of the week', WD.map((d, i) => [i, d]), 6) + num('sets', 'Sets', '', 'required') + num('reps', 'Reps', '', 'required') + num('num', 'Start weight (kg)', '') + num('step', 'Add each week (kg)', ''), 'Add exercise') +
            '<div class="l6-chips"><a class="p-btn is-ghost" href="#gym">Log a session</a>' + del(p) + '</div>');
        }).join('') + card('New program', '', form('gymplan', inp('title', 'Program name', 'maxlength="200" required') + num('num', 'Weeks', 8, 'required max="52"') + dated('day', 'Starts on', today(), 'required'), 'Create'));
      },
      body(){
        const l = of('body'), F = [['num', 'Weight (kg)'], ['waist', 'Waist (cm)'], ['chest', 'Chest (cm)'], ['arm', 'Arm (cm)'], ['hips', 'Hips (cm)']];
        const val = (x, k) => k === 'num' ? x.num : (x.data || {})[k];
        const change = F.map(([k, name]) => { const has = l.filter(x => val(x, k) != null && val(x, k) !== ''); if (has.length < 1) return ''; const a = Number(val(has[0], k)), d = a - Number(val(has[has.length - 1], k)); return '<div class="p-tile"><b>' + n0(a) + '</b><span>' + name + '</span><small>' + (d > 0 ? '+' : '') + n0(d) + '</small></div>'; }).join('');
        return card('Add measurements', '', form('body', F.map(([k, name]) => num(k, name, '')).join('') + dated('day', 'Day', today(), 'required'))) +
          (change ? card('Latest, with change since the first', '', '<div class="p-tiles">' + change + '</div>') : '') +
          card('History', '', rows(l, x => '<b>' + esc(day(x.day)) + '</b><br>' + F.filter(([k]) => val(x, k) != null && val(x, k) !== '').map(([k, name]) => '<span>' + name + '</span> ' + n0(val(x, k))).join(' · ')));
      },
      water(){
        const set = of('setting').find(x => x.title === 'water'), goal = set ? Number(set.num) : 8, now = of('water').find(x => x.day === today()), have = now ? Number(now.num) : 0;
        return card('Water today', '<span><b>' + have + ' / ' + goal + '</b> <span>glasses</span></span>', '<div class="p-row l6-bar"><span></span>' + bar(Math.min(have, goal), goal) + '<b></b></div><div class="l6-chips">' + btn('water', 1, 'Add a glass') + btn('water', -1, 'Take one off') + '</div><p class="note">While the portal is open, your home shows a reminder when you are behind.</p>') +
          card('Daily goal', '', form('watergoal', num('num', 'Glasses a day', goal, 'required max="40"'), 'Set goal')) +
          card('Last days', '', rows(of('water').slice(0, 14), x => '<b>' + esc(day(x.day)) + '</b> ' + n0(x.num) + ' <span>glasses</span>'));
      },
      steps(){
        const l = of('steps'), week = l.filter(x => x.day >= addDays(today(), -6)), avg = week.length ? Math.round(week.reduce((a, x) => a + Number(x.num), 0) / week.length) : 0, max = Math.max(1, ...l.slice(0, 14).map(x => Number(x.num)));
        return card('Log your walk', '<span><b>' + n0(avg) + '</b> <span>steps a day this week</span></span>', form('steps', num('num', 'Steps from your phone', '', 'required') + num('mins', 'Minutes walked', '') + dated('day', 'Day', today(), 'required')) + '<p class="note">Copy the number from the health app on your phone. A web page cannot read it by itself.</p>') +
          card('Last days', '', l.length ? l.slice(0, 14).map(x => '<div class="p-row l6-bar"><span>' + esc(day(x.day)) + ((x.data || {}).mins ? ' <small>' + n0(x.data.mins) + ' <span>minutes</span></small>' : '') + '</span>' + bar(Number(x.num), max) + '<b>' + n0(x.num) + '</b></div>').join('') : empty('Nothing here yet.'));
      },
      checkups(){
        const l = of('checkup'), open = l.filter(x => !x.done_at).sort((a, b) => String(a.due).localeCompare(String(b.due))), past = l.filter(x => x.done_at);
        return card('Add an appointment or checkup', '', form('checkup', inp('title', 'What for', 'maxlength="200" required') + dated('due', 'When', '', 'required') + num('every', 'Repeat every N months (optional)', '') + inp('body', 'Note (optional)', 'maxlength="500"'))) +
          card('Coming up', '', rows(open, x => '<b>' + esc(x.title) + '</b> <small>' + esc(day(x.due)) + '</small> ' + (x.due < today() ? '<span class="p-pill is-no">Late</span> ' : '') + text(x.body) + '<br>' + btn('visited', x.id, 'Done'))) +
          (past.length ? card('Done', '', rows(past, x => esc(x.title) + ' <small>' + esc(day(x.due)) + '</small>')) : '');
      },
      medicine(){
        const meds = of('med'), takes = of('medtake').filter(x => x.day === today());
        return card('Today', '', meds.filter(m => !m.done_at).length ? meds.filter(m => !m.done_at).map(m => '<div class="p-row l6-row"><span class="l6-grow"><b>' + esc(m.title) + '</b>' + text(m.body) + '</span><span class="l6-acts">' + (m.data.times || []).map(t => { const took = takes.find(k => k.parent_id === m.id && k.title === t); return btn('take', m.id, t12(t) + (took ? ' ✓' : ''), ' data-t="' + t + '" aria-pressed="' + !!took + '"'); }).join('') + '</span></div>').join('') : empty('No medicine on your list.')) +
          card('Add a medicine', '', form('med', inp('title', 'Medicine', 'maxlength="200" required') + inp('body', 'Dose or note (optional)', 'maxlength="500"') + dated('t1', 'First time', '09:00', 'required', 'time') + dated('t2', 'Second time (optional)', '', '', 'time') + dated('t3', 'Third time (optional)', '', '', 'time'))) +
          card('Your list', '', rows(meds, x => '<b>' + esc(x.title) + '</b> <small>' + (x.data.times || []).map(t12).join(', ') + '</small> ' + btn('stop', x.id, x.done_at ? 'Start again' : 'Stop')));
      },
      budget(){
        const spent = {}; let noRate = 0;
        money.forEach(e => { const k = String(e.category || '').toLowerCase(); if (e.currency !== 'EGP' && !Number(e.fx_rate)) { noRate++; return; } spent[k] = (spent[k] || 0) + (e.currency === 'EGP' ? Number(e.amount) : Number(e.amount) * Number(e.fx_rate)); });
        const l = of('budget'), named = new Set(l.map(x => x.title.toLowerCase())), other = Object.keys(spent).filter(k => !named.has(k));
        return card('This month, personal spending only', '<a href="#expense">Cash</a>', (l.length ? l.map(x => { const s = spent[x.title.toLowerCase()] || 0; return '<div class="p-row l6-bar"><span>' + esc(x.title) + ' ' + (s > x.num ? '<span class="p-pill is-no">Over</span>' : '') + '<br>' + del(x) + '</span>' + bar(Math.min(s, x.num), x.num || 1) + '<b>' + n0(Math.round(s)) + ' / ' + n0(x.num) + ' EGP</b></div>'; }).join('') : empty('Set a monthly limit for a category.')) +
            other.map(k => '<div class="p-row l6-row"><span class="l6-grow">' + esc(k) + ' <small>no limit set</small></span><b>' + n0(Math.round(spent[k])) + ' EGP</b></div>').join('') + (noRate ? '<p class="note"><b>' + noRate + '</b> <span>dollar entries have no rate and are not counted.</span></p>' : '')) +
          card('Set a limit', '', form('budget', inp('title', 'Category (same name as in Cash)', 'maxlength="40" required') + num('num', 'EGP a month', '', 'required')));
      },
      wishlist(){
        const l = of('wish'), open = l.filter(x => !x.done_at), e = edit || {}, d = e.data || {};
        return card(edit ? 'Edit wish' : 'Add a wish', '', form('wish', inp('title', 'What you want', 'maxlength="200" required', e.title) + num('num', 'Price', e.num, 'required') + num('saved', 'Saved so far', d.saved) + sel('currency', 'Currency', [['EGP', 'EGP'], ['USD', 'USD']], d.currency || 'EGP') + inp('link', 'Link (optional)', 'type="url" maxlength="500"', d.link))) +
          card('Wishlist', '', rows(open, x => { const s = Number(x.data.saved) || 0; return '<b>' + esc(x.title) + '</b> <small>' + n0(s) + ' / ' + n0(x.num) + ' ' + esc(x.data.currency || 'EGP') + '</small>' + (okUrl(x.data.link) ? ' <a href="' + esc(x.data.link) + '" target="_blank" rel="noopener noreferrer">Open</a>' : '') + '<div class="p-row l6-bar"><span></span>' + bar(Math.min(s, x.num), x.num || 1) + '<b></b></div>' + btn('edit', x.id, 'Edit') + btn('bought', x.id, 'Bought'); })) +
          (l.length > open.length ? card('Bought', '', rows(l.filter(x => x.done_at), x => esc(x.title))) : '');
      },
      dates(){
        const l = of('date').map(x => Object.assign({ next:nextYearly(x.due || x.day) }, x)).sort((a, b) => a.next.localeCompare(b.next)), e = edit || {};
        return card(edit ? 'Edit date' : 'Add a date', '', form('date', inp('title', 'Who or what', 'maxlength="200" required', e.title) + dated('due', 'Date', e.due, 'required') + area('body', 'Gift ideas', e.body))) +
          card('Next dates', '', rows(l, x => { const n = between(today(), x.next); return '<b>' + esc(x.title) + '</b> <small>' + esc(fmtDay(x.next, { month:'short', day:'numeric' })) + ' · ' + (n ? '<span>in</span> ' + n + ' <span>days</span>' : '<span>today</span>') + '</small>' + text(x.body) + '<br>' + btn('edit', x.id, 'Edit'); }));
      },
      people(){
        const l = of('person').slice().sort((a, b) => String(a.due).localeCompare(String(b.due)));
        return card('Add a person', '', form('person', inp('title', 'Name', 'maxlength="200" required') + num('num', 'Check in every N days', 14, 'required min="1"') + dated('day', 'Last talked', today(), 'required') + inp('body', 'Note (optional)', 'maxlength="500"'))) +
          card('Who to check on', '<a href="#contacts">Work contacts</a>', rows(l, x => '<b>' + esc(x.title) + '</b> ' + (x.due <= today() ? '<span class="p-pill is-no">Due</span>' : '') + '<br><small><span>Last talked</span> ' + esc(day(x.day)) + ' · <span>next</span> ' + esc(day(x.due)) + '</small>' + text(x.body) + '<br>' + btn('talked', x.id, 'We talked today')));
      }
    };

    function draw(){
      body.innerHTML = '<nav class="l6-tabs" aria-label="Trackers">' + TABS.map(([k, n]) => '<a class="p-btn' + (k === tab ? '' : ' is-ghost') + '" href="#trackers/' + k + '"' + (k === tab ? ' aria-current="page"' : '') + '>' + n + '</a>').join('') + '</nav>' +
        '<p class="note" role="status">' + esc(note) + '</p>' + VIEW[tab]();
      widths(body);
    }
    const done = async r => { note = r.error ? (/duplicate|unique/i.test(r.error.message || '') ? 'That is already there.' : 'Couldn’t save. Try again.') : 'Saved.'; if (!r.error) edit = null; await load(); };
    const add = (kind, row) => db().from('me_tracks').insert(Object.assign({ kind, day:today() }, row));
    const change = (id, row) => db().from('me_tracks').update(row).eq('id', id);
    // Water, steps, the water goal and a budget line are one row each: change it if it is there, else add it
    const once = (have, kind, row) => have ? change(have.id, row) : add(kind, row);

    body.addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target, b = f.querySelector('button[type=submit]'), v = n => (f.elements[n] ? String(f.elements[n].value).trim() : ''), nv = n => v(n) === '' ? null : Math.max(0, Number(v(n)));
      if (b.disabled) return; b.disabled = true;
      const what = f.dataset.l6T, title = v('title');
      const save = async p => done(await q(p));
      if (what === 'word') return save(add('word', { title, body:v('body') || null, data:{ say:v('say'), level:0 } }));
      if (what === 'speech') return save(add('speech', { title, num:nv('num'), body:v('body') || null, day:v('day'), data:{ rating:v('rating') } }));
      if (what === 'gymplan') return save(add('gymplan', { title, num:Math.min(52, Math.max(1, Math.round(nv('num') || 1))), day:v('day') }));
      if (what === 'gymline') return save(add('gymline', { title, parent_id:v('plan'), num:nv('num'), data:{ wd:+v('wd'), sets:nv('sets'), reps:nv('reps'), step:nv('step') || 0 } }));
      if (what === 'body') {
        const data = {}; ['waist', 'chest', 'arm', 'hips'].forEach(k => { if (nv(k) != null) data[k] = nv(k); });
        if (nv('num') == null && !Object.keys(data).length) { b.disabled = false; note = 'Fill at least one measurement.'; return draw(); }
        return save(add('body', { num:nv('num'), day:v('day'), data }));
      }
      if (what === 'watergoal') return save(once(of('setting').find(x => x.title === 'water'), 'setting', { title:'water', num:Math.min(40, nv('num') || 8) }));
      if (what === 'steps') return save(once(of('steps').find(x => x.day === v('day')), 'steps', { day:v('day'), num:Math.round(nv('num') || 0), data:{ mins:nv('mins') } }));
      if (what === 'checkup') return save(add('checkup', { title, due:v('due'), body:v('body') || null, data:{ every:Math.round(nv('every') || 0) } }));
      if (what === 'med') return save(add('med', { title, body:v('body') || null, data:{ times:Array.from(new Set(['t1', 't2', 't3'].map(v).filter(Boolean))).sort() } }));
      if (what === 'budget') return save(once(of('budget').find(x => x.title.toLowerCase() === title.toLowerCase()), 'budget', { title, num:nv('num') }));
      if (what === 'wish') { const row = { title, num:nv('num'), data:{ saved:nv('saved') || 0, currency:v('currency'), link:v('link') } }; return save(edit ? change(edit.id, row) : add('wish', row)); }
      if (what === 'date') { const row = { title, due:v('due'), body:v('body') || null }; return save(edit ? change(edit.id, row) : add('date', row)); }
      if (what === 'person') { const every = Math.max(1, Math.round(nv('num') || 14)); return save(add('person', { title, num:every, day:v('day'), due:addDays(v('day'), every), body:v('body') || null })); }
    });
    body.addEventListener('click', async e => {
      const b = e.target.closest('[data-l6-act]'); if (!b) return;
      const act = b.dataset.l6Act, x = find(b.dataset.id);
      if (act === 'show') { show = b.dataset.id; return draw(); }
      if (act === 'week') { show = b.dataset.id + ':' + b.dataset.w; return draw(); }
      if (act === 'edit') { edit = x; note = ''; draw(); const i = body.querySelector('form [name=title]'); if (i) { i.focus(); i.scrollIntoView({ block:'center' }); } return; }
      if (act === 'del') {
        if (sure !== b.dataset.id) { sure = b.dataset.id; return draw(); }
        b.disabled = true; sure = '';
        const r = await q(db().from('me_tracks').delete().eq('id', b.dataset.id));
        note = r.error ? 'Couldn’t remove it. Try again.' : ''; return load();
      }
      b.disabled = true;
      if (act === 'water') { const now = of('water').find(k => k.day === today()), n = Math.max(0, (now ? Number(now.num) : 0) + +b.dataset.id); return done(await q(once(now, 'water', { num:n }))); }
      if (!x) return;
      if (act === 'knew' || act === 'again') {
        // Each time you know a word it comes back later: 1, 3, 7, 14, then 30 days
        const level = act === 'knew' ? Math.min(5, (Number((x.data || {}).level) || 0) + 1) : 0;
        show = ''; return done(await q(change(x.id, { due:addDays(today(), level ? [1, 3, 7, 14, 30][level - 1] : 1), data:Object.assign({}, x.data, { level }) })));
      }
      if (act === 'visited') {
        const r = await q(change(x.id, { done_at:new Date().toISOString() }));
        if (!r.error && (x.data || {}).every) return done(await q(add('checkup', { title:x.title, body:x.body, data:x.data, due:addMonths(today(), x.data.every) })));
        return done(r);
      }
      if (act === 'take') {
        const t = b.dataset.t, took = of('medtake').find(k => k.parent_id === x.id && k.title === t && k.day === today());
        return done(await q(took ? db().from('me_tracks').delete().eq('id', took.id) : add('medtake', { parent_id:x.id, title:t })));
      }
      if (act === 'stop') return done(await q(change(x.id, { done_at:x.done_at ? null : new Date().toISOString() })));
      if (act === 'bought') return done(await q(change(x.id, { done_at:new Date().toISOString() })));
      if (act === 'talked') return done(await q(change(x.id, { day:today(), due:addDays(today(), Number(x.num) || 14) })));
    });
    await load();
  } };

  // ---------- "Coming up for you" on your home, while the portal is open ----------
  let building = false;
  async function upcoming(){
    if (building || !isOwner() || !/^(#admin|#home)?$/.test(location.hash)) return;
    const main = $('pViewBody'), wrap = main && $('pView') && !$('pView').hidden && main.querySelector('.p-wrap');
    if (!wrap || wrap.dataset.l6due) return;
    building = true; wrap.dataset.l6due = '1';
    const t = today(), now = clock();
    const r = await q(db().from('me_tracks').select('id,kind,day,title,num,due,done_at,data,parent_id').in('kind', ['med', 'medtake', 'checkup', 'date', 'person', 'water', 'setting']).or('kind.neq.medtake,day.eq.' + t).limit(1000));
    building = false;
    if (r.error || !wrap.isConnected || wrap.querySelector('.l6-due')) return;
    const all = r.data || [], out = [], line = (label, side, tab) => out.push('<a class="p-row l6-row" href="#trackers/' + tab + '"><span class="l6-grow">' + label + '</span><span class="l6-side">' + side + '</span></a>');
    all.filter(x => x.kind === 'med' && !x.done_at).forEach(m => (m.data.times || []).filter(h => h <= now && !all.some(k => k.kind === 'medtake' && k.parent_id === m.id && k.day === t && k.title === h)).forEach(h => line(esc(m.title), t12(h), 'medicine')));
    all.filter(x => x.kind === 'checkup' && !x.done_at && x.due && x.due <= addDays(t, 7)).forEach(x => line(esc(x.title), esc(fmtDay(x.due, { month:'short', day:'numeric' })), 'checkups'));
    all.filter(x => x.kind === 'date' && x.due && between(t, nextYearly(x.due)) <= 14).forEach(x => line(esc(x.title), esc(fmtDay(nextYearly(x.due), { month:'short', day:'numeric' })), 'dates'));
    all.filter(x => x.kind === 'person' && x.due && x.due <= t).forEach(x => line('<span>Check in with</span> ' + esc(x.title), '', 'people'));
    // Water: only if you track it. By now you should have had a share of the goal, counted from 8 AM to midnight.
    const set = all.find(x => x.kind === 'setting' && x.title === 'water');
    if (set) {
      const goal = Number(set.num) || 8, have = Number((all.find(x => x.kind === 'water' && x.day === t) || {}).num) || 0, hour = +now.slice(0, 2);
      if (hour >= 8 && have < Math.floor(goal * (hour - 8) / 16)) line('<span>Drink some water</span>', have + ' / ' + goal, 'water');
    }
    if (!out.length) return;
    const box = document.createElement('section'); box.className = 'l6-due'; box.classList.add('p-card');
    box.innerHTML = '<div class="p-card-head"><h2>Coming up for you</h2></div>' + out.slice(0, 12).join('');
    wrap.appendChild(box);
  }
  let timer = 0;
  new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(upcoming, 800); }).observe(document.body, { childList:true, subtree:true });
})();
