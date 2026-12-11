// E14 of the Portal Master Feature Plan (Dec 11 2026): weekly progress email, owner side.
// A card on #learnstats turns the email on or off, picks the day, and previews one learner's email on screen
// (nothing is sent by the preview). The email itself is sent by private.learn_weekly_emails() from the cron job
// talents-learn-weekly (07:15 UTC = 9:15 AM Cairo) on the chosen day only, once per learner per week, to learners
// with a course in progress who did not turn Learning emails off.
// Database: learn_weekly_settings (one row, owner RLS), learn_weekly_sent (log, owner read), learn_weekly_preview(user).
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, plural, card, failed, pill, f, opt } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const toast = t => { if (T().toast) T().toast(t); };
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const fmt = s => { if (!s) return '–'; try { return new Date(String(s).slice(0, 10) + 'T12:00:00Z').toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric', timeZone:'UTC' }); } catch(e) { return s; } };
  const base = V.learnstats; if (!base) return;
  const open0 = base.open;
  const W = {};
  base.open = async function(el, ok){
    await open0.call(this, el, ok);
    if (!ok()) return;
    const body = el.querySelector('.p-card') ? el.querySelector('.p-card').parentElement : el;
    W.body = body; W.ok = ok;
    await load(); if (!ok()) return;
    const hint = body.querySelector(':scope > .p-hint');
    const box = document.createElement('div'); box.className = 'lw-box';
    hint ? body.insertBefore(box, hint) : body.appendChild(box);
    W.box = box; draw();
    box.addEventListener('click', onClick);
  };
  async function load(){
    const [s, sent, m] = await Promise.all([safe(db().from('learn_weekly_settings').select('enabled,send_dow').eq('id', 1).maybeSingle()),
      safe(db().from('learn_weekly_sent').select('week_of').order('week_of', { ascending:false }).limit(500)), safe(db().from('members').select('user_id,name,active').eq('active', true).order('name'))]);
    W.err = s.error || null; W.s = s.data || { enabled:false, send_dow:0 }; W.sent = sent.data || []; W.people = (m.data || []).filter(p => p.user_id !== (T().user || {}).id);
  }
  function draw(){
    const s = W.s, on = !!s.enabled, last = W.sent[0] && W.sent[0].week_of, lastCount = last ? W.sent.filter(x => x.week_of === last).length : 0;
    W.box.innerHTML = card('Weekly progress email', on ? 'on, every ' + DAYS[s.send_dow] : 'off', W.err ? failed(W.err) :
      '<div class="cb-row">' + (on ? pill('On', 'ok') + '<span>' + esc('Goes out every ' + DAYS[s.send_dow] + ' at 9:15 AM Cairo time.') + '</span>' : pill('Off', 'plain') + '<span>No weekly emails go to learners.</span>') + '</div>' +
      '<div class="cb-row lw-row">' + f('Send on', '<select data-lwday>' + DAYS.map((d, i) => opt(String(i), d, String(s.send_dow) === String(i))).join('') + '</select>') +
        '<button type="button" class="p-btn is-ghost" data-lwsave="1">Save day</button>' +
        '<button type="button" class="p-btn' + (on ? ' is-ghost' : '') + '" data-lwon="' + (on ? '0' : '1') + '">' + (on ? 'Turn off the weekly email' : 'Turn on the weekly email') + '</button></div>' +
      '<p class="p-hint">Each learner with a course in progress gets one email a week: days studied, their streak, modules passed, what is next and their next due date. Learners who turned Learning emails off in Settings get nothing.</p>' +
      (last ? '<p class="p-hint">' + esc('Last sent on ' + fmt(last) + ' to ' + plural(lastCount, 'learner') + '.') + '</p>' : '') +
      '<h3 class="cb-h3">Preview one learner’s email</h3>' +
      '<div class="cb-row lw-row">' + f('Learner', '<select data-lwwho>' + (W.people.length ? W.people.map(p => opt(p.user_id, p.name || 'A learner')).join('') : '<option value="">No learners yet</option>') + '</select>') +
        '<button type="button" class="p-btn is-ghost" data-lwprev="1"' + (W.people.length ? '' : ' disabled') + '>Show preview</button></div>' +
      '<p class="p-hint">The preview only shows on this screen. Nothing is sent.</p><div class="lw-prev" aria-live="polite"></div>');
  }
  async function onClick(e){
    const t = e.target.closest('[data-lwsave],[data-lwon],[data-lwprev]'); if (!t) return;
    if (t.dataset.lwprev) {
      const who = W.box.querySelector('[data-lwwho]').value, out = W.box.querySelector('.lw-prev'); if (!who) return;
      t.disabled = true; out.innerHTML = PX.loading;
      const r = await safe(db().rpc('learn_weekly_preview', { p_user:who })); t.disabled = false;
      if (r.error) { out.innerHTML = failed(r.error); return; }
      const d = r.data || {};
      if (!d.send) { out.innerHTML = '<p class="p-empty">' + esc('No email this week: ' + (d.reason || 'nothing to report') + '.') + '</p>'; return; }
      out.innerHTML = '<p><b>' + esc(d.subject) + '</b></p>' + (d.email_off ? '<p class="p-hint">' + esc('This learner turned Learning emails off, so they would not get it.') + '</p>' : '') +
        '<iframe class="lw-frame" title="Email preview" sandbox="" referrerpolicy="no-referrer"></iframe>';
      out.querySelector('iframe').srcdoc = '<!doctype html><meta charset="utf-8"><body style="font:15px/1.55 system-ui,sans-serif;color:#1f2937;margin:16px">' + String(d.html || '') + '</body>';
      return;
    }
    const day = +W.box.querySelector('[data-lwday]').value, patch = t.dataset.lwon ? { enabled:t.dataset.lwon === '1', send_dow:day } : { send_dow:day };
    t.disabled = true;
    const r = await safe(db().from('learn_weekly_settings').update(Object.assign(patch, { updated_at:new Date().toISOString() })).eq('id', 1).select('enabled,send_dow'));
    if (r.error || !(r.data || []).length) { t.disabled = false; return toast('Not saved: ' + (r.error ? r.error.message : 'only the owner can change this')); }
    W.s = r.data[0];
    toast(t.dataset.lwon ? (W.s.enabled ? 'Weekly email turned on.' : 'Weekly email turned off.') : 'Day saved.');
    draw();
  }
})();
