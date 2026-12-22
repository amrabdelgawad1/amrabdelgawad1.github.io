// The page behind a file request link (app/l2b5-drop.html#t=<link>). It can only add files to that link's own folder in
// the private "file-requests" storage, while the link is open and has room. It can't list or read anything.
(function(){
  'use strict';
  const $ = id => document.getElementById(id);
  const cfg = window.TRACKER_CONFIG || {};
  const q = new URLSearchParams(location.hash.slice(1));
  const token = (q.get('t') || '').toLowerCase();
  const name = (q.get('n') || '').slice(0, 100);
  const db = window.supabase && cfg.supabaseUrl ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, { auth:{ persistSession:false } }) : null;
  const clean = n => (n || 'file').normalize('NFKD').replace(/[^A-Za-z0-9._ -]+/g, '').replace(/\s+/g, '-').slice(-100) || 'file';
  const line = (text) => { const li = document.createElement('li'); li.textContent = text; $('dList').appendChild(li); };
  if (name) $('dTitle').textContent = name;
  if (!/^[0-9a-f-]{36}$/.test(token) || !db) { $('dForm').hidden = true; $('dMsg').textContent = 'This link doesn’t work. Ask for a new one. / هذا الرابط لا يعمل. اطلب رابطًا جديدًا.'; return; }
  $('dGo').addEventListener('click', async () => {
    const files = [...$('dFiles').files];
    if (!files.length) { $('dMsg').textContent = 'Choose a file first. / اختر ملفًا أولًا.'; return; }
    $('dGo').disabled = true; $('dMsg').textContent = 'Sending… / جارٍ الإرسال…'; $('dList').textContent = '';
    let sent = 0;
    for (const file of files) {
      if (file.size > 10 * 1048576) { line(file.name + ': over 10 MB / أكبر من 10 ميغابايت'); continue; }
      const rand = Array.from(crypto.getRandomValues(new Uint8Array(5)), b => (b % 36).toString(36)).join('');
      const r = await db.storage.from('file-requests').upload(token + '/' + Date.now().toString(36).slice(-5) + rand + '-' + clean(file.name), file, { contentType:file.type || 'application/octet-stream', upsert:false });
      if (r.error) line(file.name + ': not sent (the link may be closed or full) / لم يُرسل، ربما أُغلق الرابط أو امتلأ'); else { sent++; line(file.name + ': sent / تم الإرسال'); }
    }
    $('dGo').disabled = false; $('dFiles').value = '';
    $('dMsg').textContent = sent ? 'Sent. Thank you! / تم الإرسال. شكرًا!' : 'Nothing was sent. / لم يُرسل شيء.';
  });
})();
