// Round AU6 (Dec 14 2026): Arabic reading mode for Acquisitions Playbook lessons.
// The Arabic queue (Admin > Arabic) is translated and approved a little each night. This adds a "Read in Arabic"
// button to each lesson: lines that are approved show in Arabic, the rest stay in English, so the lesson becomes more
// Arabic as the queue fills. Interactive blocks (:::) and anything whose shape changed in translation stay English.
// Data: public.course_lesson_ar(module, item), which only answers people who can open the course.
(function(){
  'use strict';
  const KEY = 'acq-ar-view';
  const on = () => { try { return localStorage.getItem(KEY) === '1'; } catch(e){ return false; } };
  const setOn = v => { try { localStorage.setItem(KEY, v ? '1' : '0'); } catch(e){} };
  const cache = new Map();
  // Pen marks sit on the English text, so the pen tools hide while the Arabic is showing (rules in course.css:
  // this page's security rules block a style tag added by a script).
  let busy = false;

  function route(){ const m = location.hash.match(/^#\/m\/([^/]+)\/l\/([^/?]+)/); return m ? { mod:decodeURIComponent(m[1]), item:decodeURIComponent(m[2]) } : null; }
  // Same split as private.ar_queue_sync: blank lines separate paragraphs.
  const blocks = md => String(md || '').split(/\n[ \t]*\n/);
  const count = (s, re) => (String(s).match(re) || []).length;
  function usable(en, ar){
    if (!ar || /^:::/.test(en)) return false;                          // flip cards, hotspots and the rest keep their syntax
    if (count(en, /\n/g) !== count(ar, /\n/g)) return false;           // lists and tables must keep their lines
    if (count(en, /\|/g) !== count(ar, /\|/g)) return false;
    return true;
  }
  function arabicMarkdown(md, data){
    const map = new Map((data.paras || []).map(p => [String(p.en).trim(), String(p.ar)]));
    let used = 0, total = 0;
    const out = blocks(md).map(b => {
      const t = b.trim(); if (!t || t === '---' || t.startsWith('![')) return b;
      total++;
      const ar = map.get(t);
      if (usable(t, ar)) { used++; return ar; }
      return b;
    }).join('\n\n');
    return { md:out, used, total };
  }
  async function lessonOf(r){
    const App = window.CourseApp; if (!App || !App.db) return null;
    const { data, error } = await App.db.from('course_modules').select('content').eq('id', r.mod).maybeSingle();
    if (error || !data) return null;
    return (data.content.items || []).find(x => String(x.id) === String(r.item)) || null;
  }
  async function arOf(r){
    const k = r.mod + '/' + r.item;
    if (!cache.has(k)) cache.set(k, window.CourseApp.rpc('course_lesson_ar', { p_module:r.mod, p_item:r.item }).catch(() => null));
    return cache.get(k);
  }

  async function apply(){
    const r = route(), text = document.getElementById('lessonText');
    if (!r || !text || busy) return;
    const btn = ensureButton(text);
    if (!on()) { btn.setAttribute('aria-pressed', 'false'); words(btn, 'ع', 'اقرأ بالعربية'); return; }
    if (text.dataset.ar === r.mod + '/' + r.item) return;
    busy = true; btn.setAttribute('aria-busy', 'true');
    try {
      const [it, data] = await Promise.all([lessonOf(r), arOf(r)]);
      if (!it || !data || route() === null || document.getElementById('lessonText') !== text) return;
      const res = arabicMarkdown(it.bodyMarkdown, data);
      text.innerHTML = window.CourseIX && window.MD ? CourseIX.render(res.md, MD.render) : window.MD ? MD.render(res.md) : text.innerHTML;
      text.dataset.ar = r.mod + '/' + r.item;
      text.setAttribute('dir', 'auto'); text.setAttribute('lang', 'ar');
      text.querySelectorAll('p, li, h2, h3, h4, blockquote, td, th').forEach(el => el.setAttribute('dir', 'auto'));
      if (window.CourseIX) CourseIX.mount(text);
      const h1 = text.closest('article') && text.closest('article').querySelector('h1');
      if (h1 && data.title) { h1.dataset.en = h1.dataset.en || h1.textContent; h1.textContent = data.title; h1.setAttribute('dir', 'auto'); }
      document.body.classList.add('ar-reading');
      let note = document.getElementById('arNote');
      if (!note) { note = document.createElement('p'); note.id = 'arNote'; note.className = 'note'; note.setAttribute('dir', 'rtl'); text.before(note); }
      note.textContent = res.used >= res.total ? 'هذا الدرس مترجم بالكامل.' :
        'تمت ترجمة ' + res.used + ' من ' + res.total + ' فقرة حتى الآن، والباقي يظهر بالإنجليزية حتى تجهز ترجمته.';
      btn.setAttribute('aria-pressed', 'true'); words(btn, 'EN', 'Read in English');
    } finally { busy = false; btn.removeAttribute('aria-busy'); }
  }
  // one short mark on the button; the full words are its tooltip and what a screen reader says
  function words(b, mark, full){ if (b.textContent !== mark) b.textContent = mark; b.title = full; b.setAttribute('aria-label', full); }
  function ensureButton(text){
    let b = document.getElementById('arViewBtn');
    if (b) return b;
    b = document.createElement('button');
    b.id = 'arViewBtn'; b.type = 'button'; b.className = 'link-btn ar-view-btn';
    b.onclick = () => { const now = !on(); setOn(now); if (now) apply(); else location.reload(); };
    const art = text.closest('article'), print = art && art.querySelector('.print-btn');
    const row = document.querySelector('.l7-tools');
    if (row) row.prepend(b); else if (print) print.before(b); else text.before(b);
    return b;
  }
  // The lesson page is redrawn on every route change; watch for a fresh lesson text and act on it.
  new MutationObserver(() => {
    const t = document.getElementById('lessonText');
    if (t && !t.dataset.arSeen) { t.dataset.arSeen = '1'; document.body.classList.remove('ar-reading'); apply(); }
  }).observe(document.body, { childList:true, subtree:true });
})();
