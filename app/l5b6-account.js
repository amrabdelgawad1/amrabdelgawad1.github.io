// Lane 5 batch 6: #twostep, two-step sign-in with an authenticator app for anyone with a login (Supabase TOTP).
// Sign-in already asks for the code once an account has an app (app.js route()).
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, safe, esc, card, pill, fmtDay, failed } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const mfa = () => T().db.auth.mfa;
  const day = s => s ? fmtDay(s, { month:'short', day:'numeric', year:'numeric' }) : '';
  const appName = f => /^(Cash|Portal|Deal tools) \S+$/.test(f.friendly_name || '') || !f.friendly_name ? 'Authenticator app' : f.friendly_name;

  V.twostep = { title:'Two-step sign-in', sec:'everyone', async open(el, ok){
    const body = PX.page(el, 'Account', 'Two-step sign-in', 'After your password, the portal asks for a 6-digit code from an app on your phone. A stolen password alone is then not enough.');
    let apps = [], adding = null, msg = '';
    async function load(){
      const r = await safe(mfa().listFactors());
      if (!ok()) return;
      if (r.error) { body.innerHTML = failed(r.error); return; }
      apps = ((r.data && r.data.totp) || []).filter(x => x.status === 'verified');
      draw();
    }
    function draw(){
      const owner = T().role === 'owner';
      body.innerHTML =
        card('Your authenticator apps', apps.length ? 'on' : 'off',
          (apps.length ? '<p>' + pill('On', 'ok') + ' <span>Sign-in asks for a code.</span></p>' : '<p>' + pill('Off', 'plain') + ' <span>Sign-in asks for your password or link only.</span></p>') +
          apps.map(a => '<div class="p-row"><span><b>' + esc(appName(a)) + '</b><br><small><span>Added</span> ' + esc(day(a.created_at)) + '</small></span>' +
            (owner && apps.length < 2 ? '<small>Add a second app before removing this one.</small>' : '<button type="button" class="p-btn is-ghost" data-rm="' + esc(a.id) + '">Remove</button>') + '</div>').join('') +
          (adding ? '' : '<p><button type="button" class="p-btn" id="l5Add">' + (apps.length ? 'Add a spare app' : 'Set up two-step sign-in') + '</button></p>') +
          '<p class="p-hint" role="status">' + esc(msg) + '</p>') +
        (adding ? card('Add the app', '',
          '<ol class="l5-steps"><li>Open Google Authenticator, Microsoft Authenticator, Authy or 1Password on your phone.</li><li>Scan this picture, or type the key below it into the app.</li><li>Type the 6-digit code the app shows.</li></ol>' +
          '<img class="l5-qr" alt="Authenticator QR code" src="' + esc(adding.qr) + '"><p class="l5-key" translate="no">' + esc(adding.secret) + '</p>' +
          '<form id="l5Code" class="px-form" novalidate><label><span>6-digit code</span><input inputmode="numeric" autocomplete="one-time-code" maxlength="6" name="code"></label>' +
          '<div class="wk-row"><button class="p-btn" type="submit">Turn it on</button><button class="p-btn is-ghost" type="button" id="l5Cancel">Cancel</button></div></form>') : '') +
        card('Good to know', '', '<p class="p-hint">Keep a spare app on a second device. If you lose your only one, Amr has to remove it from the sign-in service for you. Turning this on can sign your other devices out.</p>' +
          '<p class="p-hint"><a href="#home">Back to home</a></p>');
    }
    body.addEventListener('click', async e => {
      if (e.target.id === 'l5Add') {
        e.target.disabled = true; msg = '';
        const all = await safe(mfa().listFactors());
        for (const x of ((all.data && all.data.all) || []).filter(x => x.status !== 'verified' && /^Portal /.test(x.friendly_name || ''))) await safe(mfa().unenroll({ factorId:x.id }));
        const r = await safe(mfa().enroll({ factorType:'totp', friendlyName:['Portal', Date.now().toString(36)].join(' ') }));
        if (r.error || !r.data) msg = 'Couldn’t start it. Try again in a minute.';
        else adding = { id:r.data.id, qr:r.data.totp.qr_code, secret:r.data.totp.secret };
        draw(); return;
      }
      if (e.target.id === 'l5Cancel') { await safe(mfa().unenroll({ factorId:adding.id })); adding = null; msg = ''; return load(); }
      const rm = e.target.closest('[data-rm]');
      if (rm) {
        if (rm.dataset.sure !== '1') { rm.dataset.sure = '1'; rm.textContent = 'Sure? Remove'; return; }
        rm.disabled = true;
        const r = await safe(mfa().unenroll({ factorId:rm.dataset.rm }));
        msg = r.error ? 'Couldn’t remove it. Sign in again with a code, then try.' : 'Removed.';
        return load();
      }
    });
    body.addEventListener('submit', async e => {
      if (e.target.id !== 'l5Code') return;
      e.preventDefault();
      const code = String(e.target.elements.code.value).replace(/\D/g, '');
      const say = t => { e.target.querySelector('.l5-err') && e.target.querySelector('.l5-err').remove(); e.target.insertAdjacentHTML('beforeend', '<p class="l5-err" role="alert">' + esc(t) + '</p>'); };
      if (code.length !== 6) return say('Enter the 6-digit code from your app.');
      const r = await safe(mfa().challengeAndVerify({ factorId:adding.id, code }));
      if (r.error) return say('That code didn’t work. Codes change every 30 seconds, so try the one showing now.');
      adding = null; msg = 'Two-step sign-in is on.';
      load();
    });
    await load();
  }};
})();
