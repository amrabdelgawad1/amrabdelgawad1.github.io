// Lane 3 batch 4: pay tools.
//   #payextras (Amr)   pay history, bonus pool, commission tiers, disputes, tax documents, reimbursements, advances,
//                      dollars and pounds, earning goals, pay plan scenarios, pay lock and change log.
//   #mypay (rep)       own pay history, earning goal, commission questions, claims, advances, tax documents.
// Nothing here sends money. It records pay and requests; Amr pays outside the portal.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, card, empty, failed, pill, f, opt, table, errText, isoDay, usd } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const me = () => (T().user || {}).id;
  const CAIRO = 'Africa/Cairo';

  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone:CAIRO }).format(new Date());
  const noon = d => new Date(String(d).slice(0, 10) + 'T12:00:00');
  const addDays = (d, n) => { const x = noon(d); x.setDate(x.getDate() + n); return isoDay(x); };
  const day = d => noon(d).toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric' });
  const monthName = d => noon(d).toLocaleDateString('en-US', { month:'long', year:'numeric' });
  const stamp = at => new Intl.DateTimeFormat('en-US', { timeZone:CAIRO, month:'short', day:'numeric', hour:'numeric', minute:'2-digit' }).format(new Date(at));
  const money = (n, cur) => cur === 'EGP' ? 'EGP ' + Number(n).toLocaleString('en-US', { maximumFractionDigits:2 }) : usd(n);
  const cent = n => Math.round(n * 100) / 100;
  // The payroll's two-week cycles, from Monday Sep 28 2026
  const cycleOf = d => addDays('2026-09-28', Math.floor(Math.round((noon(d) - noon('2026-09-28')) / 864e5) / 14) * 14);
  const cycleSelect = () => '<select name="cycle">' + [0, 1].map(i => { const c = addDays(cycleOf(today()), i * 14); return opt(c, (i ? 'Next cycle' : 'This cycle') + ' · ' + day(c)); }).join('') + '</select>';

  const input = (name, type, v, extra) => '<input type="' + type + '" name="' + name + '" value="' + esc(v == null ? '' : v) + '" ' + (extra || '') + '>';
  const btn = (t, attrs, ghost) => '<button type="button" class="p-btn' + (ghost ? ' is-ghost' : '') + '" ' + (attrs || '') + '>' + esc(t) + '</button>';
  const submit = t => '<button class="p-btn" type="submit">' + esc(t) + '</button>';
  const msg = '<p class="p-empty px-wide" data-msg role="status"></p>';
  const form = (name, inner, id) => '<form class="px-form" data-form="' + name + '"' + (id != null ? ' data-id="' + esc(id) + '"' : '') + ' novalidate>' + inner + msg + '</form>';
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
    e.preventDefault(); const b = fm.querySelector('[type=submit]'); if (b.disabled) return; b.disabled = true; await fn(fm, fm.dataset.id); b.disabled = false; }));
  const onClick = (host, name, fn) => host.querySelectorAll('[data-' + name + ']').forEach(b => b.addEventListener('click', () => fn(b.getAttribute('data-' + name), b)));
  const onSure = (host, name, fn) => onClick(host, name, (id, b) => { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Sure?'; return; } b.disabled = true; fn(id, b); });
  const item = html => '<div class="l3p-item">' + html + '</div>';
  async function load(wanted){
    const res = await Promise.all(wanted.map(q => safe(q)));
    const bad = res.find(r => r.error);
    return { err:bad && bad.error, data:res.map(r => r.data || []) };
  }
  // Loads, or shows the failure; null means stop.
  async function get(c, wanted){
    const r = await load(wanted);
    if (!c.ok()) return null;
    if (r.err) { c.host.innerHTML = failed(r.err); return null; }
    return r.data;
  }
  const qMembers = () => db().from('members').select('user_id,name,role,active').eq('active', true).neq('role', 'owner').order('name');
  const needPeople = () => empty('No team members yet. Invite them in Invite and access.');
  const nameIn = ppl => id => (ppl.find(p => p.user_id === id) || {}).name || 'Former teammate';
  const ST = { open:['Waiting', 'plain'], pending:['Waiting', 'plain'], approved:['Approved', 'ok'], declined:['Declined', 'no'], paid:['Paid', 'ok'], answered:['Answered', 'ok'], closed:['Closed', 'plain'] };
  const state = s => pill((ST[s] || ST.open)[0], (ST[s] || ST.open)[1]);

  // ---------- files ----------
  const upload = async (bucket, uid, file) => {
    const path = uid + '/' + Date.now() + '-' + file.name.replace(/[^A-Za-z0-9._-]+/g, '-').slice(-80);
    const r = await safe(db().storage.from(bucket).upload(path, file, { contentType:file.type }));
    return r.error ? { error:r.error } : { path };
  };
  const okFile = (file, mb) => file && file.size <= mb * 1048576 && /^(application\/pdf|image\/(jpeg|png|webp))$/.test(file.type);
  const fileBtn = (bucket, path, label) => btn(label || 'Open file', 'data-open="' + esc(bucket + '|' + path) + '"', true);
  const wireFiles = host => onClick(host, 'open', async v => {
    const [bucket, path] = v.split('|');
    const w = window.open('', '_blank');
    const r = await safe(db().storage.from(bucket).createSignedUrl(path, 300));
    if (w && r.data) { w.opener = null; w.location = r.data.signedUrl; } else if (w) w.close();
  });

  // ---------- pay history (both) ----------
  function historyHtml(rows){
    if (!rows.length) return empty('No pay recorded yet.');
    const total = r => Number(r.pay) + Number(r.commissions) + Number(r.bonuses) - Number(r.deductions);
    const max = Math.max(1, ...rows.map(total));
    return rows.map(r => item('<div class="l3p-row"><b>' + esc(monthName(r.month)) + '</b><b>' + usd(total(r)) + '</b></div><div class="l3p-bar" role="img" aria-label="' + esc(usd(total(r))) + '"><i style="width:' + Math.max(0, Math.round(total(r) / max * 100)) + '%"></i></div>' +
      '<small><span>Hours:</span> ' + Number(r.hours) + ' · <span>Pay</span> ' + usd(r.pay) + ' · <span>Commissions</span> ' + usd(r.commissions) + ' · <span>Bonuses</span> ' + usd(r.bonuses) + ' · <span>Deductions</span> ' + usd(r.deductions) + '</small>')).join('');
  }
  let who = null;
  async function historyTab(c){
    let uid = null, pick = '';
    if (c.owner) {
      const d = await get(c, [qMembers()]); if (!d) return;
      const ppl = d[0]; if (!ppl.length) { c.host.innerHTML = needPeople(); return; }
      uid = ppl.some(p => p.user_id === who) ? who : ppl[0].user_id;
      pick = f('Person', '<select id="l3pWho">' + ppl.map(p => opt(p.user_id, p.name, p.user_id === uid)).join('') + '</select>');
    }
    const d = await get(c, [db().rpc('rep_pay_history', { p_user:uid })]); if (!d) return;
    c.host.innerHTML = card('Pay history', 'By month', pick + historyHtml(d[0]) + '<p class="p-hint">Earned in each month from shifts, commissions, bonuses and deductions. It may include amounts not paid out yet.</p>');
    const s = c.host.querySelector('#l3pWho'); if (s) s.addEventListener('change', () => { who = s.value; c.reload(); });
  }

  // ---------- bonus pool ----------
  async function poolTab(c){
    const d = await get(c, [qMembers(), db().from('shifts').select('user_id,work_seconds').eq('owner', false).gte('shift_date', cycleOf(today())).limit(3000)]); if (!d) return;
    const [ppl, shifts] = d;
    if (!ppl.length) { c.host.innerHTML = needPeople(); return; }
    const hrs = u => cent(shifts.filter(s => s.user_id === u).reduce((t, s) => t + s.work_seconds / 3600, 0));
    c.host.innerHTML = card('Split a bonus pool', '', form('pool', f('Pool ($)', input('total', 'number', '', 'min="1" step="0.01"')) +
      f('Split', '<select name="how"><option value="equal">Equal shares</option><option value="hours">By hours this cycle</option><option value="custom">My own shares</option></select>') +
      f('Pay it in', cycleSelect()) + f('Reason', input('reason', 'text', 'Bonus pool', 'maxlength="200"')) +
      '<div class="px-wide">' + ppl.map(p => item('<div class="l3p-row"><label class="px-check"><input type="checkbox" name="in" value="' + p.user_id + '" checked> <b>' + esc(p.name) + '</b></label><span><span>Hours:</span> ' + hrs(p.user_id) + '</span></div>' +
        f('Share (for my own shares)', input('w_' + p.user_id, 'number', 1, 'min="0" step="0.1"')) + '<p data-part="' + p.user_id + '"></p>')).join('') + '</div>' + submit('Add to payroll')));
    const fm = c.host.querySelector('form');
    const split = () => {
      const total = Math.round(Number(val(fm, 'total')) * 100) || 0, how = val(fm, 'how');
      const ins = [...fm.querySelectorAll('[name=in]:checked')].map(x => x.value);
      const w = ins.map(u => how === 'equal' ? 1 : how === 'hours' ? hrs(u) : Math.max(0, Number(val(fm, 'w_' + u)) || 0));
      const sum = w.reduce((a, b) => a + b, 0);
      if (!total || !sum) return [];
      const cents = w.map(x => Math.floor(total * x / sum));
      let left = total - cents.reduce((a, b) => a + b, 0);
      for (let i = 0; left > 0; i = (i + 1) % cents.length) if (w[i] > 0) { cents[i]++; left--; }
      return ins.map((u, i) => ({ u, amount:cents[i] / 100 })).filter(x => x.amount > 0);
    };
    const show = () => { const s = split(); fm.querySelectorAll('[data-part]').forEach(p => { const x = s.find(y => y.u === p.dataset.part); p.textContent = x ? usd(x.amount) : ''; }); };
    fm.addEventListener('input', show); fm.addEventListener('change', show);
    onForm(c.host, 'pool', async () => {
      const s = split(), reason = val(fm, 'reason');
      if (!s.length || reason.length < 2) return say(fm, 'Give a pool amount, a reason and at least one person with a share.');
      await run(fm, db().from('pay_adjustments').insert(s.map(x => ({ name:nameIn(ppl)(x.u), user_id:x.u, cycle_from:val(fm, 'cycle'), kind:'bonus', amount:x.amount, reason }))),
        () => { fm.elements.total.value = ''; show(); say(fm, 'Added. See it on the Payroll page.'); });
    });
  }

  // ---------- commission tiers ----------
  let tierMonth = null;
  async function tiersTab(c){
    const month = tierMonth || (tierMonth = today().slice(0, 7) + '-01');
    const next = noon(month); next.setMonth(next.getMonth() + 1); const end = isoDay(next);
    const d = await get(c, [db().from('commission_tiers').select('*').order('min_appointments'), qMembers(),
      db().from('shifts').select('user_id,appointments').eq('owner', false).gte('shift_date', month).lt('shift_date', end).limit(3000),
      db().from('commissions').select('user_id,amount').eq('source', 'appointment').gte('closed_on', month).lt('closed_on', end).limit(3000),
      db().from('commission_tier_payouts').select('user_id,amount,pay_adjustments(status)').eq('month', month)]); if (!d) return;
    const [tiers, ppl, shifts, comm, done] = d;
    const rows = ppl.map(p => { const n = shifts.filter(s => s.user_id === p.user_id).reduce((t, s) => t + (s.appointments || 0), 0);
      const tier = tiers.filter(t => t.min_appointments <= n).pop(), had = comm.filter(x => x.user_id === p.user_id).reduce((t, x) => t + Number(x.amount), 0);
      return { p, n, tier, had, up:tier ? cent(n * Number(tier.per_appointment) - had) : 0, paid:done.find(x => x.user_id === p.user_id && (x.pay_adjustments || {}).status !== 'cancelled') }; });
    c.host.innerHTML = card('Tiers by monthly volume', '', (tiers.length ? tiers.map(t => item('<div class="l3p-row"><span><span>From appointments:</span> <b>' + t.min_appointments + '</b> · ' + usd(t.per_appointment) + ' <span>each</span></span>' + btn('Delete', 'data-del="' + t.id + '"', true) + '</div>')).join('') : empty('No tiers yet.')) +
        form('tier', f('From this many appointments', input('min', 'number', '', 'min="1"')) + f('Pay per appointment ($)', input('per', 'number', '', 'min="0.01" step="0.01"')) + submit('Save tier'))) +
      card('Month', '', f('Month', '<input type="month" id="l3pMonth" value="' + month.slice(0, 7) + '">') + f('Pay top-ups in', cycleSelect().replace('name="cycle"', 'id="l3pCyc"')) +
        (rows.length ? rows.map(r => item('<div class="l3p-row"><span><b>' + esc(r.p.name) + '</b><br><small><span>Appointments:</span> ' + r.n + ' · <span>Already in commissions:</span> ' + usd(r.had) + (r.tier ? ' · <span>Tier rate:</span> ' + usd(r.tier.per_appointment) : '') + '</small></span>' +
          (r.paid ? pill('Top-up added', 'ok') : r.up > 0 ? btn('Add top-up ' + usd(r.up), 'data-up="' + r.p.user_id + '"') : pill('No top-up', 'plain')) + '</div><p data-msg role="status"></p>')).join('') : needPeople()) +
        '<p class="p-hint">A top-up is the tier rate on all the month’s appointments, less the appointment commissions already recorded. Add it once the month is over.</p>');
    c.host.querySelector('#l3pMonth').addEventListener('change', e => { if (e.target.value) { tierMonth = e.target.value + '-01'; c.reload(); } });
    onForm(c.host, 'tier', fm => { const min = Math.floor(+val(fm, 'min')), per = +val(fm, 'per'); if (!(min >= 1 && per > 0)) return say(fm, 'Check the two numbers.');
      return run(fm, db().from('commission_tiers').upsert({ min_appointments:min, per_appointment:per }, { onConflict:'min_appointments' }), c.reload); });
    onSure(c.host, 'del', (id, b) => run(b.closest('form') || c.host, db().from('commission_tiers').delete().eq('id', +id), c.reload));
    onSure(c.host, 'up', (uid, b) => run(b.closest('.l3p-item'), db().rpc('commission_tier_pay', { p_user:uid, p_month:month, p_amount:rows.find(r => r.p.user_id === uid).up, p_from:c.host.querySelector('#l3pCyc').value }), c.reload));
  }

  // ---------- commission disputes ----------
  async function disputesTab(c){
    const d = await get(c, [db().from('commission_disputes').select('*').order('created_at', { ascending:false }).limit(100), c.owner ? qMembers() : db().rpc('portal_my_commissions')]); if (!d) return;
    const [list, other] = d, name = c.owner ? nameIn(other) : null;
    const entry = x => item('<div class="l3p-row"><b>' + esc(x.about) + '</b>' + state(x.status) + '</div><small>' + (c.owner ? esc(name(x.user_id)) + ' · ' : '') + esc(stamp(x.created_at)) + '</small><p dir="auto">' + esc(x.note) + '</p>' +
      (x.answer ? '<p class="px-pre" dir="auto"><b>Answer</b> ' + esc(x.answer) + '</p>' : '') +
      (c.owner && x.status !== 'closed' ? form('answer', f('Answer', '<textarea name="answer" rows="2" maxlength="1000">' + esc(x.answer || '') + '</textarea>', 'px-wide') + submit('Send answer') + btn('Close', 'data-close="' + x.id + '"', true), x.id) : ''));
    c.host.innerHTML = (c.owner ? '' : card('Question a commission', '', form('ask', f('Which one?', '<select name="about">' + other.map(k => opt(k.deal_label + ' · ' + usd(k.amount), k.deal_label + ' · ' + usd(k.amount))).join('') + '<option value="A commission that is missing">A commission that is missing</option></select>', 'px-wide') +
        f('What looks wrong?', '<textarea name="note" rows="3" maxlength="1000"></textarea>', 'px-wide') + submit('Send to Amr')))) +
      card(c.owner ? 'Questions from the team' : 'Your questions', String(list.length), list.length ? list.map(entry).join('') : empty('Nothing yet.'));
    onForm(c.host, 'ask', fm => { if (val(fm, 'note').length < 2) return say(fm, 'Say what looks wrong.');
      return run(fm, db().from('commission_disputes').insert({ user_id:me(), about:val(fm, 'about').slice(0, 200), note:val(fm, 'note') }), c.reload); });
    onForm(c.host, 'answer', (fm, id) => { if (!val(fm, 'answer')) return say(fm, 'Write an answer first.'); return run(fm, db().from('commission_disputes').update({ answer:val(fm, 'answer'), status:'answered' }).eq('id', +id), c.reload); });
    onClick(c.host, 'close', (id, b) => run(b.closest('form'), db().from('commission_disputes').update({ status:'closed' }).eq('id', +id), c.reload));
  }

  // ---------- tax documents ----------
  async function taxTab(c){
    const d = await get(c, [db().from('rep_tax_docs').select('*').order('year', { ascending:false }).order('created_at', { ascending:false }).limit(200), c.owner ? qMembers() : Promise.resolve({ data:[] })]); if (!d) return;
    const [docs, ppl] = d, y = +today().slice(0, 4);
    if (c.owner && !ppl.length) { c.host.innerHTML = needPeople(); return; }
    const row = x => item('<div class="l3p-row"><span><b dir="auto">' + esc(x.title) + '</b><br><small>' + x.year + '</small></span><span>' + fileBtn('tax-docs', x.path) + (c.owner ? ' ' + btn('Delete', 'data-del="' + x.id + '"', true) : '') + '</span></div>');
    const groups = c.owner ? ppl.map(p => ({ head:p.name, list:docs.filter(x => x.user_id === p.user_id) })) : [{ head:'Your folder', list:docs }];
    c.host.innerHTML = card('Add a tax document', '', form('doc', (c.owner ? f('Person', '<select name="who">' + ppl.map(p => opt(p.user_id, p.name)).join('') + '</select>') : '') +
        f('Year', '<select name="year">' + [y, y - 1, y - 2].map(v => opt(v, v)).join('') + '</select>') + f('Name', input('title', 'text', '', 'maxlength="120"')) +
        f('File (PDF or picture, up to 10 MB)', '<input type="file" name="file" accept="application/pdf,image/*">', 'px-wide') + submit('Upload'))) +
      groups.map(g => card(g.head, String(g.list.length), g.list.length ? g.list.map(row).join('') : empty('No documents yet.'))).join('');
    wireFiles(c.host);
    onForm(c.host, 'doc', async fm => {
      const file = fm.elements.file.files[0], uid = c.owner ? val(fm, 'who') : me();
      if (!val(fm, 'title') || !okFile(file, 10)) return say(fm, 'Give it a name and pick a PDF or picture up to 10 MB.');
      say(fm, 'Saving…');
      const up = await upload('tax-docs', uid, file);
      if (up.error) return say(fm, 'Couldn’t upload it. Try again.');
      return run(fm, db().from('rep_tax_docs').insert({ user_id:uid, year:+val(fm, 'year'), title:val(fm, 'title'), path:up.path }), c.reload);
    });
    onSure(c.host, 'del', async id => { const x = docs.find(v => v.id === +id);
      const r = await safe(db().storage.from('tax-docs').remove([x.path]));
      if (!r.error) await run(c.host, db().from('rep_tax_docs').delete().eq('id', x.id), c.reload); });
  }

  // ---------- reimbursements and advances ----------
  const answerForm = (x, yesNo) => '<form class="px-form" data-form="decide" data-id="' + x.id + '" novalidate>' + f('Note (optional)', input('answer', 'text', x.answer, 'maxlength="300"'), 'px-wide') + submit('Approve') + btn('Decline', 'data-no="' + x.id + '"', true) + msg + '</form>';
  function wireDecide(c, tbl){
    onForm(c.host, 'decide', (fm, id) => run(fm, db().from(tbl).update({ status:'approved', answer:val(fm, 'answer') || null }).eq('id', +id).eq('status', 'pending'), c.reload));
    onSure(c.host, 'no', (id, b) => run(b.closest('form'), db().from(tbl).update({ status:'declined', answer:val(b.closest('form'), 'answer') || null }).eq('id', +id).eq('status', 'pending'), c.reload));
  }
  async function claimsTab(c){
    const d = await get(c, [db().from('rep_claims').select('*').order('created_at', { ascending:false }).limit(200), c.owner ? qMembers() : Promise.resolve({ data:[] })]); if (!d) return;
    const [list, ppl] = d;
    const entry = x => item('<div class="l3p-row"><b dir="auto">' + esc(x.title) + ' · ' + esc(money(x.amount, x.currency)) + '</b>' + state(x.status) + '</div><small>' + (c.owner ? esc(nameIn(ppl)(x.user_id)) + ' · ' : '') + esc(day(x.day)) + '</small><p>' + fileBtn('rep-receipts', x.receipt_path, 'Open receipt') + '</p>' +
      (x.answer && !(c.owner && x.status === 'pending') ? '<p dir="auto">' + esc(x.answer) + '</p>' : '') +
      (c.owner && x.status === 'pending' ? answerForm(x) : '') + (c.owner && x.status === 'approved' ? btn('Paid: add to Cash', 'data-paid="' + x.id + '"') + '<p data-msg role="status"></p>' : ''));
    c.host.innerHTML = (c.owner ? '' : card('Claim money back', '', form('claim', f('What did you pay for?', input('title', 'text', '', 'maxlength="120"')) + f('Date', input('day', 'date', today(), 'max="' + today() + '"')) +
        f('Amount', input('amount', 'number', '', 'min="0.01" step="0.01"')) + f('Currency', '<select name="currency"><option value="EGP">EGP</option><option value="USD">USD</option></select>') +
        f('Receipt (PDF or picture, up to 5 MB)', '<input type="file" name="file" accept="application/pdf,image/*">', 'px-wide') + submit('Send claim')))) +
      card(c.owner ? 'Reimbursement claims' : 'Your claims', String(list.length), list.length ? list.map(entry).join('') : empty('Nothing yet.')) +
      (c.owner ? '<p class="p-hint">“Paid” only records the expense in Cash. You send the money yourself.</p>' : '');
    wireFiles(c.host); wireDecide(c, 'rep_claims');
    onForm(c.host, 'claim', async fm => {
      const file = fm.elements.file.files[0], amount = cent(+val(fm, 'amount'));
      if (val(fm, 'title').length < 2 || !(amount > 0) || !val(fm, 'day') || !okFile(file, 5)) return say(fm, 'Fill in what, when and how much, and attach a receipt up to 5 MB.');
      say(fm, 'Saving…');
      const up = await upload('rep-receipts', me(), file);
      if (up.error) return say(fm, 'Couldn’t upload it. Try again.');
      return run(fm, db().from('rep_claims').insert({ user_id:me(), day:val(fm, 'day'), title:val(fm, 'title'), amount, currency:val(fm, 'currency'), receipt_path:up.path }), c.reload);
    });
    onSure(c.host, 'paid', (id, b) => run(b.closest('.l3p-item'), db().rpc('rep_claim_paid', { p_id:+id }), c.reload));
  }
  async function advancesTab(c){
    const d = await get(c, [db().from('pay_advances').select('*').order('created_at', { ascending:false }).limit(200), c.owner ? qMembers() : Promise.resolve({ data:[] })]); if (!d) return;
    const [list, ppl] = d;
    const entry = x => item('<div class="l3p-row"><b>' + usd(x.amount) + (c.owner ? ' · ' + esc(nameIn(ppl)(x.user_id)) : '') + '</b>' + state(x.status) + '</div><small>' + esc(stamp(x.created_at)) + '</small><p dir="auto">' + esc(x.reason) + '</p>' +
      (x.answer && !(c.owner && x.status === 'pending') ? '<p dir="auto">' + esc(x.answer) + '</p>' : '') + (x.cycle_from ? '<small><span>Taken back in the cycle from</span> ' + esc(day(x.cycle_from)) + '</small>' : '') +
      (c.owner && x.status === 'pending' ? answerForm(x) : '') +
      (c.owner && x.status === 'approved' ? form('out', f('Take it back from pay in', cycleSelect()) + submit('I sent it: record it'), x.id) : ''));
    c.host.innerHTML = (c.owner ? '' : card('Ask for an advance', '', form('adv', f('Amount ($)', input('amount', 'number', '', 'min="1" step="0.01"')) + f('Why', '<textarea name="reason" rows="2" maxlength="500"></textarea>', 'px-wide') + submit('Send request')))) +
      card(c.owner ? 'Advance pay requests' : 'Your requests', String(list.length), list.length ? list.map(entry).join('') : empty('Nothing yet.'));
    wireDecide(c, 'pay_advances');
    onForm(c.host, 'adv', fm => { const amount = cent(+val(fm, 'amount')); if (!(amount > 0) || val(fm, 'reason').length < 2) return say(fm, 'Give the amount and the reason.');
      return run(fm, db().from('pay_advances').insert({ user_id:me(), amount, reason:val(fm, 'reason') }), c.reload); });
    onForm(c.host, 'out', (fm, id) => run(fm, db().rpc('pay_advance_out', { p_id:+id, p_from:val(fm, 'cycle') }), c.reload));
  }

  // ---------- dollars and pounds ----------
  let fxCycle = null;
  async function egpTab(c){
    const from = fxCycle || (fxCycle = cycleOf(today()));
    const d = await get(c, [db().rpc('payroll_preview', { p_from:from }), db().from('fx_rates').select('from_date,rate').order('from_date')]); if (!d) return;
    const p = Array.isArray(d[0]) ? {} : d[0], rates = d[1];
    const payDay = p.pay_day || addDays(from, 11);
    let rate = 0; rates.forEach(x => { if (x.from_date <= payDay) rate = +x.rate; });
    const rows = p.run ? p.run.lines || [] : (p.people || []).filter(x => +x.net > 0);
    const egp = r => r > 0 ? money(r, 'EGP') : '–';
    let usdT = 0, egpT = 0;
    const lines = rows.map(x => { const at = +x.paid_fx || rate; usdT += +x.net; egpT += +x.net * at; return '<tr><td>' + esc(x.name) + '</td><td>' + usd(x.net) + '</td><td>' + egp(cent(+x.net * at)) + '</td><td>' + (at || '–') + '</td></tr>'; });
    const cycles = []; for (let x = cycleOf(today()), i = 0; x >= '2026-09-28' && i < 26; x = addDays(x, -14), i++) cycles.push(x);
    c.host.innerHTML = card('Payroll in dollars and pounds', '', f('Pay cycle', '<select id="l3pFx">' + cycles.map(x => opt(x, day(x), x === from)).join('') + '</select>') +
      (rows.length ? table(['Person', 'USD', 'EGP', 'Rate'], lines) + '<p><b><span>Total:</span> ' + usd(usdT) + ' · ' + egp(cent(egpT)) + '</b></p>' : empty('Nobody is owed anything for this cycle.')) +
      '<p class="p-hint">Paid lines use the rate saved when they were paid; the rest use your Cash rate for the pay day.</p>');
    c.host.querySelector('#l3pFx').addEventListener('change', e => { fxCycle = e.target.value; c.reload(); });
  }

  // ---------- earning goals ----------
  const earned = r => r ? Number(r.pay) + Number(r.commissions) + Number(r.bonuses) - Number(r.deductions) : 0;
  const meter = (got, goal) => '<p><b>' + usd(got) + '</b> / ' + usd(goal) + ' · ' + Math.round(got / goal * 100) + '%</p><div class="l3p-bar"><i style="width:' + Math.min(100, Math.max(0, got / goal * 100)) + '%"></i></div>';
  async function goalsTab(c){
    const d = await get(c, [db().from('rep_earn_goals').select('*'), c.owner ? qMembers() : Promise.resolve({ data:[] })]); if (!d) return;
    const [goals, ppl] = d, month = today().slice(0, 7);
    const people = c.owner ? goals.filter(g => ppl.some(p => p.user_id === g.user_id)) : goals.filter(g => g.user_id === me());
    const hist = await get(c, (c.owner ? people.map(g => g.user_id) : [null]).map(u => db().rpc('rep_pay_history', { p_user:u }))); if (!hist) return;
    const got = i => earned(hist[i].find(r => String(r.month).slice(0, 7) === month));
    c.host.innerHTML = c.owner
      ? card('Earning goals this month', String(people.length), people.length ? people.map((g, i) => item('<b>' + esc(nameIn(ppl)(g.user_id)) + '</b>' + meter(got(i), Number(g.monthly_usd)))).join('') : empty('No one has set a goal yet. Reps set theirs under My pay tools.'))
      : card('My goal for this month', '', (people[0] ? meter(got(0), Number(people[0].monthly_usd)) : empty('No goal yet. Set one below.')) + form('goal', f('What I want to earn a month ($)', input('goal', 'number', people[0] ? people[0].monthly_usd : '', 'min="1"')) + submit('Save goal')));
    onForm(c.host, 'goal', fm => { const g = +val(fm, 'goal'); if (!(g > 0)) return say(fm, 'Type an amount.');
      return run(fm, db().from('rep_earn_goals').upsert({ user_id:me(), monthly_usd:g, updated_at:new Date().toISOString() }, { onConflict:'user_id' }), c.reload); });
  }

  // ---------- pay plan scenarios ----------
  const assume = { hours:80, appts:20, deals:1 };
  async function plansTab(c){
    const d = await get(c, [db().from('pay_plans').select('*').order('id')]); if (!d) return;
    const plans = d[0];
    const cost = p => cent(Number(p.base) + Number(p.hourly) * assume.hours + Number(p.per_appointment) * assume.appts + Number(p.per_deal) * assume.deals);
    const rows = () => plans.length ? plans.map(p => item('<div class="l3p-row"><span><b dir="auto">' + esc(p.name) + '</b><br><small><span>Base</span> ' + usd(p.base) + ' · <span>Hourly</span> ' + usd(p.hourly) + ' · <span>Per appointment</span> ' + usd(p.per_appointment) + ' · <span>Per deal</span> ' + usd(p.per_deal) + '</small></span><b>' + usd(cost(p)) + '</b></div>' + btn('Delete', 'data-del="' + p.id + '"', true))).join('') : empty('No pay plans saved yet.');
    c.host.innerHTML = card('A typical month', '', '<div class="px-form" id="l3pAs">' + f('Hours', input('hours', 'number', assume.hours, 'min="0"')) + f('Appointments', input('appts', 'number', assume.appts, 'min="0"')) + f('Closed deals', input('deals', 'number', assume.deals, 'min="0"')) + '</div>') +
      card('What each plan would pay', '', '<div data-plans></div>') +
      card('New pay plan', '', form('plan', f('Name', input('name', 'text', '', 'maxlength="80"'), 'px-wide') + f('Base per month ($)', input('base', 'number', 0, 'min="0"')) + f('Hourly ($)', input('hourly', 'number', 0, 'min="0" step="0.01"')) +
        f('Per appointment ($)', input('per_appointment', 'number', 0, 'min="0" step="0.01"')) + f('Per closed deal ($)', input('per_deal', 'number', 0, 'min="0"')) + submit('Save plan'))) +
      '<p class="p-hint">For trying ideas only. It does not change anyone’s pay.</p>';
    const draw = () => { const h = c.host.querySelector('[data-plans]'); h.innerHTML = rows(); onSure(h, 'del', id => run(c.host, db().from('pay_plans').delete().eq('id', +id), c.reload)); };
    draw();
    c.host.querySelector('#l3pAs').addEventListener('input', e => { assume[e.target.name] = Math.max(0, +e.target.value || 0); draw(); });
    onForm(c.host, 'plan', fm => { if (!val(fm, 'name')) return say(fm, 'Give it a name.');
      const n = k => Math.max(0, +val(fm, k) || 0);
      return run(fm, db().from('pay_plans').insert({ name:val(fm, 'name'), base:n('base'), hourly:n('hourly'), per_appointment:n('per_appointment'), per_deal:n('per_deal') }), c.reload); });
  }

  // ---------- pay lock and change log ----------
  const WHAT = { shift_rules:'Pay lock', payroll_runs:'Pay run', payroll_lines:'Pay line', pay_adjustments:'Bonus or deduction', commissions:'Commission', commission_rates:'Commission rate', bonus_awards:'Rule bonus', rep_payout:'Payout method' };
  const OP = { insert:'Added', update:'Changed', delete:'Removed' };
  const show = o => Object.keys(o || {}).map(k => k.replace(/_/g, ' ') + ': ' + (o[k] == null ? '–' : o[k])).join(', ');
  let logMax = 50;
  async function logTab(c){
    const d = await get(c, [db().from('audit_log').select('at,who,area,target,target_name,what,before,after').eq('area', 'Pay').order('at', { ascending:false }).limit(logMax), qMembers(), db().from('shift_rules').select('*').eq('id', 1)]); if (!d) return;
    const [log, ppl, rules] = d, on = !rules[0] || rules[0].pay_lock !== false;
    const line = r => { const [tbl, op] = String(r.what).split(':'), person = r.target_name || (r.target ? nameIn(ppl)(r.target) : '');
      return item('<div class="l3p-row"><span><b><span>' + esc(WHAT[tbl] || tbl) + '</span> · <span>' + esc(OP[op] || op) + '</span></b>' + (person ? ' · ' + esc(person) : '') + '</span><small>' + esc(stamp(r.at)) + ' · <span>' + (!r.who ? 'Automatic' : r.who === me() ? 'You' : 'Someone else') + '</span></small></div>' +
        (r.before ? '<small><b>Before</b> ' + esc(show(r.before)) + '</small><br>' : '') + (r.after ? '<small><b>After</b> ' + esc(show(r.after)) + '</small>' : '')); };
    c.host.innerHTML = card('Pay lock', on ? pill('On', 'ok') : pill('Off', 'no'), '<p>While it is on, paid shifts, pay lines and commissions can’t be edited or deleted. Mark them unpaid first.</p>' + btn(on ? 'Switch off' : 'Switch on', 'data-flip') + '<p data-msg role="status"></p>') +
      card('Payroll change log', String(log.length), log.length ? log.map(line).join('') + (log.length >= logMax ? btn('Show more', 'data-more', true) : '') : empty('No changes recorded yet.'));
    onSure(c.host, 'flip', (_, b) => run(b.parentNode, db().from('shift_rules').upsert({ id:1, pay_lock:!on, updated_at:new Date().toISOString() }, { onConflict:'id' }), c.reload));
    onClick(c.host, 'more', () => { logMax += 100; c.reload(); });
  }

  // ---------- pages ----------
  const OWNER = [['history', 'Pay history', historyTab], ['pool', 'Bonus pool', poolTab], ['tiers', 'Commission tiers', tiersTab], ['disputes', 'Disputes', disputesTab], ['claims', 'Reimbursements', claimsTab], ['advances', 'Advances', advancesTab],
    ['taxdocs', 'Tax documents', taxTab], ['egp', 'USD and EGP', egpTab], ['goals', 'Earning goals', goalsTab], ['plans', 'Pay plans', plansTab], ['log', 'Lock and log', logTab]];
  const MINE = [['history', 'Pay history', historyTab], ['goals', 'My goal', goalsTab], ['disputes', 'Disputes', disputesTab], ['claims', 'Reimbursements', claimsTab], ['advances', 'Advances', advancesTab], ['taxdocs', 'Tax documents', taxTab]];
  function pageFor(hash, title, sec, tabs, owner, sub){
    V[hash] = { title, sec, async open(el, ok){
      const cur = location.hash.split('/')[1], tab = tabs.find(t => t[0] === cur) || tabs[0];
      const box = PX.page(el, 'Money', title, sub);
      const body = document.createElement('div');
      body.innerHTML = '<nav class="l3p-tabs">' + tabs.map(t => '<a href="#' + hash + '/' + t[0] + '"' + (t === tab ? ' aria-current="page"' : '') + '>' + esc(t[1]) + '</a>').join('') + '</nav><div><p class="p-loading">Loading…</p></div>';
      box.replaceChildren(body);
      await tab[2]({ host:body.lastChild, ok, owner, reload:() => V[hash].open(el, ok) });
    }};
  }
  pageFor('payextras', 'Pay tools', 'owner', OWNER, true, 'Bonuses, tiers, requests and the pay record. Nothing here sends money.');
  pageFor('mypay', 'My pay tools', 'member', MINE, false, 'Your pay history, goal, requests and tax documents.');
})();
