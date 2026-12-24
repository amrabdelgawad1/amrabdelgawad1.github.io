// Lane 7 batch 18: "This lesson was updated" notes. Amr writes what changed under a lesson; everyone who can open
// the course sees it on that lesson for 60 days. Rides on LessonQA.mount like l7b2-lesson.js.
(function(){
  'use strict';
  const QA = window.LessonQA; if (!QA || QA.__l7b18) return;
  QA.__l7b18 = true;
  const W = {
    head:['This lesson was updated', 'تم تحديث هذا الدرس'], add:['Tell learners what changed', 'أخبر المتعلمين بما تغيّر'],
    en:['What changed (English)', 'ما الذي تغيّر (بالإنجليزية)'], ar:['What changed (Arabic, optional)', 'ما الذي تغيّر (بالعربية، اختياري)'],
    post:['Post note', 'نشر الملاحظة'], del:['Remove', 'إزالة'], sure:['Remove this note?', 'إزالة هذه الملاحظة؟'],
    failed:['Couldn’t save it. Try again.', 'تعذّر الحفظ. حاول مرة أخرى.']
  };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = '/app/l7b18-lesson.css?v=1'; document.head.appendChild(css);
  const orig = QA.mount;
  QA.mount = function(box, o){
    const r = orig.apply(this, arguments);
    try { show(box, o || {}); } catch (e) { console.warn('lesson updates', e); }
    return r;
  };
  async function show(box, o){
    if (!box || !box.parentNode || !o.db || !o.course || o.module == null || o.item == null) return;
    const ar = o.lang === 'ar' ? 1 : 0, w = k => W[k][ar], lesson = String(o.module) + '/' + String(o.item);
    const s = await o.db.auth.getSession().then(x => x.data && x.data.session, () => null);
    if (!s || !box.isConnected) return;
    const parent = box.parentNode;
    const load = () => {
      let q = o.db.from('l7_lesson_updates').select('id,note_en,note_ar,created_at').eq('course', o.course).eq('lesson', lesson);
      if (!o.owner) q = q.gte('created_at', new Date(Date.now() - 60 * 864e5).toISOString());
      return q.order('created_at', { ascending:false }).limit(5);
    };
    const first = await load();
    if (first.error || !box.isConnected) return;
    parent.querySelectorAll(':scope > .l7u').forEach(x => x.remove());
    if (!o.owner && !(first.data || []).length) return;
    const el = document.createElement('section');
    el.className = 'l7u'; if (ar) el.dir = 'rtl';
    el.innerHTML = '<div class="l7u-list"></div>' + (o.owner ? '<details><summary>' + esc(w('add')) + '</summary><form><label>' + esc(w('en')) + '<textarea name="en" rows="2" maxlength="600" required></textarea></label>' +
      '<label>' + esc(w('ar')) + '<textarea name="ar" rows="2" maxlength="600" dir="rtl"></textarea></label><button type="submit">' + esc(w('post')) + '</button></form></details>' : '') + '<p class="l7u-msg" role="status"></p>';
    parent.insertBefore(el, box);
    const list = el.querySelector('.l7u-list'), msg = el.querySelector('.l7u-msg');
    const day = d => new Date(d).toLocaleDateString(ar ? 'ar-EG' : 'en-US', { month:'short', day:'numeric', year:'numeric' });
    const paint = rows => {
      list.innerHTML = rows.length ? '<h3>' + esc(w('head')) + '</h3><ul>' + rows.map(n => '<li><span class="l7u-day">' + esc(day(n.created_at)) + '</span> <span dir="auto">' + esc(ar && n.note_ar ? n.note_ar : n.note_en) + '</span>' +
        (o.owner ? ' <button type="button" data-del="' + esc(n.id) + '">' + esc(w('del')) + '</button>' : '') + '</li>').join('') + '</ul>' : '';
    };
    paint(first.data || []);
    const again = async r => {
      if (r.error) { msg.textContent = w('failed'); return false; }
      msg.textContent = ''; const n = await load(); if (!n.error) paint(n.data || []); return true;
    };
    el.onclick = async e => {
      const b = e.target.closest('[data-del]'); if (!b || !window.confirm(w('sure'))) return;
      await again(await o.db.from('l7_lesson_updates').delete().eq('id', b.dataset.del));
    };
    const form = el.querySelector('form');
    if (form) form.onsubmit = async e => {
      e.preventDefault();
      const en = form.elements.en.value.trim(), t = form.elements.ar.value.trim(), btn = form.querySelector('button');
      if (!en) return;
      btn.disabled = true;
      if (await again(await o.db.from('l7_lesson_updates').insert({ course:o.course, lesson, note_en:en, note_ar:t || null }))) form.reset();
      btn.disabled = false;
    };
  }
})();
