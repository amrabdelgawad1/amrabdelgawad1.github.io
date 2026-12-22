// Shared by the free tool pages: an optional email box after the first result, and download counts.
(function(){
  'use strict';
  const cfg = window.TRACKER_CONFIG || {};
  const started = new Date().toISOString();
  function rpc(name, args){
    return fetch(cfg.supabaseUrl + '/rest/v1/rpc/' + name, { method:'POST', headers:{ 'Content-Type':'application/json', apikey:cfg.supabaseKey, Authorization:'Bearer ' + cfg.supabaseKey }, body:JSON.stringify(args || {}) })
      .then(r => { if (!r.ok) throw new Error('failed'); return r.json(); });
  }
  let asked = false;
  window.toolResult = function(tool){
    if (asked) return; asked = true;
    try { if (localStorage.getItem('tl-mail') === '1') return; } catch (e) {}
    const at = document.querySelector('[data-mail-here]'); if (!at) return;
    at.innerHTML = '<article class="wp-card tl-mail"><h2>Want new tools by email?</h2><p>Optional. Your result stays on this page either way.</p>' +
      '<form><input type="email" required autocomplete="email" placeholder="Your email" aria-label="Your email"><input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">' +
      '<button class="btn btn-primary" type="submit">Keep me posted</button></form><p class="tl-count" role="status">Ask to be removed any time. See the <a href="/privacy/">privacy page</a>.</p></article>';
    const f = at.querySelector('form'), msg = at.querySelector('[role=status]');
    f.addEventListener('submit', e => {
      e.preventDefault();
      rpc('course_list_join', { p_kind:'newsletter', p_course:null, p_email:f.querySelector('[type=email]').value, p_name:null, p_lang:'en', p_note:null, p_source:tool, p_website:f.website.value, p_started_at:started })
        .then(() => { f.remove(); msg.textContent = 'You are on the list. Thank you.'; try { localStorage.setItem('tl-mail', '1'); } catch (er) {} })
        .catch(() => { msg.textContent = 'That did not go through. Please check the email and try again.'; });
    });
  };
  // download links carry data-count="dl-name"; stats.js records the click, this shows the real total
  const spots = document.querySelectorAll('[data-dl-count]');
  if (spots.length && cfg.supabaseUrl) rpc('download_counts').then(c => spots.forEach(s => {
    const n = c[s.getAttribute('data-dl-count')]; if (n > 0) s.textContent = 'Downloaded ' + n + (n === 1 ? ' time' : ' times');
  })).catch(() => {});
  window.csvDownload = function(name, rows){
    const csv = rows.map(r => r.map(v => { v = String(v == null ? '' : v); if (/^[=+\-@]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }).join(',')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type:'text/csv' })); a.download = name; document.body.appendChild(a); a.click(); a.remove();
    if (window.countEvent) window.countEvent('dl-' + name.replace(/\.[^.]+$/, ''), 'Downloaded ' + name);
  };
})();
;(function(){
  // After a free download starts, show that item's thank-you page
  document.querySelectorAll('a[download][data-thanks]').forEach(a => a.addEventListener('click', () => setTimeout(() => { location.href = a.dataset.thanks; }, 1200)));
})();
