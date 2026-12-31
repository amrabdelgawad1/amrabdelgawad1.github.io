// Round W1 (idea 100, Dec 15 2026): "Rate this lesson" under every lesson, in every course player.
// It rides on LessonQA.mount (lesson-qa.js), so it shows wherever the lesson questions box shows, just above it:
// /course (Acquisitions), /app/course (Marketing), /app/psychology, /app/dispo, /app/own, /app/cold, /app/lead.
// One rating per person per lesson (1 to 5 stars and an optional note), saved in w1_lesson_ratings (own rows only).
// Amr reads them in the portal under Content checks (#contentqa), lowest rated first.
(function(){
  'use strict';
  // Dec 30 2026: the star rating is hidden to keep the end of a lesson clear (lesson-end.js). Remove this return to show it again.
  return;
  const QA = window.LessonQA; if (!QA || QA.__rate) return;
  QA.__rate = true;
  const W = {
    head:['Rate this lesson', 'قيّم هذا الدرس'], note:['How useful was it? Your rating helps Amr fix the weak spots.', 'ما مدى فائدته؟ تقييمك يساعد عمرو على تحسين الأجزاء الضعيفة.'],
    ph:['What would make it better? (optional)', 'ما الذي يجعله أفضل؟ (اختياري)'], save:['Save', 'احفظ'], saved:['Thanks, saved.', 'شكراً، تم الحفظ.'],
    failed:['Couldn’t save it. Try again.', 'تعذّر الحفظ. حاول مرة أخرى.'], star:['star', 'نجمة'], stars:['stars', 'نجوم']
  };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const orig = QA.mount;
  QA.mount = function(box, o){
    const r = orig.apply(this, arguments);
    try { rate(box, o || {}); } catch (e) { console.warn('lesson rate', e); }
    return r;
  };
  async function rate(box, o){
    if (!box || !box.parentNode || !o.db || !o.course || o.module == null || o.item == null) return;
    const ar = o.lang === 'ar' ? 1 : 0, w = k => W[k][ar];
    const old = box.previousElementSibling; if (old && old.classList.contains('lr-box')) old.remove();
    const s = await o.db.auth.getSession().then(x => x.data && x.data.session, () => null);
    if (!s) return;
    const uid = s.user.id, lesson = String(o.module) + '/' + String(o.item);
    const el = document.createElement('section');
    el.className = 'lr-box'; el.setAttribute('aria-label', w('head'));
    el.innerHTML = '<h3 class="lr-h">' + esc(w('head')) + '</h3><p class="lr-note">' + esc(w('note')) + '</p>' +
      '<div class="lr-stars" role="radiogroup" aria-label="' + esc(w('head')) + '">' + [1, 2, 3, 4, 5].map(n => '<button type="button" class="lr-star" role="radio" aria-checked="false" data-n="' + n + '" aria-label="' + n + ' ' + esc(n === 1 ? w('star') : w('stars')) + '">★</button>').join('') + '</div>' +
      '<div class="lr-more" hidden><textarea class="lr-text" rows="2" maxlength="600" aria-label="' + esc(w('ph')) + '" placeholder="' + esc(w('ph')) + '"></textarea><button type="button" class="lr-save">' + esc(w('save')) + '</button></div><p class="lr-msg" role="status" aria-live="polite"></p>';
    box.parentNode.insertBefore(el, box);
    let stars = 0;
    const btns = [...el.querySelectorAll('.lr-star')], more = el.querySelector('.lr-more'), txt = el.querySelector('.lr-text'), msg = el.querySelector('.lr-msg');
    const paint = () => btns.forEach(b => { const on = +b.dataset.n <= stars; b.classList.toggle('is-on', on); b.setAttribute('aria-checked', String(+b.dataset.n === stars)); });
    const save = async () => {
      if (!stars) return;
      msg.textContent = '';
      const row = { user_id:uid, course:o.course, lesson, title:String(o.title || '').slice(0, 160), stars, comment:txt.value.trim().slice(0, 600) || null, updated_at:new Date().toISOString() };
      const r = await o.db.from('w1_lesson_ratings').upsert(row, { onConflict:'user_id,course,lesson' }).then(x => x, () => ({ error:{} }));
      msg.textContent = r.error ? w('failed') : w('saved');
    };
    btns.forEach(b => {
      b.onclick = () => { stars = +b.dataset.n; paint(); more.hidden = false; save(); };
      b.onkeydown = e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); const n = Math.min(5, Math.max(1, (stars || 0) + ((e.key === 'ArrowRight') !== ar ? 1 : -1))); stars = n; paint(); btns[n - 1].focus(); more.hidden = false; } };
    });
    el.querySelector('.lr-save').onclick = save;
    const mine = await o.db.from('w1_lesson_ratings').select('stars,comment').eq('user_id', uid).eq('course', o.course).eq('lesson', lesson).maybeSingle().then(x => x, () => ({}));
    if (mine && mine.data) { stars = mine.data.stars || 0; txt.value = mine.data.comment || ''; paint(); more.hidden = false; }
  }
  // the box's look lives in /lesson-rate.css (a file, so pages without inline styles in their CSP still get it)
  if (!document.querySelector('link[href^="/lesson-rate.css"]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/lesson-rate.css?v=1'; document.head.appendChild(l); }
})();
// The end of a lesson: Up next card, Ask panel, "Was it clear?" (lesson-end.js). It replaces the difficulty and "I’m stuck"
// box (/app/l7b2-lesson.js, kept in the repo but no longer loaded).
(function(){ const s = document.createElement('script'); s.src = '/lesson-end.js?v=1'; document.head.appendChild(s); })();
// Lane 7: Listen, Print lesson and video speed on every lesson.
(function(){ const s = document.createElement('script'); s.src = '/app/l7b3-lesson.js?v=3'; document.head.appendChild(s); })();
// Lane 7: floating mini player for lesson videos.
(function(){ const s = document.createElement('script'); s.src = '/app/l7b6-player.js?v=1'; document.head.appendChild(s); })();
// Lane 7: transcript download under lesson videos.
(function(){ const s = document.createElement('script'); s.src = '/app/l7b9-transcript.js?v=1'; document.head.appendChild(s); })();
// Lane 7: video notes and key term flip cards on lessons.
(function(){ const s = document.createElement('script'); s.src = '/app/l7b11-lesson.js?v=4'; document.head.appendChild(s); })();
// Lane 7: "This lesson was updated" notes.
(function(){ const s = document.createElement('script'); s.src = '/app/l7b18-lesson.js?v=1'; document.head.appendChild(s); })();
