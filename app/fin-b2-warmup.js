// Batch 2: a 3 minute warm-up card on the Team home, on a day with a scheduled shift, before it starts.
// Reads the person's own next shift (schedule_shifts, own rows only). Nothing is saved on the server or sent.
(function(){
  'use strict';
  const T = () => window.TalentsApp || {};
  const SECS = 180;
  let endAt = 0, tick = 0, shift = null, asked = 0, askedFor = '';
  const clock = at => new Date(at).toLocaleTimeString('en-US', { hour:'numeric', minute:'2-digit', hour12:true });
  const left = () => Math.max(0, Math.round((endAt - Date.now()) / 1000));
  const mmss = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  const dayKey = () => new Date().toLocaleDateString('en-CA');
  const doneToday = () => { try { return localStorage.getItem('b2-warm') === dayKey(); } catch (e) { return false; } };

  async function nextShift(){
    const t = T(), uid = t.user && t.user.id; if (!t.db || !uid) return null;
    if (askedFor === uid && Date.now() - asked < 5 * 60e3) return shift;
    const now = Date.now();
    // starting within the next 12 hours (covers a shift that begins after midnight), or started up to 10 minutes ago
    const r = await t.db.from('schedule_shifts').select('starts_at').eq('user_id', uid)
      .gte('starts_at', new Date(now - 10 * 60e3).toISOString()).lte('starts_at', new Date(now + 12 * 3600e3).toISOString())
      .order('starts_at').limit(1).then(x => x, () => ({ error:true }));
    asked = now; askedFor = uid;   // also after an error, so a failed read is not repeated on every redraw
    if (r.error) return (shift = null);
    shift = (r.data || [])[0] || null;
    return shift;
  }
  function paint(box){
    const s = endAt ? left() : SECS, done = (endAt && !s) || (!endAt && doneToday());
    const state = done ? 'done' : endAt ? 'run' : 'idle';
    if (endAt && !s) { try { localStorage.setItem('b2-warm', dayKey()); } catch (e) {} clearInterval(tick); tick = 0; }
    if (box.dataset.state !== state) {
      box.dataset.state = state;
      box.innerHTML = '<div class="p-card-head"><h2>3 minute warm-up</h2><span></span></div>' +
        '<div class="p-row"><span><b data-b2msg></b><br><small>Say your opening and two objection answers out loud.</small></span></div>' +
        '<p><button type="button" class="p-btn" data-b2start></button> <a class="p-btn is-ghost" href="#warmup">Script and objection cards</a> <a class="p-btn is-ghost" href="#roleplay">AI roleplay</a></p>';
      box.querySelector('[data-b2start]').textContent = state === 'idle' ? 'Start the timer' : 'Start again';
      box.querySelector('[data-b2msg]').textContent = state === 'done' ? 'Warm-up done' : state === 'run' ? 'Time left' : 'Your shift starts at';
      box.querySelector('[data-b2start]').onclick = () => { endAt = Date.now() + SECS * 1000; box.dataset.state = ''; if (!tick) tick = setInterval(() => { const b = document.getElementById('b2Warm'); if (b) paint(b); }, 500); paint(box); };
    }
    box.querySelector('.p-card-head span').textContent = state === 'run' ? mmss(s) : state === 'idle' && shift ? clock(shift.starts_at) : '';
  }
  let busy = false;
  async function place(){
    const cards = document.getElementById('pvCards');
    if (!cards || busy || document.getElementById('b2Warm')) return;
    busy = true;
    try {
      const s = await nextShift();
      if (s && cards.isConnected && !document.getElementById('b2Warm')) {
        const box = document.createElement('section'); box.className = 'p-card'; box.id = 'b2Warm';
        cards.parentNode.insertBefore(box, cards); paint(box);
      }
    } finally { busy = false; }
  }
  const host = document.getElementById('pViewBody');
  if (host) { new MutationObserver(place).observe(host, { childList:true, subtree:true }); place(); }
})();
