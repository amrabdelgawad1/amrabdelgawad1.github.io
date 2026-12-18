// Round B1 (Dec 18 2026): Buyers list for Amr's own deals. Amr only.
//   #buyers   Deals › Buyers: one page in the portal for the buyers list.
//     1. The public sign-up page (amrabdelgawad.site/buyers/): copy or open the link. Buyers pick states, price range,
//        property types and rehab level there (buyer_signup RPC, Round 24).
//     2. Deals and the buyers who fit: every open deal in the Deal CRM (deals table) matched to the Deal CRM's buyers
//        (buyers table, same rules as buyer_matches()) and to sign-ups still waiting (buyer_signups, status new).
//        Buyer and deal names are encrypted with the team passphrase. They show here only when this device has the
//        Deal CRM unlocked (the remembered key in IndexedDB "talents-crm"); otherwise the page shows counts and places.
//     3. Where your buyers buy: buyers and sign-ups per state, Michigan first, to help pick FSBO markets.
//     4. Buyer sign-ups: review, mark not a fit or remove. Adding a buyer still happens in the Deal CRM (Cash buyers page),
//        which saves them encrypted and removes the plain copy.
//   Nothing here emails or texts anyone. It only shows matches inside the portal.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, $, esc, safe, isOwner, num, card, empty, failed, pill, table, tr } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const SIGNUP_URL = 'https://amrabdelgawad.site/buyers/';
  const CRM = '/app/deals/';
  const ownerOnly = el => { if (isOwner()) return false; el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return true; };
  const usd0 = n => '$' + Math.round(Number(n) || 0).toLocaleString('en-US');
  const priceText = x => x.price_min == null && x.price_max == null ? 'Any price' : x.price_min == null ? 'Up to ' + usd0(x.price_max) : x.price_max == null ? usd0(x.price_min) + ' and up' : usd0(x.price_min) + ' to ' + usd0(x.price_max);
  const kindText = k => !k || !k.length ? 'Land and houses' : k.map(v => v === 'land' ? 'Land' : 'Houses').join(', ');
  const FUND = { cash:'Cash', hard_money:'Hard money', private:'Private money', other:'Other' };
  const STAGE = { lead:'New lead', talking:'Talking', offer:'Offer sent', contract:'Under contract' };
  const fmtPhone = p => /^\d{10}$/.test(p || '') ? '(' + p.slice(0, 3) + ') ' + p.slice(3, 6) + '-' + p.slice(6) : (p || '');
  const when = t => t ? new Date(t).toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric' }) : '';
  const countyKey = c => String(c || '').toLowerCase().replace(/\s+(county|parish)$/, '').trim();
  const STATES = { AL:'Alabama', AK:'Alaska', AZ:'Arizona', AR:'Arkansas', CA:'California', CO:'Colorado', CT:'Connecticut', DE:'Delaware', DC:'Washington DC', FL:'Florida', GA:'Georgia', HI:'Hawaii', ID:'Idaho', IL:'Illinois', IN:'Indiana', IA:'Iowa', KS:'Kansas', KY:'Kentucky', LA:'Louisiana', ME:'Maine', MD:'Maryland', MA:'Massachusetts', MI:'Michigan', MN:'Minnesota', MS:'Mississippi', MO:'Missouri', MT:'Montana', NE:'Nebraska', NV:'Nevada', NH:'New Hampshire', NJ:'New Jersey', NM:'New Mexico', NY:'New York', NC:'North Carolina', ND:'North Dakota', OH:'Ohio', OK:'Oklahoma', OR:'Oregon', PA:'Pennsylvania', RI:'Rhode Island', SC:'South Carolina', SD:'South Dakota', TN:'Tennessee', TX:'Texas', UT:'Utah', VT:'Vermont', VA:'Virginia', WA:'Washington', WV:'West Virginia', WI:'Wisconsin', WY:'Wyoming' };
  const HOME = 'MI';   // Amr's first market

  // ---------- Deal CRM key (read only) ----------
  // The CRM keeps a non-extractable AES-GCM key per device for 14 or 30 days when "Keep the CRM unlocked" is ticked.
  // We use it only if it's still valid for this sign-in and the team passphrase hasn't changed, the same checks the CRM makes.
  function idbGet(name){
    return new Promise(res => {
      try {
        const q = indexedDB.open('talents-crm', 1);
        q.onupgradeneeded = () => { try { q.result.createObjectStore('k'); } catch (x) {} };
        q.onerror = q.onblocked = () => res(null);
        q.onsuccess = () => { const h = q.result; try { const t = h.transaction('k', 'readonly'), g = t.objectStore('k').get(name); g.onsuccess = () => { res(g.result || null); h.close(); }; g.onerror = () => { res(null); h.close(); }; } catch (x) { res(null); h.close(); } };
      } catch (x) { res(null); }
    });
  }
  async function crmKey(){
    try {
      if (!window.indexedDB || !crypto.subtle) return null;
      const s = (await db().auth.getSession()).data.session; if (!s) return null;
      const jwt = JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      const rec = await idbGet('dealKey:' + s.user.id);
      if (!rec || !rec.key || !(rec.until > Date.now()) || !jwt.session_id || rec.sid !== jwt.session_id) return null;
      const team = await safe(db().rpc('deal_team_get'));
      if (team.data && team.data.salt && team.data.salt !== rec.salt) return null;
      return rec.key;
    } catch (x) { return null; }
  }
  const unb64 = a => Uint8Array.from(atob(a), c => c.charCodeAt(0));
  async function dec(blob, key){
    if (!key || !blob || !blob.iv || !blob.ct) return null;
    try { return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name:'AES-GCM', iv:unb64(blob.iv) }, key, unb64(blob.ct)))); } catch (x) { return null; }
  }

  // ---------- matching ----------
  // Same rules as buyer_matches() in the database, so the portal and the CRM drawer agree.
  function crmFit(b, d, price){
    if (!b.active) return null;
    const kinds = b.kinds || [], states = b.states || [], counties = b.counties || [];
    if (kinds.length && !kinds.includes(String(d.kind || '').toLowerCase())) return null;
    if (price != null && ((b.price_min != null && price < +b.price_min) || (b.price_max != null && price > +b.price_max))) return null;
    const c = countyKey(d.county), st = String(d.state || '').toUpperCase();
    if (counties.length && c && counties.includes(c)) return 'county';
    if (states.length && st && states.includes(st)) return 'state';
    if (!counties.length && !states.length) return 'anywhere';
    return null;
  }
  // Sign-ups: kind, state and price; a county named in their areas text counts as a county match.
  function signupFit(s, d, price){
    const kinds = s.kinds || [], states = s.states || [];
    if (kinds.length && !kinds.includes(String(d.kind || '').toLowerCase())) return null;
    if (price != null && ((s.price_min != null && price < +s.price_min) || (s.price_max != null && price > +s.price_max))) return null;
    const st = String(d.state || '').toUpperCase(), c = countyKey(d.county);
    if (states.length && !(st && states.includes(st))) return null;
    if (c && c.length > 2 && String(s.areas || '').toLowerCase().includes(c)) return 'county';
    return states.length ? 'state' : 'anywhere';
  }
  const FITTXT = { county:'County match', state:'State match', anywhere:'Buys anywhere' };
  const ORDER = { county:0, state:1, anywhere:2 };
  const dealPrice = d => +d.max_offer > 0 ? +d.max_offer : +d.value > 0 ? +d.value : null;
  const placeText = d => [d.county, d.state].filter(Boolean).join(', ') || 'No place yet';

  // ---------- page ----------
  V.buyers = { title:'Buyers', sec:'owner', async open(el, ok){
    if (ownerOnly(el)) return;
    const body = PX.page(el, 'Deals', 'Buyers', 'Your buyers list for your own deals. Buyers sign up by state and price range, and each open deal in the Deal CRM is matched to the buyers who fit. Nothing here emails or texts anyone.');
    const [b, s, d, key] = await Promise.all([
      safe(db().from('buyers').select('id,kinds,states,counties,price_min,price_max,active,enc,updated_at').order('updated_at', { ascending:false })),
      safe(db().rpc('portal_buyer_signups')),
      safe(db().from('deals').select('id,kind,state,county,value,max_offer,stage,follow_up,enc,updated_at').order('updated_at', { ascending:false })),
      crmKey()
    ]);
    if (!ok()) return;
    if (b.error && s.error) { body.innerHTML = failed(b.error); return; }
    const buyers = b.data || [], signups = s.data || [], deals = (d.data || []).filter(x => !['closed', 'passed'].includes(x.stage));
    const names = {}, dnames = {};
    if (key) {
      await Promise.all(buyers.map(async x => { const o = await dec(x.enc, key); if (o) names[x.id] = o; }));
      await Promise.all(deals.map(async x => { const o = await dec(x.enc, key); if (o) dnames[x.id] = o; }));
      if (!ok()) return;
    }
    const S = { buyers, signups, deals, names, dnames, unlocked:!!key, show:'new' };
    draw(body, S);
    wire(body, S, ok);
  } };

  function draw(body, S){
    const active = S.buyers.filter(x => x.active), waiting = S.signups.filter(x => x.status === 'new');
    body.innerHTML =
      card('Your buyer sign-up page', '', '<p class="b1-lead">Share this link with cash buyers. They pick the states, price range, property types and rehab level they buy, and they land in the sign-ups below.</p>' +
        '<div class="b1-link"><code>amrabdelgawad.site/buyers/</code><button type="button" class="p-btn" id="b1Copy">Copy link</button><a class="p-btn is-ghost" href="/buyers/" target="_blank" rel="noopener">Open it</a><span class="p-hint" id="b1Msg" role="status"></span></div>' +
        '<ul class="b1-stats">' +
          '<li><b>' + num(active.length) + '</b><span>Active buyers in the Deal CRM</span></li>' +
          '<li><b>' + num(waiting.length) + '</b><span>New sign-ups to review</span></li>' +
          '<li><b>' + num(S.deals.length) + '</b><span>Open deals</span></li>' +
          '<li><b>' + num(stateCount(S)) + '</b><span>States covered</span></li>' +
        '</ul>') +
      dealsCard(S) + statesCard(S) + signupsCard(S);
  }

  function stateCount(S){
    const set = new Set();
    S.buyers.filter(x => x.active).forEach(x => (x.states || []).forEach(v => set.add(v)));
    S.signups.filter(x => x.status === 'new').forEach(x => (x.states || []).forEach(v => set.add(v)));
    return set.size;
  }

  function buyerLabel(S, x){
    const n = S.names[x.id];
    return n && n.name ? esc(n.name) : '<span class="b1-muted">' + esc('Buyer') + ' · ' + esc(priceText(x)) + '</span>';
  }

  function dealsCard(S){
    if (!S.deals.length) return card('Deals and the buyers who fit', '', empty('No open deals yet. Add a deal in the Deal CRM and the buyers who fit show here.'));
    const rows = S.deals.map(d => {
      const price = dealPrice(d);
      const cm = S.buyers.map(x => ({ x, fit:crmFit(x, d, price) })).filter(m => m.fit).sort((a, b) => ORDER[a.fit] - ORDER[b.fit]);
      const sm = S.signups.filter(x => x.status === 'new').map(x => ({ x, fit:signupFit(x, d, price) })).filter(m => m.fit).sort((a, b) => ORDER[a.fit] - ORDER[b.fit]);
      const dn = S.dnames[d.id];
      const title = dn && (dn.name || dn.loc) ? esc(dn.name || dn.loc) : esc((d.kind === 'land' ? 'Land deal' : 'House deal'));
      const crmList = cm.length ? '<ul class="b1-fits">' + cm.slice(0, 8).map(m => '<li>' + buyerLabel(S, m.x) + ' ' + pill(FITTXT[m.fit], m.fit === 'county' ? 'ok' : 'plain') + '</li>').join('') + (cm.length > 8 ? '<li class="b1-muted">+' + (cm.length - 8) + ' more</li>' : '') + '</ul>' : '<span class="b1-muted">' + esc('None yet') + '</span>';
      const suList = sm.length ? '<ul class="b1-fits">' + sm.slice(0, 6).map(m => '<li><b>' + esc(m.x.name) + '</b> ' + pill(FITTXT[m.fit], m.fit === 'county' ? 'ok' : 'plain') + '</li>').join('') + (sm.length > 6 ? '<li class="b1-muted">+' + (sm.length - 6) + ' more</li>' : '') + '</ul>' : '<span class="b1-muted">' + esc('None') + '</span>';
      return tr([
        '<b>' + title + '</b><small class="r19-sub">' + esc(placeText(d)) + ' · ' + esc(STAGE[d.stage] || d.stage || '') + '</small>',
        price != null ? esc(usd0(price)) + '<small class="r19-sub">' + esc(+d.max_offer > 0 ? 'max offer' : 'value') + '</small>' : '<span class="b1-muted">' + esc('No price yet') + '</span>',
        '<b class="b1-n">' + cm.length + '</b>' + crmList,
        '<b class="b1-n">' + sm.length + '</b>' + suList,
        '<a class="p-btn is-ghost" href="' + CRM + '#id=' + encodeURIComponent(d.id) + '">Open in Deal CRM</a>'
      ]);
    });
    const note = S.unlocked ? '' : '<p class="p-hint b1-lock">Buyer and deal names are encrypted with the team passphrase. Open the Deal CRM on this device and tick “Keep the CRM unlocked” to see names here too.</p>';
    return card('Deals and the buyers who fit', 'price checked: max offer, or value when there’s no max offer', note + table(['Deal', 'Price', 'Deal CRM buyers', 'New sign-ups', ''], rows));
  }

  function statesCard(S){
    const map = {};
    const add = (st, kind, x) => { const m = map[st] = map[st] || { crm:0, su:0, lo:null, hi:null, open:false }; m[kind]++; const lo = x.price_min == null ? 0 : +x.price_min; m.lo = m.lo == null ? lo : Math.min(m.lo, lo); if (x.price_max == null) m.open = true; else m.hi = m.hi == null ? +x.price_max : Math.max(m.hi, +x.price_max); };
    S.buyers.filter(x => x.active).forEach(x => { const st = (x.states || []).length ? x.states : (x.counties || []).length ? ['?'] : ['*']; st.forEach(v => add(v, 'crm', x)); });
    S.signups.filter(x => x.status === 'new').forEach(x => { const st = (x.states || []).length ? x.states : ['*']; st.forEach(v => add(v, 'su', x)); });
    if (!map[HOME]) map[HOME] = { crm:0, su:0, lo:null, hi:null, open:false };
    const keys = Object.keys(map).sort((a, b) => a === HOME ? -1 : b === HOME ? 1 : a === '*' ? 1 : b === '*' ? -1 : (map[b].crm + map[b].su) - (map[a].crm + map[a].su) || a.localeCompare(b));
    const label = k => k === '*' ? 'Any state' : k === '?' ? 'Counties only' : (STATES[k] || k);
    const range = m => m.lo == null ? '-' : !m.lo && m.open ? 'Any price' : m.open ? usd0(m.lo) + ' and up' : !m.lo ? 'Up to ' + usd0(m.hi) : usd0(m.lo) + ' to ' + usd0(m.hi);
    const rows = keys.map(k => tr(['<b>' + esc(label(k)) + '</b>' + (k === HOME ? ' ' + pill('First market', 'ok') : ''), esc(num(map[k].crm)), esc(num(map[k].su)), esc(range(map[k]))]));
    const gap = (map[HOME].crm + map[HOME].su) === 0 ? '<p class="p-hint">No buyers in Michigan yet. Share the sign-up link with Michigan cash buyers before the FSBO calls bring in deals there.</p>' : '';
    return card('Where your buyers buy', 'active Deal CRM buyers and new sign-ups', gap + table(['State', 'Deal CRM buyers', 'New sign-ups', 'Price range'], rows));
  }

  function signupsCard(S){
    const list = S.signups.filter(x => S.show === 'all' || x.status === 'new');
    const tabs = '<div class="b1-tabs" role="group"><button type="button" class="p-btn' + (S.show === 'new' ? '' : ' is-ghost') + '" data-b1show="new">New</button><button type="button" class="p-btn' + (S.show === 'all' ? '' : ' is-ghost') + '" data-b1show="all">All</button></div>';
    const BST = { new:'New', added:'Added to CRM', not_a_fit:'Not a fit' };
    const btn = (x, st, label, cls) => '<button type="button" class="p-btn is-ghost b1-st' + (cls ? ' ' + cls : '') + '" data-id="' + x.id + '" data-st="' + st + '">' + esc(label) + '</button>';
    const rows = list.map(x => tr([
      '<b>' + esc(x.name) + '</b>' + (x.company ? '<small class="r19-sub">' + esc(x.company) + '</small>' : '') + '<small class="r19-sub">' + esc(fmtPhone(x.phone)) + (x.email ? ' · ' + esc(x.email) : '') + '</small><small class="r19-sub">' + esc(when(x.created_at)) + ' · ' + esc(BST[x.status] || x.status) + '</small>',
      '<b>' + esc((x.states || []).join(', ') || 'Any state') + '</b><small class="r19-sub">' + esc(priceText(x)) + '</small>' + (x.areas ? '<small class="r19-sub">' + esc(x.areas) + '</small>' : ''),
      esc(kindText(x.kinds)) + ((x.types || []).length ? '<small class="r19-sub">' + esc(x.types.join(', ')) + '</small>' : '') + ((x.rehab || []).length ? '<small class="r19-sub">' + esc(x.rehab.join(', ')) + '</small>' : ''),
      esc([x.funding && FUND[x.funding], x.close_days && 'closes in ' + x.close_days + ' days', x.per_year && x.per_year + ' deals a year'].filter(Boolean).join(' · ') || '-') + (x.notes ? '<small class="r19-sub">' + esc(x.notes) + '</small>' : ''),
      '<div class="b1-acts">' + (x.status === 'new' ? '<a class="p-btn" href="' + CRM + '#buyers">Add in the Deal CRM</a>' + btn(x, 'not_a_fit', 'Not a fit') : btn(x, 'new', 'Back to new')) + btn(x, 'remove', 'Remove', 'is-danger') + '</div>'
    ]));
    return card('Buyer sign-ups', 'from amrabdelgawad.site/buyers', tabs +
      '<p class="p-hint">“Add in the Deal CRM” opens the Cash buyers page, where the buyer is saved encrypted and taken off this list.</p>' +
      (rows.length ? table(['Buyer', 'Where and price', 'What they buy', 'How they buy', ''], rows) : empty(S.show === 'new' ? 'No new sign-ups. Share the link above with cash buyers.' : 'No sign-ups yet.')), 'b1Signups');
  }

  function wire(body, S, ok){
    body.addEventListener('click', async e => {
      if (e.target.closest('#b1Copy')) {
        try { await navigator.clipboard.writeText(SIGNUP_URL); PX.say('b1Msg', 'Link copied'); } catch (x) { PX.say('b1Msg', SIGNUP_URL); }
        return;
      }
      const sh = e.target.closest('[data-b1show]');
      if (sh) { S.show = sh.dataset.b1show; redrawSignups(body, S); return; }
      const bs = e.target.closest('.b1-st'); if (!bs) return;
      const st = bs.dataset.st, id = Number(bs.dataset.id);
      if (st === 'remove' && !confirm('Remove this sign-up for good?')) return;
      bs.disabled = true;
      const r = await safe(db().rpc('buyer_signup_set', { p_id:id, p_status:st }));
      if (!ok()) return;
      if (r.error) { bs.disabled = false; (window.TalentsApp && window.TalentsApp.toast || alert)('Couldn’t save that. Try again.'); return; }
      if (st === 'remove') S.signups = S.signups.filter(x => x.id !== id);
      else S.signups.forEach(x => { if (x.id === id) x.status = st; });
      draw(body, S);
    });
  }
  function redrawSignups(body, S){
    const old = body.querySelector('#b1Signups'); if (!old) return;
    const t = document.createElement('div'); t.innerHTML = signupsCard(S); old.replaceWith(t.firstElementChild);
  }
})();
