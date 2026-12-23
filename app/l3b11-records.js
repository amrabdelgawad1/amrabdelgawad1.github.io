// Lane 3 batch 11: pay plan documents, training hours, referral bonuses.
//   #payplandocs  (Amr) write a new version per rep, see who has read it; add referral bonuses to the pay run
//   #mypayplan    (team) my pay plan, every version, mark as read
//   #traininghours (team) log training time, monthly total with roleplay practice; Amr sees everyone
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, card, empty, failed, pill, f, opt, errText, usd, table, isOwner } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const me = () => (T().user || {}).id;
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo' }).format(new Date());
  const day = d => new Intl.DateTimeFormat('en-US', { timeZone:'UTC', month:'short', day:'numeric', year:'numeric' }).format(new Date(String(d).slice(0, 10) + 'T12:00:00Z'));
  const hm = m => Math.floor(m / 60) + ' h ' + Math.round(m % 60) + ' min';
  const item = html => '<div class="l3m-item">' + html + '</div>';
  const btn = (t, attrs, ghost) => '<button type="button" class="p-btn' + (ghost ? ' is-ghost' : '') + '" ' + (attrs || '') + '>' + esc(t) + '</button>';
  const submit = t => '<button class="p-btn" type="submit">' + esc(t) + '</button>';
  const input = (name, type, v, extra) => '<input type="' + type + '" name="' + name + '" value="' + esc(v == null ? '' : v) + '" ' + (extra || '') + '>';
  const area = (name, v, max, rows) => '<textarea name="' + name + '" rows="' + (rows || 3) + '" maxlength="' + max + '" dir="auto">' + esc(v || '') + '</textarea>';
  const form = (name, inner) => '<form class="px-form" data-form="' + name + '" novalidate>' + inner + '<p class="p-empty px-wide" data-msg role="status"></p></form>';
  const val = (fm, n) => String((fm.elements[n] || {}).value || '').trim();
  const say = (at, t) => { const m = at && at.querySelector('[data-msg]'); if (m) m.textContent = t; };
  async function run(at, work, done){
    say(at, 'Saving…');
    const r = await safe(work);
    if (r.error) { say(at, errText(r, 'Couldn’t save. Try again.')); return false; }
    if (done) done(); else say(at, 'Saved.');
    return true;
  }
  const onForm = (host, name, fn) => host.querySelectorAll('form[data-form="' + name + '"]').forEach(fm => fm.addEventListener('submit', async e => {
    e.preventDefault(); const b = fm.querySelector('[type=submit]'); if (b.disabled) return; b.disabled = true; await fn(fm); b.disabled = false; }));
  const onSure = (host, name, fn) => host.querySelectorAll('[data-' + name + ']').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Sure?'; return; } b.disabled = true; fn(b.getAttribute('data-' + name)); }));
  async function get(c, wanted){
    const res = await Promise.all(wanted.map(q => safe(q)));
    if (!c.ok()) return null;
    const bad = res.find(r => r.error);
    if (bad) { c.host.innerHTML = failed(bad.error); return null; }
    return res.map(r => r.data || []);
  }
  const qMembers = () => db().from('members').select('user_id,name,role,active').eq('active', true).order('name');
  const nameIn = ppl => id => (ppl.find(p => p.user_id === id) || {}).name || 'Former teammate';
  let who = null;
  const doc = x => '<p class="l3m-text" dir="auto">' + esc(x.body) + '</p>';
  const head = x => '<b><span>Version</span> ' + x.version + ' · <span dir="auto">' + esc(x.title) + '</span></b><br><small><span>Starts</span> ' + esc(day(x.effective_on)) + '</small>';

  // ---------- pay plan documents (Amr) ----------
  async function docsTab(c){
    const d = await get(c, [qMembers()]); if (!d) return;
    const ppl = d[0].filter(p => p.role !== 'owner');
    if (!ppl.length) { c.host.innerHTML = empty('No team members yet. Invite them in Invite and access.'); return; }
    const p = ppl.find(x => x.user_id === who) || ppl[0]; who = p.user_id;
    const e = await get(c, [db().from('pay_plan_docs').select('*').eq('user_id', p.user_id).order('version', { ascending:false })]); if (!e) return;
    const list = e[0], last = list[0] || {};
    c.host.innerHTML = card('Team member', '', f('Pick one', '<select id="l3mWho">' + ppl.map(x => opt(x.user_id, x.name, x.user_id === p.user_id)).join('') + '</select>')) +
      card('New version', 'they can read it at once', form('doc', f('Title', input('title', 'text', last.title || 'Pay plan', 'maxlength="160"')) + f('Starts on', input('on', 'date', today())) + f('The plan in plain words', area('body', last.body, 6000, 8), 'px-wide') + submit('Save as a new version'))) +
      card('History', String(list.length), list.length ? list.map((x, i) => item(head(x) + ' ' + (x.read_at ? pill('Read', 'ok') : pill('Not read yet', 'plain')) + (i ? '<details><summary>Show the text</summary>' + doc(x) + '</details>' : doc(x)) + btn('Delete this version', 'data-ddel="' + x.id + '"', true))).join('') : empty('No pay plan written yet.'));
    c.host.querySelector('#l3mWho').addEventListener('change', ev => { who = ev.target.value; c.reload(); });
    onForm(c.host, 'doc', fm => val(fm, 'title').length < 2 || val(fm, 'body').length < 10 || !val(fm, 'on') ? say(fm, 'Add a title, the date and the plan.')
      : run(fm, db().from('pay_plan_docs').insert({ user_id:p.user_id, title:val(fm, 'title'), body:val(fm, 'body'), effective_on:val(fm, 'on') }), c.reload));
    onSure(c.host, 'ddel', id => run(c.host, db().from('pay_plan_docs').delete().eq('id', +id), c.reload));
  }
  // ---------- referral bonuses (Amr) ----------
  async function refTab(c){
    const d = await get(c, [db().from('referrals').select('*').in('status', ['hired', 'paid']).order('hired_on', { ascending:false }), db().from('referral_payouts').select('*'),
      db().from('pay_adjustments').select('id,status,paid_on,cycle_from'), db().from('members').select('user_id,name')]); if (!d) return;
    const [refs, links, adj, ppl] = d, name = nameIn(ppl);
    const slip = r => { const l = links.find(x => x.referral_id === r.id); const a = l && adj.find(x => x.id === l.adjustment_id); return a && a.status !== 'cancelled' ? a : null; };
    const owed = refs.filter(r => r.status === 'hired');
    c.host.innerHTML = card('Bonuses to pay', String(owed.length), owed.length ? owed.map(r => { const a = slip(r); return item('<b>' + esc(name(r.referrer)) + '</b> · ' + esc(usd(r.bonus)) + '<br><span>Referred:</span> ' + esc(r.name) + '<br>' +
          (!a ? btn('Add to payroll', 'data-pay="' + r.id + '"') : a.status === 'paid' ? pill('Paid in payroll', 'ok') + ' ' + btn('Mark referral paid', 'data-done="' + r.id + '"') : pill('Waiting in payroll', 'plain'))); }).join('') : empty('Nothing owed.')) +
      card('Paid', String(refs.length - owed.length), refs.filter(r => r.status === 'paid').map(r => item('<b>' + esc(name(r.referrer)) + '</b> · ' + esc(usd(r.bonus)) + ' · ' + esc(r.name) + (r.paid_on ? '<br><small>' + esc(day(r.paid_on)) + '</small>' : ''))).join('') || empty('None yet.')) +
      '<p class="p-hint">Adding puts a bonus line on this pay period’s payslip. No money moves until you pay the run.</p><p class="p-empty" data-msg role="status"></p>';
    onSure(c.host, 'pay', id => run(c.host, db().rpc('referral_to_payroll', { p_id:+id }), c.reload));
    onSure(c.host, 'done', id => run(c.host, db().rpc('referral_set', { p_id:+id, p_status:'paid' }), c.reload));
  }
  const TABS = [['docs', 'Pay plan documents', docsTab], ['referrals', 'Referral bonuses', refTab]];
  V.payplandocs = { title:'Pay plans and bonuses', sec:'owner', async open(el, ok){
    const cur = location.hash.split('/')[1], tab = TABS.find(t => t[0] === cur) || TABS[0];
    const box = PX.page(el, 'People', 'Pay plans and bonuses', 'Each rep’s pay plan with its history, and referral bonuses in payroll.');
    const body = document.createElement('div');
    body.innerHTML = '<nav class="l3m-tabs">' + TABS.map(t => '<a href="#payplandocs/' + t[0] + '"' + (t === tab ? ' aria-current="page"' : '') + '>' + esc(t[1]) + '</a>').join('') + '</nav><div><p class="p-loading">Loading…</p></div>';
    box.replaceChildren(body);
    await tab[2]({ host:body.lastChild, ok, reload:() => V.payplandocs.open(el, ok) });
  }};

  V.mypayplan = { title:'My pay plan', sec:'member', async open(el, ok){
    const body = PX.page(el, 'You', 'My pay plan', 'Your current plan and every earlier version.');
    const c = { host:body, ok };
    const d = await get(c, [db().from('pay_plan_docs').select('*').eq('user_id', me()).order('version', { ascending:false })]); if (!d) return;
    const list = d[0];
    body.innerHTML = list.length ? list.map((x, i) => card(i ? 'Earlier' : 'Current', '', item(head(x) + (i ? '<details><summary>Show the text</summary>' + doc(x) + '</details>' : doc(x)) +
      (x.read_at ? pill('Read', 'ok') : btn('I have read this', 'data-ack="' + x.id + '"'))))).join('') + '<p class="p-empty" data-msg role="status"></p>' : empty('No pay plan here yet.');
    body.querySelectorAll('[data-ack]').forEach(b => b.addEventListener('click', async () => { b.disabled = true;
      if (!await run(body, db().rpc('pay_doc_ack', { p_id:+b.dataset.ack }), () => V.mypayplan.open(el, ok))) b.disabled = false; }));
  }};

  // ---------- training hours ----------
  let month = null;
  V.traininghours = { title:'Training hours', sec:'member', async open(el, ok){
    const body = PX.page(el, 'You', 'Training hours', 'Time you spent learning and practising.');
    await training({ host:body, ok, reload:() => V.traininghours.open(el, ok) }, false);
  }};
  V.teamtraining = { title:'Team training hours', sec:'owner', async open(el, ok){
    const body = PX.page(el, 'People', 'Team training hours', 'Training logged and roleplay practice, per person.');
    await training({ host:body, ok, reload:() => V.teamtraining.open(el, ok) }, true);
  }};
  async function training(c, all){
    month = month || today().slice(0, 7);
    const [y, m] = month.split('-').map(Number), from = month + '-01', to = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
    let log = db().from('rep_training_log').select('*').gte('on_date', from).lt('on_date', to).order('on_date', { ascending:false }).limit(1000);
    let rp = db().from('roleplay_sessions').select('user_id,seconds,created_at').gte('created_at', from + 'T00:00:00+02:00').lt('created_at', to + 'T00:00:00+02:00').limit(1000);
    if (!all) { log = log.eq('user_id', me()); rp = rp.eq('user_id', me()); }
    const d = await get(c, [log, rp, all ? qMembers() : Promise.resolve({ data:[] })]); if (!d) return;
    const [rows, calls, ppl] = d, logged = id => rows.filter(r => !id || r.user_id === id).reduce((t, r) => t + r.minutes, 0), practice = id => calls.filter(r => !id || r.user_id === id).reduce((t, r) => t + (+r.seconds || 0), 0) / 60;
    const pick = card('Month', '', f('Pick the month', '<input type="month" id="l3mMonth" value="' + month + '">'));
    if (all) {
      const reps = ppl.filter(p => p.role !== 'owner');
      c.host.innerHTML = pick + card('By person', String(reps.length), reps.length ? table(['Name', 'Logged', 'Roleplay', 'Total'], reps.map(p => '<tr><td>' + esc(p.name) + '</td><td>' + hm(logged(p.user_id)) + '</td><td>' + hm(practice(p.user_id)) + '</td><td>' + hm(logged(p.user_id) + practice(p.user_id)) + '</td></tr>')) : empty('No team members yet. Invite them in Invite and access.')) +
        card('What they worked on', String(rows.length), rows.map(r => item('<b>' + esc(nameIn(ppl)(r.user_id)) + '</b> · ' + esc(day(r.on_date)) + ' · ' + hm(r.minutes) + '<br><span dir="auto">' + esc(r.topic) + '</span>')).join('') || empty('Nothing logged this month.'));
    } else {
      c.host.innerHTML = pick + card('This month', hm(logged() + practice()), '<p><span>Logged:</span> <b>' + hm(logged()) + '</b><br><span>Roleplay practice:</span> <b>' + hm(practice()) + '</b></p>') +
        card('Add training', '', form('train', f('Date', input('on', 'date', today())) + f('Minutes', input('min', 'number', 30, 'min="5" max="600"')) + f('What you worked on', input('topic', 'text', '', 'maxlength="200"'), 'px-wide') + submit('Add'))) +
        card('Logged', String(rows.length), rows.map(r => item(esc(day(r.on_date)) + ' · ' + hm(r.minutes) + '<br><span dir="auto">' + esc(r.topic) + '</span><br>' + btn('Delete', 'data-tdel="' + r.id + '"', true))).join('') || empty('Nothing logged this month.'));
      onForm(c.host, 'train', fm => { const n = Math.round(+val(fm, 'min'));
        if (!val(fm, 'on') || val(fm, 'on') > today() || !(n >= 5 && n <= 600) || val(fm, 'topic').length < 2) return say(fm, 'Add a past date, 5 to 600 minutes and what you worked on.');
        return run(fm, db().from('rep_training_log').insert({ on_date:val(fm, 'on'), minutes:n, topic:val(fm, 'topic') }), () => { month = val(fm, 'on').slice(0, 7); c.reload(); }); });
      onSure(c.host, 'tdel', id => run(c.host, db().from('rep_training_log').delete().eq('id', +id), c.reload));
    }
    c.host.querySelector('#l3mMonth').addEventListener('change', e => { if (e.target.value) { month = e.target.value; c.reload(); } });
  }
})();
