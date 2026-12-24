// Lane web: the new public pages. Uses the helpers in /courses/shared.js. The page is named in <body data-page>.
(function(){
  'use strict';
  const { esc, $, T, rpc, fn, money, lang, cfg } = window.CS;
  const locale = lang === 'ar' ? 'ar-EG' : 'en-US';
  const note = (el, t) => { el.innerHTML = '<p class="fine">' + esc(t) + '</p>'; };
  const down = () => T('This couldn’t load just now. Please try again in a minute.', 'تعذّر التحميل الآن. حاول مرة أخرى بعد دقيقة.');
  const usd = n => new Intl.NumberFormat(locale, { style:'currency', currency:'USD', maximumFractionDigits:0 }).format(n);

  function compare(){
    const calc = () => {
      const n = id => Math.max(0, parseFloat($(id).value) || 0);
      const hours = n('lwHours') * 4.33, us = n('lwUs') * hours, mine = n('lwMine') * hours;
      $('lwOut').innerHTML = '<div class="lw-grid"><div class="lw-card lw-nums"><b>' + usd(us) + '</b><span>' + T('a month at the US figure', 'شهريًا بالرقم الأمريكي') + '</span></div>' +
        '<div class="lw-card lw-nums"><b>' + usd(mine) + '</b><span>' + T('a month with my team', 'شهريًا مع فريقي') + '</span></div>' +
        '<div class="lw-card lw-nums"><b>' + usd(us - mine) + '</b><span>' + T('difference', 'الفرق') + '</span></div></div>';
    };
    $('lwForm').addEventListener('input', calc);
    $('lwForm').addEventListener('submit', e => e.preventDefault());
    calc();
  }

  async function results(){
    const el = $('lwMain');
    let t; try { t = await rpc('public_totals'); } catch(e) { return note(el, down()); }
    const items = t && t.on ? [[t.calls, T('Dials', 'محاولات الاتصال')], [t.conversations, T('Conversations', 'المحادثات')], [t.appointments, T('Appointments', 'المواعيد')]] : [];
    if (!items.some(x => +x[0] > 0)) return note(el, T('Totals are not published yet. Ask me for a sample weekly report instead.', 'لم تُنشر الإجماليات بعد. اطلب مني نموذج تقرير أسبوعي.'));
    el.innerHTML = '<div class="lw-grid">' + items.map(x => '<div class="lw-card lw-nums"><b>' + Number(x[0]).toLocaleString(locale) + '</b><span>' + x[1] + '</span></div>').join('') + '</div>';
  }

  async function availability(){
    const el = $('lwMain');
    let list; try { list = await rpc('public_rep_availability'); } catch(e) { return note(el, down()); }
    if (!list || !list.length) return note(el, T('No open hours are posted right now. Send a message and I’ll tell you who can start and when.', 'لا توجد ساعات متاحة منشورة الآن. أرسل رسالة وسأخبرك بمن يستطيع البدء ومتى.'));
    const ROLE = { caller:T('Cold caller', 'متصل بارد'), lead:T('Lead manager', 'مدير عملاء محتملين'), acq:T('Acquisition rep', 'مندوب استحواذ'), va:T('Virtual assistant', 'مساعد افتراضي') };
    const clock = s => { const [h, m] = s.split(':').map(Number); return new Date(2000, 0, 1, h, m).toLocaleTimeString(locale, { hour:'numeric', minute:'2-digit', hour12:true }); };
    const today = new Date(new Date().toLocaleDateString('en-CA', { timeZone:'America/New_York' }) + 'T12:00:00Z');
    let out = '';
    for (let i = 0; i < 30; i++) {
      const d = new Date(today.getTime() + i * 864e5), iso = d.toISOString().slice(0, 10), wd = d.getUTCDay();
      const open = list.filter(s => (s.days || []).includes(wd) && s.starts <= iso && (!s.until || s.until >= iso));
      out += '<div class="lw-card"><b>' + d.toLocaleDateString(locale, { weekday:'short', month:'short', day:'numeric', timeZone:'UTC' }) + '</b>' +
        (open.length ? open.map(s => '<p dir="auto">' + esc(s.label) + '<br><small>' + (ROLE[s.role] || '') + ', ' + clock(s.from) + ' - ' + clock(s.to) + '</small></p>').join('') : '<p class="fine">' + T('None open', 'لا يوجد') + '</p>') + '</div>';
    }
    el.innerHTML = '<div class="lw-cal">' + out + '</div>';
  }

  async function teamPrice(){
    const el = $('lwMain');
    let list, offers;
    try { list = (await rpc('course_catalog_public') || []).filter(c => c.status !== 'hidden'); offers = (await fn({ action:'offers' })).offers || []; }
    catch(e) { return note(el, down()); }
    const single = k => offers.filter(o => o.kind === 'single' && o.keys.length === 1 && o.keys[0] === k).sort((a, b) => a.price_cents - b.price_cents)[0];
    const sold = list.filter(c => single(c.key));
    if (!sold.length) return note(el, T('No course is on sale online right now. Send a message with the number of seats and I’ll reply with a price.', 'لا يوجد كورس معروض للبيع أونلاين الآن. أرسل عدد المقاعد وسأرد عليك بالسعر.'));
    el.innerHTML = '<form class="lw-form lw-card" id="lwForm"><label>' + T('Course', 'الكورس') + '<select id="lwCourse">' + sold.map(c => '<option value="' + esc(c.key) + '">' + esc(lang === 'ar' && c.name_ar || c.name) + '</option>').join('') + '</select></label>' +
      '<label>' + T('People to train', 'عدد المتدربين') + '<input id="lwSeats" type="number" min="1" max="200" value="5" inputmode="numeric"></label></form><div id="lwOut" aria-live="polite"></div>';
    const calc = () => {
      const k = $('lwCourse').value, n = Math.min(200, Math.max(1, parseInt($('lwSeats').value, 10) || 1)), one = single(k);
      const rows = [[T('One seat each', 'مقعد لكل شخص'), one.price_cents * n, one.currency]];
      offers.filter(o => o.kind === 'team' && o.keys.includes(k) && o.seats > 0).forEach(o => {
        const times = Math.ceil(n / o.seats);
        rows.push([T('Team plan of ' + o.seats + ', bought ' + times + (times === 1 ? ' time' : ' times'), 'خطة فريق من ' + o.seats + '، عدد مرات الشراء: ' + times), o.price_cents * times, o.currency]);
      });
      rows.sort((a, b) => a[1] - b[1]);
      $('lwOut').innerHTML = '<div class="lw-grid">' + rows.map(r => '<div class="lw-card lw-nums"><b>' + money(r[1], r[2]) + '</b><span>' + esc(r[0]) + '</span></div>').join('') + '</div>';
    };
    $('lwForm').addEventListener('input', calc);
    $('lwForm').addEventListener('submit', e => e.preventDefault());
    calc();
  }

  async function landPrice(){
    const el = $('lwOut');
    $('lwForm').addEventListener('submit', async e => {
      e.preventDefault();
      const st = $('lwState').value.trim().toUpperCase();
      if (!/^[A-Z]{2}$/.test(st)) return note(el, T('Type a two letter state code, like MI.', 'اكتب رمز الولاية بحرفين، مثل MI.'));
      let rows; try { rows = await rpc('public_land_price', { p_state:st }); } catch(err) { return note(el, down()); }
      if (!rows || !rows.length) return note(el, T('No published figures for that state yet.', 'لا توجد أرقام منشورة لهذه الولاية بعد.'));
      el.innerHTML = '<div class="lw-scroll"><table class="lw-table"><thead><tr><th>' + T('County', 'المقاطعة') + '</th><th>' + T('Median price per acre', 'وسيط سعر الفدان') + '</th><th>' + T('Sales used', 'عدد عمليات البيع') + '</th></tr></thead><tbody>' +
        rows.map(r => '<tr><td dir="auto">' + esc(r.county) + '</td><td>' + usd(r.per_acre) + '</td><td>' + esc(r.sales) + '</td></tr>').join('') + '</tbody></table></div>';
    });
  }

  async function egypt(){
    const el = $('lwMain');
    let list; try { list = (await rpc('course_catalog_public') || []).filter(c => c.status !== 'hidden'); } catch(e) { return note(el, down()); }
    el.innerHTML = '<div class="lw-grid">' + list.map(c => '<a class="lw-card" href="/courses/c/?id=' + encodeURIComponent(c.key) + '&lang=ar"><p><b>' + esc(c.name_ar || c.name) + '</b></p><p>' + esc(c.tagline_ar || c.tagline || '') + '</p><p>' +
      (c.status !== 'open' ? 'قائمة الانتظار' : c.egp_price ? window.CS.egp(c.egp_price) : 'اطلب السعر بالجنيه من صفحة الكورس') + '</p></a>').join('') + '</div>';
  }

  const run = { compare, results, availability, 'team-price':teamPrice, 'land-price':landPrice, egypt }[document.body.dataset.page];
  if (run) run();
})();
