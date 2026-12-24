// Lane 7 batch 26: #alumni. Graduates see open jobs and the events Amr shares with them.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner, card, empty, failed, page, errText } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const when = t => new Date(t).toLocaleString('en-US', { weekday:'short', month:'short', day:'numeric', hour:'numeric', minute:'2-digit', hour12:true });
  const web = u => /^https:\/\//i.test(String(u || '').trim()) ? String(u).trim() : '';
  V.alumni = { title:'Graduate alumni', sec:'hub', async open(el, ok){
    const body = page(el, 'Learning', 'Graduate alumni', 'Jobs and events for people who hold a course certificate.');
    body.style.overflowWrap = 'anywhere';
    const db = T().db, owner = isOwner();
    const [ev, jb] = await Promise.all([safe(db.rpc('l7_alumni_events_list')), safe(db.rpc('talent_jobs_board'))]);
    if (ok && !ok()) return;
    if (ev.error || jb.error) { body.innerHTML = failed(ev.error || jb.error); return; }
    const d = ev.data || {}, board = jb.data || {};
    if (!owner && !d.graduate) { body.innerHTML = card('Opens with a certificate', '', empty('This page opens once you hold a current certificate from one of the courses.')); return; }
    const events = d.events || [], jobs = board.jobs || [];
    body.innerHTML = card('Events', '', (events.length ? events.map(w => '<article><h3 dir="auto">' + esc(w.title) + '</h3><p>' + esc(when(w.starts_at)) + '</p>' +
        (w.agenda ? '<p dir="auto">' + esc(w.agenda) + '</p>' : '') + (web(w.link) ? '<p><a href="' + esc(web(w.link)) + '" target="_blank" rel="noopener">Join link</a></p>' : '') +
        (owner ? '<p><button type="button" class="p-btn' + (w.shown ? ' is-ghost' : '') + '" data-ev="' + esc(w.id) + '" data-to="' + (w.shown ? '0' : '1') + '">' + (w.shown ? 'Hide from graduates' : 'Show to graduates') + '</button></p>' : '') + '</article>').join('')
        : empty('No upcoming events right now.')) + '<p role="status" data-msg></p>') +
      card('Jobs', '', jobs.length ? jobs.map(j => '<article><h3 dir="auto">' + esc(j.title) + '</h3><p dir="auto">' + [j.company, j.pay, j.hours, j.location].filter(Boolean).map(esc).join(' · ') + '</p></article>').join('') +
        '<p><a class="p-btn" href="#gradjobs">Open the job board</a></p>' : empty('No open jobs right now.'));
    body.onclick = async e => {
      const b = e.target.closest('[data-ev]'); if (!b) return;
      b.disabled = true;
      const r = await safe(db.rpc('l7_alumni_event_show', { p_id:+b.dataset.ev, p_show:b.dataset.to === '1' }));
      if (r.error) { b.disabled = false; body.querySelector('[data-msg]').textContent = errText(r, 'Couldn’t save. Try again.'); return; }
      V.alumni.open(el, ok);
    };
  } };
})();
