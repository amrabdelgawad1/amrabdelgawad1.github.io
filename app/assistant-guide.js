// Atlas start-here guide (Dec 18 2026). One page that says what Atlas does, where things are, and what still waits on Amr.
// Plugs into assistant-x40.js: a view (x-guide), a command in Ctrl K, and a home card that shows until he opens the guide once.
(function () {
  const X = window.AtlasX; if (!X) return;
  const SEEN = 'atlas-guide-seen';
  const seen = () => { try { return localStorage.getItem(SEEN) === '1'; } catch (_) { return false; } };
  const markSeen = () => { try { localStorage.setItem(SEEN, '1'); } catch (_) {} };
  const STEPS = [
    ['Talk to Atlas', 'Type or speak in the box at the bottom. Ask about your day, your deals, your courses, or anything else. Atlas reads your portal first, so it says plainly when something isn’t there.', 'talk', 'Open Talk'],
    ['Use a helper', 'Helpers are ready-made jobs: comps, texts to sellers, study cards, your day plan and more. Type / in the box or open Helpers.', 'helpers', 'Open Helpers'],
    ['Ask the team', 'Atlas has 10 agents (researcher, writer, coach and others). Give one a job and it reports back.', 'team', 'Open Team'],
    ['Check what works', 'Tools, Connect shows each brain, key and service: what works, what needs a look, and what waits on you. Atlas checks itself every 30 minutes and rings the bell (and Telegram, once linked) when something breaks.', 'connect', 'Open Tools, Connect'],
    ['Find anything fast', 'Press Ctrl K (or the search button) to jump to any view, helper or command. Press ? for shortcuts.', 'x-cmd', 'Open the command bar'],
    ['Practice your calls', 'Ask Atlas to play a seller, then open the Practice coach. It scores the call against your own scripts and courses and gives you three drills.', 'x-coach', 'Open the Practice coach'],
    ['See what Atlas knows', 'One page of everything Atlas remembers about you, with what it learned this week first. Fix anything wrong in Memory. Every Sunday evening it tells you what it learned.', 'x-knows', 'Open What Atlas knows'],
    ['Change how it works', 'Settings has the look, voice, answer length, quiet hours and which helpers are on.', 'set', 'Open Settings'],
    ['Stop everything', 'The Stop button at the top stops the answer, agents, jobs and briefings at once. Press it twice. Resume starts them again.', '', ''],
  ];
  const SAFE = ['Important answers (money, law, health, figures, or anything that used your portal) are double-checked by a second free brain, and the result shows under the answer. Change it in Ctrl K: Answer double-check.', 'Atlas never sends, pays or deletes anything without your Confirm card.', 'Every night at 3:00 AM Cairo it backs itself up. The backup goes to your Google Drive once Google is connected, and waits in Atlas’s private files until then.', 'Every night it tests its helpers in a safe test mode that saves nothing, and shows the results on Tools, Test.'];
  let H = null, busy = false;
  async function loadHealth(C){
    if (busy) return; busy = true;
    try { const tk = await C.token(); const r = await fetch(C.API + '/health', { headers:{ Authorization:'Bearer ' + tk } }); const j = await r.json().catch(() => ({})); H = r.ok && Array.isArray(j.list) ? j.list : []; }
    catch (_) { H = []; }
    busy = false;
    if (C.S.view === 'x-guide') draw(C.panel, C);
  }
  function draw(panel, C){
    markSeen();
    const T = s => C.esc(C.tr(s));
    const waits = (H || []).filter(c => c.state === 'setup' || c.state === 'down' || c.state === 'warn');
    const waitHtml = H == null ? '<p class="as-none">' + T('Checking…') + '</p>' : waits.length
      ? '<ul class="am-stats">' + waits.map(c => '<li class="am-stat is-' + (c.state === 'setup' ? 'setup' : c.state) + '"><i></i><b>' + T(c.name) + '</b><span>' + T(c.note || '') + '</span>' + (c.fix ? '<span class="am-hfix">' + T(c.fix) + '</span>' : '') + '</li>').join('') + '</ul>'
      : '<p class="am-hint">' + T('Nothing waits on you right now.') + '</p>';
    panel.innerHTML = '<section class="as-grp"><h3>' + T('Start here') + '</h3><p class="am-hint">' + T('Atlas is your assistant inside the portal. Here’s where everything is.') + '</p>' +
      STEPS.map((s, i) => '<div class="am-gstep"><b class="n">' + (i + 1) + '</b><div><b>' + T(s[0]) + '</b><p class="am-hint">' + T(s[1]) + '</p>' + (s[2] ? '<button type="button" class="as-pill" data-act="' + s[2] + '">' + T(s[3]) + '</button>' : '') + '</div></div>').join('') + '</section>' +
      '<section class="as-grp"><h3>' + T('What waits on you') + '</h3>' + waitHtml + '</section>' +
      '<section class="as-grp"><h3>' + T('Kept safe') + '</h3><ul class="am-steps">' + SAFE.map(s => '<li>' + T(s) + '</li>').join('') + '</ul></section>';
    if (H == null) loadHealth(C);
  }
  X.addView('x-guide', { title:'Start here', draw });
  X.addCommand({ lab:'Start here', group:'Go', run:() => { const C = X.ctx(); if (C) { H = null; C.setView('x-guide'); } } });
  X.addHome({ id:'guide', order:5, html:C => seen() ? '' : '<button type="button" class="ax-hc" data-axhome="guide"><span class="ax-hh">' + C.esc(C.tr('New here? Start here')) + '</span><span class="ax-hb">' + C.esc(C.tr('A two-minute tour of Atlas and what still waits on you.')) + '</span></button>', click:C => C.setView('x-guide') });
})();
