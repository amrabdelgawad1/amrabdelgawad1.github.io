// fin-b3: which script line each scored call used (#review), and the best performing lines (#scriptbuilder). Amr only.
// Database: call_script_lines (fin-b3 migration).
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { esc, safe, isOwner, card, empty, opt, table, tr } = PX;
  const db = () => PX.T().db;

  // Pure: average score of every line, best first. rows: [{ line, upload_id }], totals: { upload_id: total }.
  function rank(rows, totals){
    const by = {};
    rows.forEach(r => {
      const t = totals[r.upload_id], line = String(r.line || '').trim(); if (t == null || !line) return;
      const x = by[line.toLowerCase()] || (by[line.toLowerCase()] = { line, sum:0, calls:new Set(), best:0 });
      if (x.calls.has(r.upload_id)) return;
      x.calls.add(r.upload_id); x.sum += t; x.best = Math.max(x.best, t);
    });
    return Object.values(by).map(x => ({ line:x.line, calls:x.calls.size, avg:Math.round(x.sum / x.calls.size * 10) / 10, best:x.best }))
      .sort((a, b) => b.avg - a.avg || b.calls - a.calls);
  }
  const totalOf = s => s && Array.isArray(s.cats) && s.cats.length === 10 ? s.cats.reduce((a, b) => a + (+b || 0), 0) : null;
  window.FINB3 = { rank };

  // ---------- #review: on each call to score ----------
  let cache = null;   // { entries, rows } for one pass over the page
  async function load(){
    if (!cache) cache = Promise.all([safe(db().from('library_entries').select('id,title,kind').eq('active', true).order('kind').order('sort').limit(300)),
      safe(db().from('call_script_lines').select('id,upload_id,line').order('id').limit(2000))]);
    const [e, r] = await cache;
    return { entries:e.data || [], rows:r.data || [], error:r.error };
  }
  async function fill(box){
    const id = box.dataset.finb3, d = await load();
    if (!box.isConnected) return;
    if (d.error) { box.innerHTML = '<p class="rv-note">Script lines could not load. Open the page again.</p>'; return; }
    const mine = d.rows.filter(r => r.upload_id === id);
    box.innerHTML = '<p><b>Script lines used</b></p>' +
      (mine.length ? '<ul class="finb3-list">' + mine.map(r => '<li><span dir="auto">' + esc(r.line) + '</span> <button type="button" class="btn small ghost" data-finb3del="' + r.id + '">Remove</button></li>').join('') + '</ul>' : '') +
      '<label><span>From the library</span><select class="field" data-finb3pick><option value="">Pick a script or objection</option>' + d.entries.map(e => opt(e.id, e.title)).join('') + '</select></label>' +
      '<label><span>Or type the line</span><input class="field" type="text" maxlength="300" data-finb3text dir="auto"></label>' +
      '<button type="button" class="btn small ghost" data-finb3add>Add line</button> <span role="status" data-finb3msg></span>';
  }
  function placeReview(){
    const main = document.getElementById('reviewBody'); if (!main || main.closest('[hidden]')) return;
    main.querySelectorAll('.rv-card[data-id] .rv-snote').forEach(n => {
      const c = n.closest('.rv-card'); if (c.querySelector('[data-finb3]')) return;
      const box = document.createElement('div'); box.className = 'finb3'; box.dataset.finb3 = c.dataset.id;
      const at = c.querySelector('.rv-score'); at.parentNode.insertBefore(box, at.nextSibling);
      fill(box);
    });
  }
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-finb3add],[data-finb3del]'); if (!b || !isOwner()) return;
    const box = b.closest('[data-finb3]'), say = t => { const m = box.querySelector('[data-finb3msg]'); if (m) m.textContent = t; };
    let x;
    if (b.dataset.finb3del) x = await safe(db().from('call_script_lines').delete().eq('id', +b.dataset.finb3del));
    else {
      const sel = box.querySelector('[data-finb3pick]'), text = box.querySelector('[data-finb3text]').value.trim();
      if (!sel.value && !text) return say('Pick a script or type the line.');
      b.disabled = true;
      x = await safe(db().from('call_script_lines').insert({ upload_id:box.dataset.finb3, entry_id:text ? null : +sel.value, line:(text || sel.options[sel.selectedIndex].textContent).slice(0, 300) }));
      b.disabled = false;
    }
    if (x.error) return say(/duplicate|unique/i.test(x.error.message || '') ? 'That line is already on this call.' : 'Couldn’t save it. Try again.');
    cache = null; await fill(box);
  });

  // ---------- #scriptbuilder: the ranking ----------
  async function drawRank(box){
    const [r, u] = await Promise.all([safe(db().from('call_script_lines').select('upload_id,line').limit(2000)),
      safe(db().from('hub_uploads').select('id,score').eq('course', 'calls').not('score', 'is', null).limit(1000))]);
    if (!box.isConnected) return;
    if (r.error || u.error) { box.innerHTML = '<p class="p-card p-empty">Line scores could not load. Open the page again.</p>'; return; }
    const totals = {}; (u.data || []).forEach(x => { const t = totalOf(x.score); if (t != null) totals[x.id] = t; });
    const list = rank(r.data || [], totals);
    box.innerHTML = card('Best performing script lines', '', list.length
      ? '<p class="p-hint">From calls you scored, out of 50. A line used on one or two calls is only a first sign.</p>' +
        table(['Line', 'Average', 'Best', 'Calls'], list.slice(0, 20).map(x => tr(['<span dir="auto">' + esc(x.line) + '</span>', x.avg, x.best, x.calls])))
      : empty('No lines yet. When you score a call in the Review center, add the script line it used.'));
  }
  function placeRank(){
    const main = document.querySelector('#pView:not([hidden]) #pViewBody .l7s');
    if (!main || main.parentNode.querySelector('.finb3-rank') || main.querySelector('.p-loading, .px-loading')) return;
    const box = document.createElement('div'); box.className = 'finb3-rank';
    main.parentNode.insertBefore(box, main);
    drawRank(box);
  }

  const style = document.createElement('style');
  style.textContent = '.finb3{ margin:8px 0; } .finb3 label{ display:block; margin:6px 0; } .finb3 label span{ display:block; font-size:13px; } .finb3 .field{ width:100%; max-width:100%; box-sizing:border-box; } .finb3-list{ padding-inline-start:18px; overflow-wrap:anywhere; } .finb3 .btn, .finb3 .field{ min-height:40px; } .finb3-rank{ overflow-x:auto; }';
  document.head.appendChild(style);
  let timer = 0;
  new MutationObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!isOwner()) return;
      if (location.hash.startsWith('#review')) placeReview(); else cache = null;
      if (location.hash.startsWith('#scriptbuilder')) placeRank();
    }, 400);
  }).observe(document.body, { childList:true, subtree:true });
})();
