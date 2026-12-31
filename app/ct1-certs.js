// Round CT1 (Dec 14 2026): certificates for The Cold Calling Playbook and The Lead Management Playbook.
//   #certs/cold and #certs/lead (owner only): who is ready to certify, certificates issued (renew, revoke, check page)
//   and who is not certified yet with what they still have to do.
// Requirements (same idea as Acquisitions, fitted to these courses): every module checkpoint passed at 85% or more and
// every module's skill drill submitted. Amr issues each certificate by hand. Valid one year; renewed after the learner
// passes the last module's checkpoint again. The public check page is /cert/?c=CODE (codes start COLD-, LEAD- or OWN-; Own Deals added Dec 16 2026).
// Database: course_cert_people, course_cert_list, course_cert_issue, course_cert_renew, certificate_revoke (shared with
// Acquisitions). Acquisitions certificates stay in the Acquisitions admin (/course/#/admin/certs).
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, plural, card, empty, failed, pill, table, tr } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const toast = t => { if (T().toast) T().toast(t); };
  const COURSES = {
    cold:{ title:'The Cold Calling Playbook', short:'Cold Calling', mods:8 },
    lead:{ title:'The Lead Management Playbook', short:'Lead Management', mods:6 },
    own:{ title:'Wholesaling Your Own Deals', short:'Own Deals', mods:15 },
    dsp:{ title:'The Dispositions Playbook', short:'Dispositions', mods:10 }
  };
  (window.EXTRA_COURSES || []).forEach(x => COURSES[x.key] = { title:x.title, short:x.short, mods:x.modules });   // Dec 2026 team courses (course-list.js)
  const cairoToday = () => { try { return new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo', year:'numeric', month:'2-digit', day:'2-digit' }).format(new Date()); } catch(e) { return new Date().toISOString().slice(0, 10); } };
  const fmt = s => { if (!s) return '–'; try { return new Date(String(s).slice(0, 10) + 'T12:00:00Z').toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric', timeZone:'UTC' }); } catch(e) { return s; } };
  const errMsg = e => String((e && e.message) || e || '').replace(/^.*?: /, '') || 'Something went wrong.';
  const ask = o => window.PortalUI ? window.PortalUI.confirm(o) : Promise.resolve(window.confirm(o.msg));
  const askText = o => window.PortalUI ? window.PortalUI.prompt(o) : Promise.resolve(window.prompt(o.msg, ''));

  const S = { course:'cold', people:[], list:[], err:null };
  V.certs = { title:'Course certificates', sec:'owner', async open(el, ok){
    const body = PX.page(el, 'Learning', 'Course certificates', 'Certificates for the team courses. A learner is ready when every module checkpoint is passed at 85% or more and every skill drill is submitted. You issue each one by hand.');
    S.body = body; S.ok = ok;
    const c = (location.hash.split('/')[1] || '').toLowerCase(); S.course = COURSES[c] ? c : 'cold';
    body.innerHTML = PX.loading;
    await load(); if (!ok()) return;
    draw();
    body.onclick = onClick;
  }};

  async function load(){
    const [p, l] = await Promise.all([safe(db().rpc('course_cert_people', { p_course:S.course })), safe(db().rpc('course_cert_list', { p_course:S.course }))]);
    S.err = p.error || l.error || null; S.people = p.data || []; S.list = l.data || [];
  }

  function statusPill(c){
    if (c.revoked_at) return pill('Revoked', 'no');
    if (c.valid_until < cairoToday()) return pill('Renewal due', 'warn');
    return pill('Current', 'ok');
  }

  function draw(){
    const b = S.body, k = COURSES[S.course], n = k.mods;
    const tabs = '<div class="cb-row ct1-tabs" role="tablist">' + Object.entries(COURSES).map(([id, x]) =>
      '<a class="p-btn' + (id === S.course ? '' : ' is-ghost') + '" role="tab" href="#certs/' + id + '" data-ct1course="' + id + '"' + (id === S.course ? ' aria-selected="true"' : ' aria-selected="false"') + '>' + esc(x.short) + '</a>').join('') +
      '<a class="p-btn is-ghost" href="/course/#/admin/certs">Acquisitions certificates</a></div>';
    if (S.err) { b.innerHTML = tabs + failed(S.err); return; }
    const ready = S.people.filter(p => p.ready && !p.cert_id), notYet = S.people.filter(p => !p.ready && !p.cert_id);
    const readyCard = card('Ready to certify', plural(ready.length, 'person', 'people'), ready.length ? table(['Learner', 'Name on the certificate', ''], ready.map(p =>
      tr([esc(p.name || 'A learner'), '<input type="text" class="ct1-name" maxlength="80" aria-label="Name on the certificate" data-ct1name="' + esc(p.user_id) + '" value="' + esc(p.name || '') + '">',
        '<button type="button" class="p-btn" data-ct1issue="' + esc(p.user_id) + '">Issue certificate</button>']))) :
      empty('Nobody is ready yet. People show here once every checkpoint is passed and every skill drill is submitted.'));
    const listCard = card('Certificates issued', plural(S.list.length, 'certificate'), S.list.length ? table(['Learner', 'Code', 'Issued', 'Valid until', 'Status', ''], S.list.map(c =>
      tr([esc(c.name || 'A learner'), '<code>' + esc(c.code) + '</code>', esc(fmt(c.issued_on)), esc(fmt(c.valid_until)) + (c.renewed_on ? '<br><small>Renewed ' + esc(fmt(c.renewed_on)) + '</small>' : ''),
        statusPill(c) + (c.revoked_at && c.revoked_note ? '<br><small>' + esc(c.revoked_note) + '</small>' : ''),
        '<div class="cb-row">' + (c.revoked_at ? '' : '<a class="p-btn is-ghost" href="/cert/?c=' + encodeURIComponent(c.code) + '" target="_blank" rel="noopener">Open check page</a>') +
          (!c.revoked_at && c.can_renew ? '<button type="button" class="p-btn" data-ct1renew="' + esc(c.id) + '">Renew for a year</button>' : '') +
          (c.revoked_at ? '' : '<button type="button" class="p-btn is-ghost" data-ct1revoke="' + esc(c.id) + '">Revoke</button>') + '</div>']))) +
      '<p class="p-hint">Renew shows once the learner passes the Module ' + n + ' checkpoint again (85% or more) after the last issue or renewal.</p>' :
      empty('No certificates issued yet.'));
    const more = c => 'and ' + c + ' more';
    const of = (a, b) => esc(a + ' of ' + b);
    const todo = m => { const x = m || []; return x.length ? esc(x.slice(0, 6).join(', ')) + (x.length > 6 ? ' ' + esc(more(x.length - 6)) : '') : '–'; };
    const notCard = card('Not certified yet', plural(notYet.length, 'person', 'people'), notYet.length ? table(['Learner', 'Checkpoints passed', 'Skill drills submitted', 'Still to do'], notYet.map(p =>
      tr([esc(p.name || 'A learner'), of(p.checkpoints, n), of(p.drills, n), todo(p.missing)]))) :
      empty(S.people.length ? 'Everyone who can open this course is certified or ready.' : 'Nobody can open ' + k.title + ' yet. Turn on the course switch for people in Invite and access.'));
    b.innerHTML = tabs + readyCard + listCard + notCard;
  }

  async function refresh(){ await load(); if (S.ok()) draw(); }

  async function onClick(e){
    const t = e.target.closest('[data-ct1course],[data-ct1issue],[data-ct1renew],[data-ct1revoke]'); if (!t) return;
    const k = COURSES[S.course];
    if (t.dataset.ct1course) {
      e.preventDefault(); if (t.dataset.ct1course === S.course) return;
      S.course = t.dataset.ct1course; history.replaceState(null, '', '#certs/' + S.course);
      S.body.innerHTML = PX.loading; return refresh();
    }
    if (t.dataset.ct1issue) {
      const box = S.body.querySelector('[data-ct1name="' + CSS.escape(t.dataset.ct1issue) + '"]'), name = String((box && box.value) || '').trim();
      if (name.length < 2) return toast('Type the name to print on the certificate.');
      const yes = await ask({ title:'Issue this certificate?', msg:name + ' gets a certificate for ' + k.title + ', valid for one year. Anyone with the code can check it on the public check page.', ok:'Issue certificate' });
      if (!yes) return;
      t.disabled = true;
      const r = await safe(db().rpc('course_cert_issue', { p_user:t.dataset.ct1issue, p_course:S.course, p_name:name }));
      if (r.error) { t.disabled = false; return toast('Not issued: ' + errMsg(r.error)); }
      toast('Certificate issued: ' + r.data); return refresh();
    }
    if (t.dataset.ct1renew) {
      t.disabled = true;
      const r = await safe(db().rpc('course_cert_renew', { p_id:+t.dataset.ct1renew }));
      if (r.error) { t.disabled = false; return toast('Not renewed: ' + errMsg(r.error)); }
      toast('Renewed. Now valid until ' + fmt(r.data) + '.'); return refresh();
    }
    if (t.dataset.ct1revoke) {
      const c = S.list.find(x => String(x.id) === t.dataset.ct1revoke); if (!c) return;
      const note = await askText({ title:'Revoke this certificate?', msg:'The check page will show code ' + c.code + ' as revoked and hide the name. This can’t be undone. You can issue a new one later.', ok:'Revoke', danger:true, input:{ label:'Reason (only you see it)', placeholder:'Optional' } });
      if (note === null || note === false || note === undefined) return;
      t.disabled = true;
      const r = await safe(db().rpc('certificate_revoke', { p_id:+c.id, p_note:String(note || '').trim() }));
      if (r.error) { t.disabled = false; return toast('Not revoked: ' + errMsg(r.error)); }
      toast('Certificate revoked.'); return refresh();
    }
  }
})();
