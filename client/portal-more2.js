// Client portal (lane 6 batch 17): schedule, scripts to approve, lead list upload, and a download of the appointment outcomes.
// Every read and write is a client_* database function that takes the company from the signed-in login.
// Loads after portal-more.js. Nothing is emailed or notified.
(function(){
  'use strict';
  const app = document.getElementById('cApp'), cfg = window.TRACKER_CONFIG || {};
  if (!app || !window.supabase || !cfg.supabaseUrl) return;
  const db = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const when = at => new Date(at).toLocaleString('en-US', { month:'short', day:'numeric', hour:'numeric', minute:'2-digit', hour12:true });
  const time = at => new Date(at).toLocaleTimeString('en-US', { hour:'numeric', minute:'2-digit', hour12:true });
  const dayName = at => new Date(at).toLocaleDateString('en-US', { weekday:'short', month:'short', day:'numeric' });
  const empty = t => '<p class="empty">' + t + '</p>';
  const ar = s => document.documentElement.lang === 'ar' && window.AppLang && window.AppLang.AR[s] || s;
  const OUT = { booked:'Booked', held:'Took place', no_show:'No show', rescheduled:'Rescheduled', cancelled:'Cancelled', deal:'Became a deal' };
  const LS = { new:'Received', in_use:'Being called', done:'Done' };
  const SS = { pending:'Waiting for you', approved:'Approved', changes:'Changes asked' };
  const TABS = [['schedule', 'Rep schedule'], ['scripts', 'Scripts'], ['leads', 'Lead lists']];
  let started = false;
  const failed = el => { el.innerHTML = empty('Couldn’t load this. Please refresh.'); };
  const note = (root, s) => { const m = root.querySelector('[role=status]'); if (m) m.textContent = ar(s); };

  function build(){
    if (started || app.hidden) return; started = true;
    const nav = app.querySelector('.tabs'), foot = app.querySelector('.foot');
    TABS.forEach(([id, label]) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'tab'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', 'false'); b.dataset.extra = id; b.textContent = label; nav.appendChild(b);
      const p = document.createElement('section'); p.dataset.pane = id; p.hidden = true; app.insertBefore(p, foot);
    });
    nav.addEventListener('click', e => {
      const b = e.target.closest('.tab'); if (!b || !b.dataset.extra) return;
      nav.querySelectorAll('.tab').forEach(t => t.setAttribute('aria-selected', String(t === b)));
      app.querySelectorAll('[data-pane]').forEach(p => p.hidden = p.dataset.pane !== b.dataset.extra);
      load[b.dataset.extra](app.querySelector('[data-pane="' + b.dataset.extra + '"]'));
    });
    const appts = app.querySelector('[data-pane="appts"]');
    if (appts) new MutationObserver(() => exportButton(appts)).observe(appts, { childList:true });
  }

  // ---------- appointment outcomes as a CSV file ----------
  const cell = v => { let s = String(v == null ? '' : v); if (/^\s*[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  function exportButton(el){
    if (!el.querySelector('article') || el.querySelector('.more-export')) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ghost more-export'; b.textContent = 'Download as a spreadsheet (CSV)';
    el.prepend(b);
    b.onclick = async () => {
      const r = await db.rpc('client_appointments'); if (r.error) { b.textContent = 'Couldn’t open it. Try again'; return; }
      const rows = [['Date', 'Who or what', 'Outcome', 'Note']].concat((r.data || []).map(a => [new Date(a.at).toLocaleString('en-US', { year:'numeric', month:'short', day:'numeric', hour:'numeric', minute:'2-digit', hour12:true }), a.label, OUT[a.outcome] || a.outcome, a.note]));
      const a = document.createElement('a'), url = URL.createObjectURL(new Blob(['\ufeff' + rows.map(x => x.map(cell).join(',')).join('\r\n')], { type:'text/csv;charset=utf-8' }));
      a.href = url; a.download = 'appointment-outcomes.csv'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
    };
  }

  // ---------- call results for the lists shared with this company ----------
  async function resultsButton(el){
    const r = await db.rpc('client_lead_results');
    if (r.error || !(r.data || []).length || el.querySelector('.more-results')) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ghost more-results'; b.textContent = 'Download call results (CSV)';
    el.prepend(b);
    b.onclick = () => {
      const rows = [['List', 'Name', 'Address', 'City', 'State', 'ZIP', 'Outcome']].concat(r.data.map(x => [x.list, x.name, x.address, x.city, x.state, x.zip, x.outcome]));
      const a = document.createElement('a'), url = URL.createObjectURL(new Blob(['\ufeff' + rows.map(x => x.map(cell).join(',')).join('\r\n')], { type:'text/csv;charset=utf-8' }));
      a.href = url; a.download = 'call-results.csv'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
    };
  }

  const load = {
    async schedule(el){
      const r = await db.rpc('client_schedule'); if (r.error) return failed(el);
      el.innerHTML = '<p class="muted">Scheduled shifts for the next 14 days. Plans can change.</p>' + ((r.data || []).length ? r.data.map(s => '<article class="inv"><div class="inv-head"><b data-no-ar>' + esc(s.rep) + '</b><span class="pill">' + esc(dayName(s.start)) + '</span></div><p class="muted small">' + esc(time(s.start) + ' to ' + time(s.end)) + '</p></article>').join('') : empty('Nothing is scheduled yet.'));
    },
    async scripts(el){
      const r = await db.rpc('client_scripts'); if (r.error) return failed(el);
      const list = r.data || [];
      el.innerHTML = list.length ? list.map(s => '<article class="inv"><div class="inv-head"><b dir="auto" data-no-ar>' + esc(s.title) + '</b><span class="pill' + (s.status === 'approved' ? ' ok' : '') + '">' + SS[s.status] + '</span></div><p class="more-text" dir="auto" data-no-ar>' + esc(s.body) + '</p>' +
        (s.status === 'pending' ? '<form class="more-form" data-id="' + s.id + '" data-v="' + s.version + '"><label>What should change? (needed only to ask for changes)<textarea name="comment" rows="2" maxlength="2000" dir="auto"></textarea></label><button type="submit" class="btn" value="ok">Approve</button><button type="submit" class="btn ghost" value="no">Ask for changes</button><p class="muted small" role="status"></p></form>'
          : '<p class="muted small">' + (s.decided_by ? '<bdi data-no-ar>' + esc(s.decided_by) + '</bdi> · ' : '') + (s.decided_at ? esc(when(s.decided_at)) : '') + '</p>' + (s.comment ? '<p class="more-text" dir="auto" data-no-ar>' + esc(s.comment) + '</p>' : '')) + '</article>').join('') : empty('No scripts to review yet.');
      el.querySelectorAll('form').forEach(form => form.onsubmit = async e => {
        e.preventDefault();
        const yes = !e.submitter || e.submitter.value === 'ok', comment = form.elements.comment.value.trim();
        if (!yes && !comment) return note(form, 'Write what should change first.');
        const x = await db.rpc('client_script_decide', { p_id:+form.dataset.id, p_version:+form.dataset.v, p_ok:yes, p_comment:comment || null });
        if (x.error) { if (x.error.code === 'P0002') { await load.scripts(el); el.insertAdjacentHTML('afterbegin', '<p class="muted" role="status">This script changed. Please read it again.</p>'); return; } return note(form, 'Couldn’t send it. Please try again later.'); }
        load.scripts(el);
      });
    },
    async leads(el){
      const r = await db.rpc('client_leads_list'); if (r.error) return failed(el);
      el.innerHTML = '<form class="more-form"><label>Lead list (a CSV file with a header row, up to 400 KB)<input type="file" name="file" accept=".csv,text/csv" required></label><button type="submit" class="btn">Upload</button><p class="muted small" role="status"></p></form>' +
        ((r.data || []).length ? r.data.map(u => '<article class="inv"><div class="inv-head"><b dir="auto" data-no-ar>' + esc(u.name) + '</b><span class="pill' + (u.status === 'done' ? ' ok' : '') + '">' + (LS[u.status] || '') + '</span></div><p class="muted small">' + u.rows + ' <span>rows</span> · ' + esc(when(u.at)) + '</p></article>').join('') : empty('No lists uploaded yet.'));
      const form = el.querySelector('form');
      resultsButton(el);
      form.onsubmit = async e => {
        e.preventDefault();
        const file = form.elements.file.files[0], b = form.querySelector('button'); if (!file) return;
        if (!/\.csv$/i.test(file.name)) return note(form, 'Please choose a CSV file.');
        if (file.size > 400000) return note(form, 'That file is too big. Please split it.');
        b.disabled = true;
        const text = await file.text();
        if (!text.trim() || text.includes('\u0000')) { b.disabled = false; return note(form, 'Please choose a CSV file.'); }
        const x = await db.rpc('client_leads_upload', { p_name:file.name.slice(0, 200), p_csv:text });
        if (x.error) { b.disabled = false; return note(form, x.error.code === '54000' ? 'You have reached the number of lists we keep. Please ask Amr to clear old ones.' : 'Couldn’t send it. Please try again later.'); }
        load.leads(el);
      };
    }
  };

  new MutationObserver(build).observe(app, { attributes:true, attributeFilter:['hidden'] });
  build();
})();
