// Lane 5 batch 12: a plain Dark mode switch. Dark is the Midnight mood the portal already has (look2.js); this puts one
// switch at the top of the Look buttons in the menu and on #display. Light stays the default. Saved on this device only.
(function(){
  'use strict';
  const root = document.documentElement;
  const get = k => { try { return localStorage.getItem(k); } catch(e) { return null; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch(e) {} };
  const MOODS = ['paper', 'forest', 'sand', 'berry', 'midnight'];
  const isDark = () => root.classList.contains('look2') && root.getAttribute('data-mood') === 'midnight';

  function sync(){
    const on = isDark(), meta = document.querySelector('meta[name="theme-color"]');
    const color = on ? '#16140F' : '#FFFFFF';
    if (meta && meta.content !== color) meta.content = color;
    document.querySelectorAll('[data-l5dark]').forEach(x => { if (x.type === 'checkbox') x.checked = on; else if (x.getAttribute('aria-pressed') !== String(on)) x.setAttribute('aria-pressed', String(on)); });
  }
  function turn(on){
    const now = get('portalMood') || 'paper';
    if (on && now !== 'midnight') set('l5.lightmood', now);
    const mood = on ? 'midnight' : (MOODS.indexOf(get('l5.lightmood')) >= 0 ? get('l5.lightmood') : 'paper');
    // the menu's own Look buttons apply and redraw themselves, in this order
    const btn = document.querySelectorAll('#drawer .p-looksw button:not([data-l5dark])')[MOODS.indexOf(mood)];
    if (btn) btn.click();
    else { set('portalLook', 'new'); set('portalMood', mood); root.classList.add('look2'); if (mood === 'paper') root.removeAttribute('data-mood'); else root.setAttribute('data-mood', mood); }
    sync();
  }
  window.PortalDark = { get on(){ return isDark(); }, set:turn };
  document.addEventListener('change', e => { if (e.target && e.target.matches && e.target.matches('input[data-l5dark]')) turn(e.target.checked); });

  function build(){
    const box = document.querySelector('#drawer .p-looksw');
    if (box && !box.querySelector('[data-l5dark]')) {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.l5dark = ''; b.textContent = 'Dark mode';
      b.addEventListener('click', () => turn(!isDark()));
      box.insertBefore(b, box.querySelector('button'));
    }
    sync();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
  new MutationObserver(sync).observe(root, { attributes:true, attributeFilter:['data-mood', 'class'] });
})();
