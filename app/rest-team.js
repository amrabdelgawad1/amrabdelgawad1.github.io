// Lane "rest" (Dec 24 2026).
//   #bulkinvite   Amr only: many logins from a CSV. Each gets a sign-in link to hand over; nothing is emailed or sent.
//   #signinrules  Amr only: require two-step sign-in for managers (Amr's own data already needs it in the database).
// Runs for managers too: with the rule on and no authenticator app, every page leads to #twostep until one is added.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner, card, empty, failed, pill, table, tr } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const ar = s => document.documentElement.lang === 'ar' && window.AppLang && window.AppLang.AR[s] || s;
  const owner = el => isOwner() || (el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>', false);

  // ---------- CSV ----------
  function csv(text){
    const rows = []; let row = [], cell = '', q = false;
    const s = String(text).replace(/^\uFEFF/, '');
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (q) { if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"') q = true;
      else if (c === ',' || c === ';' || c === '\t') { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(r => r.some(x => x.trim()));
  }
  const MAX = 25;
  function check(text, members){
    let rows = csv(text);
    if (rows.length && !rows[0].some(x => x.includes('@'))) rows = rows.slice(1);   // header line
    const have = new Set(members.map(m => String(m.email || '').toLowerCase())), seen = new Set();
    let ready = 0;
    return rows.map(r => {
      const at = r.findIndex(x => x.includes('@'));
      const email = at < 0 ? '' : r[at].trim().toLowerCase(), name = String(r.find((x, i) => i !== at && x.trim()) || '').trim().replace(/\s+/g, ' ');
      let why = '';
      if (name.length < 2) why = 'No full name';
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) why = 'Not a valid email';
      else if (have.has(email)) why = 'Already on the team';
      else if (seen.has(email)) why = 'Listed twice';
      else if (ready >= MAX) why = 'Over the limit for one run';
      if (!why) { ready++; seen.add(email); }
      return { name, email, why };
    });
  }
  const cell = v => { let s = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };

  V.bulkinvite = { title:'Invite from a CSV', sec:'owner', async open(el, ok){
    if (!owner(el)) return;
    const body = PX.page(el, 'People', 'Invite from a CSV', 'Make several logins at once. You get a sign-in link for each person to send yourself. Nothing is emailed.');
    const [c, m] = await Promise.all([safe(db().from('companies').select('id,name').order('name')), safe(db().from('members').select('email').limit(2000))]);
    if (!ok()) return;
    if (m.error) { body.innerHTML = failed(m.error); return; }
    const cos = c.data || [];
    let list = [], done = [], running = false, text = '', co = '', msg = '';
    function draw(){
      const ready = list.filter(x => !x.why);
      body.innerHTML = card('The list', '', '<p class="p-hint">One person per line: name, email. Up to 25 in one run.</p><form class="px-form" data-read>' +
          '<label><span>CSV file</span><input type="file" accept=".csv,text/csv" data-file></label>' +
          '<label><span>Or paste it here</span><textarea name="text" rows="6" dir="ltr">' + esc(text) + '</textarea></label>' +
          '<label><span>Client</span><select name="co"><option value="">No client</option>' + cos.map(x => '<option data-no-ar value="' + x.id + '"' + (String(x.id) === co ? ' selected' : '') + '>' + esc(x.name) + '</option>').join('') + '</select></label>' +
          '<button type="submit" class="p-btn"' + (running ? ' disabled' : '') + '>Check the list</button></form><p class="p-hint" role="status">' + esc(msg) + '</p>') +
        (list.length ? card('Check before making logins', String(ready.length), table(['Name', 'Email', 'Status'], list.map(x => tr(['<bdi data-no-ar>' + esc(x.name) + '</bdi>', '<bdi data-no-ar dir="ltr">' + esc(x.email) + '</bdi>', x.why ? pill(x.why, 'no') : pill('Ready', 'ok')]))) +
          (ready.length ? '<p><button type="button" class="p-btn" data-go' + (running ? ' disabled' : '') + '><span>Make logins</span> (' + ready.length + ')</button></p>' : '')) : '') +
        (done.length ? card('Sign-in links', String(done.filter(x => x.link).length), done.map((x, i) => '<div class="p-row"><span><b data-no-ar>' + esc(x.name) + '</b><br><small data-no-ar dir="ltr">' + esc(x.email) + '</small></span>' +
            (x.link ? '<button type="button" class="p-btn is-ghost" data-copy="' + i + '">Copy link</button>' : pill('Failed', 'no') + ' <small dir="auto">' + esc(x.error) + '</small>') + '</div>').join('') +
          '<p class="p-hint">Each link signs straight into that account, works once and expires in 24 hours. Send it only to that person. The list is gone when you leave this page.</p>' +
          '<p><button type="button" class="p-btn is-ghost" data-save>Download links as CSV</button></p>') : '');
    }
    body.addEventListener('change', async e => {
      if (!e.target.matches('[data-file]') || !e.target.files[0]) return;
      if (e.target.files[0].size > 200000) { msg = 'That file is too large.'; return draw(); }
      text = await e.target.files[0].text(); draw();
    });
    body.addEventListener('submit', e => {
      e.preventDefault(); if (running) return;
      text = e.target.elements.text.value; co = e.target.elements.co.value;
      list = check(text, m.data || []); msg = list.length ? '' : 'Nothing to read. Add a line with a name and an email.'; draw();
    });
    body.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b || b.type === 'submit') return;
      if (b.dataset.copy) { try { await navigator.clipboard.writeText(done[+b.dataset.copy].link); msg = 'Copied.'; } catch(x) { msg = 'Couldn’t copy. Download the CSV instead.'; } return draw(); }
      if (b.hasAttribute('data-save')) {
        const out = [['name', 'email', 'link']].concat(done.filter(x => x.link).map(x => [x.name, x.email, x.link])).map(r => r.map(cell).join(',')).join('\r\n');
        const a = document.createElement('a'), url = URL.createObjectURL(new Blob(['\uFEFF' + out], { type:'text/csv' }));
        a.href = url; a.download = 'sign-in-links.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000); return;
      }
      if (!b.hasAttribute('data-go') || running) return;
      const ready = list.filter(x => !x.why);
      if (!window.confirm(ar('Make these logins? Each becomes a team account. If an email already has a course account, that account joins the team.'))) return;
      running = true; done = [];
      for (const x of ready) {
        if (!ok()) return;
        msg = x.email; draw();
        const r = await T().callAccess({ action:'invite', name:x.name, email:x.email, company_id:co ? +co : null, via:'whatsapp' });
        done.push({ name:x.name, email:x.email, link:r.link, error:r.error || '' });
        if (r.link) (m.data || (m.data = [])).push({ email:x.email });
      }
      running = false; list = []; msg = ''; if (ok()) draw();
    });
    draw();
  } };

  // ---------- #signinrules ----------
  V.signinrules = { title:'Two-step requirement', sec:'owner', async open(el, ok){
    if (!owner(el)) return;
    const body = PX.page(el, 'Security', 'Two-step requirement', 'Require a 6-digit authenticator code for owners and managers.');
    async function load(msg){
      const [r, s] = await Promise.all([safe(db().from('rest_signin_rules').select('require_mfa').eq('id', 1).maybeSingle()), safe(db().rpc('rest_mfa_status'))]);
      if (!ok()) return;
      if (r.error) { body.innerHTML = failed(r.error); return; }
      const on = !!(r.data && r.data.require_mfa), people = s.data || [];
      body.innerHTML = card('You', pill('Required', 'ok'), '<p>Your owner data already opens only after the authenticator code. This cannot be switched off here.</p>') +
        card('Managers', on ? pill('Required', 'ok') : pill('Not required', 'plain'),
          '<p>When required, a manager without an authenticator app is taken to the setup page and cannot use other pages until it is added. This is checked by the portal pages.</p>' +
          (people.length ? people.map(p => '<div class="p-row"><b data-no-ar>' + esc(p.name) + '</b>' + (p.has_app ? pill('Has an app', 'ok') : pill('No app yet', 'no')) + '</div>').join('') : empty('No managers yet.')) +
          '<p><button type="button" class="p-btn" data-set="' + (on ? '' : '1') + '">' + (on ? 'Stop requiring it' : 'Require it for managers') + '</button></p><p class="p-hint" role="status">' + esc(msg || '') + '</p>');
    }
    body.addEventListener('click', async e => {
      const b = e.target.closest('[data-set]'); if (!b) return;
      b.disabled = true;
      const r = await safe(db().from('rest_signin_rules').update({ require_mfa:!!b.dataset.set, updated_at:new Date().toISOString() }).eq('id', 1));
      load(r.error ? 'Couldn’t save it. Try again.' : 'Saved.');
    });
    await load();
  } };

  // ---------- the requirement itself ----------
  let uid = null, must = false;
  const open = ['twostep', 'account'];
  function gate(){
    if (!must) return;
    if (open.includes(location.hash.slice(1).split('/')[0])) return;
    location.replace('#twostep');
    if (T().toast) T().toast('Set up two-step sign-in to continue.');
  }
  async function watch(){
    let t; try { t = T(); } catch(e) { return; }
    if (!t || !t.user || !t.role) { uid = null; must = false; return; }
    const manager = t.role !== 'owner' && t.me && t.me.role === 'manager';
    if (!manager) { must = false; return; }
    if (uid === t.user.id && !must) return;
    uid = t.user.id;
    const r = await safe(db().from('rest_signin_rules').select('require_mfa').eq('id', 1).maybeSingle());
    if (r.error || !r.data || !r.data.require_mfa) { must = false; return; }
    const f = await safe(db().auth.mfa.listFactors());
    must = !f.error && !(((f.data && f.data.totp) || []).some(x => x.status === 'verified'));
    gate();
  }
  window.addEventListener('hashchange', () => { if (must) watch(); });
  setInterval(watch, 4000);
})();
