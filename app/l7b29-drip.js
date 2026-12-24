// Lane 7 batch 29: #coursedrip (Amr). For paid students: open one module every N days. The players read l7_my_drip.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner, card, empty, failed, table, tr, page, errText } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  function courses(){
    const lt = Object.values((window.LT1 && window.LT1.COURSES) || {}).map(c => ({ key:c.key, name:c.short || c.title || c.name }));
    const extra = (window.EXTRA_COURSES || []).map(c => ({ key:c.key, name:c.short || c.title }));
    const all = [{ key:'course', name:'Acquisitions' }].concat(lt, extra);
    return all.filter((c, i) => c.key && c.name && c.key !== 'acq' && all.findIndex(x => x.key === c.key) === i);
  }
  V.coursedrip = { title:'Module release for buyers', sec:'owner', async open(el, ok){
    const body = page(el, 'Learning', 'Module release for buyers', 'Students who buy a course get the first module at once, then one more every few days.');
    body.style.overflowWrap = 'anywhere';
    if (!isOwner()) { body.innerHTML = card('Module release for buyers', '', empty('This page is Amr’s.')); return; }
    const db = T().db;
    const r = await safe(db.from('l7_course_drip').select('course,every_days,since'));
    if (ok && !ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    const by = {}; (r.data || []).forEach(x => by[x.course] = x);
    body.innerHTML = card('Courses', '', table(['Course', 'Days between modules', ''], courses().map(c => tr([esc(c.name),
      '<input type="number" min="0" max="90" step="1" inputmode="numeric" style="width:6em" data-days="' + esc(c.key) + '" aria-label="' + esc(c.name + ': days between modules') + '" value="' + esc((by[c.key] || {}).every_days || 0) + '">',
      '<button type="button" class="p-btn" data-save="' + esc(c.key) + '">Save</button>']))) +
      '<p class="p-hint">0 turns it off. It applies to purchases opened after you turn it on. Team members and earlier buyers are not affected.</p><p role="status" data-msg></p>');
    body.onclick = async e => {
      const b = e.target.closest('[data-save]'); if (!b) return;
      const key = b.dataset.save, msg = body.querySelector('[data-msg]'), v = body.querySelector('[data-days="' + key + '"]').value.trim();
      if (!/^\d{1,2}$/.test(v) || +v > 90) { msg.textContent = 'Enter a number of days from 0 to 90.'; return; }
      const row = { course:key, every_days:+v }, old = by[key];
      if (!old || !old.every_days) row.since = new Date().toISOString();
      const w = await safe(db.from('l7_course_drip').upsert(row, { onConflict:'course' }));
      if (!w.error) by[key] = { ...old, ...row };
      msg.textContent = w.error ? errText(w, 'Couldn’t save. Try again.') : 'Saved.';
    };
  } };
})();
