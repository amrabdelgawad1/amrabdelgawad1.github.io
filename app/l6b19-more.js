// Lane 6 batch 19 (Dec 23 2026). Database: appt_log (new), portal_calls_today() and library_calls() (both already live).
//   #apptrates   Amr only: appointment show rate, and appointment to contract rate by closer
//   #wallboard   adds today's numbers, large, for a second screen
//   #calllib     Amr only: chart of how often each objection is tagged
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { esc, safe, isOwner, card, empty, failed, bar, widths, table, tr } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => PX.T().db;
  const ar = s => document.documentElement.lang === 'ar' && window.AppLang && window.AppLang.AR[s] || s;
  const when = at => new Date(at).toLocaleString('en-US', { month:'short', day:'numeric', year:'numeric', hour:'numeric', minute:'2-digit', hour12:true });
  const n0 = v => (Number(v) || 0).toLocaleString('en-US');
  const pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '–';
  const field = (label, inner) => '<label class="l6-when"><span>' + label + '</span>' + inner + '</label>';
  const options = (list, on) => list.map(([v, t]) => '<option value="' + v + '"' + (v === on ? ' selected' : '') + '>' + t + '</option>').join('');

  // ---------- #apptrates ----------
  const OUT = [['booked', 'Booked'], ['held', 'Took place'], ['no_show', 'No show'], ['rescheduled', 'Rescheduled'], ['cancelled', 'Cancelled']];
  const PERIODS = [['30', 'Last 30 days'], ['90', 'Last 90 days'], ['365', 'Last 12 months'], ['0', 'All time']];
  const S = { days:'90' };
  V.apptrates = { title:'Appointment rates', sec:'owner', async open(el, ok){
    if (!isOwner()) { el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return; }
    const body = PX.page(el, 'Numbers', 'Appointment rates', 'Log each appointment and mark what happened. Show rate and contracts for each closer work themselves out.');
    let rows = [];
    const load = async () => { const r = await safe(db().from('appt_log').select('*').order('at', { ascending:false }).limit(1000)); rows = r.data || []; return r; };
    const stats = (title, key) => {
      const since = +S.days ? Date.now() - S.days * 864e5 : 0, by = {};
      rows.filter(x => new Date(x.at) >= since).forEach(x => { const k = x[key] || '', o = by[k] = by[k] || { n:0, held:0, miss:0, won:0 }; o.n++; if (x.outcome === 'held') o.held++; if (x.outcome === 'no_show') o.miss++; if (x.contract) o.won++; });
      const keys = Object.keys(by).sort((a, b) => by[b].n - by[a].n);
      return card(title, '', keys.length ? table(['Name', 'Logged', 'Took place', 'No show', 'Show rate', 'Contracts', 'Appointment to contract'], keys.map(k => { const o = by[k]; return tr([k ? '<b data-no-ar dir="auto">' + esc(k) + '</b>' : 'No name', n0(o.n), n0(o.held), n0(o.miss), pct(o.held, o.held + o.miss), n0(o.won), pct(o.won, o.held)]); })) : empty('Nothing logged in this period.'));
    };
    const draw = () => {
      const names = k => '<datalist id="l6dl-' + k + '">' + [...new Set(rows.map(x => x[k]).filter(Boolean))].map(v => '<option value="' + esc(v) + '">').join('') + '</datalist>';
      body.innerHTML = '<div class="l6-form">' + field('Period', '<select data-l6-days>' + options(PERIODS, S.days) + '</select>') + '</div>' + stats('By closer', 'closer') + stats('By who booked it', 'set_by') +
        '<p class="p-hint">Show rate is appointments that took place out of those that took place or were missed. Appointment to contract is contracts out of those that took place.</p>' +
        card('Add an appointment', '', '<form class="l6-form" data-l6-add>' + field('Date and time, your time', '<input type="datetime-local" name="at" required>') + field('Who or what property', '<input name="who" maxlength="200" required dir="auto">') + field('Booked by', '<input name="set_by" maxlength="120" list="l6dl-set_by" dir="auto">') + field('Closer', '<input name="closer" maxlength="120" list="l6dl-closer" dir="auto">') + names('set_by') + names('closer') + '<button type="submit" class="p-btn">Add</button></form>') +
        card('Appointments', rows.length ? '<span class="p-pill">' + rows.length + '</span>' : '', rows.length ? rows.slice(0, 100).map(a => '<div class="p-row l6-row"><span class="l6-grow"><b data-no-ar dir="auto">' + esc(a.who) + '</b><br><small>' + esc(when(a.at)) + (a.closer ? ' · <bdi data-no-ar>' + esc(a.closer) + '</bdi>' : '') + '</small></span><select data-l6-out="' + a.id + '" aria-label="Outcome">' + options(OUT, a.outcome) + '</select>' +
          (a.outcome === 'held' ? '<label class="l6-won"><input type="checkbox" data-l6-won="' + a.id + '"' + (a.contract ? ' checked' : '') + '> <span>Contract signed</span></label>' : '') + '<button type="button" class="p-btn is-ghost" data-l6-del="' + a.id + '">Delete</button></div>').join('') : empty('No appointments logged yet.')) +
        '<p class="p-hint" role="status" data-l6-msg></p>';
    };
    const say = s => { const m = body.querySelector('[data-l6-msg]'); if (m) m.textContent = ar(s); };
    const write = async p => { const r = await safe(p); if (r.error) return say('Couldn’t save it. Try again.'); await load(); if (ok()) { draw(); say('Saved.'); } };
    const first = await load(); if (!ok()) return;
    if (first.error) { body.innerHTML = failed(first.error); return; }
    draw();
    body.addEventListener('change', e => {
      const t = e.target, d = t.dataset;
      if ('l6Days' in d) { S.days = t.value; draw(); }
      else if (d.l6Out) write(db().from('appt_log').update(t.value === 'held' ? { outcome:t.value } : { outcome:t.value, contract:false }).eq('id', d.l6Out));
      else if (d.l6Won) write(db().from('appt_log').update({ contract:t.checked }).eq('id', d.l6Won));
    });
    body.addEventListener('submit', e => {
      e.preventDefault();
      const f = e.target.elements; if (!f.at.value || !f.who.value.trim()) return say('Fill in the form first.');
      write(db().from('appt_log').insert({ at:new Date(f.at.value).toISOString(), who:f.who.value.trim(), set_by:f.set_by.value.trim() || null, closer:f.closer.value.trim() || null }));
    });
    body.addEventListener('click', e => {
      const b = e.target.closest('[data-l6-del]'); if (b && window.confirm(ar('Delete this entry?'))) write(db().from('appt_log').delete().eq('id', b.dataset.l6Del));
    });
  } };

  // ---------- today's numbers on #wallboard ----------
  let numTimer = 0;
  const K = [['dials', 'Dials'], ['conversations', 'Conversations'], ['appointments', 'Appointments'], ['offers', 'Offers']];
  async function numbers(box){
    clearInterval(numTimer);
    box.innerHTML = '<section class="p-card l6-board"><div class="p-card-head"><h2>Numbers today</h2><button type="button" class="p-btn is-ghost">Full screen</button></div><div data-l6-nums></div></section>';
    const board = box.firstChild, host = board.querySelector('[data-l6-nums]');
    board.querySelector('button').addEventListener('click', () => { if (document.fullscreenElement) document.exitFullscreen(); else if (board.requestFullscreen) board.requestFullscreen().catch(() => {}); });
    const draw = async () => {
      if (!box.isConnected || !location.hash.startsWith('#wallboard')) { clearInterval(numTimer); return; }
      const r = await safe(db().rpc('portal_calls_today'));
      if (!box.isConnected) return;
      if (r.error) { clearInterval(numTimer); box.innerHTML = ''; return; }   // only Amr and managers with Live may read these
      const list = r.data || [];
      host.innerHTML = '<div class="l6-big">' + K.map(([k, t]) => '<div><b>' + n0(list.reduce((a, x) => a + Number(x[k] || 0), 0)) + '</b><span>' + t + '</span></div>').join('') + '</div>' +
        (list.length ? table(['Name', 'Dials', 'Conversations', 'Appointments', 'Offers'], list.map(x => tr(['<b data-no-ar>' + esc(x.name) + '</b>'].concat(K.map(([k]) => n0(x[k])))))) : empty('No calls yet today.')) + '<p class="p-hint">Cairo day. Refreshes every 30 seconds.</p>';
    };
    await draw();
    numTimer = setInterval(draw, 30000);
  }

  // ---------- objection chart on #calllib ----------
  async function objections(box){
    const [c, e] = await Promise.all([safe(db().rpc('library_calls')), safe(db().from('library_entries').select('id,title').eq('kind', 'objection'))]);
    if (!box.isConnected) return;
    if (c.error || e.error) { box.innerHTML = ''; return; }
    const name = new Map((e.data || []).map(x => [x.id, x.title]));
    const draw = days => {
      const since = days ? Date.now() - days * 864e5 : 0, calls = (c.data || []).filter(x => new Date(x.created_at) >= since && (x.objections || []).length), by = {};
      calls.forEach(x => x.objections.forEach(o => { by[o] = (by[o] || 0) + 1; }));
      const keys = Object.keys(by).sort((a, b) => by[b] - by[a]).slice(0, 15), max = Math.max(1, ...Object.values(by));
      box.innerHTML = card('How often each objection comes up', '', '<div class="l6-form">' + field('Period', '<select data-l6-ob>' + options(PERIODS, String(days)) + '</select>') + '</div>' +
        (keys.length ? keys.map(k => '<div class="p-row l6-bar"><span data-no-ar dir="auto">' + esc(name.get(+k) || 'Objection') + '</span>' + bar(by[k], max) + '<b>' + n0(by[k]) + '</b></div>').join('') + '<p class="p-hint"><span>Calls with objections tagged:</span> ' + n0(calls.length) + ' · <span>Only tagged calls count.</span></p>' : empty('No tagged objections in this period.')));
      widths(box);
      box.querySelector('[data-l6-ob]').addEventListener('change', ev => draw(+ev.target.value));
    };
    draw(90);
  }

  function place(){
    const page = location.hash.split('/')[0];
    const run = page === '#wallboard' ? [numbers, 'l6-numbox'] : page === '#calllib' && isOwner() ? [objections, 'l6-objbox'] : null; if (!run) return;
    const view = document.querySelector('#pView:not([hidden]) #pViewBody'); if (!view || view.querySelector('.p-loading, .px-loading')) return;
    const wrap = view.querySelector('.p-wrap');
    if (!wrap || !wrap.children.length || wrap.querySelector('.' + run[1])) return;
    const box = document.createElement('div'); box.className = run[1]; wrap.appendChild(box); run[0](box);
  }
  let timer = 0;
  new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(place, 600); }).observe(document.body, { childList:true, subtree:true });
})();
