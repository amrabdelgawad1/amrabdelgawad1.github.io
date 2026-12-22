// Lane 9 batch 1: Own wholesaling company (#company, Amr only).
// Tabs: #company/profile, markets, plan, budget, team, kpis, meetings, vendors, legal, payouts.
// Database: co_items (owner only, is_tracker_admin()); one row per record, "area" says what it is.
// Reads deals (readable columns only), deal_fees, county_market, county_cash, contract_states, buyers,
// w1_lead_spend, call_events, members, biz_contacts. Meeting actions can become portal_tasks. Nothing is sent or paid.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, $, esc, safe, isOwner, isoDay, fmtDay, usd, num, plural, card, empty, loading, failed, pill, f, opt, table, tr, bar, widths, say, errText } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const uid = () => (T().user || {}).id;

  // ---------- shared helpers (also used by l9b1-tc.js) ----------
  const day = d => d ? fmtDay(d, { month:'short', day:'numeric', year:'numeric' }) : '–';
  const monthName = m => fmtDay(m + '-01', { month:'long', year:'numeric' });
  const thisMonth = () => isoDay(new Date()).slice(0, 7);
  const addDays = (iso, n) => { const d = new Date(iso + 'T12:00'); d.setDate(d.getDate() + n); return isoDay(d); };
  const lineBreaks = t => esc(t || '').replace(/\n/g, '<br>');
  const dealName = d => [d.kind === 'house' ? 'House' : d.kind === 'land' ? 'Land' : 'Deal', d.acreage ? d.acreage + ' ac' : '', d.county, d.state].filter(Boolean).join(' · ');
  const tile = (v, k, s) => '<div class="p-tile"><b>' + v + '</b><span>' + esc(k) + '</span>' + (s ? '<small>' + s + '</small>' : '') + '</div>';
  const items = areas => safe(db().from('co_items').select('*').in('area', [].concat(areas)).order('created_at').limit(1000));
  const saveItem = (area, data, id, dealId) => id
    ? safe(db().from('co_items').update({ data, updated_at:new Date().toISOString() }).eq('id', id).select('id').single())
    : safe(db().from('co_items').insert(Object.assign({ area, data }, dealId ? { deal_id:dealId } : {})).select('id').single());
  function removeItem(btn, id, after){
    const run = () => safe(db().from('co_items').delete().eq('id', id));
    const row = btn.closest('tr, .l9-row, .p-card');
    if (!window.PortalUI || !window.PortalUI.undo) { if (btn.dataset.sure !== '1') { btn.dataset.sure = '1'; btn.textContent = 'Sure?'; return; } run().then(after); return; }
    window.PortalUI.undo({ text:'Removed.', hide:() => { row.hidden = true; }, restore:() => { row.hidden = false; }, commit:run, done:after });
  }
  const acts = id => '<span class="l9-acts"><button type="button" class="p-btn is-ghost" data-edit="' + id + '">Edit</button><button type="button" class="p-btn is-ghost" data-del="' + id + '">Delete</button></span>';
  const input = (x, v) => {
    const id = 'l9f_' + x.k;
    if (x.type === 'select') return '<select id="' + id + '">' + x.options.map(o => opt(o[0], o[1], String(v ?? x.def ?? '') === String(o[0]))).join('') + '</select>';
    if (x.type === 'area') return '<textarea id="' + id + '" rows="' + (x.rows || 3) + '" maxlength="' + (x.max || 4000) + '">' + esc(v || '') + '</textarea>';
    const t = x.type || 'text';
    return '<input type="' + t + '" id="' + id + '" value="' + esc(v ?? x.def ?? '') + '"' + (t === 'number' ? ' step="any" min="0"' : ' maxlength="' + (x.max || 200) + '" autocomplete="off"') + (x.list ? ' list="' + x.list + '"' : '') + '>';
  };
  const formHtml = (fields, data, label) => '<form class="px-form" id="l9Form" novalidate>' + fields.map(x => f(x.label, input(x, data && data[x.k]), x.wide ? 'px-wide' : '')).join('') +
    '<button class="p-btn" type="submit">' + esc(label) + '</button><p class="p-empty" id="l9Msg" role="status"></p></form>';
  const readForm = fields => { const o = {}; fields.forEach(x => { const v = $('l9f_' + x.k).value.trim(); if (v === '') return; o[x.k] = x.type === 'number' ? Number(v) : v; }); return o; };
  // A list with an add form, edit (fills the form) and delete. cfg: { area, fields, addLabel, addTitle, required, list(rows) -> html, sort, extra(data) }
  function crud(el, cfg, rows, again){
    let editing = null;
    const sorted = cfg.sort ? rows.slice().sort(cfg.sort) : rows;
    el.innerHTML = (cfg.before || '') + '<div id="l9FormBox"></div>' + cfg.list(sorted) + (cfg.after || '');
    const draw = () => {
      $('l9FormBox').innerHTML = card(editing ? 'Edit' : cfg.addTitle, '', formHtml(cfg.fields, editing && editing.data, editing ? 'Save changes' : cfg.addLabel) + (editing ? '<button type="button" class="p-btn is-ghost" id="l9Cancel">Cancel</button>' : ''));
      $('l9Form').addEventListener('submit', async e => {
        e.preventDefault();
        const got = readForm(cfg.fields), missing = cfg.fields.find(x => x.req && got[x.k] === undefined);
        if (missing) return say('l9Msg', 'Fill the first field before saving.');
        const data = Object.assign({}, editing ? editing.data : {}, got);
        cfg.fields.forEach(x => { if (got[x.k] === undefined) delete data[x.k]; });
        if (cfg.extra) cfg.extra(data);
        say('l9Msg', 'Saving…');
        const r = await saveItem(cfg.area, data, editing && editing.id);
        if (r.error) return say('l9Msg', errText(r, 'Couldn’t save. Try again.'));
        again();
      });
      if (editing) $('l9Cancel').onclick = () => { editing = null; draw(); };
    };
    draw();
    el.onclick = e => {
      const ed = e.target.closest('[data-edit]'); if (ed) { editing = rows.find(r => String(r.id) === ed.dataset.edit); draw(); $('l9FormBox').scrollIntoView({ block:'start' }); return; }
      const d = e.target.closest('[data-del]'); if (d) return removeItem(d, +d.dataset.del, again);
      if (cfg.click) cfg.click(e);
    };
  }
  const tabsHtml = (base, tabs, cur) => '<nav class="l9-tabs" aria-label="Page sections">' + tabs.map(t => '<a href="#' + base + '/' + t[0] + '"' + (t[0] === cur ? ' aria-current="page"' : '') + '>' + esc(t[1]) + '</a>').join('') + '</nav>';
  window.L9 = { day, monthName, thisMonth, addDays, lineBreaks, dealName, tile, items, saveItem, removeItem, acts, formHtml, readForm, crud, tabsHtml };

  // ---------- tabs ----------
  const failedAny = (el, ...rs) => { const bad = rs.find(r => r && r.error); if (bad) el.innerHTML = failed(bad.error); return !!bad; };

  // Company profile
  const PROFILE = [
    { k:'name', label:'Company name' }, { k:'entity', label:'Entity type', type:'select', options:[['', 'Not chosen yet'], ['LLC', 'US LLC'], ['Corporation', 'Corporation'], ['Sole', 'Sole proprietor'], ['Egypt', 'Egyptian company'], ['Other', 'Other']] },
    { k:'state', label:'State or country of registration', max:60 }, { k:'formed', label:'Formed on', type:'date' },
    { k:'ein', label:'EIN status', type:'select', options:[['', 'Not applied'], ['Applied', 'Applied'], ['Issued', 'Issued']] },
    { k:'agent', label:'Registered agent' }, { k:'bank', label:'Bank name (never type account numbers here)', max:80 },
    { k:'phone', label:'Business phone', max:40 }, { k:'email', label:'Business email', type:'email' }, { k:'website', label:'Website', type:'url' },
    { k:'mailing', label:'Mailing address', type:'area', rows:2, max:400, wide:true }, { k:'notes', label:'Notes', type:'area', wide:true }
  ];
  async function profile(el, again){
    const r = await items('profile'); if (failedAny(el, r)) return;
    const row = (r.data || [])[0];
    el.innerHTML = card('Company profile', row ? '' : 'Not saved yet', formHtml(PROFILE, row && row.data, 'Save profile'));
    $('l9Form').addEventListener('submit', async e => {
      e.preventDefault(); say('l9Msg', 'Saving…');
      const x = await saveItem('profile', readForm(PROFILE), row && row.id);
      if (x.error) return say('l9Msg', errText(x, 'Couldn’t save. Try again.'));
      again();
    });
  }

  // Market selection board
  const SCORE = [['', 'Not scored'], [1, '1 (weak)'], [2, '2'], [3, '3'], [4, '4'], [5, '5 (strong)']];
  const FACTORS = [['buyers', 'Buyer demand', 3], ['supply', 'Deal supply', 2], ['price', 'Price fit', 1], ['law', 'Law friendliness', 2], ['room', 'Room from competition', 2]];
  const total = d => { let got = 0, of = 0; FACTORS.forEach(([k, , w]) => { if (d[k]) { got += +d[k] * w; of += 5 * w; } }); return of ? Math.round(got / of * 100) : null; };
  const countyKey = (s, c) => String(s || '').toUpperCase() + '|' + String(c || '').toLowerCase().replace(/\s*county$/, '').trim();
  async function markets(el, again){
    const [r, cm, cc, cs, by] = await Promise.all([items('market'),
      safe(db().from('county_market').select('state,county,month,dom,median_price').order('month', { ascending:false }).limit(3000)),
      safe(db().from('county_cash').select('state,county,cash_share')), safe(db().from('contract_states').select('state,fit')),
      safe(db().from('buyers').select('states,active').limit(2000))]);
    if (failedAny(el, r)) return;
    const mk = {}; (cm.data || []).forEach(x => { const k = countyKey(x.state, x.county); if (!mk[k]) mk[k] = x; });
    const cash = {}; (cc.data || []).forEach(x => cash[countyKey(x.state, x.county)] = x.cash_share);
    const fit = {}; (cs.data || []).forEach(x => fit[x.state] = x.fit);
    const buyers = {}; (by.data || []).filter(b => b.active !== false).forEach(b => (b.states || []).forEach(s => buyers[s] = (buyers[s] || 0) + 1));
    crud(el, {
      area:'market', addTitle:'Add a state or county', addLabel:'Add market',
      fields:[{ k:'state', label:'State (2 letters)', max:2, req:true }, { k:'county', label:'County (leave empty for the whole state)', max:60 },
        { k:'status', label:'Status', type:'select', options:[['looking', 'Looking'], ['shortlist', 'Shortlist'], ['active', 'Active market'], ['passed', 'Passed']] },
        ...FACTORS.map(([k, label]) => ({ k, label, type:'select', options:SCORE })), { k:'notes', label:'Notes', type:'area', wide:true, max:1000 }],
      extra:d => { d.state = d.state.toUpperCase(); },
      sort:(a, b) => (total(b.data) ?? -1) - (total(a.data) ?? -1),
      list:rows => card('Market board', plural(rows.length, 'market'), rows.length ? rows.map(x => {
        const d = x.data, k = countyKey(d.state, d.county), m = d.county ? mk[k] : null, t = total(d);
        const facts = [fit[d.state] ? 'Contract fit: ' + (fit[d.state] === 'good' ? 'good' : 'check first') : '', buyers[d.state] ? plural(buyers[d.state], 'buyer') + ' in your list' : '',
          m && m.dom != null ? num(m.dom) + ' days on market' : '', m && m.median_price != null ? 'Median ' + usd(m.median_price) : '', cash[k] != null ? 'Cash sales ' + cash[k] + '%' : ''].filter(Boolean);
        return '<div class="l9-row"><div class="l9-main"><b>' + esc(d.county ? d.county + ', ' + d.state : d.state) + '</b> ' + pill({ looking:'Looking', shortlist:'Shortlist', active:'Active market', passed:'Passed' }[d.status] || 'Looking', d.status === 'active' ? 'ok' : d.status === 'passed' ? 'no' : 'plain') +
          (facts.length ? '<div class="l9-facts">' + facts.map(z => '<span>' + esc(z) + '</span>').join('') + '</div>' : '') +
          (d.notes ? '<small>' + lineBreaks(d.notes) + '</small>' : '') + '</div><div class="l9-score"><b>' + (t == null ? '–' : t) + '</b><span>score</span></div>' + acts(x.id) + '</div>';
      }).join('') : empty('No markets yet. Add the first state or county you are weighing.'))
    }, r.data || [], again);
  }

  // Business plan and 90-day milestones
  const PLAN = [{ k:'start', label:'Plan start date', type:'date' }, { k:'what', label:'What the company does', type:'area', wide:true },
    { k:'markets', label:'Where and what you buy', type:'area', wide:true }, { k:'offer', label:'How you make money (assignment, double close, terms)', type:'area', wide:true },
    { k:'goals', label:'Goals for the first year', type:'area', wide:true }];
  const STARTER = [[30, 'Choose two or three markets and write why'], [30, 'Pick a company name and entity, and book an attorney review'], [30, 'Open a title company conversation in each market'],
    [30, 'Pull the first seller list and set up the calling script'], [60, 'Make calls five days a week and track every lead'], [60, 'Build a buyer list of at least 25 buyers'],
    [60, 'Send the first written offers'], [90, 'Sign the first contract'], [90, 'Close or assign the first deal'], [90, 'Review the numbers and decide the next 90 days']];
  async function plan(el, again){
    const r = await items(['plan', 'milestone']); if (failedAny(el, r)) return;
    const doc = (r.data || []).find(x => x.area === 'plan'), ms = (r.data || []).filter(x => x.area === 'milestone');
    const start = doc && doc.data.start;
    const done = ms.filter(m => m.data.done).length;
    el.innerHTML = card('Business plan', '', formHtml(PLAN, doc && doc.data, 'Save plan')) +
      card('90-day milestones', ms.length ? done + ' of ' + ms.length + ' done' : '', (ms.length ? '<div class="l9-prog">' + bar(done, ms.length) + '</div>' : '') +
        [30, 60, 90].map(n => { const list = ms.filter(m => +m.data.by === n); return '<h3 class="l9-h">' + esc('Day ' + n) + (start ? ' · ' + esc(day(addDays(start, n))) : '') + '</h3>' +
          (list.length ? list.map(m => '<div class="l9-row"><label class="l9-check"><input type="checkbox" data-ms="' + m.id + '"' + (m.data.done ? ' checked' : '') + '><span' + (m.data.done ? ' class="l9-done"' : '') + '>' + esc(m.data.title) + '</span></label>' +
            (!m.data.done && start && addDays(start, n) < isoDay(new Date()) ? pill('Late', 'no') : '') + '<button type="button" class="p-btn is-ghost" data-del="' + m.id + '">Delete</button></div>').join('') : empty('Nothing here yet.')); }).join('') +
        '<form class="px-form" id="l9Ms" novalidate>' + f('New milestone', '<input type="text" id="l9MsT" maxlength="200">', 'px-wide') + f('Due by', '<select id="l9MsBy">' + [30, 60, 90].map(n => opt(n, 'Day ' + n)).join('') + '</select>') +
        '<button class="p-btn" type="submit">Add milestone</button></form>' + (ms.length ? '' : '<button type="button" class="p-btn is-ghost" id="l9Starter">Add starter milestones</button>') + '<p class="p-empty" id="l9MsMsg" role="status"></p>');
    widths(el);
    $('l9Form').addEventListener('submit', async e => { e.preventDefault(); say('l9Msg', 'Saving…'); const x = await saveItem('plan', readForm(PLAN), doc && doc.id); if (x.error) return say('l9Msg', errText(x, 'Couldn’t save. Try again.')); again(); });
    $('l9Ms').addEventListener('submit', async e => { e.preventDefault(); const title = $('l9MsT').value.trim(); if (!title) return say('l9MsMsg', 'Write the milestone first.');
      const x = await saveItem('milestone', { title, by:+$('l9MsBy').value }); if (x.error) return say('l9MsMsg', errText(x, 'Couldn’t save. Try again.')); again(); });
    if ($('l9Starter')) $('l9Starter').onclick = async () => { $('l9Starter').disabled = true; const x = await safe(db().from('co_items').insert(STARTER.map(([by, title]) => ({ area:'milestone', data:{ by, title } })))); if (x.error) { $('l9Starter').disabled = false; return say('l9MsMsg', errText(x, 'Couldn’t save. Try again.')); } again(); };
    el.onclick = e => { const d = e.target.closest('[data-del]'); if (d) removeItem(d, +d.dataset.del, again); };
    el.onchange = async e => { const c = e.target.closest('[data-ms]'); if (!c) return; const m = ms.find(x => String(x.id) === c.dataset.ms); c.disabled = true; const x = await saveItem('milestone', Object.assign({}, m.data, { done:c.checked }), m.id); if (x.error) { c.disabled = false; c.checked = !c.checked; return say('l9MsMsg', errText(x, 'Couldn’t save. Try again.')); } again(); };
  }

  // Marketing budget by channel
  const CHANNELS = [['Cold calling', 'Cold calling'], ['Text messages', 'Text messages'], ['Direct mail', 'Direct mail'], ['PPC', 'PPC'], ['Social ads', 'Social ads'], ['SEO and website', 'SEO and website'], ['Lists and data', 'Lists and data'], ['Driving for dollars', 'Driving for dollars'], ['Other', 'Other']];
  let budgetMonth = null;
  async function budget(el, again){
    budgetMonth = budgetMonth || thisMonth();
    const [r, sp] = await Promise.all([items('budget'), safe(db().from('w1_lead_spend').select('source,month,amount').limit(1000))]);
    if (failedAny(el, r)) return;
    const rows = (r.data || []).filter(x => x.data.month === budgetMonth);
    const spend = (sp.data || []).filter(x => String(x.month).slice(0, 7) === budgetMonth).reduce((t, x) => t + +x.amount, 0);
    const planned = rows.reduce((t, x) => t + (+x.data.planned || 0), 0), spent = rows.reduce((t, x) => t + (+x.data.spent || 0), 0);
    crud(el, {
      area:'budget', addTitle:'Add a channel to this month', addLabel:'Add channel',
      fields:[{ k:'channel', label:'Channel', type:'select', options:CHANNELS }, { k:'planned', label:'Planned (USD)', type:'number', req:false }, { k:'spent', label:'Spent (USD)', type:'number' }, { k:'leads', label:'Leads it brought', type:'number' }, { k:'note', label:'Note', wide:true }],
      extra:d => { d.month = budgetMonth; },
      before:card('Month', '', '<div class="px-form">' + f('Month', '<input type="month" id="l9Month" value="' + budgetMonth + '">') + '</div><div class="p-tiles">' + tile(usd(planned), 'planned') + tile(usd(spent), 'spent') + tile(usd(planned - spent), planned - spent < 0 ? 'over budget' : 'left') + '</div>' +
        (spend ? '<p class="p-empty">' + esc('Lead sources page records ' + usd(spend) + ' of spend for this month.') + '</p>' : '')),
      list:() => card('Channels', monthName(budgetMonth), rows.length ? table(['Channel', 'Planned', 'Spent', 'Leads', 'Per lead', ''], rows.map(x => { const d = x.data; return tr([esc(d.channel) + (d.note ? '<br><small>' + esc(d.note) + '</small>' : ''), usd(d.planned), usd(d.spent), num(d.leads), d.leads ? usd((+d.spent || 0) / d.leads) : '–', acts(x.id)]); })) :
        empty('No budget for this month yet.') + '<button type="button" class="p-btn is-ghost" id="l9Copy">Copy last month’s plan</button><p class="p-empty" id="l9CopyMsg" role="status"></p>')
    }, r.data || [], again);
    $('l9Month').addEventListener('change', e => { if (e.target.value) { budgetMonth = e.target.value; again(); } });
    if ($('l9Copy')) $('l9Copy').onclick = async () => {
      const d = new Date(budgetMonth + '-15T12:00'); d.setMonth(d.getMonth() - 1); const prev = isoDay(d).slice(0, 7);
      const old = (r.data || []).filter(x => x.data.month === prev);
      if (!old.length) return say('l9CopyMsg', 'Last month has no plan to copy.');
      const x = await safe(db().from('co_items').insert(old.map(o => ({ area:'budget', data:{ month:budgetMonth, channel:o.data.channel, planned:o.data.planned || 0 } }))));
      if (x.error) return say('l9CopyMsg', errText(x, 'Couldn’t save. Try again.'));
      again();
    };
  }

  // Team org chart
  const ROLES = [['owner', 'Owner'], ['acq', 'Acquisitions manager'], ['dispo', 'Dispositions manager'], ['lead', 'Lead manager'], ['caller', 'Caller'], ['tc', 'Transaction coordinator'], ['other', 'Other']];
  const LEVELS = [['owner'], ['acq', 'dispo', 'tc'], ['lead'], ['caller', 'other']];
  const roleName = k => (ROLES.find(x => x[0] === k) || ['', 'Other'])[1];
  async function team(el, again){
    const [r, m] = await Promise.all([items('org'), safe(db().from('members').select('name,active').order('name'))]);
    if (failedAny(el, r)) return;
    const rows = r.data || [], names = (m.data || []).filter(x => x.active !== false).map(x => x.name).filter(Boolean);
    const box = x => '<div class="l9-node l9-row' + (x.data.name ? '' : ' is-open') + '"><small>' + esc(roleName(x.data.role)) + '</small><b>' + esc(x.data.name || 'Open seat') + '</b>' + (x.data.note ? '<span>' + esc(x.data.note) + '</span>' : '') + acts(x.id) + '</div>';
    crud(el, {
      area:'org', addTitle:'Add a seat', addLabel:'Add seat',
      fields:[{ k:'role', label:'Role', type:'select', options:ROLES }, { k:'name', label:'Person (empty means open seat)', list:'l9Names', max:80 }, { k:'note', label:'Note (duties, pay plan)', wide:true }],
      after:'<datalist id="l9Names">' + names.map(n => '<option value="' + esc(n) + '"></option>').join('') + '</datalist>',
      list:() => card('Org chart', rows.length ? plural(rows.length, 'seat') + ', ' + rows.filter(x => !x.data.name).length + ' open' : '', rows.length ?
        '<div class="l9-org">' + LEVELS.map(l => { const list = rows.filter(x => l.includes(x.data.role)); return list.length ? '<div class="l9-level">' + list.map(box).join('') + '</div>' : ''; }).join('') + '</div>' :
        empty('No seats yet. Start with yourself as Owner, then add the seats you will fill.'))
    }, rows, again);
  }

  // Company KPIs
  const KPI = [['leads', 'Leads'], ['appointments', 'Appointments'], ['contracts', 'Contracts'], ['closings', 'Closings'], ['revenue', 'Revenue']];
  async function kpis(el, again){
    const months = []; for (let i = 5; i >= 0; i--) { const d = new Date(); d.setDate(15); d.setMonth(d.getMonth() - i); months.push(isoDay(d).slice(0, 7)); }
    const from = months[0] + '-01';
    const [r, dl, fe, ap] = await Promise.all([items('kpi'),
      safe(db().from('deals').select('id,stage,result,created_at,contract_on,closed_on').limit(5000)),
      safe(db().from('deal_fees').select('amount,fee,status,received_on').eq('status', 'received')),
      safe(db().from('call_events').select('at').eq('kind', 'appointment').gte('at', from).limit(5000))]);
    if (failedAny(el, r, dl)) return;
    const saved = {}; (r.data || []).forEach(x => saved[x.data.month] = x);
    const m7 = d => String(d || '').slice(0, 7);
    const act = m => {
      const d = dl.data || [], s = (saved[m] || {}).data || {};
      return { leads:d.filter(x => m7(x.created_at) === m).length, appointments:s.appointments || 0,
        contracts:d.filter(x => m7(x.contract_on) === m).length, closings:d.filter(x => x.stage === 'closed' && m7(x.closed_on) === m && x.result !== 'passed' && x.result !== 'elsewhere').length,
        revenue:(fe.data || []).filter(x => m7(x.received_on) === m).reduce((t, x) => t + +(x.amount ?? x.fee ?? 0), 0) };
    };
    const cur = thisMonth(), a = act(cur), s = (saved[cur] || {}).data || {};
    const show = (k, v) => k === 'revenue' ? usd(v) : num(v);
    const logged = (ap.data || []).filter(x => m7(x.at) === cur).length;
    const fields = [{ k:'appointments', label:'Company appointments this month', type:'number' }, ...KPI.map(([k, label]) => ({ k:'t_' + k, label:'Target: ' + label.toLowerCase(), type:'number' }))];
    el.innerHTML = card('This month', monthName(cur), '<div class="p-tiles">' + KPI.map(([k, label]) => tile(show(k, a[k]), label.toLowerCase(), s['t_' + k] ? esc('target ' + show(k, s['t_' + k])) : '') ).join('') + '</div>' +
        KPI.filter(([k]) => s['t_' + k]).map(([k, label]) => '<div class="l9-goal"><span>' + esc(label) + '</span>' + bar(Math.min(a[k], s['t_' + k]), s['t_' + k]) + '<b>' + Math.round(a[k] / s['t_' + k] * 100) + '%</b></div>').join('') +
        '<p class="p-hint">Leads, contracts, closings and revenue come from the Deal CRM and received fees. Appointments are typed below' + (logged ? ' (' + plural(logged, 'appointment') + ' logged on calls this month, including client work).' : '.') + '</p>') +
      card('Last six months', '', table(['Month', ...KPI.map(k => k[1])], months.slice().reverse().map(m => { const v = act(m); return tr([esc(monthName(m)), ...KPI.map(([k]) => show(k, v[k]))]); }))) +
      card('Targets and appointments', monthName(cur), formHtml(fields, s, 'Save numbers'));
    widths(el);
    $('l9Form').addEventListener('submit', async e => { e.preventDefault(); say('l9Msg', 'Saving…'); const x = await saveItem('kpi', Object.assign({ month:cur }, readForm(fields)), saved[cur] && saved[cur].id); if (x.error) return say('l9Msg', errText(x, 'Couldn’t save. Try again.')); again(); });
  }

  // Weekly company meeting
  const AGENDA = 'Last week: numbers and wins\nPipeline: deals under contract and offers out\nMarketing: spend and leads\nProblems to solve\nNext week: who does what';
  async function meetings(el, again){
    const r = await items('meeting'); if (failedAny(el, r)) return;
    crud(el, {
      area:'meeting', addTitle:'New meeting', addLabel:'Save meeting',
      fields:[{ k:'date', label:'Date', type:'date', def:isoDay(new Date()), req:true }, { k:'who', label:'Who was there' }, { k:'agenda', label:'Agenda', type:'area', rows:5, wide:true }, { k:'notes', label:'Notes and decisions', type:'area', wide:true }, { k:'actions', label:'Action items, one per line', type:'area', wide:true, max:2000 }],
      sort:(a, b) => String(b.data.date).localeCompare(String(a.data.date)),
      list:rows => card('Meetings', plural(rows.length, 'meeting'), rows.length ? rows.map(x => { const d = x.data; return '<div class="l9-row l9-block"><div class="l9-main"><b>' + esc(day(d.date)) + '</b>' + (d.who ? ' · ' + esc(d.who) : '') +
        (d.agenda ? '<h4>Agenda</h4><p>' + lineBreaks(d.agenda) + '</p>' : '') + (d.notes ? '<h4>Notes and decisions</h4><p>' + lineBreaks(d.notes) + '</p>' : '') + (d.actions ? '<h4>Action items</h4><p>' + lineBreaks(d.actions) + '</p>' : '') + '</div>' +
        (d.actions ? (d.tasked ? pill('Added to your tasks', 'ok') : '<button type="button" class="p-btn is-ghost" data-task="' + x.id + '">Add actions to my tasks</button>') : '') + acts(x.id) + '</div>'; }).join('') : empty('No meetings yet.')),
      click:async e => {
        const b = e.target.closest('[data-task]'); if (!b) return;
        const x = (r.data || []).find(z => String(z.id) === b.dataset.task); b.disabled = true;
        const lines = x.data.actions.split('\n').map(s => s.trim()).filter(Boolean);
        const ins = await safe(db().from('portal_tasks').insert(lines.map(title => ({ title:title.slice(0, 300), assigned_to:uid(), created_by:uid(), due_on:addDays(isoDay(new Date()), 7) }))));
        if (ins.error) { b.disabled = false; b.textContent = 'Couldn’t add. Try again.'; return; }
        await saveItem('meeting', Object.assign({}, x.data, { tasked:true }), x.id); again();
      }
    }, r.data || [], again);
    if ($('l9f_agenda') && !$('l9f_agenda').value) $('l9f_agenda').value = AGENDA;
  }

  // Vendor list
  const VK = [['title', 'Title company'], ['attorney', 'Attorney'], ['lists', 'List provider'], ['mail', 'Mail house'], ['skip', 'Skip tracing'], ['photo', 'Photographer'], ['notary', 'Notary'], ['other', 'Other']];
  const vk = k => (VK.find(x => x[0] === k) || ['', 'Other'])[1];
  async function vendors(el, again){
    const [r, bc] = await Promise.all([items('vendor'), safe(db().from('biz_contacts').select('id,kind,company,name,phone,email,area').in('kind', ['title', 'attorney']).limit(300))]);
    if (failedAny(el, r)) return;
    const link = (d) => [d.phone ? '<a href="tel:' + esc(String(d.phone).replace(/[^+\d]/g, '')) + '">' + esc(d.phone) + '</a>' : '', d.email ? '<a href="mailto:' + esc(d.email) + '">' + esc(d.email) + '</a>' : ''].filter(Boolean).join(' · ');
    const crm = bc.data || [];
    crud(el, {
      area:'vendor', addTitle:'Add a vendor', addLabel:'Add vendor',
      fields:[{ k:'name', label:'Company or person', req:true, max:120 }, { k:'kind', label:'Type', type:'select', options:VK }, { k:'phone', label:'Phone', type:'tel', max:40 }, { k:'email', label:'Email', type:'email' }, { k:'area', label:'State or area', max:120 }, { k:'price', label:'Price or terms' }, { k:'note', label:'Notes', type:'area', wide:true, max:600 }],
      sort:(a, b) => String(a.data.kind).localeCompare(String(b.data.kind)) || String(a.data.name).localeCompare(String(b.data.name)),
      list:rows => card('Vendors', plural(rows.length, 'vendor'), rows.length ? rows.map(x => { const d = x.data; return '<div class="l9-row"><div class="l9-main"><b>' + esc(d.name) + '</b> ' + pill(vk(d.kind), 'plain') + '<small>' + [link(d), esc(d.area || ''), esc(d.price || '')].filter(Boolean).join(' · ') + '</small>' + (d.note ? '<small>' + lineBreaks(d.note) + '</small>' : '') + '</div>' + acts(x.id) + '</div>'; }).join('') : empty('No vendors yet.')),
      after:crm.length ? card('From your Deal CRM contacts', 'Edit these in the Deal CRM', crm.map(d => '<div class="l9-row"><div class="l9-main"><b>' + esc([d.company, d.name].filter(Boolean).join(' · ')) + '</b> ' + pill(vk(d.kind), 'plain') + '<small>' + [link(d), esc(d.area || '')].filter(Boolean).join(' · ') + '</small></div></div>').join('')) : ''
    }, r.data || [], again);
  }

  // Legal checklist for operating from Egypt
  const LEGAL = [
    ['US company', [['entity', 'Choose the US entity and a registered agent'], ['ein', 'Get an EIN for the company'], ['boi', 'Ask which beneficial ownership reporting rules apply today'], ['bank', 'Open a US business bank account that accepts owners living abroad'], ['tax', 'Ask a US CPA which returns a foreign-owned LLC must file']]],
    ['Buying and selling in the US', [['wholesale', 'Check the wholesaling and disclosure law in each target state'], ['contracts', 'Have an attorney review your contracts for each state'], ['title', 'Find a title company that will close assignments and double closes with a seller abroad'], ['calls', 'Follow Do Not Call and texting rules before any outreach'], ['sign', 'Confirm how you sign and notarize documents from Egypt'], ['data', 'Keep seller and buyer data private and secure']]],
    ['Egypt side', [['egtax', 'Ask an Egyptian accountant how to register and declare foreign income'], ['egreg', 'Ask whether you need an Egyptian commercial registration'], ['egbank', 'Ask your bank how incoming foreign transfers are handled']]]
  ];
  async function legal(el, again){
    const r = await items('legal'); if (failedAny(el, r)) return;
    const st = {}; (r.data || []).forEach(x => st[x.data.key] = x);
    const all = LEGAL.flatMap(g => g[1]), done = all.filter(([k]) => st[k] && st[k].data.done).length;
    el.innerHTML = '<p class="p-card l9-warn">This is a list of questions to take to a licensed attorney and accountant. It is not legal or tax advice.</p>' +
      card('Progress', done + ' of ' + all.length + ' done', '<div class="l9-prog">' + bar(done, all.length) + '</div><p class="p-empty" id="l9LgMsg" role="status"></p>') +
      LEGAL.map(([g, list]) => card(g, '', list.map(([k, text]) => { const d = (st[k] || {}).data || {}; return '<div class="l9-row l9-legal"><label class="l9-check"><input type="checkbox" data-lg="' + k + '"' + (d.done ? ' checked' : '') + '><span' + (d.done ? ' class="l9-done"' : '') + '>' + esc(text) + '</span></label>' +
        '<input type="text" class="l9-note" data-note="' + k + '" maxlength="500" placeholder="Answer, who said it, and when" value="' + esc(d.note || '') + '" aria-label="Note"></div>'; }).join(''))).join('');
    widths(el);
    el.onchange = async e => {
      const c = e.target.closest('[data-lg], [data-note]'); if (!c) return;
      const k = c.dataset.lg || c.dataset.note, old = st[k], data = Object.assign({ key:k }, old && old.data);
      if (c.dataset.lg) data.done = c.checked; else data.note = c.value.trim();
      const x = await saveItem('legal', data, old && old.id);
      if (x.error) return say('l9LgMsg', errText(x, 'Couldn’t save. Try again.'));
      st[k] = { id:old ? old.id : x.data.id, data };
      if (c.dataset.lg) again();
    };
  }

  // Profit share and payouts (records only, nothing is paid from here)
  async function payouts(el, again){
    const [r, dl] = await Promise.all([items('payout'), safe(db().from('deals').select('id,kind,county,state,acreage,profit,stage').in('stage', ['contract', 'closed']).limit(500))]);
    if (failedAny(el, r)) return;
    const deals = dl.data || [];
    const amt = d => d.fixed != null ? +d.fixed : Math.round((+d.base || 0) * (+d.pct || 0)) / 100;
    const rows = r.data || [], owed = rows.filter(x => !x.data.paid_on).reduce((t, x) => t + amt(x.data), 0), paid = rows.filter(x => x.data.paid_on).reduce((t, x) => t + amt(x.data), 0);
    crud(el, {
      area:'payout', addTitle:'Add a share', addLabel:'Add share',
      fields:[{ k:'who', label:'Who', req:true, max:80 }, { k:'deal', label:'Deal (optional)', type:'select', options:[['', 'No deal'], ...deals.map(d => [d.id, dealName(d)])] },
        { k:'base', label:'Profit to split (USD)', type:'number' }, { k:'pct', label:'Share (%)', type:'number' }, { k:'fixed', label:'Or a fixed amount (USD)', type:'number' }, { k:'paid_on', label:'Paid on (empty means still owed)', type:'date' }, { k:'note', label:'Note', wide:true }],
      extra:d => { const x = deals.find(z => z.id === d.deal); if (x) d.deal_name = dealName(x); else delete d.deal_name; },
      sort:(a, b) => (a.data.paid_on ? 1 : 0) - (b.data.paid_on ? 1 : 0),
      before:'<div class="p-tiles">' + tile(usd(owed), 'still owed') + tile(usd(paid), 'paid') + '</div><p class="p-hint">This page only keeps records. It never pays anyone.</p>',
      list:list => card('Shares and payouts', '', list.length ? table(['Who', 'Deal', 'Share', 'Amount', 'Status', ''], list.map(x => { const d = x.data; return tr([esc(d.who) + (d.note ? '<br><small>' + esc(d.note) + '</small>' : ''), esc(d.deal_name || '–'), d.fixed != null ? 'Fixed' : esc((d.pct || 0) + '% of ' + usd(d.base)), usd(amt(d)), d.paid_on ? pill('Paid ' + day(d.paid_on), 'ok') : pill('Owed', 'no'), acts(x.id)]); })) : empty('No shares yet.'))
    }, rows, again);
  }

  const TABS = [['profile', 'Profile', profile], ['markets', 'Markets', markets], ['plan', 'Plan', plan], ['budget', 'Budget', budget], ['team', 'Org chart', team], ['kpis', 'KPIs', kpis], ['meetings', 'Meetings', meetings], ['vendors', 'Vendors', vendors], ['legal', 'Legal', legal], ['payouts', 'Payouts', payouts]];
  V.company = { title:'My company', sec:'owner', async open(el, ok){
    if (!isOwner()) { el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return; }
    const sub = location.hash.split('/')[1], tab = TABS.find(t => t[0] === sub) || TABS[0];
    const body = PX.page(el, 'Business', 'My wholesaling company', 'Your own company: the plan, the markets, the team and the numbers. Only you can see this.');
    body.innerHTML = tabsHtml('company', TABS, tab[0]) + '<div id="l9Body">' + loading + '</div>';
    let run = 0;
    const again = async () => {
      const my = ++run, box = document.createElement('div');
      const old = $('l9Body'); if (!old) return;
      // each draw gets a fresh box, so a slow earlier draw can't write over a newer one
      box.id = 'l9Body'; box.innerHTML = old.innerHTML; old.replaceWith(box);
      await tab[2](box, again);
      if (my !== run || !ok()) return;
    };
    await again();
  }};
})();
