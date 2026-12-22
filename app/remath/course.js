// Real Estate Math for Callers (team course): the small public part only (title, pass mark, the switch and the module plan).
// The lessons, questions, drills and case are NOT on this website. They live in the private Supabase storage bucket
// "course-content" (remath/content.json) and download only after the access check in /app/course/player.js.
// Hidden until Amr has reviewed it: course-list.js has live:false, so no one is offered it.
window.EXTRA_COURSE_CFG = window.EXTRA_COURSE_CFG || {};
window.EXTRA_COURSE_CFG.remath = {
  id:"remath1", title:"Real Estate Math for Callers", pass:85,
  team:true, access:"remath", path:"/app/remath/",
  noAr:true,      // English only for now
  hideRight:true, // checkpoint: show right or wrong and why, never the right option
  sub:"The numbers a caller needs on a live call: percentages, after repair value, repairs, the maximum offer and rental cap rate.",
  stages:["Numbers on the call", "Offers and rentals"],
  plan:[
    {id:"m01",stage:0,t:"Percentages and Money Talk",ready:true},
    {id:"m02",stage:0,t:"ARV and Repair Estimates",ready:true},
    {id:"m03",stage:1,t:"The Maximum Allowable Offer",ready:true},
    {id:"m04",stage:1,t:"Rental Numbers: NOI and Cap Rate",ready:true}
  ],
  look:{ bg:"#CDEBD9", kick:"#123B5D", num:"#1B527F",
    emblem:"<rect x=\"52\" y=\"14\" width=\"96\" height=\"132\" rx=\"12\" fill=\"#123B5D\" stroke=\"#111\" stroke-width=\"4\"/><rect x=\"66\" y=\"28\" width=\"68\" height=\"30\" rx=\"4\" fill=\"#EAF4FB\"/><path d=\"M70 76h12M94 76h12M118 76h12M70 100h12M94 100h12M118 100h12M70 124h12M94 124h12\" stroke=\"#F2B134\" stroke-width=\"11\" stroke-linecap=\"round\"/><path d=\"M118 124h12\" stroke=\"#fff\" stroke-width=\"11\" stroke-linecap=\"round\"/>" },
  ui:{ en:{
    brand:"Real Estate Math", docTitle:"Real Estate Math for Callers", modKick:n => "Real Estate Math · Module " + n,
    homeFoot:n => n + " modules · from percentages to cap rate",
    caseKick:"Your practice case", b2bCase:"Second case:", caseBox:"On the call", b2bBox:"Case B",
    rebuilt:"Coming soon", rebuiltNote:"This module is being written.",
    pbH:"Lesson quiz", pbBlurb:n => n + " questions on this lesson. Type your answer in your own words, then check it.",
    gl2:() => "A lesson quiz and interactive pieces in every part",
    partLine:m => "· " + m + " min", checked:() => "Interactive lesson",
    wrongWhy:"Not this one. Look back at the lesson it comes from and think about why; you can retake the quiz.", gl3:"<b>1</b> written math drill with what a good answer includes",
    asgItem:"Math drill", asgCrumb:"Math drill", asgKick:n => "Module " + n + " · Math drill", asgTitleKick:n => "Module " + n + " math drill",
    asgFoot:n => n + " tasks · worked answers after you submit", key:"Worked answers",
    markSelfP:"Give each task up to 5 points against the worked answers.",
    findHint:"Type a word or term, like “ARV” or “cap rate”.",
    kinds:{ term:"Glossary", sec:"Lesson", part:"Part", case:"On the call", b2b:"Case B", q:"Question", mod:"Module", asg:"Math drill", home:"Case file", recap:"Recap" }
  } }
};
if (location.pathname.indexOf("/app/remath/") === 0) window.COURSE = window.EXTRA_COURSE_CFG.remath;
