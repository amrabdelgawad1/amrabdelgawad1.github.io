// Round 63 (S10): Visitor stats (Amr).
//   #visitorstats  Visits per day, top pages, top sources (utm source, otherwise the site they came from), campaigns, devices,
//                  and sign-ups. First-party only: /beacon.js on the public pages sends each page view to the page-beacon function,
//                  which keeps no IP and no cookie (only a daily salted hash to count a visitor once a day) and writes page_views.
//                  Sign-up totals come from the existing sign-up tables; the per-source split comes from the sign-up events the forms send.
//                  The older Visits page (#visits, fed by /stats.js into site_visits) stays as it was.
// Database: page_views (no direct access), visitor_stats(days) (owner only).
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, fmtDay, num, plural, card, empty, failed, opt, bar, widths } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;

  const FORMS = { signup:'Course sign-up requests', apply:'Job applications', buyers:'Buyers list', seller:'Seller leads' };
  const pageName = p => p === '/' ? 'Home page' : p;
  const srcName = s => s === '(direct)' ? 'Direct or unknown' : s ? s.charAt(0).toUpperCase() + s.slice(1) : 'Direct or unknown';
  const dayLabel = d => fmtDay(d + 'T12:00:00Z', { month:'short', day:'numeric' });

  const rows = (list, label, count, empt) => list.length ? '<div class="r63-rows">' + list.map(x => '<div class="r63-row"><span>' + esc(label(x)) + '</span>' + bar(+count(x), +count(list[0]) || 1) + '<b>' + num(+count(x)) + '</b></div>').join('') + '</div>' : empty(empt || 'Nothing yet.');

  V.visitorstats = { title:'Visitor stats', sec:'owner', async open(el, ok){
    const body = PX.page(el, 'Site and logs', 'Visitor stats', 'Who visits the public pages, where they come from and who signs up. No cookies, no IP saved, no outside scripts.');
    let days = 30;
    async function load(){
      const r = await safe(db().rpc('visitor_stats', { p_days:days }));
      if (!ok()) return;
      if (r.error || !r.data) { body.innerHTML = failed(r.error); return; }
      const s = r.data, list = s.days || [], max = Math.max(1, ...list.map(d => +d.visits));
      const totalSign = Object.values(s.signup_totals || {}).reduce((t, n) => t + (+n || 0), 0);
      const tile = (v, label, sub) => '<div class="px-tile"><b>' + v + '</b><span>' + esc(label) + '</span>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>';
      body.innerHTML =
        '<div class="px-tools r17-filters"><label class="sc-f"><span>Period</span><select id="vsDays">' + [7, 30, 90].map(n => opt(n, 'Last ' + n + ' days', n === days)).join('') + '</select></label></div>' +
        '<div class="px-tiles">' + tile(num(+s.visits), 'page views', 'since ' + esc(dayLabel(s.from))) + tile(num(+s.visitors), 'visitors', 'each counted once a day') +
          tile(num(totalSign), 'sign-ups', 'in the four sign-up tables') + '</div>' +
        card('Visits per day', 'page views', '<div class="r63-days" role="img" aria-label="Page views per day">' + list.map(d => '<span class="r63-day" title="' + esc(dayLabel(d.day) + ': ' + plural(+d.visits, 'page view') + ', ' + plural(+d.visitors, 'visitor')) + '"><i data-h="' + Math.round((+d.visits) / max * 100) + '"' + (+d.visits ? '' : ' class="is-zero"') + '></i></span>').join('') + '</div>' +
          '<div class="r63-axis"><span>' + esc(dayLabel(list[0].day)) + '</span><span>' + esc(dayLabel(list[list.length - 1].day)) + '</span></div>') +
        card('Top pages', 'page views', rows(s.pages || [], x => pageName(x.page), x => x.visits, 'No visits yet. Counting starts once the new counter is live on the public pages.')) +
        card('Top sources', 'page views', rows(s.sources || [], x => srcName(x.name), x => x.visits, 'No visits yet.')) +
        ((s.campaigns || []).length ? card('Campaigns', 'utm tags', PX.table(['Source', 'Medium', 'Campaign', 'Page views'], s.campaigns.map(c => PX.tr([esc(c.utm_source || ''), esc(c.utm_medium || ''), esc(c.utm_campaign || ''), num(+c.visits)])))) : '') +
        card('Devices', 'page views', rows(s.devices || [], x => ({ phone:'Phone', tablet:'Tablet', desktop:'Computer' }[x.name] || x.name), x => x.visits, 'No visits yet.')) +
        card('Sign-ups', 'last ' + days + ' days', PX.table(['Form', 'Saved in the table', 'With a known source'], Object.keys(FORMS).map(k => PX.tr([esc(FORMS[k]), num(+(s.signup_totals || {})[k] || 0), num((s.signup_sources || []).filter(x => x.form === k).reduce((t, x) => t + (+x.n), 0))]))) +
          '<h3 class="r17-h">Sign-ups per source</h3>' + ((s.signup_sources || []).length ? PX.table(['Source', 'Form', 'Sign-ups'], s.signup_sources.map(x => PX.tr([esc(srcName(x.name)), esc(FORMS[x.form] || x.form), num(+x.n)]))) : empty('No sign-ups with a known source yet.')) +
          '<p class="p-hint">The sign-up tables hold every sign-up, so their totals are exact. The source split only counts sign-ups sent after the counter went live, from people whose browser does not say Do Not Track.</p>') +
        '<p class="p-hint">Days are UTC days. A visitor is counted once per day (the code that tells visitors apart changes every day and the old ones are deleted), so the same person on two days counts twice. Do Not Track and Global Privacy Control are respected, and devices where you sign in to the portal are not counted. The older <a href="#visits">Visits page</a> keeps its own numbers.</p>';
      body.querySelectorAll('.r63-day i[data-h]').forEach(i => { i.style.height = i.dataset.h + '%'; });
      widths(body);
    }
    body.addEventListener('change', e => { if (e.target.id === 'vsDays') { days = +e.target.value || 30; load(); } });
    await load();
  }};
})();
