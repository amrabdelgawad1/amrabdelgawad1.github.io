// Lane 7 batch 22: learning path progress on the rep profile (Person file). Amr only; rides on R40.profile.
(function(){
  'use strict';
  const PX = window.PX, R = window.R40; if (!PX || !R || R.__l7b22) return;
  R.__l7b22 = true;
  const { T, esc, safe, isOwner, plural, pill } = PX;
  const courseName = key => {
    const c = Object.values((window.LT1 && window.LT1.COURSES) || {}).concat(window.EXTRA_COURSES || []).find(x => x.key === key);
    return key === 'acq' ? 'The Acquisitions Playbook' : c ? (c.short || c.title || c.name) : key;
  };
  const orig = R.profile;
  R.profile = async function(host, id, name, db){
    await orig.apply(this, arguments);
    if (!isOwner() || !host || !id || !host.firstElementChild) return;
    const mine = host.firstElementChild;   // a newer person replaces this, and then nothing more is added
    const r = await safe((db || T().db).rpc('l7_rep_paths', { p_user:id }));
    if (!mine.isConnected || r.error) return;
    host.querySelectorAll('.l7pp').forEach(x => x.remove());
    const paths = r.data || [], el = document.createElement('section');
    el.className = 'p-card l7pp';
    el.innerHTML = '<h3>Learning paths</h3>' + (paths.length ? paths.map(p => {
      const done = p.steps.filter(s => s.done).length;
      return '<h4>' + esc(p.title) + ' ' + pill(done + ' of ' + p.steps.length + ' courses done', done === p.steps.length ? 'ok' : 'plain') + '</h4><ul>' + p.steps.map(s =>
        '<li>' + esc(courseName(s.course)) + ': ' + (s.done ? 'Done' : s.total ? esc(Math.min(s.passed, s.total)) + ' of ' + esc(plural(s.total, 'module')) + ' passed' : 'Not started') + '</li>').join('') + '</ul>';
    }).join('') : '<p class="p-empty">No learning path started yet.</p>');
    host.appendChild(el);
  };
})();
