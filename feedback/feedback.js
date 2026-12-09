// Client feedback form at /feedback/#t=<token> (plan Round 57, O8). Amr makes the link in the portal
// (Clients › Client feedback) and sends it himself; nothing here or in the database sends anything to anyone.
// The page can only read the client's name and month for its own link (client_feedback_info) and send one answer
// per link (client_feedback_submit, which also checks for spam).
(function(){
  'use strict';
  const $ = id => document.getElementById(id);
  const startedAt = new Date().toISOString();
  const cfg = window.TRACKER_CONFIG || {};
  const db = window.supabase && cfg.supabaseUrl ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, { auth:{ persistSession:false } }) : null;
  const token = ((location.hash.match(/t=([0-9a-f-]{36})/i) || location.search.match(/t=([0-9a-f-]{36})/i) || [])[1] || '').toLowerCase();
  const say = t => { $('fMsg').textContent = t; $('fMsg').hidden = !t; };
  const monthName = d => { const p = String(d || '').slice(0, 10).split('-'); return p.length === 3 ? new Date(+p[0], +p[1] - 1, 15).toLocaleDateString('en-US', { month:'long', year:'numeric' }) : ''; };
  const scale = (box, name, from, to) => {
    let h = '';
    for (let i = from; i <= to; i++) h += '<label><input type="radio" name="' + name + '" value="' + i + '"><span>' + i + '</span></label>';
    $(box).innerHTML = h;
  };
  const pick = name => { const x = document.querySelector('input[name="' + name + '"]:checked'); return x ? +x.value : null; };
  const closed = t => { $('fLede').textContent = t; $('fForm').hidden = true; };

  async function start(){
    if (!token) return closed('This link is missing a part. Open it again from the message you got.');
    if (!db) return closed('The page couldn’t load. Refresh it, or email amr@amrabdelgawad.site.');
    const r = await db.rpc('client_feedback_info', { p_token:token });
    const i = r.data || {};
    if (r.error || !i.ok) return closed(i.why === 'done' ? 'Your answers for this month are already in. Thank you!' : i.why === 'closed' ? 'This form is closed now. Ask Amr for a new link.' : 'This link doesn’t work. Ask Amr for a new one.');
    $('fTitle').textContent = 'How are we doing' + (i.company ? ', ' + i.company : '') + '?';
    $('fLede').textContent = 'A quick check-in on ' + (monthName(i.month) || 'this month') + '. Four ratings and two optional notes. It takes about a minute.';
    scale('fOverall', 'overall', 1, 5); scale('fReps', 'reps', 1, 5); scale('fComms', 'comms', 1, 5); scale('fRec', 'rec', 0, 10);
    $('fForm').hidden = false;
  }

  $('fForm').addEventListener('submit', async e => {
    e.preventDefault(); say('');
    const overall = pick('overall');
    if (!overall) { say('Pick an overall rating from 1 to 5.'); $('fOverall').querySelector('input').focus(); return; }
    $('fGo').disabled = true;
    const r = await db.rpc('client_feedback_submit', { p_token:token, p_overall:overall, p_reps:pick('reps'), p_comms:pick('comms'), p_recommend:pick('rec'),
      p_liked:$('fLiked').value, p_improve:$('fImprove').value, p_name:$('fName').value, p_website:$('fWebsite').value, p_started_at:startedAt });
    $('fGo').disabled = false;
    if (r.error) { say(/closed|already/i.test(r.error.message || '') ? r.error.message + '.' : 'Couldn’t send it. Check your connection and try again.'); return; }
    $('fForm').hidden = true; $('fLede').hidden = true; $('fDone').hidden = false; $('fDone').focus();
  });
  start();
})();
