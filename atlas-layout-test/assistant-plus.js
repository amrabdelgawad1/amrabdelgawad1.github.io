// Atlas extras (Dec 15 2026), Amr only: answer style for the day, "Hey Atlas" wake word, and Atlas on the phone home screen.
//   Answer style: a pill beside Brain. It lasts for today only and is sent with each chat as `style`.
//   Hey Atlas: off until he turns it on. While on, and only while the Atlas page is open and in front, the browser
//   listens for "Hey Atlas" and then starts the normal mic. Browsers do this listening with their own speech service.
//   Home screen: while the Atlas page is open the page offers its own small app (atlas.webmanifest), so adding it
//   to the home screen opens straight on Atlas.
//   Layout v2 (Dec 15 2026): Style sits in the top bar's Answer menu (#asAnsStyle); Hey Atlas and Home screen moved
//   to Atlas Settings (#asPlusSet).
(function(){
  'use strict';
  const STYLES = [['', 'Normal'], ['calm', 'Calm'], ['focus', 'Focused'], ['upbeat', 'Upbeat'], ['tired', 'Tired']];
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const day = () => new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo' }).format(new Date());
  const tr = s => (document.documentElement.lang === 'ar' && window.AppLang && window.AppLang.AR && window.AppLang.AR[s]) || s;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' })[c]);
  const get = k => { try { return localStorage.getItem(k); } catch (_) { return null; } };
  const put = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (_) {} };

  // ---------- answer style for today
  const P = window.AtlasPlus = {};
  P.style = () => { const raw = get('as-style'); if (!raw) return undefined; const [d, s] = raw.split('|'); return d === day() && STYLES.some(x => x[0] === s && s) ? s : undefined; };

  // ---------- home screen: offer Atlas's own app while on the Atlas page
  let installEv = null;
  window.addEventListener('beforeinstallprompt', ev => { if (onAtlas()) { ev.preventDefault(); installEv = ev; draw(); } });
  const onAtlas = () => /^#assistant\b/.test(location.hash);
  function manifest(){
    const link = document.querySelector('link[rel="manifest"]'); if (!link) return;
    if (!link.dataset.portal) link.dataset.portal = link.getAttribute('href');
    const want = onAtlas() ? 'atlas.webmanifest' : link.dataset.portal;
    if (link.getAttribute('href') !== want) link.setAttribute('href', want);
  }
  const standalone = () => window.matchMedia && window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

  // ---------- Hey Atlas
  let rec = null, wakeOn = get('as-wake') === '1', paused = false, restartT = null;
  function micBtn(){ return document.querySelector('.as-comp [data-act="mic"]'); }
  function heard(text){ return /\b(hey|hi|ok|okay)[ ,]+atlas\b/i.test(text) || /(هاي|يا|اهلا|أهلا)\s*(أطلس|اطلس)/.test(text); }
  function listen(){
    stopListen(); restartT = null;
    if (!wakeOn || !SR || !onAtlas() || document.hidden || paused) return;
    const m = micBtn(); if (!m || m.getAttribute('aria-pressed') === 'true') { later(2500); return; }
    rec = new SR(); rec.continuous = true; rec.interimResults = true; rec.lang = document.documentElement.lang === 'ar' ? 'ar-EG' : 'en-US';
    rec.onresult = ev => {
      const said = Array.from(ev.results).slice(ev.resultIndex).map(r => r[0].transcript).join(' ');
      if (!heard(said)) return;
      stopListen(); paused = true;
      const b = micBtn(); if (b && b.getAttribute('aria-pressed') !== 'true') b.click();
      setTimeout(() => { paused = false; later(1500); }, 4000);
    };
    rec.onerror = ev => { if (ev && (ev.error === 'not-allowed' || ev.error === 'service-not-allowed')) { wakeOn = false; put('as-wake', null); note('The microphone isn’t allowed for this site, so Hey Atlas is off.'); draw(); } };
    rec.onend = () => { rec = null; later(800); };
    try { rec.start(); } catch (_) { rec = null; later(3000); }
  }
  function later(ms){ clearTimeout(restartT); restartT = setTimeout(listen, ms); }
  function stopListen(){ clearTimeout(restartT); restartT = null; if (rec) { const r = rec; rec = null; r.onend = null; try { r.abort(); } catch (_) {} } }
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopListen(); else later(500); });

  // ---------- Style in the Answer menu; Hey Atlas and Home screen in Settings
  function note(msg){ const w = document.getElementById('asWarn'); if (!w) return; w.querySelector('span').textContent = tr(msg); w.hidden = false; }
  function hook(box){ if (box.dataset.plusOn) return; box.dataset.plusOn = '1'; box.addEventListener('change', onChange); box.addEventListener('click', onClick); }
  function drawAnswer(){
    const box = document.getElementById('asAnsStyle'); if (!box) return;
    hook(box);
    const cur = P.style() || '';
    box.innerHTML = '<span>' + esc(tr('Style')) + '</span><select id="asStyleSel" class="as-sel" aria-label="' + esc(tr('How Atlas answers today')) + '">' + STYLES.map(s => '<option value="' + s[0] + '"' + (s[0] === cur ? ' selected' : '') + '>' + esc(tr(s[1])) + '</option>').join('') + '</select>';
    box.dataset.drawn = day();
    box.querySelector('select').dispatchEvent(new Event('change', { bubbles:true }));
  }
  function drawSettings(){
    const box = document.getElementById('asPlusSet'); if (!box) return;
    hook(box);
    box.innerHTML = (SR ? '<div class="as-srow"><div class="as-sl"><b>' + esc(tr('Hey Atlas')) + '</b><small>' + esc(tr('Listen for “Hey Atlas” while this page is open. Your browser’s own speech service does the listening.')) + '</small></div>' +
        '<div class="as-seg" role="group" aria-label="' + esc(tr('Hey Atlas')) + '"><button type="button" data-plus="wake" data-v="0" aria-pressed="' + !wakeOn + '">' + esc(tr('Off')) + '</button><button type="button" data-plus="wake" data-v="1" aria-pressed="' + wakeOn + '">' + esc(tr('On')) + '</button></div></div>'
        : '<p class="as-none">' + esc(tr('This browser can’t listen for “Hey Atlas”. Chrome and Edge can.')) + '</p>') +
      (!standalone() ? '<div class="as-srow"><div class="as-sl"><b>' + esc(tr('Home screen')) + '</b><small>' + esc(tr('Add Atlas to your phone or laptop so it opens straight on this page.')) + '</small></div>' +
        '<div><button type="button" class="as-btn" data-plus="home">' + esc(tr('Add to home screen')) + '</button></div></div>' : '<p class="as-none">' + esc(tr('Atlas is already on your home screen.')) + '</p>');
  }
  function draw(){ drawAnswer(); drawSettings(); }
  P.drawAnswer = drawAnswer; P.drawSettings = drawSettings;
  function onChange(ev){
    if (ev.target.id !== 'asStyleSel') return;
    put('as-style', ev.target.value ? day() + '|' + ev.target.value : null);
  }
  async function onClick(ev){
    const b = ev.target.closest('[data-plus]'); if (!b) return;
    if (b.dataset.plus === 'wake') {
      const want = b.dataset.v != null ? b.dataset.v === '1' : !wakeOn;
      if (want === wakeOn) return;
      wakeOn = want; put('as-wake', wakeOn ? '1' : null);
      if (wakeOn) { note('Hey Atlas is on while this page is open. Your browser’s own speech service does the listening. Turn it off here any time.'); paused = false; listen(); } else stopListen();
      draw(); return;
    }
    if (b.dataset.plus === 'home') {
      manifest();
      if (installEv) { const e = installEv; installEv = null; try { await e.prompt(); } catch (_) {} draw(); return; }
      const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
      note(ios ? 'On iPhone: tap Share, then Add to Home Screen. Atlas opens straight on this page.' : 'In Chrome: open the menu (three dots), then Add to Home screen or Install app. Atlas opens straight on this page.');
    }
  }
  function tick(){
    manifest();
    if (!onAtlas()) { stopListen(); return; }
    const ab = document.getElementById('asAnsStyle');
    if (ab && (!ab.firstChild || ab.dataset.drawn !== day())) drawAnswer();
    const sb = document.getElementById('asPlusSet');
    if (sb && !sb.firstChild) drawSettings();
    if (wakeOn && !rec && !paused && !restartT) later(500);
  }
  window.addEventListener('hashchange', tick);
  setInterval(() => { if (onAtlas()) tick(); }, 2000);
  if (document.readyState !== 'loading') tick(); else document.addEventListener('DOMContentLoaded', tick);
})();
