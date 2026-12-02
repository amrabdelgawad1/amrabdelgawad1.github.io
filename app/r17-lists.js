// Round 17 (Nov 17 2026), part 3: lead lists with the records inside them.
//   #lists    Amr: upload a CSV, match its columns, remove duplicates (inside the file and against every list already
//             saved), check each number against your own do-not-call list (Logs › Do not call), then save. Each list:
//             assign reps, skip trace status (not sent / sent / back), download for skip tracing, upload the results,
//             download a clean CSV for the dialer, retire or delete. The old fields and call funnel numbers stay.
//   #mylists  reps: the lists assigned to them, without do-not-call or duplicate rows, with the seller's local time and
//             whether it's a legal hour to call (federal 8 AM to 9 PM plus the state rules in #callhours), and an outcome.
// Only your own do-not-call list is checked; the national registry needs a paid account (scrub before uploading).
// Database: lead_records, lead_lists.reps/skip_*, lead_dupes(), lead_list_counts(), my_lead_lists(), lead_record_outcome().
//
// Round 47 (Dec 2 2026): lead lists, part 2.
//   I11  Upload progress: one bar for rows read, matched, deduped and saved. Big files are read in slices and saved 500 rows
//        at a time (lead_save_batch), so the page doesn't freeze or time out. Skip trace results go the same way (lead_skip_batch).
//   L7   List stacking: a lead (same phone or same address as the dedupe uses) on 2+ active lists shows "On N lists", sorts
//        first in #mylists and the calling queue (window.R47Leads is the one place that orders both), and has a filter here.
//   L9   Lead recycling: 5 no-answers (changeable) retire a lead for 60 days (changeable); a nightly cron brings it back.
//        Do not call and Wrong number never come back.
//   L10  Assignment rules: round-robin or by state, per list with a default, on upload and when leads return. Manual move works.
//   I12  Skip trace cost: saving it adds one Cash expense (a database trigger), editing updates it, clearing removes it.
// Database: lead_save_batch(), lead_skip_batch(), lead_assign_list(), lead_reassign(), lead_stacked(), my_lead_stacks(),
// lead_recycle_tick() (cron talents-lead-recycle), lead_lists.assign_mode/state_rep/recycle_*/skip_cash_entry_id,
// lead_records.no_answers/recycle_on/assigned_to, call_settings recycle_after/recycle_days/assign_mode/assign_state_rep.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, $, esc, safe, isOwner, fmtDay, num, usd, plural, card, empty, failed, pill, f, opt, say, errText } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const tick = () => new Promise(r => setTimeout(r, 0));
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  // ---------- CSV ----------
  // Read in slices and let the page breathe between them, so a big file doesn't freeze the tab (I11)
  async function parseCsv(text, onSlice){
    const rows = []; let row = [], cell = '', q = false, mark = 0;
    text = text.replace(/^﻿/, '');
    for (let i = 0; i < text.length; i++) {
      if (i - mark >= 300000) { mark = i; if (onSlice) onSlice(rows.length, i / text.length); await tick(); }
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; continue; }
      if (c === '"') q = true; else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); cell = ''; if (row.some(x => x.trim() !== '')) rows.push(row); row = []; }
      else cell += c;
    }
    row.push(cell); if (row.some(x => x.trim() !== '')) rows.push(row);
    return rows;
  }
  const toCsv = (heads, rows) => [heads].concat(rows).map(r => r.map(v => { v = v == null ? '' : String(v); return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(',')).join('\r\n');
  const download = (name, text) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + text], { type:'text/csv' })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
  const slug = s => String(s || 'list').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'list';
  const phoneNorm = p => { const d = String(p || '').replace(/\D/g, ''); return d.length === 11 && d[0] === '1' ? d.slice(1) : d; };
  const phoneShow = p => { const d = phoneNorm(p); return d.length === 10 ? '(' + d.slice(0, 3) + ') ' + d.slice(3, 6) + '-' + d.slice(6) : (p || ''); };
  const addrKey = (a, z) => String(a || '').trim().toLowerCase() + '|' + String(z || '').slice(0, 5);
  const FIELDS = [
    ['owner_name', 'Owner name', /^(owner|owner ?1)?.*name|^first|^full ?name|^seller/i],
    ['phone', 'Phone', /phone|mobile|cell|wireless|^tel/i],
    ['phone2', 'Phone 2', /phone ?2|second.*phone|landline|alt.*phone/i],
    ['email', 'Email', /e-?mail/i],
    ['address', 'Property address', /(property|site|situs)?.*(address|street)|^addr/i],
    ['city', 'City', /city/i], ['state', 'State', /^(property )?state$|^st$/i], ['zip', 'ZIP', /zip|postal/i], ['county', 'County', /county/i]
  ];
  function guess(heads){
    const used = new Set(), map = {};
    const pick = (key, re, prefer) => { let i = heads.findIndex((h, j) => !used.has(j) && prefer && prefer.test(h)); if (i < 0) i = heads.findIndex((h, j) => !used.has(j) && re.test(h)); if (i >= 0) { used.add(i); map[key] = i; } };
    pick('phone2', FIELDS[2][2]); pick('email', FIELDS[3][2]); pick('zip', FIELDS[7][2]); pick('county', FIELDS[8][2]); pick('city', FIELDS[5][2]); pick('state', FIELDS[6][2]);
    pick('address', FIELDS[4][2], /property.*address|situs|site.*address/i); pick('phone', FIELDS[1][2], /^phone ?1?$|mobile|cell/i); pick('owner_name', FIELDS[0][2]);
    return map;
  }

  // ---------- I11: one progress bar for an upload (rows read, matched, deduped, saved) ----------
  function progress(el, stages){
    const S = stages.map(([k, label, w]) => ({ k, label, w, done:0, total:null, ok:false })); let raf = 0;
    const paint = () => {
      raf = 0; if (!el || !el.isConnected) return;
      const sum = S.reduce((a, s) => a + s.w, 0), got = S.reduce((a, s) => a + s.w * (s.ok ? 1 : s.total ? Math.min(1, s.done / s.total) : 0), 0), p = Math.round(got / sum * 100);
      el.hidden = false;
      el.innerHTML = '<div role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + p + '" aria-label="Upload progress"><span class="px-bar"><i data-w="' + Math.max(2, p) + '"></i></span><b class="r47-pct">' + p + '%</b></div>' +
        '<ul class="r47-steps">' + S.map(s => '<li class="' + (s.ok ? 'is-done' : (s.done || s.total) ? 'is-now' : '') + '"><span>' + esc(s.label) + '</span> <b>' + (s.total != null ? num(s.done) + ' of ' + num(s.total) : s.done ? num(s.done) : '–') + '</b></li>').join('') + '</ul>';
      PX.widths(el);
    };
    const ask = () => { if (!raf) raf = requestAnimationFrame(paint); };
    const get = k => S.find(x => x.k === k);
    return {
      set(k, done, total){ const s = get(k); if (!s) return; s.done = done; if (total !== undefined) s.total = total; s.ok = false; ask(); },
      finish(k, total){ const s = get(k); if (!s) return; if (total != null) { s.total = total; s.done = total; } else if (s.total != null) s.done = s.total; s.ok = true; ask(); },
      reset(k){ const s = get(k); if (!s) return; s.done = 0; s.total = null; s.ok = false; ask(); },
      hide(){ if (el) { el.hidden = true; el.innerHTML = ''; } }
    };
  }

  // ---------- L7 and L9, shared by #mylists and the calling queue (r28-calls.js), so both order leads the same way ----------
  const R47 = window.R47Leads = {
    // { leadId: n } for the leads on this list that are also on other lists (n is how many lists); the rep never sees the other lists
    async stacks(listId){ const x = await safe(db().rpc('my_lead_stacks', { p_list:listId })); return x.error || !x.data || typeof x.data !== 'object' ? {} : x.data; },
    // stacked leads first (most lists first); everything else keeps the order it had
    order(recs, stacks){ const n = r => +(stacks || {})[r.id] || 1; return recs.map((r, i) => [r, i]).sort((a, b) => (n(b[0]) - n(a[0])) || (a[1] - b[1])).map(x => x[0]); },
    badge(n){ n = +n; return n >= 2 ? '<span class="r47-stack">On ' + n + ' lists</span>' : ''; },
    day(d){ return d ? fmtDay(d, { month:'short', day:'numeric', year:'numeric' }) : ''; }
  };

  // ======================================================================
  // Lead lists (Amr)
  // ======================================================================
  const SKIP = [['not_sent', 'Not sent'], ['sent', 'Sent to skip trace'], ['partial', 'Partly back'], ['back', 'Back']];
  const OUTCOMES = ['No answer', 'Left voicemail', 'Callback', 'Not interested', 'Interested', 'Appointment set', 'Wrong number', 'Do not call'];
  const MODES = [['none', 'Everyone on the list sees every lead'], ['round_robin', 'Round-robin between the reps'], ['by_state', 'By state (state to rep)']];
  const MODE_SHORT = { round_robin:'Round-robin', by_state:'By state' };
  let keepOpen = null;
  V.lists = { title:'Lead lists', sec:'owner', async open(el, ok){
    const body = PX.page(el, 'Calls', 'Lead lists', 'Upload a list, clear out duplicates and do-not-call numbers, give it to reps and follow its skip tracing. The funnel shows which lists turn into appointments and deals.');
    const [r, st, cnt, mem, cs] = await Promise.all([safe(db().from('lead_lists').select('*').order('active', { ascending:false }).order('created_at', { ascending:false })),
      safe(db().rpc('portal_list_stats')), safe(db().rpc('lead_list_counts')), safe(db().from('members').select('user_id,name,active').eq('active', true).order('name')),
      safe(db().from('call_settings').select('key,value').in('key', ['recycle_after', 'recycle_days', 'assign_mode', 'assign_state_rep']))]);
    if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    let lists = r.data || [], stats = new Map((st.data || []).map(x => [x.id, x])), counts = cnt.data || {};
    const reps = (mem.data || []).filter(m => m.user_id);
    const DEF = { assign_mode:'none', recycle_after:5, recycle_days:60, map:{} };
    function readDef(rows){
      const m = {}; (rows || []).forEach(x => { m[x.key] = x.value; });
      DEF.assign_mode = MODES.some(x => x[0] === m.assign_mode) ? m.assign_mode : 'none';
      DEF.recycle_after = +m.recycle_after >= 1 ? +m.recycle_after : 5; DEF.recycle_days = +m.recycle_days >= 1 ? +m.recycle_days : 60;
      try { const j = JSON.parse(m.assign_state_rep || '{}'); DEF.map = j && typeof j === 'object' && !Array.isArray(j) ? j : {}; } catch(e) { DEF.map = {}; }
    }
    readDef(cs.data);
    const U = { rows:null, heads:null, map:{}, check:null, file:'', run:0, prog:null, opt:{ dd:true, dn:true, old:'stack' }, resume:null };
    let openId = keepOpen; keepOpen = null;

    const repName = id => ((reps.find(m => m.user_id === id) || {}).name || 'Someone').split(' ')[0];
    const repFull = id => (reps.find(m => m.user_id === id) || {}).name || 'Someone';
    const modeOf = l => l.assign_mode || DEF.assign_mode || 'none';
    async function refreshData(){
      const [r2, st2, cnt2] = await Promise.all([safe(db().from('lead_lists').select('*').order('active', { ascending:false }).order('created_at', { ascending:false })), safe(db().rpc('portal_list_stats')), safe(db().rpc('lead_list_counts'))]);
      if (!r2.error) lists = r2.data || []; if (!st2.error) stats = new Map((st2.data || []).map(x => [x.id, x])); if (!cnt2.error) counts = cnt2.data || {};
    }
    async function refresh(){ await refreshData(); drawLists(); drawStack(); }

    function listCard(l){
      const s = stats.get(l.id) || {}, c = counts[l.id] || {}, here = c.rows || 0, eff = modeOf(l);
      const line = [l.kind, [l.county, l.state].filter(Boolean).join(', '), l.source, here ? num(here) + ' records saved' : l.records ? num(l.records) + ' records' : '', l.cost ? usd(l.cost) : ''].filter(Boolean).join(' · ');
      const funnel = [s.dials ? num(s.dials) + ' dials' : '', s.appointments ? plural(+s.appointments, 'appointment') : '', s.deals ? plural(+s.deals, 'deal') : '', s.closed ? s.closed + ' closed' : ''].filter(Boolean).join(' · ');
      const skip = SKIP.find(x => x[0] === l.skip_status) || SKIP[0];
      return '<div class="r17-list" data-list="' + l.id + '"><div class="p-row"><span><b>' + esc(l.name) + '</b>' + (l.active ? '' : ' ' + pill('Retired', 'plain')) + '<br><small>' + esc(line) + '</small>' +
        (funnel ? '<br><small>' + esc(funnel) + '</small>' : '') + '<br><span class="r17-tags">' + pill(skip[1], l.skip_status === 'back' ? 'ok' : l.skip_status === 'not_sent' ? 'plain' : 'warn') +
        (l.reps || []).map(u => pill(repName(u))).join('') + (c.dnc ? pill(c.dnc + ' do-not-call', 'no') : '') + (c.dup ? pill(c.dup + ' duplicates', 'plain') : '') + (c.worked ? pill(num(c.worked) + ' worked', 'ok') : '') +
        (c.stack2 ? pill(num(c.stack2) + ' on 2+ lists', 'warn') : '') + (c.retired ? pill(num(c.retired) + ' resting', 'plain') : '') + (eff !== 'none' && (l.reps || []).length ? pill(MODE_SHORT[eff]) : '') + '</span></span>' +
        '<span class="r17-acts"><button type="button" class="p-btn is-ghost" data-more="' + l.id + '" aria-expanded="' + (openId === l.id) + '">' + (openId === l.id ? 'Close' : 'Manage') + '</button></span></div>' +
        (openId === l.id ? manage(l, c) : '') + '</div>';
    }
    // L10: state → rep rows for a list (its own pick wins, else the default map; a blank pick shares the state round-robin)
    function mapRows(l, c){
      const mine = l.reps || [], own = l.state_rep || {}, seen = Object.assign({}, c.states || {});
      Object.keys(own).forEach(k => { if (!(k in seen)) seen[k] = 0; });
      const sts = Object.keys(seen).sort();
      if (!sts.length) return '<p class="p-hint">Add leads with a state to pick who gets each state.</p>';
      return PX.table(['State', 'Rep'], sts.map(s => { const cur = s in own ? own[s] : (DEF.map[s] || '');
        return '<tr><td><b>' + esc(s) + '</b> · ' + plural(seen[s] || 0, 'lead') + '</td><td><select data-mapst="' + esc(s) + '" aria-label="Rep for ' + esc(s) + '">' + opt('', 'Share round-robin', !cur) + mine.map(u => opt(u, repName(u), cur === u)).join('') + '</select></td></tr>'; })) +
        '<small class="p-hint">A state with no rep is shared round-robin between the reps on this list.</small>';
    }
    function assignBox(l, c){
      const eff = modeOf(l), mine = l.reps || [], asg = c.assigned || {};
      const defName = (MODES.find(m => m[0] === DEF.assign_mode) || MODES[0])[1];
      let h = '<fieldset class="r17-box"><legend>Who gets the leads</legend><div class="px-form r17-row">' +
        f('Rule for this list', '<select data-as="assign_mode">' + opt('', 'Use the default: ' + defName, !l.assign_mode) + MODES.map(m => opt(m[0], m[1], l.assign_mode === m[0])).join('') + '</select>') + '</div>';
      if (!mine.length) return h + '<p class="p-hint">Tick the reps above first.</p></fieldset>';
      if (eff === 'by_state') h += mapRows(l, c);
      h += PX.table(['Rep', 'Leads'], mine.map(u => '<tr><td>' + esc(repFull(u)) + '</td><td>' + num(asg[u] || 0) + '</td></tr>').concat(c.unassigned ? ['<tr><td>Nobody yet</td><td>' + num(c.unassigned) + '</td></tr>'] : []));
      h += '<div class="px-tools">' + (eff !== 'none' && c.unassigned ? '<button type="button" class="p-btn" data-asrun="' + l.id + '">Give unassigned leads to reps</button>' : '') + '</div>';
      h += '<div class="px-form r17-row">' + f('Move leads from', '<select id="mvFrom' + l.id + '">' + opt('', 'Nobody yet') + mine.map(u => opt(u, repName(u))).join('') + '</select>') +
        f('to', '<select id="mvTo' + l.id + '">' + mine.map(u => opt(u, repName(u))).join('') + '</select>') + '</div>' +
        '<div class="px-tools"><button type="button" class="p-btn is-ghost" data-mv="' + l.id + '">Move all of them</button></div>' +
        '<small class="p-hint">Leads you move by hand stay with that rep when they come back from resting. Do-not-call and duplicate rows are never given out.</small>';
      return h + '</fieldset>';
    }
    function recycleBox(l, c){
      const bits = [num(c.retired || 0) + ' resting'];
      if (c.next_back) bits.push('next back on ' + R47.day(c.next_back));
      if (c.back_soon) bits.push(num(c.back_soon) + ' back within 7 days');
      if (c.returned) bits.push(num(c.returned) + ' came back so far');
      return '<fieldset class="r17-box"><legend>Calling again and resting</legend><div class="px-form r17-row">' +
        f('Retire after this many no-answers', '<input type="number" min="1" max="50" step="1" data-rc="recycle_after" value="' + (l.recycle_after == null ? '' : l.recycle_after) + '" placeholder="' + DEF.recycle_after + '">') +
        f('Bring it back after (days)', '<input type="number" min="1" max="730" step="1" data-rc="recycle_days" value="' + (l.recycle_days == null ? '' : l.recycle_days) + '" placeholder="' + DEF.recycle_days + '">') + '</div>' +
        '<p class="p-hint">' + esc(bits.join(' · ')) + '</p>' +
        '<small class="p-hint">Empty boxes use the defaults at the top of this page. A lead that rests leaves My lead lists and the Calling queue, then comes back by itself. Do not call and Wrong number never come back.</small></fieldset>';
    }
    const cashLine = l => l.skip_cash_entry_id ? 'In Cash: ' + usd(l.skip_cost) + ' under Skip tracing, dated ' + R47.day(l.skip_sent_on || l.skip_back_on || PX.isoDay(new Date())) + '.' : 'Saving a cost adds one expense to Cash (Skip tracing). Clearing it removes the expense.';
    function manage(l, c){
      return '<div class="r17-manage">' +
        '<fieldset class="r17-box"><legend>Reps who call this list</legend><div class="r17-chips">' + (reps.length ? reps.map(m => '<label><input type="checkbox" data-rep="' + m.user_id + '"' + ((l.reps || []).includes(m.user_id) ? ' checked' : '') + '> ' + esc(m.name) + '</label>').join('') : '<small>No team members yet.</small>') + '</div>' +
        '<small class="p-hint">Reps see the list on their “My lead lists” page, without do-not-call or duplicate rows.</small></fieldset>' +
        assignBox(l, c) + recycleBox(l, c) +
        '<fieldset class="r17-box"><legend>Skip trace</legend><div class="px-form r17-row">' +
          f('Status', '<select data-sk="skip_status">' + SKIP.map(x => opt(x[0], x[1], l.skip_status === x[0])).join('') + '</select>') +
          f('Company', '<input type="text" data-sk="skip_vendor" maxlength="60" value="' + esc(l.skip_vendor || '') + '" placeholder="e.g. BatchSkipTracing">') +
          f('Sent on', '<input type="date" data-sk="skip_sent_on" value="' + esc(l.skip_sent_on || '') + '">') + f('Back on', '<input type="date" data-sk="skip_back_on" value="' + esc(l.skip_back_on || '') + '">') +
          f('Cost ($)', '<input type="number" data-sk="skip_cost" min="0" step="0.01" value="' + (l.skip_cost == null ? '' : l.skip_cost) + '">') + '</div>' +
          '<p class="p-hint" id="llcash' + l.id + '">' + esc(cashLine(l)) + '</p>' +
          '<p class="p-hint">' + num(c.rows || 0) + ' records · ' + num(c.phones || 0) + ' with a phone · ' + num(c.found || 0) + ' found by skip trace · ' + num(c.nf || 0) + ' not found</p>' +
          '<div class="px-tools"><button type="button" class="p-btn is-ghost" data-skipcsv="' + l.id + '">Download rows with no phone</button>' +
          '<label class="p-btn is-ghost r17-filebtn">Upload skip trace results<input type="file" accept=".csv,text/csv" data-skipup="' + l.id + '" hidden></label></div>' +
          '<div class="r47-prog" id="llp' + l.id + '" hidden></div>' +
          '<small class="p-hint">Results are matched by property address and ZIP. Phones found go into the list and are checked against your do-not-call list.</small></fieldset>' +
        '<div class="px-tools"><button type="button" class="p-btn" data-clean="' + l.id + '">Download clean CSV</button>' +
          '<button type="button" class="p-btn is-ghost" data-ll="' + l.id + '" aria-pressed="' + l.active + '">' + (l.active ? 'Retire this list' : 'Put back in use') + '</button>' +
          '<button type="button" class="p-btn is-ghost" data-del="' + l.id + '">Delete list</button><span class="p-hint" id="llm' + l.id + '" role="status"></span></div></div>';
    }
    function uploadCard(){
      let inner = '<form class="px-form" id="llForm" novalidate>' + f('Name', '<input type="text" id="llName" maxlength="80" required placeholder="e.g. Polk County vacant land, Nov">', 'px-wide') +
        f('Kind', '<select id="llKind">' + opt('land', 'Land') + opt('house', 'Houses') + opt('other', 'Other') + '</select>') + f('State', '<select id="llState">' + opt('', '–') + PX.STATES.map(s => opt(s, s)).join('') + '</select>') +
        f('County', '<input type="text" id="llCounty" maxlength="60">') + f('Source', '<input type="text" id="llSource" maxlength="80" placeholder="e.g. PropStream, county records">') +
        f('Cost ($)', '<input type="number" id="llCost" min="0" step="0.01">') +
        '<fieldset class="r17-box px-wide"><legend>Reps and who gets the leads</legend><div class="r17-chips">' + (reps.length ? reps.map(m => '<label><input type="checkbox" data-uprep="' + m.user_id + '"> ' + esc(m.name) + '</label>').join('') : '<small>No team members yet.</small>') + '</div>' +
          '<div class="px-form r17-row">' + f('Rule', '<select id="llAs">' + opt('', 'Use the default: ' + (MODES.find(m => m[0] === DEF.assign_mode) || MODES[0])[1]) + MODES.map(m => opt(m[0], m[1])).join('') + '</select>') + '</div>' +
          '<small class="p-hint">The rule runs as the rows are saved. You can change reps and the rule later under Manage.</small></fieldset>' +
        f('CSV file (optional)', '<input type="file" id="llFile" accept=".csv,text/csv">', 'px-wide') + '<div id="llMap" class="px-wide"></div><div class="r47-prog px-wide" id="llProg" hidden></div>' +
        '<div class="px-tools px-wide"><button class="p-btn" type="submit" id="llSave">Save list</button><span class="p-hint" id="llMsg" role="status"></span></div></form>';
      return card('Add a list', 'CSV from PropStream, DataTree, county records…', inner);
    }
    const tile = (v, l, s) => '<div class="px-tile"><b>' + v + '</b><span>' + esc(l) + '</span>' + (s ? '<small>' + esc(s) + '</small>' : '') + '</div>';
    const OLD = [['stack', 'Keep them and stack them (they rank higher)'], ['leave', 'Leave them out'], ['hide', 'Keep them but hide them from reps']];
    function mapHtml(){
      if (!U.rows) return '';
      const c = U.check, o = U.opt;
      return '<div class="r17-map"><p><b>' + esc(U.file) + '</b>: ' + plural(U.rows.length, 'row') + '. Match the columns:</p><div class="r17-row">' +
        FIELDS.map(fl => f(fl[1], '<select data-map="' + fl[0] + '"><option value="">– not in file –</option>' + U.heads.map((h, i) => opt(i, h || 'Column ' + (i + 1), U.map[fl[0]] === i)).join('') + '</select>')).join('') + '</div>' +
        (c ? '<div class="px-tiles r17-checks">' +
          tile(num(c.total), 'rows in the file', num(c.noPhone) + ' with no phone') +
          tile(num(c.dupFile), 'duplicates in the file', 'same phone or same address') +
          tile(num(c.dupOld), 'already on a saved list', o.old === 'stack' ? 'will be stacked' : o.old === 'leave' ? 'left out' : 'kept, hidden from reps') +
          tile(num(c.dnc), 'on your do-not-call list', c.dncNote || '') +
          tile(num(c.keep), 'rows to save', c.stack ? num(c.stack) + ' stacked' : '') + '</div>' +
          '<label class="r17-check"><input type="checkbox" id="llDropDup"' + (o.dd ? ' checked' : '') + '> Leave out duplicates inside this file</label>' +
          '<div class="px-form r17-row">' + f('Leads already on another list', '<select id="llOld">' + OLD.map(x => opt(x[0], x[1], o.old === x[0])).join('') + '</select>') + '</div>' +
          '<label class="r17-check"><input type="checkbox" id="llDropDnc"' + (o.dn ? ' checked' : '') + '> Leave out do-not-call numbers (if kept, they’re marked and hidden from reps)</label>'
          : '<p class="p-loading">Checking duplicates and do-not-call…</p>') + '</div>';
    }
    // L7: who is kept, who is stacked, who is saved but hidden (the same plan the tiles show and the save uses)
    function plan(){
      const o = U.opt, keep = []; let stack = 0;
      (U.recs || []).forEach(x => {
        x._hide = false; x._stack = false;
        if (o.dn && x._dnc) return;
        if (x._dupFile) { if (o.dd) return; x._hide = true; }
        else if (x._dupOld) { if (o.old === 'leave') return; if (o.old === 'hide') x._hide = true; else { x._stack = true; stack++; } }
        keep.push(x);
      });
      return { keep, stack };
    }
    function count(){
      if (!U.check) return;
      const p = plan(); U.check.keep = p.keep.length; U.check.stack = p.stack;
      const box = $('llMap'); if (box) box.innerHTML = mapHtml();
    }
    // ---- the lists, the defaults card, the stacked card: drawn in their own boxes so a big upload isn't wiped by a click in Manage ----
    function drawLists(){ const b = $('llLists'); if (b) b.innerHTML = card('Your lists', plural(lists.filter(x => x.active).length, 'in use'), lists.length ? lists.map(listCard).join('') : empty('No lists yet.')); }
    function rulesCard(){
      const defMap = DEF.map, sts = Object.keys(defMap).sort();
      const mapHtml2 = DEF.assign_mode === 'by_state' ? '<div class="r47-defmap">' + (sts.length ? PX.table(['State', 'Rep', ''], sts.map(s => '<tr><td><b>' + esc(s) + '</b></td><td>' + esc(defMap[s] ? repFull(defMap[s]) : '–') + '</td><td><button type="button" class="p-btn is-ghost" data-defrm="' + esc(s) + '">Remove</button></td></tr>')) : '<p class="p-hint">No states yet.</p>') +
        '<div class="px-form r17-row">' + f('State', '<select id="defSt">' + opt('', 'Pick…') + PX.STATES.filter(s => !(s in defMap)).map(s => opt(s, s)).join('') + '</select>') + f('Rep', '<select id="defRep">' + opt('', 'Pick…') + reps.map(m => opt(m.user_id, m.name)).join('') + '</select>') + '</div>' +
        '<div class="px-tools"><button type="button" class="p-btn is-ghost" data-defadd>Add state</button></div></div>' : '';
      return card('Rules for every list', 'Each list can use its own under Manage',
        '<div class="px-form r17-row">' + f('Give new leads to reps by', '<select data-def="assign_mode">' + MODES.map(m => opt(m[0], m[1], DEF.assign_mode === m[0])).join('') + '</select>') +
        f('Retire a lead after this many no-answers', '<input type="number" min="1" max="50" step="1" data-def="recycle_after" value="' + DEF.recycle_after + '">') +
        f('Bring it back after (days)', '<input type="number" min="1" max="730" step="1" data-def="recycle_days" value="' + DEF.recycle_days + '">') + '</div>' + mapHtml2 +
        '<p class="p-hint" id="llRulesMsg" role="status"></p><small class="p-hint">The rule runs when leads are added to a list with reps, and when resting leads come back. Do not call and Wrong number never come back.</small>');
    }
    function drawRules(){ const b = $('llRules'); if (b) b.innerHTML = rulesCard(); }
    const stacked2 = () => Object.values(counts).reduce((a, c) => a + (+c.stack2 || 0), 0);
    function stackCard(){
      return card('Stacked leads', stacked2() ? num(stacked2()) + ' leads on 2+ lists' : 'None yet',
        '<div class="px-form r17-row">' + f('On at least', '<select id="stMin">' + opt('2', '2 lists') + opt('3', '3 lists') + opt('4', '4 lists') + '</select>') +
        f('List', '<select id="stList">' + opt('', 'All lists') + lists.map(l => opt(l.id, l.name)).join('') + '</select>') + '</div>' +
        '<div class="px-tools"><button type="button" class="p-btn is-ghost" data-stackgo>Show stacked leads</button><button type="button" class="p-btn is-ghost" data-stackcsv>Download CSV</button><span class="p-hint" id="llStackMsg" role="status"></span></div>' +
        '<div id="llStackOut"></div><small class="p-hint">A lead is stacked when its phone or its address is on more than one list in use. Reps see “On N lists” and get those leads first.</small>');
    }
    function drawStack(){ const b = $('llStack'); if (!b) return; const keep = { min:$('stMin') && $('stMin').value, list:$('stList') && $('stList').value, out:$('llStackOut') && $('llStackOut').innerHTML, msg:$('llStackMsg') && $('llStackMsg').textContent };
      b.innerHTML = stackCard(); if (keep.min) $('stMin').value = keep.min; if (keep.list != null && lists.some(l => String(l.id) === keep.list)) $('stList').value = keep.list; if (keep.out) $('llStackOut').innerHTML = keep.out; if (keep.msg) $('llStackMsg').textContent = keep.msg; }
    function shell(){
      body.innerHTML = '<div id="llUp"></div><div id="llRules"></div><div id="llStack"></div><div id="llLists"></div>' +
        '<p class="p-hint">Do-not-call numbers live in <a href="#logs">Logs › Do not call</a>. Only your own list is checked here: scrub against the national registry before uploading.</p>';
      $('llUp').innerHTML = uploadCard(); drawRules(); drawStack(); drawLists();
    }
    const rec = row => { const o = {}; FIELDS.forEach(fl => { const i = U.map[fl[0]]; o[fl[0]] = i == null || i === '' ? null : (String(row[+i] || '').trim() || null); }); if (o.state) o.state = o.state.toUpperCase().slice(0, 2); return o; };
    async function runCheck(){
      const run = ++U.run; U.check = null; const box = $('llMap'); if (box) box.innerHTML = mapHtml();
      const prog = U.prog = U.prog || progress($('llProg'), [['read', 'Rows read', 15], ['match', 'Matched to saved lists and do-not-call', 40], ['dedupe', 'Rows checked for duplicates', 5], ['save', 'Saved', 40]]);
      prog.finish('read', U.rows.length); prog.reset('match'); prog.reset('dedupe'); prog.reset('save');
      const recs = U.rows.map(rec);
      const phones = [...new Set(recs.flatMap(x => [x.phone, x.phone2]).map(phoneNorm).filter(p => p.length >= 10))], addrs = [...new Set(recs.filter(x => x.address).map(x => addrKey(x.address, x.zip)))];
      const total = phones.length + Math.max(phones.length, addrs.length); let did = 0;
      prog.set('match', 0, total);
      let dnc = new Set(), oldP = new Set(), oldA = new Set(), note = '';
      for (let i = 0; i < phones.length; i += 2000) {
        const d = await safe(db().rpc('dnc_check_many', { p_phones:phones.slice(i, i + 2000) })); if (run !== U.run) return;
        if (d.error) note = 'couldn’t check, try again'; (d.data || []).forEach(p => dnc.add(p));
        did += Math.min(2000, phones.length - i); prog.set('match', did, total);
      }
      for (let i = 0; i < Math.max(phones.length, addrs.length); i += 1000) {
        const d = await safe(db().rpc('lead_dupes', { p_phones:phones.slice(i, i + 1000), p_addrs:addrs.slice(i, i + 1000) })); if (run !== U.run) return;
        ((d.data || {}).phones || []).forEach(p => oldP.add(p)); ((d.data || {}).addrs || []).forEach(a => oldA.add(a));
        did += Math.min(1000, Math.max(phones.length, addrs.length) - i); prog.set('match', did, total);
      }
      prog.finish('match', total);
      // duplicates inside the file: the first row with a phone or an address is kept, later ones are the duplicates
      const seenP = new Set(), seenA = new Set();
      recs.forEach((x, i) => { const p = phoneNorm(x.phone), a = x.address ? addrKey(x.address, x.zip) : '';
        x._dupFile = (p.length >= 10 && seenP.has(p)) || (a && seenA.has(a)); if (p.length >= 10) seenP.add(p); if (a) seenA.add(a);
        if (i % 20000 === 19999) prog.set('dedupe', i + 1, recs.length); });
      recs.forEach(x => { const p = phoneNorm(x.phone), p2 = phoneNorm(x.phone2);
        x._dnc = dnc.has(p) || dnc.has(p2); x._dupOld = (p.length >= 10 && oldP.has(p)) || (x.address && oldA.has(addrKey(x.address, x.zip))); if (x._dnc && !dnc.has(p) && dnc.has(p2)) x.phone2 = null; });
      if (run !== U.run) return;
      prog.finish('dedupe', recs.length);
      U.recs = recs;
      U.check = { total:recs.length, noPhone:recs.filter(x => phoneNorm(x.phone).length < 10).length, dupFile:recs.filter(x => x._dupFile).length, dupOld:recs.filter(x => x._dupOld && !x._dupFile).length, dnc:recs.filter(x => x._dnc).length, dncNote:note };
      count();
    }
    shell();

    async function reload(){ keepOpen = openId; await V.lists.open(el, ok); }
    // L10: give leads nobody has yet to reps by the list's rule, a chunk at a time
    async function applyRule(id){
      let after = 0, total = 0;
      for (;;) {
        const x = await safe(db().rpc('lead_assign_list', { p_list:id, p_after:after, p_limit:500 }));
        if (x.error || !x.data) { say('llm' + id, errText(x, 'Couldn’t give the leads out. Try again.')); return total; }
        total += +x.data.n || 0; after = x.data.last || after; say('llm' + id, 'Giving leads to reps… ' + num(total));
        if (x.data.done) break;
      }
      return total;
    }
    async function patchList(l, patch, msgId){
      const x = await safe(db().from('lead_lists').update(patch).eq('id', l.id).select('*').single());
      if (x.error) { say(msgId || 'llm' + l.id, errText(x, 'Couldn’t save.')); return null; }
      Object.assign(l, x.data); return x.data;
    }
    body.addEventListener('change', async e => {
      const t = e.target;
      if (t.id === 'llFile') {
        const file = t.files[0]; if (!file) { U.rows = null; U.run++; if ($('llMap')) $('llMap').innerHTML = ''; if (U.prog) U.prog.hide(); U.prog = null; return; }
        if (file.size > 25 * 1048576) { say('llMsg', 'That file is over 25 MB. Split it first.'); return; }
        U.run++; U.recs = null; U.check = null; U.resume = null;
        const prog = U.prog = progress($('llProg'), [['read', 'Rows read', 15], ['match', 'Matched to saved lists and do-not-call', 40], ['dedupe', 'Rows checked for duplicates', 5], ['save', 'Saved', 40]]);
        say('llMsg', ''); prog.set('read', 0, null);
        let text; try { text = await file.text(); } catch(er) { say('llMsg', 'Couldn’t open that file.'); return; }
        const rows = await parseCsv(text, n => prog.set('read', n, null));
        if (rows.length < 2) { prog.hide(); say('llMsg', 'That file has no rows under the header.'); return; }
        U.heads = rows[0].map(h => h.trim()); U.rows = rows.slice(1); U.file = file.name; U.map = guess(U.heads);
        if (!$('llName').value.trim()) $('llName').value = file.name.replace(/\.csv$/i, '').slice(0, 80);
        await runCheck(); return;
      }
      if (t.dataset.map != null && t.closest('#llMap')) { U.map[t.dataset.map] = t.value === '' ? undefined : +t.value; await runCheck(); return; }
      if (t.id === 'llDropDup') { U.opt.dd = t.checked; count(); return; }
      if (t.id === 'llDropDnc') { U.opt.dn = t.checked; count(); return; }
      if (t.id === 'llOld') { U.opt.old = t.value; count(); return; }
      // defaults for every list
      const df = t.closest('[data-def]');
      if (df) {
        const k = df.dataset.def; let v = df.value;
        if (k !== 'assign_mode') { v = Math.round(+v); const lim = k === 'recycle_after' ? 50 : 730; if (!(v >= 1 && v <= lim)) { say('llRulesMsg', 'Use a number from 1 to ' + lim + '.'); df.value = DEF[k]; return; } }
        const x = await safe(db().from('call_settings').upsert({ key:k, value:String(v), updated_at:new Date().toISOString() }, { onConflict:'key' }));
        if (x.error) return say('llRulesMsg', errText(x, 'Couldn’t save.'));
        DEF[k] = k === 'assign_mode' ? v : +v; if (k === 'assign_mode') { drawRules(); drawLists(); } say('llRulesMsg', 'Saved.'); return;
      }
      const rep = t.closest('[data-rep]');
      if (rep) { const id = +rep.closest('[data-list]').dataset.list, l = lists.find(x => x.id === id), set = new Set(l.reps || []);
        rep.checked ? set.add(rep.dataset.rep) : set.delete(rep.dataset.rep);
        const x = await safe(db().from('lead_lists').update({ reps:[...set] }).eq('id', id)); if (x.error) { rep.checked = !rep.checked; say('llm' + id, errText(x, 'Couldn’t save.')); return; }
        l.reps = [...set]; say('llm' + id, 'Saved.');
        if (modeOf(l) !== 'none') await applyRule(id);   // a rep taken off the list leaves their leads unassigned; the rule picks them up again
        await refresh(); say('llm' + id, 'Saved.');
        return; }
      const as = t.closest('[data-as]');
      if (as) { const id = +as.closest('[data-list]').dataset.list, l = lists.find(x => x.id === id);
        const v = await patchList(l, { assign_mode:as.value || null }); if (!v) return;
        if (modeOf(l) !== 'none') await applyRule(id);
        await refresh(); say('llm' + id, 'Saved.'); return; }
      const ms = t.closest('[data-mapst]');
      if (ms) { const id = +ms.closest('[data-list]').dataset.list, l = lists.find(x => x.id === id), map = Object.assign({}, l.state_rep || {}); map[ms.dataset.mapst] = ms.value;
        const v = await patchList(l, { state_rep:map }); if (!v) return;
        // leads of that state that are not moved by hand follow the new pick
        await safe(db().from('lead_records').update({ assigned_to:null }).eq('list_id', id).eq('state', ms.dataset.mapst).eq('assigned_manual', false).eq('dnc', false).eq('dup', false).is('recycle_on', null));
        await applyRule(id); await refresh(); say('llm' + id, 'Saved.'); return; }
      const rc = t.closest('[data-rc]');
      if (rc) { const id = +rc.closest('[data-list]').dataset.list, l = lists.find(x => x.id === id), k = rc.dataset.rc; let v = rc.value === '' ? null : Math.round(+rc.value);
        const lim = k === 'recycle_after' ? 50 : 730; if (v != null && !(v >= 1 && v <= lim)) { say('llm' + id, 'Use a number from 1 to ' + lim + '.'); rc.value = l[k] == null ? '' : l[k]; return; }
        const x = await patchList(l, { [k]:v }); if (x) say('llm' + id, 'Saved.'); return; }
      const sk = t.closest('[data-sk]');
      if (sk) { const id = +sk.closest('[data-list]').dataset.list, l = lists.find(x => x.id === id), k = sk.dataset.sk;
        let v = sk.value === '' ? null : k === 'skip_cost' ? +sk.value : sk.value; if (k === 'skip_status') v = v || 'not_sent';
        if (k === 'skip_cost' && v != null && !(v >= 0)) { say('llm' + id, 'The cost can’t be negative.'); sk.value = l.skip_cost == null ? '' : l.skip_cost; return; }
        const patch = { [k]:v }; if (k === 'skip_status' && v === 'sent' && !l.skip_sent_on) patch.skip_sent_on = PX.isoDay(new Date()); if (k === 'skip_status' && v === 'back' && !l.skip_back_on) patch.skip_back_on = PX.isoDay(new Date());
        const had = !!l.skip_cash_entry_id, x = await patchList(l, patch); if (!x) return;
        const cash = k === 'skip_cost' || patch.skip_sent_on || patch.skip_back_on || k === 'skip_vendor';
        say('llm' + id, cash && x.skip_cash_entry_id ? (had ? 'Saved. The Cash expense is updated.' : 'Saved. The Cash expense is added.') : cash && had && !x.skip_cash_entry_id ? 'Saved. The Cash expense is removed.' : 'Saved.');
        say('llcash' + id, cashLine(l)); if (patch.skip_sent_on || patch.skip_back_on) { drawLists(); }
        return; }
      const up = t.closest('[data-skipup]');
      if (up && up.files[0]) await skipUpload(+up.dataset.skipup, up.files[0]);
    });
    // save rows 500 at a time; if a batch fails, look at what the list really holds before trying again so nothing is saved twice
    async function saveRows(listId, keep, from, prog){
      const toRow = k => ({ owner_name:k.owner_name, phone:k.phone ? phoneShow(k.phone) : null, phone2:k.phone2 ? phoneShow(k.phone2) : null, email:k.email, address:k.address, city:k.city, state:k.state, zip:k.zip, county:k.county,
        dnc:!!k._dnc, dup:!!k._hide, skip_status:phoneNorm(k.phone).length >= 10 ? 'found' : 'not_sent' });
      prog.set('save', from, keep.length);
      for (let i = from; i < keep.length; i += 500) {
        const part = keep.slice(i, i + 500).map(toRow); let w = null;
        for (let tries = 0; tries < 3; tries++) {
          w = await safe(db().rpc('lead_save_batch', { p_list:listId, p_rows:part }));
          if (!w.error) break;
          await sleep(900 * (tries + 1));
          const c = await safe(db().from('lead_records').select('id', { count:'exact', head:true }).eq('list_id', listId));
          if (!c.error && c.count >= i + part.length) { w = { data:part.length }; break; }   // the batch did go through, the answer was lost
          if (!c.error && c.count !== i) return { ok:false, saved:c.count || 0, error:w.error };
        }
        if (w.error) return { ok:false, saved:i, error:w.error };
        prog.set('save', Math.min(keep.length, i + 500), keep.length);
      }
      prog.finish('save', keep.length);
      return { ok:true };
    }
    async function finishUpload(listId, keep, stacked){
      await refreshData(); U.rows = null; U.recs = null; U.check = null; U.resume = null; U.run++;
      const prog = U.prog; $('llUp').innerHTML = uploadCard(); drawLists(); drawStack();
      U.prog = null; if (prog) prog.hide();
      say('llMsg', num(keep) + ' leads saved' + (stacked ? ', ' + num(stacked) + ' of them stacked with other lists' : '') + '.');
    }
    body.addEventListener('submit', async e => {
      if (e.target.id !== 'llForm') return; e.preventDefault();
      const name = $('llName').value.trim(); if (!name) return say('llMsg', 'Name the list first.');
      if (U.rows && !U.check) return say('llMsg', 'Still checking the file. One moment.');
      const btn = $('llSave'); btn.disabled = true;
      const p = U.recs ? plan() : { keep:[], stack:0 }, keep = p.keep;
      const picked = [...body.querySelectorAll('[data-uprep]:checked')].map(x => x.dataset.uprep);
      const x = await safe(db().from('lead_lists').insert({ name, kind:$('llKind').value, state:$('llState').value || null, county:$('llCounty').value.trim() || null, source:$('llSource').value.trim() || null,
        records:U.recs ? keep.length : null, cost:$('llCost').value ? +$('llCost').value : null, reps:picked, assign_mode:$('llAs').value || null }).select('id').single());
      if (x.error) { btn.disabled = false; return say('llMsg', errText(x, 'Couldn’t add it. Try again.')); }
      const listId = x.data.id;
      if (keep.length) {
        const prog = U.prog || (U.prog = progress($('llProg'), [['read', 'Rows read', 15], ['match', 'Matched to saved lists and do-not-call', 40], ['dedupe', 'Rows checked for duplicates', 5], ['save', 'Saved', 40]]));
        say('llMsg', 'Saving…');
        const w = await saveRows(listId, keep, 0, prog);
        if (!w.ok) { btn.disabled = false; U.resume = { listId, keep, stack:p.stack }; say('llMsg', 'Saved ' + num(w.saved) + ' of ' + num(keep.length) + ' rows, then stopped: ' + errText({ error:w.error }, 'check your connection') + '. Press Continue to save the rest.');
          const m = $('llMsg'); if (m && !body.querySelector('[data-llresume]')) m.insertAdjacentHTML('afterend', ' <button type="button" class="p-btn is-ghost" data-llresume>Continue saving</button>'); return; }
      }
      await finishUpload(listId, keep.length, p.stack);
    });
    async function skipUpload(id, file){
      const l = lists.find(z => z.id === id), box = $('llp' + id), c = counts[id] || {};
      const prog = progress(box, [['read', 'Rows read', 15], ['match', 'Matched to the list and do-not-call', 40], ['save', 'Saved', 45]]);
      say('llm' + id, 'Reading the results…'); prog.set('read', 0, null);
      let text; try { text = await file.text(); } catch(er) { prog.hide(); return say('llm' + id, 'Couldn’t open that file.'); }
      const rows = await parseCsv(text, n => prog.set('read', n, null)); if (rows.length < 2) { prog.hide(); return say('llm' + id, 'That file has no rows.'); }
      prog.finish('read', rows.length - 1);
      const heads = rows[0].map(h => h.trim()), m = guess(heads);
      const phoneCols = heads.map((h, i) => [h, i]).filter(([h]) => /phone|mobile|cell|wireless/i.test(h)).map(x => x[1]);
      if (m.address == null || !phoneCols.length) { prog.hide(); return say('llm' + id, 'The file needs an address column and at least one phone column.'); }
      const found = new Map();
      rows.slice(1).forEach(r => { const k = addrKey(r[m.address], m.zip != null ? r[m.zip] : ''); const ps = phoneCols.map(i => phoneNorm(r[i])).filter(p => p.length === 10); if (!found.has(k) || ps.length) found.set(k, ps); });
      const allP = [...new Set([...found.values()].flat())], recTotal = c.rows || 0, mTotal = recTotal + allP.length;
      let recs = [], got = 0; prog.set('match', 0, mTotal);
      try { for (let from = 0; ; from += 1000) { const r = await safe(db().from('lead_records').select('*').eq('list_id', id).order('id').range(from, from + 999)); if (r.error) throw r.error; recs = recs.concat(r.data || []); got = recs.length; prog.set('match', Math.min(got, recTotal), mTotal); if (!r.data || r.data.length < 1000) break; } }
      catch (er) { prog.hide(); return say('llm' + id, 'Couldn’t open the list. Try again.'); }
      const dnc = new Set();
      for (let i = 0; i < allP.length; i += 2000) { const d = await safe(db().rpc('dnc_check_many', { p_phones:allP.slice(i, i + 2000) })); (d.data || []).forEach(p => dnc.add(p)); prog.set('match', recTotal + Math.min(allP.length, i + 2000), mTotal); }
      prog.finish('match', mTotal);
      let hit = 0, miss = 0, blocked = 0;
      const changes = recs.filter(x => found.has(addrKey(x.address, x.zip)) || found.has(addrKey(x.address, ''))).map(x => {
        const all = found.get(addrKey(x.address, x.zip)) || found.get(addrKey(x.address, '')), ps = all.filter(p => !dnc.has(p)), was = all.length;
        if (ps.length) hit++; else if (was) blocked++; else miss++;
        return { id:x.id, phone:ps[0] ? phoneShow(ps[0]) : x.phone, phone2:ps[1] ? phoneShow(ps[1]) : x.phone2, skip_status:ps.length ? 'found' : 'not_found', dnc:x.dnc || (!ps.length && was > 0) };
      });
      prog.set('save', 0, changes.length);
      for (let i = 0; i < changes.length; i += 500) {
        const part = changes.slice(i, i + 500); let w = null;
        for (let tries = 0; tries < 3; tries++) { w = await safe(db().rpc('lead_skip_batch', { p_list:id, p_rows:part })); if (!w.error) break; await sleep(900 * (tries + 1)); }   // updating the same rows twice is harmless
        if (w.error) return say('llm' + id, 'Saved ' + num(i) + ' of ' + num(changes.length) + ', then stopped: ' + errText(w, 'check your connection') + '. Upload the file again to finish.');
        prog.set('save', Math.min(changes.length, i + 500), changes.length);
      }
      prog.finish('save', changes.length);
      await safe(db().from('lead_lists').update({ skip_status:'back', skip_back_on:PX.isoDay(new Date()) }).eq('id', id));
      keepOpen = id; openId = id; await refresh();
      say('llm' + id, num(hit) + ' found, ' + num(miss) + ' not found' + (blocked ? ', ' + num(blocked) + ' only had do-not-call numbers' : '') + '. ' + num(recs.length - changes.length) + ' rows weren’t in the results.');
    }
    async function allRecords(id){
      let out = [];
      for (let from = 0; ; from += 1000) { const r = await safe(db().from('lead_records').select('*').eq('list_id', id).order('id').range(from, from + 999)); if (r.error) throw r.error; out = out.concat(r.data || []); if (!r.data || r.data.length < 1000) break; }
      return out;
    }
    async function stackQuery(limit){
      const min = +$('stMin').value || 2, list = $('stList').value ? +$('stList').value : null;
      const x = await safe(db().rpc('lead_stacked', { p_min:min, p_list:list, p_limit:limit }));
      if (x.error || !x.data) { say('llStackMsg', errText(x, 'Couldn’t load the stacked leads.')); return null; }
      return x.data;
    }
    body.addEventListener('click', async e => {
      const mo = e.target.closest('[data-more]'); if (mo) { openId = openId === +mo.dataset.more ? null : +mo.dataset.more; drawLists(); return; }
      const ll = e.target.closest('[data-ll]');
      if (ll) { ll.disabled = true; const x = await safe(db().from('lead_lists').update({ active:ll.getAttribute('aria-pressed') !== 'true' }).eq('id', +ll.dataset.ll)); if (!x.error) await reload(); else ll.disabled = false; return; }
      const del = e.target.closest('[data-del]');
      if (del) { const id = +del.dataset.del, l = lists.find(x => x.id === id);
        if (del.dataset.sure !== '1') { del.dataset.sure = '1'; del.textContent = 'Delete “' + l.name.slice(0, 30) + '” and its rows? Click again'; setTimeout(() => { if (del.isConnected) { del.dataset.sure = ''; del.textContent = 'Delete list'; } }, 5000); return; }
        del.disabled = true; const x = await safe(db().from('lead_lists').delete().eq('id', id));
        if (x.error) { del.disabled = false; say('llm' + id, /foreign key|violates/i.test(x.error.message || '') ? 'Calls or deals point to this list, so it can’t be deleted. Retire it instead.' : errText(x, 'Couldn’t delete.')); } else { openId = null; await refresh(); }
        return; }
      const cl = e.target.closest('[data-clean]'), sc = e.target.closest('[data-skipcsv]');
      if (cl || sc) { const id = +(cl || sc).dataset[cl ? 'clean' : 'skipcsv'], l = lists.find(x => x.id === id);
        let recs; try { recs = await allRecords(id); } catch (er) { return say('llm' + id, 'Couldn’t open the list. Try again.'); }
        const H = ['Owner name', 'Phone', 'Phone 2', 'Email', 'Property address', 'City', 'State', 'ZIP', 'County'];
        if (cl) { const rows = recs.filter(x => !x.dnc && !x.dup && x.phone); download(slug(l.name) + '-clean.csv', toCsv(H.concat(['Outcome']), rows.map(x => [x.owner_name, x.phone, x.phone2, x.email, x.address, x.city, x.state, x.zip, x.county, x.outcome])));
          say('llm' + id, num(rows.length) + ' rows with a phone, no do-not-call, no duplicates.'); }
        else { const rows = recs.filter(x => !x.dup && !x.phone && x.address); download(slug(l.name) + '-for-skip-trace.csv', toCsv(['Owner name', 'Property address', 'City', 'State', 'ZIP'], rows.map(x => [x.owner_name, x.address, x.city, x.state, x.zip])));
          say('llm' + id, num(rows.length) + ' rows with an address and no phone.'); }
        return;
      }
      const run = e.target.closest('[data-asrun]');
      if (run) { const id = +run.dataset.asrun; run.disabled = true; const n = await applyRule(id); await refresh(); say('llm' + id, num(n) + ' leads given to reps.'); return; }
      const mv = e.target.closest('[data-mv]');
      if (mv) { const id = +mv.dataset.mv, from = $('mvFrom' + id).value || null, to = $('mvTo' + id).value;
        if (from === to) return say('llm' + id, 'Pick two different people.');
        mv.disabled = true; let moved = 0;
        for (;;) { const x = await safe(db().rpc('lead_reassign', { p_list:id, p_from:from, p_to:to, p_limit:1000 })); if (x.error) { say('llm' + id, errText(x, 'Couldn’t move them.')); break; } moved += +x.data || 0; say('llm' + id, 'Moving… ' + num(moved)); if ((+x.data || 0) < 1000) break; }
        await refresh(); say('llm' + id, num(moved) + ' leads moved to ' + repName(to) + '.'); return; }
      if (e.target.closest('[data-llresume]')) {
        const R = U.resume; if (!R) return; e.target.closest('[data-llresume]').remove(); $('llSave').disabled = true;
        const c = await safe(db().from('lead_records').select('id', { count:'exact', head:true }).eq('list_id', R.listId)); const from = c.error ? 0 : (c.count || 0);
        const w = await saveRows(R.listId, R.keep, from, U.prog);
        if (!w.ok) { $('llSave').disabled = false; say('llMsg', 'Saved ' + num(w.saved) + ' of ' + num(R.keep.length) + ' rows, then stopped again. Press Continue to try once more.'); $('llMsg').insertAdjacentHTML('afterend', ' <button type="button" class="p-btn is-ghost" data-llresume>Continue saving</button>'); return; }
        await finishUpload(R.listId, R.keep.length, R.stack); return; }
      if (e.target.closest('[data-defadd]')) {
        const s = $('defSt').value, u = $('defRep').value; if (!s || !u) return say('llRulesMsg', 'Pick a state and a rep.');
        const map = Object.assign({}, DEF.map, { [s]:u });
        const x = await safe(db().from('call_settings').upsert({ key:'assign_state_rep', value:JSON.stringify(map), updated_at:new Date().toISOString() }, { onConflict:'key' }));
        if (x.error) return say('llRulesMsg', errText(x, 'Couldn’t save.')); DEF.map = map; drawRules(); drawLists(); say('llRulesMsg', 'Saved.'); return; }
      const drm = e.target.closest('[data-defrm]');
      if (drm) { const map = Object.assign({}, DEF.map); delete map[drm.dataset.defrm];
        const x = await safe(db().from('call_settings').upsert({ key:'assign_state_rep', value:JSON.stringify(map), updated_at:new Date().toISOString() }, { onConflict:'key' }));
        if (x.error) return say('llRulesMsg', errText(x, 'Couldn’t save.')); DEF.map = map; drawRules(); drawLists(); say('llRulesMsg', 'Saved.'); return; }
      if (e.target.closest('[data-stackgo]')) {
        say('llStackMsg', 'Looking…'); const d = await stackQuery(100); if (!d) return;
        say('llStackMsg', d.total ? 'Showing ' + num(Math.min(100, d.total)) + ' of ' + num(d.total) + '.' : 'No leads are on that many lists.');
        $('llStackOut').innerHTML = d.rows.length ? PX.table(['Owner', 'Phone', 'Property', 'On', 'Lists'], d.rows.map(x => '<tr><td>' + esc(x.owner_name || '–') + '</td><td>' + esc(x.phone || '–') + '</td><td>' + esc([x.address, x.city, x.state, x.zip].filter(Boolean).join(', ') || '–') + '</td><td>' + R47.badge(x.stack) + '</td><td>' + esc((x.lists || []).join(', ')) + '</td></tr>')) : '';
        return; }
      if (e.target.closest('[data-stackcsv]')) {
        say('llStackMsg', 'Getting the file…'); const d = await stackQuery(5000); if (!d) return;
        download('stacked-leads.csv', toCsv(['Owner name', 'Phone', 'Property address', 'City', 'State', 'ZIP', 'On lists', 'Lists'], d.rows.map(x => [x.owner_name, x.phone, x.address, x.city, x.state, x.zip, x.stack, (x.lists || []).join('; ')])));
        say('llStackMsg', num(d.rows.length) + ' leads in the file.'); }
    });
  }};

  // ======================================================================
  // My lead lists (reps)
  // ======================================================================
  V.mylists = { title:'My lead lists', sec:'member', async open(el, ok){
    const body = PX.page(el, 'Calls', 'My lead lists', 'The lists Amr gave you. Call only when the time shows green: it’s the seller’s local time, checked against the federal hours and their state’s rules.');
    const [r, rules] = await Promise.all([safe(db().rpc('my_lead_lists')), safe(db().from('calling_rules').select('*'))]);
    if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    const lists = r.data || [], CH = window.CallHours;
    if (CH && rules.data) CH.setRules(rules.data);
    let cur = null, recs = [], q = '', stacks = {}, note = '';
    function drawLists(){
      body.innerHTML = card('Your lists', plural(lists.length, 'list'), lists.length ? lists.map(l => '<div class="p-row"><span><b>' + esc(l.name) + '</b><br><small>' + esc([[l.county, l.state].filter(Boolean).join(', '), num(l.rows) + ' to call', num(l.worked) + ' worked', l.retired ? num(l.retired) + ' resting' : ''].filter(Boolean).join(' · ')) + '</small></span>' +
        '<button type="button" class="p-btn" data-openl="' + l.id + '">Open</button></div>').join('') : empty('No lists yet. Amr gives you lists from his Lead lists page.'));
    }
    const naHint = (x, l) => x.no_answers > 0 && x.outcome === 'No answer' ? '<small class="r47-na">' + x.no_answers + ' of ' + ((l && l.recycle_after) || 5) + ' no-answers</small>' : '';
    function drawOne(){
      const l = lists.find(x => x.id === cur), now = new Date();
      const rows = recs.filter(x => !q || (x.owner_name + ' ' + x.address + ' ' + x.phone + ' ' + x.city).toLowerCase().includes(q));
      body.innerHTML = '<div class="px-tools"><button type="button" class="p-btn is-ghost" data-back>All my lists</button><input class="wk-find" type="search" id="mlQ" placeholder="Search name, address or phone" value="' + esc(q) + '"></div>' +
        (note ? '<p class="p-hint" role="status">' + esc(note) + '</p>' : '') +
        card(l ? l.name : 'List', plural(rows.length, 'row'), rows.length ? PX.table(['Owner', 'Phone', 'Property', 'Their time', 'Outcome'], rows.slice(0, 500).map(x => {
          const ch = CH ? CH.check(x.state || (l && l.state), now) : null;
          return '<tr><td>' + esc(x.owner_name || '–') + R47.badge(stacks[x.id]) + '</td><td>' + (x.phone ? '<a href="tel:' + esc(phoneNorm(x.phone)) + '">' + esc(x.phone) + '</a>' : '–') + (x.phone2 ? '<br><small>' + esc(x.phone2) + '</small>' : '') + '</td>' +
            '<td>' + esc([x.address, x.city, x.state, x.zip].filter(Boolean).join(', ') || '–') + '</td>' +
            '<td>' + (ch ? pill(ch.time, ch.ok ? 'ok' : 'no') + (ch.ok ? '' : '<br><small>' + esc(ch.why) + '</small>') : '<small>No state</small>') + '</td>' +
            '<td><select data-out="' + x.id + '" aria-label="Outcome">' + opt('', '–') + OUTCOMES.map(o => opt(o, o, x.outcome === o)).join('') + '</select>' +
            (x.outcome === 'No answer' ? ' <button type="button" class="p-btn is-ghost r47-again" data-again="' + x.id + '">No answer again</button>' : '') + naHint(x, l) + '</td></tr>';
        })) + (rows.length > 500 ? '<p class="p-hint">Showing the first 500. Search to find others.</p>' : '') : empty('Nothing here.')) +
        '<p class="p-hint">Picking “Do not call” also adds the number to the team’s do-not-call list. Leads on more than one of your lists come first. After ' + ((l && l.recycle_after) || 5) + ' no-answers a lead rests for ' + ((l && l.recycle_days) || 60) + ' days, then comes back.</p>';
    }
    drawLists();
    // the outcome goes to the database; the answer says whether this was the no-answer that retires the lead (L9)
    async function save(x, v, sel){
      const l = lists.find(z => z.id === cur);
      const w = await safe(db().rpc('lead_record_outcome', { p_id:x.id, p_outcome:v }));
      if (w.error) { if (sel) sel.value = x.outcome || ''; return false; }
      const d = w.data || {}; x.outcome = v; if (d.no_answers != null) x.no_answers = d.no_answers;
      if (v === 'Do not call' && x.phone) await safe(db().rpc('dnc_add', { p_phone:x.phone, p_reason:'asked', p_note:'From a lead list' }));
      if (v === 'Wrong number' && x.phone) await safe(db().rpc('dnc_add', { p_phone:x.phone, p_reason:'wrong_number', p_note:'From a lead list' }));
      if (d.retired_until) { recs = recs.filter(z => z.id !== x.id); if (l) { l.retired = (+l.retired || 0) + 1; l.rows = Math.max(0, (+l.rows || 1) - 1); } note = 'That was no-answer ' + d.after + ' for ' + (x.owner_name || 'this lead') + ', so the lead rests until ' + R47.day(d.retired_until) + ' and then comes back.'; drawOne(); }
      else { note = ''; const row = sel ? sel.closest('tr') : null; if (row) { const cell = row.querySelectorAll('td')[4]; if (cell) { cell.querySelectorAll('.r47-na,.r47-again').forEach(n => n.remove()); if (v === 'No answer') cell.insertAdjacentHTML('beforeend', ' <button type="button" class="p-btn is-ghost r47-again" data-again="' + x.id + '">No answer again</button>' + naHint(x, l)); } } }
      return true;
    }
    body.addEventListener('click', async e => {
      if (e.target.closest('[data-back]')) { cur = null; q = ''; note = ''; drawLists(); return; }
      const ag = e.target.closest('[data-again]');
      if (ag) { const x = recs.find(z => z.id === +ag.dataset.again); if (!x) return; ag.disabled = true; const sel = ag.closest('td').querySelector('select'); const done = await save(x, 'No answer', sel); if (!done) ag.disabled = false; return; }
      const o = e.target.closest('[data-openl]'); if (!o) return;
      cur = +o.dataset.openl; body.innerHTML = PX.loading; note = '';
      recs = [];
      for (let from = 0; ; from += 1000) { const x = await safe(db().from('lead_records').select('id,owner_name,phone,phone2,address,city,state,zip,outcome,no_answers').eq('list_id', cur).eq('dnc', false).eq('dup', false).is('recycle_on', null).order('id').range(from, from + 999)); recs = recs.concat(x.data || []); if (!x.data || x.data.length < 1000) break; }
      stacks = await R47.stacks(cur); recs = R47.order(recs, stacks);
      drawOne();
    });
    body.addEventListener('input', e => { if (e.target.id === 'mlQ') { q = e.target.value.trim().toLowerCase(); const p = e.target.selectionStart; drawOne(); const i = $('mlQ'); i.focus(); i.setSelectionRange(p, p); } });
    body.addEventListener('change', async e => {
      const s = e.target.closest('[data-out]'); if (!s) return;
      const x = recs.find(r => r.id === +s.dataset.out); await save(x, s.value || null, s);
    });
  }};
})();
