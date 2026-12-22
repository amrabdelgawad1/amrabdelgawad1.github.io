(async function(){
  const cfg = window.TRACKER_CONFIG || {}, id = new URLSearchParams(location.search).get('id') || 'course', box = document.getElementById('sBody');
  document.getElementById('sPrint').onclick = () => window.print();
  const el = (tag, text) => { const e = document.createElement(tag); if (text) e.textContent = text; return e; };
  try {
    const r = await fetch(cfg.supabaseUrl + '/rest/v1/rpc/course_catalog_one', { method:'POST', headers:{ 'Content-Type':'application/json', apikey:cfg.supabaseKey, Authorization:'Bearer ' + cfg.supabaseKey }, body:JSON.stringify({ p_id:id }) });
    const c = await r.json();
    const mods = c && c.outline && c.outline.modules;
    if (!mods || !mods.length) { box.textContent = 'No lesson list is published for this course yet.'; return; }
    box.textContent = '';
    document.querySelector('.wp-hero h1').textContent = c.name; document.title = c.name + ' syllabus';
    document.getElementById('sBack').href = '/courses/c/?id=' + encodeURIComponent(id);
    mods.forEach(m => { box.append(el('h2', 'Module ' + m.n + ': ' + m.t)); if (m.about) box.append(el('p', m.about));
      const ul = el('ul'); (m.lessons || []).forEach(l => ul.append(el('li', l))); box.append(ul); });
  } catch (e) { box.textContent = 'This list could not load. Please try again.'; }
})();
