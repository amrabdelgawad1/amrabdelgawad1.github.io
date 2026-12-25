// "Listen and spot the mistake" drills, one at the end of each module, read aloud by the browser's own voice (free).
// Also adds the end-of-module scenario to the Dispositions modules that close without one.
// Data: /course-drills/<course>.json (original practice lines, not the quizzes). Progress stays on this device.
// Loaded by every course page after its player. It only watches the page, so the players need no change.
(function(){
  'use strict';
  const path = location.pathname;
  const key = path.indexOf('/course/') === 0 ? 'acq'
    : ({ psychology:'psy', dispo:'dsp', course:'mkt' })[path.split('/')[2]] || path.split('/')[2];
  const main = document.getElementById('cpMain') || document.getElementById('app') || document.getElementById('htMain');
  if (!key || !main) return;

  const W = {
    en:{ kick:'Listening drill', h:'Listen and spot the mistake', p:'Play the call, then pick the line with the mistake.', all:'Play all', stop:'Stop',
      speed:'Speed', words:'Show the words', hide:'Hide the words', line:'Line', play:'Play', pick:'This is the mistake',
      no:'Not that one. Listen again.', yes:'Correct.', again:'Start over', done:'Done',
      none:'This browser cannot read aloud, so the words are shown.', scen:'End of module' },
    ar:{ kick:'تدريب استماع', h:'استمع واكتشف الخطأ', p:'شغّل المكالمة ثم اختر السطر الذي فيه الخطأ.', all:'تشغيل الكل', stop:'إيقاف',
      speed:'السرعة', words:'اعرض الكلمات', hide:'أخفِ الكلمات', line:'السطر', play:'تشغيل', pick:'هنا الخطأ',
      no:'ليس هذا. استمع مرة أخرى.', yes:'صحيح.', again:'ابدأ من جديد', done:'تم',
      none:'هذا المتصفح لا يقرأ بصوت، لذلك تظهر الكلمات.', scen:'نهاية الوحدة' }
  };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
  const synth = window.speechSynthesis && window.SpeechSynthesisUtterance ? window.speechSynthesis : null;
  let data = null;
  const load = () => data || (data = fetch('/course-drills/' + key + '.json?v=1').then(r => r.ok ? r.json() : null).catch(() => null));
  const uid = () => (window.LH_DB && window.LH_DB.uid) || 'me';
  const saved = mid => { try { return localStorage.getItem('ls1:' + uid() + ':' + key + ':' + mid) === '1'; } catch(e){ return false; } };
  const keep = mid => { try { localStorage.setItem('ls1:' + uid() + ':' + key + ':' + mid, '1'); } catch(e){} };

  let playing = 0;
  const stop = () => { playing++; if (synth) synth.cancel(); };

  function card(doc, mid, d, lang){
    const w = W[lang] || W.en, el = doc.createElement('section');
    el.className = 'ls'; el.dataset.ls = mid; el.dir = lang === 'ar' ? 'rtl' : 'ltr'; el.lang = lang;
    let shown = !synth, solved = false;
    el.innerHTML = '<span class="ls-kick">' + w.kick + (saved(mid) ? ' · ' + w.done + ' ✓' : '') + '</span><h2>' + w.h + '</h2><p>' + w.p + '</p>' +
      '<p dir="ltr" lang="en"><b>' + esc(d.s) + '</b></p>' + (synth ? '' : '<p>' + w.none + '</p>') +
      '<div class="ls-bar"><button type="button" class="ls-main" data-all' + (synth ? '' : ' disabled') + '>' + w.all + '</button><button type="button" data-stop>' + w.stop + '</button>' +
      '<label>' + w.speed + ' <select data-rate><option value="0.8">0.8x</option><option value="1" selected>1x</option><option value="1.2">1.2x</option></select></label>' +
      '<button type="button" data-words aria-pressed="' + shown + '">' + (shown ? w.hide : w.words) + '</button></div>' +
      '<ol>' + d.l.map((l, i) => '<li data-i="' + i + '"><b>' + w.line + ' ' + (i + 1) + ' · <bdi>' + esc(l[0]) + '</bdi></b><p class="ls-say" dir="ltr" lang="en"' + (shown ? '' : ' hidden') + '>' + esc(l[1]) + '</p>' +
        '<div class="ls-acts"><button type="button" data-play="' + i + '"' + (synth ? '' : ' disabled') + ' aria-label="' + w.play + ' ' + w.line + ' ' + (i + 1) + '">▶ ' + w.play + '</button>' +
        '<button type="button" data-pick="' + i + '">' + w.pick + '</button></div></li>').join('') + '</ol>' +
      '<p class="ls-fb" role="status" aria-live="polite"></p><div class="ls-acts"><button type="button" data-again hidden>' + w.again + '</button></div>';

    const rows = [...el.querySelectorAll('li')], fb = el.querySelector('.ls-fb');
    const words = on => { shown = on; el.querySelectorAll('.ls-say').forEach(p => p.hidden = !on); const b = el.querySelector('[data-words]'); b.textContent = on ? w.hide : w.words; b.setAttribute('aria-pressed', on); };
    const speakers = [...new Set(d.l.map(l => l[0]))];
    function say(list){
      stop(); if (!synth) return;
      const run = playing, rate = +el.querySelector('[data-rate]').value;
      const voices = synth.getVoices().filter(v => /^en(-|_|$)/i.test(v.lang));
      const next = k => {
        rows.forEach(r => r.classList.remove('on'));
        if (run !== playing || k >= list.length || !el.isConnected) return;
        const i = list[k], who = speakers.indexOf(d.l[i][0]), u = new SpeechSynthesisUtterance(d.l[i][1]);
        u.lang = 'en-US'; u.rate = rate; u.pitch = who % 2 ? 0.85 : 1.1;
        if (voices.length) u.voice = voices[who % Math.min(2, voices.length)];
        u.onend = () => next(k + 1); u.onerror = () => { rows[i].classList.remove('on'); };
        rows[i].classList.add('on'); synth.speak(u);
      };
      next(0);
    }
    el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      e.stopPropagation();
      if (b.hasAttribute('data-all')) say(d.l.map((l, i) => i));
      else if (b.hasAttribute('data-stop')) { stop(); rows.forEach(r => r.classList.remove('on')); }
      else if (b.hasAttribute('data-play')) say([+b.dataset.play]);
      else if (b.hasAttribute('data-words')) words(!shown);
      else if (b.hasAttribute('data-pick')) {
        if (solved) return;
        const i = +b.dataset.pick;
        if (i === d.x) { solved = true; keep(mid); words(true); rows[i].classList.add('hit'); fb.textContent = w.yes + ' '; const s = doc.createElement('bdi'); s.dir = 'ltr'; s.textContent = d.w; fb.appendChild(s);
          el.querySelectorAll('[data-pick]').forEach(x => x.disabled = true); el.querySelector('[data-again]').hidden = false; }
        else { rows[i].classList.add('miss'); b.disabled = true; fb.textContent = w.no; }
      } else if (b.hasAttribute('data-again')) {
        solved = false; stop(); words(!synth); fb.textContent = ''; b.hidden = true;
        rows.forEach(r => r.classList.remove('hit', 'miss', 'on')); el.querySelectorAll('[data-pick]').forEach(x => x.disabled = false);
      }
    });
    return el;
  }
  function style(doc){ if (!doc.getElementById('lsCss')) { const s = doc.createElement('link'); s.id = 'lsCss'; s.rel = 'stylesheet'; s.href = '/course-listen.css?v=1'; doc.head.appendChild(s); } }

  // Which module's end is on screen? Returns { mid, host, before, scen } or null. A locked module shows none of the markers.
  function spot(){
    const h = location.hash.replace(/^#\/?/, '').split('/'), mod = h[0], k = h[1] || '';
    if (key === 'acq') {   // #/m/<module>/c/<N>.checkpoint or /a/<N>.assignment: the item id carries the module number
      const n = mod === 'm' && /^[ac]$/.test(h[2] || '') && (h[3] || '').match(/^(\d+)\./), host = n && main.querySelector('main#main');
      return host ? { mid:'m' + n[1], host:host.lastElementChild && host.lastElementChild.matches('.page') ? host.lastElementChild : host } : null;
    }
    if (!/^m\d+$/.test(mod)) return null;
    if (key === 'psy') {
      const host = main.querySelector('#content'), end = host && (!k || host.querySelector('#quiz:not(.practice)'));
      return host ? (end ? { mid:mod, host } : null) : (!k && main.querySelector('.cp-wrap') ? { mid:mod, host:main.querySelector('.cp-wrap') } : null);
    }
    const wrap = main.querySelector('.cp-wrap'); if (!wrap) return null;
    const end = /^(recap|assignment|quiz|results)$/.test(k) && wrap.querySelector('[data-a="brief"],[data-a="ideas"],[data-qstart],.cp-review');
    if (end) return { mid:mod, host:wrap, before:wrap.querySelector(':scope > .cp-foot') };
    if (key === 'dsp' && /^\d+$/.test(k) && wrap.querySelector('.cp-lesson')) return { mid:mod, host:wrap, before:wrap.querySelector(':scope > .cp-foot'), part:+k };
    return null;
  }

  function place(){
    const s = spot(); if (!s) return;
    load().then(j => {
      if (!j) return;
      const now = spot(); if (!now) return;
      const lang = main.lang === 'ar' || document.documentElement.lang === 'ar' ? 'ar' : 'en';
      const add = el => { if (now.before && now.before.parentNode === now.host) now.host.insertBefore(el, now.before); else now.host.appendChild(el); };
      if (now.part) {   // Dispositions: the scenario sits under the last part of a module that has none there
        const src = (j.scen || {})[now.mid], plan = (window.COURSE && window.COURSE.modules || {})[now.mid];
        if (src && plan && plan.parts && now.part === plan.parts.length && window.CourseIX && !main.querySelector('[data-lsscen]')) {
          const box = document.createElement('section'); box.className = 'cp-card'; box.dataset.lsscen = now.mid; box.dir = 'ltr'; box.lang = 'en';
          box.innerHTML = window.CourseIX.expand(src); add(box); window.CourseIX.mount(main);
        }
        return;
      }
      const d = (j.drills || {})[now.mid];
      if (!d || now.host.querySelector('.ls')) return;
      style(document); add(card(document, now.mid, d, lang));
    });
  }

  // High-Ticket Sales: each module is one page inside a frame, so the drill goes at the end of that page.
  function placeFrame(){
    const f = main.querySelector('iframe.ht-frame'); if (!f || f.dataset.ls) return;
    f.dataset.ls = '1';
    const put = () => load().then(j => {
      const doc = f.contentDocument, mid = location.hash.replace(/^#\/?/, '').split('/')[0], d = j && (j.drills || {})[mid];
      if (!d || !doc || !doc.body || doc.querySelector('.ls') || !doc.querySelector('article')) return;
      const last = [...doc.querySelectorAll('article')].pop();
      style(doc); last.parentNode.appendChild(card(doc, mid, d, 'en'));
    });
    f.addEventListener('load', put); put();
  }

  let t = 0;
  const run = () => { clearTimeout(t); t = setTimeout(key === 'hts' ? placeFrame : place, 60); };
  new MutationObserver(run).observe(main, { childList:true, subtree:true });
  window.addEventListener('hashchange', () => { stop(); run(); });
  window.addEventListener('pagehide', stop);
  run();
})();
