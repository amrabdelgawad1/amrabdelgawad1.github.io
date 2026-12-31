// course-wide.js: switches the full-width reading look (course-wide.css) on lesson pages in every Learning Hub course.
// Load it early in <head>, so the page never shows the old layout first. Dec 27 2026.
//
// On or off: ?wide=1 turns it on, ?wide=0 turns it off; the choice is saved on this device (localStorage "cw-look").
// DEFAULT is "on" since Dec 27 2026 (Kyle's OK): everyone gets this look, and a small note above each lesson lets anyone
// switch back; that choice is kept on their device. Set DEFAULT to "off" to go back to the old look for everyone.
//
// What it adds to a lesson (all of it is removed again when the look is off):
//   - class "cw-drop" on the first paragraph, for the drop cap (only when it starts with a letter, in left-to-right text)
//   - class "cw-side" on short callouts, which then sit in the side column on a wide screen
//   - a "turned" counter and a Turn all button on flip cards
//   - a reading companion on very wide screens: how far you are, minutes left, the sections and the key terms
// It never changes lesson content, saved progress or anything stored.
(function () {
  'use strict';
  var DEFAULT = 'on';
  var KEY = 'cw-look', SEEN = 'cw-seen';
  var root = document.documentElement;
  var get = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } };
  var set = function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} };

  var q = /[?&]wide=([01])\b/.exec(location.search);
  if (q) { set(KEY, q[1] === '1' ? 'on' : 'off'); set(SEEN, '1'); }
  var on = (get(KEY) || DEFAULT) === 'on';

  function fonts() {
    if (document.querySelector('link[data-cw-fonts]')) return;
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/assets/fonts/cw-read.css?v=2'; l.setAttribute('data-cw-fonts', '');
    (document.head || root).appendChild(l);
  }
  function apply() {
    root.classList.toggle('cw', on);
    root.classList.toggle('cw-offer', !on && (get(SEEN) === '1' || DEFAULT === 'on'));
    if (on) fonts();
  }
  apply();

  // Each course wears its own two card colours inside (Dec 30 2026): the dark one for the frame and the page around the
  // lesson, the stripe one for highlights. Same pairs as the course covers (app/course-art.css, app/course-list.js).
  var PAL = {'acq':'#13211A #F2733A','mkt':'#1F1C10 #FFD400','psy':'#0F1A2B #F4A340','dsp':'#0B2A24 #3FD3B2','hts':'#1F1B45 #8C84D8','own':'#2B1E0C #E8B86A','cold':'#10283F #5B9BE0','lead':'#3A1420 #FF8A3D','close':'#14213D #FCA311','objx':'#2B1B3D #E8505B','cfin':'#0B3B2E #F2C14E','land':'#3A2A12 #8BC34A','comps':'#102A43 #4FD1C5','skip':'#1F1F1F #00C2A8','tc':'#22313F #F39C12','rent':'#2D1E2F #F7B32B','tcpa':'#1C2541 #5BC0BE','b2b':'#0D1B2A #E0A458','reva':'#263238 #FF7043','pm':'#1B3A4B #9BC53D','crm':'#111827 #3B82F6','upwork':'#0F2E1D #6FDA44','spsy':'#3B1F2B #F4A261'};
  (function () {
    var m = /^\/app\/([a-z0-9]+)\//.exec(location.pathname);
    var k = /^\/course\//.test(location.pathname) ? 'acq' : m ? ({ course:'mkt', psychology:'psy', dispo:'dsp' }[m[1]] || m[1]) : '';
    var c = PAL[k]; if (!c) return;
    c = c.split(' ');
    root.style.setProperty('--cc-bg', c[0]); root.style.setProperty('--cc-st', c[1]); root.classList.add('cc');
    var rgb = [1, 3, 5].map(function (i) { return parseInt(c[1].substr(i, 2), 16); });
    var lum = function (a) { return a.map(function (v) { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }).reduce(function (t, v, i) { return t + v * [.2126, .7152, .0722][i]; }, 0); };
    while ((0.987) / (lum(rgb) + .05) < 4.6) rgb = rgb.map(function (v) { return v * .95; });
    root.style.setProperty('--cc-tx', 'rgb(' + rgb.map(Math.round).join(',') + ')');
  })();

  var AR = function () { return root.lang === 'ar' || root.dir === 'rtl'; };
  var T = {
    chipOn: ['<b>New reading look</b>: wider page, side notes, new fonts and flip cards.', '<b>شكل القراءة الجديد</b>: صفحة أعرض وملاحظات جانبية وخطوط وبطاقات جديدة.'],
    chipOff: ['Try the <b>new reading look</b>: it uses the whole screen.', 'جرّب <b>شكل القراءة الجديد</b>: يستخدم الشاشة كلها.'],
    back: ['Switch back', 'ارجع للشكل الحالي'], tryIt: ['Turn it on', 'شغّله'],
    turned: function (a, n) { return AR() ? 'فتحت ' + a + ' من ' + n : a + ' of ' + n + ' opened'; },
    all: ['Open all', 'افتح الكل'], none: ['Close all', 'أغلق الكل'], allDone: ['All opened', 'فتحتها كلها'],
    review: ['Review one by one', 'راجعها واحدة واحدة'], turn: ['Tap to turn', 'اضغط للقلب'], knew: ['I knew it', 'كنت أعرفها'], again: ['Show me again', 'اعرضها مرة أخرى'], close: ['Close', 'إغلاق'],
    knownOf: function (a, n) { return AR() ? 'عرفت ' + a + ' من ' + n : a + ' of ' + n + ' known'; }, finished: ['You know all of them.', 'أصبحت تعرفها كلها.'], restart: ['Start again', 'ابدأ من جديد'],
    reading: ['Your reading', 'قراءتك'], left: function (m) { return AR() ? (m <= 1 ? 'أقل من دقيقة متبقية' : 'حوالي ' + m + ' دقائق متبقية') : (m <= 1 ? 'Under a minute left' : 'About ' + m + ' min left'); },
    inLesson: ['In this lesson', 'في هذا الدرس'], terms: ['Key terms', 'المصطلحات'], top: ['Back to top', 'إلى الأعلى'], done: ['Finished', 'انتهيت']
  };
  var t = function (k) { var v = T[k]; return Array.isArray(v) ? v[AR() ? 1 : 0] : v; };

  function lessonRoots(doc) {
    return [].slice.call((doc || document).querySelectorAll('.cp-lesson .cp-page, .cp-lesson .content, .lesson .prose'));
  }
  var text = function (el) { return (el.textContent || '').replace(/\s+/g, ' ').trim(); };

  // ---------- drop cap ----------
  function dropCap(r) {
    if (r.querySelector('p.cw-drop')) return;
    var p = r.matches('.cp-page') ? r.querySelector(':scope > .cp-sec:first-child > p, :scope > .cp-sec:first-child > .ds-words + p') : r.querySelector(':scope > p');
    if (!p) return;
    var s = text(p);
    if (s.length < 180 || !/^[A-Za-z]/.test(s) || p.closest('[lang="ar"], [dir="rtl"]') || getComputedStyle(p).direction === 'rtl') return;
    p.classList.add('cw-drop');
  }

  // ---------- side notes ----------
  function sideNotes(r) {
    var list = r.matches('.cp-page')
      ? r.querySelectorAll(':scope > .cp-sec > .ds-box, :scope > .cp-sec > .cp-box:not(.case)')
      : r.querySelectorAll(':scope > .box:not(.sum):not(.case):not(.ar):not(.work), :scope > section.box:not(.sum):not(.case):not(.ar):not(.work)');
    [].forEach.call(list, function (b) {
      if (b.classList.contains('cw-side') || b.classList.contains('cw-noside')) return;
      var long = text(b).length > 460, heavy = b.querySelector('table, img, svg, video, .ix, .dw, pre, ol li:nth-child(6), ul li:nth-child(6)');
      var arabic = b.matches('.ds-ar, [lang="ar"], [dir="rtl"]');
      b.classList.add(long || heavy || arabic ? 'cw-noside' : 'cw-side');
      if (b.classList.contains('cw-side')) besidePrevious(b);
    });
  }
  // A side note floats from where it starts, so it moves up to start beside the paragraph or list just before it.
  function besidePrevious(b) {
    var prev = b.previousElementSibling;
    if (prev && prev.matches('p, ul, ol') && !prev.classList.contains('cw-side')) prev.parentNode.insertBefore(b, prev);
  }

  // ---------- flip cards ----------
  function flipBars(r) {
    [].forEach.call(r.querySelectorAll('.ix-cards, .dw-cards'), function (grid) {
      var box = grid.closest('.ix, .dw') || grid.parentNode;
      if (box.querySelector('.cw-flipbar')) return;
      var cards = grid.querySelectorAll('.ix-card, .dw-card'), n = cards.length;
      if (!n) return;
      markNames(grid); inkRows(grid);
      var bar = document.createElement('div'); bar.className = 'cw-flipbar'; bar.setAttribute('aria-live', 'polite');
      var dots = document.createElement('span'); dots.className = 'cw-dots'; dots.setAttribute('aria-hidden', 'true');
      for (var i = 0; i < n; i++) dots.appendChild(document.createElement('i'));
      var label = document.createElement('span');
      var btn = document.createElement('button'); btn.type = 'button';
      var review = document.createElement('button'); review.type = 'button'; review.className = 'cw-review'; review.textContent = t('review');
      review.addEventListener('click', function () { drill(cards); setTimeout(update, 30); });
      bar.appendChild(dots); bar.appendChild(label); bar.appendChild(review); bar.appendChild(btn);
      grid.parentNode.insertBefore(bar, grid);
      var update = function () {
        var seen = 0, flipped = 0;
        [].forEach.call(cards, function (c, i) { var s = c.classList.contains('seen'); if (s) seen++; if (c.classList.contains('flipped')) flipped++; dots.children[i].classList.toggle('on', s); });
        label.textContent = seen >= n ? t('allDone') : t('turned')(seen, n);
        bar.classList.toggle('all', seen >= n);
        btn.textContent = flipped >= n ? t('none') : t('all');
      };
      btn.addEventListener('click', function () {
        var anyDown = [].some.call(cards, function (c) { return !c.classList.contains('flipped'); });
        [].forEach.call(cards, function (c) { if (c.classList.contains('flipped') !== anyDown) c.click(); });
        setTimeout(update, 30);
      });
      grid.addEventListener('click', function () { setTimeout(update, 30); });
      update();
    });
  }

  // ---------- ink drawings for the review card: matched to the word by topic, an ink flourish when none fits ----------
  var INK = {
    house: '<path d="M14 62 62 24l48 38M26 55v49h72V55M52 104V78h20v26M34 68h13v12H34zM78 68h13v12H78zM88 43V28h9v22M6 105c34-4 84 3 138-2M122 92V66l10-8M118 46h28v12h-28zM122 30l2-9M134 34l7-6M112 34l-5-7"/>',
    money: '<path d="M22 46h82v48H22zM34 46V34h82v48h-12M63 57c-9 0-9 9 0 12s9 13 0 13M63 52v35M32 56h8M86 84h8M8 106c40-5 90 3 134-2M128 30l8-9M134 46l11-3"/>',
    phone: '<path d="M38 22c-10 4-16 12-13 25 8 30 30 52 60 60 13 3 21-3 25-13l-22-14-13 11c-13-6-24-17-30-30l11-13zM86 24c18 3 31 16 34 34M88 40c9 2 16 9 18 18M10 112c40-5 90 3 132-2"/>',
    paper: '<path d="M36 12h54l22 22v74H36zM90 12v22h22M50 50h46M50 64h46M50 78h26M58 98c6-12 10 8 16-2s8 6 20-3M118 88l18-30 8 5-18 30-10 8zM8 114c40-5 90 3 134-2"/>',
    person: '<path d="M58 22a19 19 0 1 0 .1 0M24 106c2-28 15-42 34-42s32 14 34 42M96 20h44v30h-22l-11 11 1-11H96zM108 31h20M108 40h13M8 108c40-5 90 3 134-2"/>',
    search: '<path d="M62 18a32 32 0 1 0 .1 0M85 74l34 34M94 68l34 34M48 52V40l14-10 14 10v12zM58 52V44h9v8M8 112c30-4 60 1 80-1M108 24l8-9M116 40l12-3"/>',
    other: '<path d="M16 76c22-44 52-46 56-22s-30 34-24 8 40-42 62-26 6 44 24 34M24 100c36-8 76-6 108-10M46 110c24-4 46-4 66-6M120 22l6-12M132 34l11-6"/>'
  };
  INK.megaphone = '<path d="M24 54h22l52-26v72L46 74H24zM46 54v20M34 74l8 30h14l-7-30M110 46c10 8 10 28 0 36M122 36c18 14 18 42 0 56M8 112c40-5 90 3 134-2"/>';
  INK.key = '<path d="M46 40a24 24 0 1 0 .1 0M44 58a6 6 0 1 0 .1 0M70 64h66v18h-14v-10h-12v14h-14V72H68M8 108c40-5 90 3 134-2M100 34l8-9M110 46l12-3"/>';
  INK.tools = '<path d="M30 30l22-10 20 20-12 12-8-8-12 6zM62 46l54 54c6 8-4 18-12 12L50 58M118 24c-16-4-28 10-22 24L44 98c-6 8 4 18 12 12l52-52c16 6 30-8 24-22l-12 12-14-4-2-14z"/>';
  // the first match wins: the word is read first, then its meaning
  var TOPICS = [
    ['megaphone', /\b(marketing|ads?|campaigns?|mailers?|advertis\w*)\b|تسويق|إعلان/i],
    ['tools', /\b(fix|flip|rehab|repairs?|wholetail|renovat\w*)\b|ترميم|إصلاح/i],
    ['key', /\b(close|closes|closing|hold|keys?|rental)\b|إغلاق|مفتاح/i],
    ['phone', /\b(call|calls|caller|callers|calling|dial|dialer|phone|text|texter|texting|sms|voicemail)\b|مكالم|اتصال|هاتف/i],
    ['paper', /\b(contract|agreement|assignment|offer|title|escrow|deed|clause|signature|lien)\b|عقد|عرض/i],
    ['money', /\b(fee|money|cash|price|cost|profit|pay|paid|loan|mortgage|budget|equity|commission|rent|mao)\b|سعر|مال|رسوم|عمولة|ربح/i],
    ['house', /\b(house|home|property|arv|roof|land|lot|parcel|acquisitions?)\b|بيت|منزل|عقار/i],
    ['search', /\b(search|research|find|lead|leads|list|comps?|market|data)\b|بحث|قائمة/i],
    ['person', /\b(seller|buyer|agent|owner|client|customer|person|people|investor|tenant|team|landlord)\b|بائع|مشتر|عميل|شخص|مالك/i]
  ];
  function topic(term, mean) {
    var texts = [term, mean];
    for (var j = 0; j < texts.length; j++) for (var i = 0; i < TOPICS.length; i++) if (TOPICS[i][1].test(texts[j])) return TOPICS[i][0];
    return 'other';
  }
  function ink(name) {
    var s = document.createElement('span'); s.className = 'ink ink-' + name; s.setAttribute('aria-hidden', 'true');
    s.innerHTML = '<svg viewBox="0 0 150 120" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">' + INK[name] + '</svg>';
    return s;
  }
  // "After repair value: what the house should sell for" reads as a name and an explanation
  function split(mean) {
    var m = /^([^:.!?]{3,48}):\s+(\S[\s\S]*)$/.exec(mean);
    return m ? [m[1], m[2].charAt(0).toUpperCase() + m[2].slice(1)] : ['', mean];
  }
  // the same split inside the lesson rows, so the full name gets the highlighter there too
  function markNames(grid) {
    [].forEach.call(grid.querySelectorAll('.ix-b > .ix-bt'), function (bt) {
      var n = bt.nextSibling; if (!n || n.nodeType !== 3) return;
      var m = /^(\s*)([^:.!?]{3,48}):\s+(\S[\s\S]*)$/.exec(n.nodeValue); if (!m) return;
      var name = document.createElement('span'); name.className = 'cw-full'; name.textContent = m[2];
      n.nodeValue = m[3].charAt(0).toUpperCase() + m[3].slice(1); n.parentNode.insertBefore(name, n);
    });
  }

  // small drawings on the lesson rows and on each point of a "Tap to explore" route
  function inkRows(grid) {
    [].forEach.call(grid.querySelectorAll('.ix-card, .dw-card'), function (c) {
      var front = c.querySelector('.ix-f b') || c.querySelector('.dw-f'), back = c.querySelector('.ix-b, .dw-b');
      if (!front || c.querySelector(':scope > .ink')) return;
      c.classList.add('cw-inked'); c.insertBefore(ink(topic(text(front), back ? text(back).replace(text(front), '') : '')), c.firstChild);
    });
  }
  function inkRoutes(r) {
    [].forEach.call(r.querySelectorAll('.ix-route'), function (route) {
      var box = route.closest('.ix'); if (!box || box.classList.contains('cw-inked')) return;
      box.classList.add('cw-inked');
      var drawn = {};
      [].forEach.call(route.querySelectorAll('.ix-spot'), function (b) {
        var lab = b.querySelector('.ix-lab'), src = box.querySelector('.ix-tipsrc[data-i="' + b.dataset.i + '"]');
        drawn[b.dataset.i] = topic(lab ? text(lab) : '', src ? text(src) : '');
        b.insertBefore(ink(drawn[b.dataset.i]), b.firstChild);
      });
      // the panel is filled by course-ix.js; the same drawing goes on top of it
      box.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('.ix-spot'); if (!b) return;
        setTimeout(function () { var p = box.querySelector('.ix-panel .ix-say1'); if (p && !p.querySelector('.ink') && drawn[b.dataset.i]) p.insertBefore(ink(drawn[b.dataset.i]), p.firstChild); }, 0);
      });
    });
  }

  // ---------- review drill: one big card at a time; "Show me again" sends a card to the back of the pile ----------
  function pairs(cards) {
    return [].map.call(cards, function (c) {
      var front = c.querySelector('.ix-f b') || c.querySelector('.dw-f'), back = c.querySelector('.ix-b, .dw-b');
      if (!front || !back) return null;
      var b = back.cloneNode(true); [].forEach.call(b.querySelectorAll('.ix-bt'), function (x) { x.remove(); });
      var name = b.querySelector('.cw-full'), full = '';
      if (name) { full = text(name); name.remove(); }
      var mean = text(b);
      if (!full) { var parts = split(mean); full = parts[0]; mean = parts[1]; }
      return { term: text(front), full: full, mean: mean, card: c };
    }).filter(Boolean);
  }
  function drill(cards) {
    var list = pairs(cards); if (!list.length) return;
    var el = function (tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (tag === 'button') e.type = 'button'; return e; };
    var d = el('dialog', 'cw-drill'); if (AR()) d.dir = 'rtl'; d.setAttribute('aria-label', t('review'));
    var top = el('div', 'top'), count = el('span'), x = el('button', 'x', '×'); x.setAttribute('aria-label', t('close')); count.setAttribute('aria-live', 'polite');
    top.appendChild(count); top.appendChild(x);
    var bar = el('div', 'bar'), card = el('button', 'card'), btns = el('div', 'btns'), again = el('button', '', t('again')), yes = el('button', 'yes', t('knew'));
    btns.appendChild(again); btns.appendChild(yes);
    d.appendChild(top); d.appendChild(bar); d.appendChild(card); d.appendChild(btns);
    var queue, known, turned;
    function reset() { queue = list.slice(); known = 0; show(); }
    function show() {
      turned = false; btns.hidden = true; card.className = 'card'; card.textContent = '';
      count.textContent = t('knownOf')(known, list.length);
      bar.textContent = ''; list.forEach(function (_, i) { bar.appendChild(el('i', i < known ? 'd' : i === known && queue.length ? 'n' : '')); });
      if (!queue.length) { card.appendChild(el('b', '', t('finished'))); card.appendChild(el('small', '', t('restart'))); return; }
      card.appendChild(ink(topic(queue[0].term, queue[0].full + ' ' + queue[0].mean)));
      card.appendChild(el('b', '', queue[0].term)); card.appendChild(el('small', '', t('turn')));
    }
    card.addEventListener('click', function () {
      if (!queue.length) { reset(); return; }
      if (turned) { show(); return; }
      turned = true; card.className = 'card turned'; card.textContent = '';
      var q = queue[0], name = el('b'); name.appendChild(el('mark', '', q.full || q.term));
      card.appendChild(ink(topic(q.term, q.full + ' ' + q.mean)));
      if (q.full) card.appendChild(el('small', '', q.term));
      card.appendChild(name); card.appendChild(el('span', 'mean', q.mean));
      btns.hidden = false; queue[0].card.classList.add('seen'); yes.focus();
    });
    again.addEventListener('click', function () { queue.push(queue.shift()); show(); card.focus(); });
    yes.addEventListener('click', function () { queue.shift(); known++; show(); card.focus(); });
    x.addEventListener('click', function () { d.close(); });
    d.addEventListener('click', function (e) { if (e.target === d) d.close(); });
    // the page's own arrow-key and click handlers stay out of the drill
    d.addEventListener('keydown', function (e) { e.stopPropagation(); });
    d.addEventListener('close', function () { d.remove(); });
    document.body.appendChild(d); reset(); d.showModal(); card.focus();
  }

  // ---------- reading companion (very wide screens) ----------
  var railState = null;
  function rail(r) {
    var host = r.closest('.cp-lesson, .lesson');
    var into = host && host.matches('.lesson') ? host.parentNode : host;   // the Acquisitions lesson is a flex box, so the rail goes beside it
    if (!host || into.querySelector(':scope > .cw-rail')) return;
    var heads = [].slice.call(r.querySelectorAll(':scope > .cp-sec > h3, :scope > h2'));
    var terms = [].slice.call(host.querySelectorAll('dl.cp-terms dt')).slice(0, 10).map(function (dt) { var dd = dt.nextElementSibling; return [text(dt), dd && dd.tagName === 'DD' ? text(dd) : '']; });
    if (!terms.length) terms = [].slice.call(r.querySelectorAll('.ix-flip .ix-card')).slice(0, 10).map(function (c) { var f = c.querySelector('.ix-f b'), b = c.querySelector('.ix-b'); var bt = b && b.querySelector('.ix-bt'); return [f ? text(f) : '', b ? text(b).replace(bt ? text(bt) : '', '').trim() : '']; }).filter(function (x) { return x[0]; });
    var aside = document.createElement('aside'); aside.className = 'cw-rail'; aside.setAttribute('aria-label', t('reading'));
    var html = '<div class="cw-rail-in"><div><h4>' + t('reading') + '</h4><div class="cw-meter"><i></i></div><p class="cw-left"></p></div>';
    if (heads.length > 1) html += '<div><h4>' + t('inLesson') + '</h4><ol class="cw-toc">' + heads.map(function (h, i) { return '<li><button type="button" data-i="' + i + '"></button></li>'; }).join('') + '</ol></div>';
    if (terms.length) html += '<div><h4>' + t('terms') + '</h4><dl class="cw-terms">' + terms.map(function () { return '<div><dt></dt><dd></dd></div>'; }).join('') + '</dl></div>';
    html += '<button type="button" class="cw-top">' + t('top') + '</button></div>';
    aside.innerHTML = html;
    var btns = aside.querySelectorAll('.cw-toc button');
    heads.forEach(function (h, i) { if (btns[i]) btns[i].textContent = text(h); });
    var dts = aside.querySelectorAll('.cw-terms dt'), dds = aside.querySelectorAll('.cw-terms dd');
    terms.forEach(function (x, i) { dts[i].textContent = x[0]; dds[i].textContent = x[1]; });
    aside.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.classList.contains('cw-top')) { (host.closest('.cp-wrap, main') || host).scrollIntoView({ behavior:'smooth', block:'start' }); return; }
      var h = heads[+b.dataset.i]; if (h) h.scrollIntoView({ behavior:'smooth', block:'start' });
    });
    var words = text(r).split(' ').length;
    into.insertBefore(aside, into === host ? host.firstChild : host);
    railState = { r:r, aside:aside, heads:heads, btns:btns, words:words };
    track();
  }
  function track() {
    var s = railState; if (!s || !s.aside.isConnected) return;
    var vh = window.innerHeight, box = s.r.getBoundingClientRect();
    var done = Math.max(0, Math.min(1, (vh * .35 - box.top) / Math.max(1, box.height - vh * .35)));
    s.aside.querySelector('.cw-meter i').style.width = Math.round(done * 100) + '%';
    var left = Math.ceil(s.words * (1 - done) / 220);
    s.aside.querySelector('.cw-left').textContent = done > .985 ? t('done') : t('left')(left);
    var cur = -1; s.heads.forEach(function (h, i) { if (h.getBoundingClientRect().top < vh * .4) cur = i; });
    [].forEach.call(s.btns, function (b, i) { b.setAttribute('aria-current', i === cur ? 'true' : 'false'); });
  }
  var ticking = false;
  window.addEventListener('scroll', function () { if (ticking) return; ticking = true; requestAnimationFrame(function () { ticking = false; track(); }); }, { passive:true, capture:true });

  // ---------- the preview note above the lesson ----------
  function chip(r) {
    var host = r.closest('.cp-lesson, .lesson'); if (!host) return;
    var closer = function (c) {
      var x = document.createElement('button'); x.type = 'button'; x.className = 'ghost cw-chip-x'; x.textContent = '×';
      x.setAttribute('aria-label', AR() ? 'إغلاق' : 'Close this note'); x.addEventListener('click', function () { set('cw-chip', 'x'); [].forEach.call(document.querySelectorAll('.cw-chip'), function (n) { n.remove(); }); });
      c.appendChild(x);
    };
    var parent = host.parentNode; if (!parent || parent.querySelector(':scope > .cw-chip') || host.querySelector(':scope > .cw-chip')) return;
    if (on || !root.classList.contains('cw-offer')) return;   // no note above the lesson for people already on this look
    if (get('cw-chip') === 'x') return;
    var c = document.createElement('div'); c.className = 'cw-chip';
    c.innerHTML = '<span>' + (on ? t('chipOn') : t('chipOff')) + '</span><button type="button"' + (on ? ' class="ghost"' : '') + '>' + (on ? t('back') : t('tryIt')) + '</button>';
    c.querySelector('button').addEventListener('click', function () { on = !on; set(KEY, on ? 'on' : 'off'); set(SEEN, '1'); location.reload(); });
    closer(c);
    if (!parent.matches('.cp-wrap, main.col')) { host.insertBefore(c, host.firstChild); return; }
    var ref = host.matches('.lesson') ? host : (parent.querySelector(':scope > .cp-thumb') || host);
    parent.insertBefore(c, ref);
  }

  // Painted background behind lessons (Dec 28 2026, Kyle's pick): /assets/lesson-scene.svg, an ink-wash scene with a moon
  // and a cherry branch. Its red is swapped for the course's own colour (--rd-acc) here, so each course gets its own.
  // ?scene=0 turns the painting off on this device, ?scene=1 turns it back on (localStorage "cw-scene").
  var SKEY = 'cw-scene', SCENE = '/assets/lesson-scene.svg?v=1', sceneSvg = null, sceneHex = '', sceneBusy = false;
  var sq = /[?&]scene=([01])\b/.exec(location.search);
  if (sq) set(SKEY, sq[1] === '1' ? 'on' : 'off');
  root.classList.toggle('cw-noscene', get(SKEY) === 'off');
  function hexOf(c) {
    try { var x = document.createElement('canvas').getContext('2d'); x.fillStyle = '#000'; x.fillStyle = c; return /^#[0-9a-f]{6}$/i.test(x.fillStyle) ? x.fillStyle : ''; } catch (e) { return ''; }
  }
  function darker(h, k) {
    return '#' + [1, 3, 5].map(function (i) { var v = Math.round(parseInt(h.substr(i, 2), 16) * k); return ('0' + v.toString(16)).slice(-2); }).join('');
  }
  function paint(doc, hex) {
    var svg = sceneSvg.replace(/#C8251D/gi, hex).replace(/#5a0f0b/gi, darker(hex, .42));
    doc.documentElement.style.setProperty('--cw-scene', 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")');
  }
  function scene(doc) {
    doc = doc || document;
    if (!on || root.classList.contains('cw-noscene') || !window.fetch) return;
    var host = doc.querySelector('.cp-lesson, .lesson, .card-body') || doc.body; if (!host) return;
    var hex = hexOf(getComputedStyle(host).getPropertyValue('--rd-acc').trim());
    if (!hex || (doc === document && hex === sceneHex)) return;
    if (sceneSvg) { if (doc === document) sceneHex = hex; paint(doc, hex); return; }
    if (sceneBusy) return; sceneBusy = true;
    fetch(SCENE).then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) {
      sceneBusy = false; if (!t) return; sceneSvg = t; scene(doc);
    }).catch(function () { sceneBusy = false; });
  }

  function enhance() {
    if (on) scene();
    lessonRoots().forEach(function (r) {
      chip(r);
      if (!on) return;
      dropCap(r); sideNotes(r); flipBars(r); inkRoutes(r);
      var main = r.closest('.cp-main') || r.closest('#cpMain') || r.closest('main');
      if (main && main.getBoundingClientRect().width >= 1640) rail(r);
    });
  }
  var timer = 0;
  function soon() { clearTimeout(timer); timer = setTimeout(enhance, 120); }
  function start() {
    enhance();
    new MutationObserver(function (list) {
      for (var i = 0; i < list.length; i++) {
        var n = list[i].target;
        if (n.nodeType === 1 && !(n.closest && n.closest('.cw-rail, .cw-flipbar, .cw-chip, canvas'))) { soon(); return; }
      }
    }).observe(document.body, { childList:true, subtree:true });
    window.addEventListener('resize', soon);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  // High-Ticket Sales shows each module page in a frame: hts.js calls this on the frame's document.
  window.CourseWide = {
    on: function () { return on; },
    frame: function (doc) {
      if (!on || !doc) return;
      doc.documentElement.classList.add('cw');
      [['/assets/fonts/cw-read.css?v=2'], ['/course-wide.css?v=29']].forEach(function (h) {
        var l = doc.createElement('link'); l.rel = 'stylesheet'; l.href = h[0]; doc.head.appendChild(l);
      });
    },
    frameLoaded: function (doc) {
      if (!on || !doc) return;
      scene(doc);
      [].forEach.call(doc.querySelectorAll('.card-body'), function (b) {
        var p = b.querySelector(':scope > p'); if (!p) return;
        var s = text(p);
        if (s.length >= 180 && /^[A-Za-z]/.test(s) && !p.closest('[lang="ar"], [dir="rtl"]')) p.classList.add('cw-drop');
      });
      [].forEach.call(doc.querySelectorAll('.card-body > :is(.callout, .relevance, .why, .plain)'), function (b) {
        if (b.classList.contains('cw-side') || text(b).length > 460 || b.querySelector('table, img, svg, video, button')) return;
        b.classList.add('cw-side'); besidePrevious(b);
      });
    }
  };
})();
