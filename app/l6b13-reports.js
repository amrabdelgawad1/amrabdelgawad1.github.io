// Lane 6 batch 13 (Dec 23 2026). Amr only, no new database objects (saved in me_book, kind 'goal').
//   #myreports         build a report from shifts: pick columns, drag them into order, save it, download it,
//                      and ask to be reminded every week or month. The reminder is on the home page; nothing is sent.
//   #myreports/alerts  weekly numbers with a line: a warning here and on the home page when last week crossed it.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { esc, safe, isOwner, fmtDay, usd, card, empty, failed, table, tr } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => PX.T().db;
  const q = p => safe(p);
  const nyToday = () => new Intl.DateTimeFormat('en-CA', { timeZone:'America/New_York', year:'numeric', month:'2-digit', day:'2-digit' }).format(new Date());
  const date = iso => new Date(iso + 'T12:00:00Z');
  const addDays = (iso, n) => { const d = date(iso); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const monday = iso => addDays(iso, -((date(iso).getUTCDay() + 6) % 7));
  const n0 = v => (Math.round((Number(v) || 0) * 10) / 10).toLocaleString('en-US');
  const short = d => fmtDay(d, { month:'short', day:'numeric' });
  const ar = s => document.documentElement.lang === 'ar' && window.AppLang && window.AppLang.AR[s] || s;

  const GROUPS = [['rep', 'Rep'], ['client', 'Client'], ['week', 'Week'], ['month', 'Month']];
  const COLS = { hours:'Hours', dials:'Dials', conversations:'Conversations', offers:'Offers', appointments:'Appointments', per100:'Appointments per 100 dials', perhour:'Dials per hour', shifts:'Shifts' };
  const SPANS = [['30', 'Last 30 days'], ['90', 'Last 90 days'], ['365', 'Last 12 months']];
  const EVERY = [['', 'No reminder'], ['weekly', 'Every week'], ['monthly', 'Every month']];
  const METRICS = { dials:'Dials', conversations:'Conversations', appointments:'Appointments', offers:'Offers', hours:'Hours', spent:'Money spent, $' };

  async function all(make){
    let out = [];
    for (let from = 0; from < 20000; from += 1000) { const r = await q(make().range(from, from + 999)); if (r.error) return r; out = out.concat(r.data || []); if (!r.data || r.data.length < 1000) break; }
    return { data:out };
  }
  const shifts = from => all(() => db().from('shifts').select('id,name,owner,company_id,shift_date,work_seconds,dials,conversations,offers,appointments').gte('shift_date', from).order('id'));
  const saved = () => q(db().from('me_book').select('id,title,num,body').eq('kind', 'goal').limit(500));
  const reports = list => list.filter(x => String(x.title).startsWith('report:')).map(x => { let d = {}; try { d = JSON.parse(x.body || '{}'); } catch (e) {} return Object.assign(d, { id:x.id, name:x.title.slice(7) }); });
  const alerts = list => list.filter(x => /^kpi:[a-z]+:(below|above)$/.test(x.title)).map(x => { const [, metric, dir] = x.title.split(':'); return { id:x.id, metric, dir, num:Number(x.num) }; }).filter(a => METRICS[a.metric]);
  const due = r => r.every === 'weekly' ? (r.seen || '') < monday(nyToday()) : r.every === 'monthly' ? (r.seen || '') < nyToday().slice(0, 8) + '01' : false;

  function build(rows, group, cols, names){
    const by = new Map();
    rows.filter(s => !s.owner && s.shift_date >= names.from).forEach(s => {
      const key = group === 'rep' ? s.name || 'Unknown' : group === 'client' ? names.co.get(s.company_id) || 'No client' : group === 'week' ? monday(s.shift_date) : s.shift_date.slice(0, 7);
      const o = by.get(key) || { key, hours:0, dials:0, conversations:0, offers:0, appointments:0, shifts:0 };
      o.hours += Number(s.work_seconds || 0) / 3600; o.shifts++;
      ['dials', 'conversations', 'offers', 'appointments'].forEach(k => { o[k] += Number(s[k] || 0); });
      by.set(key, o);
    });
    const out = [...by.values()];
    out.forEach(o => { o.per100 = o.dials ? o.appointments / o.dials * 100 : 0; o.perhour = o.hours ? o.dials / o.hours : 0; });
    out.sort(group === 'week' || group === 'month' ? (a, b) => a.key.localeCompare(b.key) : (a, b) => (b[cols[0]] || 0) - (a[cols[0]] || 0));
    return out;
  }
  const label = (group, key) => group === 'week' ? short(key) : group === 'month' ? fmtDay(key + '-01', { month:'long', year:'numeric' }) : key;

  async function weekValues(){
    const from = addDays(monday(nyToday()), -7), to = addDays(from, 6);
    const [s, c, fx] = await Promise.all([shifts(from),
      q(db().from('cash_entries').select('amount,currency,fx_rate,entry_date,personal').eq('kind', 'expense').gte('entry_date', from).lte('entry_date', to).limit(2000)),
      q(db().from('fx_rates').select('rate').order('from_date', { ascending:false }).limit(1))]);
    const out = { from };
    if (!s.error) { const l = s.data.filter(x => !x.owner && x.shift_date >= from && x.shift_date <= to); ['dials', 'conversations', 'appointments', 'offers'].forEach(k => { out[k] = l.reduce((a, x) => a + Number(x[k] || 0), 0); }); out.hours = l.reduce((a, x) => a + Number(x.work_seconds || 0) / 3600, 0); }
    if (!c.error) { const latest = Number(fx.data && fx.data[0] && fx.data[0].rate) || 0; out.spent = (c.data || []).filter(e => !e.personal && e.entry_date >= from && e.entry_date <= to).reduce((a, e) => { const r = Number(e.fx_rate) || latest; return a + (e.currency === 'EGP' ? (r ? Number(e.amount) / r : 0) : Number(e.amount) || 0); }, 0); }
    return out;
  }
  const crossed = (a, w) => w[a.metric] != null && (a.dir === 'below' ? w[a.metric] < a.num : w[a.metric] > a.num);
  const value = (m, v) => m === 'spent' ? usd(v) : n0(v);
  const alertLine = (a, w) => '<b>' + METRICS[a.metric] + '</b> <span>' + (a.dir === 'below' ? 'below' : 'above') + '</span> ' + value(a.metric, a.num) + ' · <span>Last week:</span> ' + (w[a.metric] == null ? '–' : value(a.metric, w[a.metric]));

  V.myreports = { title:'Reports and alerts', sec:'owner', async open(el, ok){
    if (!isOwner()) { el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return; }
    const tab = location.hash.split('/')[1] === 'alerts' ? 'alerts' : 'build';
    const body = PX.page(el, 'Numbers', 'Reports and alerts', 'Build a report from the team’s shifts, and get a warning when a weekly number crosses your line.');
    const nav = '<nav class="l6-tabs" aria-label="Sections">' + [['build', 'Report builder'], ['alerts', 'Number alerts']].map(x => '<a class="p-btn' + (x[0] === tab ? '' : ' is-ghost') + '" href="#myreports/' + x[0] + '"' + (x[0] === tab ? ' aria-current="page"' : '') + '>' + x[1] + '</a>').join('') + '</nav>';
    const sel = (id, name, list, cur) => '<label class="l6-when"><span>' + name + '</span><select id="' + id + '">' + list.map(o => '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(cur) ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select></label>';
    const say = t => { const m = body.querySelector('[data-l6-msg]'); if (m) m.textContent = ar(t); };
    const store = async (title, row, id) => q(id ? db().from('me_book').update(row).eq('id', id) : db().from('me_book').insert(Object.assign({ kind:'goal', title, day:nyToday() }, row)));
    let list = [];
    const reload = async () => { const r = await saved(); if (!r.error) list = r.data || []; return r; };
    const first = await reload();
    if (!ok()) return;
    if (first.error) { body.innerHTML = failed(first.error); return; }

    if (tab === 'alerts') {
      const w = await weekValues();
      if (!ok()) return;
      const draw = msg => {
        const l = alerts(list);
        body.innerHTML = nav + card('Your lines', '', (l.length ? l.map(a => '<div class="p-row l6-row"><span class="l6-grow">' + alertLine(a, w) + (crossed(a, w) ? ' <span class="p-pill is-no">Crossed</span>' : '') + '</span><button type="button" class="p-btn is-ghost" data-l6-del="' + a.id + '">Delete</button></div>').join('') : empty('No lines set yet.')) +
          '<form class="l6-form" data-l6-alert>' + sel('l6Metric', 'Weekly number', Object.entries(METRICS), 'appointments') + sel('l6Dir', 'Warn me when it is', [['below', 'below'], ['above', 'above']], 'below') +
          '<label class="l6-when"><span>This line</span><input id="l6Num" type="number" min="0" step="any" required></label><button class="p-btn" type="submit">Save</button></form>' +
          '<p class="p-hint" role="status" data-l6-msg>' + esc(msg || '') + '</p><p class="p-hint">Checked against the last full week, Monday to Sunday. The warning shows here and on your home page.</p>');
      };
      draw();
      body.addEventListener('submit', async e => {
        e.preventDefault();
        const metric = body.querySelector('#l6Metric').value, dir = body.querySelector('#l6Dir').value, v = body.querySelector('#l6Num').value;
        if (v === '' || Number(v) < 0) return say('Fill in the form first.');
        const title = 'kpi:' + metric + ':' + dir, old = list.find(x => x.title === title);
        const x = await store(title, { num:Number(v) }, old && old.id);
        if (x.error) return say('Couldn’t save it. Try again.');
        await reload(); checked = null; if (ok()) draw(ar('Saved.'));
      });
      body.addEventListener('click', async e => {
        const b = e.target.closest('[data-l6-del]'); if (!b) return;
        const x = await q(db().from('me_book').delete().eq('id', b.dataset.l6Del));
        if (x.error) return say('Couldn’t delete it.');
        await reload(); checked = null; if (ok()) draw();
      });
      return;
    }

    const from365 = addDays(nyToday(), -365);
    const [s, c] = await Promise.all([shifts(from365), q(db().from('companies').select('id,name'))]);
    if (!ok()) return;
    if (s.error) { body.innerHTML = failed(s.error); return; }
    const co = new Map((c.data || []).map(x => [x.id, x.name]));
    const S = { name:'', group:'rep', span:'30', every:'', cols:['hours', 'dials', 'appointments'] };
    const rows = () => build(s.data, S.group, S.cols, { co, from:addDays(nyToday(), -Number(S.span)) });
    const draw = msg => {
      const l = rows();
      body.innerHTML = nav + card('Saved reports', '', reports(list).length ? reports(list).map(r => '<div class="p-row l6-row"><span class="l6-grow"><b>' + esc(r.name) + '</b>' + (due(r) ? ' <span class="p-pill is-no">Due</span>' : '') + '</span><span class="l6-acts"><button type="button" class="p-btn is-ghost" data-l6-open="' + r.id + '">Open</button><button type="button" class="p-btn is-ghost" data-l6-del="' + r.id + '">Delete</button></span></div>').join('') : empty('None saved yet.')) +
        card('Build', '', '<div class="l6-form">' + sel('l6Group', 'One row per', GROUPS, S.group) + sel('l6Span', 'Period', SPANS, S.span) + '</div>' +
          '<p class="p-hint">Columns, in order. Drag to move them, or use the arrows.</p><ul class="l6-cols">' + S.cols.map((k, i) => '<li draggable="true" data-col="' + k + '"><span>' + COLS[k] + '</span><button type="button" class="p-btn is-ghost" data-l6-move="-1" data-i="' + i + '" aria-label="Move up"' + (i ? '' : ' disabled') + '>↑</button><button type="button" class="p-btn is-ghost" data-l6-move="1" data-i="' + i + '" aria-label="Move down"' + (i < S.cols.length - 1 ? '' : ' disabled') + '>↓</button><button type="button" class="p-btn is-ghost" data-l6-drop="' + k + '" aria-label="Remove">×</button></li>').join('') + '</ul>' +
          '<div class="px-tools">' + Object.keys(COLS).filter(k => !S.cols.includes(k)).map(k => '<button type="button" class="p-btn is-ghost" data-l6-add="' + k + '">+ ' + COLS[k] + '</button>').join('') + '</div>' +
          '<div class="l6-form"><label class="l6-when"><span>Report name</span><input id="l6Name" maxlength="80" value="' + esc(S.name) + '"></label>' + sel('l6Every', 'Remind me', EVERY, S.every) + '<button type="button" class="p-btn" data-l6-save>Save report</button><button type="button" class="p-btn is-ghost" data-l6-csv>Download CSV</button></div><p class="p-hint" role="status" data-l6-msg>' + esc(msg || '') + '</p>') +
        card('Result', String(l.length), l.length && S.cols.length ? table([GROUPS.find(g => g[0] === S.group)[1]].concat(S.cols.map(k => COLS[k])), l.map(o => tr(['<b>' + esc(label(S.group, o.key)) + '</b>'].concat(S.cols.map(k => n0(o[k])))))) : empty(S.cols.length ? 'No shifts in this period.' : 'Add a column.'));
    };
    draw();
    const move = (from, to) => { if (to < 0 || to >= S.cols.length || from < 0) return; S.cols.splice(to, 0, S.cols.splice(from, 1)[0]); draw(); };
    body.addEventListener('input', e => { if (e.target.id === 'l6Name') S.name = e.target.value; });
    body.addEventListener('change', e => {
      const k = { l6Group:'group', l6Span:'span', l6Every:'every' }[e.target.id]; if (!k) return;
      S[k] = e.target.value; draw();
    });
    let dragged = '';
    body.addEventListener('dragstart', e => { const li = e.target.closest && e.target.closest('[data-col]'); if (li) { dragged = li.dataset.col; e.dataTransfer.setData('text/plain', dragged); } });
    body.addEventListener('dragover', e => { if (dragged && e.target.closest('[data-col]')) e.preventDefault(); });
    body.addEventListener('drop', e => { const li = e.target.closest('[data-col]'); if (!li || !dragged) return; e.preventDefault(); const d = dragged; dragged = ''; move(S.cols.indexOf(d), S.cols.indexOf(li.dataset.col)); });
    body.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.l6Add) { S.cols.push(b.dataset.l6Add); return draw(); }
      if (b.dataset.l6Drop) { S.cols = S.cols.filter(k => k !== b.dataset.l6Drop); return draw(); }
      if (b.dataset.l6Move) return move(+b.dataset.i, +b.dataset.i + +b.dataset.l6Move);
      if (b.dataset.l6Open) {
        const r = reports(list).find(x => String(x.id) === b.dataset.l6Open); if (!r) return;
        Object.assign(S, { name:r.name, group:GROUPS.some(g => g[0] === r.group) ? r.group : 'rep', span:r.span || '30', every:r.every || '', cols:(r.cols || []).filter(k => COLS[k]) });
        draw();
        // opening it clears the reminder
        await store('', { body:JSON.stringify({ group:S.group, span:S.span, every:S.every, cols:S.cols, seen:nyToday() }) }, r.id);
        await reload(); checked = null; if (ok()) draw();
        return;
      }
      if (b.dataset.l6Del) {
        if (!window.confirm(ar('Delete this entry?'))) return;
        const x = await q(db().from('me_book').delete().eq('id', b.dataset.l6Del));
        if (x.error) return say('Couldn’t delete it.');
        await reload(); checked = null; return draw();
      }
      if ('l6Save' in b.dataset) {
        const name = S.name.trim(); if (!name || !S.cols.length) return say('Name it and add a column first.');
        const title = 'report:' + name, old = list.find(x => x.title === title);
        const x = await store(title, { body:JSON.stringify({ group:S.group, span:S.span, every:S.every, cols:S.cols, seen:nyToday() }) }, old && old.id);
        if (x.error) return say('Couldn’t save it. Try again.');
        await reload(); checked = null; if (ok()) draw(ar('Saved.'));
        return;
      }
      if ('l6Csv' in b.dataset) {
        const cell = v => { let t = String(v); if (/^[=+\-@]/.test(t)) t = "'" + t; return '"' + t.replace(/"/g, '""') + '"'; };
        const out = [[GROUPS.find(g => g[0] === S.group)[1]].concat(S.cols.map(k => COLS[k]))].concat(rows().map(o => [label(S.group, o.key)].concat(S.cols.map(k => Math.round(o[k] * 100) / 100))));
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + out.map(r => r.map(cell).join(',')).join('\r\n')], { type:'text/csv' })); a.download = 'report.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      }
    });
  } };

  // ---------- home: crossed lines and reports that are due ----------
  let busy = false, checked = null;
  async function homeCard(){
    if (busy || !isOwner() || !['', '#admin', '#home'].includes(location.hash)) return;
    const wrap = document.querySelector('#pView:not([hidden]) #pViewBody .p-wrap');
    if (!wrap || wrap.querySelector('.l6-kpi') || !wrap.children.length || wrap.querySelector('.p-loading, .px-loading')) return;
    busy = true;
    if (!checked || Date.now() - checked.at > 6e5) {
      const r = await saved(), list = r.error ? [] : r.data || [], lines = alerts(list);
      const w = lines.length ? await weekValues() : {};
      checked = { at:Date.now(), w, hit:lines.filter(a => crossed(a, w)), due:reports(list).filter(due) };
    }
    busy = false;
    if (!wrap.isConnected || wrap.querySelector('.l6-kpi')) return;
    const box = document.createElement('section'); box.className = 'l6-kpi'; box.classList.add('p-card');
    if (!checked.hit.length && !checked.due.length) box.hidden = true;
    else box.innerHTML = '<div class="p-card-head"><h2>Numbers and reports</h2><a href="#myreports' + (checked.hit.length ? '/alerts' : '') + '">Open</a></div>' +
      checked.hit.map(a => '<div class="p-row l6-row"><span class="l6-grow">' + alertLine(a, checked.w) + '</span></div>').join('') +
      checked.due.map(r => '<div class="p-row l6-row"><span class="l6-grow"><span>Report due:</span> <b>' + esc(r.name) + '</b></span></div>').join('');
    wrap.appendChild(box);
  }
  let timer = 0;
  new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(homeCard, 700); }).observe(document.body, { childList:true, subtree:true });
})();
