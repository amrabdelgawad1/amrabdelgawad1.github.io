// Admin (Amr only): learners, quiz attempts, drill reviews, and adding modules.
// Routes under #/admin:
//   #/admin                         learners and drills waiting for review
//   #/admin/u/<user>                one learner
//   #/admin/u/<user>/a/<attempt>    one quiz attempt, with the correct options
//   #/admin/u/<user>/s/<mod>/<item> one drill, with the reviewer answer key; approve or return
//   #/admin/add                     add or update a module from module-N.json, then its images
//   #/admin/missed                  the questions learners miss most on their first try (Round 77)
//   #/admin/certs                   every certificate issued, with its public check link and Revoke (Round 77)
// The database refuses all of this for anyone else (course_require_admin).
(function(){
  'use strict';
  const A = window.CourseApp;
  if (!A) return;
  const { esc, IC, header, mount, msgView, chip, bar, pct, plural, when, dateTime, toast, errText, rpc, db } = A;
  const $ = id => document.getElementById(id);
  const initials = n => (n || '?').split(/[\s@.]+/).filter(Boolean).map(p => p[0]).slice(0, 2).join('').toUpperCase();
  const back = (href, label) => ({ back:href, backLabel:label });
  // "Quiz 1.1", "Quiz 1.2 Session 5", or the checkpoint's own title
  const quizName = a => {
    if (a.kind === 'checkpoint') return a.lessonTitle || a.title;
    const m = String(a.lessonTitle || '').match(/^([\d.]+(?: Session \d+)?)/);
    return m ? 'Quiz ' + m[1] : (a.title || 'Quiz');
  };

  async function waiting(){ return (await rpc('course_admin_waiting')).length; }

  // ---------- drill queue keys (Round 54, I19): J and K move through the drills waiting, oldest first ----------
  // On the queue page J and K move the focus between the drills; on a drill, J opens the next one and K the one before.
  let queue = [];
  const drillHref = w => '#/admin/u/' + w.userId + '/s/' + w.moduleId + '/' + w.itemId;
  document.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    const k = String(e.key || '').toLowerCase();
    if (k !== 'j' && k !== 'k') return;
    const t = e.target;
    if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)) return;
    if (!/^#\/admin(\/|$)/.test(location.hash)) return;
    if (location.hash === '#/admin' || location.hash === '#/admin/') {
      const links = [...document.querySelectorAll('ul.people a.person[href*="/s/"]')];
      if (!links.length) return;
      const i = links.indexOf(document.activeElement);
      const to = k === 'j' ? Math.min(links.length - 1, i + 1) : Math.max(0, i - 1);
      e.preventDefault(); links[to].focus(); return;
    }
    if (!queue.length) return;
    const cur = queue.findIndex(w => drillHref(w) === location.hash);
    const to = cur < 0 ? 0 : k === 'j' ? Math.min(queue.length - 1, cur + 1) : Math.max(0, cur - 1);
    if (cur === to) return;
    e.preventDefault(); location.hash = drillHref(queue[to]);
  });
  async function loadQueue(){ try { queue = (await rpc('course_admin_waiting')) || []; } catch(e){ /* keys just do nothing */ } }
  const clock = s => { s = Math.floor(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  async function homeView(){
    const at = location.hash;
    msgView('Loading learners…', { header:header(Object.assign(back('#/', 'Back to course home'), { ctx:'Admin', title:'Learners' })) });
    let people, wait, vids;
    try { [people, wait, vids] = await Promise.all([rpc('course_admin_learners'), rpc('course_admin_waiting'), rpc('course_admin_videos', { p_user:null }).catch(() => [])]); }
    catch(e){ return msgView(errText(e), { retry:true, at }); }
    queue = wait || [];
    const vSum = {};
    (vids || []).forEach(v => { const o = vSum[v.userId] || (vSum[v.userId] = { started:0, done:0 }); o.started++; if (v.completedAt) o.done++; });
    const rows = people.map(p => {
      const vs = vSum[p.userId];
      const cp = p.checkpoint ? 'Checkpoint ' + p.checkpoint.score + '%' : 'No checkpoint yet';
      return '<li><a class="person" href="#/admin/u/' + esc(p.userId) + '"><span class="av" aria-hidden="true">' + esc(initials(p.name)) + '</span><span class="txt">' +
        '<span class="n">' + esc(p.name) + '</span>' +
        '<span class="m">' + (p.module ? 'Module ' + p.module + ' · ' + pct(p.done, p.total) + '% done' : 'Not started') + ' · ' + (p.lastActive ? 'active ' + when(p.lastActive) : 'never active') + '</span>' +
        '<span class="m">' + esc(cp) + (p.hasAccess ? '' : ' · access switched off') + ' · ' + (vs ? plural(vs.done, 'video') + ' finished, ' + vs.started + ' started' : 'no videos watched') + '</span>' +
        (p.module ? '<span class="mini" aria-hidden="true"><i data-w="' + pct(p.done, p.total) + '"></i></span>' : '') + '</span>' +
        (p.checkpoint ? chip(p.checkpoint.passed ? 'Passed' : 'Not passed', p.checkpoint.passed ? 'ok' : 'warm') : '') + '</a></li>';
    }).join('');
    const waitRows = wait.map(w => '<li><a class="person" href="#/admin/u/' + esc(w.userId) + '/s/' + esc(w.moduleId) + '/' + esc(w.itemId) + '"><span class="av" aria-hidden="true">' + esc(initials(w.name)) + '</span>' +
      '<span class="txt"><span class="n">' + esc(w.name) + '</span><span class="m">' + esc(w.title || 'Written drill') + ' · sent ' + when(w.submittedAt) + '</span></span>' + chip('Review', 'warm') + '</a></li>').join('');
    mount(header(Object.assign(back('#/', 'Back to course home'), { ctx:'Admin', title:'Learners', menu:true })) +
      '<main id="main" class="col"><div class="page">' +
        '<h1 class="display">Admin</h1>' +
        '<section class="card stat" aria-labelledby="waitH"><span class="big">' + wait.length + '</span><span class="stack" data-s="g2"><b id="waitH">' + (wait.length === 1 ? 'Drill waiting for review' : 'Drills waiting for review') + '</b>' +
          '<span class="small muted">' + (wait.length ? 'Oldest first, below. Keys: J and K move between drills, Enter opens one.' : 'Nothing to review right now.') + '</span></span></section>' +
        (wait.length ? '<section class="stack" aria-labelledby="wH"><h2 class="sub" id="wH">Waiting for you</h2><ul class="people">' + waitRows + '</ul></section>' : '') +
        '<section class="stack" aria-labelledby="lH"><h2 class="sub" id="lH">Learners (' + people.length + ')</h2>' +
          (people.length ? '<ul class="people">' + rows + '</ul>' : '<p class="note">No one has the course yet. Switch on Acquisitions course for someone in the Talents app, under Invite and access.</p>') + '</section>' +
        '<section class="card stack"><h2 class="sub">Modules</h2><p class="note">' + A.S.modules.map(m => 'Module ' + m.number + ': ' + esc(m.title)).join('<br>') + '</p>' +
          '<a class="btn line" href="#/admin/add">Add or update a module</a></section>' +
        '<section class="card stack"><h2 class="sub">Most-missed questions</h2><p class="note">Which questions learners get wrong most on their first try. A high one usually means the lesson needs clearer wording.</p><a class="btn line" href="#/admin/missed">See them</a></section>' +
        '<section class="card stack"><h2 class="sub">Certificates</h2><p class="note">Every certificate issued, with its public check page. Revoke one here if it was issued by mistake.</p><a class="btn line" href="#/admin/certs">See certificates</a></section>' +
      '</div></main>', { title:'Admin', at });
  }

  async function learnerView(uid){
    const at = location.hash;
    msgView('Loading…', { header:header(Object.assign(back('#/admin', 'Back to learners'), { ctx:'Admin', title:'Learner' })) });
    let L, V;
    try { [L, V] = await Promise.all([rpc('course_admin_learner', { p_user:uid }), rpc('course_admin_videos', { p_user:uid }).catch(() => [])]); } catch(e){ return msgView(errText(e), { retry:true, at }); }
    const mmss = s => { s = Math.round(s || 0); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
    const vids = (V || []).map(v => '<li><div class="item"><span class="txt"><span class="n">' + esc(v.title || ('Lesson ' + v.itemId)) + '</span>' +
      '<span class="m">' + v.pct + '% watched (' + mmss(v.watched) + ' of ' + mmss(v.duration) + ')' + (v.completedAt ? '' : ' · stopped at ' + mmss(v.position)) + ' · last watched ' + when(v.updatedAt) + '</span>' +
      '<span class="mini" aria-hidden="true"><i data-w="' + v.pct + '"></i></span></span>' +
      (v.completedAt ? chip('Finished', 'ok') : chip('In progress', 'warm')) + '</div></li>').join('');
    const mods = L.modules.filter(m => m.open || m.done).map(m => '<div class="stack" data-s="g6"><div class="between"><b class="small">Module ' + m.number + ': ' + esc(m.title) + '</b><span class="small muted">' + m.done + ' of ' + m.total + '</span></div>' + bar(pct(m.done, m.total)) + '</div>').join('');
    const subs = L.submissions.map(s => '<li><a class="item" href="#/admin/u/' + esc(uid) + '/s/' + esc(s.moduleId) + '/' + esc(s.itemId) + '"><span class="txt"><span class="n">' + esc(s.title || 'Written drill') + '</span>' +
      '<span class="m">' + (s.submittedAt ? 'Sent ' + dateTime(s.submittedAt) : 'Not sent yet') + (s.fileName ? ' · file attached' : '') + '</span></span>' + statusChip(s.status) + '</a></li>').join('');
    const atts = L.attempts.map(a => '<li><a class="item" href="#/admin/u/' + esc(uid) + '/a/' + esc(a.id) + '"><span class="txt"><span class="n">' + esc(quizName(a)) + '</span>' +
      '<span class="m">' + a.score + '% · ' + a.correct + ' of ' + a.total + ' · ' + dateTime(a.finishedAt) + ' · ' + duration(a.startedAt, a.finishedAt) + '</span></span>' +
      (a.abandoned ? chip('Started over', 'err') : chip(a.passed ? 'Passed' : 'Not passed', a.passed ? 'ok' : 'err')) + '</a></li>').join('');
    mount(header(Object.assign(back('#/admin', 'Back to learners'), { ctx:'Admin', title:L.name })) +
      '<main id="main" class="col"><div class="page">' +
        '<div class="stack" data-s="g4"><h1 data-s="h22">' + esc(L.name) + '</h1><span class="small muted">' + esc(L.email || '') + '</span></div>' +
        '<section class="card stack" aria-label="Progress">' + (mods || '<p class="note">No progress yet.</p>') + '</section>' +
        '<section class="stack" aria-labelledby="vH"><h2 class="sub" id="vH">Lesson videos (' + (V || []).length + ')</h2>' + (vids ? '<ul class="items">' + vids + '</ul><p class="note">Only time actually played counts, so skipping ahead does not add to the percentage. Finished means 90% or more.</p>' : '<p class="note">No lesson videos watched yet.</p>') + '</section>' +
        '<section class="card stack" aria-labelledby="ftH"><h2 class="sub" id="ftH">Fast track</h2><p class="note">For someone who already calls well: the Module 1 to 4 checkpoints open without the lessons. They still pass each at 85% to move on.</p><button class="btn line" type="button" data-act="fast" id="ftBtn" disabled>Checking…</button></section>' +
        '<section class="stack" aria-labelledby="sH"><h2 class="sub" id="sH">Written drills</h2>' + (subs ? '<ul class="items">' + subs + '</ul>' : '<p class="note">Nothing started yet.</p>') + '</section>' +
        '<section class="stack" aria-labelledby="aH"><h2 class="sub" id="aH">Quiz attempts (' + L.attempts.length + ')</h2>' + (atts ? '<ul class="items">' + atts + '</ul>' : '<p class="note">No finished quizzes yet.</p>') + '</section>' +
        '<section class="stack" aria-labelledby="cH" id="certBox"><h2 class="sub" id="cH">Certification</h2><p class="note">Loading…</p></section>' +
      '</div></main>', { title:L.name, at, acts:{
        fast: async b => {
          const on = b.dataset.on !== 'true'; b.disabled = true;
          try { await rpc('course_fast_track_set', { p_user:uid, p_on:on }); } catch(e){ b.disabled = false; toast(plainErr(e)); return; }
          b.dataset.on = String(on); b.textContent = on ? 'Turn the fast track off' : 'Turn the fast track on'; b.disabled = false; toast(on ? 'Fast track on' : 'Fast track off');
        } } });
    certSection(uid, L, at);
    const ft = await db.from('course_fast_track').select('user_id').eq('user_id', uid).then(x => x, () => ({}));
    const fb = $('ftBtn'); if (!fb || location.hash !== at) return;
    const on = Array.isArray(ft.data) && ft.data.length > 0;
    fb.dataset.on = String(on); fb.textContent = ft.error ? 'Fast track not available' : on ? 'Turn the fast track off' : 'Turn the fast track on'; fb.disabled = !!ft.error;
  }

  // ---------- Round 77: most-missed questions (first finished try only) ----------
  async function missedView(){
    const at = location.hash, head = header(Object.assign(back('#/admin', 'Back to learners'), { ctx:'Admin', title:'Most-missed questions' }));
    msgView('Loading…', { header:head });
    let rows; try { rows = await rpc('course_missed_questions', { p_min:2 }); } catch(e){ return msgView(errText(e), { retry:true, at, header:head }); }
    const mods = A.S.modules;
    const list = (rows || []).map(r => { const m = mods.find(x => x.id === r.module_id), cp = /\.checkpoint$/.test(r.item_id);
      return '<li class="card stack" data-s="g4"><span class="small muted">' + (m ? 'Module ' + m.number + ' · ' : '') + (cp ? 'Checkpoint' : 'Quiz ' + esc(r.item_id)) + '</span><b>' + esc(r.prompt || r.question_id) + '</b>' +
        '<span class="small">Missed by ' + r.missed + ' of ' + r.tries + ' (' + pct(r.missed, r.tries) + '%) on their first try</span>' + bar(pct(r.missed, r.tries)) +
        (m ? '<a class="small drill-back" href="#/m/' + esc(m.id) + (cp ? '/c/' : '/l/') + esc(r.item_id) + '">' + (cp ? 'Open the checkpoint' : 'Open the lesson') + '</a>' : '') + '</li>'; }).join('');
    mount(head + '<main id="main" class="col"><div class="page"><h1 class="display">Most-missed questions</h1>' +
      '<p class="note">Each learner’s first finished try at every quiz, for questions at least two people answered. Retakes don’t count, so this shows what the lesson didn’t teach.</p>' +
      (list ? '<ul class="stack plain" data-s="g8">' + list + '</ul>' : '<p class="note">Not enough answers yet. This fills in as learners take quizzes.</p>') + '</div></main>', { title:'Most-missed questions', at });
  }

  // ---------- Round 77: every certificate issued, with Revoke ----------
  async function certsView(){
    const at = location.hash, head = header(Object.assign(back('#/admin', 'Back to learners'), { ctx:'Admin', title:'Certificates' }));
    msgView('Loading…', { header:head });
    let rows, ppl; try { [rows, ppl] = await Promise.all([rpc('certificate_list'), rpc('certificate_people').catch(() => [])]); } catch(e){ return msgView(errText(e), { retry:true, at, header:head }); }
    rows = rows || []; ppl = (ppl || []).filter(p => !p.cert_id);
    const near = ppl.map(p => '<li><a class="item" href="#/admin/u/' + esc(p.user_id) + '"><span class="txt"><span class="n">' + esc(p.name) + '</span>' +
      '<span class="m">' + plural(p.checkpoints || 0, 'checkpoint') + ' at 85% · ' + (p.final_exam ? 'final exam passed' : 'final exam not yet') + ' · ' + (p.capstone ? 'capstone approved' : 'capstone not yet') +
      ' · ' + plural(p.calls_40 || 0, 'call') + ' at 40+' + (p.best_call ? ' (best ' + p.best_call + ')' : '') + '</span></span></a></li>').join('');
    const today = new Date().toISOString().slice(0, 10);
    const state = c => c.revoked_at ? chip('Revoked', 'err') : (c.valid_until && c.valid_until < today) ? chip('Expired', 'warm') : chip('Current', 'ok');
    const list = rows.map(c => '<li class="card stack" data-s="g6" data-id="' + esc(c.id) + '"><div class="between"><b>' + esc(c.name) + '</b>' + state(c) + '</div>' +
      '<span class="small muted">Code ' + esc(c.code) + ' · issued ' + esc(c.issued_on) + (c.renewed_on ? ' · renewed ' + esc(c.renewed_on) : '') + (c.valid_until ? ' · valid until ' + esc(c.valid_until) : '') + '</span>' +
      (c.revoked_at ? '<span class="small">Revoked ' + dateTime(c.revoked_at) + (c.revoked_note ? ': ' + esc(c.revoked_note) : '') + '</span>' : '') +
      '<div class="row"><a class="btn line" href="/cert/?c=' + encodeURIComponent(c.code) + '" target="_blank" rel="noopener">Open the check page</a>' +
        (c.user_id ? '<a class="btn line" href="#/admin/u/' + esc(c.user_id) + '">Open the learner</a>' : '') +
        (c.revoked_at ? '' : '<button class="btn line" type="button" data-act="revokeAsk" data-id="' + esc(c.id) + '">Revoke</button>') + '</div>' +
      (c.revoked_at ? '' : '<div class="stack" data-s="g6" id="rv' + esc(c.id) + '" hidden><label class="small" for="rvN' + esc(c.id) + '">Reason (optional, shown to you only)</label>' +
        '<input type="text" id="rvN' + esc(c.id) + '" maxlength="200"><div class="row"><button class="btn orange" type="button" data-act="revoke" data-id="' + esc(c.id) + '">Revoke this certificate</button>' +
        '<button class="btn line" type="button" data-act="revokeNo" data-id="' + esc(c.id) + '">Cancel</button></div><p class="note">The check page will then say the certificate is no longer valid. Issuing a new one later is still possible.</p></div>') +
      '</li>').join('');
    const cur = rows.filter(c => !c.revoked_at).length;
    mount(head + '<main id="main" class="col"><div class="page"><h1 class="display">Certificates</h1>' +
      '<p class="note">' + plural(rows.length, 'certificate') + ' issued, ' + cur + ' not revoked. Issue and renew from each learner’s page.</p>' +
      (list ? '<ul class="stack plain" data-s="g8">' + list + '</ul>' : '<p class="note">No certificates issued yet.</p>') +
      (near ? '<section class="stack" aria-labelledby="nearH"><h2 class="sub" id="nearH">Not certified yet (' + ppl.length + ')</h2><p class="note">Everyone with the course and no current certificate, closest first. Open someone to see every requirement.</p><ul class="items">' + near + '</ul></section>' : '') +
      '</div></main>',
      { title:'Certificates', at, acts:{
        revokeAsk: b => { const f = $('rv' + b.dataset.id); if (f) { f.hidden = false; b.hidden = true; const i = $('rvN' + b.dataset.id); if (i) i.focus(); } },
        revokeNo: b => { const f = $('rv' + b.dataset.id); if (f) f.hidden = true; const a = document.querySelector('[data-act="revokeAsk"][data-id="' + CSS.escape(b.dataset.id) + '"]'); if (a) a.hidden = false; },
        revoke: async b => {
          b.disabled = true;
          try { await rpc('certificate_revoke', { p_id:+b.dataset.id, p_note:($('rvN' + b.dataset.id) || {}).value || '' }); }
          catch(e){ b.disabled = false; toast(plainErr(e)); return; }
          toast('Certificate revoked.'); certsView();
        } } });
  }

  // ---------- Certification: requirements, live-call checklist, issue, renew, final-exam unlock ----------
  async function certSection(uid, L, at){
    const box = $('certBox'); if (!box) return;
    let rd, live, ren;
    try { [rd, live, ren] = await Promise.all([rpc('certificate_readiness', { p_user:uid }), rpc('certificate_live_get', { p_user:uid }), rpc('certificate_renewal_status', { p_user:uid })]); }
    catch(e){ if (location.hash === at) box.innerHTML = '<h2 class="sub">Certification</h2><p class="err">' + esc(errText(e)) + '</p>'; return; }
    if (location.hash !== at) return;
    const r = Array.isArray(rd) ? rd[0] || {} : rd || {};
    const row = (ok, text) => '<li class="between"><span class="small">' + esc(text) + '</span>' + chip(ok ? 'Done' : 'Not yet', ok ? 'ok' : 'warm') + '</li>';
    const reqs = '<ul class="stack" data-s="g6">' +
      row(r.checkpoints >= r.checkpoints_needed, 'Checkpoints at 85%: ' + (r.checkpoints || 0) + ' of ' + (r.checkpoints_needed || 19)) +
      row(r.final_exam, 'Final exam at 85%') +
      row(r.capstone, 'Capstone deal file approved') +
      row(r.calls_40 >= 3, 'Three certification calls at 40+ with no area below 3: ' + (r.calls_40 || 0) + ' (' + plural(r.roleplays || 0, 'role-play') + (r.real_calls ? ', a real call can count for one' : '') + ')') +
      row(r.calls_45 >= 1, 'At least one of them at 45+' + (r.best_call ? ' (best ' + r.best_call + ')' : '')) +
      row(r.human_scored >= 1, 'At least one scored by you') +
      row(r.compliance, 'Compliance quizzes passed') +
      row(r.live_signed, 'Live-call readiness checklist signed') + '</ul>';
    const cb = (id, on, text) => '<label class="row" data-s="g8"><input type="checkbox" id="' + id + '"' + (on ? ' checked' : '') + '><span class="small">' + esc(text) + '</span></label>';
    const liveHtml = '<div class="card stack" data-s="g8"><b class="small">Live-call readiness checklist</b>' +
      '<p class="note">' + (live.complianceQuiz ? 'Compliance quizzes passed (' : 'Compliance quizzes not passed yet (') + esc((live.complianceItems || []).join(', ')) + ').</p>' +
      cb('lcDisc', live.disclosure, 'The disclosure is read correctly on a recorded call') +
      cb('lcCall', live.call, 'One call scores 40+ with no area below 3') +
      cb('lcCrm', live.crm, 'The CRM notes are clean on a practice queue') +
      '<label class="small" for="lcNote">Note (optional)</label><textarea id="lcNote" rows="2">' + esc(live.note || '') + '</textarea>' +
      (live.signedAt ? '<p class="note">Signed ' + dateTime(live.signedAt) + (live.signedBy ? ' by ' + esc(live.signedBy) : '') + '. Changing a box removes the signature.</p>' : '') +
      '<div class="row"><button class="btn line" type="button" data-act="liveSave">Save</button><button class="btn orange" type="button" data-act="liveSign">Sign</button></div></div>';
    let certHtml;
    if (ren && ren.certified) {
      certHtml = '<div class="card stack" data-s="g8"><b class="small">Certificate ' + esc(ren.code) + '</b>' +
        '<p class="note">Valid until ' + esc(ren.validUntil) + (ren.due ? ' (renewal due)' : '') + '. For renewal, since ' + esc(ren.since) + ': ' +
        (ren.callOk ? 'new call 40+ done' : 'needs one new call scored 40+') + ', ' + (ren.quizOk ? 'Lesson 20.5 quiz passed' : 'needs the Lesson 20.5 quiz') + '.</p>' +
        '<button class="btn orange" type="button" data-act="renew"' + (ren.canRenew ? '' : ' disabled') + '>Renew for one year</button></div>';
    } else {
      certHtml = '<div class="card stack" data-s="g8"><b class="small">Issue the certificate</b>' +
        '<label class="small" for="certName">Name as it should appear</label><input id="certName" type="text" maxlength="80" value="' + esc(L.name || '') + '">' +
        '<button class="btn orange" type="button" data-act="issue"' + (r.ready ? '' : ' disabled') + '>Issue certificate</button>' +
        (r.ready ? '' : '<p class="note">Every requirement above has to be done first.</p>') + '</div>';
    }
    const unlockHtml = '<div class="card stack" data-s="g8"><b class="small">Final exam</b><p class="note">After three failed tries the learner waits for you. Unlocking allows one more try and lifts the 24-hour wait.</p>' +
      '<button class="btn line" type="button" data-act="unlock">Unlock one more try</button></div>';
    box.innerHTML = '<h2 class="sub" id="cH">Certification</h2><div class="card">' + reqs + '</div>' + liveHtml + certHtml + unlockHtml;
    const val = id => $(id) && $(id).checked;
    const run = async (b, fn, ok) => { b.setAttribute('aria-busy', 'true'); try { await fn(); toast(ok); certSection(uid, L, at); } catch(e){ toast(e && e.message && !/^course:|^hub:/.test(e.message) ? e.message : errText(e)); } finally { b.removeAttribute('aria-busy'); } };
    box.onclick = ev => {
      const b = ev.target.closest('[data-act]'); if (!b || b.disabled) return;
      const a = b.dataset.act;
      if (a === 'liveSave' || a === 'liveSign') run(b, () => rpc('certificate_live_sign', { p_user:uid, p_disclosure:val('lcDisc'), p_call:val('lcCall'), p_crm:val('lcCrm'), p_note:$('lcNote').value, p_sign:a === 'liveSign' }), a === 'liveSign' ? 'Checklist signed.' : 'Checklist saved.');
      else if (a === 'issue') run(b, () => rpc('certificate_issue', { p_user:uid, p_name:$('certName').value }), 'Certificate issued.');
      else if (a === 'renew') run(b, () => rpc('certificate_renew', { p_id:ren.id }), 'Certificate renewed.');
      else if (a === 'unlock') { const m = 'Allow one more final exam try for ' + L.name + '?'; (window.PortalUI ? PortalUI.confirm({ msg:m, ok:'Allow', danger:false }) : Promise.resolve(confirm(m))).then(y => { if (y) run(b, () => rpc('course_exam_unlock', { p_user:uid }), 'Unlocked. They can take the final exam again.'); }); }
    };
  }
  // the database's own sentence when it explains a refusal (like "Pick someone with the Acquisitions course."), else the usual message
  const plainErr = e => (e && e.message && !/^course:|^hub:/.test(e.message) && /^[A-Z][^<>]{3,160}[.!]$/.test(e.message)) ? e.message : errText(e);
  const statusChip = s => s === 'approved' ? chip('Approved', 'ok') : s === 'submitted' ? chip('Waiting for you', 'warm') : s === 'needs_changes' ? chip('Returned') : chip('Draft');
  function duration(a, b){
    if (!a || !b) return '';
    const m = Math.round((new Date(b) - new Date(a)) / 60000);
    return m < 1 ? 'under a minute' : m < 120 ? plural(m, 'minute') : plural(Math.round(m / 60), 'hour');
  }

  async function attemptView(uid, id){
    const at = location.hash;
    msgView('Loading…', { header:header(Object.assign(back('#/admin/u/' + uid, 'Back to the learner'), { ctx:'Admin', title:'Quiz attempt' })) });
    let a;
    try { a = await rpc('course_admin_attempt', { p_attempt:id }); } catch(e){ return msgView(errText(e), { retry:true, at }); }
    const qs = a.questions.map((q, qi) => {
      const picks = (q.answer && q.answer.picks) || [], right = q.answer && q.answer.right;
      return '<li class="card stack"><div class="between"><b class="small">Q' + (qi + 1) + ' · ' + (q.type === 'multiple' ? 'Multiple choice' : 'Single choice') + '</b>' +
        (q.answer ? '<span class="rv-v ' + (right ? 'ok' : 'no') + '">' + (right ? 'Right' : 'Wrong') + '</span>' : '<span class="small muted">Not answered</span>') + '</div>' +
        '<p data-s="p600">' + esc(q.prompt) + '</p>' +
        q.options.map(o => { const p = picks.includes(o.id); return '<div class="aopt' + (o.correct ? ' correct' : p ? ' picked-wrong' : '') + '"><span class="bdg">' + esc(o.id) + '</span><span class="t">' + esc(o.text) +
          ((o.correct || p) ? '<span class="tag">' + [o.correct ? 'Correct' : '', p ? 'Their pick' : ''].filter(Boolean).join(' · ') + '</span>' : '') + '</span></div>'; }).join('') +
        '<p class="note">' + esc(q.explanation || '') + '</p></li>';
    }).join('');
    mount(header(Object.assign(back('#/admin/u/' + uid, 'Back to the learner'), { ctx:'Admin', title:quizName(a) })) +
      '<main id="main" class="col"><div class="page">' +
        '<h1 data-s="h22">' + esc(quizName(a)) + '</h1>' +
        '<dl class="kv card"><dt>Score</dt><dd>' + a.score + '% (' + a.correct + ' of ' + a.total + ') · ' + (a.passed ? 'Passed' : 'Not passed') + ', pass mark ' + a.passMark + '%</dd>' +
          (a.timeLimit ? '<dt>Time limit</dt><dd>' + plural(a.timeLimit, 'minute') + (a.timedOut ? ' · ran out before every question was answered' : '') + '</dd>' : '') +
          '<dt>Started</dt><dd>' + dateTime(a.startedAt) + '</dd><dt>Finished</dt><dd>' + dateTime(a.finishedAt) + '</dd><dt>Time</dt><dd>' + duration(a.startedAt, a.finishedAt) + '</dd></dl>' +
        '<ol class="stack" data-s="list">' + qs + '</ol>' +
      '</div></main>', { title:'Quiz attempt', at });
  }

  async function submissionView(uid, mid, iid){
    const at = location.hash;
    msgView('Loading…', { header:header(Object.assign(back('#/admin/u/' + uid, 'Back to the learner'), { ctx:'Admin', title:'Written drill' })) });
    let s;
    try { s = await rpc('course_admin_submission', { p_user:uid, p_module:mid, p_item:iid }); } catch(e){ return msgView(errText(e), { retry:true, at }); }
    const tasks = (s.tasks || []).map((t, i) => { const a = (s.answers || {})[String(i + 1)]; return '<li class="task"><span class="label">Task ' + (i + 1) + '</span><p>' + esc(t) + '</p>' +
      '<p class="ans' + (a && a.trim() ? '' : ' empty') + '">' + esc(a && a.trim() ? a : 'No answer') + '</p></li>'; }).join('');
    const hist = (s.history || []).map(h => '<li>' + esc({ submitted:'Submitted', needs_changes:'Returned', approved:'Approved' }[h.event] || h.event) + ' · ' + dateTime(h.at) + (h.comment ? ': ' + esc(h.comment) : '') + (h.audio ? ' (with a voice reply)' : '') + '</li>').join('');
    const canReview = s.status === 'submitted';
    mount(header(Object.assign(back('#/admin/u/' + uid, 'Back to the learner'), { ctx:'Admin · ' + s.name, title:'Written drill' })) +
      '<main id="main" class="col"><div class="page' + (canReview ? '' : '') + '">' +
        '<div class="stack" data-s="g6"><h1 data-s="h22">' + esc(s.name) + ': ' + esc(s.title) + '</h1><div class="row">' + statusChip(s.status) +
          '<span class="small muted">' + (s.lastSubmittedAt ? 'Sent ' + dateTime(s.lastSubmittedAt) : 'Not sent yet') + '</span></div></div>' +
        (s.filePath ? '<section class="card upload"><span class="label">File</span><div class="fname">' + IC.file + '<span>' + esc(s.fileName || 'File') + '</span></div><button class="btn line" type="button" data-act="open">Open the file</button></section>' : '') +
        '<section class="stack" aria-labelledby="ansH"><h2 class="sub" id="ansH">Their answers</h2><ol class="stack" data-s="list12">' + tasks + '</ol></section>' +
        '<section class="key" aria-labelledby="keyH"><span class="label o" id="keyH">Reviewer answer key</span><ul>' + (s.answerKey || []).map(k => '<li>' + esc(k) + '</li>').join('') + '</ul></section>' +
        (hist ? '<section class="stack"><h2 class="sub">History</h2><ul class="note" data-s="hist">' + hist + '</ul></section>' : '') +
        (canReview ? '<section class="card stack" aria-labelledby="revH"><h2 class="sub" id="revH">Your review</h2><label class="field-lbl" for="cmt">Comment (needed to return it; optional to approve)</label>' +
          '<textarea id="cmt" rows="4"></textarea>' +
          '<div class="row"><button class="btn line" type="button" data-act="draft">Atlas draft</button><span class="small muted" id="draftState" role="status">A suggestion only. Nothing is sent until you press a button below.</span></div>' +
          '<div class="stack" aria-labelledby="vcH"><span class="label" id="vcH">Voice reply (optional, up to 2 minutes)</span>' +
            '<div class="row"><button class="btn line" type="button" data-act="rec" id="recBtn">Record a voice reply</button><button class="link-btn" type="button" data-act="recdel" id="recDel" hidden>Remove the recording</button></div>' +
            '<p class="small muted" id="recState" role="status"></p><audio id="recPrev" controls preload="metadata" hidden></audio></div>' +
          '<p class="err" id="revErr" role="alert"></p>' +
          '<div class="row"><button class="btn line" type="button" data-act="ret">Return with comment</button><button class="btn orange" type="button" data-act="ok">Approve</button></div>' +
          '<p class="small muted">Keys: J opens the next drill waiting, K the one before.</p></section>'
          : '<p class="note">' + (s.status === 'approved' ? 'Approved. Nothing more to do.' : s.status === 'needs_changes' ? 'Returned. It comes back here when they submit again.' : 'They haven’t submitted this yet.') + '</p>') +
      '</div></main>', { title:'Written drill', at, acts:{
        open: async b => {
          b.setAttribute('aria-busy', 'true');
          const { data, error } = await db.storage.from('course').createSignedUrl(s.filePath, 600);
          b.removeAttribute('aria-busy');
          if (error || !data) return toast('Couldn’t open the file.');
          window.open(data.signedUrl, '_blank', 'noopener');
        },
        rec: b => toggleRec(b), recdel: () => clearRec(), draft: b => atlasDraft(b),
        ret: b => review(b, false), ok: b => review(b, true)
      } });
    loadQueue();

    // ---- Atlas draft (lane learn): Atlas reads the tasks, answers and answer key and suggests a verdict and a comment.
    // It only fills the comment box. The learner's name is not sent.
    async function atlasDraft(b){
      const say = t => { const el = $('draftState'); if (el) el.textContent = t; };
      b.setAttribute('aria-busy', 'true'); b.disabled = true; say('Reading the answers…');
      try {
        const { data:{ session } } = await db.auth.getSession();
        const r = await fetch('https://amr-roleplay.amrabdelgawad423.workers.dev/drill', { method:'POST', headers:{ Authorization:'Bearer ' + (session && session.access_token), 'Content-Type':'application/json' },
          body:JSON.stringify({ tasks:(s.tasks || []).map((t, i) => ({ task:String(t), answer:String((s.answers || {})[String(i + 1)] || '') })), key:(s.answerKey || []).map(String) }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) say(r.status === 404 ? 'Drafts are not set up yet.' : j.message || j.error || 'No draft came back. Try again.');
        else {
          const c = $('cmt'); if (!c) return;
          c.value = (c.value.trim() ? c.value.trim() + '\n\n' : '') + j.comment;
          say('Atlas suggests: ' + (j.verdict === 'approve' ? 'approve' : 'return it') + '. Check it against the answers and edit the comment.');
        }
      } catch (e) { say('No draft came back. Try again.'); }
      finally { b.removeAttribute('aria-busy'); b.disabled = false; }
    }

    // ---- voice reply (Round 54, E11): one recording per review, up to 2 minutes, kept here until it is sent or removed ----
    // Stored under course/feedback/<learner>/<module>/<item>/ (owner writes, the learner reads only their own).
    let voice = null, voiceUrl = '', tick = null;
    const MAX_S = 120;
    const setState = t => { const el = $('recState'); if (el) el.textContent = t; };
    function clearRec(){
      clearInterval(tick);
      if (voice && voice.rec && voice.rec.state === 'recording') { voice.rec.onstop = null; voice.rec.stop(); }
      if (voice && voice.stream) voice.stream.getTracks().forEach(t => t.stop());
      voice = null;
      if (voiceUrl) URL.revokeObjectURL(voiceUrl);
      voiceUrl = '';
      const p = $('recPrev'); if (p) { p.hidden = true; p.removeAttribute('src'); }
      const d = $('recDel'); if (d) d.hidden = true;
      const btn = $('recBtn'); if (btn) btn.textContent = 'Record a voice reply';
      setState('');
    }
    async function toggleRec(b){
      if (voice && voice.rec && voice.rec.state === 'recording') { voice.rec.stop(); return; }
      if (!navigator.mediaDevices || !window.MediaRecorder) { setState('This browser cannot record audio here. Use Chrome or Safari, or write the reply in the comment.'); return; }
      clearRec();
      let stream;
      try { stream = await navigator.mediaDevices.getUserMedia({ audio:true }); }
      catch(e){ setState('The microphone is blocked. Allow it in the browser settings to record.'); return; }
      const type = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find(t => window.MediaRecorder.isTypeSupported(t)) || '';
      const rec = type ? new MediaRecorder(stream, { mimeType:type }) : new MediaRecorder(stream);
      const chunks = [], started = Date.now();
      voice = { rec, stream, blob:null };
      rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
      rec.onstop = () => {
        clearInterval(tick);
        stream.getTracks().forEach(t => t.stop());
        const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
        if (voice) { voice.blob = blob; voice.rec = null; }
        voiceUrl = URL.createObjectURL(blob);
        const p = $('recPrev'); if (p) { p.src = voiceUrl; p.hidden = false; }
        const d = $('recDel'); if (d) d.hidden = false;
        b.textContent = 'Record again';
        setState('Recorded ' + clock((Date.now() - started) / 1000) + '. Listen before you send.');
      };
      rec.start(1000);
      b.textContent = 'Stop recording';
      tick = setInterval(() => {
        const el = (Date.now() - started) / 1000;
        setState('Recording ' + clock(el) + ' of ' + clock(MAX_S));
        if (el >= MAX_S && rec.state === 'recording') rec.stop();
      }, 500);
    }
    async function review(b, approve){
      const c = $('cmt').value.trim();
      if (!approve && !c) { $('revErr').textContent = 'Add a comment so they know what to fix.'; $('cmt').focus(); return; }
      if (voice && voice.rec) { $('revErr').textContent = 'Stop the recording first.'; return; }
      b.setAttribute('aria-busy', 'true');
      let audio = null, uploading = false;
      try {
        if (voice && voice.blob) {
          const ext = /ogg/.test(voice.blob.type) ? 'ogg' : /mp4/.test(voice.blob.type) ? 'm4a' : 'webm';
          audio = 'feedback/' + uid + '/' + mid + '/' + iid + '/' + Date.now() + '.' + ext;
          uploading = true;
          const up = await db.storage.from('course').upload(audio, voice.blob, { contentType: voice.blob.type || 'audio/webm' });
          uploading = false;
          if (up.error) throw up.error;
          try { await rpc('course_review_voice', { p_user:uid, p_module:mid, p_item:iid, p_approve:approve, p_comment:c || null, p_audio:audio }); }
          catch(err){ await db.storage.from('course').remove([audio]).catch(() => {}); throw err; }
        } else {
          await rpc('course_review', { p_user:uid, p_module:mid, p_item:iid, p_approve:approve, p_comment:c || null });
        }
      }
      catch(e){ b.removeAttribute('aria-busy'); $('revErr').textContent = uploading ? 'Could not save the voice reply. Try again.' : errText(e); return; }
      clearRec();
      toast(approve ? 'Approved' : 'Returned with your comment');
      submissionView(uid, mid, iid);
    }
  }

  // ---------- add a module ----------
  let added = null; // result of course_add_module
  function addView(){
    mount(header(Object.assign(back('#/admin', 'Back to admin'), { ctx:'Admin', title:'Add a module' })) +
      '<main id="main" class="col"><div class="page">' +
        '<h1 class="display">Add a module</h1>' +
        '<p class="lead">Upload a module file (module-N.json, same format as Module 1). Uploading a module that’s already here replaces its content; learners keep their progress.</p>' +
        '<section class="drop" aria-labelledby="s1"><span class="label" id="s1">Step 1 · Module file</span>' +
          '<label class="btn line"><input type="file" class="vh" id="jsonFile" accept=".json,application/json">Choose module-N.json</label>' +
          '<div id="jsonInfo"></div><p class="err" id="jsonErr" role="alert"></p></section>' +
        '<section class="drop" aria-labelledby="s2" id="imgStep"' + (added ? '' : ' hidden') + '><span class="label" id="s2">Step 2 · Images</span>' +
          '<p class="note">Choose the thumbnails and guide pages together. They’re matched by file name.</p>' +
          '<label class="btn line"><input type="file" class="vh" id="imgFiles" accept="image/*" multiple>Choose images</label>' +
          '<p class="save-state" id="imgState" aria-live="polite"></p><ul class="img-list" id="imgList"></ul></section>' +
      '</div></main>', { title:'Add a module' });
    let file = null;
    $('jsonFile').addEventListener('change', async ev => {
      const f = ev.target.files[0]; if (!f) return;
      $('jsonErr').textContent = ''; $('jsonInfo').innerHTML = '';
      try { file = JSON.parse(await f.text()); } catch(e){ $('jsonErr').textContent = 'That file isn’t valid JSON.'; return; }
      const mods = (file && file.course && file.course.modules) || [];
      if (!mods.length) { $('jsonErr').textContent = 'That file has no modules in it (it needs course.modules).'; return; }
      const count = m => { let l = 0, q = 0; (function w(a){ (a || []).forEach(i => { if (i.type === 'lesson') l++; if (i.quiz) q += (i.quiz.questions || []).length; w(i.items); }); })(m.items); return [l, q]; };
      $('jsonInfo').innerHTML = '<ul class="img-list">' + mods.map(m => { const [l, q] = count(m), here = A.S.modules.find(x => x.id === m.id); return '<li><span>Module ' + esc(m.number) + ': ' + esc(m.title) + '</span><span class="muted">' + l + ' lessons · ' + q + ' questions' + (here ? ' · replaces' : ' · new') + '</span></li>'; }).join('') + '</ul>' +
        '<button class="btn orange" type="button" id="addBtn">Add ' + (mods.length === 1 ? 'Module ' + esc(mods[0].number) : plural(mods.length, 'module')) + '</button>';
      $('addBtn').addEventListener('click', async () => {
        $('addBtn').setAttribute('aria-busy', 'true');
        try { added = await rpc('course_add_module', { p_file:file }); }
        catch(e){ $('addBtn').removeAttribute('aria-busy'); $('jsonErr').textContent = (e.message || '').replace(/^course: /, 'Not added: ') || errText(e); return; }
        await A.loadState();
        toast('Module added');
        addView(); showImages();
      });
    });
    if (added) showImages();
  }
  async function showImages(){
    $('imgStep').hidden = false;
    const have = new Set();
    for (const m of added) for (const dir of ['', 'source-images']) {
      const { data } = await db.storage.from('course').list('content/' + m.id + (dir ? '/' + dir : ''), { limit:1000 });
      (data || []).filter(x => x.id).forEach(x => have.add(m.id + '/' + (dir ? dir + '/' : '') + x.name));
    }
    const need = added.flatMap(m => m.images.map(i => ({ mod:m.id, path:i, base:i.split('/').pop(), ok:have.has(m.id + '/' + i) })));
    const draw = () => {
      const missing = need.filter(n => !n.ok).length;
      $('imgState').textContent = missing ? missing + ' of ' + need.length + ' images still needed.' : 'All ' + need.length + ' images are uploaded.';
      $('imgList').innerHTML = need.map(n => '<li><span>' + esc(n.path) + '</span>' + (n.ok ? chip('Uploaded', 'ok') : chip('Missing')) + '</li>').join('');
    };
    draw();
    $('imgFiles').onchange = async ev => {
      const files = [...ev.target.files];
      let done = 0, skipped = [];
      for (const f of files) {
        const targets = need.filter(n => n.base === f.name);
        if (!targets.length) { skipped.push(f.name); continue; }
        for (const t of targets) {
          $('imgState').textContent = 'Uploading ' + f.name + '…';
          const { error } = await db.storage.from('course').upload('content/' + t.mod + '/' + t.path, f, { upsert:true, contentType:f.type || 'image/png' });
          if (!error) { t.ok = true; done++; }
        }
      }
      draw();
      toast(done + ' uploaded' + (skipped.length ? ', ' + skipped.length + ' not in this module' : ''));
    };
  }

  function route(parts){
    if (!parts.length) return homeView();
    if (parts[0] === 'add') return addView();
    if (parts[0] === 'missed') return missedView();
    if (parts[0] === 'certs') return certsView();
    if (parts[0] === 'u' && parts[1]) {
      if (parts[2] === 'a' && parts[3]) return attemptView(parts[1], parts[3]);
      if (parts[2] === 's' && parts[4]) return submissionView(parts[1], parts[3], parts[4]);
      return learnerView(parts[1]);
    }
    homeView();
  }

  window.CourseAdmin = { route, waiting };
})();
