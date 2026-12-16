// Round LT1 (Dec 15 2026): Learning Hub additions, chained onto the hooks hub.js and r66-hub.js already use.
//   44  Watch trailer on a course card, when Amr has pasted a trailer link (Study tools, Course trailers). Opens in a new tab;
//       course cards are links themselves, so the trailer is a span with its own click handler, not a nested link.
//   45  Your study week: minutes studied this week and a link to Study tools (/app/#studytools).
// Database: learn_trailers (read by everyone signed in), lt_my_stats().
(function(){
  'use strict';
  const H = window.LearnHub; if (!H) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const prev = { load:H.load, cardExtra:H.cardExtra, afterGridHtml:H.afterGridHtml };
  const call = (f, ...a) => { try { return typeof f === 'function' ? (f(...a) || '') : ''; } catch(e) { console.warn('lt-hub', e); return ''; } };
  let trailers = {}, week = null;
  const hm = m => { m = Math.max(0, Math.round(+m || 0)); const h = Math.floor(m / 60), r = m % 60; return h ? h + ' h' + (r ? ' ' + r + ' min' : '') : r + ' min'; };

  H.load = async function(){
    const own = (async () => {
      if (window.HUB_TEST || !H.db) return;
      const [t, s] = await Promise.all([H.db.from('learn_trailers').select('course,video_url').then(x => x, () => ({})), H.db.rpc('lt_my_stats').then(x => x, () => ({}))]);
      (t.data || []).forEach(r => { if (/^https:\/\//.test(r.video_url || '')) trailers[r.course] = r.video_url; });
      if (s.data) {
        const today = s.data.today, d = new Date(today + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - 6);
        const from = d.toISOString().slice(0, 10);
        week = (s.data.minutes || []).filter(r => r.day >= from).reduce((a, r) => a + (+r.m || 0), 0);
      }
    })().catch(e => console.warn('lt-hub load', e));
    await Promise.all([own, prev.load ? Promise.resolve(call(prev.load)) : null]);
  };

  H.cardExtra = function(c, ok, p){
    const url = trailers[c.id];
    return call(prev.cardExtra, c, ok, p) + (url ? `<span class="lt-trailer" role="link" tabindex="0" data-trailer="${esc(url)}" aria-label="Watch the ${esc(c.title)} trailer (opens in a new tab)">▶ Watch trailer</span>` : '');
  };

  H.afterGridHtml = function(){
    const mine = H.COURSES && H.COURSES.some(H.canOpen);
    return call(prev.afterGridHtml) + (mine ? `<section aria-label="Study tools"><div class="lh-tools">
      <a class="lh-tool" href="/app/#studytools"><span class="lh-ic"><svg viewBox="0 0 24 24"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/></svg></span>
        <span><b>Study tools</b><small>${week != null ? esc(hm(week)) + ' studied in the last 7 days · ' : ''}placement test, flashcards, glossary, badges, live sessions, office hours, peer review</small></span></a>
    </div></section>` : '');
  };

  // a trailer opens in a new tab and keeps the card's own link from firing
  const open = e => {
    const t = e.target.closest && e.target.closest('[data-trailer]'); if (!t) return;
    if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault(); e.stopPropagation();
    const url = t.getAttribute('data-trailer'); if (/^https:\/\//.test(url)) window.open(url, '_blank', 'noopener');
  };
  document.addEventListener('click', open, true);
  document.addEventListener('keydown', open, true);
  const st = document.createElement('style');
  st.textContent = '.lt-trailer{display:inline-flex;align-items:center;gap:6px;align-self:flex-start;min-height:36px;margin-top:8px;padding:6px 12px;border-radius:99px;border:1px solid currentColor;font-size:14px;font-weight:600;cursor:pointer;opacity:.9}.lt-trailer:hover,.lt-trailer:focus-visible{opacity:1;outline:2px solid currentColor;outline-offset:2px}';
  document.head.appendChild(st);
})();
