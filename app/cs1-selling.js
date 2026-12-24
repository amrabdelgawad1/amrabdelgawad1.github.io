// Round CS1 (Dec 16 2026): selling the courses and Wexley Talent, Amr's side. Items 52 to 72 of the website list.
//   #coursepages   Course pages: what each public page at /courses/c/?id=KEY says, its status (open, waitlist, hidden),
//                  Egyptian pound price, next course after a certificate. Add a course (the new team courses from
//                  course-list.js are offered with one press). "Update outlines now" runs the nightly sync.
//   #courselists   Sign-ups from the site: waitlists, course updates, free mini course, Egyptian pound requests.
//                  Stored only: nothing here emails anyone.
//   #coursereviews Reviews learners wrote inside the portal; only approved ones with the learner's OK show on sales pages.
//   #courserefs    Referral credits: the amount per paid sale (set here) and each credit to pay out yourself.
//   #seats         Team plans: reps the buyer named. Open the courses for someone with an account, or invite them first.
//   #talent        Wexley Talent: hire requests with suggested graduates, introductions, the graduate job board, placements.
// Prices, bundles, payment plans, team plans and discount codes live in Polar; the checkout reads them from there.
// Database: cs1_course_selling, wt1_wexley_talent (course_* and talent_* functions). Every function checks is_tracker_admin.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, card, empty, failed, pill, table, tr, plural, f, opt } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const toast = t => { if (T().toast) T().toast(t); };
  const ask = o => window.PortalUI ? window.PortalUI.confirm(o) : Promise.resolve(window.confirm(o.msg));
  const errMsg = e => String((e && e.message) || e || '').replace(/^.*?: /, '') || 'Something went wrong.';
  const day = s => { if (!s) return '–'; try { return new Date(String(s).slice(0, 10) + 'T12:00:00Z').toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric', timeZone:'UTC' }); } catch(e) { return s; } };
  const when = at => window.PortalUI ? window.PortalUI.when(at, { zone:false }) : new Date(at).toLocaleString('en-US', { month:'short', day:'numeric', hour:'numeric', minute:'2-digit', hour12:true });
  const btn = (label, act, id, ghost, extra) => '<button type="button" class="p-btn' + (ghost ? ' is-ghost' : '') + '" data-act="' + act + '" data-id="' + esc(id) + '"' + (extra || '') + '>' + esc(label) + '</button>';
  const seg = (list, cur, counts) => '<div class="p-seg r35-seg" role="group" aria-label="Show">' + list.map(([k, l]) =>
    '<button type="button" class="p-seg-b" data-seg="' + k + '" aria-pressed="' + (cur === k) + '">' + esc(l) + (counts ? ' <b>' + (counts[k] || 0) + '</b>' : '') + '</button>').join('') + '</div>';
  async function call(name, args, okText){
    const r = await safe(db().rpc(name, args));
    if (r.error) { toast(errMsg(r.error)); return null; }
    if (okText) toast(okText);
    return r.data === undefined ? true : (r.data === null ? true : r.data);
  }
  let names = {};   // course key -> name, from the catalog
  const cname = k => names[k] || ({ acq:'Acquisitions', course:'Acquisitions' })[k] || k;
  async function loadNames(){
    if (Object.keys(names).length) return;
    const r = await safe(db().rpc('course_catalog_admin'));
    (r.data || []).forEach(c => names[c.key] = c.name);
    (window.ALL_EXTRA_COURSES || []).forEach(c => { if (!names[c.key]) names[c.key] = c.title; });
  }

  // ====================================================================== Course pages
  const CP = { list:[], key:null };
  V.coursepages = { title:'Course pages', sec:'owner', async open(el, ok){
    const b = PX.page(el, 'Selling', 'Course pages', 'What each public course page says. Prices and discounts are set in Polar; the page shows whatever Polar has for that course.');
    CP.body = b; await cpLoad(); if (!ok()) return; cpDraw(); b.onclick = cpClick;
  }};
  async function cpLoad(){ const r = await safe(db().rpc('course_catalog_admin')); CP.err = r.error; CP.list = r.data || []; CP.list.forEach(c => names[c.key] = c.name); }
  const STAT = { open:['Open', 'ok'], waitlist:['Waitlist', 'warn'], hidden:['Hidden', 'plain'] };
  function cpDraw(){
    const b = CP.body;
    if (CP.err) { b.innerHTML = failed(CP.err); return; }
    const have = new Set(CP.list.map(c => c.key));
    const missing = (window.ALL_EXTRA_COURSES || []).filter(c => !have.has(c.key));
    const rows = CP.list.map(c => tr([
      '<b>' + esc(c.name) + '</b><br><small class="p-hint">' + esc(c.key) + '</small>',
      pill(...(STAT[c.status] || [c.status, 'plain'])),
      esc((c.modules_ready || c.modules_total || 0) + ' / ' + (c.modules_total || '–')) + ' · ' + esc(c.lessons || 0) + ' lessons',
      c.egp_price ? esc(c.egp_price.toLocaleString('en-US')) + ' EGP' : '<span class="p-hint">not set</span>',
      c.synced_at ? esc(day(c.synced_at)) + (c.sync_note ? '<br><small class="p-hint">' + esc(c.sync_note) + '</small>' : '') : '<span class="p-hint">never</span>',
      btn('Edit', 'edit', c.key) + ' <a class="p-btn is-ghost" target="_blank" rel="noopener" href="/courses/c/?id=' + encodeURIComponent(c.key) + '">View page</a>'
    ]));
    b.innerHTML =
      (CP.key ? cpForm(CP.list.find(c => c.key === CP.key) || { key:CP.key, status:'waitlist' }) : '') +
      card('Courses on the site', plural(CP.list.length, 'course'), table(['Course', 'Status', 'Modules', 'Egyptian pounds', 'Outline updated', ''], rows) +
        '<div class="wk-row">' + btn('Update outlines now', 'sync', '', true) + '<a class="p-btn is-ghost" href="/courses/" target="_blank" rel="noopener">See all courses page</a></div>' +
        '<p class="p-hint">Outlines, lesson counts and the free first-module preview update every night at 3:40 AM Cairo from the course files. Open means people can buy it once Polar has a product for it; until then the page offers the waitlist.</p>') +
      (missing.length ? card('New courses not on the site yet', plural(missing.length, 'course'), table(['Course', ''], missing.map(c => tr([esc(c.title) + (c.live ? ' ' + pill('Live in the portal', 'ok') : ''),
        btn('Add as waitlist', 'add', c.key)]))) + '<p class="p-hint">Adding a course makes its page with a waitlist. Switch it to Open once its lessons are ready and you have a Polar product with metadata course=' + '<code>key</code>.</p>') : '');
    const fm = b.querySelector('#cpForm'); if (fm) fm.onsubmit = ev => { ev.preventDefault(); cpSave(fm); };
  }
  const opts = (cur) => ['<option value="">None</option>'].concat(CP.list.map(c => opt(c.key, c.name, c.key === cur))).join('');
  const lines = a => esc((a || []).join('\n'));
  function cpForm(c){
    const tx = (k, label, wide, max) => f(label, '<textarea data-k="' + k + '" rows="' + (wide ? 3 : 2) + '" maxlength="' + (max || 1500) + '">' + esc(c[k] || '') + '</textarea>', 'px-wide');
    const inp = (k, label, type) => f(label, '<input data-k="' + k + '" type="' + (type || 'text') + '" value="' + esc(c[k] == null ? '' : c[k]) + '">');
    const chk = (k, label) => '<label class="p20-chk"><input type="checkbox" data-k="' + k + '"' + (c[k] ? ' checked' : '') + '> ' + esc(label) + '</label>';
    return card('Edit: ' + (c.name || c.key), esc(c.key), '<form class="px-form" id="cpForm" data-key="' + esc(c.key) + '">' +
      inp('name', 'Name') + inp('name_ar', 'Name in Arabic') +
      f('Status', '<select data-k="status">' + opt('open', 'Open (sell it)', c.status === 'open') + opt('waitlist', 'Waitlist', c.status === 'waitlist') + opt('hidden', 'Hidden', c.status === 'hidden') + '</select>') +
      f('Next course after its certificate', '<select data-k="next_key">' + opts(c.next_key) + '</select>') +
      inp('egp_price', 'Price in Egyptian pounds', 'number') + inp('launch_on', 'Launch date (waitlist countdown)', 'date') + inp('live_on', 'Next live group starts', 'date') + inp('modules_total', 'Modules planned', 'number') + inp('hours', 'Hours (about)', 'number') + inp('sort', 'Order on the page', 'number') +
      inp('level', 'Level') + inp('level_ar', 'Level in Arabic') +
      tx('tagline', 'One line under the name', false, 200) + tx('tagline_ar', 'Same line in Arabic', false, 200) +
      tx('about', 'What it covers', true) + tx('about_ar', 'What it covers, in Arabic', true) +
      tx('audience', 'Who it is for') + tx('audience_ar', 'Who it is for, in Arabic') +
      f('What they will be able to do (one per line, up to 8)', '<textarea data-k="outcomes" data-list="1" rows="4">' + lines(c.outcomes) + '</textarea>', 'px-wide') +
      f('Same, in Arabic', '<textarea data-k="outcomes_ar" data-list="1" rows="4">' + lines(c.outcomes_ar) + '</textarea>', 'px-wide') +
      tx('price_note', 'Price note (optional)', false, 300) + tx('price_note_ar', 'Price note in Arabic', false, 300) +
      tx('disclaimer', 'Small print at the bottom (optional)') + tx('disclaimer_ar', 'Small print in Arabic') +
      inp('app_path', 'Course address in the portal (like /app/cold/)') +
      '<div class="wk-row px-wide">' + chk('has_cert', 'Gives a certificate') + chk('has_drills', 'Has practice drills') + chk('has_ar', 'Lessons in Arabic too') + '</div>' +
      '<div class="wk-row px-wide"><button type="submit" class="p-btn">Save</button>' + btn('Close', 'close', '', true) + '</div></form>');
  }
  async function cpSave(form){
    const p = { key:form.dataset.key };
    form.querySelectorAll('[data-k]').forEach(i => {
      const k = i.dataset.k;
      p[k] = i.type === 'checkbox' ? i.checked : i.dataset.list ? i.value.split('\n').map(s => s.trim()).filter(Boolean) : i.value;
    });
    const d = await call('course_dates_save', { p_key:p.key, p_launch:p.launch_on || null, p_live:p.live_on || null });
    if (!d) return;
    const r = await call('course_catalog_save', { p }, 'Saved. The public page shows it now.');
    if (r) { CP.key = null; await cpLoad(); cpDraw(); }
  }
  async function cpClick(e){
    const a = e.target.closest('[data-act]'); if (!a) return;
    const id = a.dataset.id;
    if (a.dataset.act === 'edit') { CP.key = id; cpDraw(); const fm = document.getElementById('cpForm'); if (fm) fm.scrollIntoView({ block:'start' }); }
    if (a.dataset.act === 'close') { CP.key = null; cpDraw(); }
    if (a.dataset.act === 'add') {
      const x = (window.ALL_EXTRA_COURSES || []).find(c => c.key === id); if (!x) return;
      const r = await call('course_catalog_save', { p:{ key:x.key, name:x.title, tagline:x.sub || '', status:'waitlist', modules_total:x.modules || '', app_path:x.path || '', has_cert:true, has_drills:true } }, 'Added with a waitlist.');
      if (r) { await cpLoad(); cpDraw(); }
    }
    if (a.dataset.act === 'sync') {
      a.disabled = true; a.textContent = 'Updating…';
      const r = await safe(db().functions.invoke('course-catalog-sync', { body:{} }));
      if (r.error) toast('Couldn’t update the outlines: ' + errMsg(r.error)); else toast('Outlines and previews updated.');
      await cpLoad(); cpDraw();
    }
  }

  // ====================================================================== Sign-ups
  const KIND = { waitlist:'Waitlists', newsletter:'Course updates', free:'Free mini course', egp:'Egyptian pound requests' };
  const SL = { rows:[], kind:'egp', open:true };
  V.courselists = { title:'Course sign-ups', sec:'owner', async open(el, ok){
    const b = PX.page(el, 'Selling', 'Course sign-ups', 'Emails people left on the course pages. They are only stored: nothing here sends anyone an email.');
    SL.body = b; await loadNames(); await slLoad(); if (!ok()) return; slDraw(); b.onclick = slClick;
  }};
  async function slLoad(){ const r = await safe(db().rpc('course_lists_admin')); SL.err = r.error; SL.rows = (r.data || []).filter(x => x.source !== 'removed'); }
  function slDraw(){
    const b = SL.body; if (SL.err) { b.innerHTML = failed(SL.err); return; }
    const n = {}; Object.keys(KIND).forEach(k => n[k] = SL.rows.filter(x => x.kind === k && !x.handled_at).length);
    const list = SL.rows.filter(x => x.kind === SL.kind && (!SL.open || !x.handled_at));
    b.innerHTML = seg(Object.entries(KIND), SL.kind, n) +
      '<div class="wk-row cs1-gap"><label class="p20-chk"><input type="checkbox" id="slOpen"' + (SL.open ? ' checked' : '') + '> Hide the ones marked handled</label>' +
      (list.length ? btn('Copy these emails', 'copy', '', true) : '') + '</div>' +
      card(KIND[SL.kind], plural(list.length, 'person', 'people'), list.length ? table(['Who', 'Course', 'Note', 'Sent', ''], list.map(x => tr([
        '<b>' + esc(x.name || '–') + '</b><br><a href="mailto:' + esc(x.email) + '">' + esc(x.email) + '</a>' + (x.lang === 'ar' ? ' ' + pill('Arabic', 'plain') : ''),
        esc(x.course ? cname(x.course) : '–'), esc(x.note || ''), esc(when(x.created_at)),
        (x.handled_at ? btn('Reopen', 'reopen', x.id, true) : btn('Mark handled', 'handled', x.id)) + ' ' + btn('Remove', 'remove', x.id, true)
      ]))) : empty('Nobody here yet.')) +
      '<p class="p-hint">' + (SL.kind === 'egp' ? 'Each request rang your bell. Reply from your own email with how to pay in Egyptian pounds, then mark it handled. Open their course from Course sales or People once they pay.' :
        SL.kind === 'waitlist' ? 'When a course opens, you can write to its waitlist yourself. Copy the emails and send from your own email.' :
        SL.kind === 'free' ? 'People who opened the free mini course at /courses/free/.' : 'People who asked to hear about new courses on /courses/.') + '</p>';
  }
  async function slClick(e){
    const s = e.target.closest('[data-seg]'); if (s) { SL.kind = s.dataset.seg; slDraw(); return; }
    if (e.target.id === 'slOpen') { SL.open = e.target.checked; slDraw(); return; }
    const a = e.target.closest('[data-act]'); if (!a) return;
    if (a.dataset.act === 'copy') {
      const list = SL.rows.filter(x => x.kind === SL.kind && (!SL.open || !x.handled_at)).map(x => x.email);
      try { await navigator.clipboard.writeText(list.join(', ')); toast(plural(list.length, 'email') + ' copied.'); } catch(err) { toast('Couldn’t copy. Select them from the table instead.'); }
      return;
    }
    if (a.dataset.act === 'remove' && !(await ask({ title:'Remove this sign-up?', msg:'It leaves this list. The person isn’t told.', ok:'Remove' }))) return;
    if (await call('course_list_set', { p_id:+a.dataset.id, p_action:a.dataset.act })) { await slLoad(); slDraw(); }
  }

  // ====================================================================== Reviews
  const RV = { rows:[] };
  V.coursereviews = { title:'Course reviews', sec:'owner', async open(el, ok){
    const b = PX.page(el, 'Selling', 'Course reviews', 'Reviews learners wrote inside the portal. A review shows on the course page only when you approve it and the learner agreed to show it.');
    RV.body = b; await rvLoad(); if (!ok()) return; rvDraw(); b.onclick = rvClick;
  }};
  async function rvLoad(){ const r = await safe(db().rpc('course_reviews_admin')); RV.err = r.error; RV.rows = r.data || []; }
  function rvDraw(){
    const b = RV.body; if (RV.err) { b.innerHTML = failed(RV.err); return; }
    const S = { pending:['Waiting for you', 'warn'], approved:['Approved', 'ok'], hidden:['Hidden', 'plain'] };
    b.innerHTML = RV.rows.length ? RV.rows.map(r => card((r.course_name || r.course) + ': ' + '★'.repeat(r.stars) + '☆'.repeat(5 - r.stars), pill(...S[r.status]) + (r.public_ok ? '' : ' ' + pill('Learner said not public', 'plain')),
      (r.title ? '<p><b>' + esc(r.title) + '</b></p>' : '') + '<p class="cs1-pre">' + esc(r.body) + '</p>' +
      '<p class="p-hint">Shows as “' + esc(r.display_name) + '” · written by ' + esc(r.member || 'a learner') + ' · ' + esc(day(r.updated_at)) + '</p>' +
      '<div class="wk-row">' + (r.status !== 'approved' ? btn('Approve', 'approved', r.id) : '') + (r.status !== 'hidden' ? btn('Hide', 'hidden', r.id, true) : '') + (r.status !== 'pending' ? btn('Back to waiting', 'pending', r.id, true) : '') + '</div>')).join('')
      : card('No reviews yet', '', empty('Learners can write one from Learning › My reviews. Nothing shows on the course pages until there are real reviews you approved.'));
  }
  async function rvClick(e){ const a = e.target.closest('[data-act]'); if (!a) return; if (await call('course_review_set', { p_id:+a.dataset.id, p_status:a.dataset.act }, 'Saved.')) { await rvLoad(); rvDraw(); } }

  // ====================================================================== Referral credits
  const RF = {};
  V.courserefs = { title:'Referral credits', sec:'owner', async open(el, ok){
    const b = PX.page(el, 'Selling', 'Referral credits', 'Every learner has a link with their own code. When someone pays for a course through it, a credit shows here for you to pay out yourself.');
    RF.body = b; await loadNames(); await rfLoad(); if (!ok()) return; rfDraw(); b.onclick = rfClick;
  }};
  async function rfLoad(){ const r = await safe(db().rpc('course_ref_admin')); RF.err = r.error; RF.d = r.data || {}; }
  function rfDraw(){
    const b = RF.body; if (RF.err) { b.innerHTML = failed(RF.err); return; }
    const s = RF.d.settings || {}, cr = RF.d.credits || [];
    const due = cr.filter(c => c.status === 'pending' && c.purchase_status !== 'refunded');
    b.innerHTML = card('Your referral offer', plural(+RF.d.codes || 0, 'code') + ' handed out',
      '<form class="px-form" id="rfForm">' + f('Credit per paid sale (USD)', '<input id="rfAmt" type="number" min="0" step="1" value="' + esc(s.ref_credit_usd == null ? '' : s.ref_credit_usd) + '" placeholder="Not set">') +
      f('What learners read about it', '<textarea id="rfTerms" rows="3" maxlength="600" placeholder="For example: $20 for each friend who buys a course with your link, paid by the 10th of the next month.">' + esc(s.ref_terms || '') + '</textarea>', 'px-wide') +
      '<div class="wk-row px-wide"><button class="p-btn" type="submit">Save</button></div></form>' +
      '<p class="p-hint">Until you set an amount, learners see their link without a promised amount. A new credit uses the amount set at the time of the sale; you can change one before paying it.</p>') +
      card('Credits', plural(due.length, 'to pay'), cr.length ? table(['Referrer', 'Buyer', 'Course', 'Credit', 'Status', ''], cr.map(c => tr([
        esc(c.referrer_name || '–'), esc(c.buyer_email), esc(cname(c.course)) + (c.purchase_status === 'refunded' ? ' ' + pill('Refunded', 'no') : ''),
        c.amount_usd == null ? '<span class="p-hint">not set</span>' : '$' + esc(c.amount_usd), pill(c.status === 'paid' ? 'Paid' : c.status === 'void' ? 'Void' : 'To pay', c.status === 'paid' ? 'ok' : c.status === 'void' ? 'plain' : 'warn'),
        c.status === 'pending' ? btn('Mark paid', 'paid', c.id) + ' ' + btn('Void', 'void', c.id, true) : btn('Back to to-pay', 'pending', c.id, true)
      ]))) : empty('No referral sales yet.'));
    const fm = document.getElementById('rfForm');
    fm.onsubmit = async ev => { ev.preventDefault(); const v = document.getElementById('rfAmt').value;
      if (await call('course_sales_settings_save', { p_ref_credit_usd:v === '' ? null : +v, p_ref_terms:document.getElementById('rfTerms').value }, 'Saved.')) { await rfLoad(); rfDraw(); } };
  }
  async function rfClick(e){
    const a = e.target.closest('[data-act]'); if (!a) return;
    const c = (RF.d.credits || []).find(x => String(x.id) === a.dataset.id);
    let amt = null;
    if (a.dataset.act === 'paid' && c && c.amount_usd == null) {
      const v = window.PortalUI ? await window.PortalUI.prompt({ title:'How much did you pay?', msg:'In US dollars.', input:{ type:'number' } }) : window.prompt('How much did you pay, in US dollars?');
      if (v == null || v === false || v === '') return; amt = +v;
    }
    if (await call('course_ref_set', { p_id:+a.dataset.id, p_status:a.dataset.act, p_amount:amt }, 'Saved.')) { await rfLoad(); rfDraw(); }
  }

  // ====================================================================== Team seats
  const ST = { rows:[] };
  V.seats = { title:'Team seats', sec:'owner', async open(el, ok){
    const b = PX.page(el, 'Selling', 'Team seats', 'Reps that a team plan buyer named. Someone with an account gets the courses with one press. Anyone else needs an invite first from People and access.');
    ST.body = b; await loadNames(); await stLoad(); if (!ok()) return; stDraw(); b.onclick = stClick;
  }};
  async function stLoad(){ const r = await safe(db().rpc('course_seats_admin')); ST.err = r.error; ST.rows = r.data || []; }
  function stDraw(){
    const b = ST.body; if (ST.err) { b.innerHTML = failed(ST.err); return; }
    b.innerHTML = card('Seats', plural(ST.rows.filter(s => s.status === 'requested').length, 'waiting'), ST.rows.length ? table(['Rep', 'Bought by', 'Courses', 'Status', ''], ST.rows.map(s => tr([
      '<b>' + esc(s.name) + '</b><br>' + esc(s.email), esc(s.buyer_name || s.buyer_email || '–'), esc((s.keys || []).map(cname).join(' + ')),
      pill(s.status === 'invited' ? 'Courses open' : 'Waiting for you', s.status === 'invited' ? 'ok' : 'warn'),
      s.status === 'requested' ? (s.has_account ? btn('Open the courses', 'open', s.id) : '<a class="p-btn is-ghost" href="#people">Invite first</a> ' + btn('Mark invited', 'invited', s.id, true)) + ' ' + btn('Remove', 'removed', s.id, true)
        : btn('Remove', 'removed', s.id, true)
    ]))) : empty('No team seats yet. They appear when someone buys a team plan and names their reps.'));
  }
  async function stClick(e){
    const a = e.target.closest('[data-act]'); if (!a) return;
    if (a.dataset.act === 'removed' && !(await ask({ title:'Remove this seat?', msg:'The buyer can name someone else. Course access already opened stays until you change it in People and access.', ok:'Remove' }))) return;
    if (await call('course_seat_set', { p_id:+a.dataset.id, p_status:a.dataset.act }, 'Saved.')) { await stLoad(); stDraw(); }
  }

  // ====================================================================== Wexley Talent
  const TL = { tab:'requests', d:{} };
  const ROLE = { cold:'Cold caller', lead:'Lead manager', acq:'Acquisitions rep', dispo:'Dispo rep', other:'Other' };
  const RQS = { new:'New', matching:'Matching', filled:'Filled', closed:'Closed' };
  const MS = { suggested:'Suggested', introduced:'Introduced', interview:'Interviewing', hired:'Hired', passed:'Passed' };
  const IS = { new:'New', shared:'Shared with the company', interview:'Interviewing', hired:'Hired', passed:'Passed', withdrawn:'Withdrawn' };
  const sel = (map, cur, attrs) => '<select ' + attrs + '>' + Object.entries(map).map(([k, l]) => opt(k, l, k === cur)).join('') + '</select>';
  V.talent = { title:'Wexley Talent', sec:'owner', async open(el, ok){
    const b = PX.page(el, 'Selling', 'Wexley Talent', 'Companies that want certified reps, the graduates who can fill them, the graduate job board and who got placed. Contact details are shared only after both sides agree; you make each introduction yourself.');
    TL.body = b; await loadNames(); await tlLoad(); if (!ok()) return; tlDraw(); b.onclick = tlClick; b.onchange = tlChange;
  }};
  async function tlLoad(){ const r = await safe(db().rpc('talent_admin')); TL.err = r.error; TL.d = r.data || {}; }
  const gradCerts = cs => (cs || []).map(c => cname(c.course)).filter((v, i, a) => a.indexOf(v) === i).join(', ') || '–';
  function tlDraw(){
    const b = TL.body; if (TL.err) { b.innerHTML = failed(TL.err); return; }
    const d = TL.d, n = { requests:(d.requests || []).filter(r => r.status === 'new' || r.status === 'matching').length, graduates:(d.graduates || []).length,
      jobs:(d.jobs || []).filter(j => j.status === 'open').length, placements:(d.placements || []).filter(p => p.status === 'active').length };
    let html = seg([['requests', 'Hire requests'], ['graduates', 'Graduates'], ['jobs', 'Job board'], ['placements', 'Placements']], TL.tab, n) +
      '<p class="p-hint"><a href="/talent/" target="_blank" rel="noopener">Public directory</a> · <a href="/talent/hire/" target="_blank" rel="noopener">Hire form</a></p>';
    if (TL.tab === 'requests') html += tlRequests();
    if (TL.tab === 'graduates') html += card('Graduates with a current certificate', plural(n.graduates, 'person', 'people'), (d.graduates || []).length ? table(['Graduate', 'Certificates', 'Best practice score', 'Public profile'], d.graduates.map(g => tr([
      '<b>' + esc(g.name) + '</b><br>' + esc(g.email || ''), esc(gradCerts(g.certs)), g.best != null ? esc(g.best) + '/50' : '–',
      g.profile ? (g.profile.listed ? pill('Listed', 'ok') + ' <a href="/talent/p/?u=' + encodeURIComponent(g.profile.slug) + '" target="_blank" rel="noopener">View</a>' : pill('Not listed', 'plain')) + ' · ' + esc(({ full_time:'Full time', part_time:'Part time', contract:'Contract', not_looking:'Not looking' })[g.profile.open_to] || '') : pill('No profile yet', 'plain')
    ]))) : empty('Nobody holds a current certificate yet.')) + '<p class="p-hint">Only graduates who switch on their listing appear on the public pages. You can still suggest anyone here to a company privately.</p>';
    if (TL.tab === 'jobs') html += tlJobs();
    if (TL.tab === 'placements') html += tlPlacements();
    b.innerHTML = html;
    b.querySelectorAll('form[data-form]').forEach(fm => fm.onsubmit = ev => { ev.preventDefault(); tlSubmit(fm); });
  }
  function tlRequests(){
    const d = TL.d, reqs = d.requests || [];
    if (!reqs.length) return card('Hire requests', '', empty('No requests yet. They come from amrabdelgawad.site/talent/hire/ and ring your bell.'));
    return reqs.map(r => {
      const ms = (d.matches || []).filter(m => m.request_id === r.id);
      const sug = TL.sug && TL.sug.id === r.id ? TL.sug.list : null;
      return card((r.company || r.name) + ': ' + plural(r.reps, (ROLE[r.role_kind] || 'rep').toLowerCase()), sel(RQS, r.status, 'data-rq="' + r.id + '" aria-label="Status"'),
        '<p><b>' + esc(r.name) + '</b> · <a href="mailto:' + esc(r.email) + '">' + esc(r.email) + '</a>' + (r.phone ? ' · ' + esc(r.phone) : '') + ' · ' + esc(when(r.created_at)) + '</p>' +
        '<p class="p-hint">' + [r.hours && 'Hours: ' + r.hours, r.pay && 'Pay: ' + r.pay, r.markets && 'Markets: ' + r.markets, r.start_when && 'Start: ' + r.start_when].filter(Boolean).map(esc).join(' · ') + '</p>' +
        (r.about ? '<p class="cs1-pre">' + esc(r.about) + '</p>' : '') +
        (ms.length ? table(['Graduate', 'Stage', 'Note'], ms.map(m => tr([esc(m.name || '–') + '<br><small>' + esc(m.email || '') + '</small>',
          sel(MS, m.status, 'data-match="' + r.id + '|' + m.user_id + '" aria-label="Stage"'), '<input type="text" maxlength="300" value="' + esc(m.note || '') + '" data-mnote="' + r.id + '|' + m.user_id + '" aria-label="Note">']))) : '') +
        (sug ? (sug.length ? table(['Graduate', 'Certificates', 'Best score', ''], sug.slice(0, 8).map(s => tr([esc(s.name) + (s.listed ? '' : ' ' + pill('Not listed', 'plain')) + (s.open_to === 'not_looking' ? ' ' + pill('Not looking', 'no') : ''),
          esc(gradCerts(s.certs)), s.best != null ? esc(s.best) + '/50' : '–', s.matched ? pill('Added', 'ok') : btn('Add to this request', 'match', r.id + '|' + s.user_id)]))) : empty('No graduate with a current certificate yet.')) : '') +
        '<div class="wk-row">' + btn(sug ? 'Refresh suggestions' : 'Suggest graduates', 'suggest', r.id, !!sug) + btn('Post as a job for graduates', 'tojob', r.id, true) + '</div>' +
        '<p class="p-hint">Ask a graduate first, then introduce them by email yourself and set the stage to Introduced.</p>');
    }).join('');
  }
  function tlJobs(){
    const d = TL.d, j = TL.editJob || null;
    const v = k => esc((j && j[k]) || '');
    const form = card(j && j.id ? 'Edit job' : 'Post a job for graduates', 'Only graduates with a current certificate see the job board',
      '<form class="px-form" data-form="job">' + (j && j.id ? '<input type="hidden" name="id" value="' + j.id + '">' : '') + (j && j.request_id ? '<input type="hidden" name="request_id" value="' + j.request_id + '">' : '') +
      f('Title', '<input name="title" required maxlength="120" value="' + v('title') + '">') + f('Company as graduates see it', '<input name="company_label" maxlength="80" value="' + v('company_label') + '" placeholder="Can stay general, like a Texas investor">') +
      f('Role', sel(ROLE, (j && j.role_kind) || 'cold', 'name="role_kind"')) + f('Pay', '<input name="pay" maxlength="120" value="' + v('pay') + '">') + f('Hours', '<input name="hours" maxlength="120" value="' + v('hours') + '">') + f('Where', '<input name="location" maxlength="80" value="' + v('location') + '" placeholder="Remote">') +
      f('About the job', '<textarea name="about" rows="3" maxlength="2000">' + v('about') + '</textarea>', 'px-wide') + f('How to show interest', '<textarea name="apply_note" rows="2" maxlength="600" placeholder="For example: press I’m interested and I’ll share your profile with the company.">' + v('apply_note') + '</textarea>', 'px-wide') +
      f('Status', sel({ open:'Open', closed:'Closed' }, (j && j.status) || 'open', 'name="status"')) +
      '<div class="wk-row px-wide"><button class="p-btn" type="submit">' + (j && j.id ? 'Save' : 'Post it') + '</button>' + (j ? btn('Cancel', 'jobcancel', '', true) : '') + '</div></form>');
    const jobs = d.jobs || [], intr = d.interest || [];
    return form + card('Jobs', plural(jobs.filter(x => x.status === 'open').length, 'open'), jobs.length ? table(['Job', 'Status', 'Interested', ''], jobs.map(x => tr([
      '<b>' + esc(x.title) + '</b><br><small>' + esc([x.company_label, ROLE[x.role_kind], x.pay].filter(Boolean).join(' · ')) + '</small>', pill(x.status === 'open' ? 'Open' : 'Closed', x.status === 'open' ? 'ok' : 'plain'), esc(x.interest), btn('Edit', 'jobedit', x.id, true)
    ]))) : empty('No jobs posted yet.')) +
      card('Graduates who showed interest', '', intr.length ? table(['Graduate', 'Job', 'Their note', 'Stage'], intr.map(i => tr([
        esc(i.name || '–') + '<br><small>' + esc(i.email || '') + '</small>', esc(i.job), esc(i.note || ''), sel(IS, i.status, 'data-int="' + i.id + '" aria-label="Stage"')
      ]))) : empty('Nobody yet.'));
  }
  function tlPlacements(){
    const d = TL.d, grads = d.graduates || [], pl = d.placements || [];
    return card('Add a placement', 'A graduate who got hired through Wexley Talent',
      '<form class="px-form" data-form="placement">' +
      f('Graduate', '<select name="user_id" required>' + ['<option value="">Pick one</option>'].concat(grads.map(g => opt(g.user_id, g.name))).join('') + '</select>') +
      f('From request', '<select name="request_id"><option value="">None</option>' + (d.requests || []).map(r => opt(r.id, (r.company || r.name) + ' · ' + day(r.created_at))).join('') + '</select>') +
      f('Company', '<input name="company" maxlength="120" required>') + f('Role', '<input name="role" maxlength="120">') +
      f('Start date', '<input name="start_on" type="date">') + f('Pay note', '<input name="pay_note" maxlength="200">') +
      f('Note', '<textarea name="note" rows="2" maxlength="600"></textarea>', 'px-wide') +
      '<div class="wk-row px-wide"><button class="p-btn" type="submit">Add</button></div></form>') +
      card('Placements', plural(pl.filter(p => p.status === 'active').length, 'active'), pl.length ? table(['Graduate', 'Company and role', 'Started', 'Ended', ''], pl.map(p => tr([
        esc(p.name || '–'), esc([p.company, p.role].filter(Boolean).join(' · ')), esc(day(p.start_on)), p.end_on ? esc(day(p.end_on)) : pill('Active', 'ok'),
        p.status === 'active' ? btn('Mark ended today', 'plend', p.id, true) : ''
      ]))) : empty('No placements yet.'));
  }
  async function tlSubmit(fm){
    const p = {}; new FormData(fm).forEach((v, k) => { if (v !== '') p[k] = v; });
    if (fm.dataset.form === 'job') { if (p.id) p.id = +p.id; if (p.request_id) p.request_id = +p.request_id;
      if (await call('talent_job_save', { p }, 'Saved. Graduates see open jobs on their job board.')) { TL.editJob = null; await tlLoad(); tlDraw(); } }
    if (fm.dataset.form === 'placement') { if (p.request_id) p.request_id = +p.request_id; p.status = 'active';
      if (await call('talent_placement_save', { p }, 'Placement added.')) { await tlLoad(); tlDraw(); } }
  }
  async function tlClick(e){
    const s = e.target.closest('[data-seg]'); if (s) { TL.tab = s.dataset.seg; TL.editJob = null; tlDraw(); return; }
    const a = e.target.closest('[data-act]'); if (!a) return;
    const id = a.dataset.id, act = a.dataset.act;
    if (act === 'suggest') { const r = await call('talent_suggest', { p_request:+id }); if (r) { TL.sug = { id:+id, list:Array.isArray(r) ? r : [] }; tlDraw(); } }
    if (act === 'match') { const [rq, u] = id.split('|'); if (await call('talent_match_set', { p_request:+rq, p_user:u, p_status:'suggested', p_note:null }, 'Added. Ask them before you introduce them.')) { await tlLoad(); const r = await call('talent_suggest', { p_request:+rq }); TL.sug = { id:+rq, list:Array.isArray(r) ? r : [] }; tlDraw(); } }
    if (act === 'tojob') { const r = (TL.d.requests || []).find(x => String(x.id) === id); TL.tab = 'jobs';
      TL.editJob = r ? { request_id:r.id, title:(ROLE[r.role_kind] || 'Rep') + (r.reps > 1 ? 's' : ''), role_kind:r.role_kind, pay:r.pay, hours:r.hours, location:'Remote', about:[r.markets && 'Markets: ' + r.markets, r.start_when && 'Start: ' + r.start_when].filter(Boolean).join('\n'), status:'open' } : {}; tlDraw(); }
    if (act === 'jobedit') { TL.editJob = (TL.d.jobs || []).find(x => String(x.id) === id) || null; tlDraw(); }
    if (act === 'jobcancel') { TL.editJob = null; tlDraw(); }
    if (act === 'plend') { const p = (TL.d.placements || []).find(x => String(x.id) === id); if (!p) return;
      const today = new Date().toISOString().slice(0, 10);
      if (await call('talent_placement_save', { p:Object.assign({}, p, { status:'ended', end_on:today }) }, 'Marked ended.')) { await tlLoad(); tlDraw(); } }
  }
  async function tlChange(e){
    const t = e.target;
    if (t.dataset.rq) { if (await call('talent_request_set', { p_id:+t.dataset.rq, p_status:t.value, p_note:null }, 'Saved.')) await tlLoad(); }
    if (t.dataset.match || t.dataset.mnote) {
      const key = t.dataset.match || t.dataset.mnote, [rq, u] = key.split('|');
      const st = TL.body.querySelector('[data-match="' + key + '"]'), nt = TL.body.querySelector('[data-mnote="' + key + '"]');
      if (await call('talent_match_set', { p_request:+rq, p_user:u, p_status:st.value, p_note:nt ? nt.value : null }, 'Saved.')) await tlLoad();
    }
    if (t.dataset.int) { if (await call('talent_interest_set', { p_id:+t.dataset.int, p_status:t.value }, 'Saved.')) await tlLoad(); }
  }
})();
