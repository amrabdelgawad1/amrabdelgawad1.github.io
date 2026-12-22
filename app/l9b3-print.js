// Lane 9 batch 3: 3D printing business (#printing, Amr only). Money is in EGP.
// Tabs: #printing/catalog, queue, filament, orders, suppliers.
// Database: co_items areas p3d_product, p3d_job, p3d_spool, p3d_order, p3d_supplier (owner only).
// Product photos go to the private "files" bucket under printing/. The cost per print calculator is the one in Atlas.
(function(){
  'use strict';
  const PX = window.PX, L = window.L9; if (!PX || !L || !L.tabbed) return;
  const { $, T, esc, safe, isoDay, fmtDay, num, plural, card, empty, failed, pill, say, errText } = PX;
  const { day, lineBreaks, items, saveItem, acts, crud, tile } = L;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const today = () => isoDay(new Date());
  const failedAny = (el, r) => { if (r.error) el.innerHTML = failed(r.error); return !!r.error; };
  const egp = n => (Number(n) || 0).toLocaleString('en-US', { maximumFractionDigits:2 }) + ' EGP';
  const MATERIALS = [['PLA', 'PLA'], ['PETG', 'PETG'], ['ABS', 'ABS'], ['TPU', 'TPU'], ['Resin', 'Resin'], ['Other', 'Other']];
  const spoolName = s => [s.data.material, s.data.color, s.data.brand].filter(Boolean).join(' · ');
  const perGram = s => s && +s.data.weight ? (+s.data.price || 0) / +s.data.weight : 0;
  // Average price per gram of the spools of one material
  const gramPrice = (spools, material) => { const list = spools.filter(s => s.data.material === material && perGram(s) > 0); return list.length ? list.reduce((t, s) => t + perGram(s), 0) / list.length : 0; };

  // ---------- catalog ----------
  async function catalog(el, again){
    const r = await items(['p3d_product', 'p3d_spool']); if (failedAny(el, r)) return;
    const all = r.data || [], spools = all.filter(x => x.area === 'p3d_spool'), rows = all.filter(x => x.area === 'p3d_product');
    const costOf = d => d.cost != null ? +d.cost : (+d.grams || 0) * gramPrice(spools, d.material) + (+d.extra || 0);
    crud(el, {
      area:'p3d_product', addTitle:'Add a product', addLabel:'Add product',
      fields:[{ k:'name', label:'Product name', req:true, max:120 }, { k:'price', label:'Selling price (EGP)', type:'number' }, { k:'material', label:'Material', type:'select', options:MATERIALS },
        { k:'grams', label:'Filament (grams)', type:'number' }, { k:'hours', label:'Print time (hours)', type:'number' }, { k:'extra', label:'Other costs (EGP): packaging, parts', type:'number' },
        { k:'cost', label:'Full cost (EGP), if you worked it out', type:'number' }, { k:'license', label:'Design source and license', max:300 }, { k:'note', label:'Notes', type:'area', wide:true, max:1000 }],
      sort:(a, b) => String(a.data.name).localeCompare(String(b.data.name)),
      list:list => card('Product catalog', plural(list.length, 'product'), (list.length ? list.map(x => { const d = x.data, cost = costOf(d), gain = (+d.price || 0) - cost, photos = d.photos || [];
        return '<div class="l9-row l9-block"><div class="l9-main"><b dir="auto">' + esc(d.name) + '</b> ' + pill(d.material || 'PLA', 'plain') + '<div class="l9-facts"><span>' + esc('Price ' + egp(d.price)) + '</span><span>' + esc((d.cost != null ? 'Cost ' : 'Cost about ') + egp(cost)) + '</span>' + (d.price ? '<span>' + esc('Profit ' + egp(gain)) + '</span>' : '') + (d.grams ? '<span>' + esc(num(d.grams) + ' g') + '</span>' : '') + (d.hours ? '<span>' + esc(d.hours + ' h') + '</span>' : '') + '</div>' +
          (d.license ? '<small>' + esc(d.license) + '</small>' : '') + (d.note ? '<small>' + lineBreaks(d.note) + '</small>' : '') +
          (photos.length ? '<div class="l9-photos">' + photos.map((p, i) => '<figure><img data-path="' + esc(p.path) + '" alt="' + esc(d.name) + '"><button type="button" class="p-btn is-ghost" data-rmp="' + x.id + '" data-i="' + i + '">Remove</button></figure>').join('') + '</div>' : '') +
          '<label class="p-btn is-ghost l9-file">Add photo<input type="file" accept="image/*" data-up="' + x.id + '"></label></div>' + acts(x.id) + '</div>'; }).join('') : empty('No products yet.')) +
        '<p class="p-hint">For a full cost with electricity and failed prints, use the Print cost calculator in <a href="#assistant">Atlas</a> and type the result here. Without it, the cost is filament and other costs only.</p><p class="p-empty" id="l9PMsg" role="status"></p>'),
      click:async e => {
        const b = e.target.closest('[data-rmp]'); if (!b) return;
        if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Sure?'; return; }
        b.disabled = true;
        const x = rows.find(z => String(z.id) === b.dataset.rmp), gone = x.data.photos[+b.dataset.i];
        const s = await saveItem('p3d_product', Object.assign({}, x.data, { photos:x.data.photos.filter((_, n) => n !== +b.dataset.i) }), x.id);
        if (s.error) { b.disabled = false; return say('l9PMsg', errText(s, 'Couldn’t save. Try again.')); }
        await safe(db().storage.from('files').remove([gone.path])); again();
      }
    }, rows, again);
    L.showPhotos(el);
    el.onchange = async e => {
      const i = e.target.closest('[data-up]'); if (!i || !i.files[0]) return;
      const x = rows.find(z => String(z.id) === i.dataset.up); if ((x.data.photos || []).length >= 8) return say('l9PMsg', 'Eight photos is the most for one product.');
      say('l9PMsg', 'Uploading…');
      const up = await L.upload('printing/' + x.id, i.files[0]);
      if (up.error) return say('l9PMsg', errText(up, 'Couldn’t upload. Try again.'));
      const s = await saveItem('p3d_product', Object.assign({}, x.data, { photos:(x.data.photos || []).concat({ path:up.path }) }), x.id);
      if (s.error) return say('l9PMsg', errText(s, 'Couldn’t save. Try again.'));
      again();
    };
  }

  // ---------- print queue ----------
  const JS = [['queued', 'Waiting'], ['printing', 'Printing'], ['done', 'Done'], ['failed', 'Failed']];
  async function queue(el, again){
    const r = await items(['p3d_job', 'p3d_product', 'p3d_spool']); if (failedAny(el, r)) return;
    const all = r.data || [], rows = all.filter(x => x.area === 'p3d_job'), products = all.filter(x => x.area === 'p3d_product'), spools = all.filter(x => x.area === 'p3d_spool');
    const open = rows.filter(x => x.data.status !== 'done' && x.data.status !== 'failed');
    const prod = id => products.find(p => String(p.id) === String(id));
    crud(el, {
      area:'p3d_job', addTitle:'Add a print job', addLabel:'Add to queue',
      fields:[{ k:'title', label:'What to print (or pick a product below)', max:120 }, { k:'product', label:'Product', type:'select', options:[['', 'No product'], ...products.map(p => [p.id, p.data.name])] }, { k:'qty', label:'Quantity', type:'number', def:1 },
        { k:'spool', label:'Spool', type:'select', options:[['', 'Not chosen'], ...spools.map(s => [s.id, spoolName(s) + ' (' + num(s.data.left) + ' g)'])] },
        { k:'grams', label:'Total filament (grams)', type:'number' }, { k:'hours', label:'Total time (hours)', type:'number' }, { k:'due', label:'Needed by', type:'date' }, { k:'status', label:'Status', type:'select', options:JS }],
      extra:d => { const p = prod(d.product), q = +d.qty || 1; if (p) { d.title = d.title || p.data.name; if (d.grams == null && p.data.grams) d.grams = p.data.grams * q; if (d.hours == null && p.data.hours) d.hours = p.data.hours * q; } d.title = d.title || 'Print job'; },
      sort:(a, b) => { const rank = x => ({ printing:0, queued:1, done:2, failed:2 })[x.data.status] ?? 1; return rank(a) - rank(b) || String(a.data.due || '9999').localeCompare(String(b.data.due || '9999')); },
      before:'<div class="p-tiles">' + tile(num(open.length), 'jobs waiting') + tile(num(open.reduce((t, x) => t + (+x.data.hours || 0), 0)), 'print hours left') + tile(num(open.reduce((t, x) => t + (+x.data.grams || 0), 0)), 'grams needed') + '</div>',
      list:list => card('Print queue', plural(list.length, 'job'), (list.length ? list.map(x => { const d = x.data, st = JS.find(s => s[0] === d.status) || JS[0];
        return '<div class="l9-row"><div class="l9-main"><b dir="auto">' + esc(d.title) + '</b> ' + pill(st[1], d.status === 'done' ? 'ok' : d.status === 'failed' ? 'no' : d.status === 'printing' ? '' : 'plain') + '<div class="l9-facts"><span>' + esc('Quantity ' + (d.qty || 1)) + '</span>' + (d.grams ? '<span>' + esc(num(d.grams) + ' g') + '</span>' : '') + (d.hours ? '<span>' + esc(d.hours + ' h') + '</span>' : '') + (d.due ? '<span>' + esc('Due ' + day(d.due)) + '</span>' : '') + '</div></div>' +
          (d.status === 'done' || d.status === 'failed' ? '' : '<button type="button" class="p-btn" data-done="' + x.id + '">Mark done</button>') + acts(x.id) + '</div>'; }).join('') : empty('The queue is empty.')) +
        '<p class="p-hint">Mark done takes the grams off the chosen spool.</p><p class="p-empty" id="l9JMsg" role="status"></p>'),
      click:async e => {
        const b = e.target.closest('[data-done]'); if (!b) return; b.disabled = true;
        const x = rows.find(z => String(z.id) === b.dataset.done), d = x.data, s = spools.find(z => String(z.id) === String(d.spool));
        const take = s && d.grams && !d.deducted;
        const res = await saveItem('p3d_job', Object.assign({}, d, { status:'done', done_on:today() }, take ? { deducted:true } : {}), x.id);
        if (res.error) { b.disabled = false; return say('l9JMsg', errText(res, 'Couldn’t save. Try again.')); }
        if (take) { const u = await saveItem('p3d_spool', Object.assign({}, s.data, { left:Math.max(0, Math.round((+s.data.left || 0) - +d.grams)) }), s.id); if (u.error) return say('l9JMsg', 'The job is done, but the spool was not updated. Change its grams by hand.'); }
        again();
      }
    }, rows, again);
  }

  // ---------- filament stock ----------
  async function filament(el, again){
    const r = await items('p3d_spool'); if (failedAny(el, r)) return;
    const rows = r.data || [], low = d => (+d.left || 0) <= (+d.low || 200);
    crud(el, {
      area:'p3d_spool', addTitle:'Add a spool', addLabel:'Add spool',
      fields:[{ k:'material', label:'Material', type:'select', options:MATERIALS }, { k:'color', label:'Color', req:true, max:40 }, { k:'brand', label:'Brand', max:60 }, { k:'weight', label:'Weight when full (grams)', type:'number', def:1000 }, { k:'left', label:'Grams left (empty means full)', type:'number' }, { k:'price', label:'Price paid (EGP)', type:'number' }, { k:'low', label:'Warn me below (grams)', type:'number', def:200 }, { k:'bought', label:'Bought on', type:'date' }],
      extra:d => { if (d.left == null) d.left = +d.weight || 1000; },
      sort:(a, b) => low(b.data) - low(a.data) || spoolName(a).localeCompare(spoolName(b)),
      before:'<div class="p-tiles">' + tile(num(rows.length), 'spools') + tile(num(rows.reduce((t, x) => t + (+x.data.left || 0), 0)), 'grams in stock') + tile(num(rows.filter(x => low(x.data)).length), 'running low') + '</div>',
      list:list => card('Filament stock', '', list.length ? list.map(x => { const d = x.data; return '<div class="l9-row"><div class="l9-main"><b>' + esc(spoolName(x)) + '</b> ' + (low(d) ? pill('Running low', 'no') : '') + '<div class="l9-facts"><span>' + esc(num(d.left) + ' of ' + num(d.weight) + ' g left') + '</span>' + (d.price ? '<span>' + esc(egp(d.price)) + '</span>' : '') + (d.bought ? '<span>' + esc(day(d.bought)) + '</span>' : '') + '</div></div>' + acts(x.id) + '</div>'; }).join('') : empty('No spools yet.'))
    }, rows, again);
  }

  // ---------- orders and customers ----------
  const OS = [['new', 'New'], ['making', 'Making'], ['ready', 'Ready'], ['delivered', 'Delivered'], ['cancelled', 'Cancelled']];
  async function orders(el, again){
    const r = await items(['p3d_order', 'p3d_product']); if (failedAny(el, r)) return;
    const all = r.data || [], rows = all.filter(x => x.area === 'p3d_order'), products = all.filter(x => x.area === 'p3d_product');
    const live = rows.filter(x => x.data.status !== 'cancelled');
    const people = {};
    live.forEach(x => { const d = x.data, k = String(d.phone || d.customer).replace(/\s+/g, '').toLowerCase(); const p = people[k] || (people[k] = { name:d.customer, phone:d.phone || '', n:0, total:0 }); p.n++; p.total += +d.total || 0; });
    const customers = Object.values(people).sort((a, b) => b.total - a.total);
    const due = live.reduce((t, x) => t + Math.max(0, (+x.data.total || 0) - (+x.data.paid || 0)), 0);
    crud(el, {
      area:'p3d_order', addTitle:'Add an order', addLabel:'Add order',
      fields:[{ k:'customer', label:'Customer name', req:true, max:80 }, { k:'phone', label:'Phone', type:'tel', max:40 }, { k:'product', label:'Product', type:'select', options:[['', 'Something else'], ...products.map(p => [p.id, p.data.name])] }, { k:'what', label:'Details', max:300 }, { k:'qty', label:'Quantity', type:'number', def:1 },
        { k:'total', label:'Total (EGP)', type:'number' }, { k:'paid', label:'Paid so far (EGP)', type:'number' }, { k:'status', label:'Status', type:'select', options:OS }, { k:'due', label:'Needed by', type:'date' }, { k:'note', label:'Address and notes', type:'area', wide:true, max:800 }],
      extra:d => { const p = products.find(z => String(z.id) === String(d.product)); if (p) { d.what = d.what || p.data.name; if (d.total == null && p.data.price) d.total = p.data.price * (+d.qty || 1); } d.date = d.date || today(); },
      sort:(a, b) => (['delivered', 'cancelled'].includes(a.data.status) ? 1 : 0) - (['delivered', 'cancelled'].includes(b.data.status) ? 1 : 0) || String(b.data.date || '').localeCompare(String(a.data.date || '')),
      before:'<div class="p-tiles">' + tile(num(live.filter(x => x.data.status !== 'delivered').length), 'open orders') + tile(esc(egp(live.reduce((t, x) => t + (+x.data.paid || 0), 0))), 'collected') + tile(esc(egp(due)), 'still to collect') + '</div>',
      list:list => card('Orders', plural(list.length, 'order'), list.length ? list.map(x => { const d = x.data, st = OS.find(s => s[0] === d.status) || OS[0];
        return '<div class="l9-row"><div class="l9-main"><b dir="auto">' + esc(d.customer) + '</b> ' + pill(st[1], d.status === 'delivered' ? 'ok' : d.status === 'cancelled' ? 'no' : 'plain') + '<div class="l9-facts"><span dir="auto">' + esc((d.qty || 1) + ' × ' + (d.what || '')) + '</span><span>' + esc(egp(d.total)) + '</span><span>' + esc('Paid ' + egp(d.paid)) + '</span>' + (d.due ? '<span>' + esc('Due ' + day(d.due)) + '</span>' : '') + '</div>' + (d.note ? '<small dir="auto">' + lineBreaks(d.note) + '</small>' : '') + '</div>' + acts(x.id) + '</div>'; }).join('') : empty('No orders yet.')),
      after:customers.length ? card('Customers', plural(customers.length, 'customer'), customers.map(p => '<div class="l9-row"><div class="l9-main"><b dir="auto">' + esc(p.name) + '</b><small>' + (p.phone ? '<a href="tel:' + esc(p.phone.replace(/[^+\d]/g, '')) + '">' + esc(p.phone) + '</a> · ' : '') + esc(plural(p.n, 'order')) + '</small></div><b>' + esc(egp(p.total)) + '</b></div>').join('')) : ''
    }, rows, again);
  }

  // ---------- suppliers in Egypt ----------
  async function suppliers(el, again){
    const r = await items('p3d_supplier'); if (failedAny(el, r)) return;
    crud(el, {
      area:'p3d_supplier', addTitle:'Add a supplier', addLabel:'Add supplier',
      fields:[{ k:'name', label:'Supplier name', req:true, max:120 }, { k:'sells', label:'What they sell', max:200 }, { k:'price', label:'Prices (for example PLA 1 kg and its price)', max:300 }, { k:'city', label:'City', max:60 }, { k:'phone', label:'Phone or WhatsApp', type:'tel', max:40 }, { k:'link', label:'Website or page', type:'url', max:400 }, { k:'checked', label:'Price checked on', type:'date', def:today() }, { k:'note', label:'Notes', type:'area', wide:true, max:800 }],
      sort:(a, b) => String(a.data.name).localeCompare(String(b.data.name)),
      list:rows => card('Suppliers in Egypt', plural(rows.length, 'supplier'), rows.length ? rows.map(x => { const d = x.data; return '<div class="l9-row"><div class="l9-main"><b dir="auto">' + esc(d.name) + '</b><div class="l9-facts">' + (d.sells ? '<span>' + esc(d.sells) + '</span>' : '') + (d.city ? '<span>' + esc(d.city) + '</span>' : '') + (d.phone ? '<a href="tel:' + esc(String(d.phone).replace(/[^+\d]/g, '')) + '">' + esc(d.phone) + '</a>' : '') + (/^https?:\/\//i.test(d.link || '') ? '<a href="' + esc(d.link) + '" target="_blank" rel="noopener noreferrer">Website</a>' : '') + '</div>' +
        (d.price ? '<small dir="auto">' + esc(d.price) + '</small>' : '') + (d.checked ? '<small>' + esc('Price checked ' + day(d.checked)) + '</small>' : '') + (d.note ? '<small dir="auto">' + lineBreaks(d.note) + '</small>' : '') + '</div>' + acts(x.id) + '</div>'; }).join('') : empty('No suppliers yet.'))
    }, r.data || [], again);
  }

  const TABS = [['catalog', 'Catalog', catalog], ['queue', 'Print queue', queue], ['filament', 'Filament', filament], ['orders', 'Orders', orders], ['suppliers', 'Suppliers', suppliers]];
  V.printing = { title:'3D printing', sec:'owner', async open(el, ok){
    await L.tabbed(el, ok, 'printing', TABS, '3D printing business', 'Products, the print queue, filament, orders and suppliers. Prices are in Egyptian pounds.', 'Business');
  }};
})();
