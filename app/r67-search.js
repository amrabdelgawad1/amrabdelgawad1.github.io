// Round 67 (plan H7): search inside files.
//   Text is pulled out of PDFs (pdf.js, kept in app/vendor/pdfjs, loaded only when a PDF needs reading) and Word .docx files
//   (the zip reader in docx-fill.js) in the browser, and saved in the file_text table. The table's rules match who can open the file:
//   Amr everything; the team only the shared folder; people with Deal tools the contract Word files.
//   When it runs:  a file Amr uploads to Files, Contract files or Person files (any upload to those places, including proposal and
//   invoice PDFs) is read right after the upload; "Index existing files" on the Search page does the same for older files.
//   Never read: Deal CRM files (deal-files, proof of funds, buyer files). Those buckets are not on the list below, and the table refuses them.
//   Not read: payslips, receipts, recordings. Files over 15 MB are skipped and listed, with the reason.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner } = PX;
  const db = () => T().db;
  const SELF = (document.currentScript && document.currentScript.src) || (location.origin + '/app/r67-search.js');
  const WATCH = ['files', 'contract-files', 'people-docs'];
  const MAX_BYTES = 15 * 1048576, MAX_CHARS = 500000, MAX_PAGES = 400;
  const extOf = n => { const m = /\.(pdf|docx)$/i.exec(String(n || '')); return m ? m[1].toLowerCase() : ''; };
  const baseName = p => String(p || '').split('/').pop();
  const mb = b => (b / 1048576).toFixed(1) + ' MB';

  // ---------- reading text ----------
  let pdfLoad = null;
  function loadPdfjs(){
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    if (pdfLoad) return pdfLoad;
    pdfLoad = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = new URL('vendor/pdfjs/pdf.min.js?v=1', SELF).href;
      s.onload = () => { try { window.pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('vendor/pdfjs/pdf.worker.min.js?v=1', SELF).href; res(window.pdfjsLib); } catch (e) { pdfLoad = null; rej(e); } };
      s.onerror = () => { pdfLoad = null; rej(new Error('pdf reader did not load')); };
      document.head.appendChild(s);
    });
    return pdfLoad;
  }
  async function pdfText(blob){
    const lib = await loadPdfjs();
    const doc = await lib.getDocument({ data: new Uint8Array(await blob.arrayBuffer()), isEvalSupported: false }).promise;
    let out = '', pages = Math.min(doc.numPages, MAX_PAGES);
    for (let i = 1; i <= pages && out.length < MAX_CHARS; i++) {
      const tc = await (await doc.getPage(i)).getTextContent();
      out += tc.items.map(it => (it.str || '') + (it.hasEOL ? '\n' : ' ')).join('') + '\n';
    }
    const cut = doc.numPages > pages;
    try { await doc.destroy(); } catch (e) { /* ignore */ }
    return { text: out, cut };
  }
  const unxml = s => s.replace(/<w:tab\/>/g, ' ').replace(/<w:br\/>/g, '\n').replace(/<\/w:p>/g, '\n').replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&');
  async function docxText(blob){
    if (!window.DocxFill) throw new Error('word reader missing');
    const doc = await window.DocxFill.read(await blob.arrayBuffer()), td = new TextDecoder();
    const parts = doc.entries.filter(e => /^word\/(document|header\d*|footer\d*|footnotes|endnotes)\.xml$/.test(e.name))
      .sort((a, b) => (a.name === 'word/document.xml' ? -1 : b.name === 'word/document.xml' ? 1 : a.name.localeCompare(b.name)));
    return { text: parts.map(e => unxml(td.decode(e.data))).join('\n'), cut: false };
  }
  const tidy = t => t.replace(/[ \t ]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

  // ---------- saving ----------
  async function save(row){
    const r = await safe(db().from('file_text').upsert(Object.assign({ indexed_at: new Date().toISOString() }, row), { onConflict: 'bucket,path' }));
    return !r.error;
  }
  // Reads one file and saves what it says. src: a Blob when the caller already has it, otherwise it is downloaded.
  // Returns 'done', 'skipped' or 'failed'.
  async function indexFile(bucket, path, size, src){
    const kind = extOf(path);
    if (WATCH.indexOf(bucket) < 0 || !kind) return 'skipped';
    const row = { bucket, path, file_name: baseName(path).slice(0, 300), kind, size_bytes: size == null ? null : Math.round(size), body: '', status: 'done', note: null };
    try {
      const sz = size != null ? size : (src && src.size);
      if (sz > MAX_BYTES) { row.status = 'skipped'; row.note = 'Over 15 MB (' + mb(sz) + '), not read'; await save(row); return 'skipped'; }
      let blob = src;
      if (!blob) { const d = await db().storage.from(bucket).download(path); if (d.error || !d.data) throw new Error('download'); blob = d.data; }
      if (row.size_bytes == null) row.size_bytes = blob.size;
      if (blob.size > MAX_BYTES) { row.status = 'skipped'; row.note = 'Over 15 MB (' + mb(blob.size) + '), not read'; await save(row); return 'skipped'; }
      const r = kind === 'pdf' ? await pdfText(blob) : await docxText(blob);
      let text = tidy(r.text);
      if (text.length < 20) { row.status = 'skipped'; row.note = 'No text found (a scan or an image-only file)'; }
      else {
        if (text.length > MAX_CHARS) { text = text.slice(0, MAX_CHARS); r.cut = true; }
        row.body = text; if (r.cut) row.note = 'Only the first part is searchable (long file)';
      }
      return (await save(row)) ? row.status : 'failed';
    } catch (e) {
      row.status = 'failed'; row.note = 'Could not read this file'; row.body = '';
      await save(row);
      return 'failed';
    }
  }

  // ---------- reading files as they are uploaded ----------
  let chain = Promise.resolve();
  const queue = fn => { chain = chain.then(fn, fn).catch(() => {}); };
  // supabase-js builds a new storage object on every db.storage access, so the patch goes on the class that owns from()
  function patchStorage(){
    const d = db(); if (!d || !d.storage) return false;
    let proto = Object.getPrototypeOf(d.storage);
    while (proto && !Object.prototype.hasOwnProperty.call(proto, 'from')) proto = Object.getPrototypeOf(proto);
    if (!proto) return false;
    if (proto.__r67) return true;
    const orig = proto.from;
    proto.from = function(b){
      const api = orig.call(this, b);
      if (WATCH.indexOf(b) < 0 || api.__r67) return api;
      const up = api.upload.bind(api), rm = api.remove.bind(api);
      api.upload = async function(path, body, opts){
        const r = await up(path, body, opts);
        try {
          if (r && !r.error && extOf(path) && isOwner()) {
            const blob = body instanceof Blob ? body : (body instanceof ArrayBuffer || ArrayBuffer.isView(body)) ? new Blob([body]) : null;
            queue(() => indexFile(b, path, blob ? blob.size : null, blob));
          }
        } catch (e) { /* indexing never blocks an upload */ }
        return r;
      };
      api.remove = async function(paths){
        const r = await rm(paths);
        try { if (r && !r.error && isOwner()) safe(db().from('file_text').delete().eq('bucket', b).in('path', [].concat(paths))); } catch (e) { /* ignore */ }
        return r;
      };
      api.__r67 = true;
      return api;
    };
    proto.__r67 = true;
    return true;
  }
  (function wait(n){ if (!patchStorage() && n < 60) setTimeout(() => wait(n + 1), 500); })(0);

  // ---------- search ----------
  // Rows shaped like the other search results. Nothing comes back for a file this person cannot open (database rules).
  async function search(q){
    const words = String(q || '').trim();
    if (words.replace(/\s/g, '').length < 2) return [];
    const r = await safe(db().rpc('file_text_search', { p_q: words, p_limit: 30 }));
    if (r.error || !Array.isArray(r.data)) return [];
    return r.data.map(x => ({ kind: 'File text', title: x.file_name, sub: (x.snippet ? '…' + x.snippet + '…' : ''), bucket: x.bucket, path: x.path, file: true }));
  }
  async function openFile(bucket, path){
    const u = await safe(db().storage.from(bucket).createSignedUrl(path, 600));
    if (u.data && u.data.signedUrl) { window.open(u.data.signedUrl, '_blank', 'noopener'); return true; }
    return false;
  }

  // ---------- Index existing files (Amr) ----------
  async function panel(el){
    if (!el || !isOwner()) return;
    el.innerHTML = '<div class="p-card r67-card"><h3 class="px-h3">Search inside files</h3><p class="p-hint" id="r67Sum" role="status">Checking…</p>' +
      '<div class="wk-row"><button type="button" class="p-btn is-ghost" id="r67Go">Index existing files</button></div>' +
      '<progress id="r67Bar" max="1" value="0" hidden></progress><p class="p-hint" id="r67Msg" role="status"></p><div id="r67Skip"></div></div>';
    const sum = el.querySelector('#r67Sum'), go = el.querySelector('#r67Go'), bar = el.querySelector('#r67Bar'), msg = el.querySelector('#r67Msg'), skip = el.querySelector('#r67Skip');
    let listed = null;
    const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
    async function scan(){
      const [pf, ft] = await Promise.all([safe(db().rpc('portal_files')), safe(db().from('file_text').select('bucket,path,file_name,status,note,size_bytes'))]);
      if (pf.error || ft.error) { sum.textContent = 'Couldn’t check the files. Refresh to try again.'; go.disabled = true; return; }
      const have = {}; (ft.data || []).forEach(r => { have[r.bucket + '|' + r.path] = r; });
      const files = (pf.data || []).filter(f => WATCH.indexOf(f.bucket) >= 0 && extOf(f.name));
      const live = {}; files.forEach(f => { live[f.bucket + '|' + f.name] = 1; });
      const stale = (ft.data || []).filter(r => !live[r.bucket + '|' + r.path]);
      const todo = files.filter(f => { const r = have[f.bucket + '|' + f.name]; return !r || (r.status === 'failed') || (r.size_bytes != null && f.size != null && +r.size_bytes !== +f.size); });
      listed = { files, todo, stale };
      const rows = (ft.data || []).filter(r => live[r.bucket + '|' + r.path]);
      const n = s => rows.filter(r => r.status === s).length;
      sum.textContent = plural(files.length, 'PDF or Word file') + ' in Files, Contract files and Person files · ' + n('done') + ' searchable · ' + n('skipped') + ' skipped · ' + n('failed') + ' could not be read · ' + todo.length + ' to do.';
      go.disabled = !todo.length && !stale.length;
      const bad = rows.filter(r => r.status !== 'done');
      skip.innerHTML = bad.length ? '<details><summary>Skipped or unreadable files (' + bad.length + ')</summary>' + bad.map(r => '<p class="p-hint"><b>' + esc(r.file_name) + '</b>: ' + esc(r.note || r.status) + '</p>').join('') + '</details>' : '';
    }
    go.addEventListener('click', async () => {
      if (!listed) return; go.disabled = true; bar.hidden = false;
      const { todo, stale } = listed; let i = 0, done = 0, skipped = 0, failed = 0;
      if (stale.length) { for (const r of stale) await safe(db().from('file_text').delete().eq('bucket', r.bucket).eq('path', r.path)); }
      for (const f of todo) {
        i++; bar.max = todo.length; bar.value = i - 1;
        msg.textContent = 'Reading ' + i + ' of ' + todo.length + ': ' + baseName(f.name);
        const r = await indexFile(f.bucket, f.name, f.size, null);
        if (r === 'done') done++; else if (r === 'skipped') skipped++; else failed++;
      }
      bar.value = bar.max; msg.textContent = 'Finished. ' + done + ' searchable, ' + skipped + ' skipped, ' + failed + ' could not be read' + (stale.length ? ', ' + plural(stale.length, 'old entry') + ' removed' : '') + '.';
      await scan();
    });
    await scan();
  }

  window.R67 = { search, openFile, panel, indexFile, extOf, pdfText, docxText, tidy };   // pdfText, docxText and tidy also read files for Atlas (Round A21)
})();
