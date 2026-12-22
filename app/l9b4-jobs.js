// Lane 9 batch 4: Jobs board for client roles (#clientjobs). Amr only.
// Database: co_items areas jb_post, jb_app, jb_board (owner only). The public board is one ordinary Page builder page with
// a Form builder form (portal_pages, portal_forms), opened at /p/?p=client-jobs. It starts closed; only "Open the board"
// publishes it. The client's name is never put on the public page. Nothing is emailed from here.
// Graduate profiles already exist at /talent/ and the graduate-only board is talent_job_save.
(function(){
  'use strict';
  const PX = window.PX, L = window.L9; if (!PX || !L || !L.tabbed) return;
  const { $, T, esc, safe, fmtDay, plural, card, empty, failed, pill, opt, say, errText } = PX;
  const { lineBreaks, items, saveItem, acts, crud } = L;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const failedAny = (el, ...rs) => { const bad = rs.find(r => r && r.error); if (bad) el.innerHTML = failed(bad.error); return !!bad; };
  const copy = async (text, id) => { try { await navigator.clipboard.writeText(text); say(id, 'Copied.'); } catch(e) { say(id, 'Couldn’t copy. Select the text and copy it.'); } };
  const nameOf = (list, k) => (list.find(x => x[0] === k) || list[0])[1];
  const webUrl = u => /^https?:\/\//i.test(u || '') ? u : '';

  const KINDS = [['cold', 'Cold caller'], ['lead', 'Lead manager'], ['acq', 'Acquisitions'], ['dispo', 'Dispositions'], ['other', 'Other']];
  const PSTATE = [['draft', 'Draft'], ['open', 'Open'], ['closed', 'Filled or closed']];
  const STAGES = [['new', 'New'], ['screening', 'Screening'], ['sent', 'Sent to the client'], ['interview', 'Interview'], ['hired', 'Hired'], ['no', 'Not hired']];
  const MAX_ON_BOARD = 9;   // a page holds 30 parts; each job uses up to 3
  const openPosts = list => list.filter(x => x.data.status === 'open').sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  const facts = d => [d.pay ? 'Pay: ' + d.pay : '', d.hours ? 'Hours: ' + d.hours : '', d.location ? 'Location: ' + d.location : ''].filter(Boolean).join('. ');
  const postText = d => [d.title, facts(d), d.about, d.needs ? 'What you need:\n' + d.needs.split('\n').filter(Boolean).map(l => '- ' + l).join('\n') : ''].filter(Boolean).join('\n\n');
  // Two open jobs with the same title get a number, so the applicant's choice is clear
  const titles = posts => { const seen = {}; return posts.map(x => { const t = String(x.data.title).slice(0, 80); seen[t] = (seen[t] || 0) + 1; return seen[t] > 1 ? t + ' (' + seen[t] + ')' : t; }); };

  async function posts(el, again){
    const r = await items('jb_post'); if (failedAny(el, r)) return;
    const rows = r.data || [];
    crud(el, {
      area:'jb_post', addTitle:'Build a job post for a client', addLabel:'Save job post',
      fields:[{ k:'title', label:'Job title (shown to applicants)', req:true, max:110 }, { k:'client', label:'Client name (only you see it)', max:100 }, { k:'kind', label:'Role', type:'select', options:KINDS }, { k:'status', label:'Status', type:'select', options:PSTATE },
        { k:'pay', label:'Pay', max:160 }, { k:'hours', label:'Hours and time zone', max:160 }, { k:'location', label:'Location', max:120, def:'Remote' }, { k:'about', label:'About the job (English, shown in public)', type:'area', wide:true, max:1200 }, { k:'needs', label:'What the person needs, one per line', type:'area', wide:true, max:800 }],
      sort:(a, b) => String(b.created_at).localeCompare(String(a.created_at)),
      list:list => card('Job posts', plural(list.length, 'post'), list.length ? list.map(x => { const d = x.data, st = d.status || 'draft'; return '<div class="l9-row l9-block"><div class="l9-main"><b dir="auto">' + esc(d.title) + '</b> ' + pill(nameOf(PSTATE, st), st === 'open' ? 'ok' : 'plain') +
          '<div class="l9-facts"><span>' + esc(nameOf(KINDS, d.kind || 'cold')) + '</span>' + (d.client ? '<span>' + esc(d.client) + '</span>' : '') + (d.pay ? '<span>' + esc(d.pay) + '</span>' : '') + (d.hours ? '<span>' + esc(d.hours) + '</span>' : '') + '</div>' + (d.about ? '<small dir="auto">' + lineBreaks(d.about) + '</small>' : '') +
          '<div class="l9-acts"><button type="button" class="p-btn is-ghost" data-copy="' + x.id + '">Copy post text</button><button type="button" class="p-btn is-ghost" data-grad="' + x.id + '">' + (d.talent_id ? 'Update on graduate board' : 'Post to graduate board') + '</button></div></div>' + acts(x.id) + '</div>'; }).join('') + '<p class="p-hint">Saving a post does not change the public board until you press Update the board.</p><p class="p-empty" id="l9JMsg" role="status"></p>' : empty('No job posts yet.')),
      click:async e => {
        const c = e.target.closest('[data-copy]'); if (c) return copy(postText(rows.find(y => String(y.id) === c.dataset.copy).data), 'l9JMsg');
        const g = e.target.closest('[data-grad]'); if (!g) return;
        const x = rows.find(y => String(y.id) === g.dataset.grad), d = x.data, shut = d.status !== 'open';
        if (shut && !d.talent_id) return say('l9JMsg', 'Set the status to Open first.');
        g.disabled = true;
        const res = await safe(db().rpc('talent_job_save', { p:{ id:d.talent_id || '', title:d.title, role_kind:d.kind || 'cold', pay:d.pay || '', hours:d.hours || '', location:d.location || '', about:[d.about, d.needs].filter(Boolean).join('\n\n'), status:shut ? 'closed' : 'open' } }));
        if (res.error) { g.disabled = false; return say('l9JMsg', errText(res, 'Couldn’t save. Try again.')); }
        await saveItem('jb_post', Object.assign({}, d, { talent_id:res.data }), x.id);
        say('l9JMsg', shut ? 'Closed on the graduate board.' : 'On the graduate board. Only certified graduates see it.');
      }
    }, rows, again);
  }

  async function boardRows(){
    const r = await items(['jb_post', 'jb_board', 'jb_app']);
    if (r.error) return { error:r.error };
    const all = r.data || [], b = all.find(x => x.area === 'jb_board');
    const out = { posts:all.filter(x => x.area === 'jb_post'), apps:all.filter(x => x.area === 'jb_app'), board:b, form:null, page:null, answers:[] };
    if (b && b.data.form_id) {
      const [fm, pg, rs] = await Promise.all([safe(db().from('portal_forms').select('id,slug,is_open').eq('id', b.data.form_id)), safe(db().from('portal_pages').select('id,slug,published').eq('id', b.data.page_id)),
        safe(db().from('portal_form_responses').select('id,answers,created_at').eq('form_id', b.data.form_id).order('created_at', { ascending:false }).limit(1000))]);
      const bad = [fm, pg, rs].find(x => x.error); if (bad) return { error:bad.error };
      out.form = (fm.data || [])[0]; out.page = (pg.data || [])[0]; out.answers = rs.data || [];
    }
    return out;
  }
  function content(list){
    const shown = openPosts(list).slice(0, MAX_ON_BOARD), names = titles(shown);
    const blocks = [{ type:'p', text:shown.length ? 'Open phone roles with real estate companies. Pick the role in the form below to apply.' : 'There are no open roles right now. You can still leave your details in the form below.' }];
    shown.forEach((x, i) => { const d = x.data; blocks.push({ type:'h', text:names[i] });
      const body = [facts(d), d.about].filter(Boolean).join('\n\n'); if (body) blocks.push({ type:'p', text:body.slice(0, 1500) });
      if (d.needs) blocks.push({ type:'list', text:d.needs }); });
    const fld = (key, label, type, required, options) => ({ key, label, type, required, options:options || [] });
    const fields = [fld('your-name', 'Your name', 'text', true), fld('email', 'Email', 'email', true), fld('phone', 'Phone or WhatsApp', 'phone', true),
      fld('role', 'Role you want', 'list', true, names.concat(['Any role'])), fld('experience', 'Your phone and real estate experience', 'long', true), fld('recording', 'Link to a voice recording (optional)', 'text', false)];
    return { blocks, fields, shown:shown.length };
  }

  async function board(el, again){
    const d = await boardRows(); if (d.error) { el.innerHTML = failed(d.error); return; }
    const { form, page } = d, live = !!(form && page && form.is_open && page.published), open = openPosts(d.posts);
    const url = page ? location.origin + '/p/?p=' + page.slug : '';
    el.innerHTML = card('Public jobs board', form && page ? (live ? 'Open' : 'Closed') : 'Not made yet', '<p class="p-hint">' + esc(plural(open.length, 'open job post')) + '</p>' +
      (open.length > MAX_ON_BOARD ? '<p class="p-hint">The board shows the 9 newest open jobs.</p>' : '') +
      (form && page ? '<p dir="ltr" class="l9-link">' + esc(url) + '</p><div class="l9-acts"><button type="button" class="p-btn" id="l9Upd">Update the board</button><button type="button" class="p-btn is-ghost" id="l9Pub">' + (live ? 'Close the board' : 'Open the board') + '</button><button type="button" class="p-btn is-ghost" id="l9Link">Copy link</button>' +
        (live ? '<a class="p-btn is-ghost" href="' + esc(url) + '" target="_blank" rel="noopener">View page</a>' : '') + '</div><p class="p-hint">' + (live ? 'Anyone with the link can read the jobs and apply.' : 'While it is closed, nobody can see the page or apply.') + '</p>' :
        '<p class="p-hint">This makes a page with your open jobs and an application form. It stays closed until you open it. Client names are left out.</p><button type="button" class="p-btn" id="l9Make">Create the board</button>') + '<p class="p-empty" id="l9JMsg" role="status"></p>');
    const fail = (b, res) => { b.disabled = false; say('l9JMsg', errText(res, 'Couldn’t save. Try again.')); };
    const stamp = () => new Date().toISOString();
    if ($('l9Make')) $('l9Make').onclick = async () => {
      const b = $('l9Make'); b.disabled = true;
      const [a, p] = await Promise.all([safe(db().from('portal_forms').select('slug')), safe(db().from('portal_pages').select('slug'))]);
      const used = new Set((a.data || []).concat(p.data || []).map(x => x.slug));
      let slug = 'client-jobs', n = 2; while (used.has(slug)) slug = 'client-jobs-' + n++;
      const c = content(d.posts);
      const nf = await safe(db().from('portal_forms').insert({ slug, title:'Apply for a role', intro:'Your details are used only to consider you for these roles.', fields:c.fields, button:'Apply', thanks:'Thank you. Your application arrived.', rtl:false, is_open:false }).select('id').single());
      if (nf.error) return fail(b, nf);
      const np = await safe(db().from('portal_pages').insert({ slug, title:'Real estate phone jobs', sub:'Remote roles for callers and lead managers.', blocks:c.blocks, form_id:nf.data.id, rtl:false, published:false }).select('id').single());
      if (np.error) { await safe(db().from('portal_forms').delete().eq('id', nf.data.id)); return fail(b, np); }
      const sv = await saveItem('jb_board', { form_id:nf.data.id, page_id:np.data.id }, d.board && d.board.id);
      if (sv.error) return fail(b, sv);
      again();
    };
    if ($('l9Upd')) $('l9Upd').onclick = async () => {
      const b = $('l9Upd'); b.disabled = true; const c = content(d.posts);
      const a = await safe(db().from('portal_forms').update({ fields:c.fields, updated_at:stamp() }).eq('id', form.id));
      const p = a.error ? a : await safe(db().from('portal_pages').update({ blocks:c.blocks, updated_at:stamp() }).eq('id', page.id));
      if (p.error) return fail(b, p);
      b.disabled = false; say('l9JMsg', 'The board is up to date.');
    };
    if ($('l9Pub')) $('l9Pub').onclick = async () => {
      const b = $('l9Pub'); b.disabled = true;
      const c = content(d.posts);
      const a = await safe(db().from('portal_forms').update(live ? { is_open:false, updated_at:stamp() } : { is_open:true, fields:c.fields, updated_at:stamp() }).eq('id', form.id));
      const p = a.error ? a : await safe(db().from('portal_pages').update(live ? { published:false, updated_at:stamp() } : { published:true, blocks:c.blocks, updated_at:stamp() }).eq('id', page.id));
      if (p.error) return fail(b, p);
      again();
    };
    if ($('l9Link')) $('l9Link').onclick = () => copy(url, 'l9JMsg');
  }

  let stageOnly = '';
  async function applications(el, again){
    const d = await boardRows(); if (d.error) { el.innerHTML = failed(d.error); return; }
    const tracked = new Set(d.apps.map(x => String(x.data.resp_id || '')));
    const fresh = d.answers.filter(a => !tracked.has(String(a.id)));
    const roles = [...new Set(openPosts(d.posts).map(x => x.data.title).concat(d.apps.map(x => x.data.role)).filter(Boolean))];
    const contact = a => [a.phone ? '<a href="tel:' + esc(String(a.phone).replace(/[^+\d]/g, '')) + '">' + esc(a.phone) + '</a>' : '', a.email ? '<a href="mailto:' + esc(a.email) + '">' + esc(a.email) + '</a>' : '', webUrl(a.link) ? '<a href="' + esc(a.link) + '" target="_blank" rel="noopener noreferrer">Recording</a>' : ''].filter(Boolean).join(' · ');
    crud(el, {
      area:'jb_app', addTitle:'Add an applicant by hand', addLabel:'Add applicant',
      before:fresh.length ? card('New from the board', plural(fresh.length, 'application'), fresh.map(x => { const a = x.answers || {}; return '<div class="l9-row l9-block"><div class="l9-main" dir="auto"><b>' + esc(a['your-name'] || '') + '</b><small>' + esc([a.role, fmtDay(x.created_at)].filter(Boolean).join(' · ')) + '</small><small>' + contact({ phone:a.phone, email:a.email, link:a.recording }) + '</small>' + (a.experience ? '<small>' + lineBreaks(a.experience) + '</small>' : '') + '</div><button type="button" class="p-btn" data-track="' + x.id + '">Track</button></div>'; }).join('')) : '',
      fields:[{ k:'name', label:'Name', req:true, max:100 }, { k:'role', label:'Role', max:110, list:'l9Roles' }, { k:'email', label:'Email', type:'email' }, { k:'phone', label:'Phone', type:'tel', max:40 }, { k:'stage', label:'Stage', type:'select', options:STAGES }, { k:'link', label:'Recording link', type:'url', max:400 }, { k:'notes', label:'Notes', type:'area', wide:true }],
      sort:(a, b) => String(b.created_at).localeCompare(String(a.created_at)),
      list:list => { const shown = list.filter(x => !stageOnly || (x.data.stage || 'new') === stageOnly);
        return card('Application tracking', plural(list.length, 'applicant'), '<datalist id="l9Roles">' + roles.map(n => '<option value="' + esc(n) + '"></option>').join('') + '</datalist>' + (list.length ? '<div class="px-form">' + PX.f('Show stage', '<select id="l9St">' + opt('', 'All stages') + STAGES.map(s => opt(s[0], s[1] + ' (' + list.filter(x => (x.data.stage || 'new') === s[0]).length + ')', stageOnly === s[0])).join('') + '</select>') + '</div>' +
          (shown.length ? shown.map(x => { const a = x.data; return '<div class="l9-row l9-block"><div class="l9-main" dir="auto"><b>' + esc(a.name) + '</b> ' + pill(nameOf(STAGES, a.stage || 'new'), a.stage === 'hired' ? 'ok' : 'plain') + '<small>' + esc(a.role || '') + '</small><small>' + contact(a) + '</small>' + (a.experience ? '<small>' + lineBreaks(a.experience) + '</small>' : '') + (a.notes ? '<small>' + lineBreaks(a.notes) + '</small>' : '') + '</div>' + acts(x.id) + '</div>'; }).join('') : empty('Nobody at this stage.')) : empty('No applicants tracked yet.'))); },
      click:async e => {
        const t = e.target.closest('[data-track]'); if (!t) return;
        const x = d.answers.find(y => String(y.id) === t.dataset.track), a = x.answers || {}; t.disabled = true;
        const res = await saveItem('jb_app', { name:a['your-name'] || '', role:a.role || '', email:a.email || '', phone:a.phone || '', link:a.recording || '', experience:String(a.experience || '').slice(0, 2000), resp_id:x.id, stage:'new' });
        if (res.error) { t.disabled = false; t.textContent = 'Couldn’t save. Try again.'; return; }
        again();
      }
    }, d.apps, again);
    if ($('l9St')) $('l9St').onchange = e => { stageOnly = e.target.value; again(); };
  }

  const JB_TABS = [['posts', 'Job posts', posts], ['board', 'Public board', board], ['applications', 'Applications', applications]];
  V.clientjobs = { title:'Client jobs board', sec:'owner', async open(el, ok){
    await L.tabbed(el, ok, 'clientjobs', JB_TABS, 'Client jobs board', 'Write client job posts, publish them on one public page and track who applies.', 'Business');
  }};
})();
