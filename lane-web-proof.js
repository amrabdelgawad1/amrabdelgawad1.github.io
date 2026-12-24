// Lane web: blocks that show only what Amr has published from the portal (#publicsite). Nothing shows while there is nothing real.
//   <div data-lw="proof" data-kinds="client,seller" data-title="..." data-course="acq" data-rotate></div>
//   <div data-lw="totals"></div>
(function(){
  'use strict';
  const C = window.TRACKER_CONFIG || {};
  const boxes = [...document.querySelectorAll('[data-lw]')];
  if (!C.supabaseUrl || !boxes.length) return;
  const ar = document.documentElement.lang === 'ar' || new URLSearchParams(location.search).get('lang') === 'ar';
  const T = (en, a) => ar ? a : en;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const H = { apikey:C.supabaseKey, Authorization:'Bearer ' + C.supabaseKey, 'Content-Type':'application/json' };
  const post = async (path, body) => { const r = await fetch(C.supabaseUrl + path, { method:'POST', headers:H, body:JSON.stringify(body || {}) }); if (!r.ok) throw new Error('unavailable'); return r.json(); };
  const media = async p => { if (!p) return ''; try { const r = await post('/storage/v1/object/sign/proof-media/' + p.split('/').map(encodeURIComponent).join('/'), { expiresIn:3600 }); return C.supabaseUrl + '/storage/v1' + r.signedURL; } catch(e) { return ''; } };

  async function card(p){
    const photo = await media(p.photo), video = await media(p.video);
    const link = /^https:\/\//.test(p.link || '') ? '<p><a href="' + esc(p.link) + '" target="_blank" rel="noopener noreferrer">' + (p.kind === 'press' ? T('Read or listen', 'اقرأ أو استمع') : T('Check it', 'تحقق منه')) + '</a></p>' : '';
    if (p.kind === 'logo') return '<div class="lw-card">' + (photo ? '<img class="lw-logo" loading="lazy" src="' + esc(photo) + '" alt="' + esc(p.name) + '">' : '<p><b>' + esc(p.name) + '</b></p>') + '</div>';
    return '<div class="lw-card">' + (video ? '<video controls preload="metadata" src="' + esc(video) + '"></video>' : '') +
      (photo ? '<img class="lw-face" loading="lazy" src="' + esc(photo) + '" alt="' + esc(p.name) + '">' : '') +
      (p.quote ? '<p dir="auto">&ldquo;' + esc(p.quote) + '&rdquo;</p>' : '') +
      '<p dir="auto"><b>' + esc(p.name) + '</b>' + (p.company ? ', ' + esc(p.company) : '') + '</p>' + link + '</div>';
  }

  async function proof(list, box){
    const kinds = (box.dataset.kinds || 'client').split(',');
    let course = box.dataset.course || '';
    if (course === 'url') course = new URLSearchParams(location.search).get('id') || 'none';
    const rows = list.filter(p => kinds.includes(p.kind) && (!course || p.course === course)).slice(0, 24);
    if (!rows.length) return;
    const title = ar ? (box.dataset.titleAr || box.dataset.title) : box.dataset.title;
    const cards = await Promise.all(rows.map(card));
    const rotate = 'rotate' in box.dataset && cards.length > 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    box.classList.add('lw-proof');
    box.innerHTML = (title ? '<h2>' + esc(title) + '</h2>' : '') + '<div class="lw-grid">' + (rotate ? cards[0] : cards.join('')) + '</div>';
    if (!rotate) return;
    let i = 0; const grid = box.querySelector('.lw-grid');
    setInterval(() => { if (document.hidden || grid.matches(':hover, :focus-within')) return; i = (i + 1) % cards.length; grid.innerHTML = cards[i]; }, 7000);
  }

  async function totals(box){
    const t = await post('/rest/v1/rpc/public_totals');
    if (!t || !t.on) return;
    const items = [[t.calls, T('calls made', 'مكالمة')], [t.conversations, T('conversations', 'محادثة')], [t.appointments, T('appointments set', 'موعد تم تحديده')], [t.deals, T('deals closed', 'صفقة مغلقة')]].filter(x => +x[0] > 0);
    if (!items.length) return;
    box.classList.add('lw-proof');
    box.innerHTML = '<div class="lw-grid">' + items.map(x => '<div class="lw-card lw-nums"><b>' + Number(x[0]).toLocaleString('en-US') + '</b><span>' + x[1] + '</span></div>').join('') + '</div>';
  }

  const run = async () => {
    boxes.filter(b => b.dataset.lw === 'totals').forEach(b => totals(b).catch(() => {}));
    const pb = boxes.filter(b => b.dataset.lw === 'proof');
    if (!pb.length) return;
    try { const list = await post('/rest/v1/rpc/public_proof_list'); pb.forEach(b => proof(list || [], b)); } catch(e) {}
  };
  run();
})();
