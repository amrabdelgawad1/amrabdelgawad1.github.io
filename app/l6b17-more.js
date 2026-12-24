// Lane 6 batch 17 (Dec 23 2026). Database: client_lead_upload, client_script, course_gift, gift_redeem().
//   #clientfiles   Amr only: lead lists clients upload, and the scripts they are asked to approve
//   #giftcodes     redeem a course gift code; Amr also makes them
// A gift code gives no access by itself: redeeming sends the usual "ask for access" request, which Amr approves as always.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { esc, safe, isOwner, card, empty, failed } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => PX.T().db;
  const ar = s => document.documentElement.lang === 'ar' && window.AppLang && window.AppLang.AR[s] || s;
  const day = d => d ? new Date(d).toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric' }) : '';
  const when = at => at ? new Date(at).toLocaleString('en-US', { month:'short', day:'numeric', hour:'numeric', minute:'2-digit', hour12:true }) : '';
  const field = (label, inner, full) => '<label class="l6-when' + (full ? ' l6-full' : '') + '"><span>' + label + '</span>' + inner + '</label>';
  const options = (list, on) => list.map(([v, t]) => '<option value="' + esc(v) + '"' + (v === on ? ' selected' : '') + '>' + esc(t) + '</option>').join('');
  const say = (root, s) => { const m = root.querySelector('[data-l6-msg]'); if (m) m.textContent = ar(s); };
  const msgLine = '<p class="p-hint" role="status" data-l6-msg></p>';
  const btn = (label, attrs, solid) => '<button type="button" class="p-btn' + (solid ? '' : ' is-ghost') + '" ' + attrs + '>' + label + '</button>';

  // ---------- #clientfiles ----------
  const LS = [['new', 'New'], ['in_use', 'Being called'], ['done', 'Done']];
  const SS = { pending:['Waiting for the client', ''], approved:['Approved', ' is-ok'], changes:['Changes asked', ''] };
  const S = { co:null };
  V.clientfiles = { title:'Client lists and scripts', sec:'owner', async open(el, ok){
    if (!isOwner()) { el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return; }
    const tab = location.hash.split('/')[1] === 'scripts' ? 'scripts' : 'leads';
    const body = PX.page(el, 'Clients', 'Client lists and scripts', 'Lead lists your clients upload, and scripts they approve in their portal. Nobody is notified on either side, so check here.');
    let cos = [], rows = [];
    const table = tab === 'leads' ? 'client_lead_upload' : 'client_script';
    const load = async () => {
      const c = await safe(db().from('companies').select('id,name').order('name')); if (c.error) return c;
      cos = c.data || []; if (!cos.some(x => x.id === S.co)) S.co = (cos[0] || {}).id;
      if (!S.co) return {};
      const r = await safe(db().from(table).select(tab === 'leads' ? 'id,company_id,author,name,row_count,status,created_at' : '*').eq('company_id', S.co).order('created_at', { ascending:false }).limit(100));
      rows = r.data || []; return r;
    };
    const leads = () => card('Lead lists', '', rows.length ? rows.map(u => '<div class="p-row l6-row"><span class="l6-grow"><b data-no-ar dir="auto">' + esc(u.name) + '</b><br><small>' + u.row_count + ' <span>rows</span> · ' + esc(when(u.created_at)) + (u.author ? ' · <bdi data-no-ar>' + esc(u.author) + '</bdi>' : '') + '</small></span><select aria-label="Status" data-l6-st="' + u.id + '">' + options(LS, u.status) + '</select>' + btn('Download', 'data-l6-dl="' + u.id + '"') + btn('Delete', 'data-l6-del="' + u.id + '"') + '</div>').join('') : empty('No lists uploaded yet. Clients add them in their portal.'));
    const form = s => '<form class="l6-form l6-script" data-l6-script="' + (s ? s.id : '') + '">' + field('Title', '<input name="title" maxlength="200" required dir="auto" value="' + esc(s ? s.title : '') + '">', true) + field('Script', '<textarea name="body" rows="8" maxlength="20000" required dir="auto">' + esc(s ? s.body : '') + '</textarea>', true) +
      '<button type="submit" class="p-btn">' + (s ? 'Save' : 'Send for approval') + '</button>' + (s ? btn('Delete', 'data-l6-del="' + s.id + '"') : '') + '</form>';
    const scripts = () => rows.map(s => card('<span data-no-ar dir="auto">' + esc(s.title) + '</span>', '<span class="p-pill' + (SS[s.status] || SS.pending)[1] + '">' + (SS[s.status] || SS.pending)[0] + '</span>',
        (s.comment ? '<p class="l6-pre" data-no-ar dir="auto">' + esc(s.comment) + '</p>' : '') + (s.decided_at ? '<p class="p-hint">' + (s.decided_by ? '<bdi data-no-ar>' + esc(s.decided_by) + '</bdi> · ' : '') + esc(when(s.decided_at)) + '</p>' : '') +
        '<p class="p-hint">Changing the title or wording asks the client to approve it again.</p>' + form(s))).join('') + card('New script', '', form(null));
    const draw = () => {
      if (!S.co) { body.innerHTML = card('Client lists and scripts', '', empty('Add a client in Clients first.')); return; }
      body.innerHTML = '<nav class="l6-tabs" aria-label="Sections">' + [['leads', 'Lead lists'], ['scripts', 'Scripts']].map(x => '<a class="p-btn' + (x[0] === tab ? '' : ' is-ghost') + '" href="#clientfiles/' + x[0] + '"' + (x[0] === tab ? ' aria-current="page"' : '') + '>' + x[1] + '</a>').join('') + '</nav>' +
        '<div class="l6-form">' + field('Client', '<select data-l6-co>' + cos.map(c => '<option data-no-ar value="' + c.id + '"' + (c.id === S.co ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('') + '</select>') + '</div>' + (tab === 'leads' ? leads() : scripts()) + msgLine;
    };
    const reload = async done => { const r = await load(); if (!ok()) return; if (r.error) { body.innerHTML = failed(r.error); return; } draw(); if (done) say(body, done); };
    const write = async (p, done) => { const r = await safe(p); if (r.error) return say(body, 'Couldn’t save it. Try again.'); reload(done); };
    body.addEventListener('change', e => {
      if (e.target.matches('[data-l6-co]')) { S.co = +e.target.value; reload(); }
      else if (e.target.dataset.l6St) write(db().from(table).update({ status:e.target.value }).eq('id', e.target.dataset.l6St), 'Saved.');
    });
    body.addEventListener('submit', e => {
      e.preventDefault();
      const f = e.target.elements, id = e.target.dataset.l6Script, row = { title:f.title.value.trim(), body:f.body.value.trim() };
      if (!row.title || !row.body) return say(body, 'Fill in the form first.');
      write(id ? db().from(table).update(row).eq('id', id) : db().from(table).insert(Object.assign({ company_id:S.co }, row)), 'Saved.');
    });
    body.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.l6Del) { if (window.confirm(ar('Delete this entry?'))) write(db().from(table).delete().eq('id', b.dataset.l6Del)); return; }
      if (!b.dataset.l6Dl) return;
      const r = await safe(db().from(table).select('name,csv').eq('id', b.dataset.l6Dl).maybeSingle());
      if (r.error || !r.data) return say(body, 'Couldn’t open it. Try again.');
      const a = document.createElement('a'), url = URL.createObjectURL(new Blob([r.data.csv], { type:'text/csv' }));
      a.href = url; a.download = String(r.data.name).replace(/[^\w\u0600-\u06FF .-]+/g, ' ').replace(/\.csv$/i, '') + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000);
      say(body, 'A file from a client can hold spreadsheet formulas. Open it as text if you do not know the sender.');
    });
    reload();
  } };

  // ---------- #giftcodes ----------
  const courses = () => Object.values((window.LT1 && window.LT1.COURSES) || {}).map(c => [c.key, c.short || c.name]);
  V.giftcodes = { title:'Course gift codes', sec:'everyone', async open(el, ok){
    const body = PX.page(el, 'Learning', 'Course gift codes', 'Enter a gift code to get a course. Some codes open it at once; others send Amr a request to approve.');
    let rows = [];
    const owner = isOwner();
    const load = async () => { if (!owner) return {}; const r = await safe(db().from('course_gift').select('*').order('created_at', { ascending:false }).limit(200)); rows = r.data || []; return r; };
    const name = k => (courses().find(c => c[0] === k) || [k, k])[1];
    const state = g => g.redeemed_at ? '<span class="p-pill is-ok">Redeemed</span>' : g.revoked_at || new Date(g.expires_at) < new Date() ? '<span class="p-pill">Switched off or expired</span>' : '<span class="p-pill">Not used</span>';
    const draw = () => {
      body.innerHTML = card('Use a code', '', '<form class="l6-form" data-l6-redeem>' + field('Gift code', '<input name="code" maxlength="40" required autocomplete="off" autocapitalize="characters" dir="ltr" placeholder="GIFT-XXXXXXXXXXXX">') + '<button type="submit" class="p-btn">Use code</button></form>') +
        (owner ? card('Make a code', '', '<form class="l6-form" data-l6-make>' + field('Course', '<select name="course">' + options(courses()) + '</select>') + field('Note for yourself', '<input name="note" maxlength="500" dir="auto">') + '<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="opens"> <span>Open the course as soon as it is used</span></label><button type="submit" class="p-btn">Make code</button></form><p class="p-hint">Nothing is charged or sent. Copy the code and send it yourself. Without the tick, redeeming it puts a request in your bell and you still open the course. With the tick, the first person to use the code gets the course at once.</p>') +
          card('Codes', rows.length ? '<span class="p-pill">' + rows.length + '</span>' : '', rows.length ? rows.map(g => '<div class="p-row l6-row"><span class="l6-grow"><b data-no-ar dir="ltr">' + esc(g.code) + '</b> ' + state(g) + (g.opens ? ' <span class="p-pill">Opens at once</span>' : '') + '<br><small>' + esc(name(g.course)) + (g.note ? ' · <bdi data-no-ar>' + esc(g.note) + '</bdi>' : '') + ' · ' + esc(day(g.redeemed_at || g.created_at)) + '</small></span>' +
            (g.redeemed_at || g.revoked_at ? '' : btn('Copy code', 'data-l6-copy="' + esc(g.code) + '"') + (owner ? '<a class="p-btn is-ghost" href="mailto:?subject=' + encodeURIComponent('A course gift for you') + '&body=' + encodeURIComponent('Here is your gift code for ' + name(g.course) + ': ' + g.code + '\nSign in at https://amrabdelgawad.site/app/#giftcodes and enter it. If you have no account yet, ask for one at https://amrabdelgawad.site/signup/') + '">Email the code</a>' : '') + btn('Switch off', 'data-l6-off="' + g.id + '"')) + '</div>').join('') : empty('No codes yet.')) : '') + msgLine;
    };
    const first = await load(); if (!ok()) return;
    if (first.error) { body.innerHTML = failed(first.error); return; }
    draw();
    const again = async done => { await load(); if (ok()) { draw(); say(body, done); } };
    body.addEventListener('submit', async e => {
      e.preventDefault();
      const form = e.target, f = form.elements, b = form.querySelector('[type=submit]'); b.disabled = true;
      if ('l6Make' in form.dataset) {
        const r = await safe(db().from('course_gift').insert({ course:f.course.value, note:f.note.value.trim() || null, opens:f.opens.checked }));
        if (r.error) { b.disabled = false; return say(body, 'Couldn’t save it. Try again.'); }
        return again('Saved.');
      }
      const r = await safe(db().rpc('gift_redeem', { p_code:f.code.value.trim() }));
      if (r.error || !r.data) { b.disabled = false; return say(body, r.error ? 'Couldn’t send it. Please try again later.' : 'That code is not valid or has already been used.'); }
      if (String(r.data).indexOf('open:') === 0) { b.disabled = false; return say(body, 'The course is open. Reload the page to see it.'); }
      const ask = await safe(db().rpc('request_course_access', { p_course:r.data }));
      b.disabled = false;
      say(body, ask.error || !ask.data ? 'The code was accepted but the request did not go through. Press Use code again.' : ask.data === 'already' ? 'Already asked today' : 'Sent to Amr. The course opens once he approves it.');
    });
    body.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.l6Copy) { try { await navigator.clipboard.writeText(b.dataset.l6Copy); say(body, 'Copied.'); } catch(x) { say(body, 'Couldn’t copy. Select the text and copy it yourself.'); } }
      else if (b.dataset.l6Off) { const r = await safe(db().from('course_gift').update({ revoked_at:new Date().toISOString() }).eq('id', b.dataset.l6Off)); if (r.error) return say(body, 'Couldn’t save it. Try again.'); again('Saved.'); }
    });
  } };
})();
