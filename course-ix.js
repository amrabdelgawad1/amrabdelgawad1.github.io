// Shared interactive lesson pieces for every course player (Dec 2026).
// Used by the Acquisitions Playbook (/course/, Markdown lessons), the Learning Hub player (/app/course/: Marketing,
// Dispositions) and the Psychology player (/app/psychology/). Lesson text stays in the database; a piece is written
// as a short marker block inside the lesson text, on its own lines:
//
//   :::flip New words in this lesson          flip cards, one "front | back" per line
//   :::steps How a deal moves                 "# Step title" then its text, one block per step
//   :::tabs Same idea, two cases              "# Tab label" then its text
//   :::reveal What would you say?             the hidden answer, shown on tap
//   :::scenario Linda pushes back             situation, then "? choice" + "= good|ok|bad | why"
//                                             (or "? choice -> id" to go on to "@id", for a branching case)
//   :::hotspots The handoff, point by point   dotted points on a route, "label | what it means"
//   :::split Linda's deal, to scale           deal-split bar: "total: 215000 | ARV", then "label | amount | role | why"
//   :::clock Your day (Eastern time)          routine clock: "8:00 AM - 10:00 AM | label | why"
//   :::kpi Your scorecard                     KPI cards: "title | big number | small line | spark: 1,2,3 | target: 2 | why"
//                                             (add "better: lower" when a lower number wins, like days to assign)
//   :::call Linda's first call                dialogue: "Name: line", "+ they say | you say" (possible replies),
//                                             "> coach note", optional "me: Sam" for which speaker is the rep
//   :::                                       closes any block
//
// Inline anywhere in a lesson: [[word::plain meaning]] is a dotted word; tapping it shows the meaning.
// Roles for :::split: seller, fee, cost, buyer, other. Everything is escaped (only **bold** and *italic* are kept),
// pictures are inline SVG and HTML (no image files), all of it works by tap and by keyboard, and it prints sensibly.
// The text of a block decides its language: Arabic text gets Arabic labels and right-to-left layout.
// API: CourseIX.render(markdown, mdRender) for Markdown lessons, CourseIX.expand(html) for HTML lessons,
//      CourseIX.mount(rootElement) once per page (event delegation, safe to call again),
//      CourseIX.speak(text) turns blocks into plain sentences for narration, CourseIX.plain(text) for search.
(function(){
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const isAr = t => { const a = (String(t).match(/[؀-ۿ]/g) || []).length, l = (String(t).match(/[A-Za-z]/g) || []).length; return a > 0 && a >= l; };

  const S = {
    en:{ flip:'Flip cards', steps:'Step by step', tabs:'Compare', reveal:'Think first', scenario:'Scenario', hotspots:'Tap to explore',
      split:'Drawn to scale', clock:'Routine clock', kpi:'Numbers', call:'The call',
      tapFlip:'Tap to open', tapCards:'Tap each word to see what it means.', back:'Back', next:'Next', done:'Done', stepOf:(i, n) => 'Step ' + i + ' of ' + n,
      show:'Show the answer', hide:'Hide the answer', again:'Try a different choice', pick:'What would you do?',
      practice:'Practice · Respond', say:'What do you say back?', respond:w => 'Answer the ' + w.toLowerCase(), good:'Strong choice.', ok:'It works, with a cost.', bad:'Not this one.',
      tapDots:'Tap each dotted point to see what it means.', opened:(a, n) => a + ' of ' + n + ' opened',
      total:'Total', rest:'Not shown', alts:n => 'Possible replies (' + n + ')', ifSay:'If they say', youSay:'You say', coach:'Coach note',
      more:'What this means', target:'Target', toScale:'Each part is drawn to scale.' },
    ar:{ flip:'بطاقات تقلب', steps:'خطوة بخطوة', tabs:'قارن', reveal:'فكّر أولًا', scenario:'موقف', hotspots:'اضغط واستكشف',
      split:'مرسوم بالنسبة', clock:'ساعة اليوم', kpi:'الأرقام', call:'المكالمة',
      tapFlip:'اضغط لفتحها', tapCards:'اضغط على كل بطاقة لترى الوجه الآخر.', back:'السابق', next:'التالي', done:'تم', stepOf:(i, n) => 'الخطوة ' + i + ' من ' + n,
      show:'اعرض الإجابة', hide:'أخفِ الإجابة', again:'جرّب اختيارًا آخر', pick:'ماذا تفعل؟',
      practice:'تدرّب على الرد', say:'ماذا تقول له؟', respond:w => 'رُدّ على ' + w, good:'اختيار قوي.', ok:'ينجح، لكن بثمن.', bad:'ليس هذا الاختيار.',
      tapDots:'اضغط على كل نقطة منقّطة لترى معناها.', opened:(a, n) => 'فتحت ' + a + ' من ' + n,
      total:'الإجمالي', rest:'غير مرسوم', alts:n => 'ردود محتملة (' + n + ')', ifSay:'إذا قال', youSay:'تقول', coach:'ملاحظة المدرب',
      more:'ماذا يعني هذا', target:'الهدف', toScale:'كل جزء مرسوم بنسبته الحقيقية.' }
  };
  const KIND = { flip:'flip', cards:'flip', steps:'steps', stepper:'steps', tabs:'tabs', reveal:'reveal', scenario:'scenario',
    hotspots:'hotspots', spots:'hotspots', split:'split', bar:'split', clock:'clock', routine:'clock', kpi:'kpi', call:'call', dialogue:'call' };
  const ROLES = ['seller', 'fee', 'cost', 'buyer', 'other'];
  let uid = 0;
  const nid = () => 'ix' + (++uid).toString(36) + Math.random().toString(36).slice(2, 5);

  // ---------- inline text: escape, then **bold**, *italic*, [[word::meaning]] ----------
  function dot(word, mean){
    return '<span class="ix-dwrap"><button type="button" class="ix-dw" aria-expanded="false">' + word + '</button><span class="ix-tip" role="note" hidden>' + mean + '</span></span>';
  }
  function inl(s){
    return esc(s).replace(/\[\[([^\]]+?)::([^\]]+?)\]\]/g, (m, a, b) => dot(a.trim(), b.trim()))
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*\w])\*(?!\s)(.+?)\*(?!\w)/g, '$1<em>$2</em>');
  }
  // text inside a button (card, tab, choice, point): a dotted word there is shown as the word only, never a button in a button
  const lab = t => inl(flat(t));
  // dotted words in text that is already HTML (a rendered lesson): only between tags, never inside one
  function dots(html){
    if (String(html).indexOf('[[') < 0) return html;
    return String(html).split(/(<[^>]+>)/).map(p => p.charAt(0) === '<' ? p : p.replace(/\[\[([^\]]+?)::([^\]]+?)\]\]/g, (m, a, b) => dot(a.trim(), b.trim()))).join('');
  }
  // block body: paragraphs (blank line between) and "- " bullet lists
  function paras(lines){
    const out = []; let p = [], ul = [];
    const fp = () => { if (p.length) { out.push('<p>' + inl(p.join(' ')) + '</p>'); p = []; } };
    const fu = () => { if (ul.length) { out.push('<ul>' + ul.map(x => '<li>' + inl(x) + '</li>').join('') + '</ul>'); ul = []; } };
    lines.forEach(l => {
      const t = l.trim();
      if (!t) { fp(); fu(); return; }
      const b = t.match(/^[-*•]\s+(.*)$/);
      if (b) { fp(); ul.push(b[1]); } else { fu(); p.push(t); }
    });
    fp(); fu();
    return out.join('');
  }
  const cells = l => { const c = String(l).trim().replace(/\s*\|$/, '').split(/\s+\|\s+/).map(x => x.trim()); return c; };
  const num = v => { const n = parseFloat(String(v).replace(/[$,%\s]/g, '')); return isFinite(n) ? n : NaN; };
  const fmt = (n, unit) => !isFinite(n) ? '' : unit === '%' ? (Math.round(n * 10) / 10) + '%' : unit === '' ? n.toLocaleString('en-US') : (n < 0 ? '−' : '') + (unit || '$') + Math.round(Math.abs(n)).toLocaleString('en-US');
  // "# Title" sections inside a block
  function sections(lines){
    const out = []; let cur = null;
    lines.forEach(l => { const h = l.match(/^\s*#\s+(.*)$/); if (h) out.push(cur = { h:h[1].trim(), body:[] }); else if (cur) cur.body.push(l); });
    return out;
  }

  // ---------- the pieces ----------
  function shell(kind, title, L, inner, extra){
    return '<div class="ix ix-' + kind + '" data-ix="' + kind + '"' + (L === S.ar ? ' dir="rtl" lang="ar"' : '') + (extra || '') + '>' +
      '<div class="ix-h"><span class="ix-k">' + esc(L[kind]) + '</span>' + (title ? '<b>' + inl(title) + '</b>' : '') + '</div>' + inner + '</div>';
  }
  const tipSrc = (i, html) => '<div class="ix-tipsrc" data-i="' + i + '" hidden>' + html + '</div>';
  const panel = (L, n) => '<div class="ix-panel" aria-live="polite"><p class="ix-meta">' + esc(L.tapDots) + '</p></div><p class="ix-meta ix-count" data-n="' + n + '">' + esc(L.opened(0, n)) + '</p>';

  const R = {
    flip(title, lines, L){
      const cards = lines.map(cells).filter(c => c.length > 1 && c[0] && c[1]);
      return shell('flip', title, L, '<p class="ix-meta">' + esc(L.tapCards) + '</p><div class="ix-cards">' + cards.map(c =>
        '<button type="button" class="ix-card" aria-pressed="false"><span class="ix-f"><b>' + lab(c[0]) + '</b><small>' + esc(L.tapFlip) + '</small></span><span class="ix-b"><b class="ix-bt">' + lab(c[0]) + '</b>' + lab(c.slice(1).join(' | ')) + '</span></button>').join('') + '</div>');
    },
    steps(title, lines, L){
      const st = sections(lines), n = st.length, id = nid();
      return shell('steps', title, L, '<div class="ix-dots" role="group">' + st.map((s, i) =>
        '<button type="button" class="ix-dot' + (i ? '' : ' on') + '" data-go="' + i + '" aria-controls="' + id + '-' + i + '" aria-label="' + esc(L.stepOf(i + 1, n) + ': ' + s.h) + '"' + (i ? '' : ' aria-current="step"') + '>' + (i + 1) + '</button>').join('') + '</div>' +
        st.map((s, i) => '<section class="ix-step" id="' + id + '-' + i + '"' + (i ? ' hidden' : '') + '><h4>' + inl(s.h) + '</h4>' + paras(s.body) + '</section>').join('') +
        '<div class="ix-row"><button type="button" class="ix-btn ghost ix-prev" disabled>' + esc(L.back) + '</button><span class="ix-meta ix-of">' + esc(L.stepOf(1, n)) + '</span><button type="button" class="ix-btn ix-next">' + esc(n > 1 ? L.next : L.done) + '</button></div>',
        ' data-n="' + n + '"');
    },
    tabs(title, lines, L){
      const st = sections(lines), id = nid();
      return shell('tabs', title, L, '<div class="ix-tablist" role="tablist">' + st.map((s, i) =>
        '<button type="button" role="tab" id="' + id + 't' + i + '" aria-controls="' + id + 'p' + i + '" aria-selected="' + (i ? 'false' : 'true') + '" tabindex="' + (i ? -1 : 0) + '">' + lab(s.h) + '</button>').join('') + '</div>' +
        st.map((s, i) => '<section class="ix-tabp" role="tabpanel" id="' + id + 'p' + i + '" aria-labelledby="' + id + 't' + i + '"' + (i ? ' hidden' : '') + '><h4 class="ix-ponly">' + inl(s.h) + '</h4>' + paras(s.body) + '</section>').join(''));
    },
    reveal(title, lines, L){
      const id = nid();
      return shell('reveal', '', L, '<p class="ix-ask">' + inl(title) + '</p><button type="button" class="ix-btn ix-rb" aria-expanded="false" aria-controls="' + id + '">' + esc(L.show) + '</button>' +
        '<div class="ix-ans" id="' + id + '" hidden>' + paras(lines) + '</div>');
    },
    scenario(title, lines, L){
      const said = String(title).match(/^(.*?)\s+(?:says|asks|tells you)\s*[,:]?\s*[“"](.+?)[”"]\s*$/);
      const who = said ? said[1].replace(/^(an?|the)\s+/i, '') : '';
      const nodes = []; let cur = null, last = null;
      lines.forEach(l => {
        const t = l.trim(), at = t.match(/^@(\w[\w-]*)$/);
        if (at) { nodes.push(cur = { id:at[1], text:[], ch:[] }); return; }
        if (!cur) nodes.push(cur = { id:'start', text:[], ch:[] });
        const q = t.match(/^\?\s+(.*?)(?:\s+->\s*(\w[\w-]*))?$/), v = t.match(/^=\s*(good|ok|bad)\s*(?:\|\s*(.*))?$/i);
        if (q) cur.ch.push(last = { t:q[1], to:q[2] || '', end:'', why:'' });
        else if (v && last) { last.end = v[1].toLowerCase(); last.why = v[2] || ''; }
        else if (!cur.ch.length) cur.text.push(l);
        else if (last && t) last.why += (last.why ? ' ' : '') + t;   // a long "why" may run on to the next lines
      });
      const body = nodes.map((n, i) => '<section class="ix-node" data-id="' + esc(n.id) + '"' + (i ? ' hidden' : '') + '>' + paras(n.text) +
        '<p class="ix-meta">' + esc(L.pick) + '</p><div class="ix-opts">' + n.ch.map((c, k) =>
          '<button type="button" class="ix-opt" data-k="' + k + '"' + (c.to ? ' data-to="' + esc(c.to) + '"' : ' data-end="' + (c.end || 'ok') + '"') + '>' + lab(c.t) + '</button>').join('') + '</div>' +
        n.ch.map((c, k) => c.to ? '' : '<div class="ix-out ' + (c.end || 'ok') + '" data-k="' + k + '" hidden><b>' + esc(L[c.end || 'ok']) + '</b> ' + inl(c.why) + '</div>').join('') + '</section>').join('');
      const line = said ? '<div class="ix-said"><b>' + inl(who) + '</b><span>“' + inl(said[2]) + '”</span></div>' : '';
      return shell('scenario', said ? L.respond(who) : title, said ? Object.assign({}, L, { scenario:L.practice }) : L, line + '<div class="ix-path">' + (said ? body.replace('>' + esc(L.pick) + '<', '>' + esc(L.say) + '<') : body) + '</div><div class="ix-row" hidden><button type="button" class="ix-btn ghost ix-again">' + esc(L.again) + '</button></div>');
    },
    hotspots(title, lines, L){
      const pts = lines.map(cells).filter(c => c.length > 1 && c[0]);
      return shell('hotspots', title, L, '<div class="ix-route" role="list">' + pts.map((c, i) =>
        '<div role="listitem"><button type="button" class="ix-spot" data-i="' + i + '" aria-expanded="false"><span class="ix-pin">' + (i + 1) + '</span><span class="ix-lab">' + lab(c[0]) + '</span></button></div>').join('') + '</div>' +
        panel(L, pts.length) + pts.map((c, i) => tipSrc(i, '<b>' + inl(c[0]) + '</b> ' + inl(c.slice(1).join(' | ')))).join(''));
    },
    split(title, lines, L){
      let total = NaN, totalLab = L.total, unit = '$'; const seg = [], marks = [];
      lines.forEach(l => {
        const t = l.trim(); if (!t) return;
        let m;
        if ((m = t.match(/^total:\s*(.*)$/i))) { const c = cells(m[1]); total = num(c[0]); if (c[1]) totalLab = c[1]; return; }
        if ((m = t.match(/^unit:\s*(.*)$/i))) { unit = m[1].trim() === 'none' ? '' : m[1].trim(); return; }
        if ((m = t.match(/^mark:\s*(.*)$/i))) { const c = cells(m[1]); marks.push({ t:c[0], v:num(c[1]), why:c.slice(2).join(' | ') }); return; }
        const c = cells(t); if (c.length < 2 || !isFinite(num(c[1]))) return;
        const role = ROLES.includes((c[2] || '').toLowerCase()) ? c[2].toLowerCase() : 'other';
        seg.push({ t:c[0], v:num(c[1]), role, why:c.slice(3).join(' | ') });
      });
      const sum = seg.reduce((a, s) => a + Math.max(0, s.v), 0);
      if (!isFinite(total) || total < sum) total = sum;
      let x = 0; const p = v => (v / total * 100).toFixed(2) + '%';
      const short = v => Math.abs(v) >= 1000 ? (unit || '') + (Math.round(v / 100) / 10).toLocaleString('en-US') + 'k' : fmt(v, unit);
      const rects = seg.map((s, i) => { const w = Math.max(0, s.v), share = w / total, r = '<rect class="ix-seg ix-r-' + s.role + '" data-i="' + i + '" x="' + p(x) + '" y="6" width="' + p(w) + '" height="40"/>' +
        (share >= .11 ? '<text class="ix-segv" x="' + p(x + w / 2) + '" y="31">' + esc(short(s.v)) + '</text>' : ''); x += w; return r; }).join('') +
        (x < total ? '<rect class="ix-seg ix-r-rest" x="' + p(x) + '" y="6" width="' + p(total - x) + '" height="40"/>' : '') +
        marks.filter(m => isFinite(m.v)).map(m => '<line class="ix-mark" x1="' + p(m.v) + '" x2="' + p(m.v) + '" y1="0" y2="52"/>').join('');
      const items = seg.map((s, i) => ({ html:'<span class="ix-sw ix-r-' + s.role + '"></span><span class="ix-lab">' + lab(s.t) + '</span><b class="ix-v">' + esc(fmt(s.v, unit)) + '</b>', tip:'<b>' + inl(s.t) + ', ' + esc(fmt(s.v, unit)) + '.</b> ' + inl(s.why) }))
        .concat(marks.map(m => ({ html:'<span class="ix-sw ix-mk"></span><span class="ix-lab">' + lab(m.t) + '</span><b class="ix-v">' + esc(fmt(m.v, unit)) + '</b>', tip:'<b>' + inl(m.t) + ', ' + esc(fmt(m.v, unit)) + '.</b> ' + inl(m.why) })));
      return shell('split', title, L, '<div class="ix-barwrap"><svg class="ix-bar" width="100%" height="52" role="img" aria-label="' + esc(seg.map(s => s.t + ' ' + fmt(s.v, unit)).join(', ')) + '">' + rects + '</svg>' +
        '<div class="ix-total"><span>0</span><span>' + inl(totalLab) + ' ' + esc(fmt(total, unit)) + '</span></div></div>' +
        '<div class="ix-legend" role="list">' + items.map((it, i) => '<div role="listitem"><button type="button" class="ix-spot" data-i="' + i + '" aria-expanded="false">' + it.html + '</button></div>').join('') + '</div>' +
        panel(L, items.length) + items.map((it, i) => tipSrc(i, it.tip)).join(''));
    },
    clock(title, lines, L){
      const T = s => { const m = String(s).trim().match(/^(\d{1,2})(?::(\d{2}))?\s*([AaPp][Mm])?$/); if (!m) return NaN; let h = +m[1] % 12; if (m[3] && /p/i.test(m[3])) h += 12; if (!m[3] && +m[1] === 12) h = 12; return h + (+(m[2] || 0)) / 60; };
      const bl = lines.map(cells).filter(c => c.length > 1).map(c => { const r = c[0].split(/\s*(?:-|–|to)\s*/); return { span:c[0], a:T(r[0]), b:T(r[1]), t:c[1], why:c.slice(2).join(' | ') }; }).filter(b => isFinite(b.a) && isFinite(b.b));
      const C = 160, ang = h => (h % 12) / 12 * 2 * Math.PI - Math.PI / 2, pt = (r, a) => [C + r * Math.cos(a), C + r * Math.sin(a)];
      const arc = (a, b, r1, r2) => { let d = b - a; if (d <= 0) d += 12; d = Math.min(d, 11.99); const A = ang(a), B = ang(a + d), big = d > 6 ? 1 : 0, p = [pt(r2, A), pt(r2, B), pt(r1, B), pt(r1, A)].map(q => q.map(v => v.toFixed(1)).join(' '));
        return 'M' + p[0] + ' A' + r2 + ' ' + r2 + ' 0 ' + big + ' 1 ' + p[1] + ' L' + p[2] + ' A' + r1 + ' ' + r1 + ' 0 ' + big + ' 0 ' + p[3] + ' Z'; };
      let face = '<circle class="ix-face" cx="160" cy="160" r="152"/>';
      for (let h = 1; h <= 12; h++) { const [x, y] = pt(134, ang(h)); face += '<text class="ix-hr" x="' + x.toFixed(1) + '" y="' + (y + 5).toFixed(1) + '" text-anchor="middle">' + h + '</text>'; }
      const arcs = bl.map((b, i) => { let d = b.b - b.a; if (d <= 0) d += 12; const [x, y] = pt(91, ang(b.a + d / 2));
        // a block under 30 minutes is too thin for its own dot; its legend row still opens it
        return '<path class="ix-arc ix-c' + (i % 6) + '" d="' + arc(b.a, b.b, 72, 110) + '"/>' + (d < .5 ? '' : '<g class="ix-spot ix-svgdot" data-i="' + i + '" role="button" tabindex="0" aria-label="' + esc((i + 1) + '. ' + b.span + ', ' + b.t) + '"><circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="11"/><text x="' + x.toFixed(1) + '" y="' + (y + 4.5).toFixed(1) + '" text-anchor="middle">' + (i + 1) + '</text></g>'); }).join('');
      return shell('clock', title, L, '<div class="ix-clockwrap"><svg class="ix-face-svg" viewBox="0 0 320 320" role="group" aria-label="' + esc(title || L.clock) + '">' + face + arcs + '<circle class="ix-hub" cx="160" cy="160" r="5"/></svg>' +
        '<div class="ix-legend" role="list">' + bl.map((b, i) => '<div role="listitem"><button type="button" class="ix-spot" data-i="' + i + '" aria-expanded="false"><span class="ix-sw ix-c' + (i % 6) + '">' + (i + 1) + '</span><span class="ix-tm">' + esc(b.span) + '</span><span class="ix-lab">' + lab(b.t) + '</span></button></div>').join('') + '</div></div>' +
        panel(L, bl.length) + bl.map((b, i) => tipSrc(i, '<b>' + esc(b.span) + ', ' + inl(b.t) + '.</b> ' + inl(b.why))).join(''));
    },
    kpi(title, lines, L){
      const cards = lines.map(cells).filter(c => c.length > 1).map(c => {
        const k = { t:c[0], big:c[1], sub:'', spark:null, target:NaN, why:[] };
        c.slice(2).forEach(f => { let m; if ((m = f.match(/^spark:\s*(.*)$/i))) k.spark = m[1].split(/\s*,\s*/).map(num).filter(isFinite);
          else if ((m = f.match(/^target:\s*(.*)$/i))) k.target = num(m[1]); else if (/^better:\s*lower$/i.test(f)) k.lower = true;
          else if (!k.sub) k.sub = f; else k.why.push(f); });
        return k;
      });
      const mini = k => { if (!k.spark || k.spark.length < 2) return '';
        const v = k.spark.concat(isFinite(k.target) ? [k.target] : []), lo = Math.min.apply(null, v), hi = Math.max.apply(null, v), span = hi - lo || 1;
        const X = i => 6 + i * 188 / (k.spark.length - 1), Y = n => 52 - (n - lo) / span * 44, P = k.spark.map((n, i) => X(i).toFixed(1) + ',' + Y(n).toFixed(1));
        const end = k.spark[k.spark.length - 1], met = isFinite(k.target) && (k.lower ? end <= k.target : end >= k.target);
        return '<svg class="ix-spark' + (isFinite(k.target) ? (met ? ' met' : ' miss') : '') + '" viewBox="0 0 200 60" role="img" aria-label="' + esc(k.t + ': ' + k.spark.join(', ') + (isFinite(k.target) ? '; ' + L.target + ' ' + k.target : '')) + '">' +
          (isFinite(k.target) ? '<line class="ix-tgt" x1="0" x2="200" y1="' + Y(k.target).toFixed(1) + '" y2="' + Y(k.target).toFixed(1) + '"/>' : '') +
          '<polyline class="ix-line" points="' + P.join(' ') + '"/><circle class="ix-end" cx="' + X(k.spark.length - 1).toFixed(1) + '" cy="' + Y(k.spark[k.spark.length - 1]).toFixed(1) + '" r="4"/></svg>'; };
      return shell('kpi', title, L, '<div class="ix-kpis">' + cards.map((k, i) => '<div class="ix-kc ix-k' + (i % 6) + '"><span class="ix-kt">' + inl(k.t) + '</span><b class="ix-kb">' + inl(k.big) + '</b>' +
        (k.sub ? '<span class="ix-ks">' + inl(k.sub) + '</span>' : '') + mini(k) +
        (k.why.length ? '<button type="button" class="ix-spot ix-kq" data-i="' + i + '" aria-expanded="false"><span class="ix-pin" aria-hidden="true">?</span>' + esc(L.more) + '</button>' : '') + '</div>').join('') + '</div>' +
        (cards.some(k => k.why.length) ? '<div class="ix-panel" aria-live="polite" hidden></div>' : '') + cards.map((k, i) => k.why.length ? tipSrc(i, '<b>' + inl(k.t) + '.</b> ' + inl(k.why.join(' | '))) : '').join(''));
    },
    call(title, lines, L){
      const me = ['you', 'rep', 'closer', 'acq', 'dispo', 'أنت', 'المندوب']; const rows = []; const who = [];
      lines.forEach(l => {
        const t = l.trim(); if (!t) return;
        let m;
        if ((m = t.match(/^me:\s*(.*)$/i))) { m[1].split(/\s*,\s*/).forEach(x => me.push(x.toLowerCase())); return; }
        if ((m = t.match(/^\+\s*(.*)$/)) && rows.length) { const c = cells(m[1]); (rows[rows.length - 1].alts = rows[rows.length - 1].alts || []).push(c); return; }
        if ((m = t.match(/^>\s*(.*)$/)) && rows.length) { (rows[rows.length - 1].notes = rows[rows.length - 1].notes || []).push(m[1]); return; }
        if ((m = t.match(/^([^:|]{1,32}):\s+(.*)$/))) { const n = m[1].trim(); if (!who.includes(n)) who.push(n); rows.push({ n, say:m[2] }); return; }
        if (rows.length) rows[rows.length - 1].say += ' ' + t;
      });
      const side = n => me.includes(n.toLowerCase()) ? 'rep' : 'p' + ((who.filter(w => !me.includes(w.toLowerCase())).indexOf(n)) % 3 + 1);
      return shell('call', title, L, '<div class="ix-talk">' + rows.map(r => { const id = nid();
        return '<div class="ix-line ix-' + side(r.n) + '"><b class="ix-who">' + esc(r.n) + '</b><span class="ix-say">' + inl(r.say) + '</span>' +
          (r.alts ? '<div class="ix-alts"><button type="button" class="ix-altb" aria-expanded="false" aria-controls="' + id + '">' + esc(L.alts(r.alts.length)) + '</button><div class="ix-altl" id="' + id + '" hidden>' +
            r.alts.map(c => '<p class="ix-alt"><span><b>' + esc(L.ifSay) + ':</b> ' + inl(c[0]) + '</span>' + (c[1] ? '<span><b>' + esc(L.youSay) + ':</b> ' + inl(c.slice(1).join(' | ')) + '</span>' : '') + '</p>').join('') + '</div></div>' : '') +
          (r.notes ? '<details class="ix-coach"><summary>' + esc(L.coach) + '</summary><p>' + inl(r.notes.join(' ')) + '</p></details>' : '') + '</div>'; }).join('') + '</div>');
    }
  };

  // ---------- finding blocks in lesson text ----------
  const OPEN = /^[ \t]*:::[ \t]*([a-z]+)\b[ \t]*(.*?)[ \t]*$/i, CLOSE = /^[ \t]*:::[ \t]*$/;
  const ENT = { amp:'&', lt:'<', gt:'>', quot:'"', apos:"'", nbsp:' ', '#39':"'" };
  const cp = n => n > 0 && n <= 0x10FFFF ? String.fromCodePoint(n) : '';   // a bad number entity is dropped, never thrown
  const untag = t => String(t).replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '').replace(/&(#\d+|#x[0-9a-f]+|\w+);/gi, (m, k) => k[0] === '#' ? cp(k[1] === 'x' || k[1] === 'X' ? parseInt(k.slice(2), 16) : +k.slice(1)) : ENT[k.toLowerCase()] != null ? ENT[k.toLowerCase()] : m);
  // html: the lesson is HTML (Learning Hub, Psychology), so a block's own lines are read as plain text
  function parts(src, html){
    if (html) src = String(src == null ? '' : src).replace(/<p>\s*(:::[^<]*)<\/p>/g, '\n$1\n');
    const lines = String(src == null ? '' : src).replace(/\r/g, '').split('\n'), out = []; let buf = [];
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(OPEN), kind = m && KIND[m[1].toLowerCase()];
      let j = -1;
      if (kind) for (let k = i + 1; k < lines.length; k++) { if (CLOSE.test(lines[k])) { j = k; break; } if (OPEN.test(lines[k]) && KIND[(lines[k].match(OPEN)[1] || '').toLowerCase()]) break; }
      if (!kind || j < 0) { buf.push(lines[i]); continue; }
      if (buf.length) { out.push({ text:buf.join('\n') }); buf = []; }
      out.push(html ? { kind, title:untag(m[2]), lines:lines.slice(i + 1, j).map(untag) } : { kind, title:m[2], lines:lines.slice(i + 1, j) });
      i = j;
    }
    if (buf.length) out.push({ text:buf.join('\n') });
    return out;
  }
  function block(b){
    const L = isAr(b.title + ' ' + b.lines.join(' ')) ? S.ar : S.en;
    try { return R[b.kind](b.title, b.lines, L); }
    catch(e){ return '<div class="ix ix-broken"><p class="ix-meta">' + esc(b.title) + '</p>' + paras(b.lines) + '</div>'; }
  }
  // Markdown lessons (Acquisitions): text between blocks goes through the course's own Markdown renderer
  function render(md, mdRender){
    const ps = parts(md), bl = [];
    if (!ps.some(p => p.kind)) return dots(mdRender(md));
    const tok = i => 'IXBLOCK' + i + 'IXEND';
    const html = dots(mdRender(ps.map(p => p.kind ? '\n\n' + tok(bl.push(block(p)) - 1) + '\n\n' : p.text).join('\n')));
    return html.replace(/<p[^>]*>\s*IXBLOCK(\d+)IXEND\s*<\/p>/g, (m, i) => bl[+i]).replace(/IXBLOCK(\d+)IXEND/g, (m, i) => bl[+i]);
  }
  // HTML lessons (Learning Hub, Psychology): marker lines sit between the HTML on their own lines
  function expand(html){
    const s = String(html == null ? '' : html);
    if (s.indexOf(':::') < 0) return dots(s);
    return parts(s, true).map(p => p.kind ? block(p) : dots(p.text)).join('\n');
  }
  const has = s => /(^|\n)[ \t]*:::[ \t]*[a-z]/i.test(String(s || '')) || String(s || '').indexOf('[[') >= 0;

  // ---------- narration and search: blocks as plain sentences ----------
  const stop = s => { s = String(s).trim(); return !s || /[.!?:…]["'”’)]?$/.test(s) ? s : s + '.'; };
  const flat = s => String(s).replace(/\[\[([^\]]+?)::[^\]]+?\]\]/g, '$1');
  function says(b){
    const out = [], L = isAr(b.title + ' ' + b.lines.join(' ')) ? S.ar : S.en, title = flat(b.title).trim();
    const body = ls => ls.map(l => l.trim()).filter(Boolean).map(l => stop(flat(l.replace(/^[-*•]\s+/, '')))).join(' ');
    if (b.kind !== 'reveal' && title) out.push('**' + title.replace(/[.:]$/, '') + '**');   // a heading, so the video keeps its chapter
    if (b.kind === 'flip' || b.kind === 'hotspots') b.lines.map(cells).filter(c => c.length > 1 && c[0]).forEach(c => out.push(stop(flat(c[0])) + ' ' + stop(flat(c.slice(1).join(', ')))));
    else if (b.kind === 'steps' || b.kind === 'tabs') sections(b.lines).forEach(s => out.push(stop(flat(s.h)) + ' ' + body(s.body)));
    else if (b.kind === 'reveal') { out.push(stop(title)); out.push(body(b.lines)); }
    else if (b.kind === 'scenario') b.lines.forEach(l => { const t = l.trim(); let m;
      if (!t || /^@/.test(t)) return;
      if ((m = t.match(/^\?\s+(.*?)(?:\s+->\s*[\w-]+)?$/))) out.push((L === S.ar ? 'أحد الاختيارات: ' : 'One choice: ') + stop(flat(m[1])));
      else if ((m = t.match(/^=\s*(good|ok|bad)\s*(?:\|\s*(.*))?$/i))) out.push(L[m[1].toLowerCase()] + ' ' + stop(flat(m[2] || '')));
      else out.push(stop(flat(t))); });
    else if (b.kind === 'split') b.lines.forEach(l => { const t = l.trim(); let m;
      if (!t || /^unit:/i.test(t)) return;
      if ((m = t.match(/^total:\s*(.*)$/i))) { const c = cells(m[1]); out.push(stop((c[1] ? flat(c[1]) : L.total) + ', ' + fmt(num(c[0]), '$'))); return; }
      if ((m = t.match(/^mark:\s*(.*)$/i))) { const c = cells(m[1]); out.push(stop(flat(c[0]) + ', ' + fmt(num(c[1]), '$')) + ' ' + stop(flat(c.slice(2).join(', ')))); return; }
      const c = cells(t); if (c.length > 1) out.push(stop(flat(c[0]) + ', ' + fmt(num(c[1]), '$')) + ' ' + stop(flat(c.slice(3).join(', ')))); });
    else if (b.kind === 'clock') b.lines.map(cells).filter(c => c.length > 1).forEach(c => out.push(stop(c[0].replace(/\s*(?:-|–)\s*/, (L === S.ar ? ' إلى ' : ' to ')) + ', ' + flat(c[1])) + ' ' + stop(flat(c.slice(2).join(', ')))));
    else if (b.kind === 'kpi') b.lines.map(cells).filter(c => c.length > 1).forEach(c => out.push(stop(flat(c[0]) + ': ' + flat(c[1])) + ' ' + c.slice(2).filter(f => !/^(spark|target|better):/i.test(f)).map(f => stop(flat(f))).join(' ')));
    else if (b.kind === 'call') b.lines.forEach(l => { const t = l.trim(); let m;
      if (!t || /^me:/i.test(t)) return;
      if ((m = t.match(/^\+\s*(.*)$/))) { const c = cells(m[1]); out.push((L === S.ar ? 'إذا قال: ' : 'If they say: ') + stop(flat(c[0])) + (c[1] ? (L === S.ar ? ' تقول: ' : ' You say: ') + stop(flat(c.slice(1).join(', '))) : '')); return; }
      if ((m = t.match(/^>\s*(.*)$/))) { out.push(stop(flat(m[1]))); return; }
      out.push(stop(flat(t))); });
    return out.filter(Boolean).map(s => s.trim()).filter(Boolean).join('\n\n');
  }
  // Lesson text with every block turned into sentences and dotted words left as the word only
  // { html:true } for HTML lessons: each sentence group comes back as its own <p>, so an HTML-reading narrator keeps it
  function speak(src, o){
    const html = o && o.html;
    return parts(src, html)
      .map(p => !p.kind ? flat(p.text) : html ? says(p).split('\n\n').map(s => /^\*\*[^*]+\*\*$/.test(s) ? '<h3>' + esc(s.slice(2, -2)) + '</h3>' : '<p>' + esc(s) + '</p>').join('') : says(p)).join('\n\n');
  }
  // search text: HTML lessons read in HTML mode, and block titles without their ** marks
  function plain(src){ src = String(src || ''); return speak(src, { html:/<[a-z][^>]*>/i.test(src) }).replace(/\*\*([^*]+)\*\*/g, '$1'); }

  // ---------- interaction (one delegated listener per root) ----------
  const LANG = el => { const b = el.closest('.ix'); return b && b.getAttribute('lang') === 'ar' ? S.ar : S.en; };
  function closeTips(except, doc){ (doc || document).querySelectorAll('.ix-dw[aria-expanded="true"]').forEach(b => { if (b !== except) { b.setAttribute('aria-expanded', 'false'); b.nextElementSibling.hidden = true; } }); }
  function step(box, i){
    const st = box.querySelectorAll('.ix-step'), n = st.length, L = LANG(box);
    i = Math.max(0, Math.min(n - 1, i)); box.dataset.at = i; box.classList.remove('done');
    st.forEach((s, k) => { s.hidden = k !== i; });
    box.querySelectorAll('.ix-dot').forEach((d, k) => { d.classList.toggle('on', k === i); d.classList.toggle('past', k < i); if (k === i) d.setAttribute('aria-current', 'step'); else d.removeAttribute('aria-current'); });
    box.querySelector('.ix-prev').disabled = i === 0;
    box.querySelector('.ix-next').textContent = i + 1 < n ? L.next : L.done;
    box.querySelector('.ix-of').textContent = L.stepOf(i + 1, n);
  }
  function tab(btn, focus){
    const list = btn.closest('[role="tablist"]'), box = btn.closest('.ix');
    list.querySelectorAll('[role="tab"]').forEach(t => { const on = t === btn; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; const p = box.querySelector('#' + t.getAttribute('aria-controls')); if (p) p.hidden = !on; });
    if (focus) btn.focus();
  }
  function spot(btn){
    const box = btn.closest('.ix'), i = btn.dataset.i, src = box.querySelector('.ix-tipsrc[data-i="' + i + '"]'), pan = box.querySelector('.ix-panel'), L = LANG(box);
    if (!src || !pan) return;
    const again = btn.classList.contains('on');
    box.querySelectorAll('.ix-spot').forEach(s => { s.classList.toggle('on', !again && s.dataset.i === i); if (s.tagName === 'BUTTON') s.setAttribute('aria-expanded', !again && s.dataset.i === i); });
    box.querySelectorAll('.ix-seg').forEach(s => s.classList.toggle('on', !again && s.dataset.i === i));
    if (again) { pan.innerHTML = box.dataset.ix === 'kpi' ? '' : '<p class="ix-meta">' + esc(L.tapDots) + '</p>'; if (box.dataset.ix === 'kpi') pan.hidden = true; return; }
    pan.hidden = false; pan.innerHTML = '<div class="ix-say1">' + src.innerHTML + '</div>';
    box.querySelectorAll('.ix-spot[data-i="' + i + '"]').forEach(s => s.classList.add('seen'));
    const c = box.querySelector('.ix-count'); if (c) { const seen = new Set([...box.querySelectorAll('.ix-spot.seen')].map(s => s.dataset.i)).size; c.textContent = L.opened(seen, +c.dataset.n); c.classList.toggle('all', seen >= +c.dataset.n); }
  }
  function choose(btn){
    const node = btn.closest('.ix-node'), box = btn.closest('.ix'), path = box.querySelector('.ix-path');
    node.querySelectorAll('.ix-opt').forEach(o => { o.disabled = true; o.classList.toggle('picked', o === btn); });
    if (btn.dataset.to) {
      const nx = path.querySelector('.ix-node[data-id="' + CSS.escape(btn.dataset.to) + '"]');
      if (!nx) { box.querySelector('.ix-row').hidden = false; return; }
      { path.appendChild(nx); nx.hidden = false; nx.querySelectorAll('.ix-opt').forEach(o => { o.disabled = false; o.classList.remove('picked'); }); nx.querySelectorAll('.ix-out').forEach(o => { o.hidden = true; }); }
    } else {
      const out = node.querySelector('.ix-out[data-k="' + btn.dataset.k + '"]'); if (out) out.hidden = false;
      btn.classList.add(btn.dataset.end);
      box.querySelector('.ix-row').hidden = false;
    }
  }
  function again(box){
    const path = box.querySelector('.ix-path'), nodes = [...path.querySelectorAll('.ix-node')];
    nodes.sort((a, b) => (+a.dataset.o) - (+b.dataset.o)).forEach((n, i) => { path.appendChild(n); n.hidden = i > 0; });
    path.querySelectorAll('.ix-opt').forEach(o => { o.disabled = false; o.className = 'ix-opt'; });
    path.querySelectorAll('.ix-out').forEach(o => { o.hidden = true; });
    box.querySelector('.ix-row').hidden = true;
    const f = path.querySelector('.ix-opt'); if (f) f.focus();
  }
  function prep(root){
    // remember each scenario's own order once, so "try again" can put it back
    root.querySelectorAll('.ix-scenario .ix-path:not([data-o])').forEach(p => { p.dataset.o = 1; p.querySelectorAll('.ix-node').forEach((n, i) => { n.dataset.o = i; }); });
    autoSteps(root);
    forReaders(root);
  }
  // ---------- screen readers ----------
  // Lesson text comes from many writers. A heading that skips a level is announced one level under the one before it,
  // and an empty corner cell of a table is read as a plain cell. Nothing changes on screen.
  function forReaders(root){
    let last = 1;
    root.querySelectorAll('h1, h2, h3, h4, h5, h6').forEach(h => {
      const own = h.hasAttribute('data-lv') ? 0 : +h.getAttribute('aria-level'), n = own || +h.tagName[1], want = Math.min(n, last + 1);
      if (want !== n) { h.setAttribute('aria-level', want); h.setAttribute('data-lv', ''); }
      else if (h.hasAttribute('data-lv')) { h.removeAttribute('aria-level'); h.removeAttribute('data-lv'); }
      if (!h.closest('[hidden]')) last = want;
    });
    root.querySelectorAll('th').forEach(th => {
      if (th.textContent.trim() || th.querySelector('img, svg, input') || th.hasAttribute('aria-label')) return;
      const td = th.ownerDocument.createElement('td'); td.className = th.className; th.replaceWith(td);
    });
  }

  // ---------- walk-throughs for numbered process lists that are already in a lesson ----------
  // A numbered list whose lead-in says it is a process (how to, order, steps, checklist, routine) gets a
  // step-by-step view under it. Every title and line is copied from the list itself, in the lesson's own language.
  const PROC = /\bhow (to|a|an|it|the|you)\b|\bsteps?\b|step by step|\bsequence\b|\ba simple order\b|\bthe order\b|in this order|checklist|timeline|routine|protocol|\bprocess\b|general path|decision tree|one (question )?at a time|three.way call|\breset\b|\bflow\b|before (the call|you dial)|managing the|running a|run them|putting it to work|the comp stack|practice plan|weekly review|finding .{0,30} in a data tool|layers deep|moves through the|what the .{0,30} does on a call|خطوة|خطوات|كيف|بالترتيب|الترتيب|تسلسل|مراحل|قائمة (التحقق|المراجعة)|روتين|إجراءات|قبل المكالمة/i;
  const NOTPROC = /mistake|\brisks?\b|\brules\b|belief|\breasons?\b|\bsigns\b|\bthings\b|\blines\b|questions (to|that)|أخطاء|أسئلة|علامات|مخاطر|أسباب/i;
  const headTag = e => /^H[1-6]$/.test(e.tagName);
  function leadIn(ol){
    const out = []; let e = ol.previousElementSibling, n = 0, text = false;
    while (e && n++ < 8) {
      if (e.classList.contains('ix') || e.tagName === 'OL') break;
      if (headTag(e)) { out.push(e.textContent); break; }
      const strong = e.tagName === 'P' && e.children.length === 1 && /^(STRONG|B)$/.test(e.children[0].tagName) && e.textContent.trim() === e.children[0].textContent.trim();
      if (strong) { out.push(e.textContent); break; }
      if (!text) { out.push(e.textContent.trim().slice(-160)); text = true; }
      e = e.previousElementSibling;
    }
    return out.join(' \n ');
  }
  function isProcess(ol){
    if (ol.closest('.ix, details, form, nav, table, .quiz, .cp-q, .cp-quiz, .sources, .refs, [data-no-steps]')) return false;
    const li = [...ol.children].filter(x => x.tagName === 'LI');
    if (li.length < 3 || li.length > 12 || ol.querySelector('input, textarea, select, ol')) return false;
    if (li.every(x => x.querySelector(':scope > a[href]') && x.textContent.trim() === x.querySelector('a').textContent.trim())) return false;   // a list of links
    const lead = leadIn(ol);
    return !NOTPROC.test(lead) && (PROC.test(lead) || /^\s*(step 1|day [01]\b|first[,:])/i.test(li[0].textContent));
  }
  function walk(ol){
    ol.setAttribute('data-ixauto', '1');
    const li = [...ol.children].filter(x => x.tagName === 'LI');
    const ar = isAr(ol.textContent), L = ar ? S.ar : S.en, doc = ol.ownerDocument;
    const bodies = [], titles = li.map((x, i) => {
      const c = x.cloneNode(true);
      c.querySelectorAll('[id]').forEach(e => e.removeAttribute('id'));
      let f = c.firstElementChild;
      if (f && f.tagName === 'P') f = f.firstElementChild;
      let title = '';
      const lead = f && /^(STRONG|B)$/.test(f.tagName) && c.textContent.trim().startsWith(f.textContent.trim());
      if (lead && f.textContent.trim().length <= 90 && c.textContent.trim().length > f.textContent.trim().length + 3) { title = f.textContent.trim().replace(/[.:،]$/, ''); f.remove(); }
      bodies.push(c);
      return title || L.stepOf(i + 1, li.length);
    });
    const d = doc.createElement('details');
    d.className = 'ix-auto';
    d.setAttribute('data-nr-skip', '');
    d.innerHTML = '<summary>' + (ar ? 'مرّ عليها خطوة بخطوة' : 'Walk through it step by step') + '</summary>' + R.steps('', titles.map((t, i) => '# x' + i), L);
    d.querySelectorAll('.ix-step').forEach((sec, i) => {
      sec.querySelector('h4').textContent = titles[i];
      const p = doc.createElement('div'); while (bodies[i].firstChild) p.appendChild(bodies[i].firstChild); sec.appendChild(p);
    });
    d.querySelectorAll('.ix-dot').forEach((b, i) => b.setAttribute('aria-label', titles[i] === L.stepOf(i + 1, li.length) ? titles[i] : L.stepOf(i + 1, li.length) + ': ' + titles[i]));
    ol.after(d);
  }
  function autoSteps(root){
    if (!root || root.querySelector('.ix-steps:not(.ix-auto .ix-steps)')) return 0;   // the lesson already has a stepper
    const found = [...root.querySelectorAll('ol:not([data-ixauto])')].filter(isProcess);
    found.forEach(walk);
    return found.length;
  }

  function mount(root){
    if (!root) return;
    prep(root);
    if (root.__ix) return; root.__ix = true;
    const own = root.ownerDocument;   // the builder preview mounts a lesson inside a frame: close its tips on outside taps there too
    if (own && own !== document && !own.__ix) { own.__ix = true; own.addEventListener('click', e => { if (!(e.target.closest && e.target.closest('.ix-dwrap'))) closeTips(null, own); }); }
    new MutationObserver(() => prep(root)).observe(root, { childList:true, subtree:true });
    root.addEventListener('click', e => {
      const t = e.target, q = sel => t.closest && t.closest(sel);
      let b;
      if ((b = q('.ix-dw'))) { const on = b.getAttribute('aria-expanded') !== 'true'; closeTips(b, root.ownerDocument); b.setAttribute('aria-expanded', on); b.nextElementSibling.hidden = !on; return; }
      if (!q('.ix-tip')) closeTips(null, root.ownerDocument);
      if ((b = q('.ix-card'))) { const on = b.classList.toggle('flipped'); b.setAttribute('aria-pressed', on); b.classList.add('seen'); return; }
      if ((b = q('.ix-steps .ix-dot'))) return step(b.closest('.ix'), +b.dataset.go);
      if ((b = q('.ix-steps .ix-prev'))) { const box = b.closest('.ix'); return step(box, (+box.dataset.at || 0) - 1); }
      if ((b = q('.ix-steps .ix-next'))) { const box = b.closest('.ix'), i = +box.dataset.at || 0; if (i + 1 < +box.dataset.n) step(box, i + 1); else box.classList.add('done'); return; }
      if ((b = q('.ix-tabs [role="tab"]'))) return tab(b);
      if ((b = q('.ix-rb'))) { const L = LANG(b), a = b.closest('.ix').querySelector('.ix-ans'), on = a.hidden; a.hidden = !on; b.setAttribute('aria-expanded', on); b.textContent = on ? L.hide : L.show; return; }
      if ((b = q('.ix-opt'))) { if (!b.disabled) choose(b); return; }
      if ((b = q('.ix-again'))) return again(b.closest('.ix'));
      if ((b = q('.ix-spot'))) return spot(b);
      if ((b = q('.ix-seg[data-i]'))) { const s = b.closest('.ix').querySelector('.ix-legend .ix-spot[data-i="' + b.dataset.i + '"]'); if (s) spot(s); return; }
      if ((b = q('.ix-altb'))) { const l = document.getElementById(b.getAttribute('aria-controls')), on = l.hidden; l.hidden = !on; b.setAttribute('aria-expanded', on); return; }
    });
    root.addEventListener('keydown', e => {
      const t = e.target;
      if (e.key === 'Escape') { closeTips(null, root.ownerDocument); return; }
      if ((e.key === 'Enter' || e.key === ' ') && t.matches && t.matches('.ix [role="button"]:not(button)')) { e.preventDefault(); t.dispatchEvent(new MouseEvent('click', { bubbles:true })); return; }   // SVG points have no .click()
      if (t.matches && t.matches('.ix-tabs [role="tab"]') && /^(ArrowLeft|ArrowRight|Home|End)$/.test(e.key)) {
        const all = [...t.parentNode.querySelectorAll('[role="tab"]')], rtl = getComputedStyle(t).direction === 'rtl';
        let i = all.indexOf(t); i = e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : i + ((e.key === 'ArrowRight') !== rtl ? 1 : -1);
        e.preventDefault(); tab(all[(i + all.length) % all.length], true);
      }
    });
  }
  document.addEventListener('click', e => { if (!(e.target.closest && e.target.closest('.ix-dwrap'))) closeTips(); });

  // Extra lesson items kept in their own file beside a course's lessons (course-content/<access>/extras.json), under the same access rule.
  async function extras(db, access){
    try {
      const b = db.storage.from('course-content'), l = await b.list(access, { search:'extras.json' }), f = (l.data || []).find(x => x.name === 'extras.json');
      if (!f) return {};
      const x = await b.download(access + '/extras.json?v=' + encodeURIComponent(f.updated_at || ''));
      return (x.data && JSON.parse(await x.data.text()).modules) || {};
    } catch(e){ return {}; }
  }

  window.CourseIX = { autoSteps, extras, render, expand, mount, speak, plain, has, parts, version:1 };
})();
