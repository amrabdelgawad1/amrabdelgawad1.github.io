// Accessibility helpers for the Cold Calling and Lead Management courses (Dec 2026, item 99).
// Loaded after player.js. It only adds labels and focus handling; it never changes lesson content or progress.
(function () {
  const $ = id => document.getElementById(id);
  const main = $('cpMain'), side = $('cpSide'), prog = $('cpProg');
  if (!main) return;

  // 1. Skip link, so keyboard users can jump past the top bar and the module list.
  main.setAttribute('tabindex', '-1');
  const skip = document.createElement('a');
  skip.className = 'cp-skip'; skip.href = '#cpMain'; skip.textContent = 'Skip to the lesson';
  skip.addEventListener('click', e => { e.preventDefault(); main.focus(); });
  document.body.insertBefore(skip, document.body.firstChild);

  // 2. Icons inside labelled buttons are decoration.
  document.querySelectorAll('button[aria-label] > svg, .cp-findbtn > svg').forEach(s => s.setAttribute('aria-hidden', 'true'));

  // 3. Course progress reads as a progress bar with its number.
  if (prog) {
    prog.setAttribute('role', 'progressbar'); prog.setAttribute('aria-valuemin', '0'); prog.setAttribute('aria-valuemax', '100');
    const sync = () => { const n = parseInt((prog.querySelector('b') || {}).textContent, 10) || 0; prog.setAttribute('aria-valuenow', n); prog.setAttribute('aria-label', 'Course progress ' + n + '%'); };
    sync(); new MutationObserver(sync).observe(prog, { subtree: true, childList: true, characterData: true });
  }

  // 4. Module list: say which lessons are done or locked, since only an icon shows it.
  const tag = (a, cls, word) => { if (a.querySelector('.' + cls)) return; const s = document.createElement('span'); s.className = 'cp-vh ' + cls; s.textContent = ' (' + word + ')'; a.appendChild(s); };
  const marks = () => {
    if (!side) return;
    side.querySelectorAll('.cp-item').forEach(a => {
      if (a.classList.contains('locked')) { a.setAttribute('aria-disabled', 'true'); tag(a, 'a11y-lock', 'locked'); }
      else if (a.querySelector('.st.done')) tag(a, 'a11y-done', 'done');
    });
  };
  if (side) {
    const mo = new MutationObserver(() => { mo.disconnect(); marks(); mo.observe(side, { childList: true, subtree: true }); });
    marks(); mo.observe(side, { childList: true, subtree: true });
  }

  // 5. After moving to another lesson, put focus on the new page's heading so screen readers start there.
  let moved = false;
  window.addEventListener('hashchange', () => { moved = true; });
  new MutationObserver(() => {
    if (!moved) return; moved = false;
    setTimeout(() => {
      const a = document.activeElement;
      if (a && a !== document.body && main.contains(a)) return; // already inside the page, leave it
      const h = main.querySelector('h1, h2');
      const t = h || main; if (h && !h.hasAttribute('tabindex')) h.setAttribute('tabindex', '-1');
      t.focus({ preventScroll: true });
    }, 60);
  }).observe(main, { childList: true });
})();
