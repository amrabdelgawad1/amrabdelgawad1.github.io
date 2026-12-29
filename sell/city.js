// Seller city pages (Dec 29 2026): /sell/<city>/ shows that county's latest listing numbers from /market/michigan/data.json
// (Realtor.com through FRED, refreshed monthly by the site build) under the city photo.
(function(){
  'use strict';
  const box = document.getElementById('cityMarket'); if (!box) return;
  const fips = box.dataset.fips, county = box.dataset.county, city = box.dataset.city;
  const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const month = m => MONTHS[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4);
  const money = v => '$' + Math.round(v).toLocaleString('en-US');
  fetch('/market/michigan/data.json', { cache:'no-cache' }).then(r => r.ok ? r.json() : Promise.reject()).then(d => {
    const a = (d.areas || []).find(x => x.code === fips); if (!a || !(a.dom || a.price)) return;
    const s = [];
    if (a.dom) s.push('homes for sale sat a median of ' + a.dom.value + ' days on the market');
    if (a.price) s.push('the median list price was ' + money(a.price.value));
    if (a.reduced && a.active && a.active.value) s.push('about ' + Math.round(100 * a.reduced.value / a.active.value) + '% of listings cut their price');
    const h = document.createElement('h2'); h.textContent = 'The market around ' + city + ', ' + month((a.dom || a.price).month);
    const p = document.createElement('p');
    p.textContent = 'In ' + county + ', ' + s.join(', ').replace(/, ([^,]*)$/, s.length > 2 ? ', and $1' : ' and $1') + '. These are listing numbers from Realtor.com, not sale prices. ';
    const more = document.createElement('a'); more.href = '/market/michigan/'; more.textContent = 'More Michigan numbers'; p.append(more);
    box.append(h, p); box.hidden = false;
  }).catch(() => {});
})();
