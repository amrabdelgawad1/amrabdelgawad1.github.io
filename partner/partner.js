// Round 44 (D22): the partner page. Reads only the plain copy the deal's owner shared (deal_partner_get).
// #t=TOKEN&k=KEY. Nothing here can change the deal. Comments are encrypted here with KEY (never sent to the server);
// links made without a key have no comments.
(function(){
  'use strict';
  const $ = id => document.getElementById(id);
  const cfg = window.TRACKER_CONFIG || {};
  const db = window.supabase && cfg.supabaseUrl ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, { auth:{ persistSession:false } }) : null;
  const token = (new URLSearchParams(location.hash.slice(1)).get('t') || '').replace(/[^A-Za-z0-9_-]/g, '');
  const comKey = (new URLSearchParams(location.hash.slice(1)).get('k') || '').replace(/[^A-Za-z0-9_-]/g, '');
  const AR = {
    'Deal update':'تحديث الصفقة', 'Loading…':'جارٍ التحميل…', 'This page is no longer available':'هذه الصفحة لم تعد متاحة',
    'The link was turned off or has expired. Ask the person who sent it for a new one.':'أُوقف الرابط أو انتهت صلاحيته. اطلب رابطًا جديدًا ممن أرسله.',
    'Numbers':'الأرقام', 'Dates':'التواريخ', 'Closing steps':'خطوات الإغلاق', 'Note':'ملاحظة', 'Land':'أرض', 'House':'منزل',
    'Contract price':'سعر العقد', 'Buyer’s price':'سعر المشتري', 'Assignment fee':'رسوم التنازل', 'Your split':'نسبتك', 'Your share':'نصيبك',
    'Contract signed':'توقيع العقد', 'Inspection ends':'انتهاء الفحص', 'Closing':'الإغلاق', 'done':'تم',
    'Title opened':'فُتح ملف الملكية', 'Earnest money sent':'أُرسل العربون', 'Inspection done':'تم الفحص', 'Buyer assigned':'تم تعيين المشتري', 'No buyer assigned yet':'لم يُعيّن مشترٍ بعد', 'Buyer deposit in':'وصل عربون المشتري', 'Clear to close':'جاهز للإغلاق', 'Closed and funded':'أُغلقت وتم التمويل',
    'New lead':'عميل جديد', 'Talking':'قيد المحادثة', 'Offer sent':'أُرسل العرض', 'Under contract':'تحت العقد', 'Closed':'مغلقة', 'Passed':'متروكة',
    'Title':'شركة الملكية', 'Last updated':'آخر تحديث', 'This page is read-only.':'هذه الصفحة للقراءة فقط.',
    'Comments':'التعليقات', 'Your name':'اسمك', 'Your comment':'تعليقك', 'Send comment':'أرسل التعليق', 'No comments yet.':'لا توجد تعليقات بعد.',
    'Partner':'الشريك', 'Deal owner':'صاحب الصفقة', 'Write a comment first.':'اكتب تعليقًا أولًا.', 'That didn’t send. Try again.':'لم يُرسل. حاول مرة أخرى.'
  };
  let lang = /^ar/i.test(navigator.language || '') ? 'ar' : 'en', last = null, notes = [], ck = null;
  const tr = x => lang === 'ar' ? AR[x] || x : x;
  const loc = () => lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US';
  const unb64 = x => Uint8Array.from(atob(String(x).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const b64 = u => { let o = ''; new Uint8Array(u).forEach(c => { o += String.fromCharCode(c); }); return btoa(o); };
  const started = new Date().toISOString();
  const money = n => n > 0 ? '$' + Math.round(n).toLocaleString('en-US') : '';
  const day = s => { try { return new Date(String(s).slice(0, 10) + 'T12:00').toLocaleDateString(loc(), { month:'long', day:'numeric', year:'numeric' }); } catch (e) { return ''; } };
  const when = s => { try { return new Date(s).toLocaleString(loc(), { month:'short', day:'numeric', year:'numeric', hour:'numeric', minute:'2-digit' }); } catch (e) { return ''; } };
  const gone = () => { $('pLoad').hidden = true; $('pGone').hidden = false; };
  const tile = (label, value) => { const d = document.createElement('div'); const s = document.createElement('span'); s.textContent = label; const b = document.createElement('b'); b.textContent = value; d.append(s, b); return d; };

  async function start(){
    paint();
    if (!db || token.length < 16) return gone();
    const r = await db.rpc('deal_partner_get', { p_token:token });
    if (r.error || !r.data || !r.data.ok || !r.data.snap) return gone();
    last = r.data; paint(); $('pLoad').hidden = true; $('pDeal').hidden = false;
    if (comKey.length >= 40) {
      try { ck = await crypto.subtle.importKey('raw', unb64(comKey), 'AES-GCM', false, ['encrypt', 'decrypt']); await loadNotes(); } catch (e) { ck = null; }
    }
  }
  function paint(){
    document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    $('pLang').textContent = lang === 'ar' ? 'English' : 'العربية';
    document.querySelectorAll('[data-t]').forEach(e => { e.textContent = tr(e.dataset.t); });
    paintNotes();
    if (!last) return;
    const s = last.snap;
    document.title = (s.name || tr('Deal update')) + ' · ' + tr('Deal update');
    $('pTitle').textContent = s.name || tr('Deal update'); $('pTitle').dir = 'auto';
    $('pPlace').textContent = [s.place, tr(s.kind === 'land' ? 'Land' : 'House')].filter(Boolean).join(' · ');
    $('pStage').textContent = tr(s.stage || '');
    ['pNumG', 'pDateG', 'pSteps'].forEach(id => { $(id).textContent = ''; });
    const nums = [['Contract price', money(s.contract)], ['Buyer’s price', money(s.buyerPrice)], ['Assignment fee', money(s.fee)], ['Your split', s.pct ? s.pct + '%' : ''], ['Your share', money(s.share)]].filter(x => x[1]);
    if (nums.length) nums.forEach(([l, v]) => $('pNumG').append(tile(tr(l), v))); else $('pNums').hidden = true;
    const dates = [['Contract signed', s.signed], ['Inspection ends', s.inspection], ['Closing', s.closing]].filter(x => x[1]);
    if (dates.length) dates.forEach(([l, v]) => $('pDateG').append(tile(tr(l), day(v)))); else $('pDates').hidden = true;
    (s.steps || []).forEach(st => { const li = document.createElement('li'); if (st.done) li.className = 'done'; const i = document.createElement('i'); const t = document.createElement('span'); t.textContent = tr(st.t) + (st.done ? ' (' + tr('done') + ')' : ''); li.append(i, t); $('pSteps').append(li); });
    $('pTitleCo').textContent = [s.title ? tr('Title') + ': ' + s.title : '', tr(s.buyerSet ? 'Buyer assigned' : 'No buyer assigned yet')].filter(Boolean).join(' · ');
    if (s.note) { $('pNote').textContent = s.note; $('pNote').dir = 'auto'; $('pNoteC').hidden = false; }
    $('pAt').textContent = tr('Last updated') + ' ' + when(s.at || last.updated) + '. ' + tr('This page is read-only.');
  }
  async function loadNotes(){
    const r = await db.rpc('deal_link_notes_get', { p_token:token });
    if (r.error || !r.data || !r.data.ok) return;   // not set up yet: no comment box
    const out = [];
    for (const n of r.data.notes || []) {
      try { const m = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name:'AES-GCM', iv:unb64(n.enc.iv) }, ck, unb64(n.enc.ct)))); out.push({ author:n.author, at:n.at, n:String(m.n || ''), t:String(m.t || '') }); } catch (e) {}
    }
    notes = out; $('pTalk').hidden = false; paintNotes();
  }
  function paintNotes(){
    const ul = $('pList'); ul.textContent = '';
    if (!notes.length) { const li = document.createElement('li'); li.className = 'muted'; li.textContent = tr('No comments yet.'); ul.append(li); return; }
    notes.forEach(n => { const li = document.createElement('li'), h = document.createElement('small'), p = document.createElement('span');
      h.textContent = (n.n || tr(n.author === 'owner' ? 'Deal owner' : 'Partner')) + ' · ' + when(n.at); p.textContent = n.t; p.dir = 'auto'; li.append(h, p); ul.append(li); });
  }
  $('pLang').onclick = () => { lang = lang === 'ar' ? 'en' : 'ar'; paint(); };
  $('pForm').addEventListener('submit', async e => {
    e.preventDefault();
    const err = m => { $('pErr').textContent = m; $('pErr').hidden = !m; };
    const text = $('pBody').value.trim(); if (!text) return err(tr('Write a comment first.'));
    err(''); $('pSend').disabled = true;
    try {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const ct = await crypto.subtle.encrypt({ name:'AES-GCM', iv }, ck, new TextEncoder().encode(JSON.stringify({ n:$('pName').value.trim(), t:text })));
      const r = await db.rpc('deal_link_note_add', { p_token:token, p_enc:{ iv:b64(iv), ct:b64(ct) }, p_website:$('pWebsite').value, p_started_at:started });
      if (r.error) throw r.error;
      $('pBody').value = ''; await loadNotes();
    } catch (x) { err(tr('That didn’t send. Try again.')); }
    $('pSend').disabled = false;
  });
  start();
  window.addEventListener('hashchange', () => location.reload());
})();
