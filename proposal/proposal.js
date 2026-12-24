// A proposal opened from the private link Amr sends himself (lane 6 batch 16). Reads only proposal_view(token).
(function(){
  'use strict';
  const paper = document.getElementById('paper'), cfg = window.TRACKER_CONFIG || {};
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const clean = s => String(s || '').replace(/\s*[\u2014\u2013]\s*/g, ', ').replace(/ ,/g, ',');
  const usd = n => '$' + (Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits:2, maximumFractionDigits:2 });
  const day = d => d ? new Date(String(d).length === 10 ? d + 'T12:00' : d).toLocaleDateString('en-US', { month:'long', day:'numeric', year:'numeric' }) : '';
  const token = (/[#&]t=([0-9a-f-]{36})/i.exec(location.hash) || [])[1];
  const gone = () => { paper.innerHTML = '<h1>This link is not available</h1><p class="muted">It may have expired or been switched off. Please ask the sender for a new one.</p>'; };
  if (!window.supabase || !cfg.supabaseUrl) { paper.textContent = 'This page couldn’t load. Please refresh.'; return; }
  if (!token) return gone();
  const db = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);
  const p_ = t => '<p>' + esc(clean(t)) + '</p>';
  const line = (k, v, bold) => '<p class="line' + (bold ? ' b' : '') + '"><span>' + k + '</span><span>' + esc(v) + '</span></p>';
  (async () => {
    const { data:p, error } = await db.rpc('proposal_view', { p_token:token });
    if (error) { paper.innerHTML = '<p class="muted">This page couldn’t load. Please try again later.</p>'; return; }
    if (!p) return gone();
    const scope = String(p.scope || '').split('\n').map(s => s.trim()).filter(Boolean);
    document.title = clean(p.title);
    window.PROPOSAL = p;
    paper.innerHTML = '<p class="muted small">Proposal P-' + esc(p.number) + ' · ' + esc(day(p.created_at)) + '</p><h1 dir="auto">' + esc(clean(p.title)) + '</h1>' +
      p_('Prepared for ' + (p.client_name || '') + (p.contact_name ? ', attention ' + p.contact_name : '') + '. Prepared by Amr Abdelgawad, amrabdelgawad.site.') + '<hr>' + (p.intro ? p_(p.intro) : '') +
      '<h2>What I’ll do</h2>' + scope.map(s => p_('•  ' + s)).join('') +
      '<h2>Hours and price</h2>' + line('Hours a week', (+p.hours_week || 0) + ' hours') + line('Rate', usd(p.rate) + ' an hour') + line('About a month', usd((+p.rate || 0) * (+p.hours_week || 0) * 52 / 12), true) +
      (p.start_on ? line('Can start', day(p.start_on)) : '') + (p.valid_until ? line('This offer is good until', day(p.valid_until)) : '') +
      (p.terms ? '<h2>Terms</h2>' + p_(p.terms) : '') + '<p>To go ahead, reply to this proposal or call me. Thank you for considering it.</p>';
    document.dispatchEvent(new Event('proposal:shown'));
    setInterval(() => { if (document.visibilityState === 'visible') db.rpc('proposal_ping', { p_token:token }).then(() => {}, () => {}); }, 15000);
  })();
})();
