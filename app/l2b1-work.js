// Lane 2 batch 1: extras for Tasks (email digest, escalation, do not disturb), Messages (send later, do not disturb badges),
// Daily huddle (agenda, attendance, action items into tasks) and the Kudos wall (categories, monthly leaderboard).
// w1-team.js calls L2Huddle.after and r69-kudos.js calls L2Kudos; Tasks and Messages are picked up as they appear.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, $, esc, safe, isOwner, isoDay, fmtDay, fmtTime, plural, card, empty, pill, f, opt, errText } = PX;
  const db = () => T().db;
  const uid = () => (T().user || {}).id;
  const toast = t => { if (T().toast) T().toast(t); };
  const oops = () => toast('Couldn’t save that. Try again.');
  const cairoToday = () => new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo' }).format(new Date());
  const when = at => fmtDay(at, { month:'short', day:'numeric' }) + ', ' + fmtTime(at);
  const hourName = h => (h % 12 || 12) + ':00 ' + (h < 12 ? 'AM' : 'PM');

  // ---- preferences (one row per person) ----
  const DEF = { task_digest:false, digest_hour:8, escalate_hours:null, dnd_shift:false, huddle_time:null };
  async function prefs(){
    const r = await safe(db().from('portal_work_prefs').select('*').eq('user_id', uid()).maybeSingle());
    return r.error ? null : Object.assign({}, DEF, r.data || {});
  }
  const savePrefs = patch => safe(db().from('portal_work_prefs').upsert(Object.assign({ user_id:uid() }, patch), { onConflict:'user_id' }));

  // ---- Tasks page: reminders and do not disturb ----
  async function taskCard(host){
    const box = document.createElement('div'); box.className = 'l2-prefs'; host.appendChild(box);
    const p = await prefs(); if (!p || !box.isConnected) return;
    const hours = Array.from({ length:24 }, (_, h) => opt(h, hourName(h), h === p.digest_hour)).join('');
    const esc_ = [['', 'Never'], [1, '1 hour late'], [4, '4 hours late'], [24, '1 day late'], [48, '2 days late'], [72, '3 days late']].map(x => opt(x[0], x[1], String(x[0]) === String(p.escalate_hours || ''))).join('');
    box.innerHTML = card('Reminders and quiet time', '', '<div class="l2-grid">' +
      '<label class="px-check"><input type="checkbox" data-l2p="task_digest"' + (p.task_digest ? ' checked' : '') + '> Email me my tasks each day</label>' +
      f('At (Cairo time)', '<select data-l2p="digest_hour">' + hours + '</select>') +
      (isOwner() ? f('Tell me when someone’s task is', '<select data-l2p="escalate_hours">' + esc_ + '</select>') : '') +
      '<label class="px-check"><input type="checkbox" data-l2p="dnd_shift"' + (p.dnd_shift ? ' checked' : '') + '> Do not disturb outside my shift hours</label></div>' +
      '<p class="p-hint">The email lists tasks due today and late ones. It only goes out on days that have some. Do not disturb holds phone alerts while you are off shift.</p>');
    box.addEventListener('change', async e => {
      const el = e.target.closest('[data-l2p]'); if (!el) return;
      const k = el.dataset.l2p;
      const v = el.type === 'checkbox' ? el.checked : el.value === '' ? null : +el.value;
      const x = await savePrefs({ [k]:v });
      if (x.error) { oops(); return; }
      toast('Saved.');
    });
  }

  // ---- Messages: send later and do not disturb badges ----
  let dnd = new Set(), dndAt = 0;
  async function loadDnd(){
    if (Date.now() - dndAt < 60000) return;
    dndAt = Date.now();
    const r = await safe(db().rpc('portal_dnd_now'));
    dnd = new Set(((r && r.data) || []).map(x => x.user_id));
    badges();
  }
  function badges(){
    const owner = isOwner();
    document.querySelectorAll('#msThreads .wk-thread[data-th]').forEach(b => {
      const k = b.dataset.th;
      // a member's own id is their conversation with Amr, so it does not carry their own status
      const on = owner && dnd.has(k);
      const has = b.querySelector('.l2-dnd');
      if (on && !has) { const s = document.createElement('span'); s.className = 'l2-dnd'; s.textContent = 'Do not disturb'; b.querySelector('.wk-th-txt').appendChild(s); }
      else if (!on && has) has.remove();
    });
  }
  const curKey = () => { const b = document.querySelector('#msThreads .wk-thread.on'); return b ? b.dataset.th : null; };
  const target = k => k === 'team' ? { thread:null, channel_id:null } : /^c\d+$/.test(k) ? { thread:null, channel_id:+k.slice(1) } : { thread:k, channel_id:null };
  const nameFor = k => { const b = document.querySelector('#msThreads .wk-thread[data-th="' + CSS.escape(k) + '"] b'); return b ? b.textContent : ''; };
  const localInput = d => { const p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()); };
  function sendLater(form){
    const wrap = document.createElement('div'); wrap.className = 'l2-later';
    wrap.innerHTML = '<button type="button" class="mp-mini" data-l2later aria-expanded="false">Send later</button><div data-l2box hidden></div>';
    form.after(wrap);
    const box = wrap.querySelector('[data-l2box]'), btn = wrap.querySelector('[data-l2later]');
    async function draw(){
      const r = await safe(db().from('portal_scheduled_messages').select('*').is('sent_at', null).order('send_at').limit(50));
      const list = r.data || [];
      box.innerHTML = '<div class="l2-row">' + f('Send at', '<input type="datetime-local" data-l2at value="' + localInput(new Date(Date.now() + 36e5)) + '" min="' + localInput(new Date()) + '">') +
        '<button type="button" class="p-btn" data-l2sched>Schedule message</button></div><p class="p-hint">Write the message in the box above, then pick the time. It goes to the open conversation within 5 minutes of that time.</p>' +
        (list.length ? '<ul class="l2-list">' + list.map(m => '<li><div><small>' + esc(nameFor(m.channel_id ? 'c' + m.channel_id : m.thread || 'team')) + ' · ' + esc(when(m.send_at)) + '</small><span>' + esc(m.body.slice(0, 160)) + '</span>' +
          (m.error ? pill('Not sent', 'no') : '') + '</div><button type="button" class="mp-mini" data-l2cancel="' + m.id + '">' + (m.error ? 'Remove' : 'Cancel') + '</button></li>').join('') + '</ul>' : '');
    }
    wrap.addEventListener('click', async e => {
      if (e.target.closest('[data-l2later]')) { box.hidden = !box.hidden; btn.setAttribute('aria-expanded', String(!box.hidden)); if (!box.hidden) await draw(); return; }
      if (e.target.closest('[data-l2sched]')) {
        const ta = $('msBody'), body = ta.value.trim(), at = new Date(box.querySelector('[data-l2at]').value), k = curKey();
        if (!body) return toast('Write the message first.');
        if (!(at > new Date())) return toast('Pick a time in the future.');
        if (!k) return;
        const b = e.target.closest('[data-l2sched]'); b.disabled = true;
        const x = await safe(db().from('portal_scheduled_messages').insert(Object.assign({ body, send_at:at.toISOString() }, target(k))));
        b.disabled = false;
        if (x.error) return oops();
        ta.value = ''; toast('Message scheduled.'); await draw(); return;
      }
      const c = e.target.closest('[data-l2cancel]');
      if (c) { const x = await safe(db().from('portal_scheduled_messages').delete().eq('id', +c.dataset.l2cancel)); if (x.error) return oops(); await draw(); }
    });
  }

  // Tasks and Messages draw their own cards; add ours when they show up.
  let queued = false;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    setTimeout(() => {
      queued = false;
      if (!uid()) return;
      const tools = document.querySelector('.r22-ttools');
      if (tools) { const host = tools.closest('.px-body'); if (host && !host.parentNode.querySelector(':scope > .l2-prefs')) taskCard(host.parentNode); }
      const form = $('msForm');
      if (form && !form.dataset.l2) { form.dataset.l2 = '1'; sendLater(form); dndAt = 0; }
      if ($('msThreads')) { loadDnd(); badges(); }
    }, 150);
  }).observe(document.body, { childList:true, subtree:true });

  // ---- Daily huddle: agenda, attendance, action items into tasks ----
  let huddleRun = 0;
  window.L2Huddle = { async after(body, ctx){
    const run = ++huddleRun, { S, lead, me } = ctx, day = cairoToday();
    const top = document.createElement('div'), low = document.createElement('div');
    body.prepend(top); body.appendChild(low);
    async function paint(){
      const since = isoDay(new Date(Date.now() - 30 * 864e5));
      const [a, t, p] = await Promise.all([
        safe(db().from('portal_huddle_agenda').select('*').gte('day', day).order('day').order('id')),
        safe(db().from('portal_huddle_attendance').select('*').gte('day', since).order('day', { ascending:false })),
        prefs()]);
      if (run !== huddleRun || !body.isConnected) return;
      const agenda = a.data || [], att = t.data || [], today = att.filter(x => x.day === day);
      const nameOf = id => (S.people.find(x => x.id === id) || {}).name || (id === me ? 'You' : 'Team member');
      // open items from earlier huddles are worth raising again
      const open = [];
      S.rows.forEach(h => (h.items || []).forEach(it => { if (!it.done && h.day < day && open.length < 8) open.push(it); }));
      let out = card('Next huddle agenda', agenda.length ? plural(agenda.length, 'topic') : '',
        (agenda.length ? '<ul class="l2-list">' + agenda.map(x => '<li><label><input type="checkbox" data-l2ag="' + x.id + '"' + (x.done ? ' checked' : '') + ((lead || x.added_by === me) ? '' : ' disabled') + '> <span class="' + (x.done ? 'l2-done' : '') + '">' + esc(x.body) + '</span></label>' +
          (x.day !== day ? '<small>' + esc(fmtDay(x.day)) + '</small>' : '') + ((lead || x.added_by === me) ? '<button type="button" class="mp-mini" data-l2agx="' + x.id + '">Remove</button>' : '') + '</li>').join('') + '</ul>' : empty('No topics yet. Add what you want to talk about.')) +
        '<div class="l2-row">' + f('Topic', '<input type="text" data-l2agt maxlength="300">', 'l2-grow') + f('For', '<input type="date" data-l2agd value="' + day + '" min="' + day + '">') + '<button type="button" class="p-btn is-ghost" data-l2agadd>Add topic</button></div>' +
        (lead && open.length ? '<p class="p-hint">Still open from earlier huddles:</p><ul class="l2-list">' + open.map((it, i) => '<li><span>' + esc(it.text) + '</span><button type="button" class="mp-mini" data-l2agold="' + i + '">Add to agenda</button></li>').join('') + '</ul>' : '') +
        (lead && agenda.length ? '<button type="button" class="p-btn is-ghost" data-l2agcopy>Copy topics into today’s notes</button>' : ''));
      const stat = x => pill(x === 'present' ? 'On time' : x === 'late' ? 'Late' : 'Absent', x === 'present' ? 'ok' : x === 'late' ? '' : 'no');
      const mine = today.find(x => x.user_id === me);
      let att1 = '';
      if (lead) {
        att1 = '<div class="l2-row">' + (isOwner() && p ? f('Huddle starts (Cairo time)', '<input type="time" data-l2time value="' + esc((p.huddle_time || '').slice(0, 5)) + '">') : '') + '</div>' +
          (S.people.length ? '<ul class="l2-list">' + S.people.map(m => { const x = today.find(y => y.user_id === m.id);
            return '<li><span>' + esc(m.name) + (x && x.joined_at ? ' <small>joined ' + esc(fmtTime(x.joined_at)) + '</small>' : '') + '</span><select data-l2att="' + esc(m.id) + '" aria-label="' + esc(m.name) + '">' + [['', 'Not marked'], ['present', 'On time'], ['late', 'Late'], ['absent', 'Absent']].map(o => opt(o[0], o[1], (x ? x.status : '') === o[0])).join('') + '</select></li>'; }).join('') + '</ul>' : empty('No active team members yet.'));
        const tally = S.people.map(m => { const r = att.filter(y => y.user_id === m.id); return { name:m.name, n:r.length, late:r.filter(y => y.status === 'late').length, gone:r.filter(y => y.status === 'absent').length }; }).filter(x => x.n);
        if (tally.length) att1 += '<p class="p-hint">Last 30 days:</p><ul class="l2-list">' + tally.map(x => '<li><span>' + esc(x.name) + '</span><small>' + plural(x.n - x.gone, 'huddle') + ' joined · ' + x.late + ' late · ' + x.gone + ' absent</small></li>').join('') + '</ul>';
      } else {
        att1 = (mine ? '<p>' + stat(mine.status) + (mine.joined_at ? ' ' + esc(fmtTime(mine.joined_at)) : '') + '</p>' : '<button type="button" class="p-btn" data-l2in>I’m in the huddle</button>') +
          (att.length ? '<p class="p-hint">Last 30 days:</p><ul class="l2-list">' + att.map(x => '<li><span>' + esc(fmtDay(x.day)) + '</span>' + stat(x.status) + '</li>').join('') + '</ul>' : '');
      }
      out += card('Attendance', 'Today', att1);
      top.innerHTML = out;
      top.dataset.open = JSON.stringify(open.map(x => x.text));
      // action items into tasks: only Amr can give tasks to other people
      if (isOwner()) {
        const items = [];
        S.rows.slice(0, 10).forEach(h => (h.items || []).forEach((it, i) => { if (!it.done && !it.task_id) items.push({ h, it, i }); }));
        low.innerHTML = items.length ? card('Turn action items into tasks', plural(items.length, 'item'), '<ul class="l2-list">' + items.map(x => '<li><span>' + esc(x.it.text) + '<small>' + esc((x.it.name || 'You') + ' · ' + fmtDay(x.h.day)) + '</small></span>' +
          '<span class="l2-row"><input type="date" data-l2due value="' + day + '" aria-label="Due date"><button type="button" class="p-btn is-ghost" data-l2task="' + x.h.id + ':' + x.i + '">Make task</button></span></li>').join('') + '</ul>') : '';
      } else low.innerHTML = '';
    }
    const addTopic = async (text, d) => { const x = await safe(db().from('portal_huddle_agenda').insert({ body:text, day:d })); if (x.error) return oops(); await paint(); };
    top.addEventListener('click', async e => {
      if (e.target.closest('[data-l2agadd]')) { const t = top.querySelector('[data-l2agt]').value.trim(); if (!t) return toast('Write the topic first.'); return addTopic(t, top.querySelector('[data-l2agd]').value || day); }
      const old = e.target.closest('[data-l2agold]'); if (old) { old.disabled = true; return addTopic(JSON.parse(top.dataset.open)[+old.dataset.l2agold].slice(0, 300), day); }
      const rm = e.target.closest('[data-l2agx]'); if (rm) { const x = await safe(db().from('portal_huddle_agenda').delete().eq('id', +rm.dataset.l2agx)); if (x.error) return oops(); return paint(); }
      if (e.target.closest('[data-l2agcopy]')) { const n = $('w1hN'); if (!n) return;
        const lines = [...top.querySelectorAll('[data-l2ag]')].map(c => '- ' + c.parentNode.querySelector('span').textContent);
        n.value = (n.value ? n.value + '\n' : '') + lines.join('\n'); n.focus(); n.scrollIntoView({ block:'center' }); return; }
      if (e.target.closest('[data-l2in]')) { const x = await safe(db().rpc('portal_huddle_checkin')); if (x.error) return oops(); return paint(); }
    });
    top.addEventListener('change', async e => {
      const ag = e.target.closest('[data-l2ag]');
      if (ag) { const x = await safe(db().from('portal_huddle_agenda').update({ done:ag.checked }).eq('id', +ag.dataset.l2ag)); if (x.error) oops(); return paint(); }
      const at = e.target.closest('[data-l2att]');
      if (at) { const q = db().from('portal_huddle_attendance');
        const x = await safe(at.value ? q.upsert({ day, user_id:at.dataset.l2att, status:at.value }, { onConflict:'day,user_id' }) : q.delete().eq('day', day).eq('user_id', at.dataset.l2att));
        if (x.error) oops(); return paint(); }
      const tm = e.target.closest('[data-l2time]');
      if (tm) { const x = await savePrefs({ huddle_time:tm.value || null }); if (x.error) return oops(); toast('Saved.'); }
    });
    low.addEventListener('click', async e => {
      const b = e.target.closest('[data-l2task]'); if (!b) return;
      const [hid, i] = b.dataset.l2task.split(':').map(Number);
      const h = S.rows.find(x => x.id === hid); if (!h || !h.items[i]) return;
      b.disabled = true;
      const it = h.items[i], due = b.parentNode.querySelector('[data-l2due]').value || null;
      const r = await safe(db().from('portal_tasks').insert({ title:it.text.slice(0, 300), assigned_to:it.who && it.who !== uid() ? it.who : null, created_by:uid(), due_on:due, status:'todo', link:'#huddles' }).select('id').single());
      if (r.error) { b.disabled = false; return toast(errText(r, 'Couldn’t make the task.')); }
      const items = h.items.map((x, n) => n === i ? Object.assign({}, x, { task_id:r.data.id, due }) : x);
      const u = await safe(db().from('w1_huddles').update({ items }).eq('id', hid));
      if (!u.error) h.items = items;
      toast('Task added.'); await paint();
    });
    paint();
  } };

  // ---- Kudos wall: categories and the monthly leaderboard ----
  const CATS = { followup:'Fast follow-up', call:'Great call', helped:'Helped a teammate', teamwork:'Teamwork', extra:'Went the extra mile' };
  let month = null;
  window.L2Kudos = {
    give(to, msg){
      const sel = $('l2Cat'), cat = sel ? sel.value : '';
      return cat ? db().rpc('kudos_give_cat', { p_to:to, p_msg:msg, p_category:cat }) : db().rpc('kudos_give', { p_to:to, p_msg:msg });
    },
    async after(body, list){
      const msg = $('r69kMsg');
      if (msg) msg.parentNode.insertAdjacentHTML('beforebegin', f('Kind (optional)', '<select id="l2Cat">' + opt('', 'No category') + Object.entries(CATS).map(([k, l]) => opt(k, l)).join('') + '</select>'));
      const col = body.querySelector('.wk-two > div:last-child'); if (!col) return;
      const box = document.createElement('div'); col.appendChild(box);
      const old = col.querySelectorAll(':scope > .p-card')[1];
      const r = await safe(db().from('portal_kudos').select('id,to_name,category,created_at').order('created_at', { ascending:false }).limit(2000));
      if (r.error || !box.isConnected) return;
      if (old) old.remove();   // the board below replaces the short "most thanked" list
      const rows = r.data || [];
      const posts = body.querySelectorAll('.r69k-post');
      list.forEach((k, i) => { const m = rows.find(x => x.id === k.id); if (m && CATS[m.category] && posts[i]) posts[i].querySelector('p').insertAdjacentHTML('beforeend', ' ' + pill(CATS[m.category], 'plain')); });
      const key = at => { const d = new Date(at); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
      const months = [...new Set([key(new Date())].concat(rows.map(x => key(x.created_at))))];
      if (!months.includes(month)) month = months[0];
      const draw = () => {
        const by = new Map();
        rows.filter(x => key(x.created_at) === month).forEach(x => { const e = by.get(x.to_name) || { n:0, cats:{} }; e.n++; if (CATS[x.category]) e.cats[x.category] = (e.cats[x.category] || 0) + 1; by.set(x.to_name, e); });
        const top = [...by.entries()].sort((a, b) => b[1].n - a[1].n);
        box.innerHTML = card('Monthly leaderboard', '', f('Month', '<select data-l2month>' + months.map(m => opt(m, fmtDay(m + '-15', { month:'long', year:'numeric' }), m === month)).join('') + '</select>') +
          (top.length ? '<ol class="l2-board">' + top.map(([n, e]) => '<li><div><b>' + esc(n) + '</b><small>' + Object.entries(e.cats).map(([k, c]) => '<span>' + esc(CATS[k]) + ' ' + c + '</span>').join('') + '</small></div><span class="p-pill">' + e.n + '</span></li>').join('') + '</ol>' : empty('Nobody yet this month.')));
      };
      box.addEventListener('change', e => { const s = e.target.closest('[data-l2month]'); if (s) { month = s.value; draw(); } });
      draw();
    }
  };
})();
