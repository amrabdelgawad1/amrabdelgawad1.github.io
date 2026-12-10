// Round 62 (leaked-password check, Dec 10 2026): our own version of Supabase's "prevent leaked passwords", which needs a paid plan.
// Uses the free Pwned Passwords range API (Have I Been Pwned). Only the first 5 characters of the password's SHA-1 are sent;
// the match is done here. Padding is requested so the answer doesn't reveal how many matches there are in the list.
// Fails open: if the check can't be reached in time, the password is accepted (the app still enforces 8 characters).
// Used by the set-password screen (app.js) and the change-password form (account.js).
(function () {
  async function sha1Hex(text) {
    const buf = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  }
  // true = this password appears in a known breach
  window.pwnedPassword = async function (pw) {
    try {
      if (!pw || !window.crypto || !crypto.subtle) return false;
      const hash = await sha1Hex(pw);
      const prefix = hash.slice(0, 5), suffix = hash.slice(5);
      const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), 4000);
      let text;
      try {
        const r = await fetch('https://api.pwnedpasswords.com/range/' + prefix, { headers: { 'Add-Padding': 'true' }, signal: ctrl.signal });
        if (!r.ok) return false;
        text = await r.text();
      } finally { clearTimeout(timer); }
      return text.split('\n').some(line => {
        const [s, n] = line.trim().split(':');
        return s === suffix && Number(n) > 0;
      });
    } catch (_e) {
      return false;   // network or browser trouble: don't block the person
    }
  };
})();
