// Lane 3 batch 12: role builder (#accesssets, Amr only). His own access setups join the Quick setup buttons on
// Invite and access (and the hire form), through the same list those pages already read (window.PeopleAccess.templates).
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, card, empty, failed, f, opt, errText, isOwner } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const BASE = [['course', 'Acquisitions course'], ['deals', 'Deal CRM and calculators'], ['mkt', 'Marketing course'], ['psy', 'Psychology course'],
    ['dsp', 'Dispositions course'], ['own', 'Own Deals course'], ['cold', 'Cold Calling course'], ['lead', 'Lead Management course'], ['hts', 'High-Ticket Sales course']];
  const keys = () => BASE.concat((window.EXTRA_COURSES || []).map(c => [c.key, c.switchName]), [['voice', 'Amr Voice Studio']]);
  const nameOf = k => (keys().find(x => x[0] === k) || [k, k])[1];
  const summary = s => (s.role === 'manager' ? 'Manager' : 'Agent') + ': ' + (s.keys.map(nameOf).join(', ') || 'no courses or tools');

  // Put the saved setups next to the built-in ones
  function share(rows){
    const list = window.PeopleAccess && window.PeopleAccess.templates; if (!list) return;
    for (let i = list.length - 1; i >= 0; i--) if (list[i].custom) list.splice(i, 1);
    rows.forEach(s => list.push({ id:'set' + Number(s.id), custom:true, name:s.name, sub:summary(s), role:s.role, ticks:s.keys.slice(), tap:!!s.tap, mfa:!!s.mfa, rem:!!s.remember }));
  }
  async function load(){
    const r = await safe(db().from('access_sets').select('*').order('name'));
    if (!r.error) share(r.data || []);
    return r;
  }
  const first = () => { if (isOwner && isOwner()) load(); };
  document.addEventListener('talents-signed-in', first);
  if (T() && T().user) first();

  V.accesssets = { title:'Role builder', sec:'owner', async open(el, ok){
    const body = PX.page(el, 'People', 'Role builder', 'Your own access setups. They show under Quick setup on Invite and access.');
    const r = await load(); if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    const rows = r.data || [], reload = () => V.accesssets.open(el, ok);
    const box = (name, label, on) => '<label class="l3s-check"><input type="checkbox" name="' + name + '"' + (on ? ' checked' : '') + '> <span>' + esc(label) + '</span></label>';
    body.innerHTML =
      card('Saved setups', String(rows.length), rows.length ? rows.map(s => '<div class="l3s-item"><b dir="auto">' + esc(s.name) + '</b><br><small>' + esc(summary(s)) + '</small><br><button type="button" class="p-btn is-ghost" data-del="' + Number(s.id) + '">Delete</button></div>').join('') : empty('No setups of your own yet.')) +
      card('New setup', '', '<form class="px-form" novalidate>' + f('Name', '<input type="text" name="name" maxlength="40" dir="auto">') +
        f('Role', '<select name="role">' + opt('agent', 'Agent', true) + opt('manager', 'Manager') + '</select>') +
        '<fieldset class="px-wide l3s-keys"><legend>Courses and tools</legend>' + keys().map(k => box('k_' + k[0], k[1])).join('') + '</fieldset>' +
        '<fieldset class="px-wide l3s-keys"><legend>Settings</legend>' + box('mfa', 'Ask for an authenticator code for Deal tools', true) + box('remember', 'Can keep the Deal CRM unlocked on their device', true) + box('tap', 'Counts calls as they go') + '</fieldset>' +
        '<button class="p-btn" type="submit">Save setup</button><p class="p-empty px-wide" data-msg role="status"></p></form>') +
      '<p class="p-hint">Saving under a name you already used replaces that setup. A setup changes nothing for anyone until you pick it on a person and save.</p>';
    const fm = body.querySelector('form'), say = t => { fm.querySelector('[data-msg]').textContent = t; };
    fm.addEventListener('submit', async e => {
      e.preventDefault();
      const el2 = n => fm.elements[n], name = el2('name').value.trim(), b = fm.querySelector('[type=submit]');
      if (name.length < 2) return say('Give the setup a name.');
      b.disabled = true; say('Saving…');
      const x = await safe(db().from('access_sets').upsert({ name, role:el2('role').value, keys:keys().map(k => k[0]).filter(k => el2('k_' + k).checked),
        mfa:el2('mfa').checked, remember:el2('remember').checked, tap:el2('tap').checked }, { onConflict:'name' }));
      b.disabled = false;
      if (x.error) return say(errText(x, 'Couldn’t save. Try again.'));
      reload();
    });
    body.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', async () => {
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Sure?'; return; }
      b.disabled = true;
      const x = await safe(db().from('access_sets').delete().eq('id', +b.dataset.del));
      if (x.error) { b.disabled = false; say(errText(x, 'Couldn’t delete. Try again.')); } else reload();
    }));
  }};
})();
