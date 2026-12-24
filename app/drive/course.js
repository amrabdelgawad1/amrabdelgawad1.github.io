// Driving for Dollars and Direct Mail (team course): the small public part only (title, pass mark, the switch and the module plan).
// The lessons, questions, drills and case are NOT on this website. They live in the private Supabase storage bucket
// "course-content" (drive/content.json) and download only after the access check in /app/course/player.js.
// Hidden until Amr has reviewed it: course-list.js has live:false, so no one is offered it.
window.EXTRA_COURSE_CFG = window.EXTRA_COURSE_CFG || {};
window.EXTRA_COURSE_CFG.drive = {
  id:"drive1", title:"Driving for Dollars and Direct Mail", pass:85,
  team:true, access:"drive", path:"/app/drive/",
  noAr:true,      // English only for now
  hideRight:true, // checkpoint: show right or wrong and why, never the right option
  sub:"Find houses with your own eyes, mail their owners honestly, count what it costs and follow up every reply.",
  stages:["Find the houses", "Reach the owners"],
  plan:[
    {id:"m01",stage:0,t:"Driving for Dollars",ready:true},
    {id:"m02",stage:1,t:"Direct Mail",ready:true},
    {id:"m03",stage:1,t:"Numbers and Follow-Up",ready:true}
  ],
  look:{ bg:"#D8EBDD", kick:"#1F4D36", num:"#2F6B4D",
    emblem:"<rect x=\"40\" y=\"44\" width=\"120\" height=\"80\" rx=\"8\" fill=\"#1F4D36\" stroke=\"#111\" stroke-width=\"4\"/><path d=\"M44 50l56 42 56-42\" fill=\"none\" stroke=\"#E9C46A\" stroke-width=\"9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>" },
  ui:{ en:{
    brand:"Driving and Mail", docTitle:"Driving for Dollars and Direct Mail", modKick:n => "Driving and Mail · Module " + n,
    homeFoot:n => n + " modules · from the street to a clean handoff",
    caseKick:"Your practice case", b2bCase:"Second case:", caseBox:"On the call", b2bBox:"Case B",
    rebuilt:"Coming soon", rebuiltNote:"This module is being written.",
    pbH:"Lesson quiz", pbBlurb:n => n + " questions on this lesson. Type your answer in your own words, then check it.",
    gl2:() => "A lesson quiz and interactive pieces in every part",
    partLine:m => "· " + m + " min", checked:() => "Interactive lesson",
    wrongWhy:"Not this one. Look back at the lesson it comes from and think about why; you can retake the quiz.", gl3:"<b>1</b> written drill with what a good answer includes",
    asgItem:"Written drill", asgCrumb:"Written drill", asgKick:n => "Module " + n + " · Written drill", asgTitleKick:n => "Module " + n + " written drill",
    asgFoot:n => n + " tasks · what a good answer includes, after you submit", key:"What a good answer includes",
    markSelfP:"Give each task up to 5 points against what a good answer includes.",
    findHint:"Type a word or term, like “absentee” or “series”.",
    kinds:{ term:"Glossary", sec:"Lesson", part:"Part", case:"On the call", b2b:"Case B", q:"Question", mod:"Module", asg:"Written drill", home:"Case file", recap:"Recap" }
  } }
};
if (location.pathname.indexOf("/app/drive/") === 0) window.COURSE = window.EXTRA_COURSE_CFG.drive;
