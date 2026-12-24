// Round AU8 (Dec 15 2026): three Admin boxes under "Flagged for you", Amr only.
// Reports: the automatic summaries (monthly Cash, Monday team learning, Monday course sales, unclear questions,
//   broken lesson links). Opening one marks it read, which clears the "new report" flag.
// Access end dates: pick a person, a course or tool and a day; that night (12:05 AM Cairo) the switch turns off by itself.
//   Learners get a note in their portal bell 7 days before a course ends. Nothing is emailed.
// Change log: every change to access, roles, certificates and pay, with who made it (read only; kept in public.audit_log).
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner } = PX;
  const db = () => T().db;
  const toast = t => { if (T().toast) T().toast(t); };
  const KEY_NAME = { course:'Acquisitions course', deals:'Deal CRM and calculators', learn:'Learning Hub', mkt:'Marketing course', psy:'Psychology course',
    dsp:'Dispositions course', own:'Own Deals course', cold:'Cold Calling course', lead:'Lead Management course', hts:'High-Ticket Sales course', voice:'Amr Voice Studio',
    live:'Live now', requests:'Missed-shift requests', team:'Everyone’s hours' };
  (window.EXTRA_COURSES || []).forEach(c => KEY_NAME[c.key] = c.switchName);   // Dec 2026 team courses (course-list.js)
  const ROLE_KEYS = { agent:['course', 'deals', 'learn'], manager:['course', 'deals', 'learn', 'live', 'requests', 'team'] };
  const FIELD = { access:'Extra access', not_given:'Access taken off', role:'Role', active:'Active', deals_until:'Deal CRM until', course:'Course', issued_on:'Issued',
    valid_until:'Valid until', renewed_on:'Renewed', revoked_at:'Revoked', revoked_note:'Revoke note', status:'Status', approved_at:'Approved', paid_at:'Paid',
    pay_day:'Pay day', pay:'Pay', bonuses:'Bonuses', commissions:'Commissions', deductions:'Deductions', net:'Net', paid_on:'Paid on', kind:'Type', amount:'Amount',
    reason:'Reason', key:'Switch', ends_on:'Ends on' };
  const WHAT = { insert:'Added', update:'Changed', delete:'Removed', set:'End date set' };
  const day = s => s ? new Date(String(s).length === 10 ? s + 'T12:00:00' : s).toLocaleDateString('en-US', { month:'short', day:'numeric' }) : '';
  const when = s => new Date(s).toLocaleString('en-US', { month:'short', day:'numeric', hour:'numeric', minute:'2-digit', timeZone:'Africa/Cairo' });
  const keysOf = m => {
    const s = new Set((ROLE_KEYS[m.role] || []).filter(k => !(m.not_given || []).includes(k)));
    (m.access || []).forEach(k => s.add(k)); s.delete('money');
    return [...s].filter(k => KEY_NAME[k]).sort();
  };
  const val = v => {
    if (v == null) return 'none';
    if (Array.isArray(v)) return v.length ? v.map(k => KEY_NAME[k] || k).join(', ') : 'none';
    if (typeof v === 'boolean') return v ? 'yes' : 'no';
    const s = String(v);
    return /^\d{4}-\d{2}-\d{2}/.test(s) ? day(s.slice(0, 10)) : s.length > 40 ? s.slice(0, 40) + '…' : s;
  };
  function change(r){
    const b = r.before || {}, a = r.after || {}, keys = [...new Set(Object.keys(b).concat(Object.keys(a)))];
    if (r.what === 'access_ends:set') return 'Access end date: ' + (KEY_NAME[a.key] || a.key) + ' on ' + day(a.ends_on);
    const op = WHAT[String(r.what).split(':')[1]] || 'Changed';
    if (op !== 'Changed') return op;
    return keys.map(k => (FIELD[k] || k) + ': ' + val(b[k]) + ' → ' + val(a[k])).join('; ');
  }

  async function box(d){
    if (!isOwner || !isOwner()) return '';
    const c = d || db();
    const [rep, ends, mem, log] = await Promise.all([
      safe(c.from('assistant_reports').select('kind,period,title,lines,made_at,seen_at').order('made_at', { ascending:false }).limit(8)),
      safe(c.from('access_ends').select('user_id,key,ends_on,warned_at').is('done_at', null).order('ends_on')),
      safe(c.from('members').select('user_id,name,role,access,not_given,active').order('name')),
      safe(c.from('audit_log').select('at,who,area,target_name,what,before,after').order('at', { ascending:false }).limit(50))]);
    if (rep.error && ends.error && log.error) return '';
    const people = (mem.data || []).filter(m => m.active), names = {};
    (mem.data || []).forEach(m => { names[m.user_id] = m.name; });
    const me = T().user && T().user.id;
    const reports = rep.data || [], unseen = reports.filter(r => !r.seen_at).length;
    let h = '<section aria-labelledby="au8H" id="au8Box"><h2 class="p-h2" id="au8H">Reports</h2>' +
      '<p class="p-hint">' + esc(!reports.length ? 'Monthly Cash, Monday team learning and course sales summaries show here.' : unseen ? unseen + (unseen === 1 ? ' new report. Open it to mark it read.' : ' new reports. Open one to mark it read.') : 'All read.') + '</p>';
    if (reports.length) h += '<div class="p-card au8-reports">' + reports.map(r =>
      '<details data-au8-rep="' + esc(r.kind) + '" data-au8-per="' + esc(r.period) + '"' + (r.seen_at ? '' : ' data-au8-new') + '><summary>' +
        (r.seen_at ? '' : '<span class="p-pill">New</span> ') + esc(r.title) + ' <span class="p-hint">' + esc(day(r.made_at)) + '</span></summary>' +
        '<table class="au8-lines"><tbody>' + (r.lines || []).map(l => '<tr><th scope="row">' + esc(l.label || '') + '</th><td>' + esc(l.value || '') + '</td><td class="p-hint">' + esc(l.note || '') + '</td></tr>').join('') + '</tbody></table></details>').join('') + '</div>';
    // Access end dates
    h += '<h2 class="p-h2" id="au8EndH">Access end dates</h2><p class="p-hint">The switch turns off by itself at the start of that day (Cairo time). Learners see a note in their bell 7 days before a course ends.</p>';
    const list = ends.data || [];
    h += '<div class="p-card">' + (list.length ? list.map(e => '<div class="p-wait-row"><span class="p-wait-txt">' + esc(names[e.user_id] || 'Someone') + ' · ' + esc(KEY_NAME[e.key] || e.key) + ' <span>ends ' + esc(day(e.ends_on)) + '</span></span>' +
        '<button type="button" class="p-btn is-ghost" data-au8-unend="' + esc(e.user_id) + '|' + esc(e.key) + '" aria-label="Remove the end date for ' + esc(names[e.user_id] || '') + ' ' + esc(KEY_NAME[e.key] || e.key) + '">Remove</button></div>').join('') : '<p class="p-empty">No end dates set.</p>') +
      '<form class="au8-endform" data-au8-endform><label>Person <select name="who" required><option value="">Choose</option>' + people.map(m => '<option value="' + esc(m.user_id) + '">' + esc(m.name) + '</option>').join('') + '</select></label>' +
      '<label>Switch <select name="key" required><option value="">Choose a person first</option></select></label>' +
      '<label>Ends on <input type="date" name="ends" required></label><button type="submit" class="p-btn">Set end date</button></form></div>';
    // Change log
    const rows = log.data || [];
    h += '<details class="p-card au8-log"><summary><strong>Change log</strong> <span class="p-hint">access, roles, certificates and pay · last ' + rows.length + ' changes</span></summary>' +
      (rows.length ? '<table class="au8-lines"><thead><tr><th scope="col">When</th><th scope="col">Who</th><th scope="col">What</th><th scope="col">Change</th></tr></thead><tbody>' + rows.map(r =>
        '<tr><td>' + esc(when(r.at)) + '</td><td>' + esc(!r.who ? 'Automatic' : r.who === me ? 'You' : names[r.who] || 'Someone') + '</td><td>' + esc(r.area + ' · ' + (r.target_name || '')) + '</td><td>' + esc(change(r)) + '</td></tr>').join('') + '</tbody></table>'
        : '<p class="p-empty">No changes recorded yet. Changes are kept from Dec 15, 2026.</p>') + '</details></section>';
    box.people = people;
    return h;
  }

  function wire(el, rerender){
    if (!el) return;
    el.querySelectorAll('details[data-au8-new]').forEach(dt => dt.addEventListener('toggle', async () => {
      if (!dt.open || !dt.hasAttribute('data-au8-new')) return;
      dt.removeAttribute('data-au8-new');
      const r = await safe(db().rpc('au8_report_seen', { p_kind:dt.dataset.au8Rep, p_period:dt.dataset.au8Per }));
      if (!r.error) { const p = dt.querySelector('summary .p-pill'); if (p) p.remove(); }
    }));
    const f = el.querySelector('[data-au8-endform]');
    if (f) {
      const fld = n => f.querySelector('[name="' + n + '"]');
      // a form will not let you set f.who when it has a control named who, so keep them in variables
      const who = fld('who'), key = fld('key'), ends = fld('ends');
      who.addEventListener('change', () => {
        const m = (box.people || []).find(x => x.user_id === who.value);
        key.innerHTML = m ? '<option value="">Choose</option>' + keysOf(m).map(k => '<option value="' + esc(k) + '">' + esc(KEY_NAME[k]) + '</option>').join('') : '<option value="">Choose a person first</option>';
      });
      f.addEventListener('submit', async ev => {
        ev.preventDefault();
        const b = f.querySelector('button'); b.disabled = true;
        const r = await safe(db().rpc('au8_access_end_set', { p_user:who.value, p_key:key.value, p_ends:ends.value }));
        b.disabled = false;
        if (r.error) { toast('Could not save the end date. Try again.'); return; }
        toast('End date saved'); if (rerender) rerender();
      });
    }
    el.querySelectorAll('[data-au8-unend]').forEach(b => b.addEventListener('click', async () => {
      const [u, k] = b.dataset.au8Unend.split('|'); b.disabled = true;
      const r = await safe(db().rpc('au8_access_end_set', { p_user:u, p_key:k, p_ends:null }));
      if (r.error) { b.disabled = false; toast('Could not remove it. Try again.'); return; }
      toast('End date removed'); if (rerender) rerender();
    }));
  }
  async function refresh(){
    const old = document.getElementById('au8Box'); if (!old) return;
    const html = await box(); if (!html) return;
    const t = document.createElement('div'); t.innerHTML = html;
    const fresh = t.firstElementChild; old.replaceWith(fresh); wire(fresh, refresh);
  }
  window.AU8Admin = { box, wire:el => wire(el, refresh) };
})();
