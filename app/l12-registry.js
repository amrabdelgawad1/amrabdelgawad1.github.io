// Plan L12 (Dec 12 2026): National Do Not Call scrub, free version. Shown at the top of Logs › Do not call (owner only).
// Amr downloads the National Do Not Call Registry file for his area codes from the FTC's telemarketer site
// (telemarketing.donotcall.gov; the first five area codes are free) and imports the .zip, .txt or .csv here.
// The file is read in this browser; only a compact map of each exchange (first 6 digits + which last-4 numbers are listed)
// is saved. The existing checks then skip registry numbers: lead list imports mark them do-not-call, and the rep check in
// My hours says the number is on the list. The FTC asks for a fresh download at least every 31 days, so an area code
// older than that shows as due.
// Database (migration l12_dnc_registry): dnc_registry, dnc_registry_codes, dnc_registry_begin/put/done/remove/list,
// dnc_check and dnc_check_many look in the registry too.
(function(){
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
  const DUE = 31;
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const age = d => Math.max(0, Math.round((Date.parse(today() + 'T00:00:00Z') - Date.parse(d + 'T00:00:00Z')) / 86400000));
  const n = x => Number(x || 0).toLocaleString('en-US');

  // ---------- reading the file ----------
  // Zip: read the central directory and inflate each .txt or .csv entry with the browser's own DecompressionStream
  async function zipEntries(file){
    const buf = await file.arrayBuffer(), dv = new DataView(buf), out = [];
    let e = -1;
    for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
    if (e < 0) throw new Error('That zip file looks damaged.');
    const count = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true);
    for (let k = 0; k < count; k++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      const method = dv.getUint16(p + 10, true), size = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
      const name = new TextDecoder().decode(new Uint8Array(buf, p + 46, nl));
      p += 46 + nl + xl + cl;
      if (/\/$/.test(name) || !/\.(txt|csv)$/i.test(name)) continue;
      const start = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true);
      const raw = new Blob([buf.slice(start, start + size)]).stream();
      if (method === 0) out.push({ name, stream:raw });
      else if (method === 8) out.push({ name, stream:raw.pipeThrough(new DecompressionStream('deflate-raw')) });
      else throw new Error('This zip uses a packing method the browser can’t open. Unzip it and pick the text file.');
    }
    return out;
  }
  // Each line holds one number in any layout ("212,5551234", "212-555-1234", "2125551234"); other lines are skipped
  async function readNumbers(stream, maps, tally){
    const reader = stream.pipeThrough(new TextDecoderStream()).getReader();
    let rest = '';
    const line = s => {
      let d = s.replace(/\D/g, ''); if (d.length === 11 && d[0] === '1') d = d.slice(1);
      if (d.length !== 10 || d[0] < '2') { if (s.trim()) tally.skipped++; return; }
      const pre = d.slice(0, 6), k = +d.slice(6);
      let m = maps.get(pre); if (!m) { m = { bits:new Uint8Array(1250), n:0 }; maps.set(pre, m); }
      const b = k >> 3, bit = 1 << (k & 7);
      if (!(m.bits[b] & bit)) { m.bits[b] |= bit; m.n++; tally.numbers++; }
    };
    for (;;) {
      const { value, done } = await reader.read(); if (done) break;
      const parts = (rest + value).split(/\r?\n/); rest = parts.pop();
      for (const s of parts) line(s);
    }
    if (rest) line(rest);
  }
  const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };

  // ---------- the card ----------
  async function mount(box, db, toast){
    if (!box || !db) return;
    if (!document.getElementById('l12Css')) {
      const st = document.createElement('style'); st.id = 'l12Css';
      st.textContent = '.l12-card{margin:0 0 16px;padding:16px}.l12-h{margin:0 0 6px;font-size:17px}.l12-t{width:100%;border-collapse:collapse;margin:6px 0 10px;font-size:14px}.l12-t th,.l12-t td{text-align:start;padding:8px 6px;border-bottom:1px solid var(--p-line,rgba(127,127,127,.25))}.l12-form{display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end}.l12-form .f{display:grid;gap:4px;font-size:14px}.l12-form input{min-height:40px;max-width:100%}';
      document.head.appendChild(st);
    }
    const wrap = document.createElement('section'); wrap.className = 'p-card l12-card';
    box.prepend(wrap);
    let codes = [];
    async function load(){
      const r = await db.rpc('dnc_registry_list');
      codes = r.error ? null : (r.data || []);
      draw();
    }
    function draw(msg){
      const rows = codes === null ? '<p class="lg-note">Couldn’t load the registry area codes. Refresh to try again.</p>'
        : codes.length ? '<table class="l12-t"><thead><tr><th>Area code</th><th>Numbers</th><th>Downloaded</th><th></th></tr></thead><tbody>' + codes.map(c => {
            const a = age(c.file_date), due = a > DUE;
            return '<tr><td><b>' + esc(c.area_code) + '</b></td><td>' + n(c.numbers) + '</td><td>' + esc(c.file_date) + ' <span class="p-pill' + (due ? ' is-no' : ' is-plain') + '">' + (due ? 'Due: ' + a + ' days old' : a === 0 ? 'Today' : a + (a === 1 ? ' day' : ' days') + ' old') + '</span></td>' +
              '<td><button type="button" class="p-btn is-ghost" data-l12rm="' + esc(c.area_code) + '">Remove</button></td></tr>';
          }).join('') + '</tbody></table>'
        : '<p class="lg-note">No registry file imported yet, so only your own list below is checked.</p>';
      wrap.innerHTML = '<h3 class="l12-h">National Do Not Call Registry</h3>' +
        '<p class="lg-note">Download your area codes from the FTC’s telemarketer site (telemarketing.donotcall.gov; the first five area codes are free), then import the file here. The file is read in this browser. Lead lists you import afterwards skip these numbers, and the number check in My hours flags them. The FTC asks for a fresh download at least every 31 days. Whether your calls need a registry scrub at all is a question for your attorney.</p>' +
        rows +
        '<div class="l12-form"><label class="f">Registry file (.zip, .txt or .csv)<input type="file" id="l12File" accept=".zip,.txt,.csv,text/plain,text/csv,application/zip"></label>' +
        '<label class="f">Downloaded on<input type="date" id="l12Date" value="' + today() + '" max="' + today() + '"></label>' +
        '<button type="button" class="p-btn" id="l12Go">Import</button></div>' +
        '<p class="lg-note l12-msg" role="status">' + esc(msg || '') + '</p>';
    }
    const say = t => { const m = wrap.querySelector('.l12-msg'); if (m) m.textContent = t; };
    async function run(btn){
      const f = wrap.querySelector('#l12File').files[0], day = wrap.querySelector('#l12Date').value;
      if (!f) { say('Pick the file you downloaded first.'); return; }
      if (!day) { say('Set the day you downloaded it.'); return; }
      btn.disabled = true;
      try {
        say('Reading ' + f.name + '…');
        const maps = new Map(), tally = { numbers:0, skipped:0 };
        const parts = /\.zip$/i.test(f.name) || f.type === 'application/zip' ? await zipEntries(f) : [{ name:f.name, stream:f.stream() }];
        if (!parts.length) throw new Error('No .txt or .csv file inside that zip.');
        for (const p of parts) { say('Reading ' + p.name + '…'); await readNumbers(p.stream, maps, tally); }
        if (!tally.numbers) throw new Error('No phone numbers found in that file.');
        const byArea = new Map();
        maps.forEach((m, pre) => { const a = pre.slice(0, 3); if (!byArea.has(a)) byArea.set(a, []); byArea.get(a).push({ p:pre, b:b64(m.bits), n:m.n }); });
        const areas = [...byArea.keys()].sort();
        let doneN = 0;
        for (const a of areas) {
          const rows = byArea.get(a);
          let r = await db.rpc('dnc_registry_begin', { p_area:a }); if (r.error) throw r.error;
          for (let i = 0; i < rows.length; i += 200) {
            say('Saving area code ' + a + ': ' + Math.min(rows.length, i + 200) + ' of ' + rows.length + ' exchanges…');
            r = await db.rpc('dnc_registry_put', { p_area:a, p_rows:rows.slice(i, i + 200) }); if (r.error) throw r.error;
          }
          r = await db.rpc('dnc_registry_done', { p_area:a, p_file_date:day }); if (r.error) throw r.error;
          doneN += r.data || 0;
        }
        await load();
        say('Imported ' + n(doneN) + ' numbers for area ' + (areas.length === 1 ? 'code ' : 'codes ') + areas.join(', ') + '.' + (tally.skipped ? ' ' + n(tally.skipped) + ' lines weren’t phone numbers and were skipped.' : ''));
        if (toast) toast('Registry file imported.');
      } catch (e) {
        say((e && e.message ? e.message : 'Couldn’t import that file.') + ' An area code that didn’t finish needs importing again.');
      }
      const b = wrap.querySelector('#l12Go'); if (b) b.disabled = false;
    }
    wrap.addEventListener('click', async e => {
      const go = e.target.closest('#l12Go'); if (go) return run(go);
      const rm = e.target.closest('[data-l12rm]'); if (!rm) return;
      rm.disabled = true;
      const r = await db.rpc('dnc_registry_remove', { p_area:rm.dataset.l12rm });
      if (r.error) { rm.disabled = false; say('Couldn’t remove it. Try again.'); return; }
      await load(); say('Area code ' + rm.dataset.l12rm + ' removed from the registry check.');
    });
    draw(); load();
  }
  window.L12Registry = { mount };
})();
