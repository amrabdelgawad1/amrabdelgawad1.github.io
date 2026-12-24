// Public events page: listed sessions, sign-up (saved for Amr to send the link by hand) and replays.
(function(){
  'use strict';
  const C = window.TRACKER_CONFIG || {}, next = document.getElementById('evNext'), past = document.getElementById('evPast');
  if (!next) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
  const at = iso => new Date(iso).toLocaleString('en-US', { weekday:'short', month:'short', day:'numeric', year:'numeric', hour:'numeric', minute:'2-digit', timeZoneName:'short' });
  async function rpc(name, args){
    const r = await fetch(C.supabaseUrl + '/rest/v1/rpc/' + name, { method:'POST', headers:{ apikey:C.supabaseKey, 'Content-Type':'application/json' }, body:JSON.stringify(args || {}) });
    const j = await r.json().catch(() => null);
    if (!r.ok) throw new Error(j && j.message || 'Please try again in a minute.');
    return j;
  }
  const started = new Date().toISOString();
  const form = e => '<form class="wp-form" data-ev="' + e.id + '" novalidate><div class="wp-row">' +
    '<label>Your name<input name="name" maxlength="80" autocomplete="name"></label>' +
    '<label>Your email<input name="email" type="email" maxlength="200" autocomplete="email" required></label></div>' +
    '<input name="website" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px">' +
    '<p class="wp-hint">I use your email only to send this session’s link. <a href="/privacy/">Privacy</a></p>' +
    '<p><button class="btn btn-primary" type="submit">Sign me up</button> <span role="status"></span></p></form>';
  const card = (e, body) => '<div class="wp-card"><h3>' + esc(e.title) + '</h3><p><b>' + esc(at(e.starts_at)) + '</b></p>' + (e.about ? '<p>' + esc(e.about).replace(/\n+/g, '<br>') + '</p>' : '') + body + '</div>';
  rpc('events_public').then(list => {
    const up = list.filter(e => !e.past), old = list.filter(e => e.past).reverse();
    next.innerHTML = up.length ? up.map(e => card(e, form(e))).join('') : '<div class="wp-card"><p>No session is on the calendar yet. <a href="/courses/free/">Take the free mini course</a> in the meantime.</p></div>';
    past.innerHTML = old.length ? old.map(e => card(e, e.replay ? '<p><a href="' + esc(e.replay) + '" target="_blank" rel="noopener">Watch the replay</a></p>' : '<p class="wp-hint">No replay for this one.</p>')).join('') : '<div class="wp-card"><p>No past sessions yet.</p></div>';
  }).catch(() => { next.innerHTML = '<p>This couldn’t load just now. Please try again in a minute.</p>'; past.innerHTML = ''; });
  next.addEventListener('submit', async ev => {
    ev.preventDefault();
    const f = ev.target, say = t => { f.querySelector('[role="status"]').textContent = t; }, b = f.querySelector('button');
    const email = f.elements.email.value.trim();
    if (!/^\S+@\S+\.\S{2,}$/.test(email)) return say('Please check your email.');
    b.disabled = true; say('Saving…');
    try {
      await rpc('event_signup', { p_event:+f.dataset.ev, p_email:email, p_name:f.elements.name.value.trim(), p_lang:'en', p_website:f.elements.website.value, p_started_at:started });
      say('You’re signed up. The link comes by email before the session.');
    } catch(err) { b.disabled = false; say(err.message); }
  });
})();
