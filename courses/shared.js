// Course sales pages (Round CS1): shared helpers for /courses/, /courses/c/, /courses/free/, /courses/done/ and /talent/.
// Plain fetch to Supabase with the public key (database rules decide what anyone can read) and to the course-checkout
// edge function. Lesson previews are cleaned here with an allow-list before they are shown.
(function(){
  'use strict';
  const cfg = window.TRACKER_CONFIG || {};
  const H = { 'Content-Type':'application/json', apikey:cfg.supabaseKey, Authorization:'Bearer ' + cfg.supabaseKey };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const $ = id => document.getElementById(id);
  const qs = new URLSearchParams(location.search);
  const lang = qs.get('lang') === 'ar' ? 'ar' : 'en';
  if (lang === 'ar') { document.documentElement.lang = 'ar'; document.documentElement.dir = 'rtl'; }

  async function rpc(name, args){
    const r = await fetch(cfg.supabaseUrl + '/rest/v1/rpc/' + name, { method:'POST', headers:H, body:JSON.stringify(args || {}) });
    const j = await r.json().catch(() => null);
    if (!r.ok) throw new Error((j && j.message) || 'Something went wrong. Please try again.');
    return j;
  }
  const TZ_COUNTRY = {'America/New_York':'US','America/Detroit':'US','America/Chicago':'US','America/Denver':'US','America/Phoenix':'US','America/Los_Angeles':'US','America/Anchorage':'US','Pacific/Honolulu':'US','America/Indiana/Indianapolis':'US','America/Kentucky/Louisville':'US','America/Boise':'US','America/Toronto':'CA','America/Vancouver':'CA','America/Edmonton':'CA','America/Winnipeg':'CA','America/Halifax':'CA','America/Mexico_City':'MX','America/Sao_Paulo':'BR','America/Bogota':'CO','America/Lima':'PE','America/Argentina/Buenos_Aires':'AR','America/Santiago':'CL','America/Puerto_Rico':'PR','Europe/London':'GB','Europe/Dublin':'IE','Europe/Paris':'FR','Europe/Berlin':'DE','Europe/Madrid':'ES','Europe/Rome':'IT','Europe/Amsterdam':'NL','Europe/Brussels':'BE','Europe/Lisbon':'PT','Europe/Stockholm':'SE','Europe/Oslo':'NO','Europe/Copenhagen':'DK','Europe/Warsaw':'PL','Europe/Istanbul':'TR','Europe/Athens':'GR','Europe/Kiev':'UA','Europe/Kyiv':'UA','Europe/Bucharest':'RO','Europe/Zurich':'CH','Europe/Vienna':'AT','Europe/Moscow':'RU','Africa/Cairo':'EG','Africa/Lagos':'NG','Africa/Nairobi':'KE','Africa/Johannesburg':'ZA','Africa/Casablanca':'MA','Africa/Algiers':'DZ','Africa/Tunis':'TN','Africa/Accra':'GH','Africa/Khartoum':'SD','Africa/Tripoli':'LY','Asia/Riyadh':'SA','Asia/Dubai':'AE','Asia/Qatar':'QA','Asia/Kuwait':'KW','Asia/Bahrain':'BH','Asia/Muscat':'OM','Asia/Amman':'JO','Asia/Beirut':'LB','Asia/Baghdad':'IQ','Asia/Jerusalem':'IL','Asia/Gaza':'PS','Asia/Hebron':'PS','Asia/Damascus':'SY','Asia/Karachi':'PK','Asia/Kolkata':'IN','Asia/Calcutta':'IN','Asia/Dhaka':'BD','Asia/Manila':'PH','Asia/Jakarta':'ID','Asia/Singapore':'SG','Asia/Kuala_Lumpur':'MY','Asia/Bangkok':'TH','Asia/Ho_Chi_Minh':'VN','Asia/Shanghai':'CN','Asia/Hong_Kong':'HK','Asia/Tokyo':'JP','Asia/Seoul':'KR','Asia/Tehran':'IR','Australia/Sydney':'AU','Australia/Melbourne':'AU','Australia/Brisbane':'AU','Australia/Perth':'AU','Pacific/Auckland':'NZ'};
  // Dec 26 2026: where the buyer came from (first outside source, kept 30 days by /stats.js) and their country from the visit counter
  const origin = () => {
    const o = {};
    try { const x = JSON.parse(localStorage.getItem('cs-src') || 'null'); if (x && Date.now() - x.at < 30 * 864e5 && /^[a-z0-9._:-]{1,60}$/.test(x.s)) o.src = x.s; } catch(e) {}
    try { const c = (localStorage.getItem('cnt-country') || '').split('|')[1] || ''; if (/^[A-Z]{2}$/.test(c)) o.country = c; } catch(e) {}
    // No saved country (that counter runs on the main pages only): guess it from the device's time zone, no outside lookup
    if (!o.country) try { const z = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; if (TZ_COUNTRY[z]) o.country = TZ_COUNTRY[z]; } catch(e) {}
    return o;
  };
  async function fn(body){
    if (body && body.action === 'start') body = Object.assign(origin(), body);
    const r = await fetch(cfg.supabaseUrl + '/functions/v1/course-checkout', { method:'POST', headers:H, body:JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok && !j.state) throw new Error(j.error || (lang === 'ar' ? 'الدفع متعطل الآن. حاول مرة أخرى بعد دقيقة.' : 'Checkout is having trouble right now. Please try again in a minute.'));
    return j;
  }
  const money = (cents, cur) => {
    try { return new Intl.NumberFormat(lang === 'ar' ? 'ar-EG' : 'en-US', { style:'currency', currency:String(cur || 'usd').toUpperCase(), minimumFractionDigits:cents % 100 ? 2 : 0 }).format(cents / 100); }
    catch(e) { return (cents / 100).toFixed(2) + ' ' + String(cur || '').toUpperCase(); }
  };
  const egp = n => { try { return new Intl.NumberFormat('ar-EG', { style:'currency', currency:'EGP', maximumFractionDigits:0 }).format(n); } catch(e) { return n + ' ج.م'; } };
  const stars = n => n ? '★★★★★'.slice(0, Math.round(n)) + '☆☆☆☆☆'.slice(0, 5 - Math.round(n)) : '';

  // A friend's referral code from ?ref=CODE, kept for 30 days on this device and sent with the checkout
  (function(){
    const r = (qs.get('ref') || '').toUpperCase();
    try {
      if (/^[A-Z0-9]{6,10}$/.test(r)) localStorage.setItem('cs-ref', JSON.stringify({ c:r, at:Date.now() }));
    } catch(e) {}
  })();
  const ref = () => { try { const x = JSON.parse(localStorage.getItem('cs-ref') || 'null'); return x && Date.now() - x.at < 30 * 864e5 ? x.c : ''; } catch(e) { return ''; } };

  // ---------- lesson preview cleaning (allow-list) ----------
  const TAGS = new Set(['P','B','STRONG','I','EM','U','SMALL','SUB','SUP','BR','HR','UL','OL','LI','DL','DT','DD','H3','H4','H5','H6','TABLE','THEAD','TBODY','TFOOT','TR','TH','TD','CAPTION',
    'DIV','SPAN','DETAILS','SUMMARY','FIGURE','FIGCAPTION','CODE','MARK','svg','g','path','circle','rect','line','polyline','polygon','ellipse','text','tspan','title','defs','marker']);
  const ATTRS = new Set(['colspan','rowspan','viewBox','viewbox','d','cx','cy','r','rx','ry','x','y','x1','x2','y1','y2','dx','dy','width','height','points','fill','stroke','stroke-width','stroke-dasharray',
    'stroke-linecap','stroke-linejoin','text-anchor','dominant-baseline','font-size','font-weight','transform','opacity','fill-opacity','marker-end','refx','refy','markerwidth','markerheight','orient','xmlns','role','aria-label','aria-hidden']);
  function cleanHtml(html){
    const t = document.createElement('template'); t.innerHTML = String(html || '');
    const walk = node => {
      [...node.childNodes].forEach(n => {
        if (n.nodeType === 3) return;
        if (n.nodeType !== 1) { n.remove(); return; }
        const name = n.namespaceURI === 'http://www.w3.org/2000/svg' ? n.localName : n.tagName;
        if (!TAGS.has(name)) {
          if (/^(SCRIPT|STYLE|IFRAME|OBJECT|EMBED|INPUT|TEXTAREA|SELECT|BUTTON|FORM|LABEL|IMG|VIDEO|AUDIO|SOURCE|LINK|META|TEMPLATE|NOSCRIPT|foreignObject|use|image|a)$/i.test(name)) {
            // links keep their words; form pieces and media are dropped
            if (/^a$/i.test(name)) { walk(n); n.replaceWith(...n.childNodes); } else n.remove();
          } else { walk(n); n.replaceWith(...n.childNodes); }
          return;
        }
        [...n.attributes].forEach(a => { const k = a.name.toLowerCase(); if (!ATTRS.has(k) || /^on/.test(k) || /javascript:|url\(/i.test(a.value)) n.removeAttribute(a.name); });
        walk(n);
      });
    };
    walk(t.content);
    t.content.querySelectorAll('table').forEach(tb => { if (!tb.parentElement || !tb.parentElement.classList.contains('tw')) { const w = document.createElement('div'); w.className = 'tw'; tb.replaceWith(w); w.appendChild(tb); } });
    return t.innerHTML;
  }

  // Small Markdown reader (Acquisitions lessons): headings, paragraphs, **bold**, lists, pipe tables. Everything is escaped first.
  const inline = s => esc(s).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>');
  function md(src){
    const out = [], lines = String(src || '').replace(/\r/g, '').split('\n');
    for (let i = 0; i < lines.length;) {
      const l = lines[i];
      if (!l.trim()) { i++; continue; }
      if (/^\s*-{3,}\s*$/.test(l)) { out.push('<hr>'); i++; continue; }
      const h = /^(#{1,6})\s+(.*)$/.exec(l);
      if (h) { const lv = Math.min(5, Math.max(3, h[1].length + 1)); out.push('<h' + lv + '>' + inline(h[2]) + '</h' + lv + '>'); i++; continue; }
      if (/^\s*>/.test(l)) { const q = []; while (i < lines.length && /^\s*>/.test(lines[i])) q.push(lines[i++].replace(/^\s*>\s?/, '')); out.push('<p class="note">' + inline(q.join(' ')) + '</p>'); continue; }
      if (/^\s*\|/.test(l)) {
        const rows = []; while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(lines[i++]);
        const cells = r => r.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
        const body = rows.filter(r => !/^\s*\|?\s*:?-{2,}/.test(r));
        const head = cells(body.shift() || '');
        out.push('<div class="tw"><table><thead><tr>' + head.map(c => '<th>' + inline(c) + '</th>').join('') + '</tr></thead><tbody>' +
          body.map(r => '<tr>' + cells(r).map(c => '<td>' + inline(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>');
        continue;
      }
      const ol = /^\s*\d+[.)]\s+/, ul = /^\s*[-*]\s+/;
      if (ol.test(l) || ul.test(l)) {
        const re = ol.test(l) ? ol : ul, tag = re === ol ? 'ol' : 'ul', items = [];
        while (i < lines.length && re.test(lines[i])) items.push(lines[i++].replace(re, ''));
        out.push('<' + tag + '>' + items.map(x => '<li>' + inline(x) + '</li>').join('') + '</' + tag + '>');
        continue;
      }
      const para = []; while (i < lines.length && lines[i].trim() && !/^\s*(\||\d+[.)]\s|[-*]\s|#{1,6}\s|>|-{3,}\s*$)/.test(lines[i])) para.push(lines[i++]);
      if (!para.length) { out.push('<p>' + inline(lines[i++]) + '</p>'); continue; }
      out.push('<p>' + inline(para.join(' ')) + '</p>');
    }
    return out.join('');
  }

  // ---------- list sign-ups (waitlist, newsletter, free mini course, Egyptian pound requests) ----------
  const started = new Date().toISOString();
  const emailOk = e => /^[^@\s*]+@[^@\s*]+\.[^@\s*]{2,}$/.test(e) && e.length <= 200;
  async function join(kind, course, email, name, note, source, website){
    return rpc('course_list_join', { p_kind:kind, p_course:course || null, p_email:email, p_name:name || null, p_lang:lang, p_note:note || null,
      p_source:source || location.pathname, p_website:website || null, p_started_at:started });
  }
  // Wires a form with fields [name=email], optional [name=name], [name=note], [name=website] (hidden trap) and a .msg element
  function listForm(form, kind, course, okText, onOk){
    if (!form) return;
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const f = n => form.querySelector('[name="' + n + '"]');
      const msg = form.querySelector('.msg'), btn = form.querySelector('button[type="submit"]');
      const say = (t, ok) => { if (!msg) return; msg.textContent = t; msg.className = 'msg ' + (ok ? 'ok' : 'err'); msg.hidden = !t; };
      const email = (f('email') && f('email').value || '').trim().toLowerCase();
      if (!emailOk(email)) { say(lang === 'ar' ? 'من فضلك راجع البريد الإلكتروني.' : 'Please check your email.'); f('email').focus(); return; }
      btn.disabled = true;
      try {
        await join(kind, course, email, f('name') && f('name').value.trim(), f('note') && f('note').value.trim(), null, f('website') && f('website').value);
        say(okText, true); form.reset();
        if (onOk) onOk(email);
      } catch(err) { say(err.message); }
      btn.disabled = false;
    });
  }

  const T = (en, ar) => lang === 'ar' && ar ? ar : en;
  // Static Arabic wording lives in data-ar on the page itself (written by hand, never from the database)
  if (lang === 'ar') document.querySelectorAll('[data-ar]').forEach(el => { el.innerHTML = el.getAttribute('data-ar'); });
  const sw = $('langSw');
  if (sw) {
    const u = new URL(location.href);
    if (lang === 'ar') { u.searchParams.delete('lang'); sw.textContent = 'English'; } else u.searchParams.set('lang', 'ar');
    sw.href = u.pathname + u.search;
    sw.lang = lang === 'ar' ? 'en' : 'ar';
  }
  // Keep Arabic on links between the sales pages
  if (lang === 'ar') document.querySelectorAll('a[href^="/courses/"], a[href^="/talent/"]').forEach(a => {
    if (a === sw) return;
    const u = new URL(a.getAttribute('href'), location.origin); u.searchParams.set('lang', 'ar'); a.setAttribute('href', u.pathname + u.search + u.hash);
  });
  const link = path => { if (lang !== 'ar') return path; const u = new URL(path, location.origin); u.searchParams.set('lang', 'ar'); return u.pathname + u.search; };
  window.CS = { cfg, link, esc, $, qs, lang, T, rpc, fn, money, egp, stars, ref, cleanHtml, md, join, listForm, emailOk, started };
})();
