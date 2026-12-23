// Lane 6 batch 9 (Dec 22 2026), Clients (Amr only): #clientpulse.
//   health        a score per client from targets, payments and feedback, with a warning after two missed weeks
//   goals         agreed weekly goals against what was done
//   satisfaction  how the monthly feedback scores move
//   report        a month or a quarter in printable pages with charts
// Plus a warning on the home page. Read only: client_targets_report(), portal_client_report(), invoices, client_feedback.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { esc, safe, isOwner, fmtDay, usd, card, empty, failed, bar, widths, table, tr } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => PX.T().db;
  const q = p => safe(p);
  const nyToday = () => new Intl.DateTimeFormat('en-CA', { timeZone:'America/New_York', year:'numeric', month:'2-digit', day:'2-digit' }).format(new Date());
  const date = iso => new Date(iso + 'T12:00:00Z');
  const addDays = (iso, n) => { const d = date(iso); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const monday = iso => addDays(iso, -((date(iso).getUTCDay() + 6) % 7));
  const n0 = v => (Math.round((Number(v) || 0) * 10) / 10).toLocaleString('en-US');
  const short = d => fmtDay(d, { month:'short', day:'numeric' });
  const monthName = m => fmtDay(m + '-01', { month:'long', year:'numeric' });
  const sel = (id, label, list, cur) => '<select id="' + id + '" class="px-range" aria-label="' + label + '">' + list.map(o => '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(cur) ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>';
  const line = (label, v, max, side) => '<div class="p-row l6-bar"><span>' + label + '</span>' + bar(v, max || 1) + '<b>' + side + '</b></div>';
  const tile = (v, label) => '<div class="p-tile"><b>' + esc(v) + '</b><span>' + label + '</span></div>';

  // target column, report column, label
  const KPI = [['weekly_hours', 'hours', 'Hours'], ['weekly_dials', 'dials', 'Dials'], ['weekly_conversations', 'conversations', 'Conversations'], ['weekly_appointments', 'appointments', 'Appointments'], ['weekly_offers', 'offers', 'Offers']];

  async function companies(){
    const [c, d] = await Promise.all([q(db().from('companies').select('id,name').order('name')), q(db().from('client_details').select('company_id,status'))]);
    if (c.error) return c;
    const past = new Set((d.data || []).filter(x => x.status === 'past').map(x => x.company_id));
    return { data:(c.data || []).filter(x => !past.has(x.id)) };
  }

  // The last completed weeks, newest first, each with team totals. A week counts from the day the targets were agreed.
  // With per-rep targets every rep who worked has to reach them.
  function weeksOf(report, count){
    const tg = report && report.targets; if (!tg) return [];
    const thisWeek = monday(nyToday()), out = [];
    for (let i = 1; i <= count; i++) {
      const week = addDays(thisWeek, -7 * i);
      if (tg.agreed_on && addDays(week, 6) < tg.agreed_on) break;
      const rows = (report.weeks || []).filter(w => String(w.week).slice(0, 10) === week);
      const used = KPI.filter(k => tg[k[0]] != null);
      const units = tg.per === 'team' || !rows.length ? [rows.reduce((a, w) => { used.forEach(k => { a[k[1]] = (a[k[1]] || 0) + Number(w[k[1]] || 0); }); return a; }, {})] : rows;
      let hit = 0, of = 0;
      units.forEach(u => used.forEach(k => { of++; if (Number(u[k[1]] || 0) >= Number(tg[k[0]])) hit++; }));
      const totals = {}; used.forEach(k => { totals[k[1]] = rows.reduce((a, w) => a + Number(w[k[1]] || 0), 0); });
      out.push({ week, hit, of, totals, reps:rows.length });
    }
    return out;
  }
  const missedTwice = weeks => weeks.length >= 2 && weeks[0].hit < weeks[0].of && weeks[1].hit < weeks[1].of;

  async function targetData(cos){
    const t = await q(db().from('client_targets').select('company_id'));
    const has = new Set((t.data || []).map(x => x.company_id)), out = {};
    await Promise.all(cos.filter(c => has.has(c.id)).map(async c => { const r = await q(db().rpc('client_targets_report', { p_company:c.id, p_weeks:8 })); if (!r.error && r.data) out[c.id] = r.data; }));
    return out;
  }

  function score(co, S){
    const parts = [];
    const weeks = weeksOf(S.targets[co.id], 4);
    const of = weeks.reduce((a, w) => a + w.of, 0);
    if (of) parts.push(['Targets', 50, weeks.reduce((a, w) => a + w.hit, 0) / of * 100]);
    const bills = S.invoices.filter(i => i.company_id === co.id && i.status !== 'draft');
    const total = bills.reduce((a, i) => a + Number(i.amount || 0), 0);
    if (total) {
      const late = bills.filter(i => i.status !== 'paid' && i.sent_on && i.sent_on < addDays(nyToday(), -14)).reduce((a, i) => a + Number(i.amount || 0), 0);
      parts.push(['Payments', 25, (1 - late / total) * 100]);
    }
    const said = S.feedback.filter(f => f.company_id === co.id).sort((a, b) => String(b.month).localeCompare(String(a.month))).slice(0, 3);
    if (said.length) parts.push(['Feedback', 25, said.reduce((a, f) => a + Number(f.overall || 0), 0) / said.length / 5 * 100]);
    const w = parts.reduce((a, p) => a + p[1], 0);
    return { parts, value:w ? Math.round(parts.reduce((a, p) => a + p[1] * p[2], 0) / w) : null, risk:missedTwice(weeksOf(S.targets[co.id], 2)) };
  }

  const TABS = [['health', 'Health'], ['goals', 'Goals and actual'], ['satisfaction', 'Satisfaction'], ['report', 'Printable report']];
  const VIEWS = {
    health(S){
      const rows = S.cos.map(c => ({ c, s:score(c, S) })).sort((a, b) => (b.s.risk - a.s.risk) || ((a.s.value == null ? 101 : a.s.value) - (b.s.value == null ? 101 : b.s.value)));
      return (rows.length ? rows.map(({ c, s }) => card(c.name, s.value == null ? '' : '<span class="p-pill ' + (s.value >= 75 ? 'is-ok' : s.value >= 50 ? 'is-plain' : 'is-no') + '">' + s.value + ' / 100</span>',
          (s.risk ? '<p class="note"><b>Targets were missed two weeks in a row.</b></p>' : '') +
          (s.parts.length ? s.parts.map(p => line(p[0], p[2], 100, Math.round(p[2]) + '%')).join('') : empty('No targets, invoices or feedback yet.')))).join('') : empty('No clients yet.')) +
        '<p class="p-hint">Targets count for half, payments and feedback for a quarter each. A part with nothing to measure is left out. Targets use the last 4 full weeks; an invoice is late 14 days after it is sent.</p>';
    },
    goals(S){
      const cos = S.cos.filter(c => S.targets[c.id]);
      if (!cos.length) return empty('No client has targets yet.') + '<p class="p-hint"><a href="#clienttargets">Set client targets</a></p>';
      const co = cos.find(c => String(c.id) === S.co) || cos[0], rep = S.targets[co.id], tg = rep.targets || {};
      const weeks = weeksOf(rep, 8).reverse();
      return '<div class="px-tools">' + sel('l6Co', 'Client', cos.map(c => [c.id, c.name]), co.id) + '</div>' +
        KPI.filter(k => tg[k[0]] != null).map(k => {
          const goalOf = w => Number(tg[k[0]]) * (tg.per === 'team' ? 1 : Math.max(1, w.reps));
          const max = Math.max(1, ...weeks.map(w => Math.max(goalOf(w), w.totals[k[1]] || 0)));
          return card(k[2], '<span>Goal</span> ' + n0(tg[k[0]]) + ' <span>' + (tg.per === 'team' ? 'a week, team' : 'a week, each rep') + '</span>', weeks.map(w => { const got = w.totals[k[1]] || 0, goal = goalOf(w);
            return line(esc(short(w.week)), got, max, n0(got) + ' / ' + n0(goal) + (got >= goal ? ' ✓' : '')); }).join(''));
        }).join('') + (weeks.length ? '' : empty('No full week since the targets were agreed.'));
    },
    satisfaction(S){
      const cos = S.cos.filter(c => S.feedback.some(f => f.company_id === c.id));
      if (!cos.length) return empty('No feedback answers yet.') + '<p class="p-hint"><a href="#clientfeedback">Client feedback</a></p>';
      return cos.map(c => { const l = S.feedback.filter(f => f.company_id === c.id), by = {};
        l.forEach(f => { const m = String(f.month).slice(0, 7); (by[m] = by[m] || []).push(Number(f.overall || 0)); });
        const months = Object.keys(by).sort().slice(-12), avg = m => by[m].reduce((a, x) => a + x, 0) / by[m].length;
        const move = months.length > 1 ? avg(months[months.length - 1]) - avg(months[months.length - 2]) : null;
        return card(c.name, move == null ? '' : '<span class="p-pill ' + (move < 0 ? 'is-no' : 'is-ok') + '">' + (move > 0 ? '+' : '') + n0(move) + '</span>', months.map(m => line(esc(monthName(m)), avg(m), 5, n0(avg(m)) + ' / 5')).join('')); }).join('');
    },
    report(S){
      if (!S.cos.length) return empty('No clients yet.');
      const d = S.report, t = d && d.totals;
      const tools = '<div class="px-tools l6-noprint">' + sel('l6Co', 'Client', S.cos.map(c => [c.id, c.name]), S.co) + sel('l6Span', 'Length', [['month', 'One month'], ['quarter', 'Quarter, last 3 months']], S.span) + sel('l6End', 'Ending', S.months.map(m => [m, monthName(m)]), S.end) + '</div>';
      if (!d) return tools + '<p class="p-card p-empty">Couldn’t build this report. Try again.</p>';
      const slide = (title, inner) => '<section class="p-card l6-slide"><div class="p-card-head"><h2>' + title + '</h2><span>' + esc((S.cos.find(c => String(c.id) === String(S.co)) || {}).name || '') + '</span></div>' + inner + '</section>';
      const weeks = {};
      (d.days || []).forEach(x => { const w = monday(String(x.day).slice(0, 10)), o = weeks[w] = weeks[w] || { dials:0, appointments:0, hours:0 }; o.dials += Number(x.dials || 0); o.appointments += Number(x.appointments || 0); o.hours += Number(x.hours || 0); });
      const keys = Object.keys(weeks).sort(), chart = (title, k) => slide(title, keys.length ? keys.map(w => line(esc(short(w)), weeks[w][k], Math.max(1, ...keys.map(x => weeks[x][k])), n0(weeks[w][k]))).join('') + '<p class="p-hint">By week, starting on the date shown.</p>' : empty('No shifts in this period.'));
      const said = S.feedback.filter(f => String(f.company_id) === String(S.co) && String(f.month).slice(0, 10) >= S.from && String(f.month).slice(0, 10) <= S.to);
      return tools + '<div class="px-tools l6-noprint"><button type="button" class="p-btn" data-l6-print>Print or save as PDF</button></div>' +
        slide(S.span === 'quarter' ? 'Quarterly business review' : 'Monthly report', '<p>' + esc(short(S.from) + ' – ' + fmtDay(S.to, { month:'short', day:'numeric', year:'numeric' })) + '</p><div class="p-tiles">' + tile(n0(t.hours), 'hours') + tile(n0(t.dials), 'dials') + tile(n0(t.conversations), 'conversations') + tile(n0(t.appointments), 'appointments set') + '</div>') +
        chart('Appointments', 'appointments') + chart('Dials', 'dials') + chart('Hours', 'hours') +
        slide('By rep', (d.reps || []).length ? table(['Rep', 'Hours', 'Dials', 'Conversations', 'Appointments'], d.reps.map(x => tr([esc(x.name), n0(x.hours), n0(x.dials), n0(x.conversations), n0(x.appointments)]))) : empty('No shifts in this period.')) +
        (said.length ? slide('Your feedback to us', said.map(f => '<p><b>' + esc(monthName(String(f.month).slice(0, 7))) + ': ' + esc(f.overall) + ' / 5</b>' + (f.liked ? '<br>' + esc(f.liked) : '') + (f.improve ? '<br>' + esc(f.improve) : '') + '</p>').join('')) : '') +
        (t.billed != null ? slide('Billing', '<p><span>Billed in this period:</span> <b>' + usd(t.billed) + '</b></p>') : '') +
        '<p class="p-hint l6-noprint">Read it through before you send it. Nothing is sent from here.</p>';
    }
  };

  V.clientpulse = { title:'Client pulse', sec:'owner', async open(el, ok){
    if (!isOwner()) { el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return; }
    const part = location.hash.split('/')[1];
    const tab = VIEWS[part] ? part : 'health';
    const body = PX.page(el, 'Clients', 'Client pulse', 'How each client is doing: health, goals, satisfaction, and a report you can print.');
    // Printing a report leaves out the portal's own heading, so the pages can go to the client
    if (tab === 'report') body.parentNode.classList.add('l6-clientreport');
    const c = await companies();
    if (!ok()) return;
    if (c.error) { body.innerHTML = failed(c.error); return; }
    const months = []; { const d = date(nyToday().slice(0, 8) + '01'); for (let i = 0; i < 12; i++) { months.push(d.toISOString().slice(0, 7)); d.setUTCMonth(d.getUTCMonth() - 1); } }
    const S = { cos:c.data, targets:{}, invoices:[], feedback:[], co:c.data[0] ? String(c.data[0].id) : '', span:'month', months, end:months[1], report:null };
    const need = [];
    if (tab === 'health' || tab === 'goals') need.push(targetData(S.cos).then(x => { S.targets = x; }));
    if (tab === 'health') need.push(q(db().from('invoices').select('company_id,status,amount,sent_on').order('created_at', { ascending:false }).limit(1000)).then(r => { S.invoices = r.data || []; }));
    if (tab !== 'goals') need.push(q(db().from('client_feedback').select('company_id,month,overall,liked,improve').order('month', { ascending:false }).limit(500)).then(r => { S.feedback = r.data || []; }));
    await Promise.all(need);
    let turn = 0;
    async function loadReport(){
      const end = date(S.end + '-01'), start = date(S.end + '-01');
      start.setUTCMonth(start.getUTCMonth() - (S.span === 'quarter' ? 2 : 0)); end.setUTCMonth(end.getUTCMonth() + 1); end.setUTCDate(0);
      S.from = start.toISOString().slice(0, 10); S.to = end.toISOString().slice(0, 10);
      const mine = ++turn, r = await q(db().rpc('portal_client_report', { p_company:+S.co, p_from:S.from, p_to:S.to }));
      if (mine === turn) S.report = r.error ? null : r.data;
    }
    if (tab === 'report' && S.co) await loadReport();
    if (!ok()) return;
    const draw = () => {
      body.innerHTML = '<nav class="l6-tabs l6-noprint" aria-label="Sections">' + TABS.map(x => '<a class="p-btn' + (x[0] === tab ? '' : ' is-ghost') + '" href="#clientpulse/' + x[0] + '"' + (x[0] === tab ? ' aria-current="page"' : '') + '>' + x[1] + '</a>').join('') + '</nav>' + VIEWS[tab](S);
      widths(body);
    };
    draw();
    body.addEventListener('click', e => { if (!e.target.closest('[data-l6-print]')) return; window.print(); });
    body.addEventListener('change', async e => {
      const t = e.target;
      if (t.id === 'l6Co') S.co = t.value; else if (t.id === 'l6Span') S.span = t.value; else if (t.id === 'l6End') S.end = t.value; else return;
      if (tab === 'report') await loadReport();
      if (ok()) draw();
    });
  } };

  // ---------- home warning ----------
  let busy = false, checked = null;
  async function homeCard(){
    if (busy || !isOwner() || !['', '#admin', '#home'].includes(location.hash)) return;
    const wrap = document.querySelector('#pView:not([hidden]) #pViewBody .p-wrap');
    if (!wrap || wrap.querySelector('.l6-risk') || !wrap.children.length || wrap.querySelector('.p-loading, .px-loading')) return;
    busy = true;
    // Worked out once in ten minutes, so moving around the portal does not ask again
    if (!checked || Date.now() - checked.at > 6e5) {
      const c = await companies(), t = c.error ? {} : await targetData(c.data);
      checked = { at:Date.now(), names:(c.data || []).filter(x => t[x.id] && missedTwice(weeksOf(t[x.id], 2))).map(x => x.name) };
    }
    busy = false;
    if (!wrap.isConnected || wrap.querySelector('.l6-risk')) return;
    const box = document.createElement('section'); box.className = 'l6-risk'; box.classList.add('p-card');
    if (!checked.names.length) box.hidden = true;
    else box.innerHTML = '<div class="p-card-head"><h2>Targets missed two weeks in a row</h2><a href="#clientpulse">Open</a></div><p>' + checked.names.map(esc).join(', ') + '</p>';
    wrap.appendChild(box);
  }
  let timer = 0;
  new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(homeCard, 700); }).observe(document.body, { childList:true, subtree:true });
})();
