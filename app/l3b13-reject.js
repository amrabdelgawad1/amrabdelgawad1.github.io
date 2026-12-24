// Lane 3 batch 13: rejection emails (#rejectmails, Amr only). Off until he switches it on.
// The database queues an email when an application moves to Rejected while the switch is on, and sends it after the delay.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, card, empty, failed, pill, f, errText } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const when = at => new Intl.DateTimeFormat('en-US', { timeZone:'Africa/Cairo', month:'short', day:'numeric', hour:'numeric', minute:'2-digit', hour12:true }).format(new Date(at));
  const STATE = { sent:['Handed to the mail service', 'ok'], cancelled:['Cancelled', 'plain'], skipped:['Skipped', 'plain'] };

  V.rejectmails = { title:'Rejection emails', sec:'owner', async open(el, ok){
    const body = PX.page(el, 'People', 'Rejection emails', 'A short, kind email to applicants you reject. You read the wording and switch it on.');
    const [s, q] = await Promise.all([safe(db().from('reject_mail_settings').select('*').eq('id', 1).maybeSingle()),
      safe(db().from('reject_mails').select('app_id,status,queued_at,send_at,done_at,job_applications(name,email)').order('queued_at', { ascending:false }).limit(200))]);
    if (!ok()) return;
    if (s.error || q.error || !s.data) { body.innerHTML = failed(s.error || q.error || { message:'Not set up yet.' }); return; }
    const set = s.data, rows = q.data || [], reload = () => V.rejectmails.open(el, ok);
    const who = r => { const a = r.job_applications || {}; return '<b dir="auto">' + esc(a.name || 'Applicant') + '</b><br><small>' + esc(a.email || '') + '</small>'; };
    const waiting = rows.filter(r => r.status === 'waiting'), done = rows.filter(r => r.status !== 'waiting');
    const fill = t => String(t).split('{first_name}').join('Sara').split('{role}').join('Appointment Setter');
    body.innerHTML =
      card('Automatic sending', set.is_on ? 'ON' : 'OFF', '<p>' + (set.is_on ? pill('Sending is on', 'ok') : pill('Sending is off', 'plain')) + '</p>' +
        '<p class="p-hint">Only people you move to Rejected while this is on. Nobody rejected before gets it. Switching off cancels everything waiting.</p>' +
        (set.is_on ? '<button type="button" class="p-btn is-ghost" data-switch="0">Switch off</button>' : '<button type="button" class="p-btn" data-switch="1">Switch on</button>') + '<p class="p-empty" data-msg role="status"></p>') +
      card('Waiting to go', String(waiting.length), waiting.length ? waiting.map(r => '<div class="l3x-item">' + who(r) + '<br><span>Sends after</span> ' + esc(when(r.send_at)) + '<br><button type="button" class="p-btn is-ghost" data-cancel="' + Number(r.app_id) + '">Cancel this email</button></div>').join('') : empty('Nothing waiting.')) +
      card('The wording', '', '<form class="px-form" novalidate>' + f('Subject', '<input type="text" name="subject" maxlength="150" dir="auto" value="' + esc(set.subject) + '">', 'px-wide') +
        f('Message', '<textarea name="body" rows="10" maxlength="3000" dir="auto">' + esc(set.body) + '</textarea>', 'px-wide') +
        f('Hours to wait before sending', '<input type="number" name="delay" min="1" max="336" value="' + Number(set.delay_hours) + '">') +
        '<p class="p-hint px-wide">{first_name} and {role} are filled in for each person. Replies go to amr@amrabdelgawad.site. Times are Cairo time.</p>' +
        '<button class="p-btn" type="submit">Save wording</button><p class="p-empty px-wide" data-msg role="status"></p></form>') +
      card('Preview', 'saved wording', '<p><b dir="auto">' + esc(fill(set.subject)) + '</b></p><p class="l3x-text" dir="auto">' + esc(fill(set.body)) + '</p>') +
      card('Earlier', String(done.length), done.length ? done.map(r => '<div class="l3x-item">' + who(r) + '<br>' + pill((STATE[r.status] || [r.status])[0], (STATE[r.status] || [0, 'plain'])[1]) + (r.done_at ? ' <small>' + esc(when(r.done_at)) + '</small>' : '') + '</div>').join('') : empty('None yet.'));
    const fm = body.querySelector('form'), say = (at, t) => { const m = at.querySelector('[data-msg]'); if (m) m.textContent = t; };
    async function save(at, work){
      say(at, 'Saving…');
      const x = await safe(work);
      if (x.error) { say(at, errText(x, 'Couldn’t save. Try again.')); return false; }
      reload(); return true;
    }
    fm.addEventListener('submit', async e => {
      e.preventDefault();
      const v = n => fm.elements[n].value.trim(), hours = Math.round(+v('delay'));
      if (v('subject').length < 3 || v('body').length < 20 || !(hours >= 1 && hours <= 336)) return say(fm, 'Add a subject, a message and 1 to 336 hours.');
      const b = fm.querySelector('[type=submit]'); b.disabled = true;
      if (!await save(fm, db().from('reject_mail_settings').update({ subject:v('subject'), body:v('body'), delay_hours:hours }).eq('id', 1))) b.disabled = false;
    });
    const sw = body.querySelector('[data-switch]');
    sw.addEventListener('click', async () => {
      const on = sw.dataset.switch === '1';
      if (on && sw.dataset.sure !== '1') { sw.dataset.sure = '1'; sw.textContent = 'Yes, send the saved wording'; return; }
      sw.disabled = true;
      if (!await save(sw.closest('.p-card') || body, db().from('reject_mail_settings').update({ is_on:on }).eq('id', 1))) sw.disabled = false;
    });
    body.querySelectorAll('[data-cancel]').forEach(b => b.addEventListener('click', async () => {
      b.disabled = true;
      const x = await safe(db().from('reject_mails').update({ status:'cancelled', done_at:new Date().toISOString() }).eq('app_id', +b.dataset.cancel).eq('status', 'waiting'));
      if (x.error) { b.disabled = false; b.textContent = 'Couldn’t cancel. Try again.'; } else reload();
    }));
  }};
})();
