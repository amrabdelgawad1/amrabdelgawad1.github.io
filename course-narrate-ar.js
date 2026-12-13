// Dec 2026: Arabic narration in Amr's cloned voice, inside the lessons (Psychology sections and Marketing parts).
// The PC worker (Voice Studio, Chatterbox with the teaching_ar clip) narrates a job and saves it in Cloudflare R2:
//   course/content/<course>/narration/ar/<module>/<lesson>.mp3 (+ .json: captions and chapters)
// Psychology already sends sections from app/psychology/narrate.js; this file adds:
//   ArNarrate.listen(box, { db, course, module, lesson, lang })   everyone who can open the course: a player when the MP3 exists
//   ArNarrate.owner(box, { db, course, module, lesson, html, title, all:[{ lesson, html, title }] })   owner: send to Voice Studio
//   ArNarrate.script(html)   lesson HTML -> speakable script ("# " lines are spoken headings and chapters)
// Learners never see anything when there is no narration yet. Needs /media.js (and /course-ix.js for interactive blocks).
(function () {
  'use strict';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]; }); };
  var end = function (s) { return /[.!?:…؟]["'”’)]?$/.test(s) ? s : s + '.'; };
  var clean = function (t) { return String(t || '').replace(/[⁦-⁩‎‏]/g, '').replace(/\s*(?:→|->)\s*/g, '، ثم ').replace(/\s+/g, ' ').replace(/\s+([.,،;:!?؟])/g, '$1').trim(); };
  var key = function (o, ext) { return 'course/content/' + o.course + '/narration/ar/' + o.module + '/' + o.lesson + ext; };
  var notAllowed = function (e) { return /row-level|permission|policy|JWT|42501/i.test((e && e.message) || ''); };

  // Same rules as app/psychology/narrate.js: headings -> "# " lines, lists -> sentences, tables row by row, widgets left out.
  function script(html) {
    if (window.CourseIX) html = window.CourseIX.speak(html, { html:true });
    var doc = new DOMParser().parseFromString('<div>' + (html || '') + '</div>', 'text/html');
    var root = doc.body.firstChild, out = [];
    root.querySelectorAll('script,style,img,svg,input,textarea,button,select,canvas,iframe,video,audio,figure,.chip').forEach(function (n) { n.remove(); });
    (function walk(el) {
      Array.prototype.forEach.call(el.children, function (n) {
        var tag = n.tagName.toLowerCase();
        if (/^h[1-6]$/.test(tag)) { var h = clean(n.textContent); if (h) out.push('# ' + h.replace(/[.:،]$/, '')); return; }
        if (tag === 'ul' || tag === 'ol') { var items = []; n.querySelectorAll(':scope > li').forEach(function (li) { var x = clean(li.textContent); if (x) items.push(end(x)); }); if (items.length) out.push(items.join(' ')); return; }
        if (tag === 'dl') { var terms = []; n.querySelectorAll(':scope > dt').forEach(function (dt) { var dd = dt.nextElementSibling, a = clean(dt.textContent), b = dd ? clean(dd.textContent) : ''; if (a) terms.push(a + (b ? ': ' + end(b) : '.')); }); if (terms.length) out.push(terms.join(' ')); return; }
        if (tag === 'table') {
          var head = null;
          n.querySelectorAll('tr').forEach(function (tr) {
            var cells = Array.prototype.map.call(tr.children, function (c) { return clean(c.textContent); });
            if (!head && tr.querySelector('th')) { head = cells; return; }
            var row = cells.map(function (v, k) { return v ? ((head && head[k]) ? head[k] + ': ' : '') + end(v) : ''; }).filter(Boolean).join(' ');
            if (row) out.push(row);
          });
          return;
        }
        if (tag === 'p' || tag === 'blockquote' || tag === 'dd' || tag === 'dt') { var p = clean(n.textContent); if (p) out.push(p); return; }
        if (n.children.length) return walk(n);
        var t = clean(n.textContent); if (t) out.push(t);
      });
    })(root);
    return out.join('\n\n');
  }

  // ---------- player for everyone ----------
  var CSS = '.arn{margin:14px 0;padding:12px 14px;border:1px solid rgba(127,127,127,.3);border-radius:12px;display:flex;flex-direction:column;gap:8px;font-family:"IBM Plex Sans Arabic",Inter,sans-serif}' +
    '.arn .arn-h{display:flex;align-items:center;gap:8px;font-weight:700;font-size:14px}.arn .arn-h svg{flex:none}' +
    '.arn audio{width:100%}.arn .arn-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:13px;opacity:.9}' +
    '.arn button{font:inherit;font-size:13px;padding:4px 10px;border-radius:999px;border:1px solid rgba(127,127,127,.4);background:transparent;color:inherit;cursor:pointer}' +
    '.arn button[aria-pressed="true"]{background:rgba(127,127,127,.18);font-weight:700}.arn .arn-cap{font-size:16px;line-height:1.7;min-height:1.7em}' +
    '.arn details summary{cursor:pointer;font-size:13px}.arn ol{margin:6px 0 0;padding-inline-start:20px}.arn ol button{border:0;padding:2px 0;text-align:start}';
  function style() { if (document.getElementById('arnCss')) return; var s = document.createElement('style'); s.id = 'arnCss'; s.textContent = CSS; document.head.appendChild(s); }
  var T = {
    ar:{ h:'استمع إلى الدرس بصوت عمرو', speed:'السرعة', ch:'الأجزاء', cap:'إظهار النص مع الصوت' },
    en:{ h:'Listen in Arabic, in Amr’s voice', speed:'Speed', ch:'Chapters', cap:'Show the words as it plays' }
  };
  var mmss = function (s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); };

  async function listen(box, o) {
    if (!box || !o || !o.db || !window.AmrMedia) return;
    var M = window.AmrMedia(o.db), src = await M.url(key(o, '.mp3'), true);
    if (!src || !document.contains(box)) { box.innerHTML = ''; return; }
    var info = null; try { var j = await M.url(key(o, '.json'), true); if (j) { var r = await fetch(j); if (r.ok) info = await r.json(); } } catch (e) {}
    if (!document.contains(box)) return;
    style();
    var t = T[o.lang === 'en' ? 'en' : 'ar'];
    var okRow = function (r) { return Array.isArray(r) && isFinite(+r[0]) && r[1] != null; };
    var caps = info && info.captions && Array.isArray(info.captions.ar) ? info.captions.ar.filter(okRow).map(function (r) { return [+r[0], String(r[1])]; }) : [];
    var chs = info && Array.isArray(info.chapters) ? info.chapters.filter(okRow).map(function (r) { return [+r[0], String(r[1])]; }) : [];
    box.innerHTML = '<section class="arn" dir="rtl" lang="ar" aria-label="' + esc(t.h) + '">' +
      '<div class="arn-h"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1v-6h3zM3 19a2 2 0 0 0 2 2h1v-6H3z"/></svg>' + esc(t.h) + '</div>' +
      '<audio controls preload="metadata" controlslist="nodownload noplaybackrate" src="' + esc(src) + '"></audio>' +
      '<div class="arn-row" role="group" aria-label="' + esc(t.speed) + '"><span>' + esc(t.speed) + ':</span>' +
        [1, 1.25, 1.5].map(function (v) { return '<button type="button" data-rate="' + v + '" aria-pressed="' + (v === 1) + '">' + v + '×</button>'; }).join('') +
        (caps.length ? '<label style="margin-inline-start:auto"><input type="checkbox" data-cap checked> ' + esc(t.cap) + '</label>' : '') + '</div>' +
      (caps.length ? '<div class="arn-cap" aria-live="off"></div>' : '') +
      (chs.length > 1 ? '<details><summary>' + esc(t.ch) + ' (' + chs.length + ')</summary><ol>' + chs.map(function (c) { return '<li><button type="button" data-at="' + c[0] + '">' + esc(c[1]) + ' · ' + mmss(c[0]) + '</button></li>'; }).join('') + '</ol></details>' : '') +
      '</section>';
    var a = box.querySelector('audio'), capEl = box.querySelector('.arn-cap'), capOn = box.querySelector('[data-cap]');
    box.querySelectorAll('[data-rate]').forEach(function (b) { b.addEventListener('click', function () { a.playbackRate = +b.dataset.rate; box.querySelectorAll('[data-rate]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); }); });
    box.querySelectorAll('[data-at]').forEach(function (b) { b.addEventListener('click', function () { a.currentTime = +b.dataset.at; a.play().catch(function () {}); }); });
    if (capEl) {
      var last = -1;
      a.addEventListener('timeupdate', function () {
        var i = -1; for (var k = 0; k < caps.length && caps[k][0] <= a.currentTime + 0.05; k++) i = k;
        if (i !== last) { last = i; capEl.textContent = i >= 0 && (!capOn || capOn.checked) ? caps[i][1] : ''; }
      });
      if (capOn) capOn.addEventListener('change', function () { last = -2; capEl.hidden = !capOn.checked; });
    }
  }

  // ---------- owner: send to Voice Studio ----------
  var words = { queued:'waiting for your PC', running:'being narrated', done:'narrated', failed:'failed', cancelled:'cancelled' };
  var job = function (o, x) {
    return { title:(o.titlePrefix || o.course) + ' ' + (x.title || x.lesson) + ' (AR)', text:script(x.html), language:'ar', mood:'teaching',
      target:{ mode:'lesson', course:o.course, lang:'ar', module:o.module, lesson:x.lesson } };
  };
  async function latest(db, o, ids) {
    var r = await db.from('voice_jobs').select('id,status,progress,message,created_at,target').eq('target->>course', o.course).eq('target->>module', o.module)
      .eq('target->>lang', 'ar').in('target->>lesson', ids).order('created_at', { ascending:false }).limit(200);
    var by = {}; (r.data || []).forEach(function (j) { var k = j.target.lesson; if (!by[k]) by[k] = j; });
    return by;
  }
  async function owner(box, o) {
    if (!box || !o || !o.db) return;
    var db = o.db, all = (o.all || []).filter(function (x) { return x.html; }), me = { lesson:o.lesson, html:o.html, title:o.title };
    if (!me.html) { box.innerHTML = ''; return; }
    var draw = async function () {
      var by = await latest(db, o, all.map(function (x) { return x.lesson; }).concat(o.lesson));
      if (!document.contains(box)) return;
      var j = by[o.lesson], done = all.filter(function (x) { return by[x.lesson] && by[x.lesson].status === 'done'; }).length;
      var waiting = all.filter(function (x) { return by[x.lesson] && /queued|running/.test(by[x.lesson].status); }).length;
      var chars = script(me.html).length;
      box.innerHTML = '<div class="vbox narr" dir="ltr" style="margin:12px 0">' +
        '<div class="row" style="display:flex;flex-wrap:wrap;gap:8px"><button type="button" class="btn ghost" data-go>' + (j ? 'Narrate this part again in Arabic' : 'Narrate this part in Arabic') + '</button>' +
        (all.length > 1 ? '<button type="button" class="btn ghost" data-mod>Narrate this module in Arabic</button>' : '') + '</div>' +
        '<span class="note" role="status" data-st style="font-size:13px">' + (j ? 'This part: ' + esc(words[j.status] || j.status) + (j.status === 'running' ? ' (' + Math.round((j.progress || 0) * 100) + '%)' : '') + (j.status === 'failed' && j.message ? ' · ' + esc(j.message) : '') : 'This part is not narrated in Arabic yet.') +
        (all.length > 1 ? ' · Module: ' + done + ' of ' + all.length + ' parts narrated' + (waiting ? ', ' + waiting + ' in the queue' : '') : '') +
        ' · about ' + Math.max(1, Math.round(chars / 11 / 60)) + ' min of Arabic audio · <a href="/app/#voice">Open Voice Studio</a></span></div>';
      var st = box.querySelector('[data-st]');
      box.querySelector('[data-go]').addEventListener('click', async function (ev) {
        ev.target.disabled = true;
        var r = await db.from('voice_jobs').insert(job(o, me));
        if (r.error) { st.textContent = notAllowed(r.error) ? 'Not allowed here. Sign in to the portal with your authenticator code, then try again.' : 'Couldn’t send it. Try again.'; ev.target.disabled = false; return; }
        draw();
      });
      var mod = box.querySelector('[data-mod]');
      if (mod) mod.addEventListener('click', async function (ev) {
        var todo = all.filter(function (x) { return !by[x.lesson] || /failed|cancelled/.test(by[x.lesson].status); });
        if (!todo.length) { st.textContent = 'Every part in this module is already narrated in Arabic or in the queue.'; return; }
        ev.target.disabled = true;
        var r = await db.from('voice_jobs').insert(todo.map(function (x) { return job(o, x); }));
        if (r.error) { st.textContent = notAllowed(r.error) ? 'Not allowed here. Sign in to the portal with your authenticator code, then try again.' : 'Couldn’t send them. Try again.'; ev.target.disabled = false; return; }
        st.textContent = todo.length + ' parts sent to Voice Studio. Your PC works through them in order.';
        setTimeout(function () { if (document.contains(box)) draw(); }, 2500);
      });
      if (j && /queued|running/.test(j.status)) setTimeout(function () { if (document.contains(box)) draw(); }, 8000);
    };
    draw();
  }

  window.ArNarrate = { script:script, listen:listen, owner:owner };
})();
