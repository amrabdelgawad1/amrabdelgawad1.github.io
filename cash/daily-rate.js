// Round 42 (F4): today's dollar rate in pounds, fetched once a day from a keyless public endpoint.
// Source: Rates By Exchange Rate API (open access, no key). Its terms ask for a visible credit link where the rates
// are shown, so the Cash page and the quick-add form both link to exchangerate-api.com.
// The rate is cached for the day in this browser. If the fetch fails, the last good rate is used and marked old.
// Nothing here writes to the database: entries keep the rate they were saved with, and Settings › Dollar rates is unchanged.
(function(){
  'use strict';
  const KEY = 'cash-daily-rate-v1';
  const URL = 'https://open.er-api.com/v6/latest/USD';
  const dayKey = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
  const saved = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } };
  const store = v => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} };
  let inflight = null;

  // Resolves to { rate, day, stale, updated } or null when nothing is known yet.
  function get(){
    const c = saved();
    if (c && c.day === dayKey() && c.rate > 0) return Promise.resolve(Object.assign({ stale: false }, c));
    if (inflight) return inflight;
    inflight = fetch(URL, { cache: 'no-store' })
      .then(r => { if (!r.ok) throw new Error('status ' + r.status); return r.json(); })
      .then(j => {
        const egp = j && j.result === 'success' && j.rates ? Number(j.rates.EGP) : NaN;
        if (!(egp > 0)) throw new Error('no EGP rate');
        const out = { rate: Math.round(egp * 100) / 100, day: dayKey(), updated: j.time_last_update_utc || null };
        store(out);
        return Object.assign({ stale: false }, out);
      })
      .catch(() => (c && c.rate > 0 ? Object.assign({ stale: true }, c) : null))
      .finally(() => { inflight = null; });
    return inflight;
  }

  // The credit line the terms ask for, as a link (use wherever a daily rate is shown).
  const credit = () => '<a class="daily-credit" href="https://www.exchangerate-api.com" target="_blank" rel="noopener">Rates By Exchange Rate API</a>';

  window.DailyRate = { get, credit };
})();
