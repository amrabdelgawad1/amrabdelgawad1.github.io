// Plan A3 (free version): suggested scorecard marks from a call transcript, for Amr to check before he approves.
// No AI service and no cost: word rules run in the browser over a transcript he picks from Transcripts or pastes.
// Nothing is saved by this file. "Use these marks" only fills the 1 to 5 dots on the 50-point scorecard in the
// Review center; Amr still changes any mark and saves with Approve or Send back, exactly as before.
//
// Talk ratio needs speaker labels ("Rep:" and "Seller:", or two names before a colon at the start of lines).
// Without them, part 9 is judged on questions only and says so.
(function(){
  'use strict';
  if (window.A3Suggest) return;
  const A = () => window.TalentsApp || {};
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));

  // phrase groups, ';' between phrases, matched on whole words (the rep's lines when speakers are labelled)
  const G = {
    open:'my name is;is now a good time;good time to talk;a few minutes;few questions;ask you a few;at the end of the call;at the end of this call;if it’s not a fit;if it is not a fit;if it\'s not a fit;fair enough;is that fair;does that sound fair;either way;no pressure'.split(';'),
    rapport:'how are you;appreciate;i understand;sounds like;that makes sense;thank you;thanks for;i hear you;i get it;sorry to hear;that must be;congrat'.split(';'),
    property:'bedroom;bathroom;bed;bath;roof;hvac;furnace;water heater;foundation;square feet;sq ft;kitchen;basement;condition;repairs;updated;how old;occupied;tenant;vacant;acre;lot;plumbing;electrical;windows'.split(';'),
    pain:'why are you;why do you;what’s got you;what\'s got you;what has you;how long have you;how long has;tell me more;what happens if;how does that;what’s the reason;what\'s the reason;what made you;what would that mean;how is that affecting;what’s most important;what\'s most important'.split(';'),
    time:'how soon;how quickly;by when;timeline;timeframe;time frame;when would you;when do you need;move by;ideal date;close by'.split(';'),
    money:'owe;mortgage;lien;payments;behind on;back taxes;property taxes;loan;free and clear;paid off;equity;balance'.split(';'),
    decide:'anyone else;on the title;on title;spouse;wife;husband;partner;brother;sister;decision;decide;who else;sign off'.split(';'),
    number:'what would you need;what number;what price;how much would you;how much do you want;asking price;bottom line;what would it take;what are you hoping;what would you take;ballpark'.split(';'),
    offer:'based on;as-is;as is;no fees;no commission;no commissions;close in;cash;repairs it needs;the work it needs;comps;here’s where;here\'s where;we can do;we could do;our offer'.split(';'),
    objSeller:'too low;think about it;not interested;realtor;zillow;list it;worth more;insult;lowball;talk to my;not ready;other offers'.split(';'),
    objRep:'i understand;fair;what would;if we could;help me understand;what if;compared to;let me ask;that’s why;that\'s why;makes sense'.split(';'),
    close:'appointment;schedule;walk through;walkthrough;come by;send you;contract;agreement;docusign;sign;next step;call you back at;tomorrow at;follow up on;calendar'.split(';')
  };
  const rx = {};
  Object.keys(G).forEach(k => { rx[k] = G[k].map(p => new RegExp('(^|[^\\p{L}])' + p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+') + '(?:s|es)?(?=$|[^\\p{L}])', 'giu')); });
  const kinds = (k, t) => rx[k].filter(r => { r.lastIndex = 0; return r.test(t); }).length;
  const clamp = v => Math.max(1, Math.min(5, Math.round(v)));

  // "Name: words" lines; two most frequent labels are the two sides, the one who asks more questions is the rep
  function speakers(text){
    const lines = String(text || '').split(/\r?\n/).map(l => l.replace(/^\s*\[?\d{1,2}:\d{2}(:\d{2})?\]?\s*/, ''));
    const lab = /^\s*([A-Za-z][\w .'-]{0,24}):\s+(.*)$/;
    const by = new Map();
    let cur = null, labelled = 0;
    lines.forEach(l => {
      const m = lab.exec(l);
      if (m) { cur = m[1].trim().toLowerCase(); labelled++; l = m[2]; }
      if (!cur || !l.trim()) return;
      if (!by.has(cur)) by.set(cur, []);
      by.get(cur).push(l);
    });
    if (labelled < 4 || by.size < 2) return null;
    const top = [...by.entries()].sort((a, b) => b[1].join(' ').length - a[1].join(' ').length).slice(0, 2);
    const named = top.find(([n]) => /^(rep|caller|agent|acq|am|lm|me)$/.test(n));
    const qs = x => (x[1].join(' ').match(/\?/g) || []).length;
    const rep = named || (qs(top[0]) >= qs(top[1]) ? top[0] : top[1]);
    const other = top[0] === rep ? top[1] : top[0];
    return { repName:rep[0], otherName:other[0], rep:rep[1].join('\n'), other:other[1].join('\n') };
  }
  const nWords = s => (String(s).match(/[\p{L}\p{N}']+/gu) || []).length;

  function score(text){
    const all = String(text || '').toLowerCase();
    const sp = speakers(text);
    const rep = sp ? sp.rep.toLowerCase() : all, them = sp ? sp.other.toLowerCase() : all;
    const qs = (rep.match(/\?/g) || []).length;
    const out = [];
    const k = (key, t) => kinds(key, t == null ? rep : t);

    // 1 Opening and upfront agreement
    let n = k('open');
    out.push({ v:clamp(1 + n), why:n ? 'Opening and upfront-agreement phrases heard: ' + n : 'No upfront agreement heard (time, a few questions, what happens at the end)' });
    // 2 Rapport
    n = k('rapport');
    out.push({ v:clamp(1 + n * 0.8), why:n ? 'Kinds of warm or understanding phrases: ' + n : 'Few warm or understanding phrases' });
    // 3 Property discovery
    n = k('property');
    out.push({ v:clamp(1 + n * 0.6), why:'Property topics covered (rooms, roof, systems, condition, occupancy): ' + n });
    // 4 Pain depth
    n = k('pain');
    out.push({ v:clamp(1 + n * 1.2), why:n ? 'Digging questions (why, how long, what happens if): ' + n : 'No digging questions about why they would sell' });
    // 5 Timeline, money, decision makers
    const has5 = [k('time'), k('money'), k('decide')].map(Boolean), got5 = has5.filter(Boolean).length;
    const NAMES5 = ['Timeline', 'Money owed', 'Decision makers'];
    out.push({ v:[1, 2, 3, 5][got5], why:got5 === 3 ? 'Asked about timeline, money owed and decision makers' : got5 ? 'Not asked yet: ' + NAMES5.filter((x, i) => !has5[i]).join(', ') : 'Timeline, money owed and decision makers not asked' });
    // 6 Getting their number
    n = k('number');
    out.push({ v:n ? clamp(3 + n) : 1, why:n ? 'Asked for their number. Ways asked: ' + n : 'Never asked what number they need' });
    // 7 Offer framing
    n = k('offer');
    out.push({ v:n ? clamp(1.5 + n * 0.8) : 2, why:n ? 'Framing phrases (based on, as-is, no fees, close in): ' + n : 'No offer framing heard. Fine if no offer was made on this call' });
    // 8 Objection handling
    const ob = kinds('objSeller', them), an = k('objRep');
    out.push(ob ? { v:clamp(1 + an * 1.1), why:'Objections heard: ' + ob + '. Kinds of answer (understand, what would, if we could): ' + an }
                : { v:3, why:'No objection heard, so this is a middle mark. Set it yourself', low:true });
    // 9 Listening and talk ratio
    if (sp) {
      const r = nWords(sp.rep), o = nWords(sp.other), share = r + o ? r / (r + o) : 0, pct = Math.round(share * 100);
      const v = share <= 0.45 ? 5 : share <= 0.55 ? 4 : share <= 0.65 ? 3 : share <= 0.75 ? 2 : 1;
      out.push({ v:clamp(v + (qs < 5 ? -1 : 0)), why:'Rep talk time: ' + pct + '%. Questions asked: ' + qs });
    } else {
      out.push({ v:qs >= 8 ? 3 : 2, why:'No speaker labels, so talk time is unknown. Question marks: ' + qs, low:true });
    }
    // 10 Close and next step
    n = k('close');
    out.push({ v:clamp(1 + n * 1.2), why:n ? 'Next-step phrases (appointment, walkthrough, agreement, a set time): ' + n : 'No clear next step set' });
    return { marks:out, speakers:sp ? [sp.repName, sp.otherName] : null, words:nWords(text) };
  }

  // ---------- Review center hook ----------
  // review.js draws <button data-a3="<upload id>"> inside the call scorecard; this fills the panel under it.
  let list = null;
  async function transcripts(){
    if (list) return list;
    const db = A().db; if (!db) return [];
    const r = await db.from('transcripts').select('id,title,created_at').eq('status', 'done').order('created_at', { ascending:false }).limit(60).then(x => x, () => ({}));
    list = r.data || [];
    return list;
  }
  function panel(card){
    let p = card.querySelector('.a3-panel');
    if (p) { p.hidden = !p.hidden; return null; }
    p = document.createElement('div'); p.className = 'a3-panel';
    card.querySelector('[data-a3]').after(p);
    return p;
  }
  async function open(btn){
    const card = btn.closest('.rv-card'); if (!card) return;
    const p = panel(card); if (!p) return;
    p.innerHTML = '<p class="a3-note">Loading your transcripts…</p>';
    const ts = await transcripts();
    p.innerHTML = '<p class="a3-note">Suggested marks come from word rules, not AI. Check each one against the recording before you approve.</p>' +
      (ts.length ? '<label class="a3-l">From Transcripts<select class="field a3-pick"><option value="">Pick a transcript</option>' + ts.map(t => '<option value="' + esc(t.id) + '">' + esc(t.title || 'Untitled') + '</option>').join('') + '</select></label>' : '') +
      '<label class="a3-l">' + (ts.length ? 'Or paste one' : 'Paste the transcript') + '<small>Start lines with Rep: and Seller: to get talk time.</small><textarea class="field a3-txt" rows="5"></textarea></label>' +
      '<button type="button" class="btn small" data-a3go>Suggest marks</button><div class="a3-out" aria-live="polite"></div>';
  }
  async function go(btn){
    const p = btn.closest('.a3-panel'), card = btn.closest('.rv-card'), out = p.querySelector('.a3-out');
    let text = p.querySelector('.a3-txt').value.trim();
    const pick = p.querySelector('.a3-pick');
    if (!text && pick && pick.value) {
      out.textContent = 'Reading the transcript…';
      const r = await A().db.from('transcripts').select('text').eq('id', pick.value).maybeSingle().then(x => x, () => ({}));
      text = (r.data && r.data.text) || '';
    }
    if (nWords(text) < 40) { out.textContent = 'Pick a transcript or paste one with at least a few lines of the call.'; return; }
    const s = score(text);
    const cats = [...card.querySelectorAll('.rv-cat > span')].map(x => (x.firstChild && x.firstChild.textContent || '').trim());
    const tot = s.marks.reduce((a, m) => a + m.v, 0);
    out.innerHTML = '<ol class="a3-list">' + s.marks.map((m, i) => '<li><b>' + m.v + '</b> ' + esc(cats[i] || 'Part ' + (i + 1)) + '<small' + (m.low ? ' class="a3-low"' : '') + '>' + esc(m.why) + '</small></li>').join('') + '</ol>' +
      '<p class="a3-note">' + esc('Suggested total: ' + tot + ' of 50') + (s.speakers ? ' · ' + esc('Rep: ' + s.speakers[0]) : '') + '</p>' +
      '<button type="button" class="btn small ghost" data-a3use>Use these marks</button>';
    out.dataset.v = s.marks.map(m => m.v).join(',');
  }
  function use(btn){
    const card = btn.closest('.rv-card'), vals = (btn.closest('.a3-out').dataset.v || '').split(',').map(Number);
    card.querySelectorAll('.rv-dots').forEach((g, i) => { const b = g.querySelector('[data-v="' + vals[i] + '"]'); if (b) b.click(); });
    btn.textContent = 'Marks filled in. Change any, then Approve or Send back to save';
    btn.disabled = true;
  }
  document.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('[data-a3],[data-a3go],[data-a3use]'); if (!t) return;
    if (t.hasAttribute('data-a3')) open(t);
    else if (t.hasAttribute('data-a3go')) go(t);
    else use(t);
  });

  window.A3Suggest = { score, speakers };
})();
