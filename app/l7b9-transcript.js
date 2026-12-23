// Lane 7 batch 9: "Transcript (PDF)" under a lesson video. It prints the video's own caption lines (English or
// Arabic) with their times, to read or save as PDF. The lesson players call window.L7Transcript; nothing is saved.
(function(){
  'use strict';
  if (window.L7Transcript) return;
  const clock = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  if (!document.querySelector('link[href^="/app/l7b9-transcript.css"]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/app/l7b9-transcript.css?v=1'; document.head.appendChild(l); }
  function print(lang, rows){
    const sheet = document.createElement('div'); sheet.id = 'l7Script';
    if (lang === 'ar') { sheet.dir = 'rtl'; sheet.lang = 'ar'; }
    const add = (tag, text) => { const n = document.createElement(tag); n.textContent = text; sheet.appendChild(n); return n; };
    const head = document.querySelector('main h1') || document.querySelector('h1');
    add('h1', (head && head.textContent.trim()) || document.title);
    rows.forEach(r => { const p = add('p', ' ' + r[1]), t = document.createElement('b'); t.textContent = clock(r[0]); p.prepend(t); });
    document.body.appendChild(sheet); document.body.classList.add('l7-scripting');
    const done = () => { sheet.remove(); document.body.classList.remove('l7-scripting'); removeEventListener('afterprint', done); };
    addEventListener('afterprint', done);
    window.print();
  }
  window.L7Transcript = function(box, captions){
    if (!box || !captions) return;
    const langs = ['en', 'ar'].filter(k => Array.isArray(captions[k]) && captions[k].length);
    box.querySelectorAll('.l7-script').forEach(x => x.remove());
    if (!langs.length) return;
    const ar = document.documentElement.lang === 'ar', row = document.createElement('div');
    row.className = 'l7-script';
    langs.forEach(k => {
      const b = document.createElement('button'); b.type = 'button';
      b.textContent = (ar ? 'النص المكتوب (PDF)' : 'Transcript (PDF)') + (langs.length > 1 ? (k === 'ar' ? ' · العربية' : ' · English') : '');
      b.onclick = () => print(k, captions[k]);
      row.appendChild(b);
    });
    (box.querySelector('.vbox') || box).appendChild(row);
  };
})();
