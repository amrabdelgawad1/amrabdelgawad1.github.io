// Round 17 (Nov 17 2026), part 7a: the Files hub.
//   #files  Amr: every file the portal keeps, in one place: your own files and the team's shared folder (new "files"
//           bucket), person files, receipts, contract files, call recordings, payslips, Deal tools files and backups.
//           Search, filter by place, open, upload (to My files or Team shared, optional folder), delete (files bucket only;
//           other places keep their own delete buttons on their pages so nothing they point to breaks).
//           Team: the shared folder only, to open and download.
// Encrypted deal files (Deal CRM) are not listed: they open only inside the CRM with the passphrase.
// Round 63 (I24): click a file to preview it in the page (images, audio, video; PDFs once the app's frame-src allows the
//   storage host, see PDF_FRAME), with a Download button. Other types show Download only. Uses the same signed links.
// Database: storage bucket "files" (owner all; members read files/shared/...), portal_files(), portal_shared_files().
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner, fmtDay, fmtTime, num, plural, card, empty, failed, pill, f, opt, say, errText } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const PLACES = [['files', 'My files'], ['shared', 'Team shared'], ['people-docs', 'Person files'], ['receipts', 'Receipts'], ['contract-files', 'Contract files'], ['hub-uploads', 'Call recordings'], ['payslips', 'Payslips'], ['deal-tools', 'Deal tools'], ['backups', 'Backups']];
  const placeOf = x => x.bucket === 'files' && x.name.startsWith('shared/') ? 'shared' : x.bucket;
  const placeName = p => (PLACES.find(x => x[0] === p) || [p, p])[1];
  const size = b => { b = +b || 0; return b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : b >= 1024 ? Math.round(b / 1024) + ' KB' : b + ' B'; };
  const kindOf = (n, m) => /pdf/i.test(m || n) ? 'PDF' : /image|\.(png|jpe?g|gif|webp|heic)$/i.test(m || n) ? 'Image' : /audio|\.(mp3|m4a|wav|webm|ogg)$/i.test(m || n) ? 'Audio' : /video|\.mp4$/i.test(m || n) ? 'Video'
    : /sheet|csv|excel|\.xlsx?$/i.test(m || n) ? 'Sheet' : /word|\.docx?$/i.test(m || n) ? 'Word' : /html/i.test(m || n) ? 'Web page' : /gzip|json/i.test(m || n) ? 'Data' : 'File';
  const base = n => n.split('/').pop();
  // PDFs show in the browser's own viewer inside a frame. The app's Content-Security-Policy (app/index.html) must list the
  // storage host in frame-src (done in round 63). Set this to false to show Download only for PDFs.
  const PDF_FRAME = true;
  const previewKind = (n, m) => { const k = kindOf(n, m); return (k === 'Image' && !/heic|heif/i.test(m || n)) || (k === 'PDF' && PDF_FRAME) || k === 'Audio' || k === 'Video' ? k : ''; };
  const shownName = x => x.bucket === 'files' ? base(x.name).replace(/^[a-z0-9]{6,10}-/, '') : base(x.name);
  const safeName = n => n.normalize('NFKD').replace(/[^\w.\- ]+/g, '').replace(/\s+/g, '-').slice(-120) || 'file';

  const MIME = {};   // file type per file, so a preview can tell kinds apart
  const split = key => { const [b, ...rest] = key.split('|'); return { bucket:b, name:rest.join('|') }; };
  // Download: a signed link that asks the browser to save the file under its plain name
  async function download(key, btn){
    const { bucket, name } = split(key), label = btn ? btn.textContent : '';
    if (btn) btn.disabled = true;
    const u = await safe(db().storage.from(bucket).createSignedUrl(name, 600, { download:shownName({ bucket, name }) }));
    if (btn) { btn.disabled = false; if (!(u.data && u.data.signedUrl)) btn.textContent = 'Couldn’t download'; else btn.textContent = label; }
    if (u.data && u.data.signedUrl) { const a = document.createElement('a'); a.href = u.data.signedUrl; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove(); }
  }
  // Preview: a dialog over the page with the file in it. Closing it removes the player, so audio and video stop.
  async function preview(key, btn){
    const { bucket, name } = split(key), kind = previewKind(name, MIME[key]);
    if (!kind) return download(key, btn);
    if (btn) btn.disabled = true;
    const u = await safe(db().storage.from(bucket).createSignedUrl(name, 3600));
    if (btn) btn.disabled = false;
    if (!(u.data && u.data.signedUrl)) { if (btn) btn.textContent = 'Couldn’t preview'; return; }
    const url = esc(u.data.signedUrl), title = shownName({ bucket, name });
    const media = kind === 'Image' ? '<img src="' + url + '" alt="' + esc(title) + '">'
      : kind === 'PDF' ? '<iframe src="' + url + '" title="' + esc(title) + '"></iframe>'
      : kind === 'Audio' ? '<audio controls preload="metadata" src="' + url + '"></audio>'
      : '<video controls playsinline preload="metadata" src="' + url + '"></video>';
    const dlg = document.createElement('dialog');
    dlg.className = 'r63-prev'; dlg.setAttribute('aria-label', 'Preview: ' + title);
    dlg.innerHTML = '<div class="r63-prev-bar"><b>' + esc(title) + '</b><span class="r63-prev-acts"><button type="button" class="p-btn" data-pdl>Download</button><button type="button" class="p-btn is-ghost" data-pclose>Close</button></span></div>' +
      '<div class="r63-prev-body r63-' + kind.toLowerCase() + '">' + media + '</div>' +
      '<p class="p-hint r63-prev-err" role="status" hidden>This file couldn’t be shown here. Use Download.</p>';
    const close = () => { dlg.close(); };
    dlg.addEventListener('close', () => dlg.remove());
    dlg.addEventListener('click', ev => {
      if (ev.target === dlg || ev.target.closest('[data-pclose]')) return close();
      const d = ev.target.closest('[data-pdl]'); if (d) download(key, d);
    });
    dlg.querySelectorAll('img, audio, video').forEach(m => m.addEventListener('error', () => { dlg.querySelector('.r63-prev-err').hidden = false; }));
    document.body.appendChild(dlg);
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    const cb = dlg.querySelector('[data-pclose]'); if (cb) cb.focus();
  }

  V.files = { title:'Files', sec:'everyone', async open(el, ok){
    const owner = isOwner();
    const body = PX.page(el, 'Work', 'Files', owner ? 'Every file the portal keeps, in one place. Upload your own files or share some with the team.' : 'Files Amr shares with the team.');
    const r = await safe(db().rpc(owner ? 'portal_files' : 'portal_shared_files'));
    if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    let files = (r.data || []).map(x => Object.assign({ bucket:'files' }, x));
    const keepMime = () => files.forEach(x => { if (x.mime) MIME[x.bucket + '|' + x.name] = x.mime; }); keepMime();
    if (window.R22Comments) await window.R22Comments.load('file');   // round 22: notes on files
    const S = { place:owner ? '' : 'shared', q:'', kind:'' };
    function draw(){
      const list = files.filter(x => (!S.place || placeOf(x) === S.place) && (!S.kind || kindOf(x.name, x.mime) === S.kind) && (!S.q || x.name.toLowerCase().includes(S.q)));
      const tot = {}; files.forEach(x => { const p = placeOf(x); (tot[p] = tot[p] || { n:0, b:0 }).n++; tot[p].b += +x.size || 0; });
      const kinds = [...new Set(files.map(x => kindOf(x.name, x.mime)))].sort();
      body.innerHTML = (owner ? '<div data-screenrec></div>' : '') + (owner ? card('Upload', 'up to 50 MB a file', '<form class="px-form r17-row" id="fuForm" novalidate>' +
          f('Put it in', '<select id="fuWhere">' + opt('files', 'My files (only you)') + opt('shared', 'Team shared (your team can open it)') + '</select>') +
          f('Folder (optional)', '<input type="text" id="fuFolder" maxlength="40" placeholder="e.g. Contracts 2026">') +
          f('Files', '<input type="file" id="fuFile" multiple>', 'px-wide') +
          '<div class="px-tools px-wide"><button type="submit" class="p-btn">Upload</button><span class="p-hint" id="fuMsg" role="status"></span></div></form>') +
        '<div class="px-tiles r17-places">' + PLACES.filter(p => tot[p[0]]).map(p => '<button type="button" class="px-tile r17-place' + (S.place === p[0] ? ' on' : '') + '" data-place="' + p[0] + '"><b>' + num(tot[p[0]].n) + '</b><span>' + esc(p[1]) + '</span><small>' + size(tot[p[0]].b) + '</small></button>').join('') + '</div>' : '') +
        '<div class="px-tools r17-filters">' + (owner ? f('Place', '<select id="fPlace">' + opt('', 'Everywhere') + PLACES.map(p => opt(p[0], p[1], S.place === p[0])).join('') + '</select>') : '') +
          f('Type', '<select id="fKind">' + opt('', 'Any type') + kinds.map(k => opt(k, k, S.kind === k)).join('') + '</select>') +
          f('Search', '<input type="search" id="fQ" value="' + esc(S.q) + '" placeholder="File or folder name">') + '</div>' +
        card(plural(list.length, 'file'), S.place ? placeName(S.place) : 'everywhere', list.length ? PX.table(['File', 'Place', 'Type', 'Size', 'Added', ''], list.slice(0, 400).map(x => {
          const folder = x.name.split('/').slice(x.bucket === 'files' ? 1 : 0, -1).join(' / ');
          const key = esc(x.bucket + '|' + x.name), pk = previewKind(x.name, x.mime);
          return '<tr><td>' + (pk ? '<button type="button" class="r63-name" data-prev="' + key + '" title="Preview">' + esc(shownName(x)) + '</button>' : '<b>' + esc(shownName(x)) + '</b>') + (folder ? '<br><small>' + esc(folder) + '</small>' : '') + '</td><td>' + esc(placeName(placeOf(x))) + '</td><td>' + esc(kindOf(x.name, x.mime)) + '</td><td>' + size(x.size) + '</td>' +
            '<td>' + esc(fmtDay(x.at, { month:'short', day:'numeric', year:'numeric' }) + ', ' + fmtTime(x.at)) + '</td><td class="r17-acts">' + (pk ? '<button type="button" class="p-btn is-ghost" data-prev="' + key + '">Preview</button>' : '') + '<button type="button" class="p-btn is-ghost" data-dl="' + key + '">Download</button>' +
            (x.bucket === 'files' && window.R22Comments ? '<button type="button" class="p-btn is-ghost" data-r22fnote="' + esc(x.name) + '" data-r22ftitle="' + esc(base(x.name).replace(/^[a-z0-9]{6,10}-/, '')) + '">Notes' + (window.R22Comments.count('file', 'files|' + x.name) ? ' (' + window.R22Comments.count('file', 'files|' + x.name) + ')' : '') + '</button>' : '') +
            '<button type="button" class="p-btn is-ghost" data-link="' + key + '">Copy link</button>' +
            (owner && x.bucket === 'files' ? '<button type="button" class="p-btn is-ghost" data-rm="' + esc(x.name) + '">Delete</button>' : '') + '</td></tr>';
        })) + (list.length > 400 ? '<p class="p-hint">Showing the newest 400. Search to find others.</p>' : '') : empty(files.length ? 'No files match.' : owner ? 'No files yet. Upload the first one above.' : 'Nothing shared yet.')) +
        (owner ? '<p class="p-hint">Only My files and Team shared can be deleted here. Other files keep their delete buttons on their own pages. Encrypted Deal CRM files open only inside the CRM.</p>' : '');
      placeRec();
    }
    // The screen recorder card sits above Upload and is mounted once; redraws move the same element back
    const recBox = document.createElement('div');
    const placeRec = () => { const slot = body.querySelector('[data-screenrec]'); if (slot) slot.replaceWith(recBox); recBox.setAttribute('data-screenrec', ''); };
    if (owner && window.ScreenRec) window.ScreenRec.mount(recBox, async (blob, name, where) => {
      if (blob.size > 50 * 1048576) return 'This recording is over 50 MB.';
      const path = where + '/recordings/' + Date.now().toString(36) + '-' + safeName(name);
      const x = await safe(db().storage.from('files').upload(path, blob, { contentType:blob.type || 'video/webm', upsert:false }));
      if (x.error) return errText(x, 'Couldn’t save the recording.');
      reload(); return '';
    });
    draw();
    let wanted = ''; try { wanted = decodeURIComponent(location.hash.split('/')[1] || ''); } catch(e) {}
    if (wanted && files.some(x => x.bucket + '|' + x.name === wanted)) preview(wanted);
    else if (wanted) body.insertAdjacentHTML('afterbegin', '<p class="p-hint" role="status">That file isn’t shared with you, or it was deleted.</p>');
    async function reload(){ const x = await safe(db().rpc(owner ? 'portal_files' : 'portal_shared_files')); if (!x.error) { files = (x.data || []).map(y => Object.assign({ bucket:'files' }, y)); keepMime(); } draw(); }
    body.addEventListener('change', e => {
      if (e.target.id === 'fPlace') { S.place = e.target.value; draw(); } else if (e.target.id === 'fKind') { S.kind = e.target.value; draw(); }
    });
    body.addEventListener('input', e => { if (e.target.id === 'fQ') { S.q = e.target.value.trim().toLowerCase(); const p = e.target.selectionStart; draw(); const i = body.querySelector('#fQ'); i.focus(); i.setSelectionRange(p, p); } });
    body.addEventListener('click', async e => {
      const pl = e.target.closest('[data-place]'); if (pl) { S.place = S.place === pl.dataset.place ? '' : pl.dataset.place; draw(); return; }
      const dl = e.target.closest('[data-dl]');
      if (dl) { await download(dl.dataset.dl, dl); return; }
      const ln = e.target.closest('[data-link]');
      // A portal link to this file: it opens the preview, and only for someone who may see the file. Paste it into a lesson or a task.
      if (ln) { const url = location.origin + location.pathname + '#files/' + encodeURIComponent(ln.dataset.link);
        try { await navigator.clipboard.writeText(url); ln.textContent = 'Link copied'; } catch(err) { window.prompt('Copy this link', url); } return; }
      const pv = e.target.closest('[data-prev]');
      if (pv) { await preview(pv.dataset.prev, pv); return; }
      const rm = e.target.closest('[data-rm]');
      if (rm) { if (rm.dataset.sure !== '1') { rm.dataset.sure = '1'; rm.textContent = 'Sure? Click again'; setTimeout(() => { if (rm.isConnected) { rm.dataset.sure = ''; rm.textContent = 'Delete'; } }, 4000); return; }
        rm.disabled = true; const x = await safe(db().storage.from('files').remove([rm.dataset.rm]));
        if (x.error) { rm.disabled = false; rm.textContent = 'Couldn’t delete'; return; } files = files.filter(y => !(y.bucket === 'files' && y.name === rm.dataset.rm)); draw(); }
    });
    body.addEventListener('submit', async e => {
      if (e.target.id !== 'fuForm') return; e.preventDefault();
      const picked = [...body.querySelector('#fuFile').files]; if (!picked.length) return say('fuMsg', 'Pick a file first.');
      const big = picked.find(x => x.size > 50 * 1048576); if (big) return say('fuMsg', base(big.name) + ' is over 50 MB.');
      const where = body.querySelector('#fuWhere').value, folder = body.querySelector('#fuFolder').value.trim().replace(/[\\/]+/g, ' ').replace(/[^\w .\-]+/g, '').trim();
      let done = 0;
      for (const file of picked) {
        say('fuMsg', 'Uploading ' + (done + 1) + ' of ' + picked.length + '…');
        const path = (where === 'shared' ? 'shared/' : 'mine/') + (folder ? folder + '/' : '') + Date.now().toString(36) + '-' + safeName(file.name);
        const x = await safe(db().storage.from('files').upload(path, file, { contentType:file.type || 'application/octet-stream', upsert:false }));
        if (x.error) return say('fuMsg', (done ? done + ' uploaded, then ' : '') + errText(x, 'Couldn’t upload ' + base(file.name) + '.'));
        done++;
      }
      await reload(); say('fuMsg', plural(done, 'file') + ' uploaded.');
    });
  }};
})();
