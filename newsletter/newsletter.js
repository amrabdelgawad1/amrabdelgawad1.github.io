// Newsletter: sign up with topics, read past issues, and change choices with the private link (#t=...).
(function(){
  'use strict';
  const C = window.TRACKER_CONFIG || {}, $ = id => document.getElementById(id);
  if (!$('nlForm')) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
  const NAME = { courses:'Courses', deals:'Deals', jobs:'Jobs' };
  async function rpc(name, args){
    const r = await fetch(C.supabaseUrl + '/rest/v1/rpc/' + name, { method:'POST', headers:{ apikey:C.supabaseKey, 'Content-Type':'application/json' }, body:JSON.stringify(args || {}) });
    const j = await r.json().catch(() => null);
    if (!r.ok) throw new Error(j && j.message || 'Please try again in a minute.');
    return j;
  }
  const started = new Date().toISOString();
  const day = s => new Date(s + 'T12:00:00Z').toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric', timeZone:'UTC' });
  const text = s => '<p>' + esc(s).replace(/\n{2,}/g, '</p><p>').replace(/\n/g, '<br>') + '</p>';
  rpc('newsletter_public').then(list => {
    const last = list[0];
    $('nlLast').innerHTML = last ? '<div class="wp-card"><h3>' + esc(last.title) + '</h3><p class="wp-hint">' + esc(day(last.on)) + '</p>' + text(last.body.length > 500 ? last.body.slice(0, 500) + '…' : last.body) + '</div>' : '<div class="wp-card"><p>No issue has gone out yet. Sign up and you’ll get the first one.</p></div>';
    $('nlAll').innerHTML = list.length ? list.map(i => '<details class="wp-card"><summary><b>' + esc(i.title) + '</b> · ' + esc(day(i.on)) + ' · ' + esc(NAME[i.topic] || '') + '</summary>' + text(i.body) + '</details>').join('') : '<p class="wp-hint">Nothing here yet.</p>';
  }).catch(() => { $('nlLast').innerHTML = '<p>This couldn’t load just now.</p>'; });
  const topics = f => [...f.querySelectorAll('input[name=t]:checked')].map(i => i.value);
  $('nlForm').addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target, say = t => { $('nlSay').textContent = t; }, b = f.querySelector('button'), email = f.elements.email.value.trim();
    if (!/^\S+@\S+\.\S{2,}$/.test(email)) return say('Please check your email.');
    if (!topics(f).length) return say('Pick at least one topic.');
    b.disabled = true; say('Saving…');
    try {
      const r = await rpc('newsletter_join', { p_email:email, p_name:f.elements.name.value.trim(), p_topics:topics(f), p_website:f.elements.website.value, p_started_at:started });
      if (window.pvSignup) window.pvSignup('signup');
      say('You’re on the list.');
      if (r && r.token) { const a = document.createElement('a'); a.href = '/newsletter/#t=' + r.token; a.textContent = ' Keep this private link to change your topics.'; $('nlSay').append(a); a.addEventListener('click', () => setTimeout(() => location.reload(), 50)); }
    } catch(err) { b.disabled = false; say(err.message); }
  });
  const m = location.hash.match(/t=([0-9a-f-]{36})/);
  if (m) rpc('newsletter_prefs_get', { p_token:m[1] }).then(p => {
    const box = $('nlPrefs'); box.hidden = false;
    if (!p.ok) { box.innerHTML = '<div class="wp-card"><p>This link isn’t active.</p></div>'; return; }
    $('nlJoin').hidden = true;
    box.innerHTML = '<div class="wp-card"><h2>Your choices</h2><form class="wp-form"><fieldset><legend>Send me</legend>' + Object.keys(NAME).map(k => '<label><input type="checkbox" name="t" value="' + k + '"' + (p.topics.includes(k) ? ' checked' : '') + '> ' + NAME[k] + '</label>').join('') +
      '</fieldset><label><input type="checkbox" name="off"' + (p.off ? ' checked' : '') + '> Stop all emails</label><p><button class="btn btn-primary" type="submit">Save</button> <span role="status"></span></p></form></div>';
    box.querySelector('form').addEventListener('submit', async e => {
      e.preventDefault(); const f = e.target, say = t => { f.querySelector('[role=status]').textContent = t; };
      try { await rpc('newsletter_prefs_save', { p_token:m[1], p_topics:topics(f), p_off:f.elements.off.checked }); say('Saved.'); } catch(err) { say(err.message); }
    });
  }).catch(() => {});
})();
