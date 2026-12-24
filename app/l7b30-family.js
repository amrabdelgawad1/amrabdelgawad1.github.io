// Lane 7 batch 30: parent courses and sub courses. #coursemap shows the tree (Amr sets it there); a course home
// says which course it belongs to and lists its sub courses. It only organises: who can open a course is unchanged.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner, card, empty, failed, f, opt, page, errText } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  function courses(){
    const lt = Object.values((window.LT1 && window.LT1.COURSES) || {}).map(c => ({ key:c.key, name:c.short || c.name, href:c.href }));
    const extra = (window.EXTRA_COURSES || []).map(c => ({ key:c.key, name:c.short || c.title, href:c.path }));
    const all = lt.concat(extra);
    return all.filter((c, i) => c.key && c.name && c.href && all.findIndex(x => x.key === c.key) === i);
  }
  // child key -> parent key, keeping one level only and only courses that still exist
  function links(rows, list){
    const known = new Set(list.map(c => c.key)), up = {};
    (rows || []).forEach(x => { if (x.parent && known.has(x.parent) && known.has(x.child)) up[x.child] = x.parent; });
    Object.keys(up).forEach(k => { if (up[up[k]]) delete up[k]; });
    return up;
  }
  window.L7B30 = { links };
  const link = c => '<a href="' + esc(c.href) + '">' + esc(c.name) + '</a>';
  const kids = (list, up, key) => list.filter(c => up[c.key] === key);
  const load = () => safe(db().from('l7_course_parents').select('child,parent'));

  V.coursemap = { title:'Courses by topic', sec:'hub', async open(el, ok){
    const body = page(el, 'Learning', 'Courses by topic', 'Big topics and the sub courses inside them.');
    body.style.overflowWrap = 'anywhere';
    const r = await load();
    if (ok && !ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    const list = courses(), up = links(r.data, list);
    const parents = list.filter(c => kids(list, up, c.key).length);
    body.innerHTML = (parents.length ? parents.map(p => card(p.name, '', '<p>' + link(p) + '</p><ul>' + kids(list, up, p.key).map(c => '<li>' + link(c) + '</li>').join('') + '</ul>')).join('')
        : card('Topics', '', empty('No course has sub courses yet.'))) +
      (isOwner() ? card('Set a parent course', 'only you', '<form class="px-form">' +
        f('Course', '<select name="child">' + list.map(c => opt(c.key, c.name)).join('') + '</select>') +
        f('Sits under', '<select name="parent">' + opt('', 'No parent') + list.map(c => opt(c.key, c.name)).join('') + '</select>') +
        '<button type="submit" class="p-btn">Save</button></form><p role="status" data-msg></p>') : '');
    const form = body.querySelector('form'); if (!form) return;
    const show = () => { form.elements.parent.value = up[form.elements.child.value] || ''; };
    form.elements.child.onchange = show; show();
    form.onsubmit = async e => {
      e.preventDefault();
      const child = form.elements.child.value, parent = form.elements.parent.value, msg = body.querySelector('[data-msg]');
      if (parent === child) { msg.textContent = 'A course can’t sit under itself.'; return; }
      if (parent && up[parent]) { msg.textContent = 'That course is already a sub course. Pick a top course.'; return; }
      if (parent && kids(list, up, child).length) { msg.textContent = 'This course has sub courses of its own. Move them first.'; return; }
      const w = await safe(db().from('l7_course_parents').upsert({ child, parent }, { onConflict:'child' }));
      if (w.error) { msg.textContent = errText(w, 'Couldn’t save. Try again.'); return; }
      V.coursemap.open(el, ok);
    };
  } };

  const home = V.coursehome;
  if (home) {
    const orig = home.open;
    home.open = async function(el, ok){
      await orig.apply(this, arguments);
      const lt = (window.LT1 && window.LT1.COURSES) || {}, id = location.hash.split('/')[1] || 'acq', key = (lt[id] || lt.acq || {}).key;
      const r = await load();
      const body = el.querySelector('.px-body');
      if (r.error || !key || !body || (ok && !ok())) return;
      const list = courses(), up = links(r.data, list), below = kids(list, up, key), top = list.find(c => c.key === up[key]);
      if (!top && !below.length) return;
      body.querySelectorAll('[data-family]').forEach(x => x.remove());
      const box = document.createElement('div'); box.dataset.family = '1';
      box.innerHTML = card(top ? 'Part of' : 'Sub courses', '', top ? '<p>' + link(top) + '</p>' : '<ul>' + below.map(c => '<li>' + link(c) + '</li>').join('') + '</ul>');
      body.prepend(box);
    };
  }
})();
