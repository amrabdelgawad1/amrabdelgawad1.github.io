// The new team courses added in Dec 2026 (Closing, Objection Handling, Creative Finance and the rest), in one list.
// Every portal page that lists courses (Invite and access, the Learning Hub, Team home, course homes, reports) reads this
// file, so a new course goes live by setting live:true here, adding its folder under /app/<key>/ and raising the versions.
// Only public facts live here. Lessons stay in the private storage bucket (course-content/<key>/content.json).
(function(){
  const ALL = [
{
"key": "close",
"id": "close1",
"title": "The Phone Closer Playbook",
"short": "Phone Closing",
"switchName": "Phone Closing course",
"code": "CLOSE",
"letter": "C",
"modules": 5,
"path": "/app/close/",
"sub": "Take a booked seller appointment to a signed contract by phone: the call plan, discovery, the offer, objections and the signature.",
"tags": [
"Calls you can read word for word",
"Real estate and B2B cases"
],
"pass": 85,
"v": 1,
"look": {
"bg": "#14213D",
"accent": "#FCA311",
"soft": "#E5E5E5",
"disc": "#22325A"
},
"emblem": "<svg class=\"lh-cv-em\" viewBox=\"0 0 200 160\" aria-hidden=\"true\"><path d=\"M58 40c8-8 18-6 22 2l8 16c3 6 1 12-4 15l-7 5c6 13 16 23 29 29l5-7c3-5 9-7 15-4l16 8c8 4 10 14 2 22l-8 8c-8 8-30 4-55-21S42 68 50 60z\" fill=\"#FCA311\" stroke=\"#111\" stroke-width=\"4\" stroke-linejoin=\"round\"/><path d=\"M120 46l14 14 28-30\" fill=\"none\" stroke=\"#E5E5E5\" stroke-width=\"9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>",
"live": true
},
{
"key": "objx",
"id": "objx1",
"title": "Objection Handling Mastery",
"short": "Objection Handling",
"switchName": "Objection Handling course",
"code": "OBJX",
"letter": "O",
"modules": 5,
"path": "/app/objx/",
"sub": "Twelve objection frameworks and the nine kinds of objection, with the exact words for each one on a real call.",
"tags": [
"12 frameworks",
"9 objection types"
],
"pass": 85,
"v": 1,
"look": {
"bg": "#2B1B3D",
"accent": "#E8505B",
"soft": "#F4E1E3",
"disc": "#3D2856"
},
"emblem": "<svg class=\"lh-cv-em\" viewBox=\"0 0 200 160\" aria-hidden=\"true\"><path d=\"M30 30h120a14 14 0 0 1 14 14v52a14 14 0 0 1-14 14H86l-30 24v-24H30a14 14 0 0 1-14-14V44a14 14 0 0 1 14-14z\" fill=\"#E8505B\" stroke=\"#111\" stroke-width=\"4\" stroke-linejoin=\"round\"/><path d=\"M90 46v30\" stroke=\"#F4E1E3\" stroke-width=\"10\" stroke-linecap=\"round\"/><circle cx=\"90\" cy=\"92\" r=\"6\" fill=\"#F4E1E3\"/></svg>",
"live": true
},
{
"key": "cfin",
"id": "cfin1",
"title": "Creative Finance Deals",
"short": "Creative Finance",
"switchName": "Creative Finance course",
"code": "CFIN",
"letter": "F",
"modules": 5,
"path": "/app/cfin/",
"sub": "When a cash offer can’t work: subject-to, seller financing, novation and lease options, with the math and the risks.",
"tags": [
"Four deal structures",
"Michigan examples"
],
"pass": 85,
"v": 1,
"look": {
"bg": "#0B3B2E",
"accent": "#F2C14E",
"soft": "#E3F1EA",
"disc": "#145240"
},
"emblem": "<svg class=\"lh-cv-em\" viewBox=\"0 0 200 160\" aria-hidden=\"true\"><polygon points=\"40,78 100,30 160,78\" fill=\"#F2C14E\" stroke=\"#111\" stroke-width=\"4\" stroke-linejoin=\"round\"/><rect x=\"54\" y=\"78\" width=\"92\" height=\"64\" fill=\"#E3F1EA\" stroke=\"#111\" stroke-width=\"4\"/><circle cx=\"84\" cy=\"102\" r=\"9\" fill=\"none\" stroke=\"#111\" stroke-width=\"4\"/><circle cx=\"116\" cy=\"124\" r=\"9\" fill=\"none\" stroke=\"#111\" stroke-width=\"4\"/><path d=\"M122 96l-44 34\" stroke=\"#111\" stroke-width=\"4\" stroke-linecap=\"round\"/></svg>",
"live": true
},
{
"key": "land",
"id": "land1",
"title": "Land Investing A to Z",
"short": "Land Investing",
"switchName": "Land Investing course",
"code": "LAND",
"letter": "L",
"modules": 5,
"path": "/app/land/",
"sub": "Buy and sell vacant land: pulling lists, mailers, pricing land, due diligence and closing.",
"tags": [
"List pulling and mailers",
"Pricing land"
],
"pass": 85,
"v": 1,
"look": {
"bg": "#3A2A12",
"accent": "#8BC34A",
"soft": "#F1E9D8",
"disc": "#4E3A1A"
},
"emblem": "<svg class=\"lh-cv-em\" viewBox=\"0 0 200 160\" aria-hidden=\"true\"><path d=\"M10 142c40-30 80-30 180-6v10H10z\" fill=\"#8BC34A\" stroke=\"#111\" stroke-width=\"4\" stroke-linejoin=\"round\"/><path d=\"M96 120V40\" stroke=\"#111\" stroke-width=\"5\" stroke-linecap=\"round\"/><path d=\"M96 42l46 14-46 16z\" fill=\"#F1E9D8\" stroke=\"#111\" stroke-width=\"4\" stroke-linejoin=\"round\"/></svg>",
"live": true
},
{
"key": "comps",
"id": "comps1",
"title": "Underwriting and Comps",
"short": "Underwriting",
"switchName": "Underwriting course",
"code": "COMPS",
"letter": "U",
"modules": 5,
"path": "/app/comps/",
"sub": "Price a house the way a buyer will: pulling comps, ARV, repair estimates and the offer math.",
"tags": [
"ARV and repairs",
"Offer math"
],
"pass": 85,
"v": 1,
"look": {
"bg": "#102A43",
"accent": "#4FD1C5",
"soft": "#DCEEF2",
"disc": "#1B3B5C"
},
"emblem": "<svg class=\"lh-cv-em\" viewBox=\"0 0 200 160\" aria-hidden=\"true\"><rect x=\"20\" y=\"96\" width=\"44\" height=\"46\" fill=\"#DCEEF2\" stroke=\"#111\" stroke-width=\"4\"/><polygon points=\"16,98 42,74 68,98\" fill=\"#4FD1C5\" stroke=\"#111\" stroke-width=\"4\" stroke-linejoin=\"round\"/><rect x=\"78\" y=\"80\" width=\"44\" height=\"62\" fill=\"#DCEEF2\" stroke=\"#111\" stroke-width=\"4\"/><polygon points=\"74,82 100,56 126,82\" fill=\"#4FD1C5\" stroke=\"#111\" stroke-width=\"4\" stroke-linejoin=\"round\"/><rect x=\"136\" y=\"64\" width=\"44\" height=\"78\" fill=\"#DCEEF2\" stroke=\"#111\" stroke-width=\"4\"/><polygon points=\"132,66 158,40 184,66\" fill=\"#4FD1C5\" stroke=\"#111\" stroke-width=\"4\" stroke-linejoin=\"round\"/></svg>",
"live": true
},
{
"key": "skip",
"id": "skip1",
"title": "Skip Tracing and List Building",
"short": "Skip Tracing",
"switchName": "Skip Tracing course",
"code": "SKIP",
"letter": "S",
"modules": 5,
"path": "/app/skip/",
"sub": "Build lists that find motivated sellers, skip trace them, clean and stack them, and run them through your calls.",
"tags": [
"List stacking",
"Clean numbers before you dial"
],
"pass": 85,
"v": 1,
"look": {
"bg": "#1F1F1F",
"accent": "#00C2A8",
"soft": "#E6F7F4",
"disc": "#2E2E2E"
},
"emblem": "<svg class=\"lh-cv-em\" viewBox=\"0 0 200 160\" aria-hidden=\"true\"><rect x=\"30\" y=\"26\" width=\"92\" height=\"116\" rx=\"8\" fill=\"#E6F7F4\" stroke=\"#111\" stroke-width=\"4\"/><path d=\"M46 52h60M46 74h60M46 96h40\" stroke=\"#111\" stroke-width=\"5\" stroke-linecap=\"round\"/><circle cx=\"130\" cy=\"98\" r=\"28\" fill=\"#00C2A8\" stroke=\"#111\" stroke-width=\"5\"/><path d=\"M150 118l26 26\" stroke=\"#111\" stroke-width=\"9\" stroke-linecap=\"round\"/></svg>",
"live": true
},
{
"key": "tc",
"id": "tc1",
"title": "Transaction Coordination",
"short": "Transaction Coordination",
"switchName": "Transaction Coordination course",
"code": "TC",
"letter": "T",
"modules": 5,
"path": "/app/tc/",
"sub": "Run a deal from signed contract to closing: the file, title, deadlines, assignments and closing day.",
"tags": [
"Deadline tracker",
"Assignments and double closes"
],
"pass": 85,
"v": 1,
"look": {
"bg": "#22313F",
"accent": "#F39C12",
"soft": "#ECF0F1",
"disc": "#2E4053"
},
"emblem": "<svg class=\"lh-cv-em\" viewBox=\"0 0 200 160\" aria-hidden=\"true\"><rect x=\"50\" y=\"30\" width=\"100\" height=\"116\" rx=\"8\" fill=\"#ECF0F1\" stroke=\"#111\" stroke-width=\"4\"/><rect x=\"78\" y=\"20\" width=\"44\" height=\"20\" rx=\"5\" fill=\"#F39C12\" stroke=\"#111\" stroke-width=\"4\"/><path d=\"M66 70l8 8 14-16M66 102l8 8 14-16\" fill=\"none\" stroke=\"#F39C12\" stroke-width=\"6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M100 72h34M100 104h34\" stroke=\"#111\" stroke-width=\"5\" stroke-linecap=\"round\"/></svg>",
"live": true
},
{
"key": "rent",
"id": "rent1",
"title": "Buy-and-Hold and Section 8 Rentals",
"short": "Rentals and Section 8",
"switchName": "Rentals and Section 8 course",
"code": "RENT",
"letter": "R",
"modules": 5,
"path": "/app/rent/",
"sub": "Rental math, the Housing Choice Voucher program, inspections and tenants, and how to find Section 8 landlords who want to sell.",
"tags": [
"Rental math",
"Section 8 in Michigan"
],
"pass": 85,
"v": 1,
"look": {
"bg": "#2D1E2F",
"accent": "#F7B32B",
"soft": "#F5ECEF",
"disc": "#43293F"
},
"emblem": "<svg class=\"lh-cv-em\" viewBox=\"0 0 200 160\" aria-hidden=\"true\"><polygon points=\"34,80 100,26 166,80\" fill=\"#F7B32B\" stroke=\"#111\" stroke-width=\"4\" stroke-linejoin=\"round\"/><rect x=\"50\" y=\"80\" width=\"100\" height=\"62\" fill=\"#F5ECEF\" stroke=\"#111\" stroke-width=\"4\"/><rect x=\"88\" y=\"104\" width=\"24\" height=\"38\" fill=\"#F7B32B\" stroke=\"#111\" stroke-width=\"4\"/><circle cx=\"120\" cy=\"56\" r=\"9\" fill=\"#F5ECEF\" stroke=\"#111\" stroke-width=\"4\"/></svg>",
"live": true
},
{
"key": "tcpa",
"id": "tcpa1",
"title": "TCPA and Calling Rules",
"short": "TCPA",
"switchName": "TCPA course",
"code": "TCPA",
"letter": "T",
"modules": 4,
"path": "/app/tcpa/",
"sub": "The calling and texting rules in plain words: Do Not Call lists, calling hours, consent, autodialers and state rules.",
"tags": [
"Sources you can check",
"Ask an attorney to confirm"
],
"pass": 85,
"v": 1,
"look": {
"bg": "#1C2541",
"accent": "#5BC0BE",
"soft": "#E0F2F1",
"disc": "#2A3560"
},
"emblem": "<svg class=\"lh-cv-em\" viewBox=\"0 0 200 160\" aria-hidden=\"true\"><path d=\"M100 22l58 20v40c0 34-26 54-58 64-32-10-58-30-58-64V42z\" fill=\"#5BC0BE\" stroke=\"#111\" stroke-width=\"4\" stroke-linejoin=\"round\"/><path d=\"M74 82l18 18 36-38\" fill=\"none\" stroke=\"#E0F2F1\" stroke-width=\"10\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>",
"live": true
},
{
"key": "b2b",
"id": "b2b1",
"title": "B2B Appointment Setting",
"short": "B2B Appointment Setting",
"switchName": "B2B Appointment Setting course",
"code": "B2B",
"letter": "B",
"modules": 5,
"path": "/app/b2b/",
"sub": "Book meetings with business owners: target lists, decision makers, gatekeepers, discovery, follow-up and your numbers.",
"tags": [
"Gatekeeper scripts",
"Booking the meeting"
],
"pass": 85,
"v": 1,
"look": {
"bg": "#0D1B2A",
"accent": "#E0A458",
"soft": "#E8EEF4",
"disc": "#1B263B"
},
"emblem": "<svg class=\"lh-cv-em\" viewBox=\"0 0 200 160\" aria-hidden=\"true\"><rect x=\"28\" y=\"56\" width=\"110\" height=\"80\" rx=\"8\" fill=\"#E0A458\" stroke=\"#111\" stroke-width=\"4\"/><path d=\"M62 56V42a8 8 0 0 1 8-8h26a8 8 0 0 1 8 8v14\" fill=\"none\" stroke=\"#111\" stroke-width=\"4\"/><rect x=\"112\" y=\"76\" width=\"66\" height=\"64\" rx=\"6\" fill=\"#E8EEF4\" stroke=\"#111\" stroke-width=\"4\"/><path d=\"M112 94h66M130 110h8M152 110h8M130 124h8\" stroke=\"#111\" stroke-width=\"4\" stroke-linecap=\"round\"/></svg>",
"live": true
},
{
"key": "reva",
"id": "reva1",
"title": "Virtual Assistant for Real Estate Investors",
"short": "Real Estate VA",
"switchName": "Real Estate VA course",
"code": "VA",
"letter": "V",
"modules": 5,
"path": "/app/reva/",
"sub": "The real estate VA job from inbox and CRM to lists, comps, contracts and closing files, and how to work with clients.",
"tags": [
"Daily VA routine",
"Investor tools"
],
"pass": 85,
"v": 1,
"look": {
"bg": "#263238",
"accent": "#FF7043",
"soft": "#ECEFF1",
"disc": "#37474F"
},
"emblem": "<svg class=\"lh-cv-em\" viewBox=\"0 0 200 160\" aria-hidden=\"true\"><rect x=\"36\" y=\"32\" width=\"128\" height=\"84\" rx=\"6\" fill=\"#ECEFF1\" stroke=\"#111\" stroke-width=\"4\"/><rect x=\"48\" y=\"44\" width=\"104\" height=\"60\" fill=\"#FF7043\"/><path d=\"M20 128h160l-12 14H32z\" fill=\"#ECEFF1\" stroke=\"#111\" stroke-width=\"4\" stroke-linejoin=\"round\"/><path d=\"M64 74h30M64 88h50\" stroke=\"#111\" stroke-width=\"5\" stroke-linecap=\"round\"/></svg>",
"live": true
},
{
"key": "pm",
"id": "pm1",
"title": "Property Management Basics",
"short": "Property Management",
"switchName": "Property Management course",
"code": "PM",
"letter": "P",
"modules": 5,
"path": "/app/pm/",
"sub": "Run rentals for owners: marketing units, screening tenants, leases and rent, maintenance, owner reports and move-outs.",
"tags": [
"Tenant screening",
"Michigan rules"
],
"pass": 85,
"v": 1,
"look": {
"bg": "#1B3A4B",
"accent": "#9BC53D",
"soft": "#E9F2EC",
"disc": "#244E63"
},
"emblem": "<svg class=\"lh-cv-em\" viewBox=\"0 0 200 160\" aria-hidden=\"true\"><rect x=\"46\" y=\"26\" width=\"108\" height=\"118\" fill=\"#9BC53D\" stroke=\"#111\" stroke-width=\"4\"/><path d=\"M64 46h18v18H64zM118 46h18v18h-18zM64 82h18v18H64zM118 82h18v18h-18z\" fill=\"#E9F2EC\" stroke=\"#111\" stroke-width=\"3\"/><rect x=\"88\" y=\"112\" width=\"24\" height=\"32\" fill=\"#E9F2EC\" stroke=\"#111\" stroke-width=\"4\"/></svg>",
"live": true
},
{
"key": "crm",
"id": "crm1",
"title": "GHL and CRM Setup",
"short": "GHL and CRM",
"switchName": "GHL and CRM course",
"code": "CRM",
"letter": "G",
"modules": 5,
"path": "/app/crm/",
"sub": "Set up a CRM that runs itself: contacts, pipelines, custom fields, calendars, forms, workflows, texting and email in GoHighLevel.",
"tags": [
"GoHighLevel setup",
"Workflows"
],
"pass": 85,
"v": 1,
"look": {
"bg": "#111827",
"accent": "#3B82F6",
"soft": "#E5EDFB",
"disc": "#1F2A44"
},
"emblem": "<svg class=\"lh-cv-em\" viewBox=\"0 0 200 160\" aria-hidden=\"true\"><circle cx=\"50\" cy=\"50\" r=\"18\" fill=\"#3B82F6\" stroke=\"#111\" stroke-width=\"4\"/><circle cx=\"150\" cy=\"50\" r=\"18\" fill=\"#E5EDFB\" stroke=\"#111\" stroke-width=\"4\"/><circle cx=\"100\" cy=\"118\" r=\"22\" fill=\"#3B82F6\" stroke=\"#111\" stroke-width=\"4\"/><path d=\"M68 50h64M60 66l26 34M140 66l-26 34\" stroke=\"#111\" stroke-width=\"4\" stroke-linecap=\"round\"/></svg>",
"live": true
},
{
"key": "upwork",
"id": "upwork1",
"title": "Freelancing on Upwork from Egypt",
"short": "Upwork Freelancing",
"switchName": "Upwork Freelancing course",
"code": "UPWK",
"letter": "U",
"modules": 5,
"path": "/app/upwork/",
"sub": "Win clients on Upwork from Egypt: a profile that gets hired, proposals, interviews, contracts, getting paid and repeat clients.",
"tags": [
"Proposals that get replies",
"Getting paid in Egypt"
],
"pass": 85,
"v": 1,
"look": {
"bg": "#0F2E1D",
"accent": "#6FDA44",
"soft": "#E6F6E0",
"disc": "#174A2E"
},
"emblem": "<svg class=\"lh-cv-em\" viewBox=\"0 0 200 160\" aria-hidden=\"true\"><circle cx=\"92\" cy=\"84\" r=\"54\" fill=\"#E6F6E0\" stroke=\"#111\" stroke-width=\"4\"/><path d=\"M38 84h108M92 30c-20 18-20 90 0 108M92 30c20 18 20 90 0 108\" fill=\"none\" stroke=\"#111\" stroke-width=\"4\"/><path d=\"M128 58l40-30M150 26h18v18\" fill=\"none\" stroke=\"#6FDA44\" stroke-width=\"9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>",
"live": true
},
{
"key": "spsy",
"id": "spsy1",
"title": "Sales Psychology",
"short": "Sales Psychology",
"switchName": "Sales Psychology course",
"code": "SPSY",
"letter": "S",
"modules": 5,
"path": "/app/spsy/",
"sub": "How people decide and how to sell honestly: trust, listening, influence used the right way, biases and your own mindset.",
"tags": [
"Influence used honestly",
"Handling rejection"
],
"pass": 85,
"v": 1,
"look": {
"bg": "#3B1F2B",
"accent": "#F4A261",
"soft": "#F8EDE6",
"disc": "#55303F"
},
"emblem": "<svg class=\"lh-cv-em\" viewBox=\"0 0 200 160\" aria-hidden=\"true\"><path d=\"M70 140v-22c-18-8-28-26-26-46 2-28 26-46 54-44 30 2 50 26 46 54l12 22-14 4v14c0 8-6 12-14 12H96v8z\" fill=\"#F4A261\" stroke=\"#111\" stroke-width=\"4\" stroke-linejoin=\"round\"/><path d=\"M84 70c6-10 22-12 30-2 6 8 2 18-6 22v10\" fill=\"none\" stroke=\"#F8EDE6\" stroke-width=\"7\" stroke-linecap=\"round\"/></svg>",
"live": true
},
{
"key": "psyx",
"id": "psyx1",
"title": "Brief Therapy Models: ACT, MI and SFBT",
"short": "Brief Therapy Models",
"switchName": "Brief Therapy Models course",
"code": "PSYX",
"letter": "B",
"modules": 5,
"path": "/app/psyx/",
"sub": "Three brief therapy models for learning: Acceptance and Commitment Therapy, Motivational Interviewing and Solution-Focused Brief Therapy.",
"tags": [
"For learning, not treatment",
"Adds to the Psychology course"
],
"pass": 85,
"v": 1,
"look": {
"bg": "#1D3557",
"accent": "#A8DADC",
"soft": "#EAF4F4",
"disc": "#2A4A73"
},
"emblem": "<svg class=\"lh-cv-em\" viewBox=\"0 0 200 160\" aria-hidden=\"true\"><path d=\"M30 140V96h40v44M30 116h40M130 140V96h40v44M130 116h40\" fill=\"none\" stroke=\"#111\" stroke-width=\"5\" stroke-linecap=\"round\"/><path d=\"M100 120c-30-20-30-60 0-90 30 30 30 70 0 90z\" fill=\"#A8DADC\" stroke=\"#111\" stroke-width=\"4\" stroke-linejoin=\"round\"/><path d=\"M100 120V56\" stroke=\"#EAF4F4\" stroke-width=\"4\" stroke-linecap=\"round\"/></svg>",
"live": false
},
{
"key": "remath",
"id": "remath1",
"title": "Real Estate Math for Callers",
"short": "Real Estate Math",
"switchName": "Real Estate Math course",
"code": "MATH",
"letter": "M",
"modules": 4,
"path": "/app/remath/",
"sub": "The numbers a caller needs on a live call: percentages, after repair value, repairs, the maximum offer and rental cap rate.",
"tags": [
"Worked examples",
"Practice drills"
],
"pass": 85,
"v": 1,
"look": {
"bg": "#123B5D",
"accent": "#F2B134",
"soft": "#EAF4FB",
"disc": "#1B527F"
},
"emblem": "<svg class=\"lh-cv-em\" viewBox=\"0 0 200 160\" aria-hidden=\"true\"><rect x=\"52\" y=\"14\" width=\"96\" height=\"132\" rx=\"12\" fill=\"#F2B134\" stroke=\"#111\" stroke-width=\"4\"/><rect x=\"66\" y=\"28\" width=\"68\" height=\"30\" rx=\"4\" fill=\"#EAF4FB\"/><path d=\"M70 76h12M94 76h12M118 76h12M70 100h12M94 100h12M118 100h12M70 124h12M94 124h12M118 124h12\" stroke=\"#123B5D\" stroke-width=\"11\" stroke-linecap=\"round\"/></svg>",
"live": false
},
{
"key": "probate",
"id": "probate1",
"title": "Probate Leads A to Z",
"short": "Probate Leads",
"switchName": "Probate Leads course",
"code": "PROB",
"letter": "P",
"modules": 3,
"path": "/app/probate/",
"sub": "How probate works, how to find and reach families with care, and how to hand over a clean deal. Training only, not legal advice.",
"tags": [
"Call practice",
"Plain words"
],
"pass": 85,
"v": 1,
"look": {
"bg": "#3A2E4F",
"accent": "#D9A441",
"soft": "#F2EEF7",
"disc": "#524170"
},
"emblem": "<svg class=\"lh-cv-em\" viewBox=\"0 0 200 160\" aria-hidden=\"true\"><path d=\"M36 76L100 24l64 52v66H36z\" fill=\"#D9A441\" stroke=\"#111\" stroke-width=\"4\" stroke-linejoin=\"round\"/><rect x=\"70\" y=\"70\" width=\"60\" height=\"60\" rx=\"6\" fill=\"#F2EEF7\"/><path d=\"M82 88h36M82 101h36M82 114h22\" stroke=\"#3A2E4F\" stroke-width=\"7\" stroke-linecap=\"round\"/></svg>",
"live": false
},
{
"key": "prefc",
"id": "prefc1",
"title": "Pre-Foreclosure and Foreclosure Calling",
"short": "Foreclosure Calling",
"switchName": "Foreclosure Calling course",
"code": "FORE",
"letter": "F",
"modules": 3,
"path": "/app/prefc/",
"sub": "How foreclosure works, what you may never promise, and how to call owners who are behind with honesty. Training only, not legal advice.",
"tags": [
"Call practice",
"Plain words"
],
"pass": 85,
"v": 1,
"look": {
"bg": "#4A1F1F",
"accent": "#E9A23B",
"soft": "#FBEDEA",
"disc": "#6A3030"
},
"emblem": "<svg class=\"lh-cv-em\" viewBox=\"0 0 200 160\" aria-hidden=\"true\"><path d=\"M36 76L100 24l64 52v66H36z\" fill=\"#E9A23B\" stroke=\"#111\" stroke-width=\"4\" stroke-linejoin=\"round\"/><circle cx=\"100\" cy=\"96\" r=\"34\" fill=\"#FBEDEA\"/><path d=\"M100 74v24l18 10\" fill=\"none\" stroke=\"#4A1F1F\" stroke-width=\"9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>",
"live": false
},
{
"key": "drive",
"id": "drive1",
"title": "Driving for Dollars and Direct Mail",
"short": "Driving and Mail",
"switchName": "Driving and Mail course",
"code": "DRIV",
"letter": "D",
"modules": 3,
"path": "/app/drive/",
"sub": "Find houses with your own eyes, mail their owners honestly, count what it costs and follow up every reply.",
"tags": [
"Field routine",
"Plain words"
],
"pass": 85,
"v": 1,
"look": {
"bg": "#143525",
"accent": "#E9C46A",
"soft": "#ECF5EF",
"disc": "#1F4D36"
},
"emblem": "<svg class=\"lh-cv-em\" viewBox=\"0 0 200 160\" aria-hidden=\"true\"><rect x=\"40\" y=\"44\" width=\"120\" height=\"80\" rx=\"8\" fill=\"#E9C46A\" stroke=\"#111\" stroke-width=\"4\"/><path d=\"M44 50l56 42 56-42\" fill=\"none\" stroke=\"#143525\" stroke-width=\"9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>",
"live": false
},
{
"key": "seo",
"id": "seo1",
"title": "SEO for Investor Websites",
"short": "Investor SEO",
"switchName": "Investor SEO course",
"code": "SEO",
"letter": "S",
"modules": 3,
"path": "/app/seo/",
"sub": "Help owners find a real estate website: the right pages, clear writing, an honest local profile and numbers you can act on.",
"tags": [
"Plain words",
"Hands-on drills"
],
"pass": 85,
"v": 1,
"look": {
"bg": "#10273F",
"accent": "#F2A541",
"soft": "#EDF3FA",
"disc": "#173A63"
},
"emblem": "<svg class=\"lh-cv-em\" viewBox=\"0 0 200 160\" aria-hidden=\"true\"><circle cx=\"88\" cy=\"72\" r=\"40\" fill=\"#EDF3FA\" stroke=\"#111\" stroke-width=\"6\"/><path d=\"M118 102l34 34\" stroke=\"#F2A541\" stroke-width=\"14\" stroke-linecap=\"round\"/></svg>",
"live": false
}
];
  window.ALL_EXTRA_COURSES = ALL;
  window.EXTRA_COURSES = ALL.filter(c => c.live);
})();
