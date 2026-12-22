(async function(){
  const cfg = window.TRACKER_CONFIG || {}, box = document.getElementById('rm');
  const el = (t, x) => { const e = document.createElement(t); if (x) e.textContent = x; return e; };
  try {
    const r = await fetch(cfg.supabaseUrl + '/rest/v1/rpc/course_catalog_public', { method:'POST', headers:{ 'Content-Type':'application/json', apikey:cfg.supabaseKey, Authorization:'Bearer ' + cfg.supabaseKey }, body:'{}' });
    const j = await r.json(), list = Array.isArray(j) ? j : j.courses;
    if (!list || !list.length) throw 0;
    box.textContent = '';
    [['Open now', c => c.status === 'open'], ['Coming', c => c.status === 'waitlist']].forEach(([h, f]) => {
      const rows = list.filter(f); if (!rows.length) return;
      box.append(el('h2', h)); const ul = el('ul');
      rows.forEach(c => { const li = el('li'), a = el('a', c.name); a.href = '/courses/c/?id=' + encodeURIComponent(c.key); li.append(a);
        const bits = [c.modules_total ? c.modules_total + ' modules' : '', c.lessons ? c.lessons + ' lessons' + (c.status === 'open' ? '' : ' ready') : ''].filter(Boolean).join(', ');
        if (bits) li.append(document.createTextNode(': ' + bits)); ul.append(li); });
      box.append(ul);
    });
  } catch (e) { box.textContent = 'The list could not load. Please try again.'; }
})();
