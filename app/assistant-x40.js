// Atlas 40 upgrades, part one: look and layout (Dec 16 2026, ideas 1 to 20 Kyle picked with "Build all 40").
// Loaded before assistant.js, which calls window.AtlasX.init(ctx) once the page is drawn and calls the small hooks below
// (lookFor, msgExtra, intercept, onSend, onDone, onState, foldVers, title, draw, lookPicker).
//   1 Home screen   2 Command bar (Ctrl+K)   3 Split view   4 Answer cards (Save, Send to Cash, Send to Deal CRM)
//   5 Brain badge (Quick or Deep) on every answer   6 Look picker: Holo Glass, Stealth, Day, Night, Follow my shift
//   7 Accent colour   8 Atlas's face reacts (listening, happy, unsure)   9 Live voice wave   10 Message actions on hover
//   11 Answer versions and branches   12 Timeline of the day   13 Drop files, photos, links or text anywhere
//   14 Arabic mode switch   15 Shortcuts sheet (?)   16 Phone swipe (reply, save)   17 Example asks in empty places
//   18 Progress bar for long jobs   19 Compact mode   20 Sound cues with a mute
// Anything that saves to his portal (Library, Cash, Deal CRM, Tasks) goes through a Confirm card first and is logged in
// assistant_actions with the new row's id. Looks, accent, compact, sound, pins and split stay in this browser only.
// Other parts of the 40 plug in with AtlasX.hook / addCommand / addHome / addView / addExamples.
(function(){
  'use strict';
  const X = window.AtlasX = {};
  const LOOK_KEY = 'as-look', TZ = 'Africa/Cairo', P = 'ax-';
  const store = {
    get(k, d){ try { const v = localStorage.getItem(P + k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } },
    set(k, v){ try { localStorage.setItem(P + k, JSON.stringify(v)); } catch (_) {} },
  };
  const hooks = { intercept:[], send:[], done:[], state:[], msg:[], init:[] };
  const extraCmds = [], homes = [], views = {}, extraEx = {};
  let C = null, S = null, live = false, cleanups = [];

  // Arabic for every label below. Existing portal translations win, so nothing elsewhere changes.
  (function(){
    const L = window.AppLang; if (!L || !L.AR) return;
    Object.assign(L.AR, Object.assign({
      'Look default':'لون الشكل الأصلي', 'Ice blue':'أزرق ثلجي', 'Violet':'بنفسجي', 'Mint':'نعناعي', 'Amber':'كهرماني', 'Pink':'وردي', 'Coral':'مرجاني',
      'Look and feel':'الشكل والإحساس', 'Look':'الشكل', 'Glass and glow':'زجاج وتوهج', 'Brain':'المخ', 'Dots and glow like your brain view':'نقط ولمعان زي عرض المخ', 'Day Brain':'مخ النهار', 'The brain look on soft white glass':'شكل المخ على زجاج أبيض هادي', 'Stealth':'متخفي', 'Quiet and dark':'هادئ وداكن', 'Day':'نهار', 'Light for daytime':'فاتح لساعات النهار',
      'Night':'ليل', 'Warm and easy on the eyes':'دافئ ومريح للعين', 'Follow my shift':'حسب شيفتي', 'Night during your shift, Day otherwise':'ليل أثناء شيفتك ونهار باقي الوقت',
      'Shift starts':'بداية الشيفت', 'Shift ends':'نهاية الشيفت', 'Cairo time. Evenings after 8 PM use Night too.':'بتوقيت القاهرة. بعد ٨ مساءً يكون الشكل ليلي أيضًا.',
      'Accent colour':'لون التمييز', 'Compact mode':'الوضع المضغوط', 'Smaller spacing so more fits on screen':'مسافات أصغر ليظهر محتوى أكثر على الشاشة', 'Sound cues':'تنبيهات صوتية',
      'Soft tones when you send, when Atlas answers and for the mic':'نغمات خفيفة عند الإرسال وعند رد أطلس وللميكروفون', 'Language':'اللغة', 'Arabic turns the whole portal right to left':'العربية تجعل البوابة كلها من اليمين لليسار',
      'Keyboard shortcuts':'اختصارات لوحة المفاتيح', 'Shortcuts':'الاختصارات', 'Command bar':'شريط الأوامر', 'Command bar: search chats, helpers, notes and portal pages':'شريط الأوامر: ابحث في المحادثات والمساعدين والملاحظات وصفحات البوابة',
      'This list':'هذه القائمة', 'Helpers, typed in the message box':'المساعدون، بالكتابة في خانة الرسالة', 'Enter':'Enter', 'Send':'إرسال', 'Shift Enter':'Shift Enter', 'New line':'سطر جديد', 'Esc':'Esc', 'Ctrl':'Ctrl',
      'Stop the answer or close a window':'أوقف الرد أو أغلق النافذة', 'Alt N':'Alt N', 'Alt M':'Alt M', 'Alt H':'Alt H', 'Alt S':'Alt S', 'Alt T':'Alt T', 'Alt L':'Alt L', 'Alt C':'Alt C', 'Ctrl K':'Ctrl K',
      'Talk to Atlas (mic)':'كلّم أطلس (الميكروفون)', 'Split view, chat beside a helper':'عرض مقسوم، المحادثة بجانب المساعد', 'Timeline of today':'جدول اليوم', 'Compact mode on or off':'تشغيل الوضع المضغوط أو إيقافه',
      'On a phone: swipe a message right to reply to it, left to save it.':'على الموبايل: اسحب الرسالة يمينًا للرد عليها، ويسارًا لحفظها.',
      'Do':'إجراءات', 'Open':'افتح', 'Status and reminders':'الحالة والتذكيرات', 'Split view on or off':'تشغيل العرض المقسوم أو إيقافه', 'Sound cues on or off':'تشغيل التنبيهات الصوتية أو إيقافها', 'Portal pages':'صفحات البوابة',
      'Search chats, helpers, notes, portal pages…':'ابحث في المحادثات والمساعدين والملاحظات وصفحات البوابة…', 'Arrows move, Enter opens, Esc closes.':'الأسهم للتنقل، Enter للفتح، Esc للإغلاق.',
      'Nothing matches. Press Enter to ask Atlas instead.':'لا توجد نتيجة. اضغط Enter لتسأل أطلس بدلًا من ذلك.', 'Search':'بحث',
      'Press Ctrl K to jump to any chat, helper, note or portal page.':'اضغط Ctrl K للانتقال لأي محادثة أو مساعد أو ملاحظة أو صفحة في البوابة.',
      'Type / in the box to open a helper without leaving the chat.':'اكتب / في الخانة لتفتح مساعدًا دون أن تترك المحادثة.',
      'Hover an answer to retry it. Earlier versions stay, so you can flip back.':'مرّر على أي رد لتطلب ردًا آخر. الردود السابقة تبقى لتعود إليها.',
      'Split view keeps the chat beside a helper. Press Alt S.':'العرض المقسوم يُبقي المحادثة بجانب المساعد. اضغط Alt S.',
      'Follow my shift switches Atlas to the warm Night look while you work.':'خيار حسب شيفتي يحوّل أطلس للشكل الليلي الدافئ أثناء عملك.',
      'Drop a file, photo or link anywhere on this page to ask about it.':'أسقط ملفًا أو صورة أو رابطًا في أي مكان بالصفحة لتسأل عنه.',
      'Save an answer to your Library and Atlas can find it again later.':'احفظ الرد في مكتبتك ليجده أطلس لاحقًا.', 'Press ? to see every shortcut.':'اضغط ? لترى كل الاختصارات.',
      'The Timeline shows today hour by hour: chats, reminders and saves.':'الجدول الزمني يعرض يومك ساعة بساعة: المحادثات والتذكيرات وما حُفظ.', 'Compact mode fits more on a small laptop screen.':'الوضع المضغوط يعرض أكثر على شاشة لابتوب صغيرة.',
      'Today’s reminders':'تذكيرات اليوم', 'Deals due':'صفقات مستحقة', 'Tip':'نصيحة', 'No seller follow-ups due today.':'لا متابعات مع البائعين مستحقة اليوم.', 'late':'متأخرة',
      'What do I have today?':'ما الذي عندي اليوم؟', 'Draft a short text to a seller who went quiet':'اكتب رسالة قصيرة لبائع توقف عن الرد', 'Explain owner financing in plain words':'اشرح تمويل المالك بكلمات بسيطة',
      'Plan my week around my shifts':'خطط أسبوعي حسب شيفتاتي', 'Summarise my last call notes':'لخّص ملاحظات آخر مكالمة', 'What should I study next?':'ماذا أذاكر بعد ذلك؟',
      'Remember that I like short answers':'تذكّر أنني أحب الردود القصيرة', 'Remember that my shift starts at 4 PM Cairo time':'تذكّر أن شيفتي يبدأ ٤ مساءً بتوقيت القاهرة', 'Remember that I work land deals in Michigan':'تذكّر أنني أعمل في صفقات أراضٍ في ميشيغان',
      'Every Friday, list deals I haven’t called in two weeks':'كل جمعة، اعرض الصفقات التي لم أتصل بها منذ أسبوعين', 'When I say wrap up, list what I finished today':'عندما أقول لنُنهي، اعرض ما أنجزته اليوم', 'When I paste a listing, run comps on it':'عندما ألصق إعلانًا، قارنه بالعقارات المشابهة',
      'Remind me at 6 PM to call the title company':'ذكّرني الساعة ٦ مساءً أن أتصل بشركة التوثيق', 'What did I ask Atlas yesterday?':'ماذا سألت أطلس أمس؟', 'Add a task to send the contract tomorrow':'أضف مهمة لإرسال العقد غدًا',
      'Ask the team what changed in my deals this week':'اسأل الفريق عما تغيّر في صفقاتي هذا الأسبوع', 'Have the researcher find land buyers in Michigan':'اطلب من الباحث إيجاد مشترين للأراضي في ميشيغان', 'Ask the writer for three follow-up texts':'اطلب من الكاتب ثلاث رسائل متابعة',
      'Try asking':'جرّب أن تسأل', 'Message actions':'إجراءات الرسالة', 'Edit and ask again':'عدّل واسأل مرة أخرى', 'New chat from here':'محادثة جديدة من هنا', 'Pin':'ثبّت', 'Unpin':'إلغاء التثبيت', 'Pinned':'مثبّت',
      'Brain':'العقل', 'Quick brain':'العقل السريع', 'Deep brain':'العقل العميق', 'Picking a brain':'يختار العقل', 'Claude':'Claude',
      'Earlier answer':'الرد السابق', 'Later answer':'الرد التالي', 'Try another answer':'جرّب ردًا آخر', 'Turn into a task':'حوّلها لمهمة', 'Save':'حفظ', 'Send to Cash':'أرسل إلى النقدية', 'Send to Deal CRM':'أرسل إلى إدارة الصفقات',
      'Branch':'فرع', 'This private chat now ends at that message. Nothing is saved.':'هذه المحادثة الخاصة تنتهي الآن عند تلك الرسالة. لم يُحفظ شيء.', 'Making a new chat from here…':'جارٍ إنشاء محادثة جديدة من هنا…',
      'Couldn’t make the new chat. Try again in a minute.':'تعذّر إنشاء المحادثة الجديدة. حاول بعد دقيقة.', 'The new chat is made, but its messages didn’t copy. Try again.':'أُنشئت المحادثة الجديدة لكن رسائلها لم تُنسخ. حاول مرة أخرى.',
      'New chat made from that message. The first chat is unchanged.':'أُنشئت محادثة جديدة من تلك الرسالة. المحادثة الأولى كما هي.',
      'Save to your Library?':'تحفظه في مكتبتك؟', 'Send to Cash as an expense?':'ترسله إلى النقدية كمصروف؟', 'Add a Deal CRM task?':'تضيف مهمة في إدارة الصفقات؟', 'Turn this into a task?':'تحوّل هذا إلى مهمة؟',
      'Atlas can find it again when you ask about it.':'يستطيع أطلس إيجاده عندما تسأل عنه.', 'Personal, not business':'شخصي، ليس للعمل', 'No open deals':'لا صفقات مفتوحة', 'Pick a deal':'اختر صفقة', 'Due (optional)':'موعد الاستحقاق (اختياري)',
      'Deal notes are locked to your Deal CRM page, so Atlas adds a task linked to the deal with this answer in its notes.':'ملاحظات الصفقات مقفلة على صفحة إدارة الصفقات، لذلك يضيف أطلس مهمة مرتبطة بالصفقة وفي ملاحظاتها هذا الرد.',
      'What for':'مقابل ماذا', 'Personal':'شخصي', 'Add a title first.':'أضف عنوانًا أولًا.', 'Enter the amount.':'أدخل المبلغ.', 'Pick the deal first.':'اختر الصفقة أولًا.', 'Atlas answer':'رد أطلس',
      'Saved to your Library.':'حُفظ في مكتبتك.', 'From an Atlas answer':'من رد لأطلس', 'Saved in your Cash page.':'حُفظ في صفحة النقدية.', 'Added by Atlas.':'أضافه أطلس.',
      'Added to your Tasks page, linked to the deal.':'أُضيف إلى صفحة المهام ومرتبط بالصفقة.', 'Added to your Tasks page.':'أُضيف إلى صفحة المهام.', 'Couldn’t save it. Try again in a minute.':'تعذّر الحفظ. حاول بعد دقيقة.',
      'Undone':'تم التراجع', 'Dismissed':'تم التجاهل', 'Saved':'حُفظ', 'Task added':'أُضيفت مهمة', 'Reminder set':'ضُبط تذكير', 'Day plan block':'فترة في خطة اليوم', 'Client note':'ملاحظة عميل', 'Saved to Cash':'حُفظ في النقدية', 'Saved to Library':'حُفظ في المكتبة',
      'Deal CRM task':'مهمة في إدارة الصفقات', 'Deal steps added':'أُضيفت خطوات الصفقة', 'Contact saved':'حُفظت جهة الاتصال', 'Focus session':'جلسة تركيز', 'Template saved':'حُفظ القالب', 'Page watch':'مراقبة صفحة', 'Note saved':'حُفظت الملاحظة', 'Study blocks added':'أُضيفت فترات مذاكرة',
      'Timeline':'الجدول الزمني', 'Day before':'اليوم السابق', 'Day after':'اليوم التالي', 'Chats':'المحادثات', 'Reminders':'التذكيرات', 'Saves':'المحفوظات',
      'Couldn’t load this day. Try again in a minute.':'تعذّر تحميل هذا اليوم. حاول بعد دقيقة.', 'Nothing on this day yet.':'لا شيء في هذا اليوم بعد.', 'This view couldn’t open. Try again.':'تعذّر فتح هذه الصفحة. حاول مرة أخرى.',
      'Running the helper':'يشغّل المساعد', 'working':'يعمل', 'Working':'يعمل', 'Researching':'يبحث', 'Starting the job':'يبدأ المهمة', 'Adding to your Library':'يضيف إلى مكتبتك', 'Reading the file':'يقرأ الملف', 'Searching':'يبحث',
      'Writing the briefing':'يكتب الملخص', 'Asking the agent':'يسأل الوكيل', 'Asking the team':'يسأل الفريق', 'Writing out the recording':'يكتب التسجيل نصًا', 'Listening':'يستمع', 'Getting the voice ready':'يجهّز الصوت',
      'Ask Atlas here while the helper stays open.':'اسأل أطلس هنا والمساعد مفتوح بجانبك.', 'Split view':'العرض المقسوم', 'Split':'تقسيم', 'Drop to add it to Atlas':'أسقطه هنا لإضافته إلى أطلس',
      'Your question is back in the box. Change it and send to ask again.':'سؤالك عاد إلى الخانة. عدّله وأرسله لتسأل من جديد.', 'Read this page and tell me what matters:':'اقرأ هذه الصفحة وقل لي ما المهم فيها:',
      'Read this page and tell me what matters':'اقرأ هذه الصفحة وقل لي ما المهم فيها', 'Compact mode on':'الوضع المضغوط يعمل', 'Compact mode off':'الوضع المضغوط متوقف', 'Close':'إغلاق',
    }, L.AR));
  })();

  // ---------- small helpers ----------
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
  const tr = s => (C ? C.tr(s) : s);
  const T = s => esc(tr(s));
  const svg = d => '<svg viewBox="0 0 24 24" aria-hidden="true">' + d.replace(/^<p d=/, '<path d=') + '</svg>';
  const IC = {
    retry:svg('<p d="M4 12a8 8 0 1 0 2.3-5.7M4 4v4h4"/>'), edit:svg('<p d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4"/>'), branch:svg('<p d="M7 4v10M7 14a4 4 0 0 0 4 4h6M17 14v8M14 17l3-3 3 3"/>'),
    pin:svg('<p d="M9 4h6l-1 6 3 3H7l3-3zM12 13v7"/>'), task:svg('<p d="M4 6h3M4 12h3M4 18h3M10 6h10M10 12h10M10 18h6"/>'), lib:svg('<p d="M5 4h10l4 4v12H5zM14 4v5h5"/>'),
    cash:svg('<p d="M3 7h18v10H3zM7 12h.01M17 12h.01M12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5"/>'), deal:svg('<p d="M3 11l4-4 5 5 3-3 6 6M14 15l3 3"/>'),
    brain:svg('<p d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 3 3V4zM15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-3 3V4z"/>'),
    search:svg('<p d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4"/>'), split:svg('<p d="M4 5h16v14H4zM12 5v14"/>'), clock:svg('<p d="M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4l3 2"/>'),
    keys:svg('<p d="M3 7h18v10H3zM7 11h.01M11 11h.01M15 11h.01M8 14h8"/>'), close:svg('<p d="M6 6l12 12M18 6 6 18"/>'), left:svg('<p d="M15 6l-6 6 6 6"/>'), right:svg('<p d="M9 6l6 6-6 6"/>'),
    bell:svg('<p d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0"/>'), bulb:svg('<p d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3"/>'),
    chat:svg('<p d="M4 5h16v11H9l-5 4z"/>'), save:svg('<p d="M5 4h11l3 3v13H5zM8 4v5h7M8 20v-6h8v6"/>'),
  };
  const BY_ATLAS = 'Added by Atlas.';
  const ATLAS_HOST = 'amr-assistant.amrabdelgawad423.workers.dev';
  const mins = hm => { const m = /^(\d\d):(\d\d)$/.exec(hm || ''); return m ? +m[1] * 60 + +m[2] : null; };
  function cairoParts(d){ const p = {}; new Intl.DateTimeFormat('en-US', { timeZone:TZ, year:'numeric', month:'2-digit', day:'2-digit', hour:'numeric', minute:'numeric', hourCycle:'h23' }).formatToParts(d || new Date()).forEach(x => { p[x.type] = x.value; }); return p; }
  const cairoMins = () => { const p = cairoParts(); return (+p.hour % 24) * 60 + +p.minute; };
  const cairoDay = d => { const p = cairoParts(d); return p.year + '-' + p.month + '-' + p.day; };
  const addDays = (day, n) => new Date(Date.parse(day + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  // the exact moment a Cairo wall-clock time happens (Egypt moves its clocks in summer)
  function cairoAt(day, hm){
    const [y, mo, d] = day.split('-').map(Number), [h, mi] = (hm || '00:00').split(':').map(Number), want = Date.UTC(y, mo - 1, d, h, mi);
    let t = want - 2 * 3600000;
    for (let k = 0; k < 2; k++) { const p = cairoParts(new Date(t)); t += want - Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute); }
    return new Date(t);
  }
  const hhmm = iso => { const p = cairoParts(new Date(iso)); return String(+p.hour % 24).padStart(2, '0') + ':' + p.minute; };
  const dealLabel = d => [d.acreage ? +d.acreage + ' acres' : '', d.kind && !/land/i.test(d.kind) ? d.kind : '', [d.county, d.state].filter(Boolean).join(', ')].filter(Boolean).join(' in ').replace(/^in /, '') || 'Deal ' + String(d.id).slice(0, 6);
  const openDeal = d => !d.closed_on && !d.result && !/closed|dead|lost|sold|won|archiv/i.test(d.stage || '');
  const typing = t => t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
  const isWide = () => window.matchMedia('(min-width:1100px)').matches;
  const q = s => C && C.el.querySelector(s);

  // ---------- public hooks for the other parts of the 40 ----------
  X.hook = (name, fn) => { if (hooks[name] && typeof fn === 'function') hooks[name].push(fn); };
  X.addCommand = c => { if (c && c.lab && typeof c.run === 'function') extraCmds.push(c); };
  X.addHome = h => { if (h && typeof h.html === 'function') { homes.push(h); homes.sort((a, b) => (a.order || 50) - (b.order || 50)); if (live) drawHome(); } };
  X.addView = (id, v) => { if (/^x-[a-z0-9-]+$/.test(id) && v && typeof v.draw === 'function') views[id] = v; };
  X.addExamples = (tab, list) => { if (Array.isArray(list)) extraEx[tab] = list.slice(0, 3); };
  X.ctx = () => C;
  X.sound = name => cue(name);
  X.confirmCard = (i, kind, init) => openCard(i, kind, init);

  // ======================================================= 6 and 7: looks, accent, compact, sound, language
  function inShift(){
    const sh = store.get('shift', { start:'16:00', end:'01:00' }), a = mins(sh.start), b = mins(sh.end), t = cairoMins();
    if (a == null || b == null || a === b) return false;
    return a < b ? t >= a && t < b : t >= a || t < b;
  }
  const autoLook = () => { const t = cairoMins(); return inShift() || t < 7 * 60 || t >= 20 * 60 ? 'night' : 'day'; };
  X.lookFor = v => v === 'stealth' ? 'stealth' : v === 'day' ? 'day' : v === 'night' ? 'night' : v === 'brain' ? 'brain' : v === 'brainday' ? 'brainday' : v === 'auto' ? autoLook() : 'holo';
  const storedLook = () => { try { return localStorage.getItem(LOOK_KEY) || 'holo'; } catch (_) { return 'holo'; } };
  function pickLook(v){
    if (v === 'holo' || v === 'stealth') C.setLook(v, true);   // these two are kept in Atlas settings too
    else { try { localStorage.setItem(LOOK_KEY, v); } catch (_) {} C.stage.dataset.look = X.lookFor(v); }
  }
  const ACCENTS = [['', 'Look default'], ['#7FD8FF', 'Ice blue'], ['#A78BFA', 'Violet'], ['#4BE3A0', 'Mint'], ['#FFB547', 'Amber'], ['#FF7AB6', 'Pink'], ['#FF7A6B', 'Coral']];
  function applyAccent(){
    const a = store.get('accent', ''), st = C.stage.style;
    if (/^#[0-9A-Fa-f]{6}$/.test(a)) { st.setProperty('--acc', a); st.setProperty('--c1', a); st.setProperty('--glow1', '0 0 10px ' + a); }
    else ['--acc', '--c1', '--glow1'].forEach(k => st.removeProperty(k));
  }
  const applyCompact = () => C.stage.classList.toggle('ax-compact', !!store.get('compact', false));

  // 20. Sound cues: tiny tones made in the browser, no files. Muted with one switch.
  let actx = null;
  function cue(name){
    if (!store.get('sound', true)) return;
    const notes = { send:[[880, .05]], done:[[660, .07], [990, .09]], error:[[300, .12], [220, .16]], mic:[[520, .06]], micoff:[[440, .06]], open:[[740, .04]] }[name];
    if (!notes) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      let t = actx.currentTime + .01;
      for (const [f, d] of notes) {
        const o = actx.createOscillator(), g = actx.createGain();
        o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.06, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + d);
        o.connect(g).connect(actx.destination); o.start(t); o.stop(t + d + .02); t += d + .02;
      }
    } catch (_) {}
  }

  function lookPicker(){
    closeOverlays();
    const cur = storedLook(), sh = store.get('shift', { start:'16:00', end:'01:00' }), acc = store.get('accent', ''), ar = C.lang() === 'ar';
    const look = (v, lab, sub) => '<button type="button" class="ax-look' + (cur === v ? ' is-on' : '') + '" data-axlook="' + v + '" aria-pressed="' + (cur === v) + '"><i class="ax-sw is-' + v + '"></i><b>' + T(lab) + '</b><small>' + T(sub) + '</small></button>';
    const box = overlay('ax-pick', tr('Look and feel'),
      '<div class="ax-sec"><h4>' + T('Look') + '</h4><div class="ax-looks">' +
        look('brain', 'Brain', 'Dots and glow like your brain view') + look('brainday', 'Day Brain', 'The brain look on soft white glass') + look('holo', 'Holo Glass', 'Glass and glow') + look('stealth', 'Stealth', 'Quiet and dark') + look('day', 'Day', 'Light for daytime') +
        look('night', 'Night', 'Warm and easy on the eyes') + look('auto', 'Follow my shift', 'Night during your shift, Day otherwise') + '</div>' +
        '<div class="ax-shift"' + (cur === 'auto' ? '' : ' hidden') + '><label>' + T('Shift starts') + '<input type="time" id="axShA" value="' + esc(sh.start) + '"></label>' +
        '<label>' + T('Shift ends') + '<input type="time" id="axShB" value="' + esc(sh.end) + '"></label><small>' + T('Cairo time. Evenings after 8 PM use Night too.') + '</small></div></div>' +
      '<div class="ax-sec"><h4>' + T('Accent colour') + '</h4><div class="ax-accs">' + ACCENTS.map(([c, lab]) => '<button type="button" class="ax-acc' + (acc === c ? ' is-on' : '') + '" data-axacc="' + c + '" aria-pressed="' + (acc === c) + '" title="' + T(lab) + '" aria-label="' + T(lab) + '"' + (c ? ' style="--sw:' + c + '"' : '') + '>' + (c ? '' : 'A') + '</button>').join('') + '</div></div>' +
      '<div class="ax-sec ax-toggles">' +
        tog('compact', 'Compact mode', 'Smaller spacing so more fits on screen', store.get('compact', false)) +
        tog('sound', 'Sound cues', 'Soft tones when you send, when Atlas answers and for the mic', store.get('sound', true)) +
        '<div class="ax-tog"><span><b>' + T('Language') + '</b><small>' + T('Arabic turns the whole portal right to left') + '</small></span><button type="button" class="as-btn" data-axlang="1">' + (ar ? 'English' : 'العربية') + '</button></div>' +
      '</div><p class="ax-foot"><button type="button" class="as-link" data-axgo="keys">' + T('Keyboard shortcuts') + '</button></p>');
    box.addEventListener('click', e => {
      const l = e.target.closest('[data-axlook]'); if (l) { pickLook(l.dataset.axlook); box.querySelectorAll('[data-axlook]').forEach(b => { const on = b === l; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); }); box.querySelector('.ax-shift').hidden = l.dataset.axlook !== 'auto'; return; }
      const a = e.target.closest('[data-axacc]'); if (a) { store.set('accent', a.dataset.axacc); applyAccent(); box.querySelectorAll('[data-axacc]').forEach(b => { const on = b === a; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); }); return; }
      const t = e.target.closest('[data-axtog]'); if (t) { const k = t.dataset.axtog, v = t.getAttribute('aria-checked') !== 'true'; store.set(k, v); t.setAttribute('aria-checked', v); if (k === 'compact') applyCompact(); if (k === 'sound' && v) cue('done'); return; }
      if (e.target.closest('[data-axlang]')) { try { localStorage.setItem('appLang', ar ? 'en' : 'ar'); } catch (_) {} location.reload(); return; }
      if (e.target.closest('[data-axgo=keys]')) keySheet();
    });
    box.addEventListener('change', e => {
      if (e.target.id !== 'axShA' && e.target.id !== 'axShB') return;
      const a = box.querySelector('#axShA').value, b = box.querySelector('#axShB').value;
      if (mins(a) != null && mins(b) != null) { store.set('shift', { start:a, end:b }); if (storedLook() === 'auto') C.stage.dataset.look = autoLook(); }
    });
  }
  const tog = (k, lab, sub, on) => '<div class="ax-tog"><span><b>' + T(lab) + '</b><small>' + T(sub) + '</small></span><button type="button" role="switch" class="ax-switch" data-axtog="' + k + '" aria-checked="' + !!on + '" aria-label="' + T(lab) + '"><i></i></button></div>';
  X.lookPicker = () => lookPicker();

  // ---------- overlays (look picker, command bar, shortcuts): one at a time, Esc closes ----------
  let lastFocus = null;
  function overlay(cls, title, inner){
    closeOverlays();
    lastFocus = document.activeElement;
    const w = document.createElement('div');
    w.className = 'ax-ov'; w.innerHTML = '<div class="ax-ovbox ' + cls + '" role="dialog" aria-modal="true" aria-label="' + esc(title) + '"><div class="ax-ovh"><h3>' + esc(title) + '</h3><button type="button" class="ax-x" data-axclose="1" aria-label="' + T('Close') + '">' + IC.close + '</button></div>' + inner + '</div>';
    C.stage.appendChild(w);
    w.addEventListener('click', e => { if (e.target === w || e.target.closest('[data-axclose]')) closeOverlays(); });
    w.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeOverlays(); } });
    const f = w.querySelector('input,button:not(.ax-x)'); if (f) setTimeout(() => f.focus(), 0);
    cue('open');
    return w.querySelector('.ax-ovbox');
  }
  function closeOverlays(){
    if (!C) return;
    const had = C.el.querySelector('.ax-ov');
    C.el.querySelectorAll('.ax-ov').forEach(o => o.remove());
    if (had && lastFocus && lastFocus.isConnected) { try { lastFocus.focus(); } catch (_) {} }
  }

  // ======================================================= 15: shortcuts sheet
  const KEYS = [
    ['Ctrl K', 'Command bar: search chats, helpers, notes and portal pages'], ['?', 'This list'], ['/', 'Helpers, typed in the message box'],
    ['Enter', 'Send'], ['Shift Enter', 'New line'], ['Esc', 'Stop the answer or close a window'],
    ['Alt N', 'New chat'], ['Alt M', 'Talk to Atlas (mic)'], ['Alt H', 'Helpers'], ['Alt S', 'Split view, chat beside a helper'],
    ['Alt T', 'Timeline of today'], ['Alt L', 'Look and feel'], ['Alt C', 'Compact mode on or off'],
  ];
  function keySheet(){
    overlay('ax-keys', tr('Keyboard shortcuts'), '<ul class="ax-klist">' + KEYS.map(([k, d]) => '<li><span>' + k.split(' ').map(x => '<kbd>' + esc(/Mac/.test(navigator.platform) && x === 'Ctrl' ? '⌘' : x) + '</kbd>').join(' ') + '</span><span>' + T(d) + '</span></li>').join('') + '</ul>' +
      '<p class="ax-foot">' + T('On a phone: swipe a message right to reply to it, left to save it.') + '</p>');
  }

  // ======================================================= 2: command bar
  const CMDS = [
    { lab:'New chat', group:'Do', keys:'Alt N', run:() => { C.setView('talk'); C.newChat(); } },
    { lab:'Private chat', group:'Do', run:() => { const b = q('[data-act=priv]'); if (b && !S.priv) b.click(); C.setView('talk'); } },
    { lab:'Talk to Atlas (mic)', group:'Do', keys:'Alt M', run:() => { C.setView('talk'); const b = q('[data-act=mic]'); if (b) b.click(); } },
    { lab:'Timeline of today', group:'Open', keys:'Alt T', run:() => C.setView('x-timeline') },
    { lab:'Helpers', group:'Open', keys:'Alt H', run:() => { if (window.AtlasHelpers && window.AtlasHelpers.home) window.AtlasHelpers.home(); C.setView('helpers'); } },
    { lab:'Team', group:'Open', run:() => C.setView('team') }, { lab:'Tools', group:'Open', run:() => C.setView('hub') },
    { lab:'Memory', group:'Open', run:() => C.setView('mem') }, { lab:'Intents', group:'Open', run:() => C.setView('intents') }, { lab:'Settings', group:'Open', run:() => C.setView('set') },
    { lab:'Status and reminders', group:'Open', run:() => C.showSide(true) },
    { lab:'Look and feel', group:'Look', keys:'Alt L', run:() => lookPicker() },
    { lab:'Compact mode on or off', group:'Look', keys:'Alt C', run:() => { store.set('compact', !store.get('compact', false)); applyCompact(); } },
    { lab:'Split view on or off', group:'Look', keys:'Alt S', run:() => toggleSplit() },
    { lab:'Sound cues on or off', group:'Look', run:() => store.set('sound', !store.get('sound', true)) },
    { lab:'Keyboard shortcuts', group:'Look', keys:'?', run:() => keySheet() },
  ];
  const norm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');
  function score(text, w){ const t = norm(text); if (!w) return 1; const i = t.indexOf(w); if (i < 0) return w.split(/\s+/).every(p => t.includes(p)) ? 1 : 0; return i === 0 ? 4 : /\s/.test(t[i - 1] || '') ? 3 : 2; }
  function cmdItems(word){
    const w = norm(word.trim()), out = [];
    const add = (lab, group, run, sub, keys, base) => { const s = score(tr(lab) + ' ' + lab + ' ' + (sub || ''), w); if (s) out.push({ lab, group, run, sub, keys, s:s + (base || 0) }); };
    CMDS.concat(extraCmds).forEach(c => add(c.lab, c.group || 'Do', c.run, c.sub, c.keys, w ? 0 : 5));
    if (w) {
      const H = window.AtlasHelpers;
      if (H && H.find) H.find(word.trim()).slice(0, 12).forEach(h => out.push({ lab:h.lab, group:'Helpers', sub:h.group, s:3, run:() => { H.open(h.id); C.setView('helpers'); } }));
      (S.chats || []).forEach(c => add(c.title || 'Chat', 'Chats', () => { C.setView('talk'); C.openChat(c.id); }));
      (S.mem || []).forEach(m => add(m.text.slice(0, 90), 'Memory', () => C.setView('mem'), m.kind));
      (S.intents || []).forEach(m => add(m.name, 'Intents', () => C.setView('intents'), m.says));
      const seen = new Set();
      document.querySelectorAll('a.mi[href]').forEach(a => {
        const href = a.getAttribute('href'), lab = (a.textContent || '').trim();
        if (!lab || seen.has(href) || href === '#assistant' || (a.closest('[hidden]') && a.closest('[hidden]') !== document.getElementById('drawer')) || a.closest('.nav-pins')) return;   // Dec 17 2026: folded pages count too, pages this person can't open don't
        seen.add(href); add(lab, 'Portal pages', () => { location.href = href; }, href.replace(/^#/, ''));
      });
    }
    const order = ['Do', 'Open', 'Helpers', 'Chats', 'Memory', 'Intents', 'Portal pages', 'Look'];
    return out.sort((a, b) => b.s - a.s || order.indexOf(a.group) - order.indexOf(b.group)).slice(0, 40);
  }
  function cmdBar(){
    const box = overlay('ax-cmdk', tr('Command bar'), '<label class="ax-cin">' + IC.search + '<span class="sr-only">' + T('Search') + '</span><input id="axCmd" type="search" autocomplete="off" placeholder="' + T('Search chats, helpers, notes, portal pages…') + '"></label><ul class="ax-clist" id="axCmdL" role="listbox"></ul>' +
      '<p class="ax-foot">' + T('Arrows move, Enter opens, Esc closes.') + '</p>');
    const inp = box.querySelector('#axCmd'), ul = box.querySelector('#axCmdL');
    let list = [], k = 0;
    const draw = () => {
      list = cmdItems(inp.value); if (k >= list.length) k = 0;
      let g = '';
      ul.innerHTML = list.length ? list.map((x, i) => (x.group !== g ? '<li class="ax-cg" role="presentation">' + T(g = x.group) + '</li>' : '') +
        '<li role="option" id="axc' + i + '" data-axi="' + i + '" aria-selected="' + (i === k) + '"><b translate="no">' + T(x.lab) + '</b>' + (x.sub ? '<small translate="no">' + esc(tr(x.sub)) + '</small>' : '') + (x.keys ? '<kbd>' + esc(x.keys) + '</kbd>' : '') + '</li>').join('')
        : '<li class="ax-empty">' + T('Nothing matches. Press Enter to ask Atlas instead.') + '</li>';
      inp.setAttribute('aria-activedescendant', list.length ? 'axc' + k : '');
      const on = ul.querySelector('[aria-selected=true]'); if (on) on.scrollIntoView({ block:'nearest' });
    };
    const run = i => {
      const x = list[i]; closeOverlays();
      if (x) { x.run(); return; }
      const t = inp.value.trim(); if (t) { C.setView('talk'); C.ask.value = t; C.grow(); C.ask.focus(); }
    };
    inp.addEventListener('input', () => { k = 0; draw(); });
    inp.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (list.length) { k = (k + (e.key === 'ArrowDown' ? 1 : list.length - 1)) % list.length; draw(); } }
      else if (e.key === 'Enter') { e.preventDefault(); run(list.length ? k : -1); }
    });
    ul.addEventListener('click', e => { const li = e.target.closest('[data-axi]'); if (li) run(+li.dataset.axi); });
    draw();
  }
  X.commandBar = () => cmdBar();

  // ======================================================= 3: split view (chat beside a helper or tool)
  function toggleSplit(force){
    const on = force != null ? !!force : !store.get('split', false);
    store.set('split', on); syncSplit();
    if (on && S.view === 'talk' && window.AtlasHelpers) { if (window.AtlasHelpers.home) window.AtlasHelpers.home(); C.setView('helpers'); }
  }
  function syncSplit(){
    const on = store.get('split', false) && isWide() && S.view !== 'talk';
    C.stage.classList.toggle('ax-split', on);
    const b = q('.ax-splitb'); if (b) { b.hidden = S.view === 'talk' || !isWide(); b.setAttribute('aria-pressed', on ? 'true' : 'false'); }
  }

  // ======================================================= 1: home screen (talk view, empty chat)
  const TIPS = [
    ['Press Ctrl K to jump to any chat, helper, note or portal page.', 'cmd'], ['Type / in the box to open a helper without leaving the chat.', ''],
    ['Hover an answer to retry it. Earlier versions stay, so you can flip back.', ''], ['Split view keeps the chat beside a helper. Press Alt S.', 'split'],
    ['Follow my shift switches Atlas to the warm Night look while you work.', 'look'], ['Drop a file, photo or link anywhere on this page to ask about it.', ''],
    ['Save an answer to your Library and Atlas can find it again later.', ''], ['Press ? to see every shortcut.', 'keys'],
    ['The Timeline shows today hour by hour: chats, reminders and saves.', 'timeline'], ['Compact mode fits more on a small laptop screen.', 'look'],
  ];
  const H = { deals:null, at:0 };
  async function loadHome(force){
    if (!force && H.deals && Date.now() - H.at < 5 * 60000) return;
    H.at = Date.now();
    const today = cairoDay();
    const r = await C.safe(C.db().from('deals').select('id,kind,state,county,acreage,stage,follow_up,closed_on,result').lte('follow_up', today).order('follow_up').limit(40));
    if (!live) return;
    H.deals = r && !r.error ? (r.data || []).filter(openDeal) : null;
    drawHome();
  }
  function homeHtml(){
    const today = cairoDay(), rems = (S.rems || []).filter(x => cairoDay(new Date(x.due_at)) <= today);
    const tip = TIPS[(Date.parse(today) / 864e5) % TIPS.length | 0];
    const card = (go, icon, head, body, n) => '<button type="button" class="ax-hc" data-axhome="' + go + '">' + icon + '<span class="ax-hh">' + T(head) + (n != null ? ' <b>' + n + '</b>' : '') + '</span><span class="ax-hb">' + body + '</span></button>';
    const remBody = S.rems == null ? T('Reminders show here.') : rems.length ? rems.slice(0, 3).map(x => '<span translate="no">' + esc(hhmm(x.due_at)) + ' ' + esc(x.text) + '</span>').join('') : T('Nothing due today.');
    const dealBody = H.deals == null ? T('Loading…') : H.deals.length ? H.deals.slice(0, 3).map(d => '<span translate="no">' + esc(dealLabel(d)) + (d.follow_up < today ? ' · ' + esc(tr('late')) : '') + '</span>').join('') : T('No seller follow-ups due today.');
    let h = card('rems', IC.bell, 'Today’s reminders', remBody, S.rems ? rems.length : null) + card('deals', IC.deal, 'Deals due', dealBody, H.deals ? H.deals.length : null) +
      card('tip:' + tip[1], IC.bulb, 'Tip', T(tip[0]));
    for (const x of homes) { try { const s = x.html(C); if (s) h += s; } catch (_) {} }
    return '<div class="ax-hcards">' + h + '</div>' + exHtml('talk');
  }
  function drawHome(){ const b = q('.ax-home'); if (!b) return; b.innerHTML = homeHtml(); }

  // ======================================================= 17: example asks in empty places
  const EX = {
    talk:['What do I have today?', 'Draft a short text to a seller who went quiet', 'Explain owner financing in plain words'],
    chats:['Plan my week around my shifts', 'Summarise my last call notes', 'What should I study next?'],
    mem:['Remember that I like short answers', 'Remember that my shift starts at 4 PM Cairo time', 'Remember that I work land deals in Michigan'],
    intents:['Every Friday, list deals I haven’t called in two weeks', 'When I say wrap up, list what I finished today', 'When I paste a listing, run comps on it'],
    'x-timeline':['Remind me at 6 PM to call the title company', 'What did I ask Atlas yesterday?', 'Add a task to send the contract tomorrow'],
    team:['Ask the team what changed in my deals this week', 'Have the researcher find land buyers in Michigan', 'Ask the writer for three follow-up texts'],
  };
  const exHtml = tab => { const l = extraEx[tab] || EX[tab]; return l ? '<div class="ax-ex"><span>' + T('Try asking') + '</span>' + l.map(t => '<button type="button" data-axask="' + esc(tr(t)) + '">' + T(t) + '</button>').join('') + '</div>' : ''; };
  function addEmptyExamples(){
    const tab = S.view === 'talk' ? 'chats' : S.view;
    const root = S.view === 'talk' ? q('#asChats') : C.panel;
    if (!root || !EX[tab] && !extraEx[tab]) return;
    const none = [...root.querySelectorAll('.as-none')].find(n => !/Loading|Searching|جار/.test(n.textContent) && !(n.nextElementSibling && n.nextElementSibling.classList.contains('ax-ex')));
    if (!none || root.querySelector('.ax-ex')) return;
    none.insertAdjacentHTML('afterend', S.view === 'talk' ? '<li class="ax-exli">' + exHtml(tab) + '</li>' : exHtml(tab));
  }

  // ======================================================= 4, 5, 10, 11: things on each message
  const CARD = { i:-1, kind:'', st:'', note:'', f:{} };
  const pinKey = () => S.chatId || 'new';
  const pinsAll = () => store.get('pins', {});
  const msgKey = m => m.id || m.at || '';
  const isPinned = m => (pinsAll()[pinKey()] || []).some(p => p.k === msgKey(m));
  function brainOf(m){
    const b = m.brain || m.pick || (m.service && m.service !== 'workers-ai' ? (m.service === 'claude' ? 'claude' : 'deep') : m.model ? (/llama-4-scout|mistral-small|@cf\//i.test(m.model) ? 'quick' : 'deep') : '');
    return b === 'claude' ? 'Claude' : b === 'deep' ? 'Deep' : b === 'quick' ? 'Quick' : '';
  }
  function liveBrain(m){ const b = brainOf(m) || (S.brain === 'deep' ? 'Deep' : S.brain === 'quick' ? 'Quick' : S.brain === 'claude' ? 'Claude' : ''); return b; }
  const tbtn = (act, i, icon, lab) => '<button type="button" class="ax-tb" data-axm="' + act + '" data-i="' + i + '" title="' + T(lab) + '" aria-label="' + T(lab) + '">' + icon + '</button>';
  X.msgExtra = (m, i) => {
    let h = '';
    if (m.role === 'user') {
      h = '<div class="ax-tools" role="toolbar" aria-label="' + T('Message actions') + '">' + tbtn('edit', i, IC.edit, 'Edit and ask again') + tbtn('branch', i, IC.branch, 'New chat from here') + tbtn('pin', i, IC.pin, isPinned(m) ? 'Unpin' : 'Pin') + '</div>';
    } else if (m.role === 'assistant') {
      const b = m.live ? liveBrain(m) : brainOf(m);
      const badge = '<span class="ax-brain is-' + (b || 'auto').toLowerCase() + '">' + IC.brain + '<span>' + T(b ? b + (b === 'Claude' ? '' : ' brain') : m.live ? 'Picking a brain' : 'Brain') + '</span></span>';
      if (m.live || !m.content) return '<div class="ax-arow is-live">' + badge + '</div>';
      const last = i === S.msgs.length - 1, n = m.vers && m.vers.length > 1 ? m.vers.length : 0;
      const pager = n ? '<span class="ax-vers"><button type="button" data-axm="vprev" data-i="' + i + '" aria-label="' + T('Earlier answer') + '"' + (m.vi ? '' : ' disabled') + '>' + IC.left + '</button><span>' + (m.vi + 1) + ' / ' + n + '</span>' +
        '<button type="button" data-axm="vnext" data-i="' + i + '" aria-label="' + T('Later answer') + '"' + (m.vi < n - 1 ? '' : ' disabled') + '>' + IC.right + '</button></span>' : '';
      h = '<div class="ax-tools" role="toolbar" aria-label="' + T('Message actions') + '">' + (last && !S.busy ? tbtn('retry', i, IC.retry, 'Try another answer') : '') + tbtn('branch', i, IC.branch, 'New chat from here') +
          tbtn('pin', i, IC.pin, isPinned(m) ? 'Unpin' : 'Pin') + tbtn('task', i, IC.task, 'Turn into a task') + '</div>' +
        '<div class="ax-arow">' + badge + pager +
          '<span class="ax-acts"><button type="button" data-axm="lib" data-i="' + i + '">' + IC.lib + '<span>' + T('Save') + '</span></button>' +
          '<button type="button" data-axm="cash" data-i="' + i + '">' + IC.cash + '<span>' + T('Send to Cash') + '</span></button>' +
          '<button type="button" data-axm="deal" data-i="' + i + '">' + IC.deal + '<span>' + T('Send to Deal CRM') + '</span></button></span></div>' +
        (CARD.i === i ? cardHtml(m, i) : '');
    }
    for (const fn of hooks.msg) { try { h += fn(m, i) || ''; } catch (_) {} }
    return h;
  };

  // Answer versions: an answer asked again sits on top of the earlier ones, which stay one tap away
  const snap = m => ({ content:m.content, model:m.model, ms:m.ms, first:m.first, sources:m.sources, id:m.id, brain:m.brain || m.pick });
  X.foldVers = msgs => {
    const out = [];
    for (const m of msgs) {
      const prev = out[out.length - 1];
      if (m.role === 'assistant' && m.alt && prev && prev.role === 'assistant') { m.vers = (prev.vers || [snap(prev)]).concat([snap(m)]); m.vi = m.vers.length - 1; out[out.length - 1] = m; }
      else out.push(m);
    }
    return out;
  };
  function showVer(m, k){
    if (!m.vers || !m.vers[k]) return;
    m.vi = k; const v = m.vers[k];
    Object.assign(m, { content:v.content, model:v.model, ms:v.ms, first:v.first, sources:v.sources, brain:v.brain });
    C.redrawKeep();
  }
  let retryOld = null;
  function retry(i){
    if (S.busy || i !== S.msgs.length - 1) return;
    const prev = S.msgs.slice(0, i).reverse().find(x => x.role === 'user'); if (!prev) return;
    const old = S.msgs.pop(); retryOld = old;
    C.go(prev.content, { again:{ vers:old.vers ? old.vers.slice() : [snap(old)] } });
  }
  async function branch(i){
    if (S.busy) return;
    const part = S.msgs.slice(0, i + 1).filter(m => (m.role === 'user' || m.role === 'assistant') && m.content);
    if (!part.length) return;
    const title = (tr('Branch') + ': ' + (S.title || part[0].content)).replace(/\s+/g, ' ').slice(0, 60);
    if (S.priv) { S.msgs = part.map(m => Object.assign({}, m)); C.drawMsgs(); note(tr('This private chat now ends at that message. Nothing is saved.')); return; }
    note(tr('Making a new chat from here…'));
    const r = await C.safe(C.db().from('assistant_chats').insert({ title, private:false }).select('id').single());
    if (!live) return;
    if (!r || r.error || !r.data) { note(tr('Couldn’t make the new chat. Try again in a minute.')); return; }
    const base = Date.now();
    const rows = part.map((m, k) => ({ chat_id:r.data.id, role:m.role, content:String(m.content).slice(0, 40000), model:m.role === 'assistant' ? m.model || null : null, created_at:new Date(base + k * 10).toISOString(),
      meta:m.role === 'assistant' && m.sources && m.sources.length ? { sources:m.sources } : null }));
    const w = await C.safe(C.db().from('assistant_messages').insert(rows));
    if (!live) return;
    if (w && w.error) { note(tr('The new chat is made, but its messages didn’t copy. Try again.')); }
    await C.loadChats(); C.setView('talk'); C.openChat(r.data.id); note(tr('New chat made from that message. The first chat is unchanged.'));
  }
  function togglePin(i){
    const m = S.msgs[i]; if (!m) return;
    const all = pinsAll(), k = pinKey(), list = all[k] || [], key = msgKey(m);
    all[k] = list.some(p => p.k === key) ? list.filter(p => p.k !== key) : list.concat([{ k:key, t:String(m.content).replace(/\s+/g, ' ').slice(0, 90), r:m.role }]).slice(-12);
    if (!all[k].length) delete all[k];
    store.set('pins', all); C.redrawKeep(); drawPins();
  }
  function drawPins(){
    const b = q('.ax-pins'); if (!b) return;
    const list = S.msgs.length ? (pinsAll()[pinKey()] || []) : [];
    b.hidden = !list.length;
    b.innerHTML = list.length ? '<span>' + IC.pin + T('Pinned') + '</span>' + list.map(p => '<button type="button" data-axpin="' + esc(p.k) + '" translate="no">' + esc(p.t) + '</button>').join('') : '';
  }
  function note(t){
    const n = q('.ax-note'); if (!n) return;
    n.textContent = t; n.hidden = false; clearTimeout(note.t); note.t = setTimeout(() => { if (n.isConnected) n.hidden = true; }, 5000);
  }

  // ---------- Confirm cards: Save to Library, Send to Cash, Send to Deal CRM, Turn into a task ----------
  const firstLine = s => String(s || '').replace(/[#*_`>]/g, '').split('\n').map(x => x.trim()).find(x => x.length > 2) || '';
  function moneyIn(s){
    const m = /(?:(\$|usd|egp|e£|le|جنيه)\s?)?(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?\s?(\$|usd|egp|e£|le|جنيه|dollars?|pounds?)?/i.exec(String(s || '').replace(/(\d)\s(?=\d{3}\b)/g, '$1'));
    if (!m) return {};
    const cur = (m[1] || m[4] || '').toLowerCase(), n = +(m[2].replace(/,/g, '') + (m[3] ? '.' + m[3] : ''));
    return { amount:n > 0 ? n : '', currency:/\$|usd|dollar/.test(cur) ? 'USD' : 'EGP' };
  }
  async function openCard(i, kind, init){
    const m = S.msgs[i]; if (!m) return;
    const text = C.splitAct ? C.splitAct(m.content).text : m.content;
    CARD.i = i; CARD.kind = kind; CARD.st = ''; CARD.note = '';
    const today = cairoDay();
    if (kind === 'lib') CARD.f = { title:(S.title && S.title !== tr('New chat') ? S.title : firstLine(text)).slice(0, 120), text:text.slice(0, 8000) };
    else if (kind === 'cash') { const mo = moneyIn(text); CARD.f = { title:firstLine(text).slice(0, 80), amount:mo.amount || '', currency:mo.currency || 'EGP', date:today, category:'Other', personal:false }; }
    else if (kind === 'deal') { CARD.f = { deal:'', title:firstLine(text).slice(0, 160), due:'' }; CARD.deals = null; loadDeals(); }
    else if (kind === 'task') CARD.f = { title:firstLine(text).slice(0, 160), due:'', priority:'normal' };
    Object.assign(CARD.f, init || {});
    C.redrawKeep();
    const f = C.msgsEl.querySelector('.ax-card input,.ax-card select'); if (f) f.focus();
  }
  async function loadDeals(){
    const r = await C.safe(C.db().from('deals').select('id,kind,state,county,acreage,stage,follow_up,closed_on,result').order('updated_at', { ascending:false }).limit(200));
    if (!live) return;
    CARD.deals = r && !r.error ? (r.data || []).filter(openDeal).map(d => ({ id:d.id, label:dealLabel(d), stage:d.stage || 'New' })) : [];
    if (CARD.kind === 'deal') C.redrawKeep();
  }
  const fld = (k, lab, input) => '<label class="ax-fl"><span>' + T(lab) + '</span>' + input + '</label>';
  const inp = (k, type, extra) => '<input data-axf="' + k + '" type="' + type + '" value="' + esc(CARD.f[k]) + '"' + (extra || '') + '>';
  function cardHtml(m, i){
    const k = CARD.kind, f = CARD.f;
    const head = { lib:'Save to your Library?', cash:'Send to Cash as an expense?', deal:'Add a Deal CRM task?', task:'Turn this into a task?' }[k];
    if (CARD.st === 'done') return '<div class="ax-card is-done" role="status">' + IC.save + '<span>' + esc(CARD.note) + '</span><button type="button" class="as-link" data-axm="cclose" data-i="' + i + '">' + T('OK') + '</button></div>';
    let body = '';
    if (k === 'lib') body = fld('title', 'Title', inp('title', 'text', ' maxlength="120"')) + fld('text', 'Text', '<textarea data-axf="text" rows="4" maxlength="8000">' + esc(f.text) + '</textarea>') +
      '<p class="ax-hint">' + T('Atlas can find it again when you ask about it.') + '</p>';
    else if (k === 'cash') body = '<div class="ax-g2">' + fld('title', 'What for', inp('title', 'text', ' maxlength="120"')) + fld('amount', 'Amount', inp('amount', 'number', ' min="0" step="0.01" inputmode="decimal"')) +
      fld('currency', 'Currency', '<select data-axf="currency"><option' + (f.currency === 'EGP' ? ' selected' : '') + '>EGP</option><option' + (f.currency === 'USD' ? ' selected' : '') + '>USD</option></select>') +
      fld('date', 'Date', inp('date', 'date', ' max="' + cairoDay() + '"')) + fld('category', 'Category', inp('category', 'text', ' maxlength="40"')) + '</div>' +
      '<label class="ax-chk"><input type="checkbox" data-axf="personal"' + (f.personal ? ' checked' : '') + '> ' + T('Personal, not business') + '</label>';
    else if (k === 'deal') body = fld('deal', 'Deal', CARD.deals == null ? '<select disabled><option>' + T('Loading…') + '</option></select>' : CARD.deals.length ?
        '<select data-axf="deal"><option value="">' + T('Pick a deal') + '</option>' + CARD.deals.map(d => '<option value="' + esc(d.id) + '"' + (f.deal === d.id ? ' selected' : '') + '>' + esc(d.label + ' · ' + d.stage) + '</option>').join('') + '</select>'
        : '<select disabled><option>' + T('No open deals') + '</option></select>') +
      fld('title', 'Task', inp('title', 'text', ' maxlength="200"')) + fld('due', 'Due (optional)', inp('due', 'date', ' min="' + cairoDay() + '"')) +
      '<p class="ax-hint">' + T('Deal notes are locked to your Deal CRM page, so Atlas adds a task linked to the deal with this answer in its notes.') + '</p>';
    else if (k === 'task') body = fld('title', 'Task', inp('title', 'text', ' maxlength="200"')) + '<div class="ax-g2">' + fld('due', 'Due (optional)', inp('due', 'date', ' min="' + cairoDay() + '"')) +
      fld('priority', 'Priority', '<select data-axf="priority">' + [['low', 'Low'], ['normal', 'Normal'], ['high', 'High']].map(([v, l]) => '<option value="' + v + '"' + (f.priority === v ? ' selected' : '') + '>' + T(l) + '</option>').join('') + '</select>') + '</div>';
    return '<form class="ax-card" data-axcard="' + i + '"><div class="ax-ch">' + ({ lib:IC.lib, cash:IC.cash, deal:IC.deal, task:IC.task })[k] + '<b>' + T(head) + '</b></div>' + body +
      (CARD.st === 'error' ? '<p class="as-ferr">' + esc(CARD.note) + '</p>' : '') +
      '<div class="as-addrow"><button type="submit" class="as-go"' + (CARD.st === 'saving' ? ' disabled' : '') + '>' + T(CARD.st === 'saving' ? 'Saving…' : 'Confirm') + '</button><button type="button" class="as-btn" data-axm="cclose" data-i="' + i + '">' + T('Cancel') + '</button></div></form>';
  }
  async function submitCard(i){
    const m = S.msgs[i], f = CARD.f, k = CARD.kind; if (!m || CARD.st === 'saving') return;
    const fail = t => { CARD.st = 'error'; CARD.note = t; C.redrawKeep(); cue('error'); };
    if (k !== 'lib' && !String(f.title || '').trim()) return fail(tr('Add a title first.'));
    if (k === 'cash' && !(+f.amount > 0)) return fail(tr('Enter the amount.'));
    if (k === 'deal' && !f.deal) return fail(tr('Pick the deal first.'));
    CARD.st = 'saving'; C.redrawKeep();
    try {
      let done = '';
      if (k === 'lib') {
        const r = await C.api('/knowledge', { title:String(f.title || '').trim() || tr('Atlas answer'), text:f.text, kind:'text', tags:['atlas'] });
        await C.logAct('library', { title:f.title, message_id:m.id || null }, { table:'assistant_knowledge_sources', id:r && r.id });
        done = tr('Saved to your Library.');
      } else if (k === 'cash') {
        const r = await C.api('/helper', { id:'receipt', input:{ save:true, confirmed:true, entry:{ title:f.title, amount:+f.amount, currency:f.currency, date:f.date, category:f.category || 'Other', personal:!!f.personal, note:'From an Atlas answer' } } });
        done = (r && r.body) || tr('Saved in your Cash page.');
      } else {
        const me = C.uid(), d = k === 'deal' ? (CARD.deals || []).find(x => x.id === f.deal) : null;
        const row = { title:(d ? [tr('Deal'), d.label].join(' ') + ': ' : '') + String(f.title).trim(), notes:[k === 'deal' ? String(C.splitAct ? C.splitAct(m.content).text : m.content).slice(0, 4000) : '', BY_ATLAS].filter(Boolean).join('\n\n'),
          due_on:/^\d{4}-\d\d-\d\d$/.test(f.due) ? f.due : null, priority:k === 'task' ? f.priority : 'normal', status:'todo', assigned_to:me, created_by:me };
        if (d) row.link = '/app/deals/';
        const r = await C.safe(C.db().from('portal_tasks').insert(row).select('id').single());
        if (!r || r.error || !r.data) throw new Error(tr('Couldn’t save it. Try again in a minute.'));
        await C.logAct(k === 'deal' ? 'deal_note' : 'task', { title:row.title, deal_id:d ? d.id : undefined, due:row.due_on }, { table:'portal_tasks', id:r.data.id });
        done = k === 'deal' ? tr('Added to your Tasks page, linked to the deal.') : tr('Added to your Tasks page.');
      }
      if (!live) return;
      CARD.st = 'done'; CARD.note = done; C.redrawKeep(); cue('done');
    } catch (e) { if (live) fail(String(e && e.message || tr('Couldn’t save it. Try again in a minute.'))); }
  }

  // ======================================================= 12: timeline of the day
  const TL = { day:null, data:null, seq:0 };
  async function loadTimeline(){
    const day = TL.day || cairoDay(), seq = ++TL.seq, a = cairoAt(day, '00:00').toISOString(), b = cairoAt(addDays(day, 1), '00:00').toISOString();
    TL.data = null; drawTimeline();
    const db = C.db();
    const [m, r, s, c] = await Promise.all([
      C.safe(db.from('assistant_messages').select('id,chat_id,content,created_at').eq('role', 'user').gte('created_at', a).lt('created_at', b).order('created_at').limit(300)),
      C.safe(db.from('assistant_reminders').select('id,text,due_at,done_at').gte('due_at', a).lt('due_at', b).order('due_at').limit(100)),
      C.safe(db.from('assistant_actions').select('id,kind,payload,status,created_at').gte('created_at', a).lt('created_at', b).order('created_at').limit(200)),
      C.safe(db.from('assistant_chats').select('id,title').gte('updated_at', a).limit(300)),
    ]);
    if (!live || seq !== TL.seq) return;
    const titles = {}; ((c && c.data) || []).concat(S.chats || []).forEach(x => { titles[x.id] = x.title; });
    const items = [];
    ((m && m.data) || []).forEach(x => items.push({ t:x.created_at, kind:'chat', text:x.content, sub:titles[x.chat_id] || '', chat:x.chat_id }));
    ((r && r.data) || []).forEach(x => items.push({ t:x.due_at, kind:'rem', text:x.text, sub:x.done_at ? tr('Done') : '' }));
    ((s && s.data) || []).forEach(x => items.push({ t:x.created_at, kind:'save', text:saveText(x), sub:x.status === 'undone' ? tr('Undone') : x.status === 'dismissed' ? tr('Dismissed') : '' }));
    items.sort((p, q2) => p.t.localeCompare(q2.t));
    TL.data = { items, err:[m, r, s].some(x => !x || x.error) };
    drawTimeline();
  }
  const KIND_LAB = { task:'Task added', reminder:'Reminder set', block:'Day plan block', client_note:'Client note', cash:'Saved to Cash', library:'Saved to Library', deal_note:'Deal CRM task', deal_steps:'Deal steps added',
    contact:'Contact saved', focus:'Focus session', template:'Template saved', watch:'Page watch', note:'Note saved', study_block:'Study blocks added' };
  function saveText(x){ const p = x.payload || {}; return tr(KIND_LAB[x.kind] || 'Saved') + (p.title || p.text || p.label ? ': ' + String(p.title || p.text || p.label).slice(0, 120) : ''); }
  function drawTimeline(){
    if (S.view !== 'x-timeline') return;
    const day = TL.day || cairoDay(), today = cairoDay(), d = TL.data;
    const longDay = new Intl.DateTimeFormat(C.lang() === 'ar' ? 'ar-EG' : 'en-US', { timeZone:'UTC', weekday:'long', month:'long', day:'numeric' }).format(new Date(day + 'T12:00:00Z'));
    let h = '<div class="ax-tlnav"><button type="button" class="as-btn" data-axtl="-1" aria-label="' + T('Day before') + '">' + IC.left + '</button><b>' + esc(day === today ? tr('Today') + ', ' + longDay : longDay) + '</b>' +
      '<button type="button" class="as-btn" data-axtl="1" aria-label="' + T('Day after') + '"' + (day >= today ? ' disabled' : '') + '>' + IC.right + '</button>' + (day !== today ? '<button type="button" class="as-btn" data-axtl="0">' + T('Today') + '</button>' : '') +
      '<span class="ax-tlkey"><i class="is-chat"></i>' + T('Chats') + '<i class="is-rem"></i>' + T('Reminders') + '<i class="is-save"></i>' + T('Saves') + '</span></div>';
    if (!d) h += '<p class="as-none">' + T('Loading…') + '</p>';
    else if (!d.items.length) h += '<p class="as-none">' + T(d.err ? 'Couldn’t load this day. Try again in a minute.' : 'Nothing on this day yet.') + '</p>';
    else {
      const hours = {}; d.items.forEach(x => { const hr = hhmm(x.t).slice(0, 2); (hours[hr] = hours[hr] || []).push(x); });
      const nowH = day === today ? hhmm(new Date().toISOString()).slice(0, 2) : null;
      h += '<ol class="ax-tl">' + Object.keys(hours).sort().map(hr => '<li class="ax-tlh' + (hr === nowH ? ' is-now' : '') + '"><span class="ax-tlt" translate="no">' + esc(hr) + ':00</span><ul>' +
        hours[hr].map(x => '<li class="is-' + x.kind + '">' + (x.chat ? '<button type="button" data-axchat="' + esc(x.chat) + '">' : '<span>') + '<small translate="no">' + esc(hhmm(x.t)) + (x.sub ? ' · ' + esc(x.sub) : '') + '</small><span translate="no">' + esc(String(x.text).replace(/\s+/g, ' ').slice(0, 160)) + '</span>' + (x.chat ? '</button>' : '</span>') + '</li>').join('') + '</ul></li>').join('') + '</ol>';
    }
    C.panel.innerHTML = '<div class="ax-tlwrap">' + h + '</div>';
    if (d && !d.items.length) addEmptyExamples();
  }
  X.title = v => views[v] ? tr(views[v].title || '') : v === 'x-timeline' ? tr('Timeline') : '';
  X.draw = v => {
    if (views[v]) { try { views[v].draw(C.panel, C); } catch (e) { C.panel.innerHTML = '<p class="as-none">' + T('This view couldn’t open. Try again.') + '</p>'; } return; }
    if (v === 'x-timeline') { if (!TL.data || TL.loadedFor !== (TL.day || cairoDay())) { TL.loadedFor = TL.day || cairoDay(); loadTimeline(); } else drawTimeline(); }
  };

  // ======================================================= hooks from assistant.js
  X.intercept = (text, hasFiles) => { for (const fn of hooks.intercept) { try { if (fn(text, hasFiles, C)) return true; } catch (_) {} } return false; };
  X.onSend = text => { cue('send'); CARD.i = -1; hooks.send.forEach(fn => { try { fn(text, C); } catch (_) {} }); };
  X.onDone = (ans, err) => {
    if (err && ans.prevVers && retryOld) {   // the new try failed: put the earlier answer back above the error
      const k = S.msgs.length - 1; S.msgs.splice(k < 0 ? 0 : k, 0, retryOld); setTimeout(() => { if (live) C.redrawKeep(); }, 0);
    }
    retryOld = null;
    cue(err ? 'error' : 'done');
    face(err ? 'unsure' : 'happy');
    hooks.done.forEach(fn => { try { fn(ans, err, C); } catch (_) {} });
    setTimeout(drawPins, 0);
  };
  X.onState = (s, prev) => {
    hooks.state.forEach(fn => { try { fn(s, prev, C); } catch (_) {} });
    if (!live) return;
    const lastM = S.msgs[S.msgs.length - 1], row = C.msgsEl.lastElementChild && C.msgsEl.lastElementChild.querySelector('.ax-arow.is-live .ax-brain span');
    if (row && lastM && lastM.live) { const b = liveBrain(lastM); row.textContent = tr(b ? b + (b === 'Claude' ? '' : ' brain') : 'Picking a brain'); }
  };
  // 8: the face reacts for a moment after an answer
  function face(kind){ if (!C) return; const st = C.stage; st.classList.remove('ax-happy', 'ax-unsure'); void st.offsetWidth; st.classList.add('ax-' + kind); clearTimeout(face.t); face.t = setTimeout(() => st.classList.remove('ax-' + kind), 1600); }

  // ======================================================= 8 and 9: listening face and the live voice wave
  const MIC = { stream:null, ctx:null, raf:0 };
  function micStart(){
    C.stage.classList.add('ax-listen'); cue('mic');
    const bars = [...C.el.querySelectorAll('.ax-vwave i')];
    if (!navigator.mediaDevices || !window.AudioContext && !window.webkitAudioContext) return;
    navigator.mediaDevices.getUserMedia({ audio:true }).then(stream => {
      if (!C.stage.classList.contains('ax-listen')) { stream.getTracks().forEach(t => t.stop()); return; }
      MIC.stream = stream; MIC.ctx = new (window.AudioContext || window.webkitAudioContext)();
      const an = MIC.ctx.createAnalyser(); an.fftSize = 64; MIC.ctx.createMediaStreamSource(stream).connect(an);
      const buf = new Uint8Array(an.frequencyBinCount);
      const tick = () => {
        an.getByteFrequencyData(buf);
        bars.forEach((b, k) => { const v = buf[Math.min(buf.length - 1, 1 + k)] / 255; b.style.transform = 'scaleY(' + Math.max(.12, v).toFixed(2) + ')'; });
        MIC.raf = requestAnimationFrame(tick);
      };
      tick();
    }).catch(() => {});
  }
  function micStop(){
    if (!C) return;
    if (C.stage.classList.contains('ax-listen')) cue('micoff');
    C.stage.classList.remove('ax-listen');
    cancelAnimationFrame(MIC.raf);
    if (MIC.stream) MIC.stream.getTracks().forEach(t => t.stop());
    if (MIC.ctx) MIC.ctx.close().catch(() => {});
    MIC.stream = MIC.ctx = null;
    C.el.querySelectorAll('.ax-vwave i').forEach(b => { b.style.transform = ''; });
  }

  // ======================================================= 18: progress bar for long jobs
  const PR = { n:0, t0:0, timer:0, label:'', orig:null };
  const JOB = { '/helper':'Running the helper', '/research':'Researching', '/job':'Starting the job', '/knowledge':'Adding to your Library', '/read-file':'Reading the file', '/search-meaning':'Searching',
    '/briefing':'Writing the briefing', '/agent':'Asking the agent', '/team':'Asking the team', '/helpers/transcribe':'Writing out the recording', '/stt':'Listening', '/tts':'Getting the voice ready' };
  function wrapFetch(){
    PR.orig = window.fetch;
    const orig = PR.orig;
    window.fetch = function(input, init){
      let url = ''; try { url = typeof input === 'string' ? input : input && input.url || ''; } catch (_) {}
      let path = ''; try { const u = new URL(url, location.href); if (u.host === ATLAS_HOST) path = u.pathname; } catch (_) {}
      if (!path || path === '/chat' || path === '/tts' || path === '/stt') return orig.apply(this, arguments);
      let lab = JOB[path] || 'Working';
      if (path === '/helper' && init && typeof init.body === 'string') { try { const id = JSON.parse(init.body).id, L = window.AtlasHelpers2 && window.AtlasHelpers2.LAB; if (id && L && L[id]) lab = tr(L[id]) + ': ' + tr('working'); } catch (_) {} }
      progStart(lab);
      const p = orig.apply(this, arguments);
      p.then(progEnd, progEnd);
      return p;
    };
  }
  function progStart(lab){
    PR.n++; PR.label = lab;
    if (PR.n > 1) return;
    PR.t0 = Date.now();
    clearInterval(PR.timer);
    PR.timer = setInterval(() => {
      const b = q('.ax-prog'); if (!b) return;
      const s = Math.round((Date.now() - PR.t0) / 1000);
      if (s < 2) return;
      b.hidden = false; b.querySelector('span').textContent = tr(PR.label) + ' · ' + s + ' s';
    }, 500);
  }
  function progEnd(){
    PR.n = Math.max(0, PR.n - 1);
    if (PR.n) return;
    clearInterval(PR.timer);
    const b = q('.ax-prog'); if (b) b.hidden = true;
  }

  // ======================================================= init: built once each time the Atlas page opens
  X.init = ctx => {
    C = ctx; S = ctx.S; live = true; cleanups = [];
    const st = C.stage, el = C.el, center = el.querySelector('.as-center');
    // the chat column, so split view can sit it beside a helper (the nodes move; nothing about them changes)
    const col = document.createElement('div'); col.className = 'ax-chatcol'; col.dataset.empty = tr('Ask Atlas here while the helper stays open.');
    const moveIds = ['.as-coreband', '#asMsgs', '#asWarn', '#asPrivNote', '#asSugs', '#asSlash', '#asAtt', '#asForm', '.as-hint'];
    const first = center.querySelector('.as-coreband'); center.insertBefore(col, first);
    moveIds.forEach(s => { const n = center.querySelector(s); if (n) col.appendChild(n); });
    col.insertAdjacentHTML('afterbegin', '<div class="ax-pins" hidden></div>');
    col.querySelector('.as-coreband').insertAdjacentHTML('afterend', '<div class="ax-home"></div>');
    col.querySelector('#asSugs').insertAdjacentHTML('afterend', '<div class="ax-vwave" aria-hidden="true">' + '<i></i>'.repeat(16) + '</div>');
    center.querySelector('.as-top').insertAdjacentHTML('afterend', '<div class="ax-prog" role="status" hidden><i></i><span></span></div><p class="ax-note" role="status" hidden></p>');
    const tbar = center.querySelector('.as-tbar');
    if (tbar) tbar.insertAdjacentHTML('afterbegin', '<button type="button" class="as-pill ax-kb" data-act="x-cmd" title="' + T('Command bar') + ' (Ctrl K)">' + IC.search + '<span>' + T('Search') + '</span><kbd>' + (/Mac/.test(navigator.platform) ? '⌘K' : 'Ctrl K') + '</kbd></button>' +
      '<button type="button" class="as-pill ax-splitb" data-act="x-split" aria-pressed="false" hidden title="' + T('Split view') + ' (Alt S)">' + IC.split + '<span>' + T('Split') + '</span></button>');
    const menu = el.querySelector('#asMoreMenu');
    if (menu) {
      const lookBtn = menu.querySelector('[data-act=look]');
      if (lookBtn) { lookBtn.querySelector('span').textContent = tr('Look and feel'); lookBtn.insertAdjacentHTML('beforebegin', '<button type="button" class="as-mi" data-act="x-timeline" aria-pressed="false">' + IC.clock + '<span>' + T('Timeline') + '</span></button>'); }
      menu.insertAdjacentHTML('beforeend', '<button type="button" class="as-mi" data-act="x-keys">' + IC.keys + '<span>' + T('Shortcuts') + '</span></button>');
    }
    st.insertAdjacentHTML('beforeend', '<div class="ax-drop" aria-hidden="true"><span>' + T('Drop to add it to Atlas') + '</span></div>');
    applyAccent(); applyCompact();
    if (storedLook() === 'auto' || storedLook() === 'day' || storedLook() === 'night' || storedLook() === 'brain' || storedLook() === 'brainday') st.dataset.look = X.lookFor(storedLook());

    // clicks on the new buttons (the page's own click handler ignores data-act names it doesn't know)
    const onClick = e => {
      const b = e.target.closest('[data-act^="x-"],[data-axhome],[data-axask],[data-axpin],[data-axtl],[data-axchat]'); if (!b || !st.contains(b)) return;
      const a = b.dataset.act;
      if (a === 'x-cmd') cmdBar();
      else if (a === 'x-split') toggleSplit();
      else if (a === 'x-keys') keySheet();
      else if (a && /^x-/.test(a)) C.setView(S.view === a ? 'talk' : a);
      else if (b.dataset.axhome) {
        const h = b.dataset.axhome;
        if (h === 'rems') C.showSide(true); else if (h === 'deals') location.href = '/app/deals/';
        else if (h === 'tip:cmd') cmdBar(); else if (h === 'tip:split') toggleSplit(true); else if (h === 'tip:look') lookPicker(); else if (h === 'tip:keys') keySheet(); else if (h === 'tip:timeline') C.setView('x-timeline');
        else { const x = homes.find(y => y.id === h); if (x && x.click) x.click(C); }
      }
      else if (b.dataset.axask) { C.setView('talk'); C.ask.value = b.dataset.axask; C.grow(); C.ask.focus(); }
      else if (b.dataset.axpin) { const k = S.msgs.findIndex(m => msgKey(m) === b.dataset.axpin); const node = k >= 0 && C.msgsEl.children[k]; if (node) { node.scrollIntoView({ block:'center', behavior:'smooth' }); node.classList.add('ax-flash'); setTimeout(() => node.classList.remove('ax-flash'), 1400); } }
      else if (b.dataset.axtl != null) { const n = +b.dataset.axtl; TL.day = n === 0 ? cairoDay() : addDays(TL.day || cairoDay(), n); if (TL.day > cairoDay()) TL.day = cairoDay(); TL.loadedFor = TL.day; loadTimeline(); }
      else if (b.dataset.axchat) { C.setView('talk'); C.openChat(b.dataset.axchat); }
    };
    st.addEventListener('click', onClick);
    // message buttons and Confirm cards
    const msgs = C.msgsEl;
    const onMsg = e => {
      const b = e.target.closest('[data-axm]'); if (!b) return;
      const i = +b.dataset.i, a = b.dataset.axm, m = S.msgs[i]; if (!m) return;
      if (a === 'retry') retry(i);
      else if (a === 'branch') branch(i);
      else if (a === 'pin') togglePin(i);
      else if (a === 'edit') { C.ask.value = m.content; C.grow(); C.ask.focus(); note(tr('Your question is back in the box. Change it and send to ask again.')); }
      else if (a === 'vprev') showVer(m, (m.vi || 0) - 1);
      else if (a === 'vnext') showVer(m, (m.vi || 0) + 1);
      else if (a === 'cclose') { CARD.i = -1; C.redrawKeep(); }
      else if (['lib', 'cash', 'deal', 'task'].includes(a)) { if (CARD.i === i && CARD.kind === a && CARD.st !== 'done') { CARD.i = -1; C.redrawKeep(); } else openCard(i, a); }
    };
    msgs.addEventListener('click', onMsg);
    const onField = e => { const f = e.target.closest('[data-axf]'); if (!f) return; CARD.f[f.dataset.axf] = f.type === 'checkbox' ? f.checked : f.value; };
    msgs.addEventListener('input', onField); msgs.addEventListener('change', onField);
    const onSubmit = e => { const f = e.target.closest('[data-axcard]'); if (!f) return; e.preventDefault(); e.stopPropagation(); submitCard(+f.dataset.axcard); };
    msgs.addEventListener('submit', onSubmit, true);

    // 16. Phone swipe: right to reply (the message goes into the box as a quote), left to save (answers) or pin (your own)
    let sw = null;
    const onTs = e => { const m = e.target.closest('.as-m'); if (!m || e.touches.length !== 1 || e.target.closest('input,textarea,select,.ax-card')) { sw = null; return; } sw = { el:m, x:e.touches[0].clientX, y:e.touches[0].clientY, dx:0, lock:null }; };
    const onTm = e => {
      if (!sw) return;
      const dx = e.touches[0].clientX - sw.x, dy = e.touches[0].clientY - sw.y;
      if (sw.lock == null && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) sw.lock = Math.abs(dx) > Math.abs(dy) * 1.4;
      if (!sw.lock) return;
      sw.dx = Math.max(-110, Math.min(110, dx)); sw.el.style.setProperty('--sx', sw.dx + 'px'); sw.el.dataset.swipe = sw.dx > 60 ? 'reply' : sw.dx < -60 ? 'save' : '';
    };
    const onTe = () => {
      if (!sw) return;
      const s = sw; sw = null; s.el.style.removeProperty('--sx'); const what = s.el.dataset.swipe; s.el.dataset.swipe = '';
      if (!what) return;
      const i = [...msgs.children].indexOf(s.el), m = S.msgs[i]; if (!m) return;
      if (navigator.vibrate) { try { navigator.vibrate(12); } catch (_) {} }
      if (what === 'reply') { const quote = String(m.content).replace(/\s+/g, ' ').slice(0, 160); C.ask.value = '"' + quote + (m.content.length > 160 ? '…' : '') + '"\n' + C.ask.value; C.grow(); C.ask.focus(); }
      else if (m.role === 'assistant') openCard(i, 'lib'); else togglePin(i);
    };
    msgs.addEventListener('touchstart', onTs, { passive:true }); msgs.addEventListener('touchmove', onTm, { passive:true }); msgs.addEventListener('touchend', onTe); msgs.addEventListener('touchcancel', onTe);

    // 13. Drop anywhere on the page: files and photos are attached; a link or text goes into the box
    let dragN = 0;
    const kinds = e => Array.from((e.dataTransfer && e.dataTransfer.types) || []);
    const onDE = e => { if (!kinds(e).some(t => t === 'Files' || t === 'text/uri-list' || t === 'text/plain')) return; e.preventDefault(); dragN++; st.classList.add('ax-dragging'); };
    const onDO = e => { if (kinds(e).length) e.preventDefault(); };
    const onDL = () => { dragN = Math.max(0, dragN - 1); if (!dragN) st.classList.remove('ax-dragging'); };
    const onDrop = e => {
      dragN = 0; st.classList.remove('ax-dragging', 'is-drop');
      const dt = e.dataTransfer; if (!dt) return;
      e.preventDefault(); e.stopPropagation();
      if (S.view !== 'talk' && !st.classList.contains('ax-split')) C.setView('talk');
      if (dt.files && dt.files.length) { C.addFiles(dt.files); return; }
      const link = (dt.getData('text/uri-list') || '').split('\n').find(x => /^https?:\/\//i.test(x.trim()));
      const text = link ? link.trim() : (dt.getData('text/plain') || '').trim();
      if (!text) return;
      C.ask.value = (C.ask.value ? C.ask.value + '\n' : '') + (link ? tr('Read this page and tell me what matters:') + ' ' + text : text.slice(0, 20000));
      C.grow(); C.ask.focus();
    };
    st.addEventListener('dragenter', onDE); st.addEventListener('dragover', onDO); st.addEventListener('dragleave', onDL); st.addEventListener('drop', onDrop, true);

    // Keyboard: Ctrl K, ?, and the Alt shortcuts. Only while the Atlas page is open.
    const onKey = e => {
      if (!live) return;
      if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 'k' || e.key === 'K' || e.code === 'KeyK')) { e.preventDefault(); if (C.el.querySelector('.ax-cmdk')) closeOverlays(); else cmdBar(); return; }
      if (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey && !typing(e.target)) { e.preventDefault(); keySheet(); return; }
      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        const k = { KeyN:() => { C.setView('talk'); C.newChat(); }, KeyM:() => { C.setView('talk'); const b = q('[data-act=mic]'); if (b) b.click(); }, KeyS:() => toggleSplit(), KeyT:() => C.setView(S.view === 'x-timeline' ? 'talk' : 'x-timeline'),
          KeyL:() => lookPicker(), KeyC:() => { store.set('compact', !store.get('compact', false)); applyCompact(); note(tr(store.get('compact', false) ? 'Compact mode on' : 'Compact mode off')); },
          KeyH:() => { if (window.AtlasHelpers && window.AtlasHelpers.home) window.AtlasHelpers.home(); C.setView('helpers'); } }[e.code];
        if (k) { e.preventDefault(); closeOverlays(); k(); }
      }
    };
    document.addEventListener('keydown', onKey);

    // Watch the page for view changes, the mic and empty lists
    const onStage = () => {
      syncSplit();
      el.querySelectorAll('.as-mi[data-act^="x-"]').forEach(b => b.setAttribute('aria-pressed', b.dataset.act === S.view ? 'true' : 'false'));
      const more = el.querySelector('.as-ni[data-act=more]'); if (more && /^x-/.test(S.view)) more.classList.add('is-on');
      if (S.view === 'talk' && !S.msgs.length) { drawHome(); loadHome(); }
      drawPins();
    };
    const mo1 = new MutationObserver(onStage); mo1.observe(st, { attributes:true, attributeFilter:['data-view', 'class'] });
    const mic = el.querySelector('[data-act=mic]');
    const mo2 = new MutationObserver(() => { if (mic.getAttribute('aria-pressed') === 'true') { if (!st.classList.contains('ax-listen')) micStart(); } else micStop(); });
    if (mic) mo2.observe(mic, { attributes:true, attributeFilter:['aria-pressed'] });
    let exT = 0; const mo3 = new MutationObserver(() => { clearTimeout(exT); exT = setTimeout(addEmptyExamples, 60); });
    mo3.observe(C.panel, { childList:true, subtree:true }); const chatsUl = el.querySelector('#asChats'); if (chatsUl) mo3.observe(chatsUl, { childList:true });
    const onResize = () => syncSplit(); window.addEventListener('resize', onResize);
    wrapFetch();
    // Follow my shift: check the look each minute; refresh the home cards every five
    const lookT = setInterval(() => { if (!live) return; if (storedLook() === 'auto') { const v = autoLook(); if (st.dataset.look !== v) st.dataset.look = v; } }, 60000);
    const homeT = setInterval(() => { if (live && S.view === 'talk' && !S.msgs.length) loadHome(true); }, 5 * 60000);
    // the reminders list loads a moment after the page opens
    const remT = setInterval(() => { if (S.rems !== undefined) { clearInterval(remT); if (live) drawHome(); } }, 400);
    setTimeout(() => clearInterval(remT), 15000);

    cleanups.push(() => {
      document.removeEventListener('keydown', onKey); window.removeEventListener('resize', onResize);
      mo1.disconnect(); mo2.disconnect(); mo3.disconnect(); clearInterval(lookT); clearInterval(homeT); clearInterval(remT); clearInterval(PR.timer);
      if (PR.orig && window.fetch !== PR.orig) window.fetch = PR.orig; PR.n = 0;
      micStop();
    });
    // leaving the page: the page's own leave() runs on hashchange; this follows it
    const leaveT = setInterval(() => { if (!C.ok()) { clearInterval(leaveT); live = false; cleanups.forEach(f => { try { f(); } catch (_) {} }); cleanups = []; } }, 1000);
    drawHome(); loadHome(true); onStage();
    hooks.init.forEach(fn => { try { fn(C); } catch (_) {} });
  };
})();
