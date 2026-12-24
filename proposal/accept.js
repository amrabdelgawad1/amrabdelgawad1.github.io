// Typed-name acceptance on a proposal link (lane 6 batch 18). proposal.js hands over exactly what it showed.
// It records a typed name and the wording on screen. It is not a certified signature. If Amr asked for a deposit, a link to
// his payment processor shows after acceptance (database: proposal_deposit_view). This page itself takes no payment.
(function(){
  'use strict';
  const cfg = window.TRACKER_CONFIG || {};
  const token = (/[#&]t=([0-9a-f-]{36})/i.exec(location.hash) || [])[1];
  const TEXT = { ok:'Thank you. Your name was recorded and the sender can see it.', already:'This proposal was already accepted through this link.', changed:'This proposal changed while you were reading. Please refresh the page and read it again.',
    expired:'This offer is past its date. Please ask the sender for a new one.', gone:'This link is not available any more.', name:'Please type your full name.', owner:'You are signed in as the sender, so nothing was recorded.' };
  document.addEventListener('proposal:shown', () => {
    const seen = window.PROPOSAL; if (!seen || !token || !window.supabase) return;
    const db = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);
    const box = document.createElement('form'); box.className = 'card accept noprint';
    box.innerHTML = '<h2>Want to go ahead?</h2><p class="muted small">Type your name to tell the sender you accept this proposal as written above. This is not a certified electronic signature, and nothing is charged.</p>' +
      '<label>Your full name<input name="name" maxlength="120" autocomplete="name" required></label>' +
      '<label class="tick"><input type="checkbox" name="yes" required> I have read this proposal and want to go ahead.</label><button type="submit" class="btn">Accept</button><p class="small" role="status"></p>';
    document.getElementById('paper').after(box);
    // Only answers once this link has been accepted, so nothing shows before that
    async function deposit(){
      const r = await db.rpc('proposal_deposit_view', { p_token:token });
      const d = !r.error && r.data;
      if (!d || !/^https:\/\//i.test(d.link || '') || document.getElementById('deposit')) return;
      const el = document.createElement('section'); el.className = 'card accept noprint'; el.id = 'deposit';
      el.innerHTML = '<h2>Deposit</h2><p class="muted small">To confirm the start, a deposit is requested. The button opens the sender\u2019s payment provider in a new tab; this page charges nothing.</p><p><b></b></p><a class="btn" target="_blank" rel="noopener noreferrer">Pay deposit</a>';
      el.querySelector('b').textContent = '$' + (Number(d.amount) || 0).toLocaleString('en-US', { minimumFractionDigits:2, maximumFractionDigits:2 });
      el.querySelector('a').href = d.link;
      box.after(el);
    }
    deposit();
    box.onsubmit = async e => {
      e.preventDefault();
      const f = box.elements, b = box.querySelector('button'), note = box.querySelector('[role=status]');
      const name = f.name.value.trim(); if (name.length < 2 || !f.yes.checked) { note.textContent = TEXT.name; return; }
      b.disabled = true;
      const r = await db.rpc('proposal_accept', { p_token:token, p_name:name, p_seen:seen });
      note.textContent = r.error ? 'That did not go through. Please try again.' : TEXT[r.data] || '';
      if (r.error || r.data === 'name') b.disabled = false;
      else if (r.data === 'ok' || r.data === 'already') deposit();
    };
  });
})();
