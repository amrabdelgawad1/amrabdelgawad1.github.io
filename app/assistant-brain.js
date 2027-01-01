// Atlas brain view, page side (Dec 24 2026). Adds "Brain view" to the Memory page, to Ctrl K and to the home cards.
// The 3D view itself (atlas-brain.js) and three.js (vendor/three/three.min.js) load only when he opens it, so the
// portal and Atlas don't carry them otherwise. This file reads his rows as the signed-in owner (owner-only tables) and
// hands them over: rules and memories, skills, agents and every knowledge source. It saves and changes nothing.
// Loaded after assistant-smart20.js and before assistant.js (type="atlas/lazy", smoke check 12).
(function () {
  'use strict';
  // Arabic for every label here and in atlas-brain.js. Existing portal translations win.
  (function(){
    const L = window.AppLang; if (!L || !L.AR) return;
    Object.assign(L.AR, Object.assign({
      'Brain view':'عرض المخ', 'Brain view: everything Atlas keeps as a 3D brain':'عرض المخ: كل اللي أطلس محتفظ بيه كمخ ثلاثي الأبعاد', 'See your rules, skills, agents and knowledge as a 3D brain.':'شوف قواعدك ومهاراتك ووكلاءك ومعرفتك كمخ ثلاثي الأبعاد.',
      'Opening your brain view…':'بنفتح عرض المخ…', 'Live from Atlas · {} things':'مباشر من أطلس · {} حاجة', 'This browser can’t draw 3D, so the brain view can’t open here.':'المتصفح ده مش بيرسم ثلاثي الأبعاد، فعرض المخ مش هيفتح هنا.',
      'The brain view couldn’t open. Check your connection and try again.':'عرض المخ مافتحش. اتأكد من الإنترنت وجرب تاني.', 'Back to Atlas':'ارجع لأطلس',
      'About this rule you keep for me:':'عن القاعدة دي اللي محتفظ بيها لي:', 'About your skill':'عن مهارتك', 'About your agent':'عن الوكيل بتاعك', 'About this in your knowledge:':'عن ده في معرفتك:',
      'You':'إنت', 'Rules and notes about you':'قواعد وملاحظات عنك', 'Sales':'المبيعات', 'Calls, scripts and coaching':'مكالمات وسكريبتات وتدريب', 'Marketing':'التسويق', 'Posts, copy and writing':'منشورات ونصوص وكتابة',
      'Real estate':'العقارات', 'Land deals and due diligence':'صفقات الأراضي والفحص', 'Courses':'الكورسات', 'Teaching and learning':'تدريس وتعلم', 'Work':'الشغل', 'TerraCore and job hunting':'تيراكور والبحث عن شغل',
      'Life':'الحياة', 'Money, health, home and travel':'فلوس وصحة وبيت وسفر', 'World':'العالم', 'Reference library and research':'مكتبة المراجع والبحث',
      'Coaching EN/AR':'تدريب إنجليزي وعربي', 'TerraCore work':'شغل تيراكور', 'Upwork and jobs':'أب وورك والوظايف', 'Money and planning':'فلوس وتخطيط', 'Health and life':'صحة وحياة', 'Home and travel':'بيت وسفر',
      'World and news':'العالم والأخبار', 'Research and code':'بحث وكود', 'Tech':'تقنية', 'Writing':'كتابة', 'Teaching':'تدريس', 'Learning':'تعلم',
      'English Wikipedia':'ويكيبيديا الإنجليزي', 'Arabic Wikipedia':'ويكيبيديا العربي', 'MedlinePlus health pages':'صفحات صحة MedlinePlus', 'Wikivoyage travel guides':'أدلة سفر Wikivoyage', 'Law articles from Wikipedia':'مقالات قانون من ويكيبيديا',
      'Wikibooks textbooks':'كتب Wikibooks', 'Wikipedia pages Atlas looked up':'صفحات ويكيبيديا اللي أطلس دور فيها', 'OpenStax textbooks':'كتب OpenStax', 'US Census housing figures':'أرقام السكن من الإحصاء الأمريكي',
      'Rule':'قاعدة', 'Fact':'معلومة', 'Preference':'تفضيل', 'Person':'شخص', 'Memory':'ذكرى', 'Skill':'مهارة', 'Agent':'وكيل', 'Course':'كورس', 'Reference page':'صفحة مرجع', 'Your notes':'ملاحظاتك', 'Reference library':'مكتبة المراجع', 'Reference':'مرجع',
      '3D map of what Atlas keeps':'خريطة ثلاثية الأبعاد للي أطلس محتفظ بيه', 'Fly in':'ادخل جوه', 'Grow':'كبّر', 'Recent':'الأحدث', 'Stats':'أرقام', 'Settings':'الإعدادات', 'Reset':'رجّع',
      'Search everything Atlas keeps':'دوّر في كل اللي أطلس محتفظ بيه', 'Search':'بحث', 'Trails':'ذيول الحركة', 'Auto spin':'لف تلقائي', 'Names up close':'الأسماء من قريب', 'Area labels':'أسماء المناطق', 'Light mode':'الوضع الخفيف', 'on':'شغال', 'off':'مقفول',
      'things Atlas keeps here':'حاجة أطلس محتفظ بيها هنا', 'Ran once':'اشتغل مرة', 'Ran {} times':'اشتغل {} مرات', 'Used once':'اتستخدم مرة', 'Used {} times':'اتستخدم {} مرات', 'Not used yet':'لسه ما اتستخدمش', '1 part':'جزء واحد', '{} parts':'{} أجزاء',
      'memories':'ذكريات', 'skills':'مهارات', 'agents':'وكلاء', 'knowledge sources':'مصادر معرفة', 'Bigger dot = used, run or read more.':'النقطة الأكبر = اتستخدمت أو اشتغلت أو اتقرت أكتر.', 'Close':'اقفل', 'Back':'رجوع',
      'Never':'أبدًا', 'Today':'النهارده', 'Yesterday':'امبارح', 'Here Atlas keeps {}.':'هنا أطلس محتفظ بـ {}.', 'Saved':'اتحفظ', 'Last used':'آخر استخدام', 'Used':'اتستخدم', 'Not yet':'لسه',
      'From your earlier rules':'من قواعدك القديمة', 'Saved from a chat':'اتحفظ من محادثة', 'Saved by you':'إنت اللي حفظته', 'Atlas uses it when':'أطلس بيستخدمها لما', 'Steps':'الخطوات', 'Rule:':'القاعدة:', 'This skill is turned off.':'المهارة دي مقفولة.',
      'Runs':'مرات التشغيل', 'Last run':'آخر تشغيل', 'Next run':'التشغيل الجاي', 'Overdue':'متأخر', 'Schedule:':'المواعيد:', 'turned off':'مقفول', 'Added':'اتضاف', 'Parts':'الأجزاء', 'Kind':'النوع', 'License:':'الترخيص:',
      'No text saved for this one yet.':'مفيش نص محفوظ للحاجة دي لسه.', 'Loading the first part…':'بنحمّل أول جزء…', 'Couldn’t load the text. Try again in a minute.':'النص ما اتحمّلش. جرب تاني بعد دقيقة.', 'The first part shows here in the portal.':'أول جزء بيظهر هنا في البوابة.',
      'One of {} pages in this part of the library.':'واحدة من {} صفحة في الجزء ده من المكتبة.', 'In the portal each page shows by its own name and text.':'في البوابة كل صفحة بتظهر باسمها ونصها.', 'Pages':'الصفحات',
      'Used or added in the last few days.':'اتستخدم أو اتضاف في آخر كام يوم.', 'Top of this area':'أهم حاجات المنطقة دي', 'Close by':'قريب منه', 'Previous':'السابق', 'Next':'التالي',
      'Open in Memory':'افتح في الذاكرة', 'Open Team':'افتح الفريق', 'Ask Atlas':'اسأل أطلس', 'Copy':'انسخ', 'Copied':'اتنسخ', 'Can’t copy':'مش قادر أنسخ',
      'brain':'مخ', 'planet':'كوكب', 'body':'جسم', 'black hole':'ثقب أسود', 'galaxy':'مجرة', 'picture':'صورة', 'That picture is too flat':'الصورة دي باهتة أوي', 'Try one with clear shapes.':'جرب صورة أشكالها واضحة.',
      'Couldn’t read that picture':'مش قادر أقرا الصورة دي', 'Try a JPG or PNG.':'جرب JPG أو PNG.', '{} things used or added lately':'{} حاجة اتستخدمت أو اتضافت مؤخرًا', 'Nothing used in the last week':'مفيش حاجة اتستخدمت آخر أسبوع',
      'Tap one to read it':'دوس على واحدة تقراها', 'Dots light up here after Atlas uses them.':'النقط بتنوّر هنا بعد ما أطلس يستخدمها.', 'Bars use a square-root scale, so small areas still show.':'الأعمدة بمقياس الجذر التربيعي، فالمناطق الصغيرة بتبان برضه.',
      'Light mode draws fewer dots and a smaller picture, so phones stay smooth.':'الوضع الخفيف بيرسم نقط أقل وصورة أصغر، فالموبايل يفضل سلس.', '{} found':'لقيت {}', 'Nothing found':'مالقيتش حاجة', 'Tap one to jump to it':'دوس على واحدة تروح لها',
      'Try: Slack, seller, course, invoice':'جرب: Slack، بايع، كورس، فاتورة',
      'every day at {}':'كل يوم الساعة {}',
      'on weekdays at {}':'أيام الشغل الساعة {}',
      'every {} at {}':'كل {} الساعة {}',
      'when you start it':'لما تشغله',
      'on its schedule ({})':'على مواعيده ({})',
      'Monday':'الاتنين',
      'Tuesday':'التلات',
      'Wednesday':'الأربع',
      'Thursday':'الخميس',
      'Friday':'الجمعة',
      'Saturday':'السبت',
      'Sunday':'الحد',
      'A standing rule you gave Atlas.':'قاعدة ثابتة إنت اديتها لأطلس.',
      'A fact Atlas keeps about you.':'معلومة أطلس محتفظ بيها عنك.',
      'Something you prefer, saved so Atlas does it your way.':'حاجة بتفضلها، محفوظة عشان أطلس يعملها على طريقتك.',
      'A note about someone in your life or work.':'ملاحظة عن حد في حياتك أو شغلك.',
      'Something Atlas keeps about you.':'حاجة أطلس محتفظ بيها عنك.',
      'In the brain':'في المخ',
      'In Atlas':'في أطلس',
      'Database':'قاعدة البيانات',
      'Came from':'جاية من',
      'License':'الترخيص',
      'area':'منطقة',
      'Memory page':'صفحة الذاكرة',
      'Rules':'القواعد',
      'Facts':'المعلومات',
      'Preferences':'التفضيلات',
      'People':'الناس',
      'Tools':'الأدوات',
      'Skills':'المهارات',
      'Knowledge':'المعرفة',
      'Team page':'صفحة الفريق',
      'Your earlier rules':'قواعدك القديمة',
      'A chat with Atlas':'محادثة مع أطلس',
      'You, on the Memory page':'إنت، من صفحة الذاكرة',
      'Atlas reads all your rules before every answer and follows them in everything it writes.':'أطلس بيقرا كل قواعدك قبل أي رد وبيمشي عليها في كل حاجة بيكتبها.',
      'When a question is close in meaning, Atlas pulls this in and uses it in the answer.':'لما سؤال يبقى قريب في المعنى، أطلس بيجيب دي ويستخدمها في الرد.',
      'A skill: a set method Atlas follows for one kind of request, in {} steps.':'مهارة: طريقة ثابتة أطلس بيمشي عليها لنوع واحد من الطلبات، في {} خطوات.',
      'When you ask something close to this, Atlas picks the skill and follows its steps':'لما تسأل حاجة قريبة من كده، أطلس بيختار المهارة وبيمشي على خطواتها',
      'Its rule':'القاعدة بتاعتها',
      'It is turned off right now.':'هي مقفولة دلوقتي.',
      'One of your agents, a helper that works on its own.':'واحد من وكلاءك، مساعد بيشتغل لوحده.',
      'It runs {}, Cairo time, and posts what it finds on the Team page.':'بيشتغل {} بتوقيت القاهرة، وبينزّل اللي بيلاقيه في صفحة الفريق.',
      'A page in your reference library from {}, saved so Atlas can answer world questions with a source.':'صفحة في مكتبة المراجع من {}، محفوظة عشان أطلس يرد على أسئلة العالم بمصدر.',
      'For general questions, Atlas reads the two closest library pages and names them as its source.':'في الأسئلة العامة، أطلس بيقرا أقرب صفحتين في المكتبة وبيذكرهم كمصدر.',
      'This preview groups the pages; in the portal each one shows by its own name and text.':'المعاينة دي بتجمع الصفحات؛ في البوابة كل صفحة بتظهر باسمها ونصها.',
      'Chat recap':'ملخص محادثة',
      'A short summary of an earlier chat with Atlas.':'ملخص قصير لمحادثة قديمة مع أطلس.',
      'Your own material, written or recorded by you.':'مادة بتاعتك، إنت اللي كتبتها أو سجلتها.',
      'One of your courses, saved in {} parts so Atlas can quote it.':'واحد من كورساتك، محفوظ في {} جزء عشان أطلس يقتبس منه.',
      'A reference page from {}, saved so Atlas can answer world questions with a source.':'صفحة مرجع من {}، محفوظة عشان أطلس يرد على أسئلة العالم بمصدر.',
      'the open web':'الإنترنت المفتوح',
      'A saved note in your knowledge library.':'ملاحظة محفوظة في مكتبة معرفتك.',
      'When a new question matches that chat, Atlas reads this summary so it remembers what you discussed.':'لما سؤال جديد يطابق المحادثة دي، أطلس بيقرا الملخص ده عشان يفتكر اتكلمتوا في إيه.',
      'Atlas checks your own material first and follows it over general advice when a question is close in meaning.':'أطلس بيشوف المادة بتاعتك الأول وبيمشي عليها قبل النصايح العامة لما السؤال يبقى قريب في المعنى.',
      'When you ask about a topic it covers, Atlas reads the closest passages and answers from them.':'لما تسأل عن موضوع بيغطيه، أطلس بيقرا أقرب أجزاء وبيرد منها.',
      'When a question matches, Atlas reads the closest passages and answers from them.':'لما سؤال يطابق، أطلس بيقرا أقرب أجزاء وبيرد منها.',
      'Atlas picks this skill and follows its steps when this comes up':'أطلس بيختار المهارة دي وبيمشي على خطواتها لما ده يحصل', 'Active in the last week.':'اتحرك في آخر أسبوع.', 'Chat recap':'ملخص محادثة',
      'Your starting set, from what Claude knew about you':'مجموعتك الأولى، من اللي Claude كان يعرفه عنك',
      'Where it lives':'مكانه فين',
      'How Atlas uses it':'أطلس بيستخدمه إزاي',
      'Its steps':'خطواتها',
      'First part':'أول جزء',
      'Brain':'المخ',
      'Tidy':'ترتيب', 'Time':'الوقت', 'Search by voice':'دوّر بالصوت', 'Show the brain as it was on':'اعرض المخ زي ما كان يوم', 'Saved twice':'محفوظ مرتين',
      'These say nearly the same thing. Open one to edit or forget it.':'دول بيقولوا تقريبًا نفس الحاجة. افتح واحدة عشان تعدلها أو تنساها.', 'Nothing saved twice.':'مفيش حاجة محفوظة مرتين.',
      'Not used in 60 days':'ما اتستخدمش من 60 يوم', 'Every memory was used or saved in the last 60 days.':'كل الذكريات اتستخدمت أو اتحفظت في آخر 60 يوم.', 'Thin areas':'مناطق خفيفة',
      'Areas with few memories and skills. Teach Atlas about them in a chat.':'مناطق فيها ذكريات ومهارات قليلة. علّم أطلس عنها في محادثة.', 'Every area has at least 5 memories or skills.':'كل منطقة فيها 5 ذكريات أو مهارات على الأقل.',
      'Teach me':'علّمني', 'Everything':'كل حاجة', 'Picture saved':'الصورة اتحفظت','How long the link works':'اللينك يشتغل قد إيه','Link works for 1 hour':'اللينك يشتغل ساعة','Link works for 24 hours':'اللينك يشتغل ٢٤ ساعة','Link works for a week':'اللينك يشتغل أسبوع','Make a link to share':'اعمل لينك للمشاركة','Making the link…':'بيتعمل اللينك…','Link copied':'اللينك اتنسخ','It works until {}. Anyone with the link can see the titles you picked.':'يشتغل لحد {}. أي حد معاه اللينك يقدر يشوف العناوين اللي اخترتها.','Link ready':'اللينك جاهز','Copy it from the box. It works until {}.':'انسخه من الخانة. يشتغل لحد {}.','Couldn’t make the link':'معرفتش أعمل اللينك','Links still open':'لينكات لسه شغالة','until {}':'لحد {}','End now':'اقفله دلوقتي','Try again in a minute.':'جرب تاني بعد دقيقة.','Full screen':'ملء الشاشة','Exit full screen':'اخرج من ملء الشاشة','Exit full screen (Esc)':'اخرج من ملء الشاشة (Esc)','Keep the chat list open':'خلي قايمة المحادثات مفتوحة','Fold the chat list away':'اقفل قايمة المحادثات',
'Your dashboard':'لوحة التحكم بتاعتك','Hide your dashboard':'اخفي لوحة التحكم',
'Your brain':'عقلك','Learning and system':'التعلم والنظام','Back to the classic layout':'ارجع للشكل القديم','Try the new layout':'جرّب الشكل الجديد','Turn off the 3D background':'اقفل الخلفية الثلاثية الأبعاد','Turn on the 3D background':'شغّل الخلفية الثلاثية الأبعاد',
'Layout: try the new layout or go back to the classic one':'الشكل: جرّب الشكل الجديد أو ارجع للقديم','3D background behind Atlas (on or off)':'الخلفية الثلاثية الأبعاد ورا أطلس (تشغيل أو إيقاف)','Helpers, team and tools in one place':'المساعدين والفريق والأدوات في مكان واحد',
'* estimated':'* تقدير','1 memory to keep or forget':'ذكرى واحدة تحتفظ بيها أو تنساها','1 student went quiet this month':'طالب واحد وقف الشهر ده','Add a goal':'ضيف هدف',
'Atlas is not sure about this one. Tap to check it once.':'أطلس مش متأكد من دي. اضغط علشان تراجعها مرة واحدة.','Atlas only drafts. Nothing is sent to a student.':'أطلس بيكتب مسودة بس. مفيش حاجة بتتبعت لأي طالب.',
'Backup restore test':'اختبار استرجاع النسخة الاحتياطية','Client search':'البحث عن عملاء','Cloudflare units':'وحدات Cloudflare','Course nudges':'تذكير الطلاب','Demo brain visits':'زيارات العقل التجريبي','Draft a nudge':'اكتب مسودة تذكير',
'Fix it':'صلّحها','Fix this memory':'صلّح الذكرى دي','Forget it':'انساها','Free limits':'الحدود المجانية','GitHub minutes':'دقايق GitHub','Goals this week':'أهداف الأسبوع ده','Groq requests':'طلبات Groq','Is this still right?':'لسه ده صح؟',
'Keep stays for 90 days without being asked again. Forget removes it from Atlas.':'احتفظ معناها مش هنسألك عنها تاني لمدة 90 يوم. انسى معناها تتشال من أطلس.','Lessons from your deals':'دروس من صفقاتك',
'No goals here yet.':'مفيش أهداف هنا لسه.','Not used in over two months':'ماتستخدمتش من أكتر من شهرين','Not used once since it was saved a month ago':'ماتستخدمتش ولا مرة من ساعة ما اتحفظت من شهر',
'Old or saved twice. Takes a minute.':'قديمة أو محفوظة مرتين. هتاخد دقيقة.','Only a count per day is kept. Nothing about visitors.':'بيتحفظ عدد كل يوم بس. مفيش أي حاجة عن الزوار.','Own deals':'صفقاتي',
'Percent of each free limit used. A phone alert comes at 75%.':'نسبة المستخدم من كل حد مجاني. هيوصلك تنبيه على الموبايل عند 75%.','Picked up from a chat':'اتاخدت من محادثة',
'Read from your Deal CRM numbers only. Names and addresses stay locked.':'متاخدة من أرقام الـ Deal CRM بس. الأسامي والعناوين فاضلة مقفولة.','Save to memory':'احفظ في الذاكرة','Saved from your notes':'متحفظة من ملاحظاتك',
'Says nearly the same as: {}':'بتقول تقريبًا نفس: {}','Tap for a nudge draft you can read first.':'اضغط علشان مسودة تذكير تقراها الأول.','Tap to save the lessons Atlas should remember.':'اضغط علشان تحفظ الدروس اللي أطلس يفتكرها.',
'Tested in a separate copy. Your live data was not touched. Runs on the 2nd of each month.':'اتجرب على نسخة منفصلة. بياناتك الحقيقية ماتلمستش. بيشتغل يوم 2 كل شهر.','The restore test on {} found a problem':'اختبار الاسترجاع يوم {} لقى مشكلة',
'This week, from your portal. Tap to see your goals.':'الأسبوع ده، من البورتال بتاعك. اضغط علشان تشوف أهدافك.','Weekly brain clean-up':'تنظيف العقل الأسبوعي','Weekly target for {}':'الهدف الأسبوعي لـ {}',
'Weeks start on Saturday. Dials come from your dial log, applications from your job log, course steps from your goal steps.':'الأسبوع بيبدأ يوم السبت. المكالمات من سجل المكالمات، والتقديمات من سجل الشغل، وخطوات الكورسات من خطوات أهدافك.',
'Yes, keep it':'أيوه، خليها','Your backup restored cleanly on {}':'النسخة الاحتياطية اترجعت سليمة يوم {}','applications sent':'تقديمات اتبعتت','course steps done':'خطوات كورسات خلصت','dials logged':'مكالمات متسجلة',
'stopped at {}':'وقف عند {}','{} memories to keep or forget':'{} ذكريات تحتفظ بيها أو تنساها','{} of {} files match':'{} من {} ملف مطابقين','{} students went quiet this month':'{} طلاب وقفوا الشهر ده','{} tables':'{} جدول',
'{} visits this week, {} in all':'{} زيارة الأسبوع ده، {} في المجموع','Kept':'اتحفظت','Forgotten':'اتنست','Confidence: {}':'الثقة: {}','Check it reads right.':'اتأكد إنها مكتوبة صح.',
'Voice chat: read answers to spoken questions aloud (on or off)':'المحادثة الصوتية: اقرا الردود بصوت عالي لما السؤال يكون بالصوت (تشغيل أو إيقاف)', 'Ask':'اسأل', 'Read-only copy to share':'نسخة للقراءة بس عشان تشاركها', 'Pick the areas to include. Private areas start unticked. The file opens in any browser and holds only names, no links into Atlas.':'اختار المجالات اللي تدخل. المجالات الخاصة بتبدأ من غير علامة. الملف بيفتح في أي متصفح وفيه أسامي بس، من غير روابط لأطلس.', 'Title, for example Our sales playbook':'العنوان، مثلًا دليل المبيعات بتاعنا', 'Save the copy':'احفظ النسخة', 'Pick at least one area':'اختار مجال واحد على الأقل', 'Copy saved':'النسخة اتحفظت', 'It is in your downloads. It goes nowhere unless you send it.':'موجودة في التنزيلات. مش هتروح لأي حد إلا لو انت بعتها.', 'Save a read-only copy to share':'احفظ نسخة للقراءة بس عشان تشاركها', 'Agents that missed their run':'الوكلاء اللي فاتهم ميعادهم', 'Ask Atlas':'اسأل أطلس', 'Type your question in the box, then press Ask Atlas.':'اكتب سؤالك في الخانة وبعدين دوس اسأل أطلس.', 'Atlas is answering…':'أطلس بيرد…', 'Atlas couldn’t answer just now':'أطلس مقدرش يرد دلوقتي', 'Try again, or close the brain to see the chat.':'جرب تاني، أو اقفل المخ عشان تشوف المحادثة.', 'The full answer is in your chat.':'الرد كامل في المحادثة.', 'Atlas answered':'أطلس رد', 'Open the brain':'افتح المخ', 'In Atlas’s memory':'في ذاكرة أطلس', 'From your search':'من البحث', 'Everything Atlas used today':'كل اللي أطلس استخدمه النهارده', 'Atlas hasn’t used any memories today yet':'أطلس لسه ما استخدمش أي ذكرى النهارده', 'Brain: everything Atlas used today':'المخ: كل اللي أطلس استخدمه النهارده', 'Sound when Atlas saves a memory (on or off)':'صوت لما أطلس يحفظ ذكرى (تشغيل أو إيقاف)', 'Ask anything here. As you type, Atlas shows the memories it will most likely use.':'اسأل أي حاجة هنا. وانت بتكتب، أطلس بيوريك الذكريات اللي غالبًا هيستخدمها.', 'This is Atlas. The dots are your memories in their area colours. Tap it to open your brain.':'ده أطلس. النقط هي ذكرياتك بألوان مجالاتها. دوس عليه عشان تفتح المخ.', 'Your brain. The number shows memories that are new this week. Ctrl B opens it from anywhere.':'ده مخك. الرقم بيوري الذكريات الجديدة الأسبوع ده. Ctrl B بيفتحه من أي مكان.', 'Your memory list. Every memory here is a dot in the brain, and you can edit or forget it.':'قايمة ذكرياتك. كل ذكرى هنا نقطة في المخ، وتقدر تعدلها أو تنساها.', 'Each day Atlas shows what it used and learned. Under every answer, coloured dots open the memories it used.':'كل يوم أطلس بيوريك اللي استخدمه واتعلمه. تحت كل رد، النقط الملونة بتفتح الذكريات اللي استخدمها.', 'Atlas tour':'جولة أطلس', 'Skip':'تخطي', 'Next':'التالي', 'Done':'تم', 'Take the Atlas tour':'خد جولة في أطلس', 'Memories this answer used':'الذكريات اللي الرد ده استخدمها', 'Atlas will likely use':'أطلس غالبًا هيستخدم', '{} new memories this week':'{} ذكرى جديدة الأسبوع ده', 'Yesterday':'امبارح', '{a} answers used {u} memories':'{a} رد استخدموا {u} ذكرى', 'Learned 1 new thing':'اتعلم حاجة جديدة واحدة', 'Learned {} new things':'اتعلم {} حاجات جديدة', 'Read the tour aloud':'اقرا الجولة بصوت عالي', 'Headset view':'عرض النضارة', 'Save a poster to print':'احفظ بوستر للطباعة', 'Atlas brain':'مخ أطلس', 'things Atlas keeps':'حاجة أطلس محتفظ بيها', 'Couldn’t make the poster':'معرفناش نعمل البوستر', 'Try again with Light mode off.':'جرب تاني والوضع الخفيف مقفول.', 'Poster saved':'البوستر اتحفظ', 'It is in your downloads, sized to print. Any print shop can print it.':'موجود في التنزيلات بمقاس الطباعة. أي مطبعة تقدر تطبعه.', 'Teach Atlas how I write (paste a few of your messages)':'علّم أطلس طريقة كتابتي (الصق كام رسالة من رسايلك)', 'It is in your downloads.':'هتلاقيها في التنزيلات.', 'Saved views':'العروض المحفوظة', 'Remove':'شيل',
      'Save this view':'احفظ العرض ده', 'Save a picture':'احفظ صورة', 'Here is what you should know about my {} work, so you can help me better: ':'ده اللي لازم تعرفه عن شغلي في {} عشان تساعدني أحسن: ',
      'Picked up from a chat. Check it reads right.':'اتاخدت من محادثة. اتأكد إنها مكتوبة صح.', 'Stated by you.':'إنت اللي قلتها.', 'Changed':'اتغيرت', 'Open the chat it came from':'افتح المحادثة اللي جت منها',
      'Chat':'محادثة', 'People in it':'الناس اللي فيها', 'Always use':'استخدمها دايمًا', 'Always use it, like a rule':'استخدمها دايمًا زي القاعدة', 'Rewrite':'أعد الكتابة', 'Ask Atlas to rewrite it more clearly':'خلي أطلس يكتبها أوضح',
      'Arabic':'عربي', 'Show it in Arabic':'اعرضها بالعربي', 'Copy for AI':'انسخ لأي ذكاء اصطناعي', 'Context about me (from my assistant Atlas)':'معلومات عني (من مساعدي أطلس)', 'Full screen reading':'قراءة على الشاشة كلها',
      'Put each memory on its own line to split it into several.':'اكتب كل ذكرى في سطر لوحدها عشان تقسمها لأكتر من واحدة.', 'Merge these two':'ادمج الاتنين دول', 'Saving keeps this one with the text below and forgets the other one.':'الحفظ بيخلي دي بالنص اللي تحت وبينسى التانية.',
      'Rewrite this memory more clearly. Keep the meaning and show only the new text:':'أعد كتابة الذكرى دي بشكل أوضح. خلي المعنى زي ما هو واعرض النص الجديد بس:', 'Put this memory in Egyptian Arabic. Show only the Arabic:':'اكتب الذكرى دي بالعامية المصرية. اعرض العربي بس:',
      '{} on time':'{} في معادهم', '{} late':'{} متأخرين', '{} paused':'{} واقفين', 'Your memory':'ذاكرتك', '{} not used yet':'{} لسه ما اتستخدموش', '{} from chats to check':'{} من محادثات محتاجين مراجعة',
      'New this week':'جديد الأسبوع ده', 'Your agents':'الوكلاء بتوعك', 'Rules always on':'قواعد شغالة دايمًا', 'Brain: open You':'المخ: افتح إنت', 'Brain: open Sales':'المخ: افتح المبيعات', 'Brain: open Marketing':'المخ: افتح التسويق',
      'Brain: open Real estate':'المخ: افتح العقارات', 'Brain: open Courses':'المخ: افتح الكورسات', 'Brain: open Work':'المخ: افتح الشغل', 'Brain: open Life':'المخ: افتح الحياة', 'Brain: open World':'المخ: افتح العالم',
      'Export my memory to Word':'صدّر ذاكرتي لملف Word', 'What Atlas remembers':'اللي أطلس فاكره', 'What do you know about…':'تعرف إيه عن…', 'What do you know about':'تعرف إيه عن',
      'Saved copy from {}, no connection':'نسخة محفوظة من {}، من غير إنترنت', 'Tilt to turn':'لف بإمالة الموبايل', 'One hand':'إيد واحدة',
      'Projects':'المشاريع', 'Nothing saved about these projects yet.':'مفيش حاجة محفوظة عن المشاريع دي لسه.', 'Tap one to light up everything Atlas keeps about it.':'دوس على واحد عشان تنور كل اللي أطلس فاكره عنه.', 'ClearPath':'ClearPath', 'Courses':'الكورسات', 'Hire a Team':'Hire a Team', 'My deals':'صفقاتي', 'Portal and Atlas':'البوابة وأطلس', 'SynQara clients':'عملاء SynQara',
      'In answers you rated: {} liked, {} not':'في الردود اللي قيّمتها: {} عجبتك، {} لأ', 'Two memories look saved twice. Tap to tidy.':'فيه ذكرتين شكلهم متسجلين مرتين. دوس عشان ترتب.', '{} pairs look saved twice. Tap to tidy.':'{} أزواج شكلها متسجلة مرتين. دوس عشان ترتب.', 'Keep this finding?':'تحتفظ باللي لقاه؟', 'Tap to save it as a memory. You send it.':'دوس عشان تحفظه كذكرى. إنت اللي هتبعته.', 'Remember this finding from {}:':'افتكر اللي لقاه {}:', 'an agent':'وكيل',
      'Sound':'الصوت', 'Wall display':'عرض الحيطة', 'Ramadan Kareem':'رمضان كريم', 'Happy New Year':'سنة سعيدة', 'Atlas starts the year with {} things in its brain.':'أطلس بيبدأ السنة وفي مخه {} حاجة.',
      '1 thing changed since your last visit':'حاجة واحدة اتغيرت من آخر زيارة', '{} things changed since your last visit':'{} حاجة اتغيرت من آخر زيارة', 'Tap one to read it.':'دوس على واحدة عشان تقراها.',
      '100 memories':'١٠٠ ذكرى', 'First agent report':'أول تقرير من وكيل', '7 day streak':'٧ أيام ورا بعض', 'Badges':'الشارات', 'Earned':'اتكسبت',
      'Brain wall display':'عرض المخ على الحيطة', 'Brain of the week post':'بوست مخ الأسبوع',
      'Draft a short LinkedIn post about what my assistant Atlas learned this week. Keep it general, leave out names, numbers and anything private, and write it in my voice. What it learned:':'اكتبلي بوست قصير على لينكدإن عن اللي مساعدي أطلس اتعلمه الأسبوع ده. خليه عام، من غير أسماء أو أرقام أو أي حاجة خاصة، وبأسلوبي. اللي اتعلمه:',
      '(nothing new this week, so write about how it is set up)':'(مفيش جديد الأسبوع ده، فاكتب عن طريقة إعداده)',
      'Only today':'النهارده بس', '{} things touched today':'{} حاجة اتلمست النهارده', 'New this week':'جديد الأسبوع ده', 'Open one to edit or forget it, or keep them all.':'افتح واحدة عشان تعدلها أو تنساها، أو احتفظ بيهم كلهم.', 'Keep these':'احتفظ بيهم',
      'Teach Atlas from a document':'علّم أطلس من مستند', 'Focus mode':'وضع التركيز', 'Question of the day':'سؤال النهارده', 'Tap to answer. Atlas saves it when you send.':'دوس عشان تجاوب. أطلس هيحفظها لما تبعت.', 'Remember this about me ({}):':'افتكر ده عني ({}):',
      'Read the text I paste below and list the facts and rules about me worth remembering, one per line, each starting with "Remember:". Do not save anything until I say which lines to keep.':'اقرا النص اللي هلزقه تحت وطلّع الحقايق والقواعد عني اللي تستاهل تتفتكر، كل واحدة في سطر وتبدأ بـ "افتكر:". متحفظش حاجة لحد ما أقولك أنهي سطور تفضل.',
      'What does a great workday look like for you?':'يوم الشغل الحلو بالنسبالك شكله إيه؟', 'Which objection do you hear most on calls right now?':'أكتر اعتراض بتسمعه في المكالمات اليومين دول إيه؟', 'Where do your best leads come from these days?':'أحسن العملاء المحتملين بييجوا منين اليومين دول؟', 'Which states or counties are you focused on for deals?':'مركز على أنهي ولايات أو مقاطعات في الصفقات؟',
      'Which lesson do your students ask about the most?':'أنهي درس الطلبة بيسألوا عنه أكتر؟', 'What is the one task you want off your plate this week?':'إيه المهمة اللي نفسك تخلص منها الأسبوع ده؟', 'What is one habit you are trying to keep this month?':'إيه العادة اللي بتحاول تحافظ عليها الشهر ده؟', 'Which topic should Atlas keep up with for you?':'أنهي موضوع عايز أطلس يتابعه علشانك؟',
      'by meaning':'بالمعنى', 'Close in meaning':'قريبة في المعنى', 'Placing memories by meaning…':'بنرتب الذكريات بالمعنى…', 'Reading Atlas’s meaning vectors.':'بنقرا متجهات المعنى بتاعة أطلس.', 'Not enough memories have meaning vectors yet':'لسه مفيش ذكريات كفاية ليها متجهات معنى', 'Atlas adds them as memories are saved.':'أطلس بيضيفها لما الذكريات تتحفظ.',
      '{} memories placed by meaning':'{} ذكرى اترتبت بالمعنى', 'Memories that mean similar things sit close together. Other dots wait around the edge.':'الذكريات اللي معناها قريب بتقعد جنب بعض. باقي النقط بتستنى على الأطراف.',
      'Often used with':'بتتستخدم كتير مع', 'Looking for the last chat about them…':'بندور على آخر شات عنهم…', 'No chat mentions them yet.':'لسه مفيش شات بيذكرهم.', 'Last talked about: {}':'آخر مرة اتكلمنا عنهم: {}',
      'Move to area':'انقل لمنطقة', 'Move to area…':'انقل لمنطقة…', 'Moved. It sits in {} from the next time you open the brain.':'اتنقلت. هتبقى في {} من أول مرة تفتح المخ تاني.',
      'Site':'الموقع', 'Saved from site':'اتحفظ من الموقع', 'Part {} of {}':'جزء {} من {}', 'Part {}':'جزء {}', 'Previous':'اللي قبله', 'Next':'اللي بعده', 'Loading…':'بيحمل…',
      '{} groups. Tap one to light it up.':'{} مجموعات. دوس على واحدة عشان تنورها.', 'Skills':'المهارات',
      'Your picture as a brain':'صورتك على شكل مخ', 'Use it as the picture on Atlas’s Brain button?':'تستخدمها صورة لزرار المخ في أطلس؟', 'Use as Atlas logo':'استخدمها لوجو لأطلس', 'Saved as your Atlas logo':'اتحفظت لوجو لأطلس', 'It shows on the Brain button.':'هتظهر على زرار المخ.', 'Couldn’t save the picture':'معرفناش نحفظ الصورة', 'This browser is out of room for it.':'المتصفح ده مفيهوش مكان ليها.',
      'Next to the chat':'جنب الشات',
      'Leaving out':'سايب برّه', 'skills':'المهارات', 'world pages':'صفحات العالم', 'past chats':'الشاتات القديمة', 'courses':'الكورسات', 'my own notes':'ملاحظاتي',
      'Expired on {}. Atlas no longer uses it.':'انتهت في {}. أطلس مبقاش بيستخدمها.', 'Tags':'الوسوم', 'Remove tag':'شيل الوسم', 'Add a tag, like ClearPath':'ضيف وسم، زي ClearPath', 'Couldn’t save that. Try again in a minute.':'معرفناش نحفظ ده. جرب تاني كمان دقيقة.',
      'Stop using it after':'وقف استخدامها بعد', 'Atlas stops using it after {}.':'أطلس هيبطل يستخدمها بعد {}.', 'No end date.':'من غير تاريخ نهاية.', 'History':'التاريخ', 'No changes saved yet. Changes from Dec 24 2026 on show here.':'لسه مفيش تغييرات محفوظة. التغييرات من ٢٤ ديسمبر ٢٠٢٦ وطالع بتظهر هنا.',
      'Saved':'اتحفظت', 'Edited':'اتعدلت', 'Status changed':'حالتها اتغيرت', 'Type changed':'نوعها اتغير', 'Tags or end date changed':'الوسوم أو تاريخ النهاية اتغيروا', 'was':'كانت', 'Couldn’t load it. Try again in a minute.':'معرفناش نحمله. جرب تاني كمان دقيقة.', 'Every change to this memory with the date':'كل تغيير في الذكرى دي بالتاريخ',
      'Past their end date':'عدّى تاريخ نهايتها', 'Atlas no longer uses these. Open one to give it a new date or forget it.':'أطلس مبقاش بيستخدم دول. افتح واحدة عشان تديها تاريخ جديد أو تنساها.',
      'Atlas brain':'مخ أطلس', 'Course brain':'مخ الكورسات', 'Team brain':'مخ الفريق', 'Client brain':'مخ العملاء', 'everything Atlas keeps':'كل اللي أطلس فاكره', 'what your courses teach':'اللي كورساتك بتعلمه', 'your callers’ scripts and objections':'سكريبتات واعتراضات الكولرز بتوعك', 'what you keep on each client':'اللي محفوظ عن كل عميل',
      'Brains':'العقول', 'Compare':'قارن', 'Each one shows a different set of what you keep, in the same view.':'كل واحد بيعرض جزء مختلف من اللي عندك، في نفس العرض.', 'Compare with a student':'قارن مع طالب', 'Bars show what share of each course the student has opened, next to how much the course brain holds.':'الأشرطة بتوري نسبة كل كورس الطالب فتحها، جنب اللي مخ الكورس فيه.',
      'No student progress saved yet.':'لسه مفيش تقدم طلبة محفوظ.', '{} things here.':'{} حاجة هنا.', '{} things in this brain.':'{} حاجة في المخ ده.', 'What it says':'بيقول إيه', 'In the portal':'في البوابة', 'parts':'أجزاء', 'A passage of {}.':'جزء من {}.', 'A student':'طالب',
      '{} passages from {} courses':'{} جزء من {} كورسات', 'A sample of each course, spread from its first part to its last.':'عينة من كل كورس، من أول جزء لآخر جزء.', 'Other':'تاني', 'A line your callers use.':'جملة الكولرز بتوعك بيستخدموها.', 'Library':'المكتبة', 'Your callers use it at the {} part of a call.':'الكولرز بيستخدموها في جزء {} من المكالمة.', '{} scripts and objection answers':'{} سكريبت ورد على اعتراض',
      'From Atlas’s memories':'من ذكريات أطلس', 'Clients':'العملاء', 'Script':'سكريبت', 'Proposal':'عرض', 'Proposals':'العروض', 'Memory page':'صفحة الذاكرة', '{} things on {} clients':'{} حاجة عن {} عملاء', 'It fills in as you add client notes, scripts and proposals.':'بيتملى لما تضيف ملاحظات وسكريبتات وعروض للعملاء.',
      'Open Course brain':'افتح مخ الكورسات', 'Open Team brain':'افتح مخ الفريق', 'Open Client brain':'افتح مخ العملاء', 'Contact':'جهة اتصال', 'Notes':'ملاحظات', 'Objection':'اعتراض', 'Memory':'ذكرى', 'Status':'الحالة', 'Started':'بدأ', 'Ends':'بينتهي',
      'Video':'فيديو', 'This browser can’t record video':'المتصفح ده مش بيسجل فيديو', 'Try Chrome or Edge on a computer.':'جرب Chrome أو Edge على الكمبيوتر.',
      'Video saved':'الفيديو اتحفظ', 'It is in your downloads. It plays in Chrome, Edge and most phones.':'هتلاقيه في التنزيلات. بيشتغل على Chrome وEdge ومعظم الموبايلات.', 'Atlas’s brain':'مخ أطلس',
      'See in brain':'شوفه في المخ', 'Swipe up for your brain':'اسحب لفوق عشان تشوف المخ', 'What this answer used':'اللي الرد ده استخدمه', 'Your last answer used these':'آخر رد ليك استخدم دول',
      '{} things this answer used':'{} حاجة الرد ده استخدمها', 'Last answers that used it':'آخر ردود استخدمته', 'Looking…':'بندوّر…',
      'No saved answer has used it yet.':'مفيش رد محفوظ استخدمه لسه.', 'Couldn’t load them. Try again in a minute.':'مش قادر أحمّلهم. جرب كمان دقيقة.',
      'Edit this memory':'عدّل الذكرى دي', 'Forgotten. Atlas stops using it in a few seconds.':'اتنسيت. أطلس هيبطل يستخدمها كمان ثواني.', 'Undo':'تراجع',
      'Couldn’t forget it. Try again in a minute.':'مش قادر أنساها. جرب كمان دقيقة.',
      'Atlas is still answering here':'أطلس لسه بيرد هنا',
    }, L.AR));
  })();
  const X = window.AtlasX; if (!X) return;
  const T = (C, s) => C.esc(C.tr(s));
  let busy = null;
  const once = {};
  function script(src){
    if (once[src]) return once[src];
    return (once[src] = new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.async = false; s.onload = ok; s.onerror = () => { delete once[src]; no(new Error('load')); }; document.head.appendChild(s); }));
  }
  function fonts(){
    if (document.getElementById('abFonts')) return;
    const l = document.createElement('link'); l.id = 'abFonts'; l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Space+Grotesk:wght@500;700&display=swap'; document.head.appendChild(l);
  }
  // Supabase hands back 1000 rows at most per call, so the knowledge list comes in pages
  async function all(C, table, cols, order, filter){
    const out = [];
    for (let from = 0; from < 20000; from += 1000) {
      let qy = C.db().from(table).select(cols).order(order).range(from, from + 999);
      if (filter) qy = filter(qy);
      const r = await C.safe(qy);
      if (r.error) throw new Error(r.error.message || 'read');
      out.push(...(r.data || []));
      if (!r.data || r.data.length < 1000) break;
    }
    return out;
  }
  async function load(C){
    const [memories, skills, agents, sources] = await Promise.all([
      all(C, 'assistant_memories', 'id,text,kind,source,chat_id,uses,last_used,created_at,updated_at,tags,expires_on', 'created_at', q => q.eq('status', 'saved')),
      all(C, 'assistant_skills', 'id,slug,name,grp,when_to_use,steps,needs_ok,enabled,uses,last_used,created_at', 'name'),
      all(C, 'assistant_agents', 'id,slug,name,job,status,enabled,runs,last_run,next_run,schedule,created_at', 'sort'),
      all(C, 'assistant_knowledge_sources', 'id,title,kind,tags,parts,license,url,retrieved_on,created_at', 'created_at'),
    ]);
    // idea 25 (Dec 24 2026): which memories the last 400 answers used together
    let pr = null; try { pr = await C.safe(C.db().from('assistant_messages').select('meta').eq('role', 'assistant').not('meta->used', 'is', null).order('created_at', { ascending:false }).limit(400)); } catch (_) {}
    const cnt = new Map(); (pr && pr.data || []).forEach(m => { const ids = [...new Set(((m.meta && m.meta.used) || []).map(u => u && u.id).filter(Boolean))].slice(0, 8).sort(); for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) { const k = ids[i] + '|' + ids[j]; cnt.set(k, (cnt.get(k) || 0) + 1); } });
    const pairs = [...cnt.entries()].filter(e => e[1] >= 2).sort((a, b) => b[1] - a[1]).slice(0, 120).map(([k, n]) => k.split('|').concat(n));
    return { memories, skills, agents, sources, pairs };
  }
  function shade(C, text){
    let d = document.getElementById('abWait');
    if (!text) { if (d) d.remove(); return; }
    if (!d) { d = document.createElement('div'); d.id = 'abWait'; d.style.cssText = 'position:fixed;inset:0;z-index:2147483001;background:#000;color:#cfd5e1;display:flex;align-items:center;justify-content:center;text-align:center;padding:24px;font:500 15px Inter,system-ui,sans-serif'; document.body.appendChild(d); }
    d.innerHTML = '<div>' + text + '</div>';
  }
  // Dec 24 2026 (ideas 21, 24): what the last answer used, so the brain can light those dots when it opens
  let lastUsed = null;
  const usedOf = m => ({ ids:(m.used || []).map(u => u.id).filter(Boolean), names:m.skill && m.skill.name ? [m.skill.name] : [] });
  X.hook('done', (ans, err) => { if (err || !ans) return; const u = usedOf(ans); if (u.ids.length || u.names.length) lastUsed = Object.assign(u, { at:Date.now() }); });
  X.hook('msg', (m, i) => {
    if (m.role !== 'assistant' || m.live) return '';
    const u = usedOf(m); if (!u.ids.length && !u.names.length) return '';
    const C = X.ctx(); return '<button type="button" class="as-link ab-seen" data-abseen="' + i + '">' + (C ? T(C, 'See in brain') : 'See in brain') + '</button>';
  });
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-abseen]'); if (!b) return;
    const C = X.ctx(); const m = C && C.S && C.S.msgs[+b.dataset.abseen]; if (!m) return;
    e.preventDefault(); open({ focus:Object.assign(usedOf(m), { title:C.tr('What this answer used') }) });
  });
  // Dec 24 2026 (idea 41): edits go through the Worker so the memory gets a new meaning vector; a forget deletes the row
  async function editMem(C, it, text, kind){
    const row = await C.api('/memory', { id:it.id, text, kind });
    const x = (C.S.mem || []).find(y => y.id === it.id); if (x) Object.assign(x, row || {}, { text, kind, has_vec:true });
    return row;
  }
  async function addMem(C, text, kind){
    const row = await C.api('/memory', { text, kind });
    if (row && row.id && C.S.mem) C.S.mem.push(row);
    return row;
  }
  async function forgetMem(C, it){
    const r = await C.safe(C.db().from('assistant_memories').delete().eq('id', it.id));
    if (r && r.error) throw new Error(r.error.message || 'forget');
    if (C.S.mem) C.S.mem = C.S.mem.filter(y => y.id !== it.id);
  }
  // idea 44: the last saved answers whose meta lists this memory as used
  // ---------- ideas round 9b (Dec 24 2026): the Atlas page
  // ideas 2, 8, 68: the brain's area colours mark chats and folders by what they are about
  const AREA_COL = { you:'#3dff8f', sales:'#4fb4ff', marketing:'#ff4fa0', deals:'#b06bff', courses:'#3fe0e0', work:'#ffd83d', life:'#ff6a4a', world:'#b8f03a' };
  const AREA_RE = [['sales', /\b(call|calls|script|objection|closer|cold|sales|pitch|dial|lead manager)\b/i], ['marketing', /\b(post|linkedin|copy|marketing|ad|ads|caption|content|email sequence)\b/i], ['deals', /\b(deal|deals|seller|buyer|land|parcel|acre|house|wholesal|comps|fsbo|crm|property)\b/i],
    ['courses', /\b(course|lesson|module|student|quiz|playbook|teach)\b/i], ['work', /\b(terracore|upwork|job|vendor|slack|huddle|report|amina|rhea)\b/i], ['life', /\b(gym|sleep|money|cash|health|travel|trip|home|budget)\b/i], ['world', /\b(news|research|search|what is|how does)\b/i]];
  const areaOf = t => { const hit = AREA_RE.find(([, re]) => re.test(String(t || ''))); return hit ? hit[0] : null; };
  function areaDots(C){ const root = C.el; if (!root || root.dataset.abdots) return; root.dataset.abdots = '1';
    const paint = () => { root.querySelectorAll('.as-chats .as-open:not([data-abarea])').forEach(b => { const a = areaOf(b.textContent); b.dataset.abarea = a || 'none'; if (a) b.style.setProperty('--abdot', AREA_COL[a]); });
      root.querySelectorAll('.as-chats select option:not([data-abarea])').forEach(o => { const a = areaOf(o.textContent); o.dataset.abarea = a || 'none'; if (a) o.style.color = AREA_COL[a]; }); };
    paint(); const mo = new MutationObserver(() => paint()); mo.observe(root, { childList:true, subtree:true }); }
  // idea 9: one accent colour for Atlas and the brain view (Ctrl K, kept in this browser)
  function accentApply(C){ let a = null; try { a = localStorage.getItem('ab-accent'); } catch (_) {} const st = C.el && C.el.closest('.as-stage') || document.querySelector('.as-stage'); if (st && a && /^#[0-9a-f]{6}$/i.test(a)) st.style.setProperty('--acc', a); }
  Object.keys(AREA_COL).forEach(k => X.addCommand({ lab:'Accent colour: ' + ({ you:'green', sales:'blue', marketing:'pink', deals:'purple', courses:'teal', work:'yellow', life:'coral', world:'lime' })[k], group:'Look', run:() => { try { localStorage.setItem('ab-accent', AREA_COL[k]); } catch (_) {} const C = X.ctx(); if (C) accentApply(C); } }));
  X.addCommand({ lab:'Accent colour: default', group:'Look', run:() => { try { localStorage.removeItem('ab-accent'); } catch (_) {} const st = document.querySelector('.as-stage'); if (st) st.style.removeProperty('--acc'); } });
  // idea 71: quick switches leave parts of what Atlas knows out of the next answers
  const OFFS = [['skills', 'skills'], ['world', 'world pages'], ['chats', 'past chats'], ['courses', 'courses'], ['own', 'my own notes']];
  const offList = () => { try { return JSON.parse(localStorage.getItem('ab-off') || '[]').filter(k => OFFS.some(o => o[0] === k)); } catch (_) { return []; } };
  window.AtlasOff = () => { const l = offList(); return l.length ? l : undefined; };
  function offStrip(C){ const box = C.el && C.el.querySelector('form.as-comp'); if (!C.el) return; let d = C.el.querySelector('#abOff'); const l = offList();
    if (!l.length) { if (d) d.remove(); return; } if (!d) { d = document.createElement('div'); d.id = 'abOff'; (box || C.el).appendChild(d); if (box && getComputedStyle(box).position === 'static') box.style.position = 'relative'; }
    d.innerHTML = '<span>' + T(C, 'Leaving out') + ':</span>' + l.map(k => '<button type="button" data-aboff="' + k + '">' + T(C, (OFFS.find(o => o[0] === k) || [k, k])[1]) + ' ×</button>').join(''); }
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-aboff]'); if (!b) return; const l = offList().filter(k => k !== b.dataset.aboff); try { localStorage.setItem('ab-off', JSON.stringify(l)); } catch (_) {} const C = X.ctx(); if (C) offStrip(C); });
  OFFS.forEach(([k, n]) => X.addCommand({ lab:'Leave out ' + n + ' (on or off)', group:'Atlas', run:() => { const l = offList(), i = l.indexOf(k); if (i >= 0) l.splice(i, 1); else l.push(k); try { localStorage.setItem('ab-off', JSON.stringify(l)); } catch (_) {} const C = X.ctx(); if (C) offStrip(C); } }));
  // idea 90: on a phone, hold the mic to talk and let go to send; the Atlas core glows while it listens
  function holdToAsk(C){ const mic = C.el && C.el.querySelector('.as-mic[data-act=mic]'); if (!mic || mic.dataset.abhold || !matchMedia('(pointer:coarse)').matches) return; mic.dataset.abhold = '1'; let t = null, held = false;
    mic.addEventListener('pointerdown', () => { held = false; t = setTimeout(() => { held = true; if (navigator.vibrate) try { navigator.vibrate(12); } catch (_) {} mic.click(); C.el.classList.add('ab-listen'); }, 380); });
    const up = () => { clearTimeout(t); if (held) { held = false; C.el.classList.remove('ab-listen'); setTimeout(() => { if (mic.getAttribute('aria-pressed') === 'true') mic.click(); }, 60); } };
    mic.addEventListener('pointerup', up); mic.addEventListener('pointercancel', up); mic.addEventListener('contextmenu', e => e.preventDefault());
    mic.addEventListener('click', e => { if (held) { e.stopImmediatePropagation(); e.preventDefault(); } }, true); }
  // ---------- ideas 102 to 105 (Dec 24 2026): other brains in the same view, read from the portal's own tables
  const BRAINS = [['atlas', 'Atlas brain', 'everything Atlas keeps'], ['course', 'Course brain', 'what your courses teach'], ['team', 'Team brain', 'your callers’ scripts and objections'], ['clients', 'Client brain', 'what you keep on each client']];
  function switchBrain(id){ const live = window.AtlasBrain && window.AtlasBrain.live; if (live) live.close(); busy = null; setTimeout(() => open({ brain:id }), 60); }
  const SLOT = ['you', 'sales', 'marketing', 'deals', 'courses', 'work', 'life', 'world'];
  const firstLine = t => { const l = String(t || '').split('\n').map(x => x.replace(/^#+\s*/, '').trim()).find(x => x.length > 3) || ''; return l.length > 90 ? l.slice(0, 89).trim() + '…' : l; };
  const COURSE_KEY = [[/acq/i, /acquisition/i], [/own/i, /owner financ/i], [/psy/i, /psychology/i], [/mkt|market/i, /marketing/i], [/dsp|dispo/i, /disposition/i], [/hts/i, /\bhts\b/i], [/cold/i, /cold call/i], [/lead|list/i, /lead list/i]];
  function modulesOpened(data){ const seen = new Set(); let all = 0;
    if (data && data.m && typeof data.m === 'object') { const ks = Object.keys(data.m); all = ks.length; ks.forEach(k => { const v = data.m[k] || {}; if (v.seen || (v.parts && Object.keys(v.parts).length) || (v.quiz && v.quiz.tries)) seen.add(k); }); }
    if (data && data.kv && typeof data.kv === 'object') Object.keys(data.kv).forEach(k => { const m = /:m(\d+)[:.]/.exec(k) || /#\/m(\d+)/.exec(String(data.kv[k])); if (m) seen.add('m' + m[1]); });
    if (!all) all = Math.max(seen.size, ...[...seen].map(k => +k.replace(/\D/g, '') + 1), 1);
    return Math.round(Math.min(1, seen.size / all) * 100); }
  const BUILD = {
    // idea 102: one area per course, one dot per passage (about 110 a course, spread from start to end)
    async course(C){ const db = C.db();
      const sr = await C.safe(db.from('assistant_knowledge_sources').select('id,title,parts,created_at').eq('kind', 'course').order('title').limit(8)); if (sr.error) throw new Error('read');
      const src = sr.data || [], items = [], areas = SLOT.map((_, i) => src[i] ? [src[i].title.replace(/\s+course\b/i, ''), (src[i].parts || 0).toLocaleString() + ' ' + C.tr('parts')] : ['–', '']);
      await Promise.all(src.map(async (so, k) => { const n = +so.parts || 0, step = Math.max(1, Math.ceil(n / 110)), list = []; for (let i = 0; i < n; i += step) list.push(i);
        const r = await C.safe(db.from('assistant_knowledge').select('part,text,created_at').eq('source_id', so.id).in('part', list.length ? list : [0]).order('part')); (r.data || []).forEach(x => items.push({ area:SLOT[k], id:'kp-' + so.id + '-' + x.part, title:firstLine(x.text) || so.title, text:String(x.text || '').slice(0, 900), tag:'Part ' + (x.part + 1), what:C.tr('A passage of {}.').replace('{}', so.title), place:C.tr('Courses') + ', ' + so.title, db:'assistant_knowledge', how:C.tr('When you ask about a topic it covers, Atlas reads the closest passages and answers from them.'), saved:Date.parse(x.created_at) || 0 })); }));
      // idea 105: each student's opened modules per course, next to the course brain
      let compare = []; const lp = await C.safe(db.from('learn_progress').select('user_id,course,data')), pr = await C.safe(db.from('profiles').select('user_id,display_name'));
      if (!lp.error && lp.data && lp.data.length) { const nm = {}; (pr.data || []).forEach(x => { nm[x.user_id] = x.display_name; }); const by = {};
        lp.data.forEach(x => { const k = src.findIndex(so => { const m = COURSE_KEY.find(([a]) => a.test(x.course)); return m && m[1].test(so.title); }); if (k < 0) return; const u = by[x.user_id] || (by[x.user_id] = { name:nm[x.user_id] || C.tr('A student'), by:{} }); u.by[k] = Math.max(u.by[k] || 0, modulesOpened(x.data)); });
        compare = Object.values(by).map(u => { const v = Object.values(u.by); return Object.assign(u, { total:v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : 0 }); }); }
      return { id:'course', name:C.tr('Course brain'), sub:C.tr('{} passages from {} courses').replace('{}', items.length.toLocaleString()).replace('{}', src.length), areas, items, compare, note:C.tr('A sample of each course, spread from its first part to its last.') }; },
    // idea 104: the shared call library, one area per stage of the call
    async team(C){ const r = await C.safe(C.db().from('library_entries').select('id,kind,section,title,body,why,updated_at,active').order('sort')); if (r.error) throw new Error('read');
      const rows = (r.data || []).filter(x => x.active !== false), secs = [...new Set(rows.map(x => x.section || C.tr('Other')))].slice(0, 8);
      const areas = SLOT.map((_, i) => secs[i] ? [secs[i], ''] : ['–', '']);
      const items = rows.map(x => { const k = Math.max(0, secs.indexOf(x.section || C.tr('Other'))); return { area:SLOT[k], id:'lib-' + x.id, title:String(x.title || ''), text:String(x.body || ''), tag:x.kind === 'objection' ? 'Objection' : 'Script', what:x.why ? String(x.why) : C.tr('A line your callers use.'), how:C.tr('Your callers use it at the {} part of a call.').replace('{}', x.section || C.tr('Other')), place:C.tr('Library'), db:'library_entries', saved:Date.parse(x.updated_at) || 0 }; });
      return { id:'team', name:C.tr('Team brain'), sub:C.tr('{} scripts and objection answers').replace('{}', items.length), areas, items }; },
    // idea 103: what you keep on each client, from the client pages and Atlas's memories (TerraCore left out for now)
    async clients(C){ const db = C.db(); const [co, de, sc, pp, me] = await Promise.all([C.safe(db.from('companies').select('id,name')), C.safe(db.from('client_details').select('company_id,status,contact_name,contact_role,niche,notes,start_date,end_date,updated_at')),
        C.safe(db.from('client_script').select('company_id,title,body,status,created_at')), C.safe(db.from('client_proposals').select('company_id,title,status,created_at')), C.safe(db.from('assistant_memories').select('id,text,created_at').eq('status', 'saved'))]);
      const cos = (co.data || []).filter(x => !/terracore/i.test(x.name || '')).slice(0, 7), items = [], areas = SLOT.map((_, i) => cos[i] ? [cos[i].name, ''] : i === 7 ? ['SynQara clients', C.tr('From Atlas’s memories')] : ['–', '']);
      cos.forEach((c, k) => { const a = SLOT[k], re = new RegExp('\\b' + String(c.name).split(/\s+/)[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i');
        (de.data || []).filter(x => x.company_id === c.id).forEach(x => { if (x.contact_name) items.push({ area:a, id:'cd-' + c.id, title:x.contact_name + (x.contact_role ? ', ' + x.contact_role : ''), text:[x.status, x.niche].filter(Boolean).join(' · '), tag:'Contact', place:C.tr('Clients'), db:'client_details', saved:Date.parse(x.updated_at) || 0, facts:[['Status', x.status || '–'], ['Started', x.start_date || '–'], ['Ends', x.end_date || '–']] }); if (x.notes) items.push({ area:a, id:'cn-' + c.id, title:firstLine(x.notes), text:String(x.notes), tag:'Notes', place:C.tr('Clients'), db:'client_details' }); });
        (sc.data || []).filter(x => x.company_id === c.id).forEach((x, i) => items.push({ area:a, id:'cs-' + c.id + i, title:x.title || C.tr('Script'), text:String(x.body || ''), tag:'Script', place:C.tr('Clients'), db:'client_script', saved:Date.parse(x.created_at) || 0 }));
        (pp.data || []).filter(x => x.company_id === c.id).forEach((x, i) => items.push({ area:a, id:'cp-' + c.id + i, title:x.title || C.tr('Proposal'), text:x.status || '', tag:'Proposal', place:C.tr('Proposals'), db:'client_proposals', saved:Date.parse(x.created_at) || 0 }));
        (me.data || []).filter(x => re.test(x.text)).forEach(x => items.push({ area:a, id:'m-' + x.id, title:x.text, text:x.text, tag:'Memory', place:C.tr('Memory page'), db:'assistant_memories', saved:Date.parse(x.created_at) || 0 })); });
      (me.data || []).filter(x => /synqara|imelda|\bmel\b/i.test(x.text)).forEach(x => items.push({ area:'world', id:'m-' + x.id, title:x.text, text:x.text, tag:'Memory', place:C.tr('Memory page'), db:'assistant_memories', saved:Date.parse(x.created_at) || 0 }));
      return { id:'clients', name:C.tr('Client brain'), sub:C.tr('{} things on {} clients').replace('{}', items.length).replace('{}', cos.length + (items.some(x => x.area === 'world') ? 1 : 0)), areas, items, note:C.tr('It fills in as you add client notes, scripts and proposals.') }; },
  };
  BRAINS.slice(1).forEach(([id, n]) => X.addCommand({ lab:'Open ' + n, group:'Go', run:() => open({ brain:id }) }));
  // ideas 29, 95, 55 (Dec 24 2026)
  async function vectors(C){
    const r = await C.safe(C.db().from('assistant_memories').select('id,embedding').eq('status', 'saved').eq('has_vec', true).limit(400)); if (r.error) throw new Error('read');
    const out = {}; (r.data || []).forEach(x => { try { const v = typeof x.embedding === 'string' ? JSON.parse(x.embedding) : x.embedding; if (Array.isArray(v)) out[x.id] = v; } catch (_) {} }); return out;
  }
  async function lastTalk(C, name){
    const r = await C.safe(C.db().from('assistant_messages').select('chat_id,content,created_at').eq('role', 'user').ilike('content', '%' + name.replace(/[%_,()]/g, ' ') + '%').order('created_at', { ascending:false }).limit(1)); if (r.error) throw new Error('read');
    const x = r.data && r.data[0]; return x ? { chat_id:x.chat_id, content:x.content, at:x.created_at } : null;
  }
  async function partText(C, it, n){
    const r = await C.safe(C.db().from('assistant_knowledge').select('text').eq('source_id', it.id).order('part').range(n - 1, n - 1)); if (r.error) throw new Error('read');
    return r.data && r.data[0] ? String(r.data[0].text || '') : '';
  }
  // idea 110: the picture brain he saved shows on the Brain button
  function logoApply(C){ let u = null; try { u = localStorage.getItem('ab-logo'); } catch (_) {} if (!u || !/^data:image\/png;base64,/.test(u)) return; const root = C && C.el || document;
    root.querySelectorAll('[data-abrail] svg, [data-abrail] img.ab-logo').forEach(n => { const im = document.createElement('img'); im.className = 'ab-logo'; im.alt = ''; im.src = u; n.replaceWith(im); }); }
  async function usedIn(C, it){
    const r = await C.safe(C.db().from('assistant_messages').select('chat_id,content,created_at').eq('role', 'assistant').contains('meta', { used:[{ id:it.id }] }).order('created_at', { ascending:false }).limit(3));
    if (r.error) throw new Error('read');
    return (r.data || []).map(x => ({ chat_id:x.chat_id, content:x.content, at:x.created_at }));
  }
  // idea 94 (Dec 24 2026): thumbs on answers count toward the memories those answers used
  let votes = null;
  async function score(C, it){
    if (!votes) votes = (async () => {
      const f = await C.safe(C.db().from('assistant_feedback').select('message_id,vote').not('message_id', 'is', null).limit(1000)); if (f.error || !f.data || !f.data.length) return {};
      const by = {}; f.data.forEach(x => { by[x.message_id] = x.vote; });
      const m = await C.safe(C.db().from('assistant_messages').select('id,meta').in('id', Object.keys(by).slice(0, 300))); const out = {};
      (m.data || []).forEach(x => ((x.meta && x.meta.used) || []).forEach(u => { if (!u || !u.id) return; const o = out[u.id] || (out[u.id] = { up:0, down:0 }); if (by[x.id] > 0) o.up++; else if (by[x.id] < 0) o.down++; }));
      return out; })().catch(() => ({}));
    return (await votes)[it.id] || null;
  }
  const CACHE = 'ab-cache';
  const cached = () => { try { return JSON.parse(localStorage.getItem(CACHE) || 'null'); } catch (_) { return null; } };
  async function open(o){
    o = o && !(o instanceof Event) ? o : {};
    const C = X.ctx(); if (!C || busy) return;
    busy = true; fonts(); shade(C, T(C, 'Opening your brain view…'));
    try {
      if (o.brain && o.brain !== 'atlas') {
        const [br] = await Promise.all([BUILD[o.brain](C), window.THREE ? null : script('vendor/three/three.min.js?v=1'), window.AtlasBrain ? null : script('atlas-brain.js?v=20')]);
        if (!window.AtlasBrain || !window.THREE) throw new Error('load');
        shade(C);
        window.AtlasBrain.open({ mountIn:(window.AtlasOneMount && window.AtlasOneMount()) || undefined, brain:br, tr:C.tr, sub:br.sub, act:(kind, it) => act(C, kind, it), brains:BRAINS, openBrain:switchBrain, onClose:() => { busy = null; } });
        return;
      }
      // idea 88: the last copy is kept in this browser, so the brain still opens without internet
      const fresh = load(C).then(d => { try { localStorage.setItem(CACHE, JSON.stringify({ at:Date.now(), d })); } catch (_) {} return d; }, e => { const c = cached(); if (c) { c.d.offline = c.at; return c.d; } throw e; });
      const [data] = await Promise.all([fresh, window.THREE ? null : script('vendor/three/three.min.js?v=1'), window.AtlasBrain ? null : script('atlas-brain.js?v=20')]);
      if (!window.AtlasBrain || !window.THREE) throw new Error('load');
      shade(C);
      window.AtlasBrain.open({
        mountIn:(window.AtlasOneMount && window.AtlasOneMount()) || undefined,   // Dec 25: inside the Atlas page in the new layout
        share:p => C.api('/share/make', p), shares:() => C.api('/share/list', {}), stopShare:id => C.api('/share/stop', { id }),   // Dec 26: brain links that end by themselves
        data, tr:C.tr,
        sub:(n => data.offline ? C.tr('Saved copy from {}, no connection').replace('{}', new Date(data.offline).toLocaleString()) + ' · ' + n : C.tr('Live from Atlas · {} things').replace('{}', n))((data.memories.length + data.skills.length + data.agents.length + data.sources.length).toLocaleString()),
        snippet:async it => { const r = await C.safe(C.db().from('assistant_knowledge').select('text').eq('source_id', it.id).order('part').limit(1)); if (r.error) throw new Error('read'); const t = r.data && r.data[0] ? String(r.data[0].text || '') : ''; return t.length > 900 ? t.slice(0, 900).trim() + '…' : t; },
        act:(kind, it) => act(C, kind, it),
        edit:(it, text, kind) => editMem(C, it, text, kind), add:(text, kind) => addMem(C, text, kind), forget:it => forgetMem(C, it), usedIn:it => usedIn(C, it), score:it => score(C, it), conf:it => window.AtlasConf ? window.AtlasConf(it.row || {}) : null,
        area:o.area, panel:o.panel, wall:o.wall, pick:o.pick, ask:askFromBrain, brains:BRAINS, openBrain:switchBrain,
        saveMeta:async (it, o) => { const r = await C.safe(C.db().from('assistant_memories').update(o).eq('id', it.id)); if (r && r.error) throw new Error('save'); const x = (C.S.mem || []).find(y => y.id === it.id); if (x) Object.assign(x, o); },
        history:async it => { const r = await C.safe(C.db().from('assistant_memory_history').select('change,old_text,changed_at').eq('memory_id', it.id).order('changed_at', { ascending:false }).limit(20)); if (r.error) throw new Error('read'); return r.data || []; },
        vectors:() => vectors(C), lastTalk:name => lastTalk(C, name), part:(it, n) => partText(C, it, n), onLogo:() => logoApply(C),
        split:on => document.documentElement.classList.toggle('ab-split', !!on),
        focus:o.focus || (lastUsed && Date.now() - lastUsed.at < 15 * 60e3 ? Object.assign({}, lastUsed, { title:C.tr('Your last answer used these') }) : null),
        onClose:() => { busy = null; },
      });
    } catch (e) {
      busy = null;
      const w = !window.WebGLRenderingContext;
      shade(C, T(C, w ? 'This browser can’t draw 3D, so the brain view can’t open here.' : 'The brain view couldn’t open. Check your connection and try again.') + '<br><br><button type="button" id="abWaitX" style="padding:8px 16px;border-radius:9px;background:#eef1f6;color:#0b0d12;font-weight:600;border:0;cursor:pointer">' + T(C, 'Back to Atlas') + '</button>');
      const b = document.getElementById('abWaitX'); if (b) b.onclick = () => shade(C);
    }
  }
  function act(C, kind, it){
    const live = window.AtlasBrain && window.AtlasBrain.live;
    if (live) live.close();
    if (kind === 'memory') {
      C.setView('mem');
      setTimeout(() => { const b = C.panel.querySelector('[data-medit="' + String(it.id).replace(/"/g, '') + '"]'); const li = b && b.closest('li'); if (li) { li.scrollIntoView({ block:'center', behavior:'smooth' }); li.style.outline = '2px solid #7db7ff'; li.style.borderRadius = '10px'; setTimeout(() => { li.style.outline = ''; }, 2600); } }, 80);
    } else if (kind === 'agent') C.setView('team');
    else if (kind === 'chat' && it.chat_id) { C.setView('talk'); C.openChat(it.chat_id); }
    else if (kind === 'teach') { C.setView('talk'); if (C.ask) { C.ask.value = C.tr('Here is what you should know about my {} work, so you can help me better: ').replace('{}', it.area); C.ask.focus(); if (C.grow) C.grow(); } }
    else if (kind === 'rewrite' || kind === 'arabic') {
      C.setView('talk');
      if (C.ask) { C.ask.value = C.tr(kind === 'rewrite' ? 'Rewrite this memory more clearly. Keep the meaning and show only the new text:' : 'Put this memory in Egyptian Arabic. Show only the Arabic:') + ' "' + it.text + '"'; C.ask.focus(); if (C.grow) C.grow(); }
    }
    else if (kind === 'ask') {
      C.setView('talk');
      const lead = it.type === 'memory' ? 'About this rule you keep for me:' : it.type === 'skill' ? 'About your skill' : it.type === 'agent' ? 'About your agent' : 'About this in your knowledge:';
      if (C.ask) { C.ask.value = C.tr(lead) + ' "' + (it.type === 'memory' ? it.text : it.title) + '" '; C.ask.focus(); if (C.grow) C.grow(); }
    }
  }
  window.AtlasBrainOpen = open;

  // ---------------------------------------------------------------- where it opens from
  X.addCommand({ lab:'Brain view: everything Atlas keeps as a 3D brain', group:'Go', run:open });
  // idea 74 (Dec 25 2026): Atlas learns how he writes from messages he pastes, no Gmail link needed. Nothing is sent until he presses Send.
  X.addCommand({ lab:'Teach Atlas how I write (paste a few of your messages)', group:'Atlas', run:() => { const ta = document.querySelector('form.as-comp textarea'); if (!ta) return;
    ta.value = 'Here are a few messages I wrote myself. Learn how I write from them (length, greeting, sign-off, tone, words I use and avoid) and suggest one preference memory for my writing style. Don\'t quote the messages back.\n\n---\n';
    ta.dispatchEvent(new Event('input', { bubbles:true })); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); } });
  X.addHome({ id:'brain', order:3, html:C => '<button type="button" class="ax-hc" data-axhome="brain"><span class="ax-hh">' + T(C, 'Brain view') + '</span><span class="ax-hb">' + T(C, 'See your rules, skills, agents and knowledge as a 3D brain.') + '</span></button>', click:() => open() });
  // Brain in Atlas's own menu, right under Talk (Dec 24 2026). On phones, where the bottom bar has no room, it sits in More.
  const BRAIN_ICON = '<svg viewBox="0 0 24 24"><path d="M9.5 4.5a3 3 0 0 0-3 3 3 3 0 0 0-2 5.2A3.2 3.2 0 0 0 7.5 18a2.5 2.5 0 0 0 4.5 1.3V5.6a2.6 2.6 0 0 0-2.5-1.1z"/>' +
    '<path d="M14.5 4.5a3 3 0 0 1 3 3 3 3 0 0 1 2 5.2 3.2 3.2 0 0 1-3 5.3 2.5 2.5 0 0 1-4.5 1.3V5.6a2.6 2.6 0 0 1 2.5-1.1z"/><path d="M8.5 10.5h1.5M14 10.5h1.5M8.5 14h2M13.5 14h2"/></svg>';
  function railBrain(C){
    const talk = C.el && C.el.querySelector('.as-rail .as-ni[data-act=talk]');
    if (talk && !C.el.querySelector('[data-abrail]')) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'as-ni ab-ni'; b.dataset.abrail = '1';
      b.innerHTML = BRAIN_ICON + '<span>' + T(C, 'Brain') + '</span>'; b.title = C.tr('Brain view: everything Atlas keeps as a 3D brain'); b.onclick = open;
      talk.after(b); logoApply(C);
    }
    const menu = C.el && C.el.querySelector('#asMoreMenu');
    if (menu && !menu.querySelector('[data-abmenu]')) {
      const m = document.createElement('button'); m.type = 'button'; m.className = 'as-mi as-phone'; m.dataset.abmenu = '1';
      m.innerHTML = BRAIN_ICON + '<span>' + T(C, 'Brain view') + '</span>'; m.onclick = () => { menu.hidden = true; open(); };
      menu.prepend(m);
    }
  }
  // idea 81: on a phone, swipe up on the Talk screen (before a chat starts) to open the brain
  function swipeUp(C){
    const band = C.el && C.el.querySelector('.as-coreband'); if (!band || band.dataset.abswipe) return; band.dataset.abswipe = '1';
    let y0 = null, x0 = 0;
    band.addEventListener('touchstart', e => { if (C.stage.classList.contains('has-msgs') || e.touches.length !== 1) { y0 = null; return; } y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; }, { passive:true });
    band.addEventListener('touchend', e => { if (y0 == null) return; const t = e.changedTouches[0], dy = t.clientY - y0, dx = t.clientX - x0; y0 = null; if (dy < -70 && Math.abs(dx) < 60) open(); }, { passive:true });
    const hint = document.createElement('p'); hint.className = 'ab-swipe'; hint.textContent = C.tr('Swipe up for your brain'); band.appendChild(hint);
  }
  X.hook('init', C => { try { railBrain(C); swipeUp(C); } catch (_) {} try { areaDots(C); holdToAsk(C); offStrip(C); accentApply(C); } catch (_) {} try { if (new URLSearchParams(location.search).get('brain') === '1') setTimeout(() => open(), 600); } catch (_) {} });   // idea 87: the home screen shortcut opens the brain
  if (!document.getElementById('abRailCss')) {
    const st = document.createElement('style'); st.id = 'abRailCss';
    st.textContent = '.as-ni.ab-ni svg{fill:none;stroke:currentColor}.as-stage[data-look=brain] .as-ni.ab-ni{color:var(--ink2)}' +
      '.as-stage[data-look=brain] .as-ni.ab-ni svg{stroke:#7DB7FF;filter:drop-shadow(0 0 4px rgba(79,180,255,.55))}' +
      '.ab-swipe{display:none;position:absolute;left:0;right:0;bottom:2px;margin:0;text-align:center;font-size:11.5px;color:var(--mut)}.ab-swipe::before{content:"⌃";display:block;font-size:14px;line-height:1;animation:ab-up 1.8s ease-in-out infinite}@keyframes ab-up{50%{transform:translateY(-4px)}}' +
      '.as-link.ab-seen{margin-inline-start:8px;font-size:12px}.ab-late{color:#ffb547;cursor:pointer;text-decoration:underline dotted}' +
      '.ab-focus .as-rail,.ab-focus .ax-hc,.ab-focus [data-axhome]{display:none!important}' +
      'html.ab-split body{margin-right:50vw}img.ab-logo{width:22px;height:22px;border-radius:6px;object-fit:cover}' +
      '.as-chats .as-open[data-abarea]:not([data-abarea=none])::before{content:"";display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--abdot);margin-inline-end:7px;vertical-align:1px;box-shadow:0 0 6px var(--abdot)}' +
      '#abOff{position:absolute;left:14px;bottom:calc(100% + 6px);display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:12px;color:var(--mut,#8b93a5);z-index:2}#abOff button{font:inherit;padding:3px 9px;border-radius:999px;border:1px solid var(--line2,rgba(255,255,255,.15));background:transparent;color:inherit;cursor:pointer}' +
      '.ab-listen .as-mic{box-shadow:0 0 0 3px rgba(61,255,143,.35),0 0 22px rgba(61,255,143,.55)!important}' +
      '.ab-burst{position:relative;display:inline-block;width:0;height:0}.ab-burst i{position:absolute;width:6px;height:6px;border-radius:50%;animation:ab-burst .9s ease-out forwards}' +
      '.ab-burst i:nth-child(1){background:#3DFF8F;--x:-22px;--y:-14px}.ab-burst i:nth-child(2){background:#4FB4FF;--x:18px;--y:-20px}.ab-burst i:nth-child(3){background:#B06BFF;--x:26px;--y:6px}.ab-burst i:nth-child(4){background:#FF4FA0;--x:-18px;--y:16px}.ab-burst i:nth-child(5){background:#FFD83D;--x:4px;--y:24px}.ab-burst i:nth-child(6){background:#3FE0E0;--x:-4px;--y:-26px}' +
      '@keyframes ab-burst{from{transform:translate(0,0) scale(1);opacity:1}to{transform:translate(var(--x),var(--y)) scale(.3);opacity:0}}' +
      '@media (max-width:600px) and (pointer:coarse){.ab-swipe{display:block}.as-stage.has-msgs .ab-swipe{display:none}}';
    document.head.appendChild(st);
  }
  // ---------------------------------------------------------------- ideas round 4 (Dec 24 2026): the Atlas page
  const H2 = { agents:null, reports:null, at:0 };
  async function homeData(C){
    if (Date.now() - H2.at < 5 * 60e3) return; H2.at = Date.now();
    const db = C.db();
    const [a, r] = await Promise.all([C.safe(db.from('assistant_agents').select('id,name,status,enabled,next_run')),
      C.safe(db.from('assistant_agent_reports').select('title,needs_you,created_at,assistant_agents(name)').gte('created_at', new Date(Date.now() - 2 * 864e5).toISOString()).order('created_at', { ascending:false }).limit(3))]);
    H2.agents = a.error ? [] : a.data || []; H2.reports = r.error ? [] : r.data || [];
    const card = document.querySelector('[data-axhome="abagents"] .ax-hb'); if (card) card.innerHTML = agentBody(C);
  }
  function agentBody(C){
    if (!H2.agents) return T(C, 'Loading…');
    const now = Date.now(), on = H2.agents.filter(x => x.enabled !== false && x.status !== 'paused'), late = on.filter(x => x.next_run && Date.parse(x.next_run) < now - 36e5), paused = H2.agents.filter(x => x.status === 'paused');
    const line = '<span>' + C.esc(C.tr('{} on time').replace('{}', on.length - late.length)) + (late.length ? ' · <b class="ab-late">' + C.esc(C.tr('{} late').replace('{}', late.length)) + '</b>' : '') + (paused.length ? ' · ' + C.esc(C.tr('{} paused').replace('{}', paused.length)) : '') + '</span>';
    return line + (H2.reports || []).map(x => '<span translate="no">' + C.esc((x.assistant_agents && x.assistant_agents.name ? x.assistant_agents.name + ': ' : '') + x.title).slice(0, 90) + '</span>').join('');
  }
  // ideas 65, 66: memory health and what Atlas learned this week
  X.addHome({ id:'abmem', order:4, html:C => {
    const m = C.S && C.S.mem; if (!m) return '';
    const dup = twins(m), unused = m.filter(x => !x.uses).length, chat = m.filter(x => x.source === 'chat').length, week = m.filter(x => Date.parse(x.created_at) > Date.now() - 7 * 864e5).sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
    return '<button type="button" class="ax-hc" data-axhome="abmem"><span class="ax-hh">' + T(C, 'Your memory') + ' <b>' + m.length + '</b></span><span class="ax-hb"><span>' +
      C.esc(C.tr('{} not used yet').replace('{}', unused)) + (chat ? ' · ' + C.esc(C.tr('{} from chats to check').replace('{}', chat)) : '') + '</span>' +
      (dup ? '<span><b class="ab-late">' + C.esc(dup === 1 ? C.tr('Two memories look saved twice. Tap to tidy.') : C.tr('{} pairs look saved twice. Tap to tidy.').replace('{}', dup)) + '</b></span>' : '') +
      (week.length ? '<span>' + T(C, 'New this week') + ':</span>' + week.slice(0, 3).map(x => '<span translate="no">' + C.esc(String(x.text).slice(0, 80)) + '</span>').join('') : '') + '</span></button>'; },
    click:() => open({ panel:'tidy' }) });
  // idea 93 (Dec 24 2026): memories that say nearly the same thing, counted for the card so tidying comes up on its own
  let twinMemo = { n:-1, v:0 };
  function twins(m){
    if (twinMemo.n === m.length) return twinMemo.v;
    const W = t => new Set(String(t || '').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(w => w.length > 2)), ws = m.map(x => W(x.text)); let v = 0;
    for (let i = 0; i < ws.length; i++) for (let j = i + 1; j < ws.length; j++) { const a = ws[i], b = ws[j]; if (a.size < 3 || b.size < 3) continue; let n = 0; a.forEach(w => { if (b.has(w)) n++; }); if (n / (a.size + b.size - n) >= .55) v++; }
    twinMemo = { n:m.length, v }; return v;
  }
  // idea 70 (Dec 24 2026): one question a day so Atlas learns what it is missing; the answer goes in only when he sends it
  const QS = [['You', 'What does a great workday look like for you?'], ['Sales', 'Which objection do you hear most on calls right now?'], ['Marketing', 'Where do your best leads come from these days?'], ['Real estate', 'Which states or counties are you focused on for deals?'],
    ['Courses', 'Which lesson do your students ask about the most?'], ['Work', 'What is the one task you want off your plate this week?'], ['Life', 'What is one habit you are trying to keep this month?'], ['World', 'Which topic should Atlas keep up with for you?']];
  const dayKey = () => new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo' }).format(new Date());
  const qToday = () => QS[Math.floor(Date.parse(dayKey()) / 864e5) % QS.length];
  X.addHome({ id:'abq', order:8, html:C => { if (localStorage.getItem('ab-qday') === dayKey()) return ''; const q = qToday();
    return '<button type="button" class="ax-hc" data-axhome="abq"><span class="ax-hh">' + T(C, 'Question of the day') + '</span><span class="ax-hb"><span>' + T(C, q[1]) + '</span><span>' + T(C, 'Tap to answer. Atlas saves it when you send.') + '</span></span></button>'; },
    click:C => { const q = qToday(); try { localStorage.setItem('ab-qday', dayKey()); } catch (_) {} if (!C.ask) return; C.setView('talk'); C.ask.value = C.tr('Remember this about me ({}):').replace('{}', C.tr(q[0])) + ' ' + C.tr(q[1]) + ' '; C.ask.focus(); if (C.grow) C.grow(); } });
  // idea 98 (Dec 24 2026): the newest agent finding, one tap away from being saved as a memory (he still sends it)
  X.addHome({ id:'abfind', order:7, html:C => { homeData(C).catch(() => {}); const r = (H2.reports || []).find(x => !x.needs_you); if (!r) return '';
    return '<button type="button" class="ax-hc" data-axhome="abfind"><span class="ax-hh">' + T(C, 'Keep this finding?') + '</span><span class="ax-hb"><span translate="no">' + C.esc((r.assistant_agents && r.assistant_agents.name ? r.assistant_agents.name + ': ' : '') + r.title).slice(0, 110) + '</span><span>' + T(C, 'Tap to save it as a memory. You send it.') + '</span></span></button>'; },
    click:C => { const r = (H2.reports || []).find(x => !x.needs_you); if (!r || !C.ask) return; C.setView('talk'); C.ask.value = C.tr('Remember this finding from {}:').replace('{}', r.assistant_agents && r.assistant_agents.name || C.tr('an agent')) + ' ' + r.title; C.ask.focus(); if (C.grow) C.grow(); } });
  // ideas 75, 76: agents on time or late, and their latest reports
  X.addHome({ id:'abagents', order:5, html:C => { homeData(C).catch(() => {}); return '<button type="button" class="ax-hc" data-axhome="abagents"><span class="ax-hh">' + T(C, 'Your agents') + '</span><span class="ax-hb">' + agentBody(C) + '</span></button>'; },
    click:C => C.setView('team') });
  // idea 77: the rules Atlas always follows
  X.addHome({ id:'abrules', order:6, html:C => { const r = (C.S && C.S.mem || []).filter(x => x.kind === 'rule'); if (!r.length) return '';
    return '<button type="button" class="ax-hc" data-axhome="abrules"><span class="ax-hh">' + T(C, 'Rules always on') + ' <b>' + r.length + '</b></span><span class="ax-hb">' + r.slice(0, 3).map(x => '<span translate="no">' + C.esc(String(x.text).slice(0, 80)) + '</span>').join('') + '</span></button>'; },
    click:C => C.setView('mem') });
  // idea 78: open one area of the brain from Ctrl K
  [['you', 'You'], ['sales', 'Sales'], ['marketing', 'Marketing'], ['deals', 'Real estate'], ['courses', 'Courses'], ['work', 'Work'], ['life', 'Life'], ['world', 'World']].forEach(([id, n], k) =>
    X.addCommand({ lab:'Brain: open ' + n, group:'Go', run:() => open({ area:k }) }));
  // idea 80: the whole memory as a Word file
  X.addCommand({ lab:'Export my memory to Word', group:'Go', run:() => { const C = X.ctx(); if (!C || !C.S || !C.S.mem) return;
    const by = { rule:'Rules', fact:'Facts', preference:'Preferences', person:'People' }, e = C.esc;
    const html = '<html><head><meta charset="utf-8"><title>Atlas memory</title></head><body style="font-family:Calibri,Arial,sans-serif"><h1>' + e(C.tr('What Atlas remembers')) + '</h1><p>' + e(new Date().toDateString()) + '</p>' +
      Object.keys(by).map(k => { const l = C.S.mem.filter(x => (x.kind || 'fact') === k); return l.length ? '<h2>' + e(C.tr(by[k])) + ' (' + l.length + ')</h2><ul>' + l.map(x => '<li>' + e(x.text) + '</li>').join('') + '</ul>' : ''; }).join('') + '</body></html>';
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + html], { type:'application/msword' })); a.download = 'atlas-memory-' + new Date().toISOString().slice(0, 10) + '.doc'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); } });
  // idea 72: ask what Atlas knows about someone or something
  // ideas 106, 107 (Dec 24 2026): the brain as a wall display or screensaver; idea 114: a "brain of the week" post he can edit and post himself
  X.addCommand({ lab:'Brain wall display', group:'Go', run:() => open({ wall:true }) });
  X.addCommand({ lab:'Brain of the week post', group:'Go', run:() => { const C = X.ctx(); if (!C || !C.ask) return; const wk = (C.S.mem || []).filter(x => Date.parse(x.created_at) > Date.now() - 7 * 864e5).slice(0, 8);
    C.setView('talk'); C.ask.value = C.tr('Draft a short LinkedIn post about what my assistant Atlas learned this week. Keep it general, leave out names, numbers and anything private, and write it in my voice. What it learned:') + '\n' + (wk.length ? wk.map(x => '- ' + String(x.text).slice(0, 140)).join('\n') : C.tr('(nothing new this week, so write about how it is set up)')); C.ask.focus(); if (C.grow) C.grow(); } });
  // idea 73 (Dec 24 2026): teach Atlas from a document; nothing is saved until he picks the lines
  X.addCommand({ lab:'Teach Atlas from a document', group:'Go', run:() => { const C = X.ctx(); if (!C || !C.ask) return; C.setView('talk'); C.ask.value = C.tr('Read the text I paste below and list the facts and rules about me worth remembering, one per line, each starting with "Remember:". Do not save anything until I say which lines to keep.') + '\n\n'; C.ask.focus(); if (C.grow) C.grow(); } });
  // idea 69: focus mode on a computer, only the chat (Ctrl K again to leave it)
  X.addCommand({ lab:'Focus mode', group:'Go', run:() => { const C = X.ctx(); if (!C || !C.el || matchMedia('(max-width:899px)').matches) return; C.el.classList.toggle('ab-focus'); } });
  X.addCommand({ lab:'What do you know about…', group:'Go', run:() => { const C = X.ctx(); if (!C) return; C.setView('talk'); C.ask.value = C.tr('What do you know about') + ' '; C.ask.focus(); if (C.grow) C.grow(); } });
  // idea 64: a small burst when Atlas saves something you told it
  X.hook('msg', (m) => m.role === 'assistant' && m.note && /^Remembered|^اتفكر|^افتكر/.test(String(m.note)) && !m.abBurst ? (m.abBurst = 1, '<span class="ab-burst" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span>') : '');
  // a button at the top of the Memory page
  X.hook('init', C => {
    const put = () => {
      if (!C.S || C.S.view !== 'mem') return;
      const head = C.panel.querySelector('.as-ph'); if (!head || head.querySelector('[data-abopen]')) return;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'as-btn'; b.dataset.abopen = '1'; b.textContent = C.tr('Brain view'); b.style.marginTop = '8px'; b.onclick = open; head.appendChild(b);
    };
    try { const mo = new MutationObserver(put); mo.observe(C.panel, { childList:true }); } catch (_) {}
    put();
  });
  // ---------------------------------------------------------------- Atlas and the brain as one (Dec 25 2026, ideas 121 to 146)
  const AREA_NAME = { you:'You', sales:'Sales', marketing:'Marketing', deals:'Real estate', courses:'Courses', work:'Work', life:'Life', world:'World' };
  const memArea = x => x && ['rule', 'preference', 'person'].includes(x.kind) ? 'you' : (areaOf(x && x.text) || 'you');
  // idea 121: one set of area colours for the whole Atlas page, the same values the brain uses
  (function(){ const r = document.documentElement; Object.keys(AREA_COL).forEach(k => r.style.setProperty('--a-' + k, AREA_COL[k])); })();
  // idea 127: small dots under an answer, one per memory it used
  X.hook('msg', (m, i) => {
    if (m.role !== 'assistant' || m.live || !m.used || !m.used.length) return '';
    const C = X.ctx(); const esc = C ? C.esc : (s => String(s));
    return '<span class="ab-udots" role="group" aria-label="' + esc(C ? C.tr('Memories this answer used') : 'Memories this answer used') + '">' + m.used.slice(0, 8).map(u => { const k = memArea(u);
      return '<button type="button" class="ab-ud" data-abud="' + esc(String(u.id || '')) + '" data-abmsg="' + i + '" style="--d:' + AREA_COL[k] + '" title="' + esc(String(u.text || '').slice(0, 140)) + '"><span class="sr-only">' + esc(String(u.text || '').slice(0, 140)) + '</span></button>'; }).join('') + '</span>';
  });
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-abud]'); if (!b) return; e.preventDefault();
    const C = X.ctx(); const m = C && C.S && C.S.msgs[+b.dataset.abmsg]; if (!m) return;
    keepSpot(C); open({ focus:Object.assign(usedOf(m), { title:C.tr('What this answer used'), q:prevQuestion(C, +b.dataset.abmsg) }), pick:b.dataset.abud });
  });
  const prevQuestion = (C, i) => { for (let j = i - 1; j >= 0; j--) { const m = C.S.msgs[j]; if (m && m.role === 'user') return String(m.content || '').slice(0, 160); } return ''; };
  // idea 138: going back to chat lands on the same message
  let spot = null;
  function keepSpot(C){ const el = C.el && C.el.querySelector('.as-msgs'); spot = el ? { el, top:el.scrollTop } : null; }
  function backToSpot(){ if (spot && spot.el && spot.el.isConnected) { const s = spot; setTimeout(() => { s.el.scrollTop = s.top; }, 60); } spot = null; }
  // idea 129: while you type, the 3 memories Atlas will most likely use
  function likely(C){
    const ta = C.el && C.el.querySelector('form.as-comp textarea'), form = ta && ta.closest('form'); if (!ta || form.querySelector('#abLikely')) return;
    const box = document.createElement('div'); box.id = 'abLikely'; box.hidden = true; form.appendChild(box);
    const words = t => new Set(String(t || '').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(w => w.length > 3));
    let tm = 0;
    ta.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(() => {
      const q = words(ta.value), mem = (C.S && C.S.mem) || [];
      if (q.size < 2 || !mem.length) { box.hidden = true; return; }
      const top = mem.map(x => { const w = words(x.text); let n = 0; q.forEach(t => { if (w.has(t)) n++; }); return [x, n]; }).filter(o => o[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 3);
      if (!top.length) { box.hidden = true; return; }
      box.innerHTML = '<span>' + C.esc(C.tr('Atlas will likely use')) + '</span>' + top.map(([x]) => '<b style="--d:' + AREA_COL[memArea(x)] + '" translate="no">' + C.esc(String(x.text).slice(0, 46)) + (String(x.text).length > 46 ? '…' : '') + '</b>').join('');
      box.hidden = false; }, 260); });
    form.addEventListener('submit', () => { box.hidden = true; }, true);
  }
  // idea 131: the Brain button shows how many memories are new this week
  function badge(C){
    const b = C.el && C.el.querySelector('[data-abrail]'); if (!b) return;
    const n = ((C.S && C.S.mem) || []).filter(x => x.created_at && Date.now() - Date.parse(x.created_at) < 7 * 864e5).length;
    let s = b.querySelector('.ab-badge'); if (!n) { if (s) s.remove(); return; }
    if (!s) { s = document.createElement('i'); s.className = 'ab-badge'; b.appendChild(s); }
    s.textContent = n > 99 ? '99+' : String(n); b.title = C.tr('{} new memories this week').replace('{}', n);
  }
  // idea 130: a saved memory flies into the Brain button
  function fly(from){
    const C = X.ctx(), to = C && C.el && C.el.querySelector('[data-abrail]'); if (!from || !to || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const a = from.getBoundingClientRect(), z = to.getBoundingClientRect(), d = document.createElement('i'); d.className = 'ab-fly';
    d.style.left = a.left + 'px'; d.style.top = a.top + 'px'; document.body.appendChild(d);
    requestAnimationFrame(() => { d.style.transform = 'translate(' + (z.left + z.width / 2 - a.left) + 'px,' + (z.top + z.height / 2 - a.top) + 'px) scale(.4)'; d.style.opacity = '.2'; });
    setTimeout(() => { d.remove(); to.classList.add('ab-gulp'); setTimeout(() => to.classList.remove('ab-gulp'), 600); badge(C); }, 900);
  }
  // the memory dots and See in brain sit next to Used N memories, so they read as one thing
  function tuck(root){ root.querySelectorAll('.ab-udots:not([data-t])').forEach(d => { d.dataset.t = '1'; const m = d.closest('.as-m'), u = m && m.querySelector('.as-meta .as-used'); if (!u) return; u.after(d); const sb = m.querySelector('.ab-seen'); if (sb) { sb.dataset.t = '1'; d.after(sb); } }); }
  try { new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) { const b = n.matches && n.matches('.ab-burst') ? n : n.querySelector && n.querySelector('.ab-burst'); if (b) fly(b); if (n.querySelector) tuck(n.closest && n.closest('.as-msgs') || n); } }))).observe(document.body, { childList:true, subtree:true }); } catch (_) {}
  // idea 132: Ctrl B opens and closes the brain
  document.addEventListener('keydown', e => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || String(e.key).toLowerCase() !== 'b') return;
    const C = X.ctx(); if (!C || !C.el || !C.el.isConnected) return;
    const live = window.AtlasBrain && window.AtlasBrain.live; e.preventDefault();
    if (live) live.close(); else { keepSpot(C); open(); }
  });
  // idea 133: /brain sales opens the brain on one area
  const AREA_WORD = { you:0, me:0, sales:1, calls:1, marketing:2, posts:2, deals:3, 'real':3, land:3, courses:4, course:4, work:5, job:5, life:6, world:7, research:7 };
  X.hook('intercept', (text, files, C) => {
    const mm = /^\/brain\b\s*(\S*)/i.exec(String(text || '').trim()); if (!mm || files) return false;
    const k = AREA_WORD[mm[1].toLowerCase()]; keepSpot(C); open(k >= 0 ? { area:k } : {}); return true;
  });
  // idea 124: the accent colour picked in Atlas tints the brain too
  function accentBrain(){ const r = document.getElementById('abRoot'); if (!r) return; let c = ''; try { c = AREA_COL[localStorage.getItem('ab-accent')] || ''; } catch (_) {} if (c) r.style.setProperty('--acc', c); else r.style.removeProperty('--acc'); }
  try { new MutationObserver(() => { const r = document.getElementById('abRoot'); if (r && !r.dataset.abacc) { r.dataset.abacc = '1'; accentBrain(); } else if (!r) backToSpot(); }).observe(document.body, { childList:true }); } catch (_) {}
  // idea 141: what Atlas used and learned yesterday
  const Y = { d:null, at:0 };
  async function yday(C){
    if (Date.now() - Y.at < 10 * 60e3) return; Y.at = Date.now();
    const day = new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo' }), today = day.format(new Date()), since = new Date(Date.now() - 8 * 864e5).toISOString();
    const r = await C.safe(C.db().from('assistant_messages').select('role,meta,created_at').eq('role', 'assistant').gte('created_at', since).order('created_at', { ascending:false }).limit(600));
    if (r.error) { Y.d = null; return; }
    const by = {}; (r.data || []).forEach(m => { const k = day.format(new Date(m.created_at)); const o = by[k] || (by[k] = { a:0, ids:new Set() }); o.a++; ((m.meta && m.meta.used) || []).forEach(u => u && u.id && o.ids.add(u.id)); });
    const days = []; for (let i = 7; i >= 1; i--) days.push(day.format(new Date(Date.now() - i * 864e5)));
    const learned = ((C.S && C.S.mem) || []).filter(x => x.created_at && day.format(new Date(x.created_at)) === days[6]).length;
    Y.d = { days:days.map(k => by[k] ? by[k].ids.size : 0), answers:by[days[6]] ? by[days[6]].a : 0, used:by[days[6]] ? by[days[6]].ids.size : 0, learned, today };
    const card = document.querySelector('[data-axhome="abyday"]'); if (card) card.outerHTML = ydayHtml(C);
  }
  function ydayHtml(C){
    if (!Y.d) return '';
    const mx = Math.max(1, ...Y.d.days), bars = Y.d.days.map((v, i) => '<i style="height:' + Math.max(8, Math.round(v / mx * 100)) + '%"' + (i === 6 ? ' class="on"' : '') + '></i>').join('');
    return '<button type="button" class="ax-hc ab-yc" data-axhome="abyday"><span class="ax-hh">' + T(C, 'Yesterday') + '</span><span class="ax-hb"><span>' +
      C.esc(C.tr('{a} answers used {u} memories').replace('{a}', Y.d.answers).replace('{u}', Y.d.used)) + '</span><span>' + C.esc(Y.d.learned === 1 ? C.tr('Learned 1 new thing') : C.tr('Learned {} new things').replace('{}', Y.d.learned)) + '</span>' +
      '<span class="ab-spark" aria-hidden="true">' + bars + '</span></span></button>';
  }
  X.addHome({ id:'abyday', order:4.5, html:C => { yday(C).catch(() => {}); return ydayHtml(C) || '<button type="button" class="ax-hc ab-yc" data-axhome="abyday"><span class="ax-hh">' + T(C, 'Yesterday') + '</span><span class="ax-hb"><span>' + T(C, 'Loading…') + '</span></span></button>'; },
    click:C => { keepSpot(C); open({ panel:'stats' }); } });
  X.hook('init', C => { try { likely(C); setTimeout(() => badge(C), 1500); } catch (_) {} });
  X.hook('done', () => { const C = X.ctx(); if (C) setTimeout(() => badge(C), 400); });
  (function(){
    const st = document.createElement('style'); st.id = 'abOneCss';
    st.textContent =
      // idea 122: home cards with the label on top and two full lines, no cut-off words
      '.ax-hc{grid-template-columns:minmax(0,1fr)!important;gap:6px!important;align-content:start;min-height:96px}.ax-hc>svg{grid-row:auto!important;position:absolute;inset-inline-end:12px;top:12px;opacity:.6}.ax-hc{position:relative}' +
      '.ax-hb>span{white-space:normal!important;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}' +
      '.ax-hc[data-axhome=abmem]{box-shadow:inset 3px 0 0 var(--a-you)}.ax-hc[data-axhome=abagents]{box-shadow:inset 3px 0 0 var(--a-work)}.ax-hc[data-axhome=brain]{box-shadow:inset 3px 0 0 var(--a-sales)}.ax-hc[data-axhome=abrules]{box-shadow:inset 3px 0 0 var(--a-you)}.ax-hc[data-axhome=abyday]{box-shadow:inset 3px 0 0 var(--a-courses)}' +
      '.ab-spark{display:flex!important;align-items:flex-end;gap:3px;height:22px;margin-top:2px;-webkit-line-clamp:unset!important}.ab-spark i{flex:1;max-width:14px;border-radius:2px;background:color-mix(in srgb,var(--a-courses) 45%,transparent)}.ab-spark i.on{background:var(--a-courses);box-shadow:0 0 8px var(--a-courses)}' +
      '.ab-udots{display:inline-flex;gap:5px;align-items:center;margin-inline:2px 4px;vertical-align:middle}.as-meta .ab-seen{margin-inline-start:2px}.ab-ud{width:10px;height:10px;padding:0;border-radius:50%;border:0;background:var(--d);box-shadow:0 0 6px var(--d);cursor:pointer}.ab-ud:hover,.ab-ud:focus-visible{transform:scale(1.5);outline:none}' +
      '#abLikely{position:absolute;inset-inline-end:14px;bottom:calc(100% + 6px);padding:6px 8px;border-radius:12px;background:rgba(8,10,16,.9);border:1px solid rgba(255,255,255,.08);backdrop-filter:blur(8px);display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:flex-end;max-width:70%;font-size:12px;color:var(--mut,#8b93a5);z-index:2;pointer-events:none}#abLikely b{font-weight:500;padding:3px 9px;border-radius:999px;color:var(--ink,#eef1f6);background:color-mix(in srgb,var(--d) 16%,rgba(10,12,18,.85));border:1px solid color-mix(in srgb,var(--d) 50%,transparent)}' +
      '[data-abrail]{position:relative}.ab-badge{position:absolute;top:2px;inset-inline-end:6px;min-width:16px;height:16px;padding:0 4px;border-radius:99px;background:var(--a-you);color:#04140a;font:700 10px/16px Inter,system-ui,sans-serif;font-style:normal;text-align:center}' +
      '.ab-fly{position:fixed;z-index:9999;width:9px;height:9px;border-radius:50%;background:var(--a-you);box-shadow:0 0 12px var(--a-you);transition:transform .85s cubic-bezier(.5,0,.3,1),opacity .85s;pointer-events:none}' +
      '.ab-gulp svg,.ab-gulp img{animation:ab-gulp .6s ease-out}@keyframes ab-gulp{40%{transform:scale(1.35);filter:drop-shadow(0 0 8px var(--a-you))}}' +
      '@media (max-width:700px){#abLikely{max-width:92%;inset-inline-end:8px}.ax-hc{min-height:0}}';
    document.head.appendChild(st);
  })();
  // ---------------------------------------------------------------- Atlas and the brain as one, round 2 (Dec 25 2026)
  // idea 135: Ask Atlas from inside the brain. The question goes through the normal chat; the answer shows in the brain.
  let brainAsk = null;
  function askFromBrain(q){
    const C = X.ctx(); if (!C || !C.ask) return; const f = C.ask.closest('form'); if (!f) return;
    brainAsk = { q, at:Date.now() }; C.ask.value = q; if (C.grow) C.grow(); C.ask.dispatchEvent(new Event('input', { bubbles:true }));
    try { f.requestSubmit(); } catch (_) { const sb = f.querySelector('[type=submit],button.as-send'); if (sb) sb.click(); }
  }
  X.hook('done', (ans, err) => {
    if (!brainAsk || Date.now() - brainAsk.at > 5 * 60e3) return; const C = X.ctx(), live = window.AtlasBrain && window.AtlasBrain.live; brainAsk = null; if (!C || !live) return;
    if (err || !ans) return live.say && live.say(C.tr('Atlas couldn’t answer just now'), C.tr('Try again, or close the brain to see the chat.'));
    const txt = String(ans.content || '').replace(/[#*_>`]/g, '').replace(/\s+/g, ' ').trim(), snip = (txt.length > 300 ? txt.slice(0, 299).trim() + '…' : txt) + ' ' + C.tr('The full answer is in your chat.');
    const u = usedOf(ans);
    if (u.ids.length || u.names.length) live.focus(Object.assign(u, { title:C.tr('Atlas answered'), sub:snip })); else if (live.say) live.say(C.tr('Atlas answered'), snip);
  });
  // idea 123: Atlas's face breathes with star dust in your area colours; tap it to open the brain (the full brain stays on its own tab)
  function dust(C){
    const r = C.el && C.el.querySelector('.as-reactor'); if (!r || r.querySelector('.ab-dust')) return;
    const cv = document.createElement('canvas'); cv.className = 'ab-dust'; cv.setAttribute('aria-hidden', 'true'); r.prepend(cv);
    r.classList.add('ab-tap'); r.title = C.tr('Open the brain'); r.setAttribute('role', 'button'); r.tabIndex = 0;
    const go = e => { if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); keepSpot(C); open(); };
    r.addEventListener('click', go); r.addEventListener('keydown', go);
    const g = cv.getContext('2d'), cols = Object.values(AREA_COL), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const mem = (C.S && C.S.mem) || [], n = Math.max(36, Math.min(90, mem.length * 2 || 48));
    const P = Array.from({ length:n }, (_, i) => ({ a:Math.random() * 6.283, r:.36 + Math.random() * .16, t:(Math.random() - .5) * 1.1, s:.0015 + Math.random() * .003, c:cols[(mem[i % (mem.length || 1)] ? Object.keys(AREA_COL).indexOf(memArea(mem[i % mem.length])) : i) % cols.length], z:Math.random() * .8 + .5 }));
    let w = 0, h = 0, flash = 0, flashCol = null, raf = 0;
    const size = () => { const b = r.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); w = b.width * 1.35; h = b.height * 1.35; cv.width = w * d; cv.height = h * d; g.setTransform(d, 0, 0, d, 0, 0); };
    const stage = r.closest('.as-stage');
    // 30 frames a second, only while the face is on screen; the size is watched instead of measured every frame
    let seen = true, last = 0;
    if (window.IntersectionObserver) new IntersectionObserver(l => { seen = l[l.length - 1].isIntersecting; }).observe(r);
    if (window.ResizeObserver) new ResizeObserver(() => size()).observe(r);
    function frame(t){
      if (!cv.isConnected) return cancelAnimationFrame(raf);
      if (!seen || document.hidden || t - last < 33) { raf = requestAnimationFrame(frame); return; }
      last = t; if (cv.width === 0) size();
      const busy = stage && (stage.dataset.st === 'thinking' || stage.dataset.st === 'talking'), k = busy ? 3.2 : 1;
      g.clearRect(0, 0, w, h); const cx = w / 2, cy = h / 2, R = Math.min(w, h);
      for (const p of P) { if (!still) p.a += p.s * k; const x = cx + Math.cos(p.a) * p.r * R, y = cy + Math.sin(p.a) * p.r * R * .42 + p.t * R * .18 * Math.cos(p.a), front = Math.sin(p.a) > 0;
        g.globalAlpha = (front ? .85 : .35) * (busy ? 1 : .8); g.fillStyle = flash > 0 && flashCol && Math.random() < .5 ? flashCol : p.c; const sz = (front ? 2.2 : 1.3) * p.z * (busy ? 1.25 : 1);
        g.beginPath(); g.arc(x, y, sz, 0, 6.283); g.fill(); }
      if (flash > 0) flash--; g.globalAlpha = 1; raf = requestAnimationFrame(frame);
    }
    size(); raf = requestAnimationFrame(frame);
    X.hook('done', ans => { const u = ans && ans.used; if (u && u.length) { flashCol = AREA_COL[memArea(u[0])]; flash = 50; } });
  }
  // idea 134: chat search also finds memories, rules and agents
  function findMem(C){
    const inp = C.el && C.el.querySelector('#asCFind'); if (!inp || inp.dataset.abmem) return; inp.dataset.abmem = '1';
    const box = document.createElement('div'); box.id = 'abFindMem'; box.hidden = true; inp.closest('.as-cfind').after(box);
    inp.addEventListener('input', () => { const q = inp.value.trim().toLowerCase(); const mem = (C.S && C.S.mem) || [];
      if (q.length < 3) { box.hidden = true; return; }
      const hits = mem.filter(x => String(x.text || '').toLowerCase().includes(q)).slice(0, 5);
      if (!hits.length) { box.hidden = true; return; }
      box.innerHTML = '<p>' + C.esc(C.tr('In Atlas’s memory')) + '</p>' + hits.map(x => '<button type="button" data-abfm="' + C.esc(String(x.id)) + '" style="--d:' + AREA_COL[memArea(x)] + '" translate="no">' + C.esc(String(x.text).slice(0, 80)) + '</button>').join('');
      box.hidden = false; });
    box.addEventListener('click', e => { const b = e.target.closest('[data-abfm]'); if (!b) return; keepSpot(C); open({ focus:{ ids:[b.dataset.abfm], names:[], title:C.tr('From your search') }, pick:b.dataset.abfm }); });
  }
  // idea 139: everything Atlas used today, lit in the brain
  async function usedToday(C){
    const day = new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo' }), today = day.format(new Date());
    const r = await C.safe(C.db().from('assistant_messages').select('meta,created_at').eq('role', 'assistant').gte('created_at', new Date(Date.now() - 864e5 * 1.2).toISOString()).limit(400));
    const ids = new Set(); ((r && r.data) || []).forEach(m => { if (day.format(new Date(m.created_at)) === today) ((m.meta && m.meta.used) || []).forEach(u => u && u.id && ids.add(u.id)); });
    keepSpot(C); open({ focus:{ ids:[...ids], names:[], title:ids.size ? C.tr('Everything Atlas used today') : C.tr('Atlas hasn’t used any memories today yet') } });
  }
  X.addCommand({ lab:'Brain: everything Atlas used today', group:'Go', run:() => { const C = X.ctx(); if (C) usedToday(C).catch(() => {}); } });
  // idea 145: a soft sound when a memory is saved, off unless turned on
  const chimeOn = () => { try { return localStorage.getItem('ab-chime') === '1'; } catch (_) { return false; } };
  let actx2 = null;
  function chime(){ if (!chimeOn()) return; try { actx2 = actx2 || new (window.AudioContext || window.webkitAudioContext)(); let t = actx2.currentTime + .01; for (const f of [784, 1175]) { const o = actx2.createOscillator(), gg = actx2.createGain(); o.type = 'sine'; o.frequency.value = f; gg.gain.setValueAtTime(.0001, t); gg.gain.exponentialRampToValueAtTime(.05, t + .02); gg.gain.exponentialRampToValueAtTime(.0001, t + .35); o.connect(gg).connect(actx2.destination); o.start(t); o.stop(t + .4); t += .09; } } catch (_) {} }
  X.addCommand({ lab:'Sound when Atlas saves a memory (on or off)', group:'Look', run:() => { try { localStorage.setItem('ab-chime', chimeOn() ? '0' : '1'); } catch (_) {} if (chimeOn()) chime(); } });
  try { new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1 && (n.matches && n.matches('.ab-burst') || n.querySelector && n.querySelector('.ab-burst'))) chime(); }))).observe(document.body, { childList:true, subtree:true }); } catch (_) {}
  // idea 144: a 5-step tour across chat, memories and the brain
  function tour(C){
    const steps = [['form.as-comp textarea', 'Ask anything here. As you type, Atlas shows the memories it will most likely use.'],
      ['.as-reactor', 'This is Atlas. The dots are your memories in their area colours. Tap it to open your brain.'],
      ['[data-abrail]', 'Your brain. The number shows memories that are new this week. Ctrl B opens it from anywhere.'],
      ['.as-rail .as-ni[data-act=mem], .ax-hc[data-axhome=abmem]', 'Your memory list. Every memory here is a dot in the brain, and you can edit or forget it.'],
      ['.ax-hc[data-axhome=abyday], .ax-home', 'Each day Atlas shows what it used and learned. Under every answer, coloured dots open the memories it used.']];
    let i = 0; const ov = document.createElement('div'); ov.id = 'abTour'; document.body.appendChild(ov);
    const end = () => { ov.remove(); window.removeEventListener('resize', draw); try { localStorage.setItem('ab-toured', '1'); } catch (_) {} };
    function draw(){ const [sel, txt] = steps[i], t = sel.split(',').map(s => C.el.querySelector(s.trim())).find(Boolean); const b = t ? t.getBoundingClientRect() : { left:innerWidth / 2 - 100, top:innerHeight / 2 - 40, width:200, height:80 };
      ov.innerHTML = '<div class="ab-tring" style="left:' + (b.left - 6) + 'px;top:' + (b.top - 6) + 'px;width:' + (b.width + 12) + 'px;height:' + (b.height + 12) + 'px"></div>' +
        '<div class="ab-tbox" role="dialog" aria-label="' + C.esc(C.tr('Atlas tour')) + '"><b>' + (i + 1) + ' / ' + steps.length + '</b><p>' + C.esc(C.tr(txt)) + '</p><div><button type="button" data-t="x">' + C.esc(C.tr('Skip')) + '</button><button type="button" data-t="n" class="on">' + C.esc(C.tr(i < steps.length - 1 ? 'Next' : 'Done')) + '</button></div></div>';
      const box = ov.querySelector('.ab-tbox'), bw = Math.min(320, innerWidth - 24); box.style.width = bw + 'px';
      const below = b.top + b.height + 14 + 140 < innerHeight; box.style.left = Math.max(12, Math.min(innerWidth - bw - 12, b.left + b.width / 2 - bw / 2)) + 'px'; box.style.top = (below ? b.top + b.height + 14 : Math.max(12, b.top - 154)) + 'px';
      ov.querySelector('[data-t=n]').focus(); }
    ov.addEventListener('click', e => { const t = e.target.closest('[data-t]'); if (!t) return; if (t.dataset.t === 'x' || i >= steps.length - 1) return end(); i++; draw(); });
    ov.addEventListener('keydown', e => { if (e.key === 'Escape') end(); });
    window.addEventListener('resize', draw); draw();
  }
  X.addCommand({ lab:'Take the Atlas tour', group:'Atlas', run:() => { const C = X.ctx(); if (C) { C.setView && C.setView('talk'); setTimeout(() => tour(C), 200); } } });
  X.hook('init', C => { try { dust(C); findMem(C); } catch (_) {} });
  (function(){
    const st = document.createElement('style'); st.id = 'abOne2Css';
    st.textContent = '.ab-dust{position:absolute;left:-17.5%;top:-17.5%;width:135%;height:135%;pointer-events:none;z-index:0}.as-reactor.ab-tap{cursor:pointer}.as-reactor.ab-tap:focus-visible{outline:2px solid var(--acc,#7db7ff);outline-offset:6px;border-radius:50%}' +
      '#abFindMem{margin:6px 0 10px;display:grid;gap:4px}#abFindMem p{margin:0 0 2px;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--mut,#8b93a5)}#abFindMem button{text-align:start;padding:7px 10px 7px 22px;border-radius:9px;border:1px solid var(--line2,rgba(255,255,255,.1));background:transparent;color:var(--ink,#eef1f6);font:13px/1.35 inherit;position:relative;cursor:pointer}#abFindMem button::before{content:"";position:absolute;left:9px;top:12px;width:7px;height:7px;border-radius:50%;background:var(--d);box-shadow:0 0 6px var(--d)}' +
      '#abTour{position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,.35)}.ab-tring{position:fixed;border-radius:14px;box-shadow:0 0 0 2px var(--acc,#7db7ff),0 0 0 9999px rgba(0,0,0,.45);transition:all .3s;pointer-events:none}' +
      '.ab-tbox{position:fixed;padding:14px 16px;border-radius:14px;background:#0b0d12;border:1px solid rgba(255,255,255,.14);color:#eef1f6;font:14px/1.5 Inter,system-ui,sans-serif;box-shadow:0 18px 50px rgba(0,0,0,.5)}.ab-tbox b{font-size:11px;color:#8b93a5}.ab-tbox p{margin:6px 0 12px}.ab-tbox div{display:flex;gap:8px;justify-content:flex-end}.ab-tbox button{padding:7px 14px;border-radius:9px;border:1px solid rgba(255,255,255,.16);background:transparent;color:inherit;font:inherit;cursor:pointer}.ab-tbox button.on{background:#eef1f6;color:#0b0d12;border-color:#eef1f6;font-weight:600}';
    document.head.appendChild(st);
  })();
  // idea 143: tapping "late" on the agents card shows those agents in the brain (they glow amber there)
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-axhome="abagents"] .ab-late'); if (!b || !H2.agents) return; e.preventDefault(); e.stopPropagation();
    const C = X.ctx(); if (!C) return; const now = Date.now(), ids = H2.agents.filter(x => x.enabled !== false && x.status !== 'paused' && x.next_run && Date.parse(x.next_run) < now - 36e5).map(x => x.id).filter(Boolean);
    keepSpot(C); open({ focus:{ ids, names:[], title:C.tr('Agents that missed their run') } }); }, true);
  // ---------- Dec 25 2026, round 4: warm-up, clean-up, deal lessons, course nudges, limits, restore check, goals, voice, confidence
  // Atlas warms its library search when the page opens and when the box gets focus (at most every 5 minutes), so the first word comes sooner
  let warmAt = 0;
  const warm = C => { if (Date.now() - warmAt < 5 * 60e3 || !C || !C.api) return; warmAt = Date.now(); C.api('/warm').catch(() => {}); };
  X.hook('init', () => { const C = X.ctx(); warm(C); const ta = C && C.el && C.el.querySelector('form.as-comp textarea'); if (ta) ta.addEventListener('focus', () => warm(X.ctx())); });
  // the "Atlas will likely use" box goes away once the question is sent, by Enter or by the button
  const hideLikely = () => { const b = document.getElementById('abLikely'); if (b) b.hidden = true; };
  X.hook('send', hideLikely); X.hook('done', hideLikely);

  // a small sheet over the page for lists with buttons (home cards are buttons themselves, so their choices open here)
  function sheet(C, title, body, wire){
    const old = document.getElementById('abSheet'); if (old) old.remove();
    const d = document.createElement('div'); d.id = 'abSheet'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', C.tr(title));
    d.innerHTML = '<div class="ab-sh"><div class="ab-shh"><b>' + C.esc(C.tr(title)) + '</b><button type="button" data-shx aria-label="' + C.esc(C.tr('Close')) + '">×</button></div><div class="ab-shb">' + body + '</div></div>';
    document.body.appendChild(d);
    const close = () => { d.remove(); document.removeEventListener('keydown', esc); };
    const esc = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', esc);
    d.addEventListener('click', e => { if (e.target === d || (e.target.closest && e.target.closest('[data-shx]'))) close(); });
    if (wire) wire(d, close);
    const f = d.querySelector('button'); if (f) f.focus();
    return d;
  }
  const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') || d; } catch (_) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
  const setCard = (id, html) => { const c = document.querySelector('[data-axhome="' + id + '"]'); if (!c) return; if (html == null) { c.hidden = true; return; } c.hidden = false; const b = c.querySelector('.ax-hb'); if (b) b.innerHTML = html; };
  const card = (C, id, title) => '<button type="button" class="ax-hc" data-axhome="' + id + '" hidden><span class="ax-hh">' + T(C, title) + '</span><span class="ax-hb"></span></button>';
  const daysAgo = t => Math.max(0, Math.floor((Date.now() - t) / 864e5));

  // idea (Dec 25): how sure Atlas is about a memory and where it came from
  const SHAKY = /\b(maybe|probably|i think|might|not sure|perhaps|for now|currently|this week|this month)\b/i;
  function confOf(row){
    row = row || {}; const used = +row.uses || 0, upd = Date.parse(row.updated_at || row.created_at || '') || Date.now(), last = Date.parse(row.last_used || '') || 0;
    const src = row.source === 'chat' ? 'Picked up from a chat' : row.source === 'seed' ? 'Saved from your notes' : 'Added by you';
    let lv = 'high';
    if (row.kind !== 'rule') {
      if (row.source === 'chat' && !used) lv = 'low';
      else if (SHAKY.test(row.text || '')) lv = 'low';
      else if (row.expires_on && Date.parse(row.expires_on) - Date.now() < 7 * 864e5) lv = 'low';
      else if (row.source === 'chat' || (Date.now() - upd > 180 * 864e5 && (!last || Date.now() - last > 90 * 864e5))) lv = 'medium';
    }
    return { lv, label:lv === 'high' ? 'High' : lv === 'medium' ? 'Medium' : 'Low', src, day:upd };
  }
  window.AtlasConf = confOf;
  // once per memory: "Is this still right?" for the shakiest one
  X.addHome({ id:'abshaky', order:9, html:C => { setTimeout(() => shakyCard(C), 0); return card(C, 'abshaky', 'Is this still right?'); }, click:C => shakyOpen(C) });
  const shakyPick = C => { const asked = lsGet('ab-asked', {}); return ((C.S && C.S.mem) || []).find(x => !asked[x.id] && confOf(x).lv === 'low'); };
  function shakyCard(C){ const m = shakyPick(C); setCard('abshaky', m ? '<span translate="no">' + C.esc(String(m.text).slice(0, 110)) + '</span><span>' + C.esc(C.tr('Atlas is not sure about this one. Tap to check it once.')) + '</span>' : null); }
  function shakyOpen(C){
    const m = shakyPick(C); if (!m) return; const cf = confOf(m);
    sheet(C, 'Is this still right?', '<p class="ab-shq" translate="no" dir="auto">' + C.esc(m.text) + '</p><p class="ab-shm">' + C.esc(C.tr(cf.src)) + ' · ' + C.esc(new Date(cf.day).toLocaleDateString()) + '</p>' +
      '<div class="ab-sha"><button type="button" data-sh="yes">' + T(C, 'Yes, keep it') + '</button><button type="button" data-sh="fix">' + T(C, 'Fix it') + '</button><button type="button" data-sh="forget" class="ab-danger">' + T(C, 'Forget it') + '</button></div>',
      (d, close) => d.addEventListener('click', async e => { const b = e.target.closest && e.target.closest('[data-sh]'); if (!b) return;
        const asked = lsGet('ab-asked', {}); asked[m.id] = Date.now(); lsSet('ab-asked', asked);
        if (b.dataset.sh === 'yes') { C.safe(C.db().from('assistant_memories').update({ updated_at:new Date().toISOString() }).eq('id', m.id)); m.updated_at = new Date().toISOString(); }
        if (b.dataset.sh === 'forget') { try { await forgetMem(C, m); } catch (_) {} }
        close(); shakyCard(C);
        if (b.dataset.sh === 'fix') open({ focus:{ ids:[m.id], names:[], title:C.tr('Fix this memory') }, pick:m.id }); }));
  }

  // weekly brain clean-up: memories not used in a long time, or saying nearly the same as another, each with Keep or Forget
  let clean = { at:0, list:[] };
  async function cleanLoad(C){
    if (Date.now() - clean.at < 10 * 60e3) return clean.list; clean.at = Date.now();
    const r = await C.safe(C.db().from('assistant_memories').select('id,text,kind,source,uses,last_used,created_at,updated_at').eq('status', 'saved').neq('kind', 'rule').limit(600));
    const m = (r && r.data) || [], kept = lsGet('ab-kept', {}), now = Date.now(), out = [], seen = new Set();
    const ok = x => !(kept[x.id] && now - kept[x.id] < 90 * 864e5);
    const W = t => new Set(String(t || '').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(w => w.length > 2)), ws = m.map(x => W(x.text));
    for (let i = 0; i < m.length; i++) for (let j = i + 1; j < m.length; j++) {
      const a = ws[i], b = ws[j]; if (a.size < 3 || b.size < 3) continue; let n = 0; a.forEach(w => { if (b.has(w)) n++; });
      if (n / (a.size + b.size - n) < .55) continue;
      const newer = Date.parse(m[i].created_at) > Date.parse(m[j].created_at) ? m[i] : m[j], older = newer === m[i] ? m[j] : m[i];
      if (ok(newer) && !seen.has(newer.id)) { seen.add(newer.id); out.push({ x:newer, why:'Says nearly the same as: {}', twin:older.text }); }
    }
    m.forEach(x => { if (seen.has(x.id) || !ok(x)) return; const last = Date.parse(x.last_used || '') || 0, made = Date.parse(x.created_at) || now;
      if (last && now - last > 60 * 864e5) out.push({ x, why:'Not used in over two months' });
      else if (!last && now - made > 30 * 864e5) out.push({ x, why:'Not used once since it was saved a month ago' }); });
    clean.list = out.slice(0, 30); return clean.list;
  }
  X.addHome({ id:'abclean', order:6, html:C => { cleanLoad(C).then(l => setCard('abclean', l.length ? '<span>' + C.esc((l.length === 1 ? C.tr('1 memory to keep or forget') : C.tr('{} memories to keep or forget').replace('{}', l.length))) + '</span><span>' + C.esc(C.tr('Old or saved twice. Takes a minute.')) + '</span>' : null)).catch(() => {}); return card(C, 'abclean', 'Weekly brain clean-up'); },
    click:C => cleanOpen(C) });
  async function cleanOpen(C){
    const l = await cleanLoad(C).catch(() => []); if (!l.length) return;
    const row = (o, k) => '<div class="ab-shr" data-k="' + k + '"><p translate="no" dir="auto">' + C.esc(o.x.text) + '</p><p class="ab-shm">' + C.esc(C.tr(o.why).replace('{}', String(o.twin || '').slice(0, 90))) + '</p>' +
      '<div class="ab-sha"><button type="button" data-cl="keep">' + T(C, 'Keep') + '</button><button type="button" data-cl="forget" class="ab-danger">' + T(C, 'Forget') + '</button></div></div>';
    sheet(C, 'Weekly brain clean-up', '<p class="ab-shm">' + C.esc(C.tr('Keep stays for 90 days without being asked again. Forget removes it from Atlas.')) + '</p>' + l.map(row).join(''),
      d => d.addEventListener('click', async e => { const b = e.target.closest && e.target.closest('[data-cl]'); if (!b) return; const r = b.closest('.ab-shr'), o = l[+r.dataset.k]; b.disabled = true;
        if (b.dataset.cl === 'keep') { const k = lsGet('ab-kept', {}); k[o.x.id] = Date.now(); lsSet('ab-kept', k); }
        else { try { await forgetMem(C, o.x); } catch (_) { b.disabled = false; b.textContent = C.tr('Try again'); return; } }
        r.classList.add('done'); r.querySelector('.ab-sha').innerHTML = '<em>' + C.esc(C.tr(b.dataset.cl === 'keep' ? 'Kept' : 'Forgotten')) + '</em>';
        clean.list = clean.list.filter(y => y !== o); setCard('abclean', clean.list.length ? '<span>' + C.esc(C.tr('{} memories to keep or forget').replace('{}', clean.list.length)) + '</span>' : null); }));
  }

  // deal lessons: what closed and dead deals have in common, read from the CRM's plain columns only (the locked details stay locked)
  async function dealLessons(C){
    const r = await C.safe(C.db().from('deals').select('kind,state,county,stage,result,profit,sold,closed_on,created_at').limit(1000));
    const d = (r && r.data) || [];
    const won = d.filter(x => /closed|won|sold|funded/i.test((x.result || '') + ' ' + (x.stage || '')) || +x.profit > 0);
    const dead = d.filter(x => won.indexOf(x) < 0 && /dead|lost|no deal|cancel|passed/i.test((x.result || '') + ' ' + (x.stage || '')));
    const out = [], top = (l, f) => { const c = {}; l.forEach(x => { const v = f(x); if (v) c[v] = (c[v] || 0) + 1; }); const e = Object.entries(c).sort((a, b) => b[1] - a[1])[0]; return e && e[1] > 1 ? e : null; };
    if (won.length) {
      const p = won.filter(x => +x.profit > 0), avg = p.length ? Math.round(p.reduce((n, x) => n + +x.profit, 0) / p.length) : 0;
      const days = won.filter(x => x.closed_on && x.created_at).map(x => daysAgo(Date.parse(x.created_at)) - daysAgo(Date.parse(x.closed_on)));
      out.push('Closed deals so far: ' + won.length + (avg ? ', about $' + avg.toLocaleString('en-US') + ' profit each' : '') + (days.length ? ', about ' + Math.round(days.reduce((a, b) => a + b, 0) / days.length) + ' days from lead to close' : '') + '.');
      const st = top(won, x => x.state); if (st) out.push('Most closed deals are in ' + st[0] + ' (' + st[1] + ' of ' + won.length + ').');
      const k = top(won, x => x.kind); if (k) out.push('Most closed deals are ' + k[0] + ' deals (' + k[1] + ' of ' + won.length + ').');
    }
    if (dead.length) {
      const sg = top(dead, x => x.stage); out.push('Dead deals so far: ' + dead.length + (sg ? ', most often at the ' + sg[0] + ' stage' : '') + '.');
      const st = top(dead, x => x.state); if (st) out.push('Most dead deals were in ' + st[0] + ' (' + st[1] + ' of ' + dead.length + ').');
    }
    const have = new Set(((C.S && C.S.mem) || []).map(x => String(x.text).toLowerCase())), skipped = lsGet('ab-dskip', {});
    return out.filter(t => !have.has(t.toLowerCase()) && !skipped[t]);
  }
  X.addHome({ id:'abdeals', order:10, html:C => { dealLessons(C).then(l => setCard('abdeals', l.length ? '<span>' + C.esc(l[0]) + '</span><span>' + C.esc(C.tr('Tap to save the lessons Atlas should remember.')) + '</span>' : null)).catch(() => {}); return card(C, 'abdeals', 'Lessons from your deals'); },
    click:async C => { const l = await dealLessons(C).catch(() => []); if (!l.length) return;
      sheet(C, 'Lessons from your deals', '<p class="ab-shm">' + C.esc(C.tr('Read from your Deal CRM numbers only. Names and addresses stay locked.')) + '</p>' + l.map((t, k) => '<div class="ab-shr" data-k="' + k + '"><p>' + C.esc(C.tr(t)) + '</p><div class="ab-sha"><button type="button" data-dl="save">' + T(C, 'Save to memory') + '</button><button type="button" data-dl="skip">' + T(C, 'Skip') + '</button></div></div>').join(''),
        d => d.addEventListener('click', async e => { const b = e.target.closest && e.target.closest('[data-dl]'); if (!b) return; const r = b.closest('.ab-shr'), t = l[+r.dataset.k]; b.disabled = true;
          if (b.dataset.dl === 'save') { try { await addMem(C, t, 'fact'); } catch (_) { b.disabled = false; b.textContent = C.tr('Try again'); return; } } else { const s = lsGet('ab-dskip', {}); s[t] = 1; lsSet('ab-dskip', s); }
          r.classList.add('done'); r.querySelector('.ab-sha').innerHTML = '<em>' + C.esc(C.tr(b.dataset.dl === 'save' ? 'Saved' : 'Skipped')) + '</em>'; })); } });

  // course nudges: students who went quiet; "Draft a nudge" puts a request in the box for him to read. Nothing goes to a student.
  const COURSE_NAME = { 'acq-ink':'Acquisitions Playbook', dsp1:'Dispositions', mkt2:'Marketing', own1:'Own Business', psy:'Psychology and Coaching', hts:'High-Ticket Sales' };
  async function quiet(C){
    const me = await Promise.resolve().then(() => C.db().auth.getUser()).then(r => r.data && r.data.user && r.data.user.id).catch(() => null);
    const r = await C.safe(C.db().from('learn_progress').select('user_id,course,data,updated_at').lt('updated_at', new Date(Date.now() - 7 * 864e5).toISOString()).gt('updated_at', new Date(Date.now() - 60 * 864e5).toISOString()).limit(300));
    const done = lsGet('ab-nudged', {});
    return ((r && r.data) || []).filter(x => x.user_id !== me && !done[x.user_id + x.course]).map(x => {
      const d = x.data || {}, last = d.kv && d.kv.last ? String(d.kv.last).replace(/^#\//, '') : Object.keys(d.m || {}).filter(k => d.m[k] && d.m[k].seen).sort().pop() || '';
      return { key:x.user_id + x.course, course:COURSE_NAME[x.course] || x.course, spot:last.replace(/^m0?(\d+)/, 'module $1').replace(/\//, ', part ') || 'the start', days:daysAgo(Date.parse(x.updated_at)) };
    }).sort((a, b) => a.days - b.days).slice(0, 12);
  }
  X.addHome({ id:'abnudge', order:11, html:C => { quiet(C).then(l => setCard('abnudge', l.length ? '<span>' + C.esc(l.length === 1 ? C.tr('1 student went quiet this month') : C.tr('{} students went quiet this month').replace('{}', l.length)) + '</span><span>' + C.esc(C.tr('Tap for a nudge draft you can read first.')) + '</span>' : null)).catch(() => {}); return card(C, 'abnudge', 'Course nudges'); },
    click:async C => { const l = await quiet(C).catch(() => []); if (!l.length) return;
      sheet(C, 'Course nudges', '<p class="ab-shm">' + C.esc(C.tr('Atlas only drafts. Nothing is sent to a student.')) + '</p>' + l.map((s, k) => '<div class="ab-shr" data-k="' + k + '"><p><b translate="no">' + C.esc(s.course) + '</b> · ' + C.esc(C.tr('stopped at {}').replace('{}', s.spot)) + ' · ' + C.esc(C.tr('{} days ago').replace('{}', s.days)) + '</p><div class="ab-sha"><button type="button" data-nd="draft">' + T(C, 'Draft a nudge') + '</button><button type="button" data-nd="skip">' + T(C, 'Skip') + '</button></div></div>').join(''),
        (d, close) => d.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-nd]'); if (!b) return; const s = l[+b.closest('.ab-shr').dataset.k];
          const n = lsGet('ab-nudged', {}); n[s.key] = Date.now(); lsSet('ab-nudged', n);
          if (b.dataset.nd === 'skip') { b.closest('.ab-shr').classList.add('done'); b.closest('.ab-sha').innerHTML = '<em>' + C.esc(C.tr('Skipped')) + '</em>'; return; }
          close(); if (!C.ask) return; C.setView('talk');
          C.ask.value = 'Draft a short, warm nudge (plain text, under 60 words) that I can send myself to a student in my ' + s.course + ' course who stopped at ' + s.spot + ' ' + s.days + ' days ago. Encourage the next small step. Do not send anything.';
          C.grow(); C.ask.focus(); })); } });

  // free limits meter: GitHub minutes, Cloudflare units and Groq requests (the server sends a phone alert at 75%)
  let lim = { at:0, v:null };
  const ring = (pct, col) => '<svg class="ab-ring" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15.5" fill="none" stroke="currentColor" stroke-opacity=".18" stroke-width="3.5"/><circle cx="18" cy="18" r="15.5" fill="none" stroke="' + col + '" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="' + (pct * .974).toFixed(1) + ' 97.4" transform="rotate(-90 18 18)"/><text x="18" y="21" text-anchor="middle">' + pct + '</text></svg>';
  const limCol = p => p >= 90 ? '#ff6a4a' : p >= 75 ? '#ffd83d' : '#3dff8f';
  X.addHome({ id:'ablimits', order:12, html:C => {
    const draw = v => setCard('ablimits', '<span class="ab-rings">' + v.items.map(i => '<span title="' + C.esc(i.used.toLocaleString() + ' / ' + i.limit.toLocaleString() + ' ' + C.tr(i.per)) + '">' + ring(i.pct, limCol(i.pct)) + '<em>' + C.esc(C.tr(i.name)) + (i.guess ? ' *' : '') + '</em></span>').join('') + '</span>' +
      '<span>' + C.esc(C.tr('Percent of each free limit used. A phone alert comes at 75%.')) + (v.items.some(i => i.guess) ? ' ' + C.esc(C.tr('* estimated')) : '') + '</span>');
    if (lim.v && Date.now() - lim.at < 10 * 60e3) setTimeout(() => draw(lim.v), 0);
    else C.api('/limits').then(v => { lim = { at:Date.now(), v }; draw(v); }).catch(() => {});
    return card(C, 'ablimits', 'Free limits'); }, click:() => {} });

  // monthly restore test: the newest result, and a heads-up the first time Atlas sees a new one
  X.addHome({ id:'abrestore', order:13, html:C => {
    C.safe(C.db().from('tracker_settings').select('value').eq('key', 'offsite_restore_test').maybeSingle()).then(r => {
      let v = null; try { v = JSON.parse(r && r.data && r.data.value || 'null'); } catch (_) {}
      if (!v || !v.at) { setCard('abrestore', null); return; }
      const fresh = localStorage.getItem('ab-restore-seen') !== v.at, when = new Date(v.at).toLocaleDateString();
      const dbm = /(\d+) tables/.exec(v.db || ''), stm = /(\d+) of (\d+) files/.exec(v.storage || '');
      setCard('abrestore', '<span><b class="' + (v.ok ? 'ab-ok' : 'ab-late') + '">' + C.esc(v.ok ? C.tr('Your backup restored cleanly on {}').replace('{}', when) : C.tr('The restore test on {} found a problem').replace('{}', when)) + '</b>' + (fresh ? ' · ' + C.esc(C.tr('New')) : '') + '</span>' +
        '<span>' + C.esc([dbm ? C.tr('{} tables').replace('{}', dbm[1]) : '', stm ? C.tr('{} of {} files match').replace('{}', stm[1]).replace('{}', stm[2]) : ''].filter(Boolean).join(' · ')) + '</span><span>' + C.esc(C.tr('Tested in a separate copy. Your live data was not touched. Runs on the 2nd of each month.')) + '</span>');
      const c = document.querySelector('[data-axhome="abrestore"]'); if (c) c.dataset.at = v.at;
    }).catch(() => {});
    return card(C, 'abrestore', 'Backup restore test'); },
    click:() => { const c = document.querySelector('[data-axhome="abrestore"]'); if (c && c.dataset.at) { try { localStorage.setItem('ab-restore-seen', c.dataset.at); } catch (_) {} const n = c.querySelector('.ax-hb span'); if (n) n.innerHTML = n.innerHTML.replace(/ · [^<]*$/, ''); } } });

  // goals: courses, own deals and client search, each with a weekly ring from real portal data
  const GOALS = [
    { id:'courses', name:'Courses', area:'courses', col:'#3fe0e0', unit:'course steps done', def:3 },
    { id:'deals', name:'Own deals', area:'deals', col:'#b06bff', unit:'dials logged', def:150 },
    { id:'clients', name:'Client search', area:'clients', col:'#4fb4ff', unit:'applications sent', def:10 },
  ];
  const weekStart = () => { const d = new Date(new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo' }).format(new Date()) + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 1) % 7)); return d.toISOString().slice(0, 10); };   // weeks start Saturday
  let gl = { at:0, v:null };
  async function goalData(C){
    if (gl.v && Date.now() - gl.at < 5 * 60e3) return gl.v;
    const db = C.db(), ws = weekStart();
    const [g, steps, dials, apps] = await Promise.all([
      C.safe(db.from('me_goals').select('id,title,area,status,due').neq('status', 'done').order('sort')),
      C.safe(db.from('me_goal_steps').select('goal_id,done_at').gte('done_at', ws)),
      C.safe(db.from('me_dial_log').select('dials').gte('day', ws)),
      C.safe(db.from('me_job_apps').select('id').gte('sent_on', ws)),
    ]);
    const goals = (g && g.data) || [], byArea = a => goals.filter(x => String(x.area || '').toLowerCase().includes(a === 'clients' ? 'client' : a === 'deals' ? 'deal' : 'course'));
    const courseIds = new Set(byArea('courses').map(x => x.id));
    const n = { courses:((steps && steps.data) || []).filter(s => courseIds.has(s.goal_id)).length, deals:((dials && dials.data) || []).reduce((a, x) => a + (+x.dials || 0), 0), clients:((apps && apps.data) || []).length };
    const tg = lsGet('ab-goal-targets', {});
    gl = { at:Date.now(), v:GOALS.map(x => ({ ...x, n:n[x.id], target:+tg[x.id] || x.def, goals:byArea(x.id) })) };
    return gl.v;
  }
  X.addHome({ id:'abgoals', order:2, html:C => { goalData(C).then(v => setCard('abgoals', '<span class="ab-rings">' + v.map(x => { const p = Math.min(100, Math.round(x.n / x.target * 100)); return '<span title="' + C.esc(x.n + ' / ' + x.target + ' ' + C.tr(x.unit)) + '">' + ring(p, x.col) + '<em>' + C.esc(C.tr(x.name)) + '</em></span>'; }).join('') + '</span><span>' + C.esc(C.tr('This week, from your portal. Tap to see your goals.')) + '</span>')).catch(() => {}); return card(C, 'abgoals', 'Goals this week'); },
    click:async C => { const v = await goalData(C).catch(() => null); if (!v) return;
      sheet(C, 'Goals this week', v.map(x => '<div class="ab-shr"><p><b style="color:' + x.col + '">' + C.esc(C.tr(x.name)) + '</b> · ' + x.n.toLocaleString() + ' / <input type="number" min="1" max="9999" value="' + x.target + '" data-gt="' + x.id + '" aria-label="' + C.esc(C.tr('Weekly target for {}').replace('{}', C.tr(x.name))) + '"> ' + C.esc(C.tr(x.unit)) + '</p>' +
        (x.goals.length ? '<ul>' + x.goals.map(g => '<li translate="no" dir="auto">' + C.esc(g.title) + (g.due ? ' <em>' + C.esc(C.tr('due {}').replace('{}', g.due)) + '</em>' : '') + '</li>').join('') + '</ul>' : '<p class="ab-shm">' + C.esc(C.tr('No goals here yet.')) + '</p>') +
        '<div class="ab-sha"><input type="text" maxlength="140" placeholder="' + C.esc(C.tr('Add a goal')) + '" data-gn="' + x.area + '"><button type="button" data-ga="' + x.area + '">' + T(C, 'Add') + '</button></div></div>').join('') + '<p class="ab-shm">' + C.esc(C.tr('Weeks start on Saturday. Dials come from your dial log, applications from your job log, course steps from your goal steps.')) + '</p>',
        d => { d.addEventListener('change', e => { const i = e.target.closest && e.target.closest('[data-gt]'); if (!i) return; const t = lsGet('ab-goal-targets', {}); t[i.dataset.gt] = Math.max(1, +i.value || 1); lsSet('ab-goal-targets', t); gl.at = 0; X.ctx() && goalData(X.ctx()); });
          d.addEventListener('click', async e => { const b = e.target.closest && e.target.closest('[data-ga]'); if (!b) return; const inp = d.querySelector('[data-gn="' + b.dataset.ga + '"]'), t = inp && inp.value.trim(); if (!t) return; b.disabled = true;
            const r = await C.safe(C.db().from('me_goals').insert({ title:t, area:b.dataset.ga, status:'open' }));
            b.disabled = false; if (r && r.error) { b.textContent = C.tr('Try again'); return; } const ul = b.closest('.ab-shr').querySelector('ul') || b.closest('.ab-shr').insertBefore(document.createElement('ul'), b.closest('.ab-sha')); const li = document.createElement('li'); li.textContent = t; ul.appendChild(li); inp.value = ''; gl.at = 0; }); }); } });

  // voice chat: a question asked with the mic gets its answer read aloud (switch in Ctrl K)
  let micAt = 0, speakNext = false;
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-act="mic"]'); if (b && b.getAttribute('aria-pressed') === 'true') micAt = Date.now(); }, true);
  X.hook('send', () => { speakNext = localStorage.getItem('ab-voice-reply') !== '0' && Date.now() - micAt < 30e3; });
  X.hook('done', (ans, err) => { if (!speakNext) return; speakNext = false; if (err) return;
    setTimeout(() => { const l = document.querySelectorAll('.as-m.as-ai [data-say]'); const b = l[l.length - 1]; if (b && !/Stop|إيقاف/.test(b.textContent)) b.click(); }, 350); });
  X.addCommand({ lab:'Voice chat: read answers to spoken questions aloud (on or off)', group:'Atlas', run:() => { try { localStorage.setItem('ab-voice-reply', localStorage.getItem('ab-voice-reply') === '0' ? '1' : '0'); } catch (_) {} } });

  // demo brain visits (counted on the public demo page, one number per day)
  X.addHome({ id:'abdemo', order:14, html:C => { C.api('/demo-visits').then(v => setCard('abdemo', v && v.total ? '<span>' + C.esc(C.tr('{} visits this week, {} in all').replace('{}', v.week).replace('{}', v.total)) + '</span><span>' + C.esc(C.tr('Only a count per day is kept. Nothing about visitors.')) + '</span>' : null)).catch(() => {}); return card(C, 'abdemo', 'Demo brain visits'); },
    click:() => window.open('/brain-demo/', '_blank', 'noopener') });
  (function(){
    const st = document.createElement('style'); st.id = 'abR4Css';
    st.textContent = '.ax-hc[hidden]{display:none!important}' +
      '#abSheet{position:fixed;inset:0;z-index:10001;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:16px}' +
      '#abSheet .ab-sh{width:min(560px,100%);max-height:86vh;display:flex;flex-direction:column;border-radius:16px;background:#0b0d12;border:1px solid rgba(255,255,255,.14);color:#eef1f6;font:14px/1.5 Inter,system-ui,sans-serif;box-shadow:0 24px 70px rgba(0,0,0,.6)}' +
      '#abSheet .ab-shh{display:flex;align-items:center;justify-content:space-between;padding:12px 16px;border-bottom:1px solid rgba(255,255,255,.08)}#abSheet .ab-shh b{font-size:15px}' +
      '#abSheet .ab-shh button{background:none;border:0;color:inherit;font-size:22px;line-height:1;cursor:pointer;padding:2px 8px;border-radius:8px}#abSheet .ab-shh button:focus-visible{outline:2px solid var(--acc,#7db7ff)}' +
      '#abSheet .ab-shb{overflow:auto;padding:12px 16px 16px}#abSheet .ab-shm{color:#9aa3b5;font-size:12.5px;margin:4px 0 10px}#abSheet .ab-shq{font-size:16px;margin:4px 0}' +
      '#abSheet .ab-shr{padding:10px 0;border-top:1px solid rgba(255,255,255,.07)}#abSheet .ab-shr p{margin:0 0 4px}#abSheet .ab-shr.done{opacity:.55}#abSheet ul{margin:4px 0 8px;padding-left:18px}#abSheet li em{color:#9aa3b5;font-style:normal;font-size:12px}' +
      '#abSheet .ab-sha{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:6px}#abSheet .ab-sha button{padding:6px 12px;border-radius:9px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.06);color:inherit;cursor:pointer;font:inherit;font-size:13px}' +
      '#abSheet .ab-sha button:hover{background:rgba(255,255,255,.12)}#abSheet .ab-sha button.ab-danger{border-color:rgba(255,106,74,.5);color:#ffb3a3}#abSheet .ab-sha em{color:#9aa3b5;font-style:normal}' +
      '#abSheet input{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.16);border-radius:8px;color:inherit;font:inherit;padding:5px 8px}#abSheet input[type=number]{width:72px}#abSheet input[type=text]{flex:1;min-width:140px}' +
      '.ab-rings{display:flex!important;gap:12px;flex-wrap:wrap;margin:2px 0 4px}.ab-rings>span{display:flex;flex-direction:column;align-items:center;gap:2px}.ab-rings em{font-style:normal;font-size:11px;color:var(--mut,#9aa3b5)}' +
      '.ab-ring{width:46px;height:46px}.ab-ring text{font:600 10px Inter,system-ui,sans-serif;fill:currentColor}.ab-ok{color:#3dff8f}' +
      '@media (max-width:600px){#abSheet{align-items:flex-end;padding:0}#abSheet .ab-sh{border-radius:16px 16px 0 0;max-height:90vh}}';
    document.head.appendChild(st);
  })();
})();
