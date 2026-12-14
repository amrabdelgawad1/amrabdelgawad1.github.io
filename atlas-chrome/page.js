// Functions that run inside the web page (through chrome.scripting) and the site rules shared with the panel.
// They are self-contained on purpose: Chrome copies each one into the page by itself.
var AtlasPage = {
  // Same list as the Atlas Worker: bank, payment and password sites are never read or touched.
  NEVER: /(^|\.)(paypal|stripe|wise|payoneer|instapay|vodafone(cash)?|fawry|valu|cib(eg)?|nbe|banquemisr|qnb(alahli)?|hsbc|chase|bankofamerica|wellsfargo|citi(bank)?|capitalone|americanexpress|amex|discover|revolut|venmo|cashapp|zelle|coinbase|binance|kraken|1password|lastpass|bitwarden|dashlane|keepersecurity)\.[a-z.]+$|bank/i,

  readPage: function () {
    var sensitive = !!document.querySelector('input[type=password], input[autocomplete^="cc-"], input[name*="card" i][inputmode="numeric"]');
    var text = (document.body && document.body.innerText) || '';
    return { title: document.title, url: location.href, text: text.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').slice(0, 20000), hasPassword: sensitive };
  },

  doStep: function (step) {
    var norm = function (s) { return String(s || '').replace(/\s+/g, ' ').trim().toLowerCase(); };
    var want = norm(step.target);
    var seen = function (el) { return !!(el.offsetParent || el.getClientRects().length); };
    var label = function (el) {
      return norm(el.innerText || el.value || el.getAttribute('aria-label') || el.placeholder || el.title || (el.labels && el.labels[0] && el.labels[0].innerText) || el.name);
    };
    var risky = function (el) {
      var type = String(el.type || '').toLowerCase(), ac = String(el.autocomplete || '').toLowerCase();
      if (type === 'password' || ac.indexOf('cc-') === 0) return 'That is a password or card field, so it is yours to fill.';
      var f = el.closest('form');
      if (f && f.querySelector('input[type=password], input[autocomplete^="cc-"]')) return 'That form has a password or card field, so it is yours to use.';
      return '';
    };
    if (step.do === 'scroll') { window.scrollBy({ top: window.innerHeight * 0.8, behavior: 'smooth' }); return { ok: true }; }
    if (step.do === 'open') {
      var u; try { u = new URL(step.url, location.href); } catch (e) { return { ok: false, why: 'That address does not look right.' }; }
      if (u.hostname !== location.hostname || !/^https?:$/.test(u.protocol)) return { ok: false, why: 'I only open pages on this same site.' };
      location.href = u.href; return { ok: true };
    }
    var sel = step.do === 'type' ? 'input, textarea, [contenteditable="true"]' : 'button, a, [role=button], [role=link], [role=tab], input[type=submit], input[type=button], summary';
    var all = Array.prototype.slice.call(document.querySelectorAll(sel)).filter(seen);
    if (!want) return { ok: false, why: 'No target was named.' };
    var el = all.filter(function (x) { return label(x) === want; })[0] || all.filter(function (x) { return label(x).indexOf(want) >= 0; })[0];
    if (!el) return { ok: false, why: 'I could not find "' + step.target + '" on the page.' };
    var why = risky(el); if (why) return { ok: false, why: why };
    if (step.do === 'click' && /\b(pay|buy|order|purchase|checkout|subscribe|sign ?up|register|create account|agree|accept|send|post|publish|submit|delete|remove|confirm|transfer|withdraw|donate)\b/i.test(label(el))) {
      return { ok: false, why: 'Pressing "' + step.target + '" is yours to do, so I left it for you.' };
    }
    el.scrollIntoView({ block: 'center' });
    if (step.do === 'type') {
      el.focus();
      if (el.isContentEditable) el.textContent = step.text || '';
      else { var d = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value'); if (d && d.set) d.set.call(el, step.text || ''); else el.value = step.text || ''; }
      el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
      return { ok: true };
    }
    el.click(); return { ok: true };
  }
};
