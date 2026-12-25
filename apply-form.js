// Scholarship and volunteer forms (/scholarship/, /volunteer/ and their /ar/ pages). No new database objects:
// each form is sent with contact_submit(), the same function the contact form (/contact.js) uses, so it gets the same
// spam guard (hidden field and start time) and lands in Amr's portal inbox (/app/#inbox), which only Amr can read.
// The answers go into the message text, with the kind of application on the first line. Nothing is emailed to the sender.
(function(){
  'use strict';
  const form = document.querySelector('form[data-apply]');
  if (!form) return;
  const AR = document.documentElement.lang === 'ar';
  const L = AR ? {
    sending:'جارٍ الإرسال…', eReq:'من فضلك أكمل هذا الحقل.', eEmail:'من فضلك راجع بريدك الإلكتروني.', eOk:'من فضلك ضع علامة الموافقة قبل الإرسال.',
    eLoad:'لم يتم تحميل النموذج. حدّث الصفحة أو راسلني على amr@amrabdelgawad.site.',
    eSend:'حدث خطأ أثناء الإرسال. حاول بعد دقيقة، أو راسلني على amr@amrabdelgawad.site.',
    eNet:'تعذر الوصول إلى الخادم. تحقق من اتصالك وحاول مرة أخرى.'
  } : {
    sending:'Sending…', eReq:'Please fill in this field.', eEmail:'Please check your email.', eOk:'Please tick the agreement box before sending.',
    eLoad:'The form couldn’t load. Please refresh the page or email amr@amrabdelgawad.site.',
    eSend:'Something went wrong sending this. Please try again in a minute, or email amr@amrabdelgawad.site.',
    eNet:'Couldn’t reach the server. Check your connection and try again.'
  };
  const started = new Date().toISOString();
  const err = form.querySelector('.cf-err'), go = form.querySelector('.cf-go'), done = document.querySelector('.cf-done');
  const say = t => { err.textContent = t; err.hidden = !t; };
  const fail = (el, t) => { say(t); el.focus(); };
  form.addEventListener('input', () => say(''));
  form.addEventListener('submit', async e => {
    e.preventDefault(); say('');
    const el = form.elements, v = k => el[k] ? el[k].value.trim() : '';
    for (const f of form.querySelectorAll('[required]:not([type=checkbox])')) {
      if (f.value.trim().length < 2) return fail(f, L.eReq);
    }
    if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(v('email'))) return fail(el.email, L.eEmail);
    if (!el.agree.checked) return fail(el.agree, L.eOk);
    const cfg = window.TRACKER_CONFIG || {};
    if (!cfg.supabaseUrl) return say(L.eLoad);
    // Labels in the message stay in English (data-label), whatever language the page is in.
    const lines = [form.dataset.apply + (AR ? ' (sent from the Arabic page)' : '')];
    form.querySelectorAll('[data-label]').forEach(f => { if (f.value.trim()) lines.push(f.dataset.label + ': ' + f.value.trim()); });
    lines.push('Agreed: 18 or older, and Amr may keep these answers to review the application.');
    const label = go.textContent;
    go.disabled = true; go.textContent = L.sending;
    try {
      const r = await fetch(cfg.supabaseUrl + '/rest/v1/rpc/contact_submit', {
        method:'POST',
        headers:{ 'Content-Type':'application/json', apikey:cfg.supabaseKey, Authorization:'Bearer ' + cfg.supabaseKey },
        body:JSON.stringify({ p_name:v('name'), p_email:v('email'), p_phone:v('phone'), p_topic:'Something else', p_message:lines.join('\n').slice(0, 3000),
          p_page:location.pathname, p_website:el.website.value, p_started_at:started })
      });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        throw new Error(!AR && j.code === '22023' && j.message ? j.message + '.' : L.eSend);
      }
      form.hidden = true; done.hidden = false; done.focus();
    } catch(x) {
      say(x.message && !/fetch|network/i.test(x.message) ? x.message : L.eNet);
    } finally { go.disabled = false; go.textContent = label; }
  });
})();
