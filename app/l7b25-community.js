// Lane 7 batch 25: #coursechannels (Amr). Opens one community channel in Messages for a course; members follow course access.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner, card, empty, failed, pill, table, tr, page, errText, plural } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  function courses(){
    const lt = Object.values((window.LT1 && window.LT1.COURSES) || {}).map(c => ({ key:c.key, name:c.short || c.title || c.name }));
    const extra = (window.EXTRA_COURSES || []).map(c => ({ key:c.key, name:c.short || c.title }));
    const all = [{ key:'course', name:'Acquisitions' }].concat(lt, extra);
    return all.filter((c, i) => c.key && c.name && c.key !== 'acq' && all.findIndex(x => x.key === c.key) === i);
  }
  V.coursechannels = { title:'Course communities', sec:'owner', async open(el, ok){
    const body = page(el, 'Learning', 'Course communities', 'A channel in Messages for each course. Everyone who can open the course is added.');
    if (!isOwner()) { body.innerHTML = card('Course communities', '', empty('This page is Amr’s.')); return; }
    const db = T().db;
    const [map, mem] = await Promise.all([safe(db.from('l7_course_channels').select('course,channel_id')), safe(db.from('portal_channel_members').select('channel_id'))]);
    if (ok && !ok()) return;
    if (map.error || mem.error) { body.innerHTML = failed(map.error || mem.error); return; }
    const has = {}, n = {};
    (map.data || []).forEach(x => has[x.course] = x.channel_id);
    (mem.data || []).forEach(x => n[x.channel_id] = (n[x.channel_id] || 0) + 1);
    body.innerHTML = card('Courses', '', '<div style="overflow-wrap:anywhere">' + table(['Course', 'Channel', ''], courses().map(c => tr([
      esc(c.name), has[c.key] ? pill(plural(n[has[c.key]] || 0, 'member'), 'ok') : pill('Not opened', 'plain'),
      '<button type="button" class="p-btn' + (has[c.key] ? ' is-ghost' : '') + '" data-key="' + esc(c.key) + '">' + (has[c.key] ? 'Update members' : 'Open channel') + '</button>']))) + '</div><p><a href="#messages">Go to Messages</a></p><p role="status" data-msg></p>');
    body.onclick = async e => {
      const b = e.target.closest('[data-key]'); if (!b) return;
      const c = courses().find(x => x.key === b.dataset.key); b.disabled = true;
      const r = await safe(db.rpc('l7_course_channel', { p_course:c.key, p_name:c.name }));
      if (r.error) { b.disabled = false; body.querySelector('[data-msg]').textContent = errText(r, 'Couldn’t save. Try again.'); return; }
      V.coursechannels.open(el, ok);
    };
  } };
})();
