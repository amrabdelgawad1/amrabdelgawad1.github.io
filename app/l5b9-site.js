// Lane 5 batch 9: #usage (opens per page and person, unopened portal pages), #privacy, #services (costs, secret
// names, Worker health), #theme (accent colour), #shots (screenshots sent with a problem report). Also counts page
// opens, applies the accent colour and adds the screenshot box to "Report a problem or idea".
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, safe, esc, card, table, tr, opt, f, num, empty, failed, plural, pill, fmtDay } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const toast = t => { if (T().toast) T().toast(t); };
  const day = s => s ? fmtDay(s, { month:'short', day:'numeric', year:'numeric' }) : '';
  const signedIn = () => !!(T().user && (T().role === 'owner' || T().role === 'member'));

  // ---------- count opens ----------
  let last = '';
  function touch(){
    if (!signedIn() || document.hidden) return;
    const p = location.hash.slice(1).split('/')[0] || (T().role === 'owner' ? 'admin' : 'home');
    if (p === last || !/^[a-z0-9-]{1,40}$/.test(p)) return;
    last = p; safe(db().rpc('usage_touch', { p_page:p }));
  }
  window.addEventListener('hashchange', touch);

  // ---------- accent colour ----------
  const HEX = /^#[0-9a-f]{6}$/i;
  function paint(c){
    const s = document.documentElement.style;
    ['--p-accent', '--accent', '--accent2'].forEach(v => HEX.test(c || '') ? s.setProperty(v, c) : s.removeProperty(v));
    try { if (HEX.test(c || '')) localStorage.setItem('l5.accent', c); else localStorage.removeItem('l5.accent'); } catch(e) {}
  }
  try { const c = localStorage.getItem('l5.accent'); if (c) paint(c); } catch(e) {}
  let loaded = false;
  const start = async () => {
    if (!signedIn()) return;
    touch();
    if (loaded) return;
    loaded = true;
    const r = await safe(db().from('portal_theme').select('accent').eq('id', 1).maybeSingle());
    if (!r.error) paint(r.data && r.data.accent);
  };
  document.addEventListener('talents-signed-in', () => setTimeout(start, 500));
  setTimeout(start, 2500);

  // ---------- screenshot with a problem report ----------
  async function shrink(file){
    const img = await createImageBitmap(file), k = Math.min(1, 1280 / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return new Promise(res => c.toBlob(res, 'image/jpeg', 0.75));
  }
  async function send(file, note){
    try {
      const blob = await shrink(file), path = T().user.id + '/' + Date.now() + '.jpg';
      const up = await db().storage.from('feedback-shots').upload(path, blob, { contentType:'image/jpeg' });
      if (up.error) throw up.error;
      const r = await safe(db().from('feedback_shots').insert({ path, page:location.hash.slice(0, 80), note:note.slice(0, 2000) }));
      if (r.error) throw r.error;
    } catch(e) { toast('The report was sent, but the screenshot could not be added.'); }
  }
  function addBox(root){
    const form = root.matches('.p-fb-box') ? root : root.querySelector('.p-fb-box');
    if (!form || form.querySelector('.l5-shot') || !signedIn()) return;
    const area = form.querySelector('textarea'); if (!area) return;
    area.closest('label').insertAdjacentHTML('afterend', '<label class="p-fb-l l5-shot">Screenshot (optional)<input type="file" accept="image/*"></label>');
    form.addEventListener('submit', () => {
      const input = form.querySelector('.l5-shot input'), file = input.files[0], note = area.value.trim();
      if (file && note) { send(file, note); setTimeout(() => { input.value = ''; }, 0); }
    }, true);
  }
  new MutationObserver(list => list.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) addBox(n); }))).observe(document.documentElement, { childList:true, subtree:true });

  V.shots = { title:'Report screenshots', sec:'owner', async open(el, ok){
    const body = PX.page(el, 'Site', 'Report screenshots', 'Pictures sent with “Report a problem or idea”. Delete them once the problem is fixed.');
    async function load(){
      const r = await safe(db().from('feedback_shots').select('id,at,path,page,note').order('at', { ascending:false }).limit(50));
      if (!ok()) return;
      if (r.error) { body.innerHTML = failed(r.error); return; }
      const list = r.data || [];
      body.innerHTML = card('Screenshots', plural(list.length, 'screenshot'), list.length ? list.map(x => '<div class="p-row" style="flex-wrap:wrap"><span style="min-width:0;flex:1;overflow-wrap:anywhere"><b translate="no">' + esc(x.note || '') + '</b><br><small>' + esc(day(x.at)) + ' · <span translate="no">' + esc(x.page || '') + '</span></small></span>' +
        '<button type="button" class="p-btn is-ghost" data-see="' + esc(x.path) + '">Show</button><button type="button" class="p-btn is-ghost" data-rm="' + x.id + '" data-path="' + esc(x.path) + '">Delete</button></div>').join('') : empty('No screenshots yet.'));
    }
    body.addEventListener('click', async e => {
      const see = e.target.closest('[data-see]'), rm = e.target.closest('[data-rm]');
      if (see) {
        const r = await safe(db().storage.from('feedback-shots').createSignedUrl(see.dataset.see, 300));
        if (r.error || !r.data) return toast('Couldn’t open it.');
        see.closest('.p-row').insertAdjacentHTML('beforeend', '<img alt="Screenshot" style="max-width:100%;height:auto" src="' + esc(r.data.signedUrl) + '">'); see.remove();
      }
      if (rm) {
        if (rm.dataset.sure !== '1') { rm.dataset.sure = '1'; rm.textContent = 'Sure? Delete'; return; }
        const g = await safe(db().storage.from('feedback-shots').remove([rm.dataset.path]));
        const r = g.error ? g : await safe(db().from('feedback_shots').delete().eq('id', +rm.dataset.rm));
        if (r.error) return toast('Couldn’t delete it.');
        load();
      }
    });
    await load();
  }};

  V.usage = { title:'Usage', sec:'owner', async open(el, ok){
    const body = PX.page(el, 'Site', 'Usage', 'How often each portal page is opened, and by whom. Counted from the day this page was switched on.');
    let days = 30;
    async function load(){
      const [r, m] = await Promise.all([safe(db().rpc('usage_summary', { p_days:days })), safe(db().from('members').select('user_id,name'))]);
      if (!ok()) return;
      if (r.error) { body.innerHTML = failed(r.error); return; }
      const names = {}; (m.data || []).forEach(x => names[x.user_id] = x.name);
      const me = (T().user || {}).id, who = id => id === me ? 'You' : names[id] || 'Someone';
      const pages = new Map(), people = new Map();
      (r.data || []).forEach(x => {
        const p = pages.get(x.page) || { n:0, who:new Set(), last:'' }; p.n += +x.opens; p.who.add(x.user_id); if (x.last_day > p.last) p.last = x.last_day; pages.set(x.page, p);
        const u = people.get(x.user_id) || { n:0, pages:0, last:'' }; u.n += +x.opens; u.pages++; if (x.last_day > u.last) u.last = x.last_day; people.set(x.user_id, u);
      });
      const since = r.data && r.data[0] && r.data[0].since;
      const menu = new Map();
      document.querySelectorAll('#drawer a.mi[href^="#"]').forEach(a => { const p = a.getAttribute('href').slice(1).split('/')[0]; if (p && !menu.has(p)) menu.set(p, [...a.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim() || p); });
      let dead = [];
      if (days >= 60) dead = [...menu].filter(([p]) => !pages.has(p));
      body.innerHTML = card('Period', '', '<div class="px-form">' + f('Show', '<select id="l5Days">' + [7, 30, 60, 90].map(d => opt(d, plural(d, 'day'), d === days)).join('') + '</select>') + '</div>' + (since ? '<p class="p-hint"><span>Counting since</span> ' + esc(day(since)) + '</p>' : '')) +
        card('By page', plural(pages.size, 'page'), pages.size ? table(['Page', 'Opens', 'People', 'Last opened'], [...pages].sort((a, b) => b[1].n - a[1].n).map(([p, x]) => tr(['<a href="#' + esc(p) + '">' + esc(menu.get(p) || p) + '</a>', num(x.n), num(x.who.size), esc(day(x.last))]))) : empty('Nothing counted yet.')) +
        card('By person', plural(people.size, 'person', 'people'), people.size ? table(['Person', 'Opens', 'Pages', 'Last day'], [...people].sort((a, b) => b[1].n - a[1].n).map(([id, x]) => tr([esc(who(id)), num(x.n), num(x.pages), esc(day(x.last))]))) : empty('Nothing counted yet.')) +
        card('Menu pages nobody opened', days >= 60 ? plural(dead.length, 'page') : '', days < 60 ? '<p class="p-hint">Choose 60 or 90 days to see them.</p>' :
          (since && Date.now() - Date.parse(since) < 60 * 864e5 ? '<p class="p-hint">Counting is younger than 60 days, so this list is not reliable yet.</p>' : '') + dead.map(([p, n]) => '<div class="p-row"><a href="#' + esc(p) + '">' + esc(n) + '</a></div>').join(''));
    }
    body.addEventListener('change', e => { if (e.target.id === 'l5Days') { days = +e.target.value; load(); } });
    await load();
  }};

  V.privacy = { title:'Privacy requests', sec:'owner', async open(el, ok){
    const body = PX.page(el, 'Site', 'Privacy requests', 'When someone asks for their data or asks you to delete it. Find everything under their email, save it, or remove them from sign-up and mailing lists.');
    let found = null, email = '';
    body.innerHTML = card('Find a person', '', '<form id="l5Find" class="px-form" novalidate>' + f('Email', '<input type="email" name="email" autocomplete="off">') + '<button class="p-btn" type="submit">Find their data</button></form>') + '<div id="l5Res"></div><div id="l5Log"></div>';
    async function log(){
      const r = await safe(db().from('privacy_requests').select('id,email,kind,received_on,done_on').order('received_on', { ascending:false }).limit(100));
      if (!ok()) return;
      const list = r.data || [];
      body.querySelector('#l5Log').innerHTML = r.error ? failed(r.error) : card('Requests', plural(list.length, 'request'),
        '<form id="l5Req" class="px-form" novalidate>' + f('Email', '<input type="email" name="email" autocomplete="off">') + f('Asks for', '<select name="kind">' + opt('export', 'A copy of their data') + opt('delete', 'Deletion') + '</select>') + '<button class="p-btn is-ghost" type="submit">Note the request</button></form>' +
        list.map(x => '<div class="p-row"><span style="min-width:0;overflow-wrap:anywhere"><b translate="no">' + esc(x.email) + '</b><br><small><span>' + (x.kind === 'export' ? 'A copy of their data' : 'Deletion') + '</span> · ' + (x.done_on ? '<span>Done</span> ' + esc(day(x.done_on)) : '<span>Answer by</span> ' + esc(day(new Date(Date.parse(x.received_on) + 30 * 864e5).toISOString().slice(0, 10)))) + '</small></span>' +
          (x.done_on ? pill('Done', 'ok') : '<button type="button" class="p-btn is-ghost" data-done="' + x.id + '">Mark done</button>') + '</div>').join(''));
    }
    function show(){
      const box = body.querySelector('#l5Res'), keys = Object.keys(found || {});
      box.innerHTML = card('What the portal holds', plural(keys.reduce((n, k) => n + found[k].length, 0), 'record'), keys.length ?
        keys.map(k => '<div class="p-row"><span translate="no">' + esc(k) + '</span><b>' + found[k].length + '</b></div>').join('') +
        '<p><button type="button" class="p-btn is-ghost" id="l5Save">Download their data</button></p>' +
        '<p class="p-hint">Removing covers sign-up, job, contact and mailing lists. Accounts, signatures, payments, consent records and uploaded files stay.</p>' +
        '<div class="px-form">' + f('Type DELETE to confirm', '<input type="text" id="l5Sure" autocomplete="off">') + '<button type="button" class="p-btn" id="l5Erase">Remove from the lists</button></div>' : empty('Nothing found under that email.'));
    }
    async function find(){
      const r = await safe(db().rpc('privacy_find', { p_email:email }));
      if (!ok()) return;
      if (r.error) { body.querySelector('#l5Res').innerHTML = card('What the portal holds', '', empty('Type a full email address.')); return; }
      found = r.data || {}; show();
    }
    body.addEventListener('submit', async e => {
      e.preventDefault();
      const v = e.target.elements.email.value.trim();
      if (e.target.id === 'l5Find') { email = v; return find(); }
      const r = await safe(db().from('privacy_requests').insert({ email:v, kind:e.target.elements.kind.value }));
      if (r.error) return toast('Couldn’t save it. Check the email.');
      log();
    });
    body.addEventListener('click', async e => {
      if (e.target.id === 'l5Save') {
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(found, null, 2)], { type:'application/json' })); a.download = 'their-data.json';
        document.body.appendChild(a); a.click(); a.remove();
      }
      if (e.target.id === 'l5Erase') {
        if (body.querySelector('#l5Sure').value.trim() !== 'DELETE') return toast('Type DELETE to confirm');
        e.target.disabled = true;
        const r = await safe(db().rpc('privacy_erase', { p_email:email, p_confirm:'DELETE' }));
        if (r.error) { e.target.disabled = false; return toast('Couldn’t remove them. Nothing changed.'); }
        toast('Removed from the lists.'); find();
      }
      const d = e.target.closest('[data-done]');
      if (d) { await safe(db().from('privacy_requests').update({ done_on:PX.isoDay(new Date()) }).eq('id', +d.dataset.done)); log(); }
    });
    await log();
  }};

  const WORKERS = [['Media files', 'https://amr-media.amrabdelgawad423.workers.dev/'], ['Assistant', 'https://amr-assistant.amrabdelgawad423.workers.dev/'], ['AI roleplay', 'https://amr-roleplay.amrabdelgawad423.workers.dev/']];
  V.services = { title:'Services and costs', sec:'owner', async open(el, ok){
    const body = PX.page(el, 'Site', 'Services and costs', 'Every outside service, what it costs, its free limit, which secrets the database holds for it, and whether each Worker answers.');
    async function load(){
      const [c, s, u, ai, em] = await Promise.all([safe(db().from('service_costs').select('*').order('id')), safe(db().rpc('secret_names')), safe(db().rpc('portal_tool_usage')),
        safe(db().from('assistant_usage').select('neurons').eq('day', new Date().toISOString().slice(0, 10))), safe(db().rpc('email_counts'))]);
      if (!ok()) return;
      if (c.error || s.error) { body.innerHTML = failed(c.error || s.error); return; }
      const list = c.data || [], total = list.reduce((n, x) => n + Number(x.monthly_usd || 0), 0), d = u.data || {}, st = d.storage || {};
      // one row per free limit, marked from 80 percent
      const lim = (label, used, max, unit) => { const share = Number(used || 0) / max; return '<div class="p-row"><span style="min-width:0">' + label + '</span><span><b>' + Math.round(used || 0).toLocaleString('en-US') + ' / ' + max.toLocaleString('en-US') + unit + '</b> ' + (share >= 1 ? pill('Used up', 'bad') : share >= 0.8 ? pill('Close', 'bad') : pill('Fine', 'ok')) + '</span></div>'; };
      body.innerHTML =
        card('Costs', '$' + total.toFixed(2) + ' a month', list.map(x => '<div class="p-row" style="flex-wrap:wrap"><span style="min-width:0;flex:1;overflow-wrap:anywhere"><b translate="no">' + esc(x.name) + '</b><br><small translate="no">' + esc([x.used_for, x.free_limit].filter(Boolean).join(' · ')) + '</small></span>' +
          '<label><span>USD a month</span> <input type="number" min="0" step="0.01" style="width:90px" data-cost="' + x.id + '" value="' + esc(x.monthly_usd) + '"></label></div>').join('') +
          '<form id="l5Svc" class="px-form" novalidate>' + f('New service', '<input type="text" name="name" maxlength="80">') + f('Used for', '<input type="text" name="used_for" maxlength="200">') + '<button class="p-btn is-ghost" type="submit">Add</button></form>') +
        card('Free limits now', '', (u.error || !u.data ? '<p class="p-hint">Couldn’t read the limits just now.</p>' :
          lim('Database', st.database_mb, 500, ' MB') + lim('Stored files', st.files_mb, 1024, ' MB') +
          lim('RentCast lookups this month', (d.rentcast || {}).requests, 48, '') +
          lim('Team email recipients this month', (d.resend || {}).recipients, 3000, '')) +
          (em.error || !em.data ? '' : lim('Emails sent today', em.data.today, 100, '') + lim('Emails sent this month', em.data.month, 3000, '')) +
          (ai.error ? '' : lim('Atlas free units today', (ai.data || []).reduce((n, x) => n + Number(x.neurons || 0), 0), 10000, '')) +
          '<p class="p-hint">' + (em.error || !em.data ? 'Automatic system emails are not counted, and Resend also allows only 100 emails a day. GitHub and Cloudflare request counts are not available here.' : 'Emails are counted from when this count started. Resend allows 100 a day and 3,000 a month. GitHub and Cloudflare request counts are not available here.') + ' <a href="#sizegrowth">Size and growth</a></p>') +
        card('Secrets in the database', plural((s.data || []).length, 'secret'), (s.data || []).map(x => '<div class="p-row"><span style="min-width:0;overflow-wrap:anywhere"><b translate="no">' + esc(x.name) + '</b><br><small>' + esc(day(x.updated_at)) + '</small></span>' + (x.is_set ? pill('Set', 'ok') : pill('Empty', 'bad')) + '</div>').join('') +
          '<p class="p-hint">Names only; values are never sent to the browser. Secrets kept inside Cloudflare or GitHub are not listed here.</p>') +
        card('Workers', '', WORKERS.map(([n], i) => '<div class="p-row"><span>' + esc(n) + '</span><span data-w="' + i + '">Checking…</span></div>').join('') + '<p class="p-hint"><a href="#status">Scheduled jobs are on Status</a></p>') +
        card('GitHub minutes', 'this month', '<div data-gh><p class="p-hint">Checking…</p></div>') +
        card('Cloudflare Workers', 'today', '<div data-cf><p class="p-hint">Checking…</p></div>');
      // GitHub Actions minutes (Dec 29 2026): Edge Function usage-monitor, with the read-only GITHUB_BILLING_TOKEN
      (async () => {
        const box = body.querySelector('[data-gh]'); if (!box) return;
        let j = null; try { const r = await db().functions.invoke('usage-monitor', { method:'GET' }); j = r.error ? null : r.data; } catch (_) { j = null; }
        if (!ok()) return;
        // Cloudflare Workers requests today (Dec 30 2026): same function, read-only CLOUDFLARE_ANALYTICS_TOKEN
        const cbox = body.querySelector('[data-cf]'), cf = j && j.cf;
        if (cbox) cbox.innerHTML = !cf ? '<p class="p-hint">Couldn’t read Cloudflare just now.</p>' : !cf.ready ? '<p class="p-hint">' + esc(cf.note || 'Not set up yet.') + '</p>' :
          lim('Requests today', cf.requests, cf.free, '') +
          (cf.workers || []).map(x => '<div class="p-row"><span style="min-width:0;overflow-wrap:anywhere" translate="no">' + esc(x.name) + '</span><span>' + Number(x.requests).toLocaleString('en-US') + '</span></div>').join('') +
          '<p class="p-hint">The free plan allows 100,000 requests a day. The count starts again at midnight UTC.</p>';
        if (!j) { box.innerHTML = '<p class="p-hint">Couldn’t read GitHub just now.</p>'; return; }
        if (!j.ready) { box.innerHTML = '<p class="p-hint">' + esc(j.note || 'Not set up yet.') + '</p>'; return; }
        const resets = new Date(j.resets + 'T12:00:00Z').toLocaleDateString('en-US', { month:'short', day:'numeric' });
        box.innerHTML = lim('Actions minutes used', j.used, j.free, '') +
          (j.repos || []).map(x => '<div class="p-row"><span style="min-width:0;overflow-wrap:anywhere" translate="no">' + esc(x.name) + '</span><span>' + Number(x.minutes).toLocaleString('en-US') + ' min</span></div>').join('') +
          '<div class="p-row"><span>Free minutes start again</span><span>' + esc(resets) + '</span></div>' +
          (j.paid > 0 ? '<div class="p-row"><span>Billed so far</span><span>$' + esc(j.paid.toFixed(2)) + '</span></div>' : '') +
          '<p class="p-hint">Public repositories don’t use these minutes.</p>';
      })();
      WORKERS.forEach(async ([, url], i) => {
        const t0 = performance.now(); let up = true;
        try { await fetch(url, { mode:'no-cors', cache:'no-store', signal:AbortSignal.timeout(8000) }); } catch(e) { up = false; }
        const cell = body.querySelector('[data-w="' + i + '"]');
        if (cell && ok()) cell.innerHTML = up ? pill('Answers', 'ok') + ' ' + Math.round(performance.now() - t0) + ' ms' : pill('No answer', 'bad');
      });
    }
    body.addEventListener('change', async e => {
      const id = e.target.dataset.cost; if (!id) return;
      const r = await safe(db().from('service_costs').update({ monthly_usd:Math.max(0, +e.target.value || 0) }).eq('id', +id));
      if (r.error) return toast('Couldn’t save it. Try again.');
      load();
    });
    body.addEventListener('submit', async e => {
      e.preventDefault();
      const name = e.target.elements.name.value.trim(); if (!name) return;
      const r = await safe(db().from('service_costs').insert({ name, used_for:e.target.elements.used_for.value.trim() || null }));
      if (r.error) return toast('Couldn’t save it. Try again.');
      load();
    });
    await load();
  }};

  // contrast of a colour against white, so buttons with white text stay readable
  const contrast = hex => { const l = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)); return 1.05 / (0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2] + 0.05); };
  const PRESETS = [['', 'Orange (standard)'], ['#1D4ED8', 'Blue'], ['#157347', 'Green'], ['#6D28D9', 'Purple'], ['#B42318', 'Red'], ['#0F766E', 'Teal']];
  V.theme = { title:'Portal colours', sec:'owner', async open(el, ok){
    const body = PX.page(el, 'Site', 'Portal colours', 'The accent colour of buttons and highlights, for everyone who uses the portal.');
    const r = await safe(db().from('portal_theme').select('accent').eq('id', 1).maybeSingle());
    if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    let now = (r.data && r.data.accent) || '';
    const draw = () => { body.innerHTML = card('Accent colour', '', '<div class="wk-row" style="flex-wrap:wrap">' + PRESETS.map(([c, n]) => '<button type="button" class="p-btn' + (c.toLowerCase() === now.toLowerCase() ? '' : ' is-ghost') + '" data-c="' + c + '">' + esc(n) + '</button>').join('') + '</div>' +
      '<div class="px-form">' + f('Your own colour', '<input type="color" id="l5Own" value="' + esc(now || '#C2410C') + '">') + '</div><p class="p-hint">Colours too light to read white text on are refused.</p>'); };
    async function save(c){
      if (c && contrast(c) < 4.5) return toast('That colour is too light to read. Pick a darker one.');
      const x = await safe(db().from('portal_theme').upsert({ id:1, accent:c || null, updated_at:new Date().toISOString() }, { onConflict:'id' }));
      if (x.error) return toast('Couldn’t save it. Try again.');
      now = c; paint(c); draw();
    }
    body.addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b) save(b.dataset.c); });
    body.addEventListener('change', e => { if (e.target.id === 'l5Own') save(e.target.value); });
    draw();
  }};
})();
