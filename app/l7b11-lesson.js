// Lane 7 batch 11, on lessons: notes pinned to a second of the video, and the lesson's key terms as flip cards.
// Rides on LessonQA.mount like the other lesson add-ons; lesson-rate.js loads this file.
// Notes are the learner's own row in learn_notes (course "tools", tool "vnotes").
(function(){
  'use strict';
  const QA = window.LessonQA; if (!QA || QA.__l711) return;
  QA.__l711 = true;
  const W = { notes:['Video notes', 'ملاحظات الفيديو'], add:['Pin a note at', 'ثبّت ملاحظة عند'], ph:['Your note for this moment', 'ملاحظتك على هذه اللحظة'], save:['Save', 'احفظ'],
    none:['No notes on this video yet. Pause where it matters and write one.', 'لا توجد ملاحظات على هذا الفيديو بعد. أوقفه عند النقطة المهمة واكتب ملاحظة.'], drop:['Delete', 'احذف'],
    fail:['Couldn’t save. Try again.', 'تعذر الحفظ. حاول مرة أخرى.'], flip:['Study these as flip cards', 'ادرسها كبطاقات'], list:['Show the list', 'اعرض القائمة'], tap:['Tap a card to turn it.', 'اضغط على البطاقة لقلبها.'] };
  const clock = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  const make = (tag, text, cls) => { const n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; return n; };
  const button = (text, fn) => { const b = make('button', text); b.type = 'button'; b.onclick = () => fn(b); return b; };

  function cards(o, w){
    const list = document.querySelector('[data-a="terms"] dl.cp-terms');
    if (!list || list.parentNode.querySelector('.l7f-go')) return;
    const terms = [...list.querySelectorAll('dt')].map(dt => [dt.textContent, (dt.nextElementSibling || {}).textContent || '']);
    if (!terms.length) return;
    const grid = make('div', null, 'l7f'); grid.hidden = true;
    grid.appendChild(make('p', w('tap'), 'l7f-hint'));
    terms.forEach(([term, def]) => {
      const c = button(term, b => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); b.textContent = on ? def : term; });
      c.setAttribute('aria-pressed', 'false'); c.setAttribute('aria-live', 'polite'); grid.appendChild(c);
    });
    const go = button(w('flip'), b => { grid.hidden = !grid.hidden; list.hidden = !grid.hidden; b.textContent = w(grid.hidden ? 'flip' : 'list'); });
    go.className = 'l7f-go';
    list.before(go); list.after(grid);
  }

  async function notes(box, o, w){
    if (!o.db || o.item == null) return;
    // the video is put on the page after its own checks, so look for it for a while
    let v = null;
    for (let i = 0; i < 40 && box.isConnected && !(v = document.getElementById('lv')); i++) await new Promise(r => setTimeout(r, 500));
    if (!v || !box.isConnected) return;
    const s = await o.db.auth.getSession(), uid = s && s.data && s.data.session && s.data.session.user.id;
    if (!uid) return;
    const key = o.course + '|' + o.module + '|' + o.item;
    const read = async () => {
      const r = await o.db.from('learn_notes').select('data').eq('user_id', uid).eq('course', 'tools').eq('tool', 'vnotes').maybeSingle();
      if (r.error) throw r.error;
      return (r.data && r.data.data && r.data.data.items) || {};
    };
    let mine;
    try { mine = (await read())[key] || []; } catch (e) { return; }
    if (!box.isConnected || document.querySelector('.l7n')) return;
    document.querySelectorAll('.l7n-vb').forEach(x => x.remove());
    const el = make('nav', null, 'l7n'); el.setAttribute('aria-label', w('notes')); if (o.lang === 'ar') el.dir = 'rtl';
    const form = make('form'), input = make('input'), send = make('button'), list = make('ul'), msg = make('p');
    input.maxLength = 500; input.placeholder = w('ph'); input.setAttribute('aria-label', w('ph')); input.dir = 'auto'; msg.setAttribute('role', 'status');
    send.type = 'submit';
    let at = 0;
    const label = () => { send.textContent = (el.classList.contains('open') ? w('save') + ' · ' : '+ ' + w('add') + ' ') + clock(at); };
    const mark = () => { if (!input.value) { at = Math.floor(v.currentTime || 0); label(); } };
    // the notes sit right under the video; the video element can be redrawn, so listen on its box
    const home = document.getElementById('videoBox') || v.parentNode;
    home.addEventListener('timeupdate', () => { v = document.getElementById('lv') || v; mark(); }, true);
    input.addEventListener('focus', mark); mark(); label();
    // read again before writing, so notes made on another lesson or device are kept
    async function change(fn){
      try {
        const all = await read(), next = fn(all[key] || []);
        if (next.length) all[key] = next; else delete all[key];
        const r = await o.db.from('learn_notes').upsert({ user_id:uid, course:'tools', tool:'vnotes', data:{ items:all }, updated_at:new Date().toISOString() }, { onConflict:'user_id,course,tool' });
        if (r.error) throw r.error;
        mine = next; msg.textContent = ''; draw(); return true;
      } catch (e) { msg.textContent = w('fail'); return false; }
    }
    function draw(){
      list.textContent = '';
      if (!mine.length) { list.appendChild(make('li', w('none'), 'l7n-none')); return; }
      mine.forEach(n => {
        const li = make('li'), go = button(clock(n.t), () => { v.currentTime = n.t; v.scrollIntoView({ block:'center', behavior:'smooth' }); }), text = make('span', n.text), x = button(w('drop'), () => change(a => a.filter(y => y.id !== n.id)));
        text.dir = 'auto'; li.append(go, text, x); list.appendChild(li);
      });
    }
    form.onsubmit = async e => {
      e.preventDefault();
      const text = input.value.trim(); if (!text) return;
      send.disabled = true;
      if (await change(a => a.concat({ id:Date.now().toString(36), t:at, text }).sort((p, q) => p.t - q.t))) shut();
      send.disabled = false;
    };
    // closed, it is one small button; the writing box opens only when asked for
    const shut = () => { el.classList.remove('open'); input.value = ''; mark(); };
    send.addEventListener('click', e => { if (el.classList.contains('open')) return; e.preventDefault(); el.classList.add('open'); mark(); input.focus(); });
    input.addEventListener('keydown', e => { if (e.key === 'Escape') { shut(); send.focus(); } });
    input.addEventListener('blur', () => setTimeout(() => { if (!input.value.trim() && !form.contains(document.activeElement)) shut(); }, 150));
    form.append(input, send);
    el.append(make('h3', w('notes')), form, list, msg);
    home.after(el);
    // a comment button in the video's own controls, next to the volume
    const vol = home.querySelector('#vvol');
    if (vol) {
      const b = make('button'); b.type = 'button'; b.className = 'vb l7n-vb'; b.title = w('add'); b.setAttribute('aria-label', w('add'));
      b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a8 8 0 0 1-8 8H4l2.3-2.9A8 8 0 1 1 21 12z"/><path d="M9.5 12h7M13 8.5v7"/></svg>';
      b.addEventListener('click', () => {
        const vid = document.getElementById('lv') || v; vid.pause();
        const wrap = home.querySelector('#vwrap'), fs = home.querySelector('#vfs');
        if (wrap && fs && wrap.classList.contains('isfs')) fs.click();   // the writing box is under the video, so leave full screen
        at = Math.floor(vid.currentTime || 0); el.classList.add('open'); label();
        setTimeout(() => { input.focus(); el.scrollIntoView({ block:'nearest', behavior:'smooth' }); }, 60);
      });
      vol.after(b); el.classList.add('icon');
    }
    draw();   // show the notes already saved for this video
  }

  const orig = QA.mount;
  QA.mount = function(box, o){
    const r = orig.apply(this, arguments);
    const opts = o || {}, ar = opts.lang === 'ar' ? 1 : 0, w = k => W[k][ar];
    if (box && box.parentNode) {
      document.querySelectorAll('.l7n').forEach(x => x.remove());
      try { cards(opts, w); } catch (e) { console.warn('flip cards', e); }
      notes(box, opts, w).catch(e => console.warn('video notes', e));
    }
    return r;
  };
  if (!document.querySelector('link[href^="/app/l7b11-lesson.css"]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/app/l7b11-lesson.css?v=4'; document.head.appendChild(l); }
})();
