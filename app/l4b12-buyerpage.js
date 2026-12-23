// Lane 4 batch 12 (Dec 23 2026): saved searches and reviews on the private buyer page (/buyer/#t=TOKEN).
// The link is the sign-in: every function checks it in the database. All text is added with textContent.
(function(){
  'use strict';
  const cfg = window.TRACKER_CONFIG || {};
  const main = document.getElementById('wpMain');
  if (!main || !cfg.supabaseUrl) return;
  const token = () => (new URLSearchParams(location.hash.slice(1)).get('t') || '').replace(/[^A-Za-z0-9_-]/g, '');
  const rpc = (name, body) => fetch(cfg.supabaseUrl + '/rest/v1/rpc/' + name, { method:'POST', headers:{ apikey:cfg.supabaseKey, 'Content-Type':'application/json' }, body:JSON.stringify(body) }).then(r => r.ok ? r.json() : null).catch(() => null);
  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const money = n => n > 0 ? '$' + Math.round(n).toLocaleString('en-US') : '';
  const field = (label, attrs) => { const l = make('label', '', label), i = document.createElement(attrs.tag || 'input'); delete attrs.tag; Object.entries(attrs).forEach(([k, v]) => i.setAttribute(k, v)); l.append(i); return [l, i]; };
  const searches = make('div', 'wp-card wp-form'), reviews = make('div', 'wp-card wp-form');
  searches.id = 'l4Searches'; reviews.id = 'l4Reviews';
  const wrap = make('div'); wrap.append(searches, reviews); wrap.hidden = true; main.after(wrap);
  let asked = '';

  function drawSearches(list){
    searches.textContent = '';
    searches.append(make('h2', '', 'Saved searches'), make('p', 'wp-hint', 'Save what you look for and see which open deals fit each one.'));
    list.forEach(s => {
      const box = make('div');
      const what = [(s.kinds || []).join(' and '), (s.states || []).join(', '), (s.zips || []).join(', '), s.price_max ? 'up to ' + money(+s.price_max) : ''].filter(Boolean).join(' · ');
      box.append(make('h3', '', s.name), make('p', 'wp-hint', what || 'Any property'));
      (s.deals || []).forEach(d => { const p = make('p'), a = make('a', '', (d.title || 'Deal') + (money(+d.price) ? ', ' + money(+d.price) : '')); a.href = '/deal/#s=' + String(d.slug || '').replace(/[^\w-]/g, ''); p.append(a); box.append(p); });
      if (!(s.deals || []).length) box.append(make('p', '', 'No open deal fits this yet.'));
      const del = make('button', 'btn btn-ghost btn-sm', 'Remove this search'); del.type = 'button';
      del.addEventListener('click', async () => { del.disabled = true; const r = await rpc('l4_buyer_search_remove', { p_token:token(), p_id:s.id }); if (r && r.ok) load(); else del.disabled = false; });
      box.append(del); searches.append(box);
    });
    const form = make('form');
    const [nl, name] = field('Name for this search', { maxlength:'60' });
    const [sl, states] = field('States (like MI, OH)', { maxlength:'60' });
    const [zl, zips] = field('ZIP codes (optional)', { maxlength:'160', inputmode:'numeric' });
    const [pl, price] = field('Highest price', { maxlength:'12', inputmode:'numeric' });
    const kinds = ['land', 'house'].map(k => { const l = make('label', 'wp-chip'), c = document.createElement('input'); c.type = 'checkbox'; c.value = k; l.append(c, make('span', '', k === 'land' ? 'Land' : 'Houses')); return [l, c]; });
    const row = make('div', 'wp-row'); row.append(sl, zl, pl);
    const msg = make('span'); msg.setAttribute('role', 'status');
    const go = make('button', 'btn btn-primary', 'Save this search'); go.type = 'submit';
    const last = make('p'); last.append(go, ' ', msg);
    const chips = make('p'); kinds.forEach(k => chips.append(k[0], ' '));
    form.append(nl, chips, row, last);
    form.addEventListener('submit', async e => {
      e.preventDefault(); go.disabled = true;
      const r = await rpc('l4_buyer_search_save', { p_token:token(), p:{ name:name.value, kinds:kinds.filter(k => k[1].checked).map(k => k[1].value), states:states.value.toUpperCase().split(/[^A-Z]+/).filter(x => x.length === 2), zips:zips.value.split(/[^0-9]+/).filter(x => x.length === 5), price_max:price.value.replace(/\D/g, '') } });
      go.disabled = false;
      if (r && r.ok) load(); else msg.textContent = 'Not saved. You can keep up to 10 searches.';
    });
    searches.append(form);
  }

  function drawReviews(data){
    reviews.textContent = '';
    reviews.append(make('h2', '', 'Reviews from buyers'));
    (data.reviews || []).forEach(x => { const q = make('div'); q.append(make('p', '', x.body), make('p', 'wp-hint', (x.name || 'A buyer') + ' · ' + x.rating + ' out of 5')); reviews.append(q); });
    if (data.waiting) reviews.append(make('p', 'wp-hint', 'Thank you. Your review is waiting to be read.'));
    const form = make('form');
    const [rl, rating] = field('Your rating', { tag:'select' });
    [5, 4, 3, 2, 1].forEach(n => { const o = make('option', '', n + ' out of 5'); o.value = n; rating.append(o); });
    const [bl, text] = field('How were our deals for you?', { tag:'textarea', maxlength:'600', rows:'3' });
    const msg = make('span'); msg.setAttribute('role', 'status');
    const go = make('button', 'btn btn-primary', 'Send my review'); go.type = 'submit';
    const last = make('p'); last.append(go, ' ', msg);
    form.append(rl, bl, make('p', 'wp-hint', 'If approved, other buyers on their private pages see it with your first name.'), last);
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (text.value.trim().length < 5) { msg.textContent = 'Please write a few words.'; return; }
      go.disabled = true;
      const r = await rpc('l4_buyer_review_add', { p_token:token(), p_rating:+rating.value, p_body:text.value });
      go.disabled = false;
      if (r && r.ok) load(); else msg.textContent = 'Not sent. Please try again later.';
    });
    reviews.append(form);
  }

  async function load(){
    const t = token(); asked = t; 
    if (!t) { wrap.hidden = true; return; }
    const [s, r] = await Promise.all([rpc('l4_buyer_searches_get', { p_token:t }), rpc('l4_buyer_reviews_get', { p_token:t })]);
    if (asked !== t) return;
    // Nothing shows for a link the database does not know
    if (!s || !s.ok || !r || !r.ok) { wrap.hidden = true; return; }
    wrap.hidden = false; drawSearches(s.searches || []); drawReviews(r);
  }
  window.addEventListener('hashchange', load);
  load();
})();
