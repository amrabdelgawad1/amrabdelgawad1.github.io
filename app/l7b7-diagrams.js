// Lane 7 batch 7: Diagrams (#diagrams), Amr only. A simple flow diagram and the picture prompt for each lesson.
// One step a line; "|" puts choices side by side. Copy or download the drawing and add it to the lesson yourself:
// nothing here changes a course. Saved in Amr's own notes (learn_notes, course "tools", tool "cl_diagrams").
// Needs l8b3-study.js (window.L8K) and lt1-tools.js loaded first.
(function(){
  'use strict';
  const PX = window.PX, K = window.L8K; if (!PX || !K) return;
  const { T, esc, safe, card, empty, failed, f, opt, page, errText } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const uid = () => (T().user || {}).id;
  const COURSES = () => (window.LT1 && window.LT1.COURSES) || {};
  const S = { course:'', lesson:'' };
  const mem = {};
  async function lessons(id){
    if (mem[id]) return mem[id];
    let out = [];
    if (id === 'acq') {
      const m = await safe(db().rpc('portal_builder_modules')); if (m.error) return [];
      const all = await Promise.all((m.data || []).map(x => safe(db().rpc('portal_builder_module', { p_id:x.id }))));
      (m.data || []).forEach((x, n) => {
        const walk = items => (items || []).forEach(it => { if (it.type === 'group') return walk(it.items); if (it.type === 'lesson') out.push({ key:x.id + '.' + it.id, name:'M' + x.number + ' ' + (it.title || it.id) }); });
        walk(((all[n] || {}).data || {}).items);
      });
    } else {
      const C = await K.content(id).catch(() => null);
      if (!C || !C.modules) return [];
      if (Array.isArray(C.modules)) C.modules.forEach(m => (m.items || []).forEach(it => out.push({ key:m.id + '.' + it.id, name:'M' + (m.num || '') + ' ' + ((it.title && (it.title.en || it.title)) || it.id) })));
      else out = K.lessons(C).map(l => ({ key:l.key, name:l.label + ' ' + l.title }));
    }
    if (out.length) mem[id] = out;
    return out;
  }

  // ---------- the drawing: fixed light colors so it looks the same wherever it is pasted ----------
  function wrap(text, max){
    const out = []; let line = '';
    text.split(/\s+/).forEach(w => {
      while (w.length > max) { if (line) { out.push(line); line = ''; } out.push(w.slice(0, max)); w = w.slice(max); }
      if ((line + ' ' + w).trim().length > max) { out.push(line); line = w; } else line = (line + ' ' + w).trim();
    });
    if (line) out.push(line);
    return out.length ? out : [''];
  }
  function draw(src){
    const rows = String(src || '').split('\n').map(l => l.split('|').map(s => s.trim()).filter(Boolean)).filter(r => r.length).slice(0, 30).map(r => r.slice(0, 4));
    if (!rows.length) return '';
    const W = 640, gap = 14, pad = 12, lh = 18; let y = 10, parts = '', prev = null;
    rows.forEach(r => {
      const bw = Math.min(360, (W - 20 - gap * (r.length - 1)) / r.length), left = (W - (bw * r.length + gap * (r.length - 1))) / 2;
      const texts = r.map(t => wrap(t, Math.max(8, Math.floor((bw - pad * 2) / 7.6)))), h = Math.max(...texts.map(t => t.length)) * lh + pad * 2;
      const xs = r.map((_, i) => left + i * (bw + gap) + bw / 2);
      if (prev) {
        const from = prev.xs.length === 1 ? xs.map(() => prev.xs[0]) : xs.length === 1 ? prev.xs.map(x => x) : xs.map((_, i) => prev.xs[Math.min(i, prev.xs.length - 1)]);
        const to = xs.length === 1 && prev.xs.length > 1 ? prev.xs.map(() => xs[0]) : xs;
        from.forEach((x1, i) => {
          const x2 = to[i];
          parts += '<path d="M' + x1 + ' ' + prev.y + ' C' + x1 + ' ' + (prev.y + 18) + ' ' + x2 + ' ' + (y - 18) + ' ' + x2 + ' ' + (y - 6) + '" fill="none" stroke="#56635B" stroke-width="2"/><path d="M' + (x2 - 5) + ' ' + (y - 8) + 'L' + x2 + ' ' + y + 'L' + (x2 + 5) + ' ' + (y - 8) + 'Z" fill="#56635B"/>';
        });
      }
      r.forEach((_, i) => {
        parts += '<rect x="' + (xs[i] - bw / 2) + '" y="' + y + '" width="' + bw + '" height="' + h + '" rx="10" fill="#FFFFFF" stroke="#14161B" stroke-width="1.5"/>' +
          texts[i].map((t, k) => '<text x="' + xs[i] + '" y="' + (y + pad + 13 + k * lh) + '" text-anchor="middle" font-family="system-ui, sans-serif" font-size="14" fill="#14161B">' + esc(t) + '</text>').join('');
      });
      prev = { xs, y:y + h }; y += h + 40;
    });
    const H = y - 30;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="' + esc(rows.map(r => r.join(', ')).join('. ')) + '"><rect width="' + W + '" height="' + H + '" fill="#F6F5F2"/>' + parts + '</svg>';
  }
  function save(blob, name){
    const a = document.createElement('a'), href = URL.createObjectURL(blob);
    a.href = href; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(href), 4000);
  }

  V.diagrams = { title:'Diagrams', sec:'owner', async open(el, ok){
    const body = page(el, 'Learning', 'Diagrams', 'Draw a simple flow diagram for a lesson and keep its picture prompt next to it. Nothing here changes a course.');
    body.innerHTML = '<p class="p-loading">Loading…</p>';
    const r = await safe(db().from('learn_notes').select('data').eq('user_id', uid()).eq('course', 'tools').eq('tool', 'cl_diagrams').maybeSingle());
    if (ok && !ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    const all = (r.data && r.data.data && r.data.data.v) || {};
    let list = [];
    const key = () => S.course + '|' + S.lesson;
    async function show(){
      const ids = Object.keys(COURSES());
      if (!ids.includes(S.course)) S.course = ids[0];
      const want = S.course;
      list = await lessons(want);
      if (!body.isConnected || want !== S.course) return;
      if (!list.some(l => l.key === S.lesson)) S.lesson = list.length ? list[0].key : '';
      const x = all[key()] || {}, saved = Object.keys(all).filter(k => k.startsWith(S.course + '|')).length;
      body.innerHTML = '<div class="px-form">' + f('Course', '<select data-course>' + ids.map(id => opt(id, COURSES()[id].name || id, id === S.course)).join('') + '</select>') +
        (list.length ? f('Lesson', '<select data-lesson>' + list.map(l => opt(l.key, (all[S.course + '|' + l.key] ? '✓ ' : '') + l.name, l.key === S.lesson)).join('') + '</select>') : '') + '</div>' +
        (!list.length ? card('', '', empty('This course could not be loaded. Try again in a moment.')) :
          card('Flow diagram', esc(saved + ' saved in this course'), '<label class="sc-f">One step a line. Use | to put choices side by side.<textarea data-text rows="6" maxlength="3000" dir="auto">' + esc(x.d || '') + '</textarea></label><div class="l7-diagram" data-out></div>' +
            '<div class="px-tools"><button type="button" class="p-btn is-ghost" data-copy>Copy the drawing code</button><button type="button" class="p-btn is-ghost" data-svg>Download SVG</button><button type="button" class="p-btn is-ghost" data-png>Download picture</button></div>') +
          card('Picture prompt', 'for an image maker', '<label class="sc-f">What the picture for this lesson should show<textarea data-prompt rows="4" maxlength="2000" dir="auto">' + esc(x.p || '') + '</textarea></label><div class="px-tools"><button type="button" class="p-btn is-ghost" data-copyp>Copy the prompt</button></div>') +
          '<div class="px-tools"><button type="button" class="p-btn" data-save>Save</button><span role="status" data-msg></span></div>');
      preview();
    }
    function preview(){ const o = body.querySelector('[data-out]'); if (o) o.innerHTML = draw(body.querySelector('[data-text]').value); }
    const say = t => { const m = body.querySelector('[data-msg]'); if (m) m.textContent = t; };
    const copy = async t => { try { await navigator.clipboard.writeText(t); say('Copied.'); } catch(e) { say('Couldn’t copy it.'); } };
    body.oninput = e => { if (e.target.matches('[data-text]')) preview(); };
    body.onchange = e => {
      if (e.target.matches('[data-course]')) { S.course = e.target.value; S.lesson = ''; body.innerHTML = '<p class="p-loading">Loading…</p>'; show(); }
      else if (e.target.matches('[data-lesson]')) { S.lesson = e.target.value; show(); }
    };
    body.onclick = async e => {
      const b = e.target.closest('button'); if (!b) return;
      const text = (body.querySelector('[data-text]') || {}).value || '', svg = draw(text), name = (S.course + '-' + S.lesson).replace(/[^a-z0-9.-]+/gi, '-');
      if (b.matches('[data-save]')) {
        const d = text.trim(), p = body.querySelector('[data-prompt]').value.trim();
        if (d || p) all[key()] = { d, p }; else delete all[key()];
        const w = await safe(db().from('learn_notes').upsert({ user_id:uid(), course:'tools', tool:'cl_diagrams', data:{ v:all, at:Date.now() }, updated_at:new Date().toISOString() }));
        say(w.error ? errText(w, 'Couldn’t save. Try again.') : 'Saved.');
      } else if (b.matches('[data-copyp]')) copy(body.querySelector('[data-prompt]').value);
      else if (!svg) say('Write a step first.');
      else if (b.matches('[data-copy]')) copy(svg);
      else if (b.matches('[data-svg]')) save(new Blob([svg], { type:'image/svg+xml' }), name + '.svg');
      else if (b.matches('[data-png]')) {
        const img = new Image();
        img.onload = () => {
          const c = document.createElement('canvas'); c.width = img.width * 2; c.height = img.height * 2;
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          c.toBlob(blob => { if (blob) save(blob, name + '.png'); else say('Couldn’t make the picture.'); }, 'image/png');
        };
        img.onerror = () => say('Couldn’t make the picture.');
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      }
    };
    await show();
  } };
})();
