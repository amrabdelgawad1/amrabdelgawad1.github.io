// Round 40 (team people): T13 rep KPI dashboard (inside Team overview) and T10 rep profile (inside Person file).
//   T13  R40.kpi(host, people, db)            monthly dials, conversations, offers, appointments and conversion, per rep, 6 months
//   T10  R40.profile(host, id, name, db)      skills and languages (saved to rep_profiles), clients worked for, recent shifts
// Numbers come from portal_person_months (the same source as the person file) and from shifts. Pay is never shown here.
// Owner-only data: rep_profiles is protected by is_tracker_admin(). Nothing here sends a message or moves money.
(function(){
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
  const pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '–';
  const hm = s => { s = Math.round(Number(s) || 0); return Math.floor(s / 3600) + 'h ' + String(Math.floor(s % 3600 / 60)).padStart(2, '0') + 'm'; };
  const monthLabel = k => { const p = String(k).slice(0, 7).split('-'); return new Date(+p[0], +p[1] - 1, 1).toLocaleDateString('en-US', { month:'short', year:'numeric' }); };
  const num = v => Number(v) || 0;
  const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');

  // ---------- T13: rep KPI dashboard ----------
  async function kpi(host, people, db){
    if (!host || !people || !people.length) return;
    const card = document.createElement('section');
    card.className = 'p-card r40-kpi';
    card.setAttribute('aria-labelledby', 'r40KpiH');
    card.innerHTML = '<h3 id="r40KpiH">Rep KPI dashboard</h3><p class="p-hint">Last 6 months, month by month. Conversion: conversations per dial, offers and appointments per conversation. Bars show dials against the busiest month on this page.</p><p class="p-loading">Loading…</p>';
    host.appendChild(card);
    const data = await Promise.all(people.map(p => db.rpc('portal_person_months', { p_user:p.user_id, p_months:6 })
      .then(r => ({ p, months: Array.isArray(r.data) ? r.data : [], error: r.error }))
      .catch(() => ({ p, months: [], error: true }))));
    if (!card.isConnected) return;
    const max = Math.max(1, ...data.flatMap(d => d.months.map(m => num(m.dials))));
    const blocks = data.map(d => {
      const who = esc(d.p.name || 'Someone');
      if (d.error) return '<div class="r40-rep"><h4>' + who + '</h4><p class="p-hint">Couldn’t load their numbers. Refresh to try again.</p></div>';
      const rows = d.months.slice().sort((a, b) => String(b.month) < String(a.month) ? -1 : 1);
      if (!rows.length) return '<div class="r40-rep"><h4>' + who + '</h4><p class="p-hint">No numbers yet.</p></div>';
      return '<div class="r40-rep"><h4>' + who + '</h4><div class="p-tablewrap"><table class="p-table r40-kt"><thead><tr>' +
        '<th scope="col">Month</th><th scope="col">Dials</th><th scope="col">Conversations</th><th scope="col">Offers</th><th scope="col">Appointments</th><th scope="col">Conv. rate</th><th scope="col">Appt. rate</th></tr></thead><tbody>' +
        rows.map(m => '<tr><td>' + esc(monthLabel(m.month)) + '</td>' +
          '<td><span class="r40-bar" aria-hidden="true"><i style="width:' + Math.round(num(m.dials) / max * 100) + '%"></i></span>' + num(m.dials) + '</td>' +
          '<td>' + num(m.conversations) + '</td><td>' + num(m.offers) + '</td><td>' + num(m.appointments) + '</td>' +
          '<td>' + pct(num(m.conversations), num(m.dials)) + '</td><td>' + pct(num(m.appointments), num(m.conversations)) + '</td></tr>').join('') +
        '</tbody></table></div></div>';
    }).join('');
    card.innerHTML = '<h3 id="r40KpiH">Rep KPI dashboard</h3><p class="p-hint">Last 6 months, month by month. Conversion: conversations per dial, appointments per conversation. Bars show dials against the busiest month on this page.</p>' + blocks;
  }

  // ---------- T10: rep profile ----------
  async function profile(host, id, name, db){
    if (!host || !id) return;
    const section = document.createElement('section');
    section.className = 'p-card r40-prof';
    section.setAttribute('aria-labelledby', 'r40ProfH');
    section.innerHTML = '<h3 id="r40ProfH">Profile</h3><p class="p-loading">Loading…</p>';
    host.replaceChildren(section);
    const [pr, sh, co] = await Promise.all([
      db.from('rep_profiles').select('skills,languages').eq('user_id', id).maybeSingle(),
      db.from('shifts').select('id,shift_date,work_seconds,company_id,dials,conversations,offers,appointments').eq('user_id', id).order('shift_date', { ascending:false }).limit(400),
      db.from('companies').select('id,name')
    ]);
    if (!section.isConnected) return;
    const err = pr.error || sh.error || co.error;
    if (err) { section.innerHTML = '<h3 id="r40ProfH">Profile</h3><p class="p-empty">Couldn’t load the profile. Refresh to try again.</p>'; return; }
    const prof = pr.data || { skills:[], languages:[] };
    const coName = {}; (co.data || []).forEach(c => { coName[c.id] = c.name; });
    const shifts = sh.data || [];
    const clients = {};
    shifts.forEach(s => { const k = coName[s.company_id] || 'No client set'; clients[k] = (clients[k] || 0) + 1; });
    const clientRows = Object.entries(clients).sort((a, b) => b[1] - a[1]);
    const first = esc((name || 'them').split(' ')[0]);
    section.innerHTML = '<h3 id="r40ProfH">Profile</h3>' +
      '<div class="r40-prof-grid">' +
        '<form class="px-form" id="r40ProfForm" novalidate>' +
          '<label class="px-wide">Skills (comma separated)<input type="text" id="r40Skills" maxlength="900" value="' + esc((prof.skills || []).join(', ')) + '" placeholder="e.g. cold calling, objection handling"></label>' +
          '<label class="px-wide">Languages (comma separated)<input type="text" id="r40Langs" maxlength="300" value="' + esc((prof.languages || []).join(', ')) + '" placeholder="e.g. English, Arabic"></label>' +
          '<div class="wk-row px-wide"><button class="p-btn" type="submit">Save profile</button></div><p class="p-empty" id="r40ProfMsg" role="status"></p>' +
        '</form>' +
        '<div>' +
          '<h4>Clients ' + esc(first) + ' worked for</h4>' +
          (clientRows.length ? '<ul class="r40-list">' + clientRows.map(([k, n]) => '<li><b>' + esc(k) + '</b> · ' + plural(n, 'shift')).join('') + '</ul>' : '<p class="p-empty">No shifts yet.</p>') +
          '<h4>Recent shifts</h4>' +
          (shifts.length ? '<div class="p-tablewrap"><table class="p-table r40-kt"><thead><tr><th scope="col">Date</th><th scope="col">Client</th><th scope="col">Hours</th><th scope="col">Dials</th><th scope="col">Conv.</th><th scope="col">Offers</th><th scope="col">Appts</th></tr></thead><tbody>' +
            shifts.slice(0, 8).map(s => '<tr><td>' + esc(s.shift_date) + '</td><td>' + esc(coName[s.company_id] || '–') + '</td><td>' + hm(s.work_seconds) + '</td><td>' + num(s.dials) + '</td><td>' + num(s.conversations) + '</td><td>' + num(s.offers) + '</td><td>' + num(s.appointments) + '</td></tr>').join('') +
            '</tbody></table></div>' : '<p class="p-empty">No shifts yet.</p>') +
        '</div>' +
      '</div>';
    section.querySelector('#r40ProfForm').addEventListener('submit', async e => {
      e.preventDefault();
      const msg = section.querySelector('#r40ProfMsg');
      const list = v => [...new Set(v.split(',').map(s => s.trim()).filter(Boolean))];
      const skills = list(section.querySelector('#r40Skills').value).slice(0, 30);
      const languages = list(section.querySelector('#r40Langs').value).slice(0, 10);
      msg.textContent = 'Saving…';
      const x = await db.from('rep_profiles').upsert({ user_id:id, skills, languages, updated_at:new Date().toISOString() }, { onConflict:'user_id' });
      msg.textContent = x.error ? 'Couldn’t save. Try again.' : 'Saved.';
    });
  }

  window.R40 = { kpi, profile };
})();
