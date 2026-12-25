// Lane 4 batch 13 (Dec 23 2026): buyer areas, the monthly buyer webinar and signed contracts by deal. Owner only.
//   #buyareas     draw each buyer's buy areas on a plain coordinate map and find who covers a spot
//   #buyerwebinar plan the monthly deal webinar; buyers answer on their private page
//   #events       the sessions on the public /events/ page and who signed up
//   #signedfiles  signed contracts filed under their deal
// No street map or outside service is used. Nothing is sent or paid.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, usd, card, empty, f, opt, table, tr, page, isOwner, fmtDay, fmtTime } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const ltr = x => '<span dir="ltr">' + esc(x) + '</span>';
  const hint = t => '<p class="p-hint">' + esc(t) + '</p>';
  const btn = (attr, label, ghost) => '<button type="button" class="p-btn' + (ghost ? ' is-ghost' : '') + '" ' + attr + '>' + esc(label) + '</button>';
  const on = (box, type, s, fn) => box.addEventListener(type, e => { const t = e.target.closest(s); if (t && box.contains(t)) fn(e, t); });
  const loadErr = () => '<p class="p-card p-empty">' + esc('Could not load your saved records. Try again.') + '</p>';
  const input = (name, type, extra) => '<input type="' + (type || 'text') + '" name="' + name + '"' + (extra || '') + '>';
  const select = (name, list, v) => '<select name="' + name + '">' + list.map(([x, l]) => opt(x, l, String(x) === String(v))).join('') + '</select>';
  const sure = t => { if (t.dataset.sure === '1') return true; t.dataset.sure = '1'; t.textContent = 'Tap again to remove'; return false; };
  const day = d => d ? fmtDay(d, { weekday:'short', month:'short', day:'numeric', year:'numeric' }) : '-';

  function make(key, title, sub, open){
    V[key] = { title, sec:'owner', async open(el, ok){
      const body = page(el, 'Deals', title, sub);
      if (!ok() || !isOwner()) return;
      body.innerHTML = '<div class="l4-out"></div>';
      await open(body.querySelector('.l4-out'), ok, () => V[key].open(el, ok));
    }};
  }
  async function buyers(){
    const r = await safe(db().from('buyers').select('id,states,active,enc').limit(2000));
    const L = window.L4Tools, rows = r.data || [], key = rows.length && L && L.crmKey ? await L.crmKey() : null, names = {};
    for (const b of rows) { const o = key ? await L.dec(b.enc, key) : null; names[b.id] = (o && o.name) || ['Buyer', (b.states || []).join(', '), '#' + String(b.id).slice(-4)].filter(Boolean).join(' · '); }
    return { rows, names, error:r.error };
  }

  // ---------- buyer areas ----------
  const coord = s => { const m = String(s || '').match(/^\s*\(?\s*(-?\d{1,2}(?:\.\d+)?)\s*[,\s]\s*(-?\d{1,3}(?:\.\d+)?)\s*\)?\s*$/); return m && Math.abs(+m[1]) <= 85 && Math.abs(+m[2]) <= 180 ? [+m[1], +m[2]] : null; };
  const miles = (a, b) => { const k = Math.PI / 180, x = Math.sin((b[0] - a[0]) * k / 2), y = Math.sin((b[1] - a[1]) * k / 2); return 7917.6 * Math.asin(Math.sqrt(x * x + Math.cos(a[0] * k) * Math.cos(b[0] * k) * y * y)); };
  const inside = (p, a) => {
    if (a.shape === 'circle') return miles(a.points[0], p) <= +a.miles;
    let hit = false; const q = a.points;
    for (let i = 0, j = q.length - 1; i < q.length; j = i++)
      if ((q[i][0] > p[0]) !== (q[j][0] > p[0]) && p[1] < (q[j][1] - q[i][1]) * (p[0] - q[i][0]) / (q[j][0] - q[i][0]) + q[i][1]) hit = !hit;
    return hit;
  };
  // A square view, `wide` miles across, with north up
  const view = (c, wide) => {
    const W = 600, kla = 69, klo = 69 * Math.max(0.1, Math.cos(c[0] * Math.PI / 180)), s = W / wide;
    return { W, s, xy:p => [W / 2 + (p[1] - c[1]) * klo * s, W / 2 - (p[0] - c[0]) * kla * s], ll:(x, y) => [c[0] - (y - W / 2) / s / kla, c[1] + (x - W / 2) / s / klo] };
  };
  const n1 = x => x.toFixed(1);
  function mapSvg(v, wide, areas, deals, draft, spot, names){
    const step = wide <= 12 ? 1 : wide <= 30 ? 5 : wide <= 120 ? 10 : wide <= 300 ? 25 : 100;
    let g = '';
    for (let d = -Math.floor(wide / 2 / step) * step; d <= wide / 2; d += step) { const p = n1(v.W / 2 + d * v.s); g += '<line x1="' + p + '" y1="0" x2="' + p + '" y2="600"/><line x1="0" y1="' + p + '" x2="600" y2="' + p + '"/>'; }
    const shape = (a, color, label) => {
      const pts = a.points.map(p => v.xy(p));
      const el = a.shape === 'circle' ? '<circle cx="' + n1(pts[0][0]) + '" cy="' + n1(pts[0][1]) + '" r="' + n1(+a.miles * v.s) + '"/>' : '<polygon points="' + pts.map(p => n1(p[0]) + ',' + n1(p[1])).join(' ') + '"/>';
      return '<g fill="' + color + '" fill-opacity=".14" stroke="' + color + '" stroke-width="2"><title>' + esc(label) + '</title>' + el + '</g>';
    };
    const dot = (p, color, label) => { const [x, y] = v.xy(p); return '<circle cx="' + n1(x) + '" cy="' + n1(y) + '" r="6" fill="' + color + '" stroke="#0B0B0B"><title>' + esc(label) + '</title></circle>'; };
    return '<svg class="l4-areamap" viewBox="0 0 600 600" role="img" aria-label="Buyer areas on a coordinate grid, north up"><rect width="600" height="600" fill="none" stroke="currentColor" stroke-opacity=".35"/>' +
      '<g stroke="currentColor" stroke-opacity=".12">' + g + '</g>' +
      areas.map(a => shape(a, '#3b82f6', (names[a.buyer_id] || 'Buyer') + ' · ' + a.name)).join('') +
      (draft.points.length > 2 || (draft.shape === 'circle' && draft.points.length) ? shape(draft, '#e3aa35', 'New area') : '') +
      (draft.shape === 'poly' ? draft.points.map(p => dot(p, '#e3aa35', 'Corner')).join('') : '') +
      deals.map(d => dot([d.lat, d.lng], '#16a34a', d.title || 'Deal')).join('') + (spot ? dot(spot, '#dc2626', 'Spot') : '') + '</svg>' +
      '<p class="p-hint"><span>' + esc('Grid squares, miles:') + '</span> ' + ltr(String(step)) + '</p>';
  }
  make('buyareas', 'Buyer buy areas', 'Draw where each buyer buys, then see who covers a property. Copy coordinates from any map app.', async (box, ok, reload) => {
    const [b, a, d] = await Promise.all([buyers(), safe(db().from('l4_buyer_areas').select('*').order('id').limit(1000)), safe(db().from('deal_pages').select('title,lat,lng').limit(500))]);
    if (!ok()) return;
    if (b.error || a.error) { box.innerHTML = loadErr(); return; }
    if (!b.rows.length) { box.innerHTML = card('Buy areas', '', empty('Add a buyer on the Buyers page first.') + '<a class="p-btn" href="#buyers">Buyers</a>'); return; }
    const areas = a.data || [], deals = (d.data || []).filter(x => x.lat != null && x.lng != null), names = b.names;
    const s = { center:(areas[0] && areas[0].points[0]) || (deals[0] && [deals[0].lat, deals[0].lng]) || [32.7767, -96.797], wide:40, spot:null, draft:{ shape:'poly', points:[], miles:5 } };
    box.innerHTML = '<section class="p-card"><form class="px-form" data-view novalidate>' +
      f('Map centre (latitude, longitude)', input('center', 'text', ' dir="ltr" maxlength="40"')) +
      f('Map width', select('wide', [[10, '10 miles'], [40, '40 miles'], [100, '100 miles'], [300, '300 miles'], [900, '900 miles']], s.wide)) +
      '<div class="px-tools"><button type="submit" class="p-btn">Show this area</button></div></form><div data-map></div></section>' +
      '<section class="p-card"><h3>New area</h3><form class="px-form" data-area novalidate>' +
      f('Buyer', select('buyer', b.rows.map(x => [x.id, names[x.id]]))) + f('Area name', input('name', 'text', ' maxlength="80" dir="auto"')) +
      f('Shape', select('shape', [['poly', 'Drawn corners'], ['circle', 'Circle around a point']])) + f('Circle radius in miles', input('miles', 'number', ' min="0.5" max="500" step="0.5" value="5"')) +
      '<p class="p-hint px-wide">Tap the map to place corners (3 to 40), or the circle centre.</p>' +
      '<div class="px-wide px-tools"><button type="submit" class="p-btn">Save area</button>' + btn('data-undo', 'Undo last point', true) + btn('data-clear', 'Clear', true) + '</div><p class="p-hint px-wide" role="status" data-say></p></form></section>' +
      '<section class="p-card"><h3>Who buys here</h3><form class="px-form" data-spot novalidate>' + f('Property (latitude, longitude)', input('spot', 'text', ' dir="ltr" maxlength="40"')) +
      (deals.length ? f('Or pick a deal page', select('deal', [['', 'Pick one']].concat(deals.map((x, i) => [i, x.title || 'Deal'])))) : '') +
      '<div class="px-tools"><button type="submit" class="p-btn">Find buyers</button></div></form><div data-hits></div></section>' +
      card('Saved areas', '', areas.length ? table(['Buyer', 'Area', 'Shape', ''], areas.map(x => tr([esc(names[x.buyer_id] || 'Removed buyer'), esc(x.name),
        x.shape === 'circle' ? ltr(String(+x.miles)) + ' <span>' + esc('mile circle') + '</span>' : ltr(String(x.points.length)) + ' <span>' + esc('corners') + '</span>',
        '<span class="px-tools">' + btn('data-go="' + x.id + '"', 'Show', true) + btn('data-del="' + x.id + '"', 'Remove', true) + '</span>']))) : empty('No areas yet.'));
    const vf = box.querySelector('[data-view]'), af = box.querySelector('[data-area]'), sf = box.querySelector('[data-spot]'), map = box.querySelector('[data-map]');
    const say = t => { af.querySelector('[data-say]').textContent = t; };
    const draw = () => { vf.elements.center.value = s.center[0].toFixed(5) + ', ' + s.center[1].toFixed(5); map.innerHTML = mapSvg(view(s.center, s.wide), s.wide, areas, deals, s.draft, s.spot, names); };
    draw();
    vf.addEventListener('submit', e => { e.preventDefault(); const c = coord(vf.elements.center.value); if (c) s.center = c; s.wide = +vf.elements.wide.value; draw(); });
    on(map, 'click', 'svg', (e, svg) => {
      const r = svg.getBoundingClientRect(), v = view(s.center, s.wide), p = v.ll((e.clientX - r.left) / r.width * v.W, (e.clientY - r.top) / r.height * v.W).map(x => +x.toFixed(5));
      if (s.draft.shape === 'circle') s.draft.points = [p]; else if (s.draft.points.length < 40) s.draft.points.push(p);
      say(''); draw();
    });
    af.addEventListener('input', () => { if (af.elements.shape.value !== s.draft.shape) s.draft.points = []; s.draft.shape = af.elements.shape.value; s.draft.miles = +af.elements.miles.value || 5; draw(); });
    on(box, 'click', '[data-undo]', () => { s.draft.points.pop(); draw(); });
    on(box, 'click', '[data-clear]', () => { s.draft.points = []; say(''); draw(); });
    af.addEventListener('submit', async e => {
      e.preventDefault();
      const name = af.elements.name.value.trim(), circle = s.draft.shape === 'circle', m = +af.elements.miles.value;
      if (!name) return say('Give the area a name.');
      if (s.draft.points.length < (circle ? 1 : 3)) return say('Tap the map to place the points first.');
      if (circle && !(m >= 0.5 && m <= 500)) return say('Enter a radius from 0.5 to 500 miles.');
      const b2 = af.querySelector('[type=submit]'); b2.disabled = true;
      const r = await safe(db().from('l4_buyer_areas').insert({ buyer_id:af.elements.buyer.value, name, shape:s.draft.shape, points:s.draft.points, miles:circle ? m : null }));
      if (!ok()) return; b2.disabled = false;
      if (r.error) return say('Could not save. Check the entries and try again.');
      reload();
    });
    sf.addEventListener('input', e => { if (e.target.name === 'deal' && e.target.value !== '') { const x = deals[+e.target.value]; sf.elements.spot.value = x.lat + ', ' + x.lng; } });
    sf.addEventListener('submit', e => {
      e.preventDefault();
      const out = box.querySelector('[data-hits]'), p = coord(sf.elements.spot.value);
      if (!p) { out.innerHTML = hint('Enter a latitude and longitude, like 32.77670, -96.79700.'); return; }
      s.spot = p; s.center = p; draw();
      const hits = areas.filter(x => inside(p, x) && names[x.buyer_id]);
      out.innerHTML = hits.length ? table(['Buyer', 'Area'], hits.map(x => tr([esc(names[x.buyer_id]), esc(x.name)]))) : empty('No saved area covers this spot.');
    });
    on(box, 'click', '[data-go]', (e, t) => { const x = areas.find(y => String(y.id) === t.dataset.go); if (!x) return; s.center = x.points[0]; draw(); map.scrollIntoView({ block:'center' }); });
    on(box, 'click', '[data-del]', async (e, t) => {
      if (!sure(t)) return; t.disabled = true;
      const r = await safe(db().from('l4_buyer_areas').delete().eq('id', +t.dataset.del)); if (!ok()) return;
      if (r.error) { t.disabled = false; t.textContent = 'Not removed'; return; }
      reload();
    });
  });

  // ---------- webinar ----------
  const local = d => { const x = new Date(d), p = v => String(v).padStart(2, '0'); return x.getFullYear() + '-' + p(x.getMonth() + 1) + '-' + p(x.getDate()) + 'T' + p(x.getHours()) + ':' + p(x.getMinutes()); };
  const nextMonth = d => { const x = new Date(d); x.setDate(x.getDate() + 28); return x; };
  make('buyerwebinar', 'Buyer webinar', 'Set the date and your meeting link. Buyers see the next one on their private page and say if they are coming.', async (box, ok, reload) => {
    const [w, r] = await Promise.all([safe(db().from('l4_webinars').select('*').order('starts_at', { ascending:false }).limit(50)), safe(db().from('l4_webinar_rsvps').select('webinar_id,coming').limit(5000))]);
    if (!ok()) return;
    if (w.error || r.error) { box.innerHTML = loadErr(); return; }
    const rows = w.data || [], yes = id => (r.data || []).filter(x => x.webinar_id === id && x.coming).length, no = id => (r.data || []).filter(x => x.webinar_id === id && !x.coming).length;
    box.innerHTML = '<section class="p-card"><form class="px-form" data-form novalidate>' +
      f('Title', input('title', 'text', ' maxlength="120" dir="auto"')) + f('Date and time (your time)', input('starts', 'datetime-local')) +
      '<div class="px-wide">' + f('Meeting link', input('link', 'url', ' maxlength="300" dir="ltr" placeholder="https://"')) + '</div>' +
      '<div class="px-wide">' + f('Deals and topics', '<textarea name="agenda" rows="4" maxlength="1500" dir="auto"></textarea>') + '</div>' +
      '<div class="px-wide px-tools"><button type="submit" class="p-btn">Save</button>' + (rows.length ? btn('data-repeat', 'Copy the last one, four weeks later', true) : '') + '</div><p class="p-hint px-wide" role="status" data-say></p></form></section>' +
      card('Webinars', '', rows.length ? table(['When', 'Title', 'Coming', 'Not coming', ''], rows.map(x => tr([esc(day(x.starts_at)) + ' ' + ltr(fmtTime(x.starts_at)), esc(x.title), ltr(String(yes(x.id))), ltr(String(no(x.id))),
        '<span class="px-tools">' + btn('data-edit="' + x.id + '"', 'Change', true) + btn('data-del="' + x.id + '"', 'Remove', true) + '</span>']))) : empty('No webinar planned yet.')) +
      hint('Nothing is sent. Tell buyers yourself, or let them see it on their private page.');
    const form = box.querySelector('[data-form]'), el = form.elements, say = t => { form.querySelector('[data-say]').textContent = t; };
    const fill = (x, when, id) => { el.title.value = x.title; el.starts.value = local(when); el.link.value = x.link; el.agenda.value = x.agenda; if (id) form.dataset.id = id; else delete form.dataset.id; say(''); form.scrollIntoView({ block:'start' }); };
    on(box, 'click', '[data-repeat]', () => fill(rows[0], nextMonth(rows[0].starts_at)));
    on(box, 'click', '[data-edit]', (e, t) => { const x = rows.find(y => String(y.id) === t.dataset.edit); fill(x, x.starts_at, x.id); });
    on(box, 'click', '[data-del]', async (e, t) => {
      if (!sure(t)) return; t.disabled = true;
      const q = await safe(db().from('l4_webinars').delete().eq('id', +t.dataset.del)); if (!ok()) return;
      if (q.error) { t.disabled = false; t.textContent = 'Not removed'; return; }
      reload();
    });
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const title = el.title.value.trim(), link = el.link.value.trim(), when = el.starts.value ? new Date(el.starts.value) : null;
      if (!title || !when) return say('Enter a title and the date and time.');
      if (link && !/^https:\/\/[^\s"<>]+$/.test(link)) return say('The link must start with https://');
      const row = { title, starts_at:when.toISOString(), link, agenda:el.agenda.value.trim() };
      const q = form.dataset.id ? await safe(db().from('l4_webinars').update(row).eq('id', +form.dataset.id)) : await safe(db().from('l4_webinars').insert(row));
      if (!ok()) return;
      if (q.error) return say('Could not save. Check the entries and try again.');
      reload();
    });
  });

  // ---------- newsletter: the issues on /newsletter/ and who gets what ----------
  V.newsletter = { title:'Newsletter', sec:'owner', async open(el, ok){
    const body = page(el, 'Site', 'Newsletter', 'Write an issue, show it on the newsletter page, and open an email to the people who chose that topic.');
    if (!ok() || !isOwner()) return;
    body.innerHTML = '<div class="l4-out"></div>';
    const box = body.querySelector('.l4-out'), reload = () => V.newsletter.open(el, ok);
    const [w, r] = await Promise.all([safe(db().from('newsletter_issues').select('*').order('id', { ascending:false }).limit(60)), safe(db().from('course_lists').select('email,topics,unsubscribed_at,pref_token').eq('kind', 'newsletter').limit(2000))]);
    if (!ok()) return;
    if (w.error || r.error) { box.innerHTML = loadErr(); return; }
    const rows = w.data || [], on_ = (r.data || []).filter(x => !x.unsubscribed_at), TOPIC = [['courses', 'Courses'], ['deals', 'Deals'], ['jobs', 'Jobs']];
    const mail = x => { const to = on_.filter(y => (y.topics || []).includes(x.topic)).map(y => y.email); if (!to.length) return '';
      return '<a class="p-btn is-ghost" href="' + esc('mailto:?bcc=' + to.map(encodeURIComponent).join(',') + '&subject=' + encodeURIComponent(x.title) + '&body=' + encodeURIComponent(x.body + '\n\nTo stop these emails, reply with the word stop.')) + '">' + esc('Write the email') + '</a>'; };
    box.innerHTML = '<section class="p-card"><form class="px-form" data-form novalidate>' +
      f('Title', input('title', 'text', ' maxlength="140" dir="auto"')) + f('Topic', select('topic', TOPIC, 'courses')) + f('Date shown (empty keeps it a draft)', input('on', 'date')) +
      '<div class="px-wide">' + f('Text', '<textarea name="text" rows="8" maxlength="8000" dir="auto"></textarea>') + '</div>' +
      '<div class="px-wide px-tools"><button type="submit" class="p-btn">Save</button></div><p class="p-hint px-wide" role="status" data-say></p></form></section>' +
      card('Issues', on_.length + ' subscribers', rows.length ? table(['Date', 'Title', 'Topic', ''], rows.map(x => tr([esc(x.published_on ? day(x.published_on) : 'Draft'), esc(x.title), esc(x.topic), '<span class="px-tools">' + mail(x) + btn('data-edit="' + x.id + '"', 'Change', true) + btn('data-del="' + x.id + '"', 'Remove', true) + '</span>']))) : empty('No issue written yet.')) +
      hint('Nothing is sent for you. The email button opens your mail app with the subscribers in the hidden copy line.');
    const form = box.querySelector('[data-form]'), e2 = form.elements, say = t => { form.querySelector('[data-say]').textContent = t; };
    on(box, 'click', '[data-edit]', (e, t) => { const x = rows.find(y => String(y.id) === t.dataset.edit); e2.title.value = x.title; e2.topic.value = x.topic; e2.on.value = x.published_on || ''; e2.text.value = x.body; form.dataset.id = x.id; say(''); form.scrollIntoView({ block:'start' }); });
    on(box, 'click', '[data-del]', async (e, t) => { if (!sure(t)) return; t.disabled = true; const q = await safe(db().from('newsletter_issues').delete().eq('id', +t.dataset.del)); if (!ok()) return; if (q.error) { t.disabled = false; return; } reload(); });
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const title = e2.title.value.trim(); if (!title) return say('Enter a title.');
      const row = { title, topic:e2.topic.value, published_on:e2.on.value || null, body:e2.text.value.trim() };
      const q = form.dataset.id ? await safe(db().from('newsletter_issues').update(row).eq('id', +form.dataset.id)) : await safe(db().from('newsletter_issues').insert(row));
      if (!ok()) return;
      if (q.error) return say('Could not save. Check the entries and try again.');
      reload();
    });
  }};

  // ---------- click map: where visitors click on a public page ----------
  V.clickmap = { title:'Click map', sec:'owner', async open(el, ok){
    const body = page(el, 'Site', 'Click map', 'Where visitors click on your public pages, counted on your own database with no names and no cookies.');
    if (!ok() || !isOwner()) return;
    body.innerHTML = '<div class="l4-out"></div>';
    const box = body.querySelector('.l4-out');
    const since = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
    const r = await safe(db().from('click_points').select('page,device,x,y,label,n').gte('day', since).limit(10000));
    if (!ok()) return;
    if (r.error) { box.innerHTML = loadErr(); return; }
    const rows = r.data || [];
    if (!rows.length) { box.innerHTML = empty('No clicks counted yet. They show up as visitors use the public pages.'); return; }
    const pages = [...new Set(rows.map(x => x.page))].sort();
    box.innerHTML = '<section class="p-card"><div class="px-form">' + f('Page', select('pg', pages.map(x => [x, x]), pages[0])) + f('Screen', select('dv', [['phone', 'Phone'], ['desktop', 'Computer']], 'phone')) + '</div></section><div data-map></div>';
    const map = box.querySelector('[data-map]');
    const draw = () => {
      const pg = box.querySelector('[name=pg]').value, dv = box.querySelector('[name=dv]').value, pts = rows.filter(x => x.page === pg && x.device === dv);
      const names = {}; pts.forEach(x => { if (x.label) names[x.label] = (names[x.label] || 0) + x.n; });
      const top = Object.entries(names).sort((a, b) => b[1] - a[1]).slice(0, 15), max = Math.max(1, ...pts.map(x => x.n)), w = dv === 'phone' ? 375 : 1100;
      map.innerHTML = card('Most clicked', pts.reduce((a, x) => a + x.n, 0) + ' clicks in 30 days', top.length ? table(['Button or link', 'Clicks'], top.map(([k, n]) => tr([esc(k), ltr(String(n))]))) : empty('No clicks on this screen size yet.')) +
        '<section class="p-card" dir="ltr" style="overflow:auto;max-height:70vh"><div data-wrap style="position:relative;width:' + w + 'px"><iframe title="' + esc(pg) + '" src="' + esc(pg) + '?embed=1" style="width:' + w + 'px;height:900px;border:0;display:block;pointer-events:none" scrolling="no"></iframe>' +
        pts.map(x => '<i style="position:absolute;left:' + x.x + '%;top:' + (x.y + 20) + 'px;width:26px;height:26px;margin:-13px;border-radius:50%;pointer-events:none;background:rgba(214,69,65,' + (0.25 + 0.6 * x.n / max).toFixed(2) + ')"></i>').join('') + '</div></section>';
      const fr = map.querySelector('iframe');
      fr.addEventListener('load', () => setTimeout(() => { try { fr.style.height = Math.min(30000, fr.contentDocument.documentElement.scrollHeight) + 'px'; } catch (e) {} }, 800));
    };
    box.querySelectorAll('select').forEach(s => s.addEventListener('change', draw));
    draw();
  }};

  // ---------- sold deals: what /past-deals/ shows ----------
  V.solddeals = { title:'Sold deals', sec:'owner', async open(el, ok){
    const body = page(el, 'Site', 'Sold deals', 'Mark a published deal page as sold and choose whether the public sees it.');
    if (!ok() || !isOwner()) return;
    body.innerHTML = '<div class="l4-out"></div>';
    const box = body.querySelector('.l4-out');
    const r = await safe(db().from('deal_pages').select('id,title,place,price,sold_on,sold_price,show_sold').order('updated_at', { ascending:false }).limit(100));
    if (!ok()) return;
    if (r.error) { box.innerHTML = loadErr(); return; }
    const rows = r.data || [];
    box.innerHTML = rows.length ? rows.map(d => card(d.title || 'Deal', esc(d.place || ''), '<form class="px-form" data-id="' + esc(d.id) + '" novalidate>' +
      f('Sold on', input('on', 'date', ' value="' + esc(d.sold_on || '') + '"')) + f('Sold price (optional)', input('price', 'number', ' min="0" value="' + esc(d.sold_price == null ? '' : d.sold_price) + '"')) +
      '<label class="px-wide"><input type="checkbox" name="show"' + (d.show_sold ? ' checked' : '') + '> ' + esc('Show on the past deals page') + '</label>' +
      '<div class="px-wide px-tools"><button type="submit" class="p-btn">Save</button></div><p class="p-hint px-wide" role="status" data-say></p></form>')).join('') : empty('No deal pages yet. Publish one from the Deal CRM first.');
    box.querySelectorAll('form').forEach(form => form.addEventListener('submit', async e => {
      e.preventDefault();
      const x = form.elements, say = t => { form.querySelector('[data-say]').textContent = t; };
      if (x.show.checked && !x.on.value) return say('Enter the sold date first.');
      const q = await safe(db().rpc('deal_sold_set', { p_id:+form.dataset.id, p_on:x.on.value || null, p_price:x.price.value === '' ? null : +x.price.value, p_show:x.show.checked }));
      if (!ok()) return;
      say(q.error ? 'Could not save. Check the entries and try again.' : 'Saved.');
    }));
  }};

  // ---------- public events: the sessions on /events/ and who signed up ----------
  V.events = { title:'Public events', sec:'owner', async open(el, ok){
    const body = page(el, 'Site', 'Public events', 'Sessions on your public events page. People sign up there and you send the link yourself.');
    if (!ok() || !isOwner()) return;
    body.innerHTML = '<div class="l4-out"></div>';
    const box = body.querySelector('.l4-out'), reload = () => V.events.open(el, ok);
    const [w, r] = await Promise.all([safe(db().from('public_events').select('*').order('starts_at', { ascending:false }).limit(50)), safe(db().from('event_signups').select('event_id,email,name').order('created_at').limit(2000))]);
    if (!ok()) return;
    if (w.error || r.error) { box.innerHTML = loadErr(); return; }
    const rows = w.data || [], who = id => (r.data || []).filter(x => x.event_id === id);
    const mail = x => { const to = who(x.id).map(y => y.email); if (!to.length) return '';
      const text = x.title + '\n' + day(x.starts_at) + ' ' + fmtTime(x.starts_at) + (x.link ? '\n\nJoin here: ' + x.link : '');
      return '<a class="p-btn is-ghost" href="' + esc('mailto:?bcc=' + to.map(encodeURIComponent).join(',') + '&subject=' + encodeURIComponent(x.title) + '&body=' + encodeURIComponent(text)) + '">' + esc('Write the email') + '</a>'; };
    box.innerHTML = '<section class="p-card"><form class="px-form" data-form novalidate>' +
      f('Title', input('title', 'text', ' maxlength="120" dir="auto"')) + f('Date and time (your time)', input('starts', 'datetime-local')) +
      '<div class="px-wide">' + f('About the session', '<textarea name="about" rows="3" maxlength="1500" dir="auto"></textarea>') + '</div>' +
      '<div class="px-wide">' + f('Meeting link (not shown on the page)', input('link', 'url', ' maxlength="300" dir="ltr" placeholder="https://"')) + '</div>' +
      '<div class="px-wide">' + f('Replay link (shown after the session)', input('replay', 'url', ' maxlength="300" dir="ltr" placeholder="https://"')) + '</div>' +
      '<label class="px-wide"><input type="checkbox" name="listed"> ' + esc('Show on the events page') + '</label>' +
      '<div class="px-wide px-tools"><button type="submit" class="p-btn">Save</button>' + (rows.length ? btn('data-repeat', 'Copy the last one, four weeks later', true) : '') + '</div><p class="p-hint px-wide" role="status" data-say></p></form></section>' +
      card('Sessions', '', rows.length ? table(['When', 'Title', 'On the page', 'Signed up', ''], rows.map(x => tr([esc(day(x.starts_at)) + ' ' + ltr(fmtTime(x.starts_at)), esc(x.title), esc(x.listed ? 'Yes' : 'No'), ltr(String(who(x.id).length)),
        '<span class="px-tools">' + mail(x) + btn('data-edit="' + x.id + '"', 'Change', true) + btn('data-del="' + x.id + '"', 'Remove', true) + '</span>']))) : empty('No session planned yet.')) +
      hint('Nothing is sent for you. The email button opens your mail app with everyone in the hidden copy line.');
    const form = box.querySelector('[data-form]'), el2 = form.elements, say = t => { form.querySelector('[data-say]').textContent = t; };
    const fill = (x, when, id) => { el2.title.value = x.title; el2.starts.value = local(when); el2.about.value = x.about; el2.link.value = x.link; el2.replay.value = id ? x.replay : ''; el2.listed.checked = !!id && x.listed; if (id) form.dataset.id = id; else delete form.dataset.id; say(''); form.scrollIntoView({ block:'start' }); };
    on(box, 'click', '[data-repeat]', () => fill(rows[0], nextMonth(rows[0].starts_at)));
    on(box, 'click', '[data-edit]', (e, t) => { const x = rows.find(y => String(y.id) === t.dataset.edit); fill(x, x.starts_at, x.id); });
    on(box, 'click', '[data-del]', async (e, t) => {
      if (!sure(t)) return; t.disabled = true;
      const q = await safe(db().from('public_events').delete().eq('id', +t.dataset.del)); if (!ok()) return;
      if (q.error) { t.disabled = false; t.textContent = 'Not removed'; return; }
      reload();
    });
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const title = el2.title.value.trim(), link = el2.link.value.trim(), replay = el2.replay.value.trim(), when = el2.starts.value ? new Date(el2.starts.value) : null;
      if (!title || !when) return say('Enter a title and the date and time.');
      if ([link, replay].some(u => u && !/^https:\/\/[^\s"<>]+$/.test(u))) return say('The link must start with https://');
      const row = { title, starts_at:when.toISOString(), about:el2.about.value.trim(), link, replay, listed:el2.listed.checked };
      const q = form.dataset.id ? await safe(db().from('public_events').update(row).eq('id', +form.dataset.id)) : await safe(db().from('public_events').insert(row));
      if (!ok()) return;
      if (q.error) return say('Could not save. Check the entries and try again.');
      reload();
    });
  }};

  // ---------- signed contracts by deal ----------
  const norm = s => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  // Only a single clear match is filed; anything else waits for you
  const match = (env, deals) => {
    const label = norm(env.deal_label), text = ' ' + norm(env.deal_label + ' ' + env.title) + ' ';
    let hit = label ? deals.filter(d => norm(d.label) === label) : [];
    if (!hit.length) hit = deals.filter(d => norm(d.label).length >= 8 && text.includes(' ' + norm(d.label) + ' '));
    return hit.length === 1 ? hit[0] : null;
  };
  make('signedfiles', 'Signed contracts by deal', 'Signed contracts are filed under their deal when the names match. Pick the deal for the rest.', async (box, ok, reload) => {
    const L = window.L4Tools;
    const [e, s, d] = await Promise.all([safe(db().from('esign_envelopes').select('id,title,deal_label,completed_at,signed_key').eq('status', 'completed').order('completed_at', { ascending:false }).limit(300)),
      safe(db().from('l4_signed_files').select('envelope_id,deal_id').limit(2000)), L && L.deals ? L.deals() : { rows:[] }]);
    if (!ok()) return;
    if (e.error || s.error || d.error) { box.innerHTML = loadErr(); return; }
    const envs = e.data || [], deals = d.rows || [], filed = new Map((s.data || []).map(x => [x.envelope_id, x.deal_id]));
    const fresh = envs.filter(x => !filed.has(x.id)).map(x => { const m = match(x, deals); return m ? { envelope_id:x.id, deal_id:String(m.id) } : null; }).filter(Boolean);
    if (fresh.length) { const r = await safe(db().from('l4_signed_files').insert(fresh)); if (!ok()) return; if (!r.error) fresh.forEach(x => filed.set(x.envelope_id, x.deal_id)); }
    if (!envs.length) { box.innerHTML = card('Signed contracts', '', empty('No signed contracts yet.') + '<a class="p-btn" href="#esign">E-sign</a>'); return; }
    const label = {}; deals.forEach(x => { label[String(x.id)] = x.label; });
    const groups = new Map();
    envs.forEach(x => { const k = label[filed.get(x.id)] ? filed.get(x.id) : ''; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(x); });
    // #signedfiles/<deal id> shows one deal's signed contracts (the link from the contract's page, and from the CRM)
    const one = decodeURIComponent(location.hash.split('/')[1] || '');
    const keys = [...groups.keys()].filter(k => !one || String(k) === one).sort((a, b) => (a === '' ? -1 : b === '' ? 1 : label[a].localeCompare(label[b])));
    const pick = x => '<select data-file="' + esc(x.id) + '" aria-label="Deal">' + opt('', 'No deal', !filed.get(x.id)) + deals.map(q => opt(String(q.id), q.label, filed.get(x.id) === String(q.id))).join('') + '</select>';
    box.innerHTML = (one ? '<p class="p-hint"><a href="#signedfiles">Show every deal</a></p>' + (keys.length ? '' : card(label[one] || 'Deal', '', empty('No signed contracts for this deal yet.'))) : '') + keys.map(k => card(k ? label[k] : 'Not filed yet', '', table(['Contract', 'Signed', 'Deal', ''], groups.get(k).map(x => tr([
      '<a href="#esign/' + esc(x.id) + '">' + esc(x.title) + '</a>', esc(day(x.completed_at)), pick(x), x.signed_key ? btn('data-pdf="' + esc(x.id) + '"', 'Download', true) : '-']))))).join('') +
      '<p class="p-hint" role="status" data-say></p>';
    const say = t => { const el = box.querySelector('[data-say]'); if (el) el.textContent = t; };
    on(box, 'change', '[data-file]', async (ev, t) => {
      const r = await safe(db().from('l4_signed_files').upsert({ envelope_id:t.dataset.file, deal_id:t.value }, { onConflict:'envelope_id' })); if (!ok()) return;
      if (r.error) return say('Could not save. Check the entries and try again.');
      reload();
    });
    on(box, 'click', '[data-pdf]', async (ev, t) => {
      const x = envs.find(y => y.id === t.dataset.pdf); t.disabled = true; say('Getting the signed copy…');
      try {
        const token = (await db().auth.getSession()).data.session.access_token;
        const r = await fetch(window.AmrMedia(db()).base + x.signed_key, { headers:{ Authorization:'Bearer ' + token } }); if (!r.ok) throw new Error();
        const u = URL.createObjectURL(await r.blob()), link = document.createElement('a');
        link.href = u; link.download = String(x.title).replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 80) + ' (signed).pdf'; link.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); say('');
      } catch (er) { say('Could not get the signed copy. Sign in with your authenticator code and try again.'); }
      t.disabled = false;
    });
  });
})();
