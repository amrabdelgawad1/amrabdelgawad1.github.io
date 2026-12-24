// Public past deals page: only deals the owner marked as sold and chose to show. No street address.
(function(){
  'use strict';
  const C = window.TRACKER_CONFIG || {}, el = document.getElementById('sdList');
  if (!el) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
  const PHOTOS = 'https://vepqjjophogryvbkfgcu.supabase.co/storage/v1/object/public/deal-pages/';
  const day = s => new Date(s + 'T12:00:00Z').toLocaleDateString('en-US', { month:'short', year:'numeric', timeZone:'UTC' });
  fetch(C.supabaseUrl + '/rest/v1/rpc/sold_deals', { method:'POST', headers:{ apikey:C.supabaseKey, 'Content-Type':'application/json' }, body:'{}' })
    .then(r => r.ok ? r.json() : Promise.reject(new Error(r.status)))
    .then(list => {
      el.className = list.length ? 'wp-deals' : '';
      el.innerHTML = list.length ? list.map(d => '<article class="wp-deal">' +
        (typeof d.photo === 'string' && /^[\w\/.-]+$/.test(d.photo) ? '<img src="' + esc(PHOTOS + d.photo) + '" alt="" loading="lazy">' : '') +
        '<div><h3>' + esc(d.title || 'Deal') + '</h3>' + (d.place ? '<p class="wp-hint">' + esc(d.place) + '</p>' : '') +
        '<p><b>' + (d.price == null ? 'Sold' : 'Sold for $' + Math.round(d.price).toLocaleString('en-US')) + '</b> · ' + esc(day(d.sold_on)) + '</p></div></article>').join('')
        : '<div class="wp-card"><p>No sold deals are posted yet.</p></div>';
    })
    .catch(() => { el.innerHTML = '<p>This couldn’t load just now. Please try again in a minute.</p>'; });
})();
