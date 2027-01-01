// Checklist round 6 (Dec 22 2026): the public pages that read Atlas' public doors (no sign-in, nothing private):
// /ask-me/ (answers only from this site's pages), /stats/, /changelog/, /now/, /reading/, /why-egypt/ (live clocks),
// /free-tools/closing-costs/ (all in the browser) and /free-tools/rent-estimate/ (Census data through the Worker).
(function(){
  'use strict';
  const AR = document.documentElement.lang === 'ar', T = (en, ar) => AR ? ar : en;
  const API = 'https://amr-assistant.amrabdelgawad423.workers.dev';
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
  const num = n => Number(n).toLocaleString('en-US');
  const money = n => '$' + Math.round(n).toLocaleString('en-US');
  const day = d => { const t = Date.parse(d + 'T12:00:00Z'); return isNaN(t) ? esc(d) : new Date(t).toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric' }); };
  const get = p => fetch(API + p).then(r => r.ok ? r.json() : Promise.reject(new Error(r.status)));
  const sorry = el => { if (el) el.innerHTML = '<p>' + T('This couldn’t load just now. Please try again in a minute.', 'ما حملش دلوقتي. جرب تاني بعد دقيقة.') + '</p>'; };

  // ---------------------------------------------------------------- ask me anything
  if ($('w6Ask')) {
    $('w6Ask').addEventListener('submit', async e => {
      e.preventDefault();
      const q = $('w6AskQ').value.trim(), out = $('w6AskOut'), go = $('w6AskGo');
      if (q.length < 4) { out.innerHTML = '<p>Type a question first.</p>'; return; }
      go.disabled = true; out.innerHTML = '<p>Reading the site…</p>';
      try {
        const r = await fetch(API + '/public/ask', { method:'POST', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify({ q }) }).then(x => x.json());
        if (r.error) out.innerHTML = '<p>' + esc(r.error) + '</p>';
        else out.innerHTML = '<div class="w6-answer"><p>' + esc(r.answer).replace(/\n+/g, '</p><p>') + '</p></div>' +
          (r.sources && r.sources.length ? '<p class="fine">From: ' + r.sources.map(s => '<a href="' + esc(s.u) + '">' + esc(s.t) + '</a>').join(' · ') + '</p>' : '');
      } catch (_) { sorry(out); }
      go.disabled = false;
    });
  }

  // ---------------------------------------------------------------- public numbers
  if ($('w6Stats')) {
    get('/public/stats').then(s => {
      const f = [[s.courses, 'courses open now'], [s.lessons, 'lessons'], [s.modules, 'modules ready'], [s.arabic, 'courses in Arabic too'],
        [s.building, 'courses being built'], [s.hours, 'hours of lessons'], [s.students, 'students'], [s.graduates, 'certificates issued'],
        [s.dials, 'calls dialed in the portal'], [s.conversations, 'seller conversations logged']].filter(x => x[0]);
      $('w6Stats').innerHTML = f.map(x => '<div class="wp-fact"><b>' + num(x[0]) + '</b><span>' + x[1] + '</span></div>').join('');
      if ($('w6StatsAt')) $('w6StatsAt').textContent = 'Counted ' + new Date(s.at).toLocaleString('en-US', { dateStyle:'medium', timeStyle:'short' }) + '.';
    }).catch(() => sorry($('w6Stats')));
  }

  // ---------------------------------------------------------------- course changelog and the now page
  const logItems = list => '<ul class="w6-log">' + list.map(i => '<li><time>' + day(i.day) + '</time> ' + esc(i.what) + '</li>').join('') + '</ul>';
  if ($('w6Log')) {
    get('/public/changelog').then(r => {
      const c = r.courses.filter(x => x.items.length);
      $('w6Log').innerHTML = c.length ? c.map(x => '<div class="wp-card" id="c-' + esc(x.key) + '"><h2>' + esc(x.name) + '</h2>' + logItems(x.items.slice(0, 8)) + '</div>').join('') : '<div class="wp-card"><p>No changes listed yet.</p></div>';
    }).catch(() => sorry($('w6Log')));
  }
  if ($('w6NowLog')) {
    const month = new Date().toISOString().slice(0, 7);
    get('/public/changelog').then(r => {
      const rows = r.courses.map(c => ({ name:c.name, n:c.items.filter(i => i.day.slice(0, 7) === month).length })).filter(x => x.n);
      $('w6NowLog').innerHTML = rows.length ? '<ul class="w6-list">' + rows.map(x => '<li><b>' + esc(x.name) + ':</b> ' + x.n + ' update' + (x.n === 1 ? '' : 's') + ' this month</li>').join('') + '</ul>' : '<p>No course changes yet this month.</p>';
    }).catch(() => sorry($('w6NowLog')));
    get('/public/stats').then(s => {
      $('w6NowBuild').innerHTML = s.building ? '<p>' + s.building + ' course' + (s.building === 1 ? ' is' : 's are') + ' being built right now. They show on the <a href="/courses/">courses page</a> with a waitlist until they open.</p>' : '<p>Every listed course is open. See the <a href="/courses/">courses page</a>.</p>';
    }).catch(() => sorry($('w6NowBuild')));
    get('/public/books').then(b => { const x = b.books[0]; $('w6NowRead').innerHTML = x ? '<p>Last finished: <b>' + esc(x.title) + '</b>. <a href="/reading/">The reading list</a></p>' : '<p>Nothing shared yet.</p>'; }).catch(() => sorry($('w6NowRead')));
  }

  // ---------------------------------------------------------------- reading list
  if ($('w6Books')) {
    get('/public/books').then(r => {
      $('w6Books').innerHTML = r.books.length ? r.books.map(b => '<div class="wp-card"><h2>' + esc(b.title) + '</h2>' + (b.notes ? '<p>' + esc(b.notes) + '</p>' : '') + (b.day ? '<p class="fine">Finished ' + day(b.day) + '</p>' : '') + '</div>').join('') : '<div class="wp-card"><p>No books shared yet. Check back soon.</p></div>';
    }).catch(() => sorry($('w6Books')));
  }

  // ---------------------------------------------------------------- why Egypt: live clocks and the overlap
  if ($('w6Clock')) {
    const t = (tz, d) => new Intl.DateTimeFormat('en-US', { timeZone:tz, hour:'numeric', minute:'2-digit', weekday:'short' }).format(d || new Date());
    const tick = () => { $('w6Clock').innerHTML = [['Alexandria, Egypt', 'Africa/Cairo'], ['New York', 'America/New_York'], ['Chicago', 'America/Chicago'], ['Los Angeles', 'America/Los_Angeles']].map(c => '<div><b>' + t(c[1]) + '</b><span>' + c[0] + '</span></div>').join(''); };
    tick(); setInterval(tick, 30000);
    const offset = (tz, d) => { const p = new Intl.DateTimeFormat('en-US', { timeZone:tz, hourCycle:'h23', year:'numeric', month:'numeric', day:'numeric', hour:'numeric', minute:'numeric' }).formatToParts(d); const g = k => +p.find(x => x.type === k).value; return (Date.UTC(g('year'), g('month') - 1, g('day'), g('hour'), g('minute')) - d.getTime()) / 60000; };
    const overlap = () => {
      const tz = $('w6Tz').value, now = new Date(), diff = (offset('Africa/Cairo', now) - offset(tz, now)) / 60;
      const at = h => { const x = ((h + diff) % 24 + 24) % 24; return new Date(Date.UTC(2000, 0, 1, Math.floor(x), Math.round((x % 1) * 60))).toLocaleTimeString('en-US', { timeZone:'UTC', hour:'numeric', minute:'2-digit' }); };
      $('w6Overlap').innerHTML = '<p>Egypt is <b>' + diff + ' hours</b> ahead of you today.</p><ul class="w6-list"><li>Your 9:00 AM is my ' + at(9) + '.</li><li>Your 12:00 PM is my ' + at(12) + '.</li><li>Your 5:00 PM is my ' + at(17) + '.</li><li>Your 8:00 PM, the last good time to call sellers in most states, is my ' + at(20) + '.</li></ul><p>I work these hours as my normal shift, so your calls go out during your day.</p>';
    };
    $('w6Tz').addEventListener('change', overlap); overlap();
  }

  // ---------------------------------------------------------------- closing cost estimator
  // Statewide base transfer tax as a share of the price, checked Dec 2026. Local add-ons (city, county) are not included.
  // null means it depends on the county, city or price band, so the visitor types their own rate.
  const TAX = { AL:[0.1], AK:[0], AZ:[0, 'A flat $2 affidavit fee instead of a tax.'], AR:[0.33], CA:[0.11, 'County rate; some cities add more.'], CO:[0.01], CT:[null, 'State and town rates depend on the price.'],
    DE:[null, 'Usually 4% or more, split between buyer and seller.'], DC:[null], FL:[0.7, 'Miami-Dade is 0.6%.'], GA:[0.1], HI:[null, 'Depends on the price.'], ID:[0], IL:[0.15, 'State and county; Chicago and some towns add more.'],
    IN:[0], IA:[0.16], KS:[0], KY:[0.1], LA:[0, 'A few parishes charge small fees.'], ME:[0.44, 'Usually split, 0.22% each.'], MD:[null, 'State plus county; it varies a lot.'], MA:[0.456, 'Barnstable County is higher.'],
    MI:[0.86, 'State 0.75% plus county 0.11%.'], MN:[0.33], MS:[0], MO:[0], MT:[0], NE:[0.225], NV:[0.39, 'Clark County is 0.51%.'], NH:[1.5, 'Usually split, 0.75% each.'], NJ:[null, 'Depends on the price.'],
    NM:[0], NY:[0.4, 'New York City and homes over $1 million pay more.'], NC:[0.2], ND:[0], OH:[null, 'Set by each county.'], OK:[0.15], OR:[0, 'Washington County charges 0.1%.'], PA:[2, 'State 1% plus usually 1% local, often split.'],
    RI:[0.46], SC:[0.37], SD:[0.1], TN:[0.37, 'Usually paid by the buyer.'], TX:[0], UT:[0], VT:[null, 'Usually paid by the buyer; rate depends on the property.'], VA:[0.35, 'Grantor tax plus recordation tax, split by custom.'],
    WA:[null, 'Graduated by price.'], WV:[null, 'State plus county.'], WI:[0.3], WY:[0] };
  const NAMES = { AL:'Alabama', AK:'Alaska', AZ:'Arizona', AR:'Arkansas', CA:'California', CO:'Colorado', CT:'Connecticut', DE:'Delaware', DC:'District of Columbia', FL:'Florida', GA:'Georgia', HI:'Hawaii', ID:'Idaho', IL:'Illinois', IN:'Indiana', IA:'Iowa', KS:'Kansas', KY:'Kentucky', LA:'Louisiana', ME:'Maine', MD:'Maryland', MA:'Massachusetts', MI:'Michigan', MN:'Minnesota', MS:'Mississippi', MO:'Missouri', MT:'Montana', NE:'Nebraska', NV:'Nevada', NH:'New Hampshire', NJ:'New Jersey', NM:'New Mexico', NY:'New York', NC:'North Carolina', ND:'North Dakota', OH:'Ohio', OK:'Oklahoma', OR:'Oregon', PA:'Pennsylvania', RI:'Rhode Island', SC:'South Carolina', SD:'South Dakota', TN:'Tennessee', TX:'Texas', UT:'Utah', VT:'Vermont', VA:'Virginia', WA:'Washington', WV:'West Virginia', WI:'Wisconsin', WY:'Wyoming' };
  if ($('w6Cc')) {
    const st = $('ccState');
    st.innerHTML = Object.keys(NAMES).map(k => '<option value="' + k + '"' + (k === 'MI' ? ' selected' : '') + '>' + NAMES[k] + '</option>').join('');
    const setTax = () => { const t = TAX[st.value] || [null]; $('ccTax').value = t[0] == null ? '' : t[0]; $('ccNote').textContent = (t[0] == null ? T('Type the rate for your county or city. ', 'اكتب النسبة بتاعة المقاطعة أو المدينة. ') : T('Statewide base rate, checked Dec 2026. ', 'النسبة الأساسية للولاية، متراجعة في ديسمبر 2026. ')) + (AR || !t[1] ? '' : t[1]); calc(); };
    const v = id => Math.max(0, Number($(id).value) || 0);
    const calc = () => {
      const p = v('ccPrice'); if (!p) { $('ccOut').innerHTML = '<p>' + T('Enter the sale price.', 'اكتب سعر البيع.') + '</p>'; return; }
      const rows = [[T('Transfer tax', 'ضريبة نقل الملكية'), p * v('ccTax') / 100], [T('Title and escrow', 'السند وحساب الضمان'), p * v('ccTitle') / 100], [T('Recording and other fees', 'التسجيل ورسوم تانية'), v('ccFees')], [T('Agent commission', 'عمولة الوكيل'), p * v('ccAgent') / 100], [T('Loan costs', 'تكاليف القرض'), p * v('ccLoan') / 100]].filter(r => r[1] > 0);
      const total = rows.reduce((s, r) => s + r[1], 0), who = $('ccWho').value;
      $('ccOut').innerHTML = '<table class="w6-table"><tbody>' + rows.map(r => '<tr><th scope="row">' + r[0] + '</th><td>' + money(r[1]) + '</td></tr>').join('') +
        '<tr class="w6-total"><th scope="row">' + T('Estimated total', 'الإجمالي التقريبي') + '</th><td>' + money(total) + '</td></tr></tbody></table><p>' + T('About ', 'حوالي ') + '<b>' + (total / p * 100).toFixed(1) + '%</b>' + T(' of the price. ', ' من السعر. ') +
        (who === 'seller' ? T('The seller would walk away with about <b>' + money(p - total) + '</b> before any loan payoff.', 'البايع هيطلع بحوالي <b>' + money(p - total) + '</b> قبل سداد أي قرض.') : T('The buyer would need about <b>' + money(p + total) + '</b> including the price.', 'المشتري هيحتاج حوالي <b>' + money(p + total) + '</b> شامل السعر.')) + '</p>';
    };
    st.addEventListener('change', setTax); $('w6Cc').addEventListener('input', e => { if (e.target !== st) calc(); }); $('w6Cc').addEventListener('submit', e => e.preventDefault());
    setTax();
  }

  // ---------------------------------------------------------------- deal of the week archive (checklist round 7)
  if ($('w6Past')) {
    const PHOTOS = 'https://vepqjjophogryvbkfgcu.supabase.co/storage/v1/object/public/deal-pages/';
    get('/public/dotw-archive').then(r => {
      const list = (r.deals || []).filter(d => /^[\w-]+$/.test(d.slug || ''));
      if (!list.length) return;
      $('w6Past').hidden = false;
      $('w6PastList').innerHTML = list.map(d => {
        const facts = [d.beds ? d.beds + ' bd' : '', d.baths ? d.baths + ' ba' : '', d.sqft ? num(d.sqft) + ' sq ft' : '', d.acres ? num(d.acres) + ' acres' : ''].filter(Boolean).join(' · ');
        const img = typeof d.photo === 'string' && /^[\w\/.-]+$/.test(d.photo) ? '<img src="' + esc(PHOTOS + d.photo) + '" alt="" loading="lazy" style="width:100%;border-radius:10px;margin-bottom:10px">' : '';
        return '<a class="wp-card wp-post" href="/deal/#s=' + esc(d.slug) + '">' + img + '<h2>' + esc(d.title || 'Deal') + '</h2><p>' + esc([d.place, d.price ? money(d.price) : '', facts].filter(Boolean).join(' · ')) + '</p><p class="fine">Deal of the week from ' + day(d.week) + '</p></a>';
      }).join('');
    }).catch(() => {});
  }

  // ---------------------------------------------------------------- rent estimate
  if ($('w6Rent')) {
    const show = async zip => {
      const out = $('rOut'); out.innerHTML = '<p>' + T('Looking up ', 'بندور على ') + esc(zip) + '…</p>';
      try {
        const r = await get('/public/rent?zip=' + encodeURIComponent(zip));
        if (r.error && r.source) { out.innerHTML = '<p>' + T('Rent look-ups are still being set up and open soon. Until then, the Census Bureau\u2019s own data site has the same figures.', 'البحث عن الإيجار لسه بيتجهز. لحد ما يفتح، موقع بيانات التعداد الأمريكي فيه نفس الأرقام.') + '</p>'; return; }
        if (r.error) { out.innerHTML = '<p>' + esc(r.error) + '</p>'; return; }
        const rows = [[T('All rentals (median)', 'كل الإيجارات (الوسيط)'), r.median], [T('Studio', 'ستوديو'), r.studio], [T('1 bedroom', 'أوضة نوم'), r.one], [T('2 bedrooms', 'أوضتين'), r.two], [T('3 bedrooms', '3 أوض'), r.three], [T('4 bedrooms', '4 أوض'), r.four]].filter(x => x[1]);
        out.innerHTML = '<table class="w6-table"><tbody>' + rows.map(x => '<tr><th scope="row">' + x[0] + '</th><td>' + money(x[1]) + T(' a month', ' في الشهر') + '</td></tr>').join('') + '</tbody></table><p class="fine">ZIP ' + esc(r.zip) + ', Census American Community Survey ' + (r.year - 4) + T(' to ', ' لـ ') + r.year + T('. Bedroom groups with too few rentals are left out.', '. الفئات اللي إيجاراتها قليلة قوي مش ظاهرة.') + '</p>';
      } catch (_) { sorry(out); }
    };
    $('w6Rent').addEventListener('submit', e => { e.preventDefault(); const z = $('rZip').value.trim(); if (!/^\d{5}$/.test(z)) { $('rOut').innerHTML = '<p>' + T('Type a 5 digit ZIP code.', 'اكتب ZIP من 5 أرقام.') + '</p>'; return; } history.replaceState(null, '', '?zip=' + z); show(z); });
    const z0 = new URLSearchParams(location.search).get('zip'); if (z0 && /^\d{5}$/.test(z0)) { $('rZip').value = z0; show(z0); }
  }
})();
