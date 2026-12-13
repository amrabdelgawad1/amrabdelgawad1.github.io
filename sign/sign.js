// Round ES1 (Dec 13 2026): the signing page. Reads the signer's token from #t=, shows the document (pdf.js), records the
// consent and the typed or drawn signature through the "esign" edge function, and offers the signed copy once everyone
// has signed. The document's SHA-256 is worked out here from the bytes shown and sent with the signature; the database
// refuses the signature if it doesn't match the document on file.
(function(){
  'use strict';
  const $ = id => document.getElementById(id);
  const cfg = window.TRACKER_CONFIG || {};
  const FN = (cfg.supabaseUrl || 'https://vepqjjophogryvbkfgcu.supabase.co') + '/functions/v1/esign';
  const token = (location.hash.match(/(?:^#|&)t=([0-9a-f]{48})/) || [])[1] || '';
  let info = null, docBytes = null, docSha = '', mode = 'type', drawn = false;

  async function call(op, extra, asBlob){
    const r = await fetch(FN, { method:'POST', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify(Object.assign({ op, t:token }, extra || {})) });
    if (asBlob && r.ok) return r.blob();
    let body = null; try { body = await r.json(); } catch (e) { /* not JSON */ }
    if (!r.ok) { const e = new Error((body && body.error) || 'Something went wrong. Please try again.'); e.state = body && body.state; throw e; }
    return body;
  }
  const fmt = iso => new Date(iso).toLocaleString('en-US', { month:'long', day:'numeric', year:'numeric', hour:'numeric', minute:'2-digit', hour12:true });
  const fmtDay = iso => new Date(iso).toLocaleDateString('en-US', { month:'long', day:'numeric', year:'numeric' });

  function note(h, p, act){
    $('gLoading').hidden = true; $('gOpen').hidden = true;
    $('gNoteH').textContent = h; $('gNoteP').textContent = p || '';
    const a = $('gNoteAct'); a.textContent = ''; if (act) a.append(act);
    $('gNote').hidden = false; $('gNote').focus();
  }
  function saveBlob(blob, name){
    const u = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = u; a.download = name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 30000);
  }
  const fileName = suffix => (info.title || 'contract').replace(/[^\w .-]+/g, '').trim().slice(0, 80) + suffix + '.pdf';

  function copyButton(){
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'btn'; b.textContent = 'Download the signed copy';
    b.addEventListener('click', async () => {
      b.disabled = true; b.textContent = 'Getting the signed copy…';
      try { saveBlob(await call('copy', null, true), fileName(' (signed)')); b.textContent = 'Download the signed copy'; }
      catch (e) { b.textContent = e.message; }
      b.disabled = false;
    });
    return b;
  }

  function showDone(){
    const v = info, contact = v.phone ? ' You can reach ' + v.from + ' at (' + v.phone.slice(0, 3) + ') ' + v.phone.slice(3, 6) + '-' + v.phone.slice(6) + '.' : '';
    if (v.state === 'completed' || v.has_copy) return note('Everyone has signed', '"' + v.title + '" was completed' + (v.completed_at ? ' on ' + fmtDay(v.completed_at) : '') + '. Keep the signed copy for your records.' + contact, v.has_copy ? copyButton() : null);
    note('Thank you, you signed', 'You signed "' + v.title + '"' + (v.me.signed_at ? ' on ' + fmt(v.me.signed_at) : '') + '. ' +
      (v.me.email ? 'We\'ll email you the signed copy when everyone has signed.' : 'Open this link again once everyone has signed to download the signed copy.') + contact);
  }

  async function start(){
    if (!token) return note('This link doesn\'t work', 'Please open the signing link exactly as it was sent to you.');
    try { info = await call('view'); }
    catch (e) { return note('This link doesn\'t work', e.state === 'missing' ? 'Please open the signing link exactly as it was sent to you.' : e.message); }
    $('gFrom').textContent = info.from || '';
    if (info.title) document.title = 'Review and sign · ' + info.title;
    const ask = ' Please contact ' + (info.from || 'the sender') + ' if you have questions.';
    switch (info.state) {
      case 'missing': return note('This link doesn\'t work', 'Please open the signing link exactly as it was sent to you.');
      case 'voided': return note('This document was cancelled', 'The sender cancelled "' + info.title + '", so it can no longer be signed.' + ask);
      case 'expired': return note('This link has expired', 'The time to sign "' + info.title + '" has passed. Ask the sender for a new link.');
      case 'declined': return note(info.me.status === 'declined' ? 'You declined to sign' : 'This document was declined', '"' + info.title + '" is no longer open for signing.' + ask);
      case 'signed': case 'completed': return showDone();
      case 'turn': {
        const before = (info.signers || []).filter(s => !s.done && !s.me).map(s => s.name).slice(0, 3);
        const mine = (info.signers || []).findIndex(s => s.me);
        const wait = (info.signers || []).slice(0, mine).filter(s => !s.done).map(s => s.name);
        return note('It isn\'t your turn to sign yet', '"' + info.title + '" is signed in order. ' + (wait.length ? wait.join(' and ') : before.join(' and ')) + ' signs first. You\'ll get an email when it\'s your turn.' + ask);
      }
    }
    await showOpen();
  }

  async function showOpen(){
    $('gTitle').textContent = info.title;
    $('gLede').textContent = info.from + ' sent you this document to sign. Read every page below, then sign at the bottom.' +
      (info.expires_at ? ' The link works until ' + fmtDay(info.expires_at) + '.' : '');
    if (info.message) { $('gMsg').textContent = info.message; $('gMsg').hidden = false; }
    $('gWho').textContent = '';
    (info.signers || []).forEach(s => { const li = document.createElement('li'); li.textContent = s.name + ' (' + s.role + ')' + (s.me ? ', you' : ''); if (s.done) li.className = 'done'; if (s.me) li.classList.add('me'); $('gWho').append(li); });
    $('gName').value = info.me.name || '';
    const fill = (info.fields || []).filter(f => f.mine && (f.kind === 'text' || f.kind === 'checkbox'));
    $('gFillList').textContent = '';
    fill.forEach((f, i) => {
      const lab = document.createElement('label'), inp = document.createElement('input');
      inp.dataset.fid = f.id;
      const words = f.label || (f.kind === 'checkbox' ? 'Tick this box' : 'Box ' + (i + 1));
      if (f.kind === 'checkbox') {
        lab.className = 'check'; inp.type = 'checkbox';
        const sp = document.createElement('span'); sp.textContent = words + (f.required ? '' : ' (optional)') + ' · page ' + f.page;
        lab.append(inp, sp);
      } else {
        inp.type = 'text'; inp.maxLength = 500;
        lab.append(document.createTextNode(words + ' · page ' + f.page));
        if (!f.required) { const sm = document.createElement('small'); sm.textContent = ' (optional)'; lab.append(sm); }
        lab.append(inp);
      }
      inp.addEventListener('input', () => showVal(f));
      inp.addEventListener('change', () => showVal(f));
      $('gFillList').append(lab);
    });
    $('gFill').hidden = !fill.length;
    $('gLoading').hidden = true; $('gOpen').hidden = false;
    drawTyped();
    try {
      const blob = await call('doc', null, true);
      docBytes = new Uint8Array(await blob.arrayBuffer());
      docSha = [...new Uint8Array(await crypto.subtle.digest('SHA-256', docBytes))].map(b => b.toString(16).padStart(2, '0')).join('');
      if (docSha !== info.doc_sha256) throw new Error('The document didn\'t load correctly. Reload the page.');
      await render();
    } catch (e) { $('gDoc').textContent = e.message || 'The document couldn\'t be shown. Use "Save a copy" to read it.'; }
  }

  async function render(){
    const lib = window.pdfjsLib;
    if (!lib) throw new Error('The document viewer didn\'t load. Use "Save a copy" to read it.');
    lib.GlobalWorkerOptions.workerSrc = '/app/vendor/pdfjs/pdf.worker.min.js?v=1';
    const pdf = await lib.getDocument({ data:docBytes.slice(), isEvalSupported:false }).promise;
    $('gPages').textContent = pdf.numPages + (pdf.numPages === 1 ? ' page' : ' pages');
    const holder = $('gDoc'); holder.textContent = '';
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n), vp = page.getViewport({ scale:2 });
      const box = document.createElement('div'); box.className = 'pg'; box.setAttribute('aria-label', 'Page ' + n);
      const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
      box.append(c); holder.append(box);
      await page.render({ canvasContext:c.getContext('2d'), viewport:vp }).promise;
      (info.fields || []).filter(f => f.page === n).forEach(f => {
        const d = document.createElement('div');
        d.className = 'box' + (f.mine ? '' : ' other');
        Object.assign(d.style, { left:f.x * 100 + '%', top:f.y * 100 + '%', width:f.w * 100 + '%', height:f.h * 100 + '%' });
        const who = (info.signers || []).find(s => s.id === f.signer);
        d.textContent = f.mine ? (f.kind === 'text' || f.kind === 'checkbox' ? (f.label || 'Fill in below') : ({ signature:'You sign here', initials:'Your initials', date:'Date', name:'Your name' })[f.kind]) : (who ? who.name + (f.kind === 'text' || f.kind === 'checkbox' ? ' fills this in' : ' signs here') : '');
        if (f.mine && (f.kind === 'text' || f.kind === 'checkbox')) { d.dataset.fid = f.id; d.classList.add('fill'); d.title = f.label || ''; }
        box.append(d);
      });
    }
  }

  function showVal(f){
    const inp = document.querySelector('#gFillList input[data-fid="' + f.id + '"]');
    document.querySelectorAll('.box[data-fid="' + f.id + '"]').forEach(d => {
      const v = !inp ? '' : f.kind === 'checkbox' ? (inp.checked ? '✓' : '') : inp.value.trim();
      d.textContent = v || f.label || 'Fill in below'; d.classList.toggle('set', !!v);
    });
  }
  function values(){
    const out = {}; let miss = null;
    (info.fields || []).filter(f => f.mine && (f.kind === 'text' || f.kind === 'checkbox')).forEach(f => {
      const inp = document.querySelector('#gFillList input[data-fid="' + f.id + '"]');
      const v = !inp ? '' : f.kind === 'checkbox' ? (inp.checked ? 'true' : '') : inp.value.trim();
      if (v) out[f.id] = v; else if (f.required && !miss) miss = inp;
    });
    return { out, miss };
  }

  // ---- signature pads ----
  function drawTyped(){
    const c = $('cType'), x = c.getContext('2d'), name = $('gName').value.trim();
    x.clearRect(0, 0, c.width, c.height); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = '#14213D'; x.textBaseline = 'middle';
    let size = 96; x.font = '600 ' + size + 'px "Dancing Script", cursive';
    while (size > 30 && x.measureText(name).width > c.width - 60) { size -= 4; x.font = '600 ' + size + 'px "Dancing Script", cursive'; }
    x.fillText(name || ' ', 30, c.height / 2);
  }
  if (document.fonts && document.fonts.load) document.fonts.load('600 64px "Dancing Script"').then(drawTyped).catch(() => {});
  $('gName').addEventListener('input', drawTyped);

  (function pad(){
    const c = $('cDraw'), x = c.getContext('2d'); let down = false, last = null;
    const clear = () => { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); drawn = false; };
    clear();
    const pt = e => { const r = c.getBoundingClientRect(); return { x:(e.clientX - r.left) * c.width / r.width, y:(e.clientY - r.top) * c.height / r.height }; };
    c.addEventListener('pointerdown', e => { down = true; last = pt(e); c.setPointerCapture(e.pointerId); e.preventDefault(); });
    c.addEventListener('pointermove', e => {
      if (!down) return; const p = pt(e);
      x.strokeStyle = '#14213D'; x.lineWidth = 5; x.lineCap = 'round'; x.lineJoin = 'round';
      x.beginPath(); x.moveTo(last.x, last.y); x.lineTo(p.x, p.y); x.stroke(); last = p; drawn = true;
    });
    const up = () => { down = false; };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    $('gClear').addEventListener('click', clear);
  })();

  function tab(m){
    mode = m;
    $('tType').setAttribute('aria-selected', m === 'type'); $('tDraw').setAttribute('aria-selected', m === 'draw');
    $('pType').hidden = m !== 'type'; $('pDraw').hidden = m !== 'draw';
  }
  $('tType').addEventListener('click', () => tab('type'));
  $('tDraw').addEventListener('click', () => tab('draw'));

  // Crop the white space around the signature so it sits well in the box
  function cropped(c){
    const x = c.getContext('2d'), d = x.getImageData(0, 0, c.width, c.height).data;
    let t = c.height, l = c.width, b = 0, r = 0;
    for (let y = 0; y < c.height; y++) for (let i = 0; i < c.width; i++) {
      const k = (y * c.width + i) * 4;
      if (d[k] < 200 || d[k + 1] < 200 || d[k + 2] < 200) { if (y < t) t = y; if (y > b) b = y; if (i < l) l = i; if (i > r) r = i; }
    }
    if (r <= l || b <= t) return null;
    const pad = 8, w = Math.min(c.width, r - l + pad * 2), h = Math.min(c.height, b - t + pad * 2);
    const o = document.createElement('canvas'); o.width = w; o.height = h;
    const ox = o.getContext('2d');
    ox.drawImage(c, Math.max(0, l - pad), Math.max(0, t - pad), w, h, 0, 0, w, h);
    // make the white transparent so the signature sits on the page's own lines
    const img = ox.getImageData(0, 0, w, h), p = img.data;
    for (let k = 0; k < p.length; k += 4) { const v = Math.min(p[k], p[k + 1], p[k + 2]); p[k + 3] = v > 235 ? 0 : 255 - v * 0.6; }
    ox.putImageData(img, 0, 0);
    return o.toDataURL('image/png');
  }

  const err = t => { $('gErr').textContent = t; $('gErr').hidden = !t; };
  $('gForm').addEventListener('submit', async e => {
    e.preventDefault(); err('');
    const typed = $('gName').value.trim();
    const vals = values();
    if (vals.miss) { err('Fill in every box marked for you first.'); return vals.miss.focus(); }
    if (typed.length < 2) { err('Type your full name.'); return $('gName').focus(); }
    if (!docSha) { err('The document hasn\'t loaded yet. Wait for it, or reload the page.'); return; }
    if (mode === 'draw' && !drawn) { err('Draw your signature in the box, or choose "Type it".'); return; }
    const png = cropped(mode === 'draw' ? $('cDraw') : $('cType'));
    if (!png) { err('Add your signature first.'); return; }
    if (!$('gAgree').checked) { err('Tick the box to agree to sign electronically.'); return $('gAgree').focus(); }
    const go = $('gGo'); go.disabled = true; go.textContent = 'Signing…';
    try {
      const r = await call('sign', { kind:mode === 'draw' ? 'drawn' : 'typed', png, typed, sha:docSha, consent:true, values:vals.out });
      info.me.signed_at = new Date().toISOString();
      info.state = r.all_signed ? 'completed' : 'signed'; info.has_copy = !!r.has_copy;
      if (r.all_signed && !r.has_copy) return note('Thank you, everyone has signed', 'The signed copy is still being made. Open this link again in a few minutes to download it.');
      showDone();
    } catch (x) { err(x.message); go.disabled = false; go.textContent = 'Sign the document'; }
  });

  $('gSave').addEventListener('click', () => { if (docBytes) saveBlob(new Blob([docBytes], { type:'application/pdf' }), fileName('')); });
  $('gNo').addEventListener('click', () => { $('gDecline').hidden = false; $('gNo').hidden = true; $('gWhy').focus(); });
  $('gNoBack').addEventListener('click', () => { $('gDecline').hidden = true; $('gNo').hidden = false; });
  $('gNoGo').addEventListener('click', async () => {
    const b = $('gNoGo'); b.disabled = true;
    try { await call('decline', { reason:$('gWhy').value.trim() }); note('You declined to sign', 'We let ' + (info.from || 'the sender') + ' know. Nothing was signed.'); }
    catch (x) { err(x.message); b.disabled = false; }
  });

  start();
})();
