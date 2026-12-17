// The Cold Calling Playbook (team course): the small public part only (title, pass mark, the switch and the module plan).
// The lessons, questions, drills and case files are NOT on this website. They live in the private Supabase storage bucket
// "course-content" (cold/content.json) and download only after the access check in /app/course/player.js:
// Amr, or team members with both "Learning Hub" and "Cold Calling course" switched on in Invite and access.
// The content is kept on each device (Cache Storage) and downloaded again only when the file changes, to keep Supabase egress low.
window.COLD_COURSE = {
  id:"cold1", title:"The Cold Calling Playbook", pass:85,
  team:true,      // people with the Cold Calling course switch can open it
  access:"cold",  // the course switch in Invite and access, and its folder in the course-content bucket
  path:"/app/cold/",
  noAr:false,     // English and Arabic (Arabic lessons live in content.json "ar")
  hideRight:true, // checkpoint: show right or wrong and why, never the right option (same rule as the Acquisitions Playbook)
  sub:"Call motivated sellers the right way: openers that keep them on the line, discovery, objections, a clean handoff to acquisitions, follow-up and your numbers.",
  stages:["The seat and the setup","The call itself","After the call"],
  plan:[
    {id:"m01",stage:0,t:"The Cold Caller's Seat",ready:true},
    {id:"m02",stage:0,t:"Calling the Right Way",ready:true},
    {id:"m03",stage:1,t:"Openers That Keep Them on the Line",ready:true},
    {id:"m04",stage:1,t:"Discovery: The Four Pillars",ready:true},
    {id:"m05",stage:1,t:"Handling Objections",ready:true},
    {id:"m06",stage:2,t:"Qualifying and the Handoff",ready:true},
    {id:"m07",stage:2,t:"Follow-Up and Voicemails",ready:true},
    {id:"m08",stage:2,t:"Performance and Growth",ready:true}
  ],
  // Thumbnails in this course's own look (player.js reads these)
  look:{ bg:"#D6E6F7", kick:"#16365E", num:"#2D6CB5",
    emblem:'<circle cx="100" cy="80" r="96" fill="#fff" stroke="#111" stroke-width="5"/><path d="M62 52c8-8 18-6 22 2l8 16c3 6 1 12-4 15l-7 5c6 13 16 23 29 29l5-7c3-5 9-7 15-4l16 8c8 4 10 14 2 22l-8 8c-8 8-30 4-55-21S46 68 54 60z" fill="#2D6CB5" stroke="#111" stroke-width="4" stroke-linejoin="round"/><circle cx="142" cy="44" r="12" fill="#2BB673" stroke="#111" stroke-width="4"/><path d="M118 28a30 30 0 0 1 22 0M158 60a30 30 0 0 1 0 22" stroke="#111" stroke-width="4" stroke-linecap="round" fill="none"/>' },
  // Words that differ from the Marketing course
  ui:{ en:{
    brand:"Cold Calling", docTitle:"The Cold Calling Playbook", modKick:n => "Cold Calling · Module " + n,
    homeFoot:n => n + " modules · from your first dial to a clean handoff and steady numbers",
    caseKick:"The calls you’ll work on", b2bCase:"Second case:", caseBox:"Call examples", b2bBox:"Case B",
    rebuilt:"Coming soon", rebuiltNote:"This module is being written.",
    pbH:"Lesson quiz", pbBlurb:n => n + " questions on this lesson. Type the letter (A, B, C or D) or the answer in your own words, then check it.",
    gl2:() => "A lesson quiz, practice drills and interactive pieces in every part",
    partLine:m => "· " + m + " min", checked:() => "Interactive lesson",
    wrongWhy:"Not this one. Look back at the lesson it comes from and think about why; you can retake the quiz.", gl3:"<b>1</b> written skill drill with what a good answer includes",
    asgItem:"Written skill drill", asgCrumb:"Skill drill", asgKick:n => "Module " + n + " · Written skill drill", asgTitleKick:n => "Module " + n + " written skill drill",
    asgFoot:n => n + " tasks · what a good answer includes, after you submit", key:"What a good answer includes",
    markSelfP:"Give each task up to 5 points against what a good answer includes. Your manager reviews it too.",
    findHint:"Type a word or term, like “pattern interrupt” or “callback”.",
    kinds:{ term:"Glossary", sec:"Lesson", part:"Part", case:"Call example", b2b:"Case B", q:"Question", mod:"Module", asg:"Skill drill", home:"Case file", recap:"Recap" }
  }, ar:{
    brand:"المكالمات الباردة", docTitle:"دليل المكالمات الباردة", modKick:n => "المكالمات الباردة · الموديول " + n,
    homeFoot:n => n + " موديولات · من أول مكالمة لحد تسليم نضيف وأرقام ثابتة",
    caseKick:"المكالمات اللي هتشتغل عليها", b2bCase:"الحالة التانية:", caseBox:"أمثلة مكالمات", b2bBox:"الحالة B",
    rebuilt:"قريب", rebuiltNote:"الموديول ده بيتكتب دلوقتي.",
    pbH:"أسئلة الدرس", pbBlurb:n => n + " أسئلة على الدرس ده. اكتب الحرف (A أو B أو C أو D) أو الإجابة بكلامك، وبعدين اتأكد منها.",
    gl2:() => "أسئلة على الدرس وتدريبات وأجزاء تفاعلية في كل جزء",
    partLine:m => "· " + m + " دقيقة", checked:() => "درس تفاعلي",
    wrongWhy:"مش دي. ارجع للدرس اللي السؤال جاي منه وفكّر ليه؛ تقدر تعيد الاختبار.", gl3:"<b>1</b> تدريب مهارة مكتوب مع اللي لازم الإجابة الكويسة تشمله",
    asgItem:"تدريب مهارة مكتوب", asgCrumb:"تدريب المهارة", asgKick:n => "الموديول " + n + " · تدريب مهارة مكتوب", asgTitleKick:n => "تدريب المهارة المكتوب للموديول " + n,
    asgFoot:n => n + " مهام · اللي لازم الإجابة الكويسة تشمله بيظهر بعد ما تسلّم", key:"اللي لازم الإجابة الكويسة تشمله",
    markSelfP:"ادّي كل مهمة لحد 5 نقط على حسب اللي لازم الإجابة الكويسة تشمله. المدير بتاعك بيراجعها كمان.",
    findHint:"اكتب كلمة أو مصطلح، زي “كسر النمط” أو “معاودة الاتصال”.",
    kinds:{ term:"مصطلح", sec:"درس", part:"جزء", case:"مثال مكالمة", b2b:"الحالة B", q:"سؤال", mod:"موديول", asg:"تدريب مهارة", home:"ملف الحالة", recap:"ملخّص" }
  } }
};
if (/^\/app\/cold\//.test(location.pathname)) window.COURSE = window.COLD_COURSE;
