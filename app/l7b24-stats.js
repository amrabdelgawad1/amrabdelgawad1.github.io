// Lane 7 batch 24: #lessonstats (Amr). For each lesson of a course: who has worked in it, how hard it was rated, and its questions.
(function(){
  'use strict';
  const PX = window.PX, K = window.L8K; if (!PX || !K) return;
  const { T, esc, safe, isOwner, card, empty, failed, f, opt, table, tr, page } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const S = { course:'' };
  function courses(){
    const lt = (window.LT1 && window.LT1.COURSES) || {};
    const base = Object.keys(lt).filter(id => lt[id].player && id !== 'psy').map(id => ({ id, key:lt[id].key, name:lt[id].short }));
    return base.concat((window.EXTRA_COURSES || []).filter(c => !base.some(b => b.key === c.key)).map(c => ({ id:c.key, key:c.key, name:c.short || c.title })));
  }
  V.lessonstats = { title:'Lesson numbers', sec:'owner', async open(el, ok){
    const body = page(el, 'Learning', 'Lesson numbers', 'Who has worked in each lesson, how hard they rated it, and what they asked.');
    if (!isOwner()) { body.innerHTML = card('Lesson numbers', '', empty('This page is Amr’s.')); return; }
    const list = courses();
    if (!list.some(c => c.id === S.course)) S.course = (list[0] || {}).id;
    const cur = list.find(c => c.id === S.course) || {};
    body.innerHTML = '<div class="px-form">' + f('Course', '<select data-course>' + list.map(c => opt(c.id, c.name, c.id === S.course)).join('') + '</select>') + '</div><div data-out><p class="p-loading">Loading…</p></div>';
    body.querySelector('[data-course]').onchange = e => { S.course = e.target.value; V.lessonstats.open(el, ok); };
    const out = body.querySelector('[data-out]');
    const [C, r] = await Promise.all([K.content(cur.id).catch(() => null), safe(T().db.rpc('l7_lesson_stats', { p_course:cur.id, p_key:cur.key }))]);
    if ((ok && !ok()) || cur.id !== S.course || !out.isConnected) return;
    if (r.error) { out.innerHTML = failed(r.error); return; }
    if (!C || !C.modules || Array.isArray(C.modules)) { out.innerHTML = card('Lesson numbers', '', empty('This course could not be read. Try again.')); return; }
    const d = r.data || {}, by = d.lessons || {};
    const rows = K.lessons(C).map(l => {
      const x = by[l.mid + '/' + (l.i + 1)] || {};
      return tr([esc(l.label), esc(l.title), esc(x.people || 0), x.ratings ? esc(Number(x.level).toFixed(1) + ' of 3 (' + x.ratings + ')') : '', esc(x.questions || 0), esc(x.waiting || 0)]);
    });
    out.innerHTML = card('By lesson', '', '<p>' + esc('People with saved progress in this course: ' + (d.learners || 0)) + '</p><div style="overflow-wrap:anywhere">' +
      table(['Lesson', 'Title', 'People', 'Difficulty', 'Questions', 'Waiting for you'], rows) + '</div>');
  } };
})();
