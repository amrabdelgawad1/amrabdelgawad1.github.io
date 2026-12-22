// Lane 2 batch 4, files: folder colors and icons, smart folders from the Tags already on each file, versions with restore, links that expire,
// Word / Excel / PowerPoint preview, clean-up suggestions, duplicate finder and zip download. Adds to #files.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner, fmtDay, fmtTime, card, empty, f, opt, errText } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const toast = t => { if (T().toast) T().toast(t); };
  const oops = () => toast('Couldn’t save that. Try again.');
  const size = b => { b = +b || 0; return b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : b >= 1024 ? Math.round(b / 1024) + ' KB' : b + ' B'; };
  const base = n => n.split('/').pop();
  const shown = x => x.bucket === 'files' ? base(x.name).replace(/^[a-z0-9]{6,10}-/, '') : base(x.name);
  const ext = n => (n.match(/\.([a-z0-9]+)$/i) || [, ''])[1].toLowerCase();
  const key = x => x.bucket + '|' + x.name;
  const folderOf = x => x.bucket === 'files' && x.name.split('/').length > 2 ? x.name.split('/').slice(0, -1).join('/') : '';
  const stamp = d => fmtDay(d, { month:'short', day:'numeric', year:'numeric' }) + ', ' + fmtTime(d);
  const COLORS = { blue:'#3b82f6', green:'#16a34a', gold:'#d97706', red:'#dc2626', purple:'#7c3aed', gray:'#6b7280' };
  const COLOR_NAMES = { blue:'Blue', green:'Green', gold:'Gold', red:'Red', purple:'Purple', gray:'Gray' };
  const ICONS = { folder:['Folder', 'M3 6h6l2 2h10v11H3z'], star:['Star', 'M12 3l3 6 6 1-4.500 4 1 6-5.500-3-5.500 3 1-6L3 10l6-1z'], money:['Money', 'M12 3v18M16 7H10a2.500 2.500 0 0 0 0 5h4a2.500 2.500 0 0 1 0 5H8'],
    house:['House', 'M4 11l8-7 8 7v9H4z'], doc:['Document', 'M6 3h9l4 4v14H6z M9 12h7 M9 16h7'], people:['People', 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M3 20a6 6 0 0 1 12 0 M17 11a3 3 0 0 0 0-6 M17 14a6 6 0 0 1 4 6'] };
  const icon = s => '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="' + (COLORS[(s || {}).color] || 'currentColor') + '" stroke-width="2" aria-hidden="true"><path d="' + (ICONS[(s || {}).icon] || ICONS.folder)[1] + '"/></svg>';

  // ---------- reading Office files (they are zip files) ----------
  const td = new TextDecoder();
  async function unzip(buf, want){
    const u8 = new Uint8Array(buf), dv = new DataView(buf); let end = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { end = i; break; }
    if (end < 0) throw new Error('zip');
    const out = {}, count = dv.getUint16(end + 10, true); let p = dv.getUint32(end + 16, true), total = 0;
    for (let n = 0; n < count && dv.getUint32(p, true) === 0x02014b50; n++) {
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nlen = dv.getUint16(p + 28, true), off = dv.getUint32(p + 42, true), name = td.decode(u8.subarray(p + 46, p + 46 + nlen));
      if (want.test(name)) {
        const start = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true), raw = u8.slice(start, start + csize);
        const data = method === 8 ? new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()) : raw;
        total += data.length; if (total > 60 * 1048576) throw new Error('big');
        out[name] = td.decode(data);
      }
      p += 46 + nlen + dv.getUint16(p + 30, true) + dv.getUint16(p + 32, true);
    }
    return out;
  }
  const xml = s => new DOMParser().parseFromString(s || '<x/>', 'application/xml');
  const all = (node, tag) => [...node.getElementsByTagName('*')].filter(e => e.localName === tag);
  const kids = (node, tag) => [...node.children].filter(e => e.localName === tag);
  const runs = p => all(p, 't').concat(all(p, 'tab'), all(p, 'br')).sort((a, b) => a.compareDocumentPosition(b) & 4 ? -1 : 1).map(e => e.localName === 't' ? e.textContent : e.localName === 'br' ? '\n' : '\t').join('');
  const grid = rows => '<div class="l2f-scroll"><table class="l2f-grid">' + rows.map(r => '<tr>' + r.map(c => '<td dir="auto">' + esc(c) + '</td>').join('') + '</tr>').join('') + '</table></div>';
  function docx(files){
    const body = all(xml(files['word/document.xml']), 'body')[0]; if (!body) throw new Error('zip');
    return [...body.children].slice(0, 1500).map(n => n.localName === 'tbl' ? grid(kids(n, 'tr').map(r => kids(r, 'tc').map(c => kids(c, 'p').map(runs).join('\n'))))
      : n.localName === 'p' ? '<p dir="auto">' + esc(runs(n)) + '</p>' : '').join('');
  }
  function pptx(files){
    return Object.keys(files).filter(n => /slide\d+\.xml$/.test(n)).sort((a, b) => +a.match(/\d+(?=\.xml)/)[0] - +b.match(/\d+(?=\.xml)/)[0])
      .map((n, i) => '<section class="l2f-slide"><h3>' + (i + 1) + '</h3>' + all(xml(files[n]), 'p').map(runs).filter(Boolean).map(t => '<p dir="auto">' + esc(t) + '</p>').join('') + '</section>').join('');
  }
  function xlsx(files){
    const shared = all(xml(files['xl/' + 'sharedStrings.xml']), 'si').map(s => all(s, 't').map(t => t.textContent).join(''));
    const styles = xml(files['xl/styles.xml']), custom = {};
    all(styles, 'numFmt').forEach(n => { custom[n.getAttribute('numFmtId')] = /[yd]/i.test((n.getAttribute('formatCode') || '').replace(/"[^"]*"|\[[^\]]*\]/g, '')); });
    const xfs = all(styles, 'cellXfs')[0], isDate = xfs ? kids(xfs, 'xf').map(x => { const id = +x.getAttribute('numFmtId'); return (id >= 14 && id <= 17) || id === 22 || !!custom[id]; }) : [];
    const rel = {}; [...xml(files['xl/_rels/workbook.xml.rels']).documentElement.children].forEach(r => { rel[r.getAttribute('Id')] = 'xl/' + r.getAttribute('Target').replace(/^\/?(xl\/)?/, ''); });
    const col = ref => (ref.match(/^[A-Z]+/) || ['A'])[0].split('').reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0) - 1;
    return all(xml(files['xl/workbook.xml']), 'sheet').slice(0, 10).map(s => {
      const id = s.getAttribute('r:id') || s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
      const rows = all(xml(files[rel[id]]), 'row').slice(0, 200).map(r => {
        const line = [];
        kids(r, 'c').forEach(c => {
          const i = col(c.getAttribute('r') || ''); if (i > 29) return;
          const t = c.getAttribute('t'), v = (kids(c, 'v')[0] || {}).textContent || '';
          let val = t === 's' ? shared[+v] || '' : t === 'inlineStr' ? all(c, 't').map(x => x.textContent).join('') : v;
          if ((!t || t === 'n') && v && isDate[+c.getAttribute('s')]) val = new Date(Math.round((+v - 25569) * 864e5)).toISOString().slice(0, 10);
          while (line.length < i) line.push(''); line[i] = val;
        });
        return line;
      });
      return '<h3 dir="auto">' + esc(s.getAttribute('name')) + '</h3>' + (rows.length ? grid(rows) : empty('Empty sheet.'));
    }).join('');
  }
  const OFFICE = { docx:[docx, /^word\/document\.xml$/], xlsx:[xlsx, /^xl\/(workbook|styles|sharedStrings|worksheets\/sheet\d+)\.xml$|^xl\/_rels\/workbook\.xml\.rels$/], pptx:[pptx, /^ppt\/slides\/slide\d+\.xml$/] };

  // ---------- zip download ----------
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = u8 => { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function zip(list){   // [{name, data:Uint8Array}], stored without compression
    const enc = new TextEncoder(), parts = [], central = [], seen = {}; let off = 0;
    for (const x of list) {
      let n = x.name; if (seen[n]) n = n.replace(/(\.[^.]*)?$/, ' (' + (++seen[x.name]) + ')$1'); else seen[n] = 1;
      const name = enc.encode(n), crc = crc32(x.data), h = new DataView(new ArrayBuffer(30)), c = new DataView(new ArrayBuffer(46));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x800, true); h.setUint32(14, crc, true); h.setUint32(18, x.data.length, true); h.setUint32(22, x.data.length, true); h.setUint16(26, name.length, true);
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x800, true); c.setUint32(16, crc, true); c.setUint32(20, x.data.length, true); c.setUint32(24, x.data.length, true); c.setUint16(28, name.length, true); c.setUint32(42, off, true);
      parts.push(new Uint8Array(h.buffer), name, x.data); central.push(new Uint8Array(c.buffer), name); off += 30 + name.length + x.data.length;
    }
    const csize = central.reduce((a, x) => a + x.length, 0), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, list.length, true); e.setUint16(10, list.length, true); e.setUint32(12, csize, true); e.setUint32(16, off, true);
    return new Blob(parts.concat(central, [new Uint8Array(e.buffer)]), { type:'application/zip' });
  }
  const bytes = async (bucket, name) => { const r = await safe(db().storage.from(bucket).download(name)); return r.data && !r.error ? new Uint8Array(await r.data.arrayBuffer()) : null; };
  const saveAs = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); };

  function dialog(title, html){
    const d = document.createElement('dialog'); d.className = 'l2f-dlg'; d.setAttribute('aria-label', title);
    d.innerHTML = '<div class="l2f-bar"><b dir="auto">' + esc(title) + '</b><button type="button" class="p-btn is-ghost" data-close>Close</button></div><div class="l2f-in">' + html + '</div>';
    d.addEventListener('close', () => d.remove());
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); });
    document.body.appendChild(d); d.showModal(); return d;
  }

  const files = V.files;
  if (!files) return;
  V.files = Object.assign({}, files, { async open(el, ok){
    await files.open.call(this, el, ok);
    const wrap = el.querySelector('.p-wrap'), body = el.querySelector('.px-body');
    if (!ok() || !wrap || !body) return;
    const owner = isOwner();
    let list = [], styles = [], tags = [], links = [], picked = new Set(), tag = '';
    const panel = document.createElement('div'); panel.className = 'l2f';
    wrap.insertBefore(panel, body);
    async function load(){
      const [r, s, t, l] = await Promise.all([safe(db().rpc(owner ? 'portal_files' : 'portal_shared_files')), safe(db().from('portal_folder_style').select('*')), safe(db().from('portal_marks').select('thing_id,tag').eq('thing', 'file').eq('kind', 'tag')),
        owner ? safe(db().from('portal_file_links').select('*').order('expires_at')) : Promise.resolve({ data:[] })]);
      if (!ok() || r.error || s.error || t.error) return;
      list = (r.data || []).map(x => Object.assign({ bucket:'files' }, x)); styles = s.data || []; tags = t.data || []; links = (l.data || []).filter(x => new Date(x.expires_at) > new Date());
      draw();
    }
    const fileRow = x => '<li><a href="#files" data-open="' + esc(key(x)) + '" dir="auto">' + esc(shown(x)) + '</a> <small>' + size(x.size) + '</small></li>';
    function draw(){
      const folders = [...new Set(list.map(folderOf).filter(Boolean))].sort(), names = [...new Set(tags.map(x => x.tag))].sort();
      const tagged = tag ? list.filter(x => tags.some(t => t.tag === tag && t.thing_id === key(x))) : [];
      let h = '<div class="px-tools"><button type="button" class="p-btn is-ghost" data-zip' + (picked.size ? '' : ' disabled') + '>Download selected as zip</button><span class="p-hint" data-zmsg role="status">' + (picked.size ? picked.size + ' selected' : 'Tick files below to download them together.') + '</span></div>';
      if (folders.length) h += card('Folders', '', '<div class="l2f-folders">' + folders.map(p => '<div class="l2f-folder"><button type="button" data-folder="' + esc(p) + '">' + icon(styles.find(s => s.folder === p)) + '<span dir="auto">' + esc(p.split('/').slice(1).join(' / ')) + '</span></button>' +
        (owner ? '<button type="button" class="r21-link" data-style="' + esc(p) + '">Style</button>' : '') + '</div>').join('') + '</div>');
      if (names.length) h += card('Smart folders by tag', '', '<div class="l2f-tags">' + names.map(n => '<button type="button" class="p-btn' + (n === tag ? '' : ' is-ghost') + '" data-tag="' + esc(n) + '" aria-pressed="' + (n === tag) + '">' + esc(n) + '</button>').join('') + '</div>' +
        (tag ? (tagged.length ? '<ul class="l2f-list">' + tagged.map(fileRow).join('') + '</ul>' : empty('No files with this tag.')) : ''));
      if (owner) {
        const old = Date.now() - 90 * 864e5, big = list.filter(x => x.size > 5 * 1048576 && new Date(x.at) < old).sort((a, b) => b.size - a.size).slice(0, 30);
        const groups = {}; list.forEach(x => { if (x.size > 0) (groups[x.size + '|' + shown(x).toLowerCase()] = groups[x.size + '|' + shown(x).toLowerCase()] || []).push(x); });
        const dupes = Object.values(groups).filter(g => g.length > 1);
        h += '<details class="p-card l2f-clean"><summary>Clean up storage</summary><h3>Large old files</h3>' + (big.length ? '<p class="p-hint">Over 5 MB and older than 90 days. Download a copy first, then delete from the list below.</p><ul class="l2f-list">' + big.map(fileRow).join('') + '</ul>' : empty('No large old files.')) +
          '<h3>Possible duplicates</h3>' + (dupes.length ? '<p class="p-hint">Same name and size. Check them before you delete one.</p>' + dupes.slice(0, 30).map((g, i) => '<ul class="l2f-list">' + g.map(x => fileRow(x).replace('</li>', ' <small>' + esc(x.name) + '</small></li>')).join('') + '</ul><button type="button" class="p-btn is-ghost" data-same="' + i + '">Are they identical?</button><p class="p-hint" data-samemsg="' + i + '" role="status"></p>').join('') : empty('No duplicates found.')) + '</details>';
        if (links.length) h += '<details class="p-card"><summary>Shared links still open</summary><ul class="l2f-list">' + links.map(x => '<li><span dir="auto">' + esc(shown({ bucket:'files', name:x.name })) + '</span> <small>Open until ' + esc(stamp(x.expires_at)) + '</small></li>').join('') + '</ul></details>';
        panel._dupes = dupes;
      }
      const openSet = [...panel.querySelectorAll('details')].map(d => d.open);
      panel.innerHTML = h;
      panel.querySelectorAll('details').forEach((d, i) => { d.open = !!openSet[i]; });
      decorate();
    }
    // a tick box and a "More" button on each row of the main list
    function decorate(){
      body.querySelectorAll('tr').forEach(tr => {
        const ln = tr.querySelector('[data-link]'); if (!ln || tr.querySelector('.l2f-pick')) return;
        const k = ln.dataset.link;
        const has = OFFICE[ext(k)] || (owner && k.startsWith('files|'));
        const box = document.createElement('input'); box.type = 'checkbox'; box.className = 'l2f-pick'; box.dataset.pick = k; box.checked = picked.has(k); box.setAttribute('aria-label', 'Select');
        tr.firstElementChild.prepend(box);
        const b = document.createElement('button'); b.type = 'button'; b.className = 'p-btn is-ghost'; b.dataset.more = k; b.textContent = 'More'; if (has) ln.after(b);
      });
    }
    new MutationObserver(decorate).observe(body, { childList:true, subtree:true });
    const tagWatch = new MutationObserver(m => {
      if (!panel.isConnected) return tagWatch.disconnect();
      if (m.some(x => [...x.removedNodes].some(n => n.classList && n.classList.contains('ih-back')))) load();
    });
    tagWatch.observe(document.body, { childList:true });

    async function keepVersion(name){
      const data = await bytes('files', name); if (!data) return false;
      const path = Date.now().toString(36) + '/' + name;
      const up = await safe(db().storage.from('file-versions').upload(path, new Blob([data]), { upsert:false }));
      if (up.error) return false;
      const x = await safe(db().from('portal_file_versions').insert({ name, version_path:path, size:data.length }));
      return !x.error;
    }
    const overwrite = (name, blob, type) => safe(db().storage.from('files').upload(name, blob, { contentType:type || 'application/octet-stream', upsert:true, cacheControl:'0' }));

    async function more(k){
      const x = list.find(y => key(y) === k); if (!x) return;
      const mine = owner && x.bucket === 'files', office = OFFICE[ext(x.name)];
      const v = mine ? await safe(db().from('portal_file_versions').select('*').eq('name', x.name).order('at', { ascending:false })) : { data:[] };
      if (!mine && !office) return;
      const d = dialog(shown(x), (office ? '<div class="px-tools"><button type="button" class="p-btn" data-view>Preview</button></div>' : '') +
        (mine ? '<h3>Share with a link</h3><p class="p-hint">Anyone who has the link can open this file until it expires. It can’t be cancelled early, except by deleting the file.</p><div class="px-tools"><select data-exp aria-label="Link lasts">' + opt(86400, '1 day') + opt(604800, '7 days', true) + opt(2592000, '30 days') + '</select><button type="button" class="p-btn is-ghost" data-share>Create link</button></div><input type="text" data-url readonly hidden aria-label="Link">' +
          '<h3>Versions</h3>' + f('Upload a new version (the current one is kept)', '<input type="file" data-new>') +
          ((v.data || []).length ? '<ul class="l2f-list">' + v.data.map(y => '<li><span>' + esc(stamp(y.at)) + '</span> <small>' + size(y.size) + '</small> <button type="button" class="p-btn is-ghost" data-vget="' + y.id + '">Download</button> <button type="button" class="p-btn is-ghost" data-vback="' + y.id + '">Restore</button></li>').join('') + '</ul>' : '<p class="p-hint">No earlier versions.</p>') : '') +
        '<p class="p-hint" data-msg role="status"></p>');
      const msg = m => { const p = d.querySelector('[data-msg]'); if (p) p.textContent = m; };
      d.addEventListener('click', async e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.matches('[data-view]')) {
          if (x.size > 15 * 1048576) return msg('This file is too large to preview. Download it.');
          msg('Opening…');
          try { const data = await bytes(x.bucket, x.name); const html = office[0](await unzip(data.buffer, office[1])); d.close(); dialog(shown(x), '<p class="p-hint">Text preview. Layout, pictures and charts are not shown.</p>' + (html || empty('Nothing to show.'))); }
          catch (err) { msg('Couldn’t preview this file. Download it.'); }
        } else if (b.matches('[data-share]')) {
          const secs = +d.querySelector('[data-exp]').value;
          const u = await safe(db().storage.from('files').createSignedUrl(x.name, secs));
          if (!(u.data && u.data.signedUrl)) return msg('Couldn’t create the link.');
          await safe(db().from('portal_file_links').insert({ name:x.name, expires_at:new Date(Date.now() + secs * 1000).toISOString() }));
          const i = d.querySelector('[data-url]'); i.hidden = false; i.value = u.data.signedUrl; i.select();
          try { await navigator.clipboard.writeText(i.value); msg('Link copied'); } catch (err) { msg('Copy the link above.'); }
          await load();
        } else if (b.dataset.vget || b.dataset.vback) {
          const y = v.data.find(z => z.id === +(b.dataset.vget || b.dataset.vback));
          if (b.dataset.vback && b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Sure?'; return; }
          b.disabled = true;
          const data = await bytes('file-versions', y.version_path);
          if (!data) { b.disabled = false; return msg('Couldn’t open that version.'); }
          if (b.dataset.vget) { b.disabled = false; return saveAs(new Blob([data]), shown(x)); }
          if (!(await keepVersion(x.name)) || (await overwrite(x.name, new Blob([data], { type:x.mime || 'application/octet-stream' }), x.mime)).error) { b.disabled = false; return msg('Couldn’t restore. The file is unchanged.'); }
          d.close(); toast('Restored.'); V.files.open(el, ok);
        }
      });
      const up = d.querySelector('[data-new]');
      if (up) up.onchange = async () => {
        const file = up.files[0]; if (!file) return;
        if (file.size > 50 * 1048576) return msg('This file is over 50 MB.');
        if (ext(file.name) !== ext(x.name)) return msg('Pick a file of the same type.');
        up.disabled = true; msg('Saving…');
        if (!(await keepVersion(x.name))) { up.disabled = false; return msg('Couldn’t keep the old version, so nothing was changed.'); }
        const r = await overwrite(x.name, file, file.type);
        if (r.error) { up.disabled = false; return msg(errText(r, 'Couldn’t upload. The file is unchanged.')); }
        d.close(); toast('New version saved.'); V.files.open(el, ok);
      };
    }
    function styleFolder(p){
      const s = styles.find(y => y.folder === p) || {};
      const d = dialog(p.split('/').slice(1).join(' / '), '<div class="px-form">' + f('Color', '<select data-c>' + Object.keys(COLORS).map(c => opt(c, COLOR_NAMES[c], s.color === c)).join('') + '</select>') +
        f('Icon', '<select data-i>' + Object.keys(ICONS).map(c => opt(c, ICONS[c][0], s.icon === c)).join('') + '</select>') + '<div class="px-tools px-wide"><button type="button" class="p-btn" data-ssave>Save</button></div></div>');
      d.addEventListener('click', async e => {
        if (!e.target.closest('[data-ssave]')) return;
        const r = await safe(db().from('portal_folder_style').upsert({ folder:p, color:d.querySelector('[data-c]').value, icon:d.querySelector('[data-i]').value }, { onConflict:'folder' }));
        if (r.error) return oops(); d.close(); load();
      });
    }
    async function zipDown(btn){
      const chosen = list.filter(x => picked.has(key(x))), msg = panel.querySelector('[data-zmsg]');
      if (chosen.reduce((a, x) => a + (+x.size || 0), 0) > 200 * 1048576) { msg.textContent = 'That is over 200 MB. Pick fewer files.'; return; }
      btn.disabled = true; msg.textContent = 'Preparing the zip…';
      const out = [];
      for (const x of chosen) { const data = await bytes(x.bucket, x.name); if (!data) { btn.disabled = false; msg.textContent = 'Couldn’t download one of the files.'; return; } out.push({ name:shown(x), data }); }
      saveAs(zip(out), 'files.zip'); btn.disabled = false; msg.textContent = 'Zip downloaded.';
    }
    async function same(i){
      const msg = panel.querySelector('[data-samemsg="' + i + '"]'), g = panel._dupes[i]; msg.textContent = 'Checking…';
      const sums = [];
      for (const x of g) { const data = await bytes(x.bucket, x.name); if (!data) { msg.textContent = 'Couldn’t download one of the files.'; return; } sums.push([...new Uint8Array(await crypto.subtle.digest('SHA-256', data))].join('.')); }
      msg.textContent = new Set(sums).size === 1 ? 'Yes, the contents are identical.' : 'No, at least one is different.';
    }
    panel.addEventListener('click', e => {
      const a = e.target.closest('[data-open]');
      if (a) { e.preventDefault(); const q = body.querySelector('#fQ'), x = list.find(y => key(y) === a.dataset.open); if (q && x) { q.value = base(x.name); q.dispatchEvent(new Event('input', { bubbles:true })); body.querySelector('#fQ').scrollIntoView({ block:'start' }); } return; }
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.style) return styleFolder(b.dataset.style);
      if (b.dataset.tag) { tag = tag === b.dataset.tag ? '' : b.dataset.tag; return draw(); }
      if (b.dataset.same) return same(+b.dataset.same);
      if (b.matches('[data-zip]')) return zipDown(b);
      if (b.dataset.folder) { const q = body.querySelector('#fQ'); if (q) { q.value = b.dataset.folder + '/'; q.dispatchEvent(new Event('input', { bubbles:true })); body.querySelector('#fQ').scrollIntoView({ block:'start' }); } }
    });
    body.addEventListener('click', e => { const b = e.target.closest('[data-more]'); if (b) more(b.dataset.more); });
    body.addEventListener('change', e => {
      const c = e.target.closest('[data-pick]'); if (!c) return;
      if (c.checked) picked.add(c.dataset.pick); else picked.delete(c.dataset.pick);
      const z = panel.querySelector('[data-zip]'), m = panel.querySelector('[data-zmsg]'); if (z) z.disabled = !picked.size; if (m) m.textContent = picked.size ? picked.size + ' selected' : 'Tick files below to download them together.';
    });
    await load();
  } });
})();
