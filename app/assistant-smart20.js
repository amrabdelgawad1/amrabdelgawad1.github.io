// Atlas 6.6 and 6.9, page side (Dec 22-23 2026): Atlas picks the right helper from your words, and shows the Quick
// brain's first take while the Deep brain works.
// Helper picker:
// While you type a question (not a "/" command), Atlas matches your words to its helpers. When one fits clearly, a small
// "Use helper" chip shows above the box; press it to open that helper, or just send your question as usual.
// Loaded after assistant-smart19.js and before assistant.js. Nothing is sent or opened by itself.
(function () {
  'use strict';
  (function(){
    const L = window.AppLang; if (!L || !L.AR) return;
    Object.assign(L.AR, Object.assign({ 'Use helper:':'استخدم المساعد:', 'Hide':'إخفاء' }, L.AR));
  })();
  const tr = s => (window.AppLang && window.AppLang.AR && document.documentElement.lang === 'ar' && window.AppLang.AR[s]) || s;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
  const STOP = new Set('a an and are as at be but by can could do does for from get give has have help how i if in into is it its me my of on or our please so some than that the their them then there these this to up us was we what when where which who why will with would you your atlas make write show tell want need'.split(' '));
  const words = s => String(s || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(w => w.length > 2 && !STOP.has(w));
  const stem = w => w.replace(/(ings?|ed|es|s)$/, '').slice(0, 6);
  // best helper for the words typed: label words count 3, description words 1; needs a clear lead
  function pick(text, list){
    const ws = [...new Set(words(text).map(stem))];
    if (ws.length < 2) return null;
    let best = null, second = 0;
    for (const h of list) {
      const lab = new Set(words(h.lab).map(stem)), long = new Set(words(h.long).map(stem));
      let s = 0, hitLab = 0;
      for (const w of ws) { if (lab.has(w)) { s += 3; hitLab++; } else if (long.has(w)) s += 1; }
      if (lab.size && hitLab === lab.size) s += 2;   // every word of the helper's name is in the question
      if (!best || s > best.s) { second = best ? best.s : 0; best = { h, s, hitLab }; } else if (s > second) second = s;
    }
    return best && best.hitLab > 0 && best.s >= 4 && best.s >= second + 2 ? best.h : null;
  }
  window.__atlasPick = pick;   // for the page tests
  let hidden = '', timer = null;
  function chip(){
    const ask = document.getElementById('asAsk'), form = document.getElementById('asForm'), H = window.AtlasHelpers;
    if (!ask || !form || !H || !H.find) return;
    let el = document.getElementById('ahPick');
    const text = ask.value.trim();
    const h = text && !text.startsWith('/') && text !== hidden ? pick(text, H.find('')) : null;
    if (!h) { if (el) el.hidden = true; return; }
    if (!el) {
      el = document.createElement('div'); el.id = 'ahPick'; el.className = 'ah-pick';
      form.parentNode.insertBefore(el, form);
      el.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.pick) {
          const box = document.getElementById('asSugs'); if (!box) return;
          const t = document.createElement('button'); t.type = 'button'; t.dataset.hopen = b.dataset.pick; t.hidden = true;
          box.appendChild(t); t.click(); t.remove(); el.hidden = true;
        } else { hidden = ask.value.trim(); el.hidden = true; }
      });
      const st = document.createElement('style');
      st.textContent = '.ah-pick{display:flex;gap:8px;align-items:center;justify-content:center;flex-wrap:wrap;margin:0 0 6px;font-size:13px}.ah-pick[hidden]{display:none}' +
        '.ah-pick button{border:1px solid var(--line,rgba(127,127,127,.35));background:transparent;color:inherit;border-radius:14px;padding:4px 12px;font:inherit;cursor:pointer}' +
        '.ah-pick button[data-pick]{border-color:var(--accent,#5ee7ff)}';
      document.head.appendChild(st);
    }
    el.hidden = false;
    el.innerHTML = '<button type="button" data-pick="' + esc(h.id) + '">' + esc(tr('Use helper:')) + ' <b translate="no">' + esc(tr(h.lab)) + '</b></button><button type="button" aria-label="' + esc(tr('Hide')) + '">×</button>';
  }
  document.addEventListener('input', e => { if (e.target && e.target.id === 'asAsk') { clearTimeout(timer); timer = setTimeout(chip, 250); } });
  document.addEventListener('submit', e => { if (e.target && e.target.id === 'asForm') { const el = document.getElementById('ahPick'); if (el) el.hidden = true; } }, true);
  // checklist 411: the Quick brain's one-sentence first take shows on the status line while the Deep brain works.
  // The real answer replaces it as soon as its first words arrive (the page then says "Writing…").
  function wrapFirst(){
    const S = window.AtlasSmart; if (!S || S.__first) return !!S;
    const orig = S.onEvent;
    S.onEvent = function (j, ans, setState){
      if (j && typeof j.first === 'string') { if (!ans.first && !ans.content) setState('thinking', String(j.first).slice(0, 180)); return true; }
      return orig ? orig.apply(this, arguments) : false;
    };
    S.__first = true; return true;
  }
  if (!wrapFirst() && typeof setInterval === 'function') { let n = 0; const iv = setInterval(() => { if (wrapFirst() || ++n > 40) clearInterval(iv); }, 500); }
})();
