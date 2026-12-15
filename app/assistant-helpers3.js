// Atlas Helpers, part 3 (Dec 15 2026). Amr only, plugged into assistant-helpers2.js.
//   The helpers built after the first 29: follow-ups, listing check, deal blast, Sunday review, fact check (round 1),
//   17 more (round 3) and the 45 ideas (round 4), regrouped so every helper is one tap away.
//   Most helpers are a small form described in SPEC below, so they share one way to draw and send.
//   A few need more: the deal board, flashcards, the warm-up, the interview, the drill, the content calendar,
//   the thumbs-down fixes, habits, goals, the gym log, receipts and meal prices.
//   Anything that changes his own pages (a deal stage, an expense, a habit tick, a goal, a gym log) waits for
//   Confirm. Nothing here sends, posts or pays: every message is a draft he sends himself.
(function(){
  'use strict';
  const X = window.AtlasHelpers2; if (!X) return;
  let A = null, C = null, H = null;
  const S = { loaded:{}, live:{}, edits:{} };
  const e = s => C.esc(s), t = s => C.tr(s);
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo' }).format(new Date());
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

  // ---------- the forms. Field: [name, type, label, extra]. Types: t text, n number, a long text, s select ([[value,label]]),
  // d date, c tick box, l list (commas or lines), u web address, p photos. Helpers marked auto run when the tab opens.
  const ST = [['land', 'Land'], ['house', 'House']];
  const PLAT = [['tiktok', 'TikTok'], ['instagram', 'Instagram'], ['linkedin', 'LinkedIn'], ['youtube', 'YouTube'], ['facebook', 'Facebook'], ['x', 'X']];
  const LESSON = [['draft_id', 'ld', 'From a lesson draft (optional)'], ['title', 't', 'Lesson title (optional)'], ['text', 'a', 'Or paste the lesson', { rows:7, max:30000 }]];
  const SPEC = {
    // real estate
    followups:{ lab:'Follow-ups', hint:'Deals and leads due a call today, grouped by how late they are, from your Deal CRM and reminders. It runs on its own every afternoon too.', auto:{}, save:true },
    listing:{ lab:'Listing check', hint:'Paste a listing or its link. Atlas pulls out the facts, flags what is missing and what to ask, and never adds numbers the listing doesn\'t show.', f:[['type', 's', 'Type', { opts:ST }], ['url', 'u', 'Listing link (optional)'], ['text', 'a', 'Or paste the listing text', { rows:6, max:20000 }]], go:'Check the listing' },
    blast:{ lab:'Deal blast', hint:'A short buyer blast for one deal, from the numbers you type. You send it yourself.', f:[['kind', 's', 'Type', { opts:ST }], ['acres', 'n', 'Acres'], ['county', 't', 'County', { req:1 }], ['state', 't', 'State', { req:1, max:2 }], ['price', 'n', 'Price (USD)', { req:1 }], ['highlights', 'a', 'Highlights (optional)', { rows:3, max:800 }], ['polish', 'c', 'Polish the wording with the brain']], go:'Write the blast' },
    comps:{ lab:'Comps', hint:'Sold prices near a property from free public pages plus your own closed deals, with the middle price per acre or square foot. Every sale links to where it came from.', f:[['type', 's', 'Type', { opts:ST }], ['area', 't', 'County and state, or city', { req:1 }], ['size', 'n', 'Size (acres or sq ft)'], ['address', 't', 'Address (optional)']], go:'Find comps' },
    contract:{ lab:'Contract draft', hint:'A purchase agreement draft from your numbers, with blanks where facts are missing. It is a draft only: a local attorney or title company should check it, and you and the seller sign it yourselves.', f:[['price', 'n', 'Purchase price (USD)', { req:1 }], ['seller', 't', 'Seller name (optional)'], ['address', 't', 'Address (optional)'], ['county', 't', 'County'], ['state', 't', 'State', { max:2 }], ['apn', 't', 'APN (optional)'], ['earnest', 'n', 'Earnest money (optional)'], ['close_days', 'n', 'Close in (days)'], ['inspect_days', 'n', 'Inspection period (days)'], ['title_co', 't', 'Title company (optional)']], go:'Write the draft' },
    market:{ lab:'Market watch', hint:'This week\'s news and numbers for your market, each with its source. It runs on its own once a week too.', f:[['area', 't', 'Market (optional)']], go:'Check the market' },
    board:{ lab:'Deal board', hint:'Your Deal CRM by stage, with what is past its follow-up date. Move a deal and press Confirm to save it.', auto:{}, custom:1 },
    callnotes:{ lab:'Call notes', hint:'Type or say what happened on a seller call. Atlas writes the summary, the next step and a call-back date, and only keeps a price the seller actually said. Pick the deal to save the stage and date to it on Confirm.', f:[['notes', 'a', 'What happened on the call', { rows:6, max:6000, req:1, mic:1 }]], go:'Read my notes', custom:1 },
    repairs:{ lab:'Repairs', hint:'Wide national ballpark repair ranges by code, with a buffer for surprises. Not a quote: get a contractor to walk it.', f:[['sqft', 'n', 'Square feet'], ['level', 's', 'Condition', { opts:[['light', 'Light'], ['medium', 'Medium'], ['heavy', 'Heavy']], def:'medium' }], ['items', 'rep', 'Repairs'], ['address', 't', 'Address (optional)'], ['save', 'c', 'Save as a draft']], go:'Estimate' },
    negotiate:{ lab:'Negotiation coach', hint:'A plan for one price talk: your opening, the steps up and when to walk away. It never goes above your top price.', f:[['max_offer', 'n', 'Your top price (USD)', { req:1 }], ['asking', 'n', 'Seller asking (optional)'], ['opening', 'n', 'Your opening (optional)'], ['notes', 'a', 'What you know about the seller', { rows:4, max:2000, mic:1 }]], go:'Make the plan' },
    title:{ lab:'Title check', hint:'Paste a title report or commitment. Atlas lists the usual red flags and quotes the line each came from. A reading aid, not legal advice.', f:[['label', 't', 'Which property (optional)'], ['text', 'a', 'Title report text', { rows:8, max:20000, req:1 }]], go:'Check the title' },
    flyer:{ lab:'Flyer', hint:'A buyer flyer for one deal, as text and a printable page. Only the facts you type. You share it yourself.', f:[['type', 's', 'Type', { opts:ST }], ['price', 'n', 'Price (USD)', { req:1 }], ['acres', 'n', 'Acres'], ['sqft', 'n', 'Sq ft'], ['county', 't', 'County', { req:1 }], ['state', 't', 'State', { req:1, max:2 }], ['city', 't', 'Near (city, optional)'], ['features', 'a', 'Features', { rows:3, max:800 }], ['terms', 't', 'Terms (optional)'], ['contact', 't', 'Contact line (optional)']], go:'Make the flyer', custom:1 },
    // leads and calls
    leadscore:{ lab:'Lead scores', hint:'Your open web form leads ranked 0 to 100 with the reason for each score. Leads on the do-not-call list are marked.', auto:{} },
    leadlists:{ lab:'Lead lists', hint:'Links to free public lists on county and court sites (delinquent tax, probate, code violations). No paid data and no skip tracing. Check each county\'s rules and do-not-call rules before you call.', f:[['county', 't', 'County', { req:1 }], ['state', 't', 'State', { req:1, max:2 }], ['kinds', 'k', 'Lists', { opts:[['tax', 'Tax delinquent'], ['probate', 'Probate'], ['code', 'Code violations']] }]], go:'Find the lists' },
    drill:{ lab:'Objection drill', hint:'One seller objection at a time from your weakest kind. Answer out loud or type it; Atlas scores it and logs your streak.', custom:1 },
    warmup:{ lab:'Warm-up', hint:'Five quick objections before a call block. Answer each in under 15 seconds, then get one score.', custom:1 },
    // course
    vscript:{ lab:'Video script', hint:'A lesson video script with on-screen notes and a recap, timed to the minutes you pick.', f:[['topic', 't', 'Topic', { req:1 }], ['minutes', 'n', 'Minutes', { def:3 }], ['course', 's', 'Course', { opts:[['acq', 'Acquisitions'], ['sales', 'Sales'], ['psy', 'Psychology']] }]], go:'Write the script' },
    questions:{ lab:'Student questions', hint:'What students asked this week, grouped by lesson, so you can see which lessons need work.', auto:{}, save:true },
    progress:{ lab:'Course progress', hint:'Learners on your two playbooks: active this week and month, certified, ready, and questions waiting.', auto:{}, save:true },
    certs:{ lab:'Certificates', hint:'Who is ready for a certificate and who is close. You issue each one yourself on the Course certificates page.', auto:{}, custom:1 },
    cards:{ lab:'Flashcards', hint:'Study cards from a lesson, reviewed on a schedule: cards you know come back later, cards you miss come back tomorrow.', custom:1 },
    launch:{ lab:'Launch plan', hint:'A dated plan back from launch day and three announcements. No fake scarcity or made-up results.', f:[['course', 't', 'Course name', { req:1 }], ['day', 'd', 'Launch day', { req:1 }], ['price', 'n', 'Price (optional)'], ['who_for', 't', 'Who it is for (optional)'], ['promise', 't', 'What they get (optional)']], go:'Plan the launch' },
    checkins:{ lab:'Student check-ins', hint:'Learners who went quiet, with a friendly nudge you send yourself.', f:[['days', 'n', 'Quiet for at least (days)', { def:10 }]], go:'Find quiet learners' },
    lessoncheck:{ lab:'Lesson check', hint:'Checks a lesson for an example, a recap, a step for the learner and long sentences, then gives three fixes that quote the lesson.', f:LESSON, go:'Check the lesson' },
    exam:{ lab:'Exam', hint:'Multiple-choice questions from a lesson, each with four different options and an answer key.', f:LESSON.concat([['count', 'n', 'Questions', { def:10 }], ['pass', 'n', 'Pass mark (%)', { def:80 }]]), go:'Build the exam' },
    voiceover:{ lab:'Arabic voice-over', hint:'Turns a script or lesson into an Arabic voice-over ready to read, with pauses marked. Numbers that went missing are flagged.', f:LESSON.concat([['dialect', 's', 'Arabic', { opts:[['egy', 'Egyptian'], ['msa', 'Modern Standard']] }]]), go:'Write the voice-over' },
    // content
    content:{ lab:'Content calendar', hint:'Plans your week of posts across your channels. Tick what you posted and let Atlas write any item.', custom:1 },
    hooks:{ lab:'Hooks', hint:'Opening lines for a video or post, under 12 words each. No numbers you didn\'t give.', f:[['topic', 'a', 'What the video or post is about', { rows:3, max:1000, req:1 }], ['platform', 's', 'Platform', { opts:PLAT }], ['count', 'n', 'How many', { def:10 }]], go:'Write hooks' },
    captions:{ lab:'Captions', hint:'One caption with a hook, a call to action and hashtags, checked against the platform\'s length limit.', f:[['topic', 'a', 'What the video or post shows', { rows:3, max:2000, req:1 }], ['platform', 's', 'Platform', { opts:PLAT }], ['hashtags', 'n', 'Hashtags', { def:4 }]], go:'Write the caption' },
    sitecheck:{ lab:'Website check', hint:'Reads one page of your site and checks the headline, the ask, contact details and proof, with three fixes that quote the page.', f:[['url', 'u', 'Page address', { req:1 }]], go:'Check the page' },
    factcheck:{ lab:'Fact check', hint:'Checks a claim against free sources and says what holds up, with links.', f:[['claim', 'a', 'The claim or text', { rows:4, max:4000, req:1 }]], go:'Check it' },
    translate:{ lab:'Translator', hint:'Arabic to English or English to Arabic, in the tone you pick. Names and numbers stay exact, and lost numbers are flagged.', f:[['text', 'a', 'Text (say it or type it)', { rows:4, max:3000, req:1, mic:1 }], ['to', 's', 'Into', { opts:[['', 'The other language'], ['en', 'English'], ['ar', 'Arabic']] }], ['tone', 's', 'Tone', { opts:[['casual', 'Casual'], ['work', 'Work'], ['formal', 'Formal']] }], ['dialect', 's', 'Arabic', { opts:[['egy', 'Egyptian'], ['msa', 'Modern Standard']] }], ['save', 'c', 'Save as a draft']], go:'Translate', custom:1 },
    // career
    jobscan:{ lab:'Job scan', hint:'New remote jobs from free boards (Remotive, Arbeitnow, Himalayas) that match your words, leaving out jobs already in your job tracker. It runs every afternoon too. Applying stays yours.', f:[['words', 'l', 'Words to match (optional, commas)']], go:'Scan now', custom:1 },
    interview:{ lab:'Interview practice', hint:'A mock interview by voice. Atlas plays the hiring manager, one question at a time, then scores you.', custom:1 },
    outreach:{ lab:'Outreach drafts', hint:'First messages to investors, realtors or clients, with [Name] blanks. Drafts only: send them yourself, and only to people who are fine being contacted.', f:[['audience', 's', 'To', { opts:[['investor', 'Investors and cash buyers'], ['realtor', 'Realtors'], ['client', 'Business owners (clients)'], ['wholesaler', 'Wholesalers']] }], ['channel', 's', 'By', { opts:[['email', 'Email'], ['linkedin', 'LinkedIn'], ['text', 'Text'], ['whatsapp', 'WhatsApp']] }], ['offer', 'a', 'What you offer them', { rows:3, max:1200, req:1 }], ['count', 'n', 'Versions', { def:3 }]], go:'Write drafts' },
    propfollow:{ lab:'Proposal follow-ups', hint:'Job applications due a nudge and client proposals ending soon, from your job tracker and proposals.', auto:{}, custom:1 },
    rates:{ lab:'Rate calculator', hint:'The hourly rate you need for a monthly take-home goal, after platform fees and time off, next to the rates you asked for before.', f:[['goal', 'n', 'Monthly take-home', { req:1 }], ['currency', 's', 'In', { opts:[['USD', 'USD'], ['EGP', 'EGP']] }], ['hours_week', 'n', 'Hours a week', { def:40 }], ['weeks_off', 'n', 'Weeks off a year', { def:4 }], ['fee_pct', 'n', 'Platform fee (%)', { def:10 }], ['tax_pct', 'n', 'Tax (%)'], ['fx_rate', 'n', 'USD to EGP rate (only for EGP)'], ['save', 'c', 'Save as a draft']], go:'Work it out' },
    onboard:{ lab:'Client onboarding', hint:'A welcome note, a first-week plan, questions and what you need from a new client. Logins by invite, never passwords by message.', f:[['client', 't', 'Client', { req:1 }], ['service', 'a', 'What you will do for them', { rows:3, max:600, req:1 }], ['start', 'd', 'Start day (optional)']], go:'Make the pack' },
    skillgap:{ lab:'Skills gap', hint:'What the jobs you want keep asking for, against the skills you list in Settings. With no posts pasted it uses your last job scan.', f:[['posts', 'posts', 'Job posts (optional, one per box)']], go:'Compare' },
    // money
    receipt:{ lab:'Receipt', hint:'Take a photo of a receipt or paste its text. Atlas reads the shop, total and date; you check them and press Confirm to add the expense to your Cash page.', custom:1 },
    goals:{ lab:'Savings goals', hint:'Each goal on your Cash page, how far along it is and what to put aside each week. Update what you have saved with Confirm.', auto:{}, custom:1 },
    bills:{ lab:'Bills', hint:'Bills and subscriptions from your Cash page that renew soon. Atlas rings the portal bell before each one.', f:[['days', 'n', 'Next (days)', { def:14 }]], go:'Show bills', auto:{} },
    monthly:{ lab:'Monthly money', hint:'A month on your Cash page: earned, spent, saved and where it went, next to last month. On the 1st it makes last month\'s report on its own, and it warns you when a category runs well above last month.', f:[['month', 'd', 'Any day in the month (optional)'], ['save', 'c', 'Save as a draft']], go:'Make the report' },
    printideas:{ lab:'3D print ideas', hint:'What sells, from free search results, each idea tied to where it was seen. Make sure a design is yours or licensed before you sell prints of it.', f:[['niche', 't', 'Niche (optional)']], go:'Find ideas' },
    printcost:{ lab:'Print cost', hint:'Cost and a suggested price in EGP from your slicer numbers. Every price is yours: tick Remember to keep your filament and power prices for next time.', f:[['name', 't', 'Print name (optional)'], ['grams', 'n', 'Filament (grams)', { req:1 }], ['hours', 'n', 'Print time (hours)', { req:1 }], ['kg_price', 'n', 'Filament per kg (EGP)'], ['kwh_price', 'n', 'Electricity per kWh (EGP)'], ['watts', 'n', 'Printer watts'], ['fail_pct', 'n', 'Failed prints (%)', { def:10 }], ['labor_min', 'n', 'Your time (minutes)'], ['labor_hour', 'n', 'Your time per hour (EGP)'], ['extras', 'n', 'Extras (EGP)'], ['markup_pct', 'n', 'Markup (%)', { def:100 }], ['remember', 'c', 'Remember my filament and power prices'], ['save', 'c', 'Save as a draft']], go:'Work it out', custom:1 },
    // you
    gym:{ lab:'Gym', hint:'Your workouts this week and the next session from your plan. Log a workout with Confirm.', auto:{}, custom:1 },
    habits:{ lab:'Habits', hint:'Your habits with this week\'s score and streaks. Tick one with Confirm.', auto:{}, custom:1 },
    sleepfocus:{ lab:'Sleep and focus', hint:'Hours slept over the last 4 weeks, and how your call shifts went after long and short nights.', auto:{} },
    meals:{ lab:'Meals', hint:'A simple meal plan with a grocery list priced from your own price list in EGP. Look up one price at a time and save it with Confirm.', f:[['people', 'n', 'People', { def:1 }], ['days', 'n', 'Days', { def:7 }], ['budget', 'n', 'Budget (EGP, optional)'], ['notes', 't', 'Notes (likes, no-gos)']], go:'Plan meals', custom:1 },
    weekend:{ lab:'Weekend', hint:'A relaxed Friday and Saturday from the weather and free search. Every place comes from the results; check opening hours before you go.', f:[['place', 't', 'Where', { def:'Alexandria, Egypt' }], ['likes', 't', 'What you feel like (optional)']], go:'Plan my weekend' },
    picks:{ lab:'Books and courses', hint:'Real books from Open Library and free courses from search, picked for what you want to get better at.', f:[['goal', 't', 'Get better at', { req:1 }]], go:'Find picks' },
    sunday:{ lab:'Sunday review', hint:'Your week across deals, calls, money and plans, with what to carry into next week. It runs on its own on Sunday evenings too.', auto:{}, save:true },
    selfreport:{ lab:'Your week', hint:'Your week in numbers from your own pages: calls, gym, habits, sleep, tasks, money and practice. It runs on its own each week too.', auto:{}, save:true },
    tip:{ lab:'Tip for today', hint:'One practical line a day, rotating through your work and life. It rings the portal bell each afternoon too.', auto:{} },
    sweep:{ lab:'Open items', hint:'Every night: promises you made in chats, late reminders and tasks, late deal follow-ups and drafts you haven\'t opened.', auto:{} },
    fixes:{ lab:'Fixes', hint:'Answers you gave a thumbs-down become rules. A rule only reaches Atlas after you turn it on.', auto:{}, custom:1 },
  };
  const REP = [['paint_in', 'Interior paint'], ['flooring', 'Flooring'], ['roof', 'Roof'], ['kitchen', 'Kitchen'], ['bath', 'Bathrooms (how many)'], ['hvac', 'HVAC'], ['water_heater', 'Water heater'], ['windows', 'Windows (how many)'],
    ['electrical', 'Electrical'], ['plumbing', 'Plumbing'], ['foundation', 'Foundation'], ['paint_out', 'Exterior paint'], ['landscaping', 'Yard'], ['cleanout', 'Trash out']];

  // ---------- groups: every helper one tap away
  X.GROUPS = [
    ['re', 'Deals', [['deal', 'Deal'], ['board', 'Board'], ['callnotes', 'Call notes'], ['comps', 'Comps'], ['repairs', 'Repairs'], ['negotiate', 'Negotiate'], ['offer', 'Offer letter'], ['contract', 'Contract'], ['title', 'Title'], ['buyers', 'Buyers'], ['blast', 'Blast'], ['flyer', 'Flyer'], ['listing', 'Listing'], ['followups', 'Follow-ups'], ['market', 'Market']]],
    ['leads', 'Calls', [['call', 'Call review'], ['script', 'Script'], ['sellerprep', 'Seller prep'], ['dials', 'Call goals'], ['drill', 'Drill'], ['warmup', 'Warm-up'], ['leadscore', 'Lead scores'], ['leadlists', 'Lead lists']]],
    ['course', 'Course', [['lesson', 'Lesson'], ['voice', 'Voice'], ['vscript', 'Video script'], ['voiceover', 'Arabic voice-over'], ['webinar', 'Webinar'], ['tutor', 'Questions'], ['questions', 'Question digest'], ['grader', 'Reviews'], ['progress', 'Progress'], ['certs', 'Certificates'], ['cards', 'Flashcards'], ['exam', 'Exam'], ['lessoncheck', 'Lesson check'], ['checkins', 'Check-ins'], ['launch', 'Launch'], ['arabic', 'Arabic'], ['thumb', 'Thumbnail']]],
    ['content', 'Content', [['content', 'Calendar'], ['hooks', 'Hooks'], ['captions', 'Captions'], ['linkedin', 'LinkedIn'], ['story', 'Story'], ['sitecheck', 'Website'], ['factcheck', 'Fact check'], ['translate', 'Translator']]],
    ['career', 'Career', [['upwork', 'Upwork'], ['jobscan', 'Job scan'], ['propfollow', 'Follow-ups'], ['cv', 'CV'], ['interview', 'Interview'], ['prospect', 'Practice call'], ['outreach', 'Outreach'], ['rates', 'Rates'], ['onboard', 'Onboarding'], ['skillgap', 'Skills gap']]],
    ['money', 'Money', [['money', 'Week'], ['monthly', 'Month'], ['receipt', 'Receipt'], ['goals', 'Goals'], ['bills', 'Bills'], ['printcost', 'Print cost'], ['printideas', '3D ideas']]],
    ['you', 'You', [['tip', 'Tip'], ['selfreport', 'Your week'], ['sunday', 'Sunday review'], ['habits', 'Habits'], ['gym', 'Gym'], ['sleepfocus', 'Sleep'], ['routine', 'Routine'], ['pron', 'Pronunciation'], ['meals', 'Meals'], ['weekend', 'Weekend'], ['picks', 'Books'], ['sweep', 'Open items'], ['fixes', 'Fixes'], ['tgbrief', 'Voice briefing']]],
    ['tc', 'TerraCore', [['terracore', 'Reports'], ['email', 'Email pack'], ['weekly', 'Weekly'], ['vendor', 'Vendors'], ['invoice', 'Invoice'], ['huddle', 'Huddle']]],
    ['drafts', 'Drafts', [['drafts', 'Drafts']]],
    ['hset', 'Settings', [['hset', 'Settings']]],
  ];
  for (const [id, s] of Object.entries(SPEC)) X.LAB[id] = s.lab;
  X.LAB.content_write = 'Content';

  // ---------- plug in: wrap part 2's hooks
  const base = { init:X.init, submit:X.submit, click:X.click, input:X.input, confirm:X.confirm, settingsHtml:X.settingsHtml, settingsBody:X.settingsBody, leave:X.leave || (() => {}), draftExtra:X.draftExtra };
  X.init = function(api){ base.init(api); A = api; C = api.C; H = api.H; };
  X.leave = function(){ base.leave(); stopListen(); try { window.speechSynthesis && speechSynthesis.cancel(); } catch (_) {} };

  // ---------- drawing a form
  const sel = (name, opts, cur) => '<select class="as-sel" name="' + name + '">' + opts.map(o => '<option value="' + e(o[0]) + '"' + (String(cur == null ? '' : cur) === String(o[0]) ? ' selected' : '') + '>' + e(t(o[1])) + '</option>').join('') + '</select>';
  const micBtn = target => SR ? A.b('data-hx-zmic="' + target + '"', S.listening === target ? 'Stop listening' : 'Speak', 'as-link') : '';
  function fieldHtml(id, f){
    const [name, type, label, x = {}] = f, req = x.req ? ' required' : '', kept = S.edits[id + '.' + name], def = kept != null ? kept : x.def != null ? x.def : '';
    const keep = ' data-hx-zkeep="' + id + '.' + name + '"';
    if (type === 't' || type === 'u') return A.field(label, '<input class="am-in" name="' + name + '" type="' + (type === 'u' ? 'url' : 'text') + '" maxlength="' + (x.max || 400) + '"' + req + keep + ' value="' + e(def) + '"' + (type === 'u' ? ' placeholder="https://"' : '') + '>');
    if (type === 'n') return A.field(label, '<input class="am-in" name="' + name + '" type="number" step="any" min="0"' + req + keep + ' value="' + e(def) + '">');
    if (type === 'd') return A.field(label, '<input class="am-in" name="' + name + '" type="date"' + req + '>');
    if (type === 'a') return A.field(label, '<textarea name="' + name + '" id="z-' + id + '-' + name + '" rows="' + (x.rows || 4) + '" maxlength="' + (x.max || 6000) + '"' + req + keep + '>' + e(kept || '') + '</textarea>') + (x.mic ? '<div class="as-itm">' + micBtn('z-' + id + '-' + name) + '</div>' : '');
    if (type === 's') return A.field(label, sel(name, x.opts, def).replace('<select ', '<select' + keep + ' '));
    if (type === 'c') return '<label class="am-chk"><input type="checkbox" name="' + name + '"> ' + e(t(label)) + '</label>';
    if (type === 'l') return A.field(label, '<input class="am-in" name="' + name + '" maxlength="600">');
    if (type === 'k') return '<p class="am-hint">' + e(t(label)) + '</p><div class="as-itm">' + x.opts.map(o => '<label class="am-chk"><input type="checkbox" name="' + name + '" value="' + o[0] + '" checked> ' + e(t(o[1])) + '</label>').join('') + '</div>';
    if (type === 'ld') { const ls = (H.drafts || []).filter(d => /^(lesson|vscript|script)$/.test(d.helper)); return ls.length ? A.field(label, sel(name, [['', 'None']].concat(ls.map(d => [d.id, d.title])))) : ''; }
    if (type === 'rep') return '<p class="am-hint">' + e(t(label)) + '</p><div class="ah-rep">' + REP.map(r => '<label class="am-chk"><input type="number" class="am-in ah-n" name="rep_' + r[0] + '" min="0" max="20" step="1" value="0"> ' + e(t(r[1])) + '</label>').join('') + '</div>';
    if (type === 'posts') return A.field(label, '<textarea name="posts" rows="5" maxlength="20000" placeholder="' + e(t('Paste posts, with a line of three dashes between them')) + '"></textarea>');
    return '';
  }
  const formHtml = (id, s) => '<form class="as-add as-iform" data-h-form="z:' + id + '">' + (s.f || []).map(f => fieldHtml(id, f)).join('') + A.go(s.go || 'Run', id) + '</form>';
  function readForm(id, fd){
    const s = SPEC[id], o = {};
    for (const [name, type] of s.f || []) {
      const v = fd.get(name);
      if (type === 'c') { if (fd.get(name)) o[name] = true; continue; }
      if (type === 'k') { o[name] = fd.getAll(name); continue; }
      if (type === 'rep') { const items = {}; for (const r of REP) { const n = +fd.get('rep_' + r[0]) || 0; if (n > 0) items[r[0]] = n; } o.items = items; continue; }
      if (type === 'posts') { const p = String(v || '').split(/\n-{3,}\n/).map(x => x.trim()).filter(x => x.length > 50); if (p.length) o.posts = p; continue; }
      const str = String(v == null ? '' : v).trim(); if (str === '') continue;
      if (type === 'n') o[name] = +str; else if (type === 'l') o[name] = str.split(/[,\n]+/).map(x => x.trim()).filter(Boolean); else o[name] = type === 'a' ? String(v) : str;
    }
    return o;
  }
  function autoRun(id){
    const s = SPEC[id]; if (!s.auto || S.loaded[id]) return;
    S.loaded[id] = true; setTimeout(() => A.run(id, Object.assign({}, s.auto)), 0);
  }
  const again = (id, label) => '<div class="as-itm">' + A.b('data-hx-zrun="' + id + '"', label || 'Run again', 'as-link') + (SPEC[id].save ? A.b('data-hx-zsave="' + id + '"', 'Save as a draft', 'as-link') : '') + '</div>';
  const out = id => H.out[id] || null;
  const links = list => list && list.length ? '<ul class="am-list">' + list.map(x => '<li>' + e(x[0]) + (x[1] ? ' <a href="' + e(x[1]) + '" target="_blank" rel="noopener noreferrer">' + e(t('Open')) + '</a>' : '') + '</li>').join('') + '</ul>' : '';
  const safe = u => { try { const x = new URL(u); return x.protocol === 'https:' ? x.href : ''; } catch (_) { return ''; } };
  const checks = r => (Array.isArray(r.check) ? r.check : r.check ? [r.check] : []).map(c => '<p class="am-need">' + e(c) + '</p>').join('') + (r.note ? '<p class="am-hint">' + e(r.note) + '</p>' : '');
  const plainOut = (id, r) => '<div class="am-reph"><b translate="no">' + e(r.title || '') + '</b>' + A.copyBtn('out:' + id) + '</div>' + A.pre(r.body || '') + checks(r);

  // ---------- views
  for (const [id, s] of Object.entries(SPEC)) {
    if (X.views[id] && !s.custom) continue;
    X.views[id] = () => { autoRun(id); return A.hint(s.hint) + (CUSTOM[id] ? CUSTOM[id](s) : (s.f ? formHtml(id, s) : '') + (s.auto && !s.f ? (H.busy[id] ? '<p class="as-none">' + e(t('Loading…')) + '</p>' : again(id)) : '') + A.resultBox(id)) + (s.auto && !s.save ? '' : A.recent(id, 3)); };
  }
  for (const id of Object.keys(SPEC)) if (!X.extra[id]) X.extra[id] = r => plainOut(id, r);

  const STAGES = ['New', 'Talking', 'Offer sent', 'Under contract', 'Marketing', 'Closed', 'Dead'];
  const CUSTOM = {
    board:() => {
      const r = out('board');
      if (H.busy.board && !r) return '<p class="as-none">' + e(t('Loading…')) + '</p>';
      if (!r) return again('board', 'Load the board') + A.resultBox('board');
      if (!(r.columns || []).length) return A.pre(r.body) + (safe(r.link) ? '<p class="am-code"><a href="' + e(safe(r.link)) + '">' + e(t('Open the Deal CRM')) + '</a></p>' : '');
      return A.pre(r.body) + r.columns.map(c => '<section class="as-grp"><h3>' + e(t(c.stage)) + ' (' + c.deals.length + ')</h3><ul class="am-list">' + c.deals.slice(0, 30).map(d =>
        '<li><div class="am-reph"><b translate="no">' + e(d.label) + '</b><span>' + (d.follow_up ? e(t('Follow up')) + ' ' + e(d.follow_up) : '') + (d.late ? ' · <span class="am-need">' + e(t('late')) + '</span>' : '') + (d.quiet != null ? ' · ' + e(d.quiet) + ' ' + e(t('days quiet')) : '') + '</span></div>' +
        '<form class="as-itm" data-h-form="z:boardmove"><input type="hidden" name="id" value="' + e(d.id) + '">' + sel('stage', STAGES.map(x => [x, x]), d.stage) + '<input class="am-in" type="date" name="follow_up" min="' + today() + '" aria-label="' + e(t('Next follow-up')) + '">' +
        '<button type="submit" class="as-link">' + e(t('Move')) + '</button></form>' + (H.confirm && H.confirm.kind === 'h3' && H.confirm.ref === 'board:' + d.id ? A.confirmBox() : '') + '</li>').join('') + '</ul></section>').join('') + again('board', 'Refresh');
    },
    callnotes:s => {
      const r = out('callnotes'), deals = (out('board') && out('board').columns || []).flatMap(c => c.deals).filter(d => d.stage !== 'Closed' && d.stage !== 'Dead');
      if (!out('board') && !S.loaded.board) { S.loaded.board = true; A.call('/helper', { id:'board', input:{} }).then(x => { H.out.board = x; A.redraw(); }).catch(() => {}); }
      let extra = '';
      if (r && r.proposed) {
        extra = '<form class="as-add as-iform" data-h-form="z:callapply"><b class="am-hint">' + e(t('Save to a deal')) + '</b>' +
          A.field('Deal', sel('deal_id', [['', 'Pick a deal']].concat(deals.map(d => [d.id, d.label + ' (' + d.stage + ')'])), r.deal_id || '')) + A.field('Stage', sel('stage', STAGES.slice(0, 5).concat('Dead').map(x => [x, x]), r.proposed.stage)) +
          A.field('Call back on', '<input class="am-in" type="date" name="follow_up" min="' + today() + '" value="' + e(r.proposed.follow_up) + '">') + '<div class="as-addrow"><button type="submit" class="as-btn">' + e(t('Save to the deal')) + '</button></div></form>' +
          (H.confirm && H.confirm.kind === 'h3' && H.confirm.ref === 'callnotes' ? A.confirmBox() : '');
      }
      return formHtml('callnotes', s) + A.resultBox('callnotes') + extra;
    },
    flyer:s => formHtml('flyer', s) + A.resultBox('flyer') + (out('flyer') && out('flyer').html ? '<div class="as-itm">' + A.b('data-hx-zflyer="1"', 'Download the printable page', 'as-link') + '</div>' : ''),
    certs:() => { const r = out('certs'); return again('certs') + A.b('data-hx-zcertnote="1"', 'Draft a congratulations note', 'as-link') + A.resultBox('certs') + '<p class="am-code"><a href="/app/#certs/cold">' + e(t('Open Course certificates')) + '</a></p>'; },
    propfollow:() => again('propfollow') + A.b('data-hx-zpropnote="1"', 'Draft a follow-up message', 'as-link') + A.resultBox('propfollow'),
    jobscan:s => {
      const r = out('jobscan');
      return formHtml('jobscan', s) + (H.err.jobscan ? A.failNote(H.err.jobscan) : '') + (r ? '<div class="am-jobl">' + A.pre(r.body.split('\n').slice(0, 3).join('\n')) +
        ((r.jobs || []).length ? '<ul class="am-list">' + r.jobs.map(j => '<li><div class="am-reph"><b translate="no">' + e(j.title) + '</b><span translate="no">' + e(j.company || '') + (j.pay ? ' · ' + e(j.pay) : '') + ' · ' + e(j.board) + '</span></div><p class="am-hint" translate="no">' + e(j.where || '') + '</p>' +
          (safe(j.url) ? '<p class="am-code"><a href="' + e(safe(j.url)) + '" target="_blank" rel="noopener noreferrer">' + e(t('Open the job')) + '</a></p>' : '') + '</li>').join('') + '</ul><p class="am-hint">' + e(t('Check each post yourself before you apply; a real employer won’t ask you for fees or bank details.')) + '</p>' : '') + '</div>' : '');
    },
    translate:s => {
      const r = out('translate');
      return formHtml('translate', s) + (H.err.translate ? A.failNote(H.err.translate) : '') + (r ? '<div class="am-jobl"><div class="am-reph"><b>' + e(t('Translation')) + '</b>' + A.copyBtn('out:translate') + '</div><p class="ah-big" dir="auto" translate="no">' + e(r.text) + '</p>' + checks(r) +
        (window.speechSynthesis ? '<div class="as-itm">' + A.b('data-hx-zsay="translate"', 'Read it aloud', 'as-link') + '</div>' : '') + '</div>' : '');
    },
    printcost:s => formHtml('printcost', s) + A.resultBox('printcost'),
    drill:() => {
      const d = S.live.drill || {};
      if (!d.objection) return '<div class="as-addrow">' + A.b('data-hx-zdrill="1"' + (d.busy ? ' disabled' : ''), d.busy ? 'Working on it…' : 'Give me an objection', 'as-btn') + '</div>' + (d.err ? A.failNote(d.err) : '');
      return '<div class="am-jobl"><p class="am-hint">' + e(t('The seller says:')) + '</p><p class="ah-big" translate="no">“' + e(d.objection) + '”</p>' + (window.speechSynthesis ? A.b('data-hx-zsayit="' + e(d.objection) + '"', 'Hear it', 'as-link') : '') + '</div>' +
        '<form class="as-add as-iform" data-h-form="z:drillans">' + A.field('Your answer', '<textarea name="answer" id="z-drill" rows="3" maxlength="2000" required></textarea>') + '<div class="as-itm">' + micBtn('z-drill') + '</div>' +
        '<div class="as-addrow"><button type="submit" class="as-go"' + (d.busy ? ' disabled' : '') + '>' + e(t(d.busy ? 'Working on it…' : 'Score my answer')) + '</button></div></form>' + (d.err ? A.failNote(d.err) : '') +
        (d.result ? '<div class="am-jobl">' + A.pre(d.result.body) + (d.result.stats ? '<p class="am-hint">' + e(t('Streak')) + ': ' + e(d.result.stats.streak) + ' · ' + e(t('This week')) + ': ' + e(d.result.stats.week_avg == null ? '-' : d.result.stats.week_avg) + '</p>' : '') + A.b('data-hx-zdrill="1"', 'Next objection', 'as-btn') + '</div>' : '');
    },
    warmup:() => {
      const w = S.live.warmup || {};
      if (!w.rounds) return '<div class="as-addrow">' + A.b('data-hx-zwarm="1"' + (w.busy ? ' disabled' : ''), w.busy ? 'Working on it…' : 'Start the warm-up', 'as-btn') + '</div>' + (w.err ? A.failNote(w.err) : '');
      if (w.result) return '<div class="am-jobl">' + A.pre(w.result.body) + A.b('data-hx-zwarm="1"', 'Another warm-up', 'as-btn') + '</div>';
      return '<form class="as-add as-iform" data-h-form="z:warmans">' + w.rounds.map((r, i) => '<p class="am-hint"><b>' + (i + 1) + '.</b> <span translate="no">“' + e(r.objection) + '”</span></p><textarea name="a' + i + '" id="z-warm-' + i + '" rows="2" maxlength="600"></textarea><div class="as-itm">' + micBtn('z-warm-' + i) + '</div>').join('') +
        '<div class="as-addrow"><button type="submit" class="as-go"' + (w.busy ? ' disabled' : '') + '>' + e(t(w.busy ? 'Working on it…' : 'Score the warm-up')) + '</button></div></form>' + (w.err ? A.failNote(w.err) : '');
    },
    interview:() => {
      const v = S.live.interview;
      if (!v) return '<form class="as-add as-iform" data-h-form="z:ivstart">' + A.field('Role', sel('role', [['sales', 'Remote sales rep'], ['setter', 'Appointment setter'], ['acquisitions', 'Acquisitions specialist'], ['closer', 'High-ticket closer'], ['ops', 'Operations coordinator'], ['va', 'Virtual assistant']])) +
        A.field('Job post (optional)', '<textarea name="post" rows="4" maxlength="3000"></textarea>') + '<div class="as-addrow"><button type="submit" class="as-go">' + e(t('Start the interview')) + '</button></div></form>';
      return '<ul class="am-list">' + v.lines.map(x => '<li class="' + (x.r === 'me' ? 'ah-me' : 'ah-them') + '"><b>' + e(t(x.r === 'me' ? 'You' : 'Interviewer')) + ':</b> <span translate="no">' + e(x.t) + '</span></li>').join('') + '</ul>' +
        (v.result ? '<div class="am-jobl">' + A.pre(v.result.body) + A.b('data-hx-zivreset="1"', 'New interview', 'as-btn') + '</div>' :
          '<form class="as-add as-iform" data-h-form="z:ivsay">' + A.field('Your answer', '<textarea name="say" id="z-iv" rows="3" maxlength="800"></textarea>') + '<div class="as-itm">' + micBtn('z-iv') + '</div>' +
          '<div class="as-addrow"><button type="submit" class="as-go"' + (v.busy ? ' disabled' : '') + '>' + e(t(v.busy ? 'Working on it…' : 'Answer')) + '</button>' + A.b('data-hx-zivend="1"' + (v.busy ? ' disabled' : ''), 'Finish and score me', 'as-link') + '</div></form>') + (v.err ? A.failNote(v.err) : '');
    },
    cards:() => {
      const c = S.live.cards;
      if (!c) { S.live.cards = { loading:true }; A.call('/helper', { id:'cards', input:{} }).then(r => { S.live.cards = r; A.redraw(); }).catch(er => { S.live.cards = { err:er.message }; A.redraw(); }); }
      const cur = c && (c.due || [])[0];
      return (c && c.loading ? '<p class="as-none">' + e(t('Loading…')) + '</p>' : c && c.err ? A.failNote(c.err) : c ? '<p class="am-hint">' + e(c.body) + '</p>' : '') +
        (cur ? '<div class="am-jobl"><p class="am-hint">' + e(cur.deck) + '</p><p class="ah-big" translate="no">' + e(cur.front) + '</p>' + (S.flip ? '<p translate="no">' + e(cur.back) + '</p><div class="as-itm">' +
          [[1, 'Missed it'], [3, 'Hard'], [4, 'Good'], [5, 'Easy']].map(g => A.b('data-hx-zgrade="' + cur.id + ':' + g[0] + '"', g[1], 'as-link')).join('') + '</div>' : A.b('data-hx-zflip="1"', 'Show the answer', 'as-btn')) + '</div>' : '') +
        '<form class="as-add as-iform" data-h-form="z:cardsmake"><b class="am-hint">' + e(t('Make cards')) + '</b>' + fieldHtml('cards', ['draft_id', 'ld', 'From a lesson draft (optional)']) + A.field('Or paste a lesson', '<textarea name="text" rows="5" maxlength="16000"></textarea>') +
        A.field('Deck name (optional)', '<input class="am-in" name="deck" maxlength="60">') + A.field('How many', '<input class="am-in" type="number" name="count" min="4" max="30" value="12">') + A.go('Make cards', 'cards') + '</form>' + (H.err.cards ? A.failNote(H.err.cards) : '');
    },
    content:() => {
      const r = out('content');
      if (!r && !S.loaded.content) { S.loaded.content = true; setTimeout(() => A.run('content', {}), 0); }
      const ST2 = [['idea', 'Idea'], ['drafted', 'Drafted'], ['posted', 'Posted'], ['skipped', 'Skipped']];
      return '<form class="as-add as-iform" data-h-form="z:contentplan">' + '<p class="am-hint">' + e(t('Channels')) + '</p><div class="as-itm">' + [['tiktok', 'TikTok'], ['linkedin', 'LinkedIn'], ['animation', 'Animation'], ['youtube', 'YouTube'], ['instagram', 'Instagram']].map(o => '<label class="am-chk"><input type="checkbox" name="channels" value="' + o[0] + '"' + (['tiktok', 'linkedin', 'animation'].includes(o[0]) ? ' checked' : '') + '> ' + e(t(o[1])) + '</label>').join('') + '</div>' +
        A.field('Posts per channel this week', '<input class="am-in" type="number" name="per_week" min="1" max="7" value="3">') + A.field('Focus this week (optional)', '<input class="am-in" name="focus" maxlength="600">') + A.go('Plan the week', 'content') + '</form>' + (H.err.content ? A.failNote(H.err.content) : '') +
        (r && (r.items || []).length ? '<ul class="am-list">' + r.items.map(x => '<li><div class="am-reph"><b translate="no">' + e(x.channel) + ' · ' + e(x.day) + '</b>' + sel('st_' + x.id, ST2, x.status).replace('<select ', '<select data-hx-zst="' + x.id + '" ') + '</div><p translate="no">' + e(x.idea) + '</p><div class="as-itm">' + A.b('data-hx-zwrite="' + x.id + '"' + (H.busy.content_write ? ' disabled' : ''), 'Write it', 'as-link') + '</div></li>').join('') + '</ul>' : r ? A.pre(r.body) : '') +
        (H.out.content_write ? '<div class="am-jobl">' + plainOut('content_write', H.out.content_write) + '</div>' : '') + (H.err.content_write ? A.failNote(H.err.content_write) : '');
    },
    fixes:() => {
      const r = out('fixes');
      return again('fixes', 'Refresh') + A.b('data-hx-zfixrun="1"' + (H.busy.fixes ? ' disabled' : ''), 'Learn from my thumbs-down now', 'as-link') + (H.err.fixes ? A.failNote(H.err.fixes) : '') + (r ? '<p class="am-hint">' + e(r.body) + '</p>' +
        ((r.rules || []).length ? '<ul class="am-list">' + r.rules.map(x => '<li><div class="am-reph"><b translate="no">' + e(x.rule) + '</b><span>' + e(t(x.status === 'on' ? 'On' : x.status === 'off' ? 'Off' : 'Waiting for you')) + '</span></div>' + (x.question ? '<p class="am-hint" translate="no">' + e(t('From')) + ': ' + e(String(x.question).slice(0, 160)) + '</p>' : '') +
          '<div class="as-itm">' + (x.status !== 'on' ? A.b('data-hx-zfix="' + x.id + ':on"', 'Turn on', 'as-link') : '') + (x.status !== 'off' ? A.b('data-hx-zfix="' + x.id + ':off"', 'Turn off', 'as-link') : '') + '</div></li>').join('') + '</ul>' : '') : '');
    },
    habits:() => {
      const r = out('habits');
      return (r ? (r.habits || []).length ? '<p class="am-hint">' + e(t('Weekly score')) + ': ' + e(r.week == null ? '-' : r.week + '%') + '</p><ul class="am-list">' + r.habits.map(x => '<li><div class="am-reph"><b translate="no">' + (x.today ? '✓ ' : '') + e(x.name) + '</b><span>' + e(x.week) + ' / ' + e(x.of) + ' · ' + e(t('streak')) + ' ' + e(x.streak) + '</span></div>' +
        (!x.today ? '<div class="as-itm">' + A.b('data-hx-zhabit="' + x.id + '"', 'Done today', 'as-link') + '</div>' : '') + (H.confirm && H.confirm.kind === 'h3' && H.confirm.ref === 'habit:' + x.id ? A.confirmBox() : '') + '</li>').join('') + '</ul>' : A.pre(r.body) + '<p class="am-code"><a href="/app/#me">' + e(t('Open your Me page')) + '</a></p>' : '<p class="as-none">' + e(t('Loading…')) + '</p>') + (H.err.habits ? A.failNote(H.err.habits) : '');
    },
    goals:() => {
      const r = out('goals');
      return (r ? (r.goals || []).length ? A.pre(r.body) + r.goals.map(g => '<form class="as-itm" data-h-form="z:goalupd"><input type="hidden" name="id" value="' + e(g.id) + '"><b translate="no">' + e(g.name) + '</b> <input class="am-in ah-n" type="number" name="saved" min="0" step="any" value="' + e(g.saved) + '" aria-label="' + e(t('Saved so far')) + '"><button type="submit" class="as-link">' + e(t('Update saved')) + '</button></form>' + (H.confirm && H.confirm.kind === 'h3' && H.confirm.ref === 'goal:' + g.id ? A.confirmBox() : '')).join('') :
        A.pre(r.body) + '<p class="am-code"><a href="/cash/">' + e(t('Open your Cash page')) + '</a></p>' : '<p class="as-none">' + e(t('Loading…')) + '</p>') + (H.err.goals ? A.failNote(H.err.goals) : '');
    },
    gym:() => {
      const r = out('gym');
      return (r ? A.pre(r.body) : '<p class="as-none">' + e(t('Loading…')) + '</p>') + (H.err.gym ? A.failNote(H.err.gym) : '') +
        '<form class="as-add as-iform" data-h-form="z:gymlog"><b class="am-hint">' + e(t('Log a workout')) + '</b>' + A.field('Day', '<input class="am-in" type="date" name="day" value="' + today() + '" max="' + today() + '">') +
        A.field('Minutes', '<input class="am-in" type="number" name="minutes" min="1" max="600" value="60">') + A.field('Note (optional)', '<input class="am-in" name="note" maxlength="1000">') + '<div class="as-addrow"><button type="submit" class="as-btn">' + e(t('Log it')) + '</button></div></form>' +
        (H.confirm && H.confirm.kind === 'h3' && H.confirm.ref === 'gym' ? A.confirmBox() : '');
    },
    receipt:() => {
      const r = out('receipt'), en = r && r.entry;
      return '<form class="as-add as-iform" data-h-form="z:receiptread">' + A.field('Photo of the receipt', '<input type="file" name="photo" accept="image/*" capture="environment">') + A.field('Or paste the receipt text', '<textarea name="text" rows="4" maxlength="6000"></textarea>') + A.go('Read the receipt', 'receipt') + '</form>' + (H.err.receipt ? A.failNote(H.err.receipt) : '') +
        (en ? '<form class="as-add as-iform" data-h-form="z:receiptsave"><b class="am-hint">' + e(t('Check before you save')) + '</b>' + (r.note ? '<p class="am-need">' + e(r.note) + '</p>' : '') +
          A.field('Shop', '<input class="am-in" name="title" maxlength="120" value="' + e(en.title) + '">') + A.field('Amount', '<input class="am-in" type="number" step="0.01" min="0" name="amount" required value="' + e(en.amount == null ? '' : en.amount) + '">') +
          A.field('Currency', sel('currency', [['EGP', 'EGP'], ['USD', 'USD']], en.currency)) + A.field('Date', '<input class="am-in" type="date" name="date" max="' + today() + '" value="' + e(en.date) + '">') + A.field('Category', '<input class="am-in" name="category" maxlength="40" value="' + e(en.category) + '">') +
          '<label class="am-chk"><input type="checkbox" name="personal"> ' + e(t('Personal')) + '</label><div class="as-addrow"><button type="submit" class="as-btn">' + e(t('Add to Cash')) + '</button></div></form>' + (H.confirm && H.confirm.kind === 'h3' && H.confirm.ref === 'receipt' ? A.confirmBox() : '') : '') +
        (r && r.saved ? A.pre(r.body) : '');
    },
    meals:s => {
      const lk = S.live.meals || {};
      return formHtml('meals', s) + A.resultBox('meals') + '<form class="as-add as-iform" data-h-form="z:mealprice"><b class="am-hint">' + e(t('Prices you pay')) + '</b>' + A.field('Item', '<input class="am-in" name="item" maxlength="80" required>') +
        A.field('Price (EGP)', '<input class="am-in" type="number" step="0.01" min="0" name="price_egp">') + A.field('Per', sel('unit', [['kg', 'kg'], ['piece', 'piece'], ['liter', 'liter'], ['pack', 'pack']])) +
        '<div class="as-addrow"><button type="submit" class="as-btn">' + e(t('Save price')) + '</button>' + A.b('data-hx-zlookup="1"', 'Look it up online', 'as-link') + '</div></form>' + (lk.note ? '<p class="am-hint">' + e(lk.note) + '</p>' : '') +
        (lk.found ? '<div class="as-itm">' + A.b('data-hx-zusefound="1"', 'Save this price', 'as-link') + '</div>' : '') + (H.confirm && H.confirm.kind === 'h3' && H.confirm.ref === 'meal' ? A.confirmBox() : '');
    },
  };

  // ---------- forms
  X.submit = async function(id, fd, val){
    if (!/^z:/.test(id)) return base.submit(id, fd, val);
    const k = id.slice(2), run = A.run;
    if (SPEC[k]) {
      const o = readForm(k, fd);
      if (k === 'printcost' && o.remember) { delete o.remember; const keep = {}; for (const x of ['kg_price', 'kwh_price', 'watts']) if (o[x] > 0) keep['print_' + x] = o[x]; if (Object.keys(keep).length) A.call('/helpers/settings', keep).then(r => { H.settings = r.settings || H.settings; }).catch(() => {}); }
      return run(k, o);
    }
    switch (k) {
      case 'boardmove': {
        const d = (out('board').columns || []).flatMap(c => c.deals).find(x => x.id === val('id')); if (!d) return;
        const move = { id:val('id'), stage:val('stage') }; if (val('follow_up')) move.follow_up = val('follow_up');
        H.confirm = { kind:'h3', ref:'board:' + d.id, id:'board', input:{ move }, head:'Move this deal?', lines:[d.label + ': ' + d.stage + ' → ' + move.stage + (move.follow_up ? ', ' + t('follow up') + ' ' + move.follow_up : '')] };
        return A.redraw();
      }
      case 'callapply': {
        if (!val('deal_id')) { H.note = t('Pick the deal first.'); return A.redraw(); }
        const deals = (out('board') && out('board').columns || []).flatMap(c => c.deals), d = deals.find(x => x.id === val('deal_id')) || {};
        H.confirm = { kind:'h3', ref:'callnotes', id:'callnotes', input:{ apply:{ deal_id:val('deal_id'), stage:val('stage'), follow_up:val('follow_up') } }, head:'Save this to the deal?', lines:[(d.label || '') + ': ' + val('stage') + (val('follow_up') ? ', ' + t('call back') + ' ' + val('follow_up') : '')], after:() => { H.out.board = null; S.loaded.board = false; } };
        return A.redraw();
      }
      case 'drillans': return live('drill', { objection:S.live.drill.objection, answer:val('answer') }, (d, r) => { d.result = r; });
      case 'warmans': {
        const w = S.live.warmup, answers = w.rounds.map((r, i) => ({ objection:r.objection, answer:val('a' + i) })).filter(a => a.answer);
        if (!answers.length) { w.err = t('Answer at least one first.'); return A.redraw(); }
        return live('warmup', { answers }, (x, r) => { x.result = r; });
      }
      case 'ivstart': S.live.interview = { role:val('role'), post:val('post'), lines:[] }; return ivTurn();
      case 'ivsay': { const v = S.live.interview, s = val('say'); if (!s) return; v.lines.push({ r:'me', t:s }); return ivTurn(); }
      case 'cardsmake': {
        const o = { make:true, text:String(fd.get('text') || ''), deck:val('deck'), count:+val('count') || 12 }; if (val('draft_id')) o.draft_id = val('draft_id');
        await run('cards', o); if (H.out.cards) { S.live.cards = H.out.cards; H.out.cards = null; } return A.redraw();
      }
      case 'contentplan': return run('content', { plan:true, channels:fd.getAll('channels'), per_week:+val('per_week') || 3, focus:val('focus') });
      case 'goalupd': {
        const g = (out('goals').goals || []).find(x => String(x.id) === val('id')); if (!g) return;
        H.confirm = { kind:'h3', ref:'goal:' + g.id, id:'goals', input:{ update:{ id:g.id, saved:+val('saved') } }, head:'Update this goal?', lines:[g.name + ': ' + (+val('saved')).toLocaleString('en-US') + ' EGP ' + t('saved')] };
        return A.redraw();
      }
      case 'gymlog': H.confirm = { kind:'h3', ref:'gym', id:'gym', input:{ log:true, day:val('day'), minutes:+val('minutes') || 60, note:val('note') }, head:'Log this workout?', lines:[val('day') + ': ' + (+val('minutes') || 60) + ' ' + t('minutes')] }; return A.redraw();
      case 'receiptread': {
        const f = fd.get('photo'), o = { text:val('text') };
        if (f && f.size) { if (f.size > 8e6) { H.err.receipt = t('That photo is too big. Try one under 8 MB.'); return A.redraw(); } o.images = [await shrink(f)]; }
        return run('receipt', o);
      }
      case 'receiptsave': {
        const entry = { title:val('title'), party:val('title'), amount:+val('amount'), currency:val('currency'), date:val('date'), category:val('category'), personal:!!fd.get('personal') };
        if (!(entry.amount > 0)) { H.note = t('Enter the amount.'); return A.redraw(); }
        H.confirm = { kind:'h3', ref:'receipt', id:'receipt', input:{ save:true, entry }, head:'Add this expense to your Cash page?', lines:[entry.title + ': ' + entry.amount.toLocaleString('en-US') + ' ' + entry.currency + ', ' + entry.date + ', ' + entry.category] };
        return A.redraw();
      }
      case 'mealprice': {
        const p = { item:val('item'), price_egp:+val('price_egp'), unit:val('unit') };
        if (!p.item || !(val('price_egp') !== '')) { H.note = t('Enter the item and its price.'); return A.redraw(); }
        H.confirm = { kind:'h3', ref:'meal', id:'meals', input:{ price:p }, head:'Save this price?', lines:[p.item + ': ' + p.price_egp + ' EGP / ' + p.unit] };
        return A.redraw();
      }
    }
    return false;
  };
  // a run that keeps its own state (drill, warm-up, interview)
  async function live(id, input, done){
    const x = S.live[id] = S.live[id] || {}; x.busy = true; x.err = ''; A.redraw();
    try { const r = await A.call('/helper', { id, input }); done(x, r); } catch (er) { x.err = er.message; }
    x.busy = false; A.redraw();
  }
  async function ivTurn(){
    const v = S.live.interview; v.busy = true; v.err = ''; A.redraw();
    try { const r = await A.call('/helper', { id:'interview', input:{ role:v.role, post:v.post, transcript:v.lines } }); if (r.say) { v.lines.push({ r:'them', t:r.say }); say(r.say); } }
    catch (er) { v.err = er.message; }
    v.busy = false; A.redraw();
  }
  function shrink(file){
    return new Promise((res, rej) => {
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => { const m = 1400, s = Math.min(1, m / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', 0.82)); };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error(t('Couldn’t open that photo.'))); };
      img.src = url;
    });
  }

  // ---------- buttons
  X.click = async function(k, v, el){
    if (!/^hxZ/.test(k)) return base.click(k, v, el);
    switch (k) {
      case 'hxZrun': S.loaded[v] = true; return A.run(v, Object.assign({}, SPEC[v].auto || {}));
      case 'hxZsave': return A.run(v, Object.assign({}, SPEC[v].auto || {}, { save:true }));
      case 'hxZcertnote': return A.run('certs', { note:true });
      case 'hxZpropnote': return A.run('propfollow', { draft:true });
      case 'hxZfixrun': return A.run('fixes', { run:true });
      case 'hxZfix': { const [id, status] = v.split(':'); return A.run('fixes', { set:{ id, status } }); }
      case 'hxZdrill': S.live.drill = {}; return live('drill', {}, (d, r) => { d.objection = r.objection; d.cat = r.cat; d.result = null; });
      case 'hxZwarm': S.live.warmup = {}; return live('warmup', {}, (w, r) => { w.rounds = r.rounds; w.result = null; });
      case 'hxZivend': { const v2 = S.live.interview; v2.busy = true; A.redraw(); try { v2.result = await A.call('/helper', { id:'interview', input:{ role:v2.role, post:v2.post, transcript:v2.lines, feedback:true } }); } catch (er) { v2.err = er.message; } v2.busy = false; return A.redraw(); }
      case 'hxZivreset': S.live.interview = null; return A.redraw();
      case 'hxZflip': S.flip = true; return A.redraw();
      case 'hxZgrade': { const [id, g] = v.split(':'); S.flip = false; try { S.live.cards = await A.call('/helper', { id:'cards', input:{ grade:{ id, score:+g } } }); } catch (er) { H.note = er.message; } return A.redraw(); }
      case 'hxZwrite': return A.run('content_write', { id:v });
      case 'hxZhabit': { const h = (out('habits').habits || []).find(x => x.id === v); H.confirm = { kind:'h3', ref:'habit:' + v, id:'habits', input:{ check:{ id:v, day:today(), done:true } }, head:'Mark this habit done today?', lines:[h ? h.name : ''] }; return A.redraw(); }
      case 'hxZflyer': { const r = out('flyer'); if (r && r.html) A.save(new Blob([r.html], { type:'text/html' }), A.fileName(r.title || 'flyer') + '.html'); return; }
      case 'hxZsay': { const r = out(v); if (r) say(r.text || r.body, r.to === 'ar' ? 'ar-EG' : 'en-US'); return; }
      case 'hxZsayit': say(v); return;
      case 'hxZmic': return toggleListen(v);
      case 'hxZlookup': {
        const f = el.closest('form'), item = f && f.querySelector('[name=item]').value.trim(); if (!item) { H.note = t('Type the item first.'); return A.redraw(); }
        S.live.meals = { note:t('Looking it up…') }; A.redraw();
        try { const r = await A.call('/helper', { id:'meals', input:{ lookup:item } }); S.live.meals = { note:r.body, found:r.found }; } catch (er) { S.live.meals = { note:er.message }; }
        return A.redraw();
      }
      case 'hxZusefound': { const f = S.live.meals && S.live.meals.found; if (!f) return; H.confirm = { kind:'h3', ref:'meal', id:'meals', input:{ price:f }, head:'Save this price?', lines:[f.item + ': ' + f.price_egp + ' EGP / ' + f.unit, f.source] }; return A.redraw(); }
    }
  };
  X.input = function(el){
    const d = el.dataset;
    if (d.hxZkeep) { S.edits[d.hxZkeep] = el.value; return; }
    if (d.hxZst) { if (S.edits['st.' + d.hxZst] === el.value) return; S.edits['st.' + d.hxZst] = el.value; A.call('/helper', { id:'content', input:{ set:{ id:d.hxZst, status:el.value } } }).then(r => { H.out.content = r; A.redraw(); }).catch(er => { H.note = er.message; A.redraw(); }); return; }
    return base.input(el);
  };
  X.confirm = async function(c){
    if (c.kind !== 'h3') return base.confirm(c);
    const r = await A.call('/helper', { id:c.id, input:Object.assign({}, c.input, { confirmed:true }) });
    if (c.id === 'meals') { S.live.meals = null; H.note = r.body; }
    else if (c.id === 'callnotes') H.note = r.body;
    else H.out[c.id] = r;
    if (c.after) c.after();
    if (!H.note) H.note = t('Saved.');
  };
  X.draftExtra = d => base.draftExtra(d) + (d.helper === 'flyer' && d.data && d.data.html ? A.b('data-hx-zflyerd="' + d.id + '"', 'Download page', 'as-link') : '');
  const clickBase2 = X.click;
  X.click = async function(k, v, el){
    if (k === 'hxZflyerd') { const d = (H.drafts || []).find(x => x.id === v); if (d) A.save(new Blob([d.data.html], { type:'text/html' }), A.fileName(d.title) + '.html'); return; }
    return clickBase2(k, v, el);
  };

  // ---------- voice in and out
  let rec = null;
  function say(text, lang){
    try { if (!window.speechSynthesis) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(String(text).slice(0, 1500)); u.lang = lang || 'en-US'; const vv = speechSynthesis.getVoices().find(x => x.lang === u.lang) || speechSynthesis.getVoices().find(x => x.lang.startsWith(u.lang.slice(0, 2))); if (vv) u.voice = vv; speechSynthesis.speak(u); } catch (_) {}
  }
  function stopListen(){ try { rec && rec.stop(); } catch (_) {} rec = null; S.listening = null; }
  function toggleListen(target){
    if (!SR) return;
    if (S.listening === target) { stopListen(); return A.redraw(); }
    stopListen();
    const box = document.getElementById(target); if (!box) return;
    rec = new SR(); rec.lang = /[؀-ۿ]/.test(box.value) || document.documentElement.lang === 'ar' ? 'ar-EG' : 'en-US'; rec.interimResults = false; rec.continuous = true;
    rec.onresult = ev => { const said = Array.from(ev.results).slice(ev.resultIndex).map(r => r[0].transcript).join(' ').trim(); const b = document.getElementById(target); if (b && said) { b.value = (b.value ? b.value + ' ' : '') + said; if (b.dataset.hxZkeep) S.edits[b.dataset.hxZkeep] = b.value; } };
    rec.onerror = () => { stopListen(); H.note = t('The microphone didn’t work. Allow it for this site, or type instead.'); A.redraw(); };
    rec.onend = () => { if (S.listening === target) { S.listening = null; A.redraw(); } };
    try { rec.start(); S.listening = target; } catch (_) { S.listening = null; }
    A.redraw();
  }

  // ---------- settings
  X.settingsHtml = s => {
    const chk = (n, v, label) => '<label class="am-chk"><input type="checkbox" name="' + n + '"' + (v !== false ? ' checked' : '') + '> ' + e(t(label)) + '</label>';
    const tm = (n, label, def) => A.field(label, '<input class="am-in" type="time" name="' + n + '" value="' + e(s[n] || def) + '">');
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], dow = (n, def) => sel(n, days.map(d => [d, d]), s[n] || def);
    const nm = (n, label, x) => A.field(label, '<input class="am-in" type="number" step="any" min="0" name="' + n + '" value="' + e(s[n] == null ? '' : s[n]) + '"' + (x || '') + '>');
    return base.settingsHtml(s) +
      '<h3 class="am-hint"><b>' + e(t('On their own')) + '</b></h3>' +
      chk('followups_on', s.followups_on, 'Afternoon follow-up list') + tm('followups_time', 'Follow-up list time', '16:15') +
      chk('sunday_on', s.sunday_on, 'Sunday review') + tm('sunday_time', 'Sunday review time', '21:00') +
      chk('market_on', s.market_on, 'Weekly market watch') + A.field('Market', '<input class="am-in" name="market_area" maxlength="80" value="' + e(s.market_area || 'Michigan') + '">') + A.field('Market watch day', dow('market_dow', 'Mon')) + tm('market_time', 'Market watch time', '15:00') +
      chk('jobscan_on', s.jobscan_on, 'Daily job scan of free boards') + tm('jobscan_time', 'Job scan time', '14:30') +
      chk('bills_on', s.bills_on, 'Bell before each bill renews') + tm('bills_time', 'Bills check time', '15:15') + chk('monthly_on', s.monthly_on, 'Monthly money report on the 1st') + chk('alerts_on', s.alerts_on, 'Warn me when a spending category runs high') +
      chk('selfreport_on', s.selfreport_on, 'Weekly self-report') + A.field('Self-report day', dow('selfreport_dow', 'Fri')) + tm('selfreport_time', 'Self-report time', '21:30') +
      chk('tip_on', s.tip_on, 'Daily one-line tip') + tm('tip_time', 'Tip time', '14:00') +
      chk('sweep_on', s.sweep_on, 'Nightly open items') + tm('sweep_time', 'Open items time', '23:30') + chk('fixes_on', s.fixes_on, 'Weekly fixes from my thumbs-down') +
      '<h3 class="am-hint"><b>' + e(t('Career')) + '</b></h3>' + A.field('Job scan words (commas)', '<input class="am-in" name="job_words" maxlength="600" value="' + e((s.job_words || []).join(', ')) + '">') +
      A.field('My skills (commas)', '<textarea name="my_skills" rows="2" maxlength="1200">' + e((s.my_skills || []).join(', ')) + '</textarea>') +
      '<h3 class="am-hint"><b>' + e(t('Gym and meals')) + '</b></h3>' + A.field('Workout place', sel('gym_place', [['gym', 'Gym'], ['home', 'Home']], s.gym_place || 'gym')) + A.field('Goal', sel('gym_goal', [['strength', 'Strength'], ['fat_loss', 'Lose fat'], ['fitness', 'General fitness']], s.gym_goal || 'strength')) +
      nm('gym_minutes', 'Minutes per workout') + nm('meal_people', 'People to cook for') + nm('meal_budget', 'Weekly grocery budget (EGP)') +
      '<h3 class="am-hint"><b>' + e(t('3D printing')) + '</b></h3>' + nm('print_kg_price', 'Filament per kg (EGP)') + nm('print_kwh_price', 'Electricity per kWh (EGP)') + nm('print_watts', 'Printer watts');
  };
  X.settingsBody = (fd, val, body) => {
    base.settingsBody(fd, val, body);
    for (const k of ['followups_on', 'sunday_on', 'market_on', 'jobscan_on', 'bills_on', 'monthly_on', 'alerts_on', 'selfreport_on', 'tip_on', 'sweep_on', 'fixes_on']) body[k] = !!fd.get(k);
    for (const k of ['followups_time', 'sunday_time', 'market_time', 'jobscan_time', 'bills_time', 'selfreport_time', 'tip_time', 'sweep_time', 'market_dow', 'selfreport_dow', 'market_area', 'gym_place', 'gym_goal']) if (val(k)) body[k] = val(k);
    for (const k of ['job_words', 'my_skills']) body[k] = val(k).split(/[,\n]+/).map(x => x.trim()).filter(Boolean);
    for (const k of ['gym_minutes', 'meal_people', 'meal_budget', 'print_kg_price', 'print_kwh_price', 'print_watts']) if (val(k) !== '') body[k] = +val(k);
  };
})();
