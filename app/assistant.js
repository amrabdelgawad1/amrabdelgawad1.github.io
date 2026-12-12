// Portal AI assistant "Atlas", Round A1 of the assistant build plan (Dec 12 2026), redesigned the same night. Amr only: #assistant
//   Full-page talk view under the top bar: chats on the left, Atlas's Holo core and the conversation in the middle,
//   free units, brain and clocks on the right. Two looks (Holo Glass, Stealth Jarvis), kept in this browser.
//   Answers come from the amr-assistant Cloudflare Worker (portal-backups repo, cloudflare/assistant), which checks
//   on every call that the token is Amr's (is_tracker_admin) and runs the Quick brain on Workers AI's free daily units.
//   Nothing here sends, posts or changes anything outside this page: it only asks and saves the chat.
// Database: assistant_chats, assistant_messages (owner only), assistant_usage_today() (migration assistant_a1_chats_usage).
// Private chats are never saved: they live only on this page until you leave it.
// Class names stay under as-*: the portal's global .me class is the round avatar and hid Amr's own messages in v1.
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
  };
  const SEND = '<svg class="s1" viewBox="0 0 24 24"><path d="M5 12h13M13 6l6 6-6 6"/></svg><svg class="s2" viewBox="0 0 24 24"><rect x="7" y="7" width="10" height="10" rx="2"/></svg>';

  const SUGS = ['Write a short Slack update for the team', 'Draft a follow-up email to a land seller', 'Give me 5 cold call openers for land sellers', 'Explain this simply in Arabic'];
  const SOON = ['Memory that learns your rules', 'Your portal data', 'Web search', 'Sales and marketing skills', 'Atlas voice'];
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
    const ni = (act, icon, label, extra) => '<button type="button" class="as-ni" data-act="' + act + '"' + (extra || '') + '>' + ICON[icon] + '<span>' + esc(tr(label)) + '</span></button>';
    el.innerHTML = '<section class="as-stage" aria-label="Assistant" data-look="' + getLook() + '" data-st="ready">' +
      '<nav class="as-rail" aria-label="Assistant">' +
        '<span class="as-logo" aria-hidden="true" translate="no">A</span>' +
        ni('talk', 'talk', 'Talk', ' aria-pressed="true"') + ni('chats', 'chats', 'Chats', ' aria-expanded="false"') +
        ni('new', 'plus', 'New') + ni('priv', 'lock', 'Private', ' aria-pressed="false"') + ni('look', 'look', 'Look') +
      '</nav>' +
      '<button type="button" class="as-scrim" data-act="chats" aria-label="Close chats" tabindex="-1"></button>' +
      '<aside class="as-chats" aria-label="Chats"><div class="as-chats-h"><h3>Chats</h3><button type="button" class="as-btn" data-act="new">' + ICON.plus.replace('<svg', '<svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"') + esc(tr('New chat')) + '</button></div>' +
        '<ul class="as-clist" id="asChats"></ul></aside>' +
      '<div class="as-center">' +
        '<div class="as-top"><div class="as-hello"><span class="as-lab" id="asLab"></span><h1 id="asTitle"></h1></div>' +
          '<div class="as-pills"><span class="as-pill" id="asBrain"><i></i><span>Quick brain ready</span></span>' +
          '<span class="as-pill" id="asUnitsPill" translate="no"></span>' +
          '<span class="as-pill is-priv" id="asPrivPill" hidden>Private chat</span></div></div>' +
        '<div class="as-coreband"><div class="as-core"><div class="as-reactor">' + REACTOR + '<div class="as-face"><div class="as-head"><i></i><i></i></div></div></div>' +
          '<div class="as-listen"><span class="as-wave"><i></i><i></i><i></i><i></i><i></i></span><span id="asSt">Ready</span></div></div>' +
          '<div class="as-tele l">Brain<b id="asTeleBrain" translate="no">Llama 4 Scout</b></div>' +
          '<div class="as-tele r">Cairo<b id="asTeleTime" translate="no"></b></div>' +
          '<div class="as-tele bl">Free units left<b id="asTeleUnits" translate="no"></b></div></div>' +
        '<div class="as-msgs" id="asMsgs" aria-live="polite"></div>' +
        '<p class="as-priv" id="asPrivNote" hidden>Private chat: nothing here is saved. It’s gone when you leave this page.</p>' +
        '<div class="as-sugs" id="asSugs">' + SUGS.map(s => '<button type="button" data-s="' + esc(s) + '">' + esc(tr(s)) + '</button>').join('') + '</div>' +
        '<form class="as-comp" id="asForm" autocomplete="off"><label class="sr-only" for="asAsk">Ask the assistant</label>' +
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
        '<div class="as-card"><div class="as-ch">Time</div>' +
          '<div class="as-row"><span class="t">Cairo</span><span id="asCairo" translate="no"></span></div>' +
          '<div class="as-row"><span class="t">New York</span><span id="asNy" translate="no"></span></div></div>' +
        '<div class="as-card"><div class="as-ch">Coming next</div><ul class="as-soon">' + SOON.map(s => '<li>' + esc(tr(s)) + '</li>').join('') + '</ul></div>' +
      '</aside></section>';
    // Static labels above go through the page's Arabic pass; tr() covers the parts drawn later.
    const q = s => el.querySelector(s);
    const stage = q('.as-stage'), msgsEl = q('#asMsgs'), ask = q('#asAsk'), send = q('#asSend'), chatsEl = q('#asChats');
    const S = { chats:[], chatId:null, msgs:[], priv:false, busy:false, ctl:null, units:0, title:'' };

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
      q('#asMeter').classList.toggle('is-warn', S.units >= LIMIT * 0.8);
      q('#asUnitsPill').textContent = num(left) + ' ' + tr('free units left');
      q('#asTeleUnits').textContent = num(left) + ' / ' + num(LIMIT);
    };
    const clocks = () => {
      const now = new Date();
      q('#asCairo').textContent = fmtTime(now, TZ); q('#asTeleTime').textContent = fmtTime(now, TZ);
      q('#asNy').textContent = fmtTime(now, 'America/New_York');
      q('#asLab').textContent = 'Atlas · ' + dayLab();
      if (!S.msgs.length && !S.priv) q('#asTitle').innerHTML = greetHtml();
    };
    const setTitle = () => {
      const h = q('#asTitle');
      if (S.msgs.length) h.textContent = S.title || tr(S.priv ? 'Private chat' : 'New chat');
      else h.innerHTML = S.priv ? esc(tr('Private chat')) : greetHtml();
    };
    const setBusy = b => { S.busy = b; send.classList.toggle('is-stop', b); send.setAttribute('aria-label', tr(b ? 'Stop' : 'Send')); };
    const setLook = look => { stage.dataset.look = look; try { localStorage.setItem(LOOK_KEY, look); } catch (_) {} };
    const showChats = on => { stage.classList.toggle('show-chats', on); q('.as-ni[data-act=chats]').setAttribute('aria-expanded', on ? 'true' : 'false'); };

    // ---------- drawing ----------
    function drawChats(){
      if (!S.chats.length) { chatsEl.innerHTML = '<li class="as-none">' + esc(tr('Your saved chats show here.')) + '</li>'; return; }
      chatsEl.innerHTML = S.chats.map(c => '<li' + (c.id === S.chatId ? ' class="is-on"' : '') + '><button type="button" class="as-open" data-id="' + c.id + '"><span translate="no">' + esc(c.title) + '</span><small>' + esc(ago(c.updated_at)) + '</small></button>' +
        '<button type="button" class="as-del" data-del="' + c.id + '" aria-label="' + esc(tr('Delete this chat')) + '">' + esc(tr('Delete')) + '</button></li>').join('');
    }
    function msgHtml(m, i){
      if (m.role === 'user') return '<div class="as-m as-mine"><span class="as-who">' + esc(tr('You')) + (m.at ? ' · ' + esc(tm(m.at)) : '') + '</span><div class="as-bub" translate="no">' + esc(m.content) + '</div></div>';
      if (m.role === 'error') return '<div class="as-m as-ai as-err"><span class="as-who">Atlas</span><div class="as-bub">' + esc(m.content) + '</div></div>';
      const body = m.live && !m.content ? '<span class="as-dots" aria-label="' + esc(tr('Thinking…')) + '"><i></i><i></i><i></i></span>' : md(m.content) + (m.live ? '<span class="as-cur"></span>' : '');
      const bits = [];
      if (m.model) bits.push('<span translate="no">' + esc(modelName(m.model)) + '</span>');
      if (m.first) bits.push('<span>' + esc(secs(m.first)) + ' ' + esc(tr('to first word')) + '</span>');
      else if (m.ms) bits.push('<span>' + esc(secs(m.ms)) + '</span>');
      if (m.model) bits.push('<span>' + esc(tr('Free')) + '</span>');
      const meta = m.live || !m.content ? '' : '<div class="as-meta">' + bits.join('') + '<button type="button" data-copy="' + i + '">' + esc(tr('Copy')) + '</button></div>';
      return '<div class="as-m as-ai"><span class="as-who">Atlas' + (m.at ? ' · ' + esc(tm(m.at)) : '') + '</span><div class="as-bub" translate="no">' + body + '</div>' + meta + '</div>';
    }
    function drawMsgs(){
      const has = S.msgs.length > 0;
      stage.classList.toggle('has-msgs', has);
      q('#asSugs').hidden = has;
      msgsEl.innerHTML = has ? S.msgs.map(msgHtml).join('') : '';
      if (has) msgsEl.scrollTop = msgsEl.scrollHeight;
      setTitle();
    }
    function updateLive(m){
      const last = msgsEl.lastElementChild, bub = last && last.querySelector('.as-bub');
      if (!bub) { drawMsgs(); return; }
      const near = msgsEl.scrollHeight - msgsEl.scrollTop - msgsEl.clientHeight < 90;
      bub.innerHTML = md(m.content) + '<span class="as-cur"></span>';
      if (near) msgsEl.scrollTop = msgsEl.scrollHeight;
    }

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
      const c = S.chats.find(x => x.id === id); if (!c) return;
      S.chatId = id; S.priv = false; S.title = c.title; privUi(); drawChats(); showChats(false);
      S.msgs = []; drawMsgs(); stage.classList.add('has-msgs'); q('#asTitle').textContent = c.title;
      msgsEl.innerHTML = '<p class="as-none">' + esc(tr('Loading…')) + '</p>';
      const r = await safe(db().from('assistant_messages').select('role,content,model,ms,created_at').eq('chat_id', id).order('created_at').limit(300));
      if (!ok() || S.chatId !== id) return;
      if (r.error) { S.msgs = [{ role:'error', content:tr('Couldn’t load this chat. Try again in a minute.') }]; drawMsgs(); return; }
      S.msgs = (r.data || []).map(m => ({ role:m.role, content:m.content, model:m.model, ms:m.ms, at:m.created_at }));
      drawMsgs(); ask.focus();
    }
    function newChat(){
      if (S.busy) return;
      S.chatId = null; S.msgs = []; S.title = ''; drawChats(); drawMsgs(); showChats(false); ask.focus();
    }
    function privUi(){
      q('.as-ni[data-act=priv]').setAttribute('aria-pressed', S.priv ? 'true' : 'false');
      q('#asPrivNote').hidden = !S.priv; q('#asPrivPill').hidden = !S.priv;
    }

    // ---------- saving (never for private chats) ----------
    async function saveUser(text){
      if (S.priv) return;
      if (!S.chatId) {
        const title = text.replace(/\s+/g, ' ').trim().slice(0, 60) || 'New chat';
        const r = await safe(db().from('assistant_chats').insert({ title, private:false }).select('id,title,updated_at').single());
        if (r.error || !r.data) return;
        S.chatId = r.data.id; S.chats.unshift(r.data); drawChats();
      }
      await safe(db().from('assistant_messages').insert({ chat_id:S.chatId, role:'user', content:text.slice(0, 40000) }));
    }
    async function saveAnswer(m, chatId){
      if (S.priv || !chatId || !m.content) return;
      await safe(db().from('assistant_messages').insert({ chat_id:chatId, role:'assistant', content:m.content.slice(0, 40000), brain:'quick', model:m.model || null, ms:m.ms || null, tokens_in:m.tin || null, tokens_out:m.tout || null }));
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
      if (!text || S.busy) return;
      ask.value = ''; grow();
      if (!S.msgs.length) S.title = text.replace(/\s+/g, ' ').slice(0, 60);
      S.msgs.push({ role:'user', content:text, at:new Date().toISOString() });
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
        const req = fetch(API + '/chat', { method:'POST', signal:S.ctl.signal, headers:{ 'Content-Type':'application/json', Authorization:'Bearer ' + tk }, body:JSON.stringify({ messages:history, lang:lang() }) });
        saving = saveUser(text);   // saving runs alongside the answer, so it never slows the first word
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
        }
        await saving;
        if (S.msgs.includes(ans)) saveAnswer(ans, S.chatId);
      }
    }
    const stop = () => { if (S.ctl) S.ctl.abort(); };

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
      if (act === 'new') newChat();
      else if (act === 'chats') showChats(!stage.classList.contains('show-chats'));
      else if (act === 'talk') { showChats(false); ask.focus(); }
      else if (act === 'look') setLook(stage.dataset.look === 'holo' ? 'stealth' : 'holo');
      else if (act === 'priv') {
        if (S.busy) return;
        S.priv = !S.priv; privUi();
        if (S.priv || S.chatId) { S.chatId = null; S.msgs = []; S.title = ''; drawChats(); drawMsgs(); }
        ask.focus();
      }
    });
    msgsEl.addEventListener('click', e => {
      const b = e.target.closest('[data-copy]'); if (!b) return;
      const m = S.msgs[+b.dataset.copy]; if (!m) return;
      const done = () => { b.textContent = tr('Copied'); setTimeout(() => { if (b.isConnected) b.textContent = tr('Copy'); }, 1600); };
      if (navigator.clipboard) navigator.clipboard.writeText(m.content).then(done, () => {});
    });
    chatsEl.addEventListener('click', async e => {
      const o = e.target.closest('[data-id]'); if (o) { openChat(o.dataset.id); return; }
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
    const leave = () => { stop(); clearInterval(tick); window.removeEventListener('resize', fit); window.removeEventListener('hashchange', onHash); if (ro) ro.disconnect(); document.body.classList.remove('as-full'); };
    const onHash = () => setTimeout(() => { if (!ok()) leave(); }, 0);
    const tick = setInterval(() => { if (!ok()) leave(); else fit(); }, 1000);
    window.addEventListener('hashchange', onHash);
    const clockTick = setInterval(() => { if (!ok()) { clearInterval(clockTick); return; } clocks(); }, 30000);

    showUnits(0); clocks(); drawMsgs(); drawChats();
    await Promise.all([loadChats(), loadUnits()]);
    if (ok() && window.matchMedia('(min-width:901px)').matches) ask.focus();
  } };
})();
