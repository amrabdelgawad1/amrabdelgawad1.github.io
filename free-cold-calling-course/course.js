// Free 7-day cold calling email course (Dec 29 2026). Sign-up form, then #yes=TOKEN (from the confirm email) starts the
// lessons and #stop=TOKEN (in every email) stops them. Database: email_course_join, email_course_confirm, email_course_stop.
(function(){
  'use strict';
  const out = document.getElementById('ecOut'); if (!out) return;
  const C = window.TRACKER_CONFIG || {};
  const CS = window.CS || {}, ar = CS.lang === 'ar', T = (en, a) => ar ? a : en;
  const startedAt = new Date().toISOString();
  const rpc = (fn, body) => fetch(C.supabaseUrl + '/rest/v1/rpc/' + fn, { method:'POST',
    headers:{ apikey:C.supabaseKey, Authorization:'Bearer ' + C.supabaseKey, 'Content-Type':'application/json' }, body:JSON.stringify(body) })
    .then(async r => { const j = await r.json().catch(() => null); if (!r.ok) throw new Error((j && j.message) || ''); return j; });
  const show = (title, text) => { out.innerHTML = '<section class="lw-card" style="margin-top:20px"><h2></h2><p></p></section>'; out.querySelector('h2').textContent = title; out.querySelector('p').textContent = text; };
  const h = new URLSearchParams(location.hash.slice(1)), yes = (h.get('yes') || '').replace(/[^A-Za-z0-9_-]/g, ''), stop = (h.get('stop') || '').replace(/[^A-Za-z0-9_-]/g, '');
  if (yes || stop) {
    history.replaceState(null, '', location.pathname);
    show(T('One moment…', 'لحظة…'), '');
    (yes ? rpc('email_course_confirm', { p_token:yes }) : rpc('email_course_stop', { p_token:stop })).then(r => {
      if (yes && r && r.ok) show(T('You’re in', 'تم الاشتراك'), T('Lesson 1 is on its way and should arrive within 15 minutes. One more comes each day for a week.', 'الدرس الأول في الطريق ويصل خلال 15 دقيقة. ويصلك درس جديد كل يوم لمدة أسبوع.'));
      else if (yes) show(T('This link didn’t work', 'هذا الرابط لم يعمل'), T('It may be old. Sign up again below the lessons list and use the newest email.', 'ربما يكون قديمًا. اشترك من جديد واستخدم أحدث بريد.'));
      else show(T('Emails stopped', 'تم إيقاف الرسائل'), T('You won’t get more lessons. You can sign up again any time on this page.', 'لن تصلك دروس أخرى. يمكنك الاشتراك من جديد في أي وقت من هذه الصفحة.'));
    }).catch(() => show(T('Something went wrong', 'حدث خطأ'), T('Please open the link from your email again in a minute.', 'افتح الرابط من بريدك مرة أخرى بعد دقيقة.')));
    return;
  }
  const form = document.getElementById('ecForm'); if (!form) return;
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const email = form.elements.email.value.trim(), btn = form.querySelector('button');
    let msg = form.querySelector('.ec-msg'); if (!msg) { msg = document.createElement('p'); msg.className = 'ec-msg'; msg.setAttribute('role', 'status'); form.appendChild(msg); }
    if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email)) { msg.textContent = T('Please enter a valid email address.', 'أدخل بريدًا إلكترونيًا صحيحًا.'); return; }
    btn.disabled = true; msg.textContent = T('Sending…', 'جارٍ الإرسال…');
    try {
      const r = await rpc('email_course_join', { p_email:email, p_first:form.elements.first.value.trim(), p_website:form.elements.website.value, p_started_at:startedAt });
      show(r && r.already ? T('You’re already in', 'أنت مشترك بالفعل') : T('Check your email', 'افحص بريدك'),
        r && r.already ? T('Your lessons are on their way, one a day.', 'دروسك في الطريق، درس كل يوم.')
          : T('We sent a confirm email to ' + email + '. Press its button to start. If you don’t see it in a few minutes, look in spam or promotions.', 'أرسلنا بريد تأكيد إلى ' + email + '. اضغط الزر فيه للبدء. إن لم تجده خلال دقائق فابحث في الرسائل غير المرغوب فيها.'));
    } catch (err) { btn.disabled = false; msg.textContent = (err && err.message) || T('That didn’t go through. Please try again.', 'لم يتم الإرسال. حاول مرة أخرى.'); }
  });
})();
