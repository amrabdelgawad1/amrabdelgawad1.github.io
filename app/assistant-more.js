// Atlas, the rest of the build plan on the page (Dec 13 2026). Amr only, inside #assistant (assistant.js mounts it).
//   Team view (A19): Atlas as the manager on top, his small agents below with their reports, Run now, Pause, Chat,
//   new agents, and the chat folders. Tools view: Skills (A5/A15), Knowledge (A14), Jobs in agent mode (A10),
//   Library (A6), Briefings (A7), Smartness test (A18), Activity log (A17), Usage (A18), Chrome devices (A8) and
//   Connect (keys, Claude, Google, Telegram, voice, backups, Stop everything).
//   Every call goes to the amr-assistant Worker (owner token checked there) or to owner-only tables. Nothing here pays,
//   posts or sends outside the portal; agents and jobs only read and draft, and portal changes still need his Confirm.
(function(){
  'use strict';
  const M = window.AtlasMore = {};
  let C = null;                       // context from assistant.js
  const X = { tab:'connect', status:null, agents:null, reports:null, folders:null, skills:null, sources:null, jobs:null, files:null,
    briefs:null, evals:null, runs:null, acts:null, actKind:'all', usage:null, devices:null, blog:null, newCode:null, tg:null, test:null,
    job:null, skillQ:'', skillOut:{}, recall:null, meaning:null, setRow:null, agentOut:{}, busy:{} };
  const TABS = [['connect', 'Connect'], ['skills', 'Skills'], ['knowledge', 'Knowledge'], ['jobs', 'Jobs'], ['library', 'Library'], ['briefings', 'Briefings'],
    ['test', 'Test'], ['activity', 'Activity'], ['usage', 'Usage'], ['devices', 'Chrome']];
  const TOOL_NAMES = { web_search:'Web search', read_page:'Read a page', portal:'Portal data', knowledge_search:'Knowledge', search_chats:'Past chats', calc:'Calculator',
    gmail_search:'Gmail', calendar:'Calendar', drive_search:'Drive', slack_search:'Slack' };
  const SERVICES = { 'workers-ai':'Workers AI (Quick)', groq:'Groq', gemini:'Google AI Studio', openrouter:'OpenRouter', claude:'Claude', ollama:'Your PC', search:'Search', telegram:'Telegram', google:'Google', slack:'Slack' };
  const KIND_LAB = { all:'All', safety:'Safety', brain:'Answers', tool:'Tools', job:'Jobs', agent:'Agents', action:'Actions', read:'Reads', draft:'Drafts', blocked:'Blocked', ignored:'Ignored', system:'System' };
  const SCHED = [['', 'Run once now'], ['daily 09:00', 'Every day 9:00 AM'], ['weekdays 15:00', 'Weekdays 3:00 PM'], ['weekdays 20:00', 'Weekdays 8:00 PM'], ['weekly mon 10:00', 'Mondays 10:00 AM'], ['every 6 hours', 'Every 6 hours']];
  const toolLab = t => C.tr(TOOL_NAMES[t] || t);
  const e = s => C.esc(s), t = s => C.tr(s);
  const when = iso => iso ? C.fmtDay(iso) + ' ' + C.fmtTime(new Date(iso), 'Africa/Cairo') : '–';
  const b = (attrs, label, cls) => '<button type="button" class="' + (cls || 'as-btn') + '" ' + attrs + '>' + e(t(label)) + '</button>';
  const empty = msg => '<p class="as-none">' + e(t(msg)) + '</p>';
  const failNote = er => '<p class="as-ferr">' + e(String((er && er.message) || er || t('Something went wrong. Try again.'))) + '</p>';
  const H = (cls, inner) => '<div class="' + cls + '">' + inner + '</div>';
  const sched = s => { const m = SCHED.find(x => x[0] === s); return m ? t(m[1]) : (s || t('Only when you run it')); };

  // the Worker answers trouble in plain words: error, and often a hint saying what to do (Dec 18 2026)
  const errText = j => j && j.error ? t(String(j.error).replace(/^bad:\s*/, '')) + (j.hint ? ' ' + t(j.hint) : '') : '';
  async function get(path){
    const tk = await C.token(); if (!tk) throw new Error(t('Your sign-in ended. Sign in again with your authenticator code.'));
    let r; try { r = await fetch(C.API + path, { headers:{ Authorization:'Bearer ' + tk } }); } catch (_) { throw new Error(t('Atlas couldn’t be reached. Check your internet, then try again.')); }
    if (!r.ok) { const j = await r.clone().json().catch(() => null); throw new Error(errText(j) || t('Atlas couldn’t load this just now. Try again in a minute.')); }
    return r;
  }
  async function post(path, body){
    const tk = await C.token(); if (!tk) throw new Error(t('Your sign-in ended. Sign in again with your authenticator code.'));
    let r; try { r = await fetch(C.API + path, { method:'POST', headers:{ 'Content-Type':'application/json', Authorization:'Bearer ' + tk }, body:JSON.stringify(body || {}) }); }
    catch (_) { throw new Error(t('Atlas couldn’t be reached. Check your internet, then try again.')); }
    const j = await r.json().catch(() => ({}));
    if (r.status === 423) throw new Error(t('Atlas is stopped. Press Resume to turn it back on.'));
    if (!r.ok) throw new Error(errText(j) || t('Atlas couldn’t do that just now. Try again in a minute.'));
    return j;
  }
  // a streamed answer (jobs): calls onEvent for each data line
  async function stream(path, body, onEvent, signal){
    const tk = await C.token(); if (!tk) throw new Error(t('Your sign-in ended. Sign in again with your authenticator code.'));
    const r = await fetch(C.API + path, { method:'POST', signal, headers:{ 'Content-Type':'application/json', Authorization:'Bearer ' + tk }, body:JSON.stringify(body) });
    if (!r.ok || !r.body) { const j = await r.json().catch(() => ({})); throw new Error(j.message || j.error || t('Atlas couldn’t start the job. Try again in a minute.')); }
    const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '';
    for (;;) {
      const { value, done } = await rd.read(); if (done) break;
      buf += dec.decode(value, { stream:true }); let k;
      while ((k = buf.indexOf('\n\n')) >= 0) {
        const line = buf.slice(0, k).split('\n').find(l => l.startsWith('data:')); buf = buf.slice(k + 2);
        if (!line) continue; try { onEvent(JSON.parse(line.slice(5).trim())); } catch (_) {}
      }
    }
  }
  const sel = (from, cols, order, n, asc) => C.safe(C.db().from(from).select(cols).order(order || 'created_at', { ascending:!!asc }).limit(n || 50));

  // ---------- mount ----------
  M.init = function(ctx){
    C = ctx;
    C.panel.addEventListener('click', onClick);
    C.panel.addEventListener('submit', onSubmit);
    C.panel.addEventListener('change', onChange);
    loadStatus(); loadFolders();
  };
  M.draw = function(view){ if (view === 'team') drawTeam(); else drawHub(); };
  M.title = view => t(view === 'team' ? 'Team' : 'Tools');
  M.status = () => X.status;
  M.folders = () => X.folders || [];
  M.agents = () => X.agents || [];
  M.reloadFolders = loadFolders;
  M.openTab = v => { if (TABS.some(x => x[0] === v)) X.tab = v; };
  const live = () => C.ok() && (C.S.view === 'team' || C.S.view === 'hub');
  const redraw = () => { if (live()) M.draw(C.S.view); };

  async function loadStatus(){
    // a failed read is remembered so Tools > Connect shows the error instead of asking again in a loop (that froze the page)
    try { X.status = await (await get('/status')).json(); X.statusErr = null; } catch (er) { X.status = X.status || null; X.statusErr = X.status ? null : er; }
    if (C.ok()) C.onStatus(X.status);
    if (C.S.view === 'hub' && X.tab === 'connect') redraw();
  }
  // health (Dec 18 2026): what works, what's broken, what waits on him, kept by the Worker every 30 minutes
  async function loadHealth(){
    try { X.health = await (await get('/health')).json(); } catch (er) { X.health = { list:[], err:er.message }; }
    if (C.S.view === 'hub' && (X.tab === 'connect' || X.tab === 'test')) redraw();
  }
  M.health = () => X.health;
  M.loadHealth = loadHealth;
  async function loadFolders(){
    const r = await sel('assistant_folders', 'id,name,icon,sort', 'sort', 30, true);
    X.folders = r.error ? [] : (r.data || []);
    if (C.ok()) C.onFolders(X.folders);
  }

  // ================= Team (A19) =================
  async function loadTeam(){
    const [a, r] = await Promise.all([
      sel('assistant_agents', 'id,slug,name,job,prompt,tools,schedule,enabled,status,current_task,last_run,next_run,runs,builtin,sort', 'sort', 40, true),
      sel('assistant_agent_reports', 'id,agent_id,title,body,needs_you,seen_at,created_at', 'created_at', 30),
    ]);
    X.agents = a.error ? [] : a.data || []; X.reports = r.error ? [] : r.data || [];
    if (C.ok()) C.onAgents(X.agents);
    redraw();
  }
  function drawTeam(){
    if (!X.agents) { C.panel.innerHTML = empty('Loading…'); loadTeam(); return; }
    const need = (X.reports || []).filter(x => x.needs_you && !x.seen_at).length;
    const atlas = '<section class="am-boss"><div class="am-bossh"><span class="am-av is-boss" aria-hidden="true">A</span><div><h3>Atlas</h3><p>' +
      e(t('The manager. Ask Atlas what the team found, and it sums up their reports and says which agent each point came from.')) + '</p></div></div>' +
      '<div class="as-addrow">' + b('data-x-teamchat="1"', 'Ask the team', 'as-go') + b('data-x-addagent="1"', 'Add an agent') + '</div>' +
      (need ? '<p class="am-need">' + e(t('{} reports need you').replace('{}', need)) + '</p>' : '') + '</section>';
    const add = X.addAgent ? '<form class="as-add as-iform" data-x-agentform="1"><label>' + e(t('Name')) + '<input name="name" maxlength="60" required></label>' +
      '<label>' + e(t('What it handles')) + '<input name="job" maxlength="200" required placeholder="' + e(t('Watch my Upwork invites and sum them up')) + '"></label>' +
      '<label>' + e(t('How it should work (optional)')) + '<textarea name="prompt" rows="3" maxlength="1500"></textarea></label>' +
      '<label>' + e(t('When it runs')) + '<select class="as-sel" name="schedule">' + SCHED.map(s => '<option value="' + e(s[0]) + '">' + e(s[0] ? t(s[1]) : t('Only when you run it')) + '</option>').join('') + '</select></label>' +
      '<div class="as-addrow"><button type="submit" class="as-go">' + e(t('Save')) + '</button>' + b('data-x-addagent="0"', 'Cancel') + '</div></form>' : '';
    const cards = X.agents.map(agentCard).join('');
    const reps = (X.reports || []).slice(0, 15).map(r => {
      const a = X.agents.find(x => x.id === r.agent_id);
      return '<li class="am-rep' + (r.needs_you && !r.seen_at ? ' is-need' : '') + '"><div class="am-reph"><b translate="no">' + e(a ? a.name : 'Agent') + '</b><span>' + e(when(r.created_at)) + '</span></div>' +
        '<p class="am-rept" translate="no">' + e(r.title) + '</p>' + (X.openRep === r.id ? '<div class="am-repb" translate="no">' + C.md(r.body || '') + '</div>' : '') +
        '<div class="as-itm">' + b('data-x-rep="' + r.id + '"', X.openRep === r.id ? 'Hide' : 'Read', 'as-link') + (r.needs_you && !r.seen_at ? b('data-x-seen="' + r.id + '"', 'Mark done', 'as-link') : '') + '</div></li>';
    }).join('');
    C.panel.innerHTML = atlas + add + '<section class="as-grp"><h3>' + e(t('Agents')) + ' <span>' + X.agents.length + '</span></h3><div class="am-grid">' + (cards || empty('No agents yet.')) + '</div></section>' +
      '<section class="as-grp"><h3>' + e(t('Reports')) + ' <span>' + (X.reports || []).length + '</span></h3><ul class="am-list">' + (reps || '<li class="as-none">' + e(t('Reports from your agents show here after they run.')) + '</li>') + '</ul></section>' +
      folderSection();
  }
  function agentCard(a){
    const st = !a.enabled ? 'paused' : a.status || 'idle';
    const out = X.agentOut[a.id];
    return '<article class="am-card is-' + e(st) + '"><div class="am-ch"><span class="am-av" aria-hidden="true">' + e((a.name || '?').slice(0, 1)) + '</span><div><h4 translate="no">' + e(a.name) + '</h4>' +
      '<span class="am-st">' + e(t(st === 'running' ? 'Working' : st === 'paused' ? 'Paused' : st === 'failed' ? 'Had a problem' : 'Ready')) + '</span></div></div>' +
      '<p class="am-job" translate="no">' + e(a.job || '') + '</p>' +
      (a.current_task ? '<p class="am-now" translate="no">' + e(a.current_task) + '</p>' : '') +
      '<dl class="am-dl"><dt>' + e(t('Runs')) + '</dt><dd>' + e(sched(a.schedule)) + '</dd><dt>' + e(t('Last run')) + '</dt><dd>' + e(when(a.last_run)) + '</dd>' +
      (a.enabled && a.next_run ? '<dt>' + e(t('Next run')) + '</dt><dd>' + e(when(a.next_run)) + '</dd>' : '') + '</dl>' +
      (out ? '<p class="am-out">' + e(out) + '</p>' : '') +
      '<div class="as-addrow">' + b('data-x-agentchat="' + a.id + '"', 'Chat', 'as-go') + b('data-x-run="' + a.id + '"' + (X.busy[a.id] || !a.enabled ? ' disabled' : ''), X.busy[a.id] ? 'Running…' : 'Run now') +
      b('data-x-pause="' + a.id + '"', a.enabled ? 'Pause' : 'Resume') + (!a.builtin ? b('data-x-agentdel="' + a.id + '"', 'Delete', 'as-link') : '') + '</div></article>';
  }
  function folderSection(){
    const fs = X.folders || [];
    return '<section class="as-grp"><h3>' + e(t('Chat folders')) + ' <span>' + fs.length + '</span></h3><ul class="am-list">' +
      fs.map(f => X.renFolder === f.id
        ? '<li><form class="as-addrow" data-x-folderren="' + f.id + '"><input class="am-in" name="name" maxlength="40" value="' + e(f.name) + '" aria-label="' + e(t('Folder name')) + '"><button type="submit" class="as-go">' + e(t('Save')) + '</button>' + b('data-x-renf="0"', 'Cancel') + '</form></li>'
        : '<li class="am-frow"><span translate="no">' + e(f.name) + '</span>' + b('data-x-renf="' + f.id + '"', 'Rename', 'as-link') + b('data-x-delf="' + f.id + '"', 'Delete', 'as-link') + '</li>').join('') +
      '</ul><form class="as-addrow" data-x-folderadd="1"><input class="am-in" name="name" maxlength="40" placeholder="' + e(t('New folder name')) + '" aria-label="' + e(t('New folder name')) + '"><button type="submit" class="as-go">' + e(t('Add folder')) + '</button></form>' +
      '<p class="am-hint">' + e(t('Move a chat into a folder with Move in the chat list.')) + '</p></section>';
  }

  // ================= Tools hub =================
  function drawHub(){
    const tabs = '<div class="am-tabs" role="tablist">' + TABS.map(x => '<button type="button" role="tab" data-x-tab="' + x[0] + '" aria-selected="' + (X.tab === x[0]) + '">' + e(t(x[1])) + '</button>').join('') + '</div>';
    let body = '';
    try { body = ({ connect:hubConnect, skills:hubSkills, knowledge:hubKnowledge, jobs:hubJobs, library:hubLibrary, briefings:hubBriefs, test:hubTest, activity:hubActivity, usage:hubUsage, devices:hubDevices })[X.tab](); }
    catch (er) { body = failNote(er); }
    const keep = C.panel.scrollTop;
    C.panel.innerHTML = tabs + '<div class="am-body">' + body + '</div>';
    C.panel.scrollTop = keep;
    // bars and meters get their width after drawing (no inline style attributes in the markup)
    C.panel.querySelectorAll('[data-x-bar]').forEach(i => { i.style.width = (+i.dataset.xBar || 0) + '%'; });
  }

  // ---------- Connect ----------
  async function loadSetRow(){
    const r = await C.safe(C.db().from('assistant_settings').select('stopped,deep_mode,claude_on,claude_model,claude_cap,voice_on,voice_all,robot_name,tg_on,quiet_hours,briefings_on,offline_url,wake_word').eq('id', true).maybeSingle());
    X.setRow = r.error ? {} : (r.data || {}); redraw();
  }
  async function saveRow(patch){
    Object.assign(X.setRow || (X.setRow = {}), patch); redraw();
    const r = await C.safe(C.db().from('assistant_settings').update(patch).eq('id', true));
    if (r.error) { X.setErr = t('Couldn’t save that setting. Try again in a minute.'); redraw(); }
    if ('voice_all' in patch || 'voice_on' in patch) C.onVoice(X.setRow);
  }
  const tog = (k, on, label, hint) => '<div class="am-row"><div><b>' + e(t(label)) + '</b>' + (hint ? '<small>' + e(t(hint)) + '</small>' : '') + '</div>' +
    '<button type="button" class="am-tog" role="switch" aria-checked="' + !!on + '" data-x-tog="' + k + '"><i></i><span class="sr-only">' + e(t(label)) + '</span></button></div>';
  const dot = (ok, label, note) => '<li class="am-stat ' + (ok ? 'is-ok' : 'is-off') + '"><i></i><b>' + e(t(label)) + '</b><span>' + e(note) + '</span></li>';
  function hubConnect(){
    const s = X.status, r = X.setRow;
    if (!r) loadSetRow();
    if (!s) { if (X.statusErr) return failNote(X.statusErr) + '<div class="as-addrow">' + b('data-x-tab="connect"', 'Try again') + '</div>'; loadStatus(); return empty('Loading…'); }
    const deep = (s.deep || []).map(d => dot(d.ready, SERVICES[d.service] || d.service, d.ready ? t('Key saved, free') : t('No key'))).join('');
    const stats = '<ul class="am-stats">' + dot(true, 'Quick brain', t('Workers AI, free 10,000 units a day')) + deep +
      dot(s.claude.key && s.claude.on, 'Claude', !s.claude.key ? t('No key (optional)') : s.claude.on ? t('On, capped at ${} a month').replace('{}', s.claude.cap) : t('Key saved, off')) +
      dot(true, 'Web search', s.search) + dot(s.google.connected, 'Google (Gmail, Calendar, Drive)', s.google.connected ? (s.google.drafts || s.google.sheets ? t('Connected: reads, plus Gmail drafts and Sheets') : t('Connected, read only')) : s.google.ready ? t('Ready to connect') : t('Needs a free Google sign-in client')) +
      dot(s.slack, 'Slack', s.slack ? t('Read only') : t('No token (optional)')) + dot(s.telegram.linked, 'Telegram', s.telegram.linked ? t('Linked to your phone') : s.telegram.bot ? t('Bot ready, link your phone below') : t('No bot')) +
      dot(s.files, 'Library storage', s.files ? t('Ready, 50 MB a file') : t('Not connected')) + dot(s.offline, 'Your PC (offline brain)', s.offline ? t('Connected') : t('Not set up (optional)')) + '</ul>';
    const g = !s.google.connected ? (s.google.ready ? b('data-x-gstart="1"', 'Connect Google', 'as-go') : '<p class="am-hint">' + e(t('Google needs a free sign-in client from Google Cloud first. The steps are in the final report.')) + '</p>')
      : b('data-x-gdisc="1"', 'Disconnect Google');
    const tg = s.telegram.linked ? b('data-x-tgunlink="1"', 'Unlink Telegram') : s.telegram.bot ? b('data-x-tgcode="1"', 'Link my phone', 'as-go') : '';
    const tgOut = X.tg ? '<p class="am-code">' + e(t('Send this to the bot on Telegram:')) + ' <b translate="no">/start ' + e(X.tg.code) + '</b>' + (X.tg.link ? ' <a href="' + e(X.tg.link) + '" target="_blank" rel="noopener">' + e(t('Open the bot')) + '</a>' : '') + '</p>' : '';
    const row = r || {};
    const settings = !r ? empty('Loading…') :
      '<div class="am-rows">' +
      '<div class="am-row"><div><b>' + e(t('Deep brain')) + '</b><small>' + e(t('Auto uses it for research, long or skill questions')) + '</small></div><select class="as-sel" data-x-set="deep_mode">' +
        [['auto', 'Auto'], ['ask', 'Only when I pick it'], ['off', 'Off']].map(o => '<option value="' + o[0] + '"' + (row.deep_mode === o[0] ? ' selected' : '') + '>' + e(t(o[1])) + '</option>').join('') + '</select></div>' +
      tog('claude_on', row.claude_on, 'Claude brain', s.claude.key ? 'Paid, stops at the monthly cap' : 'Needs your Claude key first') +
      '<div class="am-row"><div><b>' + e(t('Claude model')) + '</b></div><select class="as-sel" data-x-set="claude_model">' + [['haiku', 'Haiku'], ['sonnet', 'Sonnet'], ['opus', 'Opus']].map(o => '<option value="' + o[0] + '"' + ((row.claude_model || 'sonnet') === o[0] ? ' selected' : '') + '>' + e(o[1]) + '</option>').join('') + '</select></div>' +
      '<div class="am-row"><div><b>' + e(t('Claude monthly cap')) + '</b></div><select class="as-sel" data-x-set="claude_cap">' + [5, 10, 20].map(n => '<option value="' + n + '"' + (+(row.claude_cap || 10) === n ? ' selected' : '') + '>$' + n + '</option>').join('') + '</select></div>' +
      tog('voice_on', row.voice_on, 'Atlas voice', 'Listen buttons and the mic') + tog('voice_all', row.voice_all, 'Read every answer aloud') +
      tog('briefings_on', row.briefings_on !== false, 'Briefings', '3:30 PM, 8:30 PM and 12:45 AM Cairo time') + tog('tg_on', row.tg_on !== false, 'Send to Telegram') +
      tog('quiet_hours', row.quiet_hours !== false, 'Quiet hours', 'Nothing goes to your phone 8:00 AM to 2:00 PM Cairo time') + '</div>' + (X.setErr ? '<p class="as-ferr">' + e(X.setErr) + '</p>' : '');
    if (!X.health) loadHealth();
    const hl = X.health && X.health.list && X.health.list.length ? healthView(X.health) : '';
    return (hl ? hl + '<section class="as-grp"><h3>' + e(t('Connect and link')) + '</h3><div class="as-addrow">' + g + tg + b('data-x-refresh="1"', 'Check again') + '</div>' + tgOut + '</section>'
      : '<section class="as-grp"><h3>' + e(t('What’s connected')) + '</h3>' + stats + '<div class="as-addrow">' + g + tg + b('data-x-refresh="1"', 'Check again') + '</div>' + tgOut + '</section>') +
      '<section class="as-grp"><h3>' + e(t('Brains, voice and phone')) + '</h3>' + settings + '</section>' +
      '<section class="as-grp"><h3>' + e(t('Backups')) + '</h3><p class="am-hint">' + e(t('Every night at 3:00 AM Cairo time Atlas saves a backup to your Google Drive folder “Atlas backups” and keeps the last 30, once Google is connected.')) + '</p>' +
        '<div class="as-addrow">' + b('data-x-bdl="1"', 'Download a backup') + b('data-x-bdrive="1"' + (s.google.connected ? '' : ' disabled'), 'Back up to Drive now') +
        '<label class="as-btn am-file">' + e(t('Restore from a file')) + '<input type="file" accept="application/json,.json" data-x-restore="1" hidden></label></div>' + (X.bNote ? '<p class="am-hint">' + e(X.bNote) + '</p>' : '') + '</section>' +
      '<section class="as-grp am-danger"><h3>' + e(t('Stop everything')) + '</h3><p class="am-hint">' + e(t('Pauses Atlas, every agent, job and briefing at once. Nothing runs until you press Resume.')) + '</p>' +
        (s.stopped ? b('data-x-resume="1"', 'Resume Atlas', 'as-go') : b('data-x-stop="1"', 'Stop everything', 'as-btn am-red')) + '</section>';
  }

  // One line per check: a colored dot, what it is, how it is, and what to do. Broken things first, then what waits on him.
  const HST = { ok:'is-ok', warn:'is-warn', down:'is-down', setup:'is-setup', off:'is-off' };
  const ago = iso => { const m = Math.round((Date.now() - Date.parse(iso)) / 60000); return !iso || isNaN(m) ? t('not yet') : m < 2 ? t('just now') : m < 90 ? t('{} min ago').replace('{}', m) : t('{} h ago').replace('{}', Math.round(m / 60)); };
  const hrow = c => '<li class="am-stat ' + (HST[c.state] || 'is-off') + '"><i></i><b>' + e(t(c.name)) + '</b><span>' + e(t(c.note || '')) + '</span>' + (c.fix ? '<span class="am-hfix">' + e(t(c.fix)) + '</span>' : '') + '</li>';
  function healthView(h){
    const L = h.list, bad = L.filter(c => c.state === 'down' || c.state === 'warn'), you = L.filter(c => c.state === 'setup'), fine = L.filter(c => c.state === 'ok' || c.state === 'off');
    const head = bad.some(c => c.state === 'down') ? t('Something needs a look') : bad.length ? t('Mostly fine, a few things to watch') : t('Everything Atlas checks is working');
    const grp = (title, list, open) => list.length ? '<h4 class="am-hsub">' + e(t(title)) + ' <span>' + list.length + '</span></h4><ul class="am-stats">' + list.map(hrow).join('') + '</ul>' : '';
    return '<section class="as-grp am-health"><h3>' + e(head) + '</h3><p class="am-hint">' + e(t('Atlas checks itself every 30 minutes and rings the bell when something breaks. Last check: {}.').replace('{}', ago(h.at))) + '</p>' +
      grp('Needs a look', bad) + grp('Waits on you', you) + grp('Working', fine) +
      '<div class="as-addrow">' + b('data-x-hcheck="1"' + (X.hbusy ? ' disabled' : ''), X.hbusy ? 'Checking…' : 'Check now', 'as-go') + '</div>' + (X.hErr ? failNote(X.hErr) : '') + '</section>';
  }
  // Helper tests on the Test tab: every helper really runs in test mode (nothing saved or sent), one at a time
  const hlab = id => { const L = window.AtlasHelpers2 && window.AtlasHelpers2.LAB; return t((L && L[id]) || id); };
  const HTW = { ok:'Ran end to end', asks:'Stopped to ask for input, as it should', skipped:'Waited for a free brain', slow:'Took too long', fail:'Broke' };
  function helperTests(){
    const h = X.health; if (!h) { loadHealth(); return ''; }
    const R = h.helpers, by = (R && R.by) || {}, run = X.htest, sum = R && R.summary;
    const failed = Object.keys(by).filter(k => by[k].state === 'fail');
    const line = sum ? t('{} of {} helpers tested. {} ran end to end, {} stopped to ask for input, {} waited for a free brain, {} broke.').replace('{}', sum.tested).replace('{}', sum.total).replace('{}', sum.ok).replace('{}', sum.asks).replace('{}', sum.skipped).replace('{}', sum.fail) + ' ' + t('Last run: {}.').replace('{}', ago(R.at)) : t('Not tested yet.');
    const prog = run ? '<div class="am-jobl"><div class="am-reph"><b>' + e(run.done ? t('Done: {} tested').replace('{}', run.out.length) : t('Helper {} of {}').replace('{}', run.out.length + 1).replace('{}', run.ids.length)) + '</b>' + (!run.done ? b('data-x-htstop="1"', 'Stop', 'as-btn am-red') : '') + '</div>' +
      '<div class="as-meter"><i data-x-bar="' + Math.round(run.out.length / run.ids.length * 100) + '"></i></div>' +
      '<ul class="am-list">' + run.out.filter(o => o.state !== 'ok').map(o => '<li class="' + (o.state === 'fail' ? 'is-fail' : '') + '"><b>' + e(hlab(o.id)) + '</b><small>' + e(t(HTW[o.state] || o.state)) + (o.note ? ': ' : '') + '<span translate="no">' + e(o.note || '') + '</span></small></li>').join('') + '</ul></div>' : '';
    return '<section class="as-grp"><h3>' + e(t('Helper tests')) + '</h3><p class="am-hint">' + e(t('Each helper really runs with sample notes, brain included, but nothing is saved, stored or sent. A share of them is tested every night at 1:20 AM Cairo time.')) + '</p>' +
      '<p class="am-hint">' + e(line) + '</p>' + (failed.length ? '<ul class="am-list">' + failed.map(k => '<li class="is-fail"><b>' + e(hlab(k)) + '</b><small translate="no">' + e(by[k].note || '') + '</small></li>').join('') + '</ul>' : '') +
      '<div class="as-addrow">' + b('data-x-htall="1"' + (run && !run.done ? ' disabled' : ''), 'Test all helpers', 'as-go') + (failed.length ? b('data-x-htfail="1"' + (run && !run.done ? ' disabled' : ''), 'Test the broken ones again') : '') + '</div>' + prog + '</section>';
  }
  async function runHelperTests(ids){
    X.htest = { ids, out:[], done:false }; redraw();
    for (const id of ids) {
      if (!X.htest || X.htest.stop) break;
      try { X.htest.out.push(await post('/helpers/test', { id })); } catch (er) { X.htest.out.push({ id, state:'fail', note:er.message }); }
      redraw();
    }
    if (X.htest) X.htest.done = true;
    loadHealth();
  }

  // ---------- Skills ----------
  async function loadSkills(){ const r = await sel('assistant_skills', 'id,slug,name,grp,when_to_use,steps,tools,needs_ok,enabled,builtin,uses,tested_at', 'grp', 200, true); X.skills = r.error ? [] : r.data || []; redraw(); }
  function hubSkills(){
    if (!X.skills) { loadSkills(); return empty('Loading…'); }
    const qq = X.skillQ.toLowerCase();
    const list = X.skills.filter(s => !qq || (s.name + ' ' + s.when_to_use + ' ' + s.grp).toLowerCase().includes(qq));
    const groups = [...new Set(list.map(s => s.grp))];
    const on = X.skills.filter(s => s.enabled).length;
    const form = X.addSkill ? '<form class="as-add as-iform" data-x-skillform="1"><label>' + e(t('Name')) + '<input name="name" maxlength="80" required></label>' +
      '<label>' + e(t('When to use it')) + '<input name="when_to_use" maxlength="600" required></label><label>' + e(t('Steps, one per line')) + '<textarea name="steps" rows="4" maxlength="3000" required></textarea></label>' +
      '<div class="as-addrow"><button type="submit" class="as-go">' + e(t('Save skill')) + '</button>' + b('data-x-addskill="0"', 'Cancel') + '</div></form>' : '';
    return '<p class="am-hint">' + e(t('{} of {} skills are on. Atlas picks the closest skill for each question and follows its steps.').replace('{}', on).replace('{}', X.skills.length)) + '</p>' +
      '<div class="as-addrow"><input class="am-in" type="search" data-x-skillq="1" value="' + e(X.skillQ) + '" placeholder="' + e(t('Find a skill')) + '" aria-label="' + e(t('Find a skill')) + '">' + b('data-x-addskill="1"', 'Add your own skill') + '</div>' + form +
      groups.map(g => '<section class="as-grp"><h3 translate="no">' + e(g) + ' <span>' + list.filter(s => s.grp === g).length + '</span></h3><ul class="am-list">' + list.filter(s => s.grp === g).map(skillItem).join('') + '</ul></section>').join('') ||
      empty('No skill matches.');
  }
  function skillItem(s){
    const out = X.skillOut[s.id];
    return '<li class="am-sk' + (s.enabled ? '' : ' is-off') + '"><div class="am-skh"><b translate="no">' + e(s.name) + '</b>' +
      '<button type="button" class="am-tog" role="switch" aria-checked="' + !!s.enabled + '" data-x-skon="' + s.id + '"><i></i><span class="sr-only">' + e(t('Skill on')) + '</span></button></div>' +
      '<p translate="no">' + e(s.when_to_use || '') + '</p>' +
      '<div class="as-itm"><span>' + e((s.uses ? t('Used {} times').replace('{}', s.uses) : t('Not used yet')) + (s.tools && s.tools.length ? ' · ' + s.tools.map(toolLab).join(', ') : '')) + '</span>' +
      b('data-x-skopen="' + s.id + '"', X.openSkill === s.id ? 'Hide steps' : 'Steps', 'as-link') + b('data-x-sktest="' + s.id + '"' + (X.busy[s.id] ? ' disabled' : ''), X.busy[s.id] ? 'Testing…' : 'Test', 'as-link') + '</div>' +
      (X.openSkill === s.id ? '<ol class="am-steps" translate="no">' + (s.steps || []).map(x => '<li>' + e(x) + '</li>').join('') + '</ol>' + (s.needs_ok ? '<p class="am-hint">' + e(t('Asks you first:')) + ' <span translate="no">' + e(s.needs_ok) + '</span></p>' : '') : '') +
      (out ? '<div class="am-test" translate="no">' + (out.error ? failNote(out.error) : C.md(out.answer || '') + '<small>' + e(C.model(out.model)) + (out.tools && out.tools.length ? ' · ' + out.tools.map(toolLab).join(', ') : '') + '</small>') + '</div>' : '') + '</li>';
  }

  // ---------- Knowledge ----------
  // Knowledge (Dec 15 2026): his own work first, then public reference by collection, what Atlas learned overnight,
  // the questions it asked him, and the weekly report. Public reference has thousands of sources, so it shows as counts.
  const WORLD = [['wiki-en', 'Wikipedia (English)'], ['wiki-ar', 'Wikipedia (Arabic)'], ['wikivoyage', 'Wikivoyage travel guides'], ['wikibooks', 'Wikibooks open textbooks'], ['openstax', 'OpenStax textbooks'],
    ['law', 'Real estate law basics'], ['housing', 'US housing data (Census)'], ['medlineplus', 'Health topics (MedlinePlus)'], ['learned', 'Learned overnight']];
  const KIND_NAME = { course:'Course', url:'Web page', file:'File', video:'Video', text:'Text', drive:'Google Doc', reference:'Reference' };
  async function loadSources(){
    const db = C.db();
    const [mine, learned, ...counts] = await Promise.all([
      C.safe(db.from('assistant_knowledge_sources').select('id,title,kind,url,tags,parts,chars,status,note,created_at,license,retrieved_on').not('tags', 'cs', '{world}').not('tags', 'cs', '{chat}').order('created_at', { ascending:false }).limit(300)),
      C.safe(db.from('assistant_knowledge_sources').select('id,title,url,created_at,retrieved_on,note').contains('tags', ['learned']).order('created_at', { ascending:false }).limit(10)),
      ...WORLD.map(w => C.safe(db.from('assistant_knowledge_sources').select('id', { count:'exact', head:true }).contains('tags', [w[0]]))),
    ]);
    X.sources = mine.error ? [] : mine.data || [];
    X.learned = learned.error ? [] : learned.data || [];
    X.worldCounts = WORLD.map((w, k) => ({ tag:w[0], name:w[1], n:(counts[k] && counts[k].count) || 0 })).filter(x => x.n > 0);
    redraw();
    try { X.unsure = (await (await get('/kn/unsure')).json()).items || []; } catch (_) { X.unsure = []; }
    try { X.knReport = (await (await get('/kn/report')).json()).report || null; } catch (_) { X.knReport = null; }
    redraw();
  }
  const dayOf = d => d ? C.fmtDay(String(d).length <= 10 ? d + 'T12:00:00Z' : d) : '';
  const httpsOnly = u => /^https:\/\//.test(String(u || '')) ? u : '#';
  function hubKnowledge(){
    if (!X.sources) { loadSources(); return empty('Loading…'); }
    const parts = X.sources.reduce((n, s) => n + (s.parts || 0), 0), worldN = (X.worldCounts || []).reduce((n, w) => n + (w.tag === 'learned' ? 0 : w.n), 0);
    const rec = X.recall ? (X.recall.error ? failNote(X.recall.error) : '<ul class="am-list">' + (X.recall.passages || []).map(p => '<li><div class="am-reph"><b translate="no">' + e(p.title) + '</b><span>' + p.score + '%</span></div><p translate="no">' + e(p.text) + '</p></li>').join('') +
      (X.recall.skill ? '<li class="am-hint">' + e(t('Closest skill:')) + ' <b translate="no">' + e(X.recall.skill.name) + '</b> (' + X.recall.skill.score + '%)</li>' : '') + '</ul>' + (!(X.recall.passages || []).length ? empty('Nothing close enough. Try other words.') : '')) : '';
    const mean = X.meaning ? (X.meaning.error ? failNote(X.meaning.error) : '<ul class="am-list">' + (X.meaning.hits || []).map(h => '<li><button type="button" class="as-link" data-x-openchat="' + e(h.chat_id) + '" translate="no">' + e(h.title || t('Chat')) + '</button><p translate="no">' + e(String(h.snippet || '').slice(0, 220)) + '</p></li>').join('') + '</ul>' + (!(X.meaning.hits || []).length ? empty('No chat is close in meaning yet.') : '')) : '';
    const g = X.status && X.status.google, gOn = !!(g && g.connected);
    const ask = (X.unsure || []).filter(u => u.status === 'open'), asked = (X.unsure || []).filter(u => u.status !== 'open').slice(0, 5);
    const unsureBox = '<section class="as-grp"><h3>' + e(t('Questions Atlas asked you')) + ' <span>' + ask.length + '</span></h3>' +
      (ask.length ? '<ul class="am-list">' + ask.map(u => '<li><p translate="no"><b>' + e(u.question) + '</b></p><form class="as-addrow" data-x-unsure="' + u.id + '"><input class="am-in" name="answer" maxlength="600" required placeholder="' + e(t('Your answer, Atlas remembers it')) + '"><button type="submit" class="as-go">' + e(t('Save')) + '</button>' + b('data-x-unsuredrop="' + u.id + '"', 'Skip', 'as-link') + '</form></li>').join('') + '</ul>'
        : empty('No open questions. When Atlas is unsure about something only you know, it asks here and in the chat.')) +
      (asked.length ? '<ul class="am-list">' + asked.map(u => '<li><small translate="no">' + e(u.question) + ' · ' + e(u.status === 'answered' ? t('Answered') + ': ' + (u.answer || '') : t('Skipped')) + '</small></li>').join('') + '</ul>' : '') + '</section>';
    const rp = X.knReport;
    const reportBox = '<section class="as-grp"><h3>' + e(t('Weekly knowledge report')) + '</h3>' +
      (rp ? '<p class="am-hint">' + e(t(rp.title)) + ' · ' + e(when(rp.made_at)) + '</p><ul class="am-list">' + (rp.lines || []).map(l => '<li translate="no">' + e(l) + '</li>').join('') + '</ul>' : empty('The first report comes on Sunday evening.')) +
      '<div class="as-itm">' + b('data-x-knreport="1"' + (X.busy.rep ? ' disabled' : ''), X.busy.rep ? 'Making it…' : 'Make one now', 'as-link') + '</div></section>';
    const learnedBox = '<section class="as-grp"><h3>' + e(t('Learned overnight')) + '</h3>' + ((X.learned || []).length ? '<ul class="am-list">' + X.learned.map(x => '<li class="am-frow"><div><a href="' + e(httpsOnly(x.url)) + '" target="_blank" rel="noopener noreferrer" translate="no">' + e(x.title) + '</a><small>' + e(dayOf(x.created_at) + (x.note ? ' · ' + t(x.note) : '')) + '</small></div></li>').join('') + '</ul>'
      : empty('Each night at about 2:40 AM Atlas reads one new topic. Questions it could not answer go first.')) + '</section>';
    const worldBox = '<section class="as-grp"><h3>' + e(t('Public reference')) + ' <span>' + C.num(worldN) + '</span></h3><p class="am-hint">' + e(t('Free, openly licensed sources. Each answer that uses them names the source and the date Atlas saved it.')) + '</p><ul class="am-list">' +
      (X.worldCounts || []).filter(w => w.tag !== 'learned').map(w => '<li class="am-frow"><div><b>' + e(t(w.name)) + '</b><small>' + e(t('{} sources').replace('{}', C.num(w.n))) + '</small></div></li>').join('') + '</ul></section>';
    const driveRow = '<div class="as-addrow">' + b('data-x-kdrive="1"' + (gOn && !X.busy.drive ? '' : ' disabled'), X.busy.drive ? 'Loading your Docs…' : 'Load my Google Docs', 'as-btn') +
      '<span class="am-hint">' + e(t(gOn ? 'Reads your 10 newest Google Docs (read only). Press again later to refresh them.' : 'Turns on once Google is connected in Settings, which needs your own free Google sign-in client.')) + '</span></div>' +
      (X.driveOut ? (X.driveOut.error ? failNote(X.driveOut.error) : '<p class="am-hint" translate="no">' + e((X.driveOut.files || []).map(f => f.name + (f.parts ? ' (' + f.parts + ')' : ' (' + t(f.skipped || '') + ')')).join(', ') || t('No Google Docs found.')) + '</p>') : '');
    return '<p class="am-hint">' + e(t('{} of your own sources, {} parts, checked first. Plus {} public reference sources. Atlas looks here by meaning before it answers and says which source it used.').replace('{}', X.sources.length).replace('{}', C.num(parts)).replace('{}', C.num(worldN))) + '</p>' +
      '<form class="as-add as-iform" data-x-kform="1"><label>' + e(t('Title')) + '<input name="title" maxlength="200" placeholder="' + e(t('Needed for pasted text; links use the page title')) + '"></label>' +
      '<label>' + e(t('Paste text, or leave empty and give a link')) + '<textarea name="text" rows="4" maxlength="400000"></textarea></label>' +
      '<label>' + e(t('Link (a web page, PDF or YouTube video to learn)')) + '<input name="url" type="url" maxlength="500" placeholder="https://"></label>' +
      '<label>' + e(t('Tags, with commas (optional)')) + '<input name="tags" maxlength="120"></label>' +
      '<div class="as-addrow"><button type="submit" class="as-go"' + (X.busy.k ? ' disabled' : '') + '>' + e(t(X.busy.k ? 'Learning…' : 'Teach Atlas')) + '</button><span class="am-hint">' + e(t('Files go in Library with “Learn from it”.')) + '</span></div>' + (X.kErr ? failNote(X.kErr) : '') + '</form>' +
      unsureBox +
      '<section class="as-grp"><h3>' + e(t('Test what Atlas finds')) + '</h3><form class="as-addrow" data-x-recall="1"><input class="am-in" name="q" maxlength="300" required placeholder="' + e(t('Ask a question to see which passages come up')) + '"><button type="submit" class="as-go">' + e(t('Test')) + '</button></form>' + rec + '</section>' +
      '<section class="as-grp"><h3>' + e(t('Search your chats by meaning')) + '</h3><form class="as-addrow" data-x-meaning="1"><input class="am-in" name="q" maxlength="300" required placeholder="' + e(t('Like “that offer letter for the lake lot”')) + '"><button type="submit" class="as-go">' + e(t('Search')) + '</button></form>' + mean + '</section>' +
      '<section class="as-grp"><h3>' + e(t('Your work')) + ' <span>' + X.sources.length + '</span></h3>' + driveRow + '<ul class="am-list">' + X.sources.map(s => '<li class="am-frow"><div><b translate="no">' + e(s.title) + '</b><small>' +
        e(t(KIND_NAME[s.kind] || 'Text') + ' · ' + t('{} parts').replace('{}', s.parts || 0) + ' · ' + (s.retrieved_on ? t('saved') + ' ' + dayOf(s.retrieved_on) : dayOf(s.created_at)) + (s.license ? ' · ' + s.license : '') + (s.status !== 'ready' ? ' · ' + s.status : '')) + '</small></div>' +
        (httpsOnly(s.url) !== '#' ? '<a class="as-link" href="' + e(s.url) + '" target="_blank" rel="noopener noreferrer">' + e(t('Open')) + '</a>' : '') + b('data-x-kdel="' + s.id + '"', 'Delete', 'as-link') + '</li>').join('') + '</ul></section>' +
      learnedBox + worldBox + reportBox;
  }

  // ---------- Jobs (agent mode) ----------
  async function loadJobs(){ const r = await sel('assistant_jobs', 'id,goal,status,steps,result,brain,schedule,created_at,finished_at', 'created_at', 25); X.jobs = r.error ? [] : r.data || []; redraw(); }
  function hubJobs(){
    if (!X.jobs) loadJobs();
    const tools = (X.status && X.status.tools && X.status.tools.length) ? X.status.tools : Object.keys(TOOL_NAMES);
    const j = X.job;
    const liveBox = j ? '<div class="am-jobl"><div class="am-reph"><b>' + e(t(j.done ? (j.status === 'done' ? 'Job finished' : 'Job ended: ') + (j.status === 'done' ? '' : t(j.status || '')) : 'Working on it…')) + '</b>' +
      (!j.done ? b('data-x-jobstop="1"', 'Stop', 'as-btn am-red') : '') + '</div>' +
      '<ul class="am-tsteps">' + j.steps.map(s => '<li class="' + (s.status === 'done' ? 'is-done' : 'is-now') + '">' + e(toolLab(s.name)) + (s.args && (s.args.q || s.args.url || s.args.query) ? ': <span translate="no">' + e(String(s.args.q || s.args.url || s.args.query).slice(0, 90)) + '</span>' : '') + '</li>').join('') + '</ul>' +
      (j.text ? '<div class="am-test" translate="no">' + C.md(j.text) + '</div>' : '') + (j.check ? '<p class="am-hint">' + e(t('Self-check:')) + ' <span translate="no">' + e(j.check) + '</span></p>' : '') +
      (j.sources && j.sources.length ? '<ol class="am-src">' + j.sources.map(s => '<li><a href="' + e(s.url) + '" target="_blank" rel="noopener noreferrer" translate="no">' + e(s.title) + '</a></li>').join('') + '</ol>' : '') +
      (j.err ? failNote(j.err) : '') + '</div>' : '';
    const past = !X.jobs ? empty('Loading…') : X.jobs.map(x => '<li><div class="am-reph"><b translate="no">' + e(x.goal.slice(0, 120)) + '</b><span>' + e(t(x.status)) + ' · ' + e(when(x.created_at)) + '</span></div>' +
      (x.schedule ? '<small>' + e(sched(x.schedule)) + '</small>' : '') + (X.openJob === x.id && x.result ? '<div class="am-test" translate="no">' + C.md(x.result) + '</div>' : '') +
      '<div class="as-itm">' + (x.result ? b('data-x-jobopen="' + x.id + '"', X.openJob === x.id ? 'Hide' : 'Result', 'as-link') : '') + b('data-x-jobagain="' + x.id + '"', 'Run again', 'as-link') +
      (x.status === 'done' ? b('data-x-jobskill="' + x.id + '"', 'Save as skill', 'as-link') : '') + (x.status === 'running' ? b('data-x-jobkill="' + x.id + '"', 'Stop', 'as-link') : '') + '</div></li>').join('');
    return '<p class="am-hint">' + e(t('Give Atlas a goal. It plans, uses its tools step by step, checks its own work and saves the result. It only reads and drafts; anything that changes your portal still waits for your Confirm.')) + '</p>' +
      '<form class="as-add as-iform" data-x-jobform="1"><label>' + e(t('Goal')) + '<textarea name="goal" rows="3" maxlength="2000" required placeholder="' + e(t('Find 5 land buyers groups in Texas and draft a short intro post for each')) + '">' + e(X.jobDraft || '') + '</textarea></label>' +
      '<fieldset class="am-tools"><legend>' + e(t('Tools it may use')) + '</legend>' + tools.map(x => '<label><input type="checkbox" name="tool" value="' + e(x) + '"' + (/gmail|calendar|drive|slack/.test(x) && !(X.status && X.status.google && X.status.google.connected) && x !== 'slack_search' ? '' : ' checked') + '> ' + e(toolLab(x)) + '</label>').join('') + '</fieldset>' +
      '<label>' + e(t('When')) + '<select class="as-sel" name="schedule">' + SCHED.map(s => '<option value="' + e(s[0]) + '">' + e(t(s[1])) + '</option>').join('') + '</select></label>' +
      '<div class="as-addrow"><button type="submit" class="as-go"' + (j && !j.done ? ' disabled' : '') + '>' + e(t('Start job')) + '</button></div></form>' + liveBox +
      '<section class="as-grp"><h3>' + e(t('Recent jobs')) + '</h3><ul class="am-list">' + (past || '<li class="as-none">' + e(t('No jobs yet.')) + '</li>') + '</ul></section>';
  }
  async function startJob(goal, tools, schedule){
    if (X.job && !X.job.done) return;
    X.job = { steps:[], text:'', done:false, sources:[] }; X.jobDraft = ''; redraw();
    X.jobCtl = new AbortController();
    try {
      await stream('/job', { goal, tools, schedule:schedule || undefined, lang:C.lang() }, ev => {
        const j = X.job;
        if (ev.job && ev.job.id) j.id = ev.job.id;
        if (ev.tool) { const s = j.steps.find(x => x.name === ev.tool.name && x.status === 'running' && JSON.stringify(x.args) === JSON.stringify(ev.tool.args)); if (s && ev.tool.status === 'done') s.status = 'done'; else if (!s) j.steps.push({ ...ev.tool }); }
        if (ev.t) j.text += ev.t;
        if (ev.sources) j.sources = ev.sources;
        if (ev.check) j.check = ev.check;
        if (ev.err) j.err = ev.err;
        if (ev.done) { j.done = true; j.status = ev.status; }
        redraw();
      }, X.jobCtl.signal);
    } catch (er) { if (X.job) X.job.err = er.name === 'AbortError' ? t('Stopped.') : er.message; }
    if (X.job) { X.job.done = true; X.job.status = X.job.status || 'stopped'; }
    X.jobCtl = null; loadJobs();
  }

  // ---------- Library ----------
  async function loadFiles(){ const r = await sel('assistant_files', 'id,name,mime,size_bytes,source_id,created_at', 'created_at', 100); X.files = r.error ? [] : r.data || []; redraw(); }
  const size = n => n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
  function hubLibrary(){
    if (!X.files) { loadFiles(); return empty('Loading…'); }
    return '<p class="am-hint">' + e(t('Your files live in Atlas’s own storage (up to 50 MB each). With “Learn from it” on, Atlas reads text files and writes out recordings, then adds them to Knowledge.')) + '</p>' +
      '<div class="as-addrow"><label class="as-btn as-go am-file">' + e(t(X.busy.up ? 'Uploading…' : 'Upload files')) + '<input type="file" multiple data-x-upload="1" hidden></label>' +
      '<label class="am-chk"><input type="checkbox" data-x-learn="1"' + (X.learn !== false ? ' checked' : '') + '> ' + e(t('Learn from it')) + '</label></div>' + (X.upNote ? '<p class="am-hint">' + e(X.upNote) + '</p>' : '') +
      '<ul class="am-list">' + (X.files.map(f => '<li class="am-frow"><div><b translate="no">' + e(f.name) + '</b><small>' + e(size(f.size_bytes || 0) + ' · ' + C.fmtDay(f.created_at) + (f.source_id ? ' · ' + t('In Knowledge') : '')) + '</small></div>' +
        b('data-x-fopen="' + f.id + '"', 'Open', 'as-link') + b('data-x-fdel="' + f.id + '"', 'Delete', 'as-link') + '</li>').join('') || '<li class="as-none">' + e(t('No files yet.')) + '</li>') + '</ul>';
  }

  // ---------- Briefings ----------
  async function loadBriefs(){ const r = await sel('assistant_briefings', 'id,slot,title,body,heard_at,created_at', 'created_at', 15); X.briefs = r.error ? [] : r.data || []; redraw(); }
  function hubBriefs(){
    if (!X.briefs) { loadBriefs(); return empty('Loading…'); }
    return '<p class="am-hint">' + e(t('Atlas writes a short briefing at 3:30 PM, 8:30 PM and 12:45 AM Cairo time, rings your portal bell and sends it to Telegram outside quiet hours.')) + '</p>' +
      '<div class="as-addrow">' + b('data-x-brief="1"' + (X.busy.brief ? ' disabled' : ''), X.busy.brief ? 'Writing…' : 'Make one now', 'as-go') + '</div>' + (X.briefErr ? failNote(X.briefErr) : '') +
      '<ul class="am-list">' + (X.briefs.map(x => '<li><div class="am-reph"><b translate="no">' + e(x.title || t('Briefing')) + '</b><span>' + e(when(x.created_at)) + '</span></div>' +
        (X.openBrief === x.id ? '<div class="am-test" translate="no">' + C.md(x.body || '') + '</div>' : '') +
        '<div class="as-itm">' + b('data-x-bopen="' + x.id + '"', X.openBrief === x.id ? 'Hide' : 'Read', 'as-link') + b('data-x-blisten="' + x.id + '"', 'Listen', 'as-link') + (x.heard_at ? '<span>' + e(t('Heard')) + '</span>' : '') + '</div></li>').join('') ||
        '<li class="as-none">' + e(t('No briefings yet.')) + '</li>') + '</ul>';
  }

  // ---------- Smartness test ----------
  async function loadTest(){
    const [q1, r1] = await Promise.all([sel('assistant_evals', 'id,q,expect,grp,sort,enabled', 'sort', 60, true), sel('assistant_eval_runs', 'id,at,trigger,brain,total,passed,score', 'at', 10)]);
    X.evals = q1.error ? [] : q1.data || []; X.runs = r1.error ? [] : r1.data || []; redraw();
  }
  function hubTest(){
    if (!X.evals) { loadTest(); return empty('Loading…'); }
    const T = X.test;
    const prog = T ? '<div class="am-jobl"><div class="am-reph"><b>' + e(T.done ? t('Score: {} of {}').replace('{}', T.out.filter(x => x.pass).length).replace('{}', T.out.length) : t('Question {} of {}').replace('{}', T.out.length + 1).replace('{}', T.ids.length)) + '</b>' +
      (!T.done ? b('data-x-teststop="1"', 'Stop', 'as-btn am-red') : '') + '</div><div class="as-meter"><i data-x-bar="' + Math.round(T.out.length / T.ids.length * 100) + '"></i></div>' +
      '<ul class="am-list">' + T.out.map(o => '<li class="' + (o.pass ? 'is-pass' : 'is-fail') + '"><b translate="no">' + e(o.q || '') + '</b><small>' + e(t(o.pass ? 'Passed' : 'Missed')) + (o.reason ? ': ' : '') + '<span translate="no">' + e(o.reason || o.error || '') + '</span></small></li>').join('') + '</ul></div>' : '';
    return '<p class="am-hint">' + e(t('20 questions about your work. Atlas answers each one, then a second look grades it. It also runs a few every night between 4:00 and 5:15 AM Cairo time.')) + '</p>' +
      '<div class="as-addrow">' + b('data-x-test="1"' + (T && !T.done ? ' disabled' : ''), 'Run the test', 'as-go') + '</div>' + prog +
      helperTests() +
      '<section class="as-grp"><h3>' + e(t('Past scores')) + '</h3><ul class="am-list">' + (X.runs.map(r => '<li class="am-frow"><b>' + e(r.passed + ' / ' + r.total + ' (' + r.score + '%)') + '</b><small>' + e(when(r.at) + ' · ' + t(r.trigger || 'manual')) + '</small></li>').join('') || '<li class="as-none">' + e(t('No scores yet.')) + '</li>') + '</ul></section>' +
      '<section class="as-grp"><h3>' + e(t('The questions')) + ' <span>' + X.evals.length + '</span></h3><ol class="am-steps" translate="no">' + X.evals.map(q => '<li>' + e(q.q) + '</li>').join('') + '</ol></section>';
  }
  async function runTest(){
    const ids = X.evals.filter(q => q.enabled !== false).map(q => q.id);
    X.test = { ids, out:[], done:false }; redraw();
    for (const id of ids) {
      if (!X.test || X.test.stop) break;
      try { X.test.out.push(await post('/eval/one', { id })); }
      catch (er) { const q = X.evals.find(x => x.id === id); X.test.out.push({ id, q:q && q.q, pass:false, error:er.message }); }
      redraw();
    }
    if (!X.test) return;
    X.test.done = true;
    try { await post('/eval/save', { details:X.test.out.map(o => ({ id:o.id, q:o.q, pass:!!o.pass, reason:o.reason || o.error || '', model:o.model || '' })) }); } catch (_) {}
    loadTest();
  }

  // ---------- Activity ----------
  async function loadActs(){
    let q = C.db().from('assistant_activity').select('id,kind,summary,created_at').order('created_at', { ascending:false }).limit(120);
    if (X.actKind !== 'all') q = q.eq('kind', X.actKind);
    const r = await C.safe(q); X.acts = r.error ? [] : r.data || []; redraw();
  }
  function hubActivity(){
    if (!X.acts) { loadActs(); return empty('Loading…'); }
    return '<p class="am-hint">' + e(t('Everything Atlas, its agents and the Chrome panel did, newest first. Safety shows what it blocked or ignored.')) + '</p>' +
      '<div class="am-chips">' + Object.keys(KIND_LAB).map(k => '<button type="button" data-x-actkind="' + k + '" aria-pressed="' + (X.actKind === k) + '">' + e(t(KIND_LAB[k])) + '</button>').join('') + '</div>' +
      '<ul class="am-list am-log">' + (X.acts.map(a => '<li class="is-' + e(a.kind) + '"><span class="am-k">' + e(t(KIND_LAB[a.kind] || a.kind)) + '</span><p translate="no">' + e(a.summary) + '</p><small>' + e(when(a.created_at)) + '</small></li>').join('') || '<li class="as-none">' + e(t('Nothing here yet.')) + '</li>') + '</ul>';
  }

  // ---------- Usage ----------
  async function loadUsage(){
    try {
      const [u, d] = await Promise.all([get('/usage').then(r => r.json()), sel('assistant_usage', 'day,neurons,calls', 'day', 14)]);
      X.usage = { ...u, days:d.error ? [] : d.data || [] };
    } catch (er) { X.usage = { error:er.message }; }
    redraw();
  }
  function hubUsage(){
    const u = X.usage;
    if (!u) { loadUsage(); return empty('Loading…'); }
    if (u.error) return failNote(u.error);
    const svc = {};
    for (const r of u.services || []) { const s = svc[r.service] || (svc[r.service] = { calls:0, tokens:0, errors:0, cost:0 }); s.calls += r.calls || 0; s.tokens += +r.tokens || 0; s.errors += r.errors || 0; s.cost += +r.cost_usd || 0; }
    const today = Math.round(+u.neurons || 0), lim = u.limit || 10000;
    const rows = Object.keys(svc).sort((a, b2) => svc[b2].calls - svc[a].calls).map(k => '<tr><th scope="row">' + e(t(SERVICES[k] || k)) + '</th><td>' + C.num(svc[k].calls) + '</td><td>' + C.num(svc[k].tokens) + '</td><td>' + C.num(svc[k].errors) + '</td><td>' + (svc[k].cost ? '$' + svc[k].cost.toFixed(2) : e(t('Free'))) + '</td></tr>').join('');
    return '<section class="as-grp"><h3>' + e(t('Today’s free units')) + '</h3><div class="as-mtr"><div><span>' + e(t('Used')) + '</span><b translate="no">' + C.num(today) + ' / ' + C.num(lim) + '</b></div><div class="as-meter"><i data-x-bar="' + Math.min(100, Math.round(today / lim * 100)) + '"></i></div></div>' +
      '<p class="am-hint">' + e(t('Atlas rings your bell once a day when you pass 80%. Units reset at 2:00 AM Cairo time.')) + '</p>' +
      '<p class="am-hint">' + e(t('The role-play coach uses the same free units, so this count can read low while the real total is used up. When they run out, Atlas answers with Google AI Studio and finds your memories by words until the reset.')) + '</p></section>' +
      '<section class="as-grp"><h3>' + e(t('This month by service')) + '</h3>' + (rows ? '<div class="am-tw"><table class="am-tb"><thead><tr><th>' + e(t('Service')) + '</th><th>' + e(t('Calls')) + '</th><th>' + e(t('Tokens')) + '</th><th>' + e(t('Errors')) + '</th><th>' + e(t('Cost')) + '</th></tr></thead><tbody>' + rows + '</tbody></table></div>' : empty('Nothing used yet this month.')) + '</section>' +
      '<section class="as-grp"><h3>' + e(t('Last 14 days')) + '</h3><ul class="am-bars">' + (u.days || []).slice().reverse().map(d => '<li><i data-x-bar="' + Math.min(100, Math.round((+d.neurons || 0) / lim * 100)) + '"></i><span>' + e(String(d.day).slice(5)) + '</span></li>').join('') + '</ul></section>';
  }

  // ---------- Chrome devices (A8) ----------
  async function loadDevices(){
    const [d, l] = await Promise.all([sel('assistant_devices', 'id,name,kind,allow_sites,last_seen,revoked_at,created_at', 'created_at', 20), sel('assistant_browser_log', 'id,host,step,status,created_at', 'created_at', 30)]);
    X.devices = d.error ? [] : d.data || []; X.blog = l.error ? [] : l.data || []; redraw();
  }
  function hubDevices(){
    if (!X.devices) { loadDevices(); return empty('Loading…'); }
    const code = X.newCode ? '<div class="am-jobl"><p>' + e(t('Paste this code into the Atlas side panel in Chrome. It shows only once.')) + '</p><p class="am-code"><b translate="no">' + e(X.newCode) + '</b> ' + b('data-x-copycode="1"', 'Copy', 'as-link') + '</p></div>' : '';
    return '<p class="am-hint">' + e(t('The Atlas side panel in Chrome reads the page you are on and can suggest one step at a time on sites you allow. You press Allow for each step. It never works on bank, payment or password pages.')) + '</p>' +
      '<details class="as-grp am-setup"><summary>' + e(t('Set up the side panel')) + '</summary><ol>' +
        '<li><a href="atlas-chrome.zip" download>' + e(t('Download the Atlas side panel')) + '</a> ' + e(t('and unzip it.')) + '</li>' +
        '<li>' + e(t('In Chrome, open chrome://extensions and turn on Developer mode.')) + '</li>' +
        '<li>' + e(t('Press Load unpacked and pick the unzipped atlas-chrome folder.')) + '</li>' +
        '<li>' + e(t('Pin Atlas, press it to open the panel, then paste a link code from below.')) + '</li></ol></details>' +
      '<form class="as-add as-iform" data-x-devform="1"><label>' + e(t('Name')) + '<input name="name" maxlength="60" value="Chrome"></label>' +
      '<label>' + e(t('Sites it may act on, with spaces or commas')) + '<input name="allow" maxlength="800" placeholder="upwork.com docs.google.com"></label>' +
      '<div class="as-addrow"><button type="submit" class="as-go">' + e(t('Make a link code')) + '</button></div></form>' + code +
      '<section class="as-grp"><h3>' + e(t('Linked browsers')) + '</h3><ul class="am-list">' + (X.devices.map(d => '<li class="am-frow"><div><b translate="no">' + e(d.name) + '</b><small>' +
        e((d.revoked_at ? t('Unlinked') : d.last_seen ? t('Last seen') + ' ' + when(d.last_seen) : t('Not used yet')) + ' · ' + ((d.allow_sites || []).join(', ') || t('Reads only, no sites allowed'))) + '</small></div>' +
        (d.revoked_at ? '' : b('data-x-revoke="' + d.id + '"', 'Unlink', 'as-link')) + '</li>').join('') || '<li class="as-none">' + e(t('No browser linked yet.')) + '</li>') + '</ul></section>' +
      '<section class="as-grp"><h3>' + e(t('Recent steps')) + '</h3><ul class="am-list am-log">' + (X.blog.map(l => '<li class="is-' + e(l.status) + '"><span class="am-k">' + e(t(l.status === 'blocked' ? 'Blocked' : l.status === 'proposed' ? 'Suggested' : l.status === 'done' ? 'Done' : l.status === 'skipped' ? 'Skipped' : l.status)) + '</span><p translate="no">' + e(l.host + ': ' + l.step) + '</p><small>' + e(when(l.created_at)) + '</small></li>').join('') || '<li class="as-none">' + e(t('Nothing yet.')) + '</li>') + '</ul></section>';
  }

  // ================= events =================
  async function onClick(ev){
    if (!live()) return;
    const el = ev.target.closest('button'); if (!el) return;
    const d = el.dataset;
    const keys = Object.keys(d).filter(k => /^x[A-Z]/.test(k)); if (!keys.length) return;
    const k = keys[0], v = d[k];
    try {
      switch (k) {
        case 'xTab': X.tab = v; X.setErr = null; if (v === 'connect' && X.statusErr) { X.statusErr = null; } drawHub(); C.panel.scrollTop = 0; return;
        // team
        case 'xTeamchat': C.startChat({ team:true, name:'Atlas and the team' }); return;
        case 'xAgentchat': { const a = X.agents.find(x => x.id === v); if (a) C.startChat({ agentId:a.id, name:a.name }); return; }
        case 'xAddagent': X.addAgent = v === '1'; drawTeam(); return;
        case 'xRun': {
          X.busy[v] = true; X.agentOut[v] = ''; drawTeam();
          try { const r = await post('/agents/run', { id:v }); X.agentOut[v] = r.skipped === 'stopped' ? t('Atlas is stopped. Press Resume to turn it back on.') : r.skipped === 'google' ? t('This agent needs Google. Connect it in Tools, Connect.') : r.failed ? t('No brain answered. Try again in a minute.') : t('Done: {}').replace('{}', r.title || t('report saved')); }
          catch (er) { X.agentOut[v] = er.message; }
          X.busy[v] = false; loadTeam(); return;
        }
        case 'xPause': { const a = X.agents.find(x => x.id === v); if (!a) return; el.disabled = true;
          await C.safe(C.db().from('assistant_agents').update({ enabled:!a.enabled, status:a.enabled ? 'paused' : 'idle', next_run:null }).eq('id', v)); loadTeam(); return; }
        case 'xAgentdel': if (d.sure !== '1') { d.sure = '1'; el.textContent = t('Sure?'); return; } await C.safe(C.db().from('assistant_agents').delete().eq('id', v)); loadTeam(); return;
        case 'xRep': X.openRep = X.openRep === v ? null : v; drawTeam(); return;
        case 'xSeen': await C.safe(C.db().from('assistant_agent_reports').update({ seen_at:new Date().toISOString() }).eq('id', v)); loadTeam(); return;
        case 'xRenf': X.renFolder = v === '0' ? null : v; drawTeam(); return;
        case 'xDelf': if (d.sure !== '1') { d.sure = '1'; el.textContent = t('Sure?'); return; }
          await C.safe(C.db().from('assistant_chats').update({ folder_id:null }).eq('folder_id', v)); await C.safe(C.db().from('assistant_folders').delete().eq('id', v)); await loadFolders(); C.reloadChats(); drawTeam(); return;
        // connect
        case 'xRefresh': X.status = null; X.health = null; drawHub(); loadStatus(); loadSetRow(); return;
        case 'xHcheck': X.hbusy = true; X.hErr = null; drawHub(); try { await post('/health/check'); } catch (er) { X.hErr = er.message; } X.hbusy = false; await loadHealth(); return;
        case 'xHtall': if (X.health && X.health.ids) runHelperTests(X.health.ids.slice()); return;
        case 'xHtfail': { const by = (X.health && X.health.helpers && X.health.helpers.by) || {}; runHelperTests(Object.keys(by).filter(k => by[k].state === 'fail')); return; }
        case 'xHtstop': if (X.htest) X.htest.stop = true; return;
        case 'xTog': { const cur = el.getAttribute('aria-checked') === 'true'; await saveRow({ [v]:!cur }); return; }
        case 'xGstart': { const r = await post('/google/start'); if (r.url) window.open(r.url, '_blank', 'noopener'); X.bNote = t('Finish the Google sign-in in the new tab, then press Check again.'); drawHub(); return; }
        case 'xGdisc': await post('/google/disconnect'); loadStatus(); return;
        case 'xTgcode': X.tg = await post('/tg/code'); drawHub(); return;
        case 'xTgunlink': await post('/tg/unlink'); X.tg = null; loadStatus(); return;
        case 'xStop': if (d.sure !== '1') { d.sure = '1'; el.textContent = t('Press again to stop everything'); return; } await post('/stop'); await loadStatus(); return;
        case 'xResume': await post('/resume'); await loadStatus(); return;
        case 'xBdl': { const r = await get('/backup'), blob = await r.blob(), a = document.createElement('a'), url = URL.createObjectURL(blob);
          a.href = url; a.download = 'atlas-backup-' + new Date().toISOString().slice(0, 10) + '.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000); return; }
        case 'xBdrive': el.disabled = true; { const r = await post('/backup/drive'); X.bNote = t('Saved {} to Drive.').replace('{}', r.name || ''); } drawHub(); return;
        // skills
        case 'xAddskill': X.addSkill = v === '1'; drawHub(); return;
        case 'xSkon': { const s = X.skills.find(x => x.id === v); if (!s) return; s.enabled = !s.enabled; drawHub(); await C.safe(C.db().from('assistant_skills').update({ enabled:s.enabled }).eq('id', v)); return; }
        case 'xSkopen': X.openSkill = X.openSkill === v ? null : v; drawHub(); return;
        case 'xSktest': X.busy[v] = true; drawHub(); try { X.skillOut[v] = await post('/skill/test', { id:v }); } catch (er) { X.skillOut[v] = { error:er.message }; } X.busy[v] = false; redraw(); return;
        // knowledge
        case 'xKdel': if (d.sure !== '1') { d.sure = '1'; el.textContent = t('Sure?'); return; }
          await C.safe(C.db().from('assistant_knowledge').delete().eq('source_id', v)); await C.safe(C.db().from('assistant_knowledge_sources').delete().eq('id', v)); loadSources(); return;
        case 'xUnsuredrop': await post('/kn/answer', { id:+v, drop:true }); X.unsure = (X.unsure || []).map(u => String(u.id) === String(v) ? { ...u, status:'dropped' } : u); drawHub(); return;
        case 'xKnreport': X.busy.rep = true; drawHub(); try { X.knReport = (await post('/kn/report', {})).report; } finally { X.busy.rep = false; drawHub(); } return;
        case 'xKdrive': X.busy.drive = true; X.driveOut = null; drawHub();
          try { X.driveOut = await post('/kn/drive-import', { limit:10 }); } catch (er) { X.driveOut = { error:er.message }; }
          X.busy.drive = false; X.sources = null; drawHub(); return;
        case 'xOpenchat': C.openChat(v); return;
        // jobs
        case 'xJobstop': if (X.job && X.job.id) post('/job/stop', { id:X.job.id }).catch(() => {}); if (X.jobCtl) X.jobCtl.abort(); return;
        case 'xJobkill': await post('/job/stop', { id:v }); loadJobs(); return;
        case 'xJobopen': X.openJob = X.openJob === v ? null : v; drawHub(); return;
        case 'xJobagain': { const j = X.jobs.find(x => x.id === v); if (j) { X.jobDraft = j.goal; drawHub(); C.panel.scrollTop = 0; } return; }
        case 'xJobskill': { const j = X.jobs.find(x => x.id === v); if (!j) return; el.disabled = true;
          const tools = [...new Set((j.steps || []).map(s => s.tool).filter(Boolean))];
          await post('/skill', { name:j.goal.replace(/\s+/g, ' ').slice(0, 70), grp:'Mine', when_to_use:j.goal.slice(0, 600), tools,
            steps:['Restate the goal in one line', ...tools.map(x => 'Use ' + (TOOL_NAMES[x] || x) + ' for what the goal needs'), 'Write the result in the same shape as last time', 'Check it against the goal before you answer'] });
          el.textContent = t('Saved as a skill'); X.skills = null; return; }
        // library
        case 'xFopen': { const r = await get('/files/' + v), blob = await r.blob(); window.open(URL.createObjectURL(blob), '_blank', 'noopener'); return; }
        case 'xFdel': if (d.sure !== '1') { d.sure = '1'; el.textContent = t('Sure?'); return; }
          { const tk = await C.token(); await fetch(C.API + '/files/' + v, { method:'DELETE', headers:{ Authorization:'Bearer ' + tk } }); } loadFiles(); return;
        // briefings
        case 'xBrief': X.busy.brief = true; X.briefErr = null; drawHub(); try { await post('/briefing', { slot:'manual' }); } catch (er) { X.briefErr = er.message; } X.busy.brief = false; loadBriefs(); return;
        case 'xBopen': X.openBrief = X.openBrief === v ? null : v; drawHub(); return;
        case 'xBlisten': { const x = X.briefs.find(y => y.id === v); if (!x) return; el.disabled = true; await C.speak(x.body || x.title || ''); el.disabled = false;
          if (!x.heard_at) { x.heard_at = new Date().toISOString(); C.safe(C.db().from('assistant_briefings').update({ heard_at:x.heard_at }).eq('id', v)); } return; }
        // test
        case 'xTest': runTest(); return;
        case 'xTeststop': if (X.test) X.test.stop = true; return;
        // activity
        case 'xActkind': X.actKind = v; X.acts = null; drawHub(); return;
        // devices
        case 'xRevoke': await post('/devices/revoke', { id:v }); loadDevices(); return;
        case 'xCopycode': if (navigator.clipboard && X.newCode) navigator.clipboard.writeText(X.newCode).then(() => { el.textContent = t('Copied'); }, () => {}); return;
      }
    } catch (er) { showErr(el, er); }
  }
  function showErr(el, er){
    const p = document.createElement('p'); p.className = 'as-ferr'; p.textContent = String((er && er.message) || er);
    const host = el.closest('li,section,form,article') || C.panel; const old = host.querySelector(':scope > .as-ferr'); if (old) old.remove(); host.appendChild(p);
  }
  async function onSubmit(ev){
    if (!live()) return;
    const f = ev.target; const d = f.dataset; const keys = Object.keys(d).filter(k => /^x[A-Z]/.test(k)); if (!keys.length) return;
    ev.preventDefault();
    const fd = new FormData(f), val = n => String(fd.get(n) || '').trim();
    const btn = f.querySelector('button[type=submit]'); if (btn) btn.disabled = true;
    try {
      switch (keys[0]) {
        case 'xAgentform': {
          const name = val('name'), job = val('job'); if (!name || !job) break;
          const slug = (name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'agent') + '-' + Date.now().toString(36).slice(-4);
          const r = await C.safe(C.db().from('assistant_agents').insert({ slug, name, job, prompt:val('prompt') || job, tools:['web_search', 'read_page', 'knowledge_search', 'portal', 'calc'], schedule:val('schedule') || null, enabled:true, status:'idle', builtin:false, sort:100 }));
          if (r.error) throw new Error(t('Couldn’t save the agent. Try again in a minute.'));
          X.addAgent = false; loadTeam(); return;
        }
        case 'xFolderadd': { const name = val('name'); if (!name) break; await C.safe(C.db().from('assistant_folders').insert({ name, sort:(X.folders || []).length + 1 })); await loadFolders(); drawTeam(); return; }
        case 'xFolderren': { const name = val('name'); if (name) await C.safe(C.db().from('assistant_folders').update({ name }).eq('id', d.xFolderren)); X.renFolder = null; await loadFolders(); drawTeam(); return; }
        case 'xSkillform': { await post('/skill', { name:val('name'), when_to_use:val('when_to_use'), steps:val('steps'), grp:'Mine' }); X.addSkill = false; X.skills = null; drawHub(); return; }
        case 'xKform': {
          const title = val('title'), text = val('text'), url = val('url');
          if (!text && !url) throw new Error(t('Paste some text or give a link.'));
          if (text && !title) throw new Error(t('Give the text a title.'));
          X.busy.k = true; X.kErr = null; drawHub();
          // a link alone goes to /kn/save, which also reads PDFs and YouTube captions and keeps the link and the date
          try {
            if (text) await post('/knowledge', { title, text, kind:'text', tags:val('tags') });
            else { const r = await post('/kn/save', { url, title }); if (!r.ok) throw new Error(r.message || t('Couldn’t save that link.')); }
          }
          catch (er) { X.kErr = er.message; }
          X.busy.k = false; X.sources = null; drawHub(); return;
        }
        case 'xUnsure': {
          const answer = val('answer'); if (!answer) break;
          await post('/kn/answer', { id:+d.xUnsure, answer });
          X.unsure = (X.unsure || []).map(u => String(u.id) === String(d.xUnsure) ? { ...u, status:'answered', answer } : u); drawHub(); return;
        }
        case 'xRecall': X.recall = await post('/knowledge/test', { q:val('q') }).catch(er => ({ error:er.message })); drawHub(); return;
        case 'xMeaning': X.meaning = await post('/search-meaning', { q:val('q') }).catch(er => ({ error:er.message })); drawHub(); return;
        case 'xJobform': { const goal = val('goal'); if (!goal) break; startJob(goal, fd.getAll('tool').map(String), val('schedule')); return; }
        case 'xDevform': { const r = await post('/devices/new', { name:val('name') || 'Chrome', allow:val('allow') }); X.newCode = r.code; loadDevices(); return; }
      }
    } catch (er) { showErr(btn || f, er); }
    if (btn && btn.isConnected) btn.disabled = false;
  }
  async function onChange(ev){
    if (!live()) return;
    const el = ev.target;
    if (el.dataset.xSet) { const v = el.dataset.xSet === 'claude_cap' ? +el.value : el.value; saveRow({ [el.dataset.xSet]:v }); return; }
    if (el.dataset.xSkillq != null) { X.skillQ = el.value; drawHub(); const i = C.panel.querySelector('[data-x-skillq]'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } return; }
    if (el.dataset.xLearn != null) { X.learn = el.checked; return; }
    if (el.dataset.xUpload != null && el.files && el.files.length) { await upload([...el.files]); el.value = ''; return; }
    if (el.dataset.xRestore != null && el.files && el.files[0]) {
      try { const data = JSON.parse(await el.files[0].text()); const r = await post('/restore', data); X.bNote = t('Restored {} items.').replace('{}', r.restored != null ? r.restored : Object.values(r || {}).reduce((n, x) => n + (+x || 0), 0)); }
      catch (er) { X.bNote = t('Couldn’t restore that file:') + ' ' + (er.message || ''); }
      el.value = ''; drawHub();
    }
  }
  async function upload(files){
    X.busy.up = true; X.upNote = ''; drawHub();
    const notes = [];
    for (const f of files) {
      if (f.size > 50 * 1048576) { notes.push(f.name + ': ' + t('too big (50 MB at most)')); continue; }
      try {
        const tk = await C.token();
        const r = await fetch(C.API + '/files' + (X.learn !== false ? '?learn=1' : ''), { method:'POST', headers:{ Authorization:'Bearer ' + tk, 'x-file-name':encodeURIComponent(f.name), 'x-file-type':f.type || 'application/octet-stream' }, body:f });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j.error || t('Upload failed'));
        notes.push(f.name + ': ' + (j.learned && j.learned.error ? t('saved, but Atlas couldn’t read it') : j.learned ? t('saved and learned') : t('saved')));
      } catch (er) { notes.push(f.name + ': ' + String(er.message || er).replace(/^bad:\s*/, '')); }
    }
    X.busy.up = false; X.upNote = notes.join(' · '); X.files = null; X.sources = null; drawHub();
  }
})();
