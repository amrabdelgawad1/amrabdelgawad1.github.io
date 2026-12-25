// Portal AI assistant "Atlas", Round A1 of the assistant build plan (Dec 12 2026), redesigned the same night. Amr only: #assistant
//   Full-page talk view under the top bar: chats on the left, Atlas's Holo core and the conversation in the middle,
//   free units, brain and clocks on the right. Two looks (Holo Glass, Stealth Jarvis), kept in this browser.
//   Answers come from the amr-assistant Cloudflare Worker (portal-backups repo, cloudflare/assistant), which checks
//   on every call that the token is Amr's (is_tracker_admin) and runs the Quick brain on Workers AI's free daily units.
//   Nothing here sends, posts or changes anything outside this page: it only asks and saves the chat.
// Database: assistant_chats, assistant_messages (owner only), assistant_usage_today() (migration assistant_a1_chats_usage).
// Private chats are never saved: they live only on this page until you leave it.
// Class names stay under as-*: the portal's global .me class is the round avatar and hid Amr's own messages in v1.
// Round A2 (Dec 13 2026): Memory and Intents views. The Worker recalls his rules, the closest saved memories and a
//   matching intent for each question (assistant_context), and tells the page which ones it used. "Remember that..."
//   comes back as a card with Save or Skip; nothing is kept without his Save. Asks he repeats get an offer to make an
//   intent. Saving and editing go through the Worker (POST /memory, /intent) so each gets its meaning vector.
//   Tables: assistant_memories, assistant_intents, assistant_asks, assistant_messages.meta (migration assistant_a2_memory_intents).
// Round A20 (Dec 13 2026): Settings view. Answer length, language, memory cards and match strength go to the Worker
//   with every question; start private, units warning and look apply here. One owner-only row in assistant_settings,
//   with a copy in this browser so the page still follows them if the database can't be reached.
// Round A21 (Dec 13 2026): search all chats, rename, pin, files and photos, export to Word or Google Docs, reminders
//   and portal actions. Atlas can propose one change (a task, a reminder, a block on the day plan or a client note) as an
//   atlas-action code block; the page checks it, shows it as a card, and only Amr's Confirm writes it, as him, under the
//   portal's own owner-only rules. Each Confirm or Dismiss is logged in assistant_actions. Reminders ring the portal bell
//   from assistant_reminders (cron assistant-reminders, every 5 minutes).
// Rest of the plan (Dec 13 2026): Team (Atlas as manager over his agents) and Tools (Skills, Knowledge, Jobs, Library,
//   Briefings, Test, Activity, Usage, Chrome, Connect) live in assistant-more.js. This file adds the brain picker, tool,
//   source and skill chips on answers, thumbs, Listen and the mic, chat folders with Move, agent chats and Stop everything.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner, fmtDay, fmtTime, num } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const uid = () => (T().user || {}).id;
  const API = 'https://amr-assistant.amrabdelgawad423.workers.dev';
  const LIMIT = 10000, TZ = 'Africa/Cairo', LOOK_KEY = 'as-look';
  const lang = () => (document.documentElement.lang === 'ar' ? 'ar' : 'en');
  const tr = s => (lang() === 'ar' && window.AppLang && window.AppLang.AR && window.AppLang.AR[s]) || s;

  const REACTOR = '<svg viewBox="0 0 240 240" aria-hidden="true">' +
    '<g class="spin"><circle cx="120" cy="120" r="112" fill="none" class="a" stroke-width="1" stroke-dasharray="2 7" opacity=".55"/></g>' +
    '<g class="spin r"><circle cx="120" cy="120" r="96" fill="none" class="b" stroke-width="1.5" stroke-dasharray="60 22" opacity=".75"/></g>' +
    '<g class="spin f"><circle cx="120" cy="120" r="80" fill="none" class="a" stroke-width="2" stroke-linecap="round" stroke-dasharray="120 383"/><circle class="dot" cx="200" cy="120" r="4"/></g>' +
    '<circle cx="120" cy="120" r="66" fill="none" class="a" stroke-width="1" opacity=".25"/></svg>';
  const ICON = {
    talk:'<svg viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4z"/></svg>',
    chats:'<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',
    plus:'<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    lock:'<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    look:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 0 0 16z"/></svg>',
    mem:'<svg viewBox="0 0 24 24"><path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 3 3h0V4zM15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-3 3h0V4z"/></svg>',
    bolt:'<svg viewBox="0 0 24 24"><path d="M13 3 5 14h6l-1 7 8-11h-6z"/></svg>',
    gear:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  };
  ICON.clip = '<svg viewBox="0 0 24 24"><path d="M20 11.5 12 19.5a5 5 0 0 1-7-7l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7L9.7 17.2a1.7 1.7 0 0 1-2.4-2.4L15 7.1"/></svg>';
  ICON.out = '<svg viewBox="0 0 24 24"><path d="M12 4v11M7 9l5-5 5 5M5 15v4h14v-4"/></svg>';
  ICON.pin = '<svg viewBox="0 0 24 24"><path d="M9 4h6l-1 6 3 3H7l3-3zM12 13v7"/></svg>';
  ICON.check = '<svg viewBox="0 0 24 24"><path d="M4 12l5 5L20 6"/></svg>';
  ICON.bell = '<svg viewBox="0 0 24 24"><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0"/></svg>';
  ICON.team = '<svg viewBox="0 0 24 24"><circle cx="12" cy="7" r="3"/><circle cx="5" cy="15" r="2.5"/><circle cx="19" cy="15" r="2.5"/><path d="M12 10v4M7 14l3-2M17 14l-3-2M9 21a3 3 0 0 1 6 0"/></svg>';
  ICON.grid = '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="6" height="6" rx="1.5"/><rect x="14" y="4" width="6" height="6" rx="1.5"/><rect x="4" y="14" width="6" height="6" rx="1.5"/><rect x="14" y="14" width="6" height="6" rx="1.5"/></svg>';
  ICON.brief = '<svg viewBox="0 0 24 24"><rect x="4" y="7" width="16" height="12" rx="2"/><path d="M9 7V5h6v2M4 12h16"/></svg>';
  ICON.stop = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><rect x="9" y="9" width="6" height="6" rx="1"/></svg>';
  ICON.mic = '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
  ICON.more = '<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>';
  ICON.menu = '<svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
  ICON.spk = '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/></svg>';
  const SEND = '<svg class="s1" viewBox="0 0 24 24"><path d="M5 12h13M13 6l6 6-6 6"/></svg><svg class="s2" viewBox="0 0 24 24"><rect x="7" y="7" width="10" height="10" rx="2"/></svg>';

  const SET_KEY = 'as-settings';
  const SET_DEF = { answer_length:'normal', lang:'auto', memory_cards:true, memory_match:'normal', start_private:false, units_warn:8000, look:'holo' };
  const SET_OPTS = {
    answer_length:[['short', 'Short'], ['normal', 'Normal'], ['detailed', 'Detailed']],
    lang:[['auto', 'Follow what I write'], ['en', 'English'], ['ar', 'Arabic']],
    memory_cards:[[true, 'On'], [false, 'Off']],
    memory_match:[['loose', 'Loose'], ['normal', 'Normal'], ['strict', 'Strict']],
    start_private:[[false, 'Off'], [true, 'On']],
    units_warn:[[5000, '5,000'], [7000, '7,000'], [8000, '8,000'], [9000, '9,000']],
    look:[['holo', 'Holo Glass'], ['stealth', 'Stealth Jarvis']],
  };
  const cleanSet = o => { const r = { ...SET_DEF }; for (const k in SET_DEF) if (o && SET_OPTS[k].some(x => x[0] === o[k])) r[k] = o[k]; return r; };
  const localSet = () => { try { return cleanSet(JSON.parse(localStorage.getItem(SET_KEY) || 'null') || { look:getLook() }); } catch (_) { return cleanSet({ look:getLook() }); } };
    const KINDS = [['rule', 'Rules', 'Rule'], ['fact', 'Facts', 'Fact'], ['preference', 'Preferences', 'Preference'], ['person', 'People', 'Person']];
  const kindSel = (id, v) => '<select class="as-sel"' + (id ? ' id="' + id + '"' : '') + ' aria-label="' + esc(tr('Kind')) + '">' + KINDS.map(k => '<option value="' + k[0] + '"' + (k[0] === v ? ' selected' : '') + '>' + esc(tr(k[2])) + '</option>').join('') + '</select>';
  const STEP_RE = /^\s*#{1,4}\s*(?:\*\*)?\s*(?:Step|الخطوة)\s*(\d+)/gim;
  const stepsReached = txt => { let n = 0, m; STEP_RE.lastIndex = 0; while ((m = STEP_RE.exec(String(txt || '')))) n = Math.max(n, +m[1]); return n; };
  const timesLab = n => (n === 1 ? tr('Used once') : tr('Used {} times').replace('{}', num(n)));
  const MODELS = { '@cf/meta/llama-4-scout-17b-16e-instruct':'Llama 4 Scout', '@cf/mistralai/mistral-small-3.1-24b-instruct':'Mistral Small 3.1', '@cf/google/gemma-4-26b-a4b-it':'Gemma 4 26B', '@cf/zai-org/glm-4.7-flash':'GLM 4.7 Flash' };
  const TOOL_LAB = { web_search:'Searching the web', read_page:'Reading a page', portal:'Reading your portal', knowledge_search:'Checking knowledge', search_chats:'Checking past chats', calc:'Calculating',
    gmail_search:'Reading Gmail', calendar:'Reading your calendar', drive_search:'Searching Drive', slack_search:'Searching Slack',
    housing:'Checking housing data', county_records:'Finding county records', nutrition:'Checking nutrition', recipe:'Finding a recipe', health_info:'Checking health pages',
    travel:'Checking travel guides', youtube:'Reading a video', save_to_knowledge:'Saving to knowledge', ask_amr:'Noting a question for you' };
  const modelName = id => MODELS[id] || (/\s/.test(String(id || '')) ? String(id) : String(id || '').split('/').pop());

  // Links (Dec 14 2026): only https. A link into his portal opens the record here; anything else opens in a new tab.
  const MD_LINK = /\[([^\]\n]{1,120})\]\((https:\/\/[^\s()<>"]{4,400})\)/g;
  const mdLink = (m, t, u) => {
    const p = u.match(/^https:\/\/amrabdelgawad\.site\/app\/(#[A-Za-z0-9\/_-]*)$/);
    return p ? '<a class="as-link" href="' + p[1] + '">' + t + '</a>' : '<a href="' + u + '" target="_blank" rel="noopener noreferrer">' + t + '</a>';
  };
  // Small, safe Markdown: everything is escaped first, then bold, italics, code, headings and lists
  function inline(s){
    s = s.replace(MD_LINK, mdLink);
    return s.replace(/`([^`\n]+)`/g, '<code>$1</code>').replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>').replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?:;]|$)/g, '$1<i>$2</i>');
  }
  function md(src){
    const parts = String(src || '').split(/```[^\n]*\n?/);
    return parts.map((p, i) => {
      if (i % 2) return '<pre><code>' + esc(p.replace(/\n$/, '')) + '</code></pre>';
      return esc(p).split(/\n{2,}/).map(block => {
        const lines = block.split('\n').filter(l => l.trim());
        if (!lines.length) return '';
        if (lines.every(l => /^\s*[-*•]\s+/.test(l))) return '<ul>' + lines.map(l => '<li>' + inline(l.replace(/^\s*[-*•]\s+/, '')) + '</li>').join('') + '</ul>';
        if (lines.every(l => /^\s*\d+[.)]\s+/.test(l))) return '<ol>' + lines.map(l => '<li>' + inline(l.replace(/^\s*\d+[.)]\s+/, '')) + '</li>').join('') + '</ol>';
        return lines.map(l => {
          const h = l.match(/^\s*(#{1,4})\s+(.*)$/);
          if (h) return (h[1].length <= 2 ? '<h3>' : '<h4>') + inline(h[2]) + (h[1].length <= 2 ? '</h3>' : '</h4>');
          if (/^\s*[-*•]\s+/.test(l)) return '<ul><li>' + inline(l.replace(/^\s*[-*•]\s+/, '')) + '</li></ul>';
          return '<p>' + inline(l) + '</p>';
        }).join('');
      }).join('');
    }).join('');
  }

  const hourIn = tz => +new Intl.DateTimeFormat('en-US', { timeZone:tz, hour:'numeric', hourCycle:'h23' }).format(new Date()) % 24;
  const greet = () => { const h = hourIn(TZ); return h >= 5 && h < 12 ? 'Good morning, Amr.' : h >= 12 && h < 17 ? 'Good afternoon, Amr.' : 'Good evening, Amr.'; };
  const greetHtml = () => esc(tr(greet())).replace(/Amr|عمرو/, m => '<em>' + m + '</em>');
  const tm = d => fmtTime(new Date(d), TZ);
  const sameCairoDay = (a, b) => new Date(a).toLocaleDateString('en-CA', { timeZone:TZ }) === new Date(b).toLocaleDateString('en-CA', { timeZone:TZ });
  const ago = d => (sameCairoDay(d, new Date()) ? tm(d) : fmtDay(new Date(d)));
  const dayLab = () => new Intl.DateTimeFormat(lang() === 'ar' ? 'ar-EG' : 'en-US', { timeZone:TZ, weekday:'short', month:'short', day:'numeric' }).format(new Date());
  const secs = ms => (ms / 1000).toFixed(1) + ' s';
  // Dec 16 2026 (40 upgrades): two more looks, Day and Night, and "Follow my shift". assistant-x40.js picks them;
  // only Holo and Stealth are saved to Atlas settings, the others stay in this browser.
  const getLook = () => { try { const v = localStorage.getItem(LOOK_KEY); return window.AtlasX && window.AtlasX.lookFor ? window.AtlasX.lookFor(v) : v === 'stealth' ? 'stealth' : 'holo'; } catch (_) { return 'holo'; } };
  const localLook = () => { try { return /^(day|night|auto)$/.test(localStorage.getItem(LOOK_KEY) || ''); } catch (_) { return false; } };

  V.assistant = { title:'Assistant', sec:'owner', async open(el, ok){
    if (!isOwner()) { el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return; }
    const ni = (act, icon, label, extra, cls) => '<button type="button" class="as-ni' + (cls ? ' ' + cls : '') + '" data-act="' + act + '"' + (extra || '') + '>' + ICON[icon] + '<span>' + esc(tr(label)) + '</span></button>';
    el.innerHTML = '<section class="as-stage" aria-label="Assistant" data-look="' + getLook() + '" data-st="ready" data-view="talk">' +
      '<nav class="as-rail" aria-label="Assistant">' +
        '<span class="as-logo" aria-hidden="true" translate="no">A</span>' +
        '<button type="button" class="as-focusb" data-act="focus" aria-pressed="false">' + ICON.menu + '<span>' + esc(tr('Menu')) + '</span></button>' +
        ni('talk', 'talk', 'Talk', ' aria-pressed="true"') + ni('chats', 'chats', 'Chats', ' aria-expanded="false"') +
        ni('helpers', 'brief', 'Helpers', ' aria-pressed="false"') + ni('team', 'team', 'Team', ' aria-pressed="false"') + ni('hub', 'grid', 'Tools', ' aria-pressed="false"', 'as-tools') +
        '<span class="as-morewrap">' + ni('more', 'more', 'More', ' aria-expanded="false" aria-haspopup="true"') +
          '<span class="as-moremenu" id="asMoreMenu" hidden>' +
            '<button type="button" class="as-mi as-phone" data-act="hub">' + ICON.grid + '<span>' + esc(tr('Tools')) + '</span></button>' +
            '<button type="button" class="as-mi" data-act="mem" aria-pressed="false">' + ICON.mem + '<span>' + esc(tr('Memory')) + '</span></button>' +
            '<button type="button" class="as-mi" data-act="intents" aria-pressed="false">' + ICON.bolt + '<span>' + esc(tr('Intents')) + '</span></button>' +
            '<button type="button" class="as-mi" data-act="look">' + ICON.look + '<span>' + esc(tr('Switch look')) + '</span></button>' +
            '<button type="button" class="as-mi" data-act="set" aria-pressed="false">' + ICON.gear + '<span>' + esc(tr('Settings')) + '</span></button>' +
          '</span></span>' +
      '</nav>' +
      '<button type="button" class="as-scrim" data-act="chats" aria-label="Close chats" tabindex="-1"></button>' +
      '<aside class="as-chats" aria-label="Chats"><div class="as-chats-h"><h3>Chats</h3><span class="as-chats-b">' +
          '<button type="button" class="as-btn as-privb" data-act="priv" aria-pressed="false" title="' + esc(tr('Private chat: nothing is saved')) + '">' + ICON.lock.replace('<svg', '<svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"') + '<span>' + esc(tr('Private')) + '</span></button>' +
          '<button type="button" class="as-btn" data-act="new">' + ICON.plus.replace('<svg', '<svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"') + esc(tr('New chat')) + '</button></span></div>' +
        '<div class="as-fsel" id="asFolders" hidden></div>' +
        '<div class="as-cfind"><label class="sr-only" for="asCFind">Search all chats</label><input id="asCFind" type="search" maxlength="80" placeholder="Search all chats" autocomplete="off"></div>' +
        '<ul class="as-clist" id="asFound" hidden></ul>' +
        '<ul class="as-clist" id="asChats"></ul></aside>' +
      '<div class="as-center">' +
        '<div class="as-top"><div class="as-hello"><span class="as-lab" id="asLab"></span><h1 id="asTitle"></h1></div>' +
          '<div class="as-xwrap" id="asXWrap" hidden><button type="button" class="as-btn as-xbtn" data-act="export" aria-expanded="false">' + ICON.out.replace('<svg', '<svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"') + '<span>Export</span></button>' +
            '<div class="as-xmenu" id="asXMenu" hidden><button type="button" data-act="xword">Word file</button><button type="button" data-act="xgdoc">Google Doc</button>' +
            '<p>Google Doc opens a new doc and copies this chat, so you only paste it (Ctrl+V).</p></div></div>' +
          '<div class="as-pills"><span class="as-pill is-agent" id="asAgentPill" hidden><span></span><button type="button" data-act="noagent" aria-label="Back to Atlas">×</button></span>' +
          '<span class="as-pill is-priv" id="asPrivPill" hidden>Private chat</span>' +
          '<span class="as-anwrap"><button type="button" class="as-pill as-anbtn" data-act="answer" aria-expanded="false" aria-haspopup="true"><span>Answer</span><b id="asAnLab" translate="no">Auto</b><svg class="as-caret" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>' +
            '<span class="as-amenu" id="asAMenu" hidden><label class="as-arow"><span>Brain</span><select id="asBrainSel" class="as-sel" aria-label="Which brain answers"><option value="auto">Auto</option><option value="quick">Quick</option><option value="deep">Deep</option><option value="claude">Claude</option></select></label>' +
            '<span class="as-arow" id="asAnsStyle"></span><small>Auto picks the Quick brain for short asks and the Deep brain for harder ones. Style lasts for today.</small></span></span></div>' +
          '<div class="as-tbar"><button type="button" class="as-pill as-stchip" id="asStChip" data-act="status" aria-expanded="false" aria-controls="asSide"><i></i><span translate="no">Ready</span></button>' +
            '<button type="button" class="as-pill as-stopb" data-act="stopall" title="Stop everything: the answer, agents, jobs and briefings">' + ICON.stop + '<span>Stop</span></button></div></div>' +
        '<div class="as-panel" id="asPanel"></div>' +
        '<div class="as-coreband"><div class="as-core"><div class="as-reactor">' + REACTOR + '<div class="as-face"><div class="as-head"><i></i><i></i></div></div></div>' +
          '<div class="as-listen"><span class="as-wave"><i></i><i></i><i></i><i></i><i></i></span><span id="asSt">Ready</span></div></div>' +
          '<div class="as-tele l">Brain<b id="asTeleBrain" translate="no">Llama 4 Scout</b></div>' +
          '<div class="as-tele r">Cairo<b id="asTeleTime" translate="no"></b></div>' +
          '<div class="as-tele bl">Free units left<b id="asTeleUnits" translate="no"></b></div></div>' +
        '<p class="as-stopped" id="asStopped" hidden><span>Atlas is stopped. Agents, jobs and briefings are paused.</span><button type="button" data-act="resume">Resume</button></p>' +
        '<div class="as-msgs" id="asMsgs" aria-live="polite"></div>' +
        '<p class="as-warnl" id="asWarn" hidden><span></span><button type="button" data-act="nowarn">OK</button></p>' +
        '<p class="as-priv" id="asPrivNote" hidden>Private chat: nothing here is saved. It’s gone when you leave this page.</p>' +
        '<div class="as-sugs" id="asSugs"></div>' +
        '<div class="as-slash" id="asSlash" role="listbox" aria-label="Helpers" hidden></div>' +
        '<div class="as-att" id="asAtt" hidden></div>' +
        '<form class="as-comp" id="asForm" autocomplete="off"><label class="sr-only" for="asAsk">Ask the assistant</label>' +
          '<button type="button" class="as-clip" data-act="attach" aria-label="Attach a file or photo">' + ICON.clip + '</button>' +
          '<button type="button" class="as-clip as-mic" data-act="mic" aria-label="Talk to Atlas" aria-pressed="false">' + ICON.mic + '</button>' +
          '<input type="file" id="asFile" hidden multiple accept=".pdf,.docx,.txt,.md,.csv,image/jpeg,image/png,image/webp,image/heic">' +
          '<textarea id="asAsk" rows="1" placeholder="Ask Atlas anything…"></textarea>' +
          '<button type="submit" class="as-send" id="asSend" aria-label="Send">' + SEND + '</button></form>' +
        '<p class="as-hint">Enter sends. Shift and Enter adds a new line. Esc stops the answer.</p>' +
      '</div>' +
      '<button type="button" class="as-scrim as-scrim2" data-act="status" aria-label="Close status" tabindex="-1"></button>' +
      '<aside class="as-side" id="asSide" aria-label="Status">' +
        '<div class="as-sideh"><h3>Status</h3><button type="button" class="as-link" data-act="status">Close</button></div>' +
        '<div class="as-nowp"><span class="as-pill" id="asBrain"><i></i><span>Quick brain ready</span></span><span class="as-pill" id="asUnitsPill" translate="no"></span></div>' +
        '<div class="as-card" id="asMeter"><div class="as-ch">Free units today<em>Free</em></div>' +
          '<div class="as-mtr"><div><span>Used</span><b id="asUnits" translate="no">–</b></div><div class="as-meter"><i id="asUnitsBar"></i></div></div>' +
          '<small>Resets at 2:00 AM Cairo time</small></div>' +
        '<div class="as-card"><div class="as-ch">Brain</div>' +
          '<div class="as-row"><span class="t">Quick</span><span translate="no">Llama 4 Scout</span></div>' +
          '<div class="as-row"><span class="t">Backup</span><span translate="no">Mistral Small 3.1</span></div>' +
          '<div class="as-row"><span class="t">Speed</span><span id="asSpeed">Starts writing in under 1 s</span></div></div>' +
        '<div class="as-card"><div class="as-ch">Memory</div>' +
          '<div class="as-row"><span class="t">Rules</span><span id="asRuleN">–</span></div>' +
          '<div class="as-row"><span class="t">Memories</span><span id="asMemN">–</span></div>' +
          '<div class="as-row"><span class="t">Intents</span><span id="asIntN">–</span></div>' +
          '<button type="button" class="as-btn" data-act="mem">Open memory</button></div>' +
        '<div class="as-card"><div class="as-ch">Time</div>' +
          '<div class="as-row"><span class="t">Cairo</span><span id="asCairo" translate="no"></span></div>' +
          '<div class="as-row"><span class="t">New York</span><span id="asNy" translate="no"></span></div></div>' +
        '<div class="as-card" id="asRemCard"><div class="as-ch">Reminders</div><ul class="as-rems" id="asRems"><li class="as-none">–</li></ul></div>' +
        '<div class="as-card"><div class="as-ch">Connected</div><ul class="as-soon" id="asConn"><li>–</li></ul><button type="button" class="as-btn" data-act="hub">Open Tools</button></div>' +
      '</aside></section>';
    // Static labels above go through the page's Arabic pass; tr() covers the parts drawn later.
    const q = s => el.querySelector(s);
    const stage = q('.as-stage'), msgsEl = q('#asMsgs'), ask = q('#asAsk'), send = q('#asSend'), chatsEl = q('#asChats');
    const S = { set:localSet(), setDb:false, chats:[], chatId:null, msgs:[], priv:false, busy:false, ctl:null, units:0, title:'', view:'talk', mem:null, intents:null, editMem:null, editInt:null, intForm:null, forget:null, att:[], carry:[], findSeq:0, brain:'auto', agentId:null, agentName:'', team:false, folder:'all', folders:[], voiceAll:false, moving:null };
    const panel = q('#asPanel');

    // ---------- fill the page under the top bar ----------
    document.body.classList.add('as-full');
    try { window.scrollTo(0, 0); } catch (_) {}
    function fit(){
      const bar = document.querySelector('header.app-bar'), pv = document.getElementById('pView') || el, tabs = document.querySelector('.p-tabs');
      const top = bar ? Math.max(0, Math.round(bar.getBoundingClientRect().bottom)) : 0;
      const left = Math.max(0, Math.round(pv.getBoundingClientRect().left));
      let bottom = 0;
      if (tabs) { const cs = getComputedStyle(tabs); if (cs.display !== 'none' && cs.visibility !== 'hidden' && cs.position === 'fixed') bottom = Math.round(tabs.getBoundingClientRect().height); }
      stage.style.top = top + 'px'; stage.style.left = left + 'px'; stage.style.bottom = bottom + 'px';
    }
    fit();
    window.addEventListener('resize', fit);
    const ro = window.ResizeObserver ? new ResizeObserver(fit) : null;
    if (ro) { const bar = document.querySelector('header.app-bar'); if (bar) ro.observe(bar); ro.observe(document.body); }

    // ---------- small pieces of state on screen ----------
    const setState = (s, text) => {
      if (window.AtlasX && window.AtlasX.onState) window.AtlasX.onState(s, stage.dataset.st);
      stage.dataset.st = s;
      q('#asSt').textContent = tr(text);
      const chip = q('#asBrain'); chip.classList.toggle('is-busy', s === 'thinking' || s === 'talking'); chip.classList.toggle('is-off', s === 'asleep');
      chip.querySelector('span').textContent = tr(s === 'asleep' ? 'Quick brain resting' : s === 'ready' ? 'Quick brain ready' : 'Quick brain working');
      stChip();
    };
    // Layout v2 (Dec 15 2026): one status chip in the top bar ("Ready · 7,420 left") opens the status drawer.
    // It turns amber when free units run low or the Quick brain is resting.
    function stChip(){
      const c = q('#asStChip'); if (!c) return;
      const st = stage.dataset.st, left = Math.max(0, LIMIT - Math.round(S.units || 0));
      const word = st === 'asleep' ? tr('Brain resting') : st === 'ready' ? tr('Ready') : st === 'talking' ? tr('Speaking') : tr('Working');
      c.querySelector('span').textContent = word + ' · ' + num(left) + ' ' + tr('left');
      c.classList.toggle('is-warn', st === 'asleep' || (S.units || 0) >= S.set.units_warn);
      c.classList.toggle('is-busy', st === 'thinking' || st === 'talking');
      c.setAttribute('aria-label', tr('Status') + ': ' + word + ', ' + num(left) + ' ' + tr('free units left'));
    }
    const showUnits = n => {
      S.units = Math.max(0, +n || 0);
      const used = Math.round(S.units), left = Math.max(0, LIMIT - used);
      q('#asUnits').textContent = num(used) + ' / ' + num(LIMIT);
      q('#asUnitsBar').style.width = Math.min(100, S.units / LIMIT * 100) + '%';
      const warn = S.units >= S.set.units_warn;
      q('#asMeter').classList.toggle('is-warn', warn); q('#asUnitsPill').classList.toggle('is-warn', warn);
      const wl = q('#asWarn'), dayKey = 'as-warned-' + new Date().toISOString().slice(0, 10);
      let seen = false; try { seen = localStorage.getItem(dayKey) === String(S.set.units_warn); } catch (_) {}
      wl.hidden = !warn || seen || S.units >= LIMIT - 150;
      if (!wl.hidden) wl.querySelector('span').textContent = tr('You’ve used {} of today’s 10,000 free units.').replace('{}', num(used));
      q('#asUnitsPill').textContent = num(left) + ' ' + tr('free units left');
      q('#asTeleUnits').textContent = num(left) + ' / ' + num(LIMIT);
      stChip();
    };
    const clocks = () => {
      const now = new Date();
      q('#asCairo').textContent = fmtTime(now, TZ); q('#asTeleTime').textContent = fmtTime(now, TZ);
      q('#asNy').textContent = fmtTime(now, 'America/New_York');
      q('#asLab').textContent = 'Atlas · ' + dayLab();
      if (!S.msgs.length && !S.priv && S.view === 'talk') q('#asTitle').innerHTML = greetHtml();
    };
    const setTitle = () => {
      const h = q('#asTitle');
      if (S.msgs.length) h.textContent = S.title || tr(S.priv ? 'Private chat' : 'New chat');
      else h.innerHTML = S.priv ? esc(tr('Private chat')) : greetHtml();
    };
    const setBusy = b => { S.busy = b; send.classList.toggle('is-stop', b); send.setAttribute('aria-label', tr(b ? 'Stop' : 'Send')); };
    // Dec 24 2026: an answer keeps going when he opens another chat. Each answer is a run tied to its own chat; leaving the chat
    // only detaches the page from it, and coming back shows it still writing. The answer is saved to the chat it belongs to.
    const RUNS = new Set();
    function detach(){
      if (!S.busy) return;
      S.run = null; S.ctl = null; setBusy(false);
      if (stage.dataset.st !== 'asleep') setState('ready', 'Ready');
    }
    const liveRun = id => id ? [...RUNS].find(r => r.chatId === id) : null;
    const setLook = (look, save) => { stage.dataset.look = look; try { localStorage.setItem(LOOK_KEY, look); } catch (_) {} if (save) saveSet({ look }); };
    const showChats = on => { stage.classList.toggle('show-chats', on); q('.as-ni[data-act=chats]').setAttribute('aria-expanded', on ? 'true' : 'false'); if (on) showSide(false); };
    // Popovers and the status drawer: only one open at a time
    function showSide(on){ stage.classList.toggle('show-side', !!on); q('#asStChip').setAttribute('aria-expanded', on ? 'true' : 'false'); if (on) { stage.classList.remove('show-chats'); showMore(false); showAns(false); } }
    function showMore(on){ q('#asMoreMenu').hidden = !on; q('.as-ni[data-act=more]').setAttribute('aria-expanded', on ? 'true' : 'false'); if (on) showAns(false); }
    function showAns(on){ q('#asAMenu').hidden = !on; q('[data-act=answer]').setAttribute('aria-expanded', on ? 'true' : 'false'); if (on) showMore(false); }
    const BRAIN_LAB = { auto:'Auto', quick:'Quick', deep:'Deep', claude:'Claude' };
    function anLab(){
      const st = q('#asStyleSel'), sv = st && st.value ? st.options[st.selectedIndex].textContent : '';
      q('#asAnLab').textContent = tr(BRAIN_LAB[S.brain] || 'Auto') + (sv ? ' · ' + sv : '');
    }
    // Focus mode: on a laptop the portal's own left menu steps aside on Atlas. The Menu button brings it back.
    const FOCUS_KEY = 'as-focus';
    const getFocus = () => { try { return localStorage.getItem(FOCUS_KEY) !== '0'; } catch (_) { return true; } };
    function setFocus(on, save){
      document.body.classList.toggle('as-focus', on);
      const fb = q('.as-focusb'); fb.setAttribute('aria-pressed', on ? 'false' : 'true');
      fb.setAttribute('aria-label', tr(on ? 'Show the portal menu' : 'Hide the portal menu'));
      fb.title = tr(on ? 'Show the portal menu' : 'Hide the portal menu');
      if (save) { try { localStorage.setItem(FOCUS_KEY, on ? '1' : '0'); } catch (_) {} }
      setTimeout(fit, 0);
    }
    // Pinned helpers under Atlas (they replace the four fixed suggestions); "/" in the box lists every helper
    function drawSugs(){
      const box = q('#asSugs'), H = window.AtlasHelpers;
      const pins = H && H.pins ? H.pins() : [];
      box.innerHTML = pins.map(p => '<button type="button" data-hopen="' + esc(p.id) + '">' + ICON.brief + '<span translate="no">' + esc(tr(p.lab)) + '</span></button>').join('') +
        (H ? '<button type="button" class="as-sugall" data-hopen="">' + esc(tr('All helpers')) + '</button>' : '') +
        '<small class="as-sugtip">' + esc(tr('Type / to open a helper')) + '</small>';
    }
    function openHelper(id){
      const H = window.AtlasHelpers; if (!H) return;   // Dec 24 2026: helpers open while an answer is still coming
      if (id) H.open(id); else H.home();
      setView('helpers');
    }
    const SL = { on:false, list:[], i:0 };
    function slashClose(){ SL.on = false; SL.list = []; const b = q('#asSlash'); b.hidden = true; b.innerHTML = ''; ask.removeAttribute('aria-activedescendant'); }
    function slashDraw(){
      const m = /^\/(\S{0,40})$/.exec(ask.value), H = window.AtlasHelpers;
      if (!m || !H || !H.find) { if (SL.on) slashClose(); return; }
      SL.list = H.find(m[1]).slice(0, 8); SL.on = true; if (SL.i >= SL.list.length) SL.i = 0;
      const b = q('#asSlash'); b.hidden = false;
      b.innerHTML = SL.list.length ? SL.list.map((x, k) => '<button type="button" role="option" id="asSl' + k + '" data-hopen="' + esc(x.id) + '" aria-selected="' + (k === SL.i) + '"><b translate="no">' + esc(tr(x.lab)) + '</b><small>' + esc(tr(x.group)) + '</small></button>').join('')
        : '<p class="as-none">' + esc(tr('No helper matches. Keep typing to ask Atlas instead.')) + '</p>';
      if (SL.list.length) ask.setAttribute('aria-activedescendant', 'asSl' + SL.i); else ask.removeAttribute('aria-activedescendant');
    }

    // ---------- drawing ----------
    function drawFolders(){
      const box = q('#asFolders'), fs = S.folders || [];
      box.hidden = !fs.length;
      if (!fs.length) return;
      const n = id => S.chats.filter(c => (id === 'all' ? true : id === 'none' ? !c.folder_id : c.folder_id === id)).length;
      box.innerHTML = '<label for="asFolderSel">' + esc(tr('Folder')) + '</label><select id="asFolderSel" class="as-sel">' +
        [['all', tr('All chats')], ...fs.map(f => [f.id, f.name]), ['none', tr('No folder')]].map(f => '<option value="' + esc(f[0]) + '"' + (S.folder === f[0] ? ' selected' : '') + ' translate="no">' + esc(f[1]) + ' (' + n(f[0]) + ')</option>').join('') + '</select>';
    }
    function drawChats(){
      drawFolders();
      const list = S.chats.filter(c => S.folder === 'all' || (S.folder === 'none' ? !c.folder_id : c.folder_id === S.folder));
      if (!list.length) { chatsEl.innerHTML = '<li class="as-none">' + esc(tr(S.chats.length ? 'No chats in this folder yet.' : 'Your saved chats show here.')) + '</li>'; return; }
      chatsEl.innerHTML = list.map(c => c.id === S.moving
        ? '<li class="is-ren"><form class="as-renf" data-movef="' + c.id + '"><label class="sr-only" for="asMove">' + esc(tr('Move to folder')) + '</label><select id="asMove" class="as-sel">' +
          '<option value="">' + esc(tr('No folder')) + '</option>' + (S.folders || []).map(f => '<option value="' + f.id + '"' + (c.folder_id === f.id ? ' selected' : '') + ' translate="no">' + esc(f.name) + '</option>').join('') + '</select>' +
          '<button type="submit" class="as-btn">' + esc(tr('Move')) + '</button><button type="button" class="as-link" data-movecancel="1">' + esc(tr('Cancel')) + '</button></form></li>'
        : c.id === S.renaming
        ? '<li class="is-ren"><form class="as-renf" data-renf="' + c.id + '"><label class="sr-only" for="asRen">' + esc(tr('Chat name')) + '</label><input id="asRen" maxlength="80" value="' + esc(c.title) + '">' +
          '<button type="submit" class="as-btn">' + esc(tr('Save')) + '</button><button type="button" class="as-link" data-rencancel="1">' + esc(tr('Cancel')) + '</button></form></li>'
        : '<li class="' + (c.id === S.chatId ? 'is-on' : '') + (c.pinned ? ' is-pin' : '') + (c.id === S.cmenu ? ' is-menu' : '') + (liveRun(c.id) ? ' is-live' : '') + '"' + (liveRun(c.id) ? ' title="' + esc(tr('Atlas is still answering here')) + '"' : '') + '><button type="button" class="as-open" data-id="' + c.id + '"><span translate="no">' + (c.pinned ? '<i class="as-pini" aria-label="' + esc(tr('Pinned')) + '">' + ICON.pin + '</i>' : '') + esc(c.title) + '</span><small>' + esc(ago(c.updated_at)) + '</small></button>' +
        '<button type="button" class="as-dots3" data-cmenu="' + c.id + '" aria-expanded="' + (c.id === S.cmenu) + '" aria-label="' + esc(tr('More for this chat')) + '">' + ICON.more + '</button>' +
        (c.id === S.cmenu ? '<span class="as-cmenu">' +
          (S.pins ? '<button type="button" data-pin="' + c.id + '" aria-pressed="' + (c.pinned ? 'true' : 'false') + '">' + esc(tr(c.pinned ? 'Unpin' : 'Pin to the top')) + '</button>' : '') +
          '<button type="button" data-ren="' + c.id + '">' + esc(tr('Rename')) + '</button>' +
          (window.AtlasShare ? '<button type="button" data-share="' + c.id + '">' + esc(tr('Share a read-only link')) + '</button>' : '') +
          (S.folders && S.folders.length ? '<button type="button" data-move="' + c.id + '">' + esc(tr('Move to folder')) + '</button>' : '') +
          '<button type="button" class="as-cdel" data-del="' + c.id + '">' + esc(tr('Delete')) + '</button></span>' : '') + '</li>').join('');
    }
    function msgHtml(m, i){
      if (m.role === 'user') return '<div class="as-m as-mine"><span class="as-who">' + esc(tr('You')) + (m.at ? ' · ' + esc(tm(m.at)) : '') + '</span>' +
        (m.files && m.files.length ? '<div class="as-mfiles">' + m.files.map(f => '<span class="as-fchip is-' + (f.kind === 'image' ? 'img' : 'doc') + '" translate="no">' + esc(f.name) + '</span>').join('') + '</div>' : '') +
        '<div class="as-bub" translate="no">' + esc(m.content) + '</div>' + xHtml(m, i) + '</div>';
      if (m.role === 'error') return '<div class="as-m as-ai as-err"><span class="as-who">Atlas</span><div class="as-bub">' + esc(m.content) +
        (m.code === 'connections' || /Tools, Connect|الأدوات، الاتصال/.test(m.content) ? ' <button type="button" class="as-link" data-act="connect">' + esc(tr('Open Tools, Connect')) + '</button>' : '') + '</div></div>';
      const body = m.live && !m.content ? '<span class="as-dots" aria-label="' + esc(tr('Thinking…')) + '"><i></i><i></i><i></i></span>' : md(splitAct(m.content).text) + (m.live ? '<span class="as-cur"></span>' : '');
      const bits = [];
      if (m.model) bits.push('<span translate="no">' + esc(modelName(m.model)) + '</span>');
      if (m.first) bits.push('<span>' + esc(secs(m.first)) + ' ' + esc(tr('to first word')) + '</span>');
      else if (m.ms) bits.push('<span>' + esc(secs(m.ms)) + '</span>');
      if (m.model) bits.push('<span>' + esc(m.cost ? '$' + (+m.cost).toFixed(4) : tr('Free')) + '</span>');
      if (m.used && m.used.length) bits.push('<button type="button" class="as-used" data-used="' + i + '" aria-expanded="' + (m.showUsed ? 'true' : 'false') + '">' + esc(m.used.length === 1 ? tr('Used 1 memory') : tr('Used {} memories').replace('{}', m.used.length)) + '</button>');
      const meta = m.live || !m.content ? '' : '<div class="as-meta">' + bits.join('') + '<button type="button" data-copy="' + i + '">' + esc(tr('Copy')) + '</button>' +
        '<button type="button" data-say="' + i + '" aria-label="' + esc(tr('Listen')) + '">' + esc(tr(S.saying === i ? 'Stop' : 'Listen')) + '</button>' +
        '<button type="button" class="as-vote' + (m.vote === 1 ? ' is-on' : '') + '" data-vote="' + i + '" data-v="1" aria-label="' + esc(tr('Good answer')) + '" aria-pressed="' + (m.vote === 1) + '">+1</button>' +
        '<button type="button" class="as-vote' + (m.vote === -1 ? ' is-on' : '') + '" data-vote="' + i + '" data-v="-1" aria-label="' + esc(tr('Not good')) + '" aria-pressed="' + (m.vote === -1) + '">−1</button></div>';
      const usedList = m.showUsed && m.used && m.used.length ? '<ul class="as-usedl">' + m.used.map(u => '<li translate="no">' + esc(u.text) + '</li>').join('') + '</ul>' : '';
      return '<div class="as-m as-ai"><span class="as-who">Atlas' + (m.at ? ' · ' + esc(tm(m.at)) : '') + '</span>' + intentHtml(m) + chipsHtml(m) + '<div class="as-bub" translate="no">' + body + '</div>' + srcHtml(m) + meta + xHtml(m, i) + usedList + actHtml(m, i) + suggestHtml(m, i) + repeatHtml(m, i) + '</div>';
    }
    const xHtml = (m, i) => (window.AtlasX && window.AtlasX.msgExtra ? window.AtlasX.msgExtra(m, i) : '');
    // skill, tools and brain notes above an answer; numbered sources under it
    function chipsHtml(m){
      const c = [];
      if (m.skill) c.push('<span class="as-chip is-skill">' + ICON.bolt + esc(tr('Skill')) + ': <b translate="no">' + esc(m.skill.name) + '</b></span>');
      (m.tools || []).forEach(x => c.push('<span class="as-chip' + (x.status === 'running' ? ' is-now' : '') + '">' + esc(tr(TOOL_LAB[x.name] || x.name)) + (x.what ? ': <span translate="no">' + esc(x.what) + '</span>' : '') + '</span>'));
      if (m.note) c.push('<span class="as-chip is-note">' + esc(tr(m.note)) + '</span>');
      return c.length ? '<div class="as-chips">' + c.join('') + '</div>' : '';
    }
    function dayOf(at){ const d = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(at || '')); if (!d) return ''; try { return new Date(Date.UTC(+d[1], +d[2] - 1, +d[3], 12)).toLocaleDateString(lang() === 'ar' ? 'ar-EG' : 'en-US', { month:'short', day:'numeric', year:'numeric' }); } catch (_) { return d[0]; } }
    const safeHref = u => esc(/^https?:\/\//.test(String(u || '')) ? u : '#');
    function srcHtml(m){
      if (m.live) return '';
      let h = '';
      if (m.sources && m.sources.length) h += '<ol class="as-src">' + m.sources.map(x => '<li value="' + (+x.n || 0) + '"><a href="' + safeHref(x.url) + '" target="_blank" rel="noopener noreferrer" translate="no">' + esc(x.title || x.url) + '</a>' + (x.at ? ' <span class="as-src-at">· ' + esc(tr('read')) + ' ' + esc(dayOf(x.at)) + '</span>' : '') + '</li>').join('') + '</ol>';
      // answer double-check (Dec 18 2026): what the second brain thought
      if (m.checking) h += '<div class="as-check is-wait">' + esc(tr('A second brain is checking this answer…')) + '</div>';
      else if (m.check && !m.check.none) h += m.check.ok ? '<div class="as-check is-ok">' + esc(tr('Double-checked by')) + ' <span translate="no">' + esc(m.check.by) + '</span>: ' + esc(tr('nothing looks wrong.')) + '</div>'
        : '<div class="as-check is-bad"><b>' + esc(tr('A second brain')) + ' (<span translate="no">' + esc(m.check.by) + '</span>) ' + esc(tr('thinks something may be off')) + ':</b><ul>' + m.check.problems.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' + (m.check.better ? '<p>' + esc(tr('It suggests')) + ': ' + esc(m.check.better) + '</p>' : '') + '</div>';
      if (m.refs && m.refs.length) h += '<div class="as-refs"><span>' + esc(tr('Also checked')) + ':</span> ' + m.refs.slice(0, 4).map(x => (x.url ? '<a href="' + safeHref(x.url) + '" target="_blank" rel="noopener noreferrer" translate="no">' + esc(x.title) + '</a>' : '<span translate="no">' + esc(x.title) + '</span>') + (x.at ? ' <span class="as-src-at">(' + esc(tr('saved')) + ' ' + esc(dayOf(x.at)) + ')</span>' : '')).join(', ') + '</div>';
      return h;
    }
    function redrawLive(m){
      const last = msgsEl.lastElementChild; if (!last) return;
      const old = last.querySelector('.as-chips'), html = chipsHtml(m);
      if (old) old.outerHTML = html || ''; else if (html) { const bub = last.querySelector('.as-bub'); if (bub) bub.insertAdjacentHTML('beforebegin', html); }
    }
    // the routine Atlas is following, ticking each step as its heading streams in
    function intentHtml(m){
      const it = m.intent; if (!it || !Array.isArray(it.steps) || !it.steps.length) return '';
      const n = stepsReached(m.content), all = !m.live && n >= it.steps.length;
      return '<div class="as-icard"><div class="as-ich">' + ICON.bolt + '<span>' + esc(tr('Running intent')) + '</span><b translate="no">' + esc(it.name) + '</b></div><ol>' +
        it.steps.map((st, k) => '<li class="' + (all || k + 1 < n || (!m.live && k + 1 <= n) ? 'is-done' : k + 1 === n && m.live ? 'is-now' : '') + '" translate="no">' + esc(st) + '</li>').join('') + '</ol></div>';
    }
    function suggestHtml(m, i){
      const g = m.suggest; if (!g || m.live) return '';
      if (g.state === 'saved') return '<div class="as-scard is-done">' + esc(tr('Saved to memory.')) + ' <button type="button" class="as-link" data-act="mem">' + esc(tr('Open memory')) + '</button></div>';
      if (g.state === 'skipped') return '';
      return '<form class="as-scard" data-sug="' + i + '"><div class="as-sch">' + ICON.mem + '<span>' + esc(tr('Save this to memory?')) + '</span></div>' +
        '<textarea rows="2" maxlength="600" aria-label="' + esc(tr('Memory text')) + '" translate="no">' + esc(g.text) + '</textarea>' +
        '<div class="as-addrow">' + kindSel('', g.kind) + '<button type="submit" class="as-go"' + (g.state === 'saving' ? ' disabled' : '') + '>' + esc(tr(g.state === 'saving' ? 'Saving…' : 'Save')) + '</button>' +
        '<button type="button" class="as-btn" data-skip="' + i + '">' + esc(tr('Skip')) + '</button></div>' +
        (g.state === 'error' ? '<p class="as-ferr">' + esc(tr('Couldn’t save it. Try again in a minute.')) + '</p>' : '') + '</form>';
    }
    function repeatHtml(m, i){
      const r = m.repeat; if (!r || m.live || r.state === 'off') return '';
      return '<div class="as-scard"><div class="as-sch">' + ICON.bolt + '<span>' + esc(tr('You’ve asked something like this {} times.').replace('{}', r.n)) + '</span></div>' +
        '<p>' + esc(tr('Make it an intent so Atlas does it the same way each time?')) + '</p>' +
        '<div class="as-addrow"><button type="button" class="as-go" data-mkint="' + i + '">' + esc(tr('Make it an intent')) + '</button><button type="button" class="as-btn" data-norep="' + i + '">' + esc(tr('Not now')) + '</button></div></div>';
    }
    function drawMsgs(){
      const has = S.msgs.length > 0;
      stage.classList.toggle('has-msgs', has);
      q('#asSugs').hidden = has;
      msgsEl.innerHTML = has ? S.msgs.map(msgHtml).join('') : '';
      q('#asXWrap').hidden = !S.msgs.some(m => m.role === 'assistant' && m.content); if (q('#asXWrap').hidden) showX(false);
      if (has) msgsEl.scrollTop = msgsEl.scrollHeight;
      setTitle();
    }
    function updateLive(m){
      const last = msgsEl.lastElementChild, bub = last && last.querySelector('.as-bub');
      if (!bub) { drawMsgs(); return; }
      const near = msgsEl.scrollHeight - msgsEl.scrollTop - msgsEl.clientHeight < 90;
      bub.innerHTML = md(splitAct(m.content).text) + '<span class="as-cur"></span>';
      if (m.intent) { const ic = last.querySelector('.as-icard'); if (ic) ic.outerHTML = intentHtml(m); }
      if (near) msgsEl.scrollTop = msgsEl.scrollHeight;
    }

    // ---------- Round A21: files and photos ----------
    const MAX_FILE = 15 * 1048576, MAX_TEXT = 300000, IMG_SIDE = 1280;
    const kb = n => n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toFixed(1) + ' MB';
    function drawAtt(){
      const box = q('#asAtt'), list = S.att.length ? S.att : S.carry, carry = !S.att.length && S.carry.length > 0;
      box.hidden = !list.length && !S.attMsg;
      box.innerHTML = (carry ? '<span class="as-attl">' + esc(tr('Still using:')) + '</span>' : '') +
        list.map((a, i) => '<span class="as-fchip is-' + (a.kind === 'image' ? 'img' : 'doc') + (a.status === 'error' ? ' is-bad' : '') + '">' +
          (a.thumb ? '<img src="' + a.thumb + '" alt="">' : '') + '<span translate="no">' + esc(a.name) + '</span>' +
          '<small>' + esc(a.status === 'reading' ? tr('Reading…') : a.status === 'error' ? a.note : a.note || '') + '</small>' +
          '<button type="button" data-unatt="' + i + '" aria-label="' + esc(tr('Remove')) + ' ' + esc(a.name) + '">×</button></span>').join('') +
        (S.attMsg ? '<span class="as-attl is-msg">' + esc(S.attMsg) + '</span>' : '');
    }
    const attNote = msg => { S.attMsg = msg; drawAtt(); clearTimeout(S.attT); S.attT = setTimeout(() => { S.attMsg = ''; if (ok()) drawAtt(); }, 5000); };
    const kindOf = f => { if (/^image\//.test(f.type) || /\.(jpe?g|png|webp|heic)$/i.test(f.name)) return 'image'; const m = /\.(pdf|docx|txt|md|csv)$/i.exec(f.name || ''); return m ? m[1].toLowerCase() : ''; };
    async function shrink(file){
      const bmp = await createImageBitmap(file);
      const k = Math.min(1, IMG_SIDE / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
      c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); if (bmp.close) bmp.close();
      let url = c.toDataURL('image/jpeg', .85);
      if (url.length > 1400000) url = c.toDataURL('image/jpeg', .6);
      const t = document.createElement('canvas'), tk = 64 / Math.max(c.width, c.height); t.width = Math.round(c.width * tk); t.height = Math.round(c.height * tk);
      t.getContext('2d').drawImage(c, 0, 0, t.width, t.height);
      return { url, thumb:t.toDataURL('image/jpeg', .7) };
    }
    async function scanText(file){
      const tk = await token(); if (!tk) return '';
      if (file.size > 15 * 1024 * 1024) throw new Error(tr('That scan is over 15 MB. Send fewer pages or photos of the pages.'));
      const r = await fetch(API + '/read-file', { method:'POST', headers:{ Authorization:'Bearer ' + tk, 'x-file-name':encodeURIComponent(file.name || 'scan.pdf'), 'x-file-type':file.type || 'application/pdf' }, body:file });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error ? String(j.error) : tr('No text found. If it’s a scan, send a photo of the page instead.'));
      return String(j.text || '').trim();
    }
    async function readOne(a, file){
      try {
        if (a.kind === 'image') { const r = await shrink(file); a.url = r.url; a.thumb = r.thumb; a.note = kb(file.size); }
        else {
          const R = window.R67;
          let text = a.kind === 'pdf' ? (R && R.pdfText ? (await R.pdfText(file)).text : null)
            : a.kind === 'docx' ? (R && R.docxText ? (await R.docxText(file)).text : null) : await file.text();
          if (text == null) throw new Error(tr('This file can’t be read here.'));
          text = R && R.tidy ? R.tidy(text) : String(text).trim();
          // a scanned PDF has no text layer: Atlas reads the page images on the server (free Gemini key)
          if (text.length < 20 && a.kind === 'pdf') { a.note = tr('Reading the scanned pages…'); if (ok()) drawAtt(); text = await scanText(file); }
          if (text.length < 20) throw new Error(tr('No text found. If it’s a scan, send a photo of the page instead.'));
          a.cut = text.length > MAX_TEXT; a.text = text.slice(0, MAX_TEXT);
          a.note = a.cut ? tr('First part only') : kb(file.size);
        }
        a.status = 'ready';
      } catch (e) {
        a.status = 'error';
        a.note = a.kind === 'image' ? tr('This photo can’t be read here. Try a JPG or PNG.') : String(e && e.message || tr('This file can’t be read here.'));
      }
      if (ok()) drawAtt();
    }
    function addFiles(list){
      if (S.busy) return;
      S.carry = [];
      for (const file of Array.from(list || [])) {
        const kind = kindOf(file);
        if (!kind) { attNote(tr('Atlas reads PDF, Word, text files and photos.')); continue; }
        if (S.att.length >= 3) { attNote(tr('Up to 3 files at a time.')); break; }
        if (kind === 'image' && S.att.filter(a => a.kind === 'image').length >= 2) { attNote(tr('Up to 2 photos at a time.')); continue; }
        if (file.size > MAX_FILE) { attNote(tr('That file is over 15 MB.')); continue; }
        const a = { name:String(file.name || 'file').slice(0, 120), kind, status:'reading' };
        S.att.push(a); readOne(a, file);
      }
      drawAtt();
    }

    // ---------- Round A21: search all chats ----------
    const likeSafe = t => t.replace(/[\\%_]/g, m => '\\' + m);
    function snip(text, word){
      const t = String(text || '').replace(/\s+/g, ' '), i = t.toLowerCase().indexOf(word.toLowerCase());
      if (i < 0) return esc(t.slice(0, 110));
      const a = Math.max(0, i - 50), b = Math.min(t.length, i + word.length + 60);
      return (a ? '…' : '') + esc(t.slice(a, i)) + '<mark>' + esc(t.slice(i, i + word.length)) + '</mark>' + esc(t.slice(i + word.length, b)) + (b < t.length ? '…' : '');
    }
    async function findChats(raw){
      const word = raw.trim(), box = q('#asFound'), seq = ++S.findSeq;
      if (word.length < 2) { S.found = null; box.hidden = true; chatsEl.hidden = false; return; }
      box.hidden = false; chatsEl.hidden = true;
      box.innerHTML = '<li class="as-none">' + esc(tr('Searching…')) + '</li>';
      const pat = '%' + likeSafe(word) + '%';
      const [tr1, tr2] = await Promise.all([
        safe(db().from('assistant_chats').select('id,title,updated_at').eq('private', false).ilike('title', pat).order('updated_at', { ascending:false }).limit(20)),
        safe(db().from('assistant_messages').select('chat_id,content,created_at').ilike('content', pat).order('created_at', { ascending:false }).limit(60)),
      ]);
      if (!ok() || seq !== S.findSeq) return;
      if (tr1.error && tr2.error) { box.innerHTML = '<li class="as-none">' + esc(tr('Couldn’t search just now. Try again in a minute.')) + '</li>'; return; }
      const hits = new Map();
      for (const c of tr1.data || []) hits.set(c.id, { id:c.id, title:c.title, updated_at:c.updated_at, html:'' });
      for (const m of tr2.data || []) {
        const h = hits.get(m.chat_id);
        if (h && h.html) continue;
        if (h) h.html = snip(m.content, word);
        else hits.set(m.chat_id, { id:m.chat_id, title:null, updated_at:m.created_at, html:snip(m.content, word) });
      }
      const need = [...hits.values()].filter(h => !h.title).map(h => h.id);
      for (const h of hits.values()) if (!h.title) { const c = S.chats.find(x => x.id === h.id); if (c) h.title = c.title; }
      const still = need.filter(id => !hits.get(id).title);
      if (still.length) {
        const r = await safe(db().from('assistant_chats').select('id,title,updated_at').in('id', still.slice(0, 60)));
        if (!ok() || seq !== S.findSeq) return;
        for (const c of (r && r.data) || []) { const h = hits.get(c.id); if (h) h.title = c.title; }
      }
      S.found = [...hits.values()].filter(h => h.title).slice(0, 30);
      box.innerHTML = S.found.length ? S.found.map(h => '<li><button type="button" class="as-open as-hit" data-id="' + h.id + '"><span translate="no">' + esc(h.title) + '</span>' +
        (h.html ? '<small class="as-snip" translate="no">' + h.html + '</small>' : '<small>' + esc(ago(h.updated_at)) + '</small>') + '</button></li>').join('')
        : '<li class="as-none">' + esc(tr('No chats mention that.')) + '</li>';
    }

    // ---------- Round A21: export a chat ----------
    const plainMd = t => String(t || '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/^#{1,4}\s*/gm, '').replace(/`([^`]+)`/g, '$1');
    const chatName = () => (S.title || tr('Atlas chat')).replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 60) || 'Atlas chat';
    function exportText(){
      const lines = [chatName(), tr('Atlas chat') + ' · ' + fmtDay(new Date()), ''];
      for (const m of S.msgs) {
        if (m.role !== 'user' && m.role !== 'assistant') continue;
        lines.push((m.role === 'user' ? tr('You') : 'Atlas') + (m.at ? ' · ' + tm(m.at) : '') + (m.files && m.files.length ? ' · ' + m.files.map(f => f.name).join(', ') : ''));
        lines.push(plainMd(m.content), '');
      }
      return lines.join('\n');
    }
    function exportHtml(){
      return '<h1>' + esc(chatName()) + '</h1>' + S.msgs.filter(m => (m.role === 'user' || m.role === 'assistant') && m.content).map(m =>
        '<p><b>' + esc(m.role === 'user' ? tr('You') : 'Atlas') + (m.at ? ' · ' + esc(tm(m.at)) : '') + '</b></p>' + (m.role === 'user' ? '<p>' + esc(m.content).replace(/\n/g, '<br>') + '</p>' : md(m.content))).join('');
    }
    async function exportWord(){
      if (!window.DocxFill) throw new Error('word');
      const blob = await window.DocxFill.fill(window.DocxFill.fromText(exportText().replace(/\{/g, '{\u200b')), () => null);
      const a = document.createElement('a'), url = URL.createObjectURL(blob);
      a.href = url; a.download = chatName() + '.docx'; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    }
    // Copies the chat (with its formatting) first, then opens a new Google Doc, so he only pastes
    async function exportGdoc(){
      const st = window.AtlasMore && window.AtlasMore.status();
      if (st && st.google && st.google.connected) {
        try {
          const r = await api('/export-doc', { title:chatName(), text:exportText() });
          if (r && r.link) { window.open(r.link, '_blank', 'noopener'); return 'drive'; }
        } catch (_) {}
      }
      const html = exportHtml(), text = exportText();
      try {
        if (window.ClipboardItem && navigator.clipboard && navigator.clipboard.write) await navigator.clipboard.write([new ClipboardItem({ 'text/html':new Blob([html], { type:'text/html' }), 'text/plain':new Blob([text], { type:'text/plain' }) })]);
        else await navigator.clipboard.writeText(text);
      } catch (_) { return false; }
      window.open('https://docs.new', '_blank', 'noopener');
      return true;
    }
    function xNote(msg){
      const m = q('#asXMenu'); let p = m.querySelector('.as-xok');
      if (!p) { p = document.createElement('p'); p.className = 'as-xok'; m.appendChild(p); }
      p.textContent = msg;
    }
    const showX = on => { const m = q('#asXMenu'); m.hidden = !on; q('[data-act=export]').setAttribute('aria-expanded', on ? 'true' : 'false'); if (!on) { const p = m.querySelector('.as-xok'); if (p) p.remove(); } };


    // ---------- Round A21: portal actions. Atlas only proposes; nothing is written until Amr presses Confirm ----------
    const ACT_KINDS = { task:'Add a task', reminder:'Set a reminder', block:'Add to your day plan', client_note:'Add a client note' };
    const FENCE = String.fromCharCode(96).repeat(3);   // three backticks, spelled out so the page's text checks read this file right
    const ACT_START = new RegExp(FENCE + '\\s*atlas-action', 'i'), ACT_TAIL = new RegExp(FENCE + '\\s*([a-z-]+)$', 'i');
    const BY_ATLAS = 'Added by Atlas.';   // saved with the row, in English like the rest of his portal data
    const BLOCK_KINDS = ['work', 'study', 'gym', 'personal', 'calls', 'rest'];
    const ACT_LINK = { task:'#tasks', reminder:'', block:'#dayplan', client_note:'#clients' };
    // the answer's text without the action block (a half-written block is hidden while it streams in)
    function splitAct(text){
      const s = String(text || ''), k = s.search(ACT_START);
      if (k < 0) { const tail = ACT_TAIL.exec(s); return { text:tail && 'atlas-action'.startsWith(tail[1].toLowerCase()) ? s.slice(0, tail.index).trimEnd() : s, raw:null }; }
      const head = s.slice(k), nl = head.indexOf('\n'), rest = nl >= 0 ? head.slice(nl + 1) : '', end = rest.indexOf(FENCE);
      return { text:s.slice(0, k).trimEnd(), raw:end >= 0 ? rest.slice(0, end) : null };
    }
    const isDay = v => /^\d{4}-\d\d-\d\d$/.test(v) && !isNaN(Date.parse(v + 'T00:00:00Z')) && new Date(v + 'T00:00:00Z').toISOString().slice(0, 10) === v;
    const isHm = v => /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
    const str = (v, max) => (typeof v === 'string' || typeof v === 'number') ? String(v).replace(/\s+/g, ' ').trim().slice(0, max) : '';
    // Cairo wall-clock time to the exact moment (Egypt moves its clocks in summer, so the offset is looked up)
    function cairoAt(day, hm){
      const [y, mo, d] = day.split('-').map(Number), [h, mi] = hm.split(':').map(Number);
      const want = Date.UTC(y, mo - 1, d, h, mi);
      let t = want - 2 * 3600000;
      for (let k = 0; k < 2; k++) {
        const p = {}; new Intl.DateTimeFormat('en-US', { timeZone:TZ, year:'numeric', month:'numeric', day:'numeric', hour:'numeric', minute:'numeric', hourCycle:'h23' }).formatToParts(new Date(t)).forEach(x => { p[x.type] = +x.value; });
        t += want - Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute);
      }
      return new Date(t);
    }
    // checks what Atlas proposed; anything odd becomes a plain note instead of a card that could write it
    function readAct(raw){
      let o; try { o = JSON.parse(String(raw).trim()); } catch (_) { return { bad:tr('Atlas tried to suggest a change but it came out garbled. Ask again.') }; }
      if (!o || typeof o !== 'object' || !ACT_KINDS[o.kind]) return { bad:tr('Atlas suggested a kind of change it can’t make.') };
      const a = { kind:o.kind };
      if (o.kind === 'task') {
        a.title = str(o.title, 300); if (!a.title) return { bad:tr('The task had no title. Ask again with what to call it.') };
        a.notes = str(o.notes, 2000) || null;
        a.due = isDay(str(o.due, 10)) ? str(o.due, 10) : null;
        a.priority = ['low', 'normal', 'high'].includes(o.priority) ? o.priority : 'normal';
      } else if (o.kind === 'reminder') {
        a.text = str(o.text, 300);
        const at = /^(\d{4}-\d\d-\d\d)[ T](\d\d:\d\d)/.exec(str(o.at, 25));
        if (!a.text || !at || !isDay(at[1]) || !isHm(at[2])) return { bad:tr('The reminder needs what and when. Ask again with a day and time.') };
        a.day = at[1]; a.hm = at[2]; a.when = cairoAt(a.day, a.hm).toISOString();
        if (Date.parse(a.when) < Date.now() - 60000) return { bad:tr('That reminder time has already passed. Ask again with a later time.') };
      } else if (o.kind === 'block') {
        a.title = str(o.title, 160); a.day = str(o.day, 10); a.start = str(o.start, 5); a.end = str(o.end, 5);
        if (!a.title || !isDay(a.day) || !isHm(a.start) || !isHm(a.end) || a.start === a.end) return { bad:tr('The day plan block needs a title, a day and start and end times. Ask again.') };
        a.bkind = BLOCK_KINDS.includes(o.type) ? o.type : 'work';
      } else {
        a.client = str(o.client, 120); a.note = str(o.note, 3000);
        if (!a.client || !a.note) return { bad:tr('The client note needs the client and the note. Ask again.') };
      }
      return a;
    }
    const longDay = day => new Intl.DateTimeFormat(lang() === 'ar' ? 'ar-EG' : 'en-US', { timeZone:'UTC', weekday:'long', month:'short', day:'numeric' }).format(new Date(day + 'T12:00:00Z'));
    const hm12 = hm => { const [h, mi] = hm.split(':').map(Number); return (h % 12 || 12) + ':' + String(mi).padStart(2, '0') + ' ' + (h < 12 ? 'AM' : 'PM'); };
    const nyAt = iso => new Intl.DateTimeFormat('en-US', { timeZone:'America/New_York', hour:'numeric', minute:'2-digit' }).format(new Date(iso));
    function actRows(a, x){
      const row = (k, v) => v ? '<div class="as-row"><span class="t">' + esc(tr(k)) + '</span><span translate="no">' + esc(v) + '</span></div>' : '';
      if (a.kind === 'task') return row('Task', a.title) + row('Due', a.due ? longDay(a.due) : tr('No date')) + row('Priority', tr(a.priority[0].toUpperCase() + a.priority.slice(1))) + row('Notes', a.notes);
      if (a.kind === 'reminder') return row('Remind me', a.text) + row('When', longDay(a.day) + ' · ' + hm12(a.hm) + ' ' + tr('Cairo')) + row('New York', nyAt(a.when));
      if (a.kind === 'block') return row('Block', a.title) + row('Day', longDay(a.day)) + row('Time', hm12(a.start) + ' to ' + hm12(a.end) + ' ' + tr('Cairo')) + row('Type', tr(a.bkind[0].toUpperCase() + a.bkind.slice(1)));
      const m = x.matches;
      const who = !m ? '<div class="as-row"><span class="t">' + esc(tr('Client')) + '</span><span>' + esc(tr('Finding…')) + '</span></div>'
        : m.length === 1 ? row('Client', m[0].name)
        : m.length ? '<div class="as-row"><label class="t" for="asActCo">' + esc(tr('Client')) + '</label><select id="asActCo" data-actco="1">' + m.map(c => '<option value="' + c.id + '"' + (+x.pick === c.id ? ' selected' : '') + ' translate="no">' + esc(c.name) + '</option>').join('') + '</select></div>'
        : '<div class="as-row"><span class="t">' + esc(tr('Client')) + '</span><span>' + esc(tr('No client named “{}” in your portal.').replace('{}', a.client)) + '</span></div>';
      return who + row('Note', a.note);
    }
    function actHtml(m, i){
      if (m.live || !m.content) return '';
      const raw = splitAct(m.content).raw; if (raw == null) return '';
      if (!m.act) { const a = readAct(raw); m.act = a.bad ? { bad:a.bad } : { a, state:'ask' }; if (a.kind === 'client_note') findClient(m); }
      const x = m.act;
      if (x.bad) return '<div class="as-scard as-act is-bad"><p>' + esc(x.bad) + '</p></div>';
      const a = x.a, title = tr(ACT_KINDS[a.kind]);
      if (x.state === 'done') return '<div class="as-scard as-act is-done">' + ICON.check + '<span>' + esc(tr({ task:'Task added.', reminder:'Reminder set. The portal bell will ring at that time.', block:'Added to your day plan.', client_note:'Client note added.' }[a.kind])) + '</span>' +
        (ACT_LINK[a.kind] ? ' <a class="as-link" href="' + ACT_LINK[a.kind] + '">' + esc(tr('Open')) + '</a>' : '') + '</div>';
      if (x.state === 'dismissed') return '<div class="as-scard as-act is-off">' + esc(tr('Dismissed. Nothing was changed.')) + '</div>';
      const can = a.kind !== 'client_note' || (x.matches && x.matches.length);
      return '<div class="as-scard as-act" data-actbox="' + i + '"><div class="as-sch">' + (a.kind === 'reminder' ? ICON.bell : ICON.bolt) + '<span>' + esc(title) + '</span><em>' + esc(tr('Waits for your Confirm')) + '</em></div>' +
        '<div class="as-actrows">' + actRows(a, x) + '</div>' +
        '<div class="as-addrow"><button type="button" class="as-go" data-actok="' + i + '"' + (!can || x.state === 'running' ? ' disabled' : '') + '>' + esc(tr(x.state === 'running' ? 'Saving…' : 'Confirm')) + '</button>' +
        '<button type="button" class="as-btn" data-actno="' + i + '"' + (x.state === 'running' ? ' disabled' : '') + '>' + esc(tr('Dismiss')) + '</button></div>' +
        (x.err ? '<p class="as-ferr">' + esc(x.err) + '</p>' : '') + '</div>';
    }
    async function findClient(m){
      const words = m.act.a.client.replace(/[\\%_]/g, c => String.fromCharCode(92) + c);
      const r = await safe(db().from('companies').select('id,name').ilike('name', '%' + words + '%').order('name').limit(8));
      if (!ok() || !m.act) return;
      m.act.matches = r.error ? [] : (r.data || []);
      if (m.act.matches.length) m.act.pick = m.act.matches[0].id;
      redrawKeep();
    }
    const redrawKeep = () => { const top = msgsEl.scrollTop; drawMsgs(); msgsEl.scrollTop = top; };
    async function logAct(m, status, result){
      await safe(db().from('assistant_actions').insert({ message_id:m.id || null, kind:m.act.a.kind, payload:m.act.a, status, result:result || null }));
    }
    async function runAct(m){
      const x = m.act, a = x.a; if (!x || x.state === 'running' || x.state === 'done') return;
      x.state = 'running'; x.err = ''; redrawKeep();
      let r;
      if (a.kind === 'task') r = await safe(db().from('portal_tasks').insert({ title:a.title, notes:[a.notes, BY_ATLAS].filter(Boolean).join('\n\n'), due_on:a.due, priority:a.priority, status:'todo', assigned_to:uid(), created_by:uid() }).select('id').single());
      else if (a.kind === 'reminder') r = await safe(db().from('assistant_reminders').insert({ text:a.text, due_at:a.when, chat_id:S.priv ? null : S.chatId }).select('id').single());
      else if (a.kind === 'block') r = await safe(db().from('me_day_blocks').insert({ day:a.day, starts:a.start, ends:a.end, title:a.title, kind:a.bkind, note:BY_ATLAS }).select('id').single());
      else {
        const co = (x.matches || []).find(c => c.id === +x.pick); if (!co) { x.state = 'ask'; x.err = tr('Pick the client first.'); redrawKeep(); return; }
        r = await safe(db().from('client_touches').insert({ company_id:co.id, channel:'other', note:a.note, at:new Date().toISOString() }).select('id').single());
      }
      if (!ok()) return;
      if (r.error) { x.state = 'ask'; x.err = tr('Couldn’t save it. Nothing was changed. Try again in a minute.'); redrawKeep(); logAct(m, 'failed', { error:String(r.error.message || r.error).slice(0, 200) }); return; }
      x.state = 'done'; redrawKeep();
      logAct(m, 'done', { id:r.data && r.data.id });
      if (a.kind === 'reminder') loadRems();
    }

    // ---------- Round A21: reminders (side panel; the portal bell rings for them) ----------
    async function loadRems(){
      const r = await safe(db().from('assistant_reminders').select('id,text,due_at').is('done_at', null).order('due_at').limit(6));
      if (!ok()) return;
      S.rems = r.error ? null : (r.data || []); drawRems();
    }
    function drawRems(){
      const box = q('#asRems'); if (!box) return;
      if (S.rems == null) { box.innerHTML = '<li class="as-none">' + esc(tr('Reminders show here.')) + '</li>'; return; }
      if (!S.rems.length) { box.innerHTML = '<li class="as-none">' + esc(tr('No reminders. Ask Atlas to remind you of something.')) + '</li>'; return; }
      const now = Date.now();
      box.innerHTML = S.rems.map(x => '<li class="' + (Date.parse(x.due_at) <= now ? 'is-due' : '') + '"><span translate="no">' + esc(x.text) + '</span><small>' +
        esc((sameCairoDay(x.due_at, new Date()) ? tr('Today') : new Intl.DateTimeFormat(lang() === 'ar' ? 'ar-EG' : 'en-US', { timeZone:TZ, weekday:'short', month:'short', day:'numeric' }).format(new Date(x.due_at))) + ' · ' + tm(x.due_at)) + '</small>' +
        '<button type="button" class="as-link" data-remdone="' + x.id + '">' + esc(tr('Done')) + '</button></li>').join('');
    }

    // ---------- loading ----------
    async function loadChats(){
      let r = await safe(db().from('assistant_chats').select('id,title,updated_at,pinned,folder_id,agent_id').eq('private', false).order('pinned', { ascending:false }).order('updated_at', { ascending:false }).limit(120));
      S.pins = !r.error;
      if (r.error) r = await safe(db().from('assistant_chats').select('id,title,updated_at').eq('private', false).order('updated_at', { ascending:false }).limit(60));
      if (!ok()) return;
      if (r.error) { chatsEl.innerHTML = '<li class="as-none">' + esc(tr('Couldn’t load your chats. Try again in a minute.')) + '</li>'; return; }
      S.chats = r.data || []; sortChats(); drawChats();
    }
    const sortChats = () => S.chats.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || String(b.updated_at).localeCompare(String(a.updated_at)));
    async function loadUnits(){
      const r = await safe(db().rpc('assistant_usage_today'));
      if (!ok() || r.error || !r.data) return;
      showUnits(r.data.neurons);
      if (S.units >= LIMIT - 150) setState('asleep', 'Resting until 2:00 AM Cairo');
    }
    async function openChat(id){
      if (S.busy && S.chatId === id) { showChats(false); return; }
      detach();
      let c = S.chats.find(x => x.id === id);
      if (!c && S.found) { const f = S.found.find(x => x.id === id); if (f) { c = { id, title:f.title, updated_at:f.updated_at }; S.chats.push(c); } }
      if (!c) return;
      S.carry = []; drawAtt();
      S.chatId = id; S.priv = false; S.title = c.title; privUi(); drawChats(); showChats(false);
      setAgent(c.agent_id ? { agentId:c.agent_id, name:(window.AtlasMore && (window.AtlasMore.agents().find(a => a.id === c.agent_id) || {}).name) || tr('Agent') } : null);
      const lr = liveRun(id);
      if (lr) {   // still answering in this chat: show it as it writes
        S.msgs = lr.msgs; S.run = lr; S.ctl = lr.ctl; setBusy(true); setState('talking', 'Writing…');
        stage.classList.add('has-msgs'); q('#asTitle').textContent = c.title; drawMsgs(); return;
      }
      S.msgs = []; drawMsgs(); stage.classList.add('has-msgs'); q('#asTitle').textContent = c.title;
      msgsEl.innerHTML = '<p class="as-none">' + esc(tr('Loading…')) + '</p>';
      const r = await safe(db().from('assistant_messages').select('id,role,content,model,ms,brain,meta,created_at').eq('chat_id', id).order('created_at').limit(300));
      if (!ok() || S.chatId !== id) return;
      if (r.error) { S.msgs = [{ role:'error', content:tr('Couldn’t load this chat. Try again in a minute.') }]; drawMsgs(); return; }
      S.msgs = (r.data || []).map(m => ({ id:m.id, role:m.role, content:m.content, model:m.model, ms:m.ms, at:m.created_at, used:m.meta && m.meta.used, intent:m.meta && m.meta.intent, files:m.meta && m.meta.files,
        tools:m.meta && m.meta.tools, sources:m.meta && m.meta.sources, refs:m.meta && m.meta.refs, check:m.meta && m.meta.check, smart:m.meta && m.meta.smart, skill:m.meta && m.meta.skill, alt:m.meta && m.meta.alt, brain:m.brain }));
      if (window.AtlasX && window.AtlasX.foldVers) S.msgs = window.AtlasX.foldVers(S.msgs);
      // a proposal that was already confirmed or dismissed shows how it ended, not a fresh Confirm button
      const asked = S.msgs.filter(m => m.role === 'assistant' && splitAct(m.content).raw != null).map(m => m.id);
      if (asked.length) {
        const ar = await safe(db().from('assistant_actions').select('message_id,status').in('message_id', asked.slice(-60)));
        if (!ok() || S.chatId !== id) return;
        const st = {}; (ar.data || []).forEach(x => { if (x.status !== 'failed') st[x.message_id] = x.status; });
        S.msgs.forEach(m => { if (st[m.id]) { const a = readAct(splitAct(m.content).raw); if (!a.bad) m.act = { a, state:st[m.id] }; } });
      }
      drawMsgs(); ask.focus();
    }
    function newChat(){
      detach();
      if (S.set.start_private && !S.priv) { S.priv = true; privUi(); }
      S.chatId = null; S.msgs = []; S.title = ''; S.carry = []; drawAtt(); drawChats(); drawMsgs(); showChats(false);
      if (S.agentId || S.team) { setAgent(null); ask.placeholder = tr('Ask Atlas anything…'); }
      ask.focus();
    }
    function privUi(){
      el.querySelectorAll('[data-act=priv]').forEach(b => b.setAttribute('aria-pressed', S.priv ? 'true' : 'false'));
      q('#asPrivNote').hidden = !S.priv; q('#asPrivPill').hidden = !S.priv;
    }

    // ---------- saving (never for private chats) ----------
    async function saveUser(text, files, run){
      run = run || { chatId:S.chatId, priv:S.priv, agentId:S.agentId, folder:S.folder, msgs:S.msgs };
      if (run.priv) return;
      if (!run.chatId) {
        const title = text.replace(/\s+/g, ' ').trim().slice(0, 60) || 'New chat';
        const row = { title, private:false };
        if (run.agentId) row.agent_id = run.agentId;
        if (/^[0-9a-f-]{36}$/.test(run.folder)) row.folder_id = run.folder;
        const r = await safe(db().from('assistant_chats').insert(row).select('id,title,updated_at,pinned,folder_id,agent_id').single());
        if (r.error || !r.data) return;
        run.chatId = r.data.id; if (S.msgs === run.msgs) S.chatId = r.data.id; S.chats.unshift(r.data); if (ok()) drawChats();
      }
      await safe(db().from('assistant_messages').insert({ chat_id:run.chatId, role:'user', content:text.slice(0, 40000), meta:files && files.length ? { files } : null }));
    }
    async function saveAnswer(m, chatId, priv){
      if ((priv === undefined ? S.priv : priv) || !chatId || !m.content) return;
      const meta = {};
      if (m.used && m.used.length) meta.used = m.used;
      if (m.intent) meta.intent = { id:m.intent.id, name:m.intent.name, steps:m.intent.steps };
      if (m.tools && m.tools.length) meta.tools = m.tools.map(x => ({ name:x.name, what:x.what }));
      if (m.sources && m.sources.length) meta.sources = m.sources;
      if (m.refs && m.refs.length) meta.refs = m.refs;
      if (m.check && !m.check.none) meta.check = m.check;
      if (m.smart) meta.smart = m.smart;
      if (m.skill) meta.skill = m.skill;
      if (m.prevVers) meta.alt = true;
      const r = await safe(db().from('assistant_messages').insert({ chat_id:chatId, role:'assistant', content:m.content.slice(0, 40000), brain:m.pick === 'deep' || m.service && m.service !== 'workers-ai' ? (m.service === 'claude' ? 'claude' : 'deep') : 'quick', model:m.model || null, ms:m.ms || null, tokens_in:m.tin || null, tokens_out:m.tout || null, meta:Object.keys(meta).length ? meta : null }).select('id').single());
      if (r && r.data) m.id = r.data.id;
      const c = S.chats.find(x => x.id === chatId);
      if (c) { c.updated_at = new Date().toISOString(); sortChats(); if (ok()) drawChats(); }
    }

    // ---------- asking ----------
    async function token(){
      const r = await safe(db().auth.getSession());
      return r && r.data && r.data.session && r.data.session.access_token;
    }
    async function go(text, opt){
      text = String(text || '').trim();
      if (S.busy) return;
      const again = opt && opt.again;   // { vers:[earlier answers] }: ask the same question again without a new user message
      if (!again && window.AtlasX && window.AtlasX.intercept && window.AtlasX.intercept(text, S.att.length > 0)) { ask.value = ''; grow(); return; }
      if (S.att.some(a => a.status === 'reading')) { attNote(tr('Still reading your file. Send again in a moment.')); return; }
      const att = (S.att.length ? S.att : S.carry).filter(a => a.status === 'ready');
      if (!text && !S.att.length) return;
      if (!text) text = tr(att.some(a => a.kind !== 'image') ? 'Summarize this file.' : 'What does this photo show?');
      const files = att.map(a => ({ name:a.name, kind:a.kind }));
      if (S.att.length) { S.carry = S.att.filter(a => a.status === 'ready'); S.att = []; }
      drawAtt();
      ask.value = ''; grow();
      if (!S.msgs.length) S.title = text.replace(/\s+/g, ' ').slice(0, 60);
      if (!again) S.msgs.push({ role:'user', content:text, at:new Date().toISOString(), files:files.length ? files : undefined });
      const ans = { role:'assistant', content:'', live:true, at:new Date().toISOString(), prevVers:again ? again.vers : undefined };
      if (!again && window.AtlasX && window.AtlasX.onSend) window.AtlasX.onSend(text);
      S.msgs.push(ans); drawMsgs();
      const run = { msgs:S.msgs, chatId:S.chatId, priv:S.priv, agentId:S.agentId, folder:S.folder, ans, ctl:null };
      const here = () => S.msgs === run.msgs;
      RUNS.add(run); S.run = run;
      setBusy(true); setState('thinking', 'Thinking…');
      const t0 = performance.now();
      const history = S.msgs.filter(m => (m.role === 'user' || m.role === 'assistant') && m !== ans && m.content).slice(-24).map(m => ({ role:m.role, content:m.content }));
      const fail = (msg, code) => { const i = run.msgs.indexOf(ans); if (i >= 0) run.msgs[i] = { role:'error', content:tr(msg), code }; };
      let saving = Promise.resolve();
      try {
        const tk = await token();
        if (!tk) { fail('Your sign-in ended. Sign in again with your authenticator code.'); return; }
        run.ctl = new AbortController(); if (S.run === run) S.ctl = run.ctl;
        const req = fetch(API + '/chat', { method:'POST', signal:run.ctl.signal, headers:{ 'Content-Type':'application/json', Authorization:'Bearer ' + tk }, body:JSON.stringify({ messages:history, lang:lang(), private:S.priv, settings:{ length:S.set.answer_length, answerLang:S.set.lang, cards:S.set.memory_cards, match:S.set.memory_match, check:(() => { try { return localStorage.getItem('as-check') || 'important'; } catch (_) { return 'important'; } })(), duel:window.AtlasSmart ? window.AtlasSmart.duel() : undefined, off:window.AtlasOff ? window.AtlasOff() : undefined }, mode:window.AtlasSmart ? window.AtlasSmart.mode(text) : undefined, redo:window.AtlasSmart && window.AtlasSmart.redo ? window.AtlasSmart.redo() : undefined, device:window.innerWidth < 640 ? 'phone' : 'wide',
          files:att.filter(a => a.kind !== 'image').map(a => ({ name:a.name, text:a.text })), images:att.filter(a => a.kind === 'image').map(a => a.url), actions:true,
          brain:S.brain, style:window.AtlasPlus && window.AtlasPlus.style() || undefined, chat_id:S.chatId || undefined, agent_id:S.agentId || undefined, team:S.team || undefined }) });
        saving = again ? Promise.resolve() : saveUser(text, files, run);   // saving runs alongside the answer, so it never slows the first word
        const res = await req;
        if (!res.ok || !res.body) {
          const j = await res.json().catch(() => ({}));
          if (res.status === 429) { fail(j.message || 'Today’s free units are used up. The Quick brain starts again at 2:00 AM Cairo time.'); setState('asleep', 'Resting until 2:00 AM Cairo'); showUnits(LIMIT); return; }
          if (res.status === 403 || res.status === 401) { fail('Only Amr can use the assistant. Sign in again with your authenticator code.'); return; }
          if (res.status === 423) { fail('Atlas is stopped. Press Resume to turn it back on.'); showStopped(true); return; }
          fail(j.error ? tr(j.error) + (j.hint ? ' ' + tr(j.hint) : '') : 'The assistant couldn’t answer just now. Try again in a minute.', j.code); return;
        }
        const reader = res.body.getReader(), dec = new TextDecoder();
        let buf = '';
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream:true });
          let k;
          while ((k = buf.indexOf('\n\n')) >= 0) {
            const evt = buf.slice(0, k); buf = buf.slice(k + 2);
            const line = evt.split('\n').find(l => l.startsWith('data:')); if (!line) continue;
            let j; try { j = JSON.parse(line.slice(5).trim()); } catch (_) { continue; }
            if (j.t) {
              if (!ans.first) { ans.first = Math.max(1, Math.round(performance.now() - t0)); if (here()) setState('talking', 'Writing…'); }
              ans.content += j.t; if (ok() && here()) updateLive(ans);
            }
            else if (j.ctx) { ans.used = (j.ctx.memories || []).slice(0, 8); if (j.ctx.intent) { ans.intent = j.ctx.intent; if (ok() && here()) drawMsgs(); } }
            else if (j.tool) { const tl = ans.tools || (ans.tools = []), same = tl.find(x => x.name === j.tool.name && x.status === 'running'); if (same && j.tool.status === 'done') same.status = 'done'; else if (!same) tl.push({ name:j.tool.name, status:j.tool.status, what:String((j.tool.args && (j.tool.args.q || j.tool.args.query || j.tool.args.url || j.tool.args.what)) || '').slice(0, 80) }); if (ok()) redrawLive(ans); }
            else if (j.sources) ans.sources = (j.sources || []).slice(0, 12);
            else if (j.refs) ans.refs = (j.refs || []).slice(0, 4).map(x => ({ title:String(x.title || ''), url:x.url || null, at:x.at || null }));
            else if (j.remembered) ans.note = tr('Remembered your answer') + ': ' + String(j.remembered.text || '').slice(0, 140);
            else if (j.skill) ans.skill = { name:String(j.skill.name || '') };
            else if (j.note) ans.note = String(j.note);
            else if (j.brain && j.brain.pick) { ans.pick = j.brain.pick; if (ok() && here()) setState('thinking', j.brain.pick === 'deep' ? 'Thinking deeper…' : j.brain.pick === 'claude' ? 'Asking Claude…' : 'Thinking…'); }
            else if (j.suggest) ans.suggest = { text:String(j.suggest.text || ''), kind:j.suggest.kind || 'fact', state:'ask' };
            else if (j.repeat) ans.repeat = { n:+j.repeat.n || 3, says:text };
            else if (j.checking) { ans.checking = true; if (ok() && here()) setState('thinking', 'A second brain is checking this…'); }
            else if (j.check) { ans.checking = false; ans.check = j.check.none ? { none:true } : { ok:!!j.check.ok, by:String(j.check.by || ''), problems:(j.check.problems || []).slice(0, 3).map(String), better:String(j.check.better || '') }; if (ok() && here()) drawMsgs(); }
            else if (window.AtlasSmart && window.AtlasSmart.onEvent(j, ans, (k, t) => { if (ok() && here()) setState(k, t); })) { /* smartness events (Dec 20 2026): two answers, research steps, link and math checks */ }
            else if (j.done) { ans.model = j.model; ans.ms = j.ms; ans.service = j.service; ans.cost = j.cost; ans.tin = j.in; ans.tout = j.out; if (j.today != null) showUnits(j.today); }
            else if (j.err) { if (!ans.content) fail(j.err, j.code); }
          }
        }
        if (!ans.content && run.msgs.includes(ans)) fail('The assistant sent an empty answer. Try asking again.');
      } catch (e) {
        if (e && e.name === 'AbortError') { if (!ans.content) fail('Stopped.'); }
        else if (window.AtlasOffline && window.AtlasOffline.ready()) {
          // Dec 24 2026: no server, so the offline brain on this device answers (atlas-offline.js, checklist 660)
          try {
            if (ok() && here()) setState('thinking', 'Answering offline…');
            ans.content = '';
            await window.AtlasOffline.answer(history, p => { ans.content += p; if (ok() && here()) updateLive(ans); });
            ans.content += '\n\n_' + tr('Answered offline on this device. Atlas couldn’t reach its server, so it saw none of your portal, mail or the web.') + '_';
            ans.model = 'Offline brain'; ans.service = 'offline';
          } catch (_) { fail('The assistant can’t be reached right now. Check your connection and try again.'); }
        }
        else fail('The assistant can’t be reached right now. Check your connection and try again.');
      } finally {
        const attached = S.run === run;
        RUNS.delete(run); if (attached) { S.run = null; S.ctl = null; }
        ans.live = false;
        if (ans.prevVers && ans.content) { ans.vers = ans.prevVers.concat([{ content:ans.content, model:ans.model, ms:ans.ms, first:ans.first, sources:ans.sources }]); ans.vi = ans.vers.length - 1; }
        if (window.AtlasX && window.AtlasX.onDone) window.AtlasX.onDone(ans, run.msgs.includes(ans) ? '' : 'error');
        if (ok() && !attached) drawChats();
        if (ok() && attached) {
          setBusy(false);
          if (stage.dataset.st !== 'asleep') setState('ready', 'Ready');
          if (ans.first) q('#asSpeed').textContent = secs(ans.first) + ' ' + tr('to first word');
          if (ans.model) q('#asTeleBrain').textContent = modelName(ans.model);
          drawMsgs();
          if (ans.used && ans.used.length && S.mem) { const ids = new Set(ans.used.map(u => u.id)); S.mem.forEach(x => { if (ids.has(x.id)) x.uses = (x.uses || 0) + 1; }); }
        }
        await saving;
        if (run.msgs.includes(ans)) ans.saving = saveAnswer(ans, run.chatId, run.priv);
        if (S.voiceAll && ans.content && !ans.live && ok() && here()) speak(splitAct(ans.content).text);
      }
    }
    const stop = () => { if (S.ctl) S.ctl.abort(); };

    // ---------- Worker calls for saving (each memory or intent gets its meaning vector there) ----------
    async function api(path, body){
      const tk = await token();
      if (!tk) throw new Error(tr('Your sign-in ended. Sign in again with your authenticator code.'));
      let r; try { r = await fetch(API + path, { method:'POST', headers:{ 'Content-Type':'application/json', Authorization:'Bearer ' + tk }, body:JSON.stringify(body || {}) }); }
      catch (_) { throw new Error(tr('Atlas couldn’t be reached. Check your internet, then try again.')); }
      const j = await r.json().catch(() => ({}));
      // the Worker now explains any failure in plain words (error + hint), not only bad input (Dec 18 2026)
      if (!r.ok) throw new Error(j.error ? tr(String(j.error).replace(/^bad:\s*/, '')) + (j.hint ? ' ' + tr(j.hint) : '') : tr('Couldn’t save it. Try again in a minute.'));
      return j;
    }

    // ---------- memory and intents ----------
    async function loadMemory(){
      const [m, it] = await Promise.all([
        safe(db().from('assistant_memories').select('id,text,kind,source,uses,last_used,has_vec,created_at').eq('status', 'saved').order('created_at').limit(400)),
        safe(db().from('assistant_intents').select('id,name,says,meaning,steps,skill,enabled,runs,last_run,has_vec,created_at').order('created_at').limit(100)),
      ]);
      if (!ok()) return;
      S.mem = m.error ? null : (m.data || []); S.intents = it.error ? null : (it.data || []);
      S.loadErr = !!(m.error || it.error);
      counts(); if (S.view !== 'talk') drawPanel();
      // the seeded rules came without meaning vectors; the Worker fills any that are missing
      if ((S.mem || []).some(x => !x.has_vec) || (S.intents || []).some(x => !x.has_vec)) api('/embed-missing').then(() => { (S.mem || []).forEach(x => { x.has_vec = true; }); (S.intents || []).forEach(x => { x.has_vec = true; }); }).catch(() => {});
    }
    function counts(){
      const mem = S.mem || [], rules = mem.filter(x => x.kind === 'rule').length;
      q('#asRuleN').textContent = S.mem ? num(rules) : '–';
      q('#asMemN').textContent = S.mem ? num(mem.length - rules) : '–';
      q('#asIntN').textContent = S.intents ? num(S.intents.length) : '–';
    }
    function setView(v){
      S.view = v; stage.dataset.view = v;
      ['talk', 'mem', 'intents', 'set', 'team', 'helpers', 'hub'].forEach(a => el.querySelectorAll('.as-ni[data-act=' + a + '],.as-mi[data-act=' + a + ']').forEach(b => b.setAttribute('aria-pressed', a === v ? 'true' : 'false')));
      q('.as-ni[data-act=more]').classList.toggle('is-on', ['mem', 'intents', 'set'].includes(v) || (v === 'hub' && window.matchMedia('(max-width:600px)').matches));
      showChats(false); showMore(false); showAns(false); showSide(false);
      if (v === 'talk') { panel.innerHTML = ''; setTitle(); drawSugs(); ask.focus(); return; }
      q('#asTitle').textContent = /^x-/.test(v) && window.AtlasX ? window.AtlasX.title(v) : v === 'helpers' && window.AtlasHelpers ? window.AtlasHelpers.title() : (v === 'team' || v === 'hub') && window.AtlasMore ? window.AtlasMore.title(v) : tr(v === 'mem' ? 'Memory' : v === 'set' ? 'Settings' : 'Intents');
      drawPanel();
    }
    function drawPanel(){
      if (S.view === 'mem') drawMem(); else if (S.view === 'intents') drawIntents(); else if (S.view === 'set') drawSet();
      else if ((S.view === 'team' || S.view === 'hub') && window.AtlasMore) window.AtlasMore.draw(S.view);
      else if (S.view === 'helpers' && window.AtlasHelpers) window.AtlasHelpers.draw();
      else if (/^x-/.test(S.view) && window.AtlasX) window.AtlasX.draw(S.view);
    }
    const loadingHtml = () => S.loadErr ? '<p class="as-none">' + esc(tr('Couldn’t load your memory. Try again in a minute.')) + '</p>' : '<p class="as-none">' + esc(tr('Loading…')) + '</p>';
    function toastHtml(){
      if (!S.forget) return '';
      return '<div class="as-toast" role="status"><span>' + esc(tr(S.forget.what === 'intent' ? 'Intent deleted.' : 'Forgotten.')) + '</span><button type="button" data-undo="1">' + esc(tr('Undo')) + '</button></div>';
    }
    function drawMem(){
      const head = '<div class="as-ph"><p>' + esc(tr('What Atlas keeps about you. Every answer follows your rules and uses the memories closest to the question.')) + '</p></div>' +
        '<form class="as-add" id="asMemForm"><textarea id="asMemText" rows="2" maxlength="600" placeholder="' + esc(tr('Something Atlas should remember, like “Call me Kyle at work.”')) + '"></textarea>' +
        '<div class="as-addrow">' + kindSel('asMemKind', 'fact') + '<button type="submit" class="as-go">' + esc(tr('Save')) + '</button></div><p class="as-ferr" id="asMemErr" hidden></p></form>';
      if (!S.mem) { panel.innerHTML = head + loadingHtml(); return; }
      const gone = S.forget && S.forget.what === 'memory' ? S.forget.id : null;
      const list = S.mem.filter(x => x.id !== gone);
      const groups = KINDS.map(k => {
        const items = list.filter(x => x.kind === k[0]); if (!items.length) return '';
        return '<section class="as-grp"><h3>' + esc(tr(k[1])) + ' <span>' + items.length + '</span></h3><ul>' + items.map(memItem).join('') + '</ul></section>';
      }).join('');
      panel.innerHTML = head + (groups || '<p class="as-none">' + esc(tr('Nothing saved yet. Add something above, or tell Atlas “Remember that…” in a chat.')) + '</p>') + toastHtml();
    }
    function memItem(x){
      if (S.editMem === x.id) return '<li class="as-it is-edit"><form data-memsave="' + x.id + '"><textarea rows="2" maxlength="600" aria-label="' + esc(tr('Memory text')) + '" translate="no">' + esc(x.text) + '</textarea>' +
        '<div class="as-addrow">' + kindSel('', x.kind) + '<button type="submit" class="as-go">' + esc(tr('Save')) + '</button><button type="button" class="as-btn" data-mcancel="1">' + esc(tr('Cancel')) + '</button></div><p class="as-ferr" hidden></p></form></li>';
      const bits = [x.uses ? timesLab(x.uses) : tr('Not used yet')];
      if (x.source === 'seed') bits.push(tr('From your earlier rules')); else if (x.source === 'chat') bits.push(tr('Saved from a chat'));
      return '<li class="as-it"><p translate="no">' + esc(x.text) + '</p><div class="as-itm"><span>' + bits.map(esc).join(' · ') + '</span>' +
        '<button type="button" data-medit="' + x.id + '">' + esc(tr('Edit')) + '</button><button type="button" data-mforget="' + x.id + '">' + esc(tr('Forget')) + '</button></div></li>';
    }
    function intentForm(f){
      return '<form class="as-add as-iform" id="asIntForm">' +
        '<label>' + esc(tr('Name')) + '<input id="asIName" maxlength="80" value="' + esc(f.name || '') + '" placeholder="' + esc(tr('Daily Slack update')) + '"></label>' +
        '<label>' + esc(tr('When you say')) + '<input id="asISays" maxlength="300" value="' + esc(f.says || '') + '" placeholder="' + esc(tr('Write my Slack update for today')) + '"></label>' +
        '<label>' + esc(tr('What it means (optional)')) + '<input id="asIMean" maxlength="600" value="' + esc(f.meaning || '') + '" placeholder="' + esc(tr('A short team update in my Slack style')) + '"></label>' +
        '<label>' + esc(tr('Steps, one per line (up to 6)')) + '<textarea id="asISteps" rows="4" maxlength="1800" placeholder="' + esc(tr('Ask me what I finished today, then write it as a short list')) + '">' + esc((f.steps || []).join('\n')) + '</textarea></label>' +
        '<div class="as-addrow"><button type="submit" class="as-go">' + esc(tr('Save intent')) + '</button><button type="button" class="as-btn" data-icancel="1">' + esc(tr('Cancel')) + '</button></div><p class="as-ferr" id="asIntErr" hidden></p></form>';
    }
    function drawIntents(){
      const head = '<div class="as-ph"><p>' + esc(tr('Routines Atlas runs the same way each time. Say something close to “When you say” and it follows the steps.')) + '</p>' +
        (S.intForm ? '' : '<button type="button" class="as-btn" data-inew="1">' + ICON.plus.replace('<svg', '<svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"') + esc(tr('New intent')) + '</button>') + '</div>' +
        (S.intForm ? intentForm(S.intForm) : '');
      if (!S.intents) { panel.innerHTML = head + loadingHtml(); return; }
      const gone = S.forget && S.forget.what === 'intent' ? S.forget.id : null;
      const list = S.intents.filter(x => x.id !== gone);
      panel.innerHTML = head + (list.length ? '<ul class="as-ilist">' + list.map(x => '<li class="as-it' + (x.enabled ? '' : ' is-off') + '">' +
        '<div class="as-ih"><b translate="no">' + esc(x.name) + '</b><span class="as-tag">' + esc(tr(x.enabled ? 'On' : 'Off')) + '</span></div>' +
        '<p class="as-says"><span>' + esc(tr('When you say')) + '</span> <q translate="no">' + esc(x.says) + '</q></p>' +
        '<ol translate="no">' + (x.steps || []).map(st => '<li>' + esc(st) + '</li>').join('') + '</ol>' +
        '<div class="as-itm"><span>' + esc(x.runs ? (x.runs === 1 ? tr('Ran once') : tr('Ran {} times').replace('{}', num(x.runs))) : tr('Not run yet')) + '</span>' +
        '<button type="button" data-irun="' + x.id + '"' + (x.enabled ? '' : ' disabled') + '>' + esc(tr('Run')) + '</button><button type="button" data-iedit="' + x.id + '">' + esc(tr('Edit')) + '</button>' +
        '<button type="button" data-itog="' + x.id + '">' + esc(tr(x.enabled ? 'Turn off' : 'Turn on')) + '</button><button type="button" data-idel="' + x.id + '">' + esc(tr('Delete')) + '</button></div></li>').join('') + '</ul>'
        : (S.intForm ? '' : '<p class="as-none">' + esc(tr('No intents yet. Make one for something you ask often, like your daily Slack update.')) + '</p>')) + toastHtml();
    }
    // ---------- settings ----------
    async function loadSet(){
      const r = await safe(db().from('assistant_settings').select('answer_length,lang,memory_cards,memory_match,start_private,units_warn,look').limit(1));
      if (!ok() || r.error) return;
      S.setDb = true;
      if (r.data && r.data[0]) { S.set = cleanSet(r.data[0]); keepLocal(); applySet(); }
    }
    const keepLocal = () => { try { localStorage.setItem(SET_KEY, JSON.stringify(S.set)); } catch (_) {} };
    function applySet(){
      if (!localLook() && stage.dataset.look !== S.set.look) setLook(S.set.look);
      showUnits(S.units);
      if (S.view === 'set') drawSet();
    }
    async function saveSet(patch){
      S.set = cleanSet({ ...S.set, ...patch }); keepLocal(); applySet();
      S.setNote = 'saving'; if (S.view === 'set') drawSetNote();
      const r = await safe(db().from('assistant_settings').upsert({ id:true, ...S.set }));
      if (!ok()) return;
      S.setDb = !r.error; S.setNote = r.error ? 'local' : 'saved';
      if (S.view === 'set') drawSetNote();
    }
    function drawSetNote(){
      const n = q('#asSetNote'); if (!n) return;
      n.textContent = S.setNote === 'saving' ? tr('Saving…') : S.setNote === 'saved' ? tr('Saved. It applies on all your devices.') : S.setNote === 'local' ? tr('Saved in this browser only for now. Your other devices will get it once the settings table is live.') : '';
    }
    function setRow(key, label, help){
      return '<div class="as-srow"><div class="as-sl"><b>' + esc(tr(label)) + '</b>' + (help ? '<small>' + esc(tr(help)) + '</small>' : '') + '</div>' +
        '<div class="as-seg" role="group" aria-label="' + esc(tr(label)) + '">' + SET_OPTS[key].map(o => '<button type="button" data-set="' + key + '" data-v="' + esc(String(o[0])) + '" aria-pressed="' + (S.set[key] === o[0] ? 'true' : 'false') + '">' + esc(tr(o[1])) + '</button>').join('') + '</div></div>';
    }
    function drawSet(){
      panel.innerHTML = '<div class="as-ph"><p>' + esc(tr('How Atlas answers and behaves. Changes save as you tap.')) + '</p><p class="as-snote" id="asSetNote" role="status"></p></div>' +
        '<section class="as-sgrp"><h3>' + esc(tr('Answers')) + '</h3>' + setRow('answer_length', 'Answer length') + setRow('lang', 'Language', 'Which language Atlas answers in.') + '</section>' +
        '<section class="as-sgrp"><h3>' + esc(tr('Memory')) + '</h3>' + setRow('memory_cards', 'Save or Skip cards', 'Offer to save when you say “Remember that…”.') +
          setRow('memory_match', 'Memory match', 'Loose uses more memories; Strict uses only close matches.') + '</section>' +
        '<section class="as-sgrp"><h3>' + esc(tr('Chats')) + '</h3>' + setRow('start_private', 'Start new chats as private', 'Private chats are never saved.') + '</section>' +
        '<section class="as-sgrp"><h3>' + esc(tr('Free units')) + '</h3>' + setRow('units_warn', 'Warn me at', 'Out of 10,000 free units a day.') + '</section>' +
        '<section class="as-sgrp"><h3>' + esc(tr('Look')) + '</h3>' + setRow('look', 'Look') + '</section>' +
        '<section class="as-sgrp"><h3>' + esc(tr('Voice and phone')) + '</h3><div id="asPlusSet" class="as-plusset"></div></section>';
      drawSetNote();
      if (window.AtlasPlus && window.AtlasPlus.drawSettings) window.AtlasPlus.drawSettings();
    }
    // Forget and Delete wait 6 seconds so Undo can bring the item back
    function finishForget(){
      const f = S.forget; if (!f) return;
      S.forget = null; clearTimeout(f.timer);
      safe(db().from(f.what === 'intent' ? 'assistant_intents' : 'assistant_memories').delete().eq('id', f.id)).then(r => {
        if (r && r.error) { if (f.what === 'intent') S.intents && S.intents.push(f.row); else S.mem && S.mem.push(f.row); }
        else if (f.what === 'intent') S.intents = (S.intents || []).filter(x => x.id !== f.id); else S.mem = (S.mem || []).filter(x => x.id !== f.id);
        if (ok()) { counts(); drawPanel(); }
      });
    }
    function startForget(what, id){
      finishForget();
      const row = ((what === 'intent' ? S.intents : S.mem) || []).find(x => x.id === id); if (!row) return;
      S.forget = { what, id, row, timer:setTimeout(finishForget, 6000) };
      drawPanel();
    }
    panel.addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target, btn = f.querySelector('button[type=submit]'), errEl = f.querySelector('.as-ferr');
      const showErr = msg => { if (errEl) { errEl.textContent = msg; errEl.hidden = false; } if (btn) btn.disabled = false; };
      if (btn) btn.disabled = true;
      try {
        if (f.id === 'asMemForm') {
          const text = q('#asMemText').value.trim(); if (!text) { showErr(tr('Write what Atlas should remember first.')); return; }
          const row = await api('/memory', { text, kind:q('#asMemKind').value });
          if (row && row.id) { (S.mem = S.mem || []).push(row); counts(); }
          if (ok()) drawMem();
        } else if (f.dataset.memsave) {
          const id = f.dataset.memsave, text = f.querySelector('textarea').value.trim(); if (!text) { showErr(tr('Write what Atlas should remember first.')); return; }
          const row = await api('/memory', { id, text, kind:f.querySelector('select').value });
          const x = (S.mem || []).find(y => y.id === id); if (x && row) Object.assign(x, row, { has_vec:true });
          S.editMem = null; counts(); if (ok()) drawMem();
        } else if (f.id === 'asIntForm') {
          const steps = q('#asISteps').value.split('\n').map(t => t.trim()).filter(Boolean);
          if (steps.length > 6) { showErr(tr('Keep it to 6 steps or fewer.')); return; }
          const body = { id:S.intForm && S.intForm.id, name:q('#asIName').value.trim(), says:q('#asISays').value.trim(), meaning:q('#asIMean').value.trim(), steps, enabled:S.intForm && S.intForm.enabled === false ? false : true };
          if (!body.name || !body.says || !steps.length) { showErr(tr('An intent needs a name, what you say, and at least one step.')); return; }
          const row = await api('/intent', body);
          if (row && row.id) { const list = S.intents = S.intents || []; const k = list.findIndex(y => y.id === row.id); if (k >= 0) list[k] = Object.assign(list[k], row, { has_vec:true }); else list.push(row); }
          S.intForm = null; counts(); if (ok()) drawIntents();
        }
      } catch (err) { showErr(String(err && err.message || tr('Couldn’t save it. Try again in a minute.'))); }
    });
    panel.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return;
      const d = b.dataset;
      if (d.set) {
        const opt = SET_OPTS[d.set].find(o => String(o[0]) === d.v); if (!opt) return;
        saveSet({ [d.set]:opt[0] }); drawSet();
        if (d.set === 'start_private' && opt[0] && !S.msgs.length && !S.priv) { S.priv = true; privUi(); }
        return;
      }
      if (d.undo) { const f = S.forget; if (f) { clearTimeout(f.timer); S.forget = null; drawPanel(); } }
      else if (d.medit) { S.editMem = d.medit; drawMem(); const t = panel.querySelector('.is-edit textarea'); if (t) t.focus(); }
      else if (d.mcancel) { S.editMem = null; drawMem(); }
      else if (d.mforget) startForget('memory', d.mforget);
      else if (d.inew) { S.intForm = {}; drawIntents(); const t = q('#asIName'); if (t) t.focus(); }
      else if (d.icancel) { S.intForm = null; drawIntents(); }
      else if (d.iedit) { const x = (S.intents || []).find(y => y.id === d.iedit); if (x) { S.intForm = { ...x }; drawIntents(); panel.scrollTop = 0; } }
      else if (d.idel) {
        if (d.sure !== '1') { d.sure = '1'; b.textContent = tr('Sure?'); setTimeout(() => { if (b.isConnected) { b.dataset.sure = ''; b.textContent = tr('Delete'); } }, 4000); return; }
        startForget('intent', d.idel);
      }
      else if (d.itog) {
        const x = (S.intents || []).find(y => y.id === d.itog); if (!x) return;
        b.disabled = true;
        const r = await safe(db().from('assistant_intents').update({ enabled:!x.enabled }).eq('id', x.id));
        if (!r.error) x.enabled = !x.enabled;
        if (ok()) drawIntents();
      }
      else if (d.irun) {
        const x = (S.intents || []).find(y => y.id === d.irun); if (!x) return;
        if (S.priv) { S.priv = false; privUi(); }
        S.chatId = null; S.msgs = []; S.title = ''; drawChats(); drawMsgs();
        setView('talk'); go(x.says);
      }
    });

    // ---------- events ----------
    const grow = () => { ask.style.height = 'auto'; ask.style.height = Math.min(220, ask.scrollHeight) + 'px'; };
    ask.addEventListener('input', () => { grow(); slashDraw(); });
    // "/" list: arrows move, Enter or Tab opens the helper, Esc closes. Runs before the box's own Enter-sends.
    q('#asForm').addEventListener('keydown', e => {
      if (!SL.on || e.target !== ask) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); slashClose(); return; }
      if (!SL.list.length) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); SL.i = (SL.i + (e.key === 'ArrowDown' ? 1 : SL.list.length - 1)) % SL.list.length; slashDraw(); }
      else if ((e.key === 'Enter' && !e.shiftKey && !e.isComposing) || e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); const id = SL.list[SL.i].id; ask.value = ''; grow(); slashClose(); openHelper(id); }
    }, true);
    q('#asSlash').addEventListener('click', e => { const b = e.target.closest('[data-hopen]'); if (!b) return; ask.value = ''; grow(); slashClose(); openHelper(b.dataset.hopen); });
    ask.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!S.busy) go(ask.value); }
      else if (e.key === 'Escape' && S.busy) { e.preventDefault(); stop(); }
    });
    q('#asForm').addEventListener('submit', e => { e.preventDefault(); if (S.busy) stop(); else go(ask.value); });
    q('#asSugs').addEventListener('click', e => { const b = e.target.closest('[data-hopen]'); if (b) openHelper(b.dataset.hopen); });
    stage.addEventListener('click', e => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      const act = b.dataset.act;
      if (act !== 'more' && !b.closest('#asMoreMenu')) showMore(false);
      if (act !== 'answer') showAns(false);
      if (act === 'more') { showMore(q('#asMoreMenu').hidden); return; }
      if (b.closest('#asMoreMenu')) showMore(false);
      if (act === 'answer') { showAns(q('#asAMenu').hidden); return; }
      if (act === 'status') { showSide(!stage.classList.contains('show-side')); return; }
      if (act === 'focus') { setFocus(!document.body.classList.contains('as-focus'), true); return; }
      if (act === 'new') { setView('talk'); newChat(); }
      else if (act === 'chats') { if (S.view !== 'talk') setView('talk'); showChats(!stage.classList.contains('show-chats')); }
      else if (act === 'talk') setView('talk');
      else if (act === 'mem') setView(S.view === 'mem' ? 'talk' : 'mem');
      else if (act === 'intents') setView(S.view === 'intents' ? 'talk' : 'intents');
      else if (act === 'set') setView(S.view === 'set' ? 'talk' : 'set');
      else if (act === 'team') setView(S.view === 'team' ? 'talk' : 'team');
      else if (act === 'hub') setView(S.view === 'hub' ? 'talk' : 'hub');
      else if (act === 'connect') { if (window.AtlasMore && window.AtlasMore.openTab) window.AtlasMore.openTab('connect'); setView('hub'); }
      else if (act === 'helpers') { if (S.view === 'helpers') setView('talk'); else { if (window.AtlasHelpers && window.AtlasHelpers.home) window.AtlasHelpers.home(); setView('helpers'); } }
      else if (act === 'noagent') { setAgent(null); ask.placeholder = tr('Ask Atlas anything…'); if (S.msgs.length) newChat(); }
      else if (act === 'mic') toggleMic(b);
      else if (act === 'resume') stopAll(false);
      else if (act === 'stopall') {
        if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.classList.add('is-sure'); b.querySelector('span').textContent = tr('Sure?'); setTimeout(() => { if (b.isConnected) { b.dataset.sure = ''; b.classList.remove('is-sure'); b.querySelector('span').textContent = tr('Stop'); } }, 4000); return; }
        b.dataset.sure = ''; b.classList.remove('is-sure'); b.querySelector('span').textContent = tr('Stop'); stop(); stopAll(true);
      }
      else if (act === 'nowarn') { try { localStorage.setItem('as-warned-' + new Date().toISOString().slice(0, 10), String(S.set.units_warn)); } catch (_) {} q('#asWarn').hidden = true; }
      else if (act === 'attach') { if (!S.busy) q('#asFile').click(); }
      else if (act === 'export') showX(q('#asXMenu').hidden);
      else if (act === 'xword') { exportWord().then(() => xNote(tr('Word file downloaded. It opens in Word or Google Docs.')), () => xNote(tr('Couldn’t make the Word file. Try again.'))); }
      else if (act === 'xgdoc') { exportGdoc().then(okc => xNote(tr(okc === 'drive' ? 'Saved as a Google Doc in your Drive folder “Atlas exports”.' : okc ? 'Copied. Paste it into the new Google Doc with Ctrl+V.' : 'Couldn’t copy the chat. Use Word file instead.'))); }
      else if (act === 'look') { if (window.AtlasX && window.AtlasX.lookPicker) window.AtlasX.lookPicker(); else setLook(stage.dataset.look === 'holo' ? 'stealth' : 'holo', true); }
      else if (act === 'priv') {
        detach();
        S.priv = !S.priv; privUi(); if (S.view !== 'talk') setView('talk');
        if (S.priv || S.chatId) { S.chatId = null; S.msgs = []; S.title = ''; drawChats(); drawMsgs(); }
        ask.focus();
      }
    });
    document.addEventListener('click', onDocClick, true);
    function onDocClick(e){
      if (!ok()) { document.removeEventListener('click', onDocClick, true); return; }
      if (!e.target.closest('.as-morewrap')) showMore(false);
      if (!e.target.closest('.as-anwrap')) showAns(false);
      if (S.cmenu && !e.target.closest('.as-clist li.is-menu')) { S.cmenu = null; drawChats(); }
      if (SL.on && !e.target.closest('#asSlash') && e.target !== ask) slashClose();
    }
    stage.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return;
      if (!q('#asMoreMenu').hidden) { showMore(false); q('.as-ni[data-act=more]').focus(); }
      else if (!q('#asAMenu').hidden) { showAns(false); q('[data-act=answer]').focus(); }
      else if (stage.classList.contains('show-side')) { showSide(false); q('#asStChip').focus(); }
      else if (S.cmenu) { const id = S.cmenu; S.cmenu = null; drawChats(); const d = q('[data-cmenu="' + id + '"]'); if (d) d.focus(); }
    });
    stage.addEventListener('change', e => { if (e.target.id === 'asStyleSel') anLab(); });
    msgsEl.addEventListener('submit', async e => {
      const f = e.target.closest('[data-sug]'); if (!f) return;
      e.preventDefault();
      const m = S.msgs[+f.dataset.sug]; if (!m || !m.suggest) return;
      const text = f.querySelector('textarea').value.trim(); if (!text) return;
      m.suggest.text = text; m.suggest.kind = f.querySelector('select').value; m.suggest.state = 'saving'; drawMsgs();
      try {
        const row = await api('/memory', { text, kind:m.suggest.kind, source:'chat', chat_id:S.chatId || undefined });
        m.suggest.state = 'saved'; if (row && row.id && S.mem) S.mem.push(row); counts();
      } catch (_) { m.suggest.state = 'error'; }
      if (ok()) drawMsgs();
    });
    msgsEl.addEventListener('click', e => {
      const u = e.target.closest('[data-used]'); if (u) { const m = S.msgs[+u.dataset.used]; if (m) { m.showUsed = !m.showUsed; const top = msgsEl.scrollTop; drawMsgs(); msgsEl.scrollTop = top; } return; }
      const sk = e.target.closest('[data-skip]'); if (sk) { const m = S.msgs[+sk.dataset.skip]; if (m && m.suggest) { m.suggest.state = 'skipped'; drawMsgs(); } return; }
      const nr = e.target.closest('[data-norep]'); if (nr) { const m = S.msgs[+nr.dataset.norep]; if (m && m.repeat) { m.repeat.state = 'off'; drawMsgs(); } return; }
      const mk = e.target.closest('[data-mkint]'); if (mk) { const m = S.msgs[+mk.dataset.mkint]; if (m && m.repeat) { m.repeat.state = 'off'; S.intForm = { says:m.repeat.says.slice(0, 300) }; setView('intents'); const t = q('#asIName'); if (t) t.focus(); } return; }
      const ao = e.target.closest('[data-actok]'); if (ao) { const m = S.msgs[+ao.dataset.actok]; if (m && m.act && m.act.a) Promise.resolve(m.saving).then(() => runAct(m)); return; }
      const an = e.target.closest('[data-actno]'); if (an) { const m = S.msgs[+an.dataset.actno]; if (m && m.act && m.act.a && m.act.state === 'ask') { m.act.state = 'dismissed'; redrawKeep(); Promise.resolve(m.saving).then(() => logAct(m, 'dismissed')); } return; }
      const sy = e.target.closest('[data-say]'); if (sy) { const k = +sy.dataset.say, m = S.msgs[k]; if (!m) return; if (S.saying === k) { stopSpeak(); return; } speak(splitAct(m.content).text, k); return; }
      const vt = e.target.closest('[data-vote]'); if (vt) { const k = +vt.dataset.vote, m = S.msgs[k]; if (m) vote(m, k, +vt.dataset.v); return; }
      const b = e.target.closest('[data-copy]'); if (!b) return;
      const m = S.msgs[+b.dataset.copy]; if (!m) return;
      const done = () => { b.textContent = tr('Copied'); setTimeout(() => { if (b.isConnected) b.textContent = tr('Copy'); }, 1600); };
      if (navigator.clipboard) navigator.clipboard.writeText(m.content).then(done, () => {});
    });
    msgsEl.addEventListener('change', e => {
      const sel = e.target.closest('[data-actco]'); if (!sel) return;
      const box = sel.closest('[data-actbox]'), m = box && S.msgs[+box.dataset.actbox]; if (m && m.act) m.act.pick = +sel.value;
    });
    q('#asRems').addEventListener('click', async e => {
      const b = e.target.closest('[data-remdone]'); if (!b) return;
      b.disabled = true;
      const r = await safe(db().from('assistant_reminders').update({ done_at:new Date().toISOString() }).eq('id', b.dataset.remdone));
      if (!ok()) return;
      if (r.error) { b.disabled = false; return; }
      S.rems = (S.rems || []).filter(x => x.id !== b.dataset.remdone); drawRems();
    });
    q('#asFile').addEventListener('change', e => { addFiles(e.target.files); e.target.value = ''; ask.focus(); });
    q('#asAtt').addEventListener('click', e => {
      const b = e.target.closest('[data-unatt]'); if (!b) return;
      const list = S.att.length ? S.att : S.carry; list.splice(+b.dataset.unatt, 1); drawAtt();
    });
    ask.addEventListener('paste', e => {
      const fs = Array.from((e.clipboardData && e.clipboardData.files) || []).filter(f => /^image\//.test(f.type));
      if (fs.length) { e.preventDefault(); addFiles(fs); }
    });
    const center = q('.as-center');
    center.addEventListener('dragover', e => { if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) { e.preventDefault(); stage.classList.add('is-drop'); } });
    center.addEventListener('dragleave', e => { if (!center.contains(e.relatedTarget)) stage.classList.remove('is-drop'); });
    center.addEventListener('drop', e => { if (!e.dataTransfer || !e.dataTransfer.files.length) return; e.preventDefault(); stage.classList.remove('is-drop'); addFiles(e.dataTransfer.files); });
    let findT = 0;
    q('#asCFind').addEventListener('input', e => { clearTimeout(findT); const v = e.target.value; findT = setTimeout(() => findChats(v), 300); });
    q('#asCFind').addEventListener('keydown', e => { if (e.key === 'Escape') { e.target.value = ''; findChats(''); } });
    q('#asFolders').addEventListener('change', e => { if (e.target.id !== 'asFolderSel') return; S.folder = e.target.value; drawChats(); });
    q('#asBrainSel').addEventListener('change', e => { S.brain = e.target.value; try { localStorage.setItem('as-brain', S.brain); } catch (_) {} anLab(); });
    q('#asFound').addEventListener('click', e => { const o = e.target.closest('[data-id]'); if (o) { if (S.view !== 'talk') setView('talk'); openChat(o.dataset.id); } });
    chatsEl.addEventListener('submit', async e => {
      const mf = e.target.closest('[data-movef]');
      if (mf) {
        e.preventDefault();
        const c = S.chats.find(x => x.id === mf.dataset.movef), to = mf.querySelector('select').value || null; if (!c) return;
        const r = await safe(db().from('assistant_chats').update({ folder_id:to }).eq('id', c.id));
        if (!ok()) return;
        if (!r.error) c.folder_id = to;
        S.moving = null; drawChats(); return;
      }
      const f = e.target.closest('[data-renf]'); if (!f) return;
      e.preventDefault();
      const id = f.dataset.renf, title = f.querySelector('input').value.replace(/\s+/g, ' ').trim().slice(0, 80);
      const c = S.chats.find(x => x.id === id); if (!c) return;
      if (!title || title === c.title) { S.renaming = null; drawChats(); return; }
      f.querySelector('button[type=submit]').disabled = true;
      const r = await safe(db().from('assistant_chats').update({ title }).eq('id', id));
      if (!ok()) return;
      if (!r.error) { c.title = title; if (S.chatId === id) { S.title = title; setTitle(); } }
      S.renaming = null; drawChats();
    });
    chatsEl.addEventListener('keydown', e => { if (e.key === 'Escape' && S.renaming) { S.renaming = null; drawChats(); } });
    chatsEl.addEventListener('click', async e => {
      if (e.target.closest('[data-rencancel]')) { S.renaming = null; drawChats(); return; }
      if (e.target.closest('[data-movecancel]')) { S.moving = null; drawChats(); return; }
      const cm = e.target.closest('[data-cmenu]'); if (cm) { S.cmenu = S.cmenu === cm.dataset.cmenu ? null : cm.dataset.cmenu; drawChats(); const f = q('.as-cmenu button'); if (f && S.cmenu) f.focus(); return; }
      if (e.target.closest('.as-cmenu [data-pin],.as-cmenu [data-ren],.as-cmenu [data-move]')) S.cmenu = null;
      const mv = e.target.closest('[data-move]'); if (mv) { S.moving = mv.dataset.move; S.renaming = null; drawChats(); const sl = q('#asMove'); if (sl) sl.focus(); return; }
      const pn = e.target.closest('[data-pin]'); if (pn) {
        const c = S.chats.find(x => x.id === pn.dataset.pin); if (!c) return;
        pn.disabled = true;
        const r = await safe(db().from('assistant_chats').update({ pinned:!c.pinned }).eq('id', c.id));
        if (!ok()) return;
        if (!r.error) { c.pinned = !c.pinned; sortChats(); }
        drawChats(); return;
      }
      const rn = e.target.closest('[data-ren]'); if (rn) { S.renaming = rn.dataset.ren; drawChats(); const i = q('#asRen'); if (i) { i.focus(); i.select(); } return; }
      const o = e.target.closest('[data-id]'); if (o) { if (S.view !== 'talk') setView('talk'); openChat(o.dataset.id); return; }
      const d = e.target.closest('[data-del]'); if (!d || liveRun(d.dataset.del)) return;
      if (d.dataset.sure !== '1') { d.dataset.sure = '1'; d.textContent = tr('Sure?'); setTimeout(() => { if (d.isConnected) { d.dataset.sure = ''; d.textContent = tr('Delete'); } }, 4000); return; }
      d.disabled = true;
      const id = d.dataset.del, r = await safe(db().from('assistant_chats').delete().eq('id', id));
      if (!ok()) return;
      if (r.error) { d.disabled = false; d.textContent = tr('Delete'); return; }
      S.chats = S.chats.filter(c => c.id !== id);
      if (S.chatId === id) newChat(); else drawChats();
    });
    // ---------- agent chats, Stop everything, voice and thumbs ----------
    function setAgent(o){
      S.agentId = o && o.agentId || null; S.team = !!(o && o.team); S.agentName = o ? o.name : '';
      const pill = q('#asAgentPill'); pill.hidden = !o;
      if (o) pill.querySelector('span').textContent = (o.team ? tr('Talking to the team') : tr('Talking to {}').replace('{}', o.name));
    }
    function startChat(o){
      detach();
      if (S.priv) { S.priv = false; privUi(); }
      S.chatId = null; S.msgs = []; S.title = ''; S.carry = []; drawAtt();
      setAgent(o); setView('talk'); drawChats(); drawMsgs();
      ask.placeholder = o && o.team ? tr('Ask what the team found…') : o ? tr('Give {} a task…').replace('{}', o.name) : tr('Ask Atlas anything…');
      ask.focus();
    }
    function showStopped(on){ q('#asStopped').hidden = !on; stage.classList.toggle('is-stopped', !!on); }
    async function stopAll(on){
      try { await api(on ? '/stop' : '/resume'); showStopped(on); } catch (er) { showStopped(on ? false : true); }
      if (window.AtlasMore && window.AtlasMore.status()) window.AtlasMore.status().stopped = on;
      if (S.view === 'hub' || S.view === 'team') drawPanel();
    }
    let audio = null, audioUrl = null;
    function stopSpeak(){ if (audio) { audio.pause(); audio = null; } if (audioUrl) { URL.revokeObjectURL(audioUrl); audioUrl = null; } if (S.saying != null) { S.saying = null; if (ok()) { drawMsgs(); if (!S.busy) setState('ready', 'Ready'); } } }
    // Atlas's own robot voice from the Worker (MeloTTS, free); the browser voice is the fallback (and Arabic)
    async function speak(text, k){
      stopSpeak();
      const clean = String(text || '').replace(/\x60{3}[\s\S]*?\x60{3}/g, ' ').replace(/[#*_>\x60\[\]]/g, '').replace(/\(https?:[^)]+\)/g, '').trim().slice(0, 2500);
      if (!clean) return;
      S.saying = k != null ? k : -1; if (k != null) drawMsgs();
      setState('talking', 'Speaking…');
      const done = () => { if (S.saying === (k != null ? k : -1)) stopSpeak(); };
      const arabic = /[\u0600-\u06FF]/.test(clean);
      try {
        const vo = window.AtlasVoice ? window.AtlasVoice.get() : { rate:1, voice:'', browser:false };   // idea 441
        if (arabic || vo.browser) throw new Error('browser');
        const tk = await token();
        const r = await fetch(API + '/tts', { method:'POST', headers:{ 'Content-Type':'application/json', Authorization:'Bearer ' + tk }, body:JSON.stringify({ text:clean, lang:'en' }) });
        if (!r.ok) throw new Error('tts');
        audioUrl = URL.createObjectURL(await r.blob());
        audio = new Audio(audioUrl); audio.onended = done; audio.onerror = done;
        if (vo.rate && vo.rate !== 1) { audio.playbackRate = vo.rate; audio.preservesPitch = true; }
        await audio.play();
      } catch (_) {
        if (!window.speechSynthesis) { done(); return; }
        const vb = window.AtlasVoice ? window.AtlasVoice.get() : { rate:1, voice:'' };
        const u = new SpeechSynthesisUtterance(clean); u.lang = arabic ? 'ar-EG' : 'en-US'; u.rate = Math.min(2, 1.02 * (vb.rate || 1)); u.pitch = 0.9;
        if (vb.voice) { const vv = window.speechSynthesis.getVoices().find(x => x.name === vb.voice && x.lang.slice(0, 2) === u.lang.slice(0, 2)); if (vv) u.voice = vv; }
        u.onend = done; u.onerror = done;
        audio = { pause:() => window.speechSynthesis.cancel() };
        window.speechSynthesis.speak(u);
      }
    }
    // The mic records a short clip and the Worker writes it out (Whisper, free); the text goes in as your question
    let rec = null;
    async function toggleMic(btn){
      if (rec) { rec.stop(); return; }
      if (S.saying != null) stopSpeak();   // idea 440: the mic stops Atlas while it speaks
      if (S.busy || !navigator.mediaDevices || !window.MediaRecorder) { attNote(tr('This browser can’t record. Type your question instead.')); return; }
      let stream;
      try { stream = await navigator.mediaDevices.getUserMedia({ audio:true }); } catch (_) { attNote(tr('Allow the microphone for this site to talk to Atlas.')); return; }
      const chunks = []; rec = new MediaRecorder(stream);
      rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
      rec.onstop = async () => {
        stream.getTracks().forEach(x => x.stop()); rec = null;
        btn.setAttribute('aria-pressed', 'false'); btn.classList.remove('is-rec');
        if (!ok()) return;
        setState('thinking', 'Listening…');
        try {
          const tk = await token(), blob = new Blob(chunks, { type:chunks[0] ? chunks[0].type : 'audio/webm' });
          const r = await fetch(API + '/stt', { method:'POST', headers:{ Authorization:'Bearer ' + tk, 'Content-Type':blob.type || 'audio/webm' }, body:blob });
          const j = await r.json().catch(() => ({}));
          setState('ready', 'Ready');
          if (!r.ok || !j.text) { attNote(tr('Atlas couldn’t hear that. Try again a little closer to the mic.')); return; }
          ask.value = (ask.value ? ask.value + ' ' : '') + j.text; grow(); go(ask.value);
        } catch (_) { setState('ready', 'Ready'); attNote(tr('Atlas couldn’t hear that. Try again a little closer to the mic.')); }
      };
      rec.start(); btn.setAttribute('aria-pressed', 'true'); btn.classList.add('is-rec'); setState('thinking', 'Listening… press the mic again to send');
      setTimeout(() => { if (rec && rec.state === 'recording') rec.stop(); }, 60000);
    }
    // thumbs: kept in assistant_feedback with the question and answer, so Atlas learns what lands
    async function vote(m, k, v){
      m.vote = m.vote === v ? 0 : v; drawMsgs();
      const prev = S.msgs.slice(0, k).reverse().find(x => x.role === 'user');
      await Promise.resolve(m.saving);
      if (m.voteId) await safe(db().from('assistant_feedback').delete().eq('id', m.voteId));
      m.voteId = null;
      if (!m.vote) return;
      const r = await safe(db().from('assistant_feedback').insert({ message_id:m.id || null, vote:m.vote, question:prev ? prev.content.slice(0, 2000) : null, answer:m.content.slice(0, 4000) }).select('id').single());
      if (r && r.data) m.voteId = r.data.id;
    }
    function drawConn(st){
      const ul = q('#asConn'); if (!ul) return;
      if (!st) { ul.innerHTML = '<li>' + esc(tr('Couldn’t check just now.')) + '</li>'; return; }
      const deep = (st.deep || []).filter(d => d.ready).map(d => ({ groq:'Groq', gemini:'Gemini', openrouter:'OpenRouter' })[d.service] || d.service);
      const rows = [[tr('Deep brain'), deep.length ? deep.join(', ') : tr('Off')], [tr('Search'), st.search], [tr('Google'), st.google && st.google.connected ? tr('Connected') : tr('Not yet')],
        [tr('Telegram'), st.telegram && st.telegram.linked ? tr('Linked') : tr('Not yet')], [tr('Claude'), st.claude && st.claude.on && st.claude.key ? tr('On') : tr('Off')]];
      ul.innerHTML = rows.map(r => '<li><span>' + esc(r[0]) + '</span><b translate="no">' + esc(r[1]) + '</b></li>').join('');
    }
    if (window.AtlasMore) window.AtlasMore.init({ panel, S, API, token, tr, esc, num, fmtTime, fmtDay, safe, db, md, ok, lang, model:modelName, setView, startChat, openChat:id => { setView('talk'); openChat(id); }, speak:txt => speak(txt),
      reloadChats:loadChats, onStatus:st => { drawConn(st); showStopped(!!(st && st.stopped)); }, onFolders:fs => { S.folders = fs; drawChats(); }, onAgents:() => {}, onVoice:row => { S.voiceAll = !!(row && row.voice_all); } });
    if (window.AtlasHelpers) window.AtlasHelpers.init({ panel, S, API, token, tr, esc, num, fmtTime, fmtDay, safe, db, md, ok, lang, reloadRems:loadRems });
    if (window.AtlasX) window.AtlasX.init({ el, stage, q, S, panel, msgsEl, ask, API, token, api, tr, esc, num, fmtTime, fmtDay, safe, db, md, ok, lang, uid, ICON, TZ,
      go, stop, drawMsgs, redrawKeep, setView, addFiles, newChat, openChat, loadChats, loadRems, setLook, splitAct, speak:(t, k) => speak(t, k), stopSpeak:() => stopSpeak(),
      grow:() => grow(), drawSugs, showSide, logAct:(kind, payload, result) => safe(db().from('assistant_actions').insert({ kind, payload, status:'done', result:result || null })) });
    safe(db().from('assistant_settings').select('voice_all').eq('id', true).maybeSingle()).then(r => { if (r && r.data) S.voiceAll = !!r.data.voice_all; });
    try { const bs = localStorage.getItem('as-brain'); if (['auto', 'quick', 'deep', 'claude'].includes(bs)) { S.brain = bs; q('#asBrainSel').value = bs; } } catch (_) {}
    anLab(); setFocus(getFocus(), false); drawSugs();
    if (window.AtlasPlus && window.AtlasPlus.drawAnswer) window.AtlasPlus.drawAnswer();

    // Leaving the page stops an answer that is still coming and gives the page its normal scrolling back
    const leave = () => { finishForget(); stop(); stopSpeak(); if (rec) { try { rec.stop(); } catch (_) {} } clearInterval(tick); window.removeEventListener('resize', fit); window.removeEventListener('hashchange', onHash); if (ro) ro.disconnect(); document.body.classList.remove('as-full', 'as-focus'); };
    const onHash = () => setTimeout(() => { if (!ok()) leave(); }, 0);
    const tick = setInterval(() => { if (!ok()) leave(); else fit(); }, 1000);
    window.addEventListener('hashchange', onHash);
    const clockTick = setInterval(() => { if (!ok()) { clearInterval(clockTick); return; } clocks(); drawRems(); }, 30000);

    if (S.set.start_private) { S.priv = true; privUi(); }
    showUnits(0); clocks(); drawMsgs(); drawChats();
    await Promise.all([loadChats(), loadUnits(), loadMemory(), loadSet(), loadRems()]);
    if (ok() && window.matchMedia('(min-width:901px)').matches) ask.focus();
    // From elsewhere in the portal (search, "Ask Atlas about this page"): open that chat, or put the text in the box. Never sent by itself.
    const handoff = () => {
      let chat = null, text = null;
      try { chat = sessionStorage.getItem('atlas-chat'); text = sessionStorage.getItem('atlas-ask'); sessionStorage.removeItem('atlas-chat'); sessionStorage.removeItem('atlas-ask'); } catch (_) {}
      if (!ok()) return;
      if (chat) { if (!S.chats.some(c => c.id === chat)) safe(db().from('assistant_chats').select('id,title,updated_at,pinned,folder_id,agent_id').eq('id', chat).maybeSingle()).then(r => { if (r.data && ok()) { S.chats.push(r.data); setView('talk'); openChat(chat); } }); else { setView('talk'); openChat(chat); } }
      else if (text) { setView('talk'); ask.value = text; grow(); ask.focus(); ask.setSelectionRange(text.length, text.length); }
    };
    window.addEventListener('atlas-ask', handoff);
    handoff();
  } };
})();
