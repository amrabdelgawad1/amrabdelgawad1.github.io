// Lane 6 batch 12 (Dec 23 2026). Database: client_book.
//   #clientbook    Amr only: per client kickoff, knowledge, meetings, service times, growth, and a prospect list.
//   #clientpages   team: the knowledge, script and handover pages Amr shared, for the client the person works for.
// Nothing is sent to anyone.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { esc, safe, isOwner, fmtDay, card, empty, failed, table, tr } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => PX.T().db;
  const q = p => safe(p);
  const uid = () => (PX.T().user || {}).id;
  const nyToday = () => new Intl.DateTimeFormat('en-CA', { timeZone:'America/New_York', year:'numeric', month:'2-digit', day:'2-digit' }).format(new Date());
  const day = d => d ? fmtDay(d, { month:'short', day:'numeric', year:'numeric' }) : '';
  const n0 = v => (Number(v) || 0).toLocaleString('en-US', { maximumFractionDigits:2 });
  const ar = s => document.documentElement.lang === 'ar' && window.AppLang && window.AppLang.AR[s] || s;
  const http = u => /^https?:\/\//i.test(String(u || ''));

  // A field: [key, label, type, options]. title, body, day and num are columns; every other key goes into data.
  // one: one record per client. tick: the label of the button that closes it. free: may be saved without a client.
  const KINDS = {
    kickoff:{ name:'Kickoff form', one:true, fields:[['title', 'Niche', 'text'], ['states', 'States and markets', 'text'], ['script', 'Which script to use', 'text'], ['dials', 'Dials a week', 'number'], ['appts', 'Appointments a week', 'number'], ['list', 'Lead list source', 'text'], ['body', 'Anything else', 'area']] },
    tags:{ name:'Industry', one:true, fields:[['title', 'Industry', 'select', ['Wholesaler', 'Agent', 'Investor', 'Coach', 'SaaS', 'Other']], ['body', 'Notes', 'area']] },
    zone:{ name:'Time zone', one:true, fields:[['title', 'Time zone', 'select', ['America/New_York', 'America/Chicago', 'America/Denver', 'America/Phoenix', 'America/Los_Angeles', 'America/Anchorage', 'Pacific/Honolulu', 'Africa/Cairo', 'Europe/London']]] },
    holiday:{ name:'Client holidays', fields:[['day', 'Date', 'date'], ['title', 'Holiday or day off', 'text']] },
    pricechange:{ name:'Price change dates', fields:[['day', 'Takes effect', 'date'], ['num', 'New rate, $ an hour', 'number'], ['title', 'What changes', 'text']], tick:'Applied' },
    kb:{ name:'Knowledge base', share:true, fields:[['title', 'Page title', 'text'], ['body', 'What reps need to know', 'area']] },
    script:{ name:'Script library', share:true, fields:[['title', 'Script name', 'text'], ['body', 'Script', 'area']] },
    handover:{ name:'Handover notes', share:true, fields:[['day', 'Date', 'date'], ['title', 'From whom, to whom', 'text'], ['body', 'What the next rep needs', 'area']] },
    meeting:{ name:'Meeting notes', fields:[['day', 'Date', 'date'], ['title', 'Meeting', 'text'], ['body', 'Notes', 'area'], ['actions', 'Action items, one a line', 'area']], tasks:true },
    sla:{ name:'Response times', fields:[['title', 'What the client asked', 'text'], ['asked', 'Asked at', 'datetime-local'], ['num', 'Promised within, hours', 'number'], ['answered', 'Answered at', 'datetime-local']] },
    deal:{ name:'Deals from your appointments', fields:[['day', 'Closed on', 'date'], ['title', 'Property or seller', 'text'], ['num', 'Deal value, $', 'number'], ['body', 'Notes', 'area']] },
    hours:{ name:'Your consulting hours', fields:[['day', 'Date', 'date'], ['num', 'Hours', 'number'], ['title', 'What you did', 'text']] },
    upsell:{ name:'Upsell ideas', fields:[['title', 'Offer', 'select', ['More hours', 'Lead manager', 'Virtual assistant', 'Acquisitions rep', 'Other']], ['body', 'Why it fits', 'area']], tick:'Done' },
    promo:{ name:'Discounts and promos', fields:[['title', 'Offer', 'text'], ['num', 'Percent off', 'number'], ['day', 'Ends on', 'date'], ['body', 'Terms', 'area']], tick:'Ended' },
    referral:{ name:'Referrals', fields:[['day', 'Date', 'date'], ['title', 'Who was referred', 'text'], ['stage', 'Stage', 'select', ['Introduced', 'Talking', 'Became a client', 'Did not work out']], ['num', 'Reward, $', 'number'], ['body', 'Notes', 'area']], tick:'Reward given' },
    partner:{ name:'Referral partners', free:true, fields:[['title', 'Partner', 'text'], ['contact', 'How to reach them', 'text'], ['terms', 'Reward agreed', 'text'], ['body', 'Notes', 'area']] },
    churn:{ name:'Why clients left', fields:[['day', 'Left on', 'date'], ['title', 'Main reason', 'select', ['Price', 'Results', 'Communication', 'Rep problem', 'Business paused', 'Moved in house', 'Other']], ['body', 'What happened', 'area']] },
    directory:{ name:'Past client permissions', one:true, fields:[['title', 'May we name them', 'select', ['Not asked', 'Yes, name and quote', 'Yes, without the name', 'No']], ['body', 'Permission notes', 'area']] },
    prospect:{ name:'Prospects', free:true, only:true, fields:[['title', 'Company or investor', 'text'], ['markets', 'Markets', 'text'], ['size', 'Team size', 'text'], ['link', 'Public page link', 'url'], ['body', 'What you learned from public information', 'area']], tick:'Contacted' }
  };
  const GROUPS = [['setup', 'Setup', ['kickoff', 'tags', 'zone', 'holiday', 'pricechange']], ['knowledge', 'Knowledge', ['kb', 'script', 'handover']], ['log', 'Log', ['meeting', 'sla', 'deal', 'hours']],
    ['growth', 'Growth', ['upsell', 'promo', 'referral', 'partner', 'churn', 'directory']], ['prospects', 'Prospects', ['prospect']]];

  const column = k => k === 'title' || k === 'body' || k === 'day' || k === 'num';
  const valueOf = (row, k) => row ? (column(k) ? row[k] : (row.data || {})[k]) : '';
  function control(f, v){
    const [k, label, type, opts] = f, name = ' name="' + k + '" aria-label="' + label + '"';
    let inner;
    if (type === 'area') inner = '<textarea' + name + ' rows="4" maxlength="' + (k === 'body' ? 20000 : 3000) + '">' + esc(v || '') + '</textarea>';
    else if (type === 'select') inner = '<select' + name + '>' + opts.map(o => '<option' + (o === v ? ' selected' : '') + ' value="' + esc(o) + '">' + esc(o) + '</option>').join('') + '</select>';
    else inner = '<input' + name + ' type="' + type + '"' + (type === 'number' ? ' min="0" step="0.25"' : type === 'text' ? ' maxlength="200"' : '') + ' value="' + esc(v == null ? '' : v) + '">';
    return '<label class="l6-when' + (type === 'area' ? ' l6-full' : '') + '"><span>' + label + '</span>' + inner + '</label>';
  }
  const formFor = (kind, row) => '<form class="l6-form" data-l6-k="' + kind + '"' + (row ? ' data-id="' + row.id + '"' : '') + '>' + KINDS[kind].fields.map(f => control(f, valueOf(row, f[0]) || (f[0] === 'day' && !row ? nyToday() : ''))).join('') +
    (KINDS[kind].share ? '<label class="l6-check"><input type="checkbox" name="shared"' + (row && row.shared ? ' checked' : '') + '> <span>Reps on this client can read it</span></label>' : '') +
    '<button class="p-btn" type="submit">Save</button></form>';

  function lines(kind, r){
    const k = KINDS[kind];
    let h = k.fields.filter(f => f[0] !== 'title').map(f => {
      let v = valueOf(r, f[0]); if (v == null || v === '') return '';
      if (f[2] === 'area') return '<p class="l6-pre">' + esc(v) + '</p>';
      if (f[2] === 'date') v = day(v); else if (f[2] === 'datetime-local') v = new Date(v).toLocaleString('en-US', { month:'short', day:'numeric', hour:'numeric', minute:'2-digit', hour12:true });
      else if (f[2] === 'number') v = n0(v);
      if (f[2] === 'url') return http(v) ? '<small><a href="' + esc(v) + '" target="_blank" rel="noopener">' + f[1] + '</a></small>' : '<small>' + esc(v) + '</small>';
      return '<small><span>' + f[1] + ':</span> ' + esc(v) + '</small>';
    }).filter(Boolean).join('<br>');
    if (kind === 'sla' && valueOf(r, 'asked') && r.num != null) {
      const asked = new Date(valueOf(r, 'asked')), done = valueOf(r, 'answered') ? new Date(valueOf(r, 'answered')) : new Date();
      const late = (done - asked) / 36e5 > Number(r.num);
      h += '<br><span class="p-pill ' + (late ? 'is-no' : valueOf(r, 'answered') ? 'is-ok' : 'is-plain') + '">' + (late ? 'Late' : valueOf(r, 'answered') ? 'On time' : 'Waiting') + '</span>';
    }
    return h;
  }

  const TOTALS = {
    hours:l => '<span>Total hours:</span> <b>' + n0(l.reduce((a, r) => a + Number(r.num || 0), 0)) + '</b>',
    deal:l => '<span>Deals:</span> <b>' + l.length + '</b> · <span>Value:</span> <b>$' + n0(l.reduce((a, r) => a + Number(r.num || 0), 0)) + '</b>',
    referral:l => '<span>Rewards still to give:</span> <b>$' + n0(l.filter(r => !r.done_at).reduce((a, r) => a + Number(r.num || 0), 0)) + '</b>'
  };

  async function companies(){
    const r = await q(db().from('companies').select('id,name').order('name'));
    return r.error ? r : { data:r.data || [] };
  }

  V.clientbook = { title:'Client book', sec:'owner', async open(el, ok){
    if (!isOwner()) { el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return; }
    const part = location.hash.split('/')[1], group = GROUPS.find(g => g[0] === part) || GROUPS[0];
    const body = PX.page(el, 'Clients', 'Client book', 'Everything you keep about each client, and the prospects you want. Nothing here is sent to anyone.');
    const [c, r] = await Promise.all([companies(), q(db().from('client_book').select('*').order('day', { ascending:false }).order('created_at', { ascending:false }).limit(2000))]);
    if (!ok()) return;
    if (c.error || r.error) { body.innerHTML = failed(c.error || r.error); return; }
    let rows = r.data || [], edit = null;
    let saved = ''; try { saved = sessionStorage.getItem('l6co') || ''; } catch (e) {}
    let co = c.data.find(x => String(x.id) === saved) ? saved : c.data[0] ? String(c.data[0].id) : '';
    const coName = id => (c.data.find(x => x.id === id) || {}).name || '';

    const list = kind => {
      const k = KINDS[kind];
      return rows.filter(x => x.kind === kind && (k.free || String(x.company_id) === co));
    };
    const block = kind => {
      const k = KINDS[kind], l = list(kind);
      if (!k.free && !co) return card(k.name, '', empty('Add a client first.'));
      if (k.one) return card(k.name, '', formFor(kind, l[0]));
      const items = l.map(x => edit === x.id ? formFor(kind, x) : '<div class="p-row l6-row"><span class="l6-grow"><b>' + esc(x.title || k.name) + '</b>' + (x.shared ? ' <span class="p-pill is-ok">Shared</span>' : '') + (x.done_at ? ' <span class="p-pill is-plain">' + (k.tick || 'Done') + '</span>' : '') + '<br>' + lines(kind, x) + '</span><span class="l6-acts">' +
        (k.tick && !x.done_at ? '<button type="button" class="p-btn is-ghost" data-l6-act="tick" data-id="' + x.id + '">' + k.tick + '</button>' : '') +
        (k.tasks && valueOf(x, 'actions') ? '<button type="button" class="p-btn is-ghost" data-l6-act="tasks" data-id="' + x.id + '">Make tasks</button>' : '') +
        '<button type="button" class="p-btn is-ghost" data-l6-act="edit" data-id="' + x.id + '">Edit</button><button type="button" class="p-btn is-ghost" data-l6-act="del" data-id="' + x.id + '">Delete</button></span></div>').join('');
      return card(k.name, l.length ? String(l.length) : '', (TOTALS[kind] && l.length ? '<p>' + TOTALS[kind](l) + '</p>' : '') + (items || empty('Nothing here yet.')) + '<details class="l6-add"><summary>Add</summary>' + formFor(kind, null) + '</details>');
    };
    const draw = msg => {
      const soon = rows.filter(x => x.kind === 'pricechange' && !x.done_at && x.day && (new Date(x.day) - new Date(nyToday())) / 864e5 <= 14);
      body.innerHTML = '<nav class="l6-tabs" aria-label="Sections">' + GROUPS.map(g => '<a class="p-btn' + (g === group ? '' : ' is-ghost') + '" href="#clientbook/' + g[0] + '"' + (g === group ? ' aria-current="page"' : '') + '>' + g[1] + '</a>').join('') + '</nav>' +
        (soon.length ? '<p class="p-card"><b>Price changes within 14 days:</b> ' + soon.map(x => esc(coName(x.company_id)) + ' (' + esc(day(x.day)) + ')').join(', ') + '</p>' : '') +
        (group[2].some(k => !KINDS[k].free) && c.data.length ? '<div class="px-tools"><select id="l6Co" class="px-range" aria-label="Client">' + c.data.map(x => '<option value="' + x.id + '"' + (String(x.id) === co ? ' selected' : '') + '>' + esc(x.name) + '</option>').join('') + '</select></div>' : '') +
        '<p class="p-hint" role="status" data-l6-msg>' + (msg || '') + '</p>' + group[2].map(block).join('') +
        (group[0] === 'growth' ? everyone() : '');
    };
    // past clients and industries at a glance, across all clients
    function everyone(){
      const of = (id, kind) => (rows.find(x => x.company_id === id && x.kind === kind) || {}).title || '';
      return card('All clients at a glance', '', c.data.length ? table(['Client', 'Industry', 'May we name them'], c.data.map(x => tr(['<b>' + esc(x.name) + '</b>', esc(of(x.id, 'tags') || '–'), esc(of(x.id, 'directory') || '–')]))) : empty('No clients yet.'));
    }
    draw();

    async function reload(msg){
      const r2 = await q(db().from('client_book').select('*').order('day', { ascending:false }).order('created_at', { ascending:false }).limit(2000));
      if (!ok()) return;
      if (!r2.error) rows = r2.data || [];
      edit = null; draw(msg);
    }
    const say = t => { const m = body.querySelector('[data-l6-msg]'); if (m) m.textContent = t; };
    body.addEventListener('change', e => { if (e.target.id !== 'l6Co') return; co = e.target.value; edit = null; try { sessionStorage.setItem('l6co', co); } catch (x) {} draw(); });
    body.addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target, kind = f.dataset.l6K, k = KINDS[kind]; if (!k) return;
      const row = { kind, company_id:k.free ? null : +co, data:{} };
      k.fields.forEach(([key, , type]) => {
        const v = String(f.elements[key].value || '').trim();
        if (column(key)) row[key] = v === '' ? (key === 'title' || key === 'body' ? '' : null) : type === 'number' ? Number(v) : v;
        else if (v !== '') row.data[key] = v;
      });
      if (k.share) row.shared = f.elements.shared.checked;
      if (!k.one && !row.title && !row.body && row.num == null) return say(ar('Fill in the form first.'));
      // one-per-client records are updated in place when they already exist
      const id = f.dataset.id;
      const b = f.querySelector('button[type=submit]'); b.disabled = true;
      const x = await q(id ? db().from('client_book').update(row).eq('id', id) : db().from('client_book').insert(row));
      b.disabled = false;
      if (x.error) return say(ar('Couldn’t save it. Try again.'));
      reload(ar('Saved.'));
    });
    body.addEventListener('click', async e => {
      const b = e.target.closest('[data-l6-act]'); if (!b) return;
      const x = rows.find(z => String(z.id) === b.dataset.id); if (!x) return;
      const act = b.dataset.l6Act;
      if (act === 'edit') { edit = x.id; return draw(); }
      if (act === 'del') {
        if (!window.confirm(ar('Delete this entry?'))) return;
        const d = await q(db().from('client_book').delete().eq('id', x.id));
        return d.error ? say(ar('Couldn’t delete it.')) : reload();
      }
      if (act === 'tick') {
        const d = await q(db().from('client_book').update({ done_at:new Date().toISOString() }).eq('id', x.id));
        return d.error ? say(ar('Couldn’t save it. Try again.')) : reload();
      }
      if (act === 'tasks') {
        b.disabled = true;
        const link = '#clients/' + x.company_id, have = await q(db().from('portal_tasks').select('title').eq('link', link).is('done_at', null));
        if (have.error) { b.disabled = false; return say(ar('Couldn’t add the tasks. Nothing was added.')); }
        const old = new Set((have.data || []).map(t => t.title));
        const add = String((x.data || {}).actions || '').split('\n').map(s => s.trim()).filter(Boolean).map(s => (coName(x.company_id) + ': ' + s).slice(0, 300)).filter(t => !old.has(t));
        const d = add.length ? await q(db().from('portal_tasks').insert(add.map(title => ({ title, status:'todo', assigned_to:uid(), created_by:uid(), link })))) : {};
        b.disabled = false;
        say(d.error ? ar('Couldn’t add the tasks. Nothing was added.') : ar('Tasks added:') + ' ' + add.length);
      }
    });
  } };

  V.clientpages = { title:'Client pages', sec:'everyone', async open(el, ok){
    const body = PX.page(el, 'Work', 'Client pages', 'What to know, what to say and handover notes for the client you work for.');
    const [c, r] = await Promise.all([companies(), q(db().from('client_book').select('id,company_id,kind,title,body,day,shared').eq('shared', true).order('title').limit(500))]);
    if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    const l = (r.data || []).filter(x => x.shared && ['kb', 'script', 'handover'].includes(x.kind));
    const name = id => ((c.data || []).find(x => x.id === id) || {}).name || '';
    body.innerHTML = l.length ? ['kb', 'script', 'handover'].map(kind => { const of = l.filter(x => x.kind === kind); return of.length ? card(KINDS[kind].name, '', of.map(x => '<details class="l6-add"><summary>' + esc(x.title || KINDS[kind].name) + (name(x.company_id) ? ' <small>' + esc(name(x.company_id)) + '</small>' : '') + '</summary><p class="l6-pre" dir="auto">' + esc(x.body || '') + '</p></details>').join('')) : ''; }).join('') : empty('Nothing has been shared with you yet.');
  } };
})();
