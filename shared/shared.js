// The public side of an Atlas share link: asks the database for the one chat behind the token and shows it as text.
(function(){
  'use strict';
  const ar = /^ar\b/i.test(navigator.language || '');
  const T = ar ? { title:'محادثة مشتركة', you:'السؤال', ends:'للقراءة فقط. ينتهي الرابط في {}.', gone:'هذا الرابط لم يعد يعمل.', fail:'تعذّر فتح المحادثة. حاول مرة أخرى بعد قليل.', loading:'جارٍ فتح المحادثة…' }
    : { title:'Shared chat', you:'Question', ends:'Read only. This link ends {}.', gone:'This link doesn’t work any more.', fail:'Couldn’t open the chat. Try again in a minute.', loading:'Opening the chat…' };
  if (ar) { document.documentElement.lang = 'ar'; document.documentElement.dir = 'rtl'; }
  const $ = id => document.getElementById(id), note = t => { $('shNote').textContent = t; };
  document.title = T.title; $('shTitle').textContent = T.title; note(T.loading);
  const el = (tag, text) => { const e = document.createElement(tag); e.textContent = text; e.dir = 'auto'; return e; };
  async function load(){
    const token = (/^#t=([0-9a-f]{64})$/.exec(location.hash) || [])[1], cfg = window.TRACKER_CONFIG || {};
    $('shList').textContent = '';
    if (!token) return note(T.gone);
    const key = cfg.supabaseKey || cfg.supabaseAnonKey;
    try {
      const r = await fetch(cfg.supabaseUrl + '/rest/v1/rpc/atlas_share_read', { method:'POST', headers:{ apikey:key, Authorization:'Bearer ' + key, 'Content-Type':'application/json' }, body:JSON.stringify({ p_token:token }) });
      if (!r.ok) return note(T.fail);
      const d = await r.json();
      if (!d) return note(T.gone);
      $('shTitle').textContent = d.title; $('shTitle').dir = 'auto';
      note(T.ends.replace('{}', new Date(d.expires_at).toLocaleString(ar ? 'ar-EG' : 'en-US', { month:'short', day:'numeric', year:'numeric', hour:'numeric', minute:'2-digit', hour12:true })));
      d.messages.forEach(m => {
        const li = document.createElement('li'); if (m.role === 'user') li.className = 'is-user';
        li.append(el('b', m.role === 'user' ? T.you : 'Atlas'), el('div', m.text)); $('shList').appendChild(li);
      });
    } catch (e) { note(T.fail); }
  }
  addEventListener('hashchange', load);
  load();
})();
