// The Lead Management Playbook (team course): the small public part only (title, pass mark, the switch and the module plan).
// The lessons, questions, drills and case files are NOT on this website. They live in the private Supabase storage bucket
// "course-content" (lead/content.json) and download only after the access check in /app/course/player.js:
// Amr, or team members with both "Learning Hub" and "Lead Management course" switched on in Invite and access.
// The content is kept on each device (Cache Storage) and downloaded again only when the file changes, to keep Supabase egress low.
window.LEAD_COURSE = {
  id:"lead1", title:"The Lead Management Playbook", pass:85,
  team:true,      // people with the Lead Management course switch can open it
  access:"lead",  // the course switch in Invite and access, and its folder in the course-content bucket
  path:"/app/lead/",
  noAr:false,     // English and Arabic (Arabic lessons live in content.json "ar")
  hideRight:true, // checkpoint: show right or wrong and why, never the right option (same rule as the Acquisitions Playbook)
  sub:"Work every lead the right way: fast first calls, a deep qualifying call, honest price talk, a clean handoff to acquisitions and a pipeline you own.",
  stages:["The seat and the first contact","The qualifying call","Handoff and pipeline"],
  plan:[
    {id:"m01",stage:0,t:"The Lead Manager's Seat",ready:true},
    {id:"m02",stage:0,t:"Speed to Lead and Inbound Calls",ready:true},
    {id:"m03",stage:1,t:"The Deep Qualifying Call",ready:true},
    {id:"m04",stage:1,t:"Price, Numbers and Expectations",ready:true},
    {id:"m05",stage:2,t:"The Appointment and the Handoff",ready:true},
    {id:"m06",stage:2,t:"Owning the Pipeline",ready:true}
  ],
  // Thumbnails in this course's own look (player.js reads these)
  look:{ bg:"#FBE3D3", kick:"#5A1A0B", num:"#C2410C",
    emblem:'<circle cx="100" cy="80" r="96" fill="#fff" stroke="#111" stroke-width="5"/><path d="M40 34h120l-44 50v40l-32 16V84z" fill="#C2410C" stroke="#111" stroke-width="5" stroke-linejoin="round"/><circle cx="72" cy="50" r="7" fill="#fff" stroke="#111" stroke-width="3"/><circle cx="100" cy="50" r="7" fill="#fff" stroke="#111" stroke-width="3"/><circle cx="128" cy="50" r="7" fill="#fff" stroke="#111" stroke-width="3"/><circle cx="146" cy="118" r="22" fill="#2BB673" stroke="#111" stroke-width="5"/><path d="M135 118l8 8 14-16" fill="none" stroke="#111" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>' },
  // Words that differ from the Marketing course
  ui:{ en:{
    brand:"Lead Management", docTitle:"The Lead Management Playbook", modKick:n => "Lead Management · Module " + n,
    homeFoot:n => n + " modules · from your first dial to a clean handoff and steady numbers",
    caseKick:"The leads you’ll work", b2bCase:"Second case:", caseBox:"Call examples", b2bBox:"Case B",
    rebuilt:"Coming soon", rebuiltNote:"This module is being written.",
    pbH:"Lesson quiz", pbBlurb:n => n + " questions on this lesson. Type the letter (A, B, C or D) or the answer in your own words, then check it.",
    gl2:() => "A lesson quiz, practice drills and interactive pieces in every part",
    partLine:m => "· " + m + " min", checked:() => "Interactive lesson",
    wrongWhy:"Not this one. Look back at the lesson it comes from and think about why; you can retake the quiz.", gl3:"<b>1</b> written skill drill with what a good answer includes",
    asgItem:"Written skill drill", asgCrumb:"Skill drill", asgKick:n => "Module " + n + " · Written skill drill", asgTitleKick:n => "Module " + n + " written skill drill",
    asgFoot:n => n + " tasks · what a good answer includes, after you submit", key:"What a good answer includes",
    markSelfP:"Give each task up to 5 points against what a good answer includes. Your manager reviews it too.",
    findHint:"Type a word or term, like “speed to lead” or “handoff note”.",
    kinds:{ term:"Glossary", sec:"Lesson", part:"Part", case:"Call example", b2b:"Case B", q:"Question", mod:"Module", asg:"Skill drill", home:"Case file", recap:"Recap" }
  }, ar:{
    brand:"إدارة العملاء المحتملين", docTitle:"دليل إدارة العملاء المحتملين", modKick:n => "إدارة العملاء المحتملين · الموديول " + n,
    homeFoot:n => n + " موديولات · من أول ما العميل يوصل لحد التسليم النضيف ومسار مرتّب",
    caseKick:"العملاء اللي هتشتغل عليهم", b2bCase:"الحالة التانية:", caseBox:"أمثلة مكالمات", b2bBox:"الحالة B",
    rebuilt:"قريب", rebuiltNote:"الموديول ده بيتكتب دلوقتي.",
    pbH:"أسئلة الدرس", pbBlurb:n => n + " أسئلة على الدرس ده. اكتب الحرف (A أو B أو C أو D) أو الإجابة بكلامك، وبعدين اتأكد منها.",
    gl2:() => "أسئلة على الدرس وتدريبات وأجزاء تفاعلية في كل جزء",
    partLine:m => "· " + m + " دقيقة", checked:() => "درس تفاعلي",
    wrongWhy:"مش دي. ارجع للدرس اللي السؤال جاي منه وفكّر ليه؛ تقدر تعيد الاختبار.", gl3:"<b>1</b> تدريب مهارة مكتوب مع اللي لازم الإجابة الكويسة تشمله",
    asgItem:"تدريب مهارة مكتوب", asgCrumb:"تدريب المهارة", asgKick:n => "الموديول " + n + " · تدريب مهارة مكتوب", asgTitleKick:n => "تدريب المهارة المكتوب للموديول " + n,
    asgFoot:n => n + " مهام · اللي لازم الإجابة الكويسة تشمله بيظهر بعد ما تسلّم", key:"اللي لازم الإجابة الكويسة تشمله",
    markSelfP:"ادّي كل مهمة لحد 5 نقط على حسب اللي لازم الإجابة الكويسة تشمله. المدير بتاعك بيراجعها كمان.",
    findHint:"اكتب كلمة أو مصطلح، زي “سرعة الرد” أو “ملاحظة التسليم”.",
    kinds:{ term:"مصطلح", sec:"درس", part:"جزء", case:"مثال مكالمة", b2b:"الحالة B", q:"سؤال", mod:"موديول", asg:"تدريب مهارة", home:"ملف الحالة", recap:"ملخّص" }
  } }
};
if (/^\/app\/lead\//.test(location.pathname)) window.COURSE = window.LEAD_COURSE;
