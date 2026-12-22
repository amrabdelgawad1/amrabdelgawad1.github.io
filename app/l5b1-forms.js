// Lane 5 batch 1: Form builder and Page builder, Amr only (replaces Typeform / Google Forms and GHL funnels).
//   #forms        build a form (or start from a template), open it at /p/?f=name, read the answers, download CSV.
//   #pagebuilder  build a page from headings, text, lists and buttons, with one of the forms under it; publish at /p/?p=name.
// Database (lane 5 migration): portal_forms, portal_form_responses, portal_pages; public readers portal_form_public,
// portal_page_public, portal_form_submit. Answers ring the bell; nothing is emailed to anyone.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner, card, empty, failed, pill, f, opt, table, tr, fmtDay, fmtTime } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const toast = t => { if (window.PortalUI) window.PortalUI.toast(t); };
  const ask = msg => window.PortalUI ? window.PortalUI.confirm({ msg }) : Promise.resolve(window.confirm(msg));
  const ownerOnly = el => { if (isOwner()) return false; el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return true; };
  const slugify = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  const link = (kind, slug) => location.origin + '/p/?' + kind + '=' + encodeURIComponent(slug);
  const copy = t => navigator.clipboard.writeText(t).then(() => toast('Link copied'), () => toast(t));
  const when = t => fmtDay(t, { month:'short', day:'numeric', year:'numeric' }) + ', ' + fmtTime(t);
  const btn = (act, label, ghost, extra) => '<button type="button" class="p-btn' + (ghost ? ' is-ghost' : '') + '" data-l5="' + act + '"' + (extra || '') + '>' + label + '</button>';
  const TYPES = { text:'Short text', long:'Long text', email:'Email', phone:'Phone', number:'Number', date:'Date', list:'Drop-down list', choice:'Pick one', many:'Pick several' };
  const BLOCKS = { h:'Heading', p:'Text', list:'List (one per line)', button:'Button' };
  const fld = (label, type, required, options) => ({ key:slugify(label) || 'q', label, type, required:!!required, options:options || [] });
  const who = () => [fld('Your name', 'text', true), fld('Email', 'email', true), fld('Phone', 'phone')];
  const TEMPLATES = {
    blank:{ name:'Blank form', title:'New form', intro:'', fields:() => [fld('Your name', 'text', true)] },
    seller:{ name:'Seller lead form', title:'Sell your property', intro:'Tell me about the property and I will get back to you.', fields:() => who().concat([fld('Property address', 'text', true), fld('Property type', 'list', true, ['House', 'Land', 'Multi-family', 'Other']), fld('Why are you selling?', 'long'), fld('How soon?', 'choice', false, ['As soon as possible', '1 to 3 months', 'No rush']), fld('Price you have in mind', 'number')]) },
    buyer:{ name:'Buyer sign-up', title:'Join my buyers list', intro:'Get deals that fit what you buy.', fields:() => who().concat([fld('Where do you buy?', 'text', true), fld('What do you buy?', 'many', true, ['Houses', 'Land', 'Multi-family']), fld('Price range', 'text'), fld('How do you pay?', 'choice', false, ['Cash', 'Hard money', 'Loan'])]) },
    job:{ name:'Job application', title:'Apply to the team', intro:'A few questions about you.', fields:() => who().concat([fld('Role you want', 'text', true), fld('Your experience', 'long', true), fld('Hours you can work each week', 'number'), fld('Link to your CV or recording', 'text')]) },
    feedback:{ name:'Student feedback', title:'Course feedback', intro:'What helped, and what should change?', fields:() => [fld('Your name', 'text'), fld('Course', 'text', true), fld('How useful was it?', 'choice', true, ['5', '4', '3', '2', '1']), fld('What helped most?', 'long'), fld('What should change?', 'long')] }
  };
  const uniqKeys = fields => { const seen = {}; fields.forEach((x, i) => { let k = slugify(x.label) || 'q' + (i + 1); while (seen[k]) k += '-2'; seen[k] = 1; x.key = k; }); return fields; };
  async function newSlug(tbl, base){
    const r = await safe(db().from(tbl).select('slug'));
    const used = new Set((r.data || []).map(x => x.slug)); let s = slugify(base) || 'page', n = 2;
    if (s.length < 2) s += '-1';
    while (used.has(s)) s = (slugify(base) || 'page').slice(0, 55) + '-' + n++;
    return s;
  }
  const move = (list, i, d) => { const j = i + d; if (j < 0 || j >= list.length) return; const t = list[i]; list[i] = list[j]; list[j] = t; };
  const rowTools = i => '<span class="l5-tools">' + btn('up', '↑', true, ' data-i="' + i + '" aria-label="Move up"') + btn('down', '↓', true, ' data-i="' + i + '" aria-label="Move down"') + btn('drop', 'Remove', true, ' data-i="' + i + '"') + '</span>';
  const check = (name, label, on) => '<label class="l5-check"><input type="checkbox" name="' + name + '"' + (on ? ' checked' : '') + '> ' + label + '</label>';
  const download = (name, rows) => {
    const cell = v => { let s = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + rows.map(r => r.map(cell).join(',')).join('\r\n')], { type:'text/csv' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  // One click and one change handler per opened page: the element is reused between pages, so listeners live on a fresh box
  const boxIn = body => { body.innerHTML = '<div class="l5"><p class="p-loading">Loading…</p></div>'; return body.firstChild; };

  // ======================================================================
  // #forms
  // ======================================================================
  V.forms = { title:'Form builder', sec:'owner', async open(el, ok){
    if (ownerOnly(el)) return;
    const body = boxIn(PX.page(el, 'Site', 'Form builder', 'Make a form, share its link, read the answers here. Nothing is emailed to the person who fills it in.'));
    let forms = [], resp = [], edit = null, open = +(location.hash.split('/')[1] || 0);
    async function load(){
      const [a, b] = await Promise.all([safe(db().from('portal_forms').select('*').order('created_at', { ascending:false })),
        safe(db().from('portal_form_responses').select('*').order('created_at', { ascending:false }).limit(500))]);
      if (!ok()) return;
      if (a.error) { body.innerHTML = failed(a.error); return; }
      forms = a.data || []; resp = b.data || []; draw();
    }
    const collect = () => {
      const fm = body.querySelector('#l5Form'); if (!fm) return;
      edit.title = fm.elements.title.value.trim(); edit.slug = slugify(fm.elements.slug.value); edit.intro = fm.elements.intro.value.trim();
      edit.button = fm.elements.button.value.trim() || 'Send'; edit.thanks = fm.elements.thanks.value.trim(); edit.rtl = fm.elements.rtl.checked; edit.is_open = fm.elements.is_open.checked;
      edit.fields = [...fm.querySelectorAll('.l5-q')].map(q => ({ label:q.querySelector('[name=q]').value.trim(), type:q.querySelector('[name=type]').value, required:q.querySelector('[name=req]').checked,
        options:q.querySelector('[name=options]').value.split('\n').map(s => s.trim()).filter(Boolean) }));
    };
    function editor(){
      return card(edit.id ? 'Edit form' : 'New form', '', '<form id="l5Form" class="px-form" novalidate>' +
        f('Title', '<input type="text" name="title" maxlength="120" value="' + esc(edit.title) + '">') +
        f('Link name', '<input type="text" name="slug" maxlength="60" dir="ltr" value="' + esc(edit.slug) + '">') +
        f('Intro', '<textarea name="intro" rows="2" maxlength="1000">' + esc(edit.intro) + '</textarea>', 'px-wide') +
        '<div class="px-wide l5-list">' + edit.fields.map((q, i) => '<div class="l5-q l5-item">' +
          f('Question', '<input type="text" name="q" maxlength="160" value="' + esc(q.label) + '">') +
          f('Answer type', '<select name="type">' + Object.keys(TYPES).map(k => opt(k, TYPES[k], q.type === k)).join('') + '</select>') +
          f('Choices, one per line (for lists and picks)', '<textarea name="options" rows="2">' + esc((q.options || []).join('\n')) + '</textarea>') +
          check('req', 'Required', q.required) + rowTools(i) + '</div>').join('') + '</div>' +
        '<div class="px-wide">' + btn('addq', '+ Add a question', true) + '</div>' +
        f('Button text', '<input type="text" name="button" maxlength="40" value="' + esc(edit.button) + '">') +
        f('Thank-you text', '<input type="text" name="thanks" maxlength="500" value="' + esc(edit.thanks) + '">') +
        '<div class="px-wide">' + check('rtl', 'Right to left (Arabic form)', edit.rtl) + check('is_open', 'Open: anyone with the link can fill it in', edit.is_open) + '</div>' +
        '<p class="px-wide l5-err" id="l5Err" role="alert"></p><div class="px-wide l5-tools">' + btn('save', 'Save form') + btn('cancel', 'Cancel', true) + '</div></form>');
    }
    function answers(fm){
      const list = resp.filter(r => r.form_id === fm.id && r.status !== 'archived');
      const labels = {}; (fm.fields || []).forEach(q => { labels[q.key] = q.label; });
      return card('Answers: ' + fm.title, '', (list.length ? '<div class="l5-tools">' + btn('csv', 'Download CSV', true, ' data-id="' + fm.id + '"') + '</div>' +
        list.map(r => '<div class="l5-item' + (r.status === 'new' ? ' is-new' : '') + '"><small class="p-hint">' + esc(when(r.created_at)) + '</small><dl class="l5-dl">' +
          Object.keys(r.answers).map(k => '<dt>' + esc(labels[k] || k) + '</dt><dd dir="auto">' + esc(r.answers[k]) + '</dd>').join('') + '</dl><span class="l5-tools">' +
          (r.status === 'new' ? btn('read', 'Mark read', true, ' data-id="' + r.id + '"') : '') + btn('arch', 'Archive', true, ' data-id="' + r.id + '"') + btn('delr', 'Delete', true, ' data-id="' + r.id + '"') + '</span></div>').join('') : empty('No answers yet.')));
    }
    function draw(){
      const sel = forms.find(x => x.id === open);
      body.innerHTML = '<div class="px-tools"><select id="l5Tpl" aria-label="Template">' + Object.keys(TEMPLATES).map(k => opt(k, TEMPLATES[k].name)).join('') + '</select>' + btn('new', '+ New form') + '</div>' +
        (edit ? editor() : '') +
        card('Your forms', '', forms.length ? table(['Form', 'Status', 'Answers', ''], forms.map(x => {
          const n = resp.filter(r => r.form_id === x.id && r.status !== 'archived'), fresh = n.filter(r => r.status === 'new').length;
          return tr(['<b>' + esc(x.title) + '</b><small class="l5-sub" dir="ltr">/p/?f=' + esc(x.slug) + '</small>', pill(x.is_open ? 'Open' : 'Closed', x.is_open ? 'ok' : ''),
            btn('see', String(n.length) + (fresh ? ' · ' + fresh + ' new' : ''), true, ' data-id="' + x.id + '"'),
            '<span class="l5-tools">' + btn('edit', 'Edit', true, ' data-id="' + x.id + '"') + btn('link', 'Copy link', true, ' data-id="' + x.id + '"') + btn('del', 'Delete', true, ' data-id="' + x.id + '"') + '</span>']);
        })) : empty('No forms yet. Pick a template and press New form.')) +
        (sel ? answers(sel) : '');
    }
    body.addEventListener('click', async e => {
      const b = e.target.closest('[data-l5]'); if (!b) return;
      const a = b.dataset.l5, id = +b.dataset.id, i = +b.dataset.i, fm = forms.find(x => x.id === id);
      if (a === 'new') { const t = TEMPLATES[body.querySelector('#l5Tpl').value]; edit = { title:t.title, slug:await newSlug('portal_forms', t.title), intro:t.intro, fields:t.fields(), button:'Send', thanks:'Thanks, your answers arrived.', rtl:false, is_open:false }; draw(); }
      else if (a === 'edit') { edit = JSON.parse(JSON.stringify(fm)); draw(); body.querySelector('#l5Form').scrollIntoView({ block:'start' }); }
      else if (a === 'cancel') { edit = null; draw(); }
      else if (a === 'addq') { collect(); if (edit.fields.length < 30) edit.fields.push({ label:'', type:'text', required:false, options:[] }); draw(); }
      else if (a === 'up' || a === 'down') { collect(); move(edit.fields, i, a === 'up' ? -1 : 1); draw(); }
      else if (a === 'drop') { collect(); edit.fields.splice(i, 1); draw(); }
      else if (a === 'save') {
        collect(); const err = t => { body.querySelector('#l5Err').textContent = t; };
        if (!edit.title) return err('Give the form a title.');
        if (edit.slug.length < 2) return err('Give the link a name of at least 2 letters.');
        if (!edit.fields.length || edit.fields.some(q => !q.label)) return err('Every question needs its text.');
        if (edit.fields.some(q => ['list', 'choice', 'many'].includes(q.type) && !q.options.length)) return err('Lists and picks need at least one choice.');
        const row = { title:edit.title, slug:edit.slug, intro:edit.intro, fields:uniqKeys(edit.fields), button:edit.button, thanks:edit.thanks, rtl:edit.rtl, is_open:edit.is_open, updated_at:new Date().toISOString() };
        const r = await safe(edit.id ? db().from('portal_forms').update(row).eq('id', edit.id) : db().from('portal_forms').insert(row));
        if (r.error) return err(/duplicate|unique/i.test(r.error.message) ? 'That link name is taken.' : 'Couldn’t save it. Try again.');
        edit = null; toast('Form saved'); await load();
      }
      else if (a === 'link') copy(link('f', fm.slug));
      else if (a === 'see') { open = id; draw(); }
      else if (a === 'del') { if (!(await ask('Delete this form and all its answers? This can’t be undone.'))) return; const r = await safe(db().from('portal_forms').delete().eq('id', id)); if (r.error) return toast('Couldn’t delete it.'); await load(); }
      else if (a === 'read' || a === 'arch') { await safe(db().from('portal_form_responses').update({ status:a === 'read' ? 'read' : 'archived' }).eq('id', id)); await load(); }
      else if (a === 'delr') { if (!(await ask('Delete this answer? This can’t be undone.'))) return; await safe(db().from('portal_form_responses').delete().eq('id', id)); await load(); }
      else if (a === 'csv') { const qs = fm.fields || [];
        download(fm.slug + '.csv', [['Received'].concat(qs.map(q => q.label))].concat(resp.filter(r => r.form_id === id).map(r => [when(r.created_at)].concat(qs.map(q => r.answers[q.key] || ''))))); }
    });
    await load();
  }};

  // ======================================================================
  // #pagebuilder
  // ======================================================================
  const PAGES = {
    blank:{ name:'Blank page', title:'New page', sub:'', blocks:[{ type:'p', text:'' }] },
    hire:{ name:'Hire a team', title:'Hire a team that calls for you', sub:'Trained cold callers and lead managers working US hours.', blocks:[{ type:'h', text:'What you get' }, { type:'list', text:'Callers trained on real estate seller calls\nShift reports and call numbers every week\nOne person to talk to: me' }, { type:'button', text:'Book a call', url:'/book/' }] },
    course:{ name:'Course sales', title:'Course name', sub:'What the student can do at the end.', blocks:[{ type:'h', text:'What is inside' }, { type:'list', text:'Lessons you can read on any phone\nPractice and quizzes\nA certificate at the end' }, { type:'h', text:'Who it is for' }, { type:'p', text:'Write two or three lines.' }, { type:'button', text:'See the course', url:'/courses/acquisitions/' }] },
    buyer:{ name:'Buyer sign-up', title:'Get my deals first', sub:'Tell me what you buy and I will send what fits.', blocks:[{ type:'p', text:'Fill in the form below. It takes a minute.' }] }
  };
  V.pagebuilder = { title:'Page builder', sec:'owner', async open(el, ok){
    if (ownerOnly(el)) return;
    const body = boxIn(PX.page(el, 'Site', 'Page builder', 'Simple pages on your own domain: headings, text, lists, buttons and one of your forms.'));
    let pages = [], forms = [], edit = null;
    async function load(){
      const [a, b] = await Promise.all([safe(db().from('portal_pages').select('*').order('created_at', { ascending:false })), safe(db().from('portal_forms').select('id,title,is_open').order('title'))]);
      if (!ok()) return;
      if (a.error) { body.innerHTML = failed(a.error); return; }
      pages = a.data || []; forms = b.data || []; draw();
    }
    const collect = () => {
      const fm = body.querySelector('#l5Page'); if (!fm) return;
      edit.title = fm.elements.title.value.trim(); edit.slug = slugify(fm.elements.slug.value); edit.sub = fm.elements.sub.value.trim();
      edit.form_id = +fm.elements.form_id.value || null; edit.rtl = fm.elements.rtl.checked; edit.published = fm.elements.published.checked;
      edit.blocks = [...fm.querySelectorAll('.l5-q')].map(q => { const o = { type:q.querySelector('[name=type]').value, text:q.querySelector('[name=text]').value.trim() }; if (o.type === 'button') o.url = q.querySelector('[name=url]').value.trim(); return o; });
    };
    const preview = p => '<div class="l5-preview" dir="' + (p.rtl ? 'rtl' : 'ltr') + '"><h3>' + esc(p.title) + '</h3>' + (p.sub ? '<p><i>' + esc(p.sub) + '</i></p>' : '') +
      p.blocks.map(b => b.type === 'h' ? '<h4>' + esc(b.text) + '</h4>' : b.type === 'list' ? '<ul>' + b.text.split('\n').filter(Boolean).map(l => '<li>' + esc(l) + '</li>').join('') + '</ul>' : b.type === 'button' ? '<p><span class="p-btn">' + esc(b.text) + '</span></p>' : '<p>' + esc(b.text).replace(/\n/g, '<br>') + '</p>').join('') +
      (p.form_id ? '<p class="p-hint">The form shows here when it is open.</p>' : '') + '</div>';
    function editor(){
      return card(edit.id ? 'Edit page' : 'New page', '', '<form id="l5Page" class="px-form" novalidate>' +
        f('Title', '<input type="text" name="title" maxlength="120" value="' + esc(edit.title) + '">') +
        f('Link name', '<input type="text" name="slug" maxlength="60" dir="ltr" value="' + esc(edit.slug) + '">') +
        f('Line under the title', '<input type="text" name="sub" maxlength="300" value="' + esc(edit.sub) + '">', 'px-wide') +
        '<div class="px-wide l5-list">' + edit.blocks.map((b, i) => '<div class="l5-q l5-item">' +
          f('Part', '<select name="type">' + Object.keys(BLOCKS).map(k => opt(k, BLOCKS[k], b.type === k)).join('') + '</select>') +
          f('Words', '<textarea name="text" rows="3" maxlength="3000">' + esc(b.text) + '</textarea>') +
          (b.type === 'button' ? f('Button link', '<input type="text" name="url" dir="ltr" maxlength="300" value="' + esc(b.url || '') + '" placeholder="/book/">') : '') + rowTools(i) + '</div>').join('') + '</div>' +
        '<div class="px-wide">' + btn('addb', '+ Add a part', true) + '</div>' +
        f('Form under the page', '<select name="form_id"><option value="">No form</option>' + forms.map(x => opt(x.id, x.title + (x.is_open ? '' : ' (closed)'), edit.form_id === x.id)).join('') + '</select>', 'px-wide') +
        '<div class="px-wide">' + check('rtl', 'Right to left (Arabic page)', edit.rtl) + check('published', 'Published: anyone with the link can see it', edit.published) + '</div>' +
        '<p class="px-wide l5-err" id="l5Err" role="alert"></p><div class="px-wide l5-tools">' + btn('save', 'Save page') + btn('prev', 'Preview', true) + btn('cancel', 'Cancel', true) + '</div></form><div id="l5Prev"></div>');
    }
    function draw(){
      body.innerHTML = '<div class="px-tools"><select id="l5Tpl" aria-label="Template">' + Object.keys(PAGES).map(k => opt(k, PAGES[k].name)).join('') + '</select>' + btn('new', '+ New page') + '<a class="p-btn is-ghost" href="#forms">Forms</a></div>' +
        (edit ? editor() : '') +
        card('Your pages', '', pages.length ? table(['Page', 'Status', ''], pages.map(x => tr(['<b>' + esc(x.title) + '</b><small class="l5-sub" dir="ltr">/p/?p=' + esc(x.slug) + '</small>', pill(x.published ? 'Published' : 'Draft', x.published ? 'ok' : ''),
          '<span class="l5-tools">' + btn('edit', 'Edit', true, ' data-id="' + x.id + '"') + btn('link', 'Copy link', true, ' data-id="' + x.id + '"') + (x.published ? '<a class="p-btn is-ghost" target="_blank" rel="noopener" href="/p/?p=' + esc(x.slug) + '">Open</a>' : '') + btn('del', 'Delete', true, ' data-id="' + x.id + '"') + '</span>']))) : empty('No pages yet. Pick a template and press New page.'));
    }
    body.addEventListener('change', e => { if (e.target.name === 'type' && e.target.closest('#l5Page')) { collect(); draw(); } });
    body.addEventListener('click', async e => {
      const b = e.target.closest('[data-l5]'); if (!b) return;
      const a = b.dataset.l5, id = +b.dataset.id, i = +b.dataset.i, p = pages.find(x => x.id === id);
      if (a === 'new') { const t = PAGES[body.querySelector('#l5Tpl').value]; edit = { title:t.title, slug:await newSlug('portal_pages', t.title), sub:t.sub, blocks:JSON.parse(JSON.stringify(t.blocks)), form_id:null, rtl:false, published:false }; draw(); }
      else if (a === 'edit') { edit = JSON.parse(JSON.stringify(p)); draw(); body.querySelector('#l5Page').scrollIntoView({ block:'start' }); }
      else if (a === 'cancel') { edit = null; draw(); }
      else if (a === 'addb') { collect(); if (edit.blocks.length < 30) edit.blocks.push({ type:'p', text:'' }); draw(); }
      else if (a === 'up' || a === 'down') { collect(); move(edit.blocks, i, a === 'up' ? -1 : 1); draw(); }
      else if (a === 'drop') { collect(); edit.blocks.splice(i, 1); draw(); }
      else if (a === 'prev') { collect(); body.querySelector('#l5Prev').innerHTML = preview(edit); }
      else if (a === 'save') {
        collect(); const err = t => { body.querySelector('#l5Err').textContent = t; };
        if (!edit.title) return err('Give the page a title.');
        if (edit.slug.length < 2) return err('Give the link a name of at least 2 letters.');
        if (edit.blocks.some(x => x.type === 'button' && !/^(https?:\/\/|\/(?!\/)|#|mailto:|tel:)/i.test(x.url || ''))) return err('Each button needs a link starting with / or https://');
        const row = { title:edit.title, slug:edit.slug, sub:edit.sub, blocks:edit.blocks.filter(x => x.text), form_id:edit.form_id, rtl:edit.rtl, published:edit.published, updated_at:new Date().toISOString() };
        const r = await safe(edit.id ? db().from('portal_pages').update(row).eq('id', edit.id) : db().from('portal_pages').insert(row));
        if (r.error) return err(/duplicate|unique/i.test(r.error.message) ? 'That link name is taken.' : 'Couldn’t save it. Try again.');
        edit = null; toast('Page saved'); await load();
      }
      else if (a === 'link') copy(link('p', p.slug));
      else if (a === 'del') { if (!(await ask('Delete this page? This can’t be undone.'))) return; const r = await safe(db().from('portal_pages').delete().eq('id', id)); if (r.error) return toast('Couldn’t delete it.'); await load(); }
    });
    await load();
  }};
  window.L5Util = { download, ask, toast, btn, boxIn, ownerOnly };
})();
