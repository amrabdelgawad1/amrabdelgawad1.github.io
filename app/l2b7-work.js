// Lane 2 batch 7, no database changes: brings the Checklists card back to #tasks, and adds costs, sources, daily
// splits and a do-not-call re-check to the lead lists page. A new list now needs a source.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner, fmtDay, num, usd, empty, table } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const wrap = (name, after) => { const v = V[name]; if (!v) return; V[name] = Object.assign({}, v, { async open(el, ok){ await v.open.call(this, el, ok); if (!ok || ok()) await after(el, ok || (() => true)); } }); };

  // r22-alerts.js replaces the whole tasks page, which dropped the card round5.js added to it
  if (window.R5Checklists) wrap('tasks', window.R5Checklists);

  // ---------- a new list needs a source (capture phase, so it runs before the page saves) ----------
  document.addEventListener('submit', e => {
    if (e.target.id !== 'llForm') return;
    const src = document.getElementById('llSource'); if (!src || src.value.trim()) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const msg = document.getElementById('llMsg'); if (msg) msg.textContent = 'Add the source first, so results can be compared by source.';
    src.focus();
  }, true);

  // ---------- costs, sources, daily splits, do-not-call re-check ----------
  const phoneNorm = p => { const d = String(p || '').replace(/\D/g, ''); return d.length === 11 && d[0] === '1' ? d.slice(1) : d; };
  // a cell that a spreadsheet would read as a formula gets a leading apostrophe
  const cell = v => { v = v == null ? '' : String(v); if (/^[=@\t\r]/.test(v) || /^[+\-](?![\d\s().-]*$)/.test(v)) v = "'" + v; return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  const HEADS = ['Owner name', 'Phone', 'Phone 2', 'Property address', 'City', 'State', 'ZIP', 'Outcome'];
  const COLS = 'id,list_id,owner_name,phone,phone2,address,city,state,zip,outcome,dnc,dup,no_answers,recycle_on,assigned_to';
  function download(name, rows){
    const text = [HEADS].concat(rows.map(x => [x.owner_name, x.phone, x.phone2, x.address, x.city, x.state, x.zip, x.outcome])).map(r => r.map(cell).join(',')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + text], { type:'text/csv' })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  const slug = s => String(s || 'list').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'list';
  const isNew = x => !x.outcome && !(x.no_answers > 0) && !x.recycle_on;
  const tr = cells => '<tr>' + cells.map(c => '<td>' + c + '</td>').join('') + '</tr>';
  const per = (cost, n) => cost && n ? usd(cost / n) : '-';
  async function records(listId){
    let rows = [];
    for (let from = 0; from < 30000; from += 1000) {
      let q = db().from('lead_records').select(COLS); if (listId) q = q.eq('list_id', listId);
      const x = await safe(q.order('id').range(from, from + 999));
      if (x.error) return null;
      rows = rows.concat(x.data || []);
      if (!x.data || x.data.length < 1000) break;
    }
    return rows;
  }
  function draw(out, lists, stats, rows, people){
    const by = {}; rows.forEach(x => (by[x.list_id] = by[x.list_id] || []).push(x));
    const info = lists.map(l => {
      const mine = by[l.id] || [], usable = mine.filter(x => !x.dnc && !x.dup), called = mine.filter(x => !isNew(x)).length;
      const s = stats.get(l.id) || {};
      return { l, s, mine, usable, left:usable.filter(isNew), called, set:mine.filter(x => x.outcome === 'Appointment set').length,
        size:mine.length || +l.records || 0, back:mine.map(x => x.recycle_on).filter(Boolean).sort()[0] || '' };
    });
    const costs = table(['List', 'Cost', 'Cost per record', 'Dials', 'Conversations', 'Appointments', 'Deals', 'Contracts', 'Closed', 'Cost per appointment', 'Cost per deal', 'Appointment rate', 'Profit'], info.map(i => tr(['<b dir="auto">' + esc(i.l.name) + '</b>',
      i.l.cost != null ? usd(i.l.cost) : '-', i.l.cost && i.size ? '$' + (i.l.cost / i.size).toFixed(2) : '-',
      num(+i.s.dials || 0), num(+i.s.conversations || 0), num(+i.s.appointments || 0), num(+i.s.deals || 0), num(+i.s.contracts || 0), num(+i.s.closed || 0), per(i.l.cost, +i.s.appointments), per(i.l.cost, +i.s.deals),
      i.called ? Math.round(i.set / i.called * 100) + '%' : '-', i.s.profit != null ? usd(i.s.profit) : '-'])));
    const groups = {};
    info.forEach(i => {
      const month = String(i.l.created_at || '').slice(0, 7), source = (i.l.source || '').trim() || 'No source';
      const g = groups[month + '|' + source.toLowerCase()] = groups[month + '|' + source.toLowerCase()] || { month, source, lists:0, cost:0, appts:0, deals:0, profit:0 };
      g.lists++; g.cost += +i.l.cost || 0; g.appts += +i.s.appointments || 0; g.deals += +i.s.deals || 0; g.profit += +i.s.profit || 0;
    });
    const sources = table(['Month added', 'Source', 'Lists', 'Cost', 'Appointments', 'Deals', 'Profit', 'Return'], Object.values(groups).sort((a, b) => b.month.localeCompare(a.month) || b.profit - a.profit).map(g => tr([
      g.month ? esc(fmtDay(g.month + '-15', { month:'short', year:'numeric' })) : '-', '<span dir="auto">' + esc(g.source) + '</span>', num(g.lists), usd(g.cost), num(g.appts), num(g.deals), usd(g.profit),
      g.cost ? Math.round((g.profit - g.cost) / g.cost * 100) + '%' : '-'])));
    const cards = info.filter(i => i.mine.length).map(i => {
      const reps = {}; i.usable.forEach(x => { const k = x.assigned_to || ''; const r = reps[k] = reps[k] || { all:0, left:0 }; r.all++; if (isNew(x)) r.left++; });
      const done = i.usable.length && !i.left.length;
      return '<article class="l2y-list" data-l="' + i.l.id + '"><h3 dir="auto">' + esc(i.l.name) + '</h3>' +
        (done ? '<p><b>Worked out</b>' + (i.back ? ' · <span>first leads come back ' + esc(fmtDay(i.back)) + '</span>' : '') + '</p>' : '<p class="p-hint">Not called yet: ' + num(i.left.length) + '</p>') +
        Object.keys(reps).sort().map(k => '<div class="p-row"><span>' + (k ? '<b dir="auto">' + esc(people.get(k) || 'Someone') + '</b>' : '<b>Not assigned</b>') +
          '<br><small><span>Leads: ' + num(reps[k].all) + '</span> · <span>Not called: ' + num(reps[k].left) + '</span> · <span>Days left: <span data-days="' + reps[k].left + '"></span></span></small></span>' +
          (reps[k].left ? '<button type="button" class="p-btn is-ghost" data-split="' + esc(k) + '">Download next day</button>' : '') + '</div>').join('') +
        '<div class="px-tools"><button type="button" class="p-btn is-ghost" data-recheck>Re-check do not call</button></div><p class="p-hint" data-msg role="status"></p></article>';
    }).join('');
    out.innerHTML = '<h3>Cost per result</h3>' + costs + '<h3>Source return by month</h3>' + sources +
      '<h3>Daily splits</h3><label>Leads a rep calls in a day <input type="number" data-pace min="1" max="1000" value="50"></label><div class="l2y-grid">' + cards + '</div>';
  }
  wrap('lists', async (el, ok) => {
    if (!isOwner()) return;
    const w = el.querySelector('.p-wrap'); if (!w) return;
    const host = document.createElement('details'); host.className = 'p-card'; host.classList.add('l2y');
    host.innerHTML = '<summary>Costs, sources and daily splits</summary><div data-out></div>';
    w.appendChild(host);
    let done = false, info = { names:new Map(), rows:[] };
    const pace = () => Math.max(1, +(host.querySelector('[data-pace]') || {}).value || 50);
    const days = () => host.querySelectorAll('[data-days]').forEach(s => { s.textContent = num(Math.ceil(+s.dataset.days / pace())); });
    host.addEventListener('toggle', async () => {
      if (!host.open || done) return; done = true;
      const out = host.querySelector('[data-out]'); out.innerHTML = '<p class="p-hint">Counting…</p>';
      const [ls, st, mem, rows] = await Promise.all([safe(db().from('lead_lists').select('id,name,source,cost,records,created_at').order('created_at', { ascending:false })),
        safe(db().rpc('portal_list_stats')), safe(db().from('members').select('user_id,name')), records()]);
      if (!ok()) return;
      if (ls.error || st.error || !rows) { done = false; out.innerHTML = empty('Couldn’t load the report.'); return; }
      const people = new Map((mem.data || []).map(m => [m.user_id, m.name]));
      info = { names:new Map((ls.data || []).map(l => [l.id, l.name])), rows };
      if (!(ls.data || []).length) { out.innerHTML = empty('No records yet.'); return; }
      draw(out, ls.data, new Map((st.data || []).map(x => [x.id, x])), rows, people); days();
    });
    host.addEventListener('input', e => { if (e.target.matches('[data-pace]')) days(); });
    host.addEventListener('click', async e => {
      const art = e.target.closest('[data-l]'); if (!art) return;
      const id = +art.dataset.l, name = info.names.get(id), msg = art.querySelector('[data-msg]');
      const split = e.target.closest('[data-split]');
      if (split) {
        const next = info.rows.filter(x => x.list_id === id && !x.dnc && !x.dup && isNew(x) && (x.assigned_to || '') === split.dataset.split).slice(0, pace());
        download(slug(name) + '-next-' + next.length + '.csv', next); return;
      }
      const go = e.target.closest('[data-recheck]'), clean = e.target.closest('[data-cleancsv]');
      if (!go && !clean) return;
      if (clean) { download(slug(name) + '-checked.csv', art.l2clean || []); return; }
      go.disabled = true; msg.textContent = 'Checking…';
      const mine = await records(id);
      const phones = mine ? [...new Set(mine.flatMap(x => [phoneNorm(x.phone), phoneNorm(x.phone2)]).filter(p => p.length >= 10))] : [];
      const hit = new Set(); let bad = !mine;
      for (let i = 0; !bad && i < phones.length; i += 2000) { const d = await safe(db().rpc('dnc_check_many', { p_phones:phones.slice(i, i + 2000) })); if (d.error) bad = true; else (d.data || []).forEach(p => hit.add(p)); }
      go.disabled = false;
      if (bad) { msg.textContent = 'Couldn’t check. Try again.'; return; }
      const live = mine.filter(x => !x.dnc && !x.dup && (x.phone || x.phone2));
      // a blocked number is left out of the file; the lead stays if its other number is fine
      art.l2clean = live.map(x => Object.assign({}, x, { phone:hit.has(phoneNorm(x.phone)) ? '' : x.phone, phone2:hit.has(phoneNorm(x.phone2)) ? '' : x.phone2 })).filter(x => x.phone || x.phone2);
      const found = live.filter(x => hit.has(phoneNorm(x.phone)) || hit.has(phoneNorm(x.phone2))).length;
      msg.innerHTML = '<span>' + (found ? 'Leads with a do not call number: ' + num(found) : 'No new do not call numbers') + '</span> <button type="button" class="p-btn is-ghost" data-cleancsv>Download checked list</button>';
    });
  });
})();
