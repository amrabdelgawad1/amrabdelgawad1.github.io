// lesson-end.js (Dec 30 2026): a tidy end of lesson in every course player.
// The lesson ends on one "Up next" card; "Ask" sits in the bottom bar and opens the questions (Atlas and Amr) in a panel;
// after "Mark complete" the bar asks "Was it clear?" once (saved in learn_difficulty: yes = 2, not really = 3).
// It rides on LessonQA.mount like the other lesson add-ons; lesson-rate.js loads this file.
(function(){
  'use strict';
  const QA = window.LessonQA; if (!QA || QA.__end) return;
  QA.__end = true;
  const W = {
    ask:['Ask', 'اسأل'], close:['Close', 'إغلاق'], next:['Up next', 'اللي بعده'], start:['Start', 'ابدأ'], quiz:['Quiz', 'اختبار'],
    clear:['Was it clear?', 'الدرس كان واضح؟'], yes:['Yes', 'أيوه'], no:['Not really', 'مش أوي'], thanks:['Thanks, saved.', 'تمام، اتحفظ.']
  };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const root = document.documentElement, pops = 'popover' in HTMLElement.prototype;
  const asked = new Set();   // lessons marked complete in this visit, so the question shows right after the click
  let cur = null, timer = 0;
  if (!document.querySelector('link[href^="/lesson-end.css"]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/lesson-end.css?v=1'; document.head.appendChild(l); }

  const bar = () => document.querySelector('.bar-foot.lesson-foot .col, #cpMain .cp-foot');
  const doneBtn = f => f.querySelector('[data-act="done"], #doneBtn, [data-got]');
  const isDone = b => !!b && (b.getAttribute('aria-pressed') === 'true' || b.classList.contains('ok'));

  function nextUp(f, w){
    // Acquisitions: the lesson's quiz comes next until it has been taken, then the next part
    const quiz = f.querySelector('a.btn.dark');
    if (quiz && /quiz/i.test(quiz.textContent) && !/retake/i.test(quiz.textContent)) return { href:quiz.getAttribute('href'), title:w('quiz') + ' ' + cur.o.item };
    let a = document.querySelector('.cl-pn a.nx');
    if (!a) a = f.querySelector('#nextBtn') || [...f.querySelectorAll(':scope > a.btn')].filter(x => f.lastElementChild === x)[0];
    if (!a) return null;
    const href = a.getAttribute('href');
    const side = document.querySelector('#cpSide a[href="' + CSS.escape(href) + '"]');
    const named = a.querySelector('b') || [...a.querySelectorAll('span')].pop() || side;
    const title = ((named || a).textContent || '').replace(/\s+/g, ' ').trim();
    return { href, title };
  }
  function place(){
    if (!cur || !cur.box.isConnected) return;
    const { box, o } = cur, ar = o.lang === 'ar', w = k => W[k][ar ? 1 : 0], f = bar(), host = box.parentNode;
    if (!f) return;
    // Ask, in the bar
    let ask = f.querySelector('.le-askbtn');
    if (pops && !ask) {
      ask = document.createElement('button'); ask.type = 'button'; ask.className = 'btn ghost line le-askbtn';
      ask.onclick = () => { try { cur.box.togglePopover(); } catch (e) {} };
      const before = f.querySelector(':scope > #nextBtn, :scope > a.btn.dark') || null;
      f.insertBefore(ask, before);
    }
    if (ask) {
      const c = box.querySelector('.lqa-count'), html = esc(w('ask')) + (c ? ' <span class="le-n">' + esc(c.textContent) + '</span>' : '');
      if (ask.innerHTML !== html) ask.innerHTML = html;
    }
    // Up next, at the end of the lesson
    const n = nextUp(f, w);
    let card = host.querySelector(':scope > .le-next');
    if (n && n.href) {
      if (!card) {
        card = document.createElement('a'); card.className = 'le-next';
        const foot = host.querySelector(':scope > .cp-foot');
        if (foot) host.insertBefore(card, foot); else host.appendChild(card);
      }
      if (ar) card.dir = 'rtl';
      if (card.getAttribute('href') !== n.href) card.setAttribute('href', n.href);
      const html = '<span class="le-t"><small>' + esc(w('next')) + '</small><b>' + esc(n.title) + '</b></span><span class="le-go">' + esc(w('start')) + '</span>';
      if (card.innerHTML !== html) card.innerHTML = html;
    }
    // Was it clear? only after Mark complete
    const key = o.course + ':' + o.module + '/' + o.item, show = isDone(doneBtn(f)) && asked.has(key) && !cur.answered;
    let row = f.querySelector('.le-clear');
    if (show && !row) {
      row = document.createElement('div'); row.className = 'le-clear'; if (ar) row.dir = 'rtl';
      row.innerHTML = '<span>' + esc(w('clear')) + '</span><button type="button" data-l="2">' + esc(w('yes')) + '</button><button type="button" data-l="3">' + esc(w('no')) + '</button>';
      row.onclick = async e => {
        const b = e.target.closest('button'); if (!b) return;
        const at = cur, level = +b.dataset.l;
        const s = await o.db.auth.getSession().then(x => x.data && x.data.session, () => null); if (!s) return;
        const r = await o.db.from('learn_difficulty').upsert({ user_id:s.user.id, course:o.course, lesson:String(o.module) + '/' + String(o.item), title:String(o.title || '').slice(0, 160), level, updated_at:new Date().toISOString() }, { onConflict:'user_id,course,lesson' }).then(x => x, () => ({ error:{} }));
        if (r.error) return;
        at.answered = true; row.textContent = W.thanks[ar ? 1 : 0];
        setTimeout(() => row.remove(), 1600);
        if (level === 3 && pops) { try { at.box.showPopover(); } catch (err) {} }
      };
      f.insertBefore(row, f.firstChild);
    } else if (!show && row && !cur.answered) row.remove();
    f.classList.toggle('le-has-clear', !!f.querySelector('.le-clear'));
  }
  const soon = () => { clearTimeout(timer); timer = setTimeout(place, 60); };
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-act="done"], #doneBtn, [data-got]');
    if (!b || !cur) return;
    const key = cur.o.course + ':' + cur.o.module + '/' + cur.o.item;
    if (!isDone(b)) { asked.add(key); cur.answered = false; }
    setTimeout(soon, 300);
  }, true);
  new MutationObserver(soon).observe(document.body || root, { subtree:true, childList:true, attributes:true, attributeFilter:['class', 'aria-pressed'] });

  function panel(box, o){
    if (!pops) return;
    const ar = o.lang === 'ar' ? 1 : 0;
    box.classList.add('le-sheet'); box.setAttribute('popover', 'auto'); if (ar) box.dir = 'rtl';
    const close = () => {
      if (box.querySelector(':scope > .le-x')) return;
      const x = document.createElement('button'); x.type = 'button'; x.className = 'le-x'; x.textContent = W.close[ar];
      x.onclick = e => { e.stopPropagation(); box.hidePopover(); };
      box.insertBefore(x, box.firstChild);
    };
    close();
    new MutationObserver(close).observe(box, { childList:true });
  }
  const orig = QA.mount;
  QA.mount = function(box, o){
    const r = orig.apply(this, arguments);
    try {
      if (box && box.parentNode && o && o.db && o.course && o.module != null && o.item != null) { cur = { box, o, answered:false }; panel(box, o); soon(); setTimeout(place, 900); }
    } catch (e) { console.warn('lesson end', e); }
    return r;
  };
})();
