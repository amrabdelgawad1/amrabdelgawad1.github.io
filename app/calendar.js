// Portal calendar (Dec 2026, replaces Google Calendar for work): one month view of what the portal already knows:
// shifts, callbacks, deal follow-ups and tasks; for Amr also interviews, study, gym and day blocks. Read only: each
// item opens the page where it is edited. The database decides what you see; personal items are filtered to you.
// Times are Cairo time. Deal closing dates live inside the encrypted Deal CRM, so they are not here.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, card, empty } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const TZ = 'Africa/Cairo';
  const isAr = () => document.documentElement.lang === 'ar';
  const loc = () => isAr() ? 'ar-EG' : 'en-US';
  const dayOf = v => new Intl.DateTimeFormat('en-CA', { timeZone:TZ }).format(new Date(v));
  const timeOf = v => new Date(v).toLocaleTimeString(loc(), { timeZone:TZ, hour:'numeric', minute:'2-digit', hour12:true });
  const clock = t => { const [h, m] = String(t).split(':').map(Number); return new Date(2000, 0, 1, h, m).toLocaleTimeString(loc(), { hour:'numeric', minute:'2-digit', hour12:true }); };
  const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const KINDS = { shift:['Shift', '#schedule'], callback:['Callback', '#callbacks'], followup:['Deal follow-up', '/app/deals/'], task:['Task', '#tasks'],
    interview:['Interview', '#interviews'], study:['Study', '#study'], gym:['Gym', '#gym'], block:['Day block', '#dayplan'] };

  // Everything between two dates (inclusive), as { day, at, time, kind, text, done }
  async function load(from, to){
    const uid = (T().user || {}).id, owner = T().role === 'owner';
    const a = new Date(from + 'T00:00:00Z'), b = new Date(to + 'T00:00:00Z');
    const lo = new Date(a - 86400000).toISOString(), hi = new Date(+b + 2 * 86400000).toISOString();
    const span = (q, col) => q.gte(col, lo).lt(col, hi), dates = (q, col) => q.gte(col, from).lte(col, to);
    const mine = (q, col) => q.eq(col, uid);
    const jobs = [
      ['shift', span(db().from('schedule_shifts').select('user_id,starts_at,ends_at,note'), 'starts_at'),
        x => ({ at:x.starts_at, end:x.ends_at, who:x.user_id, text:x.note || '' })],
      ['callback', mine(span(db().from('callbacks').select('label,due_at,done_at'), 'due_at'), 'user_id'), x => ({ at:x.due_at, text:x.label, done:!!x.done_at })],
      ['followup', mine(dates(db().from('deal_followups').select('due'), 'due'), 'user_id'), x => ({ day:x.due, text:'' })],
      ['task', mine(dates(db().from('portal_tasks').select('title,due_on,done_at'), 'due_on'), 'assigned_to'), x => ({ day:x.due_on, text:x.title, done:!!x.done_at })]
    ];
    if (owner) jobs.push(
      ['interview', span(db().from('interview_slots').select('starts_at,booked_at').not('booked_at', 'is', null), 'starts_at'), x => ({ at:x.starts_at, text:'' })],
      ['study', dates(db().from('me_study_blocks').select('subject,topic,day,starts,done'), 'day'), x => ({ day:x.day, start:x.starts, text:x.topic || x.subject, done:x.done })],
      ['gym', dates(db().from('me_gym_sessions').select('day,minutes,note'), 'day'), x => ({ day:x.day, text:x.note || '', done:true })],
      ['block', dates(db().from('me_day_blocks').select('day,starts,title'), 'day'), x => ({ day:x.day, start:x.starts, text:x.title })]);
    const res = await Promise.all(jobs.map(j => safe(j[1])));
    const names = {};
    const m = await safe(db().from('members').select('user_id,name'));
    (m.data || []).forEach(x => { names[x.user_id] = x.name; });
    const out = [], missed = [];
    res.forEach((r, i) => {
      const [kind, , map] = jobs[i];
      if (r.error) { missed.push(KINDS[kind][0]); return; }
      (r.data || []).forEach(row => {
        const x = map(row), day = x.day || dayOf(x.at);
        if (day < from || day > to) return;
        const time = x.at ? timeOf(x.at) + (x.end ? ' - ' + timeOf(x.end) : '') : x.start ? clock(x.start) : '';
        const who = x.who && x.who !== uid ? names[x.who] || '' : '';
        out.push({ day, kind, time, sort:x.at ? new Intl.DateTimeFormat('en-GB', { timeZone:TZ, hour:'2-digit', minute:'2-digit', hourCycle:'h23' }).format(new Date(x.at)) : (x.start || '99'),
          text:[who, x.text].filter(Boolean).join(' · '), done:!!x.done });
      });
    });
    out.sort((p, q) => p.day.localeCompare(q.day) || p.sort.localeCompare(q.sort));
    return { items:out, missed };
  }

  V.calendar = { title:'Calendar', sec:'everyone', async open(el, ok){
    const body = PX.page(el, 'Work', 'Calendar', 'Shifts, callbacks, follow-ups and tasks in one place, in Cairo time.');
    const today = dayOf(Date.now());
    const S = { month:new Date(+today.slice(0, 4), +today.slice(5, 7) - 1, 1), day:'', data:null, ask:0 };
    async function fetch(){
      const ask = ++S.ask, m = S.month;
      const r = await load(ymd(m), ymd(new Date(m.getFullYear(), m.getMonth() + 1, 0)));
      if (!ok() || ask !== S.ask) return;
      S.data = r; draw();
    }
    function draw(){
      const m = S.month, days = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate(), lead = m.getDay();
      const by = {}; S.data.items.forEach(x => (by[x.day] = by[x.day] || []).push(x));
      let cells = '';
      for (let i = 0; i < 7; i++) cells += '<span class="cal-h">' + esc(new Date(2023, 0, 1 + i).toLocaleDateString(loc(), { weekday:'short' })) + '</span>';
      for (let i = 0; i < lead; i++) cells += '<span></span>';
      for (let d = 1; d <= days; d++) {
        const key = ymd(new Date(m.getFullYear(), m.getMonth(), d)), n = (by[key] || []).length;
        cells += '<button type="button" class="cal-d' + (key === today ? ' is-today' : '') + (key === S.day ? ' on' : '') + '" data-day="' + key + '" aria-pressed="' + (key === S.day) + '"><b>' + d + '</b>' + (n ? '<i>' + n + '</i>' : '') + '</button>';
      }
      const shown = S.day ? [S.day] : Object.keys(by).sort();
      const list = shown.map(day => '<h3 class="cal-day">' + esc(new Date(day + 'T12:00:00').toLocaleDateString(loc(), { weekday:'long', month:'short', day:'numeric' })) + '</h3>' +
        ((by[day] || []).length ? '<ul class="cal-list">' + by[day].map(x => '<li class="' + (x.done ? 'is-done' : '') + '"><a href="' + KINDS[x.kind][1] + '"><span class="cal-k">' + esc(KINDS[x.kind][0]) + '</span>' +
          (x.time ? ' <span class="cal-t">' + esc(x.time) + '</span>' : '') + (x.text ? ' <span dir="auto">' + esc(x.text) + '</span>' : '') + '</a></li>').join('') + '</ul>' : empty('Nothing on this day.'))).join('');
      body.innerHTML = '<div class="px-tools"><button type="button" class="p-btn is-ghost" data-move="-1">Previous</button><b class="cal-title">' + esc(m.toLocaleDateString(loc(), { month:'long', year:'numeric' })) + '</b>' +
          '<button type="button" class="p-btn is-ghost" data-move="1">Next</button><button type="button" class="p-btn is-ghost" data-move="0">Today</button></div>' +
        '<div class="cal-grid">' + cells + '</div>' +
        card(S.day ? 'This day' : 'This month', '', list || empty('Nothing this month.')) +
        (S.data.missed.length ? '<p class="p-hint" role="status">Some items couldn’t be loaded: <span>' + esc(S.data.missed.join(', ')) + '</span></p>' : '');
    }
    body.addEventListener('click', e => {
      const mv = e.target.closest('[data-move]'), d = e.target.closest('[data-day]');
      if (mv) { const k = +mv.dataset.move; S.month = k ? new Date(S.month.getFullYear(), S.month.getMonth() + k, 1) : new Date(+today.slice(0, 4), +today.slice(5, 7) - 1, 1); S.day = k ? '' : today; fetch(); }
      else if (d) { S.day = S.day === d.dataset.day ? '' : d.dataset.day; draw(); }
    });
    await fetch();
  }};
})();
