// Atlas "one space" layout (Dec 25 2026, preview). Turned on with /app/?one=1#assistant or More > New layout, and off the same way.
// Nothing is removed: the tabs and cards are only moved and grouped. Talk, Brain, Work and More replace seven rail buttons; Helpers,
// Team and Tools share one Work screen; the Talk cards sit in three groups (Today, Your brain, Learning and system); a light 3D brain
// drifts behind it all and speeds up while Atlas thinks. Phones get fewer points, and the background can be turned off.
(function(){
  const X = window.AtlasX; if (!X) return;
  const qs = new URLSearchParams(location.search);
  if (qs.has('one')) { try { localStorage.setItem('atlas-one', qs.get('one') === '0' ? '0' : '1'); } catch (_) {} }
  const ls = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (_) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} };
  const on = () => ls('atlas-one', '0') === '1';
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

  X.hook('init', C => { try { menu(C); } catch (_) {} if (on()) { try { apply(C); } catch (e) { console.warn('atlas-one', e); } } });

  // More menu and Ctrl K: switch layouts (a reload keeps it simple and safe) and the 3D background
  function menu(C){
    const m = C.el && C.el.querySelector('#asMoreMenu'); if (!m || m.querySelector('[data-abone]')) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'as-mi'; b.dataset.abone = '1';
    b.innerHTML = ICON_WORK + '<span>' + T(C, on() ? 'Back to the classic layout' : 'Try the new layout') + '</span>';
    b.onclick = () => { lsSet('atlas-one', on() ? '0' : '1'); location.reload(); };
    m.appendChild(b);
    if (on()) {
      const g = document.createElement('button'); g.type = 'button'; g.className = 'as-mi'; g.dataset.abbg = '1';
      const lab = () => '<span>' + T(C, bgOn() ? 'Turn off the 3D background' : 'Turn on the 3D background') + '</span>';
      g.innerHTML = ICON_WORK + lab();
      g.onclick = () => { lsSet('atlas-bg', bgOn() ? '0' : '1'); g.innerHTML = ICON_WORK + lab(); bgOn() ? bg.start(C) : bg.stop(); };
      m.appendChild(g);
    }
  }
  X.addCommand({ lab:'Layout: try the new layout or go back to the classic one', group:'Look', run:() => { lsSet('atlas-one', on() ? '0' : '1'); location.reload(); } });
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
      count(); busy = false; mo.observe(h, { childList:true, subtree:true });
    };
    const count = () => st.querySelectorAll('.ab-grp').forEach(s => { const n = [...s.querySelectorAll('.ax-hc')].filter(c => !c.hidden).length; s.querySelector('.ab-grph b').textContent = n; s.hidden = !n; });
    const mo = new MutationObserver(group);
    const watch = () => { const h = home(); if (!h) return false; group(); mo.observe(h, { childList:true, subtree:true }); new MutationObserver(count).observe(h, { attributes:true, subtree:true, attributeFilter:['hidden'] }); return true; };
    if (!watch()) { const t = setInterval(() => { if (watch()) clearInterval(t); }, 400); setTimeout(() => clearInterval(t), 15000); }
    st.addEventListener('click', e => { const b = e.target.closest('.ab-grph'); if (!b) return; const s = b.closest('.ab-grp'), body = s.querySelector('.ab-grpb'), open = body.hidden;
      body.hidden = !open; b.setAttribute('aria-expanded', open ? 'true' : 'false'); lsSet('atlas-grp-' + s.dataset.g, open ? '1' : '0'); });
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
      let last = 0, heat = 0; const fps = phone ? 20 : 30;
      const frame = t => {
        raf = requestAnimationFrame(frame); if (document.hidden || t - last < 1000 / fps) return; const dt = Math.min(.1, (t - last) / 1000 || .03); last = t;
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
      '.as-stage.ab-one{position:relative;isolation:isolate}.as-stage.ab-one>#abBg3d{position:absolute;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none;opacity:.9}' +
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
      '.ab-one[data-view=talk] .as-coreband{transform:scale(.78);margin:-18px 0 -22px}' +
      '.ab-one .ax-hcards:has(> .ab-grps){display:block}.ab-grps{display:grid;gap:12px}.ab-grp[hidden]{display:none}.ab-grph{width:100%;display:flex;align-items:center;gap:10px;background:none;border:0;padding:6px 2px;color:var(--ink,#eef1f6);font:600 12px Inter,system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase;cursor:pointer}' +
      '.ab-grph b{font:600 11px Inter,system-ui,sans-serif;letter-spacing:0;padding:1px 8px;border-radius:999px;background:rgba(255,255,255,.08);color:var(--mut,#9aa3b5)}' +
      '.ab-grph i{margin-inline-start:auto;width:9px;height:9px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:rotate(45deg);transition:transform .2s;opacity:.6}.ab-grph[aria-expanded=true] i{transform:rotate(-135deg)}' +
      '.ab-grph::before{content:"";flex:none;width:8px;height:8px;border-radius:50%;background:var(--g,#3dff8f);box-shadow:0 0 10px var(--g,#3dff8f)}.ab-grp[data-g=brain]{--g:#b06bff}.ab-grp[data-g=more]{--g:#4fb4ff}' +
      '.ab-grpb{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:10px}.ab-grpb[hidden]{display:none}' +
      '.ab-one .ax-hc{background:rgba(12,15,23,.62);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,.08);border-radius:14px;transition:border-color .2s,transform .2s}' +
      '.ab-one .ax-hc:hover{border-color:rgba(125,183,255,.4);transform:translateY(-1px)}' +
      '.ab-one form.as-comp{background:rgba(12,15,23,.72);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);box-shadow:0 10px 40px rgba(0,0,0,.45),0 0 0 1px rgba(125,183,255,.22)}' +
      '.ab-one .as-chats{background:rgba(8,10,16,.5);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)}' +
      '@media (max-width:600px){.ab-grpb{grid-template-columns:1fr}.ab-one[data-view=talk] .as-coreband{transform:scale(.8);margin:-12px 0 -8px}}' +
      '@media (prefers-reduced-motion: reduce){.ab-one .ax-hc{transition:none}.ab-grph i{transition:none}}';
    document.head.appendChild(s);
  }
})();
