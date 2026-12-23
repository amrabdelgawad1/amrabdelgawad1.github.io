// Lane 5 batch 7: #display (text size, high contrast, date order), a phone install prompt on the third visit, and names
// for icon-only buttons so screen readers can say them. Everything is remembered on this device; no database.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { esc, card, opt, f } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const KEY = 'l5.display', VISITS = 'l5.visits', SIZES = [100, 112, 125];
  const root = document.documentElement;
  const get = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch(e) { return null; } };
  const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch(e) {} };
  const S = Object.assign({ size:100, contrast:false, date:'us', digits:false }, get(KEY) || {});
  function apply(){
    SIZES.forEach(n => root.classList.toggle('l5-fs-' + n, n !== 100 && +S.size === n));
    root.classList.toggle('l5-hc', !!S.contrast);
    // a digits-only font (l5b10-digits.woff): the page text stays as it is, so sorting and copying still work
    root.classList.toggle('l5-arnum', !!S.digits && !!(window.AppLang && window.AppLang.lang === 'ar'));
  }
  apply();

  // Day first ("22 Dec"): only dates that spell the month, so nothing that reads a numeric date back is affected
  const plain = Date.prototype.toLocaleDateString;
  Date.prototype.toLocaleDateString = function(locale, o){
    if (S.date === 'dmy' && (locale === 'en-US' || locale === undefined) && o && (o.month === 'short' || o.month === 'long') && !(window.AppLang && window.AppLang.lang === 'ar')) locale = 'en-GB';
    return plain.call(this, locale, o);
  };

  V.display = { title:'Display', sec:'everyone', open(el){
    const body = PX.page(el, 'Account', 'Display', 'How the portal looks on this device.');
    const draw = () => {
      body.innerHTML = card('Display', '', '<div class="px-form">' +
        f('Text size', '<select data-k="size">' + [[100, 'Normal'], [112, 'Bigger'], [125, 'Biggest']].map(([v, t]) => opt(v, t, +S.size === v)).join('') + '</select>') +
        f('Date order', '<select data-k="date">' + opt('us', 'Month first (Dec 22)', S.date === 'us') + opt('dmy', 'Day first (22 Dec)', S.date === 'dmy') + '</select>') +
        '<label class="px-check"><input type="checkbox" data-k="digits"' + (S.digits ? ' checked' : '') + '> <span>Arabic numbers in the Arabic view</span></label>' +
        '<label class="px-check"><input type="checkbox" data-l5dark' + (window.PortalDark && window.PortalDark.on ? ' checked' : '') + '> <span>Dark mode</span></label>' +
        '<label class="px-check"><input type="checkbox" data-k="contrast"' + (S.contrast ? ' checked' : '') + '> <span>High contrast</span></label></div>' +
        '<p class="p-hint">Saved on this device. Courses have their own reading settings behind the Aa button.</p>');
    };
    body.addEventListener('change', e => {
      const k = e.target.dataset.k; if (!k) return;
      S[k] = k === 'contrast' || k === 'digits' ? e.target.checked : k === 'size' ? +e.target.value : e.target.value;
      put(KEY, S); apply();
    });
    draw();
  }};

  // ---------- names for icon-only buttons ----------
  const SIGNS = { '×':'Close', '✕':'Close', '✖':'Close', '‹':'Previous', '«':'Previous', '←':'Back', '›':'Next', '»':'Next', '→':'Next', '+':'Add', '−':'Remove', '⋮':'More', '⋯':'More', '…':'More', '↑':'Move up', '↓':'Move down', '▲':'Move up', '▼':'Move down', '✓':'Done', '★':'Favorite', '☆':'Favorite' };
  const say = s => window.AppLang ? window.AppLang.t(s) : s;
  function label(b){
    if (b.getAttribute('aria-label') || b.getAttribute('aria-labelledby') || b.getAttribute('aria-hidden') === 'true') return;
    const text = b.textContent.trim();
    if (text && !SIGNS[text]) return;
    const inner = b.querySelector('img[alt]:not([alt=""]), svg title, [aria-label]');
    if (inner) return;
    const name = b.title || (SIGNS[text] ? say(SIGNS[text]) : '');
    if (!name) return;
    b.setAttribute('aria-label', name);
    b.querySelectorAll('svg').forEach(s => s.setAttribute('aria-hidden', 'true'));
  }
  const labelAll = node => {
    if (node.nodeType !== 1) return;
    if (node.matches('button, a[href], [role="button"]')) label(node);
    node.querySelectorAll('button, a[href], [role="button"]').forEach(label);
  };
  function watchLabels(){
    labelAll(document.body);
    new MutationObserver(list => list.forEach(m => m.addedNodes.forEach(labelAll))).observe(document.body, { childList:true, subtree:true });
  }

  // ---------- phone: offer to install on the third visit ----------
  function install(){
    const phone = window.matchMedia('(max-width:700px)').matches, standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    const v = get(VISITS) || { n:0, off:false };
    try { if (sessionStorage.getItem(VISITS)) return; } catch(e) { return; }
    if (!phone || standalone || v.off || !window.TalentsApp || !window.TalentsApp.user) return;
    try { sessionStorage.setItem(VISITS, '1'); } catch(e) { return; }
    v.n++; put(VISITS, v);
    if (v.n < 3) return;
    const bar = document.createElement('div'); bar.className = 'l5-install'; bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', say('Install the app'));
    bar.innerHTML = '<span>Put the portal on your home screen for one-tap opening.</span><button type="button" class="p-btn" data-yes>Install the app</button><button type="button" class="p-btn is-ghost" data-no>No thanks</button>';
    bar.addEventListener('click', e => {
      if (!e.target.closest('button')) return;
      v.off = true; put(VISITS, v); bar.remove();
      if (e.target.closest('[data-yes]')) { const b = document.getElementById('installBtn'); if (b) b.click(); }
    });
    document.body.appendChild(bar);
  }

  const start = () => { watchLabels(); setTimeout(install, 3000); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  document.addEventListener('talents-signed-in', () => setTimeout(install, 3000));
})();
