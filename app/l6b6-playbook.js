// Lane 6 batch 6 (Dec 22 2026), Me area (Amr only).
//   #playbook  my own SOPs with a run-through, linked knowledge pages (your notes, with [[links]]), lessons learned,
//              feedback from clients and managers, and a compliments folder.
//   #rest      sleep debt, caffeine, sunlight and walk on days off, digital detox days. Plus a day-off card on the home.
// Database (owner only): me_know. Knowledge pages are the notes in me_book; sleep hours come from me_sleep_log.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { esc, safe, isOwner, fmtDay, fmtTime, card, empty, failed } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => PX.T().db;
  const q = p => safe(p);
  const CAI = 'Africa/Cairo';
  const dayIn = d => new Intl.DateTimeFormat('en-CA', { timeZone:CAI, year:'numeric', month:'2-digit', day:'2-digit' }).format(d);
  const today = () => dayIn(new Date());
  const date = iso => new Date(iso + 'T12:00:00Z');
  const day = d => d ? fmtDay(d, { weekday:'short', month:'short', day:'numeric', year:'numeric' }) : '';
  const t12 = t => { if (!t) return ''; const [h, m] = String(t).split(':').map(Number); return ((h % 12) || 12) + ':' + String(m || 0).padStart(2, '0') + ' ' + (h < 12 ? 'AM' : 'PM'); };
  const norm = s => String(s || '').trim().toLowerCase();

  const inp = (name, label, attrs, val) => '<input name="' + name + '" aria-label="' + label + '" placeholder="' + label + '" value="' + esc(val == null ? '' : val) + '" ' + (attrs || '') + '>';
  const timed = (name, label, val, type) => '<label class="l6-when"><span>' + label + '</span><input type="' + (type || 'date') + '" name="' + name + '" value="' + esc(val || '') + '" required></label>';
  const sel = (name, label, list, val) => '<select name="' + name + '" aria-label="' + label + '">' + list.map(o => '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(val) ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>';
  const area = (name, label, val, rows) => '<label class="l6-full l6-area"><span>' + label + '</span><textarea name="' + name + '" rows="' + (rows || 3) + '" maxlength="8000">' + esc(val || '') + '</textarea></label>';
  const form = (what, inner, btnText) => '<form class="l6-form" data-l6-k="' + what + '">' + inner + '<button class="p-btn" type="submit">' + (btnText || 'Save') + '</button></form>';
  const btn = (act, id, label, more) => '<button type="button" class="p-btn is-ghost" data-l6-kact="' + act + '" data-id="' + esc(id) + '"' + (more || '') + '>' + label + '</button>';
  const row = (main, side) => '<div class="p-row l6-row"><span class="l6-grow">' + main + '</span>' + (side ? '<span class="l6-acts">' + side + '</span>' : '') + '</div>';
  const pre = (label, s) => s ? '<br><b>' + label + '</b><br><span class="l6-pre">' + esc(s) + '</span>' : '';
  const tile = (v, label) => '<div class="p-tile"><b>' + esc(v) + '</b><span>' + esc(label) + '</span></div>';

  const DRINKS = [['coffee', 'Coffee', 95], ['espresso', 'Espresso', 65], ['tea', 'Tea', 45], ['cola', 'Cola', 35], ['energy', 'Energy drink', 80]];
  const DOWS = [[5, 'Friday'], [6, 'Saturday'], [0, 'Sunday'], [1, 'Monday'], [2, 'Tuesday'], [3, 'Wednesday'], [4, 'Thursday']];
  const BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  const FEEDBACK = [['praise', 'Praise'], ['fix', 'Something to fix'], ['idea', 'Suggestion']];
  const getOff = list => { const s = list.find(x => x.kind === 'dayoff'); return s && s.data && Array.isArray(s.data.days) ? s.data.days : [5, 6]; };

  function download(name, text){
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type:'text/calendar' })); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  // A weekly reminder on the chosen days at noon, floating time, so it rings at noon wherever the phone is
  function offCalendar(days){
    const d = date(today()); while (!days.includes(d.getUTCDay())) d.setUTCDate(d.getUTCDate() + 1);
    const start = d.toISOString().slice(0, 10).replace(/-/g, ''), stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//amrabdelgawad.site//portal//EN', 'BEGIN:VEVENT', 'UID:dayoff-walk@amrabdelgawad.site', 'DTSTAMP:' + stamp,
      'DTSTART:' + start + 'T120000', 'DURATION:PT30M', 'RRULE:FREQ=WEEKLY;BYDAY=' + days.map(n => BYDAY[n]).join(','), 'SUMMARY:Sunlight and a walk', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Sunlight and a walk', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
  }

  function page(name, title, lead, tabs, views, loaders){
    V[name] = { title, sec:'owner', async open(el, ok){
      if (!isOwner()) { el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return; }
      const part = location.hash.split('/')[1];
      const tab = tabs.some(t => t[0] === part) ? part : tabs[0][0];
      const body = PX.page(el, 'Me', title, lead);
      const S = { list:[], extra:[], edit:null, open:null, sure:'', note:'', find:'' };
      S.of = k => S.list.filter(x => x.kind === k);
      S.del = id => btn('del', id, S.sure === String(id) ? 'Tap again to remove' : 'Remove');
      async function load(){
        const L = loaders[tab];
        const r = L.kinds.length ? await q(db().from('me_know').select('*').in('kind', L.kinds).order('day', { ascending:false }).order('created_at', { ascending:false }).limit(1000)) : { data:[] };
        const x = L.more ? await L.more() : { data:[] };
        if (!ok()) return;
        if (r.error || x.error) { body.innerHTML = failed(r.error || x.error); return; }
        S.list = r.data || []; S.extra = x.data || [];
        draw();
      }
      function draw(){
        body.innerHTML = '<nav class="l6-tabs" aria-label="Sections">' + tabs.map(t => '<a class="p-btn' + (t[0] === tab ? '' : ' is-ghost') + '" href="#' + name + '/' + t[0] + '"' + (t[0] === tab ? ' aria-current="page"' : '') + '>' + t[1] + '</a>').join('') + '</nav>' +
          '<p class="p-hint" role="status">' + esc(S.note) + '</p>' + views[tab](S);
        PX.widths(body);
      }
      async function write(query){ const r = await q(query); S.note = r.error ? (r.error.code === '23505' ? 'That name is already used.' : 'Couldn’t save it. Try again.') : 'Saved.'; if (r.error) { const p = body.querySelector('[role=status]'); if (p) p.textContent = S.note; } return !r.error; }
      const add = v => write(db().from('me_know').insert(Object.assign({ day:today() }, v)));
      const change = (id, v, table) => write(db().from(table || 'me_know').update(v).eq('id', id));
      body.addEventListener('submit', async e => {
        const f = e.target.closest('[data-l6-k]'); if (!f) return;
        e.preventDefault();
        const what = f.dataset.l6K, v = n => (f.elements[n] ? f.elements[n].value.trim() : '');
        const b = f.querySelector('button[type=submit]'); b.disabled = true;
        const put = row => S.edit ? change(S.edit, row) : add(row);
        let done = false;
        if (what === 'sop') done = await put({ kind:'sop', title:v('title'), body:v('body') });
        else if (what === 'page') {
          const row = { title:v('title'), body:v('body') || null };
          if (S.extra.some(x => norm(x.title) === norm(row.title) && String(x.id) !== String(S.edit))) { S.note = 'That name is already used.'; b.disabled = false; body.querySelector('[role=status]').textContent = S.note; return; }
          done = S.edit ? await change(S.edit, row, 'me_book') : await write(db().from('me_book').insert(Object.assign({ kind:'note', day:today(), data:{ tags:'' } }, row)));
          if (done) S.open = row.title;
        }
        else if (what === 'lesson') done = await put({ kind:'lesson', day:v('day'), title:v('title'), body:v('body'), data:{ next:v('next') } });
        else if (what === 'feedback') done = await put({ kind:'feedback', day:v('day'), title:v('title'), body:v('body'), data:{ type:v('type'), action:v('action') } });
        else if (what === 'compliment') done = await add({ kind:'compliment', day:v('day'), title:v('title'), body:v('body') });
        else if (what === 'goal') { const g = S.of('sleepgoal')[0]; done = g ? await change(g.id, { num:+v('num') }) : await add({ kind:'sleepgoal', num:+v('num') }); }
        else if (what === 'cup') done = await add({ kind:'caffeine', title:v('title') || 'Other', num:+v('num'), data:{ at:v('at') } });
        else if (what === 'cutoff') { const g = S.of('cutoff')[0]; done = g ? await change(g.id, { data:{ at:v('at') } }) : await add({ kind:'cutoff', data:{ at:v('at') } }); }
        else if (what === 'days') {
          const days = DOWS.filter(d => f.elements['d' + d[0]].checked).map(d => d[0]), g = S.of('dayoff')[0];
          done = g ? await change(g.id, { data:{ days } }) : await add({ kind:'dayoff', data:{ days } });
        }
        else if (what === 'detox') done = await put({ kind:'detox', day:v('day'), title:v('title'), body:v('body'), data:{ from:v('from'), to:v('to') } });
        if (done) { S.edit = null; await load(); } else b.disabled = false;
      });
      body.addEventListener('input', e => {
        if (!e.target.matches('[data-l6-find]')) return;
        S.find = e.target.value; const w = norm(S.find);
        body.querySelectorAll('[data-find]').forEach(n => { n.hidden = !!w && !n.dataset.find.includes(w); });
      });
      body.addEventListener('click', async e => {
        const b = e.target.closest('[data-l6-kact]'); if (!b) return;
        const act = b.dataset.l6Kact, id = b.dataset.id;
        const item = S.list.find(x => String(x.id) === id);
        if (act === 'del') {
          if (S.sure !== id) { S.sure = id; draw(); return; }
          S.sure = ''; const r = await q(db().from(tab === 'knowledge' ? 'me_book' : 'me_know').delete().eq('id', id)); S.note = r.error ? 'Couldn’t remove it. Try again.' : ''; S.open = null; await load();
        }
        else if (act === 'edit') { S.edit = id; draw(); const f = body.querySelector('form'); if (f) f.scrollIntoView({ block:'start' }); }
        else if (act === 'cancel') { S.edit = null; S.open = null; draw(); }
        else if (act === 'page') { S.open = id; S.edit = null; draw(); body.scrollIntoView({ block:'start' }); }
        else if (act === 'ran') { const runs = [today()].concat((item.data && item.data.runs) || []).slice(0, 60); await change(id, { data:Object.assign({}, item.data, { runs }) }); await load(); }
        else if (act === 'another') { S.pick = (S.pick || 0) + 1; draw(); }
        else if (act === 'drink') { const d = DRINKS.find(x => x[0] === id), now = new Intl.DateTimeFormat('en-GB', { timeZone:CAI, hour:'2-digit', minute:'2-digit', hour12:false }).format(new Date()); b.disabled = true; await add({ kind:'caffeine', title:d[1], num:d[2], data:{ at:now } }); await load(); }
        else if (act === 'ics') download('sunlight-and-walk.ics', offCalendar(getOff(S.list)));
        else if (act === 'tick') { const cur = S.of('offday').find(x => x.day === today()), data = Object.assign({}, cur && cur.data); data[id] = !data[id]; b.disabled = true; if (cur) await change(cur.id, { data }); else await add({ kind:'offday', data }); await load(); }
        else if (act === 'held') { await change(id, { done_at:item.done_at ? null : new Date().toISOString() }); await load(); }
      });
      await load();
    } };
  }

  const search = S => '<input type="search" class="l6-search" data-l6-find aria-label="Search" placeholder="Search" value="' + esc(S.find) + '">';
  const found = (S, x) => ' data-find="' + esc(norm([x.title, x.body, x.data && x.data.next, x.data && x.data.action].filter(Boolean).join(' '))) + '"';

  // ---------- #playbook ----------
  const linked = (body, pages) => esc(body || '').replace(/\[\[([^\[\]\n]{1,200})\]\]/g, (m, name) => {
    const plain = name.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, '\'');
    const to = pages.find(p => norm(p.title) === norm(plain));
    return to ? '<button type="button" class="l6-wl" data-l6-kact="page" data-id="' + esc(to.title) + '">' + name + '</button>' : '<span class="l6-miss">' + name + '</span>';
  });
  page('playbook', 'My playbook', 'Your own routines, linked notes, lessons, feedback and kind words. Only you can see them.',
    [['sops', 'My SOPs'], ['knowledge', 'Knowledge base'], ['lessons', 'Lessons learned'], ['feedback', 'Feedback'], ['compliments', 'Compliments']], {
    sops(S){
      const e = S.of('sop').find(x => String(x.id) === S.edit) || {};
      return S.of('sop').map(x => { const runs = (x.data && x.data.runs) || [], steps = String(x.body).split('\n').map(s => s.trim()).filter(Boolean);
          return '<details class="p-card"><summary><b>' + esc(x.title) + '</b>' + (runs.length ? ' <small><span>last done</span> ' + esc(fmtDay(runs[0], { month:'short', day:'numeric' })) + '</small>' : '') + '</summary>' +
            steps.map(s => '<label class="p-row l6-row"><input type="checkbox"> <span class="l6-grow">' + esc(s) + '</span></label>').join('') +
            '<div class="l6-chips">' + btn('ran', x.id, 'I did all of it') + btn('edit', x.id, 'Edit') + S.del(x.id) + '</div></details>'; }).join('') +
        card(e.id ? 'Edit SOP' : 'New SOP', '', form('sop', inp('title', 'Name of the routine', 'maxlength="200" required', e.title) + area('body', 'Steps, one on each line', e.body, 6)) + (e.id ? btn('cancel', e.id, 'Cancel') : '')) +
        '<p class="p-hint">The ticks are for the run you are doing now. Press “I did all of it” to keep the date.</p>';
    },
    knowledge(S){
      const pages = S.extra, e = pages.find(x => String(x.id) === S.edit), cur = S.open ? pages.find(x => norm(x.title) === norm(S.open)) : null;
      const form_ = v => card(v.id ? 'Edit page' : 'New page', '', form('page', inp('title', 'Title', 'maxlength="200" required', v.title) + area('body', 'Text. Write [[Another title]] to link pages.', v.body, 8)) + (v.id || S.open ? btn('cancel', v.id || '', 'Cancel') : ''));
      if (e) return form_(e);
      if (cur) {
        const back = pages.filter(x => x.id !== cur.id && norm(x.body).includes('[[' + norm(cur.title) + ']]'));
        const missing = Array.from(new Set((String(cur.body || '').match(/\[\[[^\[\]\n]{1,200}\]\]/g) || []).map(m => m.slice(2, -2).trim()))).filter(n => !pages.some(p => norm(p.title) === norm(n)));
        return card(cur.title, btn('cancel', '', 'All pages'), '<p class="l6-pre">' + linked(cur.body, pages) + '</p><div class="l6-chips">' + btn('edit', cur.id, 'Edit') + S.del(cur.id) + '</div>') +
          (back.length ? card('Linked from', '', back.map(p => row('<button type="button" class="l6-wl" data-l6-kact="page" data-id="' + esc(p.title) + '">' + esc(p.title) + '</button>')).join('')) : '') +
          (missing.length ? card('Linked but not written yet', '', missing.map(n => row(esc(n), btn('page', n, 'Write it'))).join('')) : '');
      }
      return (S.open ? form_({ title:S.open }) : '') + search(S) + (pages.length ? card('Pages', '<b>' + pages.length + '</b>', pages.slice().sort((a, b) => a.title.localeCompare(b.title)).map(p => '<div class="p-row l6-row"' + found(S, p) + '><span class="l6-grow"><button type="button" class="l6-wl" data-l6-kact="page" data-id="' + esc(p.title) + '">' + esc(p.title) + '</button></span></div>').join('')) : '') +
        (S.open ? '' : form_({})) + '<p class="p-hint">These are the same notes as in <a href="#mybook/notes">Notes and plans</a>.</p>';
    },
    lessons(S){
      const e = S.of('lesson').find(x => String(x.id) === S.edit) || {};
      return card(e.id ? 'Edit lesson' : 'New lesson', '', form('lesson', timed('day', 'When', e.day || today()) + inp('title', 'The mistake or what happened', 'maxlength="200" required', e.title) + area('body', 'What I learned', e.body) + area('next', 'What I will do next time', (e.data || {}).next, 2)) + (e.id ? btn('cancel', e.id, 'Cancel') : '')) +
        search(S) + (S.of('lesson').length ? S.of('lesson').map(x => '<section class="p-card"' + found(S, x) + '><b>' + esc(x.title) + '</b> <small>' + esc(day(x.day)) + '</small><p>' + pre('What I learned', x.body) + pre('What I will do next time', (x.data || {}).next) + '</p><div class="l6-chips">' + btn('edit', x.id, 'Edit') + S.del(x.id) + '</div></section>').join('') : empty('Nothing here yet.'));
    },
    feedback(S){
      const e = S.of('feedback').find(x => String(x.id) === S.edit) || {}, d = e.data || {};
      return card(e.id ? 'Edit feedback' : 'New feedback', '', form('feedback', timed('day', 'When', e.day || today()) + inp('title', 'From whom', 'maxlength="200" required', e.title) + sel('type', 'Kind', FEEDBACK, d.type || 'praise') + area('body', 'What they said', e.body) + area('action', 'What I will do about it', d.action, 2)) + (e.id ? btn('cancel', e.id, 'Cancel') : '')) +
        search(S) + (S.of('feedback').length ? S.of('feedback').map(x => { const m = x.data || {}, t = FEEDBACK.find(f => f[0] === m.type) || FEEDBACK[0];
          return '<section class="p-card"' + found(S, x) + '><b>' + esc(x.title) + '</b> <span class="p-pill ' + (t[0] === 'praise' ? 'is-ok' : 'is-plain') + '">' + t[1] + '</span> <small>' + esc(day(x.day)) + '</small><p><span class="l6-pre">' + esc(x.body) + '</span>' + pre('What I will do about it', m.action) + '</p><div class="l6-chips">' + btn('edit', x.id, 'Edit') + S.del(x.id) + '</div></section>'; }).join('') : empty('Nothing here yet.'));
    },
    compliments(S){
      // Praise written down as feedback belongs in the folder too
      const all = S.of('compliment').concat(S.of('feedback').filter(x => (x.data || {}).type === 'praise')).sort((a, b) => b.day.localeCompare(a.day));
      const one = all.length ? all[(S.pick || 0) % all.length] : null;
      return (one ? card('For a hard day', '', '<p class="l6-big l6-pre">' + esc(one.body || one.title) + '</p><p class="p-hint">' + esc(one.title) + ' · ' + esc(day(one.day)) + '</p>' + (all.length > 1 ? btn('another', '', 'Show another') : '')) : '') +
        card('Keep a kind word', '', form('compliment', timed('day', 'When', today()) + inp('title', 'From whom', 'maxlength="200" required') + area('body', 'What they said', ''), 'Keep it')) +
        (all.length ? card('All of them', '<b>' + all.length + '</b>', all.map(x => row('<b>' + esc(x.title) + '</b> <small>' + esc(day(x.day)) + '</small><br><span class="l6-pre">' + esc(x.body) + '</span>', x.kind === 'compliment' ? S.del(x.id) : '')).join('')) : empty('Nothing here yet.'));
    }
  }, {
    sops:{ kinds:['sop'] }, lessons:{ kinds:['lesson'] }, feedback:{ kinds:['feedback'] }, compliments:{ kinds:['compliment', 'feedback'] },
    knowledge:{ kinds:[], more:() => q(db().from('me_book').select('id,title,body,day').eq('kind', 'note').order('day', { ascending:false }).limit(1000)) }
  });

  // ---------- #rest ----------
  page('rest', 'Rest and energy', 'Sleep you owe yourself, caffeine, days off and time away from screens. Only you can see them.',
    [['sleep', 'Sleep debt'], ['caffeine', 'Caffeine'], ['dayoff', 'Days off'], ['detox', 'Digital detox']], {
    sleep(S){
      const goal = Number((S.of('sleepgoal')[0] || {}).num) || 7.5;
      const nights = S.extra.filter(x => x.slept_at && x.woke_at).map(x => ({ day:x.day, h:(new Date(x.woke_at) - new Date(x.slept_at)) / 36e5 })).filter(x => x.h > 0 && x.h < 20).slice(0, 14);
      const debt = Math.max(0, nights.reduce((a, x) => a + goal - x.h, 0)), avg = nights.length ? nights.reduce((a, x) => a + x.h, 0) / nights.length : 0;
      return '<div class="p-tiles">' + tile(nights.length ? debt.toFixed(1) : '–', 'hours of sleep owed') + tile(nights.length ? avg.toFixed(1) : '–', 'average a night') + tile(nights.length, 'nights counted') + '</div>' +
        card('Last 14 logged nights', '<a href="#selflog/sleep">Sleep log</a>', nights.length ? nights.map(x => '<div class="p-row l6-bar"><span>' + esc(day(x.day)) + '</span>' + PX.bar(Math.min(x.h, goal), goal) + '<b>' + x.h.toFixed(1) + '</b></div>').join('') : empty('Log a few nights first.')) +
        card('Hours you want a night', '', form('goal', inp('num', 'Hours', 'type="number" min="4" max="12" step="0.25" required', goal))) +
        '<p class="p-hint">Short nights add up and long nights pay some back. Nights you did not log are not counted.</p>';
    },
    caffeine(S){
      const t = today(), cups = S.of('caffeine').filter(x => x.day === t).sort((a, b) => String((a.data || {}).at).localeCompare(String((b.data || {}).at))), total = cups.reduce((a, x) => a + (+x.num || 0), 0);
      const cut = ((S.of('cutoff')[0] || {}).data || {}).at || '21:00';
      // The shift crosses midnight, so hours before 5 AM count as late in the same evening
      const late = v => { const s = String(v || ''); return s < '05:00' ? '2' + s : '1' + s; };
      return '<div class="p-tiles">' + tile(total, 'mg today') + tile(cups.length ? t12((cups[cups.length - 1].data || {}).at) : '–', 'last cup') + tile(t12(cut), 'stop after') + '</div>' +
        (cups.some(x => late((x.data || {}).at) > late(cut)) ? '<p class="note"><b>A cup today was after your stop time.</b></p>' : '') +
        card('Add a cup', '', '<div class="l6-chips">' + DRINKS.map(d => btn('drink', d[0], d[1])).join('') + '</div>' + form('cup', inp('title', 'Something else', 'maxlength="60"') + inp('num', 'mg', 'type="number" min="1" max="1000" required') + timed('at', 'Time', '', 'time'), 'Add') +
          cups.map(x => row('<b>' + esc(x.title) + '</b> <small>' + esc(t12((x.data || {}).at)) + ' · ' + (+x.num) + ' mg</small>', S.del(x.id))).join('')) +
        card('Stop time', '', form('cutoff', timed('at', 'No caffeine after', cut, 'time'))) + '<p class="p-hint">The amounts are rough. Times are Cairo time.</p>';
    },
    dayoff(S){
      const off = getOff(S.list), t = today(), isOff = off.includes(date(t).getUTCDay()), ticks = (S.of('offday').find(x => x.day === t) || {}).data || {};
      return (isOff ? card('Today is a day off', '', '<div class="l6-chips">' + [['sun', 'Got sunlight'], ['walk', 'Took a walk']].map(k => btn('tick', k[0], (ticks[k[0]] ? '✓ ' : '') + k[1], ' aria-pressed="' + !!ticks[k[0]] + '"')).join('') + '</div>') : '') +
        card('My days off', '', form('days', DOWS.map(d => '<label class="l6-check"><input type="checkbox" name="d' + d[0] + '"' + (off.includes(d[0]) ? ' checked' : '') + '> <span>' + d[1] + '</span></label>').join('')) +
          (off.length ? '<div class="l6-chips">' + btn('ics', '', 'Add a reminder to my phone calendar') + '</div><p class="p-hint">Downloads a calendar file that repeats at 12:00 PM on those days. Open it on your phone.</p>' : '')) +
        card('Lately', '', S.of('offday').length ? S.of('offday').slice(0, 14).map(x => row(esc(day(x.day)) + '<br><small>' + [['sun', 'Got sunlight'], ['walk', 'Took a walk']].filter(k => (x.data || {})[k[0]]).map(k => '<span>' + k[1] + '</span>').join(' · ') + '</small>')).join('') : empty('Nothing here yet.'));
    },
    detox(S){
      const e = S.of('detox').find(x => String(x.id) === S.edit) || {}, d = e.data || {};
      return card(e.id ? 'Edit plan' : 'Plan a detox day', '', form('detox', timed('day', 'Day', e.day || today()) + timed('from', 'Phone off from', d.from || '10:00', 'time') + timed('to', 'Until', d.to || '18:00', 'time') + inp('title', 'What I will do instead', 'maxlength="200" required', e.title) + area('body', 'Who to tell first, and what stays on', e.body, 2)) + (e.id ? btn('cancel', e.id, 'Cancel') : '')) +
        (S.of('detox').length ? S.of('detox').map(x => { const m = x.data || {}; return '<section class="p-card"><b>' + esc(day(x.day)) + '</b> <small>' + esc(t12(m.from)) + ' – ' + esc(t12(m.to)) + '</small>' + (x.done_at ? ' <span class="p-pill is-ok">Done</span>' : '') +
          '<p>' + esc(x.title) + (x.body ? '<br><span class="l6-pre">' + esc(x.body) + '</span>' : '') + '</p><div class="l6-chips">' + btn('held', x.id, x.done_at ? 'Not done' : 'I kept it') + btn('edit', x.id, 'Edit') + S.del(x.id) + '</div></section>'; }).join('') : empty('Nothing here yet.'));
    }
  }, {
    sleep:{ kinds:['sleepgoal'], more:() => q(db().from('me_sleep_log').select('day,slept_at,woke_at').order('day', { ascending:false }).limit(30)) },
    caffeine:{ kinds:['caffeine', 'cutoff'] }, dayoff:{ kinds:['dayoff', 'offday'] }, detox:{ kinds:['detox'] }
  });

  // ---------- home card on a day off ----------
  let busy = false;
  async function homeCard(){
    if (busy || !isOwner() || !['', '#admin', '#home'].includes(location.hash)) return;
    const wrap = document.querySelector('#pView:not([hidden]) #pViewBody .p-wrap');
    if (!wrap || wrap.querySelector('.l6-off') || !wrap.children.length || wrap.querySelector('.p-loading, .px-loading')) return;
    busy = true;
    const r = await q(db().from('me_know').select('kind,day,data').in('kind', ['dayoff', 'offday']).order('day', { ascending:false }).limit(20));
    busy = false;
    if (r.error || !wrap.isConnected || wrap.querySelector('.l6-off')) return;
    const list = r.data || [], t = today(), ticks = (list.find(x => x.kind === 'offday' && x.day === t) || {}).data || {};
    const box = document.createElement('section'); box.className = 'l6-off'; box.classList.add('p-card');
    // An empty hidden box still marks that this home has been checked
    if (!getOff(list).includes(date(t).getUTCDay()) || (ticks.sun && ticks.walk)) box.hidden = true;
    else box.innerHTML = '<div class="p-card-head"><h2>Day off: sunlight and a walk</h2><a href="#rest/dayoff">Tick them off</a></div>';
    wrap.appendChild(box);
  }
  let timer = 0;
  new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(homeCard, 600); }).observe(document.body, { childList:true, subtree:true });
})();
