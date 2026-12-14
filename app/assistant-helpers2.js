// Atlas Helpers, part 2 (Dec 14 2026). Amr only, plugged into assistant-helpers.js.
//   Twenty more helpers, grouped: Real estate (seller call prep, offer letter, buyers list, call goals),
//   Course (lesson questions, practice reviews, Arabic lessons, thumbnail brief), Career and you
//   (CV tailor, LinkedIn posts, practice prospect, pronunciation, routine check, story writer, voice briefing)
//   and TerraCore (email pack, weekly report, vendor log, invoice check, huddle items).
//   Every helper reads real data and drafts. Nothing is sent, posted or changed in the portal until he
//   presses Confirm: an answer to a student, a practice review, a dial or sleep log, a reminder, a Telegram voice note.
(function(){
  'use strict';
  const X = window.AtlasHelpers2 = {};
  let A = null, C = null, H = null;
  const S = { leads:null, questions:null, waiting:null, vendor:null, dials:null, routine:null, pros:null, pron:null, edits:{} };
  const e = s => C.esc(s), t = s => C.tr(s);

  X.LAB = { sellerprep:'Seller call prep', offer:'Offer letter', buyers:'Buyers match', dials:'Call goals', tutor:'Lesson questions', grader:'Practice review', arabic:'Arabic lesson',
    thumb:'Thumbnail brief', cv:'CV tailor', prospect:'Practice prospect', linkedin:'LinkedIn post', pron:'Pronunciation', routine:'Routine check', story:'Story', tgbrief:'Voice briefing',
    vendor:'Vendor log', email:'Email pack', weekly:'Weekly report', invoice:'Invoice check', huddle:'Huddle items' };
  X.GROUPS = [
    ['re', 'Real estate', [['deal', 'Deal'], ['call', 'Call review'], ['script', 'Script'], ['sellerprep', 'Seller prep'], ['offer', 'Offer letter'], ['buyers', 'Buyers'], ['dials', 'Call goals']]],
    ['course', 'Course', [['lesson', 'Lesson'], ['voice', 'Voice'], ['webinar', 'Webinar'], ['tutor', 'Questions'], ['grader', 'Reviews'], ['arabic', 'Arabic'], ['thumb', 'Thumbnail']]],
    ['you', 'Career and you', [['upwork', 'Upwork'], ['cv', 'CV'], ['linkedin', 'LinkedIn'], ['prospect', 'Practice call'], ['pron', 'Pronunciation'], ['routine', 'Routine'], ['story', 'Story'], ['money', 'Money'], ['tgbrief', 'Voice briefing']]],
    ['tc', 'TerraCore', [['terracore', 'Reports'], ['email', 'Email pack'], ['weekly', 'Weekly'], ['vendor', 'Vendors'], ['invoice', 'Invoice'], ['huddle', 'Huddle']]],
    ['drafts', 'Drafts', [['drafts', 'Drafts']]],
    ['hset', 'Settings', [['hset', 'Settings']]],
  ];
  X.groupOf = tab => (X.GROUPS.find(g => g[2].some(x => x[0] === tab)) || X.GROUPS[0])[0];

  X.init = function(api){ A = api; C = api.C; H = api.H; };
  const busy = id => !!H.busy[id];
  async function quiet(id, input){ return A.call('/helper', { id, input }); }
  function rerun(){ A.redraw(); }
  async function load(key, id, input){
    S[key] = S[key] || {}; S[key].loading = true; S[key].err = '';
    try { S[key] = Object.assign(await quiet(id, input), { loading:false }); }
    catch (er) { S[key] = { loading:false, err:er.message }; }
    rerun();
  }
  const sel = (name, opts, cur) => '<select class="as-sel" name="' + name + '">' + opts.map(o => '<option value="' + e(o[0]) + '"' + (String(cur) === String(o[0]) ? ' selected' : '') + '>' + e(t(o[1])) + '</option>').join('') + '</select>';
  const inp = (name, type, extra) => '<input class="am-in" name="' + name + '" type="' + (type || 'text') + '" ' + (extra || '') + '>';
  const listOf = (h, a) => a && a.length ? '<p class="am-hint"><b>' + e(t(h)) + '</b></p><ul class="am-steps">' + a.map(x => '<li translate="no">' + e(x) + '</li>').join('') + '</ul>' : '';
  const plain = (id, r, extra) => '<div class="am-reph"><b translate="no">' + e(r.title || '') + '</b>' + A.copyBtn('out:' + id) + '</div>' + A.pre(r.body || '') + (extra || '') +
    (r.flagged && r.flagged.length ? '<p class="am-need">' + e(t('Words that sound like AI, worth changing:')) + ' ' + e(r.flagged.join(', ')) + '</p>' : '');
  const loadingP = () => '<p class="as-none">' + e(t('Loading…')) + '</p>';
  const none = s => '<p class="as-none">' + e(t(s)) + '</p>';
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo' }).format(new Date());
  const nowLocal = () => { const p = new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo', year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hourCycle:'h23' }).formatToParts(new Date()); const g = k => p.find(x => x.type === k).value; return g('year') + '-' + g('month') + '-' + g('day') + 'T' + g('hour') + ':' + g('minute'); };
  const remindForm = (text, from) => '<form class="as-add as-iform" data-h-form="followup"><input type="hidden" name="from" value="' + e(from) + '">' +
    A.field('Remind me to', '<input class="am-in" name="text" maxlength="300" value="' + e(text) + '">') +
    A.field('When (Cairo time)', '<input class="am-in" type="datetime-local" name="when" value="' + e(A.tomorrowAt(10)) + '">') +
    '<div class="as-addrow"><button type="submit" class="as-btn">' + e(t('Add reminder')) + '</button></div></form>' + (H.confirm && H.confirm.kind === 'reminder' ? A.confirmBox() : '');
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

  // ---------- views ----------
  X.views = {
    // Real estate
    sellerprep:() => {
      const L = S.leads;
      return A.hint('Pick a seller lead from your web form, or paste what you know. Atlas gives you the opener, the questions to ask, the objections to expect and the numbers to check, using only what is known about this seller.') +
        (!L ? A.b('data-hx-leads="1"', 'Load my seller leads', 'as-btn') : L.loading ? loadingP() : L.err ? A.failNote(L.err) :
          (L.leads && L.leads.length ? '<form class="as-add as-iform" data-h-form="sellerprep_lead">' + A.field('Seller lead', sel('lead_id', L.leads.map(x => [x.id, (x.name || t('No name')) + (x.place ? ', ' + x.place : '') + (x.status ? ' (' + x.status + ')' : '')]))) + A.go('Prep this call', 'sellerprep') + '</form>' : none('No seller leads in the portal yet. Paste your notes below.'))) +
        '<form class="as-add as-iform" data-h-form="sellerprep">' + A.field('Or paste what you know', A.area('notes', 5, 'Linda, 5 acres in Polk County TX, inherited, said maybe, asked what we pay…', 6000, true)) + A.go('Prep this call', 'sellerprep') + '</form>' +
        A.resultBox('sellerprep') + A.recent('sellerprep');
    },
    offer:() => {
      const s = H.settings || {};
      return A.hint('Type the numbers from your calculator. Atlas writes the offer letter around them: the numbers come only from what you type, the payment is worked out exactly, and the letter is signed with your name from Settings. Download it as Word. Nothing is sent.') +
        '<form class="as-add as-iform" data-h-form="offer">' +
        A.field('Property type', sel('type', [['land', 'Land'], ['house', 'House']])) + A.field('Financing', sel('financing', [['cash', 'Cash'], ['terms', 'Seller terms']])) +
        A.field('Seller name', inp('seller', 'text', 'maxlength="80"')) + A.field('Property (address or APN)', inp('property', 'text', 'maxlength="200" required')) +
        A.field('Offer price (USD)', inp('price', 'number', 'min="1" step="1" required')) + A.field('Market value (optional)', inp('value', 'number', 'min="0" step="1"')) +
        A.field('Earnest money (optional)', inp('earnest', 'number', 'min="0" step="1"')) + A.field('Close in (days)', inp('close_days', 'number', 'min="0" max="365" value="30"')) +
        A.field('Inspection period (days)', inp('inspect_days', 'number', 'min="0" max="120" value="10"')) +
        '<fieldset class="ah-terms"><legend>' + e(t('Only for seller terms')) + '</legend>' + A.field('Down payment', inp('down', 'number', 'min="0" step="1"')) + A.field('Interest rate (%)', inp('rate', 'number', 'min="0" max="30" step="0.01"')) + A.field('Months', inp('months', 'number', 'min="1" max="600"')) + '</fieldset>' +
        '<label class="am-chk"><input type="checkbox" name="costs" checked> ' + e(t('We pay closing costs')) + '</label><label class="am-chk"><input type="checkbox" name="as_is" checked> ' + e(t('Buying as is')) + '</label>' +
        (s.offer_from ? '' : '<p class="am-need">' + e(t('Add your name in Settings so the letter is signed. Until then it says [Your name].')) + '</p>') +
        A.go('Write the offer letter', 'offer') + '</form>' + A.resultBox('offer') + A.recent('offer');
    },
    buyers:() => A.hint('Describe the deal. Atlas checks your Deal CRM buyers and your buyer list sign-ups and ranks who fits by state, county, property type and price, with the reason. Buyer names from the CRM stay locked; open the Deal CRM to see them.') +
      '<form class="as-add as-iform" data-h-form="buyers">' + A.field('State (2 letters)', inp('state', 'text', 'maxlength="2" required placeholder="TX"')) + A.field('County', inp('county', 'text', 'maxlength="60"')) +
      A.field('Type', sel('kind', [['land', 'Land'], ['house', 'House']])) + A.field('Price (USD)', inp('price', 'number', 'min="0" step="1"')) + A.go('Find buyers', 'buyers') + '</form>' + A.resultBox('buyers') + A.recent('buyers', 3),
    dials:() => {
      if (!S.dials) { S.dials = { loading:true }; load('dials', 'dials', {}); }
      const d = S.dials, s = H.settings || {};
      return A.hint('Your FSBO calling goal: dials per shift day, your streak and the week. You log each day\'s numbers here; Atlas never guesses them.') +
        (d.loading ? loadingP() : d.err ? A.failNote(d.err) : A.pre(d.body || '') + (d.missing ? '<p class="am-need">' + e(t('The call log table is missing.')) + '</p>' : '') + '<div class="as-itm">' + A.b('data-hx-dialsave="1"', 'Save as a draft', 'as-link') + '</div>') +
        '<form class="as-add as-iform" data-h-form="dials_log"><b class="am-hint">' + e(t('Log a day')) + '</b>' + A.field('Day', inp('day', 'date', 'value="' + today() + '" max="' + today() + '"')) +
        A.field('Dials', inp('dials', 'number', 'min="0" max="5000" required')) + A.field('Conversations', inp('convos', 'number', 'min="0" max="5000" value="0"')) + A.field('Appointments', inp('appts', 'number', 'min="0" max="500" value="0"')) +
        A.field('Note (optional)', inp('note', 'text', 'maxlength="500"')) + '<div class="as-addrow"><button type="submit" class="as-btn">' + e(t('Log it')) + '</button></div></form>' +
        (H.confirm && H.confirm.kind === 'dials' ? A.confirmBox() : '') + '<p class="am-hint">' + e(t('Goal') + ': ' + (s.dial_target || 100) + ' ' + t('dials on') + ' ' + (s.dial_days || ['Sat', 'Sun']).join(', ') + '. ' + t('Change it in Settings.')) + '</p>';
    },
    // Course
    tutor:() => {
      if (!S.questions) { S.questions = { loading:true }; load('questions', 'tutor', { list:true }); }
      const q = S.questions, s = H.settings || {};
      return A.hint('Questions students asked under lessons that still need an answer. Atlas drafts each answer from the lesson itself; you edit it and press Post. Nothing reaches a student until you confirm.') +
        '<p class="am-hint">' + e(s.tutor_students ? t('The tutor for students is on: they can ask Atlas inside a lesson, {} questions a day each.').replace('{}', s.tutor_daily || 15) : t('The tutor for students is off. Turn it on in Settings when you want students to ask Atlas inside lessons.')) + '</p>' +
        (q.loading ? loadingP() : q.err ? A.failNote(q.err) : !(q.questions || []).length ? none('No questions waiting.') :
          '<ul class="am-list">' + q.questions.map(x => '<li><div class="am-reph"><b translate="no">' + e(x.lesson || x.item) + '</b><span translate="no">' + e(x.name || '') + ' · ' + e(A.when(x.at)) + '</span></div><p translate="no">' + e(x.body) + '</p>' +
            (H.out.tutor && String(H.out.tutor.qid) === String(x.id) ? answerBox('tutor', x.id) : '<div class="as-itm">' + A.b('data-hx-qa="' + x.id + '"' + (busy('tutor') ? ' disabled' : ''), busy('tutor') ? 'Working on it…' : 'Draft an answer', 'as-link') + '</div>') + '</li>').join('') + '</ul>') +
        (H.err.tutor ? A.failNote(H.err.tutor) : '') + A.b('data-hx-reload="questions"', 'Refresh', 'as-link');
    },
    grader:() => {
      if (!S.waiting) { S.waiting = { loading:true }; load('waiting', 'grader', { list:true }); }
      const w = S.waiting;
      return A.hint('Practice work students sent that waits for your review. Atlas suggests pass or redo and a short comment from the task itself; you edit it and press Send. Nothing reaches the student until you confirm.') +
        (w.loading ? loadingP() : w.err ? A.failNote(w.err) : !(w.waiting || []).length ? none('Nothing waiting for review.') :
          '<ul class="am-list">' + w.waiting.map((x, i) => '<li><div class="am-reph"><b translate="no">' + e(x.title || x.itemId) + '</b><span translate="no">' + e(x.name || '') + (x.module ? ' · ' + e(x.module) : '') + ' · ' + e(A.when(x.submittedAt)) + '</span></div>' +
            (H.out.grader && H.out.grader.user === x.userId && H.out.grader.item === x.itemId && H.out.grader.module === x.moduleId ? reviewBox() : '<div class="as-itm">' + A.b('data-hx-grade="' + i + '"' + (busy('grader') ? ' disabled' : ''), busy('grader') ? 'Working on it…' : 'Suggest a review', 'as-link') + '</div>') + '</li>').join('') + '</ul>') +
        (H.err.grader ? A.failNote(H.err.grader) : '') + A.b('data-hx-reload="waiting"', 'Refresh', 'as-link');
    },
    arabic:() => {
      const lessons = (H.drafts || []).filter(d => d.helper === 'lesson');
      return A.hint('Turns an English psychology lesson into Modern Standard Arabic, with the English term in brackets after each key word. Paste the lesson or pick a lesson draft. It refuses text that names your work clients.') +
        '<form class="as-add as-iform" data-h-form="arabic">' + (lessons.length ? A.field('From a lesson draft (optional)', sel('draft_id', [['', 'None']].concat(lessons.map(d => [d.id, d.title])))) : '') +
        A.field('Lesson title', inp('title', 'text', 'maxlength="200"')) + A.field('Lesson text', A.area('text', 8, 'Paste the English lesson', 24000)) + A.go('Write it in Arabic', 'arabic') + '</form>' + A.resultBox('arabic') + A.recent('arabic', 3);
    },
    thumb:() => A.hint('A thumbnail brief in your course style: colors, headline, sub line and one image idea. It only uses numbers you type.') +
      '<form class="as-add as-iform" data-h-form="thumb">' + A.field('Course', sel('course', [['psy', 'Psychology'], ['re', 'Real estate']])) + A.field('Lesson title or topic', inp('topic', 'text', 'maxlength="200" required')) +
      A.field('The main point (optional)', A.area('point', 3, 'Why we blame others for what we feel ourselves', 600)) + A.field('Numbers to show (optional)', inp('numbers', 'text', 'maxlength="200"')) + A.go('Write the brief', 'thumb') + '</form>' + A.resultBox('thumb') + A.recent('thumb', 3),
    // Career and you
    cv: () => A.hint('Paste an Upwork job. Atlas tailors your CV to it using only facts from Settings (About you) and the job post: any line with a number you never gave is dropped. No links.') +
      '<form class="as-add as-iform" data-h-form="cv">' + A.field('Job post', A.area('job', 8, 'Paste the job post', 12000, true)) + A.go('Tailor my CV', 'cv') + '</form>' + A.resultBox('cv') + A.recent('cv', 3),
    linkedin:() => A.hint('A LinkedIn post from your own notes. Numbers you did not write are flagged, and work client names are kept out. You post it yourself.') +
      '<form class="as-add as-iform" data-h-form="linkedin">' + A.field('Kind of post', sel('kind', [['story', 'A story'], ['tip', 'A tip'], ['win', 'A win'], ['lesson', 'A lesson learned']])) +
      A.field('Your notes', A.area('notes', 5, 'What happened, what you learned', 4000, true)) + A.go('Write the post', 'linkedin') + '</form>' + A.resultBox('linkedin') + A.recent('linkedin', 3),
    prospect:() => {
      const p = S.pros;
      if (!p) return A.hint('A practice call with a tough seller, client or lead. Atlas speaks with the free browser voice and listens through your mic (or type your lines). End the call to get a score and fixes that quote your own words.') +
        '<form class="as-add as-iform" data-h-form="prospect">' + A.field('Who you call', sel('type', [['seller', 'A land seller'], ['client', 'A business client'], ['lead', 'A cold lead']])) + A.field('How hard', sel('level', [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']], 'hard')) +
          A.field('Extra setup (optional)', A.area('setup', 2, 'Inherited land, already got two offers', 800)) + A.go('Start the call', 'prospect') + '</form>' + A.resultBox('prospect') + A.recent('prospect', 3);
      return '<div class="am-card"><div class="am-reph"><b>' + e(t('Practice call')) + '</b><span>' + e(t(p.type)) + ' · ' + e(t(p.level)) + '</span></div>' +
        '<ul class="am-list ah-call">' + p.lines.map(x => '<li class="' + (x.r === 'me' ? 'ah-me' : 'ah-them') + '"><b>' + e(t(x.r === 'me' ? 'You' : 'Them')) + ':</b> <span translate="no">' + e(x.t) + '</span></li>').join('') + '</ul>' +
        (p.end ? '<p class="am-need">' + e(t('They hung up.')) + '</p>' : '') + (p.err ? A.failNote(p.err) : '') +
        (p.end ? '' : '<form class="as-add as-iform" data-h-form="prospect_say">' + A.field('Your line', '<input class="am-in" name="say" maxlength="600" autocomplete="off"' + (p.busy ? ' disabled' : '') + '>') +
          '<div class="as-itm"><button type="submit" class="as-go"' + (p.busy ? ' disabled' : '') + '>' + e(t(p.busy ? 'Listening to them…' : 'Say it')) + '</button>' +
          (SR ? A.b('data-hx-mic="prospect"' + (p.busy ? ' disabled' : ''), p.listening ? 'Listening… press to stop' : 'Talk', 'as-btn') : '') + '</div></form>') +
        '<div class="as-itm">' + A.b('data-hx-endcall="1"' + (p.busy ? ' disabled' : ''), 'End and get feedback', 'as-btn') + A.b('data-hx-dropcall="1"', 'Stop without feedback', 'as-link') + '</div></div>' + A.resultBox('prospect');
    },
    pron:() => {
      const p = S.pron || {};
      const phrases = X.PHRASES;
      return A.hint('Pick a phrase from your calls and say it. Atlas compares what it heard with what you meant and gives a tip for each word that came out wrong. Your mic works in Chrome; otherwise record a short clip.') +
        '<form class="as-add as-iform" data-h-form="pron">' + A.field('Phrase', sel('pick', phrases.map((x, i) => [i, x]).concat([['own', 'My own phrase']]), p.pick == null ? 0 : p.pick)) +
        A.field('Your own phrase (if picked)', '<input class="am-in" name="own" maxlength="400" value="' + e(p.own || '') + '">') +
        A.field('What Atlas heard', '<input class="am-in" name="heard" maxlength="600" value="' + e(p.heard || '') + '" placeholder="' + e(t('Press Say it, or type it')) + '">') +
        '<div class="as-itm">' + (SR ? A.b('data-hx-mic="pron"', p.listening ? 'Listening… press to stop' : 'Say it', 'as-btn') : A.b('data-hx-rec="pron"', p.rec ? 'Stop recording' : 'Record', 'as-btn')) +
        A.b('data-hx-hear="1"', 'Hear it', 'as-link') + '</div>' + (p.err ? A.failNote(p.err) : '') + A.go('Check my words', 'pron') + '</form>' + A.resultBox('pron');
    },
    routine:() => {
      if (!S.routine) { S.routine = { loading:true }; load('routine', 'routine', {}); }
      const r = S.routine;
      return A.hint('Your last 7 days: sleep you log here, gym sessions from your Me page, and your shifts. Goals are in Settings.') +
        (r.loading ? loadingP() : r.err ? A.failNote(r.err) : A.pre(r.body || '')) +
        '<form class="as-add as-iform" data-h-form="sleep"><b class="am-hint">' + e(t('Log last night')) + '</b>' + A.field('Went to sleep (Cairo time)', inp('slept_at', 'datetime-local', 'required')) +
        A.field('Woke up (Cairo time)', inp('woke_at', 'datetime-local', 'required value="' + nowLocal() + '"')) + A.field('Note (optional)', inp('note', 'text', 'maxlength="500"')) +
        '<div class="as-addrow"><button type="submit" class="as-btn">' + e(t('Log it')) + '</button></div></form>' + (H.confirm && H.confirm.kind === 'sleep' ? A.confirmBox() : '') +
        '<div class="as-itm">' + A.b('data-hx-routinesave="1"', 'Save as a draft', 'as-link') + '</div>';
    },
    story:() => A.hint('An original short story for your TikTok animation: a hook, scenes with timings, lines and a last beat. Characters are your own, never from other shows.') +
      '<form class="as-add as-iform" data-h-form="story">' + A.field('Idea or theme', A.area('idea', 3, 'A small robot learns to say sorry', 2000, true)) + A.field('Length', sel('seconds', [[30, '30 seconds'], [45, '45 seconds'], [60, '60 seconds'], [90, '90 seconds']], 60)) +
      A.field('Mood (optional)', inp('mood', 'text', 'maxlength="80" placeholder="' + e(t('funny and warm')) + '"')) + A.field('Your characters (optional)', inp('names', 'text', 'maxlength="200"')) + A.go('Write the story', 'story') + '</form>' + A.resultBox('story') + A.recent('story', 3),
    tgbrief:() => {
      const s = H.settings || {};
      return A.hint('A short voice note before your shift, sent only to your own Telegram chat: your day, reminders, tasks and anything due. Preview it here; it goes by itself at your time on shift days once Telegram is linked.') +
        '<p class="am-hint">' + e(s.tgbrief_on === false ? t('The daily voice note is off. Turn it on in Settings.') : t('Daily at {} Cairo time, Monday to Friday.').replace('{}', s.tgbrief_time || '15:00')) + '</p>' +
        '<form class="as-add as-iform" data-h-form="tgbrief">' + A.go('Preview today\'s briefing', 'tgbrief') + '</form>' + A.resultBox('tgbrief') + (H.confirm && H.confirm.kind === 'tgsend' ? A.confirmBox() : '') + A.recent('tgbrief', 3);
    },
    // TerraCore
    email:() => A.hint('Your notes become four pieces at once: an email with a subject line, the Slack update (Hello team … Thank you!), today\'s line and tomorrow\'s line. You send them yourself.') +
      '<form class="as-add as-iform" data-h-form="email">' + A.field('Who the email is for (optional)', inp('to', 'text', 'maxlength="60" placeholder="' + e(t('the team')) + '"')) + A.field('Your notes', A.area('notes', 6, 'What you did today and what is next', 10000, true)) + A.go('Write the pack', 'email') + '</form>' + A.resultBox('email') + A.recent('email', 3),
    weekly:() => A.hint('Your weekly TerraCore report, built from this week\'s report, email, vendor and huddle drafts. Add anything they miss.') +
      '<form class="as-add as-iform" data-h-form="weekly">' + A.field('Anything to add (optional)', A.area('notes', 4, 'Anything not in your daily drafts', 4000)) + A.go('Write the weekly report', 'weekly') + '</form>' + A.resultBox('weekly') + A.recent('weekly', 3),
    vendor:() => {
      if (!S.vendor) { S.vendor = { loading:true }; load('vendor', 'vendor', { list:true }); }
      const v = S.vendor, names = (v.vendors && v.vendors.length ? v.vendors : (H.settings || {}).vendors) || ['Streamside', 'Pecan Acres'];
      return A.hint('Paste your notes from a vendor call. Atlas logs what was decided, who owes what, and the follow-ups. Turn a follow-up into a reminder with one press and Confirm.') +
        '<form class="as-add as-iform" data-h-form="vendor">' + A.field('Vendor', sel('vendor', names.map(n => [n, n]))) + A.field('Call notes', A.area('notes', 6, 'What was said on the call', 8000, true)) + A.go('Log the call', 'vendor') + '</form>' + A.resultBox('vendor') +
        '<section class="as-grp"><h3>' + e(t('Open follow-ups')) + '</h3>' + (v.loading ? loadingP() : v.err ? A.failNote(v.err) : !(v.open || []).length ? none('Nothing open.') :
          '<ul class="am-list">' + v.open.map((f, i) => '<li><div class="am-reph"><b translate="no">' + e(f.what) + '</b><span translate="no">' + e(f.vendor || '') + (f.due ? ' · ' + e(t('by')) + ' ' + e(f.due) : '') + '</span></div><div class="as-itm">' +
            A.b('data-hx-vdone="' + i + '"', 'Done', 'as-link') + A.b('data-hx-vrem="' + i + '"', 'Remind me', 'as-link') + '</div>' + (S.vrem === i ? remindForm(f.what + ' (' + (f.vendor || '') + ')', 'vendor log') : '') + '</li>').join('') + '</ul>') + '</section>' + A.recent('vendor', 3);
    },
    invoice:() => A.hint('Paste an invoice. Atlas checks the math line by line (quantity times rate, the total), repeat charges, negative lines, an invoice number you already checked, and rates that jumped. It never adds numbers that are not on the invoice.') +
      '<form class="as-add as-iform" data-h-form="invoice">' + A.field('Vendor (optional)', inp('vendor', 'text', 'maxlength="60"')) + A.field('Invoice text', A.area('text', 8, 'Paste the invoice lines and total', 15000, true)) + A.go('Check the invoice', 'invoice') + '</form>' + A.resultBox('invoice') + A.recent('invoice', 3),
    huddle:() => A.hint('Paste the huddle notes or transcript. Atlas pulls out only the items given to you, each with the exact words from the notes, so you can check it.') +
      '<form class="as-add as-iform" data-h-form="huddle">' + A.field('Names you go by in the notes', inp('names', 'text', 'maxlength="120" value="Amr, Kyle"')) + A.field('Huddle notes', A.area('notes', 8, 'Paste the notes', 30000, true)) + A.go('Find my items', 'huddle') + '</form>' + A.resultBox('huddle') + A.recent('huddle', 3),
  };

  function answerBox(id, qid){
    const r = H.out[id];
    return '<div class="am-card"><p class="am-hint">' + e(t('Draft answer. Edit it, then Post.')) + '</p><textarea class="ah-edit" data-hx-edit="tutor" rows="6" maxlength="4000">' + e(S.edits.tutor != null ? S.edits.tutor : r.body) + '</textarea>' +
      (r.flagged && r.flagged.length ? '<p class="am-need">' + e(t('Words that sound like AI, worth changing:')) + ' ' + e(r.flagged.join(', ')) + '</p>' : '') +
      '<div class="as-itm">' + A.b('data-hx-post="' + qid + '"', 'Post answer', 'as-go') + A.b('data-hx-clear="tutor"', 'Cancel', 'as-link') + '</div>' + (H.confirm && H.confirm.kind === 'qa' ? A.confirmBox() : '') + '</div>';
  }
  function reviewBox(){
    const r = H.out.grader, pass = S.edits.pass != null ? S.edits.pass : r.pass;
    return '<div class="am-card">' + A.pre(r.body) + '<p class="am-hint">' + e(t('Your review. Edit it, then Send.')) + '</p>' +
      '<label class="am-chk"><input type="radio" name="hx-pass" data-hx-pass="1" value="1"' + (pass ? ' checked' : '') + '> ' + e(t('Approve')) + '</label>' +
      '<label class="am-chk"><input type="radio" name="hx-pass" data-hx-pass="1" value="0"' + (!pass ? ' checked' : '') + '> ' + e(t('Ask for a redo')) + '</label>' +
      '<textarea class="ah-edit" data-hx-edit="grader" rows="4" maxlength="2000">' + e(S.edits.grader != null ? S.edits.grader : r.comment) + '</textarea>' +
      '<div class="as-itm">' + A.b('data-hx-review="1"', 'Send review', 'as-go') + A.b('data-hx-clear="grader"', 'Cancel', 'as-link') + '</div>' + (H.confirm && H.confirm.kind === 'review' ? A.confirmBox() : '') + '</div>';
  }

  // ---------- result pieces ----------
  X.extra = {
    sellerprep:r => plain('sellerprep', r, r.playbook ? '' : '<p class="am-hint">' + e(t('Your playbook wasn’t found in Knowledge, so this used the general approach.')) + '</p>'),
    offer:r => '<div class="am-reph"><b translate="no">' + e(r.title) + '</b>' + A.copyBtn('out:offer') + A.b('data-hx-offerword="1"', 'Download Word', 'as-btn') + '</div>' +
      (r.check && r.check.length ? listOf('Check before you send:', r.check) : '') + A.pre(r.body),
    buyers:r => '<div class="am-reph"><b translate="no">' + e(r.title || t('Buyers')) + '</b>' + A.copyBtn('out:buyers') + '</div>' +
      '<p class="am-hint">' + e(t('Read') + ': ' + (r.read || []).join(', ') + ' · ' + r.total + ' ' + t('buyers')) + '</p>' +
      (!(r.buyers || []).length ? none(r.total ? 'No buyer fits this deal yet.' : 'You have no active buyers yet. Add them in the Deal CRM or share your buyer sign-up page.') :
        '<div class="am-tw"><table class="am-tb"><thead><tr><th>' + e(t('Buyer')) + '</th><th>' + e(t('Fit')) + '</th><th>' + e(t('Why')) + '</th></tr></thead><tbody>' +
        r.buyers.map(x => '<tr><th translate="no">' + e(x.enc ? t('CRM buyer') + ' ' + String(x.id).slice(0, 8) : (x.name || '') + (x.company ? ', ' + x.company : '')) + '</th><td>' + e(x.score) + '/9</td><td translate="no">' + e([].concat(x.why || [], (x.miss || []).map(m => t('not') + ' ' + m)).join(', ')) + '</td></tr>').join('') + '</tbody></table></div>'),
    tutor:r => '',
    grader:r => '',
    arabic:r => '<div class="am-reph"><b translate="no">' + e(r.title) + '</b>' + A.copyBtn('out:arabic') + '</div><div class="ah-pre" dir="rtl" lang="ar" translate="no">' + e(r.body) + '</div>',
    cv:r => plain('cv', r, listOf('Gaps the job asks for that your facts don’t show:', r.gaps) + listOf('Left out because the number wasn’t in your facts or the job:', r.dropped)),
    linkedin:r => plain('linkedin', r, '<p class="am-hint">' + e(r.words) + ' ' + e(t('words')) + '</p>' + listOf('Check these:', r.check)),
    prospect:r => plain('prospect', r),
    pron:r => '<div class="am-reph"><b>' + e(t('Pronunciation')) + '</b><span>' + e(r.score) + '%</span></div>' + A.pre(r.body) + '<div class="as-itm">' + A.b('data-hx-pronsave="1"', 'Save as a draft', 'as-link') + '</div>',
    tgbrief:r => (r.note ? '<p class="am-need">' + e(t(r.note)) + '</p>' : '') + '<div class="am-reph"><b>' + e(t('Voice briefing')) + '</b>' + A.copyBtn('out:tgbrief') + A.b('data-hx-say="tgbrief"', 'Listen here', 'as-link') + '</div>' + A.pre(r.body) +
      (r.sent ? '<p class="am-out">' + e(t('Sent to your Telegram.')) + '</p>' : r.linked ? '<div class="as-itm">' + A.b('data-hx-tgsend="1"', 'Send it to my Telegram now', 'as-btn') + '</div>' : ''),
    email:r => {
      const p = r.parts || {};
      const part = (k, h) => p[k] ? '<div class="am-card"><div class="am-reph"><b>' + e(t(h)) + '</b>' + A.copyBtn('email:' + k) + '</div>' + A.pre(p[k]) + '</div>' : '';
      return part('email', 'Email') + part('slack', 'Slack update') + part('today', 'Today') + part('tomorrow', 'Tomorrow');
    },
    vendor:r => plain('vendor', r, (r.follow || []).length ? '<p class="am-hint">' + e(t('The follow-ups are in Open follow-ups below.')) + '</p>' : ''),
    invoice:r => '<div class="am-reph"><b translate="no">' + e(r.title) + '</b><span>' + e((r.flags || []).length ? (r.flags || []).length + ' ' + t('things to check') : t('No problems found')) + '</span>' + A.copyBtn('out:invoice') + '</div>' + A.pre(r.body),
    huddle:r => '<div class="am-reph"><b translate="no">' + e(r.title) + '</b>' + A.copyBtn('out:huddle') + '</div>' + (!(r.items || []).length ? none('No items for you in these notes.') :
      '<ul class="am-list">' + r.items.map((x, i) => '<li><b translate="no">' + e(x.item) + '</b>' + (x.due ? ' <span>' + e(t('by')) + ' ' + e(x.due) + '</span>' : '') + '<p class="am-hint" translate="no">“' + e(x.quote) + '”</p><div class="as-itm">' + A.b('data-hx-hrem="' + i + '"', 'Remind me', 'as-link') + '</div>' +
        (S.hrem === i ? remindForm(x.item, 'huddle') : '') + '</li>').join('') + '</ul>'),
  };
  X.draftExtra = d => (d.helper === 'offer' ? A.b('data-hx-offerword="' + d.id + '"', 'Download Word', 'as-link') : '');

  // ---------- forms ----------
  const numOr = v => v === '' ? undefined : +v;
  X.submit = async function(id, fd, val){
    const run = A.run;
    switch (id) {
      case 'sellerprep_lead': run('sellerprep', { lead_id:val('lead_id') }); return true;
      case 'sellerprep': case 'cv': case 'linkedin': case 'thumb': case 'story': case 'email': case 'weekly': case 'invoice': case 'huddle': case 'vendor': case 'arabic': {
        const o = {}; for (const [k, v] of fd.entries()) if (typeof v === 'string' && v.trim() !== '') o[k] = v.trim();
        if (id === 'story') o.seconds = +o.seconds || 60;
        if (id === 'arabic' && o.text) o.text = String(fd.get('text'));
        await run(id, o);
        if (id === 'vendor') { S.vendor = null; rerun(); }
        return true;
      }
      case 'offer': {
        const o = { type:val('type'), financing:val('financing'), seller:val('seller'), property:val('property'), costs:!!fd.get('costs'), as_is:!!fd.get('as_is') };
        for (const k of ['price', 'value', 'earnest', 'close_days', 'inspect_days', 'down', 'rate', 'months']) { const n = numOr(val(k)); if (n != null) o[k] = n; }
        if (o.financing === 'terms' && !(o.months > 0)) { H.note = t('For seller terms, add the months.'); rerun(); return true; }
        run('offer', o); return true;
      }
      case 'buyers': run('buyers', { state:val('state'), county:val('county'), kind:val('kind'), price:numOr(val('price')) }); return true;
      case 'dials_log': {
        const o = { log:true, day:val('day'), dials:+val('dials') || 0, convos:+val('convos') || 0, appts:+val('appts') || 0, note:val('note') };
        if (o.convos > o.dials) { H.note = t('Conversations can’t be more than dials.'); rerun(); return true; }
        H.confirm = { kind:'dials', head:'Log these calls?', lines:[o.day + ': ' + o.dials + ' ' + t('dials') + ', ' + o.convos + ' ' + t('conversations') + ', ' + o.appts + ' ' + t('appointments')], input:o };
        rerun(); return true;
      }
      case 'sleep': {
        const s = A.cairoToIso(val('slept_at')), w = A.cairoToIso(val('woke_at'));
        if (!s || !w || Date.parse(w) <= Date.parse(s) || Date.parse(w) - Date.parse(s) > 16 * 36e5) { H.note = t('Check the times: wake up must be after sleep, within 16 hours.'); rerun(); return true; }
        const day = val('woke_at').slice(0, 10), hrs = Math.round((Date.parse(w) - Date.parse(s)) / 36e5 * 10) / 10;
        H.confirm = { kind:'sleep', head:'Log this sleep?', lines:[day + ': ' + hrs + ' ' + t('hours')], input:{ log_sleep:true, day, slept_at:s, woke_at:w, note:val('note') } };
        rerun(); return true;
      }
      case 'prospect': startCall(val('type'), val('level'), val('setup')); return true;
      case 'prospect_say': { const s = val('say'); if (s) say(s); return true; }
      case 'pron': {
        const p = S.pron = S.pron || {}; p.pick = val('pick'); p.own = val('own'); p.heard = val('heard');
        const target = p.pick === 'own' ? p.own : X.PHRASES[+p.pick];
        if (!target) { p.err = t('Type your own phrase first.'); rerun(); return true; }
        if (!p.heard) { p.err = t('Say the phrase first so I can hear it.'); rerun(); return true; }
        p.err = ''; p.target = target; run('pron', { target, heard:p.heard }); return true;
      }
      case 'tgbrief': run('tgbrief', {}); return true;
    }
    return false;
  };
  X.settingsHtml = s => {
    const days = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'], on = s.dial_days || ['Sat', 'Sun'];
    const chk = (n, v, label) => '<label class="am-chk"><input type="checkbox" name="' + n + '"' + (v ? ' checked' : '') + '> ' + e(t(label)) + '</label>';
    return '<h3 class="am-hint"><b>' + e(t('Real estate')) + '</b></h3>' + A.field('Daily dial goal', '<input class="am-in" type="number" name="dial_target" min="1" max="2000" value="' + e(s.dial_target || 100) + '">') +
      '<p class="am-hint">' + e(t('Calling days')) + '</p><div class="as-itm">' + days.map(d => '<label class="am-chk"><input type="checkbox" name="dial_days" value="' + d + '"' + (on.includes(d) ? ' checked' : '') + '> ' + e(t(d)) + '</label>').join('') + '</div>' +
      A.field('Your name on offer letters', '<input class="am-in" name="offer_from" maxlength="80" value="' + e(s.offer_from || '') + '">') + A.field('Company on offer letters (optional)', '<input class="am-in" name="offer_company" maxlength="80" value="' + e(s.offer_company || '') + '">') +
      '<h3 class="am-hint"><b>' + e(t('Course')) + '</b></h3>' + chk('tutor_students', s.tutor_students === true, 'Let students ask Atlas inside lessons (off until you turn it on)') +
      chk('grader_students', s.grader_students === true, 'Show students that reviews are drafted with Atlas') + A.field('Student questions a day, each', '<input class="am-in" type="number" name="tutor_daily" min="1" max="100" value="' + e(s.tutor_daily || 15) + '">') +
      '<h3 class="am-hint"><b>' + e(t('You')) + '</b></h3>' + A.field('Sleep goal (hours)', '<input class="am-in" type="number" name="sleep_hours" min="4" max="12" step="0.5" value="' + e(s.sleep_hours || 8) + '">') +
      A.field('In bed by (Cairo time)', '<input class="am-in" type="time" name="bed_by" value="' + e(s.bed_by || '02:30') + '">') + A.field('Gym sessions a week', '<input class="am-in" type="number" name="gym_week" min="0" max="7" value="' + e(s.gym_week == null ? 3 : s.gym_week) + '">') +
      chk('tgbrief_on', s.tgbrief_on !== false, 'Daily voice briefing on Telegram before my shift') + A.field('Voice briefing time (Cairo time, 2 PM or later)', '<input class="am-in" type="time" name="tgbrief_time" value="' + e(s.tgbrief_time || '15:00') + '">') +
      '<h3 class="am-hint"><b>' + e(t('TerraCore')) + '</b></h3>' + A.field('Vendors (one per line)', '<textarea name="vendors" rows="3" maxlength="1200">' + e((s.vendors || ['Streamside', 'Pecan Acres']).join('\n')) + '</textarea>');
  };
  X.settingsBody = (fd, val, body) => {
    Object.assign(body, { tutor_students:!!fd.get('tutor_students'), grader_students:!!fd.get('grader_students'), tgbrief_on:!!fd.get('tgbrief_on'), dial_days:fd.getAll('dial_days'),
      offer_from:val('offer_from'), offer_company:val('offer_company'), bed_by:val('bed_by'), tgbrief_time:val('tgbrief_time'), vendors:val('vendors').split(/\n+/).map(x => x.trim()).filter(Boolean) });
    for (const k of ['dial_target', 'tutor_daily', 'sleep_hours', 'gym_week']) if (val(k) !== '') body[k] = +val(k);
  };

  // ---------- buttons ----------
  X.click = async function(k, v, el){
    if (k === 'hxLeads') { S.leads = { loading:true }; rerun(); return load('leads', 'sellerprep', { list:true }); }
    if (k === 'hxReload') { S[v] = null; return rerun(); }
    if (k === 'hxDialsave') { await A.run('dials', { save:true }); S.dials = Object.assign({}, H.out.dials, { loading:false }); return rerun(); }
    if (k === 'hxRoutinesave') { await A.run('routine', { save:true }); S.routine = Object.assign({}, H.out.routine, { loading:false }); return rerun(); }
    if (k === 'hxPronsave') { const p = S.pron || {}; return A.run('pron', { target:p.target, heard:p.heard, save:true }); }
    if (k === 'hxQa') { S.edits.tutor = null; return A.run('tutor', { qid:+v }); }
    if (k === 'hxGrade') { const x = (S.waiting.waiting || [])[+v]; if (!x) return; S.edits.grader = null; S.edits.pass = null; return A.run('grader', { user:x.userId, module:x.moduleId, item:x.itemId }); }
    if (k === 'hxClear') { H.out[v] = null; H.confirm = null; S.edits[v] = null; return rerun(); }
    if (k === 'hxPost') {
      const text = String(S.edits.tutor != null ? S.edits.tutor : H.out.tutor.body).trim();
      if (text.length < 5) { H.note = t('Write the answer first.'); return rerun(); }
      const q = (S.questions.questions || []).find(x => String(x.id) === String(v)) || {};
      H.confirm = { kind:'qa', head:'Post this answer under the lesson?', lines:[(q.name || t('Student')) + ': ' + String(q.body || '').slice(0, 140), text.slice(0, 300) + (text.length > 300 ? '…' : '')], qid:+v, text };
      return rerun();
    }
    if (k === 'hxReview') {
      const r = H.out.grader, comment = String(S.edits.grader != null ? S.edits.grader : r.comment).trim(), pass = S.edits.pass != null ? S.edits.pass : r.pass;
      const w = (S.waiting.waiting || []).find(x => x.userId === r.user && x.itemId === r.item) || {};
      H.confirm = { kind:'review', head:pass ? 'Approve this work and send your comment?' : 'Ask for a redo and send your comment?', lines:[(w.name || t('Student')) + ', ' + (w.title || r.item), comment], user:r.user, module:r.module, item:r.item, pass:!!pass, comment };
      return rerun();
    }
    if (k === 'hxOfferword') {
      const d = v === '1' ? H.out.offer : (H.drafts || []).find(x => x.id === v);
      if (!d || !window.DocxFill) throw new Error(t('Couldn’t make the Word file. Try again.'));
      return A.save(await window.DocxFill.fill(window.DocxFill.fromText(d.body), () => null), A.fileName(d.title) + '.docx');
    }
    if (k === 'hxVdone') {
      const f = (S.vendor.open || [])[+v]; if (!f) return;
      const idx = ((S.vendor.logs || []).find(l => l.id === f.draft) || { data:{ follow:[] } }).data.follow.findIndex(x => x.what === f.what && !x.done);
      await quiet('vendor_done', { draft:f.draft, index:idx }); S.vendor = null; S.vrem = null; H.note = t('Marked done.'); return rerun();
    }
    if (k === 'hxVrem') { S.vrem = S.vrem === +v ? null : +v; H.confirm = null; return rerun(); }
    if (k === 'hxHrem') { S.hrem = S.hrem === +v ? null : +v; H.confirm = null; return rerun(); }
    if (k === 'hxTgsend') { H.confirm = { kind:'tgsend', head:'Send this voice note to your Telegram?', lines:[t('Only your own linked chat gets it.')] }; return rerun(); }
    if (k === 'hxSay') { const r = H.out[v]; if (r && r.body) speak(r.body); return; }
    if (k === 'hxHear') { const p = S.pron || {}; const f = el.closest('form'); const pick = f ? f.elements.pick.value : 0; const s = pick === 'own' ? (f && f.elements.own.value) : X.PHRASES[+pick]; if (s) speak(s); return; }
    if (k === 'hxMic') return mic(v, el);
    if (k === 'hxRec') return record(el);
    if (k === 'hxEndcall') return endCall();
    if (k === 'hxDropcall') { stopTalk(); S.pros = null; return rerun(); }
  };
  X.input = function(el){
    const d = el.dataset;
    if (d.hxEdit) S.edits[d.hxEdit] = el.value;
    if (d.hxPass) S.edits.pass = el.value === '1';
  };

  // ---------- Confirm ----------
  X.confirm = async function(c){
    if (c.kind === 'dials' || c.kind === 'sleep') {
      const id = c.kind === 'dials' ? 'dials' : 'routine';
      const r = await quiet(id, Object.assign({}, c.input, { confirmed:true }));
      S[id === 'dials' ? 'dials' : 'routine'] = Object.assign(r, { loading:false });
      H.note = t(c.kind === 'dials' ? 'Calls logged.' : 'Sleep logged.');
      return;
    }
    if (c.kind === 'qa') {
      const r = await C.safe(C.db().rpc('lesson_question_answer', { p_id:c.qid, p_answer:c.text }));
      if (r.error) throw new Error(t('Couldn’t post it. Nothing was changed. Try again in a minute.'));
      await C.safe(C.db().from('assistant_actions').insert({ kind:'qa_answer', payload:{ question:c.qid, chars:c.text.length }, status:'done', result:{} }));
      H.out.tutor = null; S.edits.tutor = null; S.questions = null; H.note = t('Answer posted under the lesson.');
      return;
    }
    if (c.kind === 'review') {
      const r = await C.safe(C.db().rpc('course_review', { p_user:c.user, p_module:c.module, p_item:c.item, p_approve:c.pass, p_comment:c.comment }));
      if (r.error) throw new Error(t('Couldn’t send it. Nothing was changed. Try again in a minute.'));
      await C.safe(C.db().from('assistant_actions').insert({ kind:'review', payload:{ module:c.module, item:c.item, approve:c.pass }, status:'done', result:{} }));
      H.out.grader = null; S.edits = {}; S.waiting = null; H.note = t(c.pass ? 'Approved and sent.' : 'Sent back for a redo.');
      return;
    }
    if (c.kind === 'tgsend') {
      H.out.tgbrief = await quiet('tgbrief', { send:true, confirmed:true });
      H.note = t(H.out.tgbrief.sent ? 'Sent to your Telegram.' : (H.out.tgbrief.note || 'It didn’t send. Try again in a minute.'));
      A.loadDrafts(); return;
    }
    throw new Error('Unknown step.');
  };
  X.afterReminder = () => { S.vrem = null; S.hrem = null; };
  X.textFor = key => {
    const [k, v] = key.split(/:(.+)/);
    if (k === 'email') { const r = H.out.email; return r && r.parts ? r.parts[v] || '' : ''; }
    return '';
  };

  // ---------- voice: practice call and pronunciation ----------
  let rec = null, mediaRec = null;
  function speak(text){
    try {
      if (!window.speechSynthesis) return;
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(String(text).slice(0, 1500)); u.lang = 'en-US'; u.rate = 1;
      const v = speechSynthesis.getVoices().find(x => /^en-US/.test(x.lang)); if (v) u.voice = v;
      speechSynthesis.speak(u);
    } catch (_) {}
  }
  function stopTalk(){ try { window.speechSynthesis && speechSynthesis.cancel(); } catch (_) {} try { rec && rec.stop(); } catch (_) {} rec = null; }
  async function startCall(type, level, setup){
    S.pros = { type, level, setup, lines:[], busy:true }; H.out.prospect = null; H.err.prospect = ''; rerun();
    await next();
  }
  async function next(){
    const p = S.pros; if (!p) return;
    p.busy = true; p.err = ''; rerun();
    try {
      const r = await quiet('prospect', { type:p.type, level:p.level, setup:p.setup, transcript:p.lines });
      if (S.pros !== p) return;
      p.lines.push({ r:'them', t:r.text }); if (r.end) p.end = true; speak(r.text);
    } catch (er) { p.err = er.message; }
    p.busy = false; rerun();
    const box = C.panel.querySelector('[data-h-form="prospect_say"] input'); if (box) box.focus();
  }
  function say(text){ const p = S.pros; if (!p || p.busy || p.end) return; p.lines.push({ r:'me', t:text }); next(); }
  async function endCall(){
    const p = S.pros; if (!p) return; stopTalk();
    if (p.lines.filter(x => x.r === 'me').length < 3) { p.err = t('Talk a little longer first (at least 3 turns).'); return rerun(); }
    await A.run('prospect', { type:p.type, level:p.level, setup:p.setup, transcript:p.lines, feedback:true });
    if (!H.err.prospect) S.pros = null; rerun();
  }
  function mic(which, el){
    if (!SR) return;
    const st = which === 'pron' ? (S.pron = S.pron || {}) : S.pros; if (!st) return;
    if (st.listening) { try { rec && rec.stop(); } catch (_) {} return; }
    if (which === 'pron') { const f = el.closest('form'); if (f) { st.pick = f.elements.pick.value; st.own = f.elements.own.value; } }
    try { speechSynthesis && speechSynthesis.cancel(); } catch (_) {}
    rec = new SR(); rec.lang = 'en-US'; rec.interimResults = false; rec.maxAlternatives = 1; rec.continuous = false;
    rec.onresult = ev => { const txt = Array.from(ev.results).map(x => x[0].transcript).join(' ').trim(); if (!txt) return; if (which === 'pron') { st.heard = txt; } else say(txt); };
    rec.onerror = ev => { st.err = ev.error === 'not-allowed' ? t('Allow the microphone for this site, or type instead.') : ev.error === 'no-speech' ? t('I didn’t hear anything. Try again.') : t('The mic stopped. Type instead.'); };
    rec.onend = () => { st.listening = false; rec = null; rerun(); };
    st.listening = true; st.err = ''; rec.start(); rerun();
  }
  async function record(el){
    const p = S.pron = S.pron || {};
    const f = el.closest('form'); if (f) { p.pick = f.elements.pick.value; p.own = f.elements.own.value; }
    if (mediaRec) { mediaRec.stop(); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio:true }), chunks = [];
      mediaRec = new MediaRecorder(stream);
      mediaRec.ondataavailable = ev => chunks.push(ev.data);
      mediaRec.onstop = async () => {
        stream.getTracks().forEach(x => x.stop()); mediaRec = null; p.rec = false; p.err = ''; H.note = t('Listening to your clip…'); rerun();
        try { const r = await A.call('/stt', new Blob(chunks, { type:'audio/webm' }), true, { 'Content-Type':'application/octet-stream' }); p.heard = r.text || ''; if (!p.heard) p.err = t('I didn’t hear anything. Try again.'); }
        catch (er) { p.err = er.message; }
        H.note = ''; rerun();
      };
      mediaRec.start(); p.rec = true; rerun();
      setTimeout(() => { if (mediaRec && mediaRec.state === 'recording') mediaRec.stop(); }, 12000);
    } catch (_) { p.err = t('Allow the microphone for this site, or type what you said.'); mediaRec = null; rerun(); }
  }
  X.leave = () => stopTalk();

  X.PHRASES = ['Hi, is this the owner of the property on Maple Street?', 'I was wondering if you would ever consider an offer on it.', 'What made you think about selling?',
    'If we could close in thirty days, would that work for you?', 'I completely understand, and that makes sense.', 'Would Thursday afternoon or Friday morning be better for a quick call?'];
})();
