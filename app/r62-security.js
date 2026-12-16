// Round 62 P13 update (Dec 10 2026, Arabic labels on the summary and last-run line added Dec 10): the check now has seven named checks (row security off, no policy, public buckets, functions open to
//   signed-out visitors, signed-out write access, owner sign-in strength, edge functions) plus two carried over, each pass / warning / fail
//   with a plain sentence, compared to allowed lists in security_allowed. The last 12 runs are kept. A new fail sends one bell (kind security_check).
// Round 62 (Sonnet part, second pass), Dec 9 2026 (Amr only).
//   P13  Weekly security check on #status. The database looks at itself every Monday (cron talents-security-check) and
//        saves what it finds: tables with row security off, owner-rights functions with no fixed search path and
//        owner-rights views are red; anything newly open to people who are not signed in (a function, a table or a file
//        bucket) since the last run is amber. The first run is the baseline. "Run now" does the same check by hand.
//        This is the database part of what Supabase's advisor looks at; sign-in settings can't be read from the database.
//   P4   Grid on #people (Invite and access): every person against every area they can open, from the same database
//        functions that decide access. Course and Voice Studio cells turn on or off after a confirm, through the same
//        members update and access log as the person page. Deal tools and manager areas stay on the person page.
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
    const T = s => (window.AppLang && window.AppLang.t) ? window.AppLang.t(s) : s;
    if (!res || res.error || !res.data) {
      box.innerHTML = card('Security check', pill('Check', ''), '<p class="p-empty">Couldn’t read the security check. ' + esc(errText ? errText(res && res.error) : '') + '</p>', 'r62Security');
      return;
    }
    const d = res.data, l = d.latest;
    if (!l) {
      box.innerHTML = card('Security check', pill('Check', ''), '<p>' + esc(T('No check has run yet.')) + ' ' + esc(T('It runs every Monday at 3:00 (database time).')) + '</p><p><button type="button" class="p-btn" data-r62sec="run">Run now</button></p>', 'r62Security');
    } else {
      const stale = Date.now() - new Date(l.at) > STALE_DAYS * 864e5;
      const f = l.findings || [];
      const head = '<p><b>' + esc(T(l.summary)) + '</b></p><p class="p-muted"><small>' + esc(T('Last run')) + ' ' + esc(when(l.at)) + ' ' + esc(T(l.manual ? '(by hand)' : '(weekly)')) + '. ' +
        (stale ? esc(T('That is more than a week ago, so the weekly run may have stopped.')) + ' ' : '') + esc(T('It runs every Monday at 3:00 (database time).')) + '</small></p>';
      const CK = { ok:['Pass', 'ok'], warn:['Warning', ''], bad:['Fail', 'no'], skip:['Not checked', ''] };
      const checks = l.checks || [];
      const finds = checks.length ? checks.map(c => {
        const k = CK[c.level] || CK.skip;
        return '<div class="p-row r62-ck"><span class="r6-dot' + (c.level === 'skip' ? '' : ' is-' + (c.level === 'bad' ? 'bad' : c.level === 'warn' ? 'warn' : 'ok')) + '" aria-hidden="true"></span><span><b>' + esc(c.name) + '</b><br><small>' + esc(c.text) + '</small>' + ((c.items || []).length ? list(c.items) : '') + '</span>' + pill(k[0], k[1]) + '</div>';
      }).join('') : f.length ? f.map(x => '<div class="p-row"><span class="r6-dot is-' + (x.level === 'bad' ? 'bad' : 'warn') + '" aria-hidden="true"></span><span><b>' + esc(x.what) + '</b>' + list(x.items) + '</span></div>').join('') :
        '<p>Nothing new is open to people who are not signed in, and nothing that should never exist was found.</p>';
      const seen = '<details class="r62-det"><summary>What is open to people who are not signed in</summary>' +
        '<p><b>' + plural((l.anon_functions || []).length, 'form function') + '</b> (public forms and pages, like the contact form and job applications)</p>' + list(l.anon_functions, 80) +
        '<p><b>' + plural((l.public_buckets || []).length, 'public file bucket') + '</b></p>' + list(l.public_buckets) +
        '<p><b>' + plural((l.anon_tables || []).length, 'table') + '</b> anyone can read</p>' + list(l.anon_tables) + '</details>';
      const runs = (d.runs || []).length > 1 ? '<details class="r62-det"><summary>Earlier runs (last 12)</summary>' + d.runs.map(r => '<div class="p-row"><span class="r6-dot is-' + r.level + '" aria-hidden="true"></span><span><b>' + esc(when(r.at)) + '</b><br><small>' + esc(r.summary) + '</small></span></div>').join('') + '</details>' : '';
      const note = '<p class="p-muted"><small>This is the database part of what Supabase’s advisor looks at. Sign-in settings, like leaked-password protection, can’t be read from here, so check those in the Supabase dashboard.</small></p>';
      box.innerHTML = card('Security check', lv === 'ok' ? pill('All good', 'ok') : pill(LV[lv][0], LV[lv][1]),
        head + finds + seen + runs + '<p><button type="button" class="p-btn" data-r62sec="run">Run now</button> <span id="r62SecMsg" class="p-muted" role="status"></span></p>' + note, 'r62Security');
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
  const NAME = { course:'Acquisitions course', deals:'Deal CRM and calculators', learn:'Learning Hub', mkt:'Marketing course', psy:'Psychology course', dsp:'Dispositions course', own:'Own Deals course', cold:'Cold Calling course', lead:'Lead Management course', hts:'High-Ticket Sales course', voice:'Amr Voice Studio', live:'Live now', requests:'Missed-shift requests', team:'Everyone’s hours', money:'Money' };
  const ROLE = { agent:'Agent', manager:'Manager' };

  // The grid edits only the course and Voice Studio boxes, the same ones the person page ticks. Deal tools (sign-in code,
  // end date) and the manager areas (Live now, requests, everyone's hours) come with the role, so they stay on the person page.
  const ROLE_KEYS = { agent:['course', 'deals', 'learn'], manager:['course', 'deals', 'learn', 'live', 'requests', 'team'] };   // as portal_role_keys()
  const TICKS = ['course', 'deals', 'mkt', 'psy', 'dsp', 'own', 'cold', 'lead', 'hts', 'voice'];
  (window.EXTRA_COURSES || []).forEach(c => { TICKS.splice(TICKS.length - 1, 0, c.key); NAME[c.key] = c.switchName; });   // Dec 2026 team courses (course-list.js)
  const keysOf = (role, access, notGiven) => { const out = new Set((ROLE_KEYS[role] || []).filter(k => !(notGiven || []).includes(k))); (access || []).forEach(k => out.add(k)); out.delete('money'); return out; };
  const firstName = n => String(n || '').trim().split(/\s+/)[0] || 'them';

  function drawMatrix(box, res){
    if (res.error || !res.data) { box.innerHTML = '<h2>Who can see what</h2><p class="p-empty">Couldn’t read the access grid. ' + esc(errText ? errText(res.error) : '') + '</p>'; return; }
    const keys = res.data.keys || [], people = res.data.people || [];
    box._r62 = res.data;
    const word = (p, k) => (p.keys || []).includes(k.key) ? ['Yes', 'r62-yes'] : (p.held_back || []).includes(k.key) ? ['Held back', 'r62-held'] : ['No', 'r62-no'];
    const cell = (p, k) => { const [w, c] = word(p, k), on = (p.keys || []).includes(k.key);
      if (!k.editable || !p.active || !p.user_id) return '<td class="' + c + '">' + w + '</td>';
      return '<td class="' + c + '"><button type="button" class="r62-cell" data-r62u="' + esc(p.user_id) + '" data-r62k="' + esc(k.key) + '" aria-pressed="' + on + '" aria-label="' + esc((NAME[k.key] || k.key) + ' for ' + (p.name || '') + ': ' + w + '. Press to turn ' + (on ? 'off' : 'on')) + '">' + w + '</button></td>'; };
    box.innerHTML = '<h2>Who can see what</h2>' +
      '<p class="p-muted">This is what the database allows each person right now. Press a course or Voice Studio cell to turn it on or off; you confirm before it saves. Deal tools and the manager areas change on the person’s page, because they come with a sign-in code, an end date or the role. You (the owner) can open everything. Pages only you can open, like Cash, payroll and Logs, are not in this grid.</p>' +
      '<div id="r62Ask" class="r62-confirm" role="alertdialog" aria-live="polite" hidden></div>' +
      '<div class="r62-scroll"><table class="r62-table"><thead><tr><th scope="col">Person</th><th scope="col">Role</th>' +
      keys.map(k => '<th scope="col">' + esc(NAME[k.key] || k.key) + (k.needs_code ? '<br><small>needs a sign-in code</small>' : '') + '</th>').join('') + '</tr></thead><tbody>' +
      people.map(p => '<tr' + (p.active ? '' : ' class="r62-off"') + '><th scope="row">' + esc(p.name || '') + (p.active ? '' : '<br><small>Turned off</small>') + '</th><td>' + esc(ROLE[p.role] || p.role || '') + '</td>' + (p.active ? keys.map(k => cell(p, k)).join('') : keys.map(() => '<td class="r62-no">No</td>').join('')) + '</tr>').join('') +
      '</tbody></table></div>';
    if (!box._r62wired) { box._r62wired = true; box.addEventListener('click', e => onGrid(box, e)); }
  }

  async function onGrid(box, e){
    const ask = box.querySelector('#r62Ask');
    const c = e.target.closest('[data-r62u]');
    if (c) {
      const p = (box._r62.people || []).find(x => x.user_id === c.dataset.r62u), k = c.dataset.r62k, on = c.getAttribute('aria-pressed') === 'true';
      if (!p) return;
      const PPx = window.PortalPeople;
      if (PPx && PPx.dirty && PPx.dirty(p.user_id)) { ask.hidden = false; ask.innerHTML = '<p>' + esc(firstName(p.name)) + ' has unsaved changes on the person page above. Save or undo those first.</p><button type="button" class="p-btn is-ghost" data-r62no>Close</button>'; return; }
      const name = NAME[k] || k;
      ask.dataset.u = p.user_id; ask.dataset.k = k; ask.dataset.on = on ? '' : '1';
      ask.hidden = false;
      ask.innerHTML = '<p><b>' + esc((on ? 'Turn off {} for {}?' : 'Turn on {} for {}?').replace('{}', name).replace('{}', p.name || '')) + '</b><br><small>' +
        (on ? 'They lose it the next time a page loads.' : 'They get it the next time a page loads.') + (k !== 'voice' ? ' The Learning Hub follows the courses: it stays on while any course is on.' : '') + ' The change is logged with the others on the person page.</small></p>' +
        '<button type="button" class="p-btn" data-r62yes>' + (on ? 'Turn it off' : 'Turn it on') + '</button> <button type="button" class="p-btn is-ghost" data-r62no>Cancel</button>';
      const y = ask.querySelector('[data-r62yes]'); if (y) y.focus();
      return;
    }
    if (e.target.closest('[data-r62no]')) { ask.hidden = true; ask.innerHTML = ''; return; }
    const yes = e.target.closest('[data-r62yes]'); if (!yes) return;
    const uid = ask.dataset.u, k = ask.dataset.k, turnOn = ask.dataset.on === '1';
    yes.disabled = true; yes.setAttribute('aria-busy', 'true');
    const fail = m => { yes.disabled = false; yes.removeAttribute('aria-busy'); const s = ask.querySelector('small'); if (s) s.textContent = m; };
    // Read the row fresh, so the change lands on what is saved now, not on what the grid showed
    const got = await safe(db().from('members').select('*').eq('user_id', uid).single());
    if (got.error || !got.data) return fail('Couldn’t read their access. ' + (errText ? errText(got.error) : ''));
    const m = got.data, PA = window.PeopleAccess;
    if (!PA || !PA.planOf) return fail('The person page isn’t loaded. Refresh and try again.');
    const have = keysOf(m.role, m.access, m.not_given);
    const d = { role:m.role === 'manager' ? 'manager' : 'agent', ticks:new Set(TICKS.filter(x => have.has(x))) };
    if (turnOn) d.ticks.add(k); else d.ticks.delete(k);
    const plan = PA.planOf(m, d);
    const up = await safe(db().from('members').update({ role:plan.role, access:plan.access, not_given:plan.not_given }).eq('user_id', uid));
    if (up.error) return fail('Couldn’t save that. ' + (errText ? errText(up.error) : 'Try again.'));
    ask.hidden = true; ask.innerHTML = '';
    try { T().toast((turnOn ? 'Turned on ' : 'Turned off ') + (NAME[k] || k) + ' for ' + firstName(m.name) + '.'); } catch (x) {}
    const again = await safe(db().rpc('portal_permissions_matrix'));
    drawMatrix(box, again);
    const PPx = window.PortalPeople; if (PPx && PPx.reload) { box.dataset.at = String(Date.now()); try { await PPx.reload(); } catch (x) {} }
    const b = box.querySelector('[data-r62u="' + CSS.escape(uid) + '"][data-r62k="' + CSS.escape(k) + '"]'); if (b) b.focus();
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
