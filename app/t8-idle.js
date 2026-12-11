// T8 of the Portal Master Feature Plan (Dec 11 2026): still-here check, owner side.
// A card under Live now turns the check on or off and sets the rule: how many quiet minutes before "Still working?",
// how long the question waits, and what pauses (from the end of the wait, or from the last activity). It also lists the
// last week's automatic pauses. The check itself runs on each team member's clock in app.js (checkIdle).
// Database: idle_check_settings (one row; everyone signed in reads it, only the owner changes it), idle_pauses (log).
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, plural, card, failed, pill, f, opt, table, tr } = PX;
  const db = () => T().db;
  const toast = t => { if (T().toast) T().toast(t); };
  const IDLE = [10, 15, 20, 30, 45, 60, 90, 120], GRACE = [2, 3, 5, 10, 15];
  const RULES = { prompt:'Pause when the wait runs out (quiet minutes before the question still count)', last:'Pause from the last activity (quiet minutes are taken off)' };
  const when = s => { try { const d = new Date(s); return d.toLocaleDateString('en-US', { weekday:'short', month:'short', day:'numeric' }) + ', ' + d.toLocaleTimeString('en-US', { hour:'numeric', minute:'2-digit' }); } catch(e) { return ''; } };
  const mins = s => Math.round((Number(s) || 0) / 60);
  const W = {};
  function mount(){
    const page = document.getElementById('pLive');
    if (!page || page.hidden || T().role !== 'owner') return;
    let box = page.querySelector('.t8-box');
    if (!box) { box = document.createElement('div'); box.className = 't8-box'; page.appendChild(box); box.addEventListener('click', onClick); }
    W.box = box; load().then(draw);
  }
  async function load(){
    const since = new Date(Date.now() - 7 * 864e5).toISOString();
    const [s, p, m] = await Promise.all([safe(db().from('idle_check_settings').select('enabled,idle_min,grace_min,pause_from').eq('id', 1).maybeSingle()),
      safe(db().from('idle_pauses').select('user_id,paused_at,idle_min,cut_seconds').gte('created_at', since).order('paused_at', { ascending:false }).limit(200)),
      safe(db().from('members').select('user_id,name'))]);
    W.err = s.error || null; W.s = s.data || { enabled:false, idle_min:30, grace_min:5, pause_from:'prompt' };
    W.p = p.data || []; W.names = {}; (m.data || []).forEach(x => W.names[x.user_id] = x.name);
  }
  function draw(){
    if (!W.box) return;
    const s = W.s, on = !!s.enabled, sel = (list, v, key) => '<select data-t8' + key + '>' + list.map(n => opt(String(n), n + ' minutes', String(n) === String(v))).join('') + '</select>';
    const rows = W.p.slice(0, 10).map(r => tr([esc(W.names[r.user_id] || 'Team member'), esc(when(r.paused_at)), esc(r.cut_seconds ? mins(r.cut_seconds) + ' min taken off' : 'none taken off')]));
    W.box.innerHTML = card('Still-here check', on ? 'on' : 'off', W.err ? failed(W.err) :
      '<div class="cb-row">' + (on ? pill('On', 'ok') + '<span>' + esc('After ' + s.idle_min + ' quiet minutes the clock asks “Still working?” and pauses ' + s.grace_min + ' minutes later with no answer.') + '</span>'
        : pill('Off', 'plain') + '<span>Clocks never pause on their own.</span>') + '</div>' +
      '<div class="cb-row t8-row">' + f('Ask after', sel(IDLE, s.idle_min, 'idle')) + f('Wait for an answer', sel(GRACE, s.grace_min, 'grace')) +
        f('What pauses', '<select data-t8rule>' + Object.keys(RULES).map(k => opt(k, RULES[k], k === s.pause_from)).join('') + '</select>') + '</div>' +
      '<div class="cb-row"><button class="p-btn is-ghost" type="button" data-t8save>Save rule</button><button class="p-btn' + (on ? ' is-ghost' : '') + '" type="button" data-t8on>' + (on ? 'Turn the check off' : 'Turn the check on') + '</button></div>' +
      '<p class="p-hint">Activity is a mouse move, key, tap or scroll on any portal page, on any of their devices. Work done only in other apps or tabs doesn’t count, so set the minutes with calls in mind. Pausing changes paid hours.</p>' +
      '<h3 class="t8-h">Automatic pauses in the last 7 days: ' + W.p.length + '</h3>' +
      (rows.length ? table(['Who', 'Paused at', 'Time taken off'], rows) : '<p class="p-empty">None.</p>'));
  }
  async function save(patch, msg){
    const r = await safe(db().from('idle_check_settings').update(Object.assign({ updated_at: new Date().toISOString() }, patch)).eq('id', 1).select('enabled,idle_min,grace_min,pause_from').maybeSingle());
    if (r.error || !r.data) { toast('Not saved: ' + ((r.error && r.error.message) || 'only the owner can change this')); return; }
    W.s = r.data; draw(); toast(msg);
  }
  function rule(){
    const v = k => W.box.querySelector('[data-t8' + k + ']');
    return { idle_min: Number(v('idle').value), grace_min: Number(v('grace').value), pause_from: v('rule').value };
  }
  function onClick(e){
    if (e.target.closest('[data-t8save]')) return save(rule(), 'Rule saved.');
    if (e.target.closest('[data-t8on]')) { const on = !W.s.enabled; return save(Object.assign(rule(), { enabled: on }), on ? 'Still-here check turned on.' : 'Still-here check turned off.'); }
  }
  const page = document.getElementById('pLive');
  if (page) new MutationObserver(mount).observe(page, { attributes:true, attributeFilter:['hidden'] });
  mount();
})();
