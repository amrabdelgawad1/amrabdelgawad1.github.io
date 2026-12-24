// The guest page: one page, opened by the secret token after #t= (never sent to a server log). Read through rest_guest_open().
(function(){
  'use strict';
  const $ = id => document.getElementById(id), cfg = window.TRACKER_CONFIG || {};
  const token = (location.hash.match(/(?:^#|&)t=([0-9a-f]{48})/) || [])[1];
  const gone = () => {
    $('gTitle').textContent = 'This link doesn\u2019t work';
    $('gBody').textContent = 'It may have ended or been switched off. Ask the person who sent it for a new one.\n\nهذا الرابط لا يعمل. اطلب رابطًا جديدًا ممن أرسله.';
  };
  async function open(){
    if (!token) return gone();
    let g = null;
    try {
      const r = await fetch(cfg.supabaseUrl + '/rest/v1/rpc/rest_guest_open', { method:'POST', headers:{ apikey:cfg.supabaseKey, 'Content-Type':'application/json' }, body:JSON.stringify({ p_token:token }) });
      if (r.ok) g = await r.json();
    } catch(e) {}
    if (!g) return gone();
    const isAr = g.lang === 'ar';
    document.documentElement.lang = isAr ? 'ar' : 'en'; document.documentElement.dir = isAr ? 'rtl' : 'ltr';
    document.title = g.title; $('gTitle').textContent = g.title;
    const box = $('gBody'); box.textContent = '';
    String(g.body || '').split(/(https?:\/\/[^\s<>"']+)/).forEach((part, i) => {
      if (i % 2) { const a = document.createElement('a'); a.href = part; a.textContent = part; a.rel = 'noopener noreferrer'; a.target = '_blank'; box.append(a); }
      else box.append(document.createTextNode(part));
    });
    const end = new Date(g.expires_at).toLocaleDateString(isAr ? 'ar-EG' : 'en-US', { month:'long', day:'numeric', year:'numeric' });
    $('gFoot').textContent = (isAr ? 'هذه الصفحة خاصة بك. يعمل الرابط حتى ' : 'This page is private to you. The link works until ') + end + '.';
  }
  open();
})();
