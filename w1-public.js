// W1 public pages (Dec 16 2026): free calculators, site status, seller status links, buyer portal, JV partner pages,
// Deal of the week and the videos page. Each page sets <body data-page="..."> and this file runs that page.
// Database calls are public functions only (w1_site_status, w1_seller_status, w1_buyer_portal, w1_buyer_save,
// w1_jv_portal, w1_deal_of_week, w1_public_videos). Private links carry a token after #t= and show nothing without it.
(function(){
  'use strict';
  const C = window.TRACKER_CONFIG || {};
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const usd = n => n == null || n === '' || isNaN(+n) ? '' : '$' + Math.round(+n).toLocaleString('en-US');
  const num = n => n == null || n === '' || isNaN(+n) ? '' : (+n).toLocaleString('en-US');
  const cairoTime = iso => { try { return new Date(iso).toLocaleString('en-US', { month:'short', day:'numeric', hour:'numeric', minute:'2-digit', timeZone:'Africa/Cairo' }); } catch(e) { return ''; } };
  const day = s => { try { return new Date(String(s).slice(0, 10) + 'T12:00:00Z').toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric', timeZone:'UTC' }); } catch(e) { return s; } };
  const token = () => { const m = location.hash.match(/[#&]t=([A-Za-z0-9_-]{16,64})/); return m ? m[1] : ''; };
  const PHOTOS = 'https://vepqjjophogryvbkfgcu.supabase.co/storage/v1/object/public/deal-pages/';
  async function rpc(name, args){
    const r = await fetch(C.supabaseUrl + '/rest/v1/rpc/' + name, { method:'POST', headers:{ apikey:C.supabaseKey, 'Content-Type':'application/json' }, body:JSON.stringify(args || {}) });
    if (!r.ok) throw new Error(name + ' ' + r.status);
    return r.json();
  }
  const sorry = (el, msg) => { el.innerHTML = '<div class="wp-card wp-empty"><p>' + esc(msg) + '</p></div>'; };

  // ---------------------------------------------------------------- free calculators (/tools/)
  function tools(){
    const v = id => { const x = parseFloat(String($(id).value).replace(/[$,\s]/g, '')); return isFinite(x) ? x : 0; };
    function land(){
      const acres = v('lAcres'), ppa = v('lPpa'), pct = v('lPct') / 100, out = $('lOut');
      if (!acres || !ppa) { out.innerHTML = '<p class="wp-hint">Type the acres and the price per acre to see an offer.</p>'; return; }
      const market = acres * ppa, low = market * Math.max(0.05, pct - 0.05), mid = market * pct, high = market * Math.min(0.95, pct + 0.05);
      out.innerHTML = '<p class="wp-big">' + usd(mid) + '</p><p>Offer range: <b>' + usd(low) + ' to ' + usd(high) + '</b></p><p class="wp-hint">Market value from your comps: ' + usd(market) + '. The offer is ' + Math.round(pct * 100) + '% of that.</p>';
    }
    function flip(){
      const arv = v('fArv'), rep = v('fRep'), fee = v('fFee'), rule = v('fRule') / 100, out = $('fOut');
      if (!arv) { out.innerHTML = '<p class="wp-hint">Type the after repair value to see the most you can offer.</p>'; return; }
      const mao = arv * rule - rep - fee;
      out.innerHTML = '<p class="wp-big">' + (mao > 0 ? usd(mao) : 'No deal at these numbers') + '</p>' +
        '<p class="wp-hint">' + usd(arv) + ' × ' + Math.round(rule * 100) + '% = ' + usd(arv * rule) + ', minus ' + usd(rep) + ' repairs and ' + usd(fee) + ' fee.</p>';
    }
    ['lAcres', 'lPpa', 'lPct'].forEach(id => $(id).addEventListener('input', land));
    ['fArv', 'fRep', 'fFee', 'fRule'].forEach(id => $(id).addEventListener('input', flip));
    $('lPct').addEventListener('input', () => { $('lPctV').textContent = $('lPct').value + '%'; });
    function crew(){
      const leads = v('hLeads'), dials = v('hDials'), days = v('hDays'), out = $('hOut');
      if (!leads || !dials || !days) { out.innerHTML = '<p class="wp-hint">Fill in all three boxes to see how many callers you need.</p>'; return; }
      const need = Math.ceil(leads / (dials * days)), perDay = Math.ceil(leads / days);
      out.innerHTML = '<p class="wp-big">' + need + (need === 1 ? ' caller' : ' callers') + '</p>' +
        '<p class="wp-hint">' + Math.round(leads).toLocaleString('en-US') + ' numbers over ' + Math.round(days) + ' days is about ' + perDay.toLocaleString('en-US') + ' dials a day. At ' + Math.round(dials) + ' dials each, that takes ' + need + '. This dials every number once. Plan more days if you want follow up calls.</p>';
    }
    ['hLeads', 'hDials', 'hDays'].forEach(id => $(id).addEventListener('input', crew));
    land(); flip(); crew();
  }

  // ---------------------------------------------------------------- site status (/status/)
  // Inside names are grouped into plain public names so the page doesn't list private tools.
  const GROUP = { 'Site home':'Website', 'Course sales page':'Website', 'Portal':'Team portal', 'Cash':'Team portal', 'Acquisitions course':'Courses', 'Learning Hub':'Courses',
    'Cold Calling course':'Courses', 'Lead Management course':'Courses', 'Certificate check':'Certificate check', 'Media worker':'Videos and practice tools',
    'Roleplay worker':'Videos and practice tools', 'Assistant worker':'Videos and practice tools', 'Supabase':'Database' };
  async function status(){
    const el = $('wpStatus');
    let d; try { d = await rpc('w1_site_status'); } catch(e) { sorry(el, 'The status couldn’t load just now. Please try again in a minute.'); return; }
    const groups = {};
    (d.now || []).forEach(c => { const g = GROUP[c.name] || 'Other services'; (groups[g] = groups[g] || { ok:true, pcts:[] }); if (!c.ok) groups[g].ok = false; const p = (d.by_name || {})[c.name]; if (p != null) groups[g].pcts.push(+p); });
    const names = Object.keys(groups), allOk = names.length && names.every(n => groups[n].ok);
    const days = d.days || [], last = [];
    for (let i = 29; i >= 0; i--) { const dt = new Date(Date.now() - i * 864e5).toLocaleDateString('en-CA', { timeZone:'Africa/Cairo' }); const x = days.find(y => y.day === dt); last.push({ dt, x }); }
    el.innerHTML = '<div class="wp-card wp-banner ' + (allOk ? 'is-ok' : 'is-bad') + '" role="status"><b>' + (names.length ? (allOk ? 'Everything is working' : 'Some parts have a problem right now') : 'No checks yet') + '</b>' +
      (d.at ? '<span>Last checked ' + esc(cairoTime(d.at)) + ' Cairo time</span>' : '') + '</div>' +
      '<div class="wp-card"><h2>Parts of the site</h2><ul class="wp-checks">' + names.map(n => { const g = groups[n], up = g.pcts.length ? Math.min(...g.pcts) : null;
        return '<li><span class="wp-dot ' + (g.ok ? 'is-ok' : 'is-bad') + '" aria-hidden="true"></span><b>' + esc(n) + '</b><span>' + (g.ok ? 'Working' : 'Problem') + (up != null ? ' · ' + up.toFixed(up === 100 ? 0 : 1) + '% up in the last 30 days' : '') + '</span></li>'; }).join('') + '</ul></div>' +
      '<div class="wp-card"><h2>Last 30 days</h2><ol class="wp-days" aria-label="Each day for the last 30 days">' + last.map(o => {
        const cls = !o.x ? 'is-none' : o.x.ok === o.x.runs ? 'is-ok' : o.x.ok > 0 ? 'is-some' : 'is-bad';
        const txt = day(o.dt) + ': ' + (!o.x ? 'no checks' : o.x.ok === o.x.runs ? 'all checks passed' : (o.x.runs - o.x.ok) + ' of ' + o.x.runs + ' checks had a problem');
        return '<li class="' + cls + '" title="' + esc(txt) + '"><span class="wp-sr">' + esc(txt) + '</span></li>'; }).join('') + '</ol><p class="wp-hint">The site is checked every morning. Grey days are from before checks started.</p></div>';
  }

  // ---------------------------------------------------------------- seller status link (/status-update/)
  const STAGES = [['talking', 'We’re talking'], ['offer', 'Offer'], ['contract', 'Under contract'], ['title', 'Title and paperwork'], ['closing', 'Closing scheduled'], ['closed', 'Closed']];
  async function seller(){
    const el = $('wpMain'), t = token();
    if (!t) { sorry(el, 'This page needs the private link you were sent. Please open the link from your message.'); return; }
    let d; try { d = await rpc('w1_seller_status', { p_token:t }); } catch(e) { sorry(el, 'Your update couldn’t load just now. Please try again in a minute.'); return; }
    if (!d || !d.ok) { sorry(el, 'This link isn’t active anymore. Please reach out and I’ll send you a new one.'); return; }
    const at = Math.max(0, STAGES.findIndex(s => s[0] === d.stage));
    el.innerHTML = '<div class="wp-card"><h2>Where things stand</h2><ol class="wp-stages">' + STAGES.map((s, i) => '<li class="' + (i < at ? 'is-done' : i === at ? 'is-now' : '') + '"' + (i === at ? ' aria-current="step"' : '') + '><span>' + esc(s[1]) + '</span></li>').join('') + '</ol>' +
      (d.note ? '<h3>Note from Amr</h3><p class="wp-pre">' + esc(d.note) + '</p>' : '') +
      (d.next ? '<h3>Next step</h3><p class="wp-pre">' + esc(d.next) + '</p>' : '') +
      (d.updated ? '<p class="wp-hint">Updated ' + esc(cairoTime(d.updated)) + ' Cairo time.</p>' : '') + '</div>';
  }

  // ---------------------------------------------------------------- deal cards (buyer portal, Deal of the week)
  const facts = d => [d.beds ? d.beds + ' bd' : '', d.baths ? d.baths + ' ba' : '', d.sqft ? num(d.sqft) + ' sq ft' : '', d.acres ? num(d.acres) + ' acres' : ''].filter(Boolean).join(' · ');
  const photo = p => typeof p === 'string' && /^[\w\/.-]+$/.test(p) ? PHOTOS + p : '';
  const dealCard = (d, extra) => '<article class="wp-deal">' + (photo(d.photo) ? '<img src="' + esc(photo(d.photo)) + '" alt="" loading="lazy">' : '') +
    '<div><h3>' + esc(d.title || 'Deal') + '</h3>' + (d.place ? '<p class="wp-hint">' + esc(d.place) + '</p>' : '') +
    '<p><b>' + esc(usd(d.price) || 'Price on request') + '</b>' + (d.arv ? ' · ARV ' + esc(usd(d.arv)) : '') + '</p>' + (facts(d) ? '<p class="wp-hint">' + esc(facts(d)) + '</p>' : '') + (extra || '') +
    (d.slug && /^[\w-]+$/.test(d.slug) ? '<p><a class="btn btn-ghost btn-sm" href="/deal/#s=' + esc(d.slug) + '">See the deal</a></p>' : '') + '</div></article>';

  // ---------------------------------------------------------------- buyer portal (/buyer/)
  async function buyer(){
    const el = $('wpMain'), t = token();
    if (!t) { sorry(el, 'This page needs the private link you were sent. Please open the link from your message.'); return; }
    let d; try { d = await rpc('w1_buyer_portal', { p_token:t }); } catch(e) { sorry(el, 'Your page couldn’t load just now. Please try again in a minute.'); return; }
    if (!d || !d.ok) { sorry(el, 'This link isn’t active anymore. Please reach out and I’ll send you a new one.'); return; }
    const b = d.buyer || {}, deals = d.deals || [], has = (arr, v) => (arr || []).includes(v);
    const chip = (name, v, label, arr) => '<label class="wp-chip"><input type="checkbox" name="' + name + '" value="' + esc(v) + '"' + (has(arr, v) ? ' checked' : '') + '><span>' + esc(label) + '</span></label>';
    const matches = deals.filter(x => x.match);
    el.innerHTML = '<div class="wp-card"><h2>' + (b.name ? 'Hi ' + esc(b.name) + ', here are my deals' : 'Deals for you') + '</h2>' +
      (deals.length ? '<p class="wp-hint">' + deals.length + ' open ' + (deals.length === 1 ? 'deal' : 'deals') + (matches.length ? ', ' + matches.length + ' fit your buy box' : '') + '.</p><div class="wp-deals">' + deals.map(x => dealCard(x, x.match ? '<p><span class="wp-tag">Fits your buy box</span></p>' : '')).join('') + '</div>' : '<p>No open deals right now. You’ll hear from me when the next one comes in.</p>') + '</div>' +
      '<form class="wp-card wp-form" id="wpBox"><h2>Your buy box</h2><p class="wp-hint">Change what you buy and I’ll send you the deals that fit.</p>' +
      '<fieldset><legend>What do you buy?</legend>' + chip('kinds', 'land', 'Land', b.kinds) + chip('kinds', 'house', 'Houses', b.kinds) + '</fieldset>' +
      '<fieldset><legend>Property types</legend>' + ['Single family', 'Multifamily 2–4', 'Mobile home', 'Mobile home + land', 'Land', 'Commercial'].map(x => chip('types', x, x, b.types)).join('') + '</fieldset>' +
      '<fieldset><legend>Condition</legend>' + ['Turnkey', 'Light rehab', 'Full gut', 'Teardown'].map(x => chip('rehab', x, x, b.rehab)).join('') + '</fieldset>' +
      '<div class="wp-row"><label>States (like MI, OH)<input id="wbStates" maxlength="120" value="' + esc((b.states || []).join(', ')) + '"></label><label>Areas or counties<input id="wbAreas" maxlength="500" value="' + esc(b.areas || '') + '"></label></div>' +
      '<div class="wp-row"><label>Lowest price<input id="wbMin" inputmode="numeric" value="' + esc(b.price_min || '') + '"></label><label>Highest price<input id="wbMax" inputmode="numeric" value="' + esc(b.price_max || '') + '"></label><label>Days you need to close<input id="wbDays" inputmode="numeric" value="' + esc(b.close_days || '') + '"></label></div>' +
      '<p><button class="btn btn-primary" type="submit">Save my buy box</button> <span id="wbMsg" role="status"></span></p></form>';
    $('wpBox').onsubmit = async e => {
      e.preventDefault();
      const pick = n => [...document.querySelectorAll('input[name="' + n + '"]:checked')].map(i => i.value);
      const money = id => String($(id).value).replace(/[^\d.]/g, '');
      const states = $('wbStates').value.split(/[\s,]+/).map(s => s.trim().toUpperCase()).filter(s => /^[A-Z]{2}$/.test(s));
      const days = String($('wbDays').value).replace(/\D/g, '');
      $('wbMsg').textContent = 'Saving…';
      try {
        const r = await rpc('w1_buyer_save', { p_token:t, p:{ kinds:pick('kinds'), types:pick('types'), rehab:pick('rehab'), states, areas:$('wbAreas').value.trim(), price_min:money('wbMin'), price_max:money('wbMax'), close_days:days } });
        $('wbMsg').textContent = r && r.ok ? 'Saved. Thank you.' : 'This link isn’t active anymore.';
      } catch(err) { $('wbMsg').textContent = 'Couldn’t save that. Please try again.'; }
    };
  }

  // ---------------------------------------------------------------- JV partner page (/jv/)
  async function jv(){
    const el = $('wpMain'), t = token();
    if (!t) { sorry(el, 'This page needs the private link you were sent. Please open the link from your message.'); return; }
    let d; try { d = await rpc('w1_jv_portal', { p_token:t }); } catch(e) { sorry(el, 'Your page couldn’t load just now. Please try again in a minute.'); return; }
    if (!d || !d.ok) { sorry(el, 'This link isn’t active anymore. Please reach out and I’ll send you a new one.'); return; }
    const deals = d.deals || [];
    el.innerHTML = '<div class="wp-card"><h2>' + (d.name ? 'Deals we’re working on together, ' + esc(String(d.name).split(' ')[0]) : 'Deals we’re working on together') + '</h2>' +
      (deals.length ? '<ul class="wp-jv">' + deals.map(x => { const s = x.snap || {};
        return '<li><b>' + esc(s.title || x.label || 'Deal') + '</b>' + (s.place ? '<span class="wp-hint">' + esc(s.place) + '</span>' : '') + (s.stage ? '<span class="wp-tag">' + esc(s.stage) + '</span>' : '') +
          (x.updated ? '<span class="wp-hint">Updated ' + esc(day(x.updated)) + '</span>' : '') + (/^[\w-]{16,64}$/.test(x.token || '') ? '<a class="btn btn-ghost btn-sm" href="/partner/#t=' + esc(x.token) + '">Open the deal</a>' : '') + '</li>'; }).join('') + '</ul>'
        : '<p>No shared deals right now. New ones show here as soon as I share them with you.</p>') + '</div>';
  }

  // ---------------------------------------------------------------- Deal of the week (/deal-of-the-week/)
  async function dotw(){
    const el = $('wpMain');
    let d; try { d = await rpc('w1_deal_of_week'); } catch(e) { sorry(el, 'The deal couldn’t load just now. Please try again in a minute.'); return; }
    if (!d || !d.ok) { el.innerHTML = '<div class="wp-card wp-empty"><h2>No deal this week yet</h2><p>Join the cash buyers list and you’ll get the next one the day it comes in.</p><p><a class="btn btn-primary" href="/buyers/">Join the buyers list</a></p></div>'; return; }
    el.innerHTML = '<div class="wp-card wp-dotw">' + dealCard(d, (d.repairs ? '<p class="wp-hint">Repairs about ' + esc(usd(d.repairs)) + '</p>' : '') + (d.description ? '<p class="wp-pre">' + esc(d.description) + '</p>' : '') + (d.close_by ? '<p class="wp-hint">Close by ' + esc(day(d.close_by)) + '</p>' : '')) + '</div>';
  }

  // ---------------------------------------------------------------- videos (/watch/)
  const embed = u => { u = String(u || ''); let m = u.match(/^https:\/\/(?:www\.)?(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{6,})/); return m ? 'https://www.youtube-nocookie.com/embed/' + m[1] : ''; };
  async function watch(){
    const el = $('wpVideos'); let list = [];
    try { list = await rpc('w1_public_videos'); } catch(e) {}
    list = (Array.isArray(list) ? list : []).filter(v => v && embed(v.url));
    if (!list.length) return;   // the page's own "on the way" note stays
    el.innerHTML = '<div class="wp-videos">' + list.map(v => '<article class="wp-card"><div class="wp-frame"><iframe src="' + esc(embed(v.url)) + '" title="' + esc(v.title || 'Video') + '" loading="lazy" allow="fullscreen; picture-in-picture" allowfullscreen></iframe></div><h3>' + esc(v.title || '') + '</h3>' + (v.note ? '<p class="wp-hint">' + esc(v.note) + '</p>' : '') + '</article>').join('') + '</div>';
  }

  const run = { tools, status, seller, buyer, jv, dotw, watch }[document.body.dataset.page];
  if (run) { run(); if (['seller', 'buyer', 'jv'].includes(document.body.dataset.page)) window.addEventListener('hashchange', run); }
})();
