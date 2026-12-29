// Lane 5 batch 9, owner only: #recycle (deleted items, 30 days), #restorerow (one row back from a nightly backup)
// and #tables (CSV out and in, bulk delete with a typed confirmation). The database limits all three to the same
// tables (private.restorable) and never overwrites a row that is there.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, safe, esc, card, table, tr, opt, f, empty, failed, plural, fmtDay, fmtTime } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const toast = t => { if (T().toast) T().toast(t); };
  const NAMES = { portal_forms:'Forms', portal_pages:'Built pages', portal_form_responses:'Form answers', mail_campaigns:'Email campaigns', mail_campaign_people:'Campaign people',
    handbook_pages:'Handbook pages', handbook_versions:'Handbook history', handbook_reads:'Handbook reads', handbook_signoffs:'Handbook signatures', money_loans:'Loans', money_loan_payments:'Loan payments',
    money_investments:'Investments', money_invest_moves:'Investment moves', money_items:'Wealth items', money_deposits:'Deposits', money_refunds:'Refunds', money_quotes:'Quotes',
    money_chases:'Payment chases', money_shared:'Shared expenses', mileage_log:'Mileage', budget_templates:'Budget templates', cash_rules:'Cash category rules' };
  const BULK = ['money_items', 'money_deposits', 'money_refunds', 'money_quotes', 'money_shared', 'money_chases', 'mileage_log', 'budget_templates', 'cash_rules'];
  const name = t => NAMES[t] || t;
  const when = s => fmtDay(s, { month:'short', day:'numeric', year:'numeric' }) + ', ' + fmtTime(s, { hour:'numeric', minute:'2-digit' });
  const label = d => String(d.title || d.name || d.label || d.client || d.who || d.subject || d.email || d.day || d.month || d.at || d.id || '').slice(0, 80);
  const facts = d => Object.keys(d).filter(k => d[k] !== null && d[k] !== '').slice(0, 14).map(k => '<small translate="no" style="display:block;overflow-wrap:anywhere"><b>' + esc(k) + '</b> ' + esc(String(typeof d[k] === 'object' ? JSON.stringify(d[k]) : d[k]).slice(0, 160)) + '</small>').join('');
  const item = (title, sub, data, btn) => '<div class="p-row"><details style="min-width:0;flex:1"><summary style="overflow-wrap:anywhere"><b translate="no">' + esc(title) + '</b><br><small>' + sub + '</small></summary>' + facts(data) + '</details>' + btn + '</div>';

  V.recycle = { title:'Recycle bin', sec:'owner', async open(el, ok){
    const body = PX.page(el, 'Site', 'Recycle bin', 'Forms, pages, campaigns, handbook pages and money records you deleted stay here for 30 days. Things deleted together come back together.');
    async function load(){
      const r = await safe(db().from('recycle_bin').select('id,tx,at,tbl,data').order('at', { ascending:false }).limit(500));
      if (!ok()) return;
      if (r.error) { body.innerHTML = failed(r.error); return; }
      const groups = new Map();
      (r.data || []).forEach(x => { if (!groups.has(x.tx)) groups.set(x.tx, []); groups.get(x.tx).push(x); });
      body.innerHTML = card('Deleted', plural(groups.size, 'item'), groups.size ? [...groups].map(([tx, list]) => {
        const order = Object.keys(NAMES), top = list.slice().sort((a, b) => order.indexOf(a.tbl) - order.indexOf(b.tbl))[0];
        return item(name(top.tbl) + ': ' + label(top.data), esc(when(top.at)) + (list.length > 1 ? ' · <span>' + esc(plural(list.length, 'row')) + '</span>' : ''), top.data,
          '<button type="button" class="p-btn is-ghost" data-back="' + tx + '">Restore</button>');
      }).join('') : empty('Nothing was deleted in the last 30 days.'));
    }
    body.addEventListener('click', async e => {
      const b = e.target.closest('[data-back]'); if (!b) return;
      b.disabled = true;
      const r = await safe(db().rpc('recycle_restore', { p_tx:+b.dataset.back }));
      if (r.error) { b.disabled = false; return toast('Couldn’t restore it. Something it belongs to may be gone, or its name is taken.'); }
      toast(r.data ? 'Restored.' : 'It is already there, so nothing changed.');
      load();
    });
    await load();
  }};

  // Dec 29 2026: a night can be a folder of parts (nightly/YYYY-MM-DD/, b.parts = its files). Reads them all and joins
  // each table's rows, so the result has the same shape as a single-file backup: { made, tables }.
  async function openBackup(b){
    const files = b && b.parts ? b.parts : [b && b.name || b];
    if (!files.length || (b && b.parts && b.complete === false)) throw new Error('That night’s backup is not complete.');
    const out = { made:null, tables:{} };
    for (const f of files) {
      const g = await db().storage.from('backups').download(f);
      if (g.error || !g.data) throw new Error('Couldn’t download it.');
      const d = JSON.parse(await new Response(g.data.stream().pipeThrough(new DecompressionStream('gzip'))).text());
      out.made = out.made || d.made;
      Object.keys(d.tables || {}).forEach(t => { out.tables[t] = (out.tables[t] || []).concat(d.tables[t] || []); });
    }
    return out;
  }
  V.restorerow = { title:'Restore one row', sec:'owner', async open(el, ok){
    const body = PX.page(el, 'Site', 'Restore one row', 'Pick a night and a table to see rows that are in that backup but no longer in the portal. Check one, then put it back.');
    const s = await safe(db().rpc('portal_status'));
    if (!ok()) return;
    const files = (s.data && s.data.backups) || [];
    if (s.error || !files.length) { body.innerHTML = s.error ? failed(s.error) : card('Backups', '', empty('No backup files yet.')); return; }
    let data = null, rows = [], run = 0;
    body.innerHTML = card('Where to look', '', '<div class="px-form">' + f('Night', '<select id="l5File">' + opt('', 'Choose', true) + files.slice(0, 30).map(b => opt(b.name, fmtDay(b.name.slice(8, 18), { month:'short', day:'numeric', year:'numeric' }))).join('') + '</select>') +
      f('Table', '<select id="l5Table">' + opt('', 'Choose', true) + Object.keys(NAMES).map(t => opt(t, NAMES[t])).join('') + '</select>') + '</div>') + '<div id="l5Found"></div>';
    const box = () => body.querySelector('#l5Found');
    async function look(){
      const file = body.querySelector('#l5File').value, t = body.querySelector('#l5Table').value, n = ++run;
      if (!file || !t) return;
      box().innerHTML = PX.loading;
      try {
        if (!data || data.file !== file) {
          data = { file, tables:(await openBackup(files.find(x => x.name === file) || file)).tables || {} };
        }
      } catch(e) { if (n === run && ok()) box().innerHTML = card('Rows', '', empty('Couldn’t open that backup.')); return; }
      const saved = data.tables[t] || data.tables['public.' + t] || [];
      const now = await safe(db().from(t).select('*').limit(10000));
      if (n !== run || !ok()) return;
      if (now.error) { box().innerHTML = failed(now.error); return; }
      const key = d => d.id !== undefined ? String(d.id) : JSON.stringify([d.page_id, d.user_id]);
      const have = new Set((now.data || []).map(key));
      rows = saved.filter(d => !have.has(key(d))).slice(0, 100);
      box().innerHTML = card('Missing now', plural(rows.length, 'row'), rows.length ? rows.map((d, i) => item(label(d), '<span>Open to check it</span>', d, '<button type="button" class="p-btn is-ghost" data-put="' + i + '">Put back</button>')).join('') : empty('Every row in that backup is still there.'));
    }
    body.addEventListener('change', e => { if (e.target.id === 'l5File' || e.target.id === 'l5Table') look(); });
    body.addEventListener('click', async e => {
      const b = e.target.closest('[data-put]'); if (!b) return;
      b.disabled = true;
      const r = await safe(db().rpc('restore_row', { p_tbl:body.querySelector('#l5Table').value, p_row:rows[+b.dataset.put] }));
      if (r.error) { b.disabled = false; return toast('Couldn’t restore it. Something it belongs to may be gone, or its name is taken.'); }
      b.textContent = r.data ? 'Restored' : 'Already there';
    });
  }};

  // ---------- CSV and bulk delete ----------
  const csvOut = rows => '\ufeff' + rows.map(r => r.map(v => { let s = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v); if (/^[=+\-@\t\r]/.test(s) && isNaN(+s)) s = '\'' + s; return '"' + s.replace(/"/g, '""') + '"'; }).join(',')).join('\r\n');
  function csvIn(text){
    const rows = []; let row = [], cell = '', q = false;
    text = text.replace(/^\ufeff/, '');
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"') q = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += c;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(r => r.some(x => x !== ''));
  }

  V.tables = { title:'Import and delete', sec:'owner', async open(el, ok){
    const body = PX.page(el, 'Site', 'Import and delete', 'Save a table as CSV, add rows from a CSV file, or delete several rows at once. Deleted rows go to the recycle bin for 30 days.');
    let t = '', rows = [], add = null, run = 0;
    body.innerHTML = card('Table', '', '<div class="px-form">' + f('Table', '<select id="l5T">' + opt('', 'Choose', true) + BULK.map(x => opt(x, NAMES[x])).join('') + '</select>') + '</div>') + '<div id="l5Work"></div>';
    const box = () => body.querySelector('#l5Work');
    async function load(){
      const n = ++run; add = null;
      if (!t) { box().innerHTML = ''; return; }
      const r = await safe(db().from(t).select('*').order('id', { ascending:false }).limit(1000));
      if (n !== run || !ok()) return;
      if (r.error) { box().innerHTML = failed(r.error); return; }
      rows = r.data || [];
      box().innerHTML =
        card('Save as CSV', plural(rows.length, 'row'), '<button type="button" class="p-btn is-ghost" id="l5Out"' + (rows.length ? '' : ' disabled') + '>Download as CSV</button>') +
        card('Add rows from CSV', '', '<p class="p-hint">The first line holds column names. Columns called id or created_at are filled in for you.</p><input type="file" id="l5In" accept=".csv,text/csv" aria-label="CSV file"><div id="l5Pre" role="status"></div>') +
        card('Delete several', '', rows.length ? '<div style="max-height:320px;overflow:auto">' + rows.map(d => '<label class="px-check" style="overflow-wrap:anywhere"><input type="checkbox" data-id="' + esc(d.id) + '"> <span translate="no">' + esc(label(d)) + '</span></label>').join('') + '</div>' +
          '<div class="px-form">' + f('Type DELETE to confirm', '<input type="text" id="l5Sure" autocomplete="off">') + '<button type="button" class="p-btn" id="l5Del">Delete ticked rows</button></div>' : empty('No rows yet.'));
    }
    async function preview(file){
      const pre = box().querySelector('#l5Pre'); add = null;
      const say = m => { pre.innerHTML = '<p class="l5-err">' + esc(m) + '</p>'; };
      if (file.size > 500000) return say('The file is too big. Keep it under 500 KB.');
      const [c, text] = [await safe(db().rpc('data_columns', { p_tbl:t })), await file.text()];
      if (c.error) return say('Couldn’t read the column list.');
      const cols = c.data || [], grid = csvIn(text), head = (grid.shift() || []).map(x => x.trim());
      const skip = ['id', 'created_at', 'updated_at'];
      const bad = head.filter(h => !skip.includes(h) && !cols.some(x => x.name === h));
      const need = cols.filter(x => x.required && !head.includes(x.name)).map(x => x.name);
      if (bad.length) return say('Unknown columns: ' + bad.join(', '));
      if (need.length) return say('Missing columns: ' + need.join(', '));
      if (!grid.length || grid.length > 500) return say('The file needs between 1 and 500 rows.');
      add = grid.map(r => { const o = {}; head.forEach((h, i) => { if (!skip.includes(h) && r[i] !== undefined && r[i] !== '') { const type = (cols.find(x => x.name === h) || {}).type || ''; let v = r[i]; if (/json/.test(type)) { try { v = JSON.parse(v); } catch(e) {} } o[h] = v; } }); return o; });
      pre.innerHTML = table(head.filter(h => !skip.includes(h)).map(esc), add.slice(0, 5).map(o => tr(head.filter(h => !skip.includes(h)).map(h => '<span translate="no">' + esc(typeof o[h] === 'object' ? JSON.stringify(o[h]) : o[h] == null ? '' : o[h]) + '</span>')))) +
        '<button type="button" class="p-btn" id="l5Add">Add these rows</button> <b>' + add.length + '</b>';
    }
    body.addEventListener('change', e => {
      if (e.target.id === 'l5T') { t = e.target.value; load(); }
      if (e.target.id === 'l5In' && e.target.files[0]) preview(e.target.files[0]);
    });
    body.addEventListener('click', async e => {
      if (e.target.id === 'l5Out') {
        const head = Object.keys(rows[0]), a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([csvOut([head].concat(rows.map(d => head.map(k => d[k]))))], { type:'text/csv' })); a.download = t + '.csv';
        document.body.appendChild(a); a.click(); a.remove();
      }
      if (e.target.id === 'l5Add' && add) {
        e.target.disabled = true;
        const r = await safe(db().from(t).insert(add));
        if (r.error) { e.target.disabled = false; return toast('Nothing was added. A value does not fit its column.'); }
        toast('Rows added.'); load();
      }
      if (e.target.id === 'l5Del') {
        const ids = [...box().querySelectorAll('[data-id]:checked')].map(x => +x.dataset.id);
        if (!ids.length) return toast('Tick at least one row.');
        if (box().querySelector('#l5Sure').value.trim() !== 'DELETE') return toast('Type DELETE to confirm');
        e.target.disabled = true;
        const r = await safe(db().from(t).delete().in('id', ids));
        if (r.error) { e.target.disabled = false; return toast('Couldn’t delete them.'); }
        toast('Deleted. They are in the recycle bin.'); load();
      }
    });
  }};
})();
