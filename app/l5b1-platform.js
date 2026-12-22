// Lane 5 batch 1: platform. P10 passkeys and the P9 test-copy banner.
//   Passkeys  Sign in with a fingerprint, face or device PIN, next to the password (never instead of it, so nobody can be
//             locked out). Supabase Auth does the checking; the portal's library is older than passkeys, so these few calls
//             go to the Auth API directly. Add or remove one in Settings > Sign-in. The sign-in screen shows the passkey button
//             only on a device where one was added. The authenticator code is still asked for afterwards where it was before.
//             Needs "Passkeys" switched on in the Supabase dashboard; until then the card says so.
//   Test copy A banner on any copy of the portal served from *.pages.dev, so it is never mistaken for the live site.
(function(){
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));

  if (/\.pages\.dev$/i.test(location.hostname)) {
    const b = document.createElement('p'); b.className = 'l5-staging'; b.setAttribute('role', 'note');
    b.textContent = 'Test copy of the portal. It uses the real database, so changes here are real.';
    document.body.insertBefore(b, document.body.firstChild);
  }

  const cfg = window.TRACKER_CONFIG || {}, FLAG = 'l5Passkey';
  const can = !!(window.PublicKeyCredential && navigator.credentials);
  const toBuf = s => { const b = atob(String(s).replace(/-/g, '+').replace(/_/g, '/')); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
  const toStr = buf => { let s = ''; new Uint8Array(buf).forEach(c => { s += String.fromCharCode(c); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const creds = list => (list || []).map(c => Object.assign({}, c, { id:toBuf(c.id) }));
  const createOptions = o => Object.assign({}, o, { challenge:toBuf(o.challenge), user:Object.assign({}, o.user, { id:toBuf(o.user.id) }), excludeCredentials:creds(o.excludeCredentials) });
  const getOptions = o => Object.assign({}, o, { challenge:toBuf(o.challenge), allowCredentials:creds(o.allowCredentials) });
  function toJson(c){
    const r = c.response, out = { id:c.id, rawId:toStr(c.rawId), type:c.type, response:{ clientDataJSON:toStr(r.clientDataJSON) }, clientExtensionResults:c.getClientExtensionResults ? c.getClientExtensionResults() : {} };
    if (c.authenticatorAttachment) out.authenticatorAttachment = c.authenticatorAttachment;
    if (r.attestationObject) { out.response.attestationObject = toStr(r.attestationObject); if (r.getTransports) out.response.transports = r.getTransports(); }
    if (r.authenticatorData) out.response.authenticatorData = toStr(r.authenticatorData);
    if (r.signature) out.response.signature = toStr(r.signature);
    if (r.userHandle) out.response.userHandle = toStr(r.userHandle);
    return out;
  }
  async function api(path, method, body, token){
    const h = { apikey:cfg.supabaseKey, 'Content-Type':'application/json' };
    if (token) h.Authorization = 'Bearer ' + token;
    const r = await fetch(cfg.supabaseUrl + '/auth/v1/passkeys' + path, { method, headers:h, body:body ? JSON.stringify(body) : undefined });
    const j = r.status === 204 ? null : await r.json().catch(() => null);
    if (!r.ok) { const e = new Error((j && (j.msg || j.message || j.error_description)) || 'error'); e.code = j && (j.error_code || j.code); e.status = r.status; throw e; }
    return j;
  }
  const db = () => window.TalentsApp && window.TalentsApp.db;
  const token = async () => { const s = db() && (await db().auth.getSession()).data.session; return s && s.access_token; };
  const off = e => e && (e.code === 'passkey_disabled' || e.status === 404 || /disabled|not enabled/i.test(e.message));
  const why = e => off(e) ? 'Passkeys are not switched on for this site yet.'
    : e && e.name === 'NotAllowedError' ? 'Cancelled, or it took too long. Try again.'
    : e && e.name === 'InvalidStateError' ? 'This device already has a passkey for your account.'
    : 'That didn’t work. Your password still works.';

  // ---------- Settings > Sign-in ----------
  async function drawCard(box){
    box.innerHTML = '<div class="set-head"><h3>Passkeys</h3><p class="note">Sign in with your fingerprint, face or device PIN. Your password keeps working.</p></div><div class="form narrow"><div class="l5-pklist"></div><button class="btn ghost" type="button" data-l5pk-add>Add a passkey on this device</button><p class="note l5-pkmsg" role="status"></p></div>';
    const msg = box.querySelector('.l5-pkmsg'), list = box.querySelector('.l5-pklist'), add = box.querySelector('[data-l5pk-add]');
    if (!can) { add.hidden = true; msg.textContent = 'This browser can’t use passkeys.'; return; }
    async function load(){
      try {
        const rows = await api('', 'GET', null, await token()) || [];
        const all = Array.isArray(rows) ? rows : rows.passkeys || [];
        if (!all.length) { try { localStorage.removeItem(FLAG); } catch(e) {} }
        list.innerHTML = all.map(p => '<div class="l5-pkrow"><span><b>' + esc(p.friendly_name || 'Passkey') + '</b><small>' + esc(new Date(p.created_at).toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric' })) + '</small></span><button type="button" class="btn ghost small" data-l5pk-del="' + esc(p.id) + '">Remove</button></div>').join('') || '<p class="note">No passkeys yet.</p>';
      } catch(e) { if (off(e)) add.hidden = true; msg.textContent = off(e) ? why(e) : 'Couldn’t load your passkeys.'; }
    }
    add.addEventListener('click', async () => {
      msg.textContent = ''; add.setAttribute('aria-busy', 'true');
      try {
        const t = await token(), s = await api('/registration/options', 'POST', {}, t);
        const c = await navigator.credentials.create({ publicKey:createOptions(s.options.publicKey || s.options) });
        await api('/registration/verify', 'POST', { challenge_id:s.challenge_id, credential:toJson(c) }, t);
        try { localStorage.setItem(FLAG, '1'); } catch(e) {}
        msg.textContent = 'Passkey added. Next time, use it on the sign-in screen.';
        await load();
      } catch(e) { msg.textContent = why(e); }
      add.removeAttribute('aria-busy');
    });
    list.addEventListener('click', async e => {
      const b = e.target.closest('[data-l5pk-del]'); if (!b) return;
      if (window.PortalUI && !(await window.PortalUI.confirm({ msg:'Remove this passkey? Your password keeps working.' }))) return;
      try { await api('/' + encodeURIComponent(b.dataset.l5pkDel), 'DELETE', null, await token()); msg.textContent = 'Passkey removed.'; await load(); }
      catch(err) { msg.textContent = why(err); }
    });
    await load();
  }
  const body = $('setBody');
  if (body) new MutationObserver(() => {
    if (!body.querySelector('#pwChange') || body.querySelector('.l5-pk')) return;
    const box = document.createElement('div'); box.className = 'l5-pk'; body.appendChild(box); drawCard(box);
  }).observe(body, { childList:true });

  // ---------- sign-in screen ----------
  const go = $('loginBtn'); let flag = false; try { flag = localStorage.getItem(FLAG) === '1'; } catch(e) {}
  if (go && can && flag) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ghost'; b.classList.add('l5-pkin'); b.textContent = 'Sign in with a passkey';
    go.insertAdjacentElement('afterend', b);
    b.addEventListener('click', async () => {
      const err = $('loginErr'); err.textContent = ''; b.setAttribute('aria-busy', 'true');
      try {
        const s = await api('/authentication/options', 'POST', { gotrue_meta_security:{} });
        const c = await navigator.credentials.get({ publicKey:getOptions(s.options.publicKey || s.options) });
        const j = await api('/authentication/verify', 'POST', { challenge_id:s.challenge_id, credential:toJson(c) });
        const ses = j.session || j;
        const r = await db().auth.setSession({ access_token:ses.access_token, refresh_token:ses.refresh_token });
        if (r.error) throw r.error;
        const keep = !$('keepIn') || $('keepIn').checked;
        try { localStorage.setItem('talents-keep', keep ? '1' : '0'); } catch(e) {}
        document.cookie = 'talents-alive=1; path=/; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : '');
        location.reload(); return;
      } catch(e) { err.textContent = why(e); }
      b.removeAttribute('aria-busy');
    });
  }
})();
