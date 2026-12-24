// Lane web: a map of the open deals on the private buyer page. Leaflet and OpenStreetMap tiles, as on the deal page.
(function(){
  'use strict';
  const C = window.TRACKER_CONFIG || {};
  const m = location.hash.match(/[#&]t=([A-Za-z0-9_-]{16,64})/), main = document.getElementById('wpMain');
  if (!m || !main || !C.supabaseUrl) return;
  const load = (tag, attrs) => new Promise((ok, no) => { const e = document.createElement(tag); Object.assign(e, attrs); e.onload = ok; e.onerror = no; document.head.append(e); });
  (async function(){
    const r = await fetch(C.supabaseUrl + '/rest/v1/rpc/buyer_deal_points', { method:'POST', headers:{ apikey:C.supabaseKey, 'Content-Type':'application/json' }, body:JSON.stringify({ p_token:m[1] }) });
    const list = r.ok ? await r.json() : [];
    if (!Array.isArray(list) || !list.length) return;
    const base = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/';
    await load('link', { rel:'stylesheet', href:base + 'leaflet.min.css', crossOrigin:'anonymous' });
    await load('script', { src:base + 'leaflet.min.js', crossOrigin:'anonymous' });
    const card = document.createElement('div');
    card.className = 'wp-card';
    card.innerHTML = '<h2>Deal map</h2><div style="height:320px;border-radius:12px;position:relative;z-index:0"></div><p class="wp-hint">Larger circles show a general area, not the exact address.</p>';
    main.after(card);
    const L = window.L, map = L.map(card.querySelector('div'), { scrollWheelZoom:false });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom:18, attribution:'&copy; OpenStreetMap contributors' }).addTo(map);
    const pts = list.map(d => {
      const at = [+d.lat, +d.lng], a = document.createElement('a');
      a.textContent = d.title || 'See the deal';
      if (/^[\w-]+$/.test(d.slug || '')) a.href = '/deal/#s=' + d.slug;
      L.circleMarker(at, { radius:d.exact ? 8 : 16, color:'#14213D', weight:2, fillColor:'#E3AA35', fillOpacity:d.exact ? 1 : .4 }).addTo(map).bindPopup(a);
      return at;
    });
    map.fitBounds(pts, { padding:[30, 30], maxZoom:12 });
  })().catch(() => {});
})();
