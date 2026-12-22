// Atlas, checklist round 5, page side (Dec 22 2026).
// Course themes (193): Atlas takes the colour of one of your courses (Acquisitions Playbook orange, Psychology amber,
// Learning Hub teal) through the same accent setting as the look picker.
// My month (life review with charts): your mood check-ins as a chart, your evening wraps, ideas, books and print logs counted
// by week, from the lists you save with "mood:", "wrap:", "idea:", "finished book:" and "print fail:".
// Loaded after assistant-smart16.js and before assistant.js.
(function () {
  'use strict';
  const X = window.AtlasX; if (!X) return;
  const T = (C, s) => C.esc(C.tr(s));
  async function call(C, path){
    const tk = await C.token();
    const r = await fetch(C.API + path, { headers:{ Authorization:'Bearer ' + tk } }).catch(() => null);
    if (!r) throw new Error(C.tr('Atlas couldn’t be reached. Check your internet, then try again.'));
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error ? C.tr(String(j.error)) : C.tr('That didn’t work. Try again in a minute.'));
    return j;
  }
  (function(){
    const L = window.AppLang; if (!L || !L.AR) return;
    Object.assign(L.AR, Object.assign({ 'Course themes':'ألوان الكورسات', 'My month':'شهري', 'Mood':'المزاج', 'Evening wraps':'ملخصات آخر اليوم' }, L.AR));
  })();

  // ---------------------------------------------------------------- course themes
  const THEMES = [['#F2733A', 'Acquisitions Playbook', 'Orange from the course pages'], ['#F4A340', 'Psychology and coaching', 'Amber from the course pages'], ['#3FB59F', 'Learning Hub', 'Teal from the lesson checks'], ['', 'Look default', 'Back to the look’s own colour']];
  function applyAccent(C, a){
    try { localStorage.setItem('ax-accent', JSON.stringify(a)); } catch (_) {}
    const st = C.stage && C.stage.style; if (!st) return;
    if (/^#[0-9A-Fa-f]{6}$/.test(a)) { st.setProperty('--acc', a); st.setProperty('--c1', a); st.setProperty('--glow1', '0 0 10px ' + a); }
    else ['--acc', '--c1', '--glow1'].forEach(k => st.removeProperty(k));
  }
  const cur = () => { try { return JSON.parse(localStorage.getItem('ax-accent') || '""'); } catch (_) { return ''; } };
  function drawThemes(panel, C){
    const c = cur();
    panel.innerHTML = '<section class="as-grp"><h3>' + T(C, 'Course themes') + '</h3><p class="as-none">' + T(C, 'Give Atlas the colour of one of your courses. It works with every look and you can change it again in Look and feel.') + '</p><div class="sm13-acts">' +
      THEMES.map(([hex, name, sub]) => '<button type="button" class="sm13-b' + (c === hex ? ' is-on' : '') + '" data-sm17t="' + hex + '" aria-pressed="' + (c === hex) + '" title="' + T(C, sub) + '">' + (hex ? '<i style="display:inline-block;width:.8em;height:.8em;border-radius:50%;background:' + hex + ';vertical-align:-.05em;margin-inline-end:.35em"></i>' : '') + T(C, name) + '</button>').join('') + '</div></section>';
  }
  X.addView('x-themes', { title:'Course themes', draw:drawThemes });

  // ---------------------------------------------------------------- my month
  const MM = { d:null, err:'', loading:false };
  const week = iso => { const d = new Date(iso + 'T12:00:00Z'), day = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - day); return d.toISOString().slice(0, 10); };
  function chart(points, C){
    if (!points.length) return '<p class="as-none">' + T(C, 'No mood check-ins this month yet. Send "mood: 7 good day" any time.') + '</p>';
    const W = 520, H = 140, pad = 24, x = i => pad + (points.length === 1 ? (W - 2 * pad) / 2 : i * (W - 2 * pad) / (points.length - 1)), y = v => H - pad - v * (H - 2 * pad) / 10;
    const path = points.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p.v).toFixed(1)).join(' ');
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;max-width:560px" role="img" aria-label="' + T(C, 'Mood') + '">' +
      [0, 5, 10].map(v => '<line x1="' + pad + '" x2="' + (W - pad) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="currentColor" stroke-opacity=".15"/><text x="4" y="' + (y(v) + 4) + '" font-size="10" fill="currentColor">' + v + '</text>').join('') +
      '<path d="' + path + '" fill="none" stroke="var(--acc,#2563eb)" stroke-width="2.5"/>' + points.map((p, i) => '<circle cx="' + x(i).toFixed(1) + '" cy="' + y(p.v).toFixed(1) + '" r="3.5" fill="var(--acc,#2563eb)"><title>' + C.esc(p.day + ': ' + p.v + '/10') + '</title></circle>').join('') + '</svg>';
  }
  function drawMonth(panel, C){
    if (!MM.d && !MM.loading) {
      MM.loading = true;
      Promise.all(['mood', 'wrap', 'idea', 'book', 'fail'].map(k => call(C, '/saves?kind=' + k).then(j => j.items || []).catch(() => []))).then(([mood, wrap, idea, book, fail]) => { MM.d = { mood, wrap, idea, book, fail }; })
        .catch(e => { MM.err = e.message; MM.d = { mood:[], wrap:[], idea:[], book:[], fail:[] }; }).finally(() => { MM.loading = false; if (C.S.view === 'x-month') drawMonth(C.panel, C); });
    }
    const d = MM.d, month = new Date().toISOString().slice(0, 7), inMonth = l => (l || []).filter(e => String(e.day || '').startsWith(month));
    let body = '<p class="as-none">' + T(C, 'Loading…') + '</p>';
    if (d) {
      const moods = inMonth(d.mood).filter(e => e.score != null).map(e => ({ day:e.day, v:e.score })), avg = moods.length ? (moods.reduce((s, p) => s + p.v, 0) / moods.length).toFixed(1) : '';
      const weeks = {}; for (const [k, l] of [['wraps', d.wrap], ['ideas', d.idea], ['books', d.book], ['print logs', d.fail]]) for (const e of inMonth(l)) { const w = week(e.day); (weeks[w] = weeks[w] || { wraps:0, ideas:0, books:0, 'print logs':0 })[k]++; }
      const wk = Object.keys(weeks).sort(), max = Math.max(1, ...wk.map(w => Object.values(weeks[w]).reduce((a, b) => a + b, 0)));
      body = '<div class="sm13-card"><h4>' + T(C, 'Mood') + (avg ? ' · ' + T(C, 'average') + ' ' + avg + '/10' : '') + '</h4>' + chart(moods, C) + '</div>' +
        '<div class="sm13-card"><h4>' + T(C, 'What you saved, by week') + '</h4>' + (!wk.length ? '<p class="as-none">' + T(C, 'Nothing saved this month yet.') + '</p>' :
          wk.map(w => { const v = weeks[w], tot = Object.values(v).reduce((a, b) => a + b, 0); return '<div style="margin:.3rem 0"><small>' + T(C, 'Week of') + ' ' + C.esc(w) + '</small><div style="display:flex;align-items:center;gap:.4rem"><span style="display:inline-block;height:.7rem;border-radius:4px;background:var(--acc,#2563eb);width:' + Math.round(100 * tot / max) + '%"></span><small>' + Object.entries(v).filter(([, n]) => n).map(([k, n]) => n + ' ' + C.esc(C.tr(k))).join(', ') + '</small></div></div>'; }).join('')) + '</div>' +
        (inMonth(d.wrap).length ? '<div class="sm13-card"><h4>' + T(C, 'Evening wraps') + '</h4><ul>' + inMonth(d.wrap).slice(-5).reverse().map(e => '<li dir="auto"><small>' + C.esc(e.day) + '</small> ' + C.esc(String(e.text || '').slice(0, 200)) + '</li>').join('') + '</ul></div>' : '') +
        '<button type="button" class="as-btn" data-sm17="review">' + T(C, 'Write my monthly review from this') + '</button>';
    }
    panel.innerHTML = '<section class="as-grp"><h3>' + T(C, 'My month') + '</h3>' + (MM.err ? '<p class="as-err">' + C.esc(MM.err) + '</p>' : '') + body + '</section>';
  }
  X.addView('x-month', { title:'My month', draw:drawMonth });

  document.addEventListener('click', e => {
    const C = X.ctx && X.ctx(); if (!C) return;
    const t = e.target.closest('[data-sm17t]'); if (t) { applyAccent(C, t.dataset.sm17t); drawThemes(C.panel, C); return; }
    if (e.target.closest('[data-sm17="review"]')) { C.setView('talk'); if (C.ask) { C.ask.value = C.tr('Write my monthly life review: wins, misses and next month’s focus. Use my mood check-ins, evening wraps and saved lists from this month.'); C.ask.focus(); if (C.grow) C.grow(); } }
  });
  X.addCommand({ lab:'Course themes: Atlas in your course colours', group:'Settings', run:() => { const C = X.ctx(); if (C) C.setView('x-themes'); } });
  X.addCommand({ lab:'My month: mood chart, wraps and what you saved', group:'Go', run:() => { const C = X.ctx(); if (C) { MM.d = null; MM.err = ''; C.setView('x-month'); } } });
  window.AtlasSmart17 = { THEMES, week };
})();
