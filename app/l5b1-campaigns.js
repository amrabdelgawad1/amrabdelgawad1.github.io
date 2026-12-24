// Lane 5 batch 1: Outreach sequences, Amr only (replaces Mailchimp / GHL drips). A campaign is a list of steps with a day each,
// every step an email or a LinkedIn message; people are added to it, and each day the portal lists who is due for which step.
// The portal never sends by itself: "Open email" fills your own email app, "Copy text" and "Open profile" are for LinkedIn,
// then "Mark sent" moves the person to the next step.
// Database: mail_campaigns, mail_campaign_people (owner only).
(function(){
  'use strict';
  const PX = window.PX, U = window.L5Util; if (!PX || !U) return;
  const { T, esc, safe, card, empty, failed, pill, f, opt, table, tr, fmtDay, isoDay, plural } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const { btn, ask, toast } = U;
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo', year:'numeric', month:'2-digit', day:'2-digit' }).format(new Date());
  const dueOn = (p, s) => { const d = new Date(p.started_on + 'T12:00'); d.setDate(d.getDate() + (+s.day || 0)); return isoDay(d); };
  const fill = (s, p) => String(s || '').replace(/\{name\}/g, (p.name || '').split(/\s+/)[0] || 'there');
  const STOP = '\n\nReply STOP to opt out';
  const EMAIL = /^[^@\s,;]+@[^@\s,;]+\.[^@\s,;]+$/;
  const PROFILE = /^https:\/\/([a-z0-9-]+\.)*linkedin\.com\/[^\s"'<>]+$/i;
  const isLi = s => s && s.channel === 'linkedin';
  const who = p => p.name || p.email || p.linkedin;

  V.campaigns = { title:'Email campaigns', sec:'owner', async open(el, ok){
    if (U.ownerOnly(el)) return;
    const body = U.boxIn(PX.page(el, 'Site', 'Email campaigns', 'Email and LinkedIn sequences you send yourself. The portal keeps track of who is due for what; it never sends anything by itself.'));
    let C = [], P = [], edit = null, open = 0;
    async function load(){
      const [a, b] = await Promise.all([safe(db().from('mail_campaigns').select('*').order('created_at', { ascending:false })), safe(db().from('mail_campaign_people').select('*').order('created_at').limit(2000))]);
      if (!ok()) return;
      if (a.error) { body.innerHTML = failed(a.error); return; }
      C = a.data || []; P = b.data || []; if (!C.some(x => x.id === open)) open = C[0] ? C[0].id : 0; draw();
    }
    const due = () => { const t = today(), out = []; P.filter(p => p.status === 'active').forEach(p => { const c = C.find(x => x.id === p.campaign_id); const s = c && c.active && c.steps[p.done]; if (s && dueOn(p, s) <= t && p.last_on !== t) out.push({ p, c, s }); }); return out; };
    const collect = () => {
      const fm = body.querySelector('#l5Camp'); if (!fm) return;
      edit.name = fm.elements.name.value.trim(); edit.active = fm.elements.active.checked;
      edit.steps = [...fm.querySelectorAll('.l5-q')].map(q => ({ channel:q.querySelector('[name=channel]').value, day:Math.max(0, Math.round(+q.querySelector('[name=day]').value || 0)), subject:q.querySelector('[name=subject]').value.trim(), body:q.querySelector('[name=body]').value.trim() }));
    };
    const editor = () => card(edit.id ? 'Edit campaign' : 'New campaign', '', '<form id="l5Camp" class="px-form" novalidate>' +
      f('Campaign name', '<input type="text" name="name" maxlength="80" value="' + esc(edit.name) + '">', 'px-wide') +
      '<p class="px-wide p-hint">Write {name} where the first name should go. A line "Reply STOP to opt out" is added to every email. A LinkedIn step needs no subject: you copy the text and paste it yourself.</p>' +
      '<div class="px-wide l5-list">' + edit.steps.map((s, i) => '<div class="l5-q l5-item">' +
        f('Send by', '<select name="channel">' + opt('email', 'Email', !isLi(s)) + opt('linkedin', 'LinkedIn', isLi(s)) + '</select>') +
        f('Days after joining', '<input type="number" name="day" min="0" max="365" value="' + (+s.day || 0) + '">') +
        f('Subject', '<input type="text" name="subject" maxlength="150" value="' + esc(s.subject) + '">') +
        f('Message', '<textarea name="body" rows="5" maxlength="4000">' + esc(s.body) + '</textarea>') +
        '<span class="l5-tools">' + btn('drop', 'Remove', true, ' data-i="' + i + '"') + '</span></div>').join('') + '</div>' +
      '<div class="px-wide">' + btn('adds', '+ Add a step', true) + '</div>' +
      '<label class="px-wide l5-check"><input type="checkbox" name="active"' + (edit.active ? ' checked' : '') + '> Running</label>' +
      '<p class="px-wide l5-err" id="l5Err" role="alert"></p><div class="px-wide l5-tools">' + btn('save', 'Save campaign') + btn('cancel', 'Cancel', true) + '</div></form>');
    function people(c){
      const list = P.filter(p => p.campaign_id === c.id);
      return card('People in: ' + c.name, '', '<form class="px-form" id="l5Add" novalidate>' +
        f('Add people, one per line: name, email, LinkedIn link (either one is enough)', '<textarea name="lines" rows="3" dir="ltr" placeholder="Sara Ali, sara@example.com, https://www.linkedin.com/in/sara"></textarea>', 'px-wide') +
        '<p class="px-wide p-hint">Only add people who asked to hear from you.</p><p class="px-wide l5-err" id="l5AddErr" role="alert"></p><div class="px-wide">' + btn('join', 'Add to campaign') + '</div></form>' +
        (list.length ? table(['Person', 'Progress', 'Status', ''], list.map(p => tr(['<b>' + esc(who(p)) + '</b><small class="l5-sub">' + esc(p.email || '') + (p.linkedin ? ' <a href="' + esc(p.linkedin) + '" target="_blank" rel="noopener noreferrer">LinkedIn</a>' : '') + '</small>', esc(p.done + ' of ' + c.steps.length),
          pill(p.status === 'active' ? 'Active' : p.status === 'stopped' ? 'Stopped' : 'Finished', p.status === 'active' ? 'ok' : ''),
          '<span class="l5-tools">' + (p.status === 'active' ? btn('stop', 'Stop', true, ' data-id="' + p.id + '"') : p.status === 'stopped' ? btn('resume', 'Resume', true, ' data-id="' + p.id + '"') : '') + btn('delp', 'Remove', true, ' data-id="' + p.id + '"') + '</span>']))) : empty('Nobody yet.')));
    }
    function dueItem(x){
      const li = isLi(x.s), subject = fill(x.s.subject, x.p), text = fill(x.s.body, x.p) + (li ? '' : STOP), id = ' data-id="' + x.p.id + '"';
      const can = li ? PROFILE.test(x.p.linkedin || '') : !!x.p.email;
      const open = !can ? '' : li ? '<a class="p-btn" href="' + esc(x.p.linkedin) + '" target="_blank" rel="noopener noreferrer">Open profile</a>'
        : '<a class="p-btn" href="' + esc('mailto:' + encodeURIComponent(x.p.email).replace('%40', '@') + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(text)) + '">Open email</a>';
      return '<div class="l5-item"><b>' + esc(who(x.p)) + '</b> ' + pill(li ? 'LinkedIn' : 'Email', 'plain') + '<small class="l5-sub">' + esc(x.p.email || x.p.linkedin) + '</small><small class="l5-sub">' + esc(x.c.name + (subject ? ' · ' + subject : '')) + '</small>' +
        (can ? '' : '<small class="l5-sub">' + (li ? 'No LinkedIn link saved for this person.' : 'No email saved for this person.') + '</small>') +
        (li ? '<p class="l5-msg" dir="auto" data-no-ar>' + esc(text) + '</p>' : '') +
        '<span class="l5-tools">' + open + btn('copy', 'Copy text', true, id) + (can ? btn('sent', 'Mark sent', true, id) : btn('sent', 'Skip this step', true, id)) + btn('stop', 'Stop', true, id) + '</span></div>';
    }
    function draw(){
      const d = due(), sel = C.find(x => x.id === open);
      body.innerHTML = '<div class="px-tools">' + btn('new', '+ New campaign') + '</div>' + (edit ? editor() : '') +
        card('Due now', plural(d.length, 'step'), d.length ? d.map(dueItem).join('') : empty('Nothing is due today.')) +
        card('Campaigns', '', C.length ? table(['Campaign', 'Steps', 'People', ''], C.map(c => tr(['<b>' + esc(c.name) + '</b>' + (c.active ? '' : '<small class="l5-sub">Paused</small>'), String(c.steps.length),
          String(P.filter(p => p.campaign_id === c.id).length), '<span class="l5-tools">' + btn('see', 'People', true, ' data-id="' + c.id + '"') + btn('edit', 'Edit', true, ' data-id="' + c.id + '"') + btn('del', 'Delete', true, ' data-id="' + c.id + '"') + '</span>']))) : empty('No campaigns yet.')) +
        (sel ? people(sel) : '');
    }
    const save = async (tbl, id, row) => { const r = await safe(db().from(tbl).update(row).eq('id', id)); if (r.error) toast('Couldn’t save that. Try again.'); await load(); };
    body.addEventListener('click', async e => {
      const b = e.target.closest('[data-l5]'); if (!b) return;
      const a = b.dataset.l5, id = +b.dataset.id, i = +b.dataset.i;
      if (a === 'new') { edit = { name:'', active:true, steps:[{ channel:'email', day:0, subject:'', body:'Hi {name},\n\n' }] }; draw(); }
      else if (a === 'edit') { edit = JSON.parse(JSON.stringify(C.find(x => x.id === id))); draw(); body.querySelector('#l5Camp').scrollIntoView({ block:'start' }); }
      else if (a === 'cancel') { edit = null; draw(); }
      else if (a === 'adds') { collect(); const last = edit.steps[edit.steps.length - 1]; if (edit.steps.length < 20) edit.steps.push({ channel:last ? last.channel || 'email' : 'email', day:last ? last.day + 3 : 0, subject:'', body:'Hi {name},\n\n' }); draw(); }
      else if (a === 'drop') { collect(); edit.steps.splice(i, 1); draw(); }
      else if (a === 'save') {
        collect(); const err = t => { body.querySelector('#l5Err').textContent = t; };
        if (!edit.name) return err('Give the campaign a name.');
        if (!edit.steps.length || edit.steps.some(s => !s.body || (!isLi(s) && !s.subject))) return err('Every step needs some words, and every email needs a subject.');
        const row = { name:edit.name, active:edit.active, steps:edit.steps.sort((x, y) => x.day - y.day) };
        const r = await safe(edit.id ? db().from('mail_campaigns').update(row).eq('id', edit.id) : db().from('mail_campaigns').insert(row));
        if (r.error) return err('Couldn’t save it. Try again.');
        edit = null; toast('Campaign saved'); await load();
      }
      else if (a === 'see') { open = id; draw(); }
      else if (a === 'del') { if (!(await ask('Delete this campaign and its people list? This can’t be undone.'))) return; await safe(db().from('mail_campaigns').delete().eq('id', id)); await load(); }
      else if (a === 'join') {
        const rows = [], bad = [], mine = P.filter(p => p.campaign_id === open);
        const have = new Set(mine.flatMap(p => [p.email, p.linkedin]).filter(Boolean));
        body.querySelector('#l5Add').elements.lines.value.split('\n').map(s => s.trim()).filter(Boolean).forEach(line => {
          let email = '', linkedin = ''; const name = [];
          line.split(/[,;\t]/).map(s => s.trim()).filter(Boolean).forEach(part => {
            const bare = part.replace(/[<>]/g, ''), url = /^([a-z0-9-]+\.)*linkedin\.com\//i.test(bare) ? 'https://' + bare : bare;
            if (PROFILE.test(url)) linkedin = url.slice(0, 300); else if (EMAIL.test(bare)) email = bare.toLowerCase(); else name.push(part);
          });
          if ((!email && !linkedin) || name.some(n => /@|https?:|www\./i.test(n))) { bad.push(line); return; }
          if ((email && have.has(email)) || (linkedin && have.has(linkedin))) return;
          if (email) have.add(email); if (linkedin) have.add(linkedin);
          // linkedin is sent only when there is one
          rows.push(Object.assign({ campaign_id:open, name:name.join(' ').slice(0, 80), email:email || null, started_on:today() }, linkedin ? { linkedin } : {}));
        });
        const err = body.querySelector('#l5AddErr');
        if (bad.length) { err.textContent = 'Check these lines: ' + bad.slice(0, 3).join(' | '); return; }
        if (!rows.length) { err.textContent = 'No new people to add.'; return; }
        if (rows.some(x => x.linkedin)) rows.forEach(x => { x.linkedin = x.linkedin || null; });
        const r = await safe(db().from('mail_campaign_people').insert(rows));
        if (r.error) { err.textContent = 'Couldn’t add them. Try again.'; return; }
        toast('Added'); await load();
      }
      else if (a === 'copy') { const x = due().find(y => y.p.id === id); if (x) navigator.clipboard.writeText(isLi(x.s) ? fill(x.s.body, x.p) : fill(x.s.subject, x.p) + '\n\n' + fill(x.s.body, x.p) + STOP).then(() => toast('Copied'), () => toast('Couldn’t copy.')); }
      else if (a === 'sent') { const p = P.find(y => y.id === id), c = C.find(x => x.id === p.campaign_id); b.disabled = true; await save('mail_campaign_people', id, { done:p.done + 1, last_on:today(), status:p.done + 1 >= c.steps.length ? 'finished' : 'active' }); }
      else if (a === 'stop') await save('mail_campaign_people', id, { status:'stopped' });
      else if (a === 'resume') await save('mail_campaign_people', id, { status:'active' });
      else if (a === 'delp') { if (!(await ask('Remove this person from the campaign?'))) return; await safe(db().from('mail_campaign_people').delete().eq('id', id)); await load(); }
    });
    await load();
  }};
})();
