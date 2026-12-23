// Lane 5 batch 12, owner only: #scanreceipt. A photo of a receipt is read on this device (Tesseract, English), the
// owner checks the values, and only then is an expense added to Cash. The photo is never uploaded.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, safe, esc, card, opt, f } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const DIR = 'vendor/tesseract/', VER = '?v=7.0.0';
  const at = p => new URL(DIR + p, document.baseURI).href;
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo', year:'numeric', month:'2-digit', day:'2-digit' }).format(new Date());

  // ---------- what the text says ----------
  const money = line => (line.match(/\d{1,3}(?:[,\s]\d{3})*[.]\d{2}(?!\d)|\d+[.]\d{2}(?!\d)/g) || []).map(x => +x.replace(/[,\s]/g, ''));
  const MONTHS = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
  const iso = (y, m, d) => { if (y < 100) y += 2000; const x = new Date(Date.UTC(y, m - 1, d)); return x.getUTCMonth() === m - 1 && x.getUTCDate() === d && y >= 2000 && y <= 2100 ? x.toISOString().slice(0, 10) : ''; };
  function findDate(text){
    let m = text.match(/\b(20\d\d)[-/.](\d{1,2})[-/.](\d{1,2})\b/);
    if (m && iso(+m[1], +m[2], +m[3])) return iso(+m[1], +m[2], +m[3]);
    m = text.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](20\d\d|\d\d)\b/);
    // month first, unless the first number cannot be a month
    if (m) { const a = +m[1], b = +m[2], d = a > 12 ? iso(+m[3], b, a) : iso(+m[3], a, b); if (d) return d; }
    m = text.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(20\d\d)\b/i);
    if (m) return iso(+m[3], MONTHS.indexOf(m[1].toLowerCase()) + 1, +m[2]);
    m = text.match(/\b(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?,?\s+(20\d\d)\b/i);
    return m ? iso(+m[3], MONTHS.indexOf(m[2].toLowerCase()) + 1, +m[1]) : '';
  }
  function read(text){
    const lines = text.split('\n').map(x => x.trim()).filter(Boolean);
    let total = 0;
    lines.forEach(l => { if (/total|amount due|balance due/i.test(l) && !/sub\s*-?\s*total|total (savings|tax|items)/i.test(l)) { const n = money(l); if (n.length) total = n[n.length - 1]; } });
    if (!total) total = lines.reduce((n, l) => Math.max(n, ...money(l), 0), 0);
    return { total, date:findDate(text), name:(lines.find(l => (l.match(/[a-z]/gi) || []).length >= 3) || '').slice(0, 80), currency:/\b(EGP|L\.E\.?)(?![a-z])/i.test(text) ? 'EGP' : 'USD' };
  }
  window.PortalReceipt = { read };

  // ---------- the reader, loaded only when first used ----------
  let lib = null, worker = null, say = () => {};
  const simd = () => { try { return WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11])); } catch(e) { return false; } };
  function load(){
    if (!lib) lib = new Promise((res, rej) => { const s = document.createElement('script'); s.src = DIR + 'tesseract.min.js' + VER; s.onload = () => res(window.Tesseract); s.onerror = () => { lib = null; s.remove(); rej(new Error('load')); }; document.head.appendChild(s); });
    return lib;
  }
  async function reader(){
    if (worker) return worker;
    const Tess = await load();
    worker = await Tess.createWorker('eng', 1, { workerPath:at('worker.min.js' + VER), corePath:at('tesseract-core-simd-lstm.wasm.js'), langPath:at('').replace(/\/$/, ''), workerBlobURL:false, gzip:true,
      logger:m => { if (/^recogni/.test(m.status)) say(Math.round(m.progress * 100)); }, errorHandler:() => {} });
    return worker;
  }
  // large phone photos are made smaller first, so phones do not run out of memory
  async function shrink(file){
    const img = await createImageBitmap(file), k = Math.min(1, 2000 / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); if (img.close) img.close();
    return c;
  }

  V.scanreceipt = { title:'Scan receipt', sec:'owner', async open(el, ok){
    const body = PX.page(el, 'Money', 'Scan receipt', 'Take or choose a photo of a receipt. It is read on this device and never uploaded. Check every value before you save. English receipts only.');
    body.innerHTML = card('Photo', '', '<div class="px-form">' + f('Receipt photo', '<input type="file" id="l5Shot" accept="image/*">', 'px-wide') + '</div><p class="p-hint" id="l5ScanMsg" role="status">The first use downloads about 7 MB of reading files.</p><img id="l5Pic" alt="Receipt photo" hidden style="max-width:100%;max-height:420px">') + '<div id="l5Found"></div>';
    const q = id => body.querySelector('#' + id);
    const msg = t => { const m = q('l5ScanMsg'); if (m) m.textContent = t; };
    let url = '', run = 0;
    body.addEventListener('change', async e => {
      if (e.target.id !== 'l5Shot' || !e.target.files[0]) return;
      const file = e.target.files[0], mine = ++run;
      q('l5Found').innerHTML = '';
      if (url) URL.revokeObjectURL(url);
      url = URL.createObjectURL(file); q('l5Pic').src = url; q('l5Pic').hidden = false;
      if (!simd()) return msg('This browser is too old to read photos. Update it, or type the expense in Cash.');
      msg('Getting ready…');
      let text = '';
      try {
        const canvas = await shrink(file);
        say = n => msg('Reading… ' + n + '%');
        text = (await (await reader()).recognize(canvas)).data.text || '';
      } catch(err) { worker = null; return msg('Couldn’t read this photo. Try a sharper one, or type the expense in Cash.'); }
      if (!ok() || mine !== run) return;
      const got = read(text), c = await safe(db().from('cash_entries').select('category').eq('kind', 'expense').order('entry_date', { ascending:false }).limit(500));
      if (!ok() || mine !== run) return;
      const cats = [...new Set((c.data || []).map(x => x.category).filter(Boolean))].slice(0, 40);
      msg(got.total ? 'Read. Check the values below.' : 'No total found. Type it below.');
      q('l5Found').innerHTML = card('Check and save', '', '<form id="l5Exp" class="px-form" novalidate>' +
        f('What it was', '<input type="text" name="title" maxlength="120" dir="auto" value="' + esc(got.name) + '">') +
        f('Total', '<input type="number" name="amount" min="0" step="0.01" value="' + (got.total || '') + '">') +
        f('Currency', '<select name="currency">' + opt('USD', 'USD', got.currency === 'USD') + opt('EGP', 'EGP', got.currency === 'EGP') + '</select>') +
        f('Date', '<input type="date" name="date" value="' + (got.date || today()) + '">') +
        f('Category', '<input type="text" name="category" maxlength="40" list="l5Cats" value="Other"><datalist id="l5Cats">' + cats.map(x => '<option value="' + esc(x) + '">').join('') + '</datalist>') +
        (got.date ? '' : '<p class="p-hint px-wide">No date found, so today is filled in.</p>') +
        '<p class="px-wide" id="l5ExpErr" role="alert"></p><div class="px-wide"><button type="submit" class="p-btn">Confirm and add to Cash</button></div></form>' +
        '<details><summary>Text that was read</summary><pre dir="auto" style="white-space:pre-wrap;overflow-wrap:anywhere">' + esc(text) + '</pre></details>');
    });
    body.addEventListener('submit', async e => {
      e.preventDefault();
      const form = e.target, m = form.elements, btn = form.querySelector('[type=submit]'), err = t => { q('l5ExpErr').textContent = t; };
      const row = { kind:'expense', title:m.title.value.trim(), amount:Math.round(+m.amount.value * 100) / 100, currency:m.currency.value, entry_date:m.date.value, category:m.category.value.trim() || 'Other' };
      if (!row.title || !(row.amount > 0) || !row.entry_date) return err('Fill in what it was, the total and the date.');
      btn.disabled = true;
      const r = await safe(db().from('fx_rates').select('from_date,rate').order('from_date'));
      let rate = 0; (r.data || []).forEach(x => { if (x.from_date <= row.entry_date) rate = +x.rate; });
      if (!rate && r.data && r.data[0]) rate = +r.data[0].rate;
      if (row.currency === 'EGP' && !rate) { btn.disabled = false; return err('Add a dollar rate in Cash first.'); }
      const out = await safe(db().from('cash_entries').insert(Object.assign(row, { settled:true, settled_at:new Date().toISOString(), fx_rate:rate || null })));
      if (out.error) { btn.disabled = false; return err('Couldn’t save it. Try again.'); }
      const frame = document.getElementById('cashFrame'); if (frame) frame.removeAttribute('src');
      q('l5Found').innerHTML = card('Saved', '', '<p>The expense is in Cash. <a href="#receipts">Receipts</a></p>');
      q('l5Shot').value = ''; q('l5Pic').hidden = true; msg('');
    });
  }};
})();
