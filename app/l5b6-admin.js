// Lane 5 batch 6, owner only: #audit (change log with filters and CSV), #errorgroups, #sizegrowth, #backuplog,
// #slowpages, #flags (pages only Amr sees for now) and #sessionrules (idle sign-out per role).
// Database: audit_log, portal_errors(), error_marks, db_size_log + size_snapshot_now(), restore_test_log,
// portal_status(), page_timings + slow_pages(), feature_flags, session_rules.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, safe, esc, card, pill, table, tr, opt, f, num, failed, empty, plural, fmtDay, fmtTime } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const toast = t => { if (T().toast) T().toast(t); };
  const when = s => s ? fmtDay(s, { month:'short', day:'numeric', year:'numeric' }) + ', ' + fmtTime(s, { hour:'numeric', minute:'2-digit' }) : '';
  const size = n => n >= 1048576 ? (n / 1048576).toFixed(n >= 104857600 ? 0 : 1) + ' MB' : Math.round((n || 0) / 1024) + ' KB';
  const save = (name, blob) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
  const csv = rows => '\ufeff' + rows.map(r => r.map(v => { let s = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(s)) s = '\'' + s; return '"' + s.replace(/"/g, '""') + '"'; }).join(',')).join('\r\n');
  const page = (el, title, sub) => PX.page(el, 'Site', title, sub);
  const later = fn => { let t; return () => { clearTimeout(t); t = setTimeout(fn, 250); }; };

  // ---------- audit log ----------
  const json = v => v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
  function changed(r){
    const a = r.after || {}, b = r.before || {};
    if (!r.before) return 'Added';
    if (!r.after) return 'Removed';
    const keys = Object.keys(Object.assign({}, b, a)).filter(k => json(a[k]) !== json(b[k]) && k !== 'updated_at');
    return keys.map(k => k + ': ' + (json(b[k]) || 'empty') + ' → ' + (json(a[k]) || 'empty')).join('; ');
  }
  V.audit = { title:'Audit log', sec:'owner', async open(el, ok){
    const body = page(el, 'Audit log', 'Who changed access, roles, certificates and pay, and what it was before. Kept by the database; nothing here can be edited.');
    const F = { from:'', to:'', area:'', who:'', q:'' }, names = {}, PAGE = 100;
    let rows = [], more = false, areas = [], error = null, run = 0;
    const [m, a] = await Promise.all([safe(db().from('members').select('user_id,name')), safe(db().from('audit_log').select('area').order('at', { ascending:false }).limit(1000))]);
    if (!ok()) return;
    (m.data || []).forEach(x => names[x.user_id] = x.name);
    areas = [...new Set((a.data || []).map(x => x.area))].sort();
    const who = id => !id ? 'Automatic' : id === (T().user || {}).id ? 'You' : names[id] || 'Someone';
    body.innerHTML = card('Filters', '', '<div class="px-form l5-tools">' + f('From', '<input type="date" data-k="from">') + f('To', '<input type="date" data-k="to">') +
      f('Area', '<select data-k="area">' + opt('', 'All areas', true) + areas.map(x => opt(x, x)).join('') + '</select>') +
      f('Changed by', '<select data-k="who">' + opt('', 'Anyone', true) + opt((T().user || {}).id, 'You') + Object.keys(names).filter(k => k !== (T().user || {}).id).map(k => opt(k, names[k])).join('') + '</select>') +
      f('Search', '<input type="search" data-k="q">') + '</div><p><button type="button" class="p-btn is-ghost" id="l5Csv">Download as CSV</button></p>') + '<div id="l5Rows"></div>';
    function query(from, to){
      let q = db().from('audit_log').select('at,who,area,target,target_name,what,before,after').order('at', { ascending:false });
      if (F.area) q = q.eq('area', F.area);
      if (F.who) q = q.eq('who', F.who);
      if (F.from) q = q.gte('at', new Date(F.from + 'T00:00:00').toISOString());
      if (F.to) q = q.lte('at', new Date(F.to + 'T23:59:59.999').toISOString());
      return q.range(from, to);
    }
    const match = r => !F.q || [who(r.who), r.area, r.target_name, r.what, changed(r)].join(' ').toLowerCase().includes(F.q.toLowerCase());
    function draw(){
      const box = body.querySelector('#l5Rows'), list = rows.filter(match);
      box.innerHTML = error ? failed(error) : card('Changes', plural(list.length, 'change'), list.length ?
        table(['When', 'Who', 'Area', 'About', 'Change'], list.map(r => tr([esc(when(r.at)), esc(who(r.who)), esc(r.area), esc(r.target_name || ''), '<span class="l5-wrap">' + esc(changed(r).slice(0, 400)) + '</span>']))) +
        (more ? '<p><button type="button" class="p-btn is-ghost" id="l5More">Load older changes</button></p>' : '') : empty('No changes match.') + (more ? '<p><button type="button" class="p-btn is-ghost" id="l5More">Load older changes</button></p>' : ''));
    }
    async function load(add){
      const n = ++run, at = add ? rows.length : 0, r = await safe(query(at, at + PAGE - 1));
      if (n !== run || !ok()) return;
      error = r.error || null; rows = add ? rows.concat(r.data || []) : r.data || []; more = (r.data || []).length === PAGE; draw();
    }
    const reload = later(() => load()), redraw = later(draw);
    body.addEventListener('input', e => { const k = e.target.dataset.k; if (!k) return; F[k] = e.target.value; (k === 'q' ? redraw : reload)(); });
    body.addEventListener('click', async e => {
      if (e.target.id === 'l5More') { e.target.disabled = true; load(true); }
      if (e.target.id === 'l5Csv') {
        e.target.disabled = true;
        let all = [], bad = false;
        for (let at = 0; at < 10000; at += 1000) { const r = await safe(query(at, at + 999)); if (r.error) { bad = true; break; } all = all.concat(r.data || []); if ((r.data || []).length < 1000) break; }
        e.target.disabled = false;
        if (bad) return toast('Couldn’t get the rows. Try again.');
        save('audit-log.csv', new Blob([csv([['When', 'Who', 'Area', 'About', 'What', 'Change']].concat(all.filter(match).map(r => [when(r.at), who(r.who), r.area, r.target_name, r.what, changed(r)])))], { type:'text/csv' }));
      }
    });
    await load();
  }};

  // ---------- grouped errors ----------
  const sig = x => (String(x.page || '') + ' | ' + String(x.message || '')).slice(0, 300);
  V.errorgroups = { title:'Error groups', sec:'owner', async open(el, ok){
    const body = page(el, 'Error groups', 'The same error from many people shows once, with a count. Built from the latest 300 errors in the period.');
    let days = 7, done = false;
    async function load(){
      const [e, m] = await Promise.all([safe(db().rpc('portal_errors', { p_days:days })), safe(db().from('error_marks').select('sig,state,marked_at'))]);
      if (!ok()) return;
      if (e.error || m.error) { body.innerHTML = failed(e.error || m.error); return; }
      const marks = {}; (m.data || []).forEach(x => marks[x.sig] = x);
      const by = new Map();
      (e.data || []).forEach(x => {
        const k = sig(x), g = by.get(k) || { k, page:x.page, message:x.message, source:x.source, line:x.line, n:0, who:new Set(), ua:new Set(), first:x.at, last:x.at };
        g.n++; g.who.add(x.who); if (x.ua) g.ua.add(x.ua);
        if (x.at < g.first) g.first = x.at; if (x.at > g.last) g.last = x.at;
        by.set(k, g);
      });
      const all = [...by.values()].sort((a, b) => b.n - a.n);
      all.forEach(g => { const mk = marks[g.k]; g.state = !mk ? '' : mk.state === 'ignored' ? 'ignored' : new Date(g.last) > new Date(mk.marked_at) ? 'back' : 'fixed'; });
      const open = all.filter(g => g.state === '' || g.state === 'back'), list = done ? all : open;
      body.innerHTML = card('Period', '', '<div class="px-form l5-tools">' + f('Show', '<select id="l5Days">' + [1, 7, 30, 90].map(d => opt(d, plural(d, 'day'), d === days)).join('') + '</select>') +
          '<label class="px-check"><input type="checkbox" id="l5Done"' + (done ? ' checked' : '') + '> <span>Show fixed and ignored</span></label></div>') +
        card('Errors', plural(open.length, 'open group'), list.length ? list.map((g, i) =>
          '<div class="l5-item" data-i="' + esc(g.k) + '"><p><b class="l5-wrap" translate="no">' + esc(g.message) + '</b></p><p class="p-hint"><span>' + esc(plural(g.n, 'time')) + '</span> · <span>' + esc(plural(g.who.size, 'person', 'people')) + '</span> · <span translate="no">' + esc(g.page || '') + (g.source ? ' · ' + esc(String(g.source).split('/').pop()) + (g.line ? ':' + esc(g.line) : '') : '') + '</span></p>' +
          '<p class="p-hint"><span>Last seen</span> ' + esc(when(g.last)) + ' · <span>First seen</span> ' + esc(when(g.first)) + '</p>' +
          (g.state === 'back' ? pill('Came back', 'bad') : g.state === 'fixed' ? pill('Fixed', 'ok') : g.state === 'ignored' ? pill('Ignored', 'plain') : '') +
          '<div class="wk-row">' + (g.state === 'fixed' || g.state === 'ignored' ? '<button type="button" class="p-btn is-ghost" data-mark="">Open again</button>' : '<button type="button" class="p-btn" data-mark="fixed">Mark fixed</button><button type="button" class="p-btn is-ghost" data-mark="ignored">Ignore</button>') + '</div></div>').join('') : empty('No open errors in this period.'));
    }
    body.addEventListener('change', e => { if (e.target.id === 'l5Days') { days = +e.target.value; load(); } if (e.target.id === 'l5Done') { done = e.target.checked; load(); } });
    body.addEventListener('click', async e => {
      const b = e.target.closest('[data-mark]'); if (!b) return;
      b.disabled = true;
      const k = b.closest('[data-i]').dataset.i, state = b.dataset.mark;
      const r = state ? await safe(db().from('error_marks').upsert({ sig:k, state, marked_at:new Date().toISOString() }, { onConflict:'sig' })) : await safe(db().from('error_marks').delete().eq('sig', k));
      if (r.error) { b.disabled = false; return toast('Couldn’t save it. Try again.'); }
      load();
    });
    await load();
  }};

  // ---------- database size over time ----------
  const DB_LIMIT = 500 * 1048576, FILE_LIMIT = 1024 * 1048576;
  function chart(rows, key, label){
    if (rows.length < 2) return '<p class="p-empty">The line starts once there are two days of numbers.</p>';
    const W = 320, H = 120, L = 6, top = Math.max(...rows.map(r => +r[key] || 0)) * 1.15 || 1;
    const t0 = Date.parse(rows[0].day), span = Date.parse(rows[rows.length - 1].day) - t0 || 1;
    const pts = rows.map(r => (L + (Date.parse(r.day) - t0) / span * (W - 2 * L)).toFixed(1) + ',' + (H - L - (+r[key] || 0) / top * (H - 2 * L)).toFixed(1)).join(' ');
    return '<svg class="l5-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(label) + '"><line class="l5-axis" x1="' + L + '" y1="' + (H - L) + '" x2="' + (W - L) + '" y2="' + (H - L) + '"/><polyline class="l5-line l5-c0" points="' + pts + '"/></svg>' +
      '<p class="p-hint l5-ends"><span>' + esc(fmtDay(rows[0].day, { month:'short', day:'numeric' })) + ' · ' + esc(size(rows[0][key])) + '</span><span>' + esc(fmtDay(rows[rows.length - 1].day, { month:'short', day:'numeric' })) + ' · ' + esc(size(rows[rows.length - 1][key])) + '</span></p>';
  }
  V.sizegrowth = { title:'Size and growth', sec:'owner', async open(el, ok){
    const body = page(el, 'Size and growth', 'How big the database and the stored files are, saved once a day, against the free plan.');
    async function load(){
      const r = await safe(db().from('db_size_log').select('day,db_bytes,storage_bytes,storage_files,top').order('day', { ascending:false }).limit(365));
      if (!ok()) return;
      if (r.error) { body.innerHTML = failed(r.error); return; }
      const rows = (r.data || []).slice().sort((a, b) => a.day < b.day ? -1 : 1), now = rows[rows.length - 1];
      if (!now) { body.innerHTML = card('Database', '', empty('No numbers yet.') + '<p><button type="button" class="p-btn" id="l5Snap">Record now</button></p>'); return; }
      const month = rows.filter(x => Date.parse(now.day) - Date.parse(x.day) <= 30 * 864e5), from = month[0];
      const days = Math.round((Date.parse(now.day) - Date.parse(from.day)) / 864e5), perDay = days >= 7 ? (now.db_bytes - from.db_bytes) / days : 0;
      const left = perDay > 0 ? Math.max(0, Math.ceil((DB_LIMIT - now.db_bytes) / perDay)) : 0;
      const old = {}; (from.top || []).forEach(x => old[x.name] = +x.bytes);
      body.innerHTML =
        card('Database', Math.round(now.db_bytes / DB_LIMIT * 100) + '%', '<p><b>' + esc(size(now.db_bytes)) + '</b> <span>of the free 500 MB</span></p>' + chart(rows, 'db_bytes', 'Database size over time') +
          '<p class="p-hint">' + (days < 7 ? '<span>A forecast needs 7 days of numbers.</span>' : left ? '<span>At the speed of the last 30 days it reaches 500 MB in about</span> <b>' + esc(plural(left, 'day')) + '</b>.' : '<span>It has not grown in the last 30 days.</span>') + '</p>') +
        card('Stored files', Math.round(now.storage_bytes / FILE_LIMIT * 100) + '%', '<p><b>' + esc(size(now.storage_bytes)) + '</b> <span>of the free 1 GB</span> · ' + esc(plural(now.storage_files, 'file')) + '</p>' + chart(rows, 'storage_bytes', 'Stored files over time') +
          '<p class="p-hint"><a href="#status">Clean up files on Status</a></p>') +
        card('Biggest tables', '', table(['Table', 'Size', 'Growth in 30 days'], (now.top || []).map(x => tr(['<span translate="no">' + esc(x.name) + '</span>', esc(size(x.bytes)), x.name in old && from !== now ? esc((x.bytes >= old[x.name] ? '+' : '-') + size(Math.abs(x.bytes - old[x.name]))) : '']))) +
          '<p class="p-hint"><a href="#cleanup">Set how long old rows are kept</a></p>') +
        '<p><button type="button" class="p-btn is-ghost" id="l5Snap">Record now</button></p>';
    }
    body.addEventListener('click', async e => {
      if (e.target.id !== 'l5Snap') return;
      e.target.disabled = true;
      const r = await safe(db().rpc('size_snapshot_now'));
      if (r.error) { e.target.disabled = false; return toast('Couldn’t record it. Try again.'); }
      load();
    });
    await load();
  }};

  // ---------- backups ----------
  V.backuplog = { title:'Backup history', sec:'owner', async open(el, ok){
    const body = page(el, 'Backup history', 'Download any night’s database backup, and see how every restore test went. A backup holds private data, so keep the file somewhere safe.');
    const [s, t] = await Promise.all([safe(db().rpc('portal_status')), safe(db().from('restore_test_log').select('at,ok,db,storage,run').order('at', { ascending:false }).limit(60))]);
    if (!ok()) return;
    if (s.error || t.error) { body.innerHTML = failed(s.error || t.error); return; }
    const list = (s.data && s.data.backups) || [];
    body.innerHTML =
      card('Nightly backups', plural(list.length, 'file'), list.length ? list.map(b => '<div class="p-row"><span><b>' + esc(fmtDay(b.name.slice(8, 18), { weekday:'short', month:'short', day:'numeric', year:'numeric' })) + '</b><br><small>' + esc(size(b.size)) + ' · ' + esc(when(b.at)) + '</small></span><button type="button" class="p-btn is-ghost" data-dl="' + esc(b.name) + '">Download</button></div>').join('') : empty('No backup files yet.')) +
      card('Restore test log', plural((t.data || []).length, 'test'), (t.data || []).length ? table(['When', 'Result', 'Database', 'Files', 'Run'], t.data.map(x => tr([esc(when(x.at)), x.ok ? pill('Passed', 'ok') : pill('Failed', 'bad'), '<span translate="no">' + esc(x.db || '') + '</span>', '<span translate="no">' + esc(x.storage || '') + '</span>', /^https:\/\/github\.com\//.test(x.run || '') ? '<a href="' + esc(x.run) + '" target="_blank" rel="noopener">Open</a>' : '']))) : empty('The monthly restore test has not reported yet. It runs on the 2nd of each month.')) +
      '<p class="p-hint"><a href="#status">Look inside a backup and save one table as CSV on Status</a></p>';
    body.addEventListener('click', async e => {
      const b = e.target.closest('[data-dl]'); if (!b) return;
      b.disabled = true;
      // Dec 29 2026: a night made in parts (nightly/YYYY-MM-DD/) downloads as one file per part
      const entry = list.find(x => x.name === b.dataset.dl), files = entry && entry.parts ? entry.parts : [b.dataset.dl];
      for (const f of files) {
        const r = await safe(db().storage.from('backups').download(f));
        if (r.error || !r.data) { b.disabled = false; return toast('Couldn’t download it.'); }
        save(f.split('/').slice(-2).join('_').replace(/^nightly_/, ''), r.data);
      }
      b.disabled = false;
    });
  }};

  // ---------- slow pages ----------
  V.slowpages = { title:'Slow pages', sec:'owner', async open(el, ok){
    const body = page(el, 'Slow pages', 'How long portal pages take on real visits, from opening a page until its loading line goes away. The public website is not measured.');
    let days = 14;
    const sec = ms => (ms / 1000).toFixed(1) + ' s';
    async function load(){
      const r = await safe(db().rpc('slow_pages', { p_days:days }));
      if (!ok()) return;
      if (r.error) { body.innerHTML = failed(r.error); return; }
      const rows = r.data || [];
      const t = await safe(db().from('page_timings').select('ms,phone').gte('at', new Date(Date.now() - days * 864e5).toISOString()).order('at', { ascending:false }).limit(1000));
      if (!ok()) return;
      const goal = (phone, ms) => { const list = (t.data || []).filter(x => !!x.phone === phone), n = list.filter(x => x.ms <= ms).length; return list.length ? Math.round(n / list.length * 100) + '% (' + n + '/' + list.length + ')' : '-'; };
      body.innerHTML = card('Period', '', '<div class="px-form l5-tools">' + f('Show', '<select id="l5Days">' + [1, 7, 14, 30].map(d => opt(d, plural(d, 'day'), d === days)).join('') + '</select>') + '</div>') +
        card('Load time goal', '', '<div class="p-row"><span>Computer, within 1 second</span><b>' + goal(false, 1000) + '</b></div><div class="p-row"><span>Phone, within 3 seconds</span><b>' + goal(true, 3000) + '</b></div>') +
        card('Slowest first', plural(rows.length, 'page'), rows.length ? table(['Page', 'Visits', 'Typical', 'Slowest 1 in 10', 'On phones'], rows.map(x => tr(['<a href="#' + esc(x.page) + '" translate="no">' + esc(x.page) + '</a>', num(x.visits), esc(sec(x.median_ms)), (x.p90_ms > 3000 ? pill(sec(x.p90_ms), 'bad') : esc(sec(x.p90_ms))), x.phone_p90_ms == null ? '' : esc(sec(x.phone_p90_ms))]))) : empty('No visits measured yet. Numbers appear as people use the portal.'));
    }
    body.addEventListener('change', e => { if (e.target.id === 'l5Days') { days = +e.target.value; load(); } });
    await load();
  }};

  // ---------- pages only Amr sees for now ----------
  V.flags = { title:'Feature flags', sec:'owner', async open(el, ok){
    const body = page(el, 'Feature flags', 'Keep a new page to yourself while you try it. The team does not see it in the menu and cannot open it from a link, until you open it to everyone.');
    const links = new Map();
    document.querySelectorAll('#drawer a.mi[href^="#"]').forEach(a => {
      const p = a.getAttribute('href').slice(1).split('/')[0];
      if (/^[a-z0-9-]{1,40}$/.test(p) && a.dataset.sec !== 'owner' && !['home', 'admin', 'account', 'flags', 'twostep', 'sessionrules'].includes(p)) links.set(p, [...a.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim() || p);
    });
    async function load(){
      const r = await safe(db().from('feature_flags').select('page,at').order('at', { ascending:false }));
      if (!ok()) return;
      if (r.error) { body.innerHTML = failed(r.error); return; }
      const on = r.data || [], taken = new Set(on.map(x => x.page));
      body.innerHTML =
        card('Keep a page to yourself', '', '<form class="px-form l5-tools" id="l5Flag">' + f('Page', '<select name="page">' + [...links].filter(([p]) => !taken.has(p)).map(([p, n]) => opt(p, n)).join('') + '</select>') + '<button class="p-btn" type="submit">Only me for now</button></form>' +
          '<p class="p-hint">This hides the page. It is not a lock on the data: what the team can read is still set by their access.</p>') +
        card('Only you can see these', plural(on.length, 'page'), on.length ? on.map(x => '<div class="p-row"><span><b>' + esc(links.get(x.page) || x.page) + '</b><br><small><span>Since</span> ' + esc(when(x.at)) + '</small></span><button type="button" class="p-btn is-ghost" data-open="' + esc(x.page) + '">Open to everyone</button></div>').join('') : empty('Every page is open to the people who have access to it.'));
    }
    body.addEventListener('submit', async e => {
      if (e.target.id !== 'l5Flag') return;
      e.preventDefault();
      const p = e.target.elements.page.value; if (!p) return;
      const r = await safe(db().from('feature_flags').insert({ page:p }));
      if (r.error) return toast('Couldn’t save it. Try again.');
      load();
    });
    body.addEventListener('click', async e => {
      const b = e.target.closest('[data-open]'); if (!b) return;
      b.disabled = true;
      const r = await safe(db().from('feature_flags').delete().eq('page', b.dataset.open));
      if (r.error) { b.disabled = false; return toast('Couldn’t save it. Try again.'); }
      load();
    });
    await load();
  }};

  // ---------- idle sign-out per role ----------
  const ROLES = [['owner', 'You (owner)'], ['manager', 'Managers'], ['agent', 'Team members and learners']];
  const TIMES = [[0, 'Never'], [15, '15 minutes'], [30, '30 minutes'], [60, '1 hour'], [120, '2 hours'], [240, '4 hours'], [480, '8 hours'], [720, '12 hours'], [1440, '1 day'], [10080, '7 days']];
  V.sessionrules = { title:'Session timeout', sec:'owner', async open(el, ok){
    const body = page(el, 'Session timeout', 'Sign a device out after it has been quiet for a while. A one-minute warning comes first.');
    const r = await safe(db().from('session_rules').select('role,idle_minutes'));
    if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    const now = {}; (r.data || []).forEach(x => now[x.role] = x.idle_minutes || 0);
    body.innerHTML = card('By role', '', ROLES.map(([k, n]) => '<div class="p-row"><span><b>' + esc(n) + '</b></span><select data-role="' + k + '" aria-label="' + esc(n) + '">' + TIMES.map(([v, t]) => opt(v, t, v === (now[k] || 0))).join('') + '</select></div>').join('') +
      '<p class="p-hint" role="status" id="l5Saved"></p><p class="p-hint">Nobody is signed out while on the clock or while a video or recording is playing. The portal on each device does this itself, so it covers a forgotten screen, not a stolen password.</p>');
    body.addEventListener('change', async e => {
      const k = e.target.dataset.role; if (!k) return;
      const x = await safe(db().from('session_rules').upsert({ role:k, idle_minutes:+e.target.value || null, updated_at:new Date().toISOString() }, { onConflict:'role' }));
      body.querySelector('#l5Saved').textContent = x.error ? 'Couldn’t save it. Try again.' : 'Saved.';
      if (!x.error && window.PortalGuard) window.PortalGuard.reload();
    });
  }};
})();
