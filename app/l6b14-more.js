// Lane 6 batch 14 (Dec 23 2026). Database: calls_by_state_hour(), calls_funnel_mix(), automation_rule_notes, course_refund_notes.
//   #callmix       Amr only: answers by weekday and hour for each state, and the funnel by rep, client and lead source
//   #automations   who owns each rule, and notes about it
//   #sales         a reason for each refunded purchase (a record only; refunds are still made in Polar)
//   #talentme      a graduate sees how complete the Wexley profile is
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { esc, safe, isOwner, fmtDay, card, empty, failed, bar, widths, table, tr } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => PX.T().db;
  const q = p => safe(p);
  const n0 = v => (Number(v) || 0).toLocaleString('en-US');
  const ar = s => document.documentElement.lang === 'ar' && window.AppLang && window.AppLang.AR[s] || s;
  const pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '–';
  const sel = (id, label, list, cur) => '<label class="l6-when"><span>' + label + '</span><select id="' + id + '">' + list.map(o => '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(cur) ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select></label>';
  const PERIODS = [['30', 'Last 30 days'], ['90', 'Last 90 days'], ['365', 'Last 12 months']];
  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const hourName = h => ((h % 12) || 12) + ' ' + (h < 12 ? 'AM' : 'PM');
  const sum = (list, k) => list.reduce((a, x) => a + Number(x[k] || 0), 0);

  // ---------- #callmix ----------
  V.callmix = { title:'Call mix', sec:'owner', async open(el, ok){
    if (!isOwner()) { el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return; }
    const tab = location.hash.split('/')[1] === 'funnel' ? 'funnel' : 'hours';
    const body = PX.page(el, 'Numbers', 'Call mix', 'When each state picks up, and how reps, clients and lead sources compare.');
    const S = { days:'90', state:'', by:'source', rep:'', client:'', source:'' };
    let data = [], turn = 0;
    async function load(){
      const mine = ++turn;
      const r = await q(db().rpc(tab === 'hours' ? 'calls_by_state_hour' : 'calls_funnel_mix', { p_days:+S.days }));
      if (mine !== turn || !ok()) return;
      if (r.error) { body.innerHTML = failed(r.error); return; }
      data = r.data || []; draw();
    }
    const nav = '<nav class="l6-tabs" aria-label="Sections">' + [['hours', 'Answers by hour'], ['funnel', 'Funnel together']].map(x => '<a class="p-btn' + (x[0] === tab ? '' : ' is-ghost') + '" href="#callmix/' + x[0] + '"' + (x[0] === tab ? ' aria-current="page"' : '') + '>' + x[1] + '</a>').join('') + '</nav>';
    function hours(){
      const states = [...new Set(data.map(x => x.state))].sort();
      if (S.state && !states.includes(S.state)) S.state = '';
      const rows = data.filter(x => !S.state || x.state === S.state);
      const slice = (title, keys, pick, name) => {
        const l = keys.map(k => { const of = rows.filter(x => pick(x) === k); return { k, d:sum(of, 'dials'), c:sum(of, 'conversations') }; }).filter(x => x.d);
        const max = Math.max(0.01, ...l.map(x => Math.min(1, x.c / x.d)));
        return card(title, '', l.length ? l.map(x => '<div class="p-row l6-bar"><span>' + name(x.k) + ' <small>' + n0(x.d) + ' <span>dials</span></small></span>' + bar(Math.min(1, x.c / x.d), max) + '<b>' + pct(x.c, x.d) + '</b></div>').join('') : empty('No dials from a lead list in this period.'));
      };
      return '<div class="l6-form">' + sel('l6Days', 'Period', PERIODS, S.days) + sel('l6State', 'State', [['', 'All states']].concat(states.map(s => [s, s === '??' ? 'No state' : s])), S.state) + '</div>' +
        slice('By hour of the day', [...new Set(rows.map(x => x.hour))].sort((a, b) => a - b), x => x.hour, hourName) +
        slice('By day of the week', [1, 2, 3, 4, 5, 6, 7], x => x.dow, k => DAYS[k - 1]) +
        '<p class="p-hint">Answer rate is conversations for every dial, counted from taps made while calling a lead list. Times are New York time. Slots with few dials can mislead.</p>';
    }
    function funnel(){
      const rows = data.filter(x => (!S.rep || x.rep === S.rep) && (!S.client || x.client === S.client) && (!S.source || x.source === S.source));
      const by = {};
      rows.forEach(x => { const o = by[x[S.by]] = by[x[S.by]] || { dials:0, conversations:0, offers:0, appointments:0 }; Object.keys(o).forEach(k => { o[k] += Number(x[k] || 0); }); });
      const keys = Object.keys(by).sort((a, b) => by[b].appointments - by[a].appointments || by[b].dials - by[a].dials);
      const filter = (k, label, all) => sel('l6F_' + k, label, [['', all]].concat([...new Set(data.map(x => x[k]))].sort().map(v => [v, v])), S[k]);
      return '<div class="l6-form">' + sel('l6Days', 'Period', PERIODS, S.days) + sel('l6By', 'One row per', [['rep', 'Rep'], ['client', 'Client'], ['source', 'Lead source']], S.by) +
        filter('rep', 'Rep', 'All reps') + filter('client', 'Client', 'All clients') + filter('source', 'Lead source', 'All sources') + '</div>' +
        card('Funnel', '', keys.length ? table(['Name', 'Dials', 'Conversations', 'Offers', 'Appointments', 'Conversations per dial', 'Appointments per conversation'], keys.map(k => { const o = by[k]; return tr(['<b>' + esc(k) + '</b>', n0(o.dials), n0(o.conversations), n0(o.offers), n0(o.appointments), pct(o.conversations, o.dials), pct(o.appointments, o.conversations)]); })) : empty('No calls in this period.')) +
        '<p class="p-hint">Counted from call taps. The client is the one the rep works for now. Calls made without a lead list show as No source.</p>';
    }
    const draw = () => { body.innerHTML = nav + (tab === 'hours' ? hours() : funnel()); widths(body); };
    body.addEventListener('change', e => {
      const id = e.target.id, v = e.target.value;
      if (id === 'l6Days') { S.days = v; return load(); }
      if (id === 'l6State') S.state = v; else if (id === 'l6By') S.by = v; else if (id.startsWith('l6F_')) S[id.slice(4)] = v; else return;
      draw();
    });
    await load();
  } };

  // ---------- rule owner and notes (#automations) ----------
  async function rules(box){
    const [r, n] = await Promise.all([q(db().from('automation_rules').select('id,name').order('id')), q(db().from('automation_rule_notes').select('rule_id,owner,notes'))]);
    if (!box.isConnected) return;
    if (r.error || n.error) { box.innerHTML = '<p class="p-card p-empty">Rule notes could not load.</p>'; return; }
    const by = new Map((n.data || []).map(x => [x.rule_id, x]));
    box.innerHTML = card('Rule owners and notes', '', (r.data || []).length ? r.data.map(z => { const x = by.get(z.id) || {};
      return '<details class="l6-add"><summary><b>' + esc(z.name) + '</b>' + (x.owner ? ' <small>' + esc(x.owner) + '</small>' : '') + '</summary><form class="l6-form" data-l6-rule="' + z.id + '"><label class="l6-when"><span>Owner</span><input name="owner" maxlength="120" value="' + esc(x.owner || '') + '"></label><label class="l6-when l6-full"><span>Notes</span><textarea name="notes" rows="3" maxlength="4000">' + esc(x.notes || '') + '</textarea></label><button class="p-btn" type="submit">Save</button><span class="p-hint" role="status"></span></form></details>'; }).join('') : empty('No rules yet.'));
    box.onsubmit = async e => {
      e.preventDefault();
      const f = e.target, msg = f.querySelector('[role=status]');
      const x = await q(db().from('automation_rule_notes').upsert({ rule_id:+f.dataset.l6Rule, owner:f.elements.owner.value.trim() || null, notes:f.elements.notes.value.trim() || null, updated_at:new Date().toISOString() }));
      msg.textContent = ar(x.error ? 'Couldn’t save it. Try again.' : 'Saved.');
    };
  }

  // ---------- refund reasons (#sales) ----------
  const REASONS = [['price', 'Price'], ['content', 'Course content'], ['mistake', 'Bought by mistake'], ['technical', 'Technical problem'], ['no_time', 'No time'], ['other', 'Other']];
  const money = (cents, cur) => { try { return new Intl.NumberFormat('en-US', { style:'currency', currency:String(cur || 'usd').toUpperCase() }).format((+cents || 0) / 100); } catch (e) { return ((+cents || 0) / 100).toFixed(2) + ' ' + String(cur || ''); } };
  async function refunds(box){
    const [p, n] = await Promise.all([q(db().rpc('course_purchases_admin')), q(db().from('course_refund_notes').select('purchase_id,reason,note'))]);
    if (!box.isConnected) return;
    if (p.error || n.error) { box.innerHTML = '<p class="p-card p-empty">Refund reasons could not load.</p>'; return; }
    const by = new Map((n.data || []).map(x => [x.purchase_id, x]));
    const list = (p.data || []).filter(x => x.status === 'refunded' && !x.sandbox);
    const counts = () => REASONS.map(r => [r[1], list.filter(x => (by.get(x.id) || {}).reason === r[0]).length]).filter(c => c[1]).map(c => '<span>' + c[0] + '</span>: <b>' + c[1] + '</b>').join(' · ');
    box.innerHTML = card('Refunds and reasons', list.length ? String(list.length) : '', list.length ? '<p data-l6-counts>' + counts() + '</p>' + list.map(x => { const r = by.get(x.id) || {};
      return '<form class="p-row l6-row" data-l6-refund="' + x.id + '"><span class="l6-grow"><b>' + esc(x.name || x.email) + '</b><br><small>' + esc(money(x.amount, x.currency)) + (x.created_at ? ' · ' + esc(fmtDay(String(x.created_at).slice(0, 10), { month:'short', day:'numeric', year:'numeric' })) : '') + '</small></span><span class="l6-form">' +
        sel('l6R' + x.id, 'Reason', [['', 'Not set']].concat(REASONS), r.reason || '').replace('<select ', '<select name="reason" ') + '<label class="l6-when"><span>Note</span><input name="note" maxlength="1000" value="' + esc(r.note || '') + '"></label><button class="p-btn is-ghost" type="submit">Save</button><span class="p-hint" role="status"></span></span></form>'; }).join('') : empty('No refunds.'));
    box.onsubmit = async e => {
      e.preventDefault();
      const f = e.target, id = +f.dataset.l6Refund, reason = f.elements.reason.value, msg = f.querySelector('[role=status]');
      if (!reason) { msg.textContent = ar('Pick a reason.'); return; }
      const row = { purchase_id:id, reason, note:f.elements.note.value.trim() || null, updated_at:new Date().toISOString() };
      const x = await q(db().from('course_refund_notes').upsert(row));
      msg.textContent = ar(x.error ? 'Couldn’t save it. Try again.' : 'Saved.');
      if (!x.error) { by.set(id, row); box.querySelector('[data-l6-counts]').innerHTML = counts(); }
    };
  }

  // ---------- profile completeness (#talentme) ----------
  async function complete(box){
    const r = await q(db().rpc('talent_profile_mine'));
    if (!box.isConnected) return;
    if (r.error || !r.data) { box.innerHTML = ''; return; }
    const d = r.data, p = d.profile || {};
    const parts = [['Name to show', p.display_name], ['One line about you', p.headline], ['Where you work from', p.location], ['Hours you can work', p.hours], ['About you', p.about && String(p.about).length >= 80], ['A practice call to show', (p.sample_ids || []).length], ['Listed in the directory', p.listed]];
    const done = parts.filter(x => x[1]).length, score = Math.round(done / parts.length * 100);
    box.innerHTML = card('Profile completeness', '<span class="p-pill ' + (score === 100 ? 'is-ok' : 'is-plain') + '">' + score + '%</span>', '<div class="p-row l6-bar">' + bar(done, parts.length) + '</div>' +
      (score === 100 ? '<p>Your profile is complete.</p>' : '<p>Still missing:</p><ul>' + parts.filter(x => !x[1]).map(x => '<li>' + x[0] + '</li>').join('') + '</ul>') + '<p class="p-hint">Updates after you save. About you counts from 80 letters.</p>');
    widths(box);
  }

  // ---------- put each part on its page ----------
  const PAGES = { '#automations':[rules, isOwner], '#sales':[refunds, isOwner], '#talentme':[complete, () => true] };
  function place(){
    const page = PAGES[location.hash]; if (!page || !page[1]()) return;
    const view = document.querySelector('#pView:not([hidden]) #pViewBody'); if (!view || view.querySelector('.p-loading, .px-loading')) return;
    const wrap = view.querySelector('.p-wrap');
    if (!wrap || !wrap.children.length || wrap.querySelector('.l6-fourteen')) return;
    const box = document.createElement('div'); box.className = 'l6-fourteen'; wrap.appendChild(box); page[0](box);
  }
  let timer = 0;
  new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(place, 600); }).observe(document.body, { childList:true, subtree:true });
})();
