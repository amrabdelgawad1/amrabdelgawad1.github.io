// Study tools for both courses (Round 53: E5 notes and highlights, E6 flashcards with spaced review, E12 glossary per course).
// Used by the Marketing course (/app/course/, routes #/cards #/notes #/glossary) and the Psychology course (/app/psychology/, #/cards #/notes).
//   E5  Select words in a lesson, press Highlight, and add a note to it on My highlights. Save as PDF prints that page.
//   E6  Flashcards from the course glossary. Got it moves a card up a box and pushes it out in time; Again sends it back to the start.
//   E12 A glossary page per course: every term from the modules, searchable.
// Saves go through window.LH_NOTES (course/tools.js) into learn_notes, private to the learner:
//   tool 'hl' = { [lessonKey]: [{ t: text, n: note, w: where, at }] }    tool 'cards' = { [term]: { b: box, d: due time } }
// The lesson players register their terms with LH_STUDY.terms(course, fn) and call LH_STUDY.attach() after drawing a lesson.
(function () {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const DAY = 864e5;
  const BOX_DAYS = [0, 1, 3, 7, 14, 30];   // Leitner boxes: Got it moves up a box, Again goes back to box 0
  const STR = {
    en: { hl: 'Highlight', hlDone: 'Highlighted', hlNote: 'Add a note', notesH: 'My highlights', notesLede: 'Every highlight you have made in this course, with your notes. Only you can see them.',
      noNotes: 'No highlights yet. Select words in a lesson and press Highlight.', pdf: 'Save as PDF', del: 'Remove', cards: 'Flashcards', cardsH: 'Flashcards',
      cardsLede: 'Key terms from this course come back in time. Got it moves a card further apart; Again brings it back sooner.',
      due: 'due now', inDeck: 'in the deck', showAns: 'Show answer', gotIt: 'Got it', again: 'Again', noCards: 'Nothing due right now.',
      nextDue: 'Next card due {d}.', empty: 'This course has no terms yet.', gloss: 'Glossary', glossLede: 'Every key term from the course, in alphabetical order. Type to filter.',
      filter: 'Filter terms…', found: '{n} terms', where: 'From' , done: 'Done for now.' , back: 'Back to the course'},
    ar: { hl: 'تظليل', hlDone: 'تم التظليل', hlNote: 'أضف ملاحظة', notesH: 'تظليلاتي', notesLede: 'كل ما ظلّلته في هذا البرنامج مع ملاحظاتك. لا يراها غيرك.',
      noNotes: 'لا توجد تظليلات بعد. حدّد كلمات في الدرس واضغط تظليل.', pdf: 'حفظ كملف PDF', del: 'إزالة', cards: 'البطاقات', cardsH: 'بطاقات المراجعة',
      cardsLede: 'المصطلحات الأساسية في البرنامج تعود إليك في وقتها. "عرفتها" تبعدها أكثر، و"مرة أخرى" تعيدها أقرب.',
      due: 'مستحقة الآن', inDeck: 'في المجموعة', showAns: 'أظهر الإجابة', gotIt: 'عرفتها', again: 'مرة أخرى', noCards: 'لا شيء مستحق الآن.',
      nextDue: 'البطاقة التالية تستحق {d}.', empty: 'لا توجد مصطلحات في هذا البرنامج بعد.', gloss: 'المسرد', glossLede: 'كل المصطلحات الأساسية في البرنامج بالترتيب الأبجدي. اكتب للتصفية.',
      filter: 'صفِّ المصطلحات…', found: '{n} مصطلحًا', where: 'من', done: 'انتهيت الآن.', back: 'الرجوع إلى البرنامج' }
  };
  // ---------- styles (once) ----------
  (function () {
    if (document.getElementById('lh-study-css')) return;
    const st = document.createElement('style'); st.id = 'lh-study-css';
    st.textContent = [
      '.lh-hl{background:rgba(255,214,102,.55);color:inherit;border-radius:3px;padding:0 .1em}',
      '.lh-hl-pop{position:absolute;z-index:60;min-height:44px;min-width:100px;padding:8px 14px;border:0;border-radius:999px;background:#111;color:#fff;font:inherit;font-size:14px;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.25)}',
      '.lh-study{max-width:760px;margin:0 auto;padding:20px 16px 60px}',
      '.lh-study h1{margin:0 0 8px}.lh-study-lede{opacity:.8}.lh-study-count{font-size:14px;opacity:.75;margin:8px 0 16px}',
      '.lh-card{border:1px solid currentColor;border-radius:14px;padding:28px 20px;margin:12px 0 18px;min-height:160px;text-align:center}',
      '.lh-card-front{font-size:22px;font-weight:700;margin:0}.lh-card-back{font-size:17px;margin:18px 0 0;text-align:start}.lh-card-where{font-size:13px;opacity:.7;margin-top:10px}',
      '.lh-study .btn{min-height:44px}.lh-study .row{display:flex;gap:10px;flex-wrap:wrap}',
      '.lh-gloss-q{width:100%;min-height:44px;padding:8px 12px;font:inherit;border:1px solid currentColor;border-radius:10px;background:transparent;color:inherit;box-sizing:border-box}',
      '.lh-gloss-row{padding:12px 0;border-bottom:1px solid rgba(127,127,127,.25)}.lh-gloss-row b{display:block;margin-bottom:4px}.lh-gloss-row span{display:block;line-height:1.5}.lh-gloss-row small{opacity:.7}',
      '.lh-notes-group h2{font-size:18px;margin:26px 0 8px}.lh-note{border-top:1px solid rgba(127,127,127,.25);padding:12px 0}',
      '.lh-note-text{margin:0 0 8px;line-height:1.6}.lh-note-n{display:block}.lh-note-n span{display:block;font-size:13px;opacity:.75;margin-bottom:4px}',
      '.lh-note textarea{width:100%;box-sizing:border-box;font:inherit;padding:8px;border:1px solid rgba(127,127,127,.5);border-radius:10px;background:transparent;color:inherit}',
      '@media print{body.lh-printing *{visibility:hidden !important}body.lh-printing .lh-study,body.lh-printing .lh-study *{visibility:visible !important}body.lh-printing .lh-study{position:absolute;left:0;top:0;width:100%;padding:0}body.lh-printing .btn{display:none !important}body.lh-printing .lh-note textarea{border:0;resize:none}}'
    ].join('\n');
    document.head.appendChild(st);
  })();
  let lang = 'en';
  const T = k => (STR[lang] && STR[lang][k]) || STR.en[k] || k;
  const reg = {};   // course -> function(lang) -> [{ term, def, where }]
  const N = () => window.LH_NOTES;
  const loadNote = (course, tool, blank) => N() ? N().get(course, tool, blank) : Promise.resolve(blank());
  const saveNote = (course, tool, v) => { if (N()) N().put(course, tool, v); };

  // ---------- E5 highlights ----------
  function norm(s) { return String(s).replace(/\s+/g, ' ').trim(); }
  // Draw a saved highlight over the text where it is still whole inside one text node; otherwise it stays in the notes list only.
  function wrap(root, text) {
    const want = norm(text); if (!want) return false;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      if (n.parentElement && n.parentElement.closest && n.parentElement.closest('mark.lh-hl')) continue;
      const at = n.nodeValue.indexOf(want);
      if (at < 0) continue;
      const r = document.createRange(); r.setStart(n, at); r.setEnd(n, at + want.length);
      const mk = document.createElement('mark'); mk.className = 'lh-hl';
      try { r.surroundContents(mk); return true; } catch (e) { return false; }
    }
    return false;
  }
  let pop = null;
  function hidePop() { if (pop) { pop.remove(); pop = null; } }
  function showPop(rect, fn) {
    hidePop();
    pop = document.createElement('button'); pop.type = 'button'; pop.className = 'lh-hl-pop'; pop.textContent = T('hl');
    pop.style.top = Math.max(8, rect.top + window.scrollY - 44) + 'px';
    pop.style.left = Math.max(8, rect.left + window.scrollX + rect.width / 2 - 50) + 'px';
    pop.addEventListener('mousedown', e => e.preventDefault());   // keep the selection while the button is pressed
    pop.addEventListener('click', () => { const f = fn; hidePop(); f(); });
    document.body.appendChild(pop);
  }
  function onUp(e) {
    const root = this;
    if (e.target.closest && e.target.closest('input,textarea,button,.lh-hl-pop,.lh-study')) return;
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return hidePop();
    const text = norm(sel.toString());
    if (text.length < 2 || text.length > 400 || !root.contains(sel.anchorNode) || !root.contains(sel.focusNode)) return hidePop();
    const rect = sel.getRangeAt(0).getBoundingClientRect();
    showPop(rect, async () => {
      const key = root._lhKey, course = root._lhCourse, where = root._lhWhere || '';
      const H = await loadNote(course, 'hl', () => ({}));
      (H[key] = H[key] || []).push({ t: text, n: '', w: where, at: Date.now() });
      saveNote(course, 'hl', H);
      wrap(root, text);
      sel.removeAllRanges();
    });
  }
  // attach(root, key, course, lang, where): call after a lesson is drawn. key names the lesson; where is its title for the notes page.
  async function attach(root, key, course, lg, where) {
    if (!root || !course) return;
    lang = lg === 'ar' ? 'ar' : 'en';
    root._lhKey = key; root._lhCourse = course; root._lhWhere = where || '';
    if (!root._lhBound) { root._lhBound = true; root.addEventListener('mouseup', onUp); root.addEventListener('touchend', onUp); }
    const H = await loadNote(course, 'hl', () => ({}));
    (H[key] || []).forEach(h => wrap(root, h.t));
  }

  // ---------- E6 flashcards ----------
  function termsOf(course, lg) { try { return (reg[course] ? reg[course](lg) : []).filter(x => x && x.term && x.def); } catch (e) { return []; } }
  const when = ms => { const d = new Date(ms); return d.toLocaleDateString(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US', { day: 'numeric', month: 'short' }); };
  async function cards(root, course, lg) {
    lang = lg === 'ar' ? 'ar' : 'en';
    const terms = termsOf(course, lang);
    const st = await loadNote(course, 'cards', () => ({}));
    const now = Date.now();
    const pick = () => terms.filter(x => !st[x.term] || st[x.term].d <= now)
      .sort((a, b) => ((st[a.term] || {}).b || 0) - ((st[b.term] || {}).b || 0));
    let queue = pick(), i = 0, shown = false;
    const nextDue = Math.min(...terms.map(x => st[x.term] ? st[x.term].d : now).filter(d => d > now));
    const head = () => `<p class="lh-study-count">${Math.max(0, queue.length - i)} ${esc(T('due'))} · ${terms.length} ${esc(T('inDeck'))}</p>`;
    function draw() {
      if (!terms.length) { root.innerHTML = `<div class="lh-study"><h1>${esc(T('cardsH'))}</h1><p>${esc(T('empty'))}</p></div>`; return; }
      if (i >= queue.length) {
        const nd = isFinite(nextDue) && nextDue > now ? `<p>${esc(T('nextDue').replace('{d}', when(nextDue)))}</p>` : '';
        root.innerHTML = `<div class="lh-study"><h1>${esc(T('cardsH'))}</h1><p class="lh-study-lede">${esc(T('cardsLede'))}</p>${head()}<p>${esc(queue.length ? T('done') : T('noCards'))}</p>${nd}</div>`;
        return;
      }
      const c = queue[i];
      root.innerHTML = `<div class="lh-study"><h1>${esc(T('cardsH'))}</h1>${head()}
        <div class="lh-card" aria-live="polite"><p class="lh-card-front">${esc(c.term)}</p>
        ${shown ? `<p class="lh-card-back">${esc(c.def)}</p>${c.where ? `<p class="lh-card-where">${esc(T('where'))}: ${esc(c.where)}</p>` : ''}` : ''}</div>
        <div class="row">${shown ? `<button class="btn ghost" type="button" data-cd="again">${esc(T('again'))}</button><button class="btn" type="button" data-cd="got">${esc(T('gotIt'))}</button>`
          : `<button class="btn" type="button" data-cd="show">${esc(T('showAns'))}</button>`}</div></div>`;
    }
    root.onclick = async e => {
      const b = e.target.closest('[data-cd]'); if (!b || !queue[i]) return;
      const c = queue[i], k = b.dataset.cd;
      if (k === 'show') { shown = true; return draw(); }
      const box = k === 'got' ? Math.min(((st[c.term] || {}).b || 0) + 1, BOX_DAYS.length - 1) : 0;
      st[c.term] = { b: box, d: Date.now() + BOX_DAYS[box] * DAY };
      saveNote(course, 'cards', st);
      i++; shown = false; draw();
    };
    draw();
  }

  // ---------- E12 glossary ----------
  async function glossary(root, course, lg) {
    lang = lg === 'ar' ? 'ar' : 'en';
    const list = termsOf(course, lang).slice().sort((a, b) => a.term.localeCompare(b.term, lang === 'ar' ? 'ar' : 'en'));
    const rows = q => list.filter(x => !q || (x.term + ' ' + x.def).toLowerCase().indexOf(q) >= 0)
      .map(x => `<div class="lh-gloss-row"><b>${esc(x.term)}</b><span>${esc(x.def)}</span>${x.where ? `<small>${esc(T('where'))}: ${esc(x.where)}</small>` : ''}</div>`).join('');
    root.innerHTML = `<div class="lh-study"><h1>${esc(T('gloss'))}</h1><p class="lh-study-lede">${esc(T('glossLede'))}</p>
      <input type="search" class="lh-gloss-q" placeholder="${esc(T('filter'))}" aria-label="${esc(T('filter'))}">
      <p class="lh-study-count" data-cnt>${esc(T('found').replace('{n}', list.length))}</p><div class="lh-gloss">${list.length ? rows('') : `<p>${esc(T('empty'))}</p>`}</div></div>`;
    const q = root.querySelector('.lh-gloss-q');
    q.addEventListener('input', () => {
      const v = q.value.trim().toLowerCase(), out = root.querySelector('.lh-gloss');
      out.innerHTML = rows(v) || `<p>${esc(T('empty'))}</p>`;
      root.querySelector('[data-cnt]').textContent = T('found').replace('{n}', list.filter(x => !v || (x.term + ' ' + x.def).toLowerCase().indexOf(v) >= 0).length);
    });
  }

  // ---------- E5 My highlights page (with notes and Save as PDF) ----------
  async function notes(root, course, lg) {
    lang = lg === 'ar' ? 'ar' : 'en';
    const H = await loadNote(course, 'hl', () => ({}));
    const groups = Object.keys(H).filter(k => (H[k] || []).length);
    const body = groups.length ? groups.map(k => {
      const items = H[k];
      return `<section class="lh-notes-group"><h2>${esc(items[0].w || k)}</h2>` + items.map((h, j) => `<div class="lh-note">
        <p class="lh-note-text"><mark class="lh-hl">${esc(h.t)}</mark></p>
        <label class="lh-note-n"><span>${esc(T('hlNote'))}</span><textarea rows="2" data-nk="${esc(k)}" data-nj="${j}">${esc(h.n || '')}</textarea></label>
        <button class="btn ghost" type="button" data-ndel="${esc(k)}" data-nj="${j}">${esc(T('del'))}</button></div>`).join('') + `</section>`;
    }).join('') : `<p>${esc(T('noNotes'))}</p>`;
    root.innerHTML = `<div class="lh-study"><h1>${esc(T('notesH'))}</h1><p class="lh-study-lede">${esc(T('notesLede'))}</p>
      <div class="row"><button class="btn ghost" type="button" data-pdf>${esc(T('pdf'))}</button></div>${body}</div>`;
    root.onchange = async e => {
      const ta = e.target.closest('textarea[data-nk]'); if (!ta) return;
      const H2 = await loadNote(course, 'hl', () => ({})); const h = (H2[ta.dataset.nk] || [])[+ta.dataset.nj]; if (!h) return;
      h.n = ta.value.slice(0, 1000); saveNote(course, 'hl', H2);
    };
    root.onclick = async e => {
      if (e.target.closest('[data-pdf]')) { document.body.classList.add('lh-printing'); window.addEventListener('afterprint', () => document.body.classList.remove('lh-printing'), { once: true }); return window.print(); }
      const d = e.target.closest('[data-ndel]'); if (!d) return;
      const H2 = await loadNote(course, 'hl', () => ({})); const arr = H2[d.dataset.ndel] || [];
      arr.splice(+d.dataset.nj, 1); if (!arr.length) delete H2[d.dataset.ndel];
      saveNote(course, 'hl', H2); notes(root, course, lang);
    };
  }

  // Lesson-page links (cards and notes) for the course's home page
  function links(course, lg) {
    lang = lg === 'ar' ? 'ar' : 'en';
    return `<a class="btn ghost" href="#/cards">${esc(T('cards'))}</a><a class="btn ghost" href="#/notes">${esc(T('notesH'))}</a>`;
  }

  // Route a study page (from a course player's router). Returns true when handled.
  function page(root, name, course, lg) {
    if (name === 'cards') { cards(root, course, lg); return true; }
    if (name === 'notes') { notes(root, course, lg); return true; }
    if (name === 'glossary') { glossary(root, course, lg); return true; }
    return false;
  }

  window.LH_STUDY = {
    terms(course, fn) { reg[course] = fn; },
    attach, page, links, cards, notes, glossary,
    label(k, lg) { lang = lg === 'ar' ? 'ar' : 'en'; return T(k); }
  };
  // Remove the highlight button when the learner moves on
  window.addEventListener('hashchange', hidePop);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') hidePop(); });
})();
