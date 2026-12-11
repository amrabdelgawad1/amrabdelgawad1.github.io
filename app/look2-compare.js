// Admin overview: "This week vs last week" hours, with a line you drag to compare the two (new look only).
// Round 75: a Quick actions column sits beside it (links only).
// Round 76: Quick actions show even when the hours can't be read; the chart is replaced by a short note then.
// Reads one admin-only function (portal_hours_compare: hours per weekday, no pay). Nothing is written.
(function(){
  'use strict';
  var root = document.documentElement, busy = false, DAYS = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  // Quick actions beside the chart (Round 75, from the Round 71 prototype). Links only; each page keeps its own checks.
  var QA = [['New message', '#messages'], ['Use a template', '#templates'], ['Open payroll', '#payroll'], ['Add shifts', '#schedule'], ['New task', '#tasks'], ['Open the Deal CRM', '/app/deals/']];
  function route(){ return (location.hash || '').replace(/^#\/?/, '').split(/[/?]/)[0]; }
  function sum(a){ return a.reduce(function(x, y){ return x + (+y || 0); }, 0); }
  function fmt(h){ return (Math.round(h * 10) / 10) + 'h'; }

  function bars(vals, max, cls){
    var out = '';
    vals.forEach(function(v, i){
      var h = max ? Math.max(v ? 4 : 0, v / max * 150) : 0, x = 30 + i * 70;
      out += '<rect x="' + x + '" y="' + (190 - h) + '" width="46" height="' + h + '" rx="8" class="' + cls + '"/>';
    });
    return out;
  }
  function labels(){ return DAYS.map(function(d, i){ return '<text x="' + (53 + i * 70) + '" y="214" text-anchor="middle">' + d + '</text>'; }).join(''); }

  function build(data){
    var ok = !!data; data = data || {};
    var a = data.this || [], b = data.last || [], max = Math.max.apply(null, a.concat(b).concat([1])),
        ta = sum(a), tb = sum(b), none = !ta && !tb;
    var sec = document.createElement('section');
    sec.className = 'l2-cmp'; sec.setAttribute('aria-labelledby', 'l2CmpH');
    sec.innerHTML =
      '<h2 class="p-h2" id="l2CmpH">This week vs last week <small>Team hours, Monday to Sunday</small></h2>' +
      '<div class="l2-cmp-row"><nav class="l2-qa" aria-label="Quick actions"><span class="l2-qa-h">Quick actions</span>' +
        QA.map(function(q){ return '<a class="l2-qa-a" href="' + q[1] + '">' + q[0] + '</a>'; }).join('') +
      '</nav><div class="l2-cmp-main">' + (!ok ? '<p class="p-hint">The hours chart could not load just now. Open this page again to try once more.</p></div></div>' : '') +
      (!ok ? '' : '<div class="l2-cmp-box" id="l2CmpBox" style="--p:50%" role="slider" tabindex="0" aria-label="Compare this week with last week" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50">' +
        '<svg viewBox="0 0 520 230" preserveAspectRatio="none" class="l2-cmp-a" aria-hidden="true"><g>' + bars(b, max, 'last') + '</g><g class="lbl">' + labels() + '</g></svg>' +
        '<svg viewBox="0 0 520 230" preserveAspectRatio="none" class="l2-cmp-b" aria-hidden="true"><rect width="520" height="230" class="bg"/><g>' + bars(a, max, 'this') + '</g><g class="lbl">' + labels() + '</g></svg>' +
        '<span class="l2-tag l">This week · ' + fmt(ta) + '</span><span class="l2-tag r">Last week · ' + fmt(tb) + '</span>' +
        '<div class="l2-cmp-bar"><span>&#8596;</span></div>' +
      '</div>' +
      (none ? '<p class="p-hint">No hours logged in either week yet. Bars fill in as shifts are logged.</p>' : '') +
      '</div></div>');
    if (!ok) return sec;
    var box = sec.querySelector('#l2CmpBox'), drag = false;
    function set(p){ p = Math.max(0, Math.min(100, p)); box.style.setProperty('--p', p + '%'); box.setAttribute('aria-valuenow', Math.round(p)); }
    function at(e){ var r = box.getBoundingClientRect(); set((e.clientX - r.left) / r.width * 100); }
    box.addEventListener('pointerdown', function(e){ drag = true; box.setPointerCapture(e.pointerId); at(e); });
    box.addEventListener('pointermove', function(e){ if (drag) at(e); });
    box.addEventListener('pointerup', function(){ drag = false; });
    box.addEventListener('keydown', function(e){
      var v = +box.getAttribute('aria-valuenow');
      if (e.key === 'ArrowLeft') { set(v - 5); e.preventDefault(); } else if (e.key === 'ArrowRight') { set(v + 5); e.preventDefault(); }
    });
    return sec;
  }

  async function run(){
    if (busy || !root.classList.contains('look2') || route() !== 'admin') return;
    var hero = document.querySelector('#pViewBody .p-wrap > .p-hero');
    if (!hero || document.querySelector('.l2-cmp') || hero.textContent.indexOf('Loading') > -1) return;
    var T = window.TalentsApp; if (!T || !T.db) return;
    busy = true;
    try {
      var r = null; try { r = await T.db.rpc('portal_hours_compare'); } catch (e) { r = null; }
      var data = r && !r.error && r.data && typeof r.data === 'object' ? r.data : null;
      if (route() === 'admin' && !document.querySelector('.l2-cmp')) {
        var h = document.querySelector('#pViewBody .p-wrap > .p-hero');
        if (h) h.insertAdjacentElement('afterend', build(data));
      }
    } catch (e) { /* the page keeps working without the column */ }
    busy = false;
  }
  var timer = 0;
  function later(){ clearTimeout(timer); timer = setTimeout(run, 250); }
  function start(){
    new MutationObserver(later).observe(document.getElementById('pView') || document.body, { childList: true, subtree: true });
    window.addEventListener('hashchange', later); run();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
