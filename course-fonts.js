// The owner's heading and body font for this course (portal page #coursefonts, table course_fonts). Only self-hosted
// fonts, added as a constructed stylesheet so the strict /course/ page allows it. Arabic text and the reader's
// "Easy-read font" keep their own fonts.
(function(){
  'use strict';
  const FILES = { 'Inter':'f-8ab7be80', 'Bricolage Grotesque':'f-8ab7be80', 'Instrument Serif':'f-8ab7be80', 'Big Shoulders Display':'f-8ab7be80',
    'Barlow':'f-7d01085d', 'Barlow Condensed':'f-7d01085d', 'Bodoni Moda':'f-7d01085d', 'DM Serif Display':'f-6402da59' };
  const m = /^\/app\/([a-z0-9]+)\//.exec(location.pathname);
  const course = /^\/course\//.test(location.pathname) ? 're' : m ? ({ course:'mkt', psychology:'psy', dispo:'dsp' }[m[1]] || m[1]) : '';
  const cfg = window.TRACKER_CONFIG;
  if (!course || !cfg || !window.CSSStyleSheet || !('adoptedStyleSheets' in document)) return;
  const KEY = 'cfont1:' + course, scope = 'html:not([lang="ar"]):not([dir="rtl"]):not(.rc-f)';
  let sheet = null;
  function apply(row){
    const h = row && FILES[row.heading] ? row.heading : '', b = row && FILES[row.body] ? row.body : '';
    if (!sheet) { if (!h && !b) return; sheet = new CSSStyleSheet(); document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]; }
    new Set([h, b].filter(Boolean).map(n => FILES[n])).forEach(file => {
      const href = '/assets/fonts/' + file + '.css';
      if (!document.querySelector('link[href="' + href + '"]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; document.head.appendChild(l); }
    });
    sheet.replaceSync(
      (b ? scope + ' body, ' + scope + ' body :is(p, li, td, th, button, input, textarea, select){font-family:"' + b + '", system-ui, sans-serif !important}' : '') +
      (h ? scope + ' body :is(h1, h2, h3, h4, .display, .sect, .cp-h1){font-family:"' + h + '", "' + (b || 'Inter') + '", sans-serif !important}' : ''));
  }
  try { apply(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch (e) {}
  fetch(cfg.supabaseUrl + '/rest/v1/course_fonts?select=heading,body&course=eq.' + encodeURIComponent(course), { headers:{ apikey:cfg.supabaseKey } })
    .then(r => r.ok ? r.json() : null).then(rows => {
      if (!rows) return;
      try { if (rows[0]) localStorage.setItem(KEY, JSON.stringify(rows[0])); else localStorage.removeItem(KEY); } catch (e) {}
      apply(rows[0] || null);
    }).catch(() => {});
})();
