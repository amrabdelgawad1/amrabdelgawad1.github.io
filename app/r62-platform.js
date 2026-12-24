// Round 62 (Sonnet part), Dec 9 2026: platform checks on #status (Amr).
//   I28  One line at the top of Status: a green, amber or red dot for backups, crons, email, narration PC, the R2 media
//        Worker, storage use, errors in the last 24 hours and smoke tests. Press a dot to jump to its card.
//   P12  Storage meter: used space per Supabase bucket, the database against the free plan, R2 if the Worker can list it,
//        and a cleanup list (biggest files, files no table points to, test files). Deletes one at a time or as a ticked
//        batch, always after a confirm, and logs each one in Logs > Activity. Nothing is ever deleted automatically.
// Colour rules (also in the build notes):
//   Backups   worst of Nightly backup, Off-site copy and Monthly restore test on the Checks card.
//   Crons     the Scheduled jobs row: any job off or failed in the last 24 hours is amber, a last run that failed is red.
//   Email     any DKIM, SPF, MX or DMARC record missing is red; a record that could not be checked is amber.
//   Narration PC  green if any PC is online (seen in the last 2 minutes); amber if one was seen in the last hour or none has
//             connected; red if all are older than that.
//   R2 Worker green if it answers a list call in under 3 seconds; amber if slower or it refuses the sign-in; red if no answer.
//   Storage   worst of Supabase files (1 GB), database (500 MB) and R2 (10 GB, when known): amber from 70%, red from 90%.
//   Errors    last 24 hours: none is green, 1 to 5 amber, 6 or more red (the same cut-offs as Errors today).
//   Security  red for something that should never exist (a table with row security off, an owner-rights function with no fixed
//             search path, an owner-rights view); amber for anything newly open to signed-out visitors since the last run, no
//             run yet, or a last run older than 9 days (the weekly cron stopped); green otherwise. Card and Run now: r62-security.js.
//   Smoke tests  latest finished run of .github/workflows/smoke.yml on main in GitHub: passed green, failed red, cancelled or
//             not readable amber.
// Database: portal_storage_overview(), portal_storage_check(), portal_storage_log_delete() (owner only).
// Delete rules live in private.storage_use(): backups keep the newest 7 nightly files; a course-media picture can go only
// when private.course_media_used (from course/media/credits.json) doesn't list it. Storage policies check the same rule.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner, fmtDay, fmtTime, num, plural, card, pill, errText } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const MB = 1048576, GB = 1073741824, R2_LIMIT = 10 * GB;
  const REPO = 'amrabdelgawad1/amrabdelgawad1.github.io';
  const LV = { ok:['All good', 'ok'], warn:['Check', ''], bad:['Problem', 'no'] };
  const rank = l => l === 'bad' ? 2 : l === 'warn' ? 1 : 0;
  const worst = a => a.reduce((w, l) => rank(l) > rank(w) ? l : w, 'ok');
  const size = b => { b = +b || 0; return b >= GB ? (b / GB).toFixed(2) + ' GB' : b >= MB ? (b / MB).toFixed(1) + ' MB' : b >= 1024 ? Math.round(b / 1024) + ' KB' : b + ' B'; };
  const pctLevel = p => p >= 90 ? 'bad' : p >= 70 ? 'warn' : 'ok';
  const when = t => fmtDay(t, { month:'short', day:'numeric', timeZone:'Africa/Cairo' }) + ', ' + fmtTime(t, 'Africa/Cairo');
  const since = t => { const m = Math.round((Date.now() - new Date(t)) / 6e4); return m < 1 ? 'just now' : m < 60 ? plural(m, 'minute') + ' ago' : m < 48 * 60 ? plural(Math.round(m / 60), 'hour') + ' ago' : plural(Math.round(m / 1440), 'day') + ' ago'; };

  // ---------------------------------------------------------------- R2 (through the media Worker's list call)
  // The Worker can list files under a prefix, so usage is the sum of what it lists under the two places files are kept.
  async function r2Usage(){
    const M = window.AmrMedia ? window.AmrMedia(db()) : null;
    if (!M) return { ms:null, err:'The media helper isn’t loaded.' };
    let tok = ''; try { const s = await db().auth.getSession(); tok = (s.data && s.data.session && s.data.session.access_token) || ''; } catch (e) {}
    if (!tok) return { ms:null, err:'Not signed in.' };
    // The Worker only lists deeper folders (course/content/<module>/videos|narration/); the folders above them answer 403.
    // So usage is counted from each module's two folders. Voice Studio audio can't be listed, so the total is a lower bound.
    const mods = await safe(db().from('course_modules').select('number'));
    const nums = [...new Set((mods.data || []).map(m => +m.number).filter(n => n > 0 && n < 100))].sort((x, y) => x - y);
    const prefixes = []; (nums.length ? nums : [1]).forEach(n => { prefixes.push('course/content/m' + n + '/videos/', 'course/content/m' + n + '/narration/'); });
    const t0 = performance.now(); let bytes = 0, files = 0, answered = 0, status = 0;
    try {
      const res = await Promise.all(prefixes.map(p => fetch(M.base + '?list=' + encodeURIComponent(p), { headers:{ Authorization:'Bearer ' + tok } }).then(async r => ({ r, j:r.ok ? await r.json().catch(() => null) : null }))));
      for (const { r, j } of res) {
        status = r.status; if (!r.ok) continue;
        const arr = Array.isArray(j) ? j : null; if (!arr) continue;
        answered++; arr.forEach(x => { bytes += +x.size || 0; files++; });
      }
    } catch (e) { return { ms:null, err:'The Worker didn’t answer.' }; }
    const ms = Math.round(performance.now() - t0);
    if (!answered) return { ms, status, err:'The Worker answered ' + status + ' for every lesson folder.' };
    return { ms, status:200, bytes, files, partial:true };
  }

  // ---------------------------------------------------------------- smoke tests (public GitHub API, read only)
  async function smoke(){
    try {
      const r = await fetch('https://api.github.com/repos/' + REPO + '/actions/workflows/smoke.yml/runs?branch=main&status=completed&per_page=1', { headers:{ Accept:'application/vnd.github+json' } });
      if (!r.ok) return { err:true };
      const run = ((await r.json()).workflow_runs || [])[0]; return run ? { c:run.conclusion, at:run.updated_at, url:run.html_url } : { none:true };
    } catch (e) { return { err:true }; }
  }

  // ---------------------------------------------------------------- Status wrapper
  const st = V.status;
  if (!st || st.r62) return;
  const open0 = st.open;
  V.status = Object.assign({}, st, { r62:true, async open(el, ok){
    await open0.call(this, el, ok);
    if (!ok() || !isOwner()) return;
    const body = el.querySelector('.px-body'); if (!body) return;
    const line = document.createElement('nav'); line.id = 'r62Line'; line.className = 'r62-line'; line.setAttribute('aria-label', 'Systems at a glance');
    line.innerHTML = '<b>Systems</b><span class="p-loading">Checking…</span>'; body.insertBefore(line, body.firstChild);
    const storeBox = document.createElement('div'), chkBox = document.createElement('div'), secBox = document.createElement('div');
    storeBox.id = 'r62Store'; chkBox.id = 'r62Chk'; secBox.id = 'r62Sec';
    const anchor = body.querySelector('#r20Status') || body.querySelector('#r17More');
    if (anchor) { anchor.after(storeBox); storeBox.after(chkBox); chkBox.after(secBox); } else { body.appendChild(storeBox); body.appendChild(chkBox); body.appendChild(secBox); }
    storeBox.innerHTML = card('Storage', '', '<p class="p-loading">Reading storage…</p>', 'r62Storage');
    chkBox.innerHTML = card('Platform checks', '', '<p class="p-loading">Checking…</p>', 'r62Checks');
    secBox.innerHTML = card('Security check', '', '<p class="p-loading">Reading…</p>', 'r62Security');

    const S = { data:null, r2:null };
    const day = new Date(Date.now() - 864e5).toISOString();
    const [ov, r2, sm, err, sec] = await Promise.all([safe(db().rpc('portal_storage_overview')), r2Usage(), smoke(), safe(db().from('app_errors').select('id', { count:'exact', head:true }).gte('at', day)), safe(db().rpc('portal_security_latest'))]);
    if (!ok()) return;
    S.data = ov.error ? null : ov.data; S.r2 = r2;

    // ---- storage levels
    const sb = S.data ? S.data.buckets.reduce((a, b) => a + +b.bytes, 0) : null;
    const meters = S.data ? [
      ['Supabase files', sb, S.data.storage_limit, 'of the free 1 GB'],
      ['Supabase database', +S.data.db_bytes, S.data.db_limit, 'of the free 500 MB'],
      r2.bytes != null ? ['R2 media (Cloudflare)', r2.bytes, R2_LIMIT, 'of the free 10 GB'] : null
    ].filter(Boolean) : [];
    const storeLevel = S.data ? worst(meters.map(m => pctLevel(m[1] / m[2] * 100))) : 'warn';
    drawStore(storeBox, S, meters, storeLevel, ok, body, el);

    // ---- security card (P13, drawn by r62-security.js)
    const R = window.R62Sec, secLevel = R ? R.level(sec) : 'warn';
    if (R) R.draw(secBox, sec, ok, body, el); else secBox.innerHTML = '';

    // ---- platform checks card (R2 Worker, smoke tests, errors in the last 24 hours)
    const r2Level = r2.ms == null ? 'bad' : r2.err ? (r2.status === 401 || r2.status === 403 ? 'warn' : 'bad') : r2.ms > 3000 ? 'warn' : 'ok';
    const errN = err.error ? null : (err.count == null ? 0 : err.count);
    const errLevel = errN == null ? 'warn' : errN === 0 ? 'ok' : errN < 6 ? 'warn' : 'bad';
    const smLevel = sm.err || sm.none ? 'warn' : sm.c === 'success' ? 'ok' : sm.c === 'failure' ? 'bad' : 'warn';
    const rows = [
      ['R2 media Worker', r2Level, r2.err ? esc(r2.err) : 'Answered in <b>' + num(r2.ms) + ' ms</b>.' + (r2.files != null ? ' <span>It lists</span> <b>' + plural(r2.files, 'file') + '</b> (' + esc(size(r2.bytes)) + ').' : '')],
      ['Errors in the last 24 hours', errLevel, errN == null ? 'Couldn’t read the error log.' : errN ? '<b>' + plural(errN, 'error') + '</b> seen by people using the app. Details are in Today’s errors below and in Logs.' : 'No errors in the last 24 hours.'],
      ['Smoke tests', smLevel, sm.err ? 'Couldn’t read the result from GitHub.' : sm.none ? 'No finished run found on the main branch.' :
        (sm.c === 'success' ? '<span>The last run on main passed</span>' : sm.c === 'failure' ? '<span>The last run on main failed</span>' : '<span>The last run on main ended as ' + esc(sm.c || 'unknown') + '</span>') + ' <span>' + esc(since(sm.at)) + '</span>. <a href="' + esc(sm.url) + '" target="_blank" rel="noopener">Open the run</a>']
    ];
    chkBox.innerHTML = card('Platform checks', worst(rows.map(r => r[1])) === 'ok' ? pill('All good', 'ok') : '', rows.map(([n, l, t]) => '<div class="p-row r6-check" data-r62row="' + esc(n) + '"><span class="r6-dot is-' + l + '" aria-hidden="true"></span><span><b>' + esc(n) + '</b><br><small>' + t + '</small></span>' + pill(LV[l][0], LV[l][1]) + '</div>').join(''), 'r62Checks');

    // ---- the line
    // The base rows are found by their English label; when the page is in Arabic the label has been
    // translated, so fall back to the row's place in the list (Website, Sign-in, Database, Nightly backup,
    // Off-site copy, Monthly restore test, Scheduled jobs).
    const BASE = { 'Nightly backup': 3, 'Off-site copy': 4, 'Monthly restore test': 5, 'Scheduled jobs': 6 };
    const baseRows = [...body.querySelectorAll('.r6-check')].filter(r => !r.closest('#r62Checks') && !r.closest('#r17More'));
    const rowEl = n => baseRows.find(r => ((r.querySelector('b') || {}).textContent || '').trim() === n) || (baseRows.length > BASE[n] ? baseRows[BASE[n]] : null);
    const lvOfRows = names => { const rs = names.map(rowEl).filter(Boolean);
      return rs.length ? worst(rs.map(r => r.querySelector('.r6-dot.is-bad') ? 'bad' : r.querySelector('.r6-dot.is-warn') ? 'warn' : 'ok')) : 'warn'; };
    const emailPills = [...body.querySelectorAll('#r20Status .p-row .p-pill')];
    const emailLevel = !emailPills.length ? 'warn' : emailPills.some(p => p.classList.contains('is-no')) ? 'bad' : emailPills.every(p => p.classList.contains('is-ok')) ? 'ok' : 'warn';
    const pcRows = [...body.querySelectorAll('#r17More .r6-check')].filter(r => !/RentCast/i.test((r.querySelector('b') || {}).textContent || ''));
    const pcLv = pcRows.map(r => r.querySelector('.r6-dot.is-bad') ? 'bad' : r.querySelector('.r6-dot.is-warn') ? 'warn' : 'ok');
    const pcLevel = !pcLv.length ? 'warn' : pcLv.includes('ok') ? 'ok' : pcLv.includes('warn') ? 'warn' : 'bad';
    const h2 = t => [...body.querySelectorAll('.p-card h2')].find(h => h.textContent.trim().startsWith(t));
    const dots = [
      ['Backups', lvOfRows(['Nightly backup', 'Off-site copy', 'Monthly restore test']), () => rowEl('Nightly backup')],
      ['Crons', lvOfRows(['Scheduled jobs']), () => rowEl('Scheduled jobs')],
      ['Email', emailLevel, () => body.querySelector('#r20Status')],
      ['Narration PC', pcLevel, () => body.querySelector('#r17More')],
      ['R2 media Worker', r2Level, () => body.querySelector('#r62Checks')],
      ['Storage use', storeLevel, () => body.querySelector('#r62Storage')],
      ['Errors, 24 hours', errLevel, () => { const h = h2('Today’s errors'); return h ? h.closest('.p-card') : body.querySelector('#r62Checks'); }],
      ['Smoke tests', smLevel, () => body.querySelector('#r62Checks')],
      ['Security', secLevel, () => body.querySelector('#r62Security')]
    ];
    line.innerHTML = '<b>Systems</b>' + dots.map(([n, l], i) => '<button type="button" class="r62-pt is-' + l + '" data-r62go="' + i + '"' + (n === 'Security' ? ' data-r62sec="1"' : '') + ' aria-label="' + esc(n + ': ' + LV[l][0].toLowerCase() + '. Jump to its card') + '"><i aria-hidden="true"></i>' + esc(n) + '<small>' + esc(LV[l][0]) + '</small></button>').join('');
    line.addEventListener('click', e => {
      const b = e.target.closest('[data-r62go]'); if (!b) return;
      const t = dots[+b.dataset.r62go][2](); if (!t) return;
      t.scrollIntoView({ behavior:'smooth', block:'start' }); t.classList.add('r62-flash'); setTimeout(() => t.classList.remove('r62-flash'), 1800);
    });
  } });

  // ---------------------------------------------------------------- storage card
  function bar(p, l){ return '<span class="r62-bar is-' + l + '" role="img" aria-label="' + Math.min(100, Math.round(p)) + ' percent used"><i style="width:' + Math.max(1, Math.min(100, p)) + '%"></i></span>'; }
  function drawStore(box, S, meters, level, ok, body, el){
    if (!S.data) { box.innerHTML = card('Storage', pill('Check', ''), '<p class="p-empty">Couldn’t read storage numbers. Press Check again.</p>', 'r62Storage'); return; }
    const d = S.data, r2 = S.r2;
    const meterHtml = meters.map(m => { const p = m[1] / m[2] * 100, l = pctLevel(p);
      return '<div class="p-row r62-meter"><span><b>' + esc(m[0]) + '</b><br><small>' + esc(size(m[1])) + ' used, <b>' + (p < 10 ? p.toFixed(1) : Math.round(p)) + '%</b> ' + esc(m[3]) + '</small>' + bar(p, l) + '</span>' + pill(LV[l][0], LV[l][1]) + '</div>'; }).join('') +
      (r2.bytes == null ? '<div class="p-row r62-meter"><span><b>R2 media (Cloudflare)</b><br><small>Not shown: ' + esc(r2.err || 'the Worker did not report usage') + ' No Cloudflare keys are stored here, so the Cloudflare dashboard has the real number.</small></span>' + pill('Check', '') + '</div>'
        : '<p class="p-hint">R2 is counted from the lesson video, picture and narration folders the Worker lists. Voice Studio audio can’t be listed, so the real figure is a little higher.</p>') +
      // Cloudflare bills R2 storage above 10 GB at $0.015 a GB-month, rounded up to a whole GB
      (r2.bytes == null ? '' : '<p class="p-hint">Estimated R2 storage cost: $' + (Math.ceil(Math.max(0, r2.bytes / GB - 10)) * 0.015).toFixed(2) + ' a month, from the files counted here. The first 10 GB are free. Requests are not counted.</p>');
    const bk = d.buckets.map(b => '<tr><td><b>' + esc(b.id) + '</b>' + (b.public ? ' <small>public</small>' : '') + '</td><td>' + num(b.files) + '</td><td>' + esc(size(b.bytes)) + '</td></tr>').join('');
    const tb = (d.tables || []).map(t => '<tr><td>' + esc(t.name) + '</td><td>' + esc(size(t.bytes)) + '</td></tr>').join('');
    const sect = (title, hint, list, key) => '<h3 class="r20-h">' + esc(title) + ' <small>' + esc(hint) + '</small></h3>' + (list.length ?
      '<div class="r62-list" data-r62list="' + key + '">' + list.map(x => { const k = x.bucket + '|' + x.name;
        return '<div class="p-row r62-file"><label class="r62-tick">' + (x.can_delete ? '<input type="checkbox" data-r62tick="' + esc(k) + '" data-size="' + (+x.size || 0) + '" aria-label="Tick ' + esc(x.name) + '">' : '<span class="r62-lock" title="' + esc(x.note || '') + '" aria-hidden="true">–</span>') + '</label>' +
          '<span><b>' + esc(x.name.split('/').pop()) + '</b><br><small>' + esc(x.bucket) + ' · ' + esc(size(x.size)) + ' · ' + esc(when(x.at)) + '</small><br><small>Used in: ' + esc(x.used_by || '') + '. ' + esc(x.note || '') + '</small></span>' +
          (x.can_delete ? '<button type="button" class="p-btn is-ghost" data-r62one="' + esc(k) + '" data-size="' + (+x.size || 0) + '">Delete</button>' : pill('Kept', 'plain')) + '</div>'; }).join('') + '</div>' : '<p class="p-hint">Nothing here.</p>');
    box.innerHTML = card('Storage', level === 'ok' ? pill('All good', 'ok') : pill(LV[level][0], LV[level][1]), meterHtml +
      '<details class="r62-det"><summary>Used space per bucket</summary><div class="p-tablewrap"><table class="p-table px-table"><thead><tr><th>Bucket</th><th>Files</th><th>Used</th></tr></thead><tbody>' + bk + '</tbody></table></div></details>' +
      '<details class="r62-det"><summary>Biggest tables in the database</summary><div class="p-tablewrap"><table class="p-table px-table"><thead><tr><th>Table</th><th>Size</th></tr></thead><tbody>' + tb + '</tbody></table></div></details>' +
      '<h2 class="r62-h2">Cleanup list</h2><p class="p-hint">Nothing here is deleted on its own. A file marked Kept is in use or belongs to a part of the portal that handles its own files. Deleted means gone: files are not in the nightly backup.</p>' +
      '<div class="px-tools r62-batch"><button type="button" class="p-btn" id="r62Batch" disabled>Delete ticked files</button><span class="p-hint" id="r62Sel" role="status">Nothing ticked.</span></div><div id="r62Confirm" role="alertdialog" aria-live="polite" hidden></div>' +
      sect('Biggest files', 'top 20', d.biggest, 'big') + sect('Files no table points to', 'checked in the places that keep a record of each file, plus nightly backups older than the newest 7', d.orphans, 'orphan') + sect('Test files', 'names with test, tmp, temp, probe or smoke', d.tests, 'test') +
      '<p class="p-hint" id="r62Msg" role="status"></p>', 'r62Storage');
    const sel = () => [...box.querySelectorAll('[data-r62tick]:checked')];
    const upd = () => { const s = sel(), tot = s.reduce((a, c) => a + (+c.dataset.size || 0), 0); box.querySelector('#r62Batch').disabled = !s.length; box.querySelector('#r62Sel').textContent = s.length ? plural(s.length, 'file') + ' ticked (' + size(tot) + ').' : 'Nothing ticked.'; };
    box.addEventListener('change', e => { if (e.target.matches('[data-r62tick]')) { box.querySelectorAll('[data-r62tick="' + CSS.escape(e.target.dataset.r62tick) + '"]').forEach(c => { c.checked = e.target.checked; }); upd(); } });
    const ask = items => {
      const c = box.querySelector('#r62Confirm'), tot = items.reduce((a, x) => a + x.size, 0);
      c.hidden = false; c.className = 'p-card r20-warn r62-confirm';
      c.innerHTML = '<p><b>Delete ' + plural(items.length, 'file') + ' (' + esc(size(tot)) + ')?</b> This can’t be undone.</p><ul>' + items.slice(0, 12).map(x => '<li>' + esc(x.bucket) + ' / ' + esc(x.name) + '</li>').join('') + (items.length > 12 ? '<li>and ' + (items.length - 12) + ' more</li>' : '') + '</ul>' +
        '<div class="px-tools"><button type="button" class="p-btn" id="r62Yes">Delete</button><button type="button" class="p-btn is-ghost" id="r62No">Cancel</button></div>';
      c.dataset.items = JSON.stringify(items); c.scrollIntoView({ block:'nearest', behavior:'smooth' });
    };
    const parse = (k, s) => { const i = k.indexOf('|'); return { bucket:k.slice(0, i), name:k.slice(i + 1), size:+s || 0 }; };
    box.addEventListener('click', async e => {
      const one = e.target.closest('[data-r62one]'); if (one) return ask([parse(one.dataset.r62one, one.dataset.size)]);
      if (e.target.id === 'r62Batch') { const seen = new Set(); return ask(sel().filter(c => !seen.has(c.dataset.r62tick) && seen.add(c.dataset.r62tick)).map(c => parse(c.dataset.r62tick, c.dataset.size))); }
      if (e.target.id === 'r62No') { const c = box.querySelector('#r62Confirm'); c.hidden = true; c.innerHTML = ''; return; }
      if (e.target.id === 'r62Yes') {
        const c = box.querySelector('#r62Confirm'), items = JSON.parse(c.dataset.items || '[]'), msg = box.querySelector('#r62Msg'); e.target.disabled = true;
        let gone = 0, freed = 0; const skipped = [];
        for (const x of items) {
          const chk = await safe(db().rpc('portal_storage_check', { p_bucket:x.bucket, p_name:x.name }));
          if (chk.error || !chk.data || !chk.data.exists || !chk.data.can_delete) { skipped.push(x.name.split('/').pop() + ': ' + ((chk.data && chk.data.note) || errText(chk, 'couldn’t check it'))); continue; }
          const rm = await db().storage.from(x.bucket).remove([x.name]);
          if (rm.error || !rm.data || !rm.data.length) { skipped.push(x.name.split('/').pop() + ': ' + ((rm.error && rm.error.message) || 'storage did not delete it')); continue; }
          const lg = await safe(db().rpc('portal_storage_log_delete', { p_bucket:x.bucket, p_name:x.name, p_size:chk.data.size || x.size, p_reason:'ticked in Storage cleanup' }));
          if (lg.error) skipped.push(x.name.split('/').pop() + ': deleted, but the log line failed');
          gone++; freed += chk.data.size || x.size;
        }
        c.hidden = true; c.innerHTML = '';
        msg.textContent = (gone ? plural(gone, 'file') + ' deleted (' + size(freed) + ' freed). Each one is in Logs under Activity. ' : 'Nothing was deleted. ') + (skipped.length ? 'Skipped: ' + skipped.join('; ') + '.' : '');
        if (ok()) V.status.open(el, ok).then(() => { const m = el.querySelector('#r62Msg'); if (m) m.textContent = msg.textContent; });
      }
    });
  }
})();
