// Psychology and Therapy course player (/app/psychology/). gate.js runs first: it checks the sign-in and the
// "Psychology course" switch, downloads the lessons from the private bucket, sets window.COURSE and window.LH_STORE
// (progress saved to the learn_progress table, course "psy"), then loads this file.
(function () {
'use strict';
var C = window.COURSE, T = window.I18N;
var root = document.documentElement, app = document.getElementById('cpMain');

/* ---------- storage: localStorage by default, or the Learning Hub's own store ---------- */
var Store = (function () {
  /* Account sync: if the Learning Hub page defines window.LH_STORE = { load(): Promise<object>, save(key, value), saveMany(object) (optional) },
     progress is read from and written to the user's account. Otherwise everything stays in this browser (localStorage). */
  var ext = window.LH_STORE, mem = {}, PFX = 'lh-psy:', queue = {}, timer = null, quietUntil = 0;
  function local() { var o = {}; try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && k.indexOf(PFX) === 0) o[k.slice(PFX.length)] = localStorage.getItem(k); } } catch (e) {} return o; }
  function flush() {
    timer = null; var q = queue; queue = {}; var keys = Object.keys(q); if (!keys.length) return;
    try { if (ext.saveMany) ext.saveMany(q); else keys.forEach(function (k) { ext.save(k, q[k]); }); } catch (e) {}
  }
  return {
    init: function () {
      if (ext && ext.load) {
        return Promise.resolve().then(function () { return ext.load(); }).then(function (d) {
          mem = d || {};
          /* first sign-in only: if the account has no course data yet, carry over progress made in this browser */
          if (!Object.keys(mem).length) { var lo = local(); Object.keys(lo).forEach(function (k) { mem[k] = lo[k]; queue[k] = lo[k]; }); flush(); }
        }, function () { mem = local(); ext = null; });
      }
      mem = local();
      return Promise.resolve();
    },
    get: function (k) { return Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null; },
    replace: function (d) { mem = d; },
    hush: function () { quietUntil = Date.now() + 1000; },
    set: function (k, v) {
      if (Date.now() < quietUntil) return;   // redrawing after another device's progress: don't send it back
      mem[k] = v;
      if (ext && (ext.save || ext.saveMany)) { queue[k] = v; flush(); /* gate.js keeps it on the device at once and sends it to the account a moment later */ return; }
      try { localStorage.setItem(PFX + k, v); } catch (e) {}
    },
    flush: function () { if (ext && timer) { clearTimeout(timer); flush(); } },
    keys: function () { return Object.keys(mem); },
    del: function (k) { delete mem[k]; if (ext && (ext.save || ext.saveMany)) { queue[k] = ''; flush(); /* gate.js keeps it on the device at once and sends it to the account a moment later */ return; } try { localStorage.removeItem(PFX + k); } catch (e) {} }
  };
})();
window.addEventListener('pagehide', function () { Store.flush(); });
document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') Store.flush(); });

var lang = 'en';
function t(k) { return (T[lang] && T[lang][k]) || T.en[k] || k; }
function L(o) { if (o == null) return ''; if (typeof o === 'string') return o; return o[lang] != null && o[lang] !== '' ? o[lang] : o.en; }
function has(o) { return o && typeof o === 'object' && o[lang] != null && o[lang] !== ''; }
function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function fmt(s, o) { return s.replace(/\{(\w+)\}/g, function (_, k) { return o[k]; }); }

/* ---------- icons ---------- */
var I = {
  search: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>',
  moon: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>',
  pen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M4 20l1-4L16 5l3 3L8 19l-4 1z"/><path d="M14 7l3 3"/></svg>',
  hl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M9 15l-2 5h6l-1-3"/><path d="M8 14l8-10 4 3-8 10z"/><path d="M4 21h16" opacity=".5"/></svg>',
  er: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M7 20h12"/><path d="M4.5 15.5l9-9a2 2 0 0 1 2.8 0l2.2 2.2a2 2 0 0 1 0 2.8L11 19H8z"/><path d="M9 11l5 5"/></svg>',
  undo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M9 7L4 12l5 5"/><path d="M4 12h10a6 6 0 0 1 0 12h-2" transform="translate(0 -6)"/></svg>',
  redo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M15 7l5 5-5 5"/><path d="M20 12H10a6 6 0 0 0 0 12h2" transform="translate(0 -6)"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 5v14M5 12h14"/></svg>',
  prev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M15 6l-6 6 6 6"/></svg>',
  next: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 6l6 6-6 6"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="18" height="18"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  dl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>',
  blank: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="5" y="3" width="14" height="18"/></svg>',
  lines: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="5" y="3" width="14" height="18"/><path d="M8 8h8M8 12h8M8 16h8"/></svg>',
  gridi: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="5" y="3" width="14" height="18"/><path d="M5 9h14M5 15h14M10 3v18M15 3v18"/></svg>',
  marker: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M3 21h6"/><path d="M14.5 4.5l5 5L10 19H5v-5z"/><path d="M12 7l5 5"/></svg>',
  menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="16" height="16"><path d="M4 7h16M4 12h16M4 17h16"/></svg>'
};

/* ---------- thumbnails ---------- */
function shapeSVG(th) {
  var s = th.shape || { x: 60, y: 6, d: 30, rot: 0 };
  var x = lang === 'ar' ? (100 - s.x - s.d) : s.x;
  return '<svg class="shape" viewBox="0 0 100 100" style="left:' + x + 'cqw;top:' + s.y + 'cqw;width:' + s.d + 'cqw;height:' + s.d + 'cqw;transform:rotate(' + (s.rot || 0) + 'deg)">' +
    '<circle cx="50" cy="50" r="49" fill="#16233A" fill-opacity=".9" stroke="#F4A340" stroke-width="1.6" stroke-dasharray="5 4" vector-effect="non-scaling-stroke"/></svg>';
}
function thumb(th) {
  if (!th) return '';
  var ar = lang === 'ar', d = th[lang] || th.en;
  var tl = d.title.length > (ar ? 16 : 14) ? ' long' : '';
  var nl = String(th.num).length > 3 ? ' long' : '';
  return '<div class="th' + (ar ? ' ar' : '') + '" role="img" aria-label="' + esc(d.title) + '"><div class="grid"></div>' + shapeSVG(th) + '<div class="bar"></div>' +
    '<div class="tag"><b>' + esc(d.tag) + '</b><span>' + esc(th.code || '') + '</span></div>' +
    '<div class="title' + tl + '">' + esc(d.title) + '</div>' +
    '<div class="sub">' + esc(d.sub) + '</div>' + (d.foot ? '<div class="foot">' + esc(d.foot) + '</div>' : '') +
    '<div class="num' + nl + '">' + esc(th.num) + '</div><div class="lab">' + esc(d.label) + '</div></div>';
}

window.LH_renderThumb = function (th, lg) { var o = lang; lang = lg; var h = thumb(th); lang = o; return h; };

/* ---------- progress ---------- */
function isDone(m, it) { return Store.get('done:' + m.id + ':' + it.id) === '1'; }
function setDone(m, it, v) { Store.set('done:' + m.id + ':' + it.id, v ? '1' : '0'); }
function cnt(m, items) { var d = 0; items.forEach(function (it) { if (isDone(m, it)) d++; }); return { d: d, n: items.length, p: items.length ? Math.round(100 * d / items.length) : 0 }; }
function modProg(m) { return cnt(m, m.items); }
function partItems(m, p) { return m.items.filter(function (x) { return x.part === p.id; }); }
function allProg() { var d = 0, n = 0; C.modules.forEach(function (m) { var p = modProg(m); d += p.d; n += p.n; }); return { d: d, n: n, p: n ? Math.round(100 * d / n) : 0 }; }
function progHTML(p, showOf) { return '<div class="prog"><div class="bar"><i style="width:' + p.p + '%"></i></div><span class="pct">' + p.p + '%</span>' + (showOf ? '<span class="of">' + fmt(t('of'), { d: p.d, n: p.n }) + '</span>' : '') + '</div>'; }
function findMod(id) { for (var i = 0; i < C.modules.length; i++) if (C.modules[i].id === id) return C.modules[i]; return null; }
function findPart(m, id) { for (var i = 0; i < m.parts.length; i++) if (m.parts[i].id === id) return m.parts[i]; return null; }
function partName(p) { return p.n === 'X' ? t('practice') : p.n === 'E' ? t('checkpoint') : fmt(t('partN'), { n: p.n }); }
function itemLabel(m, it) {
  var p = findPart(m, it.part);
  if (it.type === 'section') return partName(p) + ' · ' + fmt(t('sectionN'), { n: it.label });
  return partName(p);
}
function firstOpen(m, items) { for (var i = 0; i < items.length; i++) if (!isDone(m, items[i])) return items[i]; return items[0]; }

/* ---------- Marketing-style layout: top bar, course-content sidebar, lesson pane ---------- */
var OWNER = !!window.PSY_OWNER, asLearner = false;
var STAGES = [[0, 1, 2, 3], [4, 5, 6, 7, 8, 9], [10, 11, 12], [13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23], [24, 25, 26, 27, 28, 29]];
function stageOf(m) { for (var i = 0; i < STAGES.length; i++) if (STAGES[i].indexOf(m.num) >= 0) return i; return STAGES.length - 1; }
function examItem(m) { for (var i = 0; i < m.items.length; i++) if (m.items[i].type === 'exam') return m.items[i]; return null; }
function examBest(m) { return Math.max(+Store.get('best:' + m.id) || 0, +Store.get('exam:' + m.id) || 0); }
function passedMod(m) { var e = examItem(m); return !!e && (isDone(m, e) || examBest(m) >= e.exam.pass); }   /* the exam's done mark is only ever set by passing */
// Paid students (gate.js, l7_my_drip): module number i opens i times N days after the purchase
function dripDay(m) {
  var d = window.LH_DRIP, i = C.modules.indexOf(m); if (!d || !d.every || !d.start) return '';
  var day = new Date(Date.parse(d.start) + i * d.every * 864e5).toISOString().slice(0, 10);
  return day > new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date()) ? day : '';
}
function isOpen(m) { if (OWNER && !asLearner) return true; if (dripDay(m)) return false; var i = C.modules.indexOf(m); return i <= 0 || passedMod(C.modules[i - 1]); }
window.LH_REDRAW = function () { render(); };
function itemDone(m, it) { return (it.type === 'exam' || it.type === 'quiz') ? (isDone(m, it) || (+Store.get(scoreKey(m, it)) || 0) >= it.exam.pass) : isDone(m, it); }
function doneN(m) { var d = 0; m.items.forEach(function (it) { if (itemDone(m, it)) d++; }); return d; }
function pad2(n) { return (n < 10 ? '0' : '') + n; }

/* one 1280x720 template for the course, every module and every part (the Marketing course's template) */
var mctx = document.createElement('canvas').getContext('2d');
function mwrap(text, size, max) {
  mctx.font = '700 ' + size + 'px ' + (lang === 'ar' ? '"IBM Plex Sans Arabic"' : '"Newsreader"');
  var words = text.split(' '), lines = [], line = '';
  words.forEach(function (w) { var s = line ? line + ' ' + w : w; if (mctx.measureText(s).width > max && line) { lines.push(line); line = w; } else line = s; });
  if (line) lines.push(line);
  return lines;
}
// Thumbnails in the Psychology course look (Nov 2026): navy and amber, a book serif, and the course emblem
// (a therapist and client in session) instead of a grid. Only the drawing changes; titles and numbers are the same.
var PSY_EMBLEM = '<g fill="none" stroke="#F4A340" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10 146H230" stroke="#2A3D5C"/><path d="M38 68V146M38 112H80M78 112V146"/><circle cx="58" cy="56" r="11"/><path d="M56 68L60 108H88L90 146M58 80L76 92"/><rect x="72" y="86" width="14" height="10" fill="#F4A340"/><path d="M204 70V146M160 114H204M162 114V146"/><circle cx="182" cy="58" r="11"/><path d="M184 70L180 110H154L152 146M182 84L166 98"/><path d="M106 22h40a8 8 0 0 1 8 8v8a8 8 0 0 1-8 8h-22l-8 8v-8h-10a8 8 0 0 1-8-8v-8a8 8 0 0 1 8-8z" fill="#0F1A2B"/></g>';
function mthumb(o) {
  var rtl = lang === 'ar', max = o.num ? 760 : 820, size = 84, lines = mwrap(o.title, size, max);
  while ((lines.length > 3 || lines.some(function (l) { return mctx.measureText(l).width > max; })) && size > 50) { size -= 4; lines = mwrap(o.title, size, max); }
  var lh = Math.round(size * (rtl ? 1.3 : 1.08)), top = 380 - (lines.length * lh) / 2 + size * .8;
  var X = rtl ? 1184 : 96, dir = rtl ? ' direction="rtl"' : ' direction="ltr"', disp = rtl ? 'IBM Plex Sans Arabic, sans-serif' : 'Newsreader, Georgia, serif', body = rtl ? 'IBM Plex Sans Arabic, sans-serif' : 'Inter, sans-serif';
  var ex = rtl ? 40 : 880;
  return '<svg viewBox="0 0 1280 720" role="img" aria-label="' + esc(o.kick + ': ' + o.title) + '" xmlns="http://www.w3.org/2000/svg">' +
    '<rect width="1280" height="720" fill="#0F1A2B"/><rect x="' + (rtl ? 1256 : 0) + '" y="0" width="24" height="720" fill="#F4A340"/>' +
    '<circle cx="' + (ex + 180) + '" cy="200" r="190" fill="#17253D"/>' +
    '<g transform="translate(' + ex + ' 60) scale(1.5)">' + PSY_EMBLEM + '</g>' +
    '<text x="' + X + '" y="150"' + dir + ' fill="#F4A340" stroke="none" font-family="' + body + '" font-weight="700" font-size="26"' + (rtl ? '' : ' letter-spacing="4"') + '>' + esc(rtl ? o.kick : o.kick.toUpperCase()) + '</text>' +
    (o.num ? '<text x="' + (rtl ? 96 : 1184) + '" y="660" direction="ltr" text-anchor="' + (rtl ? 'start' : 'end') + '" fill="#F4A340" stroke="none" font-family="Newsreader, Georgia, serif" font-weight="700" font-size="200">' + esc(o.num) + '</text>' : '') +
    '<g fill="#F2F4F7" stroke="none" font-family="' + disp + '" font-weight="700" font-size="' + size + '">' + lines.map(function (l, i) { return '<text x="' + X + '" y="' + Math.round(top + i * lh) + '"' + dir + '>' + esc(l) + '</text>'; }).join('') + '</g>' +
    (o.foot ? '<text x="' + X + '" y="650"' + dir + ' fill="#B7C1D1" stroke="none" font-family="' + body + '" font-weight="500" font-size="28">' + esc(o.foot) + '</text>' : '') + '</svg>';
}
function numParts(m) { return m.parts.filter(function (x) { return /^\d+$/.test(String(x.n)); }).length; }
function numSecs(m) { return m.items.filter(function (x) { return x.type === 'section'; }).length; }
function modThumb(m) { return mthumb({ kick: fmt(t('moduleN'), { n: m.num }), num: pad2(m.num), title: L(m.title), foot: numParts(m) + ' ' + t('partsL') + ' · ' + numSecs(m) + ' ' + t('sectionsL') }); }
function partThumb(m, p) {
  var its = partItems(m, p);
  return mthumb({ kick: fmt(t('moduleN'), { n: m.num }) + ' · ' + partName(p), num: /^\d+$/.test(String(p.n)) ? m.num + '.' + p.n : '', title: L(p.title), foot: fmt(t('of'), { d: its.filter(function (x) { return itemDone(m, x); }).length, n: its.length }) });
}

/* ---------- study tools (course/study.js): flashcards and the glossary come from the course's terms ---------- */
if (window.LH_STUDY) LH_STUDY.terms('psy', function (lg) { return (C.glossary || []).map(function (x) { return { term: lg === 'ar' && x.ar ? x.ar : x.en, def: (x.d && (x.d[lg] || x.d.en)) || '', where: '' }; }); });

/* ---------- router ---------- */
function go(h) { if (location.hash === h) render(); else location.hash = h; }
window.addEventListener('hashchange', function () { Pad.close(); Find.close(); Ink.detach(); menu(false); render(); window.scrollTo(0, 0); });

function render() {
  Ink.detach();
  var parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  var m = parts[0] ? findMod(parts[0]) : null, it = null;
  if (m && parts[1]) m.items.forEach(function (x) { if (x.id === parts[1]) it = x; });
  side(m, it); topProg();
  if (parts[0] === 'review' || parts[0] === 'mistakes') return Rev.render(parts[0], parts[1] || '', parts[2] || '');
  if (parts[0] === 'glossary') return Find.glossary();
  if ((parts[0] === 'cards' || parts[0] === 'notes') && window.LH_STUDY) { document.title = LH_STUDY.label(parts[0] === 'cards' ? 'cards' : 'notesH', lang) + ' · ' + L(C.title); return LH_STUDY.page(document.getElementById('cpMain'), parts[0], 'psy', lang); }
  if (parts[0] === 'tools' && window.LH_TOOLS) { document.title = LH_TOOLS.label(lang) + ' · ' + L(C.title); return LH_TOOLS.render(document.getElementById('cpMain'), { course: 'psy', lang: lang, path: parts.slice(1) }); }
  if (!m) return renderHome();
  if (!isOpen(m)) return renderLocked(m);
  Store.set('last', location.hash);
  if (!it) return renderModule(m);
  return renderItem(m, it);
}
// Progress from another device (gate.js): keep it, and redraw the home, module or lesson page if nothing here would be lost.
window.LH_SYNC = function (d) {
  Store.replace(d);
  var p = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  var m = p[0] ? findMod(p[0]) : null, it = null;
  if (p[0] && !m) return;
  if (m && p[1]) m.items.forEach(function (x) { if (x.id === p[1]) it = x; });
  if (it && it.type !== 'section') return;
  var a = document.activeElement;
  if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;
  if (document.querySelector('#cpMain input:checked, #cpMain .done') && it) return;
  if ([].some.call(document.querySelectorAll('video,audio'), function (v) { return !v.paused; })) return;
  var y = window.scrollY; Store.hush(); render(); window.scrollTo(0, y);
};
function topProg() { var p = allProgL(); var b = document.getElementById('cpProg'); if (b) { b.querySelector('i').style.width = p + '%'; b.querySelector('b').textContent = p + '%'; } }
function allProgL() { var d = 0, n = 0; C.modules.forEach(function (m) { d += doneN(m); n += m.items.length; }); return n ? Math.round(100 * d / n) : 0; }
function crumbs(list) { return '<nav class="cp-crumb"><a href="#/">' + esc(t('brand')) + '</a>' + list.map(function (x) { return '<span>/</span>' + (x[1] ? '<a href="' + x[1] + '">' + esc(x[0]) + '</a>' : '<span>' + esc(x[0]) + '</span>'); }).join('') + '</nav>'; }
function nextModule() { for (var i = 0; i < C.modules.length; i++) { var m = C.modules[i]; if (isOpen(m) && doneN(m) < m.items.length) return m; } return C.modules[0]; }

var ICON = { done: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="currentColor" stroke="none"/><path d="M7.5 12.5l3 3 6-6.5" stroke="#fff"/></svg>',
  todo: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/></svg>', lock: '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
  chev: '<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>',
  tool: '<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h8M8 16h5"/></svg>' };
function side(cm, cit) {
  var h = '<h2>' + esc(t('content')) + '</h2>' + (OWNER ? '<label class="cp-sideview"><input type="checkbox" data-learner' + (asLearner ? ' checked' : '') + '> ' + esc(t('asLearnerSide')) + '</label>' : '');
  if (window.LH_TOOLS) {   /* the course tools (../course/tools.js), open to anyone who can open the course */
    h += '<div class="cp-stage">' + esc(LH_TOOLS.label(lang)) + '</div>';
    LH_TOOLS.list('psy', lang).forEach(function (x) { h += '<a class="cp-item" href="' + x.href + '"' + (location.hash.indexOf(x.href) === 0 ? ' aria-current="page"' : '') + '><span class="st">' + ICON.tool + '</span><span>' + esc(x.title) + '</span></a>'; });
  }
  STAGES.forEach(function (list, si) {
    h += '<div class="cp-stage">' + esc(t('stage' + si)) + '</div>';
    list.forEach(function (n) {
      var m = null; C.modules.forEach(function (z) { if (z.num === n) m = z; }); if (!m) return;
      var open = isOpen(m), on = m === cm;
      h += '<div class="cp-mod' + (on ? ' on open' : '') + '"><button type="button" aria-expanded="' + on + '"><span class="n">' + m.num + '</span><span><b>' + esc(L(m.title)) + '</b><small>' + esc(open ? fmt(t('ofDone'), { d: doneN(m), n: m.items.length }) : t('locked')) + '</small></span>' + ICON.chev + '</button><div class="cp-items">';
      if (on || !open) {
        var row = function (href, label, em, done, cur) { return '<a class="cp-item' + (open ? '' : ' locked') + '" href="' + href + '"' + (cur ? ' aria-current="page"' : '') + '><span class="st ' + (open ? (done ? 'done' : '') : 'lock') + '">' + (open ? (done ? ICON.done : ICON.todo) : ICON.lock) + '</span><span>' + (em ? '<em>' + esc(em) + '</em>' : '') + esc(label) + '</span></a>'; };
        h += row('#/' + m.id, t('overview'), '', false, on && !cit);
        if (open) m.parts.forEach(function (p) {
          h += '<div class="cp-psub">' + esc(partName(p)) + ' · ' + esc(L(p.title)) + '</div>';
          partItems(m, p).forEach(function (it) { h += row('#/' + m.id + '/' + it.id, L(it.title), it.type === 'section' ? it.label : '', itemDone(m, it), it === cit); });
        });
      } else h += '<a class="cp-item" href="#/' + m.id + '"><span class="st">' + ICON.todo + '</span><span>' + esc(t('overview')) + '</span></a>';
      h += '</div></div>';
    });
  });
  var s = document.getElementById('cpSide'); s.innerHTML = h;
  var cur = s.querySelector('.cp-mod.on'); if (cur && window.innerWidth > 1024) { var r = cur.getBoundingClientRect(); if (r.top > s.clientHeight || r.top < 0) s.scrollTop = cur.offsetTop - 60; }
}
function menu(on) { var s = document.getElementById('cpSide'); if (!s) return; s.classList.toggle('open', on); document.getElementById('cpScrim').hidden = !on; document.getElementById('cpMenu').setAttribute('aria-expanded', on); }

function renderHome() {
  var nx = nextModule(), started = doneN(nx) > 0;
  var h = '<div class="cp-wrap"><section class="cp-hero"><span class="cp-thumb">' + mthumb({ kick: t('courseKick'), title: L(C.title), foot: fmt(t('homeFoot'), { n: C.modules.length }) }) + '</span>' +
    '<h1 class="cp-h1">' + esc(L(C.title)) + '</h1><p class="cp-sub">' + esc(L(C.desc)) + '</p>' +
    '<div class="row"><a class="btn" href="#/' + nx.id + '">' + esc(fmt(t(started ? 'contN' : 'startN'), { n: nx.num })) + '</a><span class="cp-meta"><span><b>' + C.modules.length + '</b> ' + esc(t('modulesL')) + '</span><span>' + esc(t('passMark')) + '</span></span></div>' +
    '<div class="row">' + Rev.buttons('') + (window.LH_STUDY ? LH_STUDY.links('psy', lang) : '') + '<a class="btn ghost" href="#/glossary">' + esc(t('glossary')) + '</a>' + (window.LH_TOOLS ? '<a class="btn ghost" href="#/tools">' + esc(LH_TOOLS.label(lang)) + '</a>' : '') + '</div></section>';
  STAGES.forEach(function (list, si) {
    h += '<h2 class="cp-stagehead">' + esc(t('stage' + si)) + '</h2><div class="cp-grid">';
    list.forEach(function (n) {
      var m = null; C.modules.forEach(function (z) { if (z.num === n) m = z; }); if (!m) return;
      var open = isOpen(m), d = doneN(m), tot = m.items.length;
      h += '<a class="cp-mcard' + (open ? '' : ' locked') + '" href="#/' + m.id + '"><span class="cp-thumb">' + modThumb(m) + '</span><h3>' + esc(L(m.title)) + '</h3>' +
        '<p class="cp-meta"><span><b>' + numParts(m) + '</b> ' + esc(t('partsL')) + '</span><span><b>' + numSecs(m) + '</b> ' + esc(t('sectionsL')) + '</span><span>' + esc(open ? fmt(t('ofDone'), { d: d, n: tot }) : t('locked')) + '</span></p><span class="pbar"><i style="width:' + Math.round(d / tot * 100) + '%"></i></span></a>';
    });
    h += '</div>';
  });
  h += '<p class="license">' + esc(t('license')) + '</p></div>';
  app.innerHTML = h; bindGo();
}

function renderLocked(m) {
  var day = dripDay(m);
  if (day) { app.innerHTML = '<div class="cp-wrap">' + crumbs([[fmt(t('moduleN'), { n: m.num })]]) + '<span class="cp-thumb">' + modThumb(m) + '</span><div class="cp-card"><h1 class="cp-h1">' + esc(fmt(t('lockedH'), { n: m.num })) + '</h1><p class="cp-sub">' + (lang === 'ar' ? 'تفتح هذه الوحدة يوم ' : 'This module opens on ') + '<bdi>' + esc(day) + '</bdi></p><p><a class="btn" href="#/">←</a></p></div></div>'; return; }
  var i = C.modules.indexOf(m), prev = C.modules[i - 1], ex = examItem(prev);
  app.innerHTML = '<div class="cp-wrap">' + crumbs([[fmt(t('moduleN'), { n: m.num })]]) + '<span class="cp-thumb">' + modThumb(m) + '</span><div class="cp-card"><h1 class="cp-h1">' + esc(fmt(t('lockedH'), { n: m.num })) + '</h1>' +
    '<p class="cp-sub">' + esc(fmt(t('lockedP'), { p: prev.num, s: ex ? ex.exam.pass : 16 })) + '</p><p><a class="btn" href="#/' + prev.id + (ex ? '/' + ex.id : '') + '">' + esc(fmt(t('lockedBtn'), { p: prev.num })) + '</a></p></div></div>';
}

function renderModule(m) {
  var d = doneN(m), tot = m.items.length, first = null;
  m.items.forEach(function (x) { if (!first && !itemDone(m, x)) first = x; }); first = first || m.items[0];
  var h = '<div class="cp-wrap">' + crumbs([[fmt(t('moduleN'), { n: m.num })]]) +
    '<span class="cp-thumb">' + modThumb(m) + '</span>' +
    '<span class="cp-kick">' + esc(fmt(t('moduleN'), { n: m.num }) + ' · ' + t('stage' + stageOf(m))) + '</span><h1 class="cp-h1">' + esc(L(m.title)) + '</h1><p class="cp-sub">' + esc(L(m.desc)) + '</p>' +
    (m.checked ? '<p class="cp-meta">' + esc(fmt(t('checked'), { d: monthName(m.checked) })) + '</p>' : '') +
    '<div class="cp-card cp-hero"><div class="row"><span class="pbar" style="flex:1;min-width:160px"><i style="width:' + Math.round(d / tot * 100) + '%"></i></span><span class="cp-meta">' + esc(fmt(t('ofDone'), { d: d, n: tot })) + '</span></div>' +
    '<div class="row"><a class="btn" href="#/' + m.id + '/' + first.id + '">' + esc(d ? t('cont') : t('begin')) + '</a>' + Rev.buttons(m.id) + '</div></div>' +
    '<div class="cp-card"><div class="content">' + (has(m.overview) || lang === 'en' ? L(m.overview) : '<div class="note-ar">' + esc(t('arPending')) + '</div><div class="fallback-en" lang="en">' + L(m.overview) + '</div>') + '</div></div>' +
    '<h2 class="cp-stagehead">' + esc(t('partsTitle')) + '</h2><div class="cp-grid">';
  m.parts.forEach(function (p) {
    var its = partItems(m, p), pd = its.filter(function (x) { return itemDone(m, x); }).length, nxt = null;
    its.forEach(function (x) { if (!nxt && !itemDone(m, x)) nxt = x; }); nxt = nxt || its[0];
    h += '<a class="cp-mcard" href="#/' + m.id + '/' + nxt.id + '"><span class="cp-thumb">' + partThumb(m, p) + '</span><h3>' + esc(partName(p) + ' · ' + L(p.title)) + '</h3><p class="cp-meta"><span>' + esc(L(p.desc)) + '</span></p><span class="pbar"><i style="width:' + Math.round(pd / its.length * 100) + '%"></i></span></a>';
  });
  h += '</div></div>';
  app.innerHTML = h; bindGo();
}

function seqAll() { var out = []; C.modules.forEach(function (m) { out.push([m, null]); m.items.forEach(function (it) { out.push([m, it]); }); }); return out; }
// Key terms of a section as flip cards (from the course glossary) when it has none, and the module's closing scenario (extras.json)
function moreBlocks(m, it) {
  if (it.type !== 'section') return '';
  var lg = lang === 'ar' && has(it.html) ? 'ar' : 'en', src = String(L(it.html) || ''), out = '';
  if (src.indexOf(':::flip') < 0) {
    var seen = {}, cards = [];
    var pick = function (html) {
      var text = html.replace(/<[^>]+>/g, ' ').toLowerCase();
      (C.glossary || []).forEach(function (x) {
        var term = String((lg === 'ar' ? x.ar : x.en) || ''), def = String((x.d && x.d[lg]) || ''), key = term.toLowerCase();
        if (cards.length >= 6 || key.length < 4 || !def || seen[key]) return;
        var at = text.indexOf(key);
        if (at < 0 || (lg === 'en' && (/[a-z]/.test(text.charAt(at - 1)) || /[a-rt-z]/.test(text.charAt(at + key.length))))) return;
        seen[key] = 1; cards.push(term.replace(/\|/g, '/') + ' | ' + def.replace(/\s+/g, ' ').replace(/\|/g, '/'));
      });
    };
    pick(src);
    var own = cards.length > 1;
    // too few terms of its own: add the module's key terms, under a heading that says so
    if (!own) pick(m.items.filter(function (x) { return x.type === 'section'; }).map(function (x) { return String(L(x.html) || ''); }).join(' '));
    if (cards.length > 1) out += '\n:::flip ' + (lg === 'ar' ? (own ? 'المصطلحات الأساسية' : 'مصطلحات الوحدة الأساسية') : (own ? 'Key terms' : 'Key terms from this module')) + '\n' + cards.join('\n') + '\n:::\n';
  }
  var sections = m.items.filter(function (x) { return x.type === 'section'; }), x = (C.extras || {})[m.id];
  if (x && sections[sections.length - 1] === it) out += '\n' + ((lg === 'ar' ? x.scenario_ar : x.scenario) || '') + '\n';
  return out;
}
function renderItem(m, it) {
  var p = findPart(m, it.part), pits = partItems(m, p), isFirst = pits[0] === it, isQ = it.type === 'exam' || it.type === 'quiz', done = itemDone(m, it);
  var S = seqAll(), k = 0; S.forEach(function (x, i) { if (x[1] === it) k = i; });
  var prev = S[k - 1], next = S[k + 1];
  var href = function (x) { return x ? '#/' + x[0].id + (x[1] ? '/' + x[1].id : '') : '#/'; };
  var nextLocked = next && next[0] !== m && !isOpen(next[0]);
  var nextLabel = !next || nextLocked ? t('backToModule') : next[0] !== m ? t('nextModule') : next[1] && next[1].part !== it.part ? fmt(t('nextPart'), { p: partName(findPart(m, next[1].part)) }) : t('next');
  var body = isQ ? examHTML(m, it) + (it.selfcheck ? L(it.selfcheck) : '') : (window.CourseIX ? window.CourseIX.expand(L(it.html) + moreBlocks(m, it)) : L(it.html));   // interactive blocks (/course-ix.js)
  var h = '<div class="cp-wrap cp-lesson">' + crumbs([[fmt(t('moduleN'), { n: m.num }), '#/' + m.id], [partName(p)]]) +
    (isFirst ? '<span class="cp-thumb">' + partThumb(m, p) + '</span>' : '') +
    '<span class="cp-kick">' + esc(itemLabel(m, it)) + '</span><h1 class="cp-h1">' + esc(L(it.title)) + '</h1>' +
    (has(it.html) || isQ || lang === 'en' ? '' : '<div class="note-ar">' + esc(t('arPending')) + '</div>') +
    (it.type === 'section' ? '<div class="lvideo" id="lvideo"></div>' : '') +
    '<div class="content' + (lang === 'ar' && !isQ && !has(it.html) ? ' fallback-en" lang="en' : '') + '" id="content">' + body + '</div>' +
    '<div class="cp-foot"><a class="btn ghost" href="' + href(prev) + '">' + esc(t('prev')) + '</a>' +
    (isQ ? '' : '<button class="btn ' + (done ? 'ok' : 'ghost') + '" id="doneBtn" type="button">' + esc(done ? t('completed') : t('markComplete')) + '</button>') +
    '<a class="btn" id="nextBtn" href="' + (nextLocked ? '#/' + m.id : href(next)) + '">' + esc(nextLabel) + '</a></div></div>';
  var tools = it.type === 'section' || it.type === 'playbook';
  if (tools) h += '<div class="fabs"><button class="fab ink' + (Ink.has(m, it) ? ' has' : '') + '" id="inkBtn" type="button" aria-label="' + esc(t('pen')) + '">' + I.marker + '<span class="lbl">' + esc(t('pen')) + '</span><span class="dot"></span></button>' +
    '<button class="fab' + (Pad.hasInk(m, it) ? ' has' : '') + '" id="fab" type="button" aria-label="' + esc(t('scratch')) + '">' + (PEN ? PEN.icons.pad : I.pen) + '<span class="lbl">' + esc(t('scratch')) + '</span><span class="dot"></span></button></div>';
  app.innerHTML = h;
  bindGo(); enhance(m, it);
  if (window.CourseIX && !isQ) window.CourseIX.mount(document.getElementById('content'));
  if (window.LH_STUDY && !isQ) LH_STUDY.attach(document.getElementById('content'), m.id + '/' + it.id, 'psy', lang, L(m.title || '') + ' · ' + L(it.title));
  // Round 32 (I17): "Key idea" and example boxes fold away; open on the first visit, then each box keeps the learner's choice (synced)
  if (!isQ && window.LessonFold) { var fk = 'fold:' + m.id + ':' + it.id;
    window.LessonFold.apply(document.getElementById('content'), { lang: lang, get: function () { return Store.get(fk); },
      set: function (v) { if (v) Store.set(fk, JSON.stringify(v)); else Store.del(fk); } }); }
  // Update the button, sidebar and progress in place (a full re-render would stop a playing lesson video).
  var db = document.getElementById('doneBtn'); if (db) db.onclick = function () {
    var v = !isDone(m, it); setDone(m, it, v);
    db.className = 'btn ' + (v ? 'ok' : 'ghost'); db.textContent = t(v ? 'completed' : 'markComplete');
    side(m, it); topProg();
  };
  document.getElementById('nextBtn').addEventListener('click', function () { if (!isQ && !isDone(m, it)) setDone(m, it, true); }, true);
  if (isQ) bindExam(m, it);
  // Lesson video (only when one has been uploaded for this section; see video.js)
  var V = window.LH_DB;
  if (it.type === 'section' && window.PsyVideo && V && V.db) window.PsyVideo.mount(document.getElementById('lvideo'), { db: V.db, uid: V.uid, course: (window.PSY_COURSE && window.PSY_COURSE.access) || 'psy', moduleId: m.id, itemId: it.id, isAdmin: OWNER && !asLearner, lang: lang });
  // Owner only (Nov 2026): send this section, or the whole module, to Voice Studio for Arabic (فصحى) narration (narrate.js)
  if (it.type === 'section' && OWNER && !asLearner && window.PsyNarrate && V && V.db) {
    var nb = document.createElement('div'), lv = document.getElementById('lvideo');
    if (lv) { lv.after(nb); window.PsyNarrate.mount(nb, { db: V.db, module: m, item: it }); }
  }
  // Round 70: narration and video for the whole part, from its approved script (/course-narrate.js). Shown on the first section of each part.
  if (it.type === 'section' && it.part && window.CourseNarrate && V && V.db && (m.items || []).filter(function (x) { return x.type === 'section' && x.part === it.part; })[0] === it) {
    var cn = document.createElement('div'), lv2 = document.getElementById('lvideo'); cn.style.margin = '14px 0';
    if (lv2) { lv2.after(cn); window.CourseNarrate.mount(cn, { db: V.db, course: 'psy', moduleId: m.id, partId: String(it.part), owner: OWNER && !asLearner, title: m.id + ' ' + it.part }); }
  }
  // Dec 2026: the section's Arabic narration in Amr's voice, for everyone reading in Arabic, once the MP3 is in R2 (/course-narrate-ar.js)
  if (it.type === 'section' && lang === 'ar' && has(it.html) && window.ArNarrate && V && V.db) {
    var ab = document.createElement('div'), lv3 = document.getElementById('lvideo');
    if (lv3) { lv3.after(ab); window.ArNarrate.listen(ab, { db: V.db, course: 'psy', module: m.id, lesson: it.id, lang: 'ar' }); }
  }
  // Round 29: questions under each section (E1), and the section saved as this person's place in the course (I16)
  if (!isQ && window.LessonQA && V && V.db) {
    var qa = document.createElement('div'); (app.querySelector('.cp-lesson') || app).appendChild(qa);
    window.LessonQA.mount(qa, { db: V.db, course: (window.PSY_COURSE && window.PSY_COURSE.access) || 'psy', module: m.id, item: it.id, title: (it.label ? it.label + ' · ' : '') + L(it.title), sub: fmt(t('moduleN'), { n: m.num }),
      link: '/app/psychology/#/' + m.id + '/' + it.id, owner: OWNER && !asLearner, lang: lang });
  }
  Find.highlight();
  if (window.AmrMediaFill && V && V.db) window.AmrMediaFill(V.db, app);   // pictures added in the course builder (R2)
  if (tools) {
    document.getElementById('fab').onclick = function () { Ink.stop(); Pad.open(m, it); };
    Ink.attach(m, it, document.getElementById('content'));
    document.getElementById('inkBtn').onclick = function () { Ink.toggle(); };
  }
}

function bindGo() {
  app.querySelectorAll('[data-go]').forEach(function (el) {
    el.addEventListener('click', function (e) { e.preventDefault(); go(el.getAttribute('data-go')); });
  });
}

function enhance(m, it) {
  app.querySelectorAll('.content [data-k]').forEach(function (el) {
    var k = 'f:' + m.id + ':' + el.getAttribute('data-k'), v = Store.get(k);
    if (el.type === 'checkbox') { if (v === '1') el.checked = true; el.addEventListener('change', function () { Store.set(k, el.checked ? '1' : '0'); }); }
    else { if (v !== null) el.value = v; el.addEventListener('input', function () { Store.set(k, el.value); }); }
  });
}

/* ---------- pen on the page ---------- */
/* Pen and scratch pad live in /app/course/ink.js, shared with the Acquisitions course (12 colors + pick any color). */
var PEN = window.CourseInk ? window.CourseInk({ store: Store, t: t, rtl: function () { return lang === 'ar'; } }) : null;
var NOOP = function () {}, NOPE = function () { return false; };
var Ink = PEN ? PEN.Ink : { attach: NOOP, detach: NOOP, toggle: NOOP, stop: NOOP, has: NOPE, redraw: NOOP };

/* ---------- exam ---------- */
var LET = { en: ['a', 'b', 'c', 'd'], ar: ['أ', 'ب', 'ج', 'د'] };
function examHTML(m, it) {
  var ex = it.exam, qs = ex.q[lang] || ex.q.en, last = Store.get(scoreKey(m, it));
  var h = L(ex.intro);
  if (last !== null) h += '<p class="small">' + esc(fmt(t('lastScore'), { n: last, total: qs.length })) + '</p>';
  h += '<div class="quiz' + (it.type === 'quiz' ? ' practice' : '') + '" id="quiz">';
  qs.forEach(function (q, i) {
    h += '<div class="q' + (q.k ? ' case' : '') + '" data-ans="' + q.ans + '" data-i="' + i + '"><div class="stem">' + (i + 1) + '. ' + (q.k ? '<span class="qtag">' + esc(t('caseTag')) + '</span>' : '') + q.stem + '</div><ol class="opts">';
    q.opts.forEach(function (o, j) {
      h += '<li><label><input type="radio" name="q' + i + '" value="' + j + '"><b>' + LET[lang][j] + ')</b><span>' + o + '</span></label></li>';
    });
    h += '</ol><div class="fb"><b>' + LET[lang][q.ans] + ')</b> ' + q.fb + '</div></div>';
  });
  h += '</div><div class="examctl"><button class="btn" id="checkBtn" type="button">' + esc(t('check')) + '</button><button class="btn ghost" id="resetBtn" type="button">' + esc(t('reset')) + '</button>' + (it.type === 'quiz' ? '<button class="btn ghost" id="shufBtn" type="button">' + esc(t('shuffle')) + '</button>' : '') + '<span class="result" id="result" aria-live="polite"></span></div>';
  return h;
}
function bindExam(m, it) {
  var qs = [].slice.call(document.querySelectorAll('#quiz .q')), res = document.getElementById('result'), pass = it.exam.pass;
  document.getElementById('checkBtn').onclick = function () {
    var left = qs.filter(function (q) { return !q.querySelector('input:checked'); }).length;
    if (left) { res.textContent = fmt(t('unanswered'), { n: left }); return; }
    var n = 0;
    qs.forEach(function (q) { var c = q.querySelector('input:checked').value === q.getAttribute('data-ans'); if (c) n++; q.classList.add('done'); q.classList.toggle('right', c); q.classList.toggle('wrong', !c); if (it.type === 'exam') Rev.record(m.id, it.id, q.getAttribute('data-i'), c, q); });
    Store.set(scoreKey(m, it), String(n));
    if (it.type === 'exam' && n > (+Store.get('best:' + m.id) || 0)) Store.set('best:' + m.id, String(n));
    var ok = n >= pass;
    res.textContent = fmt(t('score'), { n: n, total: qs.length }) + ' ' + (ok ? t(it.type === 'quiz' ? 'quizPass' : 'passMsg') : t(it.type === 'quiz' ? 'quizFail' : 'fail'));
    if (!ok || isDone(m, it)) refreshSide(m, it);
    if (ok && !isDone(m, it)) { setDone(m, it, true); var b = document.getElementById('doneBtn'); if (b) { b.classList.add('ok'); b.textContent = t('completed'); } refreshSide(m, it); if (it.type === 'exam') { var nb = document.getElementById('nextBtn'), nm = C.modules[C.modules.indexOf(m) + 1]; if (nb && nm) { nb.href = '#/' + nm.id; nb.textContent = t('nextModule'); } } }
  };
  document.getElementById('resetBtn').onclick = function () {
    qs.forEach(function (q) { delete q._rec; q.classList.remove('done', 'right', 'wrong'); q.querySelectorAll('input').forEach(function (i) { i.checked = false; }); });
    res.textContent = '';
  };
  if (it.type === 'quiz') {
    qs.forEach(function (q) { q.querySelectorAll('input').forEach(function (inp) { inp.addEventListener('change', function () { var c = inp.value === q.getAttribute('data-ans'); q.classList.add('done'); q.classList.toggle('right', c); q.classList.toggle('wrong', !c); Rev.record(m.id, it.id, q.getAttribute('data-i'), c, q); }); }); });
    document.getElementById('shufBtn').onclick = function () {
      var box = document.getElementById('quiz'), arr = [].slice.call(box.children);
      for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp; }
      arr.forEach(function (q, k) { delete q._rec; q.classList.remove('done', 'right', 'wrong'); q.querySelectorAll('input').forEach(function (x) { x.checked = false; }); var st = q.querySelector('.stem'); st.innerHTML = st.innerHTML.replace(/^\d+\. /, (k + 1) + '. '); box.appendChild(q); });
      res.textContent = ''; window.scrollTo(0, box.getBoundingClientRect().top + window.scrollY - 90);
    };
  }
}
function scoreKey(m, it) { return it.type === 'quiz' ? 'quiz:' + m.id + ':' + it.id : 'exam:' + m.id; }
function refreshSide(m, it) { side(m, it); topProg(); }



/* ---------- search and glossary ---------- */
function monthName(ym) {
  var p = String(ym).split('-'), d = new Date(+p[0], (+p[1] || 1) - 1, 1);
  try { return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { month: 'long', year: 'numeric' }).format(d); } catch (e) { return ym; }
}
var Find = (function () {
  var idx = {}, el = null, pending = null;
  function norm(s) {   /* lower-case, strip Arabic diacritics, unify alef/ya/ta marbuta forms; returns text plus index map */
    var out = '', map = [];
    for (var i = 0; i < s.length; i++) {
      var c = s[i];
      if (/[ً-ْٰـ]/.test(c)) continue;
      if ((c === 'ا' || c === 'أ') && s[i + 1] === 'ل' && (i === 0 || /[\s(«"'،.:؛-]/.test(s[i - 1])) && /[ء-ي]/.test(s[i + 2] || '')) { i++; continue; }
      if (/[أإآٱ]/.test(c)) c = 'ا'; else if (c === 'ى') c = 'ي'; else if (c === 'ة') c = 'ه'; else if (c === 'ؤ') c = 'و'; else if (c === 'ئ') c = 'ي';
      out += c.toLowerCase(); map.push(i);
    }
    return { t: out, map: map };
  }
  function plain(h) { if (window.CourseIX) h = window.CourseIX.plain(h || ''); var d = document.createElement('div'); d.innerHTML = String(h).replace(/<\/(td|th|li|p|div|h\d|tr|caption)>/g, ' $&'); d.querySelectorAll('textarea,input,script,style').forEach(function (x) { x.remove(); }); return (d.textContent || '').replace(/\s+/g, ' ').trim(); }
  function build() {
    if (idx[lang]) return idx[lang];
    var docs = [];
    C.modules.forEach(function (m) {
      if (m.overview) docs.push({ m: m, it: null, title: L(m.title), text: plain(L(m.overview)) });
      m.items.forEach(function (it) {
        if (it.type !== 'section' && it.type !== 'playbook') return;
        var txt = plain(L(it.html)); docs.push({ m: m, it: it, title: L(it.title), text: txt });
      });
    });
    docs.forEach(function (d) { d.nt = norm(d.text); d.nh = norm(d.title).t; });
    return (idx[lang] = docs);
  }
  function snippet(d, pos, len) {
    var a = d.nt.map[pos] || 0, b = d.nt.map[Math.min(pos + len - 1, d.nt.map.length - 1)] + 1, s0 = Math.max(0, a - 60), e0 = Math.min(d.text.length, b + 90);
    return (s0 > 0 ? '…' : '') + esc(d.text.slice(s0, a)) + '<mark>' + esc(d.text.slice(a, b)) + '</mark>' + esc(d.text.slice(b, e0)) + (e0 < d.text.length ? '…' : '');
  }
  function run(q) {
    var nq = norm(q.trim()).t; if (nq.length < 2) return { g: [], r: [] };
    var g = (C.glossary || []).filter(function (x) { return norm(x.en).t.indexOf(nq) >= 0 || norm(x.ar || '').t.indexOf(nq) >= 0; }).slice(0, 6);
    var r = [];
    build().forEach(function (d) {
      var p = d.nt.t.indexOf(nq), inT = d.nh.indexOf(nq) >= 0;
      if (p < 0 && !inT) return;
      var c = 0, k = p; while (k >= 0 && c < 50) { c++; k = d.nt.t.indexOf(nq, k + nq.length); }
      r.push({ d: d, p: p, score: (inT ? 100 : 0) + c + (d.it && d.it.type === 'section' ? 5 : 0) });
    });
    r.sort(function (a, b) { return b.score - a.score; });
    return { g: g, r: r.slice(0, 40), n: r.length };
  }
  function where(d) {
    var s = fmt(t('moduleN'), { n: d.m.num });
    if (!d.it) return s + ' · ' + t('overview');
    var p = findPart(d.m, d.it.part);
    return s + ' · ' + (d.it.type === 'section' ? fmt(t('sectionN'), { n: d.it.label }) : partName(p));
  }
  function open() {
    if (!el) {
      el = document.createElement('div'); el.className = 'findov'; el.setAttribute('role', 'dialog');
      document.body.appendChild(el);
      el.addEventListener('click', function (e) { if (e.target === el) close(); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && el.classList.contains('open')) close(); });
    }
    el.innerHTML = '<div class="findbox"><div class="findhead">' + I.search + '<input id="findIn" type="search" autocomplete="off" placeholder="' + esc(t('searchPh')) + '"><button class="btn ghost sm" id="findX" type="button">' + esc(t('close')) + '</button></div><div class="findres" id="findRes"><p class="small"><a data-go="#/glossary" class="glink">' + esc(t('openGloss')) + '</a></p></div></div>';
    el.classList.add('open'); document.body.style.overflow = 'hidden';
    var inp = document.getElementById('findIn'), res = document.getElementById('findRes'), tmr = null;
    var last = sessionStorage.getItem('lh-find') || ''; inp.value = last;
    function show() {
      var q = inp.value; try { sessionStorage.setItem('lh-find', q); } catch (e) {}
      var o = run(q);
      if (q.trim().length < 2) { res.innerHTML = '<p class="small"><a data-go="#/glossary" class="glink">' + esc(t('openGloss')) + '</a></p>'; bind(); return; }
      var h = '';
      if (o.g.length) h += '<div class="fgroup"><div class="flbl">' + esc(t('inGloss')) + '</div>' + o.g.map(function (x) { return '<a class="fhit gl" data-go="#/glossary" data-q="' + esc(x.en) + '"><b>' + esc(lang === 'ar' ? (x.ar || x.en) : x.en) + '</b> <span class="alt">' + esc(lang === 'ar' ? x.en : (x.ar || '')) + '</span><span class="snip">' + esc(x.d[lang] || x.d.en) + '</span></a>'; }).join('') + '</div>';
      if (o.r.length) h += '<div class="fgroup"><div class="flbl">' + esc(fmt(t('resultsN'), { n: o.n })) + '</div>' + o.r.map(function (x) {
        var d = x.d, href = '#/' + d.m.id + (d.it ? '/' + d.it.id : '');
        return '<a class="fhit" data-go="' + href + '" data-hl="1"><span class="src">' + esc(where(d)) + '</span><b>' + esc(d.title) + '</b>' + (x.p >= 0 ? '<span class="snip">' + snippet(d, x.p, norm(q.trim()).t.length) + '</span>' : '') + '</a>';
      }).join('') + '</div>';
      if (!h) h = '<p class="small">' + esc(t('noHits')) + '</p>';
      res.innerHTML = h; bind();
    }
    function bind() {
      res.querySelectorAll('[data-go]').forEach(function (a) { a.addEventListener('click', function (e) {
        e.preventDefault(); var q = inp.value.trim();
        pending = a.hasAttribute('data-hl') ? q : null;
        if (a.getAttribute('data-q')) try { sessionStorage.setItem('lh-gloss', a.getAttribute('data-q')); } catch (er) {}
        close(); go(a.getAttribute('data-go'));
      }); });
    }
    inp.addEventListener('input', function () { clearTimeout(tmr); tmr = setTimeout(show, 160); });
    document.getElementById('findX').onclick = close;
    show(); setTimeout(function () { inp.focus(); inp.select(); }, 30);
  }
  function close() { if (el) el.classList.remove('open'); document.body.style.overflow = ''; }
  function highlight() {
    if (!pending) return; var q = pending; pending = null;
    var box = document.getElementById('content'); if (!box) return;
    var nq = norm(q).t, w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT), n;
    while ((n = w.nextNode())) {
      var nn = norm(n.nodeValue), p = nn.t.indexOf(nq); if (p < 0) continue;
      var a = nn.map[p], b = nn.map[p + nq.length - 1] + 1, r = document.createRange();
      r.setStart(n, a); r.setEnd(n, b); var mk = document.createElement('mark'); mk.className = 'hit';
      try { r.surroundContents(mk); } catch (e) { return; }
      var det = mk.closest('details'); if (det) det.open = true;
      if (window.LessonFold) window.LessonFold.reveal(mk);   // a search hit inside a folded box opens it
      setTimeout(function () { mk.scrollIntoView({ block: 'center' }); }, 60);
      setTimeout(function () { mk.classList.add('fade'); }, 4000);
      return;
    }
  }
  function glossary() {
    var list = (C.glossary || []).slice(), pre = '';
    try { pre = sessionStorage.getItem('lh-gloss') || ''; sessionStorage.removeItem('lh-gloss'); } catch (e) {}
    var key = function (x) { return lang === 'ar' ? (x.ar || x.en) : x.en; };
    list.sort(function (a, b) { return key(a).localeCompare(key(b), lang); });
    var h = '<div class="wrap revpage"><div class="crumbs"><a data-go="#/">' + esc(t('course')) + '</a><span class="sep">/</span><span>' + esc(t('glossary')) + '</span></div>' +
      '<div class="item-head"><p class="eyebrow mag">' + esc(fmt(t('termsN'), { n: list.length })) + '</p><h1>' + esc(t('glossary')) + '</h1><p class="lede">' + esc(t('glossLede')) + '</p></div>' +
      '<input class="gfilter" id="gIn" type="search" placeholder="' + esc(t('glossFilter')) + '" value="' + esc(pre) + '"><div class="glist" id="gList">';
    list.forEach(function (x) {
      h += '<div class="gterm" data-k="' + esc(norm(x.en + ' ' + (x.ar || '') + ' ' + (x.d[lang] || '')).t) + '"><div class="gt"><b>' + esc(key(x)) + '</b><span class="alt" dir="' + (lang === 'ar' ? 'ltr' : 'rtl') + '">' + esc(lang === 'ar' ? x.en : (x.ar || '')) + '</span></div><p>' + esc(x.d[lang] || x.d.en) + '</p><div class="gm">' +
        x.m.map(function (n) { var mm = null; C.modules.forEach(function (z) { if (z.num === n) mm = z; }); return mm ? '<button type="button" class="chip" data-go="#/' + mm.id + '">' + esc(fmt(t('moduleN'), { n: n })) + '</button>' : ''; }).join('') + '</div></div>';
    });
    h += '</div></div>';
    app.innerHTML = h; bindGo();
    var inp = document.getElementById('gIn'), rows = [].slice.call(document.querySelectorAll('.gterm'));
    function filt() { var q = norm(inp.value.trim()).t; rows.forEach(function (r) { r.style.display = !q || r.getAttribute('data-k').indexOf(q) >= 0 ? '' : 'none'; }); }
    inp.addEventListener('input', filt); filt();
  }
  return { open: open, close: close, highlight: highlight, glossary: glossary };
})();

/* ---------- review and mistakes ---------- */
var Rev = (function () {
  var DAY = 864e5, INT = [0, 1, 3, 7, 16, 35];
  function key(mid, iid, i) { return 'qs:' + mid + ':' + iid + ':' + i; }
  function stat(mid, iid, i) { var v = Store.get(key(mid, iid, i)); if (!v) return null; var a = v.split('|'); return { box: +a[0], r: +a[1], w: +a[2], ts: +a[3], last: +a[4] }; }
  function record(mid, iid, i, ok, el) {
    if (el) { if (el._rec) return; el._rec = 1; }
    var s = stat(mid, iid, i) || { box: 0, r: 0, w: 0, ts: 0, last: 1 };
    if (ok) { s.r++; s.box = Math.min(s.box + 1, INT.length - 1); } else { s.w++; s.box = 0; }
    s.ts = Date.now(); s.last = ok ? 1 : 0;
    Store.set(key(mid, iid, i), [s.box, s.r, s.w, s.ts, s.last].join('|'));
  }
  function qItems(m) { return m.items.filter(function (x) { return x.type === 'quiz' || x.type === 'exam'; }); }
  function pool(scope, onlyMiss) {
    var out = [];
    C.modules.forEach(function (m) {
      if (scope && m.id !== scope) return;
      qItems(m).forEach(function (it) {
        var tried = Store.get(scoreKey(m, it)) !== null, qs = it.exam.q[lang] || it.exam.q.en;
        qs.forEach(function (q, i) {
          var st = stat(m.id, it.id, i);
          if (onlyMiss ? (st && st.last === 0) : (st || tried)) out.push({ m: m, it: it, i: i, q: q, st: st });
        });
      });
    });
    return out;
  }
  function weight(x, now) {
    var st = x.st; if (!st) return 2;
    var due = st.ts + INT[st.box] * DAY <= now, w = st.last === 0 ? 8 : (st.w > 0 ? 3 : 1);
    return w * (due ? 2 : 0.25);
  }
  function pick(list, n) {
    var now = Date.now(), a = list.map(function (x) { return { x: x, k: Math.pow(Math.random(), 1 / weight(x, now)) }; });
    a.sort(function (p, q) { return q.k - p.k; });
    return a.slice(0, n).map(function (p) { return p.x; });
  }
  function counts(scope) { return { miss: pool(scope, true).length, all: pool(scope, false).length }; }
  function buttons(scope) {
    var c = counts(scope), base = scope ? '/' + scope : '';
    return '<span class="revbtns"><button class="btn ghost" type="button" data-go="#/review' + base + '">' + esc(t(scope ? 'reviewMod' : 'review')) + '</button>' +
      '<button class="btn ghost" type="button" data-go="#/mistakes' + base + '">' + esc(t('mistakes')) + (c.miss ? ' <span class="cnt">' + c.miss + '</span>' : '') + '</button></span>';
  }
  var cur = null;
  function render(mode, scope, size) {
    if (scope && !findMod(scope)) scope = '';
    var n = +size || +Store.get('revSize') || 20;
    var list = mode === 'mistakes' ? pool(scope, true) : pool(scope, false);
    var set = mode === 'mistakes' ? list.slice(0, 60) : pick(list, n);
    if (mode === 'mistakes') set = pick(set, set.length);
    cur = { mode: mode, scope: scope, set: set };
    var title = t(mode === 'mistakes' ? 'mistakes' : 'review');
    var h = '<div class="wrap revpage"><div class="crumbs"><a data-go="#/">' + esc(t('course')) + '</a><span class="sep">/</span><span>' + esc(title) + '</span></div>' +
      '<div class="item-head"><p class="eyebrow mag">' + esc(scope ? fmt(t('moduleN'), { n: findMod(scope).num }) : t('allMods')) + '</p><h1>' + esc(title) + '</h1><p class="lede">' + esc(t(mode === 'mistakes' ? 'mistakesLede' : 'reviewLede')) + '</p></div>';
    h += '<div class="revbar"><span class="lbl">' + esc(t('scope')) + '</span><span class="chips">' +
      '<button type="button" class="chip' + (!scope ? ' on' : '') + '" data-go="#/' + mode + '">' + esc(t('allMods')) + '</button>' +
      C.modules.map(function (m) { return '<button type="button" class="chip' + (scope === m.id ? ' on' : '') + '" data-go="#/' + mode + '/' + m.id + '">' + esc(fmt(t('moduleN'), { n: m.num })) + '</button>'; }).join('') + '</span></div>';
    if (mode === 'review') h += '<div class="revbar"><span class="lbl">' + esc(t('setSize')) + '</span><span class="chips">' + [10, 20, 40].map(function (k) { return '<button type="button" class="chip sz' + (k === n ? ' on' : '') + '" data-n="' + k + '">' + k + '</button>'; }).join('') + '</span></div>';
    if (!set.length) {
      h += '<div class="panel keep revempty"><p>' + esc(t(mode === 'mistakes' ? 'noMistakes' : 'noReview')) + '</p></div></div>';
      app.innerHTML = h; bindGo(); return;
    }
    h += '<div class="content"><div class="quiz practice" id="quiz">';
    set.forEach(function (x, k) {
      var q = x.q, p = findPart(x.m, x.it.part);
      h += '<div class="q' + (q.k ? ' case' : '') + '" data-ans="' + q.ans + '" data-k="' + k + '"><div class="src">' + esc(fmt(t('moduleN'), { n: x.m.num })) + ' · ' + esc(x.it.type === 'exam' ? t('exam') : partName(p)) + (x.st && x.st.w ? ' · <span class="missn">' + esc(fmt(t('missedN'), { n: x.st.w })) + '</span>' : '') + '</div><div class="stem">' + (k + 1) + '. ' + (q.k ? '<span class="qtag">' + esc(t('caseTag')) + '</span>' : '') + q.stem + '</div><ol class="opts">';
      q.opts.forEach(function (o, j) { h += '<li><label><input type="radio" name="r' + k + '" value="' + j + '"><b>' + LET[lang][j] + ')</b><span>' + o + '</span></label></li>'; });
      h += '</ol><div class="fb"><b>' + LET[lang][q.ans] + ')</b> ' + q.fb + ' <a class="srcl" data-go="#/' + x.m.id + '/' + x.it.id + '">' + esc(t('openSrc')) + '</a></div></div>';
    });
    h += '</div><div class="examctl"><button class="btn" id="checkBtn" type="button">' + esc(t('check')) + '</button><button class="btn ghost" id="newBtn" type="button">' + esc(t(mode === 'mistakes' ? 'refresh' : 'newSet')) + '</button><span class="result" id="result" aria-live="polite"></span></div></div></div>';
    app.innerHTML = h; bindGo();
    var qs = [].slice.call(document.querySelectorAll('#quiz .q')), res = document.getElementById('result');
    qs.forEach(function (q) {
      var x = set[+q.getAttribute('data-k')];
      q.querySelectorAll('input').forEach(function (inp) { inp.addEventListener('change', function () { var c = inp.value === q.getAttribute('data-ans'); q.classList.add('done'); q.classList.toggle('right', c); q.classList.toggle('wrong', !c); record(x.m.id, x.it.id, x.i, c, q); }); });
    });
    document.getElementById('checkBtn').onclick = function () {
      var left = qs.filter(function (q) { return !q.querySelector('input:checked'); }).length;
      if (left) { res.textContent = fmt(t('unanswered'), { n: left }); return; }
      var r = qs.filter(function (q) { return q.classList.contains('right'); }).length;
      res.textContent = fmt(t('score'), { n: r, total: qs.length }) + ' ' + (mode === 'mistakes' ? fmt(t('fixedN'), { n: r }) : t(r === qs.length ? 'revAll' : 'revSome'));
    };
    document.getElementById('newBtn').onclick = function () { render(mode, scope, n); window.scrollTo(0, 0); };
    app.querySelectorAll('.chip.sz').forEach(function (b) { b.onclick = function () { Store.set('revSize', b.getAttribute('data-n')); render(mode, scope, +b.getAttribute('data-n')); }; });
  }
  return { record: record, render: render, buttons: buttons };
})();

/* ---------- scratch pad (shared, /app/course/ink.js) ---------- */
var Pad = PEN ? { open: function (m, it) { PEN.Pad.open(m, it, itemLabel(m, it)); }, close: PEN.Pad.close, hasInk: PEN.Pad.hasInk, isOpen: PEN.Pad.isOpen } : { open: NOOP, close: NOOP, hasInk: NOPE, isOpen: NOPE };

/* ---------- top bar ---------- */
function applyTheme() {
  var th = Store.get('theme'); if (th) root.setAttribute('data-theme', th); else root.removeAttribute('data-theme');
}
function applyLang() {
  lang = Store.get('lang') === 'ar' ? 'ar' : 'en';
  root.lang = lang; root.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.title = L(C.title);
  document.getElementById('cpBrandName').textContent = t('brand');
  document.querySelectorAll('#cpLangs button').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-lang') === lang); });
  var q = document.getElementById('cpQ'); q.placeholder = t('searchCourse'); q.setAttribute('aria-label', t('searchCourse'));
  document.getElementById('cpFindBtn').setAttribute('aria-label', t('search'));
  document.getElementById('cpBack').textContent = t('backApp');
  document.getElementById('cpViewText').textContent = ' ' + t('asLearner');
  document.getElementById('cpMenu').setAttribute('aria-label', t('menu'));
  document.getElementById('cpSide').setAttribute('aria-label', t('content'));
}
function applyTheme() { root.removeAttribute('data-theme'); }   /* one light look, like the Marketing course */
document.querySelectorAll('#cpLangs button').forEach(function (b) {
  b.onclick = function () { if (b.getAttribute('data-lang') === lang) return; Store.set('lang', b.getAttribute('data-lang')); applyLang(); render(); };
});
function openFind() { var q = document.getElementById('cpQ'); try { if (q.value.trim()) sessionStorage.setItem('lh-find', q.value); } catch (e) {} q.value = ''; q.blur(); Find.open(); }
document.getElementById('cpQ').addEventListener('focus', openFind);
document.getElementById('cpQ').addEventListener('keydown', function (e) { if (e.key === 'Enter') openFind(); });
document.getElementById('cpFindBtn').onclick = openFind;
document.getElementById('cpMenu').onclick = function () { menu(!document.getElementById('cpSide').classList.contains('open')); };
document.getElementById('cpScrim').onclick = function () { menu(false); };
document.getElementById('cpSide').addEventListener('click', function (e) {
  var b = e.target.closest('.cp-mod > button'); if (b) { var box = b.parentElement; box.classList.toggle('open'); b.setAttribute('aria-expanded', box.classList.contains('open')); return; }
  if (e.target.closest('.cp-item')) menu(false);
});
document.getElementById('cpSide').addEventListener('change', function (e) { if (e.target.matches('[data-learner]')) { asLearner = e.target.checked; document.getElementById('cpAsLearner').checked = asLearner; render(); } });
if (OWNER) { document.getElementById('cpView').hidden = false; document.getElementById('cpAsLearner').addEventListener('change', function (e) { asLearner = e.target.checked; render(); }); }

/* One-time move: the mood module used to be "m3" and is now "m4"; keep that progress and free "m3" for Core Helping Skills. */
function migrate() {
  if (Store.get('mig:m3m4') === '1') return;
  Store.keys().forEach(function (k) {
    if (!/(^|:)m3(:|$)/.test(k) || /^mig:/.test(k)) return;
    var nk = k.replace(/(^|:)m3(:|$)/, '$1m4$2'), v = Store.get(k);
    if (Store.get(nk) === null && v !== '') Store.set(nk, v);
    Store.del(k);
  });
  var last = Store.get('last'); if (last && /^#\/m3(\/|$)/.test(last)) Store.set('last', last.replace('#/m3', '#/m4'));
  Store.set('mig:m3m4', '1');
}
Store.init().then(function () {
  migrate(); applyTheme(); applyLang();
  var f = document.fonts; Promise.race([Promise.all(f ? [f.load('800 80px "Bricolage Grotesque"'), f.load('700 26px Inter'), f.load('700 80px "IBM Plex Sans Arabic"')] : []), new Promise(function (r) { setTimeout(r, 2500); })]).then(render, render);
});
})();
