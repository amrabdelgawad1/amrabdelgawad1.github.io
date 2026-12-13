// Files that live in Cloudflare R2 (Nov 25, 2026): lesson videos and narration (course/content/<m or dsp, psy, mkt>/videos|narration/..., Dec 2026)
// and Voice Studio audio (voice/...). The amr-media Worker checks the signed-in person's Supabase token on every request.
//   const M = AmrMedia(db);
//   await M.url('course/content/m1/videos/1-1.mp4')    -> link for <video>/<audio>/<img>, or null if the file isn't there
//   await M.put(key, blob, type, { upsert:false })     -> { error }
//   await M.list('course/content/m1/narration/')        -> [{ name, size, uploaded }]
//   await M.putBig(key, file, type, pct => ...)      -> { error }  any size: over 90 MB goes up in 50 MB parts (Cloudflare refuses one request over 100 MB)
//   await M.copy(from, to), await M.remove(key)
(function(){
  const BASE = 'https://amr-media.amrabdelgawad423.workers.dev/';
  const enc = k => k.split('/').map(encodeURIComponent).join('/');
  // Lesson pictures added in the course builder live in R2 too. Lessons name them as <img data-r2="key">
  // (Markdown: ![alt](r2:key "caption")); this fills in a signed-in link for each one under root.
  window.AmrMediaFill = async function(db, root){
    if (!db || !root || !root.querySelectorAll) return;
    const imgs = [...root.querySelectorAll('img[data-r2]:not([src])')]; if (!imgs.length) return;
    const M = window.AmrMedia(db);
    await Promise.all(imgs.map(async im => { const u = await M.url(im.getAttribute('data-r2'), false); if (u) im.src = u; }));
  };
  window.AmrMedia = function(db){
    const token = async () => { try { const { data } = await db.auth.getSession(); return (data && data.session && data.session.access_token) || ''; } catch(e){ return ''; } };
    const auth = async () => ({ Authorization:'Bearer ' + await token() });
    return {
      base:BASE,
      inR2:key => /^course\/content\/(m\d+|dsp|psy|mkt)\/(videos|narration)\//.test(key) || /^voice\//.test(key),
      async url(key, check = true){
        const t = await token(); if (!t) return null;
        const u = BASE + enc(key) + '?t=' + encodeURIComponent(t);
        if (!check) return u;
        try { const r = await fetch(BASE + enc(key), { method:'HEAD', headers:{ Authorization:'Bearer ' + t } }); return r.ok ? u : null; } catch(e){ return null; }
      },
      async put(key, body, type, opt = {}){
        try {
          const h = { ...(await auth()), 'Content-Type':type || (body && body.type) || 'application/octet-stream' };
          if (opt.upsert === false) h['x-upsert'] = 'false';
          const r = await fetch(BASE + enc(key), { method:'PUT', headers:h, body });
          return r.ok ? { error:null } : { error:{ message:await r.text() || ('Upload failed (' + r.status + ')') } };
        } catch(e){ return { error:{ message:String(e.message || e) } }; }
      },
      async putBig(key, body, type, onPct){
        const ONE = 90 * 1024 * 1024, PART = 50 * 1024 * 1024;
        type = type || (body && body.type) || 'application/octet-stream';
        if (!body || body.size <= ONE) { const r = await this.put(key, body, type, { upsert:false }); if (!r.error && onPct) onPct(100); return r; }
        const json = async r => { if (!r.ok) throw new Error((await r.text()) || ('Upload failed (' + r.status + ')')); return r.status === 204 ? null : r.json(); };
        let id = '';
        try {
          id = (await json(await fetch(BASE + '?mpu=create&key=' + encodeURIComponent(key) + '&type=' + encodeURIComponent(type), { method:'POST', headers:await auth() }))).id;
          const parts = [], n = Math.ceil(body.size / PART);
          for (let i = 0; i < n; i++) {
            let p = null, tries = 0;
            while (!p) {
              try { p = await json(await fetch(BASE + enc(key) + '?mpu=part&id=' + encodeURIComponent(id) + '&n=' + (i + 1), { method:'PUT', headers:await auth(), body:body.slice(i * PART, Math.min(body.size, (i + 1) * PART)) })); }
              catch (e) { if (++tries >= 3) throw e; await new Promise(r => setTimeout(r, 2000 * tries)); }
            }
            parts.push(p);
            if (onPct) onPct(Math.round((i + 1) / n * 100));
          }
          await json(await fetch(BASE + '?mpu=done&key=' + encodeURIComponent(key) + '&id=' + encodeURIComponent(id), { method:'POST', headers:{ ...(await auth()), 'Content-Type':'application/json' }, body:JSON.stringify(parts) }));
          return { error:null };
        } catch(e){
          if (id) { try { await fetch(BASE + '?mpu=abort&key=' + encodeURIComponent(key) + '&id=' + encodeURIComponent(id), { method:'DELETE', headers:await auth() }); } catch(_){} }
          return { error:{ message:String(e.message || e) } };
        }
      },
      async list(prefix){
        try { const r = await fetch(BASE + '?list=' + encodeURIComponent(prefix), { headers:await auth() }); return r.ok ? await r.json() : []; } catch(e){ return []; }
      },
      async copy(from, to){
        try {
          const g = await fetch(BASE + enc(from), { headers:await auth() });
          if (!g.ok) return { error:{ message:'Not found' } };
          return this.put(to, await g.blob(), g.headers.get('Content-Type'));
        } catch(e){ return { error:{ message:String(e.message || e) } }; }
      },
      async remove(key){
        try { const r = await fetch(BASE + enc(key), { method:'DELETE', headers:await auth() }); return r.ok ? { error:null } : { error:{ message:'Delete failed' } }; } catch(e){ return { error:{ message:String(e.message || e) } }; }
      },
      // A link anyone can open for `days` days (Voice Studio Share)
      async share(key, days, dl){
        try {
          const r = await fetch(BASE + '?share=' + encodeURIComponent(key) + '&days=' + (days || 7) + (dl ? '&dl=' + encodeURIComponent(dl) : ''), { method:'POST', headers:await auth() });
          return r.ok ? (await r.json()).url : null;
        } catch(e){ return null; }
      },
      // Same calls as db.storage.from(bucket), for code written against Supabase storage (Voice Studio).
      // Paths are bucket-relative, as before; they map to <bucket>/<path> in R2.
      bucket(name){
        const M = this, k = p => name + '/' + String(p).replace(/^\/+/, '');
        const wrap = async fn => { try { return await fn(); } catch(e){ return { data:null, error:{ message:String(e.message || e) } }; } };
        return {
          createSignedUrl:(p, secs, opt) => wrap(async () => {
            const dl = opt && opt.download ? (opt.download === true ? String(p).split('/').pop() : opt.download) : '';
            const u = secs && secs > 24 * 3600 ? await M.share(k(p), Math.ceil(secs / 86400), dl) : await M.url(k(p), false);
            if (!u) return { data:null, error:{ message:'Not signed in' } };
            return { data:{ signedUrl:u + (dl && u.includes('?t=') ? '&dl=' + encodeURIComponent(dl) : '') }, error:null };
          }),
          upload:(p, body, opt) => wrap(async () => {
            const r = await M.put(k(p), body, (opt && opt.contentType) || (body && body.type), { upsert:!!(opt && opt.upsert) });
            return r.error ? { data:null, error:r.error } : { data:{ path:p }, error:null };
          }),
          list:(dir, opt) => wrap(async () => {
            const pre = k(dir || '').replace(/\/?$/, '/');
            let rows = (await M.list(pre)).map(o => ({ name:o.name, id:o.name, updated_at:o.uploaded, created_at:o.uploaded, metadata:{ size:o.size } }));
            if (opt && opt.search) rows = rows.filter(o => o.name.startsWith(opt.search));
            if (opt && opt.sortBy) { const c = opt.sortBy.column === 'name' ? 'name' : 'updated_at', d = opt.sortBy.order === 'desc' ? -1 : 1; rows.sort((a, b) => (a[c] > b[c] ? 1 : a[c] < b[c] ? -1 : 0) * d); }
            return { data:rows, error:null };
          }),
          remove:paths => wrap(async () => {
            for (const p of paths || []) { const r = await M.remove(k(p)); if (r.error) return { data:null, error:r.error }; }
            return { data:paths, error:null };
          }),
          copy:(from, to) => wrap(async () => { const r = await M.copy(k(from), k(to)); return r.error ? { data:null, error:r.error } : { data:{ path:to }, error:null }; }),
          move:(from, to) => wrap(async () => {
            const r = await M.copy(k(from), k(to)); if (r.error) return { data:null, error:r.error };
            const d = await M.remove(k(from)); return d.error ? { data:null, error:d.error } : { data:{ path:to }, error:null };
          }),
          download:p => wrap(async () => {
            const r = await fetch(BASE + enc(k(p)), { headers:await auth() });
            return r.ok ? { data:await r.blob(), error:null } : { data:null, error:{ message:'Not found' } };
          }),
        };
      },
    };
  };
  // Course text files (content.json, outline.json) of the courses that moved to R2 (Psychology, Dec 12, 2026).
  // Same calls as db.storage.from('course-content') for code written against Supabase storage. Paths are bucket-relative
  // ("psy/content.json") and live in R2 under course/content/. Other courses, and a file not in R2 yet, use Supabase as before.
  // The Worker lets in the same people as the bucket: Amr, or Learning Hub + that course switched on.
  const R2_COURSES = ['psy'];
  window.AmrCourseFiles = function(db){
    const sb = db.storage.from('course-content'), M = window.AmrMedia(db);
    const inR2 = p => { const m = String(p).match(/^([a-z]+)\/(content|outline)\.json$/); return !!m && R2_COURSES.includes(m[1]); };
    const r2 = p => BASE + enc('course/content/' + p);
    const auth = async () => { try { const { data } = await db.auth.getSession(); return { Authorization:'Bearer ' + ((data && data.session && data.session.access_token) || '') }; } catch(e){ return {}; } };
    return {
      async download(p){
        if (!inR2(p)) return sb.download(p);
        try {
          const r = await fetch(r2(p), { headers:await auth() });
          if (r.ok) return { data:await r.blob(), error:null };
          if (r.status === 404) return sb.download(p);        // not moved yet
          return { data:null, error:{ message:r.status === 403 ? 'Not allowed' : 'Download failed (' + r.status + ')' } };
        } catch(e){ return { data:null, error:{ message:String(e.message || e) } }; }
      },
      // Only a search for one file name is answered from R2 (when the file last changed and its size); the rest goes to Supabase
      async list(dir, opt){
        const name = opt && opt.search, p = dir + '/' + name;
        if (!name || !inR2(p)) return sb.list(dir, opt);
        try {
          const r = await fetch(r2(p), { method:'HEAD', headers:await auth() });
          if (r.status === 404) return sb.list(dir, opt);
          if (!r.ok) return { data:null, error:{ message:'Not allowed' } };
          const lm = r.headers.get('Last-Modified'), at = lm ? new Date(lm).toISOString() : null;
          return { data:[{ name, id:name, updated_at:at, created_at:at, metadata:{ size:+r.headers.get('Content-Length') || 0, lastModified:at } }], error:null };
        } catch(e){ return { data:null, error:{ message:String(e.message || e) } }; }
      },
      async upload(p, body, opt){
        if (!inR2(p)) return sb.upload(p, body, opt);
        const r = await M.put('course/content/' + p, body, (opt && opt.contentType) || 'application/json', { upsert:!(opt && opt.upsert === false) });
        return r.error ? { data:null, error:r.error } : { data:{ path:p }, error:null };
      },
      createSignedUrl:(p, secs) => sb.createSignedUrl(p, secs)
    };
  };
})();
