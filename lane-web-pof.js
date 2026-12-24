// Lane web: proof of funds upload on the private buyer page. The private link is the permission; only Amr can read the files.
(function(){
  'use strict';
  const C = window.TRACKER_CONFIG || {};
  const m = location.hash.match(/[#&]t=([A-Za-z0-9_-]{16,64})/), main = document.getElementById('wpMain');
  if (!m || !main || !C.supabaseUrl) return;
  const card = document.createElement('form');
  card.className = 'wp-card wp-form';
  card.hidden = true;
  card.innerHTML = '<h2>Proof of funds</h2><p class="wp-hint">Optional. A bank or lender letter as a PDF or photo, up to 5 MB. Cover account numbers first. Only I can open it.</p>' +
    '<p><label>File<input type="file" name="file" accept="application/pdf,image/jpeg,image/png" required></label></p><p><button class="btn btn-primary" type="submit">Upload</button> <span role="status"></span></p>';
  main.after(card);
  // Show only after the page has confirmed the link works (the buy box appears)
  const seen = () => { if (document.getElementById('wpBox')) { card.hidden = false; return true; } return false; };
  if (!seen()) { const o = new MutationObserver(() => { if (seen()) o.disconnect(); }); o.observe(main, { childList:true, subtree:true }); }
  card.addEventListener('submit', async e => {
    e.preventDefault();
    const f = card.elements.file.files[0], say = t => { card.querySelector('[role=status]').textContent = t; }, b = card.querySelector('button');
    if (!f) return;
    const ext = { 'application/pdf':'pdf', 'image/jpeg':'jpg', 'image/png':'png' }[f.type];
    if (!ext || f.size > 5242880) return say('Please choose a PDF, JPG or PNG under 5 MB.');
    b.disabled = true; say('Uploading…');
    try {
      const r = await fetch(C.supabaseUrl + '/storage/v1/object/buyer-pof/' + m[1] + '/' + Date.now() + '.' + ext, { method:'POST', headers:{ apikey:C.supabaseKey, Authorization:'Bearer ' + C.supabaseKey, 'Content-Type':f.type }, body:f });
      say(r.ok ? 'Received. Thank you.' : 'It didn’t upload. You may already have 5 files here; reply to my last message instead.');
      if (r.ok) card.reset();
    } catch(x) { say('It didn’t upload. Please try again.'); }
    b.disabled = false;
  });
})();
