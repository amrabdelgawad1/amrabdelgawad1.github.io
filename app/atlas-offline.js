// Atlas offline brain (Dec 24 2026, checklist 660 and "Atlas offline mode"). Off until Amr turns it on: "offline brain on"
// downloads a small model (Qwen2.5 0.5B, about 300 MB) once into this browser. After that, when Atlas's server can't be
// reached (no internet, or the server is down), simple questions are answered on this device, and the answer says so.
// "offline brain off" removes the model again; "offline brain" shows where it stands. Needs a browser with WebGPU.
(function(){
  'use strict';
  const KEY = 'ax-offline', MODELS = ['Qwen2.5-0.5B-Instruct-q4f16_1-MLC', 'Qwen2.5-0.5B-Instruct-q4f32_1-MLC'];
  const SYSTEM = 'You are Atlas, Amr\'s assistant, running offline on his device with a small model. Answer briefly and plainly. ' +
    'You cannot see his portal, email, calendar or the internet right now. For anything that needs them, say it has to wait until he is back online.';
  let engine = null, loading = null, pct = 0, err = '';
  const on = () => { try { return localStorage.getItem(KEY) === '1'; } catch (_) { return false; } };
  const setOn = v => { try { v ? localStorage.setItem(KEY, '1') : localStorage.removeItem(KEY); } catch (_) {} };
  const hasGpu = () => !!(navigator.gpu);
  async function pickModel(){
    try { const a = await navigator.gpu.requestAdapter(); return a && a.features && a.features.has('shader-f16') ? MODELS[0] : MODELS[1]; } catch (_) { return MODELS[1]; }
  }
  async function load(onPct){
    if (engine) return engine;
    if (loading) return loading;
    loading = (async () => {
      const lib = await import('/app/vendor/web-llm-0.2.89.js');
      const model = await pickModel();
      const e = await lib.CreateWebWorkerMLCEngine(new Worker(new URL('/app/atlas-offline-worker.js', location.origin), { type:'module' }), model, {
        initProgressCallback: r => { pct = Math.round((r.progress || 0) * 100); if (onPct) onPct(pct, r.text || ''); },
      });
      engine = e; err = ''; return e;
    })().catch(e => { err = String(e && e.message || e).slice(0, 160); loading = null; throw e; });
    return loading;
  }
  async function remove(){
    try { if (engine) await engine.unload(); } catch (_) {}
    engine = null; loading = null; pct = 0;
    try { const lib = await import('/app/vendor/web-llm-0.2.89.js'); for (const m of MODELS) { await lib.deleteModelAllInfoInCache(m).catch(() => {}); } } catch (_) {}
  }
  async function cached(){
    try { const lib = await import('/app/vendor/web-llm-0.2.89.js'); for (const m of MODELS) if (await lib.hasModelInCache(m)) return true; } catch (_) {}
    return false;
  }
  // history: [{ role, content }]; onText gets each piece as it comes
  async function answer(history, onText){
    const e = await load();
    const msgs = [{ role:'system', content:SYSTEM }, ...history.slice(-8).map(m => ({ role:m.role, content:String(m.content || '').slice(0, 4000) }))];
    const chunks = await e.chat.completions.create({ messages:msgs, stream:true, max_tokens:600, temperature:0.4 });
    let text = '';
    for await (const c of chunks) { const p = c.choices && c.choices[0] && c.choices[0].delta && c.choices[0].delta.content; if (p) { text += p; await onText(p); } }
    return text;
  }
  window.AtlasOffline = {
    on, ready: () => on() && hasGpu(), answer, load, remove, cached,
    status: () => ({ on:on(), gpu:hasGpu(), loaded:!!engine, pct, err }),
  };
  // If it was turned on before, warm it up in the background once Atlas opens, from this browser's copy
  if (on() && hasGpu()) cached().then(c => { if (c) load().catch(() => {}); });

  // Commands, answered right here in the page (they work offline too)
  const X = window.AtlasX;
  if (!X || !X.hook) return;
  const CMD = /^(?:turn |switch )?offline (?:brain|mode)(?:\s+(on|off|status))?[.!?]*$/i;
  X.hook('intercept', (text, hasFiles, C) => {
    const m = CMD.exec(String(text || '').trim()); if (!m || !C) return false;
    const tr = C.tr || (s => s), say = t => { C.S.msgs.push({ role:'user', content:text, at:new Date().toISOString() }); const a = { role:'assistant', content:t, at:new Date().toISOString(), model:'Atlas (in this browser)' }; C.S.msgs.push(a); C.drawMsgs(); return a; };
    const what = (m[1] || 'status').toLowerCase();
    if (!hasGpu()) { say(tr('This browser can\'t run the offline brain. It needs WebGPU, which recent Chrome on Android and computers has.')); return true; }
    if (what === 'off') { setOn(false); remove().then(() => {}); say(tr('Offline brain is off, and its model is removed from this browser.')); return true; }
    if (what === 'status') {
      const s = window.AtlasOffline.status();
      say(s.on ? (s.loaded ? tr('Offline brain is on and ready. When Atlas can\'t reach its server, it answers simple questions on this device.') : tr('Offline brain is on. Its model loads in the background.') + (s.err ? ' ' + s.err : ''))
        : tr('Offline brain is off. Say "offline brain on" to download a small model (about 300 MB, once) so Atlas can answer simple questions without internet.'));
      return true;
    }
    setOn(true);
    const a = say(tr('Downloading the offline brain into this browser (about 300 MB, once). Keep Atlas open; you can keep using it meanwhile.'));
    load((p) => { a.content = tr('Downloading the offline brain') + ': ' + p + '%'; if (C.S.msgs.includes(a)) C.drawMsgs(); })
      .then(() => { a.content = tr('Offline brain is ready. When Atlas can\'t reach its server, it answers simple questions on this device.'); if (C.S.msgs.includes(a)) C.drawMsgs(); })
      .catch(e => { setOn(false); a.content = tr('The offline brain couldn\'t load in this browser') + ': ' + String(e && e.message || e).slice(0, 140); if (C.S.msgs.includes(a)) C.drawMsgs(); });
    return true;
  });
})();
