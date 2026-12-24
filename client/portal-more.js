// Client portal, added tabs (lane 6 batch 16): appointments, messages, support tickets, and the quarterly survey.
// Every read and write is a client_* database function that takes the company from the signed-in login,
// so this page never names a company and cannot reach another client's data. Nothing is emailed or notified.
(function(){
  'use strict';
  const app = document.getElementById('cApp'), cfg = window.TRACKER_CONFIG || {};
  if (!app || !window.supabase || !cfg.supabaseUrl) return;
  const db = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const when = at => new Date(at).toLocaleString('en-US', { month:'short', day:'numeric', hour:'numeric', minute:'2-digit', hour12:true });
  const empty = t => '<p class="empty">' + t + '</p>';
  const ar = s => document.documentElement.lang === 'ar' && window.AppLang && window.AppLang.AR[s] || s;
  const OUT = { booked:'Booked', held:'Took place', no_show:'No show', rescheduled:'Rescheduled', cancelled:'Cancelled', deal:'Became a deal' };
  const TS = { open:'Waiting for reply', answered:'Answered', closed:'Closed' };
  const TABS = [['appts', 'Appointments'], ['messages', 'Messages'], ['support', 'Support']];
  let started = false;

  function build(){
    if (started || app.hidden) return; started = true;
    const nav = app.querySelector('.tabs'), foot = app.querySelector('.foot');
    TABS.forEach(([id, label]) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'tab'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', 'false'); b.dataset.more = id; b.textContent = label; nav.appendChild(b);
      const p = document.createElement('section'); p.dataset.pane = id; p.hidden = true; app.insertBefore(p, foot);
    });
    nav.addEventListener('click', e => {
      const b = e.target.closest('.tab'); if (!b) return;
      nav.querySelectorAll('.tab').forEach(t => t.setAttribute('aria-selected', String(t === b)));
      app.querySelectorAll('[data-pane]').forEach(p => p.hidden = p.dataset.pane !== (b.dataset.more || b.dataset.tab));
      if (b.dataset.more) load[b.dataset.more](app.querySelector('[data-pane="' + b.dataset.more + '"]'));
    });
    survey(nav);
  }

  const failed = el => { el.innerHTML = empty('Couldn’t load this. Please refresh.'); };
  const load = {
    async appts(el){
      const r = await db.rpc('client_appointments'); if (r.error) return failed(el);
      el.innerHTML = (r.data || []).length ? r.data.map(a => '<article class="inv"><div class="inv-head"><b dir="auto" data-no-ar>' + esc(a.label) + '</b><span class="pill' + (a.outcome === 'held' || a.outcome === 'deal' ? ' ok' : '') + '">' + esc(OUT[a.outcome] || a.outcome) + '</span></div><p class="muted small">' + esc(when(a.at)) + '</p>' + (a.note ? '<p class="more-text" dir="auto" data-no-ar>' + esc(a.note) + '</p>' : '') + '</article>').join('') : empty('No appointments listed yet.');
    },
    async messages(el){
      const r = await db.rpc('client_msg_list'); if (r.error) return failed(el);
      el.innerHTML = ((r.data || []).length ? r.data.map(m => '<div class="bubble' + (m.mine ? ' is-mine' : '') + '"><span class="muted small">' + (m.mine ? '<bdi data-no-ar>' + esc(m.author || '') + '</bdi>' : 'Amr') + ' · ' + esc(when(m.at)) + '</span><p class="more-text" dir="auto" data-no-ar>' + esc(m.body) + '</p></div>').join('') : empty('No messages yet.')) +
        '<form class="more-form"><label>Message<textarea name="body" rows="3" maxlength="4000" dir="auto" required></textarea></label><button type="submit" class="btn">Send</button><p class="muted small" role="status"></p></form>';
      el.querySelector('form').onsubmit = e => send(e, el, f => f.body.value.trim() && db.rpc('client_msg_send', { p_body:f.body.value.trim() }), 'messages');
    },
    async support(el){
      const r = await db.rpc('client_ticket_list'); if (r.error) return failed(el);
      el.innerHTML = '<form class="more-form"><label>Subject<input name="subject" maxlength="200" dir="auto" required></label><label>What do you need?<textarea name="body" rows="3" maxlength="4000" dir="auto" required></textarea></label><button type="submit" class="btn">Open a ticket</button><p class="muted small" role="status"></p></form>' +
        ((r.data || []).length ? r.data.map(t => '<article class="inv"><div class="inv-head"><b dir="auto" data-no-ar>' + esc(t.subject) + '</b><span class="pill' + (t.status === 'answered' ? ' ok' : '') + '">' + esc(TS[t.status] || t.status) + '</span></div><p class="muted small">' + esc(when(t.at)) + '</p><p class="more-text" dir="auto" data-no-ar>' + esc(t.body) + '</p>' + (t.reply ? '<p><b>Reply</b></p><p class="more-text" dir="auto" data-no-ar>' + esc(t.reply) + '</p>' : '') + '</article>').join('') : empty('No tickets yet.'));
      el.querySelector('form').onsubmit = e => send(e, el, f => f.subject.value.trim() && f.body.value.trim() && db.rpc('client_ticket_open', { p_subject:f.subject.value.trim(), p_body:f.body.value.trim() }), 'support');
    }
  };
  async function send(e, el, run, tab){
    e.preventDefault();
    const form = e.target, btn = form.querySelector('[type=submit]'), note = form.querySelector('[role=status]');
    btn.disabled = true;
    const p = run(form.elements); if (!p) { btn.disabled = false; return; }
    const r = await p;
    if (r.error) { btn.disabled = false; note.textContent = ar('Couldn’t send it. Please try again later.'); return; }
    load[tab](el);
  }

  async function survey(nav){
    const r = await db.rpc('client_nps_due'); if (r.error || r.data !== true) return;
    const box = document.createElement('form'); box.className = 'card more-form';
    box.innerHTML = '<label>How likely are you to recommend this service to another business? (0 is not at all, 10 is certainly)<select name="score" required><option value="">Choose</option>' + Array.from({ length:11 }, (_, i) => '<option value="' + i + '">' + i + '</option>').join('') + '</select></label><label>Anything to add? (optional)<textarea name="comment" rows="2" maxlength="2000" dir="auto"></textarea></label><button type="submit" class="btn">Send my answer</button><p class="muted small" role="status"></p>';
    nav.before(box);
    box.onsubmit = async e => {
      e.preventDefault(); const f = box.elements; if (f.score.value === '') return;
      const x = await db.rpc('client_nps_answer', { p_score:+f.score.value, p_comment:f.comment.value.trim() || null });
      if (x.error) { box.querySelector('[role=status]').textContent = ar('Couldn’t send it. Please try again later.'); return; }
      box.innerHTML = '<p>Thank you for your answer.</p>';
    };
  }

  new MutationObserver(build).observe(app, { attributes:true, attributeFilter:['hidden'] });
  build();
})();
