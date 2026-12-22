// Deal room (title company) and seller survey. /room/#t=TOKEN&k=KEY. Everything is decrypted here, in the browser.
(function(){
  'use strict';
  const $ = id => document.getElementById(id);
  const AR = {
    'Private page':'صفحة خاصة', 'Loading…':'جارٍ التحميل…', 'This page is no longer available':'هذه الصفحة لم تعد متاحة',
    'The link was turned off or has expired. Ask the person who sent it for a new one.':'أُوقف الرابط أو انتهت صلاحيته. اطلب رابطًا جديدًا ممن أرسله.',
    'Documents for closing':'مستندات الإغلاق', 'Note':'ملاحظة', 'Files':'الملفات', 'Download':'تنزيل', 'Downloading…':'جارٍ التنزيل…',
    'Files are unlocked on your device. Keep this link private.':'تُفتح الملفات على جهازك. احتفظ بهذا الرابط لنفسك.',
    'Couldn’t open that file. It may have been removed. Ask for a new link.':'تعذّر فتح الملف. ربما أُزيل. اطلب رابطًا جديدًا.',
    'Closing':'الإغلاق', 'Sent by':'أرسلها', 'This link works until':'يعمل هذا الرابط حتى',
    'Two minute survey':'استبيان في دقيقتين', 'How did we do?':'كيف كان أداؤنا؟', 'How was it working with us?':'كيف كان التعامل معنا؟',
    '1 is poor, 5 is great.':'1 يعني ضعيف و5 يعني ممتاز.', 'What went well?':'ما الذي سار جيدًا؟', 'What could we do better?':'ما الذي يمكننا تحسينه؟',
    'You may share my words with my first name.':'يمكنكم نشر كلامي مع اسمي الأول.', 'Send':'إرسال', 'Thank you!':'شكرًا لك!', 'Your answers were sent.':'تم إرسال إجاباتك.',
    'Pick a number from 1 to 5.':'اختر رقمًا من 1 إلى 5.', 'That didn’t send. Try again.':'لم يُرسل. حاول مرة أخرى.', 'About the property at':'عن العقار في'
  };
  let lang = /^ar/i.test(navigator.language || '') ? 'ar' : 'en';
  const t = s => lang === 'ar' ? AR[s] || s : s;
  const cfg = window.TRACKER_CONFIG || {};
  const db = window.supabase && cfg.supabaseUrl ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, { auth:{ persistSession:false } }) : null;
  const q = new URLSearchParams(location.hash.slice(1));
  const token = (q.get('t') || '').replace(/[^A-Za-z0-9_-]/g, ''), key = (q.get('k') || '').replace(/[^A-Za-z0-9_-]/g, '');
  const unb64 = s => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const b64 = u => { let s = ''; const a = new Uint8Array(u); for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode.apply(null, a.subarray(i, i + 32768)); return btoa(s); };
  const day = s => { try { return new Date(String(s).length === 10 ? s + 'T12:00' : s).toLocaleDateString(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US', { month:'long', day:'numeric', year:'numeric' }); } catch (e) { return ''; } };
  const kb = b => b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
  let data = null, ck = null, expires = '';
  const started = new Date().toISOString();

  function paint(){
    document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    $('rLang').textContent = lang === 'ar' ? 'English' : 'العربية';
    document.querySelectorAll('[data-t]').forEach(e => { e.textContent = t(e.dataset.t); });
    $('rHead').textContent = t('Private page'); document.title = t('Private page');
    if (!data) return;
    if (data.kind === 'room') {
      $('rTitle').textContent = data.title || t('Documents for closing'); $('rPlace').textContent = data.place || '';
      $('rFacts').textContent = [data.closing ? t('Closing') + ': ' + day(data.closing) : '', data.from ? t('Sent by') + ': ' + data.from : ''].filter(Boolean).join(' · ');
      $('rNote').textContent = data.note || ''; $('rNoteC').hidden = !data.note;
      $('rUntil').textContent = t('This link works until') + ' ' + day(expires) + '.';
      const ul = $('rFiles'); ul.textContent = '';
      (data.files || []).forEach(f => {
        const li = document.createElement('li'), box = document.createElement('div'), n = document.createElement('b'), s = document.createElement('small'), btn = document.createElement('button');
        n.textContent = f.name; n.dir = 'auto'; s.textContent = kb(+f.size || 0); box.append(n, s);
        btn.type = 'button'; btn.className = 'btn'; btn.textContent = t('Download'); btn.onclick = () => get(f, btn);
        li.append(box, btn); ul.append(li);
      });
    } else $('rSurveyP').textContent = [data.title ? t('About the property at') + ' ' + data.title : '', data.from ? t('Sent by') + ': ' + data.from : ''].filter(Boolean).join(' · ');
  }
  async function get(f, btn){
    btn.disabled = true; btn.textContent = t('Downloading…');
    try {
      const res = await fetch(f.url); if (!res.ok) throw new Error('gone');
      const fk = await crypto.subtle.importKey('raw', unb64(f.key), 'AES-GCM', false, ['decrypt']);
      const pt = await crypto.subtle.decrypt({ name:'AES-GCM', iv:unb64(f.fiv) }, fk, await res.arrayBuffer());
      // only kinds that can't run script keep their type; anything else downloads as a plain file
      const type = /^(application\/pdf|image\/(jpeg|png|webp|gif)|audio\/|video\/)/.test(f.type || '') ? f.type : 'application/octet-stream';
      const url = URL.createObjectURL(new Blob([pt], { type })), a = document.createElement('a');
      a.href = url; a.download = f.name || 'file'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) { alert(t('Couldn’t open that file. It may have been removed. Ask for a new link.')); }
    btn.disabled = false; btn.textContent = t('Download');
  }
  const gone = () => { $('rLoad').hidden = true; $('rGone').hidden = false; };
  $('rLang').onclick = () => { lang = lang === 'ar' ? 'en' : 'ar'; paint(); };
  $('rForm').addEventListener('submit', async e => {
    e.preventDefault();
    const err = m => { $('rErr').textContent = m; $('rErr').hidden = !m; };
    const s = document.querySelector('input[name=s]:checked'); if (!s) return err(t('Pick a number from 1 to 5.'));
    err(''); $('rSend').disabled = true;
    try {
      const body = { score:+s.value, good:$('rGood').value.trim(), better:$('rBetter').value.trim(), share:$('rShare').checked };
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const ct = await crypto.subtle.encrypt({ name:'AES-GCM', iv }, ck, new TextEncoder().encode(JSON.stringify(body)));
      const r = await db.rpc('deal_link_note_add', { p_token:token, p_enc:{ iv:b64(iv), ct:b64(ct) }, p_website:$('rWebsite').value, p_started_at:started });
      if (r.error) throw r.error;
      $('rForm').hidden = true; $('rThanks').hidden = false;
    } catch (x) { err(t('That didn’t send. Try again.')); $('rSend').disabled = false; }
  });
  async function start(){
    paint();
    if (!db || token.length < 16 || key.length < 40) return gone();
    try {
      const r = await db.rpc('deal_room_get', { p_token:token });
      if (r.error || !r.data || !r.data.ok) return gone();
      ck = await crypto.subtle.importKey('raw', unb64(key), 'AES-GCM', false, ['encrypt', 'decrypt']);
      const p = r.data.payload || {};
      data = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name:'AES-GCM', iv:unb64(p.iv) }, ck, unb64(p.ct))));
      data.kind = r.data.kind; expires = r.data.expires;
      $('rLoad').hidden = true;
      if (data.kind === 'room') $('rRoom').hidden = false;
      else { $('rSurvey').hidden = false; if (r.data.answered) { $('rForm').hidden = true; $('rThanks').hidden = false; } }
      paint();
    } catch (e) { gone(); }
  }
  start();
  window.addEventListener('hashchange', () => location.reload());
})();
