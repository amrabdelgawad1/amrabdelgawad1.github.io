// Small live brain for the left side of Atlas's Talk screen (Dec 24 2026). The same brain shape and area colours as the
// full brain view (atlas-brain.js), drawn as a few thousand glowing dots that turn slowly. It reads nothing and saves
// nothing: assistant-brain.js passes in how many things Atlas keeps in each area, and a click opens the full view.
// Needs three.js (vendor/three/three.min.js), which assistant-brain.js loads first. Draws only while it is on screen.
(function () {
  'use strict';
  const AB = window.AtlasBrain = window.AtlasBrain || {};
  const COL = ['#3dff8f', '#4fb4ff', '#ff4fa0', '#b06bff', '#3fe0e0', '#ffd83d', '#ff6a4a', '#b8f03a'];

  AB.mini = function (host, opt) {
    opt = opt || {};
    const THREE = window.THREE; if (!THREE || !host) return null;
    let rdr; try { rdr = new THREE.WebGLRenderer({ antialias:false, alpha:true, powerPreference:'low-power' }); } catch (_) { return null; }
    const cv = rdr.domElement; cv.className = 'ab-minigl'; host.appendChild(cv);
    rdr.setClearColor(0x000000, 0);

    // ---------- the brain shape (same maths as the full view, fewer dots) ----------
    let seed = 29; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647, G = () => Math.sqrt(-2 * Math.log(R() + 1e-9)) * Math.cos(6.2832 * R());
    const nz = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, rnd = () => nz([G(), G(), G()]);
    const SEA = [[.05, .5, .86], [-.78, .05, .6], [.78, .1, .6], [.8, .35, -.45], [-.15, .98, -.05], [-.82, .3, -.45], [.35, -.78, .35], [0, -.15, -1]].map(nz);
    const gyr = (n, f, w) => { const a = n[0] * f + w * Math.sin(n[1] * 4.1 + n[2] * 2.3), b = n[1] * f + w * Math.sin(n[2] * 3.7 + n[0] * 2.9 + 1), c = n[2] * f + w * Math.sin(n[0] * 4.3 + n[1] * 2.1 + 2);
      return Math.sin(a) * Math.cos(b) + Math.sin(b) * Math.cos(c) + Math.sin(c) * Math.cos(a); };
    function onLine(f, w, lv){ let n = rnd(); for (let i = 0; i < 6; i++) { const e = .002, v = gyr(n, f, w) - lv, g = [0, 1, 2].map(j => { const m = n.slice(); m[j] += e; return (gyr(m, f, w) - lv - v) / e; }), d = g[0] * n[0] + g[1] * n[1] + g[2] * n[2];
      const t = g.map((q, j) => q - d * n[j]), l = t[0] ** 2 + t[1] ** 2 + t[2] ** 2 + .4; n = nz(n.map((q, j) => q - t[j] * Math.max(-.12, Math.min(.12, v / l)))); } return n; }
    const bump = (n, c, s) => Math.exp(-((n[0] - c[0]) ** 2 + (n[1] - c[1]) ** 2 + (n[2] - c[2]) ** 2) / s);
    function cortex(n, lift){
      const ax = [Math.abs(n[0]), n[1], n[2]];
      const r = 1 + lift + .13 * bump(ax, [.75, -.5, .35], .16) - .13 * bump(ax, [.7, -.12, .65], .03) - .1 * bump(ax, [0, 1, 0], .02) + .05 * bump(ax, [.2, .1, 1], .3);
      let x = n[0] * .8 * r; const y = n[1] * (n[1] < 0 ? .66 : .84) * r, z = n[2] * 1.04 * r;
      x += (x < 0 ? -1 : 1) * .075; return [x, y + .1, z]; }
    function cereb(){
      const sd = R() < .5 ? -1 : 1, ax = nz([sd * .22, .5, .84]), n = rnd();
      const d = n[0] * ax[0] + n[1] * ax[1] + n[2] * ax[2], pp = nz([n[0] - d * ax[0], n[1] - d * ax[1], n[2] - d * ax[2]]);
      const step = Math.PI / 30, pq = Math.round(Math.acos(Math.max(-1, Math.min(1, d))) / step) * step;
      if (pq < .95) return null;
      const m = [ax[0] * Math.cos(pq) + pp[0] * Math.sin(pq), ax[1] * Math.cos(pq) + pp[1] * Math.sin(pq), ax[2] * Math.cos(pq) + pp[2] * Math.sin(pq)];
      if (m[1] > .55) return null;
      let ex = m[0] * .27; if (m[0] * sd < 0) ex *= .7;
      return [sd * .255 + ex, -.45 + m[1] * .165, -.57 + m[2] * .31]; }
    function stem(){ const t = R(), a = Math.round(R() * 18) * (6.2832 / 18), pons = Math.exp(-(((t - .22) / .16) ** 2)), r = .07 + .055 * pons;
      return [r * Math.cos(a) * 1.15, -.26 - t * .72, -.17 - t * .16 + .04 * pons + r * Math.sin(a)]; }
    function pt(){
      const u = R();
      if (u < .12) { const q = cereb(); if (q) { q.dim = 1; return q; } return pt(); }
      if (u < .14) { const q = stem(); q.dim = 1; return q; }
      const n = onLine(8.2, 1.5, R() < .2 ? (R() < .5 ? -.75 : .75) : 0);
      if (R() > .35 + .65 * Math.max(0, .5 + .7 * gyr(n, 2.6, .8))) return pt();
      const q = cortex(n, -.015 + G() * .006); q.n = n; return q; }

    // how many things each area holds: more things, a brighter area with more lit dots
    const cnt = (opt.counts || []).slice(0, 8); while (cnt.length < 8) cnt.push(0);
    const most = Math.max(1, ...cnt.map(c => Math.log10(1 + c)));
    const N = opt.dots || 4200, pos = new Float32Array(N * 3), tint = new Float32Array(N * 3), size = new Float32Array(N), ph = new Float32Array(N);
    const cols = COL.map(h => new THREE.Color(h)), dimc = new THREE.Color('#8a93a8');
    for (let i = 0; i < N; i++) {
      const q = pt(); pos.set(q, i * 3);
      let c = dimc, s = 2.4 + R() * 1.8;
      if (!q.dim) {
        const n = nz(q); let best = 0, bd = -9;
        SEA.forEach((v, k) => { const d = n[0] * v[0] + n[1] * v[1] + n[2] * v[2]; if (d > bd) { bd = d; best = k; } });
        const w = Math.log10(1 + cnt[best]) / most;
        c = cols[best];
        if (R() < .04 + .08 * w) s = 5.5 + R() * 4 * (.5 + w);          // a lit "thing Atlas keeps"
      }
      tint.set([c.r, c.g, c.b], i * 3); size[i] = s; ph[i] = R() * 6.2832;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('tint', new THREE.BufferAttribute(tint, 3));
    geo.setAttribute('size', new THREE.BufferAttribute(size, 1));
    geo.setAttribute('ph', new THREE.BufferAttribute(ph, 1));
    const U = { t:{ value:0 }, px:{ value:1 } };
    const mat = new THREE.ShaderMaterial({ uniforms:U, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
      vertexShader:'attribute vec3 tint;attribute float size;attribute float ph;uniform float t;uniform float px;varying vec3 vc;varying float va;' +
        'void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;float tw=.75+.25*sin(t*1.3+ph);' +
        'float fr=clamp((mv.z+4.6)/1.6,.35,1.);vc=tint;va=fr*tw*(size>5.?1.:.8);gl_PointSize=size*px*(2.6/-mv.z);}',
      fragmentShader:'varying vec3 vc;varying float va;void main(){vec2 d=gl_PointCoord-.5;float r=length(d);if(r>.5)discard;' +
        'float a=smoothstep(.5,.0,r);a=a*a;gl_FragColor=vec4(vc*(.8+1.*a),min(1.,a*va*1.3));}' });
    const pts = new THREE.Points(geo, mat), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, .1, 20);
    pts.rotation.x = .12; scene.add(pts); cam.position.set(0, 0, 3.75);

    let w = 0, h = 0, raf = 0, seen = true, dead = false, last = performance.now(), yaw = -.6, hover = 0;
    function fit(){ const r = host.getBoundingClientRect(); const nw = Math.max(1, Math.round(r.width)), nh = Math.max(1, Math.round(r.height)); if (nw === w && nh === h) return;
      w = nw; h = nh; const dpr = Math.min(2, devicePixelRatio || 1); rdr.setPixelRatio(dpr); rdr.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); U.px.value = dpr * Math.min(w, h) / 230; }
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    function frame(now){
      raf = 0; if (dead) return;
      const dt = Math.min(.05, (now - last) / 1000); last = now; fit();
      if (!still) yaw += dt * (.16 + hover * .5); U.t.value = now / 1000;
      pts.rotation.y = yaw; rdr.render(scene, cam);
      if (seen && !document.hidden && !still) raf = requestAnimationFrame(frame);
    }
    const go = () => { if (!raf && !dead) raf = requestAnimationFrame(frame); };
    const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => { seen = es.some(e => e.isIntersecting); if (seen) go(); }) : null; if (io) io.observe(host);
    const vis = () => { if (!document.hidden) go(); }; document.addEventListener('visibilitychange', vis);
    const enter = () => { hover = 1; go(); }, leave = () => { hover = 0; };
    host.addEventListener('pointerenter', enter); host.addEventListener('pointerleave', leave);
    go();
    return { close(){ dead = true; if (raf) cancelAnimationFrame(raf); if (io) io.disconnect(); document.removeEventListener('visibilitychange', vis);
      host.removeEventListener('pointerenter', enter); host.removeEventListener('pointerleave', leave); geo.dispose(); mat.dispose(); rdr.dispose(); cv.remove(); },
      kick: go };
  };
})();
