// Lane 5 batch 7, owner only: #deadpages, public website pages nobody opened in 60 days.
// Pages come from /sitemap.xml; visits from site_visits (owner reads).
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, safe, esc, card, empty, failed, plural, fmtDay } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const DAYS = 60, STEP = 1000, MAX = 30000;
  const norm = p => { let s = String(p || '').split(/[?#]/)[0].replace(/^https?:\/\/[^/]+/, '').replace(/index\.html$/, ''); if (!s.startsWith('/')) s = '/' + s; if (!/\.[a-z0-9]+$/i.test(s) && !s.endsWith('/')) s += '/'; return s; };

  V.deadpages = { title:'Unopened pages', sec:'owner', async open(el, ok){
    const body = PX.page(el, 'Site', 'Unopened pages', 'Public website pages nobody opened in the last 60 days. Visits from your own signed-in devices are not counted, and portal pages are not included.');
    const since = new Date(Date.now() - DAYS * 864e5).toISOString();
    let pages;
    try {
      const xml = await (await fetch('/sitemap.xml')).text();
      pages = [...new Set([...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map(m => norm(m[1])))];
    } catch(e) { pages = []; }
    if (!ok()) return;
    if (!pages.length) { body.innerHTML = card('Pages', '', empty('Couldn’t read the list of website pages. Try again.')); return; }
    const seen = new Set();
    let at = 0, error = null, first = null;
    for (; at < MAX; at += STEP) {
      const r = await safe(T().db.from('site_visits').select('path,at').gte('at', since).order('at', { ascending:false }).range(at, at + STEP - 1));
      if (!ok()) return;
      if (r.error) { error = r.error; break; }
      (r.data || []).forEach(x => { seen.add(norm(x.path)); first = x.at; });
      if ((r.data || []).length < STEP) break;
    }
    if (error) { body.innerHTML = failed(error); return; }
    const dead = pages.filter(p => !seen.has(p)).sort();
    const partial = first && Date.now() - Date.parse(first) < (DAYS - 7) * 864e5;
    body.innerHTML = card('Not opened', plural(dead.length, 'page'),
      (partial ? '<p class="p-hint"><span>Visits are only on record since</span> ' + esc(fmtDay(first, { month:'short', day:'numeric', year:'numeric' })) + '. <span>Some of these pages may just be new.</span></p>' : '') +
      (dead.length ? dead.map(p => '<div class="p-row"><a href="' + esc(p) + '" target="_blank" rel="noopener" translate="no">' + esc(p) + '</a></div>').join('') : empty(first ? 'Every page was opened.' : 'No visits on record yet.'))) +
      '<p class="p-hint"><span>Pages checked:</span> ' + pages.length + ' · <a href="#visitorstats">Visitor stats</a></p>';
  }};
})();
