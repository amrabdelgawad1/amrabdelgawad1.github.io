// Plan A4 (free version): the lesson helper finds the parts of the course that answer a learner's question.
// No AI service and no cost: it ranks course paragraphs by the words in the question (BM25), in the browser,
// over the lessons this person can already open. It never writes an answer of its own; it shows the course's
// own words with a link to the lesson.
//
//   const idx = CourseFind.build(passages)   passages: [{ text, title, where, href }]
//   CourseFind.search(idx, question, 3)      -> [{ title, where, href, snip, score }]
(function(){
  'use strict';
  if (window.CourseFind) return;
  const STOP = new Set(('a an and are as at be but by can could did do does doing for from had has have how i if in into is it its ' +
    'me my of on or our so than that the their them then there these they this those to too was we were what when where which ' +
    'who whom why will with would you your yours about after again all am any because been before being both each few further ' +
    'here just more most no nor not now off once only other out over own same she he her him his should some such through under ' +
    'until up very while also get got lesson course question mean means amr please know tell want need ' +
    'في من على إلى عن مع هذا هذه ذلك التي الذي هل ما ماذا كيف لماذا أن إن او أو ثم لا نعم كان يكون هو هي هم انا أنا').split(/\s+/));
  const stem = t => {
    if (/[؀-ۿ]/.test(t)) return t.replace(/^(وال|بال|كال|فال|ال)/, '').replace(/(ات|ون|ين|ها|هم)$/, '');
    t = t.replace(/'s$/, '');
    if (t.length > 4 && /ies$/.test(t)) return t.slice(0, -3) + 'y';
    if (t.length > 5 && /ing$/.test(t)) return t.slice(0, -3);
    if (t.length > 4 && /ed$/.test(t)) return t.slice(0, -2);
    if (t.length > 4 && /es$/.test(t) && !/ses$/.test(t)) return t.slice(0, -2);
    if (t.length > 3 && /s$/.test(t) && !/ss$/.test(t)) return t.slice(0, -1);
    return t;
  };
  const words = s => (String(s || '').toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}'$%]*/gu) || [])
    .map(x => x.replace(/'$/, '')).filter(x => x.length > 1 && !STOP.has(x)).map(stem);

  function build(passages){
    const docs = [], df = new Map();
    let total = 0;
    (passages || []).forEach(p => {
      const text = String(p.text || '').replace(/\s+/g, ' ').trim();
      if (text.length < 40) return;
      const toks = words(text).concat(words(p.title));
      if (!toks.length) return;
      const tf = new Map();
      toks.forEach(t => tf.set(t, (tf.get(t) || 0) + 1));
      tf.forEach((_, t) => df.set(t, (df.get(t) || 0) + 1));
      total += toks.length;
      docs.push({ p, text, tf, len:toks.length });
    });
    return { docs, df, avg:docs.length ? total / docs.length : 1 };
  }

  function snip(text, terms){
    if (text.length <= 280) return text;
    const low = text.toLowerCase();
    let at = -1;
    terms.some(t => { const i = low.indexOf(t); if (i >= 0) { at = i; return true; } return false; });
    let from = Math.max(0, at - 90);
    if (from > 0) { const sp = text.indexOf(' ', from); from = sp > 0 && sp < from + 20 ? sp + 1 : from; }
    let out = text.slice(from, from + 280);
    const cut = out.lastIndexOf(' ');
    if (from + 280 < text.length && cut > 200) out = out.slice(0, cut);
    return (from > 0 ? '…' : '') + out + (from + out.length < text.length ? '…' : '');
  }

  function search(idx, q, n){
    if (!idx || !idx.docs.length) return [];
    const qt = Array.from(new Set(words(q)));
    if (!qt.length) return [];
    const N = idx.docs.length, k1 = 1.2, b = 0.75;
    const need = qt.length >= 3 ? 2 : 1;
    const scored = [];
    idx.docs.forEach(d => {
      let s = 0, hit = 0;
      qt.forEach(t => {
        const f = d.tf.get(t); if (!f) return;
        hit++;
        const nt = idx.df.get(t) || 0, idf = Math.log(1 + (N - nt + 0.5) / (nt + 0.5));
        s += idf * (f * (k1 + 1)) / (f + k1 * (1 - b + b * d.len / idx.avg));
      });
      if (hit >= need) scored.push({ d, s: s * (0.6 + 0.4 * hit / qt.length) });
    });
    scored.sort((a, z) => z.s - a.s);
    const out = [], seen = new Set(), raw = String(q || '').toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || [];
    for (const x of scored) {
      if (x.s < 2.5) break;
      if (seen.has(x.d.p.href)) continue; // one passage per lesson
      seen.add(x.d.p.href);
      out.push({ title:x.d.p.title, where:x.d.p.where, href:x.d.p.href, snip:snip(x.d.text, raw), score:Math.round(x.s * 10) / 10 });
      if (out.length >= (n || 3)) break;
    }
    return out;
  }

  window.CourseFind = { build, search, words };
})();
