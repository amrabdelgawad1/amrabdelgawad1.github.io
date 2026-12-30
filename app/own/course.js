// Wholesaling Your Own Deals (owner course): the small public part only (title, pass mark, the switch and the module plan).
// The lessons, questions, drills and case files are NOT on this website. They live in the private Supabase storage bucket
// "course-content" (own/content.json) and download only after the access check in /app/course/player.js:
// Amr, or team members with both "Learning Hub" and "Own Deals course" switched on in Invite and access.
// The content is kept on each device (Cache Storage) and downloaded again only when the file changes, to keep Supabase egress low.
// Content source: a book by a friend of Amr's (used with his permission), rewritten in our own words and checked against the Acquisitions Playbook.
window.OWN_COURSE = {
  id:"own1", title:"Wholesaling Your Own Deals", pass:85,
  team:true,      // people with the Own Deals course switch can open it
  access:"own",   // the course switch in Invite and access, and its folder in the course-content bucket
  path:"/app/own/",
  noAr:true,      // English only for now
  hideRight:true, // checkpoint: show right or wrong and why, never the right option (same rule as the Acquisitions Playbook)
  sub:"Run your own wholesaling company from Egypt: set up legally, build the lead machine and the team, make and close deals, and manage the money.",
  stages:["Set up from Egypt","Build the lead machine","Make, sell and close the deal","The money and growth"],
  plan:[
    {id:"m01",stage:0,t:"The Owner's Seat",ready:true},
    {id:"m02",stage:0,t:"The Egypt Edge and Its Limits",ready:true},
    {id:"m03",stage:0,t:"Setting Up Legally From Egypt",ready:true},
    {id:"m04",stage:1,t:"Picking Your Market From Abroad",ready:true},
    {id:"m05",stage:1,t:"Lists, Data and Stacking",ready:true},
    {id:"m06",stage:1,t:"Skip Tracing, Scrubbing and Do-Not-Call",ready:true},
    {id:"m07",stage:1,t:"Your Outreach Machine",ready:true},
    {id:"m08",stage:1,t:"Hiring and Running Your Team (Wexley Talent)",ready:true},
    {id:"m09",stage:2,t:"Underwriting as the Owner",ready:true},
    {id:"m10",stage:2,t:"Contracts and Negotiation as the Principal",ready:true},
    {id:"m11",stage:2,t:"Your Buyers List and Selling the Deal",ready:true},
    {id:"m12",stage:2,t:"Closing and Getting Paid From Abroad",ready:true},
    {id:"m13",stage:3,t:"The Money",ready:true},
    {id:"m14",stage:3,t:"Scaling and Your First 90 Days",ready:true},
    {id:"m15",stage:3,t:"Certification: Prove You Can Run It",ready:true}
  ],
  // Thumbnails in this course's own look (player.js reads these)
  look:{ bg:"#F6E7C8", kick:"#7A4B0C", num:"#B8701A",
    emblem:'<circle cx="100" cy="80" r="96" fill="#fff" stroke="#111" stroke-width="5"/><rect x="46" y="96" width="108" height="46" rx="6" fill="#B8701A" stroke="#111" stroke-width="4"/><polygon points="40,98 100,46 160,98" fill="#fff" stroke="#111" stroke-width="4" stroke-linejoin="round"/><rect x="88" y="110" width="24" height="32" fill="#111"/><circle cx="100" cy="30" r="12" fill="#FFD400" stroke="#111" stroke-width="4"/><path d="M100 18v-10M112 30h10M88 30h-10" stroke="#111" stroke-width="4" stroke-linecap="round"/>' },
  // Words that differ from the Marketing course
  ui:{ en:{
    brand:"Own Deals", docTitle:"Wholesaling Your Own Deals", modKick:n => "Own Deals · Module " + n,
    homeFoot:n => n + " modules · from setting up in Egypt to a funded closing and a growing company",
    caseKick:"The deals you’ll work on", b2bCase:"Second case:", caseBox:"Worked examples", b2bBox:"Case B",
    rebuilt:"Coming soon", rebuiltNote:"This module is being written.",
    pbH:"Lesson quiz", pbBlurb:n => n + " questions on this lesson. Type the letter (A, B, C or D) or the answer in your own words, then check it.",
    gl2:() => "Examples and practice in every part; the questions on their own page",
    partLine:m => "· " + m + " min", checked:() => "Interactive lesson",
    wrongWhy:"Not this one. Look back at the lesson it comes from and think about why; you can retake the quiz.", gl3:"<b>1</b> written skill drill with what a good answer includes",
    asgItem:"Written skill drill", asgCrumb:"Skill drill", asgKick:n => "Module " + n + " · Written skill drill", asgTitleKick:n => "Module " + n + " written skill drill",
    asgFoot:n => n + " tasks · what a good answer includes, after you submit", key:"What a good answer includes",
    markSelfP:"Give each task up to 5 points against what a good answer includes. Your manager reviews it too.",
    findHint:"Type a word or term, like “calling window” or “cash reserve”.",
    kinds:{ term:"Glossary", sec:"Lesson", part:"Part", case:"Worked example", b2b:"Case B", q:"Question", mod:"Module", asg:"Skill drill", home:"Case file", recap:"Recap" }
  } }
};
if (/^\/app\/own\//.test(location.pathname)) window.COURSE = window.OWN_COURSE;
