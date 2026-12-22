// Lane 3 batch 1: team people records.
//   #teampeople (Amr only)  tabs: org chart, skill matrix, certifications, monthly goals, career path, birthdays and
//                           anniversaries, weekly check-ins, time zones and shift fit, equipment and issues, document expiry.
//   #mygrowth (team)        their own goals, career path, weekly check-in, certifications, equipment and details.
// Reminders are bells only (cron talents-rep-dates). Database: rep_people, career_steps, rep_certs, rep_goals,
// rep_wellbeing, rep_equipment, rep_equipment_issues, plus new columns on rep_profiles and person_docs.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, card, empty, failed, pill, f, opt, table, errText, isoDay } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const me = () => (T().user || {}).id;

  const cairoToday = () => new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo' }).format(new Date());
  const noon = d => new Date(String(d).slice(0, 10) + 'T12:00:00');
  const day = d => d ? noon(d).toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric' }) : '';
  const daysTo = d => Math.round((noon(d) - noon(cairoToday())) / 864e5);
  const mondayOf = d => { const x = noon(d); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return isoDay(x); };
  const clock = (at, tz) => new Intl.DateTimeFormat('en-US', { timeZone:tz, hour:'numeric', minute:'2-digit' }).format(new Date(at));
  const wdTime = (at, tz) => new Intl.DateTimeFormat('en-US', { timeZone:tz, weekday:'short', hour:'numeric', minute:'2-digit' }).format(new Date(at));
  const hourIn = (at, tz) => { const p = new Intl.DateTimeFormat('en-US', { timeZone:tz, hour:'2-digit', minute:'2-digit', hourCycle:'h23' }).formatToParts(new Date(at)); return +p.find(x => x.type === 'hour').value + +p.find(x => x.type === 'minute').value / 60; };
  const list = (v, n) => [...new Set(String(v).split(',').map(s => s.trim().slice(0, 40)).filter(Boolean))].slice(0, n);
  const zones = () => { try { return Intl.supportedValuesOf('timeZone'); } catch(e) { return ['Africa/Cairo', 'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles', 'Europe/London', 'Asia/Manila', 'Asia/Karachi']; } };
  const zoneSelect = (name, v) => '<select name="' + name + '">' + opt('', 'Not set', !v) + zones().map(z => opt(z, z.replace(/_/g, ' '), z === v)).join('') + '</select>';
  const btn = (t, attrs, ghost) => '<button type="button" class="p-btn' + (ghost ? ' is-ghost' : '') + '" ' + (attrs || '') + '>' + esc(t) + '</button>';
  const submit = t => '<button class="p-btn" type="submit">' + esc(t) + '</button>';
  const msg = '<p class="p-empty" data-msg role="status"></p>';
  const input = (name, type, v, extra) => '<input type="' + type + '" name="' + name + '" value="' + esc(v == null ? '' : v) + '" ' + (extra || '') + '>';
  const val = (form, n) => String((form.elements[n] || {}).value || '').trim();
  const node = (name, sub, href) => '<' + (href ? 'a href="' + href + '"' : 'span') + ' class="l3-node"><b>' + esc(name) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</' + (href ? 'a' : 'span') + '>';
  const fillBars = el => el.querySelectorAll('.l3-bar i[data-w]').forEach(i => { i.style.width = i.dataset.w + '%'; });
  const METRIC = { dials:'Dials', conversations:'Conversations', offers:'Offers', appointments:'Appointments', hours:'Hours worked', custom:'Something else (count it by hand)' };
  const EQUIP = { headset:'Headset', laptop:'Laptop', phone:'Phone', other:'Other' };
  const MOOD = ['', 'Very low', 'Low', 'Okay', 'Good', 'Great'];
  const LOAD = ['', 'Very light', 'Light', 'About right', 'Heavy', 'Too much'];
  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  // Each part in its own element so the Arabic layer can translate it.
  const parts = a => a.filter(Boolean).map(x => '<span>' + esc(x) + '</span>').join(' · ');
  const expiry = d => !d ? '' : daysTo(d) <= 0 ? pill('Expired', 'no') : daysTo(d) <= 30 ? pill('Expires soon', 'no') : pill('Valid', 'ok');

  // ---------- page shell, tabs and one set of form and button handlers ----------
  function shell(el, ok, base, tabs, kick, title, sub){
    const cur = location.hash.split('/')[1], tab = tabs.some(t => t[0] === cur) ? cur : tabs[0][0];
    const box = PX.page(el, kick, title, sub);
    const body = document.createElement('div');
    body.innerHTML = '<nav class="l3-tabs" aria-label="' + esc(title) + '">' + tabs.map(t => '<a href="#' + base + '/' + t[0] + '"' + (t[0] === tab ? ' aria-current="page"' : '') + '>' + esc(t[1]) + '</a>').join('') + '</nav><div class="l3-tab"><p class="p-loading">Loading…</p></div>';
    box.replaceChildren(body);
    return { tab, host:body.querySelector('.l3-tab'), reload:() => V[base].open(el, ok) };
  }
  // Run a write, show the error next to the form, reload when it worked.
  async function run(at, work, reload){
    const m = at.querySelector('[data-msg]') || at.closest('.l3-item, .p-card').querySelector('[data-msg]');
    if (m) m.textContent = 'Saving…';
    const r = await safe(work);
    if (r.error) { if (m) m.textContent = errText(r, 'Couldn’t save. Try again.'); return false; }
    if (reload) reload(); else if (m) m.textContent = 'Saved.';
    return true;
  }
  const onForm = (host, name, fn) => host.querySelectorAll('form[data-form="' + name + '"]').forEach(form => form.addEventListener('submit', e => { e.preventDefault(); fn(form, form.dataset.id); }));
  const onClick = (host, name, fn) => host.querySelectorAll('[data-' + name + ']').forEach(b => b.addEventListener('click', () => fn(b.getAttribute('data-' + name), b)));
  // Delete buttons ask once more on the same button.
  const onDelete = (host, name, fn) => onClick(host, name, (id, b) => { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Sure?'; return; } fn(id, b); });

  async function load(wanted){
    const res = await Promise.all(wanted.map(q => safe(q)));
    const bad = res.find(r => r.error);
    return { err:bad && bad.error, data:res.map(r => r.data || []) };
  }
  const qMembers = () => db().from('members').select('user_id,name,role,company_id,active,created_at').eq('active', true).order('name');
  const by = (rows, k) => rows.reduce((m, r) => { (m[r[k]] = m[r[k]] || []).push(r); return m; }, {});
  const one = (rows, id) => rows.find(r => r.user_id === id) || {};
  const noTeam = () => empty('No team members yet. Invite them in Invite and access.');

  // ---------- 1. Org chart ----------
  async function orgTab(c){
    const { err, data:[ppl, cos] } = await load([qMembers(), db().from('companies').select('id,name').order('name')]);
    if (!c.ok()) return;
    if (err) { c.host.innerHTML = failed(err); return; }
    const person = p => '<li>' + node(p.name, p.role === 'manager' ? 'Manager' : 'Agent', '#person/' + p.user_id) + '</li>';
    const sorted = a => a.slice().sort((x, y) => (x.role === 'manager' ? 0 : 1) - (y.role === 'manager' ? 0 : 1) || String(x.name).localeCompare(String(y.name)));
    const ids = new Set(cos.map(x => x.id)), inCo = by(ppl.filter(p => ids.has(p.company_id)), 'company_id'), loose = ppl.filter(p => !ids.has(p.company_id));
    const branch = (title, sub, people) => '<li>' + node(title, sub) + (people.length ? '<ul>' + sorted(people).map(person).join('') + '</ul>' : '') + '</li>';
    const managers = loose.filter(p => p.role === 'manager'), unplaced = loose.filter(p => p.role !== 'manager');
    c.host.innerHTML = card('Org chart', '', ppl.length ? '<ul class="l3-tree"><li>' + node('Amr Abdelgawad', 'Owner') + '<ul>' +
        managers.map(person).join('') +
        cos.filter(x => inCo[x.id]).map(x => branch(x.name, 'Client', inCo[x.id])).join('') +
        (unplaced.length ? branch('Not placed with a client', '', unplaced) : '') +
      '</ul></li></ul>' : noTeam()) + '<p class="p-hint">Drawn from each person’s role and “Works for” in Invite and access. Clients with nobody placed are left out.</p>';
  }

  // ---------- 2. Skill matrix ----------
  const SKILL = [['languages', 'Languages', 10], ['niches', 'Niches', 20], ['states', 'States', 60], ['tools', 'Tools', 30], ['skills', 'Skills', 30]];
  async function skillsTab(c){
    const { err, data:[ppl, prof] } = await load([qMembers(), db().from('rep_profiles').select('user_id,skills,languages,niches,states,tools')]);
    if (!c.ok()) return;
    if (err) { c.host.innerHTML = failed(err); return; }
    const chips = a => (a || []).length ? a.map(x => '<span class="l3-chip">' + esc(x) + '</span>').join('') : '–';
    c.host.innerHTML = !ppl.length ? card('Skill matrix', '', noTeam()) :
      card('Skill matrix', '', f('Find a language, niche, state or tool', '<input type="search" id="l3Find" autocomplete="off">') +
        '<div class="l3-matrix">' + table(['Name'].concat(SKILL.map(s => s[1])), ppl.map(p => { const x = one(prof, p.user_id);
          return '<tr><th scope="row">' + esc(p.name) + '</th>' + SKILL.map(s => '<td>' + chips(x[s[0]]) + '</td>').join('') + '</tr>'; })) + '</div>') +
      card('Edit a rep', '', '<form class="px-form" data-form="skills" novalidate>' + f('Rep', '<select name="who">' + ppl.map(p => opt(p.user_id, p.name)).join('') + '</select>', 'px-wide') +
        SKILL.map(s => f(s[1], input(s[0], 'text', '', 'maxlength="1500" autocomplete="off"'), 'px-wide')).join('') + '<p class="p-hint px-wide">Separate with commas.</p>' + submit('Save') + msg + '</form>');
    if (!ppl.length) return;
    const form = c.host.querySelector('form[data-form="skills"]');
    const fill = () => { const x = one(prof, form.elements.who.value); SKILL.forEach(s => { form.elements[s[0]].value = (x[s[0]] || []).join(', '); }); };
    form.elements.who.addEventListener('change', fill); fill();
    c.host.querySelector('#l3Find').addEventListener('input', e => { const q = e.target.value.trim().toLowerCase(); c.host.querySelectorAll('.l3-matrix tbody tr').forEach(r => { r.hidden = !!q && !r.textContent.toLowerCase().includes(q); }); });
    onForm(c.host, 'skills', fm => { const row = { user_id:val(fm, 'who'), updated_at:new Date().toISOString() }; SKILL.forEach(s => { row[s[0]] = list(val(fm, s[0]), s[2]); });
      run(fm, db().from('rep_profiles').upsert(row, { onConflict:'user_id' }), c.reload); });
  }

  // ---------- 3. Certifications wall ----------
  async function certsTab(c){
    const mine = !c.admin;
    const q = t => mine ? t.eq('user_id', me()) : t;
    const { err, data:[ppl, certs, course] } = await load([c.admin ? qMembers() : Promise.resolve({ data:[] }),
      q(db().from('rep_certs').select('*')).order('expires_on', { ascending:true, nullsFirst:false }),
      q(db().from('certificates').select('user_id,name,course,issued_on,valid_until,revoked_at'))]);
    if (!c.ok()) return;
    if (err) { c.host.innerHTML = failed(err); return; }
    const line = x => '<div class="l3-item"><div class="l3-head"><span><b>' + esc(x.title) + '</b><br><small>' + parts([x.issuer, x.issued ? 'Issued ' + day(x.issued) : '', x.expires ? 'Expires ' + day(x.expires) : 'No expiry date']) + '</small></span>' +
      (x.expires ? expiry(x.expires) : '') + '</div>' + (c.admin && x.id ? '<div class="l3-actions">' + btn('Delete', 'data-del="' + x.id + '"', true) + msg + '</div>' : '') + '</div>';
    const of = id => certs.filter(x => x.user_id === id).map(x => ({ id:x.id, title:x.name, issuer:x.issuer, issued:x.issued_on, expires:x.expires_on }))
      .concat(course.filter(x => x.user_id === id && !x.revoked_at).map(x => ({ title:'Course certificate: ' + (x.course || 'acq'), issuer:'Portal', issued:x.issued_on, expires:x.valid_until })));
    if (mine) { const a = of(me()); c.host.innerHTML = card('My certifications', '', a.length ? a.map(line).join('') : empty('No certifications yet.')); return; }
    c.host.innerHTML = (ppl.length ? ppl.map(p => { const a = of(p.user_id); return card(p.name, '', a.length ? a.map(line).join('') : empty('No certifications yet.')); }).join('') : card('Certifications', '', noTeam())) +
      (ppl.length ? card('Add a certification', '', '<form class="px-form" data-form="cert" novalidate>' + f('Rep', '<select name="who">' + ppl.map(p => opt(p.user_id, p.name)).join('') + '</select>') +
        f('Certification', input('name', 'text', '', 'maxlength="120"')) + f('From (optional)', input('issuer', 'text', '', 'maxlength="120"')) +
        f('Issued', input('issued', 'date', '')) + f('Expires (optional)', input('expires', 'date', '')) + submit('Add') + msg + '</form>') : '') +
      '<p class="p-hint">Course certificates show here on their own. You and the rep get a bell 30 days and 7 days before an added one expires.</p>';
    onForm(c.host, 'cert', fm => { if (!val(fm, 'name')) { fm.querySelector('[data-msg]').textContent = 'Write the name first.'; return; }
      run(fm, db().from('rep_certs').insert({ user_id:val(fm, 'who'), name:val(fm, 'name'), issuer:val(fm, 'issuer') || null, issued_on:val(fm, 'issued') || null, expires_on:val(fm, 'expires') || null }), c.reload); });
    onDelete(c.host, 'del', (id, b) => run(b.parentNode, db().from('rep_certs').delete().eq('id', +id), c.reload));
  }

  // ---------- 4. Monthly goals ----------
  let goalMonth = null;
  async function goalsTab(c){
    const m = goalMonth || cairoToday().slice(0, 7);
    const { err, data:[ppl, goals] } = await load([c.admin ? qMembers() : Promise.resolve({ data:[] }), db().rpc('rep_goals_month', { p_month:m + '-01' })]);
    if (!c.ok()) return;
    if (err) { c.host.innerHTML = failed(err); return; }
    const goal = g => { const done = Number(g.progress) || 0, target = Number(g.target) || 1, pc = Math.min(100, Math.round(done / target * 100));
      return '<div class="l3-item"><div class="l3-head"><b>' + esc(g.title) + '</b>' + (g.agreed ? pill('Agreed', 'ok') : pill('Waiting to be agreed', 'plain')) + '</div>' +
        '<div class="l3-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pc + '" aria-label="Progress"><i data-w="' + pc + '"></i></div>' +
        '<small><b>' + esc(done) + ' / ' + esc(target) + '</b> · <span>' + esc(METRIC[g.metric] || '') + '</span></small>' +
        (c.admin ? (g.rep_note ? '<p><b>Rep:</b> ' + esc(g.rep_note) + '</p>' : '') +
            '<form class="px-form" data-form="owner" data-id="' + g.id + '" novalidate>' + f('Your note', input('note', 'text', g.owner_note, 'maxlength="500"'), 'px-wide') +
            '<div class="l3-actions px-wide">' + submit('Save') + btn(g.agreed ? 'Reopen' : 'Agree', 'data-agree="' + g.id + '"', true) + btn('Delete', 'data-del="' + g.id + '"', true) + '</div>' + msg + '</form>'
          : (g.owner_note ? '<p><b>Amr:</b> ' + esc(g.owner_note) + '</p>' : '') +
            '<form class="px-form" data-form="rep" data-id="' + g.id + '" novalidate>' + (g.metric === 'custom' ? f('Done so far', input('done', 'number', g.done, 'min="0" step="any"')) : '') +
            f('Your note', input('note', 'text', g.rep_note, 'maxlength="500"'), 'px-wide') + '<div class="l3-actions px-wide">' + submit('Save') + (g.agreed ? '' : btn('Delete', 'data-del="' + g.id + '"', true)) + '</div>' + msg + '</form>') +
      '</div>'; };
    const add = '<form class="px-form" data-form="add" novalidate>' + (c.admin ? f('Rep', '<select name="who">' + ppl.map(p => opt(p.user_id, p.name)).join('') + '</select>') : '') +
      f('Goal', input('title', 'text', '', 'maxlength="160"'), 'px-wide') + f('Counted by', '<select name="metric">' + Object.entries(METRIC).map(x => opt(x[0], x[1], x[0] === 'appointments')).join('') + '</select>') +
      f('Target', input('target', 'number', '', 'min="1" step="any"')) + submit('Add goal') + msg + '</form>';
    const groups = c.admin ? ppl.map(p => { const a = goals.filter(g => g.user_id === p.user_id); return a.length ? card(p.name, '', a.map(goal).join('')) : ''; }).join('') : (goals.length ? card('My goals', '', goals.map(goal).join('')) : '');
    c.host.innerHTML = card('Month', '', f('Month', '<input type="month" id="l3Month" value="' + esc(m) + '">')) + (groups || card('Goals', '', empty('No goals for this month yet.'))) +
      (!c.admin || ppl.length ? card('Set a goal together', '', add) : card('Set a goal together', '', noTeam())) +
      '<p class="p-hint">Dials, conversations, offers, appointments and hours are counted from saved shifts.</p>';
    fillBars(c.host);
    c.host.querySelector('#l3Month').addEventListener('change', e => { if (/^\d{4}-\d\d$/.test(e.target.value)) { goalMonth = e.target.value; c.reload(); } });
    onForm(c.host, 'add', fm => { const target = +val(fm, 'target');
      if (!val(fm, 'title') || !(target > 0)) { fm.querySelector('[data-msg]').textContent = 'Write the goal and a target.'; return; }
      const row = { month:m + '-01', title:val(fm, 'title'), metric:val(fm, 'metric'), target };
      if (c.admin) row.user_id = val(fm, 'who');
      run(fm, db().from('rep_goals').insert(row), c.reload); });
    onForm(c.host, 'owner', (fm, id) => run(fm, db().from('rep_goals').update({ owner_note:val(fm, 'note') || null }).eq('id', +id), c.reload));
    onForm(c.host, 'rep', (fm, id) => run(fm, db().rpc('rep_goal_update', { p_id:+id, p_note:val(fm, 'note'), p_done:fm.elements.done ? Number(val(fm, 'done')) || 0 : null }), c.reload));
    onClick(c.host, 'agree', (id, b) => run(b.closest('form'), db().from('rep_goals').update({ agreed:!goals.find(g => g.id === +id).agreed }).eq('id', +id), c.reload));
    onDelete(c.host, 'del', (id, b) => run(b.closest('form'), db().from('rep_goals').delete().eq('id', +id), c.reload));
  }

  // ---------- 5. Career path ----------
  async function careerTab(c){
    const { err, data:[ppl, steps, rows] } = await load([c.admin ? qMembers() : Promise.resolve({ data:[] }), db().from('career_steps').select('*').order('sort'),
      c.admin ? db().from('rep_people').select('*') : db().from('rep_people').select('*').eq('user_id', me())]);
    if (!c.ok()) return;
    if (err) { c.host.innerHTML = failed(err); return; }
    const ladder = (p, who) => steps.map((s, i) => { const now = p.step_key === s.key, ticks = p.step_ticks || [];
      const done = s.needs.filter(n => ticks.includes(s.key + ':' + n)).length;
      return '<details class="l3-item"' + (now ? ' open' : '') + '><summary><b>' + (i + 1) + '. ' + esc(s.title) + '</b> ' + (now ? pill('Now', 'ok') : '') + ' <small>' + done + ' / ' + s.needs.length + '</small></summary>' +
        s.needs.map(n => { const k = s.key + ':' + n; return '<label class="l3-check"><input type="checkbox"' + (ticks.includes(k) ? ' checked' : '') + (c.admin ? ' data-tick="' + esc(k) + '" data-who="' + who + '"' : ' disabled') + '><span>' + esc(n) + '</span></label>'; }).join('') +
        (c.admin && !now ? '<div class="l3-actions">' + btn('Set as their step now', 'data-step="' + esc(s.key) + '" data-who="' + who + '"', true) + '</div>' : '') + '</details>'; }).join('');
    if (!c.admin) { const p = one(rows, me()); c.host.innerHTML = card('My career path', '', (p.step_note ? '<p><b>Amr:</b> ' + esc(p.step_note) + '</p>' : '') + ladder(p, me()) + (p.step_key ? '' : '<p class="p-hint">Amr marks the step you are on.</p>')); return; }
    const save = (who, patch, at) => run(at, db().from('rep_people').upsert(Object.assign({ user_id:who, updated_at:new Date().toISOString() }, patch), { onConflict:'user_id' }), c.reload);
    c.host.innerHTML = (ppl.length ? card('Rep', '', f('Rep', '<select id="l3Who">' + ppl.map(p => opt(p.user_id, p.name)).join('') + '</select>')) + '<div id="l3Ladder"></div>' : card('Career path', '', noTeam())) +
      card('What each step needs', '', steps.map(s => '<form class="px-form l3-item" data-form="step" data-id="' + esc(s.key) + '" novalidate>' + f('Step', input('title', 'text', s.title, 'maxlength="80"'), 'px-wide') +
        f('Needs (one per line)', '<textarea name="needs" rows="4" maxlength="2000">' + esc(s.needs.join('\n')) + '</textarea>', 'px-wide') + submit('Save') + msg + '</form>').join(''));
    onForm(c.host, 'step', (fm, key) => run(fm, db().from('career_steps').update({ title:val(fm, 'title') || key, needs:val(fm, 'needs').split('\n').map(s => s.trim()).filter(Boolean).slice(0, 20) }).eq('key', key), c.reload));
    if (!ppl.length) return;
    const sel = c.host.querySelector('#l3Who'), box = c.host.querySelector('#l3Ladder');
    if (ppl.some(p => p.user_id === careerWho)) sel.value = careerWho;
    const draw = () => { careerWho = sel.value; const p = one(rows, sel.value), who = sel.value;
      box.innerHTML = card('Career path', '', ladder(p, who) + '<form class="px-form" data-form="note" novalidate>' + f('Note the rep sees', input('note', 'text', p.step_note, 'maxlength="1000"'), 'px-wide') + submit('Save note') + msg + '</form>');
      onClick(box, 'step', (key, b) => save(who, { step_key:key }, b.closest('.p-card').querySelector('form')));
      box.querySelectorAll('[data-tick]').forEach(i => i.addEventListener('change', () => { const t = new Set(one(rows, who).step_ticks || []); if (i.checked) t.add(i.dataset.tick); else t.delete(i.dataset.tick);
        save(who, { step_ticks:[...t] }, box.querySelector('form')); }));
      onForm(box, 'note', fm => save(who, { step_note:val(fm, 'note') || null }, fm));
    };
    sel.addEventListener('change', draw); draw();
  }
  let careerWho = '';

  // ---------- 6. Birthdays and work anniversaries ----------
  // The next time a month and day comes round (29 February falls on the 28th in short years).
  function nextOn(date){
    const d = String(date).slice(5, 10), y = +cairoToday().slice(0, 4);
    const at = yr => d === '02-29' && new Date(yr, 1, 29).getMonth() !== 1 ? yr + '-02-28' : yr + '-' + d;
    return daysTo(at(y)) >= 0 ? at(y) : at(y + 1);
  }
  async function datesTab(c){
    const { err, data:[ppl, rows] } = await load([qMembers(), db().from('rep_people').select('user_id,birthday,started_on')]);
    if (!c.ok()) return;
    if (err) { c.host.innerHTML = failed(err); return; }
    const soon = [];
    ppl.forEach(p => { const x = one(rows, p.user_id), start = String(x.started_on || p.created_at).slice(0, 10);
      if (x.birthday) soon.push({ name:p.name, what:'Birthday', on:nextOn(x.birthday) });
      const on = nextOn(start), years = +on.slice(0, 4) - +start.slice(0, 4);
      if (years >= 1) soon.push({ name:p.name, what:'Work anniversary', on, years }); });
    soon.sort((a, b) => a.on.localeCompare(b.on));
    const near = soon.filter(x => daysTo(x.on) <= 60);
    c.host.innerHTML = card('Next 60 days', '', near.length ? near.map(x => '<div class="l3-item l3-head"><span><b>' + esc(x.name) + '</b><br><small>' + esc(x.what) + (x.years ? ' · <span>Years:</span> ' + x.years : '') + '</small></span><span>' + (daysTo(x.on) === 0 ? pill('Today', 'ok') : esc(day(x.on))) + '</span></div>').join('') : empty('Nothing in the next 60 days.')) +
      card('Dates', '', ppl.length ? ppl.map(p => { const x = one(rows, p.user_id); return '<form class="px-form l3-item" data-form="dates" data-id="' + p.user_id + '" novalidate><b class="px-wide">' + esc(p.name) + '</b>' + f('Birthday', input('birthday', 'date', x.birthday)) +
        f('Started working', input('started', 'date', String(x.started_on || p.created_at).slice(0, 10))) + submit('Save') + msg + '</form>'; }).join('') : noTeam()) +
      '<p class="p-hint">You get a bell 3 days before a birthday, on the day, and on each work anniversary.</p>';
    onForm(c.host, 'dates', (fm, id) => run(fm, db().from('rep_people').upsert({ user_id:id, birthday:val(fm, 'birthday') || null, started_on:val(fm, 'started') || null, updated_at:new Date().toISOString() }, { onConflict:'user_id' }), c.reload));
  }

  // ---------- 7. Weekly check-in ----------
  async function checkinTab(c){
    const wk = mondayOf(cairoToday());
    const q = db().from('rep_wellbeing').select('*').order('week', { ascending:false }).limit(c.admin ? 200 : 12);
    const { err, data:[ppl, rows] } = await load([c.admin ? qMembers() : Promise.resolve({ data:[] }), c.admin ? q : q.eq('user_id', me())]);
    if (!c.ok()) return;
    if (err) { c.host.innerHTML = failed(err); return; }
    const line = x => '<div class="l3-item"><small>' + esc('Week of ' + day(x.week)) + '</small><br><span>Mood</span>: <b>' + esc(MOOD[x.mood]) + '</b> · <span>Workload</span>: <b>' + esc(LOAD[x.workload]) + '</b>' + (x.note ? '<p class="px-pre">' + esc(x.note) + '</p>' : '') + '</div>';
    if (c.admin) {
      const got = new Set(rows.filter(x => x.week === wk).map(x => x.user_id));
      const low = x => x && (x.mood <= 2 || x.workload >= 5);
      c.host.innerHTML = ppl.length ? card('This week', '', '<p>' + (ppl.filter(p => !got.has(p.user_id)).map(p => '<span class="l3-chip">' + esc(p.name) + '</span>').join('') || esc('Everyone has checked in.')) + '</p>' + (got.size < ppl.length ? '<p class="p-hint">These people have not checked in this week.</p>' : '')) +
        ppl.map(p => { const a = rows.filter(x => x.user_id === p.user_id).slice(0, 6); return card(p.name, low(a[0]) ? pill('Check on them', 'no') : '', a.length ? a.map(line).join('') : empty('No check-ins yet.')); }).join('') +
        '<p class="p-hint">Only you and the person who wrote a check-in can read it.</p>' : card('Check-ins', '', noTeam());
      return;
    }
    const cur = rows.find(x => x.week === wk) || {};
    const scale = (name, words, v) => '<select name="' + name + '">' + [1, 2, 3, 4, 5].map(i => opt(i, words[i], i === (v || 3))).join('') + '</select>';
    c.host.innerHTML = card('How was your week?', '', '<form class="px-form" data-form="check" novalidate>' + f('Mood', scale('mood', MOOD, cur.mood)) + f('Workload', scale('load', LOAD, cur.workload)) +
      f('Anything Amr should know (optional)', '<textarea name="note" rows="4" maxlength="1000">' + esc(cur.note || '') + '</textarea>', 'px-wide') + submit('Save check-in') + msg + '</form><p class="p-hint">Private: only you and Amr can read this.</p>') +
      card('Earlier weeks', '', rows.length ? rows.map(line).join('') : empty('No check-ins yet.'));
    onForm(c.host, 'check', fm => run(fm, db().from('rep_wellbeing').upsert({ user_id:me(), week:wk, mood:+val(fm, 'mood'), workload:+val(fm, 'load'), note:val(fm, 'note') || null }, { onConflict:'user_id,week' }), c.reload));
  }

  // ---------- 8. Time zones and shift fit ----------
  async function zonesTab(c){
    const now = Date.now();
    const { err, data:[ppl, rows, shifts, avail] } = await load([qMembers(), db().from('rep_people').select('user_id,time_zone'),
      db().from('schedule_shifts').select('user_id,starts_at,ends_at').gte('starts_at', new Date(now).toISOString()).lt('starts_at', new Date(now + 7 * 864e5).toISOString()).order('starts_at'),
      db().from('shift_availability').select('user_id,weekday,from_time,to_time')]);
    if (!c.ok()) return;
    if (err) { c.host.innerHTML = failed(err); return; }
    const sh = by(shifts, 'user_id'), av = by(avail, 'user_id');
    const mins = t => +String(t).slice(0, 2) * 60 + +String(t).slice(3, 5);
    // availability is stored by weekday (Monday first) in Cairo time
    const outside = (s, a) => { if (!a.length) return false; const wd = DAYS.indexOf(new Intl.DateTimeFormat('en-US', { timeZone:'Africa/Cairo', weekday:'long' }).format(new Date(s.starts_at)));
      const from = Math.round(hourIn(s.starts_at, 'Africa/Cairo') * 60), to = from + Math.round((new Date(s.ends_at) - new Date(s.starts_at)) / 6e4);
      return !a.some(x => x.weekday === wd && mins(x.from_time) <= from && (mins(x.to_time) <= mins(x.from_time) ? mins(x.to_time) + 1440 : mins(x.to_time)) >= to); };
    const late = (s, tz) => { const a = hourIn(s.starts_at, tz), b = a + (new Date(s.ends_at) - new Date(s.starts_at)) / 36e5; return a < 7 || b > 23; };
    c.host.innerHTML = card('Time zones and shift fit', 'Next 7 days', ppl.length ? ppl.map(p => { const tz = one(rows, p.user_id).time_zone, a = sh[p.user_id] || [];
      return '<div class="l3-item"><div class="l3-head"><b>' + esc(p.name) + '</b>' + (tz ? '<span><span>Local time now:</span> <b>' + esc(clock(now, tz)) + '</b></span>' : pill('Time zone not set', 'plain')) + '</div>' +
        (a.length ? a.map(s => '<div class="p-row"><span>' + esc(wdTime(s.starts_at, tz || 'Africa/Cairo') + ' - ' + clock(s.ends_at, tz || 'Africa/Cairo')) + '<br><small>' + (tz ? 'Their time' : 'Cairo time') + '</small></span><span>' +
          (tz && late(s, tz) ? pill('Hard hours for them', 'no') : '') + (outside(s, av[p.user_id] || []) ? pill('Outside their availability', 'no') : '') + '</span></div>').join('') : empty('No shifts planned in the next 7 days.')) +
        '<form class="px-form" data-form="tz" data-id="' + p.user_id + '" novalidate>' + f('Time zone', zoneSelect('tz', tz)) + submit('Save') + msg + '</form></div>'; }).join('') : noTeam()) +
      '<p class="p-hint">Hard hours means the shift starts before 7:00 AM or ends after 11:00 PM where they are.</p>';
    onForm(c.host, 'tz', (fm, id) => run(fm, db().from('rep_people').upsert({ user_id:id, time_zone:val(fm, 'tz') || null, updated_at:new Date().toISOString() }, { onConflict:'user_id' }), c.reload));
  }

  // ---------- 9. Equipment and issues ----------
  async function equipTab(c){
    const q = t => c.admin ? t : t.eq('user_id', me());
    const { err, data:[ppl, items, issues] } = await load([c.admin ? qMembers() : Promise.resolve({ data:[] }),
      q(db().from('rep_equipment').select('*')).order('id', { ascending:false }), q(db().from('rep_equipment_issues').select('*')).order('id', { ascending:false }).limit(200)]);
    if (!c.ok()) return;
    if (err) { c.host.innerHTML = failed(err); return; }
    const issue = x => '<div class="p-row"><span>' + esc(x.note) + '<br><small>' + esc(day(x.created_at)) + (x.resolution ? ' · ' + esc(x.resolution) : '') + '</small></span>' + (x.resolved_at ? pill('Fixed', 'ok') : pill('Open', 'no')) + '</div>' +
      (c.admin && !x.resolved_at ? '<form class="px-form" data-form="fix" data-id="' + x.id + '" novalidate>' + f('What was done (optional)', input('how', 'text', '', 'maxlength="500"'), 'px-wide') + submit('Mark fixed') + msg + '</form>' : '');
    const item = e => '<div class="l3-item"><div class="l3-head"><span><b>' + esc(e.item) + '</b><br><small>' + parts([EQUIP[e.kind], e.serial, e.given_on ? 'Given ' + day(e.given_on) : '']) + '</small></span>' + (e.returned_on ? pill('Returned', 'plain') : pill('In use', 'ok')) + '</div>' +
      issues.filter(x => x.equipment_id === e.id).map(issue).join('') +
      (c.admin ? '<div class="l3-actions">' + (e.returned_on ? '' : btn('Mark returned', 'data-back="' + e.id + '"', true)) + btn('Delete', 'data-del="' + e.id + '"', true) + msg + '</div>'
        : e.returned_on ? '' : '<form class="px-form" data-form="issue" data-id="' + e.id + '" novalidate>' + f('Report a problem', input('note', 'text', '', 'maxlength="500"'), 'px-wide') + submit('Send') + msg + '</form>') + '</div>';
    if (!c.admin) { c.host.innerHTML = card('My equipment', '', items.length ? items.map(item).join('') : empty('No equipment is listed under your name.')); }
    else {
      const open = issues.filter(x => !x.resolved_at).length;
      c.host.innerHTML = (ppl.length ? card('Open problems', String(open), open ? '' : empty('No open problems.')) + ppl.map(p => { const a = items.filter(e => e.user_id === p.user_id); return a.length ? card(p.name, '', a.map(item).join('')) : ''; }).join('') +
        card('Add equipment', '', '<form class="px-form" data-form="equip" novalidate>' + f('Rep', '<select name="who">' + ppl.map(p => opt(p.user_id, p.name)).join('') + '</select>') + f('Kind', '<select name="kind">' + Object.entries(EQUIP).map(x => opt(x[0], x[1])).join('') + '</select>') +
          f('Item', input('item', 'text', '', 'maxlength="120"')) + f('Serial number (optional)', input('serial', 'text', '', 'maxlength="80"')) + f('Given on', input('given', 'date', cairoToday())) + submit('Add') + msg + '</form>') : card('Equipment', '', noTeam()));
    }
    onForm(c.host, 'equip', fm => { if (!val(fm, 'item')) { fm.querySelector('[data-msg]').textContent = 'Write the name first.'; return; }
      run(fm, db().from('rep_equipment').insert({ user_id:val(fm, 'who'), kind:val(fm, 'kind'), item:val(fm, 'item'), serial:val(fm, 'serial') || null, given_on:val(fm, 'given') || null }), c.reload); });
    onForm(c.host, 'issue', (fm, id) => { if (val(fm, 'note').length < 3) { fm.querySelector('[data-msg]').textContent = 'Say what is wrong.'; return; }
      run(fm, db().from('rep_equipment_issues').insert({ equipment_id:+id, user_id:me(), note:val(fm, 'note') }), c.reload); });
    onForm(c.host, 'fix', (fm, id) => run(fm, db().from('rep_equipment_issues').update({ resolved_at:new Date().toISOString(), resolution:val(fm, 'how') || null }).eq('id', +id), c.reload));
    onClick(c.host, 'back', (id, b) => run(b.parentNode, db().from('rep_equipment').update({ returned_on:cairoToday() }).eq('id', +id), c.reload));
    onDelete(c.host, 'del', (id, b) => run(b.parentNode, db().from('rep_equipment').delete().eq('id', +id), c.reload));
  }

  // ---------- 10. Document expiry ----------
  async function docsTab(c){
    const { err, data:[ppl, docs] } = await load([qMembers(), db().from('person_docs').select('id,user_id,kind,title,expires_on')]);
    if (!c.ok()) return;
    if (err) { c.host.innerHTML = failed(err); return; }
    const name = {}; ppl.forEach(p => { name[p.user_id] = p.name; });
    const mine = docs.filter(d => name[d.user_id]).sort((a, b) => String(a.expires_on || '9999').localeCompare(String(b.expires_on || '9999')));
    c.host.innerHTML = card('Document expiry', '', mine.length ? mine.map(d => '<form class="px-form l3-item" data-form="doc" data-id="' + d.id + '" novalidate><span class="px-wide l3-head"><span><b>' + esc(d.title) + '</b><br><small>' + esc(name[d.user_id]) + '</small></span>' + expiry(d.expires_on) + '</span>' +
      f('Expires on', input('on', 'date', d.expires_on)) + submit('Save') + msg + '</form>').join('') : empty('No documents yet. Upload them in Person files.')) +
      '<p class="p-hint">You get a bell 30 days and 7 days before a document expires, and on the day.</p>';
    onForm(c.host, 'doc', (fm, id) => run(fm, db().from('person_docs').update({ expires_on:val(fm, 'on') || null }).eq('id', +id), c.reload));
  }

  // ---------- team member: own details ----------
  async function detailsTab(c){
    const { err, data:[rows] } = await load([db().from('rep_people').select('birthday,time_zone').eq('user_id', me())]);
    if (!c.ok()) return;
    if (err) { c.host.innerHTML = failed(err); return; }
    const x = rows[0] || {};
    let guess = ''; try { guess = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch(e) {}
    c.host.innerHTML = card('My details', '', '<form class="px-form" data-form="me" novalidate>' + f('Birthday', input('birthday', 'date', x.birthday)) + f('Time zone', zoneSelect('tz', x.time_zone || guess)) + submit('Save') + msg + '</form><p class="p-hint">Amr sees these so shifts fit your hours.</p>');
    onForm(c.host, 'me', fm => run(fm, db().rpc('rep_self_details', { p_birthday:val(fm, 'birthday') || null, p_time_zone:val(fm, 'tz') || null })));
  }

  const OWNER = [['org', 'Org chart', orgTab], ['skills', 'Skills', skillsTab], ['certs', 'Certifications', certsTab], ['goals', 'Goals', goalsTab], ['career', 'Career path', careerTab],
    ['dates', 'Birthdays', datesTab], ['checkins', 'Check-ins', checkinTab], ['zones', 'Time zones', zonesTab], ['equipment', 'Equipment', equipTab], ['documents', 'Documents', docsTab]];
  const MINE = [['goals', 'Goals', goalsTab], ['career', 'Career path', careerTab], ['checkin', 'Check-in', checkinTab], ['certs', 'Certifications', certsTab], ['equipment', 'Equipment', equipTab], ['details', 'My details', detailsTab]];
  const view = (base, tabs, admin, kick, title, sub) => async function(el, ok){
    const s = shell(el, ok, base, tabs, kick, title, sub);
    await tabs.find(t => t[0] === s.tab)[2]({ host:s.host, reload:s.reload, ok, admin });
  };
  V.teampeople = { title:'Team records', sec:'owner', open:view('teampeople', OWNER, true, 'Team', 'Team records', 'Who does what, what they are working towards, and what needs your attention.') };
  V.mygrowth = { title:'My growth', sec:'member', open:view('mygrowth', MINE, false, 'You', 'My growth', 'Your goals, career path, weekly check-in, certifications and equipment.') };
})();
