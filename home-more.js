/* Home page: next free call times, both clocks, section order by source, headline test, a note on the way out */
(function(){
  const $ = s => document.querySelector(s);
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/New_York';
  const store = (s, k, v) => { try { if (v === undefined) return window[s].getItem(k); window[s].setItem(k, v); } catch (e) { return null; } };
  const count = (p, t) => window.countEvent && window.countEvent(p, t);

  // Both clocks beside the calendar
  const clocks = $('[data-clocks]');
  if (clocks) {
    const at = tz => new Date().toLocaleTimeString('en-US', { hour:'numeric', minute:'2-digit', timeZone:tz });
    const tick = () => { clocks.textContent = 'Now: ' + at(zone) + ' for you, ' + at('Africa/Cairo') + ' for me in Egypt.'; };
    tick(); setInterval(tick, 30000);
  }

  // The next few open slots, from the same calendar as the booking form
  const box = $('[data-slots]');
  if (box) (async () => {
    const found = [];
    for (let d = 0; d < 6 && found.length < 6; d++) {
      const day = new Date(Date.now() + d * 864e5).toLocaleDateString('en-CA', { timeZone:'America/New_York' });
      try {
        const j = await (await fetch('https://amr-booking-api.vercel.app/api/availability?date=' + day)).json();
        const free = (j.slots || []).filter(s => new Date(s.iso) > Date.now() + 36e5);
        // two a day, spread out, so the strip shows more than one day
        if (free.length) found.push(free[0], ...(free.length > 4 ? [free[Math.floor(free.length / 2)]] : []));
      } catch (e) { break; }
    }
    if (!found.length) return;
    $('[data-slots-tz]').textContent = '(your time)';
    found.slice(0, 6).forEach(s => {
      const a = document.createElement('a'); a.href = '#lets-talk'; a.setAttribute('data-count', 'click-next-slot');
      a.textContent = new Date(s.iso).toLocaleString('en-US', { weekday:'short', month:'short', day:'numeric', hour:'numeric', minute:'2-digit' });
      $('[data-slots-list]').appendChild(a);
    });
    box.hidden = false;
  })();

  // Order by where the visitor came from
  let from = new URLSearchParams(location.search).get('from') || new URLSearchParams(location.search).get('utm_source') || '';
  try { from = from || new URL(document.referrer).hostname; } catch (e) {}
  const first = /upwork/i.test(from) ? '#verified' : /linkedin/i.test(from) ? '#experience' : /youtube|tiktok/i.test(from) ? '#live-call' : '';
  const story = $('#story');
  if (first && story && $(first)) story.before($(first));

  // Headline test: half the visitors see the second wording. Views and booking clicks are counted per wording.
  const head = $('.hl-static');
  if (head) {
    let v = store('localStorage', 'ab-head');
    if (v !== 'a' && v !== 'b') { v = Math.random() < 0.5 ? 'a' : 'b'; store('localStorage', 'ab-head', v); }
    if (v === 'b') head.textContent = 'Remote Acquisitions Help To';
    setTimeout(() => count('ab-head-' + v + '-view', 'Headline ' + v.toUpperCase() + ' shown'), 1500);
    document.addEventListener('click', e => { if (e.target.closest('a[href="#lets-talk"]')) count('ab-head-' + v + '-book', 'Headline ' + v.toUpperCase() + ', Book clicked'); });
  }

  // One note on the way out (mouse leaving the top of the window), at most once a month
  document.addEventListener('mouseout', function leave(e) {
    if (e.relatedTarget || e.clientY > 0 || performance.now() < 15000) return;
    document.removeEventListener('mouseout', leave);
    if (Date.now() - Number(store('localStorage', 'exit-seen') || 0) < 30 * 864e5) return;
    const d = document.createElement('dialog'); if (!d.showModal) return;
    store('localStorage', 'exit-seen', Date.now());
    d.className = 'hm-exit';
    d.innerHTML = '<h2>Before you go</h2><p>Take the free cold calling script: opener, questions and a booked next step.</p><div class="row"><a class="btn btn-primary" href="/free-script/" data-count="click-exit-script">Get the script</a><button type="button" class="btn btn-ghost">No thanks</button></div>';
    d.querySelector('button').addEventListener('click', () => d.close());
    d.addEventListener('close', () => d.remove());
    document.body.appendChild(d); d.showModal();
  });
})();
