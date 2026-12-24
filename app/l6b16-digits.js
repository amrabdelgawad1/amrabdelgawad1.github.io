// Lane 6 batch 16: Arabic-Indic digits for the Arabic view. A separate switch, off until turned on, kept on this device.
// Only text with no Latin letters is changed, so codes, emails, links and English documents stay as they are.
// Typing boxes and anything marked data-no-ar are never touched.
(function(){
  'use strict';
  const get = k => { try { return localStorage.getItem(k); } catch(e) { return null; } };
  if (get('appLang') !== 'ar') return;
  const onNow = get('arDigits') === '1';
  const SKIP = 'script,style,textarea,code,pre,option:not([value]),[data-no-ar],[translate="no"],.notranslate,[contenteditable]:not([contenteditable="false"])';
  const skip = el => !el || !el.closest || !!el.closest(SKIP);
  const change = n => {
    const v = n.nodeValue;
    if (!/[0-9]/.test(v) || /[A-Za-z]/.test(v) || skip(n.parentNode)) return;
    n.nodeValue = v.replace(/[0-9]/g, d => String.fromCharCode(0x660 + +d));
  };
  const walk = root => {
    if (root.nodeType === 3) return change(root);
    if (root.nodeType !== 1 || skip(root)) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) change(n);
  };
  function addSwitch(){
    const host = document.querySelector('#drawer .bottom') || document.querySelector('.bar-acts'); if (!host) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = host.className === 'bar-acts' ? 'link' : 'mi'; b.setAttribute('data-no-ar', ''); b.setAttribute('aria-pressed', String(onNow));
    b.textContent = onNow ? 'أرقام 123' : 'أرقام ١٢٣';
    b.addEventListener('click', () => { try { localStorage.setItem('arDigits', onNow ? '0' : '1'); } catch(e) {} location.reload(); });
    host.insertBefore(b, host.firstChild);
  }
  function start(){
    addSwitch();
    if (!onNow) return;
    walk(document.body);
    new MutationObserver(list => list.forEach(r => r.type === 'characterData' ? change(r.target) : r.addedNodes.forEach(walk)))
      .observe(document.body, { childList:true, subtree:true, characterData:true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
