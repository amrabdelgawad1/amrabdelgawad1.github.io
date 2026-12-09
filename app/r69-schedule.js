// Round 69 of the Portal Master Feature Plan, item CB9 only (Dec 9 2026): scheduled publishing in the course builder.
// Beside "Publish module", "Publish on a date" saves a frozen copy of the draft (exactly what Publish would send) with a
// date and time. Every 10 minutes the database publishes what is due (Acquisitions in the database itself, Marketing and
// Psychology through the course-scheduled-publish edge function) and rings Amr's bell. Edits made after scheduling are
// not part of it: they stay as a draft, and "Schedule again" replaces the saved copy.
// Database: course_schedule (owner read), course_schedule_add(), course_schedule_cancel(), private.course_schedule_tick().
(function(){
  'use strict';
  const PX = window.PX, CB = window.CourseBuilder; if (!PX || !CB || !CB.api) return;
  const { T, esc, safe, pill } = PX;
  const API = CB.api, db = () => T().db;
  const toast = t => { if (T().toast) T().toast(t); };
  const when = at => window.PortalUI ? window.PortalUI.when(at, { zone:false }) :
    new Date(at).toLocaleString('en-US', { weekday:'short', month:'short', day:'numeric', hour:'numeric', minute:'2-digit', hour12:true });
  const pad = n => String(n).padStart(2, '0');
  const localInput = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  const waiting = {};   // course:module -> schedule row

  async function loadWaiting(course, mid){
    const r = await safe(db().from('course_schedule').select('id,run_at,created_at,status,error,done_at').eq('course', course).eq('module_id', mid).order('id', { ascending:false }).limit(3));
    const rows = r.data || [];
    waiting[course + ':' + mid] = { now:rows.find(x => x.status === 'waiting' || x.status === 'running') || null, last:rows.find(x => x.status === 'done' || x.status === 'failed') || null };
    return waiting[course + ':' + mid];
  }
  async function packageOf(){
    const S = API.S, c = API.A(), w = S.w, mid = S.mid, course = S.course;
    const content = course === 'mkt' ? API.clone(w) : (c.strip ? c.strip(w) : API.clone(w));
    const pkg = { content, number:course === 'mkt' ? (w.en && w.en.n) : course === 'psy' ? w.num : w.number };
    if (course === 'acq') {
      const rows = []; Object.keys(w._diagrams || {}).forEach(item => (w._diagrams[item] || []).forEach((spec, i) => rows.push({ item_id:item, position:i + 1, spec })));
      if (!API.same(w._diagrams || {}, (S.live && S.live._diagrams) || {})) pkg.diagrams = rows;
      if (w._states && Object.keys(w._states).length) pkg.states = w._states;
    }
    if (c.canHide) pkg.shelf = (w._hidden || []).map(h => ({ item_id:h.item.id, after_id:h.after, item:h.item }));
    try { pkg.revoice = (await API.markRevoiceRows(mid, S.live, w)).map(x => ({ item_id:x.item_id, lang:x.lang, lines:x.lines })); } catch(e) { pkg.revoice = []; }
    return pkg;
  }

  function boxHtml(st, isDraft){
    const now = st && st.now, last = st && st.last;
    const min = new Date(Date.now() + 10 * 60000), def = new Date(Date.now() + 864e5); def.setHours(9, 0, 0, 0);
    return '<div class="r69-box" id="r69Box">' +
      (now ? '<p class="r69-on">' + pill(now.status === 'running' ? 'Publishing now' : 'Scheduled', 'ok') + ' <b>Goes live ' + esc(when(now.run_at)) + '</b><br><small>Saved ' + esc(when(now.created_at)) +
          '. Edits you make after that are not included; press Schedule again to include them.</small></p>' : '') +
      (!now && last && last.status === 'failed' ? '<p class="r69-bad">' + pill('Scheduled publish failed', 'no') + ' <small>' + esc(when(last.done_at)) + ': ' + esc(last.error || '') + '</small></p>' : '') +
      (!now && last && last.status === 'done' && Date.now() - new Date(last.done_at) < 3 * 864e5 ? '<p class="r69-ok">' + pill('Published on schedule', 'ok') + ' <small>' + esc(when(last.done_at)) + '</small></p>' : '') +
      (isDraft ? '<div class="r69-form" hidden><label class="sc-f px-inline">Publish on<input type="datetime-local" data-r69="at" min="' + localInput(min) + '" value="' + localInput(def) + '"></label>' +
          '<span class="r69-when" data-r69="echo"></span><button type="button" class="p-btn" data-r69="save">' + (now ? 'Schedule again' : 'Schedule') + '</button><button type="button" class="p-btn is-ghost" data-r69="hide">Not now</button></div>' : '') +
      '<div class="cb-row">' + (isDraft ? '<button type="button" class="p-btn is-ghost" data-r69="open">' + (now ? 'Change the date' : 'Publish on a date') + '</button>' : '') +
        (now && now.status === 'waiting' ? '<button type="button" class="p-btn is-ghost" data-r69="cancel" data-id="' + esc(now.id) + '">Cancel the schedule</button>' : '') + '</div></div>';
  }
  function echo(box){
    const i = box.querySelector('[data-r69="at"]'), o = box.querySelector('[data-r69="echo"]'); if (!i || !o) return;
    const d = i.value ? new Date(i.value) : null; o.textContent = d && !isNaN(d) ? when(d.toISOString()) + ' (your time)' : '';
  }
  async function place(ctx, body){
    if (!ctx.module || ctx.lesson) return;
    const bars = body.querySelectorAll('.cb-pub'); if (!bars.length) return;
    const st = await loadWaiting(ctx.course, ctx.module);
    if (API.S.mid !== ctx.module) return;
    bars.forEach(bar => {
      const old = bar.parentElement.querySelector('.r69-box'); if (old) old.remove();
      bar.insertAdjacentHTML('afterend', boxHtml(st, API.isDraft(ctx.module)));
      const box = bar.nextElementSibling;
      if (box && box.classList.contains('r69-box')) {
        // listeners sit on the box itself, so the builder's own click handler on the page body cannot get in the way
        box.addEventListener('click', e => { e.stopPropagation(); onClick(e).catch(err => toast('Schedule: ' + ((err && err.message) || 'try again.'))); });
        box.addEventListener('input', e => { if (e.target.dataset && e.target.dataset.r69 === 'at') echo(box); });
      }
    });
  }
  async function onClick(e){
    const t = e.target.closest('[data-r69]'); if (!t || t.tagName === 'INPUT') return;
    const box = t.closest('.r69-box'), form = box.querySelector('.r69-form'), S = API.S;
    if (t.dataset.r69 === 'open') { form.hidden = false; echo(box); t.hidden = true; box.querySelector('[data-r69="at"]').focus(); return; }
    if (t.dataset.r69 === 'hide') { form.hidden = true; const o = box.querySelector('[data-r69="open"]'); if (o) o.hidden = false; return; }
    if (t.dataset.r69 === 'cancel') {
      if (t.dataset.sure !== '1') { t.dataset.sure = '1'; t.textContent = 'Sure? Cancel it'; return; }
      t.disabled = true; const r = await safe(db().rpc('course_schedule_cancel', { p_id:+t.dataset.id }));
      if (r.error) { t.disabled = false; return toast('Not cancelled: ' + r.error.message); }
      toast('Schedule cancelled. Your draft stays as it is.'); return place(API.ctx(), S.body);
    }
    if (t.dataset.r69 === 'save') {
      const v = box.querySelector('[data-r69="at"]').value, d = v ? new Date(v) : null;
      if (!d || isNaN(d)) return toast('Pick a date and time.');
      if (d < new Date(Date.now() + 5 * 60000)) return toast('Pick a time at least 5 minutes from now.');
      t.disabled = true; t.textContent = 'Saving…';
      try {
        await API.flush();
        const pkg = await packageOf();
        const r = await safe(db().rpc('course_schedule_add', { p_course:S.course, p_module:S.mid, p_run_at:d.toISOString(), p_package:pkg }));
        if (r.error) throw r.error;
        toast('Scheduled for ' + when(d.toISOString()) + '. It goes live within 10 minutes of that time and your bell rings.');
        place(API.ctx(), S.body);
      } catch(err) { t.disabled = false; t.textContent = 'Schedule'; toast('Not scheduled: ' + String((err && err.message) || 'try again.').replace(/^course: /, '')); }
    }
  }
  const prev = CB.hooks.afterDraw;
  CB.hooks.afterDraw = (ctx, body) => {
    if (prev) try { prev(ctx, body); } catch(e) { console.warn('builder hook', e); }
    place(ctx, body).catch(e => console.warn('r69', e));
  };
})();
