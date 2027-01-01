// Atlas "one space" layout (Dec 25 2026, preview). Turned on with /app/?one=1#assistant or More > New layout, and off the same way.
// Nothing is removed: the tabs and cards are only moved and grouped. Talk, Brain, Work and More replace seven rail buttons; Helpers,
// Team and Tools share one Work screen; the Talk cards sit in three groups (Today, Your brain, Learning and system); a light 3D brain
// drifts behind it all and speeds up while Atlas thinks. Phones get fewer points, and the background can be turned off.
(function(){
  const X = window.AtlasX; if (!X) return;
  const qs = new URLSearchParams(location.search);
  if (qs.has('one')) { try { localStorage.setItem('atlas-layout', qs.get('one') === '0' ? '0' : '1'); } catch (_) {} }
  const ls = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (_) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} };
  const on = () => ls('atlas-layout', '1') === '1';   // Dec 25: the new layout is the default (Kyle's yes); a new key so the old preview switch doesn't hold anyone on classic
  const bgOn = () => ls('atlas-bg', '1') !== '0';
  const T = (C, s) => C.esc(C.tr(s));
  const COLS = ['#3dff8f', '#4fb4ff', '#ff4fa0', '#b06bff', '#3fe0e0', '#ffd83d', '#ff6a4a', '#b8f03a'];
  const WORK = ['helpers', 'team', 'hub'];
  const GROUPS = [
    { id:'today', name:'Today', open:true, ids:['rems', 'deals', 'home12', 'one13', 'abgoals', 'last14', 'w15', 'abagents'] },
    { id:'brain', name:'Your brain', open:false, ids:['brain', 'abmem', 'abrules', 'abclean', 'abshaky', 'abfind', 'abq', 'abdeals', 'abyday'] },
    { id:'more', name:'Learning and system', open:false, ids:[] },
  ];
  const ICON_WORK = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/></svg>';
  const ICON_CHATS = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';


  // constellation icons for the four rail buttons: dots joined by fine lines, like the brain itself
  const ICONS = {
    talk:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 6.5h14v9H11l-4 3v-3H5z" stroke-opacity=".55"/><circle cx="5" cy="6.5" r="1.6"/><circle cx="19" cy="6.5" r="1.6"/><circle cx="19" cy="15.5" r="1.6"/><circle cx="7" cy="18.5" r="1.6"/><circle cx="9" cy="11" r=".9"/><circle cx="12" cy="11" r=".9"/><circle cx="15" cy="11" r=".9"/></svg>',
    brain:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v16M12 7 7.5 5 4.5 9l2 4-1 4 4 2.5L12 17M12 7l4.5-2 3 4-2 4 1 4-4 2.5L12 17M6.5 13H12M17.5 13H12" stroke-opacity=".55"/><circle cx="12" cy="4" r="1.4"/><circle cx="4.5" cy="9" r="1.4"/><circle cx="19.5" cy="9" r="1.4"/><circle cx="5.5" cy="17" r="1.4"/><circle cx="18.5" cy="17" r="1.4"/><circle cx="12" cy="20" r="1.4"/></svg>',
    work:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4.5 4.5 18h15z M12 4.5V13M4.5 18 12 13l7.5 5" stroke-opacity=".55"/><circle cx="12" cy="4.5" r="2"/><circle cx="4.5" cy="18" r="2"/><circle cx="19.5" cy="18" r="2"/><circle cx="12" cy="13" r="1.2"/></svg>',
    more:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 15c4-6 12-6 16 0" stroke-opacity=".55"/><circle cx="4" cy="15" r="1.8"/><circle cx="12" cy="10.5" r="1.8"/><circle cx="20" cy="15" r="1.8"/></svg>',
  };
  X.hook('init', C => { try { menu(C); } catch (_) {} if (on()) { try { apply(C); } catch (e) { console.warn('atlas-one', e); } } });

  // More menu and Ctrl K: switch layouts (a reload keeps it simple and safe) and the 3D background
  function menu(C){
    const m = C.el && C.el.querySelector('#asMoreMenu'); if (!m || m.querySelector('[data-abone]')) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'as-mi'; b.dataset.abone = '1';
    b.innerHTML = ICON_WORK + '<span>' + T(C, on() ? 'Back to the classic layout' : 'Try the new layout') + '</span>';
    b.onclick = () => { lsSet('atlas-layout', on() ? '0' : '1'); location.reload(); };
    m.appendChild(b);
    if (on()) {
      const g = document.createElement('button'); g.type = 'button'; g.className = 'as-mi'; g.dataset.abbg = '1';
      const lab = () => '<span>' + T(C, bgOn() ? 'Turn off the 3D background' : 'Turn on the 3D background') + '</span>';
      g.innerHTML = ICON_WORK + lab();
      g.onclick = () => { lsSet('atlas-bg', bgOn() ? '0' : '1'); g.innerHTML = ICON_WORK + lab(); bgOn() ? bg.start(C) : bg.stop(); };
      m.appendChild(g);
    }
  }
  X.addCommand({ lab:'Layout: try the new layout or go back to the classic one', group:'Look', run:() => { lsSet('atlas-layout', on() ? '0' : '1'); location.reload(); } });
  X.addCommand({ lab:'3D background behind Atlas (on or off)', group:'Look', run:() => { lsSet('atlas-bg', bgOn() ? '0' : '1'); const C = X.ctx(); if (C && on()) bgOn() ? bg.start(C) : bg.stop(); } });

  function apply(C){
    const st = C.el.querySelector('.as-stage'); if (!st || st.classList.contains('ab-one')) return;
    st.classList.add('ab-one');
    css();
    // rail: Talk, Brain, Work, More. Chats, Helpers, Team and Tools stay in the page, reached from Talk and Work.
    const rail = st.querySelector('.as-rail');
    const brainBtn = rail.querySelector('[data-abrail]') || rail.querySelector('.as-ni[data-act=talk]');
    const w = document.createElement('button'); w.type = 'button'; w.className = 'as-ni ab-workni'; w.setAttribute('aria-pressed', 'false');
    w.innerHTML = ICON_WORK + '<span>' + T(C, 'Work') + '</span>'; w.title = C.tr('Helpers, team and tools in one place');
    w.onclick = () => { const v = st.dataset.view; C.setView(WORK.includes(v) ? 'talk' : ls('atlas-work', 'helpers')); };
    brainBtn.after(w);
    const setIcon = (b, k) => { if (!b) return; const o = b.querySelector('svg'); const t = document.createElement('span'); t.innerHTML = ICONS[k]; if (o) o.replaceWith(t.firstChild); else b.prepend(t.firstChild); b.classList.add('ab-ico-' + k); };
    setIcon(rail.querySelector('.as-ni[data-act=talk]'), 'talk'); setIcon(rail.querySelector('[data-abrail]'), 'brain'); setIcon(w, 'work'); setIcon(rail.querySelector('.as-ni[data-act=more]'), 'more');
    // the Work screen: one bar to move between helpers, team and tools
    const seg = document.createElement('div'); seg.id = 'abWorkSeg'; seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', C.tr('Work'));
    seg.innerHTML = [['helpers', 'Helpers'], ['team', 'Team'], ['hub', 'Tools']].map(([v, n]) => '<button type="button" data-w="' + v + '" aria-pressed="false">' + T(C, n) + '</button>').join('');
    seg.onclick = e => { const b = e.target.closest('[data-w]'); if (!b) return; lsSet('atlas-work', b.dataset.w); C.setView(b.dataset.w); };
    const panel = st.querySelector('#asPanel'); panel.before(seg);
    // a Chats button in the header for screens where the chat list is folded away
    const top = st.querySelector('.as-tbar');
    if (top) { const cb = document.createElement('button'); cb.type = 'button'; cb.className = 'as-pill ab-chatsb'; cb.innerHTML = ICON_CHATS + '<span>' + T(C, 'Chats') + '</span>';
      cb.onclick = () => { const n = st.querySelector('.as-ni[data-act=chats]'); if (n) n.click(); }; top.prepend(cb); }
    const sync = () => { const v = st.dataset.view, inW = WORK.includes(v); w.setAttribute('aria-pressed', inW ? 'true' : 'false'); seg.hidden = !inW;
      seg.querySelectorAll('[data-w]').forEach(b => b.setAttribute('aria-pressed', b.dataset.w === v ? 'true' : 'false')); };
    new MutationObserver(sync).observe(st, { attributes:true, attributeFilter:['data-view', 'data-st'] }); sync();
    // Talk cards in three groups
    const home = () => st.querySelector('.ax-home');
    let busy = false;
    const group = () => {
      const h = home(); if (!h || busy) return; const loose = [...h.querySelectorAll('.ax-hc')].filter(c => !c.closest('.ab-grps')); if (!loose.length) return;
      busy = true; mo.disconnect();
      const box = h.querySelector('.ax-hcards') || h;
      let wrap = h.querySelector('.ab-grps'); if (!wrap) { wrap = document.createElement('div'); wrap.className = 'ab-grps'; box.prepend(wrap); }
      GROUPS.forEach(g => { if (!wrap.querySelector('[data-g="' + g.id + '"]')) {
        const s = document.createElement('section'); s.className = 'ab-grp'; s.dataset.g = g.id; const open = ls('atlas-grp-' + g.id, g.open ? '1' : '0') === '1';
        s.innerHTML = '<button type="button" class="ab-grph" aria-expanded="' + open + '"><span>' + T(C, g.name) + '</span><b></b><i aria-hidden="true"></i></button><div class="ab-grpb"' + (open ? '' : ' hidden') + '></div>';
        wrap.appendChild(s); } });
      loose.forEach(c => { const id = String(c.dataset.axhome || '').split(':')[0]; const g = GROUPS.find(x => x.ids.includes(id)) || GROUPS[2];
        wrap.querySelector('[data-g="' + g.id + '"] .ab-grpb').appendChild(c); });
      count(); focus(); busy = false; mo.observe(h, { childList:true, subtree:true });
    };
    const count = () => st.querySelectorAll('.ab-grp').forEach(s => { const n = [...s.querySelectorAll('.ax-hc')].filter(c => !c.hidden).length; const b = s.querySelector('.ab-grph b'); if (b.textContent !== String(n)) b.textContent = n; if (s.hidden !== !n) s.hidden = !n; });   // write only on change: the watchers below call this again
    // a calm new chat: only the cards with something real today (at most 3) sit under the ask box; the rest wait in the dashboard
    const EMPTY = /nothing due|no seller follow|will show here|nothing picked yet|0 answers used|loading|shows here once|reminders show here|no goals|nothing needs you|all clear/i;
    const FOCUS = ['rems', 'deals', 'abshaky', 'abclean', 'abnudge', 'abdeals', 'one13', 'last14', 'abfind', 'abagents', 'ablimits', 'abrestore', 'abgoals'];
    const real = c => { if (!c || c.hidden) return false; const id = String(c.dataset.axhome || '').split(':')[0], t = c.textContent || '';
      if (EMPTY.test(t)) return false;
      if (id === 'rems' || id === 'deals') { const n = c.querySelector('.ax-hh b'); return !!(n && +n.textContent > 0); }
      if (id === 'abagents') return /late/i.test(t);
      if (id === 'ablimits') return [...c.querySelectorAll('.ab-ring text')].some(x => +x.textContent >= 75);
      if (id === 'abrestore') return /new|problem/i.test(t);
      if (id === 'abgoals') return [...c.querySelectorAll('.ab-ring text')].some(x => +x.textContent > 0);
      return true; };
    let fT = 0;
    const focus = () => { clearTimeout(fT); fT = setTimeout(() => {
      const h = home(), wrap = h && h.querySelector('.ab-grps'); if (!wrap) return;
      let row = wrap.querySelector('.ab-calm');
      if (!row) { row = document.createElement('div'); row.className = 'ab-calm'; wrap.prepend(row);
        const tb = document.createElement('button'); tb.type = 'button'; tb.className = 'ab-dashb'; tb.setAttribute('aria-expanded', 'false'); wrap.insertBefore(tb, row.nextSibling);
        tb.onclick = () => { const o = !st.classList.contains('ab-dash'); st.classList.toggle('ab-dash', o); tb.setAttribute('aria-expanded', o ? 'true' : 'false'); dashLab(); }; }
      const pick = FOCUS.map(id => st.querySelector('.ax-hc[data-axhome="' + id + '"]')).filter(real).slice(0, 3);
      const now = [...row.children];
      if (now.length !== pick.length || now.some((c, i) => c !== pick[i])) {
        busy = true; mo.disconnect();
        now.forEach(c => { if (!pick.includes(c)) { const id = String(c.dataset.axhome || '').split(':')[0], g = GROUPS.find(x => x.ids.includes(id)) || GROUPS[2]; wrap.querySelector('[data-g="' + g.id + '"] .ab-grpb').appendChild(c); } });
        pick.forEach(c => row.appendChild(c));
        busy = false; const hh = home(); if (hh) mo.observe(hh, { childList:true, subtree:true });
      }
      if (row.hidden !== !pick.length) row.hidden = !pick.length; count(); dashLab();
    }, 250); };
    const dashLab = () => { const tb = st.querySelector('.ab-dashb'); if (!tb) return; const n = [...st.querySelectorAll('.ab-grp .ax-hc')].filter(c => !c.hidden).length, o = st.classList.contains('ab-dash');
      const key = (o ? 1 : 0) + ':' + n + ':' + T(C, o ? 'Hide your dashboard' : 'Your dashboard'); if (tb.dataset.lab === key) return; tb.dataset.lab = key;   // rewriting the same label set off the watcher below, four times a second
      tb.innerHTML = '<span>' + T(C, o ? 'Hide your dashboard' : 'Your dashboard') + '</span><b>' + n + '</b><i aria-hidden="true"></i>'; };
    const mo = new MutationObserver(group);
    const watch = () => { const h = home(); if (!h) return false; group(); mo.observe(h, { childList:true, subtree:true }); new MutationObserver(() => { count(); focus(); }).observe(h, { attributes:true, subtree:true, attributeFilter:['hidden'] }); new MutationObserver(() => { if (!busy) focus(); }).observe(h, { characterData:true, subtree:true, childList:true }); return true; };
    if (!watch()) { const t = setInterval(() => { if (watch()) clearInterval(t); }, 400); setTimeout(() => clearInterval(t), 15000); }
    st.addEventListener('click', e => { const b = e.target.closest('.ab-grph'); if (!b) return; const s = b.closest('.ab-grp'), body = s.querySelector('.ab-grpb'), open = body.hidden;
      body.hidden = !open; b.setAttribute('aria-expanded', open ? 'true' : 'false'); lsSet('atlas-grp-' + s.dataset.g, open ? '1' : '0'); });
    document.addEventListener('click', e => { if (e.target.closest && e.target.closest('[data-act=new]')) { st.classList.remove('ab-dash'); dashLab(); } }, true);
    // the brain opens inside the Atlas page (over the main column), with the rail still there to go back
    const center = st.querySelector('.as-center');
    window.AtlasOneMount = () => { let h = st.querySelector('#abBrainHost'); if (!h) { h = document.createElement('div'); h.id = 'abBrainHost'; center.appendChild(h); } return h; };
    const brainOpen = () => !!st.querySelector('#abBrainHost #abRoot');
    const closeBrain = () => { const b = st.querySelector('#abBrainHost #ab-back'); if (b) b.click(); };
    rail.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !brainOpen()) return;
      if (b.matches('[data-abrail]')) { e.stopImmediatePropagation(); e.preventDefault(); closeBrain(); return; }
      closeBrain(); }, true);
    // full screen: the brain can fill the whole screen again, and so can the Atlas page; Esc steps back out
    const FS_IN = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
    const FS_OUT = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>';
    const docFs = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
    const goFs = el => { try { const f = el.requestFullscreen || el.webkitRequestFullscreen; if (f) { const r = f.call(el); if (r && r.catch) r.catch(() => {}); } } catch (_) {} };
    const exitFs = () => { try { if (docFs()) (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (_) {} };
    const brainFull = on2 => { const h = st.querySelector('#abBrainHost'); if (!h) return; h.classList.toggle('ab-full', on2); document.documentElement.classList.toggle('ab-noscroll', on2);
      if (on2) goFs(h); else if (document.fullscreenElement === h || document.webkitFullscreenElement === h) exitFs();
      const b = h.querySelector('.ab-fsb'); if (b) { b.innerHTML = on2 ? FS_OUT : FS_IN; b.setAttribute('aria-label', C.tr(on2 ? 'Exit full screen' : 'Full screen')); b.title = C.tr(on2 ? 'Exit full screen (Esc)' : 'Full screen'); }
      setTimeout(() => window.dispatchEvent(new Event('resize')), 80); };
    const addFsBtn = () => { const h = st.querySelector('#abBrainHost'), head = h && h.querySelector('#ab-head'); if (!head || head.querySelector('.ab-fsb')) return;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'ab-fsb'; head.insertBefore(b, head.querySelector('h1'));
      b.onclick = () => brainFull(!h.classList.contains('ab-full')); brainFull(h.classList.contains('ab-full')); };
    const onFsChange = () => { const h = st.querySelector('#abBrainHost'); if (h && h.classList.contains('ab-full') && !docFs()) brainFull(false); syncPageFs(); };
    document.addEventListener('fullscreenchange', onFsChange); document.addEventListener('webkitfullscreenchange', onFsChange);
    window.addEventListener('keydown', e => { if (e.key !== 'Escape') return; const h = st.querySelector('#abBrainHost.ab-full'); if (h) { e.stopImmediatePropagation(); e.preventDefault(); brainFull(false); } }, true);
    let pfs = null, pageFsNative = false;
    const pageFull = on2 => { document.documentElement.classList.toggle('ab-pagefs', on2); syncPageFs(); setTimeout(() => window.dispatchEvent(new Event('resize')), 80); };
    const syncPageFs = () => { if (!pfs) return; if (!docFs() && document.documentElement.classList.contains('ab-pagefs') && pageFsNative) { pageFsNative = false; document.documentElement.classList.remove('ab-pagefs'); } const f = document.documentElement.classList.contains('ab-pagefs'); pfs.innerHTML = (f ? FS_OUT : FS_IN) + '<span>' + C.tr(f ? 'Exit full screen' : 'Full screen') + '</span>'; pfs.setAttribute('aria-pressed', f ? 'true' : 'false'); };
    // the page's Full screen hides the portal's top bar so Atlas takes the whole window, and asks the browser for full screen too when it can
    if (top) {
      pfs = document.createElement('button'); pfs.type = 'button'; pfs.className = 'as-pill ab-pfs'; top.appendChild(pfs);
      pfs.onclick = () => { const html = document.documentElement;
        if (html.classList.contains('ab-pagefs')) { pageFsNative = false; html.classList.remove('ab-pagefs'); exitFs(); syncPageFs(); setTimeout(() => window.dispatchEvent(new Event('resize')), 80); return; }
        pageFull(true); if (html.requestFullscreen || html.webkitRequestFullscreen) { goFs(html); setTimeout(() => { pageFsNative = docFs(); }, 400); } };
      window.addEventListener('keydown', e => { if (e.key === 'Escape' && document.documentElement.classList.contains('ab-pagefs') && !st.querySelector('#abBrainHost.ab-full') && !brainOpen()) { pageFsNative = false; pageFull(false); } });
      syncPageFs(); }
    const brainSync = () => { const o = brainOpen(); if (o) addFsBtn(); else { const h = st.querySelector('#abBrainHost.ab-full'); if (h) { h.classList.remove('ab-full'); document.documentElement.classList.remove('ab-noscroll'); exitFs(); } } st.classList.toggle('ab-brainon', o); const bb = rail.querySelector('[data-abrail]'); if (bb) bb.setAttribute('aria-pressed', o ? 'true' : 'false'); };
    new MutationObserver(brainSync).observe(center, { childList:true, subtree:false }); setInterval(brainSync, 1500);
    // chats fold into a drawer so the page has one side column, not three; a pin keeps them open
    const chatsOpen = () => ls('atlas-chats', '0') === '1';
    const applyChats = () => { st.classList.toggle('ab-nochats', !chatsOpen()); const p = st.querySelector('.ab-pin'); if (p) { p.setAttribute('aria-pressed', chatsOpen() ? 'true' : 'false'); p.title = C.tr(chatsOpen() ? 'Fold the chat list away' : 'Keep the chat list open'); } setTimeout(() => window.dispatchEvent(new Event('resize')), 260); };
    const ch = st.querySelector('.as-chats-b');
    if (ch) { const p = document.createElement('button'); p.type = 'button'; p.className = 'as-btn ab-pin'; p.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 4h6l-1 6 3 3H7l3-3zM12 13v7"/></svg>';
      p.setAttribute('aria-label', C.tr('Keep the chat list open')); p.onclick = () => { lsSet('atlas-chats', chatsOpen() ? '0' : '1'); st.classList.remove('show-chats'); applyChats(); }; ch.prepend(p); }
    applyChats();
    if (bgOn()) bg.start(C);
  }

  // ---------- the 3D background: a slow brain of points and links in the brain's area colours
  const bg = (() => {
    let R = null, raf = 0;
    const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
    async function start(C){
      if (R) return; const st = C.el.querySelector('.as-stage'); if (!st) return;
      const phone = matchMedia('(max-width:700px)').matches || (navigator.hardwareConcurrency || 8) <= 4 || !!(navigator.connection && navigator.connection.saveData);
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!window.THREE) { try { await new Promise(r => setTimeout(r, 700)); await script('vendor/three/three.min.js?v=1'); } catch (e) { console.warn('atlas-one 3D', e); return; } }
      if (R || !bgOn()) return;
      const THREE = window.THREE, cv = document.createElement('canvas'); cv.id = 'abBg3d'; cv.setAttribute('aria-hidden', 'true'); st.prepend(cv);
      let ren; try { ren = new THREE.WebGLRenderer({ canvas:cv, alpha:true, antialias:false, powerPreference:'low-power' }); } catch (_) { cv.remove(); return; }
      ren.setPixelRatio(Math.min(window.devicePixelRatio || 1, phone ? 1 : 1.25));
      const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(45, 1, .1, 50); cam.position.set(0, 0, 3.6);
      const N = phone ? 320 : 1400, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), c3 = new THREE.Color();
      for (let i = 0; i < N; i++) {
        // two lobes of a brain: points on a squashed sphere, split down the middle
        const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = Math.sqrt(1 - u * u), fold = 1 + .05 * Math.sin(a * 9 + u * 7) * Math.sin(u * 11), k = (.95 + Math.random() * .06) * fold;
        let x = r * Math.cos(a) * 1.28 * k, y = u * .86 * k, z = r * Math.sin(a) * 1.02 * k; x += x > 0 ? .07 : -.07; if (y < -.45) { z *= .8; x *= .9; }
        pos.set([x, y, z], i * 3); c3.set(COLS[Math.floor((Math.atan2(z, x) + Math.PI) / (Math.PI * 2) * 8) % 8]); col.set([c3.r, c3.g, c3.b], i * 3);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const dot = document.createElement('canvas'); dot.width = dot.height = 32; const dx = dot.getContext('2d'), gr = dx.createRadialGradient(16, 16, 0, 16, 16, 16);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); dx.fillStyle = gr; dx.fillRect(0, 0, 32, 32);
      const pm = new THREE.PointsMaterial({ size:phone ? .07 : .06, map:new THREE.CanvasTexture(dot), vertexColors:true, transparent:true, opacity:.85, depthWrite:false, blending:THREE.AdditiveBlending });
      const brain = new THREE.Group(); brain.add(new THREE.Points(g, pm));
      let lm = null;
      if (!phone) {   // links between near points, like nerve paths
        const cell = .16, grid = new Map(), key = (x, y, z) => x + ',' + y + ',' + z, seg = [];
        for (let i = 0; i < N; i++) { const k = key(Math.floor(pos[i * 3] / cell), Math.floor(pos[i * 3 + 1] / cell), Math.floor(pos[i * 3 + 2] / cell)); (grid.get(k) || grid.set(k, []).get(k)).push(i); }
        for (let i = 0; i < N && seg.length < 3600 * 6; i++) { const cx = Math.floor(pos[i * 3] / cell), cy = Math.floor(pos[i * 3 + 1] / cell), cz = Math.floor(pos[i * 3 + 2] / cell); let n = 0;
          for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) for (const j of grid.get(key(cx + a, cy + b, cz + c)) || []) {
            if (j <= i || n > 3) continue; const d = Math.hypot(pos[i * 3] - pos[j * 3], pos[i * 3 + 1] - pos[j * 3 + 1], pos[i * 3 + 2] - pos[j * 3 + 2]);
            if (d < cell) { seg.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], pos[j * 3], pos[j * 3 + 1], pos[j * 3 + 2]); n++; } } }
        const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(seg), 3));
        lm = new THREE.LineBasicMaterial({ color:0x7db7ff, transparent:true, opacity:.22, depthWrite:false, blending:THREE.AdditiveBlending }); brain.add(new THREE.LineSegments(lg, lm));
      }
      // sparks that run between points; more of them while Atlas thinks or talks
      const S = phone ? 10 : 28, sp = new Float32Array(S * 3), sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
      const sm = new THREE.PointsMaterial({ size:phone ? .09 : .07, map:pm.map, color:0xffffff, transparent:true, opacity:.9, depthWrite:false, blending:THREE.AdditiveBlending });
      brain.add(new THREE.Points(sg, sm)); const runs = [...Array(S)].map(() => ({ a:0, b:0, t:1, v:0 }));
      brain.rotation.x = .18; brain.position.set(phone ? 0 : .55, phone ? .5 : .15, 0); scene.add(brain);
      const size = () => { const w = st.clientWidth, h = st.clientHeight; ren.setSize(w, h, false); cam.aspect = w / Math.max(1, h); cam.updateProjectionMatrix(); brain.position.x = w > 900 ? .55 : 0; };
      const ro = new ResizeObserver(size); ro.observe(st); size();
      let last = 0, heat = 0, seen = true; const fps = phone ? 20 : 30;
      const io = window.IntersectionObserver ? new IntersectionObserver(l => { seen = l[l.length - 1].isIntersecting; }) : null; if (io) io.observe(st);
      const frame = t => {
        if (!st.isConnected) { if (io) io.disconnect(); return stop(); }   // left the assistant: free the 3D layer
        raf = requestAnimationFrame(frame); if (!seen || document.hidden || t - last < 1000 / fps) return; const dt = Math.min(.1, (t - last) / 1000 || .03); last = t;
        const s = st.dataset.st, busy = s && s !== 'ready'; heat += ((busy ? 1 : 0) - heat) * Math.min(1, dt * 2);
        brain.rotation.y += dt * (.05 + heat * .35); pm.opacity = .72 + heat * .25 + Math.sin(t / 900) * .05; if (lm) lm.opacity = .18 + heat * .14;
        const live = Math.round(S * (.25 + heat * .75));
        runs.forEach((r, i) => { if (i >= live) { sp[i * 3 + 2] = 99; return; } if (r.t >= 1) { r.a = Math.random() * N | 0; r.b = (r.a + 1 + (Math.random() * 40 | 0)) % N; r.t = 0; r.v = .6 + Math.random() * 1.4; }
          r.t = Math.min(1, r.t + dt * r.v * (1 + heat)); for (let k = 0; k < 3; k++) sp[i * 3 + k] = pos[r.a * 3 + k] + (pos[r.b * 3 + k] - pos[r.a * 3 + k]) * r.t; });
        sg.attributes.position.needsUpdate = true; ren.render(scene, cam);
      };
      R = { ren, ro, cv, scene };
      if (still) { ren.render(scene, cam); return; }
      raf = requestAnimationFrame(frame);
    }
    function stop(){ cancelAnimationFrame(raf); raf = 0; if (!R) return; R.ro.disconnect(); R.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); R.ren.dispose(); R.cv.remove(); R = null; }
    return { start, stop };
  })();

  function css(){
    if (document.getElementById('abLayoutCss')) return;
    const s = document.createElement('style'); s.id = 'abLayoutCss';
    s.textContent =
      // the stage holds the 3D layer under everything
      '.as-stage.ab-one{isolation:isolate}.as-stage.ab-one>#abBg3d{position:absolute;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none;opacity:.9}' +
      '.as-stage.ab-one::after{content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;background:radial-gradient(120% 80% at 30% 100%,rgba(5,7,12,.78),rgba(5,7,12,.2) 60%,transparent)}' +
      // rail: four buttons, no Chats, Helpers, Team or Tools
      '.ab-one .as-rail .as-ni[data-act=chats],.ab-one .as-rail .as-ni[data-act=helpers],.ab-one .as-rail .as-ni[data-act=team],.ab-one .as-rail .as-ni[data-act=hub]{display:none!important}' +
      '.ab-one .as-rail{background:rgba(10,13,20,.55);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}.ab-one .as-ni[aria-pressed=true]{color:var(--ink,#eef1f6);background:rgba(125,183,255,.14);box-shadow:inset 0 0 0 1px rgba(125,183,255,.35)}' +
      // the Work bar
      '#abWorkSeg{display:flex;gap:6px;margin:0 0 12px;padding:4px;border-radius:12px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);width:max-content;max-width:100%}' +
      '#abWorkSeg[hidden]{display:none}#abWorkSeg button{border:0;background:none;color:var(--mut,#9aa3b5);font:600 13px Inter,system-ui,sans-serif;padding:7px 16px;border-radius:9px;cursor:pointer}' +
      '#abWorkSeg button[aria-pressed=true]{background:rgba(125,183,255,.16);color:var(--ink,#eef1f6)}#abWorkSeg button:focus-visible,.ab-grph:focus-visible{outline:2px solid var(--acc,#7db7ff);outline-offset:2px}' +
      '.ab-chatsb{display:none}@media (max-width:1100px){.ab-one .ab-chatsb{display:inline-flex;align-items:center;gap:6px}}' +
      // Talk: a smaller core and the cards in three groups
      '.ab-one:not(.ab-dash) .ab-grp{display:none!important}.ab-calm{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px;max-width:900px;margin:0 auto;width:100%}.ab-calm[hidden]{display:none}' +
      '.ab-dashb{justify-self:center;display:inline-flex;align-items:center;gap:8px;padding:7px 14px;border-radius:999px;border:1px solid rgba(255,255,255,.12);background:rgba(12,15,23,.55);color:var(--ink,#eef1f6);font:600 12.5px Inter,system-ui,sans-serif;cursor:pointer;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px)}' +
      '.ab-dashb b{font-weight:600;font-size:11px;padding:1px 7px;border-radius:999px;background:rgba(255,255,255,.08);color:var(--mut,#9aa3b5)}.ab-dashb i{width:7px;height:7px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:rotate(45deg);margin-top:-3px;opacity:.6}' +
      '.ab-dashb[aria-expanded=true] i{transform:rotate(-135deg);margin-top:3px}.ab-dashb:hover{border-color:rgba(125,183,255,.45)}.ab-dashb:focus-visible{outline:2px solid var(--acc,#7db7ff);outline-offset:2px}' +
      '.ab-one .ax-hcards:has(> .ab-grps){display:block}.ab-grps{display:grid;gap:12px}.ab-grp[hidden]{display:none}.ab-grph{width:100%;display:flex;align-items:center;gap:10px;background:none;border:0;padding:6px 2px;color:var(--ink,#eef1f6);font:600 12px Inter,system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase;cursor:pointer}' +
      '.ab-grph b{font:600 11px Inter,system-ui,sans-serif;letter-spacing:0;padding:1px 8px;border-radius:999px;background:rgba(255,255,255,.08);color:var(--mut,#9aa3b5)}' +
      '.ab-grph i{margin-inline-start:auto;width:9px;height:9px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:rotate(45deg);transition:transform .2s;opacity:.6}.ab-grph[aria-expanded=true] i{transform:rotate(-135deg)}' +
      '.ab-grph::before{content:"";flex:none;width:8px;height:8px;border-radius:50%;background:var(--g,#3dff8f);box-shadow:0 0 10px var(--g,#3dff8f)}.ab-grp[data-g=brain]{--g:#b06bff}.ab-grp[data-g=more]{--g:#4fb4ff}' +
      '.ab-grpb{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:10px}.ab-grpb[hidden]{display:none}' +
      '.ab-one .ax-hc{background:rgba(12,15,23,.62);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,.08);border-radius:14px;transition:border-color .2s,transform .2s}' +
      '.ab-one .ax-hc:hover{border-color:rgba(125,183,255,.4);transform:translateY(-1px)}' +
      '.ab-one form.as-comp{background:rgba(12,15,23,.72);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);box-shadow:0 10px 40px rgba(0,0,0,.45),0 0 0 1px rgba(125,183,255,.22)}' +
      '.ab-one .as-chats{background:rgba(8,10,16,.5);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)}' +
      '@media (max-width:600px){.ab-grpb,.ab-calm{grid-template-columns:1fr}.ab-one .ab-swipe{display:none}}' +
      // Dec 25: the coloured dust that orbits Atlas's face, echoed on the active rail button, the send button and the group dots
      '.ab-one .as-ni{position:relative}.ab-one .as-ni[aria-pressed=true]::after,.ab-one form.as-comp button[type=submit]::after{content:"";position:absolute;left:50%;top:50%;width:3px;height:3px;margin:-1.5px;border-radius:50%;pointer-events:none;' +
        'box-shadow:0 -22px 2px #3dff8f,19px -11px 2px #4fb4ff,19px 11px 2px #ff4fa0,0 22px 2px #ffd83d,-19px 11px 2px #b06bff,-19px -11px 2px #3fe0e0;opacity:.85;animation:abOrbit 9s linear infinite}' +
      '.ab-one form.as-comp button[type=submit]{position:relative}.ab-one form.as-comp button[type=submit]::after{box-shadow:0 -27px 2px #3dff8f,23px -13px 2px #4fb4ff,23px 13px 2px #ff4fa0,0 27px 2px #ffd83d,-23px 13px 2px #b06bff,-23px -13px 2px #3fe0e0;opacity:.6;animation-duration:14s}' +
      '.ab-one[data-st=thinking] form.as-comp button[type=submit]::after,.ab-one[data-st=talking] form.as-comp button[type=submit]::after{opacity:1;animation-duration:3s}' +
      '@keyframes abOrbit{to{transform:rotate(360deg)}}' +
      '@media (prefers-reduced-motion: reduce){.ab-one .as-ni[aria-pressed=true]::after,.ab-one form.as-comp button[type=submit]::after{animation:none}' +
      '}' +
      '@media (prefers-reduced-motion: reduce){.ab-one .ax-hc{transition:none}.ab-grph i{transition:none}}';
    document.head.appendChild(s);
    // ---------- the look: "constellation". Space Grotesk for names, a serif accent for his name, star dust and node dots instead of stock tiles
    const k = document.createElement('style'); k.id = 'abConstCss';
    const DUST = 'radial-gradient(1px 1px at 12% 22%,rgba(255,255,255,.28),transparent 60%),radial-gradient(1px 1px at 68% 14%,rgba(125,183,255,.32),transparent 60%),radial-gradient(1.2px 1.2px at 86% 72%,rgba(255,79,160,.28),transparent 60%),radial-gradient(1px 1px at 34% 84%,rgba(61,255,143,.26),transparent 60%),radial-gradient(1px 1px at 52% 48%,rgba(255,216,61,.22),transparent 60%)';
    k.textContent =
      '.ab-one{--ab-h:"Space Grotesk",Inter,system-ui,sans-serif;--ab-ink:#eef1f6;--ab-mut:#98a2b6;--ab-line:rgba(255,255,255,.08);--ab-glass:rgba(11,14,22,.6)}' +
      // greeting: his name in a soft serif, the rest in Space Grotesk
      '.ab-one .as-hello h1{font-family:var(--ab-h);font-weight:600;letter-spacing:-.02em}.ab-one .as-hello h1 em{font-family:"Instrument Serif",Georgia,serif;font-style:italic;font-weight:400;letter-spacing:0;background:linear-gradient(90deg,#3dff8f,#4fb4ff 45%,#ff4fa0);-webkit-background-clip:text;background-clip:text;color:transparent;padding-right:.08em}' +
      '.ab-one .as-lab,.ab-one .as-hello .as-lab{font-family:var(--ab-h);letter-spacing:.08em}' +
      // rail: constellation icons in the area colours, labels in Space Grotesk
      '.ab-one .as-ni svg{width:24px;height:24px;stroke-width:1.4}.ab-one .as-ni svg circle{fill:currentColor;stroke:none}.ab-one .as-ni span{font-family:var(--ab-h);font-weight:500;letter-spacing:.02em}' +
      '.ab-one .ab-ico-talk svg{color:#3dff8f}.ab-one .ab-ico-brain svg{color:#b06bff}.ab-one .ab-ico-work svg{color:#ffd83d}.ab-one .ab-ico-more svg{color:#4fb4ff}' +
      '.ab-one .as-ni:not([aria-pressed=true]) svg{opacity:.7}.ab-one .as-ni:hover svg{opacity:1;filter:drop-shadow(0 0 6px currentColor)}' +
      '.ab-one .as-rail{border-color:var(--ab-line);background-image:' + DUST + ',linear-gradient(rgba(10,13,20,.6),rgba(10,13,20,.6))}' +
      // cards become nodes: a coloured node and a fine line lead into the title, star dust in the glass
      '.ab-one .ax-hc{background-image:' + DUST + ',linear-gradient(160deg,rgba(255,255,255,.035),rgba(255,255,255,0) 40%);background-color:var(--ab-glass);border-color:var(--ab-line);padding-top:16px}' +
      '.ab-one .ax-hc .ax-hh{font-family:var(--ab-h);font-size:13.5px;font-weight:600;letter-spacing:0;text-transform:none;color:var(--ab-ink);display:flex;align-items:center;gap:8px}' +
      '.ab-one .ax-hc .ax-hh::before{content:"";flex:none;width:7px;height:7px;border-radius:50%;background:var(--node,#7db7ff);box-shadow:0 0 0 3px color-mix(in srgb,var(--node,#7db7ff) 18%,transparent),0 0 12px var(--node,#7db7ff)}' +
      '.ab-one .ax-hc .ax-hh::after{content:"";flex:1;height:1px;margin-inline-start:4px;background:linear-gradient(90deg,color-mix(in srgb,var(--node,#7db7ff) 45%,transparent),transparent)}' +
      '.ab-one .ax-hc .ax-hb{color:var(--ab-mut)}.ab-one .ax-hc .ax-hb b,.ab-one .ax-hc .ax-hh b{color:var(--ab-ink)}' +
      '.ab-one .ab-grp[data-g=today] .ax-hc,.ab-one .ab-calm .ax-hc{--node:#3dff8f}.ab-one .ab-grp[data-g=brain] .ax-hc{--node:#b06bff}.ab-one .ab-grp[data-g=more] .ax-hc{--node:#4fb4ff}' +
      '.ab-one .ax-hc[data-axhome=abshaky],.ab-one .ax-hc[data-axhome=abclean]{--node:#b06bff}.ab-one .ax-hc[data-axhome=abnudge]{--node:#3fe0e0}.ab-one .ax-hc[data-axhome=abdeals],.ab-one .ax-hc[data-axhome=deals]{--node:#ff4fa0}.ab-one .ax-hc[data-axhome=ablimits]{--node:#ffd83d}' +
      '.ab-one .ax-hc:hover{border-color:color-mix(in srgb,var(--node,#7db7ff) 45%,transparent);box-shadow:0 0 0 1px color-mix(in srgb,var(--node,#7db7ff) 20%,transparent),0 12px 40px -18px var(--node,#7db7ff)}' +
      '.ab-one .ax-hc>svg:first-child{display:none}' +
      // cards drift in one after another
      '@keyframes abRise{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}.ab-one .ab-calm .ax-hc,.ab-one.ab-dash .ab-grpb .ax-hc{animation:abRise .45s ease both}' +
      '.ab-one .ab-calm .ax-hc:nth-child(2),.ab-one .ab-grpb .ax-hc:nth-child(2){animation-delay:.06s}.ab-one .ab-calm .ax-hc:nth-child(3),.ab-one .ab-grpb .ax-hc:nth-child(3){animation-delay:.12s}.ab-one .ab-grpb .ax-hc:nth-child(n+4){animation-delay:.18s}' +
      '.ab-one .ab-grph{font-family:var(--ab-h);letter-spacing:.06em}' +
      // suggestions as small orbit chips with a coloured bead
      '.ab-one .as-sugs button,.ab-one .ax-sugs button{font-family:Inter,system-ui,sans-serif;border-style:solid!important;border-color:var(--ab-line)!important;background:var(--ab-glass);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);display:inline-flex;align-items:center;gap:8px}' +
      '.ab-one .as-sugs button::before,.ab-one .ax-sugs button::before{content:"";width:6px;height:6px;border-radius:50%;background:#4fb4ff;box-shadow:0 0 8px #4fb4ff}.ab-one .as-sugs button:nth-child(3n+2)::before{background:#ff4fa0;box-shadow:0 0 8px #ff4fa0}.ab-one .as-sugs button:nth-child(3n)::before{background:#3dff8f;box-shadow:0 0 8px #3dff8f}' +
      // segmented switches: a dark track and a glowing bead instead of a white block (settings, answer menu, Work bar)
      '.ab-one .as-seg{background:rgba(255,255,255,.035);border:1px solid var(--ab-line);padding:3px;border-radius:999px}.ab-one .as-seg button{font-family:var(--ab-h);font-weight:500;border-radius:999px;color:var(--ab-mut)}' +
      '.ab-one .as-seg button[aria-pressed=true],.ab-one .as-seg button.is-on,.ab-one .as-seg button[aria-checked=true],#abWorkSeg button[aria-pressed=true]{background:radial-gradient(120% 140% at 50% 0%,rgba(125,183,255,.32),rgba(176,107,255,.14) 60%,rgba(255,255,255,.02));color:var(--ab-ink);box-shadow:inset 0 0 0 1px rgba(125,183,255,.45),0 0 14px -4px rgba(125,183,255,.8)}' +
      '#abWorkSeg{border-radius:999px}#abWorkSeg button{font-family:var(--ab-h);border-radius:999px}' +
      // settings: groups read as constellations, a node per group and dotted lines between rows
      '.ab-one .as-sgrp{overflow:visible;background:transparent;border:0;border-left:1px solid var(--ab-line);border-radius:0;padding:4px 0 6px 22px;margin-left:8px;position:relative}' +
      '.ab-one .as-sgrp>h3{font-family:var(--ab-h);font-size:12px;letter-spacing:.14em;color:var(--ab-ink);position:relative}.ab-one .as-sgrp>h3::before{content:"";position:absolute;left:-27px;top:50%;width:9px;height:9px;margin-top:-4.5px;border-radius:50%;background:var(--node,#4fb4ff);box-shadow:0 0 12px var(--node,#4fb4ff)}' +
      '.ab-one .as-sgrp:nth-of-type(6n+1){--node:#3dff8f}.ab-one .as-sgrp:nth-of-type(6n+2){--node:#4fb4ff}.ab-one .as-sgrp:nth-of-type(6n+3){--node:#ff4fa0}.ab-one .as-sgrp:nth-of-type(6n+4){--node:#b06bff}.ab-one .as-sgrp:nth-of-type(6n+5){--node:#ffd83d}.ab-one .as-sgrp:nth-of-type(6n){--node:#3fe0e0}' +
      '.ab-one .as-srow{border-top:1px dashed rgba(255,255,255,.07);background:transparent}.ab-one .as-srow:first-of-type{border-top:0}.ab-one .as-sl b{font-family:var(--ab-h);font-weight:500}' +
      // the More menu: a floating glass sheet with each item on a node
      '.ab-one .as-moremenu{background-color:rgba(9,12,19,.86);background-image:' + DUST + ';backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);border:1px solid var(--ab-line);border-radius:16px;padding:8px;box-shadow:0 24px 60px rgba(0,0,0,.55),0 0 0 1px rgba(125,183,255,.08)}' +
      '.ab-one .as-mi{font-family:var(--ab-h);border-radius:10px;gap:12px}.ab-one .as-mi svg{padding:5px;border-radius:50%;background:rgba(125,183,255,.1);box-shadow:inset 0 0 0 1px rgba(125,183,255,.25);box-sizing:content-box;color:#7db7ff}' +
      '.ab-one .as-mi:hover{background:rgba(125,183,255,.08)}.ab-one .as-mi:hover svg{box-shadow:inset 0 0 0 1px rgba(125,183,255,.6),0 0 12px rgba(125,183,255,.5)}' +
      // the side panel on wide screens and the answer menu share the glass and dust
      '.ab-one .as-side>*{background-color:var(--ab-glass);background-image:' + DUST + ';border-color:var(--ab-line)}.ab-one .as-side h3,.ab-one .as-side h4{font-family:var(--ab-h)}' +
      '.ab-one .as-amenu,.ab-one .as-xmenu{background-color:rgba(9,12,19,.9);background-image:' + DUST + ';backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);border:1px solid var(--ab-line);border-radius:14px}' +
      '.ab-one .as-pill,.ab-one .as-btn{font-family:var(--ab-h);border-color:var(--ab-line);background:var(--ab-glass)}' +
      // chats list: the open chat carries a node
      '.ab-one .as-clist li[aria-current=true],.ab-one .as-clist .is-on{background:rgba(125,183,255,.08);box-shadow:inset 2px 0 0 #4fb4ff}.ab-one .as-chats-h h3{font-family:var(--ab-h)}' +
      // Work screen tiles (helpers, team, tools) as nodes too
      '.ab-one .ah-tile,.ab-one .ah-card,.ab-one .am-card{background-color:var(--ab-glass);background-image:' + DUST + ';border-color:var(--ab-line)!important;border-radius:14px}' +
      '.ab-one .ah-tile:hover,.ab-one .ah-card:hover,.ab-one .am-card:hover{border-color:rgba(255,216,61,.4)!important;box-shadow:0 12px 40px -18px #ffd83d}' +
      '.ab-one .ah-tile b,.ab-one .ah-card b,.ab-one .ah-gh,.ab-one .am-ch{font-family:var(--ab-h)}' +
      '.ab-one .as-ph,.ab-one .as-ph h2{font-family:var(--ab-h)}' +
      // layout: one side column (the rail), chats as a drawer unless pinned, a centred reading column, the brain inside the page
      '@media (min-width:601px){.as-stage.ab-one.ab-nochats{grid-template-columns:72px minmax(0,1fr)!important}' +
        '.ab-one.ab-nochats .as-chats{position:absolute;z-index:8;top:10px;bottom:10px;inset-inline-start:84px;width:min(320px,80vw);border:1px solid var(--ab-line);border-radius:16px;background-color:rgba(9,12,19,.9);background-image:' + DUST + ';backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);box-shadow:0 24px 70px rgba(0,0,0,.6);transform:translateX(-115%);visibility:hidden;transition:transform .25s ease,visibility 0s .25s}' +
        '.ab-one.ab-nochats.show-chats .as-chats{transform:none;visibility:visible;transition:transform .25s ease}' +
        '.ab-one.ab-nochats.show-chats .as-scrim{display:block;position:absolute;inset:0;z-index:7;background:rgba(0,0,0,.35);border:0}' +
        '.ab-one.ab-nochats .ab-chatsb{display:inline-flex;align-items:center;gap:6px}}' +
      '#abBrainHost #ab-top{overflow-x:auto;scrollbar-width:none}#abBrainHost #ab-top button{flex-shrink:0;white-space:nowrap}' +
      '#abBrainHost.ab-full{position:fixed;inset:0;z-index:2147483000;border-radius:0;border:0}#abBrainHost.ab-full>#abRoot{border-radius:0}html.ab-noscroll{overflow:hidden}' +
      '.ab-fsb{pointer-events:auto;width:36px;height:36px;border-radius:10px;display:inline-grid;place-items:center;background:rgba(255,255,255,.08)!important;color:#eef1f6;flex:0 0 auto}.ab-fsb:hover{background:rgba(255,255,255,.18)!important}' +
      'html.ab-pagefs header.p-top{display:none!important}html.ab-pagefs .as-stage.ab-one{top:0!important}' +
      '.ab-pfs{display:inline-flex;align-items:center;gap:6px}@media (max-width:600px){.ab-pfs span{display:none}}' +
      '.ab-pin[aria-pressed=true]{color:#4fb4ff;border-color:rgba(79,180,255,.5)}' +
      '.ab-one .as-center{position:relative}.ab-one .as-msgs,.ab-one .as-list,.ab-one .ax-home,.ab-one form.as-comp{max-width:980px;margin-inline:auto;width:100%}' +
      '.ab-one .as-top{max-width:1180px;margin-inline:auto;width:100%}' +
      '#abBrainHost:empty{display:none}#abBrainHost{position:absolute;inset:8px;z-index:9;border-radius:18px;overflow:hidden;border:1px solid var(--ab-line);box-shadow:0 30px 80px rgba(0,0,0,.6)}' +
      '#abBrainHost>#abRoot{position:absolute!important;inset:0!important;z-index:1!important;border-radius:18px}' +
      '@media (max-width:600px){#abBrainHost{inset:0;border-radius:0;border:0}#abBrainHost>#abRoot{border-radius:0}}' +
      '@media (prefers-reduced-motion: reduce){.ab-one .ab-calm .ax-hc,.ab-one .ab-grpb .ax-hc{animation:none}.ab-one.ab-nochats .as-chats{transition:none}}';
    document.head.appendChild(k);
  }
})();
