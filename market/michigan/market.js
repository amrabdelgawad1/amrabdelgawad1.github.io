// Michigan housing market note (Dec 27 2026): draws market/michigan/data.json (refreshed monthly by a GitHub job from FRED).
(function(){
  'use strict';
  const out = document.getElementById('mkOut'); if (!out) return;
  const CS = window.CS || {}, ar = CS.lang === 'ar', T = (en, a) => ar ? a : en;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
  const MONTHS_EN = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const MONTHS_AR = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  const month = m => { const [y, n] = m.split('-'); return (ar ? MONTHS_AR : MONTHS_EN)[+n - 1] + ' ' + y; };
  const money = v => '$' + Math.round(v).toLocaleString('en-US');
  const pct = (a, b) => b ? Math.round(1000 * (a - b) / b) / 10 : null;
  const signed = n => (n > 0 ? '+' : '') + n;
  function note(a){
    const s = [];
    if (a.dom) {
      const d = a.dom.yearAgo != null ? Math.round(a.dom.value - a.dom.yearAgo) : null;
      s.push(T('Homes sat a median of ' + a.dom.value + ' days on the market', 'بقيت البيوت معروضة ' + a.dom.value + ' يومًا في المتوسط (الوسيط)') +
        (d == null ? '' : d === 0 ? T(', the same as a year earlier.', '، مثل العام الماضي.') : T(', ' + Math.abs(d) + ' days ' + (d > 0 ? 'longer' : 'shorter') + ' than a year earlier.', '، أي ' + (d > 0 ? 'أطول' : 'أقصر') + ' بـ ' + Math.abs(d) + ' يومًا من العام الماضي.')));
    }
    if (a.price) {
      const c = pct(a.price.value, a.price.yearAgo);
      s.push(T('The median list price was ' + money(a.price.value), 'كان وسيط سعر العرض ' + money(a.price.value)) + (c == null ? '.' : T(' (' + signed(c) + '% from a year earlier).', ' (' + signed(c) + '% عن العام الماضي).')));
    }
    if (a.reduced && a.active && a.active.value) {
      const r = Math.round(100 * a.reduced.value / a.active.value);
      s.push(T('About ' + r + '% of listings cut their price this month.', 'نحو ' + r + '% من البيوت المعروضة خفّضت سعرها هذا الشهر.'));
    }
    if (a.active) {
      const c = pct(a.active.value, a.active.yearAgo);
      s.push(T(a.active.value.toLocaleString('en-US') + ' homes were for sale', 'كان ' + a.active.value.toLocaleString('en-US') + ' بيتًا معروضًا للبيع') + (c == null ? '.' : T(' (' + signed(c) + '% from a year earlier).', ' (' + signed(c) + '% عن العام الماضي).')));
    }
    return s.join(' ');
  }
  fetch('/market/michigan/data.json', { cache:'no-cache' }).then(r => r.ok ? r.json() : Promise.reject()).then(d => {
    const st = d.areas.find(a => a.code === 'MI') || d.areas[0], m = (st.dom || st.price).month;
    const rows = d.areas.filter(a => a.code !== 'MI').map(a => '<tr><th scope="row">' + esc(a.name) + '</th><td>' + (a.dom ? esc(a.dom.value) : '–') + '</td><td>' + (a.dom && a.dom.yearAgo != null ? esc(signed(Math.round(a.dom.value - a.dom.yearAgo))) : '–') +
      '</td><td>' + (a.price ? esc(money(a.price.value)) : '–') + '</td><td>' + (a.price && a.price.yearAgo ? esc(signed(pct(a.price.value, a.price.yearAgo)) + '%') : '–') + '</td></tr>').join('');
    out.innerHTML = '<section class="lw-card" style="margin-top:20px"><h2>' + esc(T('Michigan, ' + month(m), 'ميشيغان، ' + month(m))) + '</h2><p>' + esc(note(st)) + '</p></section>' +
      (rows ? '<section style="margin-top:24px"><h2>' + esc(T('By county', 'حسب المقاطعة')) + '</h2><div style="overflow-x:auto"><table class="mk-t"><thead><tr><th scope="col">' + esc(T('County', 'المقاطعة')) + '</th><th scope="col">' + esc(T('Days on market', 'أيام العرض')) +
        '</th><th scope="col">' + esc(T('Change in a year', 'التغير في عام')) + '</th><th scope="col">' + esc(T('Median list price', 'وسيط سعر العرض')) + '</th><th scope="col">' + esc(T('Price change in a year', 'تغير السعر في عام')) + '</th></tr></thead><tbody>' + rows + '</tbody></table></div></section>' : '') +
      '<p class="fine" style="margin-top:12px">' + esc(T('Updated ' + d.updated + '. New numbers come out early each month.', 'آخر تحديث ' + d.updated + '. تصدر الأرقام الجديدة في أوائل كل شهر.')) + '</p>';
  }).catch(() => { out.innerHTML = '<p>' + esc(T('The numbers for this month are not in yet. Please check back soon.', 'أرقام هذا الشهر لم تصل بعد. عُد قريبًا من فضلك.')) + '</p>'; });
})();
