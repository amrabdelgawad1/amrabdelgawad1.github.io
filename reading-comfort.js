// Round 66 (E18) of the Portal Master Feature Plan: reading comfort on every course page.
// An "Aa" button opens a small panel: text size, line spacing and an easy-to-read font (Atkinson Hyperlegible; Arabic text
// keeps its own font). Settings stay on this device (localStorage) and, when signed in, follow the person to other devices
// (portal_user_prefs.reading). Dec 27 2026: calm motion and show everything at once (accessibility mode). Works only through classes on <html>, so it is fine under the /course page's strict style rules.
(function(){
  'use strict';
  if (window.ReadingComfort) return;
  const KEY = 'rc1', SIZES = [90, 100, 112, 125, 140], LINES = [0, 1, 2];
  const root = document.documentElement;
  const ar = () => root.lang === 'ar' || root.dir === 'rtl' || (function(){ try { return localStorage.getItem('appLang') === 'ar' || localStorage.getItem('lang') === 'ar'; } catch(e) { return false; } })();
  const T = {
    'Reading comfort':'راحة القراءة', 'New reading look':'شكل القراءة الجديد', 'Text size':'حجم النص', 'Line spacing':'تباعد الأسطر', 'Easy-read font':'خط سهل القراءة', 'High contrast':'تباين عالٍ', 'Reset':'إعادة الضبط', 'Close':'إغلاق',
    'Smaller':'أصغر', 'Bigger':'أكبر', 'Normal':'عادي', 'Roomy':'واسع', 'Extra roomy':'واسع جداً', 'Saved on this device and your account.':'محفوظ على هذا الجهاز وفي حسابك.',
    'Saved on this device.':'محفوظ على هذا الجهاز.', 'Arabic text keeps its own font.':'النص العربي يحتفظ بخطه.',
    'Calm motion':'حركة هادئة', 'No sliding, flipping or fading.':'بدون انزلاق أو قلب أو تلاشٍ.', 'Show everything at once':'اعرض كل شيء مرة واحدة', 'Steps, tabs and flip cards open fully, easier with a screen reader.':'تُفتح الخطوات والتبويبات والبطاقات بالكامل، وهذا أسهل مع قارئ الشاشة.'
  };
  const t = s => ar() ? (T[s] || s) : s;
  let S = { size:1, line:0, font:false, contrast:false, calm:false, all:false };
  try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch(e){}
  const clamp = () => { const n = Number(S.size); S.size = Number.isFinite(n) ? Math.max(0, Math.min(SIZES.length - 1, Math.round(n))) : 1; S.line = LINES.includes(+S.line) ? +S.line : 0; S.font = !!S.font; S.contrast = !!S.contrast; S.calm = !!S.calm; S.all = !!S.all; };
  let fontLoaded = false;
  function apply(){
    clamp();
    SIZES.forEach((v, i) => root.classList.toggle('rc-s' + i, i === S.size && i !== 1));
    root.classList.toggle('rc-l1', S.line === 1); root.classList.toggle('rc-l2', S.line === 2);
    root.classList.toggle('rc-f', S.font);
    root.classList.toggle('rc-c', S.contrast);
    root.classList.toggle('rc-m', S.calm);
    root.classList.toggle('rc-a', S.all);
    if (S.font && !fontLoaded) { fontLoaded = true; const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:ital,wght@0,400;0,700;1,400&display=swap'; document.head.appendChild(l); }
    const p = document.getElementById('rcPanel'); if (p) draw(p);
  }
  // ---------- account copy ----------
  let db = null, uid = null, saveT = null, synced = false;
  async function client(){
    if (db) return db;
    const cfg = window.TRACKER_CONFIG || {};
    if (!window.supabase || !/^https:\/\//.test(cfg.supabaseUrl || '')) return null;
    try { db = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey); const { data } = await db.auth.getSession(); uid = data && data.session && data.session.user.id; } catch(e) { db = null; }
    return uid ? db : null;
  }
  async function pull(){
    const c = await client(); if (!c) return;
    const r = await c.from('portal_user_prefs').select('reading').eq('user_id', uid).maybeSingle().then(x => x, () => ({}));
    if (r.data && r.data.reading && typeof r.data.reading === 'object') {
      const mine = (function(){ try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch(e) { return null; } })();
      if (!mine || (r.data.reading.at || 0) > (mine.at || 0)) { Object.assign(S, r.data.reading); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch(e){} apply(); }
    }
    synced = true; const p = document.getElementById('rcPanel'); if (p) draw(p);
  }
  function save(){
    S.at = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch(e){}
    clearTimeout(saveT);
    saveT = setTimeout(async () => {
      const c = await client(); if (!c) return;
      const r = await c.from('portal_user_prefs').update({ reading:S }).eq('user_id', uid).select('user_id').then(x => x, () => ({}));
      if (!r.error && (!r.data || !r.data.length)) await c.from('portal_user_prefs').insert({ user_id:uid, reading:S }).then(x => x, () => ({}));
    }, 600);
  }
  // ---------- the button and panel ----------
  function draw(p){
    const seg = (name, list, cur) => '<div class="rc-seg" role="group" aria-label="' + t(name) + '">' + list.map(([v, l]) => '<button type="button" data-rc="' + name + ':' + v + '" aria-pressed="' + (v === cur) + '">' + t(l) + '</button>').join('') + '</div>';
    p.innerHTML = '<div class="rc-head"><b>' + t('Reading comfort') + '</b><button type="button" class="rc-x" data-rc="close" aria-label="' + t('Close') + '">×</button></div>' +
      '<div class="rc-row"><span>' + t('Text size') + '</span><div class="rc-size"><button type="button" data-rc="size:-1" aria-label="' + t('Smaller') + '"' + (S.size <= 0 ? ' disabled' : '') + '>A−</button><output>' + SIZES[S.size] + '%</output><button type="button" data-rc="size:+1" aria-label="' + t('Bigger') + '"' + (S.size >= SIZES.length - 1 ? ' disabled' : '') + '>A+</button></div></div>' +
      '<div class="rc-row"><span>' + t('Line spacing') + '</span>' + seg('Line spacing', [[0, 'Normal'], [1, 'Roomy'], [2, 'Extra roomy']], S.line) + '</div>' +
      '<label class="rc-row rc-chk"><span>' + t('Easy-read font') + '<small>' + t('Arabic text keeps its own font.') + '</small></span><input type="checkbox" data-rc="font"' + (S.font ? ' checked' : '') + '></label>' +
      '<label class="rc-row rc-chk"><span>' + t('High contrast') + '</span><input type="checkbox" data-rc="contrast"' + (S.contrast ? ' checked' : '') + '></label>' +
      '<label class="rc-row rc-chk"><span>' + t('Calm motion') + '<small>' + t('No sliding, flipping or fading.') + '</small></span><input type="checkbox" data-rc="calm"' + (S.calm ? ' checked' : '') + '></label>' +
      '<label class="rc-row rc-chk"><span>' + t('Show everything at once') + '<small>' + t('Steps, tabs and flip cards open fully, easier with a screen reader.') + '</small></span><input type="checkbox" data-rc="all"' + (S.all ? ' checked' : '') + '></label>' +
      (window.CourseWide ? '<label class="rc-row rc-chk"><span>' + t('New reading look') + '</span><input type="checkbox" data-rc="wide"' + (window.CourseWide.on() ? ' checked' : '') + '></label>' : '') +
      '<div class="rc-foot"><button type="button" data-rc="reset">' + t('Reset') + '</button><small>' + t(uid ? 'Saved on this device and your account.' : 'Saved on this device.') + '</small></div>';
  }
  function mount(){
    if (document.getElementById('rcBtn')) return;
    const b = document.createElement('button'); b.type = 'button'; b.id = 'rcBtn'; b.className = 'rc-btn rc-ui'; b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-controls', 'rcPanel');
    b.setAttribute('aria-label', t('Reading comfort')); b.textContent = 'Aa';
    const p = document.createElement('div'); p.id = 'rcPanel'; p.className = 'rc-panel rc-ui'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', t('Reading comfort')); p.hidden = true;
    document.body.appendChild(b); document.body.appendChild(p);
    const toggle = on => { p.hidden = !on; b.setAttribute('aria-expanded', String(on)); if (on) { draw(p); if (!synced) pull(); const f = p.querySelector('button'); if (f) f.focus(); } };
    b.addEventListener('click', () => toggle(p.hidden));
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !p.hidden) { toggle(false); b.focus(); } });
    document.addEventListener('click', e => { if (!p.hidden && !p.contains(e.target) && e.target !== b) toggle(false); });
    p.addEventListener('click', e => {
      const x = e.target.closest('[data-rc]'); if (!x || ['font', 'contrast', 'calm', 'all', 'wide'].includes(x.dataset.rc)) return;
      const [k, v] = x.dataset.rc.split(':');
      if (k === 'close') { toggle(false); b.focus(); return; }
      if (k === 'reset') S = { size:1, line:0, font:false, contrast:false, calm:false, all:false };
      if (k === 'size') S.size += +v;
      if (k === 'Line spacing') S.line = +v;
      apply(); save();
    });
    p.addEventListener('change', e => { const k = e.target.dataset.rc; if (k === 'wide') { try { localStorage.setItem('cw-look', e.target.checked ? 'on' : 'off'); localStorage.setItem('cw-seen', '1'); } catch(x){} location.reload(); return; } if (['font', 'contrast', 'calm', 'all'].includes(k)) { S[k] = e.target.checked; apply(); save(); } });
  }
  apply();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { mount(); pull(); }); else { mount(); pull(); }
  window.ReadingComfort = { get settings(){ return Object.assign({}, S); }, apply };
})();
