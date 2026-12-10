// Round 62 (Sonnet part), P14: autosave drafts for long text forms.
// One shared helper. While you type in a listed form field, a draft is kept in this browser (localStorage, wrapped in
// try/catch). When the form opens again with the same starting text, a banner offers "Restore your draft". The draft is
// cleared when the form saves (its window closes or the page redraws after Save), or when you press Discard.
// Pages need no changes: the list below names the fields by their ids. A new form can opt in with
//   Autosave.attach(textarea, { label:'Proposal intro' })   and opt out with   data-no-autosave
// NEVER saved: passwords, payment details, and the Deal CRM and the private journal (both encrypted). Handbook page edits
// are saved since Round 63 (only the page text; the title and order are short and quick to retype). Drafts belong to the signed-in person, are dropped after 14 days, and stay on this device.
(function(){
  'use strict';
  const PREFIX = 'portal-draft:v1:', MAX_DRAFTS = 40, MAX_LEN = 60000, TTL = 14 * 864e5, DELAY = 700;
  const store = {
    get(k){ try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v){ try { localStorage.setItem(k, v); return true; } catch (e) { return false; } },
    del(k){ try { localStorage.removeItem(k); } catch (e) {} },
    keys(){ try { return Object.keys(localStorage).filter(k => k.startsWith(PREFIX)); } catch (e) { return []; } }
  };
  // Fields that keep drafts (portal views, matched by element id or selector). Route is the first part of the page address.
  const FIELDS = [
    ['#p20pIntro, #p20pScope, #p20pTerms', 'Proposal'],
    ['#p20kScope, #p20kTerms', 'Contract scope'],
    ['#p20cNotes, #p20lNotes', 'Client notes'],
    ['#p20rText, #p20rNext', 'Client report'],
    ['#r34jSum, #r34jBody, #r34jNeeds, #r34jScript', 'Job post'],
    ['#r34pNote', 'Plan note'],
    ['.r51-mrform textarea[data-k="comment"]', 'Monthly review comment'],
    ['#r64RForm textarea[name="wins"], #r64RForm textarea[name="misses"]', 'Weekly review'],
    ['#anBody, #coBody', 'Announcement'],
    ['#r20eB', 'Template'],
    ['textarea[data-tbody]', 'Text template'],
    ['#ooWins, #ooWork, #ooAgreed', 'One-to-one notes'],
    ['#hbBody', 'Handbook page']
  ];
  const SEL = FIELDS.map(f => f[0]).join(',');
  const NEVER_ROUTE = /^(journal|deal|deals|crm|cash|payroll|files)$/i;
  const NEVER_FIELD = /pass|card|cvv|cvc|iban|routing|account|ssn|secret|token|journal|payment/i;
  const route = () => location.hash.replace(/^#/, '').split(/[?]/)[0].split('/')[0];
  const uid = () => { try { return ((window.PX && window.PX.T && window.PX.T().user) || {}).id || ''; } catch (e) { return ''; } };
  const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
  const labelOf = el => { const f = FIELDS.find(x => { try { return el.matches(x[0]); } catch (e) { return false; } }); return f ? f[1] : 'form'; };
  const timeStr = t => { try { return new Date(t).toLocaleTimeString('en-US', { hour:'numeric', minute:'2-digit' }); } catch (e) { return ''; } };
  const allowed = el => !!uid() && !NEVER_ROUTE.test(route()) && !el.closest('[data-no-autosave]') && !NEVER_FIELD.test((el.id || '') + ' ' + (el.name || ''));
  // Where in the page the field sits, so two forms on one page keep separate drafts.
  const scopeOf = el => { for (let n = el.parentElement, i = 0; n && i < 7; n = n.parentElement, i++) { for (const a of ['data-i', 'data-id', 'data-tid', 'data-uid', 'data-rid']) { if (n.hasAttribute && n.hasAttribute(a)) return a + '=' + n.getAttribute(a); } } return ''; };
  const keyOf = (el, start) => PREFIX + uid() + ':' + location.hash.split('?')[0] + ':' + (el.id || el.name || el.getAttribute('data-k') || el.getAttribute('data-tbody') || 'f') + ':' + scopeOf(el) + ':' + hash(start);

  function prune(){
    const now = Date.now(), list = [];
    store.keys().forEach(k => { try { const d = JSON.parse(store.get(k)); if (!d || now - d.at > TTL) store.del(k); else list.push([k, d.at]); } catch (e) { store.del(k); } });
    list.sort((a, b) => a[1] - b[1]).slice(0, Math.max(0, list.length - MAX_DRAFTS)).forEach(x => store.del(x[0]));
  }
  function save(key, el, start){
    const v = el.value;
    if (v === start || !v.trim()) { store.del(key); return; }   // nothing typed, or back to the saved text
    if (v.length > MAX_LEN) return;
    if (!store.set(key, JSON.stringify({ v, at:Date.now() }))) { prune(); store.set(key, JSON.stringify({ v, at:Date.now() })); }
  }
  // Has the form saved? Its window closed, or the page redrew without it.
  const gone = el => !el.isConnected || !!el.closest('dialog:not([open])') || !!el.closest('[hidden]');
  function watchSave(key, el){
    let n = 0; const t = setInterval(() => { n++; if (gone(el)) { store.del(key); clearInterval(t); } else if (n > 30) clearInterval(t); }, 1000);
  }

  function attach(el, opt){
    if (!el || el.__asOn || el.tagName !== 'TEXTAREA' || !allowed(el)) return;
    el.__asOn = true;
    const start = el.defaultValue, key = keyOf(el, start), o = opt || {};
    let timer = 0;
    const flush = () => { clearTimeout(timer); timer = 0; save(key, el, start); };
    el.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(flush, DELAY); });
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
    // a Save press, anywhere in the same form or card, starts watching for the form to close
    const box = el.closest('form, article, .p-card, details') || el.parentElement;
    if (box) {
      box.addEventListener('submit', () => { flush(); watchSave(key, el); }, true);
      box.addEventListener('click', e => { const b = e.target.closest('button'); if (b && b.type !== 'submit' && /save|send|post|publish|add|create|update|make|done/i.test(b.textContent || '')) { flush(); watchSave(key, el); } }, true);
    }
    // offer the draft
    let d = null; try { d = JSON.parse(store.get(key) || 'null'); } catch (e) { d = null; }
    if (!d || typeof d.v !== 'string' || d.v === el.value || Date.now() - d.at > TTL) { if (d && Date.now() - d.at > TTL) store.del(key); return; }
    const bar = document.createElement('div'); bar.className = 'as-banner'; bar.setAttribute('role', 'status');
    bar.innerHTML = '<span>You have an unsaved draft of this from <b></b>.</span><button type="button" data-as="go">Restore your draft</button><button type="button" data-as="no">Discard</button>';
    bar.querySelector('b').textContent = timeStr(d.at);
    bar.addEventListener('click', e => {
      const b = e.target.closest('[data-as]'); if (!b) return;
      if (b.dataset.as === 'go') { el.value = d.v; el.dispatchEvent(new Event('input', { bubbles:true })); el.focus(); } else store.del(key);
      bar.remove();
    });
    const wrap = el.closest('label') || el; wrap.parentNode.insertBefore(bar, wrap);
  }

  function scan(root){ try { (root.querySelectorAll ? root.querySelectorAll(SEL) : []).forEach(el => attach(el)); } catch (e) {} }
  let busy = 0;
  const mo = new MutationObserver(() => { if (busy) return; busy = setTimeout(() => { busy = 0; scan(document.body); }, 120); });
  function start(){ prune(); scan(document.body); mo.observe(document.body, { childList:true, subtree:true }); }
  window.addEventListener('hashchange', () => setTimeout(() => scan(document.body), 200));
  window.Autosave = { attach, scan, clear(){ store.keys().forEach(k => store.del(k)); } };
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
