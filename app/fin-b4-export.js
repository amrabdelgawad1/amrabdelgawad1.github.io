// Owner only, #warehouse: any nightly backup as a zip of spreadsheets (one CSV per table). Made in the browser from the
// backup file; nothing is sent anywhere. Open the CSVs in Excel or import them into Google Sheets.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, safe, esc, card, empty, failed, opt, f, fmtDay } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  // a cell that a spreadsheet could run as a formula gets a leading quote
  const csv = rows => {
    const cols = [...rows.reduce((s, r) => { Object.keys(r).forEach(k => s.add(k)); return s; }, new Set())];
    const cell = v => { let s = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v); if (/^[=+\-@\t\r]/.test(s) && isNaN(+s)) s = '\'' + s; return '"' + s.replace(/"/g, '""') + '"'; };
    return '\ufeff' + [cols].concat(rows.map(r => cols.map(c => r[c]))).map(r => r.map(cell).join(',')).join('\r\n');
  };
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = d => { let c = 0xFFFFFFFF; for (let i = 0; i < d.length; i++) c = CRC[(c ^ d[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function zip(files){   // stored, not compressed: [{ name, data:Uint8Array }]
    const enc = new TextEncoder(), parts = [], dir = []; let off = 0;
    const u16 = v => [v & 255, (v >>> 8) & 255], u32 = v => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
    files.forEach(file => {
      const nm = enc.encode(file.name), c = crc32(file.data), n = file.data.length;
      const local = new Uint8Array([...u32(0x04034b50), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(c), ...u32(n), ...u32(n), ...u16(nm.length), ...u16(0)]);
      parts.push(local, nm, file.data);
      dir.push(new Uint8Array([...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(c), ...u32(n), ...u32(n), ...u16(nm.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(off)]), nm);
      off += local.length + nm.length + n;
    });
    const size = dir.reduce((t, d) => t + d.length, 0);
    return new Blob(parts.concat(dir, [new Uint8Array([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(files.length), ...u16(files.length), ...u32(size), ...u32(off), ...u16(0)])]), { type:'application/zip' });
  }

  // Dec 29 2026: a night can be a folder of parts (nightly/YYYY-MM-DD/, b.parts = its files). Reads them all and joins
  // each table's rows, so the result has the same shape as a single-file backup: { made, tables }.
  async function openBackup(b){
    const files = b && b.parts ? b.parts : [b && b.name || b];
    if (!files.length || (b && b.parts && b.complete === false)) throw new Error('That night’s backup is not complete.');
    const out = { made:null, tables:{} };
    for (const f of files) {
      const g = await db().storage.from('backups').download(f);
      if (g.error || !g.data) throw new Error('Couldn’t download it.');
      const d = JSON.parse(await new Response(g.data.stream().pipeThrough(new DecompressionStream('gzip'))).text());
      out.made = out.made || d.made;
      Object.keys(d.tables || {}).forEach(t => { out.tables[t] = (out.tables[t] || []).concat(d.tables[t] || []); });
    }
    return out;
  }
  V.warehouse = { title:'Spreadsheet export', sec:'owner', async open(el, ok){
    const body = PX.page(el, 'Site', 'Spreadsheet export', 'Pick a night. You get a zip with one spreadsheet file (CSV) for each table in that backup. It is made on this device and holds private data, so keep it safe.');
    const s = await safe(db().rpc('portal_status'));
    if (!ok()) return;
    const files = (s.data && s.data.backups) || [];
    if (s.error || !files.length) { body.innerHTML = s.error ? failed(s.error) : card('Backups', '', empty('No backup files yet.')); return; }
    body.innerHTML = card('Night', '', '<div class="px-form">' + f('Night', '<select id="fbNight">' + files.slice(0, 30).map((b, i) => opt(b.name, fmtDay(b.name.slice(8, 18), { month:'short', day:'numeric', year:'numeric' }), !i)).join('') + '</select>') +
      '<button type="button" class="p-btn" id="fbGet">Download spreadsheets</button></div><p id="fbGetMsg" role="status"></p>');
    body.querySelector('#fbGet').addEventListener('click', async ev => {
      const b = ev.currentTarget, file = body.querySelector('#fbNight').value, say = t => { body.querySelector('#fbGetMsg').textContent = t; };
      b.disabled = true; say('Opening the backup…');
      try {
        const tables = (await openBackup(files.find(x => x.name === file) || file)).tables || {};
        const enc = new TextEncoder();
        const out = Object.keys(tables).sort().filter(t => Array.isArray(tables[t]) && tables[t].length).map(t => ({ name:t.replace(/[^\w.\-]+/g, '_') + '.csv', data:enc.encode(csv(tables[t])) }));
        if (!out.length) { say('That backup has no rows.'); b.disabled = false; return; }
        const a = document.createElement('a'); a.href = URL.createObjectURL(zip(out)); a.download = 'portal_' + file.slice(8, 18) + '.zip';
        document.body.appendChild(a); a.click(); a.remove(); const u = a.href; setTimeout(() => URL.revokeObjectURL(u), 60000);
        say('Downloaded. Tables with rows: ' + out.length);
      } catch (e) { say('Couldn’t open that backup.'); }
      b.disabled = false;
    });
  }};
})();
