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
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner, fmtDay, fmtTime, num } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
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
  const SEND = '<svg class="s1" viewBox="0 0 24 24"><path d="M5 12h13M13 6l6 6-6 6"/></svg><svg class="s2" viewBox="0 0 24 24"><rect x="7" y="7" width="10" height="10" rx="2"/></svg>';

  const SUGS = ['Write a short Slack update for the team', 'Draft a follow-up email to a land seller', 'Give me 5 cold call openers for land sellers', 'Explain this simply in Arabic'];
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
  const SOON = ['Your portal data', 'Web search', 'Sales and marketing skills', 'Chat folders and the agent team', 'Atlas voice'];
  const KINDS = [['rule', 'Rules', 'Rule'], ['fact', 'Facts', 'Fact'], ['preference', 'Preferences', 'Preference'], ['person', 'People', 'Person']];
  const kindSel = (id, v) => '<select class="as-sel"' + (id ? ' id="' + id + '"' : '') + ' aria-label="' + esc(tr('Kind')) + '">' + KINDS.map(k => '<option value="' + k[0] + '"' + (k[0] === v ? ' selected' : '') + '>' + esc(tr(k[2])) + '</option>').join('') + '</select>';
  const STEP_RE = /^\s*#{1,4}\s*(?:\*\*)?\s*(?:Step|الخطوة)\s*(\d+)/gim;
  const stepsReached = txt => { let n = 0, m; STEP_RE.lastIndex = 0; while ((m = STEP_RE.exec(String(txt || '')))) n = Math.max(n, +m[1]); return n; };
  const timesLab = n => (n === 1 ? tr('Used once') : tr('Used {} times').replace('{}', num(n)));
  const MODELS = { '@cf/meta/llama-4-scout-17b-16e-instruct':'Llama 4 Scout', '@cf/mistralai/mistral-small-3.1-24b-instruct':'Mistral Small 3.1', '@cf/google/gemma-4-26b-a4b-it':'Gemma 4 26B', '@cf/zai-org/glm-4.7-flash':'GLM 4.7 Flash' };
  const modelName = id => MODELS[id] || (/\s/.test(String(id || '')) ? String(id) : String(id || '').split('/').pop());

  // Small, safe Markdown: everything is escaped first, then bold, italics, code, headings and lists
  function inline(s){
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
  const getLook = () => { try { return localStorage.getItem(LOOK_KEY) === 'stealth' ? 'stealth' : 'holo'; } catch (_) { return 'holo'; } };

  V.assistant = { title:'Assistant', sec:'owner', async open(el, ok){
    if (!isOwner()) { el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return; }
    const ni = (act, icon, label, extra, cls) => '<button type="button" class="as-ni' + (cls ? ' ' + cls : '') + '" data-act="' + act + '"' + (extra || '') + '>' + ICON[icon] + '<span>' + esc(tr(label)) + '</span></button>';
    el.innerHTML = '<section class="as-stage" aria-label="Assistant" data-look="' + getLook() + '" data-st="ready" data-view="talk">' +
      '<nav class="as-rail" aria-label="Assistant">' +
        '<span class="as-logo" aria-hidden="true" translate="no">A</span>' +
        ni('talk', 'talk', 'Talk', ' aria-pressed="true"') + ni('chats', 'chats', 'Chats', ' aria-expanded="false"') +
        ni('mem', 'mem', 'Memory', ' aria-pressed="false"') + ni('intents', 'bolt', 'Intents', ' aria-pressed="false"') +
        ni('new', 'plus', 'New', '', 'as-low') + ni('priv', 'lock', 'Private', ' aria-pressed="false"') + ni('look', 'look', 'Look', '', 'as-low') + ni('set', 'gear', 'Settings', ' aria-pressed="false"') +
      '</nav>' +
      '<button type="button" class="as-scrim" data-act="chats" aria-label="Close chats" tabindex="-1"></button>' +
      '<aside class="as-chats" aria-label="Chats"><div class="as-chats-h"><h3>Chats</h3><button type="button" class="as-btn" data-act="new">' + ICON.plus.replace('<svg', '<svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"') + esc(tr('New chat')) + '</button></div>' +
        '<div class="as-cfind"><label class="sr-only" for="asCFind">Search all chats</label><input id="asCFind" type="search" maxlength="80" placeholder="Search all chats" autocomplete="off"></div>' +
        '<ul class="as-clist" id="asFound" hidden></ul>' +
        '<ul class="as-clist" id="asChats"></ul></aside>' +
      '<div class="as-center">' +
        '<div class="as-top"><div class="as-hello"><span class="as-lab" id="asLab"></span><h1 id="asTitle"></h1></div>' +
          '<div class="as-xwrap" id="asXWrap" hidden><button type="button" class="as-btn as-xbtn" data-act="export" aria-expanded="false">' + ICON.out.replace('<svg', '<svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"') + '<span>Export</span></button>' +
            '<div class="as-xmenu" id="asXMenu" hidden><button type="button" data-act="xword">Word file</button><button type="button" data-act="xgdoc">Google Doc</button>' +
            '<p>Google Doc opens a new doc and copies this chat, so you only paste it (Ctrl+V).</p></div></div>' +
          '<div class="as-pills"><span class="as-pill" id="asBrain"><i></i><span>Quick brain ready</span></span>' +
          '<span class="as-pill" id="asUnitsPill" translate="no"></span>' +
          '<span class="as-pill is-priv" id="asPrivPill" hidden>Private chat</span></div></div>' +
        '<div class="as-panel" id="asPanel"></div>' +
        '<div class="as-coreband"><div class="as-core"><div class="as-reactor">' + REACTOR + '<div class="as-face"><div class="as-head"><i></i><i></i></div></div></div>' +
          '<div class="as-listen"><span class="as-wave"><i></i><i></i><i></i><i></i><i></i></span><span id="asSt">Ready</span></div></div>' +
          '<div class="as-tele l">Brain<b id="asTeleBrain" translate="no">Llama 4 Scout</b></div>' +
          '<div class="as-tele r">Cairo<b id="asTeleTime" translate="no"></b></div>' +
          '<div class="as-tele bl">Free units left<b id="asTeleUnits" translate="no"></b></div></div>' +
        '<div class="as-msgs" id="asMsgs" aria-live="polite"></div>' +
        '<p class="as-warnl" id="asWarn" hidden><span></span><button type="button" data-act="nowarn">OK</button></p>' +
        '<p class="as-priv" id="asPrivNote" hidden>Private chat: nothing here is saved. It’s gone when you leave this page.</p>' +
        '<div class="as-sugs" id="asSugs">' + SUGS.map(s => '<button type="button" data-s="' + esc(s) + '">' + esc(tr(s)) + '</button>').join('') + '</div>' +
        '<div class="as-att" id="asAtt" hidden></div>' +
        '<form class="as-comp" id="asForm" autocomplete="off"><label class="sr-only" for="asAsk">Ask the assistant</label>' +
          '<button type="button" class="as-clip" data-act="attach" aria-label="Attach a file or photo">' + ICON.clip + '</button>' +
          '<input type="file" id="asFile" hidden multiple accept=".pdf,.docx,.txt,.md,.csv,image/jpeg,image/png,image/webp,image/heic">' +
          '<textarea id="asAsk" rows="1" placeholder="Ask Atlas anything…"></textarea>' +
          '<button type="submit" class="as-send" id="asSend" aria-label="Send">' + SEND + '</button></form>' +
        '<p class="as-hint">Enter sends. Shift and Enter adds a new line. Esc stops the answer.</p>' +
      '</div>' +
      '<aside class="as-side" aria-label="Status">' +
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
        '<div class="as-card"><div class="as-ch">Coming next</div><ul class="as-soon">' + SOON.map(s => '<li>' + esc(tr(s)) + '</li>').join('') + '</ul></div>' +
      '</aside></section>';
    // Static labels above go through the page's Arabic pass; tr() covers the parts drawn later.
    const q = s => el.querySelector(s);
    const stage = q('.as-stage'), msgsEl = q('#asMsgs'), ask = q('#asAsk'), send = q('#asSend'), chatsEl = q('#asChats');
    const S = { set:localSet(), setDb:false, chats:[], chatId:null, msgs:[], priv:false, busy:false, ctl:null, units:0, title:'', view:'talk', mem:null, intents:null, editMem:null, editInt:null, intForm:null, forget:null, att:[], carry:[], findSeq:0 };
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
      stage.dataset.st = s;
      q('#asSt').textContent = tr(text);
      const chip = q('#asBrain'); chip.classList.toggle('is-busy', s === 'thinking' || s === 'talking'); chip.classList.toggle('is-off', s === 'asleep');
      chip.querySelector('span').textContent = tr(s === 'asleep' ? 'Quick brain resting' : s === 'ready' ? 'Quick brain ready' : 'Quick brain working');
    };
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
    const setLook = (look, save) => { stage.dataset.look = look; try { localStorage.setItem(LOOK_KEY, look); } catch (_) {} if (save) saveSet({ look }); };
    const showChats = on => { stage.classList.toggle('show-chats', on); q('.as-ni[data-act=chats]').setAttribute('aria-expanded', on ? 'true' : 'false'); };

    // ---------- drawing ----------
    function drawChats(){
      if (!S.chats.length) { chatsEl.innerHTML = '<li class="as-none">' + esc(tr('Your saved chats show here.')) + '</li>'; return; }
      chatsEl.innerHTML = S.chats.map(c => c.id === S.renaming
        ? '<li class="is-ren"><form class="as-renf" data-renf="' + c.id + '"><label class="sr-only" for="asRen">' + esc(tr('Chat name')) + '</label><input id="asRen" maxlength="80" value="' + esc(c.title) + '">' +
          '<button type="submit" class="as-btn">' + esc(tr('Save')) + '</button><button type="button" class="as-link" data-rencancel="1">' + esc(tr('Cancel')) + '</button></form></li>'
        : '<li' + (c.id === S.chatId ? ' class="is-on"' : '') + '><button type="button" class="as-open" data-id="' + c.id + '"><span translate="no">' + esc(c.title) + '</span><small>' + esc(ago(c.updated_at)) + '</small></button>' +
        '<button type="button" class="as-del as-ren" data-ren="' + c.id + '" aria-label="' + esc(tr('Rename this chat')) + '">' + esc(tr('Rename')) + '</button>' +
        '<button type="button" class="as-del" data-del="' + c.id + '" aria-label="' + esc(tr('Delete this chat')) + '">' + esc(tr('Delete')) + '</button></li>').join('');
    }
    function msgHtml(m, i){
      if (m.role === 'user') return '<div class="as-m as-mine"><span class="as-who">' + esc(tr('You')) + (m.at ? ' · ' + esc(tm(m.at)) : '') + '</span>' +
        (m.files && m.files.length ? '<div class="as-mfiles">' + m.files.map(f => '<span class="as-fchip is-' + (f.kind === 'image' ? 'img' : 'doc') + '" translate="no">' + esc(f.name) + '</span>').join('') + '</div>' : '') +
        '<div class="as-bub" translate="no">' + esc(m.content) + '</div></div>';
      if (m.role === 'error') return '<div class="as-m as-ai as-err"><span class="as-who">Atlas</span><div class="as-bub">' + esc(m.content) + '</div></div>';
      const body = m.live && !m.content ? '<span class="as-dots" aria-label="' + esc(tr('Thinking…')) + '"><i></i><i></i><i></i></span>' : md(m.content) + (m.live ? '<span class="as-cur"></span>' : '');
      const bits = [];
      if (m.model) bits.push('<span translate="no">' + esc(modelName(m.model)) + '</span>');
      if (m.first) bits.push('<span>' + esc(secs(m.first)) + ' ' + esc(tr('to first word')) + '</span>');
      else if (m.ms) bits.push('<span>' + esc(secs(m.ms)) + '</span>');
      if (m.model) bits.push('<span>' + esc(tr('Free')) + '</span>');
      if (m.used && m.used.length) bits.push('<button type="button" class="as-used" data-used="' + i + '" aria-expanded="' + (m.showUsed ? 'true' : 'false') + '">' + esc(m.used.length === 1 ? tr('Used 1 memory') : tr('Used {} memories').replace('{}', m.used.length)) + '</button>');
      const meta = m.live || !m.content ? '' : '<div class="as-meta">' + bits.join('') + '<button type="button" data-copy="' + i + '">' + esc(tr('Copy')) + '</button></div>';
      const usedList = m.showUsed && m.used && m.used.length ? '<ul class="as-usedl">' + m.used.map(u => '<li translate="no">' + esc(u.text) + '</li>').join('') + '</ul>' : '';
      return '<div class="as-m as-ai"><span class="as-who">Atlas' + (m.at ? ' · ' + esc(tm(m.at)) : '') + '</span>' + intentHtml(m) + '<div class="as-bub" translate="no">' + body + '</div>' + meta + usedList + suggestHtml(m, i) + repeatHtml(m, i) + '</div>';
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
      bub.innerHTML = md(m.content) + '<span class="as-cur"></span>';
      if (m.intent) { const ic = last.querySelector('.as-icard'); if (ic) ic.outerHTML = intentHtml(m); }
      if (near) msgsEl.scrollTop = msgsEl.scrollHeight;
    }

    // ---------- Round A21: files and photos ----------
    const MAX_FILE = 15 * 1048576, MAX_TEXT = 30000, IMG_SIDE = 1280;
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
    async function readOne(a, file){
      try {
        if (a.kind === 'image') { const r = await shrink(file); a.url = r.url; a.thumb = r.thumb; a.note = kb(file.size); }
        else {
          const R = window.R67;
          let text = a.kind === 'pdf' ? (R && R.pdfText ? (await R.pdfText(file)).text : null)
            : a.kind === 'docx' ? (R && R.docxText ? (await R.docxText(file)).text : null) : await file.text();
          if (text == null) throw new Error(tr('This file can’t be read here.'));
          text = R && R.tidy ? R.tidy(text) : String(text).trim();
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

    // ---------- loading ----------
    async function loadChats(){
      const r = await safe(db().from('assistant_chats').select('id,title,updated_at').eq('private', false).order('updated_at', { ascending:false }).limit(60));
      if (!ok()) return;
      if (r.error) { chatsEl.innerHTML = '<li class="as-none">' + esc(tr('Couldn’t load your chats. Try again in a minute.')) + '</li>'; return; }
      S.chats = r.data || []; drawChats();
    }
    async function loadUnits(){
      const r = await safe(db().rpc('assistant_usage_today'));
      if (!ok() || r.error || !r.data) return;
      showUnits(r.data.neurons);
      if (S.units >= LIMIT - 150) setState('asleep', 'Resting until 2:00 AM Cairo');
    }
    async function openChat(id){
      if (S.busy) return;
      let c = S.chats.find(x => x.id === id);
      if (!c && S.found) { const f = S.found.find(x => x.id === id); if (f) { c = { id, title:f.title, updated_at:f.updated_at }; S.chats.push(c); } }
      if (!c) return;
      S.carry = []; drawAtt();
      S.chatId = id; S.priv = false; S.title = c.title; privUi(); drawChats(); showChats(false);
      S.msgs = []; drawMsgs(); stage.classList.add('has-msgs'); q('#asTitle').textContent = c.title;
      msgsEl.innerHTML = '<p class="as-none">' + esc(tr('Loading…')) + '</p>';
      const r = await safe(db().from('assistant_messages').select('role,content,model,ms,meta,created_at').eq('chat_id', id).order('created_at').limit(300));
      if (!ok() || S.chatId !== id) return;
      if (r.error) { S.msgs = [{ role:'error', content:tr('Couldn’t load this chat. Try again in a minute.') }]; drawMsgs(); return; }
      S.msgs = (r.data || []).map(m => ({ role:m.role, content:m.content, model:m.model, ms:m.ms, at:m.created_at, used:m.meta && m.meta.used, intent:m.meta && m.meta.intent, files:m.meta && m.meta.files }));
      drawMsgs(); ask.focus();
    }
    function newChat(){
      if (S.busy) return;
      if (S.set.start_private && !S.priv) { S.priv = true; privUi(); }
      S.chatId = null; S.msgs = []; S.title = ''; S.carry = []; drawAtt(); drawChats(); drawMsgs(); showChats(false); ask.focus();
    }
    function privUi(){
      q('.as-ni[data-act=priv]').setAttribute('aria-pressed', S.priv ? 'true' : 'false');
      q('#asPrivNote').hidden = !S.priv; q('#asPrivPill').hidden = !S.priv;
    }

    // ---------- saving (never for private chats) ----------
    async function saveUser(text, files){
      if (S.priv) return;
      if (!S.chatId) {
        const title = text.replace(/\s+/g, ' ').trim().slice(0, 60) || 'New chat';
        const r = await safe(db().from('assistant_chats').insert({ title, private:false }).select('id,title,updated_at').single());
        if (r.error || !r.data) return;
        S.chatId = r.data.id; S.chats.unshift(r.data); drawChats();
      }
      await safe(db().from('assistant_messages').insert({ chat_id:S.chatId, role:'user', content:text.slice(0, 40000), meta:files && files.length ? { files } : null }));
    }
    async function saveAnswer(m, chatId){
      if (S.priv || !chatId || !m.content) return;
      const meta = {};
      if (m.used && m.used.length) meta.used = m.used;
      if (m.intent) meta.intent = { id:m.intent.id, name:m.intent.name, steps:m.intent.steps };
      await safe(db().from('assistant_messages').insert({ chat_id:chatId, role:'assistant', content:m.content.slice(0, 40000), brain:'quick', model:m.model || null, ms:m.ms || null, tokens_in:m.tin || null, tokens_out:m.tout || null, meta:Object.keys(meta).length ? meta : null }));
      const c = S.chats.find(x => x.id === chatId);
      if (c) { c.updated_at = new Date().toISOString(); S.chats.sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at))); if (ok()) drawChats(); }
    }

    // ---------- asking ----------
    async function token(){
      const r = await safe(db().auth.getSession());
      return r && r.data && r.data.session && r.data.session.access_token;
    }
    async function go(text){
      text = String(text || '').trim();
      if (S.busy) return;
      if (S.att.some(a => a.status === 'reading')) { attNote(tr('Still reading your file. Send again in a moment.')); return; }
      const att = (S.att.length ? S.att : S.carry).filter(a => a.status === 'ready');
      if (!text && !S.att.length) return;
      if (!text) text = tr(att.some(a => a.kind !== 'image') ? 'Summarize this file.' : 'What does this photo show?');
      const files = att.map(a => ({ name:a.name, kind:a.kind }));
      if (S.att.length) { S.carry = S.att.filter(a => a.status === 'ready'); S.att = []; }
      drawAtt();
      ask.value = ''; grow();
      if (!S.msgs.length) S.title = text.replace(/\s+/g, ' ').slice(0, 60);
      S.msgs.push({ role:'user', content:text, at:new Date().toISOString(), files:files.length ? files : undefined });
      const ans = { role:'assistant', content:'', live:true, at:new Date().toISOString() };
      S.msgs.push(ans); drawMsgs();
      setBusy(true); setState('thinking', 'Thinking…');
      const t0 = performance.now();
      const history = S.msgs.filter(m => (m.role === 'user' || m.role === 'assistant') && m !== ans && m.content).slice(-24).map(m => ({ role:m.role, content:m.content }));
      const fail = msg => { const i = S.msgs.indexOf(ans); if (i >= 0) S.msgs[i] = { role:'error', content:tr(msg) }; };
      let saving = Promise.resolve();
      try {
        const tk = await token();
        if (!tk) { fail('Your sign-in ended. Sign in again with your authenticator code.'); return; }
        S.ctl = new AbortController();
        const req = fetch(API + '/chat', { method:'POST', signal:S.ctl.signal, headers:{ 'Content-Type':'application/json', Authorization:'Bearer ' + tk }, body:JSON.stringify({ messages:history, lang:lang(), private:S.priv, settings:{ length:S.set.answer_length, answerLang:S.set.lang, cards:S.set.memory_cards, match:S.set.memory_match },
          files:att.filter(a => a.kind !== 'image').map(a => ({ name:a.name, text:a.text })), images:att.filter(a => a.kind === 'image').map(a => a.url) }) });
        saving = saveUser(text, files);   // saving runs alongside the answer, so it never slows the first word
        const res = await req;
        if (!res.ok || !res.body) {
          const j = await res.json().catch(() => ({}));
          if (res.status === 429) { fail(j.message || 'Today’s free units are used up. The Quick brain starts again at 2:00 AM Cairo time.'); setState('asleep', 'Resting until 2:00 AM Cairo'); showUnits(LIMIT); return; }
          if (res.status === 403 || res.status === 401) { fail('Only Amr can use the assistant. Sign in again with your authenticator code.'); return; }
          fail('The assistant couldn’t answer just now. Try again in a minute.'); return;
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
              if (!ans.first) { ans.first = Math.max(1, Math.round(performance.now() - t0)); setState('talking', 'Writing…'); }
              ans.content += j.t; if (ok()) updateLive(ans);
            }
            else if (j.ctx) { ans.used = (j.ctx.memories || []).slice(0, 8); if (j.ctx.intent) { ans.intent = j.ctx.intent; if (ok()) drawMsgs(); } }
            else if (j.suggest) ans.suggest = { text:String(j.suggest.text || ''), kind:j.suggest.kind || 'fact', state:'ask' };
            else if (j.repeat) ans.repeat = { n:+j.repeat.n || 3, says:text };
            else if (j.done) { ans.model = j.model; ans.ms = j.ms; ans.tin = j.in; ans.tout = j.out; if (j.today != null) showUnits(j.today); }
            else if (j.err) { if (!ans.content) fail(j.err); }
          }
        }
        if (!ans.content && S.msgs.includes(ans)) fail('The assistant sent an empty answer. Try asking again.');
      } catch (e) {
        if (e && e.name === 'AbortError') { if (!ans.content) fail('Stopped.'); }
        else fail('The assistant can’t be reached right now. Check your connection and try again.');
      } finally {
        S.ctl = null; ans.live = false;
        if (ok()) {
          setBusy(false);
          if (stage.dataset.st !== 'asleep') setState('ready', 'Ready');
          if (ans.first) q('#asSpeed').textContent = secs(ans.first) + ' ' + tr('to first word');
          if (ans.model) q('#asTeleBrain').textContent = modelName(ans.model);
          drawMsgs();
          if (ans.used && ans.used.length && S.mem) { const ids = new Set(ans.used.map(u => u.id)); S.mem.forEach(x => { if (ids.has(x.id)) x.uses = (x.uses || 0) + 1; }); }
        }
        await saving;
        if (S.msgs.includes(ans)) saveAnswer(ans, S.chatId);
      }
    }
    const stop = () => { if (S.ctl) S.ctl.abort(); };

    // ---------- Worker calls for saving (each memory or intent gets its meaning vector there) ----------
    async function api(path, body){
      const tk = await token();
      if (!tk) throw new Error(tr('Your sign-in ended. Sign in again with your authenticator code.'));
      const r = await fetch(API + path, { method:'POST', headers:{ 'Content-Type':'application/json', Authorization:'Bearer ' + tk }, body:JSON.stringify(body || {}) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(r.status === 400 && j.error ? String(j.error).replace(/^bad:\s*/, '') : tr('Couldn’t save it. Try again in a minute.'));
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
      if (S.busy && v !== 'talk') return;
      S.view = v; stage.dataset.view = v;
      ['talk', 'mem', 'intents', 'set'].forEach(a => { const b = q('.as-ni[data-act=' + a + ']'); if (b) b.setAttribute('aria-pressed', a === v ? 'true' : 'false'); });
      showChats(false);
      if (v === 'talk') { panel.innerHTML = ''; setTitle(); ask.focus(); return; }
      q('#asTitle').textContent = tr(v === 'mem' ? 'Memory' : v === 'set' ? 'Settings' : 'Intents');
      drawPanel();
    }
    function drawPanel(){
      if (S.view === 'mem') drawMem(); else if (S.view === 'intents') drawIntents(); else if (S.view === 'set') drawSet();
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
      if (stage.dataset.look !== S.set.look) setLook(S.set.look);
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
        '<section class="as-sgrp"><h3>' + esc(tr('Look')) + '</h3>' + setRow('look', 'Look') + '</section>';
      drawSetNote();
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
    ask.addEventListener('input', grow);
    ask.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!S.busy) go(ask.value); }
      else if (e.key === 'Escape' && S.busy) { e.preventDefault(); stop(); }
    });
    q('#asForm').addEventListener('submit', e => { e.preventDefault(); if (S.busy) stop(); else go(ask.value); });
    q('#asSugs').addEventListener('click', e => {
      const b = e.target.closest('[data-s]'); if (!b) return;
      const s = tr(b.dataset.s), arabic = /Arabic$/.test(b.dataset.s);
      ask.value = s + (arabic ? ': ' : ''); grow(); ask.focus();
      if (!arabic) go(ask.value);
    });
    stage.addEventListener('click', e => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      const act = b.dataset.act;
      if (act === 'new') { setView('talk'); newChat(); }
      else if (act === 'chats') { if (S.view !== 'talk') setView('talk'); showChats(!stage.classList.contains('show-chats')); }
      else if (act === 'talk') setView('talk');
      else if (act === 'mem') setView(S.view === 'mem' ? 'talk' : 'mem');
      else if (act === 'intents') setView(S.view === 'intents' ? 'talk' : 'intents');
      else if (act === 'set') setView(S.view === 'set' ? 'talk' : 'set');
      else if (act === 'nowarn') { try { localStorage.setItem('as-warned-' + new Date().toISOString().slice(0, 10), String(S.set.units_warn)); } catch (_) {} q('#asWarn').hidden = true; }
      else if (act === 'attach') { if (!S.busy) q('#asFile').click(); }
      else if (act === 'export') showX(q('#asXMenu').hidden);
      else if (act === 'xword') { exportWord().then(() => xNote(tr('Word file downloaded. It opens in Word or Google Docs.')), () => xNote(tr('Couldn’t make the Word file. Try again.'))); }
      else if (act === 'xgdoc') { exportGdoc().then(okc => xNote(tr(okc ? 'Copied. Paste it into the new Google Doc with Ctrl+V.' : 'Couldn’t copy the chat. Use Word file instead.'))); }
      else if (act === 'look') setLook(stage.dataset.look === 'holo' ? 'stealth' : 'holo', true);
      else if (act === 'priv') {
        if (S.busy) return;
        S.priv = !S.priv; privUi(); if (S.view !== 'talk') setView('talk');
        if (S.priv || S.chatId) { S.chatId = null; S.msgs = []; S.title = ''; drawChats(); drawMsgs(); }
        ask.focus();
      }
    });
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
      const b = e.target.closest('[data-copy]'); if (!b) return;
      const m = S.msgs[+b.dataset.copy]; if (!m) return;
      const done = () => { b.textContent = tr('Copied'); setTimeout(() => { if (b.isConnected) b.textContent = tr('Copy'); }, 1600); };
      if (navigator.clipboard) navigator.clipboard.writeText(m.content).then(done, () => {});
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
    q('#asFound').addEventListener('click', e => { const o = e.target.closest('[data-id]'); if (o) { if (S.view !== 'talk') setView('talk'); openChat(o.dataset.id); } });
    chatsEl.addEventListener('submit', async e => {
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
      const rn = e.target.closest('[data-ren]'); if (rn) { S.renaming = rn.dataset.ren; drawChats(); const i = q('#asRen'); if (i) { i.focus(); i.select(); } return; }
      const o = e.target.closest('[data-id]'); if (o) { if (S.view !== 'talk') setView('talk'); openChat(o.dataset.id); return; }
      const d = e.target.closest('[data-del]'); if (!d || S.busy) return;
      if (d.dataset.sure !== '1') { d.dataset.sure = '1'; d.textContent = tr('Sure?'); setTimeout(() => { if (d.isConnected) { d.dataset.sure = ''; d.textContent = tr('Delete'); } }, 4000); return; }
      d.disabled = true;
      const id = d.dataset.del, r = await safe(db().from('assistant_chats').delete().eq('id', id));
      if (!ok()) return;
      if (r.error) { d.disabled = false; d.textContent = tr('Delete'); return; }
      S.chats = S.chats.filter(c => c.id !== id);
      if (S.chatId === id) newChat(); else drawChats();
    });
    // Leaving the page stops an answer that is still coming and gives the page its normal scrolling back
    const leave = () => { finishForget(); stop(); clearInterval(tick); window.removeEventListener('resize', fit); window.removeEventListener('hashchange', onHash); if (ro) ro.disconnect(); document.body.classList.remove('as-full'); };
    const onHash = () => setTimeout(() => { if (!ok()) leave(); }, 0);
    const tick = setInterval(() => { if (!ok()) leave(); else fit(); }, 1000);
    window.addEventListener('hashchange', onHash);
    const clockTick = setInterval(() => { if (!ok()) { clearInterval(clockTick); return; } clocks(); }, 30000);

    if (S.set.start_private) { S.priv = true; privUi(); }
    showUnits(0); clocks(); drawMsgs(); drawChats();
    await Promise.all([loadChats(), loadUnits(), loadMemory(), loadSet()]);
    if (ok() && window.matchMedia('(min-width:901px)').matches) ask.focus();
  } };
})();
