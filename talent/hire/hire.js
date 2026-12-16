// "Hire a certified rep" form (Round CS1): one talent_request_submit call. The database checks the hidden trap field,
// how fast the form was sent and how many came in the last hour, keeps the consent record, and rings Amr's bell.
(function(){
  'use strict';
  const { $, T, rpc, emailOk, started, qs } = window.CS;
  const form = $('hForm'), msg = form.querySelector('.msg'), btn = form.querySelector('button[type="submit"]');
  const f = n => form.querySelector('[name="' + n + '"]');
  const about = (qs.get('about') || '').toLowerCase();
  if (/^[a-z0-9-]{3,40}$/.test(about)) f('about').value = T('I’d like to talk to the graduate at /talent/p/?u=' + about, 'أريد التحدث مع الخريج: /talent/p/?u=' + about);
  const say = t => { msg.textContent = t; msg.className = 'msg err'; msg.hidden = !t; };
  form.addEventListener('submit', async e => {
    e.preventDefault(); say('');
    const v = n => (f(n).value || '').trim();
    if (!v('name')) { say(T('Please add your name.', 'من فضلك اكتب اسمك.')); f('name').focus(); return; }
    const email = v('email').toLowerCase();
    if (!emailOk(email)) { say(T('Please check your email.', 'من فضلك راجع البريد الإلكتروني.')); f('email').focus(); return; }
    const reps = Math.min(50, Math.max(1, parseInt(v('reps'), 10) || 1));
    btn.disabled = true;
    try {
      await rpc('talent_request_submit', { p_name:v('name'), p_company:v('company') || null, p_email:email, p_phone:v('phone') || null, p_role_kind:f('role_kind').value,
        p_reps:reps, p_hours:v('hours') || null, p_pay:v('pay') || null, p_markets:v('markets') || null, p_start_when:v('start_when') || null, p_about:v('about') || null,
        p_website:f('website').value || null, p_started_at:started });
      form.hidden = true; $('hDone').hidden = false; $('hDone').focus();
    } catch(err) { say(err.message); }
    btn.disabled = false;
  });
})();
