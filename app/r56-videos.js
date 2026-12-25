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

  // Caption files from a video's sidecar: rows are [start ms, words]; a line ends where the next one starts.
  const stamp = (ms, dot) => { ms = Math.max(0, Math.round(+ms || 0)); return pad(Math.floor(ms / 3600000)) + ':' + pad(Math.floor(ms / 60000) % 60) + ':' + pad(Math.floor(ms / 1000) % 60) + dot + String(ms % 1000).padStart(3, '0'); };
  function captionFile(rows, end, kind){
    const r = rows.filter(x => Array.isArray(x) && x[1]).slice().sort((a, b) => a[0] - b[0]), dot = kind === 'srt' ? ',' : '.';
    const cues = r.map((x, i) => { const from = +x[0] || 0, next = i + 1 < r.length ? +r[i + 1][0] : Math.max(+end || 0, from + 4000);
      return (kind === 'srt' ? (i + 1) + '\n' : '') + stamp(from, dot) + ' --> ' + stamp(Math.max(next, from + 500), dot) + '\n' + String(x[1]).replace(/\s+/g, ' ').replace(/-->/g, '→'); });
    return (kind === 'srt' ? '' : 'WEBVTT\n\n') + cues.join('\n\n') + '\n';
  }
  function save(name, text){
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type:'text/plain;charset=utf-8' })); a.download = name;
    document.body.appendChild(a); a.click(); const u = a.href; a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
  }
  const has = (c, k) => Array.isArray(c && c[k]) && c[k].length > 0;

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
        '<div class="px-tools"><button type="button" class="r21-link" data-r56count>Check which videos have Arabic captions</button><span class="p-hint" id="r56VCount" role="status"></span></div>' +
        '<div id="r56VS"></div><div id="r56VP"></div>';
      covers();
      if (S.open) player(S.list.find(v => v.key === S.open));
      prefs();
    }
    // Settings the PC reads before it renders (voice_settings). Hidden until the database has the columns.
    async function prefs(){
      if (S.prefs === undefined) { const r = await safe(db().from('voice_settings').select('video_music,video_size').eq('id', 'main').maybeSingle()); if (!ok()) return; S.prefs = r.error ? null : r.data || null; }
      const box = $('r56VS'); if (!box || !S.prefs) return;
      const sel = (id, cur, list) => '<select id="' + id + '">' + list.map(x => opt(x[0], x[1], cur === x[0])).join('') + '</select>';
      box.innerHTML = card('Videos your PC makes next', '', '<div class="px-form r20-row">' +
        f('Music', sel('r56VMusic', S.prefs.video_music, [['team', 'Team version music'], ['selling', 'Selling version music'], ['none', 'No music']])) +
        f('Size for viewers', sel('r56VSize', S.prefs.video_size, [['full', 'Full (1080p)'], ['phone', 'Phone (720p)'], ['small', 'Small (540p)']])) +
        '</div><p class="p-hint">Live videos don’t change. Needs the updated PC app. Selling music plays only if its file is on the PC, otherwise there is no music.</p><p class="p-hint" id="r56VSMsg" role="status"></p>');
    }
    // how many videos have Arabic captions, counted from their sidecar files on request
    async function count(msg){
      msg.textContent = 'Reading the caption files…';
      const todo = S.list.filter(v => v.json); let en = 0, ar = 0; const none = [];
      for (let i = 0; i < todo.length && ok(); i += 6) await Promise.all(todo.slice(i, i + 6).map(async v => {
        try { const c = (await (await fetch(await M.url(v.json, false))).json()).captions || {}; if (has(c, 'en')) en++; if (has(c, 'ar')) ar++; else none.push(v.id); }
        catch (er) { none.push(v.id); }
      }));
      if (ok()) msg.textContent = en + ' of ' + S.list.length + ' videos have English captions, ' + ar + ' have Arabic.' + (none.length ? ' Without Arabic: ' + none.sort((a, b) => byLesson({ id:a }, { id:b })).slice(0, 30).join(', ') + (none.length > 30 ? '…' : '') : '');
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
          const c = $('r56VC'), caps = j.captions || {};
          S.caps = { id:v.id, end:j.end, captions:caps };
          const dl = ['en', 'ar'].filter(k => has(caps, k)).map(k => ['vtt', 'srt'].map(t => '<button type="button" class="r21-link" data-r56cap="' + k + '.' + t + '">' + (k === 'en' ? 'English' : 'Arabic') + ' ' + t.toUpperCase() + '</button>').join('')).join('');
          if (c && dl) c.insertAdjacentHTML('afterend', '<div class="px-tools"><span class="p-hint">Caption files</span>' + dl + '</div>');
          if (c && ch.length) c.innerHTML = '<p class="p-hint">' + esc('Length ' + clock(j.end)) + '</p><ol class="r56-segs">' + ch.map(x => '<li><button type="button" class="r56-ts" data-r56vseek="' + ((+x[0] || 0) / 1000) + '">' + esc(clock(x[0])) + '</button> <span>' + esc(x[1] || '') + '</span></li>').join('') + '</ol>';
        } catch (er) { /* chapters are a bonus; the video still plays */ }
      }
    }

    body.addEventListener('input', e => {
      if (e.target.id === 'r56VQ') { S.q = e.target.value.trim(); const pos = e.target.selectionStart; draw(); const q = $('r56VQ'); q.focus(); q.setSelectionRange(pos, pos); if (S.q.length >= 3) readWords(); }
    });
    body.addEventListener('change', async e => {
      const id = e.target.id;
      if (id === 'r56VM') { S.mod = e.target.value; draw(); return; }
      if (id !== 'r56VMusic' && id !== 'r56VSize') return;
      const col = id === 'r56VMusic' ? 'video_music' : 'video_size';
      const r = await safe(db().from('voice_settings').update({ [col]:e.target.value }).eq('id', 'main').select('id'));
      const msg = $('r56VSMsg'), good = !r.error && (r.data || []).length;
      if (good) S.prefs[col] = e.target.value; else e.target.value = S.prefs[col];
      if (msg) msg.textContent = good ? 'Saved.' : 'Couldn’t save it. Try again.';
    });
    body.addEventListener('click', async e => {
      const t = e.target;
      const o = t.closest('[data-r56v]'); if (o) { S.open = o.dataset.r56v; draw(); return; }
      const sk = t.closest('[data-r56vseek]'); if (sk) { const v = $('r56VV'); if (v && v.src) { v.currentTime = +sk.dataset.r56vseek; v.play().catch(() => {}); } return; }
      if (t.closest('[data-r56count]')) { count($('r56VCount')); return; }
      const cap = t.closest('[data-r56cap]'); if (cap && S.caps) { const [lang, kind] = cap.dataset.r56cap.split('.'); save(S.caps.id + '.' + lang + '.' + kind, captionFile(S.caps.captions[lang], S.caps.end, kind)); return; }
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
