(function(){
  const q = document.getElementById('q'), res = document.getElementById('res'), count = document.getElementById('count');
  let list = null;
  function run(){
    const words = q.value.trim().toLowerCase().split(/\s+/).filter(w => w.length > 1);
    res.textContent = ''; count.textContent = '';
    if (!list || !words.length) return;
    const hits = list.map(p => {
      const t = p.t.toLowerCase(), d = (p.d + ' ' + p.h).toLowerCase(), x = p.x.toLowerCase();
      let s = 0;
      for (const w of words) { const n = t.includes(w) ? 10 : d.includes(w) ? 4 : x.includes(w) ? 1 : 0; if (!n) return null; s += n; }
      return [s, p];
    }).filter(Boolean).sort((a, b) => b[0] - a[0]).slice(0, 20);
    count.textContent = hits.length ? hits.length + (hits.length === 1 ? ' page' : ' pages') : 'Nothing found. Try another word.';
    hits.forEach(([, p]) => {
      const a = document.createElement('a'), h = document.createElement('h2'), d = document.createElement('p');
      a.href = p.u; a.className = 'wp-card'; a.style.display = 'block'; a.style.marginBottom = '12px'; h.textContent = p.t; d.textContent = p.d; a.append(h, d); res.append(a);
    });
  }
  fetch('/search-index.json').then(r => r.json()).then(j => { list = j; const w = new URLSearchParams(location.search).get('q'); if (w) q.value = w; run(); })
    .catch(() => { count.textContent = 'Search could not load. Try again in a moment.'; });
  q.addEventListener('input', run);
})();
