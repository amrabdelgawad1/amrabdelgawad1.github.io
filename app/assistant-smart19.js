// Atlas 6.5, page side (Dec 22 2026): pronunciation coach with your recorded clips.
// Ctrl K, "Pronunciation coach": pick a calling line, press Record, read it, press Stop. Atlas writes down what it heard
// (free Whisper through the same door as call transcripts) and shows the words that came through and the ones that didn't,
// with a score. Your clip stays on this page to play back; only the score and date are kept on this device.
// Loaded after assistant-smart18.js and before assistant.js.
(function () {
  'use strict';
  const X = window.AtlasX; if (!X) return;
  const T = (C, s) => C.esc(C.tr(s));
  (function(){
    const L = window.AppLang; if (!L || !L.AR) return;
    Object.assign(L.AR, Object.assign({ 'Pronunciation coach':'مدرب النطق', 'Record':'سجّل', 'Stop':'إيقاف', 'Listening…':'جارٍ الاستماع…', 'Checking…':'جارٍ الفحص…',
      'Play my clip':'شغّل تسجيلي', 'Next line':'الجملة التالية', 'Your own line':'جملتك الخاصة', 'Atlas heard':'سمع أطلس', 'Words to practise':'كلمات للتدريب',
      'All words came through clearly.':'كل الكلمات وصلت بوضوح.', 'Your scores':'درجاتك', 'Read this line out loud:':'اقرأ هذه الجملة بصوت عالٍ:',
      'The microphone is blocked. Allow it in your browser, then try again.':'الميكروفون محجوب. اسمح به في المتصفح ثم حاول مرة أخرى.',
      'Pronunciation coach: read a calling line and see what came through':'مدرب النطق: اقرأ جملة مكالمة وشاهد ما وصل' }, L.AR));
  })();

  const LINES = [
    'Hi, this is Kyle. I am calling about the property on Maple Street. Is this the owner?',
    'I work with a local investor who buys houses as they are, with no repairs and no fees.',
    'What has you thinking about selling the property right now?',
    'If we could agree on a fair number, how soon would you want to close?',
    'Totally understand. Can I ask what price would make this worth it for you?',
    'Thank you for your time. I will send the offer over by email this afternoon.',
    'Would Thursday at three o\'clock work for a quick walk-through?',
    'The comparable sales nearby show a range, so let me walk you through the numbers.',
  ];
  const norm = s => String(s || '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(Boolean);
  // words of the line that the transcript has, in order (longest common subsequence), so a missed word shows as missed
  function compare(target, heard){
    const a = norm(target), b = norm(heard), n = a.length, m = b.length;
    const L = Array.from({ length:n + 1 }, () => new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const ok = new Array(n).fill(false); let i = 0, j = 0;
    while (i < n && j < m) { if (a[i] === b[j]) { ok[i] = true; i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++; }
    return { words:a.map((w, k) => ({ w, ok:ok[k] })), score:n ? Math.round(ok.filter(Boolean).length / n * 100) : 0 };
  }
  window.AtlasPron = { compare };
  const P = { k:0, own:'', rec:null, chunks:[], url:'', busy:false, res:null, err:'', heard:'' };
  const hist = () => { try { return JSON.parse(localStorage.getItem('ax-pron') || '[]'); } catch (_) { return []; } };
  const line = () => P.own.trim() || LINES[P.k % LINES.length];

  function draw(panel, C){
    const h = hist().slice(-8).reverse();
    panel.innerHTML = '<section class="as-grp"><h3>' + T(C, 'Pronunciation coach') + '</h3>' +
      '<div class="sm13-card"><p>' + T(C, 'Read this line out loud:') + '</p><p style="font-size:1.15em"><b>' + C.esc(line()) + '</b></p>' +
      '<label>' + T(C, 'Your own line') + ' <input id="sm19Own" class="as-in" style="width:100%" value="' + C.esc(P.own) + '"></label> ' +
      '<p>' + (P.rec ? '<button type="button" class="as-btn as-go" data-sm19="stop">' + T(C, 'Stop') + '</button> <span>' + T(C, 'Listening…') + '</span>'
        : '<button type="button" class="as-btn as-go" data-sm19="rec"' + (P.busy ? ' disabled' : '') + '>' + T(C, P.busy ? 'Checking…' : 'Record') + '</button> <button type="button" class="as-btn" data-sm19="next">' + T(C, 'Next line') + '</button>') +
        (P.url ? ' <audio controls src="' + C.esc(P.url) + '" style="vertical-align:middle;height:2rem"></audio>' : '') + '</p>' +
      (P.err ? '<p class="as-err">' + C.esc(P.err) + '</p>' : '') + '</div>' +
      (P.res ? '<div class="sm13-card"><h4>' + P.res.score + ' / 100</h4><p>' + P.res.words.map(x => x.ok ? C.esc(x.w) : '<mark>' + C.esc(x.w) + '</mark>').join(' ') + '</p>' +
        '<p class="as-none">' + T(C, 'Atlas heard') + ': ' + C.esc(P.heard) + '</p>' +
        (P.res.words.some(x => !x.ok) ? '<p>' + T(C, 'Words to practise') + ': <b>' + C.esc([...new Set(P.res.words.filter(x => !x.ok).map(x => x.w))].join(', ')) + '</b></p>' : '<p>' + T(C, 'All words came through clearly.') + '</p>') + '</div>' : '') +
      (h.length ? '<div class="sm13-card"><h4>' + T(C, 'Your scores') + '</h4><ul style="list-style:none;padding:0">' + h.map(x => '<li>' + C.esc(x.d) + ': <b>' + x.s + '</b> · ' + C.esc(x.l.slice(0, 60)) + '</li>').join('') + '</ul></div>' : '') + '</section>';
  }
  X.addView('x-pron', { title:'Pronunciation coach', draw });
  X.addCommand({ lab:'Pronunciation coach: read a calling line and see what came through', group:'Go', run:() => { const C = X.ctx(); if (C) C.setView('x-pron'); } });

  async function send(C, blob){
    const tk = await C.token();
    const r = await fetch(C.API + '/helpers/transcribe', { method:'POST', headers:{ Authorization:'Bearer ' + tk, 'x-file-name':'pronunciation.webm', 'x-file-type':blob.type || 'audio/webm' }, body:blob }).catch(() => null);
    if (!r) throw new Error(C.tr('Atlas couldn’t be reached. Check your internet, then try again.'));
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(C.tr(String(j.error || 'That didn’t work. Try again in a minute.')));
    return String(j.text || '');
  }
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-sm19]'); if (!b) return;
    const C = X.ctx && X.ctx(); if (!C) return;
    const redraw = () => { if (C.S.view === 'x-pron') draw(C.panel, C); };
    const own = document.getElementById('sm19Own'); if (own) P.own = own.value;
    const act = b.dataset.sm19;
    if (act === 'next') { P.k++; P.own = ''; P.res = null; P.heard = ''; P.err = ''; redraw(); return; }
    if (act === 'rec') {
      P.err = ''; P.res = null;
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio:true });
        P.chunks = []; P.rec = new MediaRecorder(stream);
        P.rec.ondataavailable = ev => { if (ev.data && ev.data.size) P.chunks.push(ev.data); };
        P.rec.onstop = async () => {
          stream.getTracks().forEach(t => t.stop());
          const blob = new Blob(P.chunks, { type:P.chunks[0] ? P.chunks[0].type : 'audio/webm' });
          if (P.url) URL.revokeObjectURL(P.url);
          P.url = URL.createObjectURL(blob); P.rec = null; P.busy = true; redraw();
          try {
            P.heard = await send(C, blob); P.res = compare(line(), P.heard);
            const hs = hist(); hs.push({ d:new Date().toLocaleDateString(), s:P.res.score, l:line() });
            try { localStorage.setItem('ax-pron', JSON.stringify(hs.slice(-60))); } catch (_) {}
          } catch (er) { P.err = er.message; }
          P.busy = false; redraw();
        };
        P.rec.start(); redraw();
      } catch (_) { P.rec = null; P.err = C.tr('The microphone is blocked. Allow it in your browser, then try again.'); redraw(); }
      return;
    }
    if (act === 'stop' && P.rec) P.rec.stop();
  });
})();
