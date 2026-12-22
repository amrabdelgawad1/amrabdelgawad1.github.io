// Lane 8, batch 3 (idea 86): a short tour for a new learner on the Learning Hub. Shown once per browser, only when there
// is no course progress saved on this device yet. It reads and changes nothing but its own "seen" mark.
(function () {
  'use strict';
  var SEEN = 'l8-hubtour-v1';
  var STEPS = [
    ['Welcome to the Learning Hub', 'Your open courses are on this page. Press one to start.'],
    ['One lesson at a time', 'Read the lesson, try the questions, then take the quiz. Passing a quiz opens the next module.'],
    ['It saves your place', 'Your progress follows you between your phone and your computer. Come back and press Continue.'],
    ['Ask when you are stuck', 'Ask a question under any lesson. The answer shows there when it is ready.']
  ];
  try {
    if (localStorage.getItem(SEEN)) return;
    for (var i = 0; i < localStorage.length; i++) if (/^(cp1:|ht-|psy)/.test(localStorage.key(i))) return;
  } catch (e) { return; }
  var step = 0, box = null;
  function close() { try { localStorage.setItem(SEEN, '1'); } catch (e) {} if (box) { box.remove(); box = null; } }
  function draw() {
    var last = step === STEPS.length - 1;
    box.querySelector('h2').textContent = STEPS[step][0];
    box.querySelector('p').textContent = STEPS[step][1];
    box.querySelector('[data-next]').textContent = last ? 'Start learning' : 'Next';
  }
  function show() {
    box = document.createElement('div');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'false');
    box.setAttribute('aria-label', 'Welcome tour');
    box.style.cssText = 'position:fixed;z-index:80;left:12px;right:12px;bottom:12px;max-width:420px;margin:0 auto;padding:18px;border-radius:14px;background:#fffdf8;color:#1d1a16;border:1px solid #d9d2c5;box-shadow:0 12px 40px rgba(0,0,0,.25)';
    box.innerHTML = '<h2 style="margin:0 0 6px;font-size:19px"></h2><p style="margin:0 0 14px;line-height:1.5"></p><div style="display:flex;gap:10px;justify-content:flex-end"><button type="button" data-skip style="min-height:40px;padding:0 14px;border-radius:999px;border:1px solid #c9c1b2;background:transparent;color:inherit;cursor:pointer">Skip</button><button type="button" data-next style="min-height:40px;padding:0 18px;border-radius:999px;border:0;background:#b8430e;color:#fff;cursor:pointer"></button></div>';
    box.addEventListener('click', function (e) {
      if (e.target.closest('[data-skip]')) return close();
      if (e.target.closest('[data-next]')) { if (step >= STEPS.length - 1) return close(); step++; draw(); }
    });
    document.body.appendChild(box); draw();
  }
  // wait until the hub has drawn the courses (it first shows "Checking your access")
  var tries = 0, wait = setInterval(function () {
    var main = document.getElementById('lhMain');
    if (++tries > 60) clearInterval(wait);
    else if (main && !main.querySelector('.cp-msg') && main.querySelector('a[href]')) { clearInterval(wait); show(); }
  }, 500);
})();
