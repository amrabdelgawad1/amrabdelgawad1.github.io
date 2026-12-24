// Lane 7 batch 19: #scriptbuilder (Amr). Builds a call script from the lines callers said in the best scored practice calls.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner, card, empty, failed, f, opt, page } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const SECTIONS = [['open', 'Opening'], ['ask', 'Questions'], ['push', 'Handling pushback'], ['close', 'Close']];
  const PUSH = /\b(not interested|no thanks|too (low|high|much|expensive)|think about|call (me )?(back|later)|busy|already|how did you get|scam|not selling|not sure|don'?t (want|need|trust))\b|مش مهتم|غير مهتم|غالي|مشغول|أفكر|هفكر/i;
  const CSS = '.l7s label.l7s-line{ display:flex; gap:10px; align-items:flex-start; padding:8px 0; min-height:40px; overflow-wrap:anywhere; } .l7s .l7s-line input{ flex:none; width:20px; height:20px; min-height:0; } .l7s-line small{ display:block; opacity:.75; } .l7s textarea{ width:100%; box-sizing:border-box; }';
  // Pure: the winning lines of each part of a call, best calls first, each sentence once.
  function pick(calls){
    const out = { open:[], ask:[], push:[], close:[] }, seen = new Set();
    const add = (k, t, c) => {
      t = String(t || '').trim(); const id = t.toLowerCase().replace(/\s+/g, ' ');
      if (t.length < 12 || seen.has(id) || out[k].length >= 12) return;
      seen.add(id); out[k].push({ t, total:c.total, title:c.scenario_title });
    };
    calls.slice().sort((a, b) => b.total - a.total).forEach(c => {
      const lines = Array.isArray(c.transcript) ? c.transcript : [], rep = lines.filter(l => l && l.r === 'rep');
      if (!rep.length) return;
      add('open', rep[0].t, c);
      if (rep.length > 1) add('close', rep[rep.length - 1].t, c);
      lines.forEach((l, i) => {
        if (!l || l.r !== 'rep' || l === rep[0] || l === rep[rep.length - 1]) return;
        const before = lines[i - 1];
        if (before && before.r !== 'rep' && PUSH.test(before.t || '')) add('push', l.t, c);
        else if (/[?؟]\s*$/.test(l.t || '')) add('ask', l.t, c);
      });
    });
    return out;
  }
  window.L7B19 = { pick };
  const S = { scen:'', min:35 };
  V.scriptbuilder = { title:'Script builder', sec:'owner', async open(el, ok){
    const body = page(el, 'Scoring', 'Script builder', 'Pick the best lines from high scoring practice calls and copy them as one script.');
    body.classList.add('l7s');
    if (!isOwner()) { body.innerHTML = card('Script builder', '', empty('This page is Amr’s.')); return; }
    const r = await safe(T().db.from('roleplay_sessions').select('scenario_title,total,transcript,created_at').gte('total', S.min).order('total', { ascending:false }).limit(200));
    if (ok && !ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    const all = r.data || [], names = [...new Set(all.map(c => c.scenario_title).filter(Boolean))].sort();
    if (!names.includes(S.scen)) S.scen = '';
    const lines = pick(S.scen ? all.filter(c => c.scenario_title === S.scen) : all);
    const any = SECTIONS.some(([k]) => lines[k].length);
    body.innerHTML = '<style>' + CSS + '</style><div class="px-form">' +
      f('Scenario', '<select data-scen>' + [['', 'All scenarios']].concat(names.map(n => [n, n])).map(([v, l]) => opt(v, l, v === S.scen)).join('') + '</select>') +
      f('Lowest total score', '<select data-min>' + [25, 30, 35, 40, 45].map(n => opt(n, String(n), n === S.min)).join('') + '</select>') + '</div>' +
      (any ? SECTIONS.filter(([k]) => lines[k].length).map(([k, label]) => card(label, '', lines[k].map(x => '<label class="l7s-line"><input type="checkbox" data-k="' + k + '"><span><span dir="auto">' + esc(x.t) + '</span><small dir="auto">' + esc(x.title + ' · ' + x.total) + '</small></span></label>').join(''))).join('') +
        card('Your script', '', '<textarea data-out rows="12" aria-label="Your script" dir="auto"></textarea><p><button type="button" class="p-btn" data-copy>Copy script</button></p><p role="status" data-msg></p>')
        : card('No lines yet', '', empty('No practice calls reach this score yet. Choose a lower score.')));
    const again = () => V.scriptbuilder.open(el, ok);
    body.querySelector('[data-scen]').onchange = e => { S.scen = e.target.value; again(); };
    body.querySelector('[data-min]').onchange = e => { S.min = +e.target.value; again(); };
    const out = body.querySelector('[data-out]'); if (!out) return;
    body.onchange = e => {
      if (!e.target.matches('input[data-k]')) return;
      out.value = SECTIONS.map(([k, label]) => {
        const picked = [...body.querySelectorAll('input[data-k="' + k + '"]:checked')].map(i => i.parentNode.querySelector('[dir]').textContent);
        return picked.length ? label + '\n' + picked.join('\n') : '';
      }).filter(Boolean).join('\n\n');
    };
    body.querySelector('[data-copy]').onclick = async () => {
      const msg = body.querySelector('[data-msg]');
      if (!out.value.trim()) { msg.textContent = 'Tick at least one line first.'; return; }
      try { await navigator.clipboard.writeText(out.value); msg.textContent = 'Copied.'; }
      catch (e) { out.select(); msg.textContent = 'Press copy on your keyboard.'; }
    };
  } };
})();
