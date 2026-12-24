// Plan A4 (free version): the lesson helper finds the parts of the course that answer a learner's question.
// No AI service and no cost: it ranks course paragraphs by the words in the question (BM25), in the browser,
// over the lessons this person can already open. It never writes an answer of its own; it shows the course's
// own words with a link to the lesson.
//
//   const idx = CourseFind.build(passages)   passages: [{ text, title, head, where, href }]  (head: the section heading above the paragraph)
//   CourseFind.search(idx, question, 3)      -> [{ title, where, href, snip, score }]
(function(){
  'use strict';
  if (window.CourseFind) return;
  const STOP = new Set(('a an and are as at be but by can could did do does doing for from had has have how i if in into is it its ' +
    'me my of on or our so than that the their them then there these they this those to too was we were what when where which ' +
    'who whom why will with would you your yours about after again all am any because been before being both each few further ' +
    'here just more most no nor not now off once only other out over own same she he her him his should some such through under ' +
    'until up very while also get got lesson course question mean means amr please know tell want need say said one new use make go ' +
    'في من على إلى عن مع هذا هذه ذلك التي الذي هل ما ماذا كيف لماذا أن إن او أو ثم لا نعم كان يكون هو هي هم انا أنا').split(/\s+/));
  const stem = t => {
    if (/[؀-ۿ]/.test(t)) return t.replace(/^(وال|بال|كال|فال|ال)/, '').replace(/(ات|ون|ين|ها|هم)$/, '');
    t = t.replace(/'s$/, '');
    if (t.length > 4 && /ies$/.test(t)) return t.slice(0, -3) + 'y';
    if (t.length > 5 && /ing$/.test(t)) t = t.slice(0, -3);
    else if (t.length > 4 && /ed$/.test(t)) t = t.slice(0, -2);
    else if (t.length > 4 && /es$/.test(t) && !/ses$/.test(t)) t = t.slice(0, -2);
    else if (t.length > 3 && /s$/.test(t) && !/ss$/.test(t)) t = t.slice(0, -1);
    if (t.length > 6 && /ation$/.test(t)) t = t.slice(0, -3);
    else if (t.length > 5 && /ion$/.test(t)) t = t.slice(0, -3);
    if (t.length > 4 && /e$/.test(t)) t = t.slice(0, -1);
    if (/([bdfgklmnprt])\1$/.test(t)) t = t.slice(0, -1);
    return t;
  };
  const words = s => (String(s || '').toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}'$%]*/gu) || [])
    .map(x => x.replace(/'$/, '')).filter(x => x.length > 1 && !STOP.has(x)).map(stem);

  function build(passages){
    const docs = [], df = new Map();
    let total = 0;
    (passages || []).forEach(p => {
      const text = String(p.text || '').replace(/\s+/g, ' ').trim();
      if (text.length < 60) return;
      // the section heading counts three times and the lesson title twice, so a paragraph under "Running comps" wins for "comps"
      const body = words(text), head = words(p.head), ttl = words(p.title);
      const toks = body.concat(head, head, head, ttl, ttl);
      if (!body.length) return;
      const bi = new Set();
      for (let i = 1; i < body.length; i++) bi.add(body[i - 1] + ' ' + body[i]);
      const tf = new Map();
      toks.forEach(t => tf.set(t, (tf.get(t) || 0) + 1));
      tf.forEach((_, t) => df.set(t, (df.get(t) || 0) + 1));
      total += toks.length;
      docs.push({ p, text, tf, bi, len:toks.length });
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
    const seq = words(q), qt = Array.from(new Set(seq));
    if (!qt.length) return [];
    const qb = [];
    for (let i = 1; i < seq.length; i++) qb.push(seq[i - 1] + ' ' + seq[i]);
    const N = idx.docs.length, k1 = 1.2, b = 0.5;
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
      if (hit < need) return;
      qb.forEach(x => { if (d.bi.has(x)) s += 3; }); // words side by side, as in the question
      scored.push({ d, s: s * (0.5 + 0.5 * hit / qt.length) });
    });
    scored.sort((a, z) => z.s - a.s);
    const out = [], seen = new Set(), raw = String(q || '').toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || [];
    for (const x of scored) {
      if (x.s < 3) break;
      if (seen.has(x.d.p.href)) continue; // one passage per lesson
      seen.add(x.d.p.href);
      out.push({ title:x.d.p.title, where:x.d.p.where, href:x.d.p.href, snip:snip(x.d.text, raw), text:x.d.text, score:Math.round(x.s * 10) / 10 });
      if (out.length >= (n || 3)) break;
    }
    return out;
  }

  window.CourseFind = { build, search, words };
})();
