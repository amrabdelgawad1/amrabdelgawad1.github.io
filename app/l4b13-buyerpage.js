// Lane 4 batch 13 (Dec 23 2026): the next buyer webinar on the private buyer page (/buyer/#t=TOKEN).
// The link is the sign-in: every function checks it in the database. All text is added with textContent.
(function(){
  'use strict';
  const cfg = window.TRACKER_CONFIG || {};
  const main = document.getElementById('wpMain');
  if (!main || !cfg.supabaseUrl) return;
  const token = () => (new URLSearchParams(location.hash.slice(1)).get('t') || '').replace(/[^A-Za-z0-9_-]/g, '');
  const rpc = (name, body) => fetch(cfg.supabaseUrl + '/rest/v1/rpc/' + name, { method:'POST', headers:{ apikey:cfg.supabaseKey, 'Content-Type':'application/json' }, body:JSON.stringify(body) }).then(r => r.ok ? r.json() : null).catch(() => null);
  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const card = make('div', 'wp-card wp-form'); card.id = 'l4Webinar'; card.hidden = true; main.after(card);
  let asked = '';

  function draw(w){
    card.textContent = '';
    const d = new Date(w.starts_at);
    card.append(make('h2', '', 'Next buyer webinar'), make('h3', '', w.title),
      make('p', '', d.toLocaleString('en-US', { weekday:'long', month:'long', day:'numeric', hour:'numeric', minute:'2-digit', hour12:true, timeZoneName:'short' })));
    if (w.agenda) { const a = make('p', 'wp-hint', w.agenda); a.style.whiteSpace = 'pre-line'; card.append(a); }
    if (/^https:\/\//.test(w.link || '')) { const p = make('p'), a = make('a', 'btn btn-primary', 'Join the meeting'); a.href = w.link; a.target = '_blank'; a.rel = 'noopener noreferrer'; p.append(a); card.append(p); }
    const p = make('p'), msg = make('span', 'wp-hint', w.coming === true ? 'You said you are coming.' : w.coming === false ? 'You said you cannot come.' : '');
    msg.setAttribute('role', 'status');
    [['I am coming', true], ['I cannot come', false]].forEach(([label, coming]) => {
      const b = make('button', 'btn btn-ghost btn-sm', label); b.type = 'button'; b.setAttribute('aria-pressed', String(w.coming === coming));
      b.addEventListener('click', async () => {
        b.disabled = true;
        const r = await rpc('l4_buyer_webinar_rsvp', { p_token:token(), p_id:w.id, p_coming:coming });
        b.disabled = false;
        if (r && r.ok) load(); else msg.textContent = 'Not sent. Please try again later.';
      });
      p.append(b, ' ');
    });
    p.append(msg); card.append(p);
  }
  async function load(){
    const t = token(); asked = t;
    if (!t) { card.hidden = true; return; }
    const r = await rpc('l4_buyer_webinar_get', { p_token:t });
    if (asked !== t) return;
    if (!r || !r.ok || !r.webinar) { card.hidden = true; return; }
    card.hidden = false; draw(r.webinar);
  }
  window.addEventListener('hashchange', load);
  load();
})();
