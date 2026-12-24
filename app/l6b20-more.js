// Lane 6 batch 20: #automations (Amr only). Days of the week and a daily run limit for each rule, and what each run saw.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { esc, safe, isOwner, card, empty } = PX;
  const db = () => PX.T().db;
  const ALL = [0, 1, 2, 3, 4, 5, 6], DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const when = d => new Date(d).toLocaleString('en-US', { weekday:'short', month:'short', day:'numeric', hour:'numeric', minute:'2-digit', hour12:true, timeZone:'Africa/Cairo' });

  async function draw(box){
    const [r, l, u] = await Promise.all([
      safe(db().from('automation_rules').select('id,name,is_on').order('id')),
      safe(db().from('automation_rule_limits').select('rule_id,days,daily_max,held')),
      safe(db().from('automation_runs').select('id,rule_id,at,event_label').order('at', { ascending:false }).limit(20))]);
    if (!box.isConnected) return;
    if (r.error || l.error || u.error) { box.innerHTML = '<p class="p-card p-empty">Rule limits could not load. Open the page again.</p>'; return; }
    const ids = (u.data || []).map(x => x.id);
    const d = ids.length ? await safe(db().from('automation_run_data').select('run_id,data').in('run_id', ids)) : { data:[] };
    if (!box.isConnected) return;
    const lim = {}, saw = {}, name = {};
    (l.data || []).forEach(x => { lim[x.rule_id] = x; });
    (d.data || []).forEach(x => { saw[x.run_id] = x.data; });
    const rules = (r.data || []).map(x => {
      name[x.id] = x.name;
      const m = lim[x.id] || { days:ALL, daily_max:null, held:null };
      return '<form class="l6b20-rule" data-l6b20="' + x.id + '"><p><b>' + esc(x.name) + '</b> ' +
        (m.held === 'day' ? '<span class="p-pill is-plain">Off today by its days</span>' : m.held === 'limit' ? '<span class="p-pill is-plain">Off until tomorrow, limit reached</span>' : '') + '</p>' +
        '<div class="l6b20-days">' + DAYS.map((n, i) => '<label><input type="checkbox" value="' + i + '"' + (m.days.includes(i) ? ' checked' : '') + '> <span>' + n + '</span></label>').join('') + '</div>' +
        '<div class="l6b20-max"><label><span>Most runs in one day (empty for no limit)</span><input type="number" name="max" min="1" max="500" value="' + esc(m.daily_max || '') + '"></label>' +
        '<button type="submit" class="p-btn is-ghost">Save</button></div></form>';
    }).join('');
    const runs = (u.data || []).map(x => '<details class="l6b20-run"><summary><b>' + esc(name[x.rule_id] || 'A removed rule') + '</b> <small>' + esc(when(x.at)) + '</small></summary><p>' + esc(x.event_label || '') + '</p>' +
      (saw[x.id] ? '<dl>' + Object.entries(saw[x.id]).filter(([k, v]) => !['key', 'kind', 'person_id', 'link', 'label', 'at'].includes(k) && v !== '' && v != null)
        .map(([k, v]) => '<dt><code>{' + esc(k) + '}</code></dt><dd>' + esc(v) + '</dd>').join('') + '</dl>' : '<p class="p-hint">No data was kept for this run.</p>') + '</details>').join('');
    box.innerHTML = '<details class="p-card"><summary><b>Rule days and daily limit</b></summary>' +
      '<p class="p-hint">Days follow Cairo time. A rule outside its days, or at its limit, is switched off and comes back by itself within 5 minutes of being allowed. A rule you switched off yourself stays off.</p>' +
      (rules || empty('No rules yet.')) + '<p class="p-hint" role="status"></p></details>' +
      '<details class="p-card"><summary><b>What each run saw</b></summary>' + (runs || empty('No runs yet.')) + '</details>';
    box.onsubmit = async e => {
      e.preventDefault();
      const f = e.target.closest('[data-l6b20]'); if (!f) return;
      const say = t => { const p = box.querySelector('[role=status]'); if (p) p.textContent = t; };
      const id = +f.dataset.l6b20, days = [...f.querySelectorAll('input[type=checkbox]:checked')].map(x => +x.value);
      const max = f.elements.max.value === '' ? null : +f.elements.max.value;
      if (!days.length) return say('Pick at least one day, or switch the rule off.');
      const row = { days, daily_max:max, updated_at:new Date().toISOString() };
      const w = await safe(lim[id] ? db().from('automation_rule_limits').update(row).eq('rule_id', id) : db().from('automation_rule_limits').insert(Object.assign({ rule_id:id }, row)));
      if (w.error) return say('Couldn’t save it. Try again.');
      const s = await safe(db().rpc('automation_limits_sync'));
      if (s.error) return say('Saved. It takes effect within 5 minutes.');
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    };
  }
  function place(){
    if (!isOwner() || !location.hash.startsWith('#automations')) return;
    const main = document.querySelector('#pView:not([hidden]) #pViewBody #r38Body');
    if (!main || main.parentNode.querySelector('.l6b20-box') || main.querySelector('.p-loading, .px-loading')) return;
    const box = document.createElement('div'); box.className = 'l6b20-box';
    main.parentNode.insertBefore(box, main);
    draw(box);
  }
  let timer = 0;
  new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(place, 400); }).observe(document.body, { childList:true, subtree:true });
})();
