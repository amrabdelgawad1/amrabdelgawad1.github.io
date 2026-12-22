// Lane 8, batch 6, Amr only. Idea bank 154, 166, 167, 168, 186.
//   #printlab  design ideas, customer message templates and a log of failed prints (next to #printing, which is not changed)
//   #thumbs    thumbnail maker in the course emblem look (no grid), drawn on this device and downloaded as PNG
//   #pdfform   fill the fields of a PDF form on this device and download it; the file is never uploaded
// Saved work is in lab_items (owner only). Nothing is sent. Uses the l8k styles (l8b3.css) and l8b6.css.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner, num, fmtDay, card, empty, failed, pill, f, opt } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo' }).format(new Date());
  const day = d => d ? fmtDay(d, { month:'short', day:'numeric', year:'numeric' }) : '';
  const inp = (name, v, extra) => '<input name="' + name + '" ' + (extra || 'type="text" maxlength="200"') + ' value="' + esc(v == null ? '' : v) + '">';
  const area = (name, v, rows) => '<textarea name="' + name + '" rows="' + rows + '" maxlength="4000" dir="auto">' + esc(v || '') + '</textarea>';
  const sel = (name, list, v) => '<select name="' + name + '">' + list.map(([k, l]) => opt(k, l, k === v)).join('') + '</select>';
  const acts = html => '<div class="l8k-acts px-wide">' + html + '</div>';
  const saveBtn = '<button type="submit" class="p-btn">Save</button>';
  const btn = (attr, label, ghost) => '<button type="button" class="p-btn' + (ghost ? ' is-ghost' : '') + '" ' + attr + '>' + esc(label) + '</button>';
  const nameOf = (list, k) => (list.find(x => x[0] === k) || list[0])[1];
  const values = form => { const d = {}; new FormData(form).forEach((v, k) => { d[k] = String(v).trim(); }); return d; };
  const only = el => { if (isOwner()) return false; el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return true; };
  function download(name, blob){
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  // ====================================================================== #printlab
  const KINDS = [['keycap', 'Keycap'], ['figure', 'Figure'], ['other', 'Other']];
  const STAGES = [['idea', 'Idea'], ['sketch', 'Sketched'], ['model', 'Modelled'], ['printed', 'Printed']];
  const RIGHTS = [['unsure', 'Not sure yet'], ['mine', 'My own design'], ['licensed', 'Licensed to sell']];
  const FAULTS = [['bed', 'Not sticking to the bed', 'Clean the bed, level it again, slow the first layer and raise the bed temperature a little.'],
    ['string', 'Stringing', 'Dry the filament, lower the nozzle temperature a little and check the retraction settings.'],
    ['warp', 'Warping corners', 'Add a brim, keep drafts away and raise the bed temperature a little.'],
    ['shift', 'Layer shift', 'Check belt tension and pulley screws, and lower speed and acceleration.'],
    ['under', 'Gaps or thin layers', 'Check for a part clog, measure the filament and raise the temperature or flow a little.'],
    ['clog', 'Clogged nozzle', 'Heat the nozzle and do a cold pull, or swap the nozzle. Look for dirt or damp filament.'],
    ['other', 'Something else', 'Change one setting at a time and write down what happened.']];
  const STARTERS = [
    ['Price quote', 'Hello {name}, the price for {item} is {price} EGP and it will be ready on {day}. Shall I start?'],
    ['Order ready', 'Hello {name}, your {item} is ready. When would you like to receive it?'],
    ['Delay', 'Hello {name}, I am sorry, your {item} will be late. The new day is {day}. Is that all right?'],
    ['عرض السعر', 'أهلاً {name}، سعر {item} هو {price} جنيه، وسيكون جاهزاً يوم {day}. هل أبدأ؟']];
  const fill = (text, d) => String(text).replace(/\{(name|item|price|day)\}/g, (m, k) => d[k] || m);

  const S = { tab:'ideas', rows:[], edit:null, use:null };
  const of = k => S.rows.filter(x => x.kind === k);
  const cur = k => (S.edit && S.edit.kind === k ? S.edit.data : {});
  const rowActs = (x, extra) => '<div class="l8k-acts">' + (extra || '') + btn('data-popen="' + x.id + '"', 'Open', true) + '<button type="button" class="p-btn is-danger" data-pdel="' + x.id + '">Remove</button></div>';
  const form = (kind, html) => '<form class="px-form" data-pform="' + kind + '">' + html + '</form>';
  const VIEWS = {
    ideas(){
      const d = cur('idea'), rows = of('idea');
      return card('Design ideas', 'Keycaps and figures', form('idea', f('Idea', inp('title', d.title, 'type="text" required maxlength="160"'), 'px-wide') + f('Kind', sel('type', KINDS, d.type || 'keycap')) + f('Stage', sel('stage', STAGES, d.stage || 'idea')) + f('Can you sell it', sel('rights', RIGHTS, d.rights || 'unsure')) + f('Reference link', inp('link', d.link, 'type="url" maxlength="400"')) + f('Notes', area('note', d.note, 3), 'px-wide') + acts(saveBtn))) +
        card('Board', num(rows.length), rows.length ? STAGES.map(([k, label]) => { const l = rows.filter(x => x.data.stage === k); return l.length ? '<h3>' + esc(label) + '</h3>' + l.map(x => '<div class="l8k-row"><div dir="auto"><b>' + esc(x.title) + '</b><small>' + esc(nameOf(KINDS, x.data.type)) + ' · ' + esc(nameOf(RIGHTS, x.data.rights)) + '</small>' + (x.data.note ? '<small>' + esc(x.data.note) + '</small>' : '') + (/^https?:\/\//i.test(x.data.link || '') ? '<small><a href="' + esc(x.data.link) + '" target="_blank" rel="noopener noreferrer">Reference</a></small>' : '') + '</div>' + rowActs(x) + '</div>').join('') : ''; }).join('') : empty('No ideas yet.'));
    },
    messages(){
      const d = cur('msg'), rows = of('msg'), u = S.use;
      return (u ? card('Fill and copy', u.title, '<form class="px-form" data-puse>' + f('Name', inp('name', '')) + f('Item', inp('item', '')) + f('Price in pounds', inp('price', '')) + f('Day', inp('day', '')) + '</form><p class="l8k-say" dir="auto" data-pout>' + esc(u.data.text) + '</p>' + acts(btn('data-pcopy', 'Copy'))) : '') +
        card('Customer messages', 'You send them yourself', form('msg', f('Name of the message', inp('title', d.title, 'type="text" required maxlength="120"'), 'px-wide') + f('Message. You can use {name}, {item}, {price} and {day}', area('text', d.text, 4), 'px-wide') + acts(saveBtn + (rows.length ? '' : btn('data-pstart', 'Add starter messages', true))))) +
        (rows.length ? card('Saved messages', num(rows.length), rows.map(x => '<div class="l8k-row"><div dir="auto"><b>' + esc(x.title) + '</b><small>' + esc(x.data.text) + '</small></div>' + rowActs(x, btn('data-puseit="' + x.id + '"', 'Use')) + '</div>').join('')) : '');
    },
    failures(){
      const d = cur('fail'), rows = of('fail').slice().sort((a, b) => String(b.data.day).localeCompare(String(a.data.day))), hint = FAULTS.find(x => x[0] === (d.fault || S.fault || 'bed'));
      const counts = FAULTS.map(x => [x[1], rows.filter(r => r.data.fault === x[0]).length]).filter(x => x[1]).sort((a, b) => b[1] - a[1]);
      return card('Failed prints', 'What went wrong and what fixed it', form('fail', f('Print', inp('title', d.title, 'type="text" required maxlength="160"'), 'px-wide') + f('Date', inp('day', d.day || today(), 'type="date" required')) + f('Problem', sel('fault', FAULTS.map(x => [x[0], x[1]]), hint[0])) + '<p class="p-hint px-wide" data-phint>' + esc(hint[2]) + '</p>' +
          f('What you changed', area('fix', d.fix, 3), 'px-wide') + f('Did it work', sel('worked', [['', 'Not tried yet'], ['yes', 'Yes'], ['no', 'No']], d.worked || '')) + acts(saveBtn))) +
        (counts.length ? card('Most common', '', counts.map(c => '<div class="l8k-row"><b>' + esc(c[0]) + '</b><span>' + num(c[1]) + '</span></div>').join('')) : '') +
        (rows.length ? card('Log', num(rows.length), rows.map(x => '<div class="l8k-row"><div dir="auto"><b>' + esc(x.title) + '</b> ' + (x.data.worked === 'yes' ? pill('Fixed', 'ok') : x.data.worked === 'no' ? pill('Still failing', 'no') : '') + '<small>' + esc(day(x.data.day)) + ' · ' + esc(nameOf(FAULTS, x.data.fault)) + '</small>' + (x.data.fix ? '<small>' + esc(x.data.fix) + '</small>' : '') + '</div>' + rowActs(x) + '</div>').join('')) : '');
    }
  };
  const TABS = [['ideas', 'Design ideas'], ['messages', 'Messages'], ['failures', 'Failed prints']];
  const msg = (body, t) => { const m = body.querySelector('[data-pmsg]'); if (m) { m.textContent = t; if (t) m.scrollIntoView({ block:'nearest' }); } };
  const draw = (body, note) => {
    body.innerHTML = '<div class="l8k-tabs" role="tablist">' + TABS.map(([k, l]) => '<button type="button" role="tab" aria-selected="' + (S.tab === k) + '" class="p-btn' + (S.tab === k ? '' : ' is-ghost') + '" data-ptab="' + k + '">' + esc(l) + '</button>').join('') + '</div><p class="p-hint" data-pmsg role="status">' + esc(note || '') + '</p>' + VIEWS[S.tab]();
  };
  V.printlab = { title:'Print lab', sec:'owner', async open(el, ok){
    if (only(el)) return;
    const body = PX.page(el, 'Business', 'Print lab', 'Design ideas, messages for customers and what to change when a print fails.');
    const r = await safe(db().from('lab_items').select('*').order('created_at', { ascending:false }).limit(2000)); if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    Object.assign(S, { rows:r.data || [], edit:null, use:null });
    body.classList.add('l8k'); wireLab(body); draw(body);
  }};
  function wireLab(body){
    const put = async (kind, title, data, id) => {
      const row = { kind, title:(title || 'Untitled').slice(0, 200), data };
      const r = await safe(id ? db().from('lab_items').update(row).eq('id', id).select().single() : db().from('lab_items').insert(row).select().single());
      if (r.error || !r.data) { msg(body, 'Could not save. Try again.'); return null; }
      S.rows = [r.data].concat(S.rows.filter(x => x.id !== r.data.id));
      return r.data;
    };
    body.addEventListener('submit', async ev => {
      ev.preventDefault();
      const el = ev.target, kind = el.dataset.pform; if (!kind) return;
      const d = values(el), send = el.querySelector('[type="submit"]');
      send.disabled = true;
      if (!await put(kind, d.title, d, S.edit && S.edit.kind === kind ? S.edit.id : null)) { send.disabled = false; return; }
      S.edit = null; draw(body, 'Saved');
    });
    const live = ev => {
      const use = ev.target.closest('[data-puse]');
      if (use && S.use) body.querySelector('[data-pout]').textContent = fill(S.use.data.text, values(use));
      if (ev.target.name === 'fault') { S.fault = ev.target.value; body.querySelector('[data-phint]').textContent = FAULTS.find(x => x[0] === ev.target.value)[2]; }
    };
    body.addEventListener('input', live); body.addEventListener('change', live);
    body.addEventListener('click', async ev => {
      const b = ev.target.closest('button'); if (!b || b.type === 'submit') return;
      const d = b.dataset;
      if (d.ptab) { S.tab = d.ptab; S.edit = null; S.use = null; return draw(body); }
      if (d.popen) { S.edit = S.rows.find(x => String(x.id) === d.popen) || null; return draw(body); }
      if (d.puseit) { S.use = S.rows.find(x => String(x.id) === d.puseit) || null; draw(body); return body.querySelector('[data-puse]').scrollIntoView({ block:'nearest' }); }
      if (d.pstart != null) { b.disabled = true; for (const [title, text] of STARTERS) if (!await put('msg', title, { title, text })) return; return draw(body, 'Saved'); }
      if (d.pcopy != null) {
        try { await navigator.clipboard.writeText(body.querySelector('[data-pout]').textContent); msg(body, 'Copied'); } catch (_) { msg(body, 'Could not copy. Your browser blocked it.'); }
        return;
      }
      if (d.pdel) {
        if (!confirm('Remove this entry? This cannot be undone.')) return;
        const r = await safe(db().from('lab_items').delete().eq('id', +d.pdel));
        if (r.error) return msg(body, 'Could not remove. Try again.');
        S.rows = S.rows.filter(x => String(x.id) !== d.pdel); S.edit = null; S.use = null; return draw(body, 'Removed');
      }
    });
  }

  // ====================================================================== #thumbs : 1280 x 720, no grid, one emblem per course
  const LOOKS = {
    acq:{ name:'Acquisitions', code:'ACQ', bg:'#13211A', fg:'#F3F5F1', sub:'#B9C2BC', accent:'#E2602A', emblem:'parcel' },
    psy:{ name:'Psychology', code:'PSY', bg:'#0F1A2B', fg:'#F2F4F7', sub:'#B7C1D1', accent:'#F4A340', emblem:'two' },
    mkt:{ name:'Marketing', code:'MKT', bg:'#2A1233', fg:'#F8F1FA', sub:'#D2BCD9', accent:'#FF6F91', emblem:'rays' },
    cold:{ name:'Cold Calling', code:'CALL', bg:'#0E2A33', fg:'#EFF8F9', sub:'#B4D2D7', accent:'#39C6C0', emblem:'waves' },
    lead:{ name:'Lead Management', code:'LEAD', bg:'#1F2430', fg:'#F4F5F8', sub:'#C0C5D2', accent:'#F2C94C', emblem:'funnel' },
    dsp:{ name:'Dispositions', code:'DSP', bg:'#2B1C10', fg:'#FBF4EA', sub:'#D9C6AE', accent:'#E9A23B', emblem:'hex' },
    own:{ name:'Own Deals', code:'OWN', bg:'#151515', fg:'#F5F3EE', sub:'#C5C1B8', accent:'#D9B44A', emblem:'sun' }
  };
  const LAYOUTS = [['side', 'Title left, emblem right'], ['center', 'Centered'], ['big', 'Big number']];
  function emblem(g, kind, x, y, r, color){
    g.save(); g.translate(x, y); g.strokeStyle = color; g.fillStyle = color; g.lineWidth = r * 0.07; g.lineCap = 'round'; g.lineJoin = 'round';
    const poly = pts => { g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0] * r, p[1] * r)); g.closePath(); g.stroke(); };
    const circle = (cx, cy, cr, full) => { g.beginPath(); g.arc(cx * r, cy * r, cr * r, 0, Math.PI * 2); if (full) g.fill(); else g.stroke(); };
    if (kind === 'parcel') { g.setLineDash([r * 0.14, r * 0.12]); poly([[-0.9, -0.5], [0.1, -0.95], [0.95, -0.25], [0.6, 0.8], [-0.7, 0.65]]); }
    if (kind === 'two') { circle(-0.42, 0, 0.55); circle(0.42, 0, 0.55); }
    if (kind === 'sun') { circle(0, 0, 0.55, true); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.beginPath(); g.moveTo(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); g.stroke(); } }
    if (kind === 'rays') { circle(-0.6, 0, 0.18, true); [0.55, 0.95, 1.35].forEach(k => { g.beginPath(); g.arc(-0.6 * r, 0, k * r, -0.65, 0.65); g.stroke(); }); }
    if (kind === 'waves') { [0.3, 0.62, 0.95].forEach(k => { g.beginPath(); g.arc(0, 0, k * r, -2.4, -0.75); g.stroke(); g.beginPath(); g.arc(0, 0, k * r, 0.75, 2.4); g.stroke(); }); circle(0, 0, 0.12, true); }
    if (kind === 'funnel') poly([[-0.9, -0.75], [0.9, -0.75], [0.22, 0.1], [0.22, 0.8], [-0.22, 0.6], [-0.22, 0.1]]);
    if (kind === 'hex') { poly([0, 1, 2, 3, 4, 5].map(i => [Math.cos(i * Math.PI / 3), Math.sin(i * Math.PI / 3)])); circle(0, 0, 0.3); }
    g.restore();
  }
  function wrap(g, text, width){
    const out = []; let line = '';
    String(text).split(/\s+/).filter(Boolean).forEach(w => { const t = line ? line + ' ' + w : w; if (line && g.measureText(t).width > width) { out.push(line); line = w; } else line = t; });
    return line ? out.concat(line) : out;
  }
  function paint(canvas, d){
    const L = LOOKS[d.course] || LOOKS.acq, g = canvas.getContext('2d'), W = 1280, H = 720;
    const title = (d.title || 'Your title here').toUpperCase(), rtl = /[\u0600-\u06FF]/.test(title), center = d.layout === 'center', big = d.layout === 'big';
    g.direction = rtl ? 'rtl' : 'ltr';
    g.fillStyle = L.bg; g.fillRect(0, 0, W, H);
    g.fillStyle = L.accent; g.fillRect(rtl ? W - 22 : 0, 0, 22, H);
    g.globalAlpha = center ? 0.22 : 0.9;
    emblem(g, L.emblem, center ? W / 2 : rtl ? 270 : W - 270, center ? H / 2 : big ? 250 : H / 2, center ? 290 : big ? 150 : 195, L.accent);
    g.globalAlpha = 1;
    const x = center ? W / 2 : rtl ? W - 86 : 86;
    g.textAlign = center ? 'center' : rtl ? 'right' : 'left'; g.textBaseline = 'alphabetic';
    g.fillStyle = L.accent; g.font = '700 30px ui-monospace, Menlo, monospace';
    g.fillText((L.code + (d.tag ? '  ' + d.tag : '')).toUpperCase(), x, 100);
    let size = 104, rows;
    do { g.font = '900 ' + size + 'px "Big Shoulders Display", "IBM Plex Sans Arabic", system-ui, sans-serif'; rows = wrap(g, title, center ? 1000 : 700); size -= 6; } while ((rows.length > 3 || rows.some(r => g.measureText(r).width > 1100)) && size > 44);
    const step = (size + 6) * 1.12, top = H / 2 - (rows.length - 1) * step / 2 + 20;
    g.fillStyle = L.fg; rows.slice(0, 4).forEach((r, i) => g.fillText(r, x, top + i * step));
    g.fillStyle = L.sub; g.font = '500 36px Inter, "IBM Plex Sans Arabic", system-ui, sans-serif';
    wrap(g, d.line || '', center ? 960 : 720).slice(0, 2).forEach((r, i) => g.fillText(r, x, 620 + i * 46));
    if (d.number) { g.direction = 'ltr'; g.textAlign = rtl ? 'left' : 'right'; g.fillStyle = L.accent; g.font = '900 ' + (big ? 230 : 130) + 'px "Big Shoulders Display", Inter, system-ui, sans-serif'; g.fillText(d.number, rtl ? 80 : W - 80, H - 70); }
  }
  V.thumbs = { title:'Thumbnail maker', sec:'owner', async open(el){
    if (only(el)) return;
    const body = PX.page(el, 'Learning', 'Thumbnail maker', 'Your course emblem look, without a grid. Three layouts to choose from, drawn on this device.');
    body.classList.add('l8k');
    body.innerHTML = card('What goes on it', '', '<form class="px-form" data-tform>' + f('Course', sel('course', Object.entries(LOOKS).map(([k, l]) => [k, l.name]), 'acq')) + f('Tag', inp('tag', 'Module 1', 'type="text" maxlength="30"')) + f('Title', inp('title', '', 'type="text" maxlength="90"'), 'px-wide') + f('One plain sentence', inp('line', '', 'type="text" maxlength="120"'), 'px-wide') + f('Big number', inp('number', '', 'type="text" maxlength="6"')) + '</form>') +
      LAYOUTS.map(([k, l]) => card(l, '', '<canvas class="l8t-canvas" width="1280" height="720" data-layout="' + k + '" role="img" aria-label="Thumbnail preview"></canvas>' + acts(btn('data-tsave="' + k + '"', 'Download PNG')))).join('');
    const form = body.querySelector('[data-tform]');
    const all = () => { const d = values(form); body.querySelectorAll('canvas').forEach(c => paint(c, Object.assign({ layout:c.dataset.layout }, d))); };
    form.addEventListener('submit', ev => ev.preventDefault());
    form.addEventListener('input', all); form.addEventListener('change', all);
    body.addEventListener('click', ev => {
      const b = ev.target.closest('[data-tsave]'); if (!b) return;
      const d = values(form);
      body.querySelector('canvas[data-layout="' + b.dataset.tsave + '"]').toBlob(blob => { if (blob) download((d.course + '-' + (d.tag || 'cover')).replace(/\s+/g, '-').toLowerCase() + '.png', blob); }, 'image/png');
    });
    all();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(all);
  }};

  // ====================================================================== #pdfform : fill a PDF's own fields
  const lib = () => window.PDFLib ? Promise.resolve(window.PDFLib) : new Promise((ok, no) => { const s = document.createElement('script'); s.src = '/app/pdf-lib.min.js'; s.onload = () => ok(window.PDFLib); s.onerror = no; document.head.appendChild(s); });
  V.pdfform = { title:'PDF form helper', sec:'owner', async open(el){
    if (only(el)) return;
    const body = PX.page(el, 'Tools', 'PDF form helper', 'Type into the fields of a PDF form and download the filled copy. The file stays on this device.');
    body.classList.add('l8k');
    body.innerHTML = card('Your form', '', '<div class="px-form">' + f('PDF file', '<input type="file" accept="application/pdf,.pdf" data-qfile>', 'px-wide') + '</div><p class="p-hint" data-qmsg role="status"></p>') + '<div data-qfields></div>';
    const say = t => { body.querySelector('[data-qmsg]').textContent = t; };
    let doc = null, fields = [], name = 'form.pdf';
    const box = body.querySelector('[data-qfields]');
    body.addEventListener('change', async ev => {
      if (!ev.target.matches('[data-qfile]')) return;
      const file = ev.target.files[0]; if (!file) return;
      box.innerHTML = ''; say('Reading…');
      try {
        const P = await lib(); doc = await P.PDFDocument.load(await file.arrayBuffer()); name = file.name;
        fields = doc.getForm().getFields().map(x => {
          const type = x instanceof P.PDFTextField ? 'text' : x instanceof P.PDFCheckBox ? 'check' : x instanceof P.PDFDropdown || x instanceof P.PDFRadioGroup ? 'choice' : '';
          return { x, type };
        }).filter(q => q.type);
      } catch (_) { doc = null; return say('This file could not be read. A locked PDF cannot be filled.'); }
      if (!fields.length) return say('This PDF has no fields to fill. It is a flat page.');
      say('Fields found: ' + fields.length);
      box.innerHTML = card('Fields', '', '<form class="px-form" data-qform>' + fields.map((q, i) => {
        const label = q.x.getName();
        if (q.type === 'check') return '<label class="px-wide"><input type="checkbox" name="q' + i + '"' + (q.x.isChecked() ? ' checked' : '') + '> <span dir="auto">' + esc(label) + '</span></label>';
        if (q.type === 'choice') { const now = [].concat(q.x.getSelected() || [])[0] || ''; return f(label, sel('q' + i, [['', '']].concat(q.x.getOptions().map(o => [o, o])), now), 'px-wide'); }
        return f(label, q.x.isMultiline() ? area('q' + i, q.x.getText(), 3) : inp('q' + i, q.x.getText(), 'type="text"' + (q.x.getMaxLength() ? ' maxlength="' + q.x.getMaxLength() + '"' : '')), 'px-wide');
      }).join('') + acts('<button type="submit" class="p-btn">Download the filled PDF</button>') + '</form>');
    });
    body.addEventListener('submit', async ev => {
      ev.preventDefault(); if (!doc) return;
      const form = ev.target;
      try {
        fields.forEach((q, i) => {
          const e = form.elements['q' + i];
          if (q.type === 'check') { if (e.checked) q.x.check(); else q.x.uncheck(); }
          else if (q.type === 'choice') { if (e.value) q.x.select(e.value); }
          else q.x.setText(e.value);
        });
        download(name.replace(/\.pdf$/i, '') + '-filled.pdf', new Blob([await doc.save()], { type:'application/pdf' }));
        say('Downloaded');
      } catch (_) { say('This could not be written. Arabic letters are not supported in PDF fields here.'); }
    });
  }};
})();
