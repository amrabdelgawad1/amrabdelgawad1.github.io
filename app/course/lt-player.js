// Round LT1 (Dec 15 2026): add-ons for the shared course player (Marketing, Dispositions, Own Deals, Cold Calling, Lead Management).
//   Save for later (idea 43): a button on every part; the list is in the portal, Study tools > Saved for later.
//   Module workbook (idea 41): #/workbook/<module id>, a printable page (Save as PDF) with the key terms, practice questions,
//     the assignment and the recap, with room to write.
//   Final exam (idea 40): #/final, questions drawn from every module checkpoint, timed. Amr sets the time limit on the page
//     (course_exam_settings, module "final"). It opens once every module checkpoint is passed. Result saved with the progress.
// player.js calls LH_PLUG.pages[...], afterPart, homeLinks and overviewLinks; it hands over one context object (plugCtx).
(function(){
  'use strict';
  const S = {
    en:{ save:'Save for later', saved:'Saved for later', savedList:'Saved for later', workbook:'Module workbook', printWb:'Print or save as PDF',
      wbIntro:'Print this page or save it as a PDF. Write your answers in the boxes, then check them in the course.', terms:'Key terms', practice:'Practice questions',
      assignment:'Assignment', recap:'Recap', notes:'Your notes', final:'Final exam', finalKick:'Whole course', finalLocked:n => 'The final exam opens once you pass every module checkpoint. ' + n + ' still to pass.',
      finalDesc:(n, p, m) => n + ' questions from every module. Pass mark ' + p + '%.' + (m ? ' You have ' + m + ' minutes; it hands in by itself when the time is up.' : ' No time limit.'),
      start:'Start the final exam', retake:'Take it again', submit:'Hand in', left:'Time left', best:'Best', tries:'Tries', passed:'Passed',
      resPass:'You passed the final exam.', resFail:p => 'Not yet. You need ' + p + '% to pass.', timeUp:'Time ran out, so it was handed in.', answered:(a, n) => a + ' of ' + n + ' answered',
      review:'Your answers', right:'Right answer: ', setH:'Final exam settings (only you see this)', setLimit:'Time limit', off:'No limit', min:n => n + ' minutes', setSave:'Save', setOk:'Saved.',
      sure:'Hand in now? Questions left blank count as wrong.', pickAll:'Pick all that apply', none:'No module checkpoints yet.', back:'Back to the course' },
    ar:{ save:'احفظ لوقت لاحق', saved:'محفوظ', savedList:'المحفوظات', workbook:'كراسة الوحدة', printWb:'اطبع أو احفظ PDF',
      wbIntro:'اطبع هذه الصفحة أو احفظها PDF. اكتب إجاباتك في المربعات ثم راجعها في الكورس.', terms:'المصطلحات', practice:'أسئلة التدريب',
      assignment:'التكليف', recap:'الملخص', notes:'ملاحظاتك', final:'الاختبار النهائي', finalKick:'الكورس كله', finalLocked:n => 'يفتح الاختبار النهائي بعد اجتياز كل اختبارات الوحدات. باقي ' + n + '.',
      finalDesc:(n, p, m) => n + ' سؤال من كل الوحدات. درجة النجاح ' + p + '%.' + (m ? ' أمامك ' + m + ' دقيقة، ويُسلَّم تلقائيًا عند انتهاء الوقت.' : ' بدون وقت محدد.'),
      start:'ابدأ الاختبار النهائي', retake:'أعد الاختبار', submit:'سلّم', left:'الوقت المتبقي', best:'الأفضل', tries:'المحاولات', passed:'ناجح',
      resPass:'نجحت في الاختبار النهائي.', resFail:p => 'ليس بعد. تحتاج ' + p + '% للنجاح.', timeUp:'انتهى الوقت فتم التسليم.', answered:(a, n) => a + ' من ' + n + ' تمت الإجابة',
      review:'إجاباتك', right:'الإجابة الصحيحة: ', setH:'إعدادات الاختبار النهائي (تظهر لك فقط)', setLimit:'الوقت', off:'بدون حد', min:n => n + ' دقيقة', setSave:'احفظ', setOk:'تم الحفظ.',
      sure:'تسلّم الآن؟ الأسئلة الفارغة تُحسب خطأ.', pickAll:'اختر كل ما ينطبق', none:'لا توجد اختبارات وحدات بعد.', back:'ارجع للكورس' }
  };
  const L = c => S[c.PL === 'ar' ? 'ar' : 'en'];
  const marks = {};   // bookmarks this session: course -> Set of refs (null until loaded)

  // ---------- Save for later ----------
  async function loadMarks(c){
    const k = c.C.access;
    if (marks[k] || !c.db) return marks[k] || new Set();
    const r = await c.db.from('learn_bookmarks').select('ref').eq('course', k).then(x => x, () => ({}));
    return (marks[k] = new Set(((r && r.data) || []).map(x => x.ref)));
  }
  function afterPart(main, c, m, i){
    if (!c.db) return;
    const bar = main.querySelector('.cp-tools'); if (!bar) return;
    const ref = m.id + '/' + (i + 1), s = L(c), lm = c.loc(m);
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ghost lt-mark'; b.setAttribute('aria-pressed', 'false'); b.textContent = s.save;
    bar.appendChild(b);
    const show = on => { b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.textContent = on ? s.saved : s.save; b.classList.toggle('ok', on); };
    loadMarks(c).then(set => show(set.has(ref)));
    b.addEventListener('click', async () => {
      const set = await loadMarks(c), on = !set.has(ref); b.disabled = true;
      const r = on ? await c.db.from('learn_bookmarks').upsert({ user_id:c.uid, course:c.C.access, ref, title:('M' + m.n + '.' + (i + 1) + ' ' + lm.parts[i].t).slice(0, 200), href:c.BASE + '#/' + ref })
                   : await c.db.from('learn_bookmarks').delete().eq('course', c.C.access).eq('ref', ref);
      b.disabled = false;
      if (r.error) { c.say(r.error.message); return; }
      if (on) set.add(ref); else set.delete(ref);
      show(on); c.say(on ? s.saved : s.save);
    });
  }

  // ---------- Module workbook ----------
  const strip = h => { const d = document.createElement('div'); d.innerHTML = String(h || ''); return (d.textContent || '').replace(/\s+/g, ' ').trim(); };
  function workbook(main, c, mid){
    const m = c.C.modules[mid], s = L(c), e = c.esc;
    if (!m || !c.isOpen(m)) { location.hash = '#/'; return; }
    const lm = c.loc(m), lines = n => '<div class="lt-lines" style="height:' + (n * 26) + 'px"></div>';
    const asg = lm.assignment || null, rc = lm.recap || null;
    main.innerHTML = `<div class="cp-wrap lt-wb">
      <div class="lt-noprint"><a href="#/${e(m.id)}">${e(s.back)}</a> · <button class="btn" type="button" data-print>${e(s.printWb)}</button></div>
      <span class="cp-kick">${e(s.workbook)} · ${e(c.t('module', m.n))}</span><h1 class="cp-h1">${e(lm.t)}</h1>
      <p class="cp-sub">${e(s.wbIntro)}</p>
      ${lm.parts.map((p, i) => `<section class="cp-card lt-wb-part"><h2>${m.n}.${i + 1} ${e(p.t)}</h2>
        ${(p.terms || []).length ? `<h3>${e(s.terms)}</h3><dl class="cp-terms">${p.terms.map(([a, b]) => `<dt>${e(a)}</dt><dd>${e(b)}</dd>`).join('')}</dl>` : ''}
        ${(p.q || []).length ? `<h3>${e(s.practice)}</h3><ol>${p.q.map(q => `<li><p>${e(q.q)}</p>${lines(3)}</li>`).join('')}</ol>` : ''}
        <h3>${e(s.notes)}</h3>${lines(3)}</section>`).join('')}
      ${asg && asg.t ? `<section class="cp-card"><h2>${e(s.assignment)}: ${e(asg.t)}</h2><p>${e(strip(asg.brief))}</p>${(asg.tasks || []).length ? `<ol>${asg.tasks.map(x => `<li><p>${e(strip(typeof x === 'string' ? x : (x.t || x.q || '')))}</p>${lines(4)}</li>`).join('')}</ol>` : lines(8)}</section>` : ''}
      ${rc && (rc.ideas || []).length ? `<section class="cp-card"><h2>${e(s.recap)}</h2><ul>${rc.ideas.flat().map(x => `<li>${e(strip(Array.isArray(x) ? x[0] : x))}</li>`).join('')}</ul></section>` : ''}
    </div>`;
    main.querySelector('[data-print]').addEventListener('click', () => window.print());
  }

  // ---------- Final exam ----------
  let F = null, tick = null;
  const fkey = c => 'lt-final:' + c.uid + ':' + c.C.id;
  function pool(c){
    const out = [];
    c.built().forEach(m => { const lm = c.loc(m); (m.quiz || []).forEach((q, qi) => out.push({ m:m.id, qi, q:lm.quiz[qi] || q })); });
    return out;
  }
  function limitMin(c){ const x = (c.EXS || {}).final; return x && x.timeLimit ? +x.timeLimit : 0; }
  function shuffled(a){ a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function finalPage(main, c){
    const s = L(c), e = c.esc, D = c.D(), fs = D.final || {}, all = pool(c), mods = c.built(), left = mods.filter(m => !c.passed(m)).length;
    clearInterval(tick);
    try { const k = JSON.parse(sessionStorage.getItem(fkey(c)) || 'null'); if (k && (!F || F.at !== k.at)) F = k; } catch(err) {}
    if (F && F.deadline && Date.now() > F.deadline) return hand(main, c, true);
    if (F) return exam(main, c);
    const n = Math.min(40, all.length), lim = limitMin(c), canStart = all.length && (left === 0 || c.owner);
    main.innerHTML = `<div class="cp-wrap"><div class="cp-card cp-quiz"><span class="cp-kick">${e(s.finalKick)}</span><h1 class="cp-h1">${e(s.final)}</h1>
      <p class="cp-sub">${all.length ? e(s.finalDesc(n, c.C.pass, lim)) : e(s.none)}</p>
      ${left && all.length ? `<p class="cp-sub"><b>${e(s.finalLocked(left))}</b></p>` : ''}
      <p class="cp-meta"><span>${e(s.tries)}: <b>${fs.tries || 0}</b></span>${fs.best != null ? `<span>${e(s.best)}: <b>${fs.best}%</b></span>` : ''}${(fs.best || 0) >= c.C.pass ? `<span class="chip b">${e(s.passed)}</span>` : ''}</p>
      ${canStart ? `<button class="btn" type="button" data-fstart>${e(fs.tries ? s.retake : s.start)}</button>` : ''}</div>
      ${fs.last ? review(c, fs.last) : ''}
      ${c.owner && c.db ? `<div class="cp-card"><h2>${e(s.setH)}</h2><label class="cp-exrow"><span>${e(s.setLimit)}</span> <select data-flim>${[0, 20, 30, 45, 60, 90, 120].map(x => `<option value="${x}"${lim === x ? ' selected' : ''}>${x ? e(s.min(x)) : e(s.off)}</option>`).join('')}</select></label>
        <button class="btn ghost" type="button" data-fset>${e(s.setSave)}</button> <span class="cp-sub" data-fmsg aria-live="polite"></span></div>` : ''}</div>`;
    const st = main.querySelector('[data-fstart]');
    if (st) st.addEventListener('click', () => {
      const pick = shuffled(all).slice(0, n).map(x => ({ m:x.m, qi:x.qi, order:shuffled(x.q.o.map((_, j) => j)) }));
      F = { at:Date.now(), list:pick, ans:{}, deadline:lim ? Date.now() + lim * 60e3 : 0 };
      keep(c); exam(main, c);
    });
    const fs2 = main.querySelector('[data-fset]');
    if (fs2) fs2.addEventListener('click', async () => {
      const v = +main.querySelector('[data-flim]').value || null;
      const r = await c.db.rpc('course_exam_settings_set', { p_course:c.C.access, p_module:'final', p_item:'', p_minutes:v, p_shuffle:true });
      main.querySelector('[data-fmsg]').textContent = r.error ? r.error.message : s.setOk;
      if (!r.error) c.setEXS(r.data);
    });
  }
  function keep(c){ try { sessionStorage.setItem(fkey(c), JSON.stringify(F)); } catch(e) {} }
  function qOf(c, x){ const m = c.C.modules[x.m]; return m ? (c.loc(m).quiz[x.qi] || m.quiz[x.qi]) : null; }
  function exam(main, c){
    const s = L(c), e = c.esc, n = F.list.length;
    main.innerHTML = `<div class="cp-wrap"><div class="cp-card cp-quiz lt-final-top"><div class="cp-qcount"><span>${e(s.final)}</span><span data-fcount>${e(s.answered(Object.keys(F.ans).length, n))}</span>${F.deadline ? `<span class="cp-clock" id="ltClock" role="timer"></span>` : ''}</div></div>
      <form class="lt-final" data-fform>${F.list.map((x, i) => { const q = qOf(c, x); if (!q) return ''; const multi = q.c.length > 1, a = F.ans[i] || [];
        return `<fieldset class="cp-card cp-quiz"><legend><b>${i + 1}.</b> ${e(q.q)}</legend>${multi ? `<span class="chip a">${e(s.pickAll)}</span>` : ''}
          <div class="cp-opts">${x.order.map(j => `<label class="cp-opt${a.includes(j) ? ' sel' : ''}"><input type="${multi ? 'checkbox' : 'radio'}" name="f${i}" value="${j}"${a.includes(j) ? ' checked' : ''}><span>${e(q.o[j])}</span></label>`).join('')}</div></fieldset>`; }).join('')}
        <div class="cp-card"><button class="btn" type="submit">${e(s.submit)}</button></div></form></div>`;
    const form = main.querySelector('[data-fform]');
    form.addEventListener('change', ev => {
      const i = +ev.target.name.slice(1);
      F.ans[i] = [...form.querySelectorAll('input[name="f' + i + '"]:checked')].map(x => +x.value);
      if (!F.ans[i].length) delete F.ans[i];
      ev.target.closest('.cp-opts').querySelectorAll('.cp-opt').forEach(l => l.classList.toggle('sel', l.querySelector('input').checked));
      main.querySelector('[data-fcount]').textContent = s.answered(Object.keys(F.ans).length, n); keep(c);
    });
    form.addEventListener('submit', ev => { ev.preventDefault(); if (Object.keys(F.ans).length < n && !confirm(s.sure)) return; hand(main, c, false); });
    if (F.deadline) {
      const el = main.querySelector('#ltClock');
      const run = () => { const ms = F.deadline - Date.now(), sec = Math.max(0, Math.ceil(ms / 1000));
        if (!document.body.contains(el)) { clearInterval(tick); return; }
        el.textContent = s.left + ' ' + Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); el.classList.toggle('low', ms < 60e3);
        if (ms <= 0) { clearInterval(tick); hand(main, c, true); } };
      run(); tick = setInterval(run, 1000);
    }
  }
  function hand(main, c, timedOut){
    clearInterval(tick);
    const list = F.list, ok = list.map((x, i) => { const q = qOf(c, x), a = F.ans[i] || []; return !!q && a.length === q.c.length && a.every(v => q.c.includes(v)); });
    const right = ok.filter(Boolean).length, score = Math.round(right / list.length * 100), now = Date.now(), D = c.D(), fs = D.final = D.final || {};
    fs.tries = (fs.tries || 0) + 1; fs.best = Math.max(fs.best || 0, score);
    fs.last = { score, right, total:list.length, at:now, to:!!timedOut, items:list.map((x, i) => ({ m:x.m, qi:x.qi, a:F.ans[i] || [], ok:ok[i] })) };
    fs.log = (fs.log || []).concat([{ at:now, score, right, total:list.length, secs:Math.round((now - F.at) / 1000), to:!!timedOut }]).slice(-20);
    F = null; try { sessionStorage.removeItem(fkey(c)); } catch(e) {}
    c.save(); finalPage(main, c); window.scrollTo(0, 0);
  }
  function review(c, last){
    const s = L(c), e = c.esc, pass = last.score >= c.C.pass;
    return `<div class="cp-card"><span class="cp-score" style="color:${pass ? 'var(--ok)' : 'var(--no)'}">${last.score}%</span>
      <h2>${e(pass ? s.resPass : s.resFail(c.C.pass))}</h2>${last.to ? `<p class="cp-sub">${e(s.timeUp)}</p>` : ''}
      <h3>${e(s.review)}</h3><ul class="cp-review">${(last.items || []).map(x => { const q = qOf(c, x); if (!q) return '';
        return `<li class="${x.ok ? '' : 'no'}"><b>${x.ok ? '✓' : '✕'}</b> ${e(q.q)}${x.ok ? '' : `<br><span class="cp-why">${e(s.right + q.c.map(j => q.o[j]).join(' + '))}. ${e(q.why || '')}</span>`}</li>`; }).join('')}</ul></div>`;
  }

  window.LH_PLUG = {
    pages:{ final:(main, c) => finalPage(main, c), workbook:(main, c, k) => workbook(main, c, k) },
    afterPart,
    homeLinks:c => { const s = L(c); return `<a class="btn ghost" href="#/final">${c.esc(s.final)}</a><a class="btn ghost" href="/app/#studytools/saved">${c.esc(s.savedList)}</a>`; },
    overviewLinks:(c, m) => `<p class="lt-wb-link"><a class="btn ghost" href="#/workbook/${c.esc(m.id)}">${c.esc(L(c).workbook)}</a></p>`
  };
})();
