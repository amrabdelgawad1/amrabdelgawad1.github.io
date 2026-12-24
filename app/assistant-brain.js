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
      'Memory':'الذاكرة',
      '{} memories · {} skills · {} agents':'{} ذكرى · {} مهارة · {} وكيل',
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
      all(C, 'assistant_memories', 'id,text,kind,source,uses,last_used,created_at', 'created_at', q => q.eq('status', 'saved')),
      all(C, 'assistant_skills', 'id,slug,name,grp,when_to_use,steps,needs_ok,enabled,uses,last_used,created_at', 'name'),
      all(C, 'assistant_agents', 'id,slug,name,job,status,enabled,runs,last_run,next_run,schedule,created_at', 'sort'),
      all(C, 'assistant_knowledge_sources', 'id,title,kind,tags,parts,license,created_at', 'created_at'),
    ]);
    return { memories, skills, agents, sources };
  }
  function shade(C, text){
    let d = document.getElementById('abWait');
    if (!text) { if (d) d.remove(); return; }
    if (!d) { d = document.createElement('div'); d.id = 'abWait'; d.style.cssText = 'position:fixed;inset:0;z-index:2147483001;background:#000;color:#cfd5e1;display:flex;align-items:center;justify-content:center;text-align:center;padding:24px;font:500 15px Inter,system-ui,sans-serif'; document.body.appendChild(d); }
    d.innerHTML = '<div>' + text + '</div>';
  }
  async function open(){
    const C = X.ctx(); if (!C || busy) return;
    busy = true; fonts(); shade(C, T(C, 'Opening your brain view…'));
    try {
      const [data] = await Promise.all([load(C), window.THREE ? null : script('vendor/three/three.min.js?v=1'), window.AtlasBrain ? null : script('atlas-brain.js?v=1')]);
      if (!window.AtlasBrain || !window.THREE) throw new Error('load');
      shade(C);
      window.AtlasBrain.open({
        data, tr:C.tr,
        sub:C.tr('Live from Atlas · {} things').replace('{}', (data.memories.length + data.skills.length + data.agents.length + data.sources.length).toLocaleString()),
        snippet:async it => { const r = await C.safe(C.db().from('assistant_knowledge').select('text').eq('source_id', it.id).order('part').limit(1)); if (r.error) throw new Error('read'); const t = r.data && r.data[0] ? String(r.data[0].text || '') : ''; return t.length > 900 ? t.slice(0, 900).trim() + '…' : t; },
        act:(kind, it) => act(C, kind, it),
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
    else if (kind === 'ask') {
      C.setView('talk');
      const lead = it.type === 'memory' ? 'About this rule you keep for me:' : it.type === 'skill' ? 'About your skill' : it.type === 'agent' ? 'About your agent' : 'About this in your knowledge:';
      if (C.ask) { C.ask.value = C.tr(lead) + ' "' + (it.type === 'memory' ? it.text : it.title) + '" '; C.ask.focus(); if (C.grow) C.grow(); }
    }
  }
  window.AtlasBrainOpen = open;

  // ---------------------------------------------------------------- where it opens from
  X.addCommand({ lab:'Brain view: everything Atlas keeps as a 3D brain', group:'Go', run:open });
  X.addHome({ id:'brain', order:3, html:C => '<button type="button" class="ax-hc" data-axhome="brain"><span class="ax-hh">' + T(C, 'Brain view') + '</span><span class="ax-hb">' + T(C, 'See your rules, skills, agents and knowledge as a 3D brain.') + '</span></button>', click:() => open() });
  // a small live brain on the left of the Talk screen; a click opens the full view. Loads after Atlas is up, draws only
  // while it is on screen, and reads only counts and short lists (no memory text).
  const GRP = { 'Coaching EN/AR':1, 'Sales':1, 'Marketing':2, 'Writing':2, 'Real estate':3, 'Teaching':4, 'Learning':4, 'TerraCore work':5, 'Upwork and jobs':5,
    'Money and planning':6, 'Health and life':6, 'Home and travel':6, 'World and news':7, 'Research and code':7, 'Tech':7 };
  const AGENT = { 'sales-coach':1, 'marketing':2, 'deal-hunter':3, 'course-builder':4, 'a2a-students':4, 'terracore-ops':5, 'upwork-jobs':5, 'inbox-triage':5, 'money':6, 'research':7 };
  async function counts(C){
    const db = C.db(), n = r => (r && !r.error && r.count) || 0;
    const [m, s, a, k] = await Promise.all([
      C.safe(db.from('assistant_memories').select('id', { count:'exact', head:true }).eq('status', 'saved')),
      C.safe(db.from('assistant_skills').select('grp')),
      C.safe(db.from('assistant_agents').select('slug')),
      C.safe(db.from('assistant_knowledge_sources').select('id', { count:'exact', head:true })),
    ]);
    const per = [n(m), 0, 0, 0, 0, 0, 0, n(k)], sk = (s && s.data) || [], ag = (a && a.data) || [];
    sk.forEach(r => { per[GRP[r.grp] ?? 7]++; }); ag.forEach(r => { per[AGENT[r.slug] ?? 7]++; });
    return { per, mem:n(m), skills:sk.length, agents:ag.length, sources:n(k) };
  }
  let miniOn = null;
  function miniBrain(C){
    const band = C.el && C.el.querySelector('.as-coreband'); if (!band || band.querySelector('.ab-mini')) return;
    const box = document.createElement('button'); box.type = 'button'; box.className = 'ab-mini'; box.setAttribute('aria-label', C.tr('Brain view'));
    box.innerHTML = '<span class="ab-minil">' + T(C, 'Memory') + '<b class="ab-minic"></b></span>'; box.onclick = open;
    band.appendChild(box);
    const go = async () => {
      try {
        const [c] = await Promise.all([counts(C), window.THREE ? null : script('vendor/three/three.min.js?v=1'), window.AtlasBrain && window.AtlasBrain.mini ? null : script('atlas-minibrain.js?v=1')]);
        if (!box.isConnected || !window.AtlasBrain || !window.AtlasBrain.mini) return;
        const cap = box.querySelector('.ab-minic');
        cap.textContent = C.tr('{} memories · {} skills · {} agents').replace('{}', c.mem).replace('{}', c.skills).replace('{}', c.agents);
        if (miniOn) miniOn.close();
        miniOn = window.AtlasBrain.mini(box, { counts:c.per });
        if (miniOn) box.classList.add('on');
      } catch (_) { box.remove(); }
    };
    (window.requestIdleCallback || (f => setTimeout(f, 600)))(go, { timeout:2500 });
  }
  X.hook('init', C => { try { miniBrain(C); } catch (_) {} });
  if (!document.getElementById('abMiniCss')) {
    const st = document.createElement('style'); st.id = 'abMiniCss';
    st.textContent = '.ab-mini{position:absolute;left:0;top:25%;height:64%;aspect-ratio:1;max-width:33%;border:0;padding:0;background:none;cursor:pointer;color:inherit;opacity:0;transition:opacity .8s}' +
      '.ab-mini.on{opacity:1}.ab-mini canvas{position:absolute;inset:0;width:100%;height:100%;display:block}' +
      '.ab-minil{position:absolute;left:4%;bottom:-6%;font:500 10.5px/1.6 var(--mono,monospace);letter-spacing:.08em;text-transform:uppercase;color:var(--mut);text-align:start;pointer-events:none}' +
      '.ab-minil b{display:block;color:var(--ink);font-weight:500;letter-spacing:.02em;text-transform:none}' +
      '.ab-mini:hover .ab-minil b,.ab-mini:focus-visible .ab-minil b{color:var(--acc)}' +
      '.as-stage[data-look=brain] .ab-minil b,.as-stage[data-look=brain] .ab-minil{font-family:Inter,system-ui,sans-serif;text-transform:none;letter-spacing:0}' +
      '.as-coreband:has(.ab-mini) .as-tele.bl{display:none}' +
      '.as-stage.has-msgs .ab-mini{display:none}@media (max-width:900px){.ab-mini{display:none}}';
    document.head.appendChild(st);
  }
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
})();
