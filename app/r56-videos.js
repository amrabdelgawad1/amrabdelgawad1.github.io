// Round 56 of the Portal Master Feature Plan (Dec 2 2026), part 2:
//   #videos  V4 Video library: every live lesson video in one place (Cloudflare R2, course/content/<module>/videos/),
//            with its cover, the lesson title from the course outline, chapters to jump to, and a share link (7 days).
// Amr only. Reads course_state() for titles and lists R2 through the amr-media Worker; changes nothing.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, $, esc, safe, isOwner, num, card, empty, failed, f, opt } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const pad = n => String(n).padStart(2, '0');
  const clock = ms => { const s = Math.round((+ms || 0) / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, r = s % 60; return (h ? h + ':' + pad(m) : m) + ':' + pad(r); };
  const mb = b => (b / 1048576).toFixed(b < 10485760 ? 1 : 0) + ' MB';
  // lesson ids sort as numbers: 1.2 before 1.10
  const byLesson = (a, b) => { const x = a.id.split('.').map(Number), y = b.id.split('.').map(Number); return (x[0] - y[0]) || ((x[1] || 0) - (y[1] || 0)); };

  V.videos = { title:'Video library', sec:'owner', async open(el, ok){
    if (!isOwner()) { el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return; }
    const body = PX.page(el, 'Voice', 'Video library', 'Every live lesson video in one place. Play one, jump to a chapter, or copy a link to share it for 7 days.');
    if (!window.AmrMedia) { body.innerHTML = failed({ message:'Media storage isn’t loaded.' }); return; }
    const M = window.AmrMedia(db());
    const S = { q:'', mod:'', open:null, list:[], mods:[], covers:new Map(), said:new Map(), reading:false };
    body.innerHTML = '<p class="p-hint">Loading the videos…</p>';

    const st = await safe(db().rpc('course_state'));
    if (!ok()) return;
    const mods = ((st.data && st.data.modules) || []);
    const titles = new Map();   // "<module id>/<lesson id>" -> lesson title
    mods.forEach(m => (m.items || []).forEach(it => titles.set(m.id + '/' + it.id, it.title || '')));
    const folders = await Promise.all(mods.map(async m => ({ m, files:await M.list('course/content/' + m.id + '/videos/') })));
    if (!ok()) return;
    folders.forEach(({ m, files }) => {
      const names = new Set(files.map(o => o.name));
      files.filter(o => /^[\d.]+\.mp4$/.test(o.name)).forEach(o => {
        const id = o.name.replace(/\.mp4$/, ''), base = 'course/content/' + m.id + '/videos/' + id;
        S.list.push({ id, mod:m.id, modTitle:(m.number ? 'Module ' + m.number + ': ' : '') + (m.title || m.id), title:(titles.get(m.id + '/' + id) || '').replace(new RegExp('^' + id.replace(/\./g, '\\.') + '\\s*'), '') || 'Lesson ' + id,
          key:base + '.mp4', cover:names.has(id + '.jpg') ? base + '.jpg' : '', json:names.has(id + '.json') ? base + '.json' : '', size:o.size || 0, at:o.uploaded });
      });
    });
    S.list.sort((a, b) => byLesson(a, b) || a.mod.localeCompare(b.mod));
    S.mods = mods.filter(m => S.list.some(v => v.mod === m.id));

    function shown(){
      const q = S.q.toLowerCase();
      return S.list.filter(v => (!S.mod || v.mod === S.mod) && (!q || (v.id + ' ' + v.title + ' ' + v.modTitle).toLowerCase().includes(q) || saidAt(v) != null));
    }
    // words spoken: the first caption line (English or Arabic) that holds the search
    function saidAt(v){
      const q = S.q.toLowerCase(); if (q.length < 3) return null;
      const hit = (S.said.get(v.key) || []).find(r => r[1].includes(q));
      return hit ? hit[0] : null;
    }
    // captions are read once, the first time there is a search long enough to need them
    async function readWords(){
      if (S.reading) return;
      S.reading = true;
      const todo = S.list.filter(v => v.json && !S.said.has(v.key));
      for (let i = 0; i < todo.length && ok(); i += 6) {
        await Promise.all(todo.slice(i, i + 6).map(async v => {
          try {
            const c = (await (await fetch(await M.url(v.json, false))).json()).captions || {};
            S.said.set(v.key, ['en', 'ar'].flatMap(k => Array.isArray(c[k]) ? c[k] : []).filter(r => Array.isArray(r) && r[1] != null).map(r => [+r[0] || 0, String(r[1]).toLowerCase()]));
          } catch (er) { /* a video without readable captions is still found by its title */ }
        }));
        const box = $('r56VQ');
        if (box && ok() && S.q.length >= 3) { const had = document.activeElement === box, pos = box.selectionStart; draw(); if (had) { const q = $('r56VQ'); q.focus(); q.setSelectionRange(pos, pos); } }
      }
      S.reading = false;
    }
    function draw(){
      const list = shown(), total = S.list.reduce((s, v) => s + v.size, 0);
      body.innerHTML =
        '<div class="p-tiles r20-tiles"><div class="p-tile"><b>' + num(S.list.length) + '</b><span>lesson videos</span></div>' +
          '<div class="p-tile"><b>' + num(S.mods.length) + '</b><span>modules</span></div>' +
          '<div class="p-tile"><b>' + esc((total / 1073741824).toFixed(1) + ' GB') + '</b><span>in Cloudflare</span></div></div>' +
        card('Videos', list.length === S.list.length ? '' : list.length + ' of ' + S.list.length,
          '<div class="px-form r20-row">' + f('Search', '<input type="search" id="r56VQ" placeholder="Lesson number, title or words spoken" value="' + esc(S.q) + '">', 'px-wide') +
            f('Module', '<select id="r56VM">' + opt('', 'All modules', !S.mod) + S.mods.map(m => opt(m.id, (m.number ? m.number + '. ' : '') + (m.title || m.id), S.mod === m.id)).join('') + '</select>') + '</div>' +
          (list.length ? '<ul class="r56-vgrid">' + list.map(v => '<li class="r56-vcard' + (S.open === v.key ? ' on' : '') + '"><button type="button" class="r56-vopen" data-r56v="' + esc(v.key) + '">' +
              '<span class="r56-vcover">' + (v.cover ? '<img alt="" loading="lazy" data-r56cover="' + esc(v.cover) + '">' : '') + '<i aria-hidden="true">▶</i></span>' +
              '<b>' + esc(v.id + ' ' + v.title) + '</b><small>' + esc(v.modTitle + ' · ' + mb(v.size)) + '</small>' + (saidAt(v) != null ? '<small>' + esc('Said at ' + clock(saidAt(v))) + '</small>' : '') + '</button></li>').join('') + '</ul>'
            : empty(S.list.length ? 'No video matches that search.' : 'No lesson videos are live yet.'))) +
        '<div id="r56VP"></div>';
      covers();
      if (S.open) player(S.list.find(v => v.key === S.open));
    }
    async function covers(){
      for (const im of body.querySelectorAll('img[data-r56cover]')) {
        const k = im.dataset.r56cover;
        if (!S.covers.has(k)) S.covers.set(k, await M.url(k, false));
        if (!ok()) return;
        if (im.isConnected && S.covers.get(k)) im.src = S.covers.get(k);
      }
    }
    async function player(v){
      const box = $('r56VP'); if (!box || !v) return;
      box.innerHTML = card(v.id + ' ' + v.title, esc(v.modTitle), '<video controls playsinline preload="metadata" id="r56VV" class="r56-video"></video><div id="r56VC"></div>' +
        '<div class="px-tools"><button type="button" class="r21-link" data-r56vshare>Copy a share link (7 days)</button><button type="button" class="r21-link" data-r56vclose>Close</button><span class="p-hint" id="r56VMsg" role="status"></span></div>');
      box.scrollIntoView({ block:'nearest' });
      const u = await M.url(v.key, false), vid = $('r56VV');
      if (vid && u) vid.src = u;
      if (v.json) {
        try {
          const j = await (await fetch(await M.url(v.json, false))).json(), ch = Array.isArray(j.chapters) ? j.chapters : [];
          const c = $('r56VC');
          if (c && ch.length) c.innerHTML = '<p class="p-hint">' + esc('Length ' + clock(j.end)) + '</p><ol class="r56-segs">' + ch.map(x => '<li><button type="button" class="r56-ts" data-r56vseek="' + ((+x[0] || 0) / 1000) + '">' + esc(clock(x[0])) + '</button> <span>' + esc(x[1] || '') + '</span></li>').join('') + '</ol>';
        } catch (er) { /* chapters are a bonus; the video still plays */ }
      }
    }

    body.addEventListener('input', e => {
      if (e.target.id === 'r56VQ') { S.q = e.target.value.trim(); const pos = e.target.selectionStart; draw(); const q = $('r56VQ'); q.focus(); q.setSelectionRange(pos, pos); if (S.q.length >= 3) readWords(); }
    });
    body.addEventListener('change', e => { if (e.target.id === 'r56VM') { S.mod = e.target.value; draw(); } });
    body.addEventListener('click', async e => {
      const t = e.target;
      const o = t.closest('[data-r56v]'); if (o) { S.open = o.dataset.r56v; draw(); return; }
      const sk = t.closest('[data-r56vseek]'); if (sk) { const v = $('r56VV'); if (v && v.src) { v.currentTime = +sk.dataset.r56vseek; v.play().catch(() => {}); } return; }
      if (t.closest('[data-r56vclose]')) { S.open = null; draw(); return; }
      if (t.closest('[data-r56vshare]')) {
        const msg = $('r56VMsg'), url = await M.share(S.open, 7);
        if (!url) { msg.textContent = 'Couldn’t make a link.'; return; }
        // show the link straight away (select it to copy), then try the clipboard too
        msg.innerHTML = '<input type="text" readonly class="r56-share" aria-label="Share link" value="' + esc(url) + '">';
        const inp = msg.querySelector('input'); inp.focus(); inp.select();
        try { await Promise.race([navigator.clipboard.writeText(url), new Promise((_, no) => setTimeout(no, 1500))]); msg.insertAdjacentHTML('beforeend', ' <span>Link copied. It works for 7 days.</span>'); }
        catch (er) { msg.insertAdjacentHTML('beforeend', ' <span>Select the link to copy it. It works for 7 days.</span>'); }
      }
    });
    draw();
  } };
})();
