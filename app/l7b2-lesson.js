// Lane 7 batch 2: under every lesson, "How hard was this lesson?" and an "I’m stuck" button.
// It rides on LessonQA.mount like lesson-rate.js (which loads this file), so it shows in every course player.
// The difficulty goes to learn_difficulty (own rows; Amr sees the hardest lessons in Study club). "I’m stuck" sends the
// chosen spot to Lesson questions through lesson_question_ask, so Amr's answer comes back the usual way.
(function(){
  'use strict';
  const QA = window.LessonQA; if (!QA || QA.__l7) return;
  QA.__l7 = true;
  const W = {
    hard:['How hard was this lesson?', 'ما مدى صعوبة هذا الدرس؟'], l1:['Easy', 'سهل'], l2:['Just right', 'مناسب'], l3:['Hard', 'صعب'],
    saved:['Saved.', 'تم الحفظ.'], failed:['Couldn’t save it. Try again.', 'تعذّر الحفظ. حاول مرة أخرى.'],
    stuck:['I’m stuck', 'أنا متعثّر'], where:['Where are you stuck?', 'أين تعثّرت؟'], whole:['The whole lesson', 'الدرس كله'],
    more:['What is unclear? (optional)', 'ما غير الواضح؟ (اختياري)'], send:['Send to Amr', 'أرسل إلى عمرو'],
    sent:['Sent. You’ll get a bell when Amr answers.', 'تم الإرسال. سيصلك تنبيه عندما يجيب عمرو.'], at:['I’m stuck at:', 'أنا متعثّر عند:']
  };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const orig = QA.mount;
  QA.mount = function(box, o){
    const r = orig.apply(this, arguments);
    try { extra(box, o || {}); } catch (e) { console.warn('lesson extras', e); }
    return r;
  };
  async function extra(box, o){
    if (!box || !box.parentNode || !o.db || !o.course || o.module == null || o.item == null) return;
    const ar = o.lang === 'ar' ? 1 : 0, w = k => W[k][ar];
    const s = await o.db.auth.getSession().then(x => x.data && x.data.session, () => null);
    if (!s || !box.isConnected) return;
    box.parentNode.querySelectorAll(':scope > .l7-lesson').forEach(x => x.remove());
    const uid = s.user.id, lesson = String(o.module) + '/' + String(o.item);
    const el = document.createElement('section');
    el.className = 'l7-lesson'; el.setAttribute('aria-label', w('hard')); if (ar) el.dir = 'rtl';
    el.innerHTML = '<div class="l7l-row"><span class="l7l-q">' + esc(w('hard')) + '</span>' + [1, 2, 3].map(n => '<button type="button" class="l7l-btn" data-level="' + n + '" aria-pressed="false">' + esc(w('l' + n)) + '</button>').join('') +
      (o.owner ? '' : '<button type="button" class="l7l-btn l7l-stuck" aria-expanded="false">' + esc(w('stuck')) + '</button>') + '</div>' +
      '<div class="l7l-form" hidden><label>' + esc(w('where')) + '<select></select></label><textarea rows="2" maxlength="1500" aria-label="' + esc(w('more')) + '" placeholder="' + esc(w('more')) + '"></textarea><button type="button" class="l7l-btn" data-send="1">' + esc(w('send')) + '</button></div>' +
      '<p class="l7l-msg" role="status"></p>';
    box.parentNode.insertBefore(el, box);
    const msg = el.querySelector('.l7l-msg'), form = el.querySelector('.l7l-form'), sel = el.querySelector('select');
    const paint = n => el.querySelectorAll('[data-level]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.level === n)));
    // the headings of the lesson on screen, not of the boxes under it
    const spots = () => {
      let root = box.parentElement;
      for (let i = 0; root && i < 3 && root !== document.body && root.querySelectorAll('h2,h3').length < 3; i++) root = root.parentElement;
      return root ? [...new Set([...root.querySelectorAll('h1,h2,h3')].filter(h => !h.closest('.lqa,.lr-box,.l7-lesson,nav')).map(h => h.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean))].slice(0, 40) : [];
    };
    el.onclick = async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.level) {
        const n = +b.dataset.level;
        const r = await o.db.from('learn_difficulty').upsert({ user_id:uid, course:o.course, lesson, title:String(o.title || '').slice(0, 160), level:n, updated_at:new Date().toISOString() }, { onConflict:'user_id,course,lesson' }).then(x => x, () => ({ error:{} }));
        if (!r.error) paint(n);
        msg.textContent = r.error ? w('failed') : w('saved');
      } else if (b.classList.contains('l7l-stuck')) {
        form.hidden = !form.hidden; b.setAttribute('aria-expanded', String(!form.hidden));
        if (!form.hidden) sel.innerHTML = '<option value="">' + esc(w('whole')) + '</option>' + spots().map(t => '<option>' + esc(t) + '</option>').join('');
      } else if (b.dataset.send) {
        b.disabled = true;
        const more = el.querySelector('textarea').value.trim();
        const r = await o.db.rpc('lesson_question_ask', { p_course:o.course, p_module:String(o.module), p_item:String(o.item), p_title:o.title || '', p_link:o.link || location.pathname + location.hash,
          p_body:w('at') + ' ' + (sel.value || w('whole')) + (more ? '\n' + more : '') }).then(x => x, () => ({ error:{} }));
        b.disabled = false;
        msg.textContent = r.error ? w('failed') : w('sent');
        if (!r.error) { form.hidden = true; el.querySelector('textarea').value = ''; orig.call(QA, box, o); }
      }
    };
    const mine = await o.db.from('learn_difficulty').select('level').eq('user_id', uid).eq('course', o.course).eq('lesson', lesson).maybeSingle().then(x => x, () => ({}));
    if (mine && mine.data) paint(mine.data.level);
  }
  if (!document.querySelector('link[href^="/app/l7b2-lesson.css"]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/app/l7b2-lesson.css?v=1'; document.head.appendChild(l); }
})();
