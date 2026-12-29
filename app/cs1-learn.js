// Round CS1 (Dec 16 2026): the learner side of course selling and Wexley Talent. Menu: Learning.
//   #talentme     My Wexley profile: a graduate (current certificate) can make a public profile, pick what it shows
//                 (certificates, best practice score, up to 3 practice calls) and switch the listing on. Nobody is listed
//                 until they switch it on themselves.
//   #gradjobs     Graduate job board: jobs Amr posts for graduates; "I'm interested" sends him a note, nothing more.
//   #courserefer  Refer a friend to a course: the learner's own link and the credits it earned.
//   #myreviews    My course reviews: one review per course they can open, shown on the sales page only after Amr approves it.
//   #myseats      My team seats: a team plan buyer names their reps here; Amr opens the courses for them.
// Database: cs1_course_selling, wt1_wexley_talent (course_*_mine, talent_profile_*, talent_jobs_board ...).
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, card, empty, failed, pill, table, tr, plural, f, opt } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const toast = t => { if (T().toast) T().toast(t); };
  const ask = o => window.PortalUI ? window.PortalUI.confirm(o) : Promise.resolve(window.confirm(o.msg));
  const errMsg = e => String((e && e.message) || e || '').replace(/^.*?: /, '') || 'Something went wrong.';
  const day = s => { if (!s) return ''; try { return new Date(String(s).slice(0, 10) + 'T12:00:00Z').toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric', timeZone:'UTC' }); } catch(e) { return s; } };
  const NAMES = { course:'The Acquisitions Playbook', acq:'The Acquisitions Playbook', cold:'The Cold Calling Playbook', lead:'The Lead Management Playbook', own:'Wholesaling Your Own Deals', mkt:'Marketing', psy:'Psychology and Therapy', dsp:'The Dispositions Playbook', hts:'High-Ticket Sales' };
  (window.ALL_EXTRA_COURSES || []).forEach(c => { if (!NAMES[c.key]) NAMES[c.key] = c.title; });
  const cname = k => NAMES[k] || k;
  async function call(name, args, okText){
    const r = await safe(db().rpc(name, args));
    if (r.error) { toast(errMsg(r.error)); return null; }
    if (okText) toast(okText);
    return r.data == null ? true : r.data;
  }
  const SITE = 'https://amrabdelgawad.site';

  // ====================================================================== My Wexley profile
  const OPEN = { full_time:'Full-time work', part_time:'Part-time work', contract:'Contract work', not_looking:'Not looking right now' };
  V.talentme = { title:'My Wexley profile', sec:'hub', async open(el, ok){
    const b = PX.page(el, 'Learning', 'My Wexley profile', 'Wexley Talent introduces certified graduates to companies hiring reps. Your profile stays private until you switch the listing on, and it shows only what you pick.');
    const r = await safe(db().rpc('talent_profile_mine')); if (!ok()) return;
    if (r.error) { b.innerHTML = failed(r.error); return; }
    draw(b, r.data || {});
  }};
  function draw(b, d){
    const p = d.profile || {}, grad = !!d.graduate, picked = new Set(p.sample_ids || []);
    const certs = (d.certs || []).map(c => esc(cname(c.course)) + (c.valid_until ? ' <small class="p-hint">until ' + esc(day(c.valid_until)) + '</small>' : '')).join('<br>');
    const chk = (k, label, on, dis) => '<label class="p20-chk"><input type="checkbox" name="' + k + '"' + (on ? ' checked' : '') + (dis ? ' disabled' : '') + '> ' + esc(label) + '</label>';
    const sessions = d.sessions || [];
    b.innerHTML =
      (grad ? '' : card('Opens with a certificate', '', '<p>You can fill this in now. You can switch the listing on once you hold a current certificate from one of the courses.</p>')) +
      (p.listed && p.slug ? card('You’re listed', pill('Public', 'ok'), '<p>Companies see your profile at <a href="/talent/p/?u=' + encodeURIComponent(p.slug) + '" target="_blank" rel="noopener">' + esc(SITE + '/talent/p/?u=' + p.slug) + '</a>.</p>') : '') +
      card('Your profile', grad ? certs || '' : '', '<form class="px-form" id="tmForm">' +
        f('Name to show', '<input name="display_name" required maxlength="60" value="' + esc(p.display_name || d.name || '') + '">') +
        f('One line about you', '<input name="headline" maxlength="120" value="' + esc(p.headline || '') + '" placeholder="Cold caller, 2 years on Texas seller lists">') +
        f('Where you work from', '<input name="location" maxlength="80" value="' + esc(p.location || '') + '" placeholder="Cairo, Egypt (remote)">') +
        f('Hours you can work', '<input name="hours" maxlength="120" value="' + esc(p.hours || '') + '" placeholder="9 AM to 5 PM US Central">') +
        f('Languages (comma between)', '<input name="languages" maxlength="200" value="' + esc((p.languages || []).join(', ')) + '" placeholder="English, Arabic">') +
        f('Niches (comma between)', '<input name="niches" maxlength="300" value="' + esc((p.niches || []).join(', ')) + '" placeholder="Land, probate">') +
        f('States you have called (two letters)', '<input name="states" maxlength="80" value="' + esc((p.states || []).join(', ')) + '" placeholder="TX, OH">') +
        f('Shift', '<select name="shift">' + [['', 'Not set'], ['morning', 'US morning'], ['afternoon', 'US afternoon'], ['evening', 'US evening'], ['flexible', 'Flexible']].map(([k, l]) => opt(k, l, (p.shift || '') === k)).join('') + '</select>') +
        f('Voice sample link (https)', '<input name="voice_url" type="url" maxlength="300" value="' + esc(p.voice_url || '') + '">') +
        f('Open to', '<select name="open_to">' + Object.entries(OPEN).map(([k, l]) => opt(k, l, (p.open_to || 'full_time') === k)).join('') + '</select>') +
        f('About you', '<textarea name="about" rows="4" maxlength="1200">' + esc(p.about || '') + '</textarea>', 'px-wide') +
        '<div class="px-wide">' + chk('show_certs', 'Show my certificates', p.show_certs !== false) + ' ' + chk('show_scores', 'Show my best practice score', !!p.show_scores) + '</div>' +
        '<div class="px-wide"><p class="sc-f">Practice calls to show (up to 3)</p>' + (sessions.length ? table(['', 'Practice call', 'Score', 'Date'], sessions.map(s => tr([
          '<input type="checkbox" name="sample" value="' + esc(s.id) + '"' + (picked.has(s.id) ? ' checked' : '') + ' aria-label="Show this call">', esc(s.title || 'Practice call'), s.total != null ? esc(s.total) + '/50' : '–', esc(day(s.at))
        ]))) : '<p class="p-hint">No scored practice calls yet. Calls you do in Practice show up here and you can pick your best ones.</p>') + '</div>' +
        '<div class="px-wide">' + chk('listed', 'List me in the Wexley Talent directory', !!p.listed && grad, !grad) + '<p class="p-hint">Companies see your name, the line about you and what you ticked above. Your email and phone are never shown; Amr introduces you only after you agree.</p></div>' +
        '<div class="wk-row px-wide"><button class="p-btn" type="submit">Save</button></div></form>') +
      ((d.interest || []).length ? card('Jobs you showed interest in', '', table(['Job', 'Stage', 'Sent'], d.interest.map(i => tr([esc(i.job), esc(i.status), esc(day(i.at))])))) : '');
    const fm = b.querySelector('#tmForm');
    fm.onchange = e => { if (e.target.name === 'sample' && fm.querySelectorAll('[name=sample]:checked').length > 3) { e.target.checked = false; toast('Pick up to 3 calls.'); } };
    fm.onsubmit = async e => {
      e.preventDefault();
      const v = n => fm.elements[n] ? fm.elements[n].value : '';
      const on = n => !!(fm.elements[n] && fm.elements[n].checked);
      const p2 = { display_name:v('display_name'), headline:v('headline'), location:v('location'), hours:v('hours'), open_to:v('open_to'), about:v('about'),
        languages:v('languages').split(','), niches:v('niches').split(','), states:v('states').split(','), shift:v('shift'), voice_url:v('voice_url').trim(),
        show_certs:on('show_certs'), show_scores:on('show_scores'), listed:on('listed'), sample_ids:[...fm.querySelectorAll('[name=sample]:checked')].map(i => i.value) };
      const r = await call('talent_profile_save', { p:p2 }, p2.listed ? 'Saved. You’re listed.' : 'Saved. Your profile is private.');
      if (r) { const again = await safe(db().rpc('talent_profile_mine')); if (!again.error) draw(b, again.data || {}); }
    };
  }

  // ====================================================================== Graduate job board
  const ROLE = { cold:'Cold caller', lead:'Lead manager', acq:'Acquisitions rep', dispo:'Dispo rep', other:'Other' };
  const IST = { new:'Sent to Amr', shared:'Shared with the company', interview:'Interviewing', hired:'Hired', passed:'Not this time', withdrawn:'Withdrawn' };
  V.gradjobs = { title:'Graduate jobs', sec:'hub', async open(el, ok){
    const b = PX.page(el, 'Learning', 'Graduate jobs', 'Jobs from companies that asked Wexley Talent for certified reps. Showing interest sends Amr a note; he talks to you before sharing anything with the company.');
    const load = async () => { const r = await safe(db().rpc('talent_jobs_board')); if (!ok()) return; if (r.error) { b.innerHTML = failed(r.error); return; } jobs(b, r.data || {}, load); };
    await load();
  }};
  function jobs(b, d, reload){
    if (!d.graduate) { b.innerHTML = card('Opens with a certificate', '', empty('The job board opens once you hold a current certificate from one of the courses.')); return; }
    const list = d.jobs || [];
    b.innerHTML = list.length ? list.map(j => card(j.title, j.mine ? pill(IST[j.mine.status] || j.mine.status, j.mine.status === 'hired' ? 'ok' : 'warn') : '',
      '<p class="p-hint">' + [j.company, ROLE[j.role_kind], j.pay, j.hours, j.location].filter(Boolean).map(esc).join(' · ') + '</p>' +
      (j.about ? '<p class="cs1-pre">' + esc(j.about) + '</p>' : '') + (j.apply_note ? '<p><b>' + esc(j.apply_note) + '</b></p>' : '') +
      (j.mine && j.mine.status !== 'withdrawn' ? '<div class="wk-row"><button type="button" class="p-btn is-ghost" data-wd="' + j.id + '">Withdraw</button></div>'
        : '<div class="px-form"><label class="sc-f px-wide">A short note for Amr (optional)<textarea rows="2" maxlength="600" data-note="' + j.id + '"></textarea></label><div class="wk-row px-wide"><button type="button" class="p-btn" data-int="' + j.id + '">I’m interested</button></div></div>'))).join('')
      : card('No open jobs right now', '', empty('New jobs show up here. Keep your Wexley profile up to date in the meantime.'));
    b.onclick = async e => {
      const i = e.target.closest('[data-int]'), w = e.target.closest('[data-wd]');
      if (i) { const n = b.querySelector('[data-note="' + i.dataset.int + '"]'); if (await call('talent_job_interest_save', { p_job:+i.dataset.int, p_note:n ? n.value : null, p_withdraw:false }, 'Sent. Amr will get back to you.')) reload(); }
      if (w && await ask({ title:'Withdraw your interest?', msg:'Amr sees that you withdrew.', ok:'Withdraw' })) { if (await call('talent_job_interest_save', { p_job:+w.dataset.wd, p_note:null, p_withdraw:true }, 'Withdrawn.')) reload(); }
    };
  }

  // ====================================================================== Refer a friend
  V.courserefer = { title:'Refer a friend to a course', sec:'hub', async open(el, ok){
    const b = PX.page(el, 'Learning', 'Refer a friend', 'Share your link. When someone buys a course through it, it counts as your referral.');
    const r = await safe(db().rpc('course_ref_mine')); if (!ok()) return;
    // Dec 29 2026: the owner account isn't a learner, so the database refuses it; say so instead of "Couldn't load this"
    if (r.error && /Sign in first/.test(r.error.message || '')) { b.innerHTML = '<p class="p-hint">This page is for learners: each learner gets their own referral link here. Your owner account has none.</p>'; return; }
    if (r.error) { b.innerHTML = failed(r.error); return; }
    const d = r.data || {}, link = SITE + '/courses/?ref=' + encodeURIComponent(d.code || '');
    const cr = d.credits || [], ST = { pending:['Not paid yet', 'warn'], paid:['Paid', 'ok'], void:['Not counted', 'plain'] };
    b.innerHTML = card('Your link', d.credit_usd ? '$' + esc(d.credit_usd) + ' per course sold' : '',
      '<p><code class="cs1-link">' + esc(link) + '</code></p><div class="wk-row"><button type="button" class="p-btn" id="rfCopy">Copy link</button></div>' +
      (d.terms ? '<p class="cs1-pre">' + esc(d.terms) + '</p>' : '<p class="p-hint">Amr hasn’t set a referral reward yet. Sales through your link still count, and he can see them.</p>')) +
      card('Your referrals', plural(cr.length, 'sale'), cr.length ? table(['Date', 'Course', 'Credit', 'Status'], cr.map(c => tr([esc(day(c.at)), esc(cname(c.course)), c.amount != null ? '$' + esc(c.amount) : '–', pill(...(ST[c.status] || [c.status, 'plain']))]))) : empty('No sales through your link yet.'));
    b.querySelector('#rfCopy').onclick = async () => { try { await navigator.clipboard.writeText(link); toast('Link copied.'); } catch(e) { toast('Couldn’t copy. Select the link instead.'); } };
  }};

  // ====================================================================== My reviews
  V.myreviews = { title:'My course reviews', sec:'hub', async open(el, ok){
    const b = PX.page(el, 'Learning', 'My course reviews', 'Tell other people what a course was like. Amr reads each review before it shows on the course page.');
    const load = async () => { const r = await safe(db().rpc('course_review_mine')); if (!ok()) return; if (r.error) { b.innerHTML = failed(r.error); return; } reviews(b, r.data || {}, load); };
    await load();
  }};
  function reviews(b, d, reload){
    const cs = d.courses || [];
    const S = { pending:['Waiting for Amr', 'warn'], approved:['On the course page', 'ok'], hidden:['Not shown', 'plain'] };
    b.innerHTML = cs.length ? cs.map(c => { const r = c.review || {};
      return card(c.name || cname(c.key), r.status ? pill(...(S[r.status] || [r.status, 'plain'])) : '',
        '<form class="px-form" data-course="' + esc(c.key) + '">' +
        f('Stars', '<select name="stars">' + [5, 4, 3, 2, 1].map(n => opt(n, '★'.repeat(n) + ' ' + n, (r.stars || 5) === n)).join('') + '</select>') +
        f('Name to show', '<input name="display_name" required minlength="2" maxlength="60" value="' + esc(r.display_name || d.name || '') + '" placeholder="Like Sara M.">') +
        f('Title (optional)', '<input name="title" maxlength="100" value="' + esc(r.title || '') + '">', 'px-wide') +
        f('Your review (at least 20 characters)', '<textarea name="body" rows="4" minlength="20" maxlength="1200" required>' + esc(r.body || '') + '</textarea>', 'px-wide') +
        '<label class="p20-chk px-wide"><input type="checkbox" name="public_ok"' + (r.public_ok !== false ? ' checked' : '') + '> It’s OK to show this on the course page</label>' +
        '<div class="wk-row px-wide"><button class="p-btn" type="submit">' + (r.id ? 'Update' : 'Send review') + '</button>' + (r.id ? '<button type="button" class="p-btn is-ghost" data-del="' + esc(c.key) + '">Delete</button>' : '') + '</div>' +
        (r.id ? '<p class="p-hint px-wide">Changing a review sends it back to Amr to read again.</p>' : '') + '</form>'); }).join('')
      : card('No courses yet', '', empty('Once a course is open for you, you can review it here.'));
    b.querySelectorAll('form[data-course]').forEach(fm => fm.onsubmit = async e => {
      e.preventDefault(); const el = fm.elements;
      if (await call('course_review_save', { p_course:fm.dataset.course, p_stars:+el.stars.value, p_title:el.title.value, p_body:el.body.value, p_display_name:el.display_name.value, p_public_ok:el.public_ok.checked }, 'Thanks. Amr will read it.')) reload();
    });
    b.onclick = async e => { const x = e.target.closest('[data-del]'); if (!x) return;
      if (await ask({ title:'Delete your review?', msg:'It comes off the course page too.', ok:'Delete' }) && await call('course_review_delete', { p_course:x.dataset.del }, 'Deleted.')) reload(); };
  }

  // ====================================================================== My team seats
  V.myseats = { title:'My team seats', sec:'everyone', async open(el, ok){
    const b = PX.page(el, 'Learning', 'My team seats', 'If you bought a team plan, name the reps who should get the courses. Amr opens the courses for them or sends them an invite.');
    const load = async () => { const r = await safe(db().rpc('course_seats_mine')); if (!ok()) return; if (r.error) { b.innerHTML = failed(r.error); return; } seats(b, r.data || [], load); };
    await load();
  }};
  function seats(b, list, reload){
    const ST = { requested:['Waiting for Amr', 'warn'], invited:['Courses open', 'ok'] };
    b.innerHTML = list.length ? list.map(p => { const used = (p.list || []).length, left = Math.max(0, (p.seats || 1) - 1 - used);
      return card((p.keys || [p.course]).map(cname).join(' + '), plural(p.seats || 1, 'seat') + ' · you use one',
        ((p.list || []).length ? table(['Rep', 'Status', ''], p.list.map(s => tr(['<b>' + esc(s.name) + '</b><br>' + esc(s.email), pill(...(ST[s.status] || [s.status, 'plain'])),
          s.status === 'requested' ? '<button type="button" class="p-btn is-ghost" data-rm="' + s.id + '">Remove</button>' : '']))) : '') +
        (left ? '<form class="px-form" data-p="' + p.id + '">' + f('Rep’s name', '<input name="name" required maxlength="80">') + f('Their email', '<input name="email" type="email" required maxlength="160">') +
          '<div class="wk-row px-wide"><button class="p-btn" type="submit">Add rep</button><span class="p-hint">' + plural(left, 'seat') + ' left</span></div></form>' : '<p class="p-hint">All seats are named.</p>')); }).join('')
      : card('No team plans', '', empty('Team plans let you buy a course for several reps. Once you buy one, you name your reps here.'));
    b.querySelectorAll('form[data-p]').forEach(fm => fm.onsubmit = async e => { e.preventDefault();
      if (await call('course_seat_add', { p_purchase:+fm.dataset.p, p_name:fm.elements.name.value, p_email:fm.elements.email.value }, 'Added. Amr will open the courses for them.')) reload(); });
    b.onclick = async e => { const x = e.target.closest('[data-rm]'); if (x && await call('course_seat_remove', { p_id:+x.dataset.rm }, 'Removed.')) reload(); };
  }
})();
