// Round 62 (Sonnet part, second pass), Dec 9 2026 (Amr only).
//   P13  Weekly security check on #status. The database looks at itself every Monday (cron talents-security-check) and
//        saves what it finds: tables with row security off, owner-rights functions with no fixed search path and
//        owner-rights views are red; anything newly open to people who are not signed in (a function, a table or a file
//        bucket) since the last run is amber. The first run is the baseline. "Run it now" does the same check by hand.
//        This is the database part of what Supabase's advisor looks at; sign-in settings can't be read from the database.
//   P4   Read-only grid on #people (Invite and access): every person against every area they can open, from the same
//        database functions that decide access. It changes nothing; Invite and access still does the editing.
// Database: portal_security_latest(), portal_security_run(), portal_permissions_matrix() (owner only).
// r62-platform.js calls R62Sec.level() for the Security dot and R62Sec.draw() for the card.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner, fmtDay, fmtTime, plural, card, pill, errText } = PX;
  const db = () => T().db;
  const LV = { ok:['All good', 'ok'], warn:['Check', ''], bad:['Problem', 'no'] };
  const when = t => fmtDay(t, { month:'short', day:'numeric', timeZone:'Africa/Cairo' }) + ', ' + fmtTime(t, 'Africa/Cairo');
  const STALE_DAYS = 9; // the check runs weekly; a result older than this means the cron stopped

  // ---------------------------------------------------------------- P13
  function level(res){
    if (!res || res.error || !res.data || !res.data.latest) return 'warn';
    const l = res.data.latest;
    if (Date.now() - new Date(l.at) > STALE_DAYS * 864e5) return 'warn';
    return l.level === 'bad' ? 'bad' : l.level === 'warn' ? 'warn' : 'ok';
  }

  function list(items, max){
    const a = items || [];
    return '<ul>' + a.slice(0, max || 60).map(x => '<li>' + esc(x) + '</li>').join('') + (a.length > (max || 60) ? '<li>and ' + (a.length - (max || 60)) + ' more</li>' : '') + '</ul>';
  }

  function draw(box, res, ok, body, el){
    if (!box) return;
    const lv = level(res);
    if (!res || res.error || !res.data) {
      box.innerHTML = card('Security check', pill('Check', ''), '<p class="p-empty">Couldn’t read the security check. ' + esc(errText ? errText(res && res.error) : '') + '</p>', 'r62Security');
      return;
    }
    const d = res.data, l = d.latest;
    if (!l) {
      box.innerHTML = card('Security check', pill('Check', ''), '<p>No check has run yet. It runs every Monday at 3:00 (database time).</p><p><button type="button" class="p-btn" data-r62sec="run">Run it now</button></p>', 'r62Security');
    } else {
      const stale = Date.now() - new Date(l.at) > STALE_DAYS * 864e5;
      const f = l.findings || [];
      const head = '<p><b>' + esc(l.summary) + '</b></p><p class="p-muted"><small>Last run ' + esc(when(l.at)) + (l.manual ? ' (by hand)' : ' (weekly)') + '. ' +
        (stale ? 'That is more than a week ago, so the weekly run may have stopped. ' : '') + 'It runs every Monday at 3:00 (database time).</small></p>';
      const finds = f.length ? f.map(x => '<div class="p-row"><span class="r6-dot is-' + (x.level === 'bad' ? 'bad' : 'warn') + '" aria-hidden="true"></span><span><b>' + esc(x.what) + '</b>' + list(x.items) + '</span></div>').join('') :
        '<p>Nothing new is open to people who are not signed in, and nothing that should never exist was found.</p>';
      const seen = '<details class="r62-det"><summary>What is open to people who are not signed in</summary>' +
        '<p><b>' + plural((l.anon_functions || []).length, 'form function') + '</b> (public forms and pages, like the contact form and job applications)</p>' + list(l.anon_functions, 80) +
        '<p><b>' + plural((l.public_buckets || []).length, 'public file bucket') + '</b></p>' + list(l.public_buckets) +
        '<p><b>' + plural((l.anon_tables || []).length, 'table') + '</b> anyone can read</p>' + list(l.anon_tables) + '</details>';
      const runs = (d.runs || []).length > 1 ? '<details class="r62-det"><summary>Earlier runs</summary>' + d.runs.map(r => '<div class="p-row"><span class="r6-dot is-' + r.level + '" aria-hidden="true"></span><span><b>' + esc(when(r.at)) + '</b><br><small>' + esc(r.summary) + '</small></span></div>').join('') + '</details>' : '';
      const note = '<p class="p-muted"><small>This is the database part of what Supabase’s advisor looks at. Sign-in settings, like leaked-password protection, can’t be read from here, so check those in the Supabase dashboard.</small></p>';
      box.innerHTML = card('Security check', lv === 'ok' ? pill('All good', 'ok') : pill(LV[lv][0], LV[lv][1]),
        head + finds + seen + runs + '<p><button type="button" class="p-btn" data-r62sec="run">Run it now</button> <span id="r62SecMsg" class="p-muted" role="status"></span></p>' + note, 'r62Security');
    }
    const b = box.querySelector('[data-r62sec="run"]');
    if (b) b.addEventListener('click', async () => {
      b.disabled = true; const m = box.querySelector('#r62SecMsg'); if (m) m.textContent = 'Checking…';
      const r = await safe(db().rpc('portal_security_run'));
      if (r.error) { b.disabled = false; if (m) m.textContent = 'Couldn’t run the check. ' + (errText ? errText(r.error) : ''); return; }
      const again = await safe(db().rpc('portal_security_latest'));
      draw(box, again, ok, body, el);
      // keep the dot in step with the card
      const dot = body && [...body.querySelectorAll('#r62Line .r62-pt')].find(x => x.dataset.r62sec);
      if (dot) { const nl = level(again); dot.className = 'r62-pt is-' + nl; const s = dot.querySelector('small'); if (s) s.textContent = LV[nl][0]; }
    });
  }

  window.R62Sec = { level, draw };

  // ---------------------------------------------------------------- P4
  const NAME = { course:'Acquisitions course', deals:'Deal CRM and calculators', learn:'Learning Hub', mkt:'Marketing course', psy:'Psychology course', dsp:'Dispositions course', own:'Own Deals course', hts:'High-Ticket Sales course', voice:'Amr Voice Studio', live:'Live now', requests:'Missed-shift requests', team:'Everyone’s hours', money:'Money' };
  const ROLE = { agent:'Agent', manager:'Manager' };

  function drawMatrix(box, res){
    if (res.error || !res.data) { box.innerHTML = '<h2>Who can see what</h2><p class="p-empty">Couldn’t read the access grid. ' + esc(errText ? errText(res.error) : '') + '</p>'; return; }
    const keys = res.data.keys || [], people = res.data.people || [];
    const cell = (p, k) => (p.keys || []).includes(k.key) ? '<td class="r62-yes">Yes</td>' : (p.held_back || []).includes(k.key) ? '<td class="r62-held">Held back</td>' : '<td class="r62-no">No</td>';
    box.innerHTML = '<h2>Who can see what</h2>' +
      '<p class="p-muted">Read only. This is what the database allows each person right now; use the person’s page above to change it. You (the owner) can open everything. Pages only you can open, like Cash, payroll and Logs, are not in this grid.</p>' +
      '<div class="r62-scroll"><table class="r62-table"><thead><tr><th scope="col">Person</th><th scope="col">Role</th>' +
      keys.map(k => '<th scope="col">' + esc(NAME[k.key] || k.key) + (k.needs_code ? '<br><small>needs a sign-in code</small>' : '') + '</th>').join('') + '</tr></thead><tbody>' +
      people.map(p => '<tr' + (p.active ? '' : ' class="r62-off"') + '><th scope="row">' + esc(p.name || '') + (p.active ? '' : '<br><small>Turned off</small>') + '</th><td>' + esc(ROLE[p.role] || p.role || '') + '</td>' + (p.active ? keys.map(k => cell(p, k)).join('') : keys.map(() => '<td class="r62-no">No</td>').join('')) + '</tr>').join('') +
      '</tbody></table></div>';
  }

  const PP = window.PortalPeople;
  if (PP && !PP.r62) {
    const open0 = PP.open;
    PP.r62 = true;
    PP.open = async function(id){
      const r = await open0.apply(this, arguments);
      try {
        if (!isOwner()) return r;
        const host = document.querySelector('#pPeople .pp'); if (!host) return r;
        let box = host.querySelector('#r62Matrix');
        if (!box) {
          box = document.createElement('section'); box.id = 'r62Matrix'; box.className = 'p-card r62-matrix'; box.setAttribute('aria-live', 'polite');
          box.innerHTML = '<h2>Who can see what</h2><p class="p-loading">Reading…</p>'; host.appendChild(box);
        }
        if (box.dataset.at && Date.now() - +box.dataset.at < 30000) return r; // not on every click inside the page
        box.dataset.at = String(Date.now());
        const res = await safe(db().rpc('portal_permissions_matrix'));
        drawMatrix(box, res);
      } catch (e) { /* the page keeps working without the grid */ }
      return r;
    };
  }
})();
