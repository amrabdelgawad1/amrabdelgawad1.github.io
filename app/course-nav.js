// Course navigation shared by the Learning Hub (/app/learn/) and the course pages (/app/#coursehome/<key>):
// course covers, module thumbnails, the recommended path, and each course's modules and lessons with direct links.
// Lesson titles come from the private course files, so only people with access to a course can list them.
(function(){
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const en = v => v && typeof v === 'object' ? (v.en || Object.values(v)[0] || '') : (v || '');
  const BASE = {
    acq:{ title:'Real Estate Acquisitions', short:'Acquisitions', path:'/course/', bg:'#13211A', accent:'#F2733A', text:'#F3F5F1' },
    mkt:{ title:'Marketing', short:'Marketing', path:'/app/course/', bg:'#FFD400', accent:'#B0005F', text:'#111111', js:'/app/course/marketing/course.js?v=20', glob:'COURSE', pid:'mkt2' },
    psy:{ title:'Psychology and Therapy', short:'Psychology', path:'/app/psychology/', bg:'#0F1A2B', accent:'#F4A340', text:'#F2F4F7' },
    dsp:{ title:'Real Estate Dispositions', short:'Dispositions', path:'/app/dispo/', bg:'#0B2A24', accent:'#3FD3B2', text:'#F2F7F5', js:'/app/dispo/course.js?v=3', glob:'DSP_COURSE' },
    hts:{ title:'High-Ticket Sales', short:'High-Ticket Sales', path:'/app/hts/', bg:'#1F1B45', accent:'#8C84D8', text:'#F4F3FF', js:'/app/hts/course.js?v=2', glob:'HTS_COURSE' },
    own:{ title:'Wholesaling Your Own Deals', short:'Your own deals', path:'/app/own/', bg:'#2B1E0C', accent:'#E8B86A', text:'#FBF3E6', js:'/app/own/course.js?v=1', glob:'OWN_COURSE' },
    cold:{ title:'The Cold Calling Playbook', short:'Cold Calling', path:'/app/cold/', bg:'#10283F', accent:'#5B9BE0', text:'#F2F6FB', js:'/app/cold/course.js?v=2', glob:'COLD_COURSE' },
    lead:{ title:'The Lead Management Playbook', short:'Lead Management', path:'/app/lead/', bg:'#3A1420', accent:'#FF8A3D', text:'#FFF3EC', js:'/app/lead/course.js?v=2', glob:'LEAD_COURSE' }
  };
  const extra = k => (window.EXTRA_COURSES || []).find(c => c.key === k);
  function meta(key){
    const x = extra(key);
    if (x) return { title:x.title, short:x.short, path:x.path, bg:x.look.bg, accent:x.look.accent, text:x.look.soft, js:x.path + 'course.js?v=' + (x.v || 1), extra:x };
    return BASE[key] || null;
  }
  const TOPICS = [
    { id:'re', name:'Real estate', keys:['cold', 'lead', 'acq', 'dsp', 'own', 'land', 'comps', 'cfin', 'skip', 'tc', 'rent', 'probate', 'prefc', 'remath', 'drive'] },
    { id:'sales', name:'Sales', keys:['hts', 'close', 'objx', 'b2b', 'spsy', 'tcpa'] },
    { id:'skills', name:'Skills and business', keys:['mkt', 'psy', 'reva', 'pm', 'crm', 'upwork', 'seo'] }
  ];
  const PATHS = [
    { name:'Caller to your own deals', keys:['cold', 'lead', 'acq', 'dsp', 'own', 'mkt'] },
    { name:'Sales closer', keys:['close', 'objx', 'hts'] }
  ];

  // ---------- recommended path ----------
  // here: the course being viewed (or '' on the hub). coverOf(key) returns cover HTML; keys without one are skipped.
  function pathHtml(p, here, coverOf){
    const keys = p.keys.filter(k => coverOf(k));
    if (keys.length < 2) return '';
    const at = keys.indexOf(here);
    return '<section class="cn-pathwrap" aria-label="' + esc(p.name) + '"><h2 class="cn-h">' + (at < 0 ? 'Your path: ' + esc(p.name.toLowerCase()) : 'Your path') + '</h2><ol class="cn-path">' +
      keys.map((k, i) => {
        const m = meta(k);
        const label = at < 0 ? (i + 1) + '. ' + m.short : i === at ? 'You are here' : i === at + 1 ? 'Next: ' + m.short : (i + 1) + '. ' + m.short;
        return '<li' + (i === at ? ' class="is-here"' : '') + '><a href="/app/#coursehome/' + k + '"' + (i === at ? ' aria-current="page"' : '') + '>' + coverOf(k) + '<span>' + esc(label) + '</span></a></li>';
      }).join('') + '</ol></section>';
  }

  // ---------- loading ----------
  const scripts = {};
  function loadScript(src){
    const file = src.split('?')[0];
    if ([...document.scripts].some(s => (s.getAttribute('src') || '').split('?')[0].replace(/^(?!\/)/, '/app/') === file)) return Promise.resolve();
    return scripts[file] || (scripts[file] = new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => { delete scripts[file]; rej(new Error('script')); }; document.head.appendChild(s); }));
  }
  async function config(key){
    const m = meta(key);
    if (!m || !m.js) return {};
    await loadScript(m.js);
    return (m.extra ? (window.EXTRA_COURSE_CFG || {})[key] : window[m.glob]) || {};
  }
  async function file(db, course, name){
    const bucket = window.AmrCourseFiles ? window.AmrCourseFiles(db) : db.storage.from('course-content');
    let stamp = '';
    try { const l = await bucket.list(course, { search:name }); const f = (l.data || []).find(x => x.name === name); stamp = f ? (f.updated_at || (f.metadata || {}).lastModified || '') : ''; } catch(e){}
    const url = stamp && '/_course-cache/' + course + '/' + name + '/' + encodeURIComponent(stamp);
    let cache = null; try { cache = await caches.open('course-content-v1'); } catch(e){}
    if (url && cache) { try { const hit = await cache.match(url); if (hit) return await hit.json(); } catch(e){} }
    const x = await bucket.download(course + '/' + name);
    if (x.error || !x.data) throw new Error('no content');
    const text = await x.data.text(), json = JSON.parse(text);
    if (url && cache) { try { await cache.put(url, new Response(text, { headers:{ 'Content-Type':'application/json' } })); } catch(e){} }
    return json;
  }

  // Modules with their lessons: [{ id, n, title, group, href, lessons:[{ n, t, href }] }]
  const mem = {};
  function modules(db, key){
    if (mem[key]) return mem[key];
    const job = (async () => {
      const m = meta(key);
      if (key === 'acq') {
        const r = await db.rpc('course_state', { p_content:true });
        if (r.error || !r.data) throw new Error('no content');
        return (r.data.modules || []).map(md => {
          const lessons = [];
          (md.items || []).forEach(it => (it.type === 'group' ? (it.items || []) : [it]).forEach(c => {
            if (c.type !== 'lesson') return;
            const t = String(c.shortTitle || c.title || ('Lesson ' + c.id)).replace(/^(lesson\s+)?[\d.]+\s*[·:.-]?\s*/i, '');
            lessons.push({ n:c.id, t:t || 'Lesson ' + c.id, href:m.path + '#/m/' + md.id + '/l/' + c.id });
          }));
          return { id:md.id, n:md.number, title:md.title, href:m.path + '#/m/' + md.id, lessons };
        });
      }
      if (key === 'psy') {
        const k = await file(db, 'psy', 'content.json');
        return (k.modules || []).map(md => ({ id:md.id, n:md.num, title:en(md.title), href:m.path + '#/' + md.id,
          lessons:(md.items || []).filter(i => i.type === 'section').map(i => ({ n:i.label || '', t:en(i.title), href:m.path + '#/' + md.id + '/' + i.id })) }));
      }
      const C = await config(key), plan = C.plan || [];
      let body = {};
      if (key !== 'hts') { try { body = (await file(db, key === 'mkt' ? 'marketing' : key, 'content.json')).modules || {}; } catch(e){} }
      return plan.map((p, i) => {
        const b = body[p.id], href = m.path + '#/' + p.id;
        return { id:p.id, n:i + 1, title:p.t, group:(C.stages || [])[p.stage], href,
          lessons:((b && b.parts) || []).map((x, j) => ({ n:(i + 1) + '.' + (j + 1), t:x.t, href:href + '/' + (j + 1) })) };
      });
    })();
    mem[key] = job; job.catch(() => { delete mem[key]; });
    return job;
  }

  // ---------- module thumbnails: the same 16:9 poster the course players draw ----------
  const ctx = document.createElement('canvas').getContext('2d');
  function thumb(look, n, title){
    const words = String(title).toUpperCase().split(' '); let size = 92, lines;
    const wrap = () => { ctx.font = '400 ' + size + 'px Anton, Impact, sans-serif'; const out = []; let line = '';
      words.forEach(w => { const s = line ? line + ' ' + w : w; if (ctx.measureText(s).width > 760 && line) { out.push(line); line = w; } else line = s; }); if (line) out.push(line); return out; };
    lines = wrap();
    while ((lines.length > 3 || lines.some(l => ctx.measureText(l).width > 760)) && size > 50) { size -= 4; lines = wrap(); }
    const lh = Math.round(size * 1.05), top = 370 - (lines.length * lh) / 2 + size * .8;
    return '<svg viewBox="0 0 1280 720" aria-hidden="true" focusable="false"><rect width="1280" height="720" fill="' + look.bg + '"/><g transform="translate(930 50) scale(1.55)">' + (look.emblem || '') + '</g>' +
      '<g fill="' + (look.ink || '#111') + '" font-family="Anton, Impact, sans-serif" font-size="' + size + '">' + lines.map((l, i) => '<text x="96" y="' + Math.round(top + i * lh) + '">' + esc(l) + '</text>').join('') + '</g>' +
      '<text x="1184" y="660" text-anchor="end" fill="' + look.num + '" font-family="Anton, Impact, sans-serif" font-size="210">' + String(n).padStart(2, '0') + '</text></svg>';
  }
  // emblem: the course cover's emblem (an <svg> string), used when the course has no thumbnail look of its own
  async function lookOf(key, emblem){
    const m = meta(key), C = key === 'acq' || key === 'psy' ? {} : await config(key).catch(() => ({}));
    if (C.look) return { bg:C.look.bg, num:C.look.num, emblem:C.look.emblem };
    if (key === 'mkt') return { bg:'#FFD400', num:'#E4007C', emblem:String(emblem || '').replace(/^<svg[^>]*>|<\/svg>$/g, '') };
    return { bg:m.bg, num:m.accent, ink:m.text, emblem:String(emblem || '').replace(/^<svg[^>]*>|<\/svg>$/g, '') };
  }

  // ---------- one module's lessons as links ----------
  const lessonsHtml = md => (md.lessons.length ? md.lessons.map(l => '<a href="' + esc(l.href) + '">' + (l.n ? '<b>' + esc(l.n) + '</b>' : '') + '<span>' + esc(l.t) + '</span></a>').join('') : '') +
    '<a class="cn-all" href="' + esc(md.href) + '"><span>Open the module</span></a>';

  // ---------- light / midnight, one small icon (the same saved choice as Display in the portal menu) ----------
  const ICON = { sun:'M12 8a4 4 0 1 0 0 8a4 4 0 0 0 0-8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4', moon:'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z' };
  function moodButton(){
    const root = document.documentElement, b = document.createElement('button');
    b.type = 'button'; b.className = 'cn-mood';
    const paint = () => { const dark = root.getAttribute('data-mood') === 'midnight', words = dark ? 'Light' : 'Midnight';
      b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICON[dark ? 'sun' : 'moon'] + '"/></svg>'; b.title = words; b.setAttribute('aria-label', words); };
    b.addEventListener('click', () => {
      const now = root.getAttribute('data-mood') || 'paper'; let next = 'midnight';
      try { if (now === 'midnight') next = localStorage.getItem('l5.lightmood') || 'paper'; else localStorage.setItem('l5.lightmood', now); localStorage.setItem('portalMood', next); }
      catch(e){ if (now === 'midnight') next = 'paper'; }
      if (next === 'paper') root.removeAttribute('data-mood'); else root.setAttribute('data-mood', next);
    });
    new MutationObserver(paint).observe(root, { attributes:true, attributeFilter:['data-mood'] });
    paint(); return b;
  }

  // put the icon in the top bar, just before the account (which may sit inside a wrapper)
  function placeMood(top){
    if (!top || top.querySelector('.cn-mood')) return;
    let n = top.querySelector('.p-me');
    while (n && n.parentNode !== top) n = n.parentNode;
    if (n) n.before(moodButton()); else top.append(moodButton());
  }

  window.CourseNav = { placeMood, meta, TOPICS, PATHS, pathHtml, modules, config, thumb, lookOf, lessonsHtml };
})();
