// Pages and forms built in the portal. /p/?p=name is a page, /p/?f=name is a form. Text is always escaped: nothing typed in
// the builder runs as code. Submitting saves one row (portal_form_submit) and rings Amr's bell; nothing is emailed.
(function(){
  'use strict';
  const box = document.getElementById('pp'), cfg = window.TRACKER_CONFIG || {};
  const q = new URLSearchParams(location.search), started = new Date().toISOString();
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const safeUrl = u => /^(https?:\/\/|\/(?!\/)|#|mailto:|tel:)/i.test(u || '') ? u : '';
  let ar = false;
  const W = (en, a) => ar ? a : en;
  const rpc = (name, body) => fetch(cfg.supabaseUrl + '/rest/v1/rpc/' + name, { method:'POST', headers:{ apikey:cfg.supabaseKey, 'Content-Type':'application/json' }, body:JSON.stringify(body) })
    .then(async r => { const j = await r.json().catch(() => null); if (!r.ok) throw new Error((j && j.message) || 'net'); return j; });

  function field(f, i){
    const id = 'f' + i, req = f.required ? ' required' : '', star = f.required ? ' *' : '';
    const opts = Array.isArray(f.options) ? f.options : [];
    if (f.type === 'choice' || f.type === 'many') return '<fieldset data-i="' + i + '"><legend>' + esc(f.label) + star + '</legend>' +
      opts.map(o => '<label><input type="' + (f.type === 'many' ? 'checkbox' : 'radio') + '" name="' + id + '" value="' + esc(o) + '"> ' + esc(o) + '</label>').join('') + '</fieldset>';
    let input;
    if (f.type === 'long') input = '<textarea id="' + id + '" maxlength="2000"' + req + '></textarea>';
    else if (f.type === 'list') input = '<select id="' + id + '"' + req + '><option value=""></option>' + opts.map(o => '<option>' + esc(o) + '</option>').join('') + '</select>';
    else {
      const t = { email:'email', phone:'tel', number:'number', date:'date' }[f.type] || 'text';
      input = '<input id="' + id + '" type="' + t + '" maxlength="300"' + req + (t === 'email' ? ' autocomplete="email"' : t === 'tel' ? ' autocomplete="tel"' : '') + '>';
    }
    return '<label class="f" for="' + id + '">' + esc(f.label) + star + input + '</label>';
  }
  const formHtml = f => '<form id="pf" novalidate>' + (f.fields || []).map(field).join('') +
    '<label class="hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>' +
    '<p class="fine">' + W('Your answers go only to me, so I can reply. See the <a href="/privacy/">privacy policy</a>.', 'إجاباتك تصلني أنا فقط حتى أرد عليك. اطلع على <a href="/privacy/">سياسة الخصوصية</a>.') + '</p>' +
    '<p class="err" role="alert" id="pe"></p><button class="btn" type="submit" id="pb">' + esc(f.button) + '</button></form>';

  function wire(f, slug){
    const form = document.getElementById('pf'), err = document.getElementById('pe'), go = document.getElementById('pb');
    form.addEventListener('submit', async e => {
      e.preventDefault(); err.textContent = '';
      const answers = {};
      for (let i = 0; i < f.fields.length; i++) {
        const fl = f.fields[i], id = 'f' + i;
        const v = fl.type === 'choice' || fl.type === 'many' ? [...form.querySelectorAll('input[name="' + id + '"]:checked')].map(x => x.value).join(', ') : document.getElementById(id).value.trim();
        if (fl.required && !v) { err.textContent = W('Please fill in: ', 'من فضلك املأ: ') + fl.label; const el = document.getElementById(id) || form.querySelector('input[name="' + id + '"]'); if (el) el.focus(); return; }
        if (v && fl.type === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) { err.textContent = W('Please check your email.', 'من فضلك راجع بريدك الإلكتروني.'); document.getElementById(id).focus(); return; }
        if (v) answers[fl.key] = v;
      }
      go.setAttribute('aria-busy', 'true');
      try {
        await rpc('portal_form_submit', { p_slug:slug, p_answers:answers, p_website:form.elements.website.value, p_started_at:started });
        form.innerHTML = '<p role="status" tabindex="-1" id="pt">' + esc(f.thanks) + '</p>';
        document.getElementById('pt').focus();
      } catch (e2) {
        go.removeAttribute('aria-busy');
        err.textContent = /closed|shorter|fill|email/i.test(e2.message) ? e2.message : W('That didn’t send. Check your connection and try again.', 'لم يتم الإرسال. تحقق من اتصالك وحاول مرة أخرى.');
      }
    });
  }
  const block = b => b.type === 'h' ? '<h2>' + esc(b.text) + '</h2>'
    : b.type === 'list' ? '<ul>' + String(b.text || '').split('\n').filter(Boolean).map(l => '<li>' + esc(l) + '</li>').join('') + '</ul>'
    : b.type === 'button' ? (safeUrl(b.url) ? '<p><a class="btn" href="' + esc(safeUrl(b.url)) + '" rel="noopener">' + esc(b.text) + '</a></p>' : '')
    : String(b.text || '').split(/\n{2,}/).map(p => '<p>' + esc(p).replace(/\n/g, '<br>') + '</p>').join('');
  const dir = d => { ar = !!d.rtl; document.documentElement.dir = ar ? 'rtl' : 'ltr'; document.documentElement.lang = ar ? 'ar' : 'en'; };
  const gone = () => { box.innerHTML = '<h1>Not available</h1><p class="lede">This page is closed or the link is wrong. <a href="/">Go to the home page</a>.</p>'; };

  (async () => {
    const page = q.get('p'), only = q.get('f');
    try {
      if (page) {
        const d = await rpc('portal_page_public', { p_slug:page });
        if (!d) return gone();
        dir(d); document.title = d.title;
        box.innerHTML = '<h1>' + esc(d.title) + '</h1>' + (d.sub ? '<p class="lede">' + esc(d.sub) + '</p>' : '') + (d.blocks || []).map(block).join('') + (d.form ? formHtml(d.form) : '');
        if (d.form) wire(d.form, d.form.slug);
      } else if (only) {
        const f = await rpc('portal_form_public', { p_slug:only });
        if (!f) return gone();
        dir(f); document.title = f.title;
        box.innerHTML = '<h1>' + esc(f.title) + '</h1>' + (f.intro ? '<p class="lede">' + esc(f.intro) + '</p>' : '') + formHtml(f);
        wire(f, f.slug);
      } else gone();
    } catch (e) { box.innerHTML = '<h1>Not available</h1><p class="lede">Could not load this page. Check your connection and refresh.</p>'; }
  })();
})();
