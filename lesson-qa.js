// Round 29 (plan E1 and I16): questions under each lesson, and "where you left off", for every course player
// (/course for Acquisitions, /app/course for Marketing, /app/psychology for Psychology).
//
//   LessonQA.mount(box, { db, course, module, item, title, sub, link, owner, lang })
//     course  'acq' | 'mkt' | 'psy' (a future course uses its own access key)
//     title   the lesson's name as the learner sees it; sub: its module ("Module 3")
//     link    where the lesson lives, e.g. '/course/#/m/m3/l/3.2' (the bell sends people back here)
//     owner   Amr (not in "View as learner"): answers, edits, hides and deletes right here too
//
// What each person sees (the database enforces it, lesson_questions read rule):
//   everyone with the course: every answered question on this lesson, from anyone, unless Amr hid it
//   the learner: their own questions while they wait for an answer (and can take one back)
//   Amr: everything, hidden ones too, with Answer, Edit, Hide and Delete
// Asking rings Amr's bell (kind qa_question) and his answer rings the learner's (qa_answer); both follow
// Settings › Notifications › "Learning and reviews". Amr's full list is /app/#questions.
// Opening a lesson also saves it as this person's place in the course (learn_place_save), which the
// Learning Hub's "Continue where you left off" card reads (my_resume).
(function(){
  'use strict';
  if (window.LessonQA) return;
  const W = {
    head:['Questions about this lesson', 'أسئلة حول هذا الدرس'],
    note:['Stuck on something here? Ask Amr. Once he answers, the answer stays on this lesson for everyone taking the course.', 'هل توقفت عند شيء هنا؟ اسأل عمرو. بعد أن يجيب، تبقى الإجابة على هذا الدرس لكل من يدرس الكورس.'],
    noteOwner:['Learners ask here. Answered questions stay on this lesson for everyone with the course. Your full list is in the portal under Lesson questions.', 'يسأل المتعلمون هنا. الأسئلة المُجاب عنها تبقى على هذا الدرس لكل من لديه الكورس. قائمتك الكاملة في البوابة تحت أسئلة الدروس.'],
    none:['No questions on this lesson yet.', 'لا توجد أسئلة على هذا الدرس بعد.'],
    ph:['Type your question about this lesson', 'اكتب سؤالك عن هذا الدرس'],
    ask:['Ask Amr', 'اسأل عمرو'], sending:['Sending…', 'جارٍ الإرسال…'],
    sent:['Sent. You’ll get a bell when Amr answers.', 'تم الإرسال. سيصلك تنبيه عندما يجيب عمرو.'],
    tooShort:['Write a little more in your question.', 'اكتب المزيد في سؤالك.'],
    failed:['Couldn’t send it. Try again.', 'تعذّر الإرسال. حاول مرة أخرى.'],
    waiting:['Waiting for Amr’s answer', 'بانتظار إجابة عمرو'], answer:['Amr’s answer', 'إجابة عمرو'],
    takeBack:['Take it back', 'اسحب السؤال'], you:['You', 'أنت'], someone:['A learner', 'متعلّم'],
    answerBtn:['Answer', 'أجب'], edit:['Edit answer', 'عدّل الإجابة'], save:['Save answer', 'احفظ الإجابة'], cancel:['Cancel', 'إلغاء'],
    hide:['Hide', 'إخفاء'], show:['Show again', 'أظهر مجدداً'], del:['Delete', 'حذف'], hidden:['Hidden from learners', 'مخفي عن المتعلمين'],
    answerPh:['Write your answer. Learners see it under this lesson.', 'اكتب إجابتك. سيراها المتعلمون تحت هذا الدرس.'],
    deleted:['Question deleted.', 'حُذف السؤال.'], takenBack:['Question taken back.', 'سُحب السؤال.'],
    loadFail:['Couldn’t load the questions. Reload to try again.', 'تعذّر تحميل الأسئلة. أعد التحميل للمحاولة.'],
    findH:['These parts of the course may already answer it', 'قد تجيب هذه الأجزاء من الكورس عن سؤالك'],
    tutorH:['Ask Atlas about this lesson', 'اسأل أطلس عن هذا الدرس'],
    tutorNote:['Atlas answers from this course only: this lesson first, then other lessons that match your question. Amr can read these questions and answers.', 'يجيب أطلس من هذا الكورس فقط: من هذا الدرس أولاً ثم من الدروس الأخرى المطابقة لسؤالك. يستطيع عمرو قراءة هذه الأسئلة والإجابات.'],
    tutorPh:['What do you want explained?', 'ماذا تريد أن يُشرح لك؟'], tutorBtn:['Ask Atlas', 'اسأل أطلس'], tutorBusy:['Thinking…', 'يفكّر…'],
    tqAgain:['Explain it again', 'اشرحها مرة أخرى'], tqAgainQ:['Explain the main idea of this lesson again in simpler words.', 'اشرح الفكرة الرئيسية لهذا الدرس مرة أخرى بكلمات أبسط.'],
    tqEx:['Give me an example', 'أعطني مثالاً'], tqExQ:['Give me one new example of the main idea of this lesson, different from the examples in the lesson.', 'أعطني مثالاً جديدًا على الفكرة الرئيسية لهذا الدرس، مختلفًا عن أمثلة الدرس.'],
    tqAr:['Explain in Arabic', 'اشرح بالعربية'], tqArQ:['اشرح الفكرة الرئيسية لهذا الدرس بالعربية وبكلمات بسيطة.', 'اشرح الفكرة الرئيسية لهذا الدرس بالعربية وبكلمات بسيطة.'],
    tutorLeft:['questions left today', 'أسئلة متبقية اليوم'], tutorFail:['Atlas couldn’t answer just now. Ask Amr below.', 'لم يستطع أطلس الإجابة الآن. اسأل عمرو بالأسفل.'],
    findNote:['Found by matching your words in the lessons you can open. If none of them helps, send your question to Amr.', 'وجدناها بمطابقة كلماتك في الدروس المتاحة لك. إذا لم يساعدك أي منها، أرسل سؤالك إلى عمرو.'],
    drillH:['Writing drill', 'تمرين كتابة'],
    drillNote:['Write your answer in your own words. Atlas drafts the grade and Amr checks it before you see it. Only you and Amr can read it.', 'اكتب إجابتك بأسلوبك. يجهّز أطلس مسودة التقييم ويراجعها عمرو قبل أن تراها. لا يقرؤها غيرك أنت وعمرو.'],
    drillPick:['Task', 'المهمة'],
    drill1:['Explain the main idea of this lesson to a new teammate in 3 to 5 sentences.', 'اشرح الفكرة الرئيسية لهذا الدرس لزميل جديد في 3 إلى 5 جمل.'],
    drill2:['Write the exact words you would say in one situation from this lesson.', 'اكتب الكلمات التي ستقولها بالضبط في موقف من هذا الدرس.'],
    drill3:['Write a short follow-up message that applies this lesson.', 'اكتب رسالة متابعة قصيرة تطبّق فيها هذا الدرس.'],
    drillPh:['Write your answer here', 'اكتب إجابتك هنا'], drillGo:['Send for grading', 'أرسل للتقييم'],
    drillShort:['Write at least 25 words.', 'اكتب 25 كلمة على الأقل.'],
    drillSent:['Sent. The grade appears here after Amr checks it.', 'تم الإرسال. يظهر التقييم هنا بعد أن يراجعه عمرو.'],
  };
  // writing drills show only after the database part is in place (it keeps each learner's writing private)
  let drillSt = null;
  const drillsOn = db => drillSt || (drillSt = db.rpc('writing_drills_on').then(r => !!r && !r.error && r.data === true, () => false));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const para = s => esc(s).replace(/\n{2,}/g, '</p><p>').replace(/\n/g, '<br>');
  let me = null, tutorSt = null;
  const TUTOR = 'https://amr-assistant.amrabdelgawad423.workers.dev/tutor';
  async function tokenOf(db){ try { const { data } = await db.auth.getSession(); return data && data.session ? data.session.access_token : null; } catch (e) { return null; } }
  // the Atlas tutor shows only when Amr turned it on for students (fails closed: any error keeps it hidden)
  function tutorStatus(db){
    if (!tutorSt) tutorSt = (async () => {
      const tk = await tokenOf(db); if (!tk) return false;
      const r = await fetch(TUTOR, { method:'POST', headers:{ Authorization:'Bearer ' + tk, 'Content-Type':'application/json' }, body:JSON.stringify({ status:true }) });
      const j = r.ok ? await r.json() : {}; return j.ask === true && j.mode !== 'review';   // in review mode students use the normal question box below, and Amr checks every answer
    })().catch(() => false);
    return tutorSt;
  }
  // the lesson as the learner sees it: the text around the questions box, not the box itself
  function lessonText(box){
    let el = box.parentElement, txt = '';
    for (let i = 0; el && i < 3 && txt.length < 200; i++, el = el.parentElement) {
      const c = el.cloneNode(true); c.querySelectorAll('.lqa, script, style, nav, button, form').forEach(x => x.remove());
      txt = (c.innerText || c.textContent || '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
    }
    return txt.slice(0, 12000);
  }
  // Course tutor: paragraphs from other lessons of the same course that match the question, sent with the lesson text.
  // Acquisitions passes its own finder (o.find). The module players and Psychology are read from the course already on the
  // page, only up to the current module (those are open). Any problem just means the tutor gets this lesson alone.
  let findReady = null;
  function loadFinder(){
    if (window.CourseFind) return Promise.resolve();
    if (!findReady) findReady = new Promise(res => { const s = document.createElement('script'); s.src = '/course-find.js?v=2'; s.onload = s.onerror = () => res(); document.head.appendChild(s); });
    return findReady;
  }
  const parasOf = html => Array.from(new DOMParser().parseFromString(String(html || ''), 'text/html').querySelectorAll('p,li,td')).map(e => e.textContent);
  function pagePassages(o){
    const C = window.COURSE || window.PSY_COURSE, out = [], ar = o.lang === 'ar';
    if (!C || !C.modules) return out;
    const list = Array.isArray(C.modules) ? C.modules : Object.values(C.modules).filter(m => m && m.parts).sort((a, b) => a.n - b.n);
    const at = list.findIndex(m => String(m.id) === String(o.module));
    list.slice(0, at + 1).forEach(m => {
      const add = (title, head, html, item) => {
        if (String(m.id) === String(o.module) && String(item) === String(o.item)) return;
        parasOf(html).forEach(text => out.push({ text, title, head, where:'', href:m.id + '/' + item }));
      };
      if (m.parts) {
        const a = ar && C.ar && C.ar.modules && C.ar.modules[m.id];
        m.parts.forEach((p, i) => { const x = (a && a.parts && a.parts[i]) || {};
          (p.s || []).forEach((s, j) => { const y = (x.s || [])[j] || {}; add(x.t || p.t || '', y.h || s.h || '', y.b || s.b, i + 1); });
          add(x.t || p.t || '', '', x.ex || p.ex, i + 1);
        });
      } else (m.items || []).forEach(it => {
        const h = it.html; if (!h) return;
        const t = it.title && typeof it.title === 'object' ? it.title[o.lang] || it.title.en : it.title;
        add(t || '', '', typeof h === 'string' ? h : h[o.lang] || h.en, it.id);
      });
    });
    return out;
  }
  async function related(o, q, room){
    try {
      let hits;
      if (typeof o.find === 'function') hits = (await o.find(q, 6)) || [];
      else { await loadFinder(); if (!window.CourseFind) return ''; hits = window.CourseFind.search(window.CourseFind.build(pagePassages(o)), q, 6); }
      let out = '';
      for (const h of hits) {
        if (o.course === 'acq' && String(h.href || '').endsWith('/l/' + o.item)) continue;   // this lesson is already sent
        const block = '\n\n[' + h.title + ']\n' + String(h.text || h.snip || '').slice(0, 900);
        if (out.length + block.length > room) break;
        out += block;
      }
      return out ? '\n\nOther lessons of this same course that may help:' + out : '';
    } catch (e) { return ''; }
  }
  async function myId(db){
    if (me) return me;
    try { const { data } = await db.auth.getSession(); me = data && data.session ? data.session.user.id : null; } catch (e) {}
    return me;
  }
  function when(at, ar){
    if (window.PortalUI && window.PortalUI.when) return window.PortalUI.when(at, { zone:false });
    try { return new Date(at).toLocaleString(ar ? 'ar-EG' : 'en-US', { month:'short', day:'numeric', hour:'numeric', minute:'2-digit', hour12:true }); } catch (e) { return ''; }
  }
  function toast(t){ if (window.PortalUI && window.PortalUI.toast) window.PortalUI.toast(t); }

  async function mount(box, o){
    if (!box || !o || !o.db) return;
    const ar = o.lang === 'ar', w = k => W[k][ar ? 1 : 0], db = o.db, owner = !!o.owner;
    // where this person is in the course (for the Hub's resume card); quiet if it fails
    if (o.title) db.rpc('learn_place_save', { p_course:o.course, p_module:String(o.module), p_item:String(o.item || ''), p_title:o.title, p_sub:o.sub || '', p_href:o.link || location.pathname + location.hash }).then(() => {}, () => {});
    const uid = await myId(db);
    let rows = [], names = {}, editing = null;
    const tut = { on:false, q:'', a:'', left:null, err:'', busy:false };
    let drills = false;
    function drillHtml(){
      if (owner || !drills) return '';
      return '<details class="lqa-drill"><summary>' + esc(w('drillH')) + '</summary><p class="lqa-note">' + esc(w('drillNote')) + '</p>' +
        '<form class="lqa-dform" novalidate><label>' + esc(w('drillPick')) + '<select class="lqa-in" data-drill-task>' + ['drill1', 'drill2', 'drill3'].map(k => '<option value="' + k + '">' + esc(w(k)) + '</option>').join('') + '</select></label>' +
        '<textarea class="lqa-in" rows="6" maxlength="1700" placeholder="' + esc(w('drillPh')) + '" aria-label="' + esc(w('drillPh')) + '"></textarea>' +
        '<div class="lqa-row"><button type="submit" class="lqa-btn">' + esc(w('drillGo')) + '</button><span class="lqa-msg" role="status" aria-live="polite"></span></div></form></details>';
    }
    function tutorHtml(){
      if (owner || !tut.on) return '';
      return '<div class="lqa-tutor"><h3 class="lqa-h">' + esc(w('tutorH')) + '</h3><p class="lqa-note">' + esc(w('tutorNote')) + '</p>' +
        '<div class="lqa-row">' + ['tqAgain', 'tqEx', 'tqAr'].filter(k => !(ar && k === 'tqAr')).map(k => '<button type="button" class="lqa-btn is-ghost" data-tutor-q="' + k + '"' + (tut.busy ? ' disabled' : '') + '>' + esc(w(k)) + '</button>').join('') + '</div>' +
        '<div class="lqa-row"><input class="lqa-in" data-tutor-in maxlength="1200" placeholder="' + esc(w('tutorPh')) + '" aria-label="' + esc(w('tutorPh')) + '" value="' + esc(tut.q) + '"' + (tut.busy ? ' disabled' : '') + '>' +
        '<button type="button" class="lqa-btn" data-tutor-go' + (tut.busy ? ' disabled' : '') + '>' + esc(w(tut.busy ? 'tutorBusy' : 'tutorBtn')) + '</button></div>' +
        (tut.err ? '<p class="lqa-note">' + esc(tut.err) + '</p>' : '') +
        (tut.a ? '<div class="lqa-ans"><span class="lqa-k">Atlas' + (tut.left != null ? ' · ' + tut.left + ' ' + esc(w('tutorLeft')) : '') + '</span><p>' + para(tut.a) + '</p></div>' : '') + '</div>';
    }
    async function askTutor(){
      const inEl = box.querySelector('[data-tutor-in]'); const q = (inEl && inEl.value || '').trim();
      if (q.length < 4) { tut.err = w('tooShort'); draw(); return; }
      tut.q = q; tut.busy = true; tut.err = ''; tut.a = ''; draw();
      try {
        const tk = await tokenOf(db);
        const extra = await related(o, q, 3400), lesson = lessonText(box).slice(0, 12000 - extra.length) + extra;
        // the tutor reads Acquisitions lessons from the database and would ignore our text, so send no item when we add other lessons
        const item = extra && o.course === 'acq' ? '' : String(o.item || '');
        const r = await fetch(TUTOR, { method:'POST', headers:{ Authorization:'Bearer ' + tk, 'Content-Type':'application/json' },
          body:JSON.stringify({ course:o.course, module:String(o.module), item, title:o.title || '', lesson, question:q }) });
        const j = await r.json().catch(() => ({}));
        if (j.off) { tut.on = false; }
        else if (j.queued) { tut.on = false; await load(); }   // sent as a normal lesson question for Amr to answer
        else if (!r.ok) tut.err = j.error || w('tutorFail');
        else { tut.a = j.answer || ''; tut.left = typeof j.left === 'number' ? j.left : null; tut.q = ''; }
      } catch (e) { tut.err = w('tutorFail'); }
      tut.busy = false; draw();
    }

    async function load(){
      const r = await db.from('lesson_questions').select('id,asker,body,answer,answered_at,hidden,created_at')
        .eq('course', o.course).eq('module_id', String(o.module)).eq('item_id', String(o.item || '')).order('created_at').then(x => x, e => ({ error:e }));
      if (r.error) { if (/lesson_questions/.test((r.error && r.error.message) || '')) { box.innerHTML = ''; return false; } box.innerHTML = '<section class="lqa"><p class="lqa-note">' + esc(w('loadFail')) + '</p></section>'; return false; }
      rows = r.data || [];
      const ids = rows.filter(q => q.asker !== uid).map(q => q.id);
      if (ids.length) { const n = await db.rpc('lesson_question_names', { p_ids:ids }).then(x => x, () => ({})); (n.data || []).forEach(x => names[x.id] = x.name); }
      return true;
    }
    function item(q){
      const mine = q.asker === uid, who = mine ? w('you') : (names[q.id] || w('someone'));
      const head = '<div class="lqa-meta"><b>' + esc(who) + '</b><span>' + esc(when(q.created_at, ar)) + '</span>' + (q.hidden ? '<span class="lqa-pill">' + esc(w('hidden')) + '</span>' : '') + '</div>';
      const ans = editing === q.id
        ? '<div class="lqa-ans is-edit"><textarea class="lqa-in" data-ans-in="' + q.id + '" rows="4" placeholder="' + esc(w('answerPh')) + '" aria-label="' + esc(w('answer')) + '">' + esc(q.answer || '') + '</textarea>' +
          '<div class="lqa-row"><button type="button" class="lqa-btn" data-save="' + q.id + '">' + esc(w('save')) + '</button><button type="button" class="lqa-btn is-ghost" data-cancel>' + esc(w('cancel')) + '</button></div></div>'
        : q.answer ? '<div class="lqa-ans"><span class="lqa-k">' + esc(w('answer')) + (q.answered_at ? ' · ' + esc(when(q.answered_at, ar)) : '') + '</span><p>' + para(q.answer) + '</p></div>'
        : '<p class="lqa-wait">' + esc(w('waiting')) + '</p>';
      const acts = owner
        ? '<div class="lqa-row lqa-acts"><button type="button" class="lqa-link" data-edit="' + q.id + '">' + esc(w(q.answer ? 'edit' : 'answerBtn')) + '</button>' +
          '<button type="button" class="lqa-link" data-hide="' + q.id + '" data-to="' + (!q.hidden) + '">' + esc(w(q.hidden ? 'show' : 'hide')) + '</button>' +
          '<button type="button" class="lqa-link is-no" data-del="' + q.id + '">' + esc(w('del')) + '</button></div>'
        : mine && !q.answer ? '<div class="lqa-row lqa-acts"><button type="button" class="lqa-link is-no" data-back="' + q.id + '">' + esc(w('takeBack')) + '</button></div>' : '';
      return '<li class="lqa-q' + (q.answer ? '' : ' is-open') + (q.hidden ? ' is-hidden' : '') + '" data-id="' + q.id + '">' + head + '<p class="lqa-body">' + para(q.body) + '</p>' + ans + (editing === q.id ? '' : acts) + '</li>';
    }
    function draw(){
      // answered first (oldest first, so the thread reads in order), then the ones still waiting
      const list = rows.filter(q => q.answer).concat(rows.filter(q => !q.answer));
      box.innerHTML = '<section class="lqa" aria-labelledby="lqaH"><h2 class="lqa-h" id="lqaH">' + esc(w('head')) + (list.length ? ' <span class="lqa-count">' + list.length + '</span>' : '') + '</h2>' +
        '<p class="lqa-note">' + esc(w(owner ? 'noteOwner' : 'note')) + '</p>' +
        (list.length ? '<ul class="lqa-list">' + list.map(item).join('') + '</ul>' : '<p class="lqa-empty">' + esc(w('none')) + '</p>') +
        tutorHtml() + drillHtml() + (owner ? '' : '<form class="lqa-form" novalidate><textarea class="lqa-in" rows="3" maxlength="2000" placeholder="' + esc(w('ph')) + '" aria-label="' + esc(w('ph')) + '"></textarea>' +
          (typeof o.find === 'function' ? '<div class="lqa-find" aria-live="polite" hidden></div>' : '') +
          '<div class="lqa-row"><button type="submit" class="lqa-btn">' + esc(w('ask')) + '</button><span class="lqa-msg" role="status" aria-live="polite"></span></div></form>') +
        '</section>';
      if (editing) { const t = box.querySelector('[data-ans-in]'); if (t) t.focus(); }
    }
    async function rpc(name, args){ const r = await db.rpc(name, args).then(x => x, e => ({ error:e })); if (r.error) throw r.error; return r.data; }
    const reload = async () => { if (await load()) draw(); };

    box.onclick = async e => {
      const b = e.target.closest('button'); if (!b || b.type === 'submit') return;
      if (b.hasAttribute('data-tutor-go')) return askTutor();
      if (b.dataset.tutorQ) { const inEl = box.querySelector('[data-tutor-in]'); if (inEl) inEl.value = w(b.dataset.tutorQ + 'Q'); return askTutor(); }
      const id = +(b.dataset.edit || b.dataset.save || b.dataset.hide || b.dataset.del || b.dataset.back || 0);
      try {
        if (b.dataset.edit) { editing = id; draw(); }
        else if (b.hasAttribute('data-cancel')) { editing = null; draw(); }
        else if (b.dataset.save) { b.disabled = true; await rpc('lesson_question_answer', { p_id:id, p_answer:box.querySelector('[data-ans-in="' + id + '"]').value }); editing = null; await reload(); }
        else if (b.dataset.hide) { b.disabled = true; await rpc('lesson_question_hide', { p_id:id, p_hidden:b.dataset.to === 'true' }); await reload(); }
        else if (b.dataset.del || b.dataset.back) {
          const keep = rows.slice(), gone = () => { rows = rows.filter(q => q.id !== id); draw(); };
          const commit = () => rpc('lesson_question_delete', { p_id:id }).catch(err => { rows = keep; draw(); toast(err.message || w('failed')); });
          if (window.PortalUI && window.PortalUI.undo) window.PortalUI.undo({ text:w(b.dataset.del ? 'deleted' : 'takenBack'), hide:gone, restore:() => { rows = keep; draw(); }, commit });
          else { gone(); await commit(); }
        }
      } catch (err) { b.disabled = false; toast((err && err.message) || w('failed')); }
    };
    // Plan A4 (free): while a learner types, show the course paragraphs that match the question (course-find.js)
    let findT = 0, findQ = '';
    box.oninput = e => {
      const ta = e.target.closest && e.target.closest('.lqa-form textarea'); if (!ta || typeof o.find !== 'function') return;
      clearTimeout(findT);
      findT = setTimeout(async () => {
        const out = box.querySelector('.lqa-find'); if (!out) return;
        const v = ta.value.trim();
        if (v === findQ) return; findQ = v;
        if (v.split(/\s+/).length < 3 && v.length < 14) { out.hidden = true; out.innerHTML = ''; return; }
        let hits = [];
        try { hits = (await o.find(v)) || []; } catch (err) { hits = []; }
        if (ta.value.trim() !== v) return;
        if (!hits.length) { out.hidden = true; out.innerHTML = ''; return; }
        out.innerHTML = '<p class="lqa-find-h">' + esc(w('findH')) + '</p><ul>' + hits.map(h => '<li><a href="' + esc(h.href) + '"><b>' + esc(h.title) + '</b>' + (h.where ? ' <small>' + esc(h.where) + '</small>' : '') + '</a><span>' + esc(h.snip) + '</span></li>').join('') + '</ul><p class="lqa-find-n">' + esc(w('findNote')) + '</p>';
        out.hidden = false;
      }, 450);
    };
    box.onsubmit = async e => {
      e.preventDefault();
      const f = e.target, ta = f.querySelector('textarea'), btn = f.querySelector('button'), msg = f.querySelector('.lqa-msg'), drill = f.classList.contains('lqa-dform');
      let v = ta.value.trim();
      if (drill) {
        if (v.split(/\s+/).filter(Boolean).length < 25) { msg.textContent = w('drillShort'); ta.focus(); return; }
        v = 'Writing drill: ' + w(f.querySelector('[data-drill-task]').value) + '\nMy answer:\n' + v;
      } else if (v.length < 3) { msg.textContent = w('tooShort'); ta.focus(); return; }
      btn.disabled = true; btn.textContent = w('sending');
      try {
        await rpc('lesson_question_ask', { p_course:o.course, p_module:String(o.module), p_item:String(o.item || ''), p_title:o.title || '', p_link:o.link || location.pathname + location.hash, p_body:v });
        await reload();
        if (drill) { const d = box.querySelector('.lqa-drill'); if (d) d.open = true; }
        const m2 = box.querySelector((drill ? '.lqa-dform' : '.lqa-form') + ' .lqa-msg'); if (m2) m2.textContent = w(drill ? 'drillSent' : 'sent');
      } catch (err) { btn.disabled = false; btn.textContent = w(drill ? 'drillGo' : 'ask'); msg.textContent = (err && err.message && !/permission|42501/i.test(err.message)) ? err.message : w('failed'); }
    };
    if (await load()) draw();
    if (!owner && await drillsOn(db)) { drills = true; draw(); }
    if (!owner && await tutorStatus(db)) { tut.on = true; draw(); }
  }
  window.LessonQA = { mount };
})();
