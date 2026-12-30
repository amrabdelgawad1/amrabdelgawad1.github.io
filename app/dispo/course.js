// Dispositions course (The Dispositions Playbook): the small public part only (title, pass mark, the switch and the module plan).
// The lessons, questions, drills and case files are NOT on this website. They live in the private Supabase storage bucket
// "course-content" (dsp/content.json) and download only after the access check in /app/course/player.js:
// Amr, or team members with both "Learning Hub" and "Dispositions course" switched on in Invite and access.
// The content is kept on each device (Cache Storage) and downloaded again only when the file changes, to keep Supabase egress low.
// Content source: the reviewed Module 1 files (Grok draft, finished by Claude to match the Acquisitions Playbook).
window.DSP_COURSE = {
  id:"dsp1", title:"The Dispositions Playbook", pass:85,
  team:true,      // people with the Dispositions course switch can open it
  access:"dsp",   // the course switch in Invite and access, and its folder in the course-content bucket
  path:"/app/dispo/",
  noAr:true,      // English only for now
  hideRight:true, // checkpoint: show right or wrong and why, never the right option (same rule as the Acquisitions Playbook)
  sub:"Sell the contract acq signed: from the handoff to a funded closing, with buyers who trust your numbers.",
  stages:["The dispo seat and your buyers","Launching and selling the deal","Closing, saving and other exits"],
  plan:[
    {id:"m01",stage:0,t:"The Dispo Seat",ready:true},
    {id:"m02",stage:0,t:"Underwriting Like a Buyer",ready:true},
    {id:"m03",stage:0,t:"The Buyer List",ready:true},
    {id:"m04",stage:1,t:"Launching a Deal",ready:true},
    {id:"m05",stage:1,t:"Marketing and the Law by State",ready:true},
    {id:"m06",stage:1,t:"Buyer Calls and Negotiation",ready:true},
    {id:"m07",stage:2,t:"Contract to Closing (the dispo side)",ready:true},
    {id:"m08",stage:2,t:"Saving Deals",ready:true},
    {id:"m09",stage:2,t:"Other Exits",ready:true},
    {id:"m10",stage:2,t:"Certification",ready:true}
  ],
  // Thumbnails in this course's own look (player.js reads these)
  look:{ bg:"#CFEDE3", kick:"#0B5D4E", num:"#0F8A72",
    emblem:'<circle cx="100" cy="80" r="96" fill="#fff" stroke="#111" stroke-width="5"/><polygon points="38,84 100,30 162,84" fill="#0F8A72" stroke="#111" stroke-width="4" stroke-linejoin="round"/><rect x="54" y="84" width="92" height="58" fill="#fff" stroke="#111" stroke-width="4"/><rect x="88" y="104" width="24" height="38" fill="#111"/><rect x="116" y="58" width="58" height="26" rx="4" transform="rotate(-12 145 71)" fill="#FFD400" stroke="#111" stroke-width="4"/><path d="M128 75l10 6 16-14" transform="rotate(-12 145 71)" fill="none" stroke="#111" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>' },
  // Words that differ from the Marketing course
  ui:{ en:{
    brand:"Dispositions", docTitle:"Dispositions course", modKick:n => "Dispositions · Module " + n,
    homeFoot:n => n + " modules · from the signed contract to a funded closing",
    caseKick:"The deals you’ll work on", b2bCase:"Second case:", caseBox:"Worked examples", b2bBox:"Case B",
    rebuilt:"Coming soon", rebuiltNote:"This module is being written.",
    pbH:"Lesson quiz", pbBlurb:n => n + " questions on this lesson. Type the letter (A, B, C or D) or the answer in your own words, then check it.",
    gl2:() => "Examples and practice in every part; the questions on their own page",
    partLine:m => "· " + m + " min", checked:() => "Interactive lesson",
    wrongWhy:"Not this one. Look back at the lesson it comes from and think about why; you can retake the quiz.", gl3:"<b>1</b> written skill drill with what a good answer includes",
    asgItem:"Written skill drill", asgCrumb:"Skill drill", asgKick:n => "Module " + n + " · Written skill drill", asgTitleKick:n => "Module " + n + " written skill drill",
    asgFoot:n => n + " tasks · what a good answer includes, after you submit", key:"What a good answer includes",
    markSelfP:"Give each task up to 5 points against what a good answer includes. Your manager reviews it too.",
    findHint:"Type a word or term, like “go/no-go” or “assignment”.",
    kinds:{ term:"Glossary", sec:"Lesson", part:"Part", case:"Worked example", b2b:"Case B", q:"Question", mod:"Module", asg:"Skill drill", home:"Case file", recap:"Recap" }
  } }
};
if (/^\/app\/dispo\//.test(location.pathname)) window.COURSE = window.DSP_COURSE;
