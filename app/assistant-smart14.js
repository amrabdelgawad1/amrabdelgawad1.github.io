// Atlas, checklist round 2, page side (Dec 22 2026, open Atlas items in the "Website, Portal and Atlas feature checklist").
// Two home cards: an English word of the day for calls and writing (164609), and "pick up where you left off", which reopens the
// chat touched last (166173). Ctrl K gets a starter for each new thinking mode from Atlas 5.8 (reply draft, client report, seller
// practice, contract check, newsletter, blog post, testimonial, price list, business plan, hiring plan, book notes, podcast notes,
// episode planner, Dispo outline) and for the character bible. Loaded after assistant-smart13.js and before assistant.js.
(function () {
  'use strict';
  const X = window.AtlasX; if (!X) return;
  const T = (C, s) => C.esc(C.tr(s));

  (function(){
    const L = window.AppLang; if (!L || !L.AR) return;
    Object.assign(L.AR, Object.assign({ 'Word of the day':'كلمة اليوم', 'Pick up where you left off':'كمّل من حيث وقفت', 'Example':'مثال', 'No chats yet.':'لسه مفيش محادثات.' }, L.AR));
  })();

  // ---------------------------------------------------------------- word of the day (plain English for calls, emails and offers)
  const WORDS = [
    ['motivated', 'wanting to act soon, often for a reason', 'Sounds like you are pretty motivated to get this sorted before spring.'],
    ['ballpark', 'a rough number, not exact', 'Do you have a ballpark of what you would want for it?'],
    ['circle back', 'talk about it again later', 'Let me check with my team and circle back with you tomorrow.'],
    ['as-is', 'in its current state, with no repairs', 'We buy as-is, so you would not need to fix anything.'],
    ['hassle', 'trouble or bother', 'We try to take the hassle out of selling land.'],
    ['upfront', 'honest and clear from the start', 'I want to be upfront about how we come up with our number.'],
    ['timeline', 'when things happen', 'What kind of timeline are you working with?'],
    ['fair enough', 'that is reasonable', 'Fair enough, I would want to think it over too.'],
    ['walk through', 'explain step by step', 'Can I walk you through how the closing works?'],
    ['ease', 'make less worrying', 'I hope that eases your mind about the paperwork.'],
    ['in the loop', 'kept informed', 'I will keep you in the loop every step of the way.'],
    ['heads-up', 'an early warning', 'Just a heads-up, the title company may call you this week.'],
    ['on the fence', 'not sure yet', 'Totally fine if you are still on the fence.'],
    ['outright', 'fully, all at once', 'Do you own the property outright, or is there a mortgage?'],
    ['appreciate', 'be thankful for', 'I really appreciate you taking the time to talk.'],
    ['straightforward', 'simple and clear', 'The process is pretty straightforward.'],
    ['follow up', 'check in again later', 'Would it be okay if I follow up next week?'],
    ['flexible', 'able to change to fit', 'We are flexible on the closing date.'],
    ['clarify', 'make clear', 'Just to clarify, is the road access on the north side?'],
    ['reassure', 'help someone feel less worried', 'I want to reassure you there are no fees on your side.'],
    ['proceed', 'go ahead', 'If the number works, we can proceed with the paperwork.'],
    ['feasible', 'possible and practical', 'Is a 30-day close feasible for you?'],
    ['realistic', 'sensible and likely', 'What would be a realistic price in your mind?'],
    ['commitment', 'a promise to do something', 'There is no commitment, it is just a conversation.'],
    ['acknowledge', 'show you heard and understood', 'I acknowledge this has been a tough year for you.'],
    ['prompt', 'quick, without delay', 'Thank you for the prompt reply.'],
    ['diligence', 'careful checking before a decision', 'We do our due diligence in the first two weeks.'],
    ['contingency', 'a condition that must be met first', 'Our offer has one contingency, a clear title.'],
    ['encumbrance', 'a claim or lien on a property', 'The title search will show any encumbrance.'],
    ['easement', 'a right for others to use part of the land', 'There is a utility easement along the back line.'],
    ['frontage', 'the length of land along a road', 'How much road frontage does the lot have?'],
    ['parcel', 'a single piece of land', 'Is it one parcel or two?'],
    ['comparable', 'a similar property that sold nearby', 'The closest comparable sold for about the same per acre.'],
    ['equity', 'the part of the value you own after loans', 'Do you know roughly how much equity you have?'],
    ['net', 'what you keep after costs', 'This is what you would net at closing.'],
    ['empathize', 'understand how someone feels', 'I can empathize, inherited property is a lot to handle.'],
    ['rapport', 'a friendly connection', 'Building rapport first makes the rest easier.'],
    ['concise', 'short and clear', 'I will keep this concise.'],
  ];
  function wordToday(){ const d = new Date(), n = Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000); return WORDS[n % WORDS.length]; }
  X.addHome({ id:'word14', order:8, html:C => {
    const w = wordToday();
    return '<button type="button" class="ax-hc" data-axhome="word14"><span class="ax-hh">' + T(C, 'Word of the day') + '</span><span class="ax-hb" dir="ltr"><b>' + C.esc(w[0]) + '</b>: ' + C.esc(w[1]) + '. ' + T(C, 'Example') + ': "' + C.esc(w[2]) + '"</span></button>';
  }, click:C => { const w = wordToday(); C.setView('talk'); if (C.ask) { C.ask.value = 'Give me 3 more ways to use "' + w[0] + '" on a seller call, and quiz me on it.'; C.ask.focus(); if (C.grow) C.grow(); } } });

  // ---------------------------------------------------------------- pick up where you left off
  function lastChat(C){ const l = (C.S && C.S.chats || []).slice().sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at))); return l.find(c => c.id !== C.S.chatId) || null; }
  X.addHome({ id:'last14', order:3, html:C => {
    const c = lastChat(C);
    const when = c && c.updated_at ? (C.fmtDay ? C.fmtDay(c.updated_at) : '') + (C.fmtTime ? ' ' + C.fmtTime(c.updated_at) : '') : '';
    return '<button type="button" class="ax-hc" data-axhome="last14"><span class="ax-hh">' + T(C, 'Pick up where you left off') + '</span><span class="ax-hb" dir="auto">' + (c ? C.esc(c.title || C.tr('Untitled chat')) + (when ? ' · ' + C.esc(when) : '') : T(C, 'No chats yet.')) + '</span></button>';
  }, click:C => { const c = lastChat(C); if (c && C.openChat) { C.setView('talk'); C.openChat(c.id); } } });

  // ---------------------------------------------------------------- Ctrl K starters for the new modes
  const START = [
    ['Reply draft: a short reply to an email or message', 'reply draft: '],
    ['Client report: a weekly report for a client', 'client report: '],
    ['Seller practice: role-play a tough seller', 'seller practice: '],
    ['Contract check: points to ask about in a contract', 'contract check: '],
    ['Newsletter: a short newsletter issue', 'newsletter: '],
    ['Blog post: an outline and draft', 'blog post: '],
    ['Testimonial request: ask a happy client', 'testimonial request: '],
    ['Price list: a service price list', 'price list: '],
    ['Business plan: a one-page plan', 'business plan: '],
    ['Hiring plan: who to hire first and how', 'hiring plan: '],
    ['Book notes: key ideas and actions from a book', 'book notes: '],
    ['Podcast notes: summary and actions from an episode', 'podcast notes: '],
    ['Episode planner: plan an animation episode', 'episode plan: '],
    ['Dispo outline: a buyer pitch for a deal', 'dispo outline: '],
    ['Add a character to the animation bible', 'character: '],
  ];
  for (const [lab, pre] of START) X.addCommand({ lab, group:'Do', run:() => { const C = X.ctx(); if (!C) return; C.setView('talk'); if (C.ask) { C.ask.value = pre; C.ask.focus(); if (C.grow) C.grow(); } } });
  window.AtlasSmart14 = { wordToday, WORDS };
})();
