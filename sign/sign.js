// Round ES1 (Dec 13 2026): the signing page. Reads the signer's token from #t=, shows the document (pdf.js), records the
// consent and the typed or drawn signature through the "esign" edge function, and offers the signed copy once everyone
// has signed. The document's SHA-256 is worked out here from the bytes shown and sent with the signature; the database
// refuses the signature if it doesn't match the document on file.
// Arabic (Dec 25 2026): when the sender picked Arabic for the contract (info.lang === 'ar') the whole page turns right to
// left and reads in Arabic, with a plain note that no Egyptian attorney has reviewed the legal effect.
(function(){
  'use strict';
  const $ = id => document.getElementById(id);
  const cfg = window.TRACKER_CONFIG || {};
  const FN = (cfg.supabaseUrl || 'https://vepqjjophogryvbkfgcu.supabase.co') + '/functions/v1/esign';
  const token = (location.hash.match(/(?:^#|&)t=([0-9a-f]{48})/) || [])[1] || '';
  let info = null, docBytes = null, docSha = '', mode = 'type', drawn = false, isAr = false;
  const tr = (en, ar) => isAr ? ar : en;
  const iso = v => '\u2068' + v + '\u2069';   // keeps a name or title in its own direction inside a sentence
  const locale = () => isAr ? 'ar-EG' : 'en-US';

  // CONSENT WORDING (Arabic): version es1-ar-2026-12-25. Not reviewed by any attorney, Egyptian or other.
  const AR_NOTE = 'تنبيه: لم يراجع أي محامٍ مصري الأثر القانوني لهذا التوقيع الإلكتروني. إذا كنت تحتاج إلى أن يكون العقد ملزمًا قانونًا في مصر، فاستشر محاميًا قبل التوقيع أو وقّع على الورق.';
  const AR_CONSENT = [
    'توافق على استلام هذا المستند وتوقيعه إلكترونيًا، وأنك تقصد أن يكون توقيعك الإلكتروني هو توقيعك على هذا المستند.',
    'يمكنك طلب نسخة ورقية أو اختيار التوقيع على الورق بدلًا من ذلك، بالتواصل مع المرسل قبل التوقيع، دون أي رسوم.',
    'موافقتك تخص هذا المستند فقط، ولا تشمل أي مستند آخر إلا إذا وافقت عليه من جديد.',
    'يمكنك سحب موافقتك على التوقيع الإلكتروني في أي وقت قبل التوقيع، باختيار "لا أريد التوقيع" أدناه أو بإبلاغ المرسل. السحب بلا رسوم ولا يغيّر أي شيء وقّعته من قبل أو أي سجل تم بالفعل.',
    'إذا تغيّر بريدك الإلكتروني أو بيانات الاتصال بك، فأبلغ المرسل حتى يتمكن من التواصل معك بشأن هذا المستند.',
    'لقراءة هذا المستند والاحتفاظ به تحتاج إلى جهاز يفتح ملفات PDF. يمكنك حفظ نسخة في أي وقت من الرابط أعلاه.',
    'عند التوقيع يُسجَّل التاريخ والوقت وعنوان IP ونوع المتصفح مع توقيعك.'
  ];
  const AR_TEXT = {
    'Please review and sign':'برجاء المراجعة والتوقيع', 'Save a copy of this document':'احفظ نسخة من هذا المستند', 'Fill in':'املأ البيانات',
    'Your signature':'توقيعك', 'Your full name':'الاسم بالكامل', 'Type it':'اكتبه', 'Draw it':'ارسمه', 'Sign with your finger or mouse.':'وقّع بإصبعك أو بالماوس.', 'Clear':'مسح',
    'Signing electronically':'التوقيع الإلكتروني', 'I have read the document and I agree to sign it electronically.':'قرأت المستند وأوافق على توقيعه إلكترونيًا.',
    'Sign the document':'وقّع المستند', "I don't want to sign this":'لا أريد التوقيع', 'Tell the sender why':'أخبر المرسل بالسبب', '(optional)':'(اختياري)',
    'Decline to sign':'رفض التوقيع', 'Go back':'رجوع', "This page is private to you. Please don't forward the link.":'هذه الصفحة خاصة بك. برجاء عدم إرسال الرابط لأحد.'
  };
  const AR_LABELS = [['.doc', 'المستند'], ['#gWho', 'من يوقّع'], ['#cType', 'توقيعك المكتوب'], ['#cDraw', 'ارسم توقيعك هنا بإصبعك أو بالماوس'], ['.tabs', 'طريقة التوقيع']];
  const AR_ROLE = { Seller:'البائع', Buyer:'المشتري', Assignor:'المتنازل', Assignee:'المتنازل إليه', Owner:'المالك', Company:'الشركة', Borrower:'المقترض', Lender:'المُقرض', Witness:'شاهد', Signer:'موقّع' };
  const role = r => isAr ? (AR_ROLE[r] || r) : r;
  const AR_ERR = [
    [/^Fill in every box marked for you first(: (.*))?$/, m => 'املأ أولًا كل الخانات المطلوبة منك' + (m[2] ? ': ' + iso(m[2]) : '') + '.'],
    [/no longer open/, 'هذا العقد لم يعد مفتوحًا للتوقيع.'], [/expired/, 'انتهت صلاحية رابط التوقيع. اطلب رابطًا جديدًا.'],
    [/already answered/, 'لقد سبق أن أجبت على هذا المستند.'], [/your turn/, 'لم يحن دورك في التوقيع بعد.'],
    [/doesn't match/, 'المستند الذي رأيته لا يطابق المحفوظ لدينا. أعد تحميل الصفحة واقرأه مرة أخرى.'],
    [/Add your signature/, 'أضف توقيعك أولًا.'], [/Type your full name/, 'اكتب اسمك بالكامل.'], [/agree to sign electronically/, 'ضع علامة الموافقة على التوقيع الإلكتروني أولًا.'],
    [/no longer available|signed copy/i, 'هذا الملف غير متاح الآن. حاول مرة أخرى بعد قليل.'], [/link doesn't work/, 'هذا الرابط لا يعمل.']
  ];
  function say(msg){
    if (!isAr) return msg;
    if (/[\u0600-\u06FF]/.test(msg)) return msg;
    for (const [re, ar] of AR_ERR) { const m = String(msg).match(re); if (m) return typeof ar === 'function' ? ar(m) : ar; }
    return 'حدث خطأ. حاول مرة أخرى.';
  }

  function arabic(){
    if (isAr) return;
    isAr = true;
    document.documentElement.lang = 'ar'; document.documentElement.dir = 'rtl';
    const walk = document.createTreeWalker(document.querySelector('.wrap'), NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walk.nextNode())) { const k = n.nodeValue.trim(); if (AR_TEXT[k]) n.nodeValue = n.nodeValue.replace(k, AR_TEXT[k]); }
    AR_LABELS.forEach(([sel, label]) => { const el = document.querySelector(sel); if (el) el.setAttribute('aria-label', label); });
    document.querySelectorAll('.consent li').forEach((li, i) => { if (AR_CONSENT[i]) li.textContent = AR_CONSENT[i]; });
    const legal = document.createElement('p'); legal.className = 'legal'; legal.id = 'gLegal'; legal.textContent = AR_NOTE;
    document.querySelector('.wrap').insertBefore(legal, document.querySelector('.foot'));
    const near = document.createElement('p'); near.className = 'legal'; near.textContent = AR_NOTE;
    document.querySelector('.consent').insertBefore(near, document.querySelector('.consent .check'));
  }

  async function call(op, extra, asBlob){
    const r = await fetch(FN, { method:'POST', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify(Object.assign({ op, t:token }, extra || {})) });
    if (asBlob && r.ok) return r.blob();
    let body = null; try { body = await r.json(); } catch (e) { /* not JSON */ }
    if (!r.ok) { const e = new Error(say((body && body.error) || 'Something went wrong. Please try again.')); e.state = body && body.state; throw e; }
    return body;
  }
  const fmt = at => new Date(at).toLocaleString(locale(), { month:'long', day:'numeric', year:'numeric', hour:'numeric', minute:'2-digit', hour12:true });
  const fmtDay = at => new Date(at).toLocaleDateString(locale(), { month:'long', day:'numeric', year:'numeric' });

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
  const fileName = suffix => (info.title || 'contract').replace(/[^\w\u0600-\u06FF .-]+/g, '').trim().slice(0, 80) + suffix + '.pdf';

  function copyButton(){
    const b = document.createElement('button');
    const label = tr('Download the signed copy', 'تنزيل النسخة الموقّعة');
    b.type = 'button'; b.className = 'btn'; b.textContent = label;
    b.addEventListener('click', async () => {
      b.disabled = true; b.textContent = tr('Getting the signed copy…', 'جارٍ إحضار النسخة الموقّعة…');
      try { saveBlob(await call('copy', null, true), fileName(tr(' (signed)', ' (موقّع)'))); b.textContent = label; }
      catch (e) { b.textContent = e.message; }
      b.disabled = false;
    });
    return b;
  }

  function showDone(){
    const v = info, tel = v.phone ? '(' + v.phone.slice(0, 3) + ') ' + v.phone.slice(3, 6) + '-' + v.phone.slice(6) : '';
    const contact = !tel ? '' : tr(' You can reach ' + v.from + ' at ' + tel + '.', ' يمكنك التواصل مع ' + iso(v.from) + ' على ' + iso(tel) + '.');
    if (v.state === 'completed' || v.has_copy) return note(tr('Everyone has signed', 'وقّع الجميع'),
      tr('"' + v.title + '" was completed' + (v.completed_at ? ' on ' + fmtDay(v.completed_at) : '') + '. Keep the signed copy for your records.',
        'اكتمل توقيع "' + iso(v.title) + '"' + (v.completed_at ? ' في ' + fmtDay(v.completed_at) : '') + '. احتفظ بالنسخة الموقّعة لديك.') + contact, v.has_copy ? copyButton() : null);
    note(tr('Thank you, you signed', 'شكرًا، تم توقيعك'),
      tr('You signed "' + v.title + '"' + (v.me.signed_at ? ' on ' + fmt(v.me.signed_at) : '') + '. ' + (v.me.email ? 'We\'ll email you the signed copy when everyone has signed.' : 'Open this link again once everyone has signed to download the signed copy.'),
        'وقّعت على "' + iso(v.title) + '"' + (v.me.signed_at ? ' في ' + fmt(v.me.signed_at) : '') + '. ' + (v.me.email ? 'سنرسل إليك النسخة الموقّعة بالبريد الإلكتروني بعد أن يوقّع الجميع.' : 'افتح هذا الرابط مرة أخرى بعد أن يوقّع الجميع لتنزيل النسخة الموقّعة.')) + contact);
  }

  async function start(){
    if (!token) return note('This link doesn\'t work', 'Please open the signing link exactly as it was sent to you.');
    try { info = await call('view'); }
    catch (e) { return note('This link doesn\'t work', e.state === 'missing' ? 'Please open the signing link exactly as it was sent to you.' : e.message); }
    if (info.lang === 'ar') { arabic(); arabicFont(); }
    $('gFrom').textContent = info.from || '';
    if (info.title) document.title = tr('Review and sign', 'المراجعة والتوقيع') + ' · ' + info.title;
    const ask = tr(' Please contact ' + (info.from || 'the sender') + ' if you have questions.', ' تواصل مع ' + iso(info.from || 'المرسل') + ' إذا كانت لديك أسئلة.');
    const title = iso(info.title);
    switch (info.state) {
      case 'missing': return note('This link doesn\'t work', 'Please open the signing link exactly as it was sent to you.');
      case 'voided': return note(tr('This document was cancelled', 'تم إلغاء هذا المستند'), tr('The sender cancelled "' + info.title + '", so it can no longer be signed.', 'ألغى المرسل "' + title + '"، ولم يعد من الممكن توقيعه.') + ask);
      case 'expired': return note(tr('This link has expired', 'انتهت صلاحية هذا الرابط'), tr('The time to sign "' + info.title + '" has passed. Ask the sender for a new link.', 'انتهت مهلة توقيع "' + title + '". اطلب من المرسل رابطًا جديدًا.'));
      case 'declined': return note(info.me.status === 'declined' ? tr('You declined to sign', 'لقد رفضت التوقيع') : tr('This document was declined', 'تم رفض هذا المستند'), tr('"' + info.title + '" is no longer open for signing.', '"' + title + '" لم يعد مفتوحًا للتوقيع.') + ask);
      case 'signed': case 'completed': return showDone();
      case 'turn': {
        const before = (info.signers || []).filter(s => !s.done && !s.me).map(s => s.name).slice(0, 3);
        const mine = (info.signers || []).findIndex(s => s.me);
        const wait = (info.signers || []).slice(0, mine).filter(s => !s.done).map(s => s.name);
        const names = (wait.length ? wait : before);
        return note(tr('It isn\'t your turn to sign yet', 'لم يحن دورك في التوقيع بعد'), tr('"' + info.title + '" is signed in order. ' + names.join(' and ') + ' signs first. You\'ll get an email when it\'s your turn.',
          '"' + title + '" يُوقَّع بالترتيب. يوقّع أولًا: ' + names.map(iso).join(' و ') + '. ستصلك رسالة بالبريد الإلكتروني عندما يحين دورك.') + ask);
      }
    }
    await showOpen();
  }

  async function showOpen(){
    $('gTitle').textContent = info.title;
    $('gLede').textContent = tr(info.from + ' sent you this document to sign. Read every page below, then sign at the bottom.',
        'أرسل إليك ' + iso(info.from) + ' هذا المستند لتوقيعه. اقرأ كل الصفحات أدناه ثم وقّع في الأسفل.') +
      (info.expires_at ? tr(' The link works until ' + fmtDay(info.expires_at) + '.', ' الرابط صالح حتى ' + fmtDay(info.expires_at) + '.') : '');
    if (info.message) { $('gMsg').textContent = info.message; $('gMsg').hidden = false; }
    $('gWho').textContent = '';
    (info.signers || []).forEach(s => { const li = document.createElement('li'); li.textContent = iso(s.name) + ' (' + role(s.role) + ')' + (s.me ? tr(', you', '، أنت') : ''); if (s.done) li.className = 'done'; if (s.me) li.classList.add('me'); $('gWho').append(li); });
    $('gName').value = info.me.name || '';
    const fill = (info.fields || []).filter(f => f.mine && (f.kind === 'text' || f.kind === 'checkbox'));
    $('gFillList').textContent = '';
    fill.forEach((f, i) => {
      const lab = document.createElement('label'), inp = document.createElement('input');
      inp.dataset.fid = f.id;
      const words = f.label || (f.kind === 'checkbox' ? tr('Tick this box', 'ضع علامة هنا') : tr('Box ', 'خانة ') + (i + 1));
      if (f.kind === 'checkbox') {
        lab.className = 'check'; inp.type = 'checkbox';
        const sp = document.createElement('span'); sp.textContent = words + (f.required ? '' : tr(' (optional)', ' (اختياري)')) + tr(' · page ', ' · صفحة ') + f.page;
        lab.append(inp, sp);
      } else {
        inp.type = 'text'; inp.maxLength = 500; inp.dir = 'auto';
        lab.append(document.createTextNode(words + tr(' · page ', ' · صفحة ') + f.page));
        if (!f.required) { const sm = document.createElement('small'); sm.textContent = tr(' (optional)', ' (اختياري)'); lab.append(sm); }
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
    } catch (e) { $('gDoc').textContent = (!isAr && e.message) || tr('The document couldn\'t be shown. Use "Save a copy" to read it.', 'تعذر عرض المستند. استخدم "احفظ نسخة من هذا المستند" لقراءته.'); }
  }

  async function render(){
    const lib = window.pdfjsLib;
    if (!lib) throw new Error('The document viewer didn\'t load. Use "Save a copy" to read it.');
    lib.GlobalWorkerOptions.workerSrc = '/app/vendor/pdfjs/pdf.worker.min.js?v=1';
    const pdf = await lib.getDocument({ data:docBytes.slice(), isEvalSupported:false }).promise;
    $('gPages').textContent = tr(pdf.numPages + (pdf.numPages === 1 ? ' page' : ' pages'), 'عدد الصفحات: ' + pdf.numPages);
    const holder = $('gDoc'); holder.textContent = '';
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n), vp = page.getViewport({ scale:2 });
      const box = document.createElement('div'); box.className = 'pg'; box.setAttribute('aria-label', tr('Page ', 'صفحة ') + n);
      const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
      box.append(c); holder.append(box);
      await page.render({ canvasContext:c.getContext('2d'), viewport:vp }).promise;
      (info.fields || []).filter(f => f.page === n).forEach(f => {
        const d = document.createElement('div');
        d.className = 'box' + (f.mine ? '' : ' other');
        Object.assign(d.style, { left:f.x * 100 + '%', top:f.y * 100 + '%', width:f.w * 100 + '%', height:f.h * 100 + '%' });
        const who = (info.signers || []).find(s => s.id === f.signer);
        const fillWords = f.label || tr('Fill in below', 'املأ بالأسفل');
        const mineWords = { signature:tr('You sign here', 'وقّع هنا'), initials:tr('Your initials', 'الأحرف الأولى'), date:tr('Date', 'التاريخ'), name:tr('Your name', 'اسمك') };
        const isFill = f.kind === 'text' || f.kind === 'checkbox';
        d.dir = 'auto';
        d.textContent = f.mine ? (isFill ? fillWords : mineWords[f.kind]) : (who ? (isFill ? tr(who.name + ' fills this in', 'يملأها ' + iso(who.name)) : tr(who.name + ' signs here', 'يوقّع هنا ' + iso(who.name))) : '');
        if (f.mine && (f.kind === 'text' || f.kind === 'checkbox')) { d.dataset.fid = f.id; d.classList.add('fill'); d.title = f.label || ''; }
        box.append(d);
      });
    }
  }

  function showVal(f){
    const inp = document.querySelector('#gFillList input[data-fid="' + f.id + '"]');
    document.querySelectorAll('.box[data-fid="' + f.id + '"]').forEach(d => {
      const v = !inp ? '' : f.kind === 'checkbox' ? (inp.checked ? '✓' : '') : inp.value.trim();
      d.textContent = v || f.label || tr('Fill in below', 'املأ بالأسفل'); d.classList.toggle('set', !!v);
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
    let size = 96; x.font = '600 ' + size + 'px "Dancing Script", Cairo, cursive';
    while (size > 30 && x.measureText(name).width > c.width - 60) { size -= 4; x.font = '600 ' + size + 'px "Dancing Script", Cairo, cursive'; }
    const rtl = /[\u0600-\u06FF]/.test(name);
    x.direction = rtl ? 'rtl' : 'ltr'; x.textAlign = rtl ? 'right' : 'left';
    x.fillText(name || ' ', rtl ? c.width - 30 : 30, c.height / 2);
  }
  if (document.fonts && document.fonts.load) document.fonts.load('600 64px "Dancing Script"').then(drawTyped).catch(() => {});
  const arabicFont = () => { if (document.fonts && document.fonts.load) document.fonts.load('600 64px Cairo', 'أ').then(drawTyped).catch(() => {}); };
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
    if (vals.miss) { err(tr('Fill in every box marked for you first.', 'املأ أولًا كل الخانات المطلوبة منك.')); return vals.miss.focus(); }
    if (typed.length < 2) { err(tr('Type your full name.', 'اكتب اسمك بالكامل.')); return $('gName').focus(); }
    if (!docSha) { err(tr('The document hasn\'t loaded yet. Wait for it, or reload the page.', 'لم يتم تحميل المستند بعد. انتظر قليلًا أو أعد تحميل الصفحة.')); return; }
    if (mode === 'draw' && !drawn) { err(tr('Draw your signature in the box, or choose "Type it".', 'ارسم توقيعك داخل المربع، أو اختر "اكتبه".')); return; }
    const png = cropped(mode === 'draw' ? $('cDraw') : $('cType'));
    if (!png) { err(tr('Add your signature first.', 'أضف توقيعك أولًا.')); return; }
    if (!$('gAgree').checked) { err(tr('Tick the box to agree to sign electronically.', 'ضع علامة الموافقة على التوقيع الإلكتروني.')); return $('gAgree').focus(); }
    const go = $('gGo'); go.disabled = true; go.textContent = tr('Signing…', 'جارٍ التوقيع…');
    try {
      const r = await call('sign', { kind:mode === 'draw' ? 'drawn' : 'typed', png, typed, sha:docSha, consent:true, values:vals.out });
      info.me.signed_at = new Date().toISOString();
      info.state = r.all_signed ? 'completed' : 'signed'; info.has_copy = !!r.has_copy;
      if (r.all_signed && !r.has_copy) return note(tr('Thank you, everyone has signed', 'شكرًا، وقّع الجميع'), tr('The signed copy is still being made. Open this link again in a few minutes to download it.', 'يتم الآن إعداد النسخة الموقّعة. افتح هذا الرابط بعد دقائق لتنزيلها.'));
      showDone();
    } catch (x) { err(x.message); go.disabled = false; go.textContent = tr('Sign the document', 'وقّع المستند'); }
  });

  $('gSave').addEventListener('click', () => { if (docBytes) saveBlob(new Blob([docBytes], { type:'application/pdf' }), fileName('')); });
  $('gNo').addEventListener('click', () => { $('gDecline').hidden = false; $('gNo').hidden = true; $('gWhy').focus(); });
  $('gNoBack').addEventListener('click', () => { $('gDecline').hidden = true; $('gNo').hidden = false; });
  $('gNoGo').addEventListener('click', async () => {
    const b = $('gNoGo'); b.disabled = true;
    try { await call('decline', { reason:$('gWhy').value.trim() }); note(tr('You declined to sign', 'لقد رفضت التوقيع'), tr('We let ' + (info.from || 'the sender') + ' know. Nothing was signed.', 'أبلغنا ' + iso(info.from || 'المرسل') + '. لم يتم توقيع أي شيء.')); }
    catch (x) { err(x.message); b.disabled = false; }
  });

  start();
})();
