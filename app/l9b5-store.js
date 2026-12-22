// Lane 9 batch 5: Offers and orders (#storefront/<tab>). Amr only.
//   scripts   scripts and templates for other investors
//   lists     done-for-you list pulling, with an order form
//   hours     calling team hours packages
//   orders    requests that came in, and their state
// Database: co_items areas mk_item, mk_board, mk_order (owner only). Each public page is an ordinary Page builder page with
// a Form builder form, opened at /p/?p=slug. Pages start closed. No payment is taken and nothing is delivered or emailed
// from here: Amr replies and collects payment himself.
(function(){
  'use strict';
  const PX = window.PX, L = window.L9; if (!PX || !L || !L.tabbed) return;
  const { $, T, esc, safe, fmtDay, plural, card, empty, failed, pill, f, opt, say, errText } = PX;
  const { lineBreaks, items, saveItem, acts, crud } = L;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const copy = async (text, id) => { try { await navigator.clipboard.writeText(text); say(id, 'Copied.'); } catch(e) { say(id, 'Couldn’t copy. Select the text and copy it.'); } };
  const nameOf = (list, k) => (list.find(x => x[0] === k) || list[0])[1];
  const MAX = 14;   // a page holds 30 parts; each offer uses up to 2
  const fld = (key, label, type, required, options) => ({ key, label, type, required, options:options || [] });
  const who = () => [fld('your-name', 'Your name', 'text', true), fld('email', 'Email', 'email', true), fld('phone', 'Phone or WhatsApp', 'phone', false)];
  // The public pages are in English, like the courses of the buyers they are for
  const KINDS = {
    scripts:{ name:'Script and template store', item:'script or template', slug:'script-store', title:'Scripts and templates for investors', sub:'Call scripts and ready templates for wholesalers and investors.', form:'Request a script or template', button:'Send request',
      intro:'Pick what you want. No payment is taken here: you get a reply with the next step.', fields:names => who().concat([fld('item', 'Which one', 'list', true, names), fld('notes', 'Anything else', 'long', false)]) },
    lists:{ name:'List pulling service', item:'list service', slug:'list-pulling', title:'Done-for-you list pulling', sub:'Seller lists pulled for your market.', form:'Order a list', button:'Send order',
      intro:'Tell me the market and the list you need. No payment is taken here: you get a price and a date first.', fields:names => who().concat([fld('item', 'Service', 'list', true, names), fld('state', 'State', 'text', true), fld('counties', 'Counties or ZIP codes', 'long', true), fld('records', 'How many records', 'number', false), fld('notes', 'Filters you want', 'long', false)]) },
    hours:{ name:'Calling team hours', item:'package', slug:'calling-hours', title:'Calling team hour packages', sub:'Trained callers working US hours.', form:'Ask about a package', button:'Send request',
      intro:'Pick a package. No payment is taken here: we agree the details first.', fields:names => who().concat([fld('item', 'Package', 'list', true, names), fld('company', 'Company', 'text', false), fld('start', 'When do you want to start', 'date', false), fld('notes', 'Your market and what the callers should do', 'long', false)]) }
  };
  const shownItems = (all, kind) => all.filter(x => x.area === 'mk_item' && x.data.kind === kind && x.data.on !== 'no').sort((a, b) => String(a.created_at).localeCompare(String(b.created_at))).slice(0, MAX);
  function content(all, kind){
    const K = KINDS[kind], list = shownItems(all, kind), seen = {};
    const names = list.map(x => { const t = String(x.data.name).slice(0, 80); seen[t] = (seen[t] || 0) + 1; return seen[t] > 1 ? t + ' (' + seen[t] + ')' : t; });
    const blocks = [{ type:'p', text:K.intro }];
    list.forEach((x, i) => { blocks.push({ type:'h', text:names[i] }); const body = [x.data.price ? 'Price: ' + x.data.price : '', x.data.about].filter(Boolean).join('\n\n'); if (body) blocks.push({ type:'p', text:body.slice(0, 1200) }); });
    return { blocks, fields:K.fields(names.concat(['Something else'])) };
  }

  function offers(kind){
    return async function(el, again){
      const [r, pk] = await Promise.all([items(['mk_item', 'mk_board']), kind === 'hours' ? safe(db().from('client_packages').select('name,rate,hours_week,scope,active').order('sort').order('id')) : Promise.resolve({ data:[] })]);
      const err = r.error || pk.error; if (err) { el.innerHTML = failed(err); return; }
      const all = r.data || [], K = KINDS[kind], rows = all.filter(x => x.area === 'mk_item' && x.data.kind === kind);
      const board = all.find(x => x.area === 'mk_board' && x.data.kind === kind);
      let form = null, page = null;
      if (board) {
        const [fm, pg] = await Promise.all([safe(db().from('portal_forms').select('id,is_open').eq('id', board.data.form_id)), safe(db().from('portal_pages').select('id,slug,published').eq('id', board.data.page_id))]);
        if (fm.error || pg.error) { el.innerHTML = failed(fm.error || pg.error); return; }
        form = (fm.data || [])[0]; page = (pg.data || [])[0];
      }
      const live = !!(form && page && form.is_open && page.published), url = page ? location.origin + '/p/?p=' + page.slug : '';
      const missing = (pk.data || []).filter(p => p.active && !rows.some(x => x.data.name === p.name));
      crud(el, {
        area:'mk_item', addTitle:'Add a ' + K.item, addLabel:'Save offer',
        fields:[{ k:'name', label:'Name (English, shown in public)', req:true, max:80 }, { k:'price', label:'Price (as you want it shown)', max:80 }, { k:'on', label:'On the page', type:'select', options:[['yes', 'Yes'], ['no', 'No']] }, { k:'about', label:'What the buyer gets (English)', type:'area', wide:true, max:1000 }],
        extra:data => { data.kind = kind; },
        sort:(a, b) => String(a.created_at).localeCompare(String(b.created_at)),
        list:list => card(K.name, plural(list.length, 'offer'), (list.length ? list.map(x => { const d = x.data; return '<div class="l9-row l9-block"><div class="l9-main" dir="auto"><b>' + esc(d.name) + '</b> ' + (d.on === 'no' ? pill('Not on the page', 'plain') : '') + (d.price ? '<small>' + esc(d.price) + '</small>' : '') + (d.about ? '<small>' + lineBreaks(d.about) + '</small>' : '') + '</div>' + acts(x.id) + '</div>'; }).join('') : empty('Nothing added yet.')) +
          (missing.length ? '<button type="button" class="p-btn is-ghost" id="l9Pk">Copy your client packages here</button>' : '')),
        after:card('Public page', form && page ? (live ? 'Open' : 'Closed') : 'Not made yet', (form && page ? '<p dir="ltr" class="l9-link">' + esc(url) + '</p><div class="l9-acts"><button type="button" class="p-btn" id="l9Upd">Update the page</button><button type="button" class="p-btn is-ghost" id="l9Pub">' + (live ? 'Close the page' : 'Open the page') + '</button><button type="button" class="p-btn is-ghost" id="l9Link">Copy link</button>' + (live ? '<a class="p-btn is-ghost" href="' + esc(url) + '" target="_blank" rel="noopener">View page</a>' : '') + '</div><p class="p-hint">' + (live ? 'Anyone with the link can read it and send the form.' : 'While it is closed, nobody can see the page or send the form.') + '</p>' :
          '<p class="p-hint">This makes a page with your offers and a request form. It stays closed until you open it. No payment is taken on the page.</p><button type="button" class="p-btn" id="l9Make">Create the page</button>') + '<p class="p-empty" id="l9SMsg" role="status"></p>'),
        click:async e => {
          const b = e.target.closest('button'); if (!b) return;
          const fail = res => { b.disabled = false; say('l9SMsg', errText(res, 'Couldn’t save. Try again.')); };
          const stamp = () => new Date().toISOString();
          if (b.id === 'l9Link') return copy(url, 'l9SMsg');
          if (b.id === 'l9Pk') { b.disabled = true; for (const p of missing) await saveItem('mk_item', { kind, name:String(p.name).slice(0, 80), price:p.rate ? '$' + p.rate : '', about:[p.hours_week ? p.hours_week + ' hours a week' : '', p.scope || ''].filter(Boolean).join('. ').slice(0, 1000), on:'no' }); return again(); }
          if (b.id === 'l9Make') {
            if (!shownItems(all, kind).length) return say('l9SMsg', 'Add an offer first.');
            b.disabled = true;
            const [a, p] = await Promise.all([safe(db().from('portal_forms').select('slug')), safe(db().from('portal_pages').select('slug'))]);
            const used = new Set((a.data || []).concat(p.data || []).map(x => x.slug));
            let slug = K.slug, n = 2; while (used.has(slug)) slug = K.slug + '-' + n++;
            const c = content(all, kind);
            const nf = await safe(db().from('portal_forms').insert({ slug, title:K.form, intro:K.intro, fields:c.fields, button:K.button, thanks:'Thank you. Your request arrived.', rtl:false, is_open:false }).select('id').single());
            if (nf.error) return fail(nf);
            const np = await safe(db().from('portal_pages').insert({ slug, title:K.title, sub:K.sub, blocks:c.blocks, form_id:nf.data.id, rtl:false, published:false }).select('id').single());
            if (np.error) { await safe(db().from('portal_forms').delete().eq('id', nf.data.id)); return fail(np); }
            const sv = await saveItem('mk_board', { kind, form_id:nf.data.id, page_id:np.data.id }, board && board.id);
            if (sv.error) return fail(sv);
            return again();
          }
          if (b.id === 'l9Upd' || b.id === 'l9Pub') {
            b.disabled = true;
            const c = content(all, kind), open = b.id === 'l9Pub' ? !live : null;
            const fm = open === false ? { is_open:false } : Object.assign({ fields:c.fields }, open ? { is_open:true } : {});
            const pg = open === false ? { published:false } : Object.assign({ blocks:c.blocks }, open ? { published:true } : {});
            const x = await safe(db().from('portal_forms').update(Object.assign(fm, { updated_at:stamp() })).eq('id', form.id));
            const y = x.error ? x : await safe(db().from('portal_pages').update(Object.assign(pg, { updated_at:stamp() })).eq('id', page.id));
            if (y.error) return fail(y);
            if (b.id === 'l9Pub') return again();
            b.disabled = false; say('l9SMsg', 'The page is up to date.');
          }
        }
      }, rows, again);
    };
  }

  const STATES = [['new', 'New'], ['quoted', 'Price sent'], ['paid', 'Paid'], ['done', 'Delivered'], ['no', 'Not going ahead']];
  async function orders(el, again){
    const r = await items(['mk_board', 'mk_order']); if (r.error) { el.innerHTML = failed(r.error); return; }
    const all = r.data || [], boards = all.filter(x => x.area === 'mk_board'), rows = all.filter(x => x.area === 'mk_order');
    const rs = boards.length ? await safe(db().from('portal_form_responses').select('id,form_id,answers,created_at').in('form_id', boards.map(b => b.data.form_id)).order('created_at', { ascending:false }).limit(1000)) : { data:[] };
    if (rs.error) { el.innerHTML = failed(rs.error); return; }
    const tracked = new Set(rows.map(x => String(x.data.resp_id || '')));
    const kindOf = id => ((boards.find(b => String(b.data.form_id) === String(id)) || {}).data || {}).kind || 'scripts';
    const answers = rs.data || [], fresh = answers.filter(a => !tracked.has(String(a.id)) && boards.some(b => String(b.data.form_id) === String(a.form_id)));
    const detail = a => Object.keys(a).filter(k => !['your-name', 'email', 'phone', 'item'].includes(k) && a[k]).map(k => k + ': ' + a[k]).join('\n');
    const contact = a => [a.phone ? '<a href="tel:' + esc(String(a.phone).replace(/[^+\d]/g, '')) + '">' + esc(a.phone) + '</a>' : '', a.email ? '<a href="mailto:' + esc(a.email) + '">' + esc(a.email) + '</a>' : ''].filter(Boolean).join(' · ');
    crud(el, {
      area:'mk_order', addTitle:'Add an order by hand', addLabel:'Add order',
      before:fresh.length ? card('New requests', plural(fresh.length, 'request'), fresh.map(x => { const a = x.answers || {}; return '<div class="l9-row l9-block"><div class="l9-main" dir="auto"><b>' + esc(a['your-name'] || '') + '</b><small>' + esc([nameOf(Object.keys(KINDS).map(k => [k, KINDS[k].name]), kindOf(x.form_id)), a.item, fmtDay(x.created_at)].filter(Boolean).join(' · ')) + '</small><small>' + contact(a) + '</small><small>' + lineBreaks(detail(a)) + '</small></div><button type="button" class="p-btn" data-track="' + x.id + '">Track</button></div>'; }).join('')) : '',
      fields:[{ k:'name', label:'Customer name', req:true, max:100 }, { k:'item', label:'What they want', max:120 }, { k:'email', label:'Email', type:'email' }, { k:'phone', label:'Phone', type:'tel', max:40 }, { k:'status', label:'Status', type:'select', options:STATES }, { k:'amount', label:'Amount (USD)', type:'number' }, { k:'notes', label:'Notes', type:'area', wide:true }],
      sort:(a, b) => String(b.created_at).localeCompare(String(a.created_at)),
      list:list => card('Orders', plural(list.length, 'order'), list.length ? list.map(x => { const d = x.data, s = d.status || 'new'; return '<div class="l9-row l9-block"><div class="l9-main" dir="auto"><b>' + esc(d.name) + '</b> ' + pill(nameOf(STATES, s), s === 'paid' || s === 'done' ? 'ok' : 'plain') + '<small>' + esc([d.item, d.amount ? '$' + Number(d.amount).toLocaleString('en-US') : ''].filter(Boolean).join(' · ')) + '</small><small>' + contact(d) + '</small>' + (d.detail ? '<small>' + lineBreaks(d.detail) + '</small>' : '') + (d.notes ? '<small>' + lineBreaks(d.notes) + '</small>' : '') + '</div>' + acts(x.id) + '</div>'; }).join('') : empty('No orders yet.')),
      click:async e => {
        const t = e.target.closest('[data-track]'); if (!t) return;
        const x = answers.find(y => String(y.id) === t.dataset.track), a = x.answers || {}; t.disabled = true;
        const res = await saveItem('mk_order', { name:a['your-name'] || '', item:a.item || '', email:a.email || '', phone:a.phone || '', detail:detail(a).slice(0, 2000), kind:kindOf(x.form_id), resp_id:x.id, status:'new' });
        if (res.error) { t.disabled = false; t.textContent = 'Couldn’t save. Try again.'; return; }
        again();
      }
    }, rows, again);
  }

  const TABS = [['scripts', 'Scripts and templates', offers('scripts')], ['lists', 'List pulling', offers('lists')], ['hours', 'Calling hours', offers('hours')], ['orders', 'Orders', orders]];
  V.storefront = { title:'Offers and orders', sec:'owner', async open(el, ok){
    await L.tabbed(el, ok, 'storefront', TABS, 'Offers and orders', 'Sell scripts, list pulling and calling hours from public pages, and track what people ask for.', 'Business');
  }};
})();
