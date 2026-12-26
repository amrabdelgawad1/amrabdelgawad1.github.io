// Dec 26 2026: a read-only brain link that Amr made in Atlas. It shows area names and memory titles only,
// and stops working at the time he chose (the server deletes the copy then).
(() => {
  const API = 'https://amr-assistant.amrabdelgawad423.workers.dev/public/share?id=';
  const m = document.getElementById('m'), id = (location.hash || '').slice(1).replace(/[^a-z0-9]/g, '');
  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' })[ch]);
  const ended = t => { m.innerHTML = '<div class="end"><h1>' + esc(t) + '</h1><p>Ask the person who sent it for a new link.</p></div>'; dots([]); };
  const col = c => /^#[0-9a-f]{3,8}$/i.test(c) ? c : '#7db7ff';
  function dots(D){
    const c = document.getElementById('c'), g = c.getContext('2d'); let P = [];
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const sz = () => { c.width = c.clientWidth * devicePixelRatio; c.height = c.clientHeight * devicePixelRatio; P = [];
      const L = D.length ? D : [['#7db7ff', 8]];
      L.forEach(([cc, n], k) => { const a = k / L.length * 6.283; for (let i = 0; i < Math.min(220, Math.max(20, n * 3)); i++) { const r = Math.random() * .16 + .04, t = Math.random() * 6.283;
        P.push({ x:.5 + Math.cos(a) * .24 + Math.cos(t) * r, y:.5 + Math.sin(a) * .3 + Math.sin(t) * r * 1.2, c:col(cc), s:Math.random() * 1.6 + .4, p:Math.random() * 6 }); } }); };
    sz(); addEventListener('resize', sz);
    const f = t => { g.clearRect(0, 0, c.width, c.height); for (const q of P) { g.globalAlpha = .35 + .45 * Math.sin(t / 900 + q.p) ** 2; g.fillStyle = q.c; g.beginPath(); g.arc(q.x * c.width, q.y * c.height, q.s * devicePixelRatio, 0, 6.283); g.fill(); } if (!still) requestAnimationFrame(f); };
    requestAnimationFrame(f);
  }
  if (!id) return ended('This link is not complete');
  fetch(API + id, { cache:'no-store', referrerPolicy:'no-referrer' }).then(r => r.json().then(j => ({ ok:r.ok, j }))).then(({ ok, j }) => {
    if (!ok || !j || !Array.isArray(j.areas)) return ended(j && j.error ? j.error : 'This link has ended');
    document.title = j.title + ' · shared brain';
    const until = new Date(j.exp).toLocaleString([], { dateStyle:'medium', timeStyle:'short' });
    m.innerHTML = '<h1>' + esc(j.title) + '</h1><p class="sub">A read-only view, shared until ' + esc(until) + '.</p>' +
      j.areas.map(a => '<section class="a" style="--c:' + col(a.c) + '"><h2>' + esc(a.n) + ' · ' + a.it.length + '</h2>' + (a.d ? '<p>' + esc(a.d) + '</p>' : '') +
        '<ul>' + a.it.map(x => '<li>' + esc(x[0]) + (x[1] ? '<small>' + esc(x[1]) + '</small>' : '') + '</li>').join('') + '</ul></section>').join('') +
      '<p class="foot">Made with Atlas</p>';
    dots(j.areas.map(a => [a.c, a.it.length]));
  }).catch(() => ended('This link could not open. Try again in a minute.'));
})();
