// Round 55 of the Portal Master Feature Plan (Dec 8 2026): course builder part 3. Amr only. Adds to the Round 30 and 31
// builder (#builder) through window.CourseBuilder.api; nothing about how courses are stored changes.
//   CB4  Compare versions: on a module's Versions card, "Compare" opens that version beside the live module (or your draft),
//        lesson by lesson, changes marked word by word, with one-click Roll back. In the lesson editor, "Compare with live"
//        shows your draft beside the live lesson and can put just that lesson back to live in the draft.
//   CB7  Thumbnail maker: module covers, lesson and video covers in each course's own emblem look (the Learning Hub covers,
//        no grid), English and Arabic (Arabic mirrored right to left, codes stay Latin, Western digits). Download a 1280x720 PNG
//        or save it to the media library (R2, course/content/<module>/videos/thumbs/).
//   CB8  Media library: every course picture and thumbnail in R2 in one place (#medialib, also "Pick from the library" on a
//        picture block), with where each one is used. Unused files can be deleted. Lesson videos stay in the Video library.
//   CB10 Import from a doc: paste text or Markdown, or upload a .docx, .md, .txt or .html file. Each heading becomes a lesson
//        (part or section) in this module's draft, with subheadings, lists and "Example:" style boxes kept.
(function(){
  'use strict';
  const PX = window.PX, CB = window.CourseBuilder; if (!PX || !CB || !CB.api) return;
  const { T, esc, safe, card, empty, failed, pill, opt, plural } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const API = CB.api, db = () => T().db;
  const toast = t => { if (T().toast) T().toast(t); };
  const when = at => !at ? '' : window.PortalUI ? window.PortalUI.when(at, { zone:false }) :
    new Date(at).toLocaleString('en-US', { month:'short', day:'numeric', hour:'numeric', minute:'2-digit', hour12:true });
  const plain = s => String(s || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
  const NAMES = { acq:'Acquisitions', mkt:'Marketing', psy:'Psychology', dsp:'Dispositions', hts:'High-Ticket Sales', own:'Wholesaling Your Own Deals', cold:'The Cold Calling Playbook', lead:'The Lead Management Playbook' };

  // ======================================================================
  // A dialog in the portal's look (same frame as the Round 31 quiz builder)
  // ======================================================================
  function dialog(id, onClick){
    let d = document.getElementById(id);
    if (!d) {
      d = document.createElement('dialog'); d.id = id; d.className = 'r31-dlg r55-dlg';
      (document.getElementById('pView') || document.body).appendChild(d);
      d.addEventListener('click', e => { if (e.target === d) d.close(); });
      addEventListener('hashchange', () => { if (d.open && !/^#(builder|medialib)/.test(location.hash)) d.close(); });
    }
    d.onclick = e => { if (e.target === d) return d.close(); const b = e.target.closest('[data-x="close"]'); if (b) return d.close(); onClick && onClick(e); };
    return d;
  }
  const head = (title, sub) => '<div class="r31-qhead"><h2>' + esc(title) + '</h2><span>' + esc(sub || '') + '</span><button type="button" class="p-btn is-ghost" data-x="close">Close</button></div>';

  // ======================================================================
  // CB4: text of each lesson, and a paragraph then word diff
  // ======================================================================
  // [{ key, title, paras:[...] }] for one module content (live, draft or an old version) in one language
  function lessonsOf(course, w, lang){
    if (!w) return [];
    const def = API.C[course], out = [], keys = [];
    const walk = l => (l || []).forEach(x => { if (!x.head) keys.push(x); if (x.kids) walk(x.kids); });
    try { walk(def.outline(w)); } catch(e) { return []; }
    keys.forEach(x => {
      const it = def.find(w, x.key); if (!it) return;
      let paras = [];
      if (course === 'acq') paras = String(it.bodyMarkdown || '').replace(/\r/g, '').split(/\n{2,}/).map(s => s.replace(/\*\*/g, '').replace(/^#+\s*/, '').trim()).filter(Boolean);
      else if (course === 'mkt') {
        const i = +x.key - 1, p = lang === 'ar' ? (w.ar && w.ar.parts[i]) : it; if (!p) return out.push({ key:x.key, title:x.title, paras:[], none:true });
        paras = [p.t ? 'Title: ' + p.t : ''].concat((p.s || []).reduce((a, s) => a.concat([s.h ? '## ' + s.h : ''], htmlParas(s.b)), []), p.ex ? ['Example:'].concat(htmlParas(p.ex)) : [], p.b2b ? ['B2B:'].concat(htmlParas(p.b2b)) : [],
          (p.terms || []).map(t => t[0] + ': ' + t[1])).filter(Boolean);
      } else if (course === 'psy') paras = [API.L(it.title, lang) ? 'Title: ' + API.L(it.title, lang) : ''].concat(htmlParas(API.L(it.html, lang))).filter(Boolean);
      out.push({ key:x.key, title:x.title, paras, quiz:course === 'acq' && it.quiz ? JSON.stringify(it.quiz) : '' });
    });
    return out;
  }
  function htmlParas(html){
    const d = document.createElement('div'); d.innerHTML = String(html || '').replace(/<(script|style)[\s\S]*?<\/\1>/gi, '');
    const out = []; d.querySelectorAll('h1,h2,h3,h4,h5,p,li,td,th,figcaption,.label').forEach(e => { if (e.querySelector('p,li')) return; const t = e.textContent.replace(/\s+/g, ' ').trim(); if (t) out.push(/^H\d$/.test(e.tagName) ? '## ' + t : e.tagName === 'LI' ? '• ' + t : t); });
    d.querySelectorAll('img').forEach(im => out.push('[Picture: ' + (im.getAttribute('alt') || im.getAttribute('data-r2') || im.getAttribute('src') || '') + ']'));
    return out;
  }
  // longest common subsequence of two lists, as a list of [i, j] pairs
  function lcs(a, b, eq){
    const n = a.length, m = b.length; if (!n || !m) return [];
    if (n * m > 4e6) { const out = []; let j = 0; a.forEach((x, i) => { const k = b.indexOf(x, j); if (k >= 0) { out.push([i, k]); j = k + 1; } }); return out; }
    const t = Array.from({ length:n + 1 }, () => new Uint16Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) t[i][j] = eq(a[i], b[j]) ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
    const out = []; let i = 0, j = 0;
    while (i < n && j < m) { if (eq(a[i], b[j])) { out.push([i, j]); i++; j++; } else if (t[i + 1][j] >= t[i][j + 1]) i++; else j++; }
    return out;
  }
  // rows of [oldHtml, newHtml, kind] with words marked
  function diffParas(oldP, newP){
    const pairs = lcs(oldP, newP, (x, y) => x === y), rows = [];
    let i = 0, j = 0;
    const flush = (i2, j2) => {
      const del = oldP.slice(i, i2), add = newP.slice(j, j2), n = Math.max(del.length, add.length);
      for (let k = 0; k < n; k++) {
        const o = del[k], w = add[k];
        if (o != null && w != null) { const [a, b] = diffWords(o, w); rows.push([a, b, 'chg']); }
        else if (o != null) rows.push(['<del>' + esc(o) + '</del>', '', 'del']);
        else rows.push(['', '<ins>' + esc(w) + '</ins>', 'add']);
      }
    };
    pairs.forEach(([pi, pj]) => { flush(pi, pj); rows.push([esc(oldP[pi]), esc(newP[pj]), 'same']); i = pi + 1; j = pj + 1; });
    flush(oldP.length, newP.length);
    return rows;
  }
  function diffWords(a, b){
    const A = a.split(/(\s+)/), B = b.split(/(\s+)/), pairs = lcs(A, B, (x, y) => x === y);
    let i = 0, j = 0, l = '', r = '';
    const take = (i2, j2) => { const d = A.slice(i, i2).join(''), n = B.slice(j, j2).join(''); if (d.trim()) l += '<del>' + esc(d) + '</del>'; else l += esc(d); if (n.trim()) r += '<ins>' + esc(n) + '</ins>'; else r += esc(n); };
    pairs.forEach(([pi, pj]) => { take(pi, pj); l += esc(A[pi]); r += esc(B[pj]); i = pi + 1; j = pj + 1; });
    take(A.length, B.length);
    return [l, r];
  }
  function compareLessons(oldL, newL){
    const keys = []; oldL.concat(newL).forEach(x => { if (!keys.includes(x.key)) keys.push(x.key); });
    return keys.map(k => {
      const o = oldL.find(x => x.key === k), n = newL.find(x => x.key === k);
      const st = !o ? 'added' : !n ? 'removed' : (o.paras.join('\n') === n.paras.join('\n') && o.quiz === n.quiz) ? 'same' : 'changed';
      return { key:k, title:(n || o).title, o, n, st };
    });
  }
  const ST = { same:['Same', 'plain'], changed:['Changed', ''], added:['Added', 'ok'], removed:['Removed', 'no'] };

  const CMP = { d:null };
  async function openCompare(opts){
    // opts: { title, left:{ label, w }, right:{ label, w }, hist, lessonOnly, course, ctx }
    const d = CMP.d = dialog('r55Cmp', onCompareClick);
    CMP.o = opts; CMP.lang = 'en'; CMP.sel = null; CMP.onlyChanged = true;
    drawCompare(); if (!d.open) d.showModal();
  }
  function drawCompare(){
    const o = CMP.o, d = CMP.d, c = API.C[o.course];
    const left = lessonsOf(o.course, o.left.w, CMP.lang), right = lessonsOf(o.course, o.right.w, CMP.lang);
    let list = compareLessons(left, right);
    if (o.lessonOnly) list = list.filter(x => x.key === o.lessonOnly);
    const changed = list.filter(x => x.st !== 'same');
    if (!CMP.sel || !list.find(x => x.key === CMP.sel)) CMP.sel = (changed[0] || list[0] || {}).key;
    const shown = CMP.onlyChanged && !o.lessonOnly ? changed : list, cur = list.find(x => x.key === CMP.sel);
    const langs = c.langs.length > 1 ? '<div class="p-seg" role="group" aria-label="Language">' + c.langs.map(l => '<button type="button" class="wk-seg' + (l === CMP.lang ? ' on' : '') + '" data-cl="' + l + '">' + (l === 'ar' ? 'Arabic' : 'English') + '</button>').join('') + '</div>' : '';
    const rows = cur ? diffParas(cur.o ? cur.o.paras : [], cur.n ? cur.n.paras : []) : [];
    const ar = CMP.lang === 'ar' ? ' dir="rtl" lang="ar"' : '';
    d.innerHTML = head(o.title, plural(changed.length, 'lesson') + ' changed of ' + list.length) +
      '<div class="r55-cmpbar">' + langs + (o.lessonOnly ? '' : '<label class="r55-chk"><input type="checkbox" data-cx="only"' + (CMP.onlyChanged ? ' checked' : '') + '> Only changed lessons</label>') +
        (o.hist ? '<button type="button" class="p-btn" data-cx="roll">Roll back to this version</button>' : '') +
        (o.lessonOnly && cur && cur.st !== 'same' && o.revert ? '<button type="button" class="p-btn" data-cx="revert">Put this lesson back to live</button>' : '') + '</div>' +
      '<div class="r55-cmp' + (o.lessonOnly ? ' is-one' : '') + '">' +
        (o.lessonOnly ? '' : '<ul class="r55-cmplist">' + (shown.length ? shown.map(x => '<li><button type="button" data-ck="' + esc(x.key) + '"' + (x.key === CMP.sel ? ' aria-current="true"' : '') + '><span>' + esc(x.title) + '</span>' + pill(ST[x.st][0], ST[x.st][1]) + '</button></li>').join('') : '<li class="p-empty">No changes. Both sides are the same.</li>') + '</ul>') +
        '<div class="r55-cmpbody">' + (cur ? '<div class="r55-cols"><b>' + esc(o.left.label) + '</b><b>' + esc(o.right.label) + '</b></div>' +
          (cur.o && cur.o.quiz !== (cur.n && cur.n.quiz) && cur.n ? '<p class="r55-note">The quiz questions changed too.</p>' : '') +
          (rows.length ? '<div class="r55-rows"' + ar + '>' + rows.map(r => '<div class="r55-row is-' + r[2] + '"><div>' + (r[0] || '<span class="r55-gap"></span>') + '</div><div>' + (r[1] || '<span class="r55-gap"></span>') + '</div></div>').join('') + '</div>'
            : empty(CMP.lang === 'ar' ? 'No Arabic text on either side.' : 'No text on either side.')) : empty('Pick a lesson.')) + '</div>' +
      '</div>';
  }
  async function onCompareClick(e){
    const t = e.target.closest('[data-cl],[data-ck],[data-cx]'); if (!t) return;
    if (t.dataset.cl) { CMP.lang = t.dataset.cl; return drawCompare(); }
    if (t.dataset.ck) { CMP.sel = t.dataset.ck; drawCompare(); const b = CMP.d.querySelector('.r55-cmpbody'); if (b && innerWidth < 760) b.scrollIntoView({ block:'start' }); return; }
    if (t.dataset.cx === 'only') { CMP.onlyChanged = t.checked; return drawCompare(); }
    if (t.dataset.cx === 'roll') {
      if (t.dataset.sure !== '1') { t.dataset.sure = '1'; t.textContent = 'Sure? Learners get this version'; return; }
      t.disabled = true; t.textContent = 'Rolling back…';
      try { await API.rollbackTo(CMP.o.hist); CMP.d.close(); }
      catch(err) { t.disabled = false; t.dataset.sure = ''; t.textContent = 'Roll back to this version'; toast('Not rolled back: ' + ((err && err.message) || 'try again.')); }
      return;
    }
    if (t.dataset.cx === 'revert') { CMP.o.revert(); CMP.d.close(); }
  }
  // put one lesson in the draft back to what is live
  function revertLesson(x){
    const S = API.S, c = API.C[x.course], live = S.live, w = S.w; if (!live || !w) return;
    const lv = c.find(live, x.lesson); if (!lv) return toast('This lesson is new, so there is no live version to go back to.');
    const copy = API.clone(lv);
    if (x.course === 'mkt') { const i = +x.lesson - 1; w.en.parts[i] = copy; if (w.ar && live.ar && live.ar.parts[i]) w.ar.parts[i] = API.clone(live.ar.parts[i]); }
    else { const walk = l => (l || []).forEach((it, i) => { if (it.id === x.lesson) l[i] = copy; else if (it.type === 'group') walk(it.items); }); walk(w.items); }
    API.touch(); API.draw(); toast('This lesson is back to the live version in your draft. Other lessons keep your changes.');
  }

  // ======================================================================
  // CB7: thumbnail maker in the per-course emblem looks
  // ======================================================================
  const EMBLEM = {"acq": "<svg class=\"lh-cv-em\" viewBox=\"0 0 200 160\" aria-hidden=\"true\"><path d=\"M6 142H196\" stroke=\"#5E7A6B\" stroke-width=\"2\" stroke-dasharray=\"6 5\"/><polygon points=\"46,72 100,26 154,72\" fill=\"rgba(226,96,42,.18)\" stroke=\"#E2602A\" stroke-width=\"3\" stroke-linejoin=\"round\"/><rect x=\"60\" y=\"72\" width=\"80\" height=\"70\" fill=\"rgba(226,96,42,.10)\" stroke=\"#E2602A\" stroke-width=\"3\"/><rect x=\"91\" y=\"104\" width=\"18\" height=\"38\" fill=\"#E2602A\"/><rect x=\"68\" y=\"84\" width=\"16\" height=\"14\" fill=\"none\" stroke=\"#E2602A\" stroke-width=\"2.5\"/><rect x=\"116\" y=\"84\" width=\"16\" height=\"14\" fill=\"none\" stroke=\"#E2602A\" stroke-width=\"2.5\"/><path d=\"M174 142V96\" stroke=\"#F3F5F1\" stroke-width=\"3\"/><rect x=\"158\" y=\"80\" width=\"36\" height=\"20\" rx=\"2\" fill=\"#E2602A\"/></svg>", "psy": "<svg class=\"lh-cv-em\" viewBox=\"0 0 240 160\" aria-hidden=\"true\" fill=\"none\" stroke=\"#F4A340\" stroke-width=\"3.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M10 146H230\" stroke=\"#2A3D5C\"/><path d=\"M38 68V146M38 112H80M78 112V146\"/><circle cx=\"58\" cy=\"56\" r=\"11\"/><path d=\"M56 68L60 108H88L90 146M58 80L76 92\"/><rect x=\"72\" y=\"86\" width=\"14\" height=\"10\" fill=\"#F4A340\"/><path d=\"M204 70V146M160 114H204M162 114V146\"/><circle cx=\"182\" cy=\"58\" r=\"11\"/><path d=\"M184 70L180 110H154L152 146M182 84L166 98\"/><path d=\"M106 22h40a8 8 0 0 1 8 8v8a8 8 0 0 1-8 8h-22l-8 8v-8h-10a8 8 0 0 1-8-8v-8a8 8 0 0 1 8-8z\" fill=\"#0F1A2B\"/></svg>", "mkt": "<svg class=\"lh-cv-em\" viewBox=\"0 0 200 160\" aria-hidden=\"true\"><rect x=\"36\" y=\"62\" width=\"22\" height=\"38\" fill=\"#111\"/><polygon points=\"58,62 138,28 138,134 58,100\" fill=\"#E4007C\" stroke=\"#111\" stroke-width=\"4\" stroke-linejoin=\"round\"/><path d=\"M78 104L86 134H100L94 108\" fill=\"#FFD400\" stroke=\"#111\" stroke-width=\"4\" stroke-linejoin=\"round\"/><path d=\"M154 60Q168 81 154 102M168 46Q190 81 168 116\" fill=\"none\" stroke=\"#111\" stroke-width=\"4\" stroke-linecap=\"round\"/></svg>", "dsp": "<svg class=\"lh-cv-em\" viewBox=\"0 0 200 160\" aria-hidden=\"true\"><path d=\"M8 146H192\" stroke=\"#7FBFAE\" stroke-width=\"2\" stroke-dasharray=\"6 5\"/><polygon points=\"40,80 100,30 160,80\" fill=\"rgba(15,138,114,.25)\" stroke=\"#3FD3B2\" stroke-width=\"3\" stroke-linejoin=\"round\"/><rect x=\"54\" y=\"80\" width=\"92\" height=\"66\" fill=\"rgba(15,138,114,.12)\" stroke=\"#3FD3B2\" stroke-width=\"3\"/><rect x=\"88\" y=\"104\" width=\"24\" height=\"42\" fill=\"none\" stroke=\"#3FD3B2\" stroke-width=\"3\"/><g transform=\"rotate(-12 150 66)\"><rect x=\"118\" y=\"52\" width=\"64\" height=\"28\" rx=\"4\" fill=\"#FFD400\"/><text x=\"150\" y=\"72\" text-anchor=\"middle\" font-family=\"Anton, Impact, sans-serif\" font-size=\"18\" fill=\"#0B2A24\">SOLD</text></g></svg>", "hts": "<svg class=\"lh-cv-em\" viewBox=\"0 0 200 160\" aria-hidden=\"true\" fill=\"none\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M8 146H192\" stroke=\"#8C84D8\" stroke-width=\"2\" stroke-dasharray=\"6 5\"/><path d=\"M40 132V96M70 132V78M100 132V58M130 132V40\" stroke=\"#8B7DFF\" stroke-width=\"14\"/><path d=\"M34 84L72 60L100 70L150 30\" stroke=\"#2DD4BF\" stroke-width=\"4\"/><path d=\"M136 28H152V44\" stroke=\"#2DD4BF\" stroke-width=\"4\"/><g transform=\"rotate(-14 160 100)\"><path d=\"M136 86H178L188 100L178 114H136Z\" fill=\"#F59E0B\" stroke=\"#1C1640\" stroke-width=\"3\"/><circle cx=\"146\" cy=\"100\" r=\"4\" fill=\"#1C1640\"/><text x=\"166\" y=\"106\" text-anchor=\"middle\" font-family=\"Anton, Impact, sans-serif\" font-size=\"16\" fill=\"#1C1640\" stroke=\"none\">$$$</text></g></svg>", "own": "<svg class=\"lh-cv-em\" viewBox=\"0 0 200 160\" aria-hidden=\"true\"><path d=\"M8 146H192\" stroke=\"#E8B86A\" stroke-width=\"2\" stroke-dasharray=\"6 5\"/><rect x=\"52\" y=\"86\" width=\"96\" height=\"56\" rx=\"4\" fill=\"#B8701A\" stroke=\"#111\" stroke-width=\"4\"/><polygon points=\"44,88 100,40 156,88\" fill=\"#FFF7E8\" stroke=\"#111\" stroke-width=\"4\" stroke-linejoin=\"round\"/><rect x=\"88\" y=\"106\" width=\"24\" height=\"36\" fill=\"#111\"/><circle cx=\"156\" cy=\"34\" r=\"14\" fill=\"#FFD400\" stroke=\"#111\" stroke-width=\"4\"/></svg>", "cold": "<svg class=\"lh-cv-em\" viewBox=\"0 0 200 160\" aria-hidden=\"true\"><path d=\"M8 146H192\" stroke=\"#5B9BE0\" stroke-width=\"2\" stroke-dasharray=\"6 5\"/><path d=\"M58 52c8-8 18-6 22 2l8 16c3 6 1 12-4 15l-7 5c6 13 16 23 29 29l5-7c3-5 9-7 15-4l16 8c8 4 10 14 2 22l-8 8c-8 8-30 4-55-21S42 68 50 60z\" fill=\"#5B9BE0\" stroke=\"#111\" stroke-width=\"4\" stroke-linejoin=\"round\"/><circle cx=\"156\" cy=\"34\" r=\"14\" fill=\"#2BB673\" stroke=\"#111\" stroke-width=\"4\"/><path d=\"M128 20a32 32 0 0 1 14-4M170 48a32 32 0 0 1 4 14\" stroke=\"#F2F7FD\" stroke-width=\"4\" stroke-linecap=\"round\" fill=\"none\"/></svg>", "lead": "<svg class=\"lh-cv-em\" viewBox=\"0 0 200 160\" aria-hidden=\"true\"><path d=\"M8 146H192\" stroke=\"#FF8A3D\" stroke-width=\"2\" stroke-dasharray=\"6 5\"/><path d=\"M36 30h112l-40 46v40l-32 16V76z\" fill=\"#FF8A3D\" stroke=\"#111\" stroke-width=\"4\" stroke-linejoin=\"round\"/><circle cx=\"66\" cy=\"46\" r=\"7\" fill=\"#FDF1EA\" stroke=\"#111\" stroke-width=\"3\"/><circle cx=\"92\" cy=\"46\" r=\"7\" fill=\"#FDF1EA\" stroke=\"#111\" stroke-width=\"3\"/><circle cx=\"118\" cy=\"46\" r=\"7\" fill=\"#FDF1EA\" stroke=\"#111\" stroke-width=\"3\"/><circle cx=\"154\" cy=\"112\" r=\"20\" fill=\"#2BB673\" stroke=\"#111\" stroke-width=\"4\"/><path d=\"M144 112l7 7 13-14\" fill=\"none\" stroke=\"#111\" stroke-width=\"4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>"};
  // measured from the Learning Hub covers (app/learn/hub.css), scaled to 1280x720
  const LOOK = {
    acq:{ bg:'#13211A', bar:'#E2602A', tagBg:'#E2602A', tagFg:'#13211A', code:'#9FB0A6', title:'#F3F5F1', sub:'#B9C2BC', num:'#F2733A', label:'#B9C2BC', font:'900 F "Big Shoulders Display", Impact, sans-serif', upper:true, em:[.02, .05, .56, .80, 'bottom'], numAt:'bl' },
    psy:{ bg:'#0F1A2B', bar:'#F4A340', tagBg:'#F4A340', tagFg:'#0F1A2B', code:'#9AA7BE', title:'#F2F4F7', sub:'#B7C1D1', num:'#F4A340', label:'#B7C1D1', disc:'#17253D', font:'700 F Newsreader, Georgia, serif', em:[.01, .14, .54, .60, 'bottom'], numAt:'tr' },
    mkt:{ bg:'#FFD400', bar:null, tagBg:'#111111', tagFg:'#FFD400', code:'#111111', title:'#111111', sub:'#333333', num:'#B0005F', label:'#111111', dots:'#FFFFFF', font:'400 F Anton, Impact, sans-serif', upper:true, em:[-.01, 0, .52, .76, 'middle'], numAt:'bl' },
    dsp:{ bg:'#0B2A24', bar:'#FFD400', tagBg:'#3FD3B2', tagFg:'#0B2A24', code:'#9CC7BC', title:'#F1F7F5', sub:'#B8D6CE', num:'#FFD400', label:'#B8D6CE', disc:'#103A32', font:'400 F Anton, Impact, sans-serif', upper:true, em:[.02, .05, .54, .80, 'bottom'], numAt:'bl' },
    hts:{ bg:'#1C1640', bar:['#8B7DFF', '#2DD4BF'], tagBg:'#8B7DFF', tagFg:'#FFFFFF', code:'#B9B2F0', title:'#F3F1FF', sub:'#C9C3F2', num:'#2DD4BF', label:'#C9C3F2', disc:'#28205A', font:'400 F Anton, Impact, sans-serif', upper:true, em:[.02, .05, .54, .80, 'bottom'], numAt:'bl' },
    own:{ bg:'#2A1B08', bar:'#FFD400', tagBg:'#E8A23A', tagFg:'#2A1B08', code:'#E2C79A', title:'#FFF7E8', sub:'#E2C79A', num:'#FFD400', label:'#E2C79A', disc:'#3C2810', font:'400 F Anton, Impact, sans-serif', upper:true, em:[.02, .05, .54, .80, 'bottom'], numAt:'bl' },
    cold:{ bg:'#0E2440', bar:'#2BB673', tagBg:'#5B9BE0', tagFg:'#0E2440', code:'#A9C6E6', title:'#F2F7FD', sub:'#A9C6E6', num:'#2BB673', label:'#A9C6E6', disc:'#17345A', font:'400 F Anton, Impact, sans-serif', upper:true, em:[.02, .05, .54, .80, 'bottom'], numAt:'bl' },
    lead:{ bg:'#3B0F1E', bar:'#FF8A3D', tagBg:'#FF8A3D', tagFg:'#3B0F1E', code:'#F7C9B0', title:'#FDF1EA', sub:'#F7C9B0', num:'#FF8A3D', label:'#F7C9B0', disc:'#55182C', font:'400 F Anton, Impact, sans-serif', upper:true, em:[.02, .05, .54, .80, 'bottom'], numAt:'bl' }
  };
  const CODES = { acq:'ACQ', mkt:'MKT', psy:'PSY', dsp:'DSP', hts:'HTS', own:'OWN', cold:'CALL', lead:'LEAD' };
  const TYPES = [['module', 'Module cover'], ['lesson', 'Lesson'], ['video', 'Video cover'], ['assignment', 'Assignment'], ['checkpoint', 'Checkpoint']];
  const SENSITIVE = /suicid|self[- ]?harm|crisis|trauma|abuse|eating|anorex|bulim|substance|addict|overdose|انتحار|إيذاء|أزمة|صدمة|إساءة|الأكل|إدمان/i;
  let fontsReady = null;
  function loadFonts(){
    if (fontsReady) return fontsReady;
    if (!document.getElementById('r55Fonts')) { const l = document.createElement('link'); l.id = 'r55Fonts'; l.rel = 'stylesheet';
      l.href = 'https://fonts.googleapis.com/css2?family=Anton&family=Big+Shoulders+Display:wght@900&family=Cairo:wght@700;900&family=IBM+Plex+Sans+Arabic:wght@500;600&family=Inter:wght@500;600&family=JetBrains+Mono:wght@600;700&family=Newsreader:opsz,wght@6..72,700&display=swap';
      document.head.appendChild(l); }
    const want = ['900 40px "Big Shoulders Display"', '40px Anton', '700 40px Newsreader', '700 20px "JetBrains Mono"', '500 20px Inter', '900 40px Cairo', '600 20px "IBM Plex Sans Arabic"'];
    fontsReady = new Promise(res => setTimeout(res, 2500)).then(() => {}); // never wait longer than 2.5 s
    fontsReady = Promise.race([Promise.all(want.map(f => document.fonts.load(f, 'Aaع1').catch(() => null))), fontsReady]);
    return fontsReady;
  }
  const emImg = {};
  function emblemImage(course){
    if (emImg[course]) return emImg[course];
    let svg = EMBLEM[course] || ''; if (!/xmlns=/.test(svg)) svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    svg = svg.replace(/ class="[^"]*"/, '').replace(/ aria-hidden="true"/, '');
    return (emImg[course] = new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); }));
  }
  function wrap(ctx, text, maxW, maxLines){
    const words = String(text || '').split(/\s+/).filter(Boolean), lines = []; let line = '';
    words.forEach(w => { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width <= maxW || !line) line = t; else { lines.push(line); line = w; } });
    if (line) lines.push(line);
    return lines.length <= maxLines ? lines : null;
  }
  async function drawThumb(cv, o){
    // o: { course, lang, type, tag, code, title, sub, num, label, foot }
    const W = 1280, H = 720, x = cv.getContext('2d'), L = LOOK[o.course] || LOOK.acq, ar = o.lang === 'ar';
    cv.width = W; cv.height = H;
    await loadFonts();
    const X = v => ar ? W - v : v;   // mirror for Arabic
    x.fillStyle = L.bg; x.fillRect(0, 0, W, H);
    // the soft disc or the halftone circle behind the emblem
    if (L.disc || L.dots) { x.fillStyle = L.disc || L.dots; x.beginPath(); const d = L.dots ? W * .58 : W * .52, cxp = W * (L.dots ? 1.10 : 1.08) - d / 2; x.arc(X(cxp), H / 2, d / 2, 0, Math.PI * 2); x.fill(); }
    // emblem
    const im = await emblemImage(o.course);
    if (im) {
      const [r, b, w, h, va] = L.em, bw = W * w, bh = H * h, bx = W - W * r - bw, by = va === 'middle' ? (H - bh) / 2 : H - H * b - bh;
      const s = Math.min(bw / im.width, bh / im.height), iw = im.width * s, ih = im.height * s, ix = bx + (bw - iw) / 2, iy = by + (bh - ih) / 2;
      x.drawImage(im, ar ? W - ix - iw : ix, iy, iw, ih);
    }
    // the bar on the left edge (right edge in Arabic)
    if (L.bar) { if (Array.isArray(L.bar)) { const g = x.createLinearGradient(0, 0, 22, 0); g.addColorStop(0, L.bar[0]); g.addColorStop(1, L.bar[1]); x.fillStyle = g; } else x.fillStyle = L.bar; x.fillRect(ar ? W - 22 : 0, 0, 22, H); }
    const left = 90, textW = W * (L.em[2] > .55 ? .44 : .46);
    x.textBaseline = 'alphabetic'; x.textAlign = ar ? 'right' : 'left';
    // tag box + code (codes stay Latin)
    x.font = '700 26px "JetBrains Mono", ui-monospace, monospace'; x.direction = 'ltr';
    const tag = String(o.tag || '').toUpperCase(), tw = x.measureText(tag).width + 28;
    if (tag) { x.fillStyle = L.tagBg; const tx = ar ? W - left - tw : left; x.fillRect(tx, 58, tw, 44); x.fillStyle = L.tagFg; x.textAlign = 'left'; x.fillText(tag, tx + 14, 89); }
    if (o.code) { x.font = '600 24px "JetBrains Mono", ui-monospace, monospace'; x.fillStyle = L.code; const cw = x.measureText(o.code).width; x.textAlign = 'left'; x.fillText(String(o.code).toUpperCase(), ar ? W - left - tw - 18 - cw : left + tw + 18, 88); }
    // title: biggest size that fits in 3 lines
    x.direction = ar ? 'rtl' : 'ltr'; x.textAlign = ar ? 'right' : 'left';
    const title = L.upper && !ar ? String(o.title || '').toUpperCase() : String(o.title || '');
    let size = 118, lines = null, font;
    for (; size >= 44; size -= 4) { font = ar ? '900 ' + size + 'px Cairo, "IBM Plex Sans Arabic", sans-serif' : L.font.replace('F', size + 'px'); x.font = font; lines = wrap(x, title, textW, 3); if (lines) break; }
    if (!lines) { lines = wrap(x, title, textW, 99) || [title]; lines = lines.slice(0, 3); }
    x.fillStyle = L.title; let y = 170 + size * .82; const lh = size * (ar ? 1.25 : .98);
    lines.forEach(l => { x.fillText(l, X(left), y); y += lh; });
    // subtitle, one plain sentence
    if (o.sub) {
      x.fillStyle = L.sub; y += 6; let ss = 30, sl = null;
      for (; ss >= 20; ss -= 2) { x.font = (ar ? '600 30px "IBM Plex Sans Arabic", sans-serif' : '500 30px Inter, sans-serif').replace('30px', ss + 'px'); sl = wrap(x, o.sub, textW + 60, 2); if (sl) break; }
      if (!sl) { const all = wrap(x, o.sub, textW + 60, 99) || [o.sub]; sl = all.slice(0, 2); let last = sl[sl.length - 1]; while (last.length > 3 && x.measureText(last + '…').width > textW + 60) last = last.slice(0, -1); sl[sl.length - 1] = last.replace(/\s+$/, '') + '…'; }
      sl.forEach(l => { x.fillText(l, X(left), y); y += ss + 10; });
    }
    if (o.foot && o.type === 'module') { x.font = '600 20px "JetBrains Mono", ui-monospace, monospace'; x.direction = 'ltr'; x.fillStyle = L.label; x.textAlign = ar ? 'right' : 'left'; x.fillText(String(o.foot).toUpperCase(), X(left), Math.min(y + 14, H - 170)); }
    // the big number and its label (Western digits)
    if (o.num) {
      const top = L.numAt === 'tr', nx = top ? (ar ? left : W - 70) : (ar ? W - left : left);
      x.direction = 'ltr'; x.textAlign = (top ? !ar : ar) ? 'right' : 'left';
      x.font = L.font.replace('F', (top ? 92 : 120) + 'px').replace(/^(\d+) /, '$1 '); x.fillStyle = L.num;
      const ny = top ? 150 : H - 92; x.fillText(String(o.num), nx, ny);
      if (o.label) { x.font = '600 22px "JetBrains Mono", ui-monospace, monospace'; x.fillStyle = L.label; x.fillText(String(o.label).toUpperCase(), nx, ny + 38); }
    }
  }
  const TH = { d:null };
  function thumbDefaults(ctx){
    const c = ctx.course, w = ctx.work, S = API.S;
    const num = c === 'mkt' ? w.en.n : c === 'psy' ? w.num : w.number, mn = String(num);
    const o = { course:c, type:'module', lang:'en', tag:'Module ' + mn, code:CODES[c] + ' ' + mn.padStart(2, '0'), title:'', sub:'', num:'', label:'', foot:'', mid:ctx.module, lesson:ctx.lesson || null };
    if (c === 'acq') { o.title = w.title || ''; o.sub = w.shortDescription || ''; o.foot = w.skillFocus ? 'Skill focus · ' + w.skillFocus : ''; }
    if (c === 'mkt') { o.title = w.en.t || ''; }
    if (c === 'psy') { o.title = API.L(w.title, 'en'); o.sub = API.L(w.desc, 'en').split(/(?<=[.!?])\s/)[0] || ''; o.code = (w.code || 'PSY') + ' ' + mn.padStart(2, '0'); }
    const lessons = []; (function walk(l){ (l || []).forEach(x => { if (x.edit) lessons.push(x); if (x.kids) walk(x.kids); }); })(API.C[c].outline(w));
    o.parts = lessons.length; o.foot = o.foot || plural(lessons.length, c === 'mkt' ? 'part' : c === 'psy' ? 'section' : 'lesson').toUpperCase();
    if (ctx.lesson) {
      const it = API.C[c].find(w, ctx.lesson) || {};
      o.type = 'lesson';
      o.tag = c === 'mkt' ? 'Part ' + mn + '.' + ctx.lesson : c === 'psy' ? 'Section ' + (it.label || ctx.lesson) : 'Lesson ' + ctx.lesson;
      o.title = c === 'acq' ? String(it.title || '').replace(new RegExp('^' + String(ctx.lesson).replace(/\./g, '\\.') + '\\s+'), '') : c === 'mkt' ? it.t : API.L(it.title, 'en');
      o.sub = '';
    }
    return o;
  }
  function thumbName(o, lang){
    const pre = o.course === 'acq' ? '' : o.course + '-', m = 'm' + String(o.mid || '').replace(/^m0*/, '');
    const base = o.type === 'module' ? m + '-module' : o.type === 'assignment' ? m + '-assignment' : o.type === 'checkpoint' ? m + '-checkpoint'
      : m + '-' + String(o.lesson || 'x').replace(/^[a-z]+/i, '').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '') + (o.type === 'video' ? '-video' : '');
    return pre + base + (lang === 'ar' ? '-ar' : '') + '.png';
  }
  function openThumbs(ctx, preset){
    const d = TH.d = dialog('r55Thumb', onThumbClick);
    TH.o = Object.assign(thumbDefaults(ctx), preset || {}); TH.ar = { title:'', sub:'', tag:'', label:'' };
    d.oninput = onThumbInput; d.onchange = onThumbInput;
    drawThumbForm(); if (!d.open) d.showModal();
  }
  function drawThumbForm(){
    const o = TH.o, d = TH.d, f = (k, label, v, extra) => '<label class="sc-f">' + esc(label) + '<input type="text" data-t="' + k + '" value="' + esc(v || '') + '"' + (extra || '') + '></label>';
    d.innerHTML = head('Thumbnail maker', NAMES[o.course] + ' look · 1280 x 720') +
      '<div class="r55-th">' +
        '<div class="r55-thform">' +
          '<label class="sc-f">Kind<select data-t="type">' + TYPES.map(([k, l]) => opt(k, l, k === o.type)).join('') + '</select></label>' +
          '<label class="sc-f">Course look<select data-t="course">' + Object.keys(LOOK).map(k => opt(k, NAMES[k], k === o.course)).join('') + '</select></label>' +
          f('tag', 'Tag (top box)', o.tag) + f('code', 'Code beside it (stays Latin)', o.code) + f('title', 'Title', o.title) + f('sub', 'One plain sentence under it', o.sub) +
          f('num', 'Big number (from the lesson, never made up)', o.num, ' maxlength="8" inputmode="decimal"') + f('label', 'Small label under the number', o.label) +
          (o.type === 'module' ? f('foot', 'Footer line (module cover)', o.foot) : '') +
          '<h3 class="cb-h3">Arabic version</h3><p class="p-empty">Mirrored right to left. Write a short natural Arabic title, not a word for word translation. Digits stay 0 to 9.</p>' +
          '<label class="sc-f">Arabic tag<input type="text" dir="rtl" data-ta="tag" value="' + esc(TH.ar.tag) + '" placeholder="الوحدة ' + esc(String(o.tag).replace(/\D+/g, ' ').trim()) + '"></label>' +
          '<label class="sc-f">Arabic title<input type="text" dir="rtl" data-ta="title" value="' + esc(TH.ar.title) + '"></label>' +
          '<label class="sc-f">Arabic sentence<input type="text" dir="rtl" data-ta="sub" value="' + esc(TH.ar.sub) + '"></label>' +
          '<label class="sc-f">Arabic label under the number<input type="text" dir="rtl" data-ta="label" value="' + esc(TH.ar.label) + '"></label>' +
          '<p class="r55-warn" id="r55ThWarn" role="status"></p>' +
        '</div>' +
        '<div class="r55-thprev"><b>English</b><canvas id="r55CvEn" class="r55-cv" aria-label="English thumbnail preview"></canvas>' +
          '<div class="cb-row"><button type="button" class="p-btn is-ghost" data-tx="dl:en">Download PNG</button><button type="button" class="p-btn is-ghost" data-tx="save:en">Save to media library</button></div>' +
          '<b>Arabic</b><canvas id="r55CvAr" class="r55-cv" aria-label="Arabic thumbnail preview"></canvas>' +
          '<div class="cb-row"><button type="button" class="p-btn is-ghost" data-tx="dl:ar">Download PNG</button><button type="button" class="p-btn is-ghost" data-tx="save:ar">Save to media library</button></div>' +
          '<p class="p-empty" id="r55ThMsg" role="status">File names follow the course rule: ' + esc(thumbName(o, 'en')) + ' and ' + esc(thumbName(o, 'ar')) + '.</p></div>' +
      '</div>';
    renderThumbs();
  }
  let thTimer = null;
  function renderThumbs(){
    clearTimeout(thTimer);
    thTimer = setTimeout(async () => {
      const o = TH.o, en = TH.d.querySelector('#r55CvEn'), ar = TH.d.querySelector('#r55CvAr'); if (!en) return;
      await drawThumb(en, Object.assign({}, o, { lang:'en' }));
      await drawThumb(ar, arOf(o));
      const warn = TH.d.querySelector('#r55ThWarn'), txt = [o.title, o.sub, TH.ar.title, TH.ar.sub].join(' ');
      if (warn) warn.textContent = o.course === 'psy' && SENSITIVE.test(txt) ? 'Sensitive topic: use a structural number only (steps, parts, a pass mark), never a rate or a death figure, and no client name.' :
        /\d/.test(TH.ar.title + TH.ar.sub) && /[٠-٩]/.test(TH.ar.title + TH.ar.sub) ? 'Use Western digits (0 to 9) in the Arabic version.' : '';
    }, 120);
  }
  const arOf = o => Object.assign({}, o, { lang:'ar', tag:TH.ar.tag || o.tag, title:TH.ar.title || o.title, sub:TH.ar.title ? TH.ar.sub : (TH.ar.sub || o.sub), label:TH.ar.label || o.label });
  function onThumbInput(e){
    const t = e.target;
    if (t.dataset.t) { TH.o[t.dataset.t] = t.value; if (t.dataset.t === 'type' || t.dataset.t === 'course') return drawThumbForm(); return renderThumbs(); }
    if (t.dataset.ta) { TH.ar[t.dataset.ta] = t.value; renderThumbs(); }
  }
  async function onThumbClick(e){
    const t = e.target.closest('[data-tx]'); if (!t) return;
    const [act, lang] = t.dataset.tx.split(':'), cv = TH.d.querySelector(lang === 'ar' ? '#r55CvAr' : '#r55CvEn'), name = thumbName(TH.o, lang), msg = TH.d.querySelector('#r55ThMsg');
    await drawThumb(cv, lang === 'ar' ? arOf(TH.o) : Object.assign({}, TH.o, { lang:'en' }));
    const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
    if (!blob) return toast('Couldn’t make the picture. Try again.');
    if (act === 'dl') { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); return; }
    if (!/^m\d+$/.test(TH.o.mid || '')) return toast('Thumbnails are saved per module. Open a module first.');
    const key = 'course/content/' + TH.o.mid + '/videos/thumbs/' + name;
    t.disabled = true; msg.textContent = 'Saving…';
    const r = await window.AmrMedia(db()).put(key, blob, 'image/png');
    t.disabled = false;
    msg.textContent = r.error ? 'Not saved: ' + (r.error.message || 'try again.') : 'Saved as ' + name + ' in the media library (it replaces one with the same name).';
  }

  // ======================================================================
  // CB8: media library (pictures and thumbnails in R2)
  // ======================================================================
  const IMG_RE = /\.(png|jpe?g|webp|gif)$/i;
  const ML = { pick:null, filter:'all', q:'', tags:{} };
  // your own tags on pictures, kept in your notes (lane 7)
  async function mediaTags(){
    const r = await safe(db().from('learn_notes').select('data').eq('user_id', (T().user || {}).id).eq('course', 'tools').eq('tool', 'cl_media').maybeSingle());
    ML.tags = (r.data && r.data.data && r.data.data.v) || {}; ML.tagsOk = !r.error;
  }
  async function mediaFiles(){
    const M = window.AmrMedia(db());
    let rows = await M.list('course/content/');
    if (!Array.isArray(rows)) rows = [];
    // the Worker may only list one module at a time: then ask per module
    if (!rows.length) {
      const mods = new Set(); try { for (const c of ['acq', 'mkt', 'psy']) (await API.C[c].modules()).forEach(m => mods.add(m.id)); } catch(e){}
      const all = await Promise.all([...mods].filter(id => /^m\d+$/.test(id)).map(id => M.list('course/content/' + id + '/videos/')));
      rows = [].concat(...all.map(x => Array.isArray(x) ? x : []));
    }
    return rows.map(r => Object.assign({}, r, { key:/^course\//.test(r.name) ? r.name : r.key || r.name })).filter(r => IMG_RE.test(r.key) && /\/videos\/(pictures|thumbs)\//.test(r.key))
      .map(r => { const name = r.key.split('/').pop(), mid = (r.key.match(/content\/(m\d+)\//) || [])[1];
        const course = /\/thumbs\//.test(r.key) ? (name.match(/^(mkt|psy|dsp|hts|own|cold|lead)-/) || [, 'acq'])[1] : (name.match(/^(acq|mkt|psy)-/) || [, '?'])[1];
        return { key:r.key, name, mid, course, kind:/\/thumbs\//.test(r.key) ? 'Thumbnail' : 'Picture', size:+r.size || 0, at:r.uploaded || null }; });
  }
  // where each file is used: Acquisitions in the database, Marketing and Psychology in their content files, plus every draft
  async function mediaUsage(){
    const used = {}, add = (k, where) => { (used[k] = used[k] || []).includes(where) || used[k].push(where); };
    const RE = /course\/content\/m\d+\/videos\/(?:pictures|thumbs)\/[\w.-]+\.(?:png|jpe?g|webp|gif)/gi;
    const r = await safe(db().rpc('course_media_usage'));
    (r.data || []).forEach(x => add(x.media_key, x.place));
    for (const c of ['mkt', 'psy']) {
      try { const f = await API.readFile(c); const data = f.data, mods = Array.isArray(data.modules) ? data.modules : Object.values(data.modules || {});
        mods.forEach(m => { const s = JSON.stringify(m), n = c === 'psy' ? m.num : m.n; (s.match(RE) || []).forEach(k => add(k, NAMES[c] + ' module ' + n)); });
        if (data.ar && data.ar.modules) Object.values(data.ar.modules).forEach(m => ((JSON.stringify(m) || '').match(RE) || []).forEach(k => add(k, NAMES[c] + ' Arabic'))); } catch(e){}
    }
    return used;
  }
  async function drawMedia(box, pickMode){
    box.innerHTML = PX.loading;
    let files, used;
    try { [files, used] = await Promise.all([mediaFiles(), mediaUsage(), mediaTags()]); } catch(e) { box.innerHTML = failed(e); return; }
    ML.files = files; ML.used = used;
    paintMedia(box, pickMode);
  }
  function paintMedia(box, pickMode){
    const q = ML.q.toLowerCase(), files = ML.files.filter(f => (ML.filter === 'all' || f.course === ML.filter || (ML.filter === 'thumbs' && f.kind === 'Thumbnail') || (ML.filter === 'unused' && !(ML.used[f.key] || []).length)) && (!q || (f.key + ' ' + (ML.tags[f.key] || '')).toLowerCase().includes(q)))
      .sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
    const kb = n => n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
    box.innerHTML = '<div class="r55-mltools"><div class="p-seg" role="group" aria-label="Show">' + [['all', 'All'], ['acq', 'Acquisitions'], ['mkt', 'Marketing'], ['psy', 'Psychology'], ['thumbs', 'Thumbnails'], ['unused', 'Not used']]
        .map(([k, l]) => '<button type="button" class="wk-seg' + (ML.filter === k ? ' on' : '') + '" data-mf="' + k + '">' + esc(l) + '</button>').join('') + '</div>' +
        '<input type="search" class="r55-mlq" data-mq="1" placeholder="Search by name, module or tag" value="' + esc(ML.q) + '" aria-label="Search the media library">' +
        '<label class="p-btn is-ghost">Upload a picture<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" data-mup="1" hidden></label>' +
        '<label class="sc-f px-inline">Into module<select data-mmod="1">' + mlModules().map(id => opt(id, id, id === ML.upMod)).join('') + '</select></label></div>' +
      '<p class="p-empty">' + plural(files.length, 'file') + ' of ' + ML.files.length + '. Lesson videos are in the <a href="#videos">Video library</a>.</p>' +
      (files.length ? '<ul class="r55-ml">' + files.map(f => { const u = ML.used[f.key] || [];
        return '<li class="r55-mi"><img alt="" loading="lazy" data-r2="' + esc(f.key) + '"><div class="r55-mm"><b title="' + esc(f.key) + '">' + esc(f.name) + '</b>' +
          '<small>' + esc((NAMES[f.course] || 'Course') + ' · ' + f.kind + (f.mid ? ' · ' + f.mid : '') + ' · ' + kb(f.size) + (f.at ? ' · ' + when(f.at) : '')) + '</small>' +
          '<small>' + (u.length ? 'Used in ' + esc(u.slice(0, 3).join(', ')) + (u.length > 3 ? ' and ' + (u.length - 3) + ' more' : '') : 'Not used in any lesson') + '</small>' +
          '<input class="r55-tag" data-mtag="' + esc(f.key) + '" maxlength="120" placeholder="Add tags" aria-label="Tags" value="' + esc(ML.tags[f.key] || '') + '">' +
          '<span class="r55-ma">' + (pickMode ? '<button type="button" class="p-btn" data-mpick="' + esc(f.key) + '">Use this picture</button>' : '') +
            '<button type="button" class="p-btn is-ghost" data-mcopy="' + esc(f.key) + '">Copy name</button>' +
            (!u.length && !pickMode ? '<button type="button" class="p-btn is-ghost" data-mdel="' + esc(f.key) + '">Delete</button>' : '') + '</span></div></li>'; }).join('') + '</ul>'
        : empty('No pictures here yet. Pictures added in the course builder and saved thumbnails show up here.'));
    if (window.AmrMediaFill) window.AmrMediaFill(db(), box);
  }
  function mlModules(){ const s = new Set((ML.files || []).map(f => f.mid).filter(Boolean)); const S = API.S; if (S.mid && /^m\d+$/.test(S.mid)) s.add(S.mid); if (!s.size) s.add('m1');
    const l = [...s].sort((a, b) => +a.slice(1) - +b.slice(1)); if (!ML.upMod || !l.includes(ML.upMod)) ML.upMod = S.mid && l.includes(S.mid) ? S.mid : l[0]; return l; }
  function mediaHandlers(box, pickMode){
    box.onclick = async e => {
      const t = e.target.closest('[data-mf],[data-mpick],[data-mcopy],[data-mdel]'); if (!t) return;
      if (t.dataset.mf) { ML.filter = t.dataset.mf; return paintMedia(box, pickMode); }
      if (t.dataset.mcopy) { try { await navigator.clipboard.writeText(t.dataset.mcopy); toast('Copied.'); } catch(err) { toast(t.dataset.mcopy); } return; }
      if (t.dataset.mpick) { ML.pick && ML.pick(t.dataset.mpick); return; }
      if (t.dataset.mdel) {
        if (t.dataset.sure !== '1') { t.dataset.sure = '1'; t.textContent = 'Sure? Delete for good'; return; }
        t.disabled = true; const r = await window.AmrMedia(db()).remove(t.dataset.mdel);
        if (r.error) { t.disabled = false; return toast('Not deleted: ' + (r.error.message || 'try again.')); }
        ML.files = ML.files.filter(f => f.key !== t.dataset.mdel); toast('Deleted.'); paintMedia(box, pickMode);
      }
    };
    box.oninput = e => { if (e.target.dataset.mq) { ML.q = e.target.value; clearTimeout(ML.qt); ML.qt = setTimeout(() => { const pos = e.target.selectionStart; paintMedia(box, pickMode); const i = box.querySelector('[data-mq]'); if (i) { i.focus(); try { i.setSelectionRange(pos, pos); } catch(err){} } }, 250); } };
    box.onchange = async e => {
      const t = e.target;
      if (t.dataset.mmod) { ML.upMod = t.value; return; }
      if (t.dataset.mtag) {
        // never write over tags that could not be read
        if (!ML.tagsOk) return toast('Couldn’t save that tag.');
        const v = t.value.trim(); if (v) ML.tags[t.dataset.mtag] = v; else delete ML.tags[t.dataset.mtag];
        const w = await safe(db().from('learn_notes').upsert({ user_id:(T().user || {}).id, course:'tools', tool:'cl_media', data:{ v:ML.tags, at:Date.now() }, updated_at:new Date().toISOString() }));
        return toast(w.error ? 'Couldn’t save that tag.' : 'Saved.');
      }
      if (!t.dataset.mup) return;
      const f = t.files && t.files[0]; t.value = ''; if (!f) return;
      if (!/^image\/(png|jpeg|webp|gif)$/.test(f.type)) return toast('Use a PNG, JPG, WebP or GIF picture.');
      if (f.size > 8 * 1024 * 1024) return toast('That picture is over 8 MB. Make it smaller first.');
      const mid = ML.upMod || 'm1', course = API.S.course || 'acq', key = API.picKey(course, mid, 'library', Date.now().toString(36) + '.' + (f.type.split('/')[1] === 'jpeg' ? 'jpg' : f.type.split('/')[1]));
      const r = await window.AmrMedia(db()).put(key, f, f.type, { upsert:false });
      if (r.error) return toast('Not uploaded: ' + (r.error.message || 'try again.'));
      ML.files.unshift({ key, name:key.split('/').pop(), mid, course, kind:'Picture', size:f.size, at:new Date().toISOString() }); toast('Uploaded.'); paintMedia(box, pickMode);
    };
  }
  V.medialib = { title:'Media library', sec:'owner', async open(el, ok){
    const body = PX.page(el, 'Learning', 'Media library', 'Every picture and thumbnail used in the courses, in one place. Files that no lesson uses can be deleted.');
    if (!ok()) return;
    body.innerHTML = '<section class="p-card"><div id="r55Ml"></div></section>';
    const box = body.querySelector('#r55Ml'); mediaHandlers(box, false); drawMedia(box, false);
  }};
  // "Pick from the library" on a picture block in the lesson editor
  function openPicker(onPick){
    const d = dialog('r55Pick');
    d.innerHTML = head('Media library', 'Pick a picture for this block') + '<div class="r55-dbody" id="r55PickBox"></div>';
    const box = d.querySelector('#r55PickBox'); ML.pick = k => { d.close(); onPick(k); };
    mediaHandlers(box, true); drawMedia(box, true); if (!d.open) d.showModal();
  }
  function setPicture(scope, i, key){
    const S = API.S, A = API.A(), it = A.find(S.w, S.key);
    const getSet = () => {
      if (S.course === 'acq') return [() => it.bodyMarkdown || '', v => { it.bodyMarkdown = v; }];
      if (S.course === 'psy') return [() => API.L(it.html, S.lang), v => { it.html = Object.assign({ en:'', ar:'' }, typeof it.html === 'object' ? it.html : { en:it.html }); it.html[S.lang] = v; }];
      const p = S.lang === 'ar' ? (S.w.ar && S.w.ar.parts[+S.key - 1]) : it, m = scope.match(/^s(\d+)$/);
      return m ? [() => (p.s[+m[1]] || {}).b || '', v => { p.s[+m[1]].b = v; }] : [() => p[scope] || '', v => { p[scope] = v; }];
    };
    const [get, set] = getSet(), list = S.course === 'acq' ? API.mdBlocks(get()) : API.htmlBlocks(get()), b = list[i]; if (!b) return;
    if (S.course === 'acq') { b.raw = null; b.src = 'r2:' + key; }
    else { const d = document.createElement('div'); d.innerHTML = b.html; const fig = d.firstElementChild; let im = fig.tagName === 'IMG' ? fig : fig.querySelector('img');
      if (!im) { im = document.createElement('img'); fig.prepend(im); } im.removeAttribute('src'); im.setAttribute('data-r2', key); b.html = fig.outerHTML; }
    set(S.course === 'acq' ? API.mdJoin(list) : API.htmlJoin(list)); API.touch(); API.redrawBlocks(); toast('Picture set from the library.');
  }

  // ======================================================================
  // CB10: import from a doc
  // ======================================================================
  // .docx is a zip: read word/document.xml with the browser's own inflate (no outside library)
  async function unzipEntry(buf, want){
    const v = new DataView(buf), u8 = new Uint8Array(buf);
    let eocd = -1; for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 70000); i--) if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error('This doesn’t look like a Word file.');
    let p = v.getUint32(eocd + 16, true); const n = v.getUint16(eocd + 10, true), dec = new TextDecoder();
    for (let k = 0; k < n; k++) {
      if (v.getUint32(p, true) !== 0x02014b50) break;
      const method = v.getUint16(p + 10, true), csize = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), el = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), off = v.getUint32(p + 42, true);
      const name = dec.decode(u8.subarray(p + 46, p + 46 + nl));
      if (name === want) {
        const start = off + 30 + v.getUint16(off + 26, true) + v.getUint16(off + 28, true), data = u8.subarray(start, start + csize);
        if (method === 0) return dec.decode(data);
        if (!('DecompressionStream' in window)) throw new Error('This browser can’t open Word files. Paste the text instead.');
        const s = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
        return await new Response(s).text();
      }
      p += 46 + nl + el + cl;
    }
    throw new Error('No text found in this Word file.');
  }
  // every format becomes the same list: { k:'h', lvl, text } | { k:'p', text } | { k:'li', text }
  function fromDocx(xml){
    const doc = new DOMParser().parseFromString(xml, 'application/xml'), out = [];
    [...doc.getElementsByTagName('w:p')].forEach(p => {
      let text = ''; p.querySelectorAll('*').forEach(n => { if (n.tagName === 'w:t') text += n.textContent; else if (n.tagName === 'w:tab') text += ' '; else if (n.tagName === 'w:br') text += ' '; });
      text = text.replace(/\s+/g, ' ').trim(); if (!text) return;
      const st = (p.getElementsByTagName('w:pStyle')[0] || { getAttribute:() => '' }).getAttribute('w:val') || '';
      const hm = st.match(/heading\s*(\d)/i) || (/^title$/i.test(st) ? [0, '1'] : null);
      if (hm) out.push({ k:'h', lvl:+hm[1], text });
      else if (p.getElementsByTagName('w:numPr').length || /list/i.test(st)) out.push({ k:'li', text });
      else out.push({ k:'p', text });
    });
    return out;
  }
  function fromText(txt){
    const out = []; let para = [];
    const end = () => { if (para.length) out.push({ k:'p', text:para.join(' ').trim() }); para = []; };
    String(txt || '').replace(/\r/g, '').split('\n').forEach(line => {
      const l = line.trim(); let m;
      if (!l) return end();
      if ((m = l.match(/^(#{1,6})\s+(.+)$/))) { end(); out.push({ k:'h', lvl:m[1].length, text:m[2].replace(/\*\*/g, '').trim() }); return; }
      if ((m = l.match(/^([-*•]|\d+[.)])\s+(.+)$/))) { end(); out.push({ k:'li', text:m[2] }); return; }
      para.push(l);
    });
    end();
    return out;
  }
  function fromHtml(html){
    const d = new DOMParser().parseFromString(html, 'text/html'), out = [];
    const walk = el => [...el.children].forEach(n => {
      const t = n.tagName, text = n.textContent.replace(/\s+/g, ' ').trim();
      if (/^H[1-6]$/.test(t)) { if (text) out.push({ k:'h', lvl:+t[1], text }); }
      else if (t === 'UL' || t === 'OL') n.querySelectorAll(':scope > li').forEach(li => { const x = li.textContent.replace(/\s+/g, ' ').trim(); if (x) out.push({ k:'li', text:x }); });
      else if (t === 'P' || t === 'BLOCKQUOTE') { if (text) out.push({ k:'p', text }); }
      else if (n.children.length) walk(n); else if (text) out.push({ k:'p', text });
    });
    walk(d.body); return out;
  }
  const BOX = /^(Why it matters|Example|Tip|Pro tip|Watch out|Common mistake|Key point|Remember|In short)\s*[:.]\s+(.+)$/i;
  let emFix = 0;
  const clean = s => { const n = (String(s).match(/—/g) || []).length; emFix += n; return String(s).replace(/\s*—\s*/g, ', ').replace(/–/g, '-'); };
  // split the list into lessons at the chosen heading level
  function toLessons(list, level){
    const lessons = []; let cur = null;
    list.forEach(b => {
      if (b.k === 'h' && b.lvl <= level) { cur = { title:clean(b.text), blocks:[] }; lessons.push(cur); return; }
      if (!cur) { cur = { title:'Imported lesson', blocks:[] }; lessons.push(cur); }
      cur.blocks.push(Object.assign({}, b, { text:clean(b.text) }));
    });
    return lessons.filter(l => l.blocks.length || l.title);
  }
  function autoLevel(list){ const h1 = list.filter(b => b.k === 'h' && b.lvl === 1).length, h2 = list.filter(b => b.k === 'h' && b.lvl === 2).length; return h1 >= 2 ? 1 : h2 >= 1 ? 2 : h1 ? 1 : 3; }
  const words = l => l.blocks.reduce((n, b) => n + String(b.text).split(/\s+/).filter(Boolean).length, 0);
  function lessonMd(l){
    const out = []; let ul = [];
    const endUl = () => { if (ul.length) out.push(ul.map(x => '- ' + x).join('\n')); ul = []; };
    l.blocks.forEach(b => { if (b.k === 'li') return ul.push(b.text.replace(/\n/g, ' ')); endUl(); let m;
      if (b.k === 'h') out.push('**' + b.text.replace(/\*/g, '') + '**');
      else if ((m = b.text.match(BOX))) out.push('**' + m[1].replace(/^./, c => c.toUpperCase()) + '.** ' + m[2]);
      else out.push(b.text); });
    endUl(); return out.join('\n\n') || 'Write the lesson here.';
  }
  function lessonHtml(blocks){
    const out = []; let ul = [];
    const endUl = () => { if (ul.length) out.push('<ul>' + ul.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>'); ul = []; };
    blocks.forEach(b => { if (b.k === 'li') return ul.push(b.text); endUl(); let m;
      if (b.k === 'h') out.push('<h4>' + esc(b.text) + '</h4>');
      else if ((m = b.text.match(BOX))) { const k = /example/i.test(m[1]) ? 'case' : /watch|mistake/i.test(m[1]) ? 'box warn' : /tip/i.test(m[1]) ? 'box tip' : 'box key';
        out.push('<div class="' + k + '"><div class="label">' + esc(m[1]) + '</div>\n<p>' + esc(m[2]) + '</p></div>'); }
      else out.push('<p>' + esc(b.text) + '</p>'); });
    endUl(); return out.join('\n\n') || '<p>Write here.</p>';
  }
  const IMP = { d:null };
  function openImport(ctx){
    const d = IMP.d = dialog('r55Imp', onImportClick);
    IMP.ctx = ctx; IMP.list = null; IMP.level = null; IMP.pick = {}; IMP.src = '';
    d.onchange = onImportChange; d.oninput = e => { if (e.target.dataset.ip === 'text') { IMP.text = e.target.value; } };
    drawImport(); if (!d.open) d.showModal();
  }
  function drawImport(){
    const d = IMP.d, ctx = IMP.ctx, kind = ctx.course === 'mkt' ? 'part' : ctx.course === 'psy' ? 'section' : 'lesson';
    let lessons = [];
    if (IMP.list) { emFix = 0; lessons = toLessons(IMP.list, IMP.level); IMP.lessons = lessons; IMP.em = emFix; }
    const parts = ctx.course === 'psy' ? (ctx.work.parts || []) : [];
    d.innerHTML = head('Import from a doc', 'Each heading becomes a ' + kind + ' in this module’s draft') +
      '<div class="r55-dbody">' +
      (IMP.list ? '' : '<label class="sc-f">Paste the text (Markdown headings like # and ## work)<textarea data-ip="text" rows="10" placeholder="# First lesson title&#10;Text of the lesson…&#10;&#10;# Second lesson title&#10;…">' + esc(IMP.text || '') + '</textarea></label>' +
        '<div class="cb-row"><button type="button" class="p-btn" data-ix="read">Read the text</button><span>or</span><label class="p-btn is-ghost">Upload a .docx, .md, .txt or .html file<input type="file" accept=".docx,.md,.markdown,.txt,.html,.htm" data-ip="file" hidden></label></div>' +
        '<p class="p-empty">Word headings (Heading 1, Heading 2) split the lessons. Lists stay lists. Lines that start with “Example:”, “Tip:”, “Why it matters:” or “Watch out:” become boxes. Em dashes become commas. Pictures in the file are not brought in; add them from the media library after.</p>') +
      (IMP.list ? '<div class="cb-row"><b>' + esc(IMP.src) + '</b><label class="sc-f px-inline">New ' + kind + ' at each<select data-ip="level">' + [1, 2, 3].map(n => opt(n, 'Heading ' + n, n === IMP.level)).join('') + '</select></label>' +
          (parts.length ? '<label class="sc-f px-inline">Into part<select data-ip="part">' + parts.map(p => opt('part:' + p.id, (p.n ? p.n + '. ' : '') + API.L(p.title, 'en'), 'part:' + p.id === IMP.part)).join('') + '</select></label>' : '') +
          '<button type="button" class="p-btn is-ghost" data-ix="again">Start over</button></div>' +
        (IMP.em ? '<p class="r55-note">' + plural(IMP.em, 'em dash', 'em dashes') + ' changed to commas.</p>' : '') +
        (lessons.length ? '<ul class="r55-imp">' + lessons.map((l, i) => '<li><label><input type="checkbox" data-ipk="' + i + '"' + (IMP.pick[i] === false ? '' : ' checked') + '> <b>' + esc(l.title) + '</b></label><small>' + plural(words(l), 'word') + ' · ' + plural(l.blocks.filter(b => b.k === 'h').length, 'subheading') + ' · about ' + Math.max(1, Math.round(words(l) / 200)) + ' min</small><p>' + esc(l.blocks.filter(b => b.k !== 'h').slice(0, 2).map(b => b.text).join(' ').slice(0, 220)) + '</p></li>').join('') + '</ul>'
          : empty('No text found.')) +
        '<div class="cb-row"><button type="button" class="p-btn" data-ix="add"' + (lessons.length ? '' : ' disabled') + '>Add to the draft</button><span class="p-empty">Nothing goes live until you publish the module.</span></div>' : '') +
      '</div>';
  }
  async function onImportChange(e){
    const t = e.target;
    if (t.dataset.ip === 'level') { IMP.level = +t.value; return drawImport(); }
    if (t.dataset.ip === 'part') { IMP.part = t.value; return; }
    if (t.dataset.ipk != null) { IMP.pick[+t.dataset.ipk] = t.checked; return; }
    if (t.dataset.ip !== 'file') return;
    const f = t.files && t.files[0]; t.value = ''; if (!f) return;
    if (f.size > 20 * 1024 * 1024) return toast('That file is over 20 MB.');
    try {
      const name = f.name.toLowerCase();
      if (/\.docx$/.test(name)) IMP.list = fromDocx(await unzipEntry(await f.arrayBuffer(), 'word/document.xml'));
      else if (/\.html?$/.test(name)) IMP.list = fromHtml(await f.text());
      else IMP.list = fromText(await f.text());
      IMP.src = f.name; IMP.level = autoLevel(IMP.list); drawImport();
    } catch(err) { toast((err && err.message) || 'Couldn’t read that file.'); }
  }
  function onImportClick(e){
    const t = e.target.closest('[data-ix]'); if (!t) return;
    if (t.dataset.ix === 'read') { const v = (IMP.d.querySelector('[data-ip="text"]') || {}).value || ''; if (!v.trim()) return toast('Paste some text first.'); IMP.text = v; IMP.list = fromText(v); IMP.src = 'Pasted text'; IMP.level = autoLevel(IMP.list); return drawImport(); }
    if (t.dataset.ix === 'again') { IMP.list = null; IMP.pick = {}; return drawImport(); }
    if (t.dataset.ix === 'add') {
      const ctx = IMP.ctx, c = API.C[ctx.course], w = API.S.w, list = (IMP.lessons || []).filter((l, i) => IMP.pick[i] !== false);
      if (!list.length) return toast('Tick at least one.');
      let added = 0, first = null;
      list.forEach(l => {
        const key = c.addLesson(w, ctx.course === 'psy' ? (IMP.part || ((w.parts || [])[0] ? 'part:' + w.parts[0].id : null)) : undefined); if (!key) return;
        const it = c.find(w, key); first = first || key; added++;
        if (ctx.course === 'acq') { it.title = key + ' ' + l.title; it.shortTitle = key + ' ' + l.title.slice(0, 60); it.bodyMarkdown = lessonMd(l); }
        else if (ctx.course === 'psy') { it.title = { en:l.title, ar:'' }; it.html = { en:lessonHtml(l.blocks), ar:'' }; }
        else {
          // Marketing: subheadings start sections; an "Example" subheading fills the example box
          const secs = []; let cur = null, ex = null;
          l.blocks.forEach(b => { if (b.k === 'h') { if (/^example/i.test(b.text)) { ex = []; cur = null; return; } cur = { h:b.text, blocks:[] }; secs.push(cur); ex = null; return; }
            if (ex) return ex.push(b); if (!cur) { cur = { h:'Why it matters', blocks:[] }; secs.push(cur); } cur.blocks.push(b); });
          it.t = l.title; it.mins = Math.max(3, Math.round(words(l) / 200));
          it.s = secs.map(s => ({ h:s.h, b:lessonHtml(s.blocks), src:[] }));
          if (ex) it.ex = lessonHtml(ex);
          const a = w.ar && w.ar.parts[+key - 1]; if (a) a.s = it.s.map(() => ({ h:'', b:'' }));
        }
      });
      if (!added) return toast(ctx.course === 'psy' ? 'Add a part to this module first.' : 'Nothing was added.');
      API.touch(); IMP.d.close(); API.draw();
      toast(plural(added, ctx.course === 'mkt' ? 'part' : ctx.course === 'psy' ? 'section' : 'lesson') + ' added to the draft. Check them, then publish.');
    }
  }

  // ======================================================================
  // Into the builder
  // ======================================================================
  const prev = CB.hooks.afterDraw;
  CB.hooks.afterDraw = (ctx, body) => {
    if (prev) try { prev(ctx, body); } catch(e) { console.warn('builder hook', e); }
    try { addTools(ctx, body); } catch(e) { console.warn('r55', e); }
  };
  function addTools(ctx, body){
    if (!ctx.module || !ctx.work) return;
    if (!ctx.lesson) {
      const anchor = body.querySelector('#r31Mod') || body.querySelector('#cbVersions');
      if (anchor && !body.querySelector('#r55Tools')) {
        const s = document.createElement('section'); s.className = 'p-card'; s.id = 'r55Tools';
        s.innerHTML = '<div class="p-card-head"><h2>Tools</h2><span>Import, thumbnails and pictures</span></div><div class="cb-row">' +
          '<button type="button" class="p-btn is-ghost" data-r55="import">Import from a doc</button>' +
          '<button type="button" class="p-btn is-ghost" data-r55="thumb">Make a thumbnail</button>' +
          '<a class="p-btn is-ghost" href="#medialib">Media library</a></div>';
        (anchor.id === 'r31Mod' ? anchor : anchor.closest('.p-card')).before(s);
      }
      // CB4: a Compare button beside every version (the list loads a moment after the page)
      const vbox = body.querySelector('#cbVersions');
      if (vbox && !vbox.dataset.r55on) { vbox.dataset.r55on = '1'; const add = () => vbox.querySelectorAll('[data-roll]').forEach(b => { if (b.previousElementSibling && b.previousElementSibling.dataset.r55cmp) return;
        const c = document.createElement('button'); c.type = 'button'; c.className = 'p-btn is-ghost'; c.dataset.r55cmp = b.dataset.roll; c.textContent = 'Compare'; b.before(c); });
        new MutationObserver(add).observe(vbox, { childList:true, subtree:true }); add(); }
    } else {
      const bar = body.querySelector('.cb-edtop');
      if (bar && !bar.querySelector('[data-r55="cmplesson"]')) bar.insertAdjacentHTML('beforeend', '<span class="r55-edbtns">' + (ctx.live ? '<button type="button" class="p-btn is-ghost" data-r55="cmplesson">Compare with live</button>' : '') +
        '<button type="button" class="p-btn is-ghost" data-r55="thumb">Make a thumbnail</button></span>');
      addPickButtons(body);
      const bl = body.querySelector('#cbBlocks'); if (bl && !bl.dataset.r55on) { bl.dataset.r55on = '1'; new MutationObserver(() => addPickButtons(body)).observe(bl, { childList:true }); }
    }
    if (!body.dataset.r55on) { body.dataset.r55on = '1'; body.addEventListener('click', onBuilderClick, true); }
  }
  function addPickButtons(body){
    body.querySelectorAll('.cb-img').forEach(box => {
      if (box.querySelector('[data-r55pick]')) return;
      const inp = box.querySelector('input[data-up]'); if (!inp) return;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'p-btn is-ghost'; b.dataset.r55pick = inp.dataset.i; b.dataset.s = inp.dataset.s; b.textContent = 'Pick from the library';
      inp.closest('label').after(b);
    });
  }
  async function onBuilderClick(e){
    const t = e.target.closest('[data-r55],[data-r55cmp],[data-r55pick]'); if (!t) return;
    e.preventDefault(); e.stopPropagation();
    const ctx = API.ctx();
    if (t.dataset.r55pick != null) { const i = +t.dataset.r55pick, s = t.dataset.s; return openPicker(k => setPicture(s, i, k)); }
    if (t.dataset.r55 === 'import') return openImport(ctx);
    if (t.dataset.r55 === 'thumb') return openThumbs(ctx);
    if (t.dataset.r55 === 'cmplesson') {
      return openCompare({ course:ctx.course, title:'Compare with live · ' + (ctx.course === 'mkt' ? 'Part ' + ctx.lesson : ctx.course === 'psy' ? 'Section ' + ctx.lesson : 'Lesson ' + ctx.lesson), lessonOnly:ctx.lesson,
        left:{ label:'Live now', w:ctx.live }, right:{ label:ctx.isDraft ? 'Your draft' : 'Live now', w:ctx.work }, revert:ctx.isDraft ? () => revertLesson(ctx) : null });
    }
    if (t.dataset.r55cmp) {
      t.disabled = true; const old = t.textContent; t.textContent = 'Opening…';
      try {
        const v = await API.version(+t.dataset.r55cmp);
        const vw = ctx.course === 'acq' ? Object.assign({}, v.content) : v.content;
        const li = t.closest('li'), label = li ? li.querySelector('b').textContent : 'Earlier version';
        await openCompare({ course:ctx.course, hist:+t.dataset.r55cmp, title:'Compare versions · ' + API.C[ctx.course].title(ctx.work),
          left:{ label:'Version from ' + label, w:vw }, right:{ label:ctx.isDraft ? 'Your draft (not live)' : 'Live now', w:ctx.isDraft ? ctx.work : ctx.live } });
      } catch(err) { toast('Couldn’t open that version: ' + ((err && err.message) || 'try again.')); }
      t.disabled = false; t.textContent = old;
    }
  }
  window.R55 = { drawThumb, thumbDefaults, lessonsOf, diffParas, fromText, fromHtml, fromDocx, toLessons, lessonMd, lessonHtml, LOOK };
})();
