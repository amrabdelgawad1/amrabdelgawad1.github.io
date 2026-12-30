// The Phone Closer Playbook (team course): the small public part only (title, pass mark, the switch and the module plan).
// The lessons, questions, drills and case files are NOT on this website. They live in the private Supabase storage bucket
// "course-content" (close/content.json) and download only after the access check in /app/course/player.js:
// Amr, or team members with both "Learning Hub" and "Phone Closing course" switched on in Invite and access.
window.EXTRA_COURSE_CFG = window.EXTRA_COURSE_CFG || {};
window.EXTRA_COURSE_CFG.close = {
  id:"close1", title:"The Phone Closer Playbook", pass:85,
  team:true, access:"close", path:"/app/close/",
  noAr:false,     // English and Arabic (Arabic lessons live in content.json "ar")
  hideRight:true, // checkpoint: show right or wrong and why, never the right option
  sub:"Take a booked seller appointment to a signed contract by phone: the call plan, discovery, the offer, objections and the signature.",
  stages:["The seat and the plan", "The offer", "Objections and the signature"],
  plan:[
    {id:"m01",stage:0,t:"The Closer’s Seat and the Call Plan",ready:true},
    {id:"m02",stage:0,t:"Discovery That Finds the Real Reason",ready:true},
    {id:"m03",stage:1,t:"Presenting the Offer and Price",ready:true},
    {id:"m04",stage:2,t:"Objections at the Closing Table",ready:true},
    {id:"m05",stage:2,t:"Signing, Follow-Up and After the Yes",ready:true}
  ],
  look:{ bg:"#FEE2B3", kick:"#14213D", num:"#22325A",
    emblem:"<path d=\"M58 40c8-8 18-6 22 2l8 16c3 6 1 12-4 15l-7 5c6 13 16 23 29 29l5-7c3-5 9-7 15-4l16 8c8 4 10 14 2 22l-8 8c-8 8-30 4-55-21S42 68 50 60z\" fill=\"#FCA311\" stroke=\"#111\" stroke-width=\"4\" stroke-linejoin=\"round\"/><path d=\"M120 46l14 14 28-30\" fill=\"none\" stroke=\"#E5E5E5\" stroke-width=\"9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>" },
  // Words that differ from the Marketing course
  ui:{ en:{
    brand:"Phone Closing", docTitle:"The Phone Closer Playbook", modKick:n => "Phone Closing · Module " + n,
    homeFoot:n => n + " modules · from the handoff to a signed agreement that holds",
    caseKick:"The sellers you’ll close", b2bCase:"Second case:", caseBox:"Call examples", b2bBox:"Case B",
    rebuilt:"Coming soon", rebuiltNote:"This module is being written.",
    pbH:"Lesson quiz", pbBlurb:n => n + " questions on this lesson. Type the letter (A, B, C or D) or the answer in your own words, then check it.",
    gl2:() => "Examples and practice in every part; the questions on their own page",
    partLine:m => "· " + m + " min", checked:() => "Interactive lesson",
    wrongWhy:"Not this one. Look back at the lesson it comes from and think about why; you can retake the quiz.", gl3:"<b>1</b> written skill drill with what a good answer includes",
    asgItem:"Written skill drill", asgCrumb:"Skill drill", asgKick:n => "Module " + n + " · Written skill drill", asgTitleKick:n => "Module " + n + " written skill drill",
    asgFoot:n => n + " tasks · what a good answer includes, after you submit", key:"What a good answer includes",
    markSelfP:"Give each task up to 5 points against what a good answer includes. Your manager reviews it too.",
    findHint:"Type a word or term, like “net sheet” or “inspection period”.",
    kinds:{ term:"Glossary", sec:"Lesson", part:"Part", case:"Call example", b2b:"Case B", q:"Question", mod:"Module", asg:"Skill drill", home:"Case file", recap:"Recap" }
  }, ar:{
    brand:"الإغلاق على الهاتف", docTitle:"دليل المغلِق على الهاتف", modKick:n => "الإغلاق على الهاتف · الوحدة " + n,
    homeFoot:n => n + " وحدات · من التسليم إلى اتفاقية موقعة تصمد",
    caseKick:"البائعون الذين ستُغلق معهم", b2bCase:"الحالة الثانية:", caseBox:"أمثلة مكالمات", b2bBox:"الحالة B",
    rebuilt:"قريبًا", rebuiltNote:"هذه الوحدة قيد الكتابة.",
    pbH:"اختبار الدرس", pbBlurb:n => n + " أسئلة على هذا الدرس. اكتب الحرف (A أو B أو C أو D) أو الإجابة بكلماتك، ثم تحقق منها.",
    gl2:() => "أمثلة وتدريب في كل جزء، والأسئلة في صفحة مستقلة",
    partLine:m => "· " + m + " دقيقة", checked:() => "درس تفاعلي",
    wrongWhy:"ليست هذه. ارجع إلى الدرس الذي جاء منه السؤال وفكّر في السبب؛ يمكنك إعادة الاختبار.", gl3:"<b>1</b> تدريب مهارة مكتوب مع ما تتضمنه الإجابة الجيدة",
    asgItem:"تدريب مهارة مكتوب", asgCrumb:"تدريب المهارة", asgKick:n => "الوحدة " + n + " · تدريب مهارة مكتوب", asgTitleKick:n => "تدريب المهارة المكتوب للوحدة " + n,
    asgFoot:n => n + " مهام · ما تتضمنه الإجابة الجيدة يظهر بعد التسليم", key:"ما تتضمنه الإجابة الجيدة",
    markSelfP:"أعطِ كل مهمة حتى 5 نقاط وفق ما تتضمنه الإجابة الجيدة. ومديرك يراجعها أيضًا.",
    findHint:"اكتب كلمة أو مصطلحًا، مثل «ورقة الصافي» أو «فترة المعاينة».",
    kinds:{ term:"مصطلح", sec:"درس", part:"جزء", case:"مثال مكالمة", b2b:"الحالة B", q:"سؤال", mod:"وحدة", asg:"تدريب مهارة", home:"ملف الحالة", recap:"ملخّص" }
  } }
};
if (location.pathname.indexOf("/app/close/") === 0) window.COURSE = window.EXTRA_COURSE_CFG.close;
