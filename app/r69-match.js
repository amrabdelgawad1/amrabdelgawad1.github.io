// Plan Round 69, item O9 of the Portal Master Feature Plan (Dec 8 2026): rep matching. Amr only.
//   #repmatch   Clients › Rep matching: type a niche and the hours a week (or pick a client) and see every active rep
//               ranked out of 100 with the reasons: niche fit (skills in Person files and hours already worked for clients
//               in that niche), free hours, call scores and attendance. The client page (#clients/ID) shows the top picks.
//   It only suggests. Placing a rep with a client is still done in Invite and access › Works for.
// Database (talents-database migration round69_rep_match): client_details.niche, rep_match().
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, $, esc, safe, isOwner, num, card, empty, failed, pill, f, opt, table, tr, say } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const ownerOnly = el => { if (isOwner()) return false; el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return true; };
  const hashParts = () => location.hash.slice(1).split('/');

  function reasons(r, niche){
    const out = [];
    if (niche) {
      if (r.skill_hit) out.push('Has “' + niche + '” in their skills');
      if (r.niche_hours > 0) out.push(num(r.niche_hours) + ' hours on ' + niche + ' clients in the last 6 months');
      if (!r.skill_hit && !(r.niche_hours > 0)) out.push('No ' + niche + ' experience on record');
    } else out.push('No niche given, so niche counts the same for everyone');
    out.push(r.set_hours ? num(r.free_hours) + ' free hours a week' : 'About ' + num(r.free_hours) + ' free hours a week (no availability set, 40 assumed)');
    out.push(r.calls != null ? 'Call score ' + num(r.calls) + ' of 50' : 'No scored calls in 90 days');
    out.push(r.attendance != null ? 'Attendance ' + r.attendance + ' of 100' : 'No scheduled shifts in 30 days');
    return out;
  }
  const scorePill = s => pill(s + ' / 100', s >= 70 ? 'ok' : s >= 50 ? 'warn' : 'plain');
  function rows(list, niche){
    return list.map(r => tr(['<b>' + esc(r.name) + '</b>' + (r.on_client ? '<small class="r19-sub">' + esc('Already on this client') + '</small>' : ''), scorePill(r.score),
      esc(num(r.parts.niche) + ' / 35'), esc(num(r.parts.free) + ' / 25'), esc(num(r.parts.calls) + ' / 25'), esc(num(r.parts.attendance) + ' / 15'),
      '<ul class="r69-why">' + reasons(r, niche).map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>']));
  }
  const HEAD = ['Rep', 'Match', 'Niche', 'Free hours', 'Call scores', 'Attendance', 'Why'];

  V.repmatch = { title:'Rep matching', sec:'owner', async open(el, ok){
    if (ownerOnly(el)) return;
    const body = PX.page(el, 'Clients', 'Rep matching', 'Suggests reps for a new client by niche, free hours, call scores and attendance. It only suggests; place a rep in Invite and access › Works for. Add skills in Person files and availability in Schedule to make it sharper.');
    const S = { co:+hashParts()[1] || '', niche:'', hours:'' };
    const c = await safe(db().from('companies').select('id,name').order('name')), d = await safe(db().from('client_details').select('company_id,niche,hours_week'));
    if (!ok()) return;
    const cos = c.data || [], det = {}; (d.data || []).forEach(x => det[x.company_id] = x);
    if (S.co && det[S.co]) { S.niche = det[S.co].niche || ''; S.hours = det[S.co].hours_week == null ? '' : det[S.co].hours_week; }
    body.innerHTML = card('Who fits', '', '<form class="px-form r20-row" id="r69Form" novalidate>' +
        f('Client (optional)', '<select id="r69Co">' + opt('', 'A new client') + cos.map(x => opt(x.id, x.name, +S.co === x.id)).join('') + '</select>') +
        f('Niche', '<input type="text" id="r69Niche" maxlength="80" value="' + esc(S.niche) + '" placeholder="e.g. Land, Solar, Healthcare">') +
        f('Hours a week they need', '<input type="number" id="r69Hours" min="0" step="1" value="' + esc(S.hours) + '">') +
        '<div class="px-tools px-wide"><button type="submit" class="p-btn">Find reps</button><span class="p-hint" id="r69Msg" role="status"></span></div></form>') +
      '<div id="r69Out"></div>';
    async function run(){
      const out = $('r69Out'); out.innerHTML = '<p class="p-hint">Working it out…</p>';
      const co = +$('r69Co').value || null, niche = $('r69Niche').value.trim(), h = $('r69Hours').value;
      const r = await safe(db().rpc('rep_match', { p_company:co, p_niche:niche || null, p_hours:h === '' ? null : +h }));
      if (!ok()) return;
      if (r.error) { out.innerHTML = failed(r.error); return; }
      const list = (r.data || {}).reps || [];
      out.innerHTML = card('Suggested reps', (r.data.niche ? 'niche: ' + r.data.niche : 'no niche') + (r.data.hours ? ' · ' + r.data.hours + ' hours a week' : ''),
        list.length ? table(HEAD, rows(list, r.data.niche)) : empty('No active reps.'));
    }
    $('r69Co').addEventListener('change', e => { const x = det[+e.target.value]; if (x) { $('r69Niche').value = x.niche || ''; $('r69Hours').value = x.hours_week == null ? '' : x.hours_week; } history.replaceState(null, '', '#repmatch' + (e.target.value ? '/' + e.target.value : '')); });
    $('r69Form').addEventListener('submit', e => { e.preventDefault(); say('r69Msg', ''); run(); });
    run();
  }};

  // the top picks on a client's page (p20-clients.js calls this)
  window.R69 = {
    async clientCards(c){
      const r = await safe(db().rpc('rep_match', { p_company:c.id, p_niche:null, p_hours:null }));
      if (r.error) return '';
      const list = ((r.data || {}).reps || []).filter(x => !x.on_client).slice(0, 3);
      return card('Suggested reps', '<a class="p-btn is-ghost" href="#repmatch/' + c.id + '">See all</a>',
        (r.data.niche ? '' : '<p class="p-hint">Add a niche to this client to rank reps by experience too.</p>') +
        (list.length ? table(HEAD, rows(list, r.data.niche)) : empty('Every active rep is already on this client.')));
    }
  };
})();
