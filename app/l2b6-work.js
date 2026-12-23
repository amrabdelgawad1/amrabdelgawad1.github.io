// Lane 2 batch 6, no database changes: handbook search that knows other words for the same thing, starter checklists
// templates for a new deal, client or rep on #tasks, and a health report for each lead list on #lists.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner, fmtDay, num, card, empty, table } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const toast = t => { if (T().toast) T().toast(t); };
  const wrap = (name, after) => { const v = V[name]; if (!v) return; V[name] = Object.assign({}, v, { async open(el, ok){ await v.open.call(this, el, ok); if (!ok || ok()) await after(el, ok || (() => true)); } }); };

  // ---------- handbook search with synonyms ----------
  // one group per string: words split by commas, underscores for spaces
  const SAME = [
    'time_off,leave,vacation,holiday,day_off,pto,إجازة,اجازة',
    'pay,salary,payroll,wage,payment,راتب,أجر',
    'shift,hours,schedule,وردية,مواعيد',
    'call,dial,phone,مكالمة,اتصال',
    'seller,lead,prospect,owner_of_the_property,بائع',
    'bonus,commission,incentive,عمولة,مكافأة',
    'late,attendance,absence,absent,sick,تأخير,غياب',
    'resign,quit,notice,offboarding,leaving,استقالة',
    'rule,policy,guideline,قاعدة,سياسة',
    'training,course,onboarding,learning,تدريب',
    'password,sign_in,login,log_in,كلمة_المرور',
    'do_not_call,dnc,opt_out,stop_list'
  ].map(g => g.split(',').map(w => w.replace(/_/g, ' ')));
  // every form of what was typed: the words themselves plus the others in any group it names
  function forms(q){
    const out = [q];
    SAME.forEach(g => g.forEach(w => { if (q.includes(w)) g.forEach(o => { if (o !== w) out.push(q.split(w).join(o)); }); }));
    return out;
  }
  wrap('handbook', async (el, ok) => {
    const body = el.querySelector('.px-body'); if (!body) return;
    const r = await safe(db().from('handbook_pages').select('id,title,body'));
    if (!ok() || r.error) return;
    const text = new Map((r.data || []).map(p => [p.id, (p.title + ' ' + p.body).toLowerCase()]));
    body.addEventListener('input', e => {
      if (e.target.id !== 'hbFind') return;
      const q = e.target.value.trim().toLowerCase(), all = q ? forms(q) : [];
      body.querySelectorAll('.wk-hb-link[data-hb]').forEach(a => { const t = text.get(+a.dataset.hb) || a.textContent.toLowerCase(); a.hidden = !!q && !all.some(w => t.includes(w)); });
    });
  });

  // ---------- starter checklists ----------
  const STARTERS = [
    ['New deal', [[0, 'Confirm the seller’s name, phone and the property address'], [0, 'Write down motivation, timeline, condition and price'], [1, 'Check county records for owner and taxes'], [1, 'Run comps and set the highest offer'], [2, 'Make the offer and book the follow-up'], [7, 'Follow up and update the deal stage']]],
    ['New client', [[0, 'Add the client and the bill rate'], [0, 'Agree on goals, hours and how to report'], [1, 'Get access to their lists and tools'], [1, 'Assign reps and set up their channel'], [2, 'Send the first daily report'], [7, 'Hold the first weekly check-in']]],
    ['New rep', [[0, 'Send the invite and check they can sign in'], [0, 'Share the handbook and ask them to read it'], [1, 'Calling rules quiz and script practice'], [2, 'Listen to their first calls together'], [5, 'First review and set daily targets'], [14, 'Two week check-in']]]
  ];
  // saved as ordinary task templates (the steps become subtasks), so they show under "Start from a template"
  wrap('tasks', async (el, ok) => {
    if (!isOwner()) return;
    const w = el.querySelector('.p-wrap'); if (!w) return;
    const r = await safe(db().from('portal_task_templates').select('name'));
    if (!ok() || r.error) return;
    const AR = document.documentElement.dir === 'rtl' && window.AppLang && window.AppLang.AR, tr = t => (AR && AR[t]) || t;
    const have = new Set((r.data || []).map(x => x.name.trim().toLowerCase()));
    const missing = STARTERS.filter(s => !have.has(tr(s[0]).toLowerCase()));
    if (!missing.length) return;
    const bar = document.createElement('div'); bar.className = 'px-tools'; bar.classList.add('l2x');
    bar.innerHTML = '<span class="p-hint">Add a ready checklist template</span>' + missing.map(s => '<button type="button" class="p-btn is-ghost" data-starter="' + STARTERS.indexOf(s) + '">' + esc(s[0]) + '</button>').join('');
    w.appendChild(bar);
    bar.onclick = async e => {
      const b = e.target.closest('[data-starter]'); if (!b) return;
      b.disabled = true;
      const s = STARTERS[+b.dataset.starter];
      const x = await safe(db().from('portal_task_templates').insert({ name:tr(s[0]), body:{ title:tr(s[0]), priority:'normal', subtasks:s[1].map(st => ({ title:tr(st[1]), due_in:st[0] })) } }));
      if (x.error) { b.disabled = false; return toast('Couldn’t save that. Try again.'); }
      toast('Template added. Pick it in a new task.'); V.tasks.open(el, ok);
    };
  });

  // ---------- lead list health, progress, results, age and resting ----------
  const TALKED = ['Callback', 'Not interested', 'Interested', 'Appointment set'];
  const pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '-';
  function summary(rows){
    const s = { total:rows.length, usable:0, worked:0, talked:0, appts:0, wrong:0, dnc:0, dup:0, resting:0, never:0, age:0, next:'' };
    rows.forEach(x => {
      if (x.dup) s.dup++;
      if (x.dnc) s.dnc++;
      if (x.outcome === 'Wrong number') s.wrong++;
      const worked = !!x.outcome || x.no_answers > 0 || !!x.recycle_on;
      if (worked) s.worked++;
      if (TALKED.includes(x.outcome)) s.talked++;
      if (x.outcome === 'Appointment set') s.appts++;
      if (x.recycle_on) { s.resting++; if (!s.next || x.recycle_on < s.next) s.next = x.recycle_on; }
      if (!x.dnc && !x.dup) { s.usable++; if (!worked) s.never++; }
      s.age += (Date.now() - new Date(x.created_at)) / 864e5;
    });
    s.age = s.total ? Math.round(s.age / s.total) : 0;
    s.called = Math.max(0, s.usable - s.never);
    // health: how often a call reaches someone, taken down for wrong numbers, do-not-call hits and duplicates
    s.score = s.worked ? Math.max(0, Math.min(100, Math.round(100 * (0.5 + s.talked / s.worked) - 100 * (s.wrong / s.worked) - 50 * ((s.dnc + s.dup) / s.total)))) : null;
    return s;
  }
  function listReport(l, s){
    const word = s.score == null ? 'Not called yet' : s.score >= 70 ? 'Good' : s.score >= 45 ? 'Fair' : 'Poor';
    return '<article class="l2x-list"><h3 dir="auto">' + esc(l.name) + '</h3>' +
      '<p><b>' + (s.score == null ? '-' : s.score) + '</b> <span>' + word + '</span></p>' +
      '<div class="l2x-bar" role="progressbar" aria-label="How much is called" aria-valuemin="0" aria-valuemax="' + s.usable + '" aria-valuenow="' + s.called + '"><i style="width:' + (s.usable ? Math.round(s.called / s.usable * 100) : 0) + '%"></i></div>' +
      '<p class="p-hint">' + num(s.called) + ' of ' + num(s.usable) + ' called</p>' +
      table(['What', 'Count', 'Share'], [['Reached someone', s.talked, pct(s.talked, s.worked)], ['Appointments', s.appts, pct(s.appts, s.talked)], ['Wrong numbers', s.wrong, pct(s.wrong, s.worked)], ['Do not call', s.dnc, pct(s.dnc, s.total)], ['Duplicates', s.dup, pct(s.dup, s.total)], ['Resting', s.resting, pct(s.resting, s.total)]]
        .map(x => '<tr><td>' + x[0] + '</td><td>' + num(x[1]) + '</td><td>' + x[2] + '</td></tr>')) +
      '<p class="p-hint">' + num(s.age) + ' days old on average' + (s.next ? ' · next lead comes back ' + esc(fmtDay(s.next)) : '') + '</p>' +
      (s.worked >= 20 && s.wrong / s.worked >= 0.15 ? '<p class="p-hint l2x-warn">Many wrong numbers. Skip trace this list again before calling more.</p>' : '') + '</article>';
  }
  wrap('lists', async (el, ok) => {
    const w = el.querySelector('.p-wrap'); if (!w) return;
    const host = document.createElement('details'); host.className = 'p-card'; host.classList.add('l2x');
    host.innerHTML = '<summary>List health and results</summary><div data-out></div>';
    w.appendChild(host);
    let done = false;
    host.addEventListener('toggle', async () => {
      if (!host.open || done) return; done = true;
      const out = host.querySelector('[data-out]'); out.innerHTML = '<p class="p-hint">Counting…</p>';
      const lists = await safe(db().from('lead_lists').select('id,name,active').order('created_at', { ascending:false }));
      let rows = [], bad = !!lists.error, short = false;
      for (let from = 0; !bad; from += 1000) {
        const x = await safe(db().from('lead_records').select('list_id,outcome,dnc,dup,no_answers,recycle_on,created_at').order('id').range(from, from + 999));
        if (x.error) { bad = true; break; }
        rows = rows.concat(x.data || []);
        if (!x.data || x.data.length < 1000) break;
        if (rows.length >= 30000) { short = true; break; }
      }
      if (!ok()) return;
      if (bad) { done = false; out.innerHTML = empty('Couldn’t load the report.'); return; }
      const by = {}; rows.forEach(x => (by[x.list_id] = by[x.list_id] || []).push(x));
      const shown = (lists.data || []).filter(l => by[l.id]);
      out.innerHTML = (short ? '<p class="p-hint">Only the first 30,000 records are counted.</p>' : '') + (shown.length ? '<div class="l2x-grid">' + shown.map(l => listReport(l, summary(by[l.id]))).join('') + '</div>' +
        '<p class="p-hint">The score starts at 50, rises with the share of called leads where someone answered, and falls with wrong numbers, do-not-call hits and duplicates.</p>' : empty('No records yet.'));
    });
  });
})();
