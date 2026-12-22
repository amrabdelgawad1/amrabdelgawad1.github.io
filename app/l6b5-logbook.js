// Lane 6 batch 5 (Dec 22 2026), Me area (Amr only): #logbook, the history of the Work log.
//   summaries by week and month, search by vendor, client or keyword, and every saved report draft with a copy button.
// Reads me_work_log and me_report_drafts. Nothing here changes them.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { esc, safe, isOwner, fmtDay, fmtTime, card, empty, failed } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => PX.T().db;
  const date = iso => new Date(iso + 'T12:00:00Z');
  const addDays = (iso, n) => { const d = date(iso); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const monday = iso => addDays(iso, -((date(iso).getUTCDay() + 6) % 7));
  const day = d => fmtDay(d, { weekday:'short', month:'short', day:'numeric', year:'numeric' });
  const TABS = [['summary', 'Summaries'], ['search', 'Search'], ['drafts', 'Report drafts']];
  const ST = { done:'Done', progress:'In progress', planned:'Planned', pending:'Pending' };
  const KIND = { morning:'Morning plan', midday:'Midday', eod:'End of day' };

  async function all(table, cols){
    let out = [];
    for (let from = 0; from < 10000; from += 1000) {
      const r = await safe(db().from(table).select(cols).order('day', { ascending:false }).order('id').range(from, from + 999));
      if (r.error) return r;
      out = out.concat(r.data || []);
      if ((r.data || []).length < 1000) break;
    }
    return { data:out };
  }
  const line = x => (x.grp ? x.grp + ': ' : '') + x.text;
  const item = x => '<div class="p-row l6-row"><span class="l6-grow">' + (x.grp ? '<b>' + esc(x.grp) + ':</b> ' : '') + esc(x.text) + '<br><small>' + esc(day(x.day)) + ' · <span>' + esc(ST[x.status] || x.status) + '</span></small></span></div>';

  V.logbook = { title:'Work log history', sec:'owner', async open(el, ok){
    if (!isOwner()) { el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return; }
    const part = location.hash.split('/')[1];
    const tab = TABS.some(t => t[0] === part) ? part : 'summary';
    const body = PX.page(el, 'Me', 'Work log history', 'What you did, week by week and month by month, and every report draft you saved.');
    const r = tab === 'drafts' ? await all('me_report_drafts', 'id,day,kind,body,saved_at') : await all('me_work_log', 'id,day,text,grp,status,carried_on');
    if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    const list = r.data || [];
    let by = 'week', texts = [];
    const nav = '<nav class="l6-tabs" aria-label="Sections">' + TABS.map(t => '<a class="p-btn' + (t[0] === tab ? '' : ' is-ghost') + '" href="#logbook/' + t[0] + '">' + t[1] + '</a>').join('') + '<a class="p-btn is-ghost" href="#worklog">Work log</a></nav>';
    const copy = text => '<button type="button" class="p-btn is-ghost" data-l6-copy="' + (texts.push(text) - 1) + '">Copy</button>';

    function summaries(){
      const groups = new Map();
      // A task carried to a later day is counted once, on the day it was carried to
      list.filter(x => !x.carried_on).forEach(x => { const k = by === 'week' ? monday(x.day) : x.day.slice(0, 7); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(x); });
      return '<div class="l6-chips"><button type="button" class="p-btn' + (by === 'week' ? '' : ' is-ghost') + '" data-l6-by="week">By week</button><button type="button" class="p-btn' + (by === 'month' ? '' : ' is-ghost') + '" data-l6-by="month">By month</button></div>' +
        (groups.size ? [...groups].slice(0, 60).map(([k, l], i) => {
          const name = by === 'week' ? fmtDay(k, { month:'short', day:'numeric' }) + ' – ' + fmtDay(addDays(k, 6), { month:'short', day:'numeric', year:'numeric' }) : fmtDay(k + '-01', { month:'long', year:'numeric' });
          const vendors = {}; l.forEach(x => { if (x.grp) vendors[x.grp] = (vendors[x.grp] || 0) + 1; });
          const top = Object.entries(vendors).sort((a, b) => b[1] - a[1]).slice(0, 5);
          const counts = Object.keys(ST).map(s => [s, l.filter(x => x.status === s).length]).filter(c => c[1]);
          const text = name + '\n\n' + counts.map(c => ST[c[0]] + ':\n' + l.filter(x => x.status === c[0]).map(x => '• ' + line(x)).join('\n')).join('\n\n');
          return card(name, '<span>' + new Set(l.map(x => x.day)).size + ' <span>work days</span></span>',
            '<p>' + counts.map(c => '<span class="p-pill is-plain"><span>' + ST[c[0]] + '</span> ' + c[1] + '</span>').join(' ') + '</p>' +
            (top.length ? '<p class="p-hint">' + top.map(v => esc(v[0]) + ' (' + v[1] + ')').join(' · ') + '</p>' : '') +
            '<details' + (i ? '' : ' open') + '><summary>Tasks</summary>' + l.map(item).join('') + '</details><div class="l6-chips">' + copy(text) + '</div>');
        }).join('') : empty('Nothing logged yet.'));
    }
    function search(){
      return '<input type="search" class="l6-search" data-l6-q aria-label="Vendor, client or keyword" placeholder="Vendor, client or keyword" maxlength="120"><div data-l6-hits>' + hits('') + '</div>';
    }
    function hits(text){
      const words = text.toLowerCase().split(/\s+/).filter(Boolean);
      const l = list.filter(x => words.every(w => line(x).toLowerCase().includes(w)));
      return card(words.length ? 'Matches' : 'Latest tasks', '<b>' + l.length + '</b>', l.length ? l.slice(0, 100).map(item).join('') + (l.length > 100 ? '<p class="p-hint">Showing the newest 100. Add a word to narrow it.</p>' : '') : empty('Nothing matches.'));
    }
    function drafts(){
      return list.length ? list.slice(0, 200).map((x, i) => '<details class="p-card"' + (i ? '' : ' open') + '><summary><b>' + esc(day(x.day)) + '</b> <span>' + esc(KIND[x.kind] || x.kind) + '</span></summary><p class="l6-pre">' + esc(x.body) + '</p><p class="p-hint"><span>Saved</span> ' + esc(fmtTime(x.saved_at)) + '</p>' + copy(x.body) + '</details>').join('') : empty('No saved drafts yet. Save one on the Work log page.');
    }
    function draw(){ texts = []; body.innerHTML = nav + '<p class="p-hint" role="status" data-l6-msg></p>' + ({ summary:summaries, search, drafts })[tab](); }
    draw();
    body.addEventListener('input', e => { if (e.target.matches('[data-l6-q]')) body.querySelector('[data-l6-hits]').innerHTML = hits(e.target.value); });
    body.addEventListener('click', async e => {
      const b = e.target.closest('[data-l6-by]'); if (b) { by = b.dataset.l6By; draw(); return; }
      const c = e.target.closest('[data-l6-copy]'); if (!c) return;
      const msg = body.querySelector('[data-l6-msg]');
      try { await navigator.clipboard.writeText(texts[+c.dataset.l6Copy]); msg.textContent = 'Copied.'; c.textContent = 'Copied.'; setTimeout(() => { if (c.isConnected) c.textContent = 'Copy'; }, 2000); }
      catch(x) { msg.textContent = 'Couldn’t copy. Select the text and copy it yourself.'; msg.scrollIntoView({ block:'nearest' }); }
    });
  } };

  // ---------- a way in from the Work log page ----------
  new MutationObserver(() => {
    if (!isOwner() || !/^#worklog/.test(location.hash)) return;
    const wrap = document.querySelector('#pView:not([hidden]) #pViewBody .px-body');
    if (!wrap || wrap.querySelector('.l6-hist') || !wrap.children.length) return;
    const nav = document.createElement('div'); nav.className = 'l6-hist'; nav.classList.add('l6-chips');
    nav.innerHTML = '<a class="p-btn is-ghost" href="#logbook">Summaries, search and saved drafts</a>';
    wrap.prepend(nav);
  }).observe(document.body, { childList:true, subtree:true });
})();
