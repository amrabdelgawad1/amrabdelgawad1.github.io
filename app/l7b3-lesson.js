// Lane 7 batch 3: on every lesson, "Listen" (the device reads the lesson aloud, for audio only study) and "Print lesson";
// video speed follows the learner to other devices. Rides on LessonQA.mount like lesson-rate.js, which loads this file.
// Listen uses the voice built into the browser: no recording is made or published.
(function(){
  'use strict';
  const QA = window.LessonQA; if (!QA || QA.__l73) return;
  QA.__l73 = true;
  const W = { listen:['Listen', 'استمع'], stop:['Stop listening', 'أوقف الاستماع'], print:['Print lesson', 'اطبع الدرس'], none:['This browser can’t read aloud.', 'هذا المتصفح لا يدعم القراءة الصوتية.'],
    link:['Copy lesson link', 'انسخ رابط الدرس'], copied:['Link copied. It opens for people who have this course.', 'تم نسخ الرابط. يفتح لمن لديه هذه الدورة.'],
    hint:['Read aloud by your device. Keep the screen on while you walk.', 'يقرأ جهازك النص بصوت عالٍ. أبقِ الشاشة مضاءة أثناء المشي.'] };
  const orig = QA.mount;
  QA.mount = function(box, o){
    const r = orig.apply(this, arguments);
    try { tools(box, o || {}); } catch (e) { console.warn('lesson tools', e); }
    return r;
  };
  // the lesson's own words: climb from the questions box until there is text, then drop the boxes and controls
  function lessonCopy(box){
    let el = box.parentElement, copy = null;
    for (let i = 0; el && i < 3 && el !== document.body; i++, el = el.parentElement) {
      copy = el.cloneNode(true);
      copy.querySelectorAll('.lqa,.lr-box,.l7-lesson,.l7-tools,script,style,nav,button,form,video,audio,iframe,input,select,textarea').forEach(x => x.remove());
      if (copy.textContent.trim().length > 200) break;
    }
    return copy;
  }
  let speaking = null;
  function stop(){ if (!speaking) return; const b = speaking; speaking = null; window.speechSynthesis.cancel(); b.textContent = b.dataset.listen; b.setAttribute('aria-pressed', 'false'); }
  addEventListener('hashchange', stop); addEventListener('pagehide', stop);
  function say(box, button){
    const copy = lessonCopy(box); if (!copy) return;
    const parts = [];
    const blocks = copy.querySelectorAll('h1,h2,h3,h4,p,li,td,th,summary,dt,dd');
    (blocks.length ? [...blocks] : [copy]).forEach(n => {
      if (n.querySelector && n.querySelector('p,li')) return;
      const t = n.textContent.replace(/\s+/g, ' ').trim();
      // short pieces: long ones are cut off by some browsers
      if (t) (t.match(/[^.!?؟]{1,220}(?:[.!?؟]+|\s|$)/g) || [t]).forEach(s => parts.push(s.trim()));
    });
    if (!parts.length) return;
    speaking = button; button.textContent = button.dataset.stop; button.setAttribute('aria-pressed', 'true');
    let rate = 1; try { rate = +localStorage.getItem('lessonSpeed') || 1; } catch (e) {}
    const next = i => {
      if (speaking !== button) return;
      if (i >= parts.length || !button.isConnected) return stop();
      const u = new SpeechSynthesisUtterance(parts[i]);
      u.lang = /[\u0600-\u06FF]/.test(parts[i]) ? 'ar-SA' : 'en-US'; u.rate = rate;
      u.onend = () => next(i + 1); u.onerror = () => stop();
      window.speechSynthesis.speak(u);
    };
    window.speechSynthesis.cancel(); next(0);
  }
  function printLesson(box){
    const copy = lessonCopy(box); if (!copy) return;
    const sheet = document.createElement('div'); sheet.id = 'l7Print'; sheet.dir = 'auto';
    while (copy.firstChild) sheet.appendChild(copy.firstChild);
    document.body.appendChild(sheet); document.body.classList.add('l7-printing');
    const done = () => { sheet.remove(); document.body.classList.remove('l7-printing'); removeEventListener('afterprint', done); };
    addEventListener('afterprint', done);
    window.print();
  }
  // ---------- video speed, kept on the account ----------
  let db = null, uid = null, synced = false, last = null, timer = 0;
  async function syncSpeed(o){
    if (synced) return;
    synced = true; db = o.db;
    const s = await db.auth.getSession().then(x => x.data && x.data.session, () => null);
    if (!s) return;
    uid = s.user.id;
    const r = await db.from('learn_notes').select('data').eq('user_id', uid).eq('course', 'tools').eq('tool', 'speed').maybeSingle().then(x => x, () => ({}));
    const v = r.data && r.data.data && +r.data.data.v;
    if (v >= 0.5 && v <= 3) { last = v; try { localStorage.setItem('lessonSpeed', String(v)); } catch (e) {} }
  }
  // only a speed the learner picked in a player (which writes lessonSpeed) is saved, not the reset a new video does
  document.addEventListener('ratechange', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      let v = 0; try { v = +localStorage.getItem('lessonSpeed') || 0; } catch (e) {}
      if (!uid || !v || v === last) return;
      last = v;
      db.from('learn_notes').upsert({ user_id:uid, course:'tools', tool:'speed', data:{ v, at:Date.now() }, updated_at:new Date().toISOString() }).then(() => {}, () => {});
    }, 1500);
  }, true);

  function tools(box, o){
    if (o.db) syncSpeed(o).catch(() => {});
    if (!box || !box.parentNode || o.item == null) return;
    const ar = o.lang === 'ar' ? 1 : 0, w = k => W[k][ar];
    stop();
    box.parentNode.querySelectorAll(':scope > .l7-tools').forEach(x => x.remove());
    const el = document.createElement('div'); el.className = 'l7-tools'; if (ar) el.dir = 'rtl';
    const button = (text, fn) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.onclick = () => fn(b); el.appendChild(b); return b; };
    const listen = button(w('listen'), b => {
      if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) { note.textContent = w('none'); return; }
      if (speaking === b) return stop();
      stop(); note.textContent = w('hint'); say(box, b);
    });
    listen.dataset.listen = w('listen'); listen.dataset.stop = w('stop'); listen.setAttribute('aria-pressed', 'false');
    button(w('print'), () => printLesson(box));
    button(w('link'), () => {
      const url = o.link ? new URL(o.link, location.origin).href : location.href;
      const show = () => { note.textContent = url; };
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => { note.textContent = w('copied'); }, show); else show();
    });
    const note = document.createElement('p'); note.setAttribute('role', 'status'); el.appendChild(note);
    box.parentNode.insertBefore(el, box);
  }
  if (!document.querySelector('link[href^="/app/l7b3-lesson.css"]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/app/l7b3-lesson.css?v=1'; document.head.appendChild(l); }
})();
