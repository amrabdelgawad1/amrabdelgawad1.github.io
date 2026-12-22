// Lane 8, batch 6, Atlas home cards. Idea bank 191 (weather, next prayer and the dollar rate) and 192 (a daily line from his
// own lessons), plus Ctrl K entries for the batch 6 pages. Loaded after assistant-smart14.js and before assistant.js.
// Weather is from Open-Meteo (free, no key); prayer times are calculated; the rate is the one saved in Settings (fx_rates).
(function () {
  'use strict';
  const X = window.AtlasX; if (!X) return;
  const T = (C, s) => C.esc(C.tr(s));
  const CAIRO = 'Africa/Cairo';
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone:CAIRO }).format(new Date());

  // the same method as the home card (Egyptian General Authority: Fajr 19.5, Isha 17.5, Asr shadow 1), answered in UTC
  function prayers(iso){
    const rad = Math.PI / 180, deg = 180 / Math.PI, fix = (a, m) => ((a % m) + m) % m, lat = 31.2001, lon = 29.9187;
    const [y, mo, d] = iso.split('-').map(Number), D = Date.UTC(y, mo - 1, d, 12) / 864e5 + 2440587.5 - lon / 360 - 2451545.0;
    const g = fix(357.529 + 0.98560028 * D, 360), q = fix(280.459 + 0.98564736 * D, 360);
    const L = fix(q + 1.915 * Math.sin(g * rad) + 0.020 * Math.sin(2 * g * rad), 360), e = 23.439 - 0.00000036 * D;
    const RA = fix(Math.atan2(Math.cos(e * rad) * Math.sin(L * rad), Math.cos(L * rad)) * deg / 15, 24);
    const decl = Math.asin(Math.sin(e * rad) * Math.sin(L * rad)) * deg;
    let eqt = q / 15 - RA; if (eqt > 12) eqt -= 24; if (eqt < -12) eqt += 24;
    const noon = 12 - lon / 15 - eqt;
    const span = alt => Math.acos((Math.sin(alt * rad) - Math.sin(lat * rad) * Math.sin(decl * rad)) / (Math.cos(lat * rad) * Math.cos(decl * rad))) * deg / 15;
    const asr = Math.atan(1 / (1 + Math.tan(Math.abs(lat - decl) * rad))) * deg;
    const h = [noon - span(-19.5), noon, noon + span(asr), noon + span(-0.833), noon + span(-17.5)];
    return ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'].map((n, i) => ({ n, at:new Date(Date.UTC(y, mo - 1, d) + Math.round(h[i] * 60) * 60000) }));
  }
  const nextPrayer = () => {
    const now = Date.now(), t = today(), tom = new Date(Date.parse(t + 'T12:00:00Z') + 864e5).toISOString().slice(0, 10);
    return prayers(t).concat(prayers(tom)).find(p => p.at > now);
  };
  const clock = d => new Intl.DateTimeFormat('en-US', { timeZone:CAIRO, hour:'numeric', minute:'2-digit' }).format(d);

  const now = { temp:null, rate:null, at:0, quote:null, quoteDay:'' };
  const widgetText = C => {
    const p = nextPrayer(), parts = [];
    if (p) parts.push(C.esc(C.tr(p.n)) + ' ' + C.esc(clock(p.at)));
    if (now.temp != null) parts.push(C.esc(now.temp + '°C'));
    if (now.rate) parts.push('<bdi dir="ltr">1 USD = ' + C.esc(now.rate) + ' EGP</bdi>');
    return parts.join(' · ');
  };
  const fill = (id, html) => document.querySelectorAll('[data-l8a="' + id + '"]').forEach(n => { if (n.innerHTML !== html) n.innerHTML = html; });
  async function loadNow(C){
    if (Date.now() - now.at < 15 * 60000) return fill('now', widgetText(C));
    now.at = Date.now();
    const db = window.PX && window.PX.T().db;
    const [w, r] = await Promise.all([
      fetch('https://api.open-meteo.com/v1/forecast?latitude=31.2001&longitude=29.9187&current=temperature_2m').then(x => x.json()).catch(() => null),
      db ? db.from('fx_rates').select('from_date,rate').lte('from_date', today()).order('from_date', { ascending:false }).limit(1).then(x => x.data, () => null) : null
    ]);
    now.temp = w && w.current ? Math.round(w.current.temperature_2m) : null;
    now.rate = r && r[0] ? +r[0].rate : null;
    fill('now', widgetText(C));
  }
  // one idea a day from the Marketing and Cold Calling lessons, read the way the course player reads them
  async function loadQuote(C){
    const day = today();
    if (now.quoteDay !== day) {
      const K = window.L8K; if (!K) return;
      const lines = [];
      for (const id of ['mkt', 'cold']) {
        const c = await K.content(id).catch(() => null); if (!c) continue;
        K.modules(c).forEach(m => Object.values((m.recap && m.recap.ideas) || {}).forEach(list => (list || []).forEach(x => { if (x && x[0]) lines.push([String(x[0]), K.NAMES[id] + ' · ' + m.t]); })));
      }
      now.quote = lines.length ? lines[Math.floor(Date.parse(day) / 864e5) % lines.length] : null;
      now.quoteDay = day;
    }
    fill('quote', now.quote ? '<span dir="auto">' + C.esc(now.quote[0]) + '</span><br><small>' + C.esc(now.quote[1]) + '</small>' : C.esc(C.tr('No lesson lines yet.')));
  }
  X.addHome({ id:'now8', order:2, html:C => {
    setTimeout(() => loadNow(C).catch(() => {}), 0);
    return '<button type="button" class="ax-hc" data-axhome="now8"><span class="ax-hh">' + T(C, 'Right now in Alexandria') + '</span><span class="ax-hb" data-l8a="now">' + widgetText(C) + '</span></button>';
  }, click:() => { location.hash = '#lifedesk'; } });
  X.addHome({ id:'quote8', order:9, html:C => {
    setTimeout(() => loadQuote(C).catch(() => {}), 0);
    return '<button type="button" class="ax-hc" data-axhome="quote8"><span class="ax-hh">' + T(C, 'From your lessons today') + '</span><span class="ax-hb" data-l8a="quote">' + (now.quote && now.quoteDay === today() ? '<span dir="auto">' + C.esc(now.quote[0]) + '</span>' : T(C, 'Loading…')) + '</span></button>';
  }, click:() => { location.hash = '#studykit'; } });
  [['Print lab: design ideas, messages and failed prints', '#printlab'], ['Thumbnail maker', '#thumbs'], ['PDF form helper', '#pdfform']]
    .forEach(([lab, hash]) => X.addCommand({ lab, group:'Go', run:() => { location.hash = hash; } }));
})();
