// Portal AI assistant "Atlas", Round A1 of the assistant build plan (Dec 12 2026). Amr only: #assistant
//   Talk view: robot Atlas, status, today's free units, saved chats, streamed answers.
//   Answers come from the amr-assistant Cloudflare Worker (portal-backups repo, cloudflare/assistant), which checks
//   on every call that the token is Amr's (is_tracker_admin) and runs the Quick brain on Workers AI's free daily units.
//   Nothing here sends, posts or changes anything outside this page: it only asks and saves the chat.
// Database: assistant_chats, assistant_messages (owner only), assistant_usage_today() (migration assistant_a1_chats_usage).
// Private chats are never saved: they live only on this page until you leave it.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner, fmtDay, fmtTime, num } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const API = 'https://amr-assistant.amrabdelgawad423.workers.dev';
  const LIMIT = 10000;
  const lang = () => (document.documentElement.lang === 'ar' ? 'ar' : 'en');
  const tr = s => (lang() === 'ar' && window.AppLang && window.AppLang.AR && window.AppLang.AR[s]) || s;

  // The robot from preview version 8 (eyes, mouth bars, antenna tip and chest light animate by data-st / data-talk)
  const ROBOT = '<svg viewBox="0 0 240 240" aria-hidden="true"><defs><linearGradient id="asRh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3A352F"/><stop offset="1" stop-color="#171411"/></linearGradient><linearGradient id="asRb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2C2823"/><stop offset="1" stop-color="#121010"/></linearGradient></defs>' +
    '<path d="M120 46V28" stroke="#4A443C" stroke-width="4" stroke-linecap="round"/><circle class="tip" cx="120" cy="22" r="7"/>' +
    '<path d="M58 232c4-34 30-54 62-54s58 20 62 54z" fill="url(#asRb)" stroke="rgba(255,255,255,.08)"/><circle class="chest" cx="120" cy="208" r="6"/>' +
    '<rect x="106" y="156" width="28" height="24" rx="6" fill="#1E1B17"/>' +
    '<rect x="34" y="84" width="18" height="46" rx="9" fill="#2A2621"/><rect x="188" y="84" width="18" height="46" rx="9" fill="#2A2621"/>' +
    '<rect x="48" y="44" width="144" height="118" rx="42" fill="url(#asRh)" stroke="rgba(255,255,255,.10)"/>' +
    '<rect x="64" y="66" width="112" height="72" rx="28" fill="#060505" stroke="rgba(242,117,61,.25)"/>' +
    '<g class="eyes"><rect class="eye" x="88" y="82" width="20" height="26" rx="10"/><rect class="eye" x="132" y="82" width="20" height="26" rx="10"/></g>' +
    '<g class="mouth">' + [100, 106, 112, 118, 124, 130, 136].map(x => '<rect class="bar" x="' + x + '" y="120" width="4" height="4" rx="2"/>').join('') + '</g>' +
    '<path d="M74 58c12-8 26-11 46-11" stroke="rgba(255,255,255,.16)" stroke-width="3" fill="none" stroke-linecap="round"/></svg>';

  const SUGS = ['Write a short Slack update for the team', 'Draft a follow-up email to a land seller', 'Give me 5 cold call openers for land sellers', 'Explain this simply in Arabic'];
  const MODELS = { '@cf/google/gemma-4-26b-a4b-it':'Gemma 4 26B', '@cf/zai-org/glm-4.7-flash':'GLM 4.7 Flash' };
  const YOU = 'You', ATLAS = 'Atlas';
  const modelName = id => MODELS[id] || String(id || '').split('/').pop();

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

  const cairoHour = () => +new Intl.DateTimeFormat('en-US', { timeZone:'Africa/Cairo', hour:'numeric', hourCycle:'h23' }).format(new Date()) % 24;
  const greet = () => { const h = cairoHour(); return h >= 5 && h < 12 ? 'Good morning, Amr.' : h >= 12 && h < 17 ? 'Good afternoon, Amr.' : 'Good evening, Amr.'; };
  const ago = d => { const t = new Date(d), today = new Date(); return t.toDateString() === today.toDateString() ? fmtTime(t) : fmtDay(t); };

  V.assistant = { title:'Assistant', sec:'owner', async open(el, ok){
    if (!isOwner()) { el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return; }
    el.innerHTML = '<div class="p-wrap px as-wrap"><section class="as-stage" aria-label="Assistant">' +
      '<div class="as-bar"><span class="as-name">Atlas <small>Your portal assistant</small></span>' +
        '<span class="as-chip" id="asBrain"><i></i><span>Quick brain ready</span></span>' +
        '<button type="button" class="as-chip" id="asPriv" aria-pressed="false">Private chat</button>' +
        '<button type="button" class="as-chip" id="asNew">New chat</button></div>' +
      '<div class="as-grid"><aside class="as-left">' +
        '<div class="as-core"><div class="as-robot" id="asRobot" data-st="ready">' + ROBOT + '</div><p class="as-st" id="asSt"><b>Ready</b></p></div>' +
        '<div class="as-hello"><h1>' + esc(greet()) + '</h1><p>Ask anything, or paste text and tell it what to do. It writes drafts for you to copy. It can’t send, post or change anything.</p></div>' +
        '<div class="as-meter" id="asMeter"><div class="mt"><span>Free units today</span><b id="asUnits">–</b></div><div class="mb"><i id="asUnitsBar"></i></div><small>Resets at 2:00 AM Cairo time</small></div>' +
        '<div class="as-chats"><h3>Chats</h3><ul class="as-clist" id="asChats"></ul></div>' +
      '</aside><div class="as-convo">' +
        '<div class="as-head"><h2 id="asTitle" translate="no">New chat</h2></div>' +
        '<div class="as-priv" id="asPrivNote" hidden>Private chat: nothing here is saved. It’s gone when you leave this page.</div>' +
        '<div class="as-msgs" id="asMsgs" aria-live="polite"></div>' +
        '<form class="as-comp" id="asForm" autocomplete="off"><div class="as-sugs" id="asSugs">' + SUGS.map(s => '<button type="button" data-s="' + esc(s) + '">' + esc(s) + '</button>').join('') + '</div>' +
          '<div class="as-row"><label class="sr-only" for="asAsk">Ask the assistant</label><textarea id="asAsk" rows="1" placeholder="Ask anything…"></textarea>' +
          '<button type="submit" class="as-send" id="asSend">Send</button></div>' +
          '<p class="as-hint">Enter sends. Shift and Enter adds a new line. Esc stops the answer.</p></form>' +
      '</div></div></section></div>';
    const q = s => el.querySelector(s);
    const robot = q('#asRobot'), st = q('#asSt'), msgsEl = q('#asMsgs'), ask = q('#asAsk'), send = q('#asSend'), chatsEl = q('#asChats');
    const S = { chats:[], chatId:null, msgs:[], priv:false, busy:false, ctl:null, units:0 };

    const setState = (s, text) => {
      robot.dataset.st = s === 'talking' ? 'ready' : s;
      if (s === 'talking') robot.setAttribute('data-talk', ''); else robot.removeAttribute('data-talk');
      st.innerHTML = '<b>' + esc(tr(text)) + '</b>';
      const chip = q('#asBrain'); chip.classList.toggle('is-busy', s === 'thinking' || s === 'talking'); chip.classList.toggle('is-off', s === 'asleep');
      chip.querySelector('span').textContent = tr(s === 'asleep' ? 'Quick brain resting' : s === 'ready' ? 'Quick brain ready' : 'Quick brain working');
    };
    const showUnits = n => {
      S.units = Math.max(0, +n || 0);
      q('#asUnits').textContent = num(Math.round(S.units)) + ' / ' + num(LIMIT);
      q('#asUnitsBar').style.width = Math.min(100, S.units / LIMIT * 100) + '%';
      q('#asMeter').classList.toggle('is-warn', S.units >= LIMIT * 0.8);
    };

    // ---------- drawing ----------
    function drawChats(){
      if (!S.chats.length) { chatsEl.innerHTML = '<li class="as-none">Your saved chats show here.</li>'; return; }
      chatsEl.innerHTML = S.chats.map(c => '<li' + (c.id === S.chatId ? ' class="is-on"' : '') + '><button type="button" class="as-open" data-id="' + c.id + '"><span translate="no">' + esc(c.title) + '</span><small>' + esc(ago(c.updated_at)) + '</small></button>' +
        '<button type="button" class="as-del" data-del="' + c.id + '" aria-label="Delete this chat">Delete</button></li>').join('');
    }
    function msgHtml(m, i){
      if (m.role === 'user') return '<div class="as-m me"><span class="who">' + YOU + (m.at ? ' · ' + esc(fmtTime(m.at)) : '') + '</span><div class="bub" translate="no">' + esc(m.content) + '</div></div>';
      if (m.role === 'error') return '<div class="as-m ai err"><span class="who">Atlas</span><div class="bub">' + esc(m.content) + '</div></div>';
      const meta = m.model ? '<div class="as-tier"><b>Quick brain</b><span>' + esc(modelName(m.model)) + (m.ms ? ' · ' + (m.ms / 1000).toFixed(1) + ' s' : '') + '</span><span>' + esc(tr('Free')) + '</span></div>' : '';
      return '<div class="as-m ai"><span class="who">' + ATLAS + (m.at ? ' · ' + esc(fmtTime(m.at)) : '') + '</span>' + meta +
        '<div class="bub" translate="no">' + md(m.content) + (m.live ? '<span class="as-cur"></span>' : '') + '</div>' +
        (m.live || !m.content ? '' : '<div class="as-acts"><button type="button" data-copy="' + i + '">Copy</button></div>') + '</div>';
    }
    function drawMsgs(){
      q('#asSugs').hidden = S.msgs.length > 0;
      if (!S.msgs.length) {
        msgsEl.innerHTML = '<div class="as-empty"><b>What can I help with?</b>Pick an idea below or type your own. Answers use the free Quick brain. Web search, your portal data and memory come in the next rounds.</div>';
        return;
      }
      msgsEl.innerHTML = S.msgs.map(msgHtml).join('');
      msgsEl.scrollTop = msgsEl.scrollHeight;
    }
    function updateLive(m){
      const last = msgsEl.lastElementChild, bub = last && last.querySelector('.bub');
      if (!bub) { drawMsgs(); return; }
      const near = msgsEl.scrollHeight - msgsEl.scrollTop - msgsEl.clientHeight < 80;
      bub.innerHTML = md(m.content) + '<span class="as-cur"></span>';
      if (near) msgsEl.scrollTop = msgsEl.scrollHeight;
    }
    const setTitle = t => { q('#asTitle').textContent = t || tr('New chat'); };
    const setBusy = b => { S.busy = b; send.textContent = tr(b ? 'Stop' : 'Send'); send.classList.toggle('is-stop', b); };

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
      S.chatId = id; S.priv = false; privUi(); setTitle(c.title); drawChats();
      msgsEl.innerHTML = '<p class="as-none">' + esc(tr('Loading…')) + '</p>';
      const r = await safe(db().from('assistant_messages').select('role,content,model,ms,created_at').eq('chat_id', id).order('created_at').limit(300));
      if (!ok() || S.chatId !== id) return;
      if (r.error) { S.msgs = [{ role:'error', content:tr('Couldn’t load this chat. Try again in a minute.') }]; drawMsgs(); return; }
      S.msgs = (r.data || []).map(m => ({ role:m.role, content:m.content, model:m.model, ms:m.ms, at:m.created_at }));
      drawMsgs(); ask.focus();
    }
    function newChat(){
      if (S.busy) return;
      S.chatId = null; S.msgs = []; setTitle(''); drawChats(); drawMsgs(); ask.focus();
    }
    function privUi(){ q('#asPriv').setAttribute('aria-pressed', S.priv ? 'true' : 'false'); q('#asPrivNote').hidden = !S.priv; }

    // ---------- saving (never for private chats) ----------
    async function saveUser(text){
      if (S.priv) return;
      if (!S.chatId) {
        const title = text.replace(/\s+/g, ' ').trim().slice(0, 60) || 'New chat';
        const r = await safe(db().from('assistant_chats').insert({ title, private:false }).select('id,title,updated_at').single());
        if (r.error || !r.data) return;
        S.chatId = r.data.id; S.chats.unshift(r.data); setTitle(r.data.title); drawChats();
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
      S.msgs.push({ role:'user', content:text, at:new Date().toISOString() });
      const ans = { role:'assistant', content:'', live:true, at:new Date().toISOString() };
      S.msgs.push(ans); drawMsgs();
      setBusy(true); setState('thinking', 'Thinking…');
      const history = S.msgs.filter(m => (m.role === 'user' || m.role === 'assistant') && m !== ans && m.content).slice(-24).map(m => ({ role:m.role, content:m.content }));
      const saving = saveUser(text);
      const fail = msg => { const i = S.msgs.indexOf(ans); if (i >= 0) S.msgs[i] = { role:'error', content:tr(msg) }; };
      try {
        const tk = await token();
        if (!tk) { fail('Your sign-in ended. Sign in again with your authenticator code.'); return; }
        S.ctl = new AbortController();
        const res = await fetch(API + '/chat', { method:'POST', signal:S.ctl.signal, headers:{ 'Content-Type':'application/json', Authorization:'Bearer ' + tk }, body:JSON.stringify({ messages:history, lang:lang() }) });
        if (!res.ok || !res.body) {
          const j = await res.json().catch(() => ({}));
          if (res.status === 429) { fail(j.message || 'Today’s free units are used up. The Quick brain starts again at 2:00 AM Cairo time.'); setState('asleep', 'Resting until 2:00 AM Cairo'); showUnits(LIMIT); return; }
          if (res.status === 403 || res.status === 401) { fail('Only Amr can use the assistant. Sign in again with your authenticator code.'); return; }
          fail('The assistant couldn’t answer just now. Try again in a minute.'); return;
        }
        const reader = res.body.getReader(), dec = new TextDecoder();
        let buf = '', first = true;
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream:true });
          let k;
          while ((k = buf.indexOf('\n\n')) >= 0) {
            const evt = buf.slice(0, k); buf = buf.slice(k + 2);
            const line = evt.split('\n').find(l => l.startsWith('data:')); if (!line) continue;
            let j; try { j = JSON.parse(line.slice(5).trim()); } catch (_) { continue; }
            if (j.t) { if (first) { first = false; setState('talking', 'Writing…'); } ans.content += j.t; if (ok()) updateLive(ans); }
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
        if (!ok()) return;
        setBusy(false);
        if (robot.dataset.st !== 'asleep') setState('ready', 'Ready');
        drawMsgs();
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
    q('#asSugs').addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (b) { ask.value = b.dataset.s + (/Arabic$/.test(b.dataset.s) ? ': ' : ''); grow(); ask.focus(); if (!/Arabic$/.test(b.dataset.s)) go(ask.value); } });
    q('#asNew').addEventListener('click', newChat);
    q('#asPriv').addEventListener('click', () => {
      if (S.busy) return;
      S.priv = !S.priv; privUi();
      if (S.priv || S.chatId) { S.chatId = null; S.msgs = []; setTitle(S.priv ? tr('Private chat') : ''); drawChats(); drawMsgs(); }
      ask.focus();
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
    // Leaving the page stops an answer that is still coming
    const watch = setInterval(() => { if (!ok()) { stop(); clearInterval(watch); } }, 1000);

    showUnits(0); drawMsgs(); drawChats();
    await Promise.all([loadChats(), loadUnits()]);
    if (ok() && window.matchMedia('(min-width:901px)').matches) ask.focus();
  } };
})();
