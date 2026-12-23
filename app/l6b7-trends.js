// Lane 6 batch 7 (Dec 22 2026), Numbers (Amr only): #trends, built from what the portal already records.
//   pace     appointments forecast for next week, and a goal pacing bar for the month
//   days     best and worst days of the week
//   months   calls to deals by month, and year over year
//   reps     each rep against the team average
//   talk     how long calls last, and talk time against appointments
// No new tables: shifts, deals (plain columns only), portal_call_log. The two monthly goals are kept in me_book (kind goal).
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { esc, safe, isOwner, fmtDay, card, empty, failed, bar, widths, table, tr } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => PX.T().db;
  const q = p => safe(p);
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo', year:'numeric', month:'2-digit', day:'2-digit' }).format(new Date());
  const date = iso => new Date(iso + 'T12:00:00Z');
  const addDays = (iso, n) => { const d = date(iso); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const monday = iso => addDays(iso, -((date(iso).getUTCDay() + 6) % 7));
  const n0 = v => (Math.round((Number(v) || 0) * 10) / 10).toLocaleString('en-US');
  const pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '–';
  const monthName = m => fmtDay(m + '-01', { month:'short', year:'numeric' });
  const lastMonths = n => { const out = [], d = date(today().slice(0, 8) + '01'); for (let i = 0; i < n; i++) { out.unshift(d.toISOString().slice(0, 7)); d.setUTCMonth(d.getUTCMonth() - 1); } return out; };
  const tile = (v, label) => '<div class="p-tile"><b>' + esc(v) + '</b><span>' + label + '</span></div>';
  const line = (label, v, max, side) => '<div class="p-row l6-bar"><span>' + label + '</span>' + bar(v, max || 1) + '<b>' + side + '</b></div>';
  const sum = (l, k) => l.reduce((a, x) => a + (Number(x[k]) || 0), 0);
  const sel = (id, label, list, cur) => '<select id="' + id + '" class="px-range" aria-label="' + label + '">' + list.map(o => '<option value="' + o[0] + '"' + (String(o[0]) === String(cur) ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select>';

  const TABS = [['pace', 'Forecast and pacing'], ['days', 'Best days'], ['months', 'By month'], ['reps', 'Rep and team'], ['talk', 'Talk time']];
  const DOW = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const METRICS = [['dials', 'Dials'], ['conversations', 'Conversations'], ['offers', 'Offers'], ['appointments', 'Appointments']];
  const BUCKETS = [[1, 30, 'Under 30 seconds'], [30, 60, '30 to 60 seconds'], [60, 120, '1 to 2 minutes'], [120, 300, '2 to 5 minutes'], [300, 600, '5 to 10 minutes'], [600, 1e9, 'Over 10 minutes']];

  async function all(make){
    let out = [];
    for (let from = 0; from < 20000; from += 1000) {
      const r = await q(make().range(from, from + 999));
      if (r.error) return r;
      out = out.concat(r.data || []);
      if ((r.data || []).length < 1000) break;
    }
    return { data:out };
  }
  const shifts = since => all(() => db().from('shifts').select('id,user_id,name,owner,shift_date,work_seconds,dials,conversations,offers,appointments').gte('shift_date', since).order('shift_date').order('id'));

  // ---------- forecast and pacing ----------
  function pace(S){
    const t = today(), thisWeek = monday(t);
    const weeks = [4, 3, 2, 1].map(i => { const from = addDays(thisWeek, -7 * i), to = addDays(from, 6); return { from, n:sum(S.shifts.filter(x => x.shift_date >= from && x.shift_date <= to), 'appointments') }; });
    const avg = sum(weeks, 'n') / 4, lo = Math.min(...weeks.map(w => w.n)), hi = Math.max(...weeks.map(w => w.n)), max = Math.max(1, hi);
    const month = S.shifts.filter(x => x.shift_date.slice(0, 7) === t.slice(0, 7) && x.shift_date <= t);
    const dom = +t.slice(8), dim = new Date(Date.UTC(+t.slice(0, 4), +t.slice(5, 7), 0)).getUTCDate();
    const goalRow = (key, k, label) => {
      const g = S.goals.find(x => x.title === key), goal = g ? Number(g.num) : 0, got = sum(month, k), due = goal * dom / dim;
      return (goal ? line(label, Math.min(got, goal), goal, n0(got) + ' / ' + n0(goal)) +
          '<p class="p-hint"><span class="p-pill ' + (got >= due ? 'is-ok' : 'is-no') + '">' + (got >= goal ? 'Goal reached' : got >= due ? 'On pace' : 'Behind pace') + '</span> <span>By today you need</span> ' + n0(Math.ceil(due)) + '. <span>At this pace the month ends at</span> ' + n0(Math.round(got / dom * dim)) + '.</p>'
        : '<p>' + label + ': <b>' + n0(got) + '</b></p>') +
        '<form class="l6-form" data-l6-goal="' + key + '"><input name="num" type="number" min="1" step="1" required aria-label="Monthly goal" placeholder="Monthly goal" value="' + (goal || '') + '"><button class="p-btn is-ghost" type="submit">Save goal</button></form>';
    };
    return card('Appointments next week', '', '<div class="p-tiles">' + tile(Math.round(avg), 'likely') + tile(n0(lo) + ' – ' + n0(hi), 'range of the last 4 weeks') + '</div>' +
        weeks.map(w => line('<span>Week of</span> ' + esc(fmtDay(w.from, { month:'short', day:'numeric' })), w.n, max, n0(w.n))).join('') +
        '<p class="p-hint">The forecast is the average of the last 4 full weeks, for everyone who saved a shift.</p>') +
      card('Goal pacing this month', '<span>' + esc(monthName(t.slice(0, 7))) + '</span>', goalRow('appts-month', 'appointments', 'Appointments') + goalRow('dials-month', 'dials', 'Dials'));
  }

  // ---------- best and worst days of the week ----------
  function days(S){
    const from = addDays(today(), -83);
    const rows = DOW.map((name, i) => { const l = S.shifts.filter(x => x.shift_date >= from && (date(x.shift_date).getUTCDay() + 6) % 7 === i);
      return { name, n:l.length, a:l.length ? sum(l, 'appointments') / l.length : 0, c:l.length ? sum(l, 'conversations') / l.length : 0, d:l.length ? sum(l, 'dials') / l.length : 0, rate:pct(sum(l, 'conversations'), sum(l, 'dials')) }; });
    const ranked = rows.filter(r => r.n >= 3).sort((x, y) => y.a - x.a || y.c - x.c), max = Math.max(1, ...rows.map(r => r.a));
    const best = ranked[0], worst = ranked.length > 1 ? ranked[ranked.length - 1] : null;
    return (best ? '<div class="p-tiles">' + tile(best.name, 'best day') + (worst ? tile(worst.name, 'weakest day') : '') + '</div>' : '') +
      card('Appointments per shift', 'Last 12 weeks', rows.map(r => line(r.name, r.a, max, r.n ? n0(r.a) : '–')).join('')) +
      card('Detail', '', table(['Day', 'Shifts', 'Dials', 'Conversations', 'Answer rate'], rows.map(r => tr(['<b>' + r.name + '</b>', String(r.n), r.n ? n0(r.d) : '–', r.n ? n0(r.c) : '–', r.rate])))) +
      '<p class="p-hint">Figures are averages for one shift. A day needs 3 shifts before it is ranked.</p>';
  }

  // ---------- by month, and year over year ----------
  function months(S){
    const list = lastMonths(6).reverse(), inM = (v, m) => String(v || '').slice(0, 7) === m;
    const rows = list.map(m => { const l = S.shifts.filter(x => inM(x.shift_date, m));
      return { m, dials:sum(l, 'dials'), conv:sum(l, 'conversations'), off:sum(l, 'offers'), app:sum(l, 'appointments'), made:S.deals.filter(d => inM(d.created_at, m)).length, contract:S.deals.filter(d => inM(d.contract_on, m)).length, closed:S.deals.filter(d => inM(d.closed_on, m) && d.stage === 'closed').length }; });
    const metric = METRICS.find(x => x[0] === S.metric) || METRICS[3];
    const year = +today().slice(0, 4), upto = +today().slice(5, 7);
    const of = m => sum(S.shifts.filter(x => inM(x.shift_date, m)), metric[0]);
    const pairs = Array.from({ length:12 }, (_, i) => { const mm = String(i + 1).padStart(2, '0'); return { mm, now:i < upto ? of(year + '-' + mm) : null, was:of((year - 1) + '-' + mm) }; });
    const max = Math.max(1, ...pairs.map(p => Math.max(p.now || 0, p.was)));
    const nowTotal = pairs.reduce((a, p) => a + (p.now || 0), 0), wasSame = pairs.slice(0, upto).reduce((a, p) => a + p.was, 0);
    return card('Calls to deals by month', 'Last 6 months', table(['Month', 'Dials', 'Conversations', 'Offers', 'Appointments', 'New deals', 'Contracts', 'Closed'], rows.map(r => tr(['<b>' + esc(monthName(r.m)) + '</b>', n0(r.dials),
        n0(r.conv) + ' <small>' + pct(r.conv, r.dials) + '</small>', n0(r.off), n0(r.app) + ' <small>' + pct(r.app, r.conv) + '</small>', n0(r.made), n0(r.contract), n0(r.closed)]))) +
        '<p class="p-hint">The percent is the share of the step before. Deals come from the Deal CRM.</p>') +
      card('Year over year', '', '<div class="px-tools">' + sel('l6Metric', 'What to compare', METRICS, metric[0]) + '</div>' +
        '<div class="p-tiles">' + tile(n0(nowTotal), '<span>' + year + '</span> <span>so far</span>') + tile(n0(wasSame), '<span>same months of</span> <span>' + (year - 1) + '</span>') + '</div>' +
        pairs.map(p => '<div class="l6-yoy"><b>' + esc(fmtDay(year + '-' + p.mm + '-01', { month:'short' })) + '</b>' + line(String(year), p.now || 0, max, p.now == null ? '–' : n0(p.now)) + '<div class="l6-was">' + line(String(year - 1), p.was, max, n0(p.was)) + '</div></div>').join(''));
  }

  // ---------- rep against the team ----------
  function reps(S){
    const from = addDays(today(), -(S.period - 1)), by = new Map();
    S.shifts.filter(x => !x.owner && x.shift_date >= from).forEach(x => { const k = x.user_id || x.name; if (!by.has(k)) by.set(k, { name:x.name || 'Team member', l:[] }); by.get(k).l.push(x); });
    const list = [...by.values()];
    const measures = [['Dials an hour', l => { const h = sum(l, 'work_seconds') / 3600; return h ? sum(l, 'dials') / h : null; }, n0],
      ['Answer rate', l => sum(l, 'dials') ? sum(l, 'conversations') / sum(l, 'dials') * 100 : null, v => n0(v) + '%'],
      ['Appointments a shift', l => l.length ? sum(l, 'appointments') / l.length : null, n0]];
    return '<div class="px-tools">' + sel('l6Period', 'Period', [[7, 'Last 7 days'], [30, 'Last 30 days'], [90, 'Last 90 days']], S.period) + '</div>' +
      (list.length ? measures.map(m => {
        const vals = list.map(r => ({ name:r.name, v:m[1](r.l) })).filter(r => r.v != null), team = vals.length ? vals.reduce((a, r) => a + r.v, 0) / vals.length : 0, max = Math.max(team, ...vals.map(r => r.v), 0.1);
        return card(m[0], '<span>Team average</span> ' + m[2](team), vals.sort((a, b) => b.v - a.v).map(r => line(esc(r.name) + ' <span class="p-pill ' + (r.v >= team ? 'is-ok' : 'is-no') + '">' + (r.v >= team ? 'At or above' : 'Below') + '</span>', r.v, max, m[2](r.v))).join(''));
      }).join('') : empty('No team shifts in this period.'));
  }

  // ---------- talk time ----------
  function talk(S){
    const l = S.calls.filter(x => Number(x.talk_sec) > 0);
    if (!l.length) return empty('Talk time shows here once calls are logged with it on the calling queue.');
    const rows = BUCKETS.map(b => { const c = l.filter(x => x.talk_sec >= b[0] && x.talk_sec < b[1]); return { label:b[2], n:c.length, ap:c.filter(x => x.outcome === 'Appointment set').length }; });
    const maxN = Math.max(...rows.map(r => r.n), 1), maxR = Math.max(...rows.map(r => r.n ? r.ap / r.n : 0), 0.01);
    return card('How long calls last', 'Last 90 days', rows.map(r => line(r.label, r.n, maxN, n0(r.n))).join('')) +
      card('Talk time against appointments', '', rows.map(r => line(r.label, r.n ? r.ap / r.n : 0, maxR, pct(r.ap, r.n))).join('') +
        '<p class="p-hint">The share of calls of each length that ended with an appointment set. Talk time runs from the tap on Call until the call is logged.</p>');
  }

  const VIEWS = { pace, days, months, reps, talk };
  V.trends = { title:'Number trends', sec:'owner', async open(el, ok){
    if (!isOwner()) { el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return; }
    const part = location.hash.split('/')[1];
    const tab = VIEWS[part] ? part : 'pace';
    const body = PX.page(el, 'Numbers', 'Number trends', 'Forecast, pacing, best days, monthly and yearly comparisons, rep averages and talk time.');
    const S = { shifts:[], deals:[], calls:[], goals:[], metric:'appointments', period:30, note:'' };
    const need = [];
    const t = today();
    if (tab === 'talk') need.push(all(() => db().from('portal_call_log').select('id,outcome,talk_sec,at').gte('at', addDays(t, -90) + 'T00:00:00Z').order('at').order('id')).then(r => { S.calls = r.data || []; return r; }));
    else need.push(shifts(tab === 'months' ? (+t.slice(0, 4) - 1) + '-01-01' : addDays(t, -100)).then(r => { S.shifts = r.data || []; return r; }));
    if (tab === 'months') need.push(all(() => db().from('deals').select('id,stage,created_at,contract_on,closed_on').order('id')).then(r => { S.deals = r.data || []; return r; }));
    const loadGoals = async () => { const r = await q(db().from('me_book').select('id,title,num').eq('kind', 'goal').in('title', ['appts-month', 'dials-month'])); S.goals = r.data || []; return r; };
    if (tab === 'pace') need.push(loadGoals());
    const res = await Promise.all(need);
    if (!ok()) return;
    const bad = res.find(r => r.error); if (bad) { body.innerHTML = failed(bad.error); return; }
    const draw = () => {
      body.innerHTML = '<nav class="l6-tabs" aria-label="Sections">' + TABS.map(x => '<a class="p-btn' + (x[0] === tab ? '' : ' is-ghost') + '" href="#trends/' + x[0] + '"' + (x[0] === tab ? ' aria-current="page"' : '') + '>' + x[1] + '</a>').join('') + '</nav>' +
        '<p class="p-hint" role="status">' + esc(S.note) + '</p>' + VIEWS[tab](S);
      widths(body);
    };
    draw();
    body.addEventListener('change', e => {
      if (e.target.id === 'l6Metric') { S.metric = e.target.value; draw(); }
      if (e.target.id === 'l6Period') { S.period = +e.target.value; draw(); }
    });
    body.addEventListener('submit', async e => {
      const f = e.target.closest('[data-l6-goal]'); if (!f) return;
      e.preventDefault();
      const key = f.dataset.l6Goal, num = +f.elements.num.value, have = S.goals.find(x => x.title === key);
      if (!(num > 0)) return;
      const r = await q(have ? db().from('me_book').update({ num }).eq('id', have.id) : db().from('me_book').insert({ kind:'goal', day:today(), title:key, num }));
      S.note = r.error ? 'Couldn’t save it. Try again.' : 'Saved.';
      if (!r.error) await loadGoals();
      draw();
    });
  } };
})();
