// Lane 8, batch 5: Life desk (#lifedesk) and Review deck (#recall), Amr only. Idea bank 127, 128, 129, 134, 138, 140, 145,
// 146, 147, 150.
//   #lifedesk  meals    a simple meal log              prayer   Alexandria prayer times and a calendar file with alarms
//              wind     wind-down reminders before the shift ends, as a calendar file
//              watch    films and shows                trips    dates, budget and a checklist
//              weekend  a plan for Friday and Saturday
//   #recall    review   spaced review of anything you save          exam     a timed run through one topic
//              podcast  notes from a transcript you paste           law      one state a day, from the portal's state sheets
// Reminders are calendar files (.ics) you open on your phone, so they ring with the portal closed. Saved work is in
// life_items (owner only). State facts come only from contract_states. Uses the l8k styles (l8b3.css).
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner, num, fmtDay, fmtTime, card, empty, failed, pill, f, opt, table, tr, zonedToUtc } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const CAIRO = 'Africa/Cairo';
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone:CAIRO }).format(new Date());
  const addDays = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const weekday = iso => new Date(iso + 'T12:00:00Z').getUTCDay();
  const day = d => d ? fmtDay(d, { weekday:'short', month:'short', day:'numeric' }) : '';
  const linesOf = s => String(s || '').split('\n').map(x => x.trim()).filter(Boolean);

  const S = { life:'meals', recall:'review', rows:[], edit:null, show:false, exam:null, topic:'', filter:'', state:'', states:null };
  const of = kind => S.rows.filter(x => x.kind === kind);
  const cur = kind => (S.edit && S.edit.kind === kind ? S.edit.data : {});
  const inp = (name, v, extra) => '<input name="' + name + '" ' + (extra || 'type="text" maxlength="200"') + ' value="' + esc(v == null ? '' : v) + '">';
  const area = (name, v, rows, extra) => '<textarea name="' + name + '" rows="' + rows + '" maxlength="' + (name === 'raw' ? 200000 : 8000) + '" ' + (extra || '') + '>' + esc(v || '') + '</textarea>';
  const sel = (name, list, v) => '<select name="' + name + '">' + list.map(([k, l]) => opt(k, l, k === v)).join('') + '</select>';
  const acts = html => '<div class="l8k-acts px-wide">' + html + '</div>';
  const saveBtn = '<button type="submit" class="p-btn">Save</button>';
  const btn = (attr, label, ghost) => '<button type="button" class="p-btn' + (ghost ? ' is-ghost' : '') + '" ' + attr + '>' + esc(label) + '</button>';
  const rowActs = (x, open) => '<div class="l8k-acts">' + (open ? btn('data-lopen="' + x.id + '"', 'Open', true) : '') + '<button type="button" class="p-btn is-danger" data-ldel="' + x.id + '">Remove</button></div>';
  const item = (x, title, small, open) => '<div class="l8k-row"><div dir="auto"><b>' + esc(title) + '</b>' + (small ? '<small>' + esc(small) + '</small>' : '') + '</div>' + rowActs(x, open) + '</div>';
  const values = form => { const d = {}; new FormData(form).forEach((v, k) => { d[k] = String(v).trim(); }); return d; };
  const form = (kind, html) => '<form class="px-form" data-lform="' + kind + '">' + html + '</form>';
  function download(name, text, type){
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  // ---------- calendar files: every event is written in UTC, so summer time is already worked out
  const stamp = d => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  function ics(events){
    const out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//amrabdelgawad.site//portal//EN'];
    events.forEach(e => out.push('BEGIN:VEVENT', 'UID:' + stamp(e.at) + '-' + e.title.replace(/\W+/g, '') + '@amrabdelgawad.site', 'DTSTAMP:' + stamp(new Date()), 'DTSTART:' + stamp(e.at), 'DURATION:PT5M', 'SUMMARY:' + e.title,
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + e.title, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT'));
    return out.concat('END:VCALENDAR').join('\r\n') + '\r\n';
  }

  // ---------- 128: Egyptian General Authority method (Fajr 19.5, Isha 17.5, Asr shadow 1), the same as the home card
  const ALEX = { lat:31.2001, lon:29.9187 };
  const PRAYERS = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
  function prayers(iso){
    const rad = Math.PI / 180, deg = 180 / Math.PI, fix = (a, m) => ((a % m) + m) % m, { lat, lon } = ALEX;
    const [y, mo, d] = iso.split('-').map(Number);
    const D = Date.UTC(y, mo - 1, d, 12) / 864e5 + 2440587.5 - lon / 360 - 2451545.0;
    const g = fix(357.529 + 0.98560028 * D, 360), q = fix(280.459 + 0.98564736 * D, 360);
    const L = fix(q + 1.915 * Math.sin(g * rad) + 0.020 * Math.sin(2 * g * rad), 360), e = 23.439 - 0.00000036 * D;
    const RA = fix(Math.atan2(Math.cos(e * rad) * Math.sin(L * rad), Math.cos(L * rad)) * deg / 15, 24);
    const decl = Math.asin(Math.sin(e * rad) * Math.sin(L * rad)) * deg;
    let eqt = q / 15 - RA; if (eqt > 12) eqt -= 24; if (eqt < -12) eqt += 24;
    const noon = 12 - lon / 15 - eqt;   // in UTC
    const span = alt => Math.acos((Math.sin(alt * rad) - Math.sin(lat * rad) * Math.sin(decl * rad)) / (Math.cos(lat * rad) * Math.cos(decl * rad))) * deg / 15;
    const asr = Math.atan(1 / (1 + Math.tan(Math.abs(lat - decl) * rad))) * deg;
    const hours = [noon - span(-19.5), noon, noon + span(asr), noon + span(-0.833), noon + span(-17.5)];
    return PRAYERS.map((n, i) => ({ n, at:new Date(Date.UTC(y, mo - 1, d) + Math.round(hours[i] * 60) * 60000) }));
  }

  // ---------- 129
  const WIND_KEY = 'l8-wind';
  const windPrefs = () => { try { return Object.assign({ end:'01:00', lead:45 }, JSON.parse(localStorage.getItem(WIND_KEY) || '{}')); } catch (_) { return { end:'01:00', lead:45 }; } };
  // shift days are Monday to Friday nights; an end before noon belongs to the next morning
  function windEvents(p, from){
    const out = [];
    for (let i = 0; out.length < 22 && i < 40; i++) {
      const d = addDays(from, i); if (weekday(d) === 0 || weekday(d) === 6) continue;
      const end = zonedToUtc(p.end < '12:00' ? addDays(d, 1) : d, p.end, CAIRO);
      out.push({ title:'Wind down: the shift ends soon', at:new Date(end.getTime() - p.lead * 60000) });
    }
    return out;
  }

  // ====================================================================== Life desk
  const MEALS = [['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['dinner', 'Dinner'], ['snack', 'Snack']];
  const WATCH = [['want', 'Want to watch'], ['watching', 'Watching'], ['done', 'Watched']];
  const nameOf = (list, k) => (list.find(x => x[0] === k) || list[0])[1];
  const weekendOf = iso => { const fri = addDays(iso, weekday(iso) === 6 ? -1 : (5 - weekday(iso) + 7) % 7); return [fri, addDays(fri, 1)]; };
  const SLOTS = [['friam', 'Friday morning'], ['fripm', 'Friday evening'], ['satam', 'Saturday morning'], ['satpm', 'Saturday evening']];
  const LIFE = {
    meals(){
      const rows = of('meal').slice().sort((a, b) => String(b.data.day).localeCompare(String(a.data.day))).slice(0, 60);
      return card('Meal log', 'What you ate', form('meal', f('Date', inp('day', today(), 'type="date" required')) + f('Meal', sel('meal', MEALS, 'lunch')) + f('What', inp('title', '', 'type="text" required maxlength="200"'), 'px-wide') + acts(saveBtn)) +
        '<p class="p-hint">Water has its own tab on the trackers page.</p>') +
        (rows.length ? card('Recent meals', num(rows.length), rows.map(x => item(x, x.title, day(x.data.day) + ' · ' + nameOf(MEALS, x.data.meal))).join('')) : '');
    },
    prayer(){
      const t = today(), now = Date.now();
      return card('Prayer times', 'Alexandria, ' + day(t), table(['Prayer', 'Time'], prayers(t).map(p => tr([esc(p.n) + (p.at > now ? '' : ' ' + pill('Earlier today', 'plain')), esc(fmtTime(p.at, CAIRO))]))) +
        acts(btn('data-lprayer', 'Download 30 days of reminders')) + '<p class="p-hint">Open the file on your phone and add it to your calendar. Each prayer rings on time, even with the portal closed. Times are calculated, so check them against your mosque.</p>');
    },
    wind(){
      const p = windPrefs();
      return card('Wind down', 'Before the shift ends', '<form class="px-form" data-lwind>' + f('Shift ends, Cairo time', inp('end', p.end, 'type="time" required')) + f('Remind me this many minutes before', inp('lead', p.lead, 'type="number" min="5" max="240" required')) + acts('<button type="submit" class="p-btn">Download the reminders</button>') + '</form>' +
        '<p class="p-hint">The file covers your next 22 shift nights, Monday to Friday. Open it on your phone and add it to your calendar.</p>');
    },
    watch(){
      const d = cur('watch'), rows = of('watch').filter(x => !S.filter || x.data.status === S.filter);
      return card('Films and shows', 'Your list', form('watch', f('Title', inp('title', d.title, 'type="text" required maxlength="200"'), 'px-wide') + f('Kind', sel('type', [['film', 'Film'], ['show', 'Show']], d.type || 'film')) + f('Where it stands', sel('status', WATCH, d.status || 'want')) + f('Your rating, 1 to 5', inp('rating', d.rating, 'type="number" min="1" max="5"')) + f('Note', inp('note', d.note)) + acts(saveBtn))) +
        card('List', num(rows.length), '<div class="px-form">' + f('Show', '<select data-lfilter>' + [['', 'All']].concat(WATCH).map(([k, l]) => opt(k, l, k === S.filter)).join('') + '</select>') + '</div>' +
          (rows.length ? rows.map(x => item(x, x.title, nameOf(WATCH, x.data.status) + (x.data.rating ? ' · ' + x.data.rating + '/5' : '') + (x.data.note ? ' · ' + x.data.note : ''), true)).join('') : empty('Nothing on the list.')));
    },
    trips(){
      const d = cur('trip'), rows = of('trip').slice().sort((a, b) => String(a.data.from).localeCompare(String(b.data.from))), done = new Set(d.done || []);
      const list = linesOf(d.list);
      return card('Trip plan', 'Dates, budget and a checklist', form('trip', f('Where', inp('title', d.title, 'type="text" required maxlength="160"'), 'px-wide') + f('From', inp('from', d.from, 'type="date" required')) + f('To', inp('to', d.to, 'type="date"')) + f('Budget in pounds', inp('budget', d.budget, 'type="number" min="0" step="any"')) +
          f('To book and pack (one a line)', area('list', d.list == null ? 'Tickets\nPlace to stay\nID and papers\nChargers\nClothes' : d.list, 5), 'px-wide') + f('Notes', area('note', d.note, 3), 'px-wide') + acts(saveBtn))) +
        (S.edit && S.edit.kind === 'trip' && list.length ? card('Checklist', done.size + ' of ' + list.length, list.map((x, i) => '<label class="l8k-row"><span dir="auto">' + esc(x) + '</span><input type="checkbox" data-lcheck="' + i + '"' + (done.has(x) ? ' checked' : '') + '></label>').join('')) : '') +
        (rows.length ? card('Trips', num(rows.length), rows.map(x => item(x, x.title, day(x.data.from) + (x.data.to ? ' – ' + day(x.data.to) : ''), true)).join('')) : '');
    },
    weekend(){
      const [fri, sat] = weekendOf(today()), saved = of('weekend').find(x => x.data.fri === fri), d = saved ? saved.data : {};
      const ideas = of('watch').filter(x => x.data.status !== 'done').slice(0, 30);
      return card('Weekend plan', day(fri) + ' and ' + day(sat), form('weekend', '<input type="hidden" name="fri" value="' + fri + '">' + SLOTS.map(([k, l]) => f(l, area(k, d[k], 2), 'px-wide')).join('') +
        (ideas.length ? f('Add from your watch list', '<select data-lidea>' + opt('', 'Pick a title') + ideas.map(x => opt(x.title, x.title)).join('') + '</select>', 'px-wide') : '') + acts(saveBtn)));
    }
  };

  // ====================================================================== Review deck
  const GAPS = [1, 3, 7, 14, 30, 60];
  const due = () => of('card').filter(x => (x.data.due || '') <= today()).sort((a, b) => String(a.data.due).localeCompare(String(b.data.due)));
  const topics = () => [...new Set(of('card').map(x => x.data.topic || 'General'))].sort();
  const graded = (d, good) => { const box = good ? Math.min(GAPS.length - 1, (d.box || 0) + 1) : 0; return Object.assign({}, d, { box, due:addDays(today(), good ? GAPS[box] : 1) }); };
  // the lines of a transcript that carry the most of its repeated words
  function keyLines(text){
    const parts = String(text).replace(/\b\d{1,2}:\d{2}(:\d{2})?\b/g, ' ').split(/(?<=[.!?])\s+|\n+/).map(s => s.trim()).filter(s => s.split(/\s+/).length >= 6 && s.length < 300);
    const words = s => s.toLowerCase().match(/[\p{L}]{4,}/gu) || [];
    const freq = {}; parts.forEach(s => new Set(words(s)).forEach(w => freq[w] = (freq[w] || 0) + 1));
    const score = s => { const w = words(s); return w.length ? w.reduce((t, x) => t + (freq[x] > 1 ? freq[x] : 0), 0) / Math.sqrt(w.length) : 0; };
    const best = new Set(parts.slice().sort((a, b) => score(b) - score(a)).slice(0, 8));
    return [...new Set(parts.filter(s => best.has(s)))];
  }
  const RECALL = {
    review(){
      const list = due(), x = list[0];
      return card('Review now', 'Due today: ' + list.length, x ? '<p class="p-hint">' + pill(x.data.topic || 'General', 'plain') + '</p><p class="l8k-big" dir="auto">' + esc(x.data.front) + '</p>' +
          (S.show ? '<div class="l8k-say" dir="auto">' + esc(x.data.back) + '</div>' + acts(btn('data-lgrade="1"', 'I knew it') + btn('data-lgrade="0"', 'Not yet', true)) : acts(btn('data-lshow', 'Show the answer'))) : empty('Nothing is due. Come back tomorrow, or add something below.')) +
        card('Add something to remember', 'It comes back after 1, 3, 7, 14, 30 and 60 days', form('card', f('Topic', inp('topic', cur('card').topic || S.topic, 'type="text" maxlength="80" list="l8Topics"')) + '<datalist id="l8Topics">' + topics().map(t => '<option value="' + esc(t) + '">').join('') + '</datalist>' +
          f('Question or prompt', area('front', cur('card').front, 2), 'px-wide') + f('Answer', area('back', cur('card').back, 3), 'px-wide') + f('Or many at once: question | answer, one a line', area('many', '', 4), 'px-wide') + acts(saveBtn))) +
        (of('card').length ? card('Everything saved', num(of('card').length), of('card').slice(0, 100).map(c => item(c, c.data.front, (c.data.topic || 'General') + ' · ' + day(c.data.due), true)).join('')) : '');
    },
    exam(){
      const E = S.exam, past = of('exam').slice(0, 20);
      const history = past.length ? card('Past runs', num(past.length), past.map(x => item(x, x.data.topic + ': ' + x.data.score + ' of ' + x.data.total, day(x.data.day))).join('')) : '';
      if (E && E.i < E.list.length && Date.now() < E.end) {
        const x = E.list[E.i];
        return card('Question ' + (E.i + 1) + ' of ' + E.list.length, 'Ends at ' + fmtTime(E.end, CAIRO), '<p class="l8k-big" dir="auto">' + esc(x.data.front) + '</p>' +
          (S.show ? '<div class="l8k-say" dir="auto">' + esc(x.data.back) + '</div>' + acts(btn('data-lexam="1"', 'I got it right') + btn('data-lexam="0"', 'I got it wrong', true)) : '<p class="p-hint">Say or write your answer first.</p>' + acts(btn('data-lshow', 'Show the answer'))));
      }
      const t = topics();
      return (E ? card('Result', E.topic, '<p class="l8k-big">' + esc(E.right + ' of ' + E.list.length) + '</p>' + (E.wrong.length ? '<p class="p-hint">The ones you missed come back in review tomorrow.</p>' : '')) : '') +
        card('Exam practice', 'Any topic you have saved', t.length ? '<form class="px-form" data-lstart>' + f('Topic', sel('topic', t.map(x => [x, x]), S.topic)) + f('Minutes', sel('mins', [['5', '5'], ['10', '10'], ['20', '20'], ['40', '40']], '10')) + acts('<button type="submit" class="p-btn">Start</button>') + '</form>' : empty('Save some questions on the Review tab first.')) + history;
    },
    podcast(){
      const d = cur('podcast'), rows = of('podcast');
      return card('Podcast notes', 'From a transcript you paste', form('podcast', f('Show or episode', inp('title', d.title, 'type="text" required maxlength="200"'), 'px-wide') + f('Paste the transcript (used to pick lines, not saved)', area('raw', '', 6), 'px-wide') + acts(btn('data-llines', 'Pick key lines', true)) +
          f('Your notes', area('note', d.note, 8), 'px-wide') + acts(saveBtn))) +
        (rows.length ? card('Saved notes', num(rows.length), rows.map(x => item(x, x.title, day(String(x.created_at).slice(0, 10)), true)).join('')) : '');
    },
    law(){
      if (!S.states || !S.states.length) return card('State of the day', '', empty('No state sheets yet. They are on the Contract templates page.'));
      const i = Math.floor(Date.parse(today()) / 864e5) % S.states.length;
      const s = S.states.find(x => x.state === S.state) || S.states[i], h = s.sheet || {};
      const row = (k, v) => v ? '<div class="l8k-row"><div><b>' + esc(k) + '</b><small dir="auto">' + esc(v) + '</small></div></div>' : '';
      const links = (h.sources || []).map(x => typeof x === 'string' ? x : (x || {}).url).filter(u => /^https:\/\//.test(u || ''));
      return card('State of the day', s.name, '<div class="px-form">' + f('State', '<select data-lstate>' + S.states.map(x => opt(x.state, x.name, x.state === s.state)).join('') + '</select>') + '</div>' +
        row('Wholesaling', h.wholesaling) + row('Closing', h.closing) + row('Deed', h.deed) + row('Disclosure', h.disclosure) + row('Notes', h.notes) + row('Last checked', h.checked_on) +
        (links.length ? '<p class="p-hint">' + links.map((u, n) => '<a href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + esc('Source ' + (n + 1)) + '</a>').join(' · ') + '</p>' : '') +
        acts(btn('data-llaw="' + esc(s.state) + '"', 'Add to review', true)) + '<p class="p-hint">This is your saved sheet, not legal advice. Laws change, so check the sources.</p>');
    }
  };

  const PAGES = {
    life:{ views:LIFE, tabs:[['meals', 'Meals'], ['prayer', 'Prayer times'], ['wind', 'Wind down'], ['watch', 'Films and shows'], ['trips', 'Trips'], ['weekend', 'Weekend']] },
    recall:{ views:RECALL, tabs:[['review', 'Review'], ['exam', 'Exam practice'], ['podcast', 'Podcast notes'], ['law', 'State of the day']] }
  };
  const msg = (body, t) => { const m = body.querySelector('[data-lmsg]'); if (m) { m.textContent = t; if (t) m.scrollIntoView({ block:'nearest' }); } };
  async function draw(body, page, note){
    const tab = S[page], P = PAGES[page];
    if (tab === 'law' && !S.states) {
      const r = await safe(db().from('contract_states').select('state,name,sheet').order('sort'));
      if (r.error) { body.innerHTML = failed(r.error); return; }
      S.states = r.data || [];
    }
    body.innerHTML = '<div class="l8k-tabs" role="tablist">' + P.tabs.map(([k, l]) => '<button type="button" role="tab" aria-selected="' + (tab === k) + '" class="p-btn' + (tab === k ? '' : ' is-ghost') + '" data-ltab="' + k + '">' + esc(l) + '</button>').join('') + '</div><p class="p-hint" data-lmsg role="status">' + esc(note || '') + '</p>' + P.views[tab]();
  }

  async function open(el, ok, page, kick, title, sub){
    if (!isOwner()) { el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return; }
    const body = PX.page(el, kick, title, sub);
    const r = await safe(db().from('life_items').select('*').order('created_at', { ascending:false }).limit(2000)); if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    Object.assign(S, { rows:r.data || [], edit:null, show:false, exam:null, states:null });
    body.classList.add('l8k'); wire(body, page); draw(body, page);
  }
  V.lifedesk = { title:'Life desk', sec:'owner', open:(el, ok) => open(el, ok, 'life', 'Me', 'Life desk', 'Meals, prayer times, bedtime reminders, what to watch, trips and the weekend.') };
  V.recall = { title:'Review deck', sec:'owner', open:(el, ok) => open(el, ok, 'recall', 'Learning', 'Review deck', 'Bring back what you want to remember, test yourself and keep notes.') };

  function wire(body, page){
    const redraw = note => draw(body, page, note);
    const put = async (kind, title, data, id) => {
      const row = { kind, title:(title || 'Untitled').slice(0, 200), data };
      const r = await safe(id ? db().from('life_items').update(row).eq('id', id).select().single() : db().from('life_items').insert(row).select().single());
      if (r.error || !r.data) { msg(body, 'Could not save. Try again.'); return null; }
      S.rows = [r.data].concat(S.rows.filter(x => x.id !== r.data.id));
      return r.data;
    };
    const newCard = (topic, front, back) => put('card', front, { topic:topic || 'General', front, back, box:0, due:today() });
    body.addEventListener('submit', async ev => {
      const el = ev.target; ev.preventDefault();
      const d = values(el), send = el.querySelector('[type="submit"]');
      if (el.dataset.lwind != null) {
        const p = { end:d.end, lead:Math.min(240, Math.max(5, +d.lead || 45)) };
        try { localStorage.setItem(WIND_KEY, JSON.stringify(p)); } catch (_) {}
        return download('wind-down.ics', ics(windEvents(p, today())), 'text/calendar');
      }
      if (el.dataset.lstart != null) {
        const list = of('card').filter(x => (x.data.topic || 'General') === d.topic).map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
        S.topic = d.topic; S.show = false; S.exam = { topic:d.topic, list, i:0, right:0, wrong:[], end:Date.now() + (+d.mins || 10) * 60000 };
        return redraw();
      }
      const kind = el.dataset.lform; if (!kind) return;
      const editing = S.edit && S.edit.kind === kind ? S.edit : null;
      send.disabled = true;
      let saved;
      if (kind === 'card') {
        const many = linesOf(d.many).map(l => l.split('|').map(x => x.trim())).filter(p => p.length > 1 && p[0] && p[1]);
        if (!many.length && !(d.front && d.back)) { send.disabled = false; return msg(body, 'Write a question and its answer'); }
        S.topic = d.topic;
        if (d.front && d.back) saved = editing ? await put('card', d.front, Object.assign({}, editing.data, { topic:d.topic || 'General', front:d.front, back:d.back }), editing.id) : await newCard(d.topic, d.front, d.back);
        for (const p of many) saved = await newCard(d.topic, p[0], p.slice(1).join(' | '));
      } else if (kind === 'weekend') {
        const old = of('weekend').find(x => x.data.fri === d.fri);
        saved = await put(kind, d.fri, d, old && old.id);
      } else {
        delete d.raw;
        if (kind === 'trip') d.done = editing ? editing.data.done || [] : [];
        saved = await put(kind, d.title, d, editing && editing.id);
      }
      if (!saved) { send.disabled = false; return; }
      S.edit = kind === 'trip' || kind === 'podcast' ? saved : null;
      redraw('Saved');
    });
    body.addEventListener('change', async ev => {
      const t = ev.target, d = t.dataset;
      if (d.lfilter != null) { S.filter = t.value; return redraw(); }
      if (d.lstate != null) { S.state = t.value; return redraw(); }
      if (d.lidea != null && t.value) { const a = t.closest('form').elements.fripm; a.value = (a.value ? a.value + '\n' : '') + t.value; t.value = ''; return; }
      if (d.lcheck != null && S.edit) {
        const text = linesOf(S.edit.data.list)[+d.lcheck], done = new Set(S.edit.data.done || []);
        if (t.checked) done.add(text); else done.delete(text);
        const saved = await put('trip', S.edit.title, Object.assign({}, S.edit.data, { done:[...done] }), S.edit.id);
        if (saved) { S.edit = saved; redraw('Saved'); }
      }
    });
    body.addEventListener('click', async ev => {
      const b = ev.target.closest('button'); if (!b || b.type === 'submit') return;
      const d = b.dataset;
      if (d.ltab) { S[page] = d.ltab; S.edit = null; S.show = false; return redraw(); }
      if (d.lopen) { S.edit = S.rows.find(x => String(x.id) === d.lopen) || null; return redraw(); }
      if (d.ldel) {
        if (!confirm('Remove this entry? This cannot be undone.')) return;
        const r = await safe(db().from('life_items').delete().eq('id', +d.ldel));
        if (r.error) return msg(body, 'Could not remove. Try again.');
        S.rows = S.rows.filter(x => String(x.id) !== d.ldel); S.edit = null; return redraw('Removed');
      }
      if (d.lshow != null) { S.show = true; return redraw(); }
      if (d.lgrade != null) {
        const x = due()[0]; if (!x) return;
        b.disabled = true;
        if (await put('card', x.title, graded(x.data, d.lgrade === '1'), x.id)) { S.show = false; redraw(); }
        return;
      }
      if (d.lexam != null) {
        const E = S.exam, x = E.list[E.i], good = d.lexam === '1';
        b.disabled = true;
        if (good) E.right++; else { E.wrong.push(x); await put('card', x.title, graded(x.data, false), x.id); }
        E.i++; S.show = false;
        if (E.i >= E.list.length || Date.now() >= E.end) { E.i = E.list.length; await put('exam', E.topic, { topic:E.topic, score:E.right, total:E.list.length, day:today() }); }
        return redraw();
      }
      if (d.lprayer != null) {
        const t = today(), events = [];
        for (let i = 0; i < 30; i++) prayers(addDays(t, i)).forEach(p => { if (p.at > Date.now()) events.push({ title:p.n + ' prayer', at:p.at }); });
        return download('prayer-times.ics', ics(events), 'text/calendar');
      }
      if (d.llines != null) {
        const el = b.closest('form'), lines = keyLines(el.elements.raw.value);
        if (!lines.length) return msg(body, 'Paste a longer transcript first');
        el.elements.note.value = lines.map(x => '- ' + x).join('\n'); return;
      }
      if (d.llaw) {
        const s = S.states.find(x => x.state === d.llaw), h = s.sheet || {};
        b.disabled = true;
        if (await newCard('State rules', 'What does your sheet say about wholesaling in ' + s.name + '?', h.wholesaling || h.notes || s.name)) redraw('Saved');
      }
    });
  }
})();
