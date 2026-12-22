// Lane 9 batch 2: Content studio (#studio, Amr only).
// Tabs: #studio/calendar, ideas, scripts, animation, captions, checklists, results, brand.
// Database: co_items areas cs_post, cs_idea, cs_script, cs_char, cs_episode, cs_caption, cs_check, cs_brand (owner only).
// Brand logos go to the private "files" bucket under brand-kit/. Nothing is posted anywhere from here.
// (Atlas has a separate "Content calendar" helper that suggests a week of ideas; this is the calendar you keep.)
(function(){
  'use strict';
  const PX = window.PX, L = window.L9; if (!PX || !L || !L.tabbed) return;
  const { $, T, esc, safe, isoDay, fmtDay, num, plural, card, empty, failed, pill, f, opt, table, tr, say, errText } = PX;
  const { day, monthName, lineBreaks, items, saveItem, removeItem, acts, formHtml, readForm, crud, tile } = L;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const today = () => isoDay(new Date());
  const failedAny = (el, r) => { if (r.error) el.innerHTML = failed(r.error); return !!r.error; };
  const PLATFORMS = ['TikTok', 'LinkedIn', 'YouTube', 'Blog', 'Instagram'];
  const PF = PLATFORMS.map(p => [p, p]);
  const t12 = t => { if (!t) return ''; const [h, m] = String(t).split(':').map(Number); return ((h % 12) || 12) + ':' + String(m || 0).padStart(2, '0') + ' ' + (h < 12 ? 'AM' : 'PM'); };
  const copy = async (text, msg) => { try { await navigator.clipboard.writeText(text); say(msg, 'Copied.'); } catch(e) { say(msg, 'Couldn’t copy. Select the text and copy it.'); } };
  const words = t => String(t || '').trim().split(/\s+/).filter(Boolean).length;

  // ---------- calendar ----------
  const POST_ST = [['idea', 'Idea'], ['draft', 'Drafting'], ['ready', 'Ready'], ['posted', 'Posted']];
  const stName = k => (POST_ST.find(x => x[0] === k) || POST_ST[0])[1];
  let calMonth = null;
  async function calendar(el, again){
    calMonth = calMonth || today().slice(0, 7);
    const r = await items('cs_post'); if (failedAny(el, r)) return;
    const all = r.data || [], inMonth = all.filter(x => String(x.data.date).slice(0, 7) === calMonth).sort((a, b) => (a.data.date + (a.data.time || '')).localeCompare(b.data.date + (b.data.time || '')));
    const first = new Date(calMonth + '-01T12:00'), lead = (first.getDay() + 6) % 7, len = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    const cells = Array(lead).fill('<div class="l9-cell is-blank"></div>');
    for (let i = 1; i <= len; i++) {
      const iso = calMonth + '-' + String(i).padStart(2, '0'), n = inMonth.filter(x => x.data.date === iso).length;
      cells.push('<div class="l9-cell' + (iso === today() ? ' is-today' : '') + '"><span>' + i + '</span>' + (n ? '<i class="is-close">' + n + '</i>' : '') + '</div>');
    }
    crud(el, {
      area:'cs_post', addTitle:'Add a post', addLabel:'Add to calendar',
      fields:[{ k:'title', label:'Post title', req:true, max:160 }, { k:'platform', label:'Platform', type:'select', options:PF }, { k:'date', label:'Date', type:'date', def:today() }, { k:'time', label:'Time', type:'time' },
        { k:'status', label:'Status', type:'select', options:POST_ST }, { k:'link', label:'Link once posted', type:'url', max:400 }, { k:'note', label:'Notes', type:'area', wide:true, max:2000 }],
      extra:d => { d.date = d.date || today(); calMonth = d.date.slice(0, 7); },
      before:card('Content calendar', monthName(calMonth), '<div class="l9-acts"><button type="button" class="p-btn is-ghost" data-m="-1">Previous month</button><button type="button" class="p-btn is-ghost" data-m="1">Next month</button></div><div class="l9-cal">' + ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(x => '<div class="l9-dow">' + x + '</div>').join('') + cells.join('') + '</div>'),
      list:() => card('Posts this month', plural(inMonth.length, 'post'), inMonth.length ? inMonth.map(x => { const d = x.data; return '<div class="l9-row"><span class="l9-day">' + esc(fmtDay(d.date, { month:'short', day:'numeric' })) + (d.time ? '<small>' + esc(t12(d.time)) + '</small>' : '') + '</span><div class="l9-main"><b>' + esc(d.title) + '</b> ' + pill(d.platform, 'plain') + ' ' + pill(stName(d.status), d.status === 'posted' ? 'ok' : 'plain') +
        (/^https?:\/\//i.test(d.link || '') ? '<small><a href="' + esc(d.link) + '" target="_blank" rel="noopener noreferrer">Open the post</a></small>' : '') + (d.note ? '<small>' + lineBreaks(d.note) + '</small>' : '') + '</div>' + acts(x.id) + '</div>'; }).join('') : empty('Nothing planned this month.')),
      click:e => { const b = e.target.closest('[data-m]'); if (!b) return; const d = new Date(calMonth + '-15T12:00'); d.setMonth(d.getMonth() + +b.dataset.m); calMonth = isoDay(d).slice(0, 7); again(); }
    }, all, again);
  }

  // ---------- idea bank ----------
  async function ideas(el, again){
    const r = await items('cs_idea'); if (failedAny(el, r)) return;
    crud(el, {
      area:'cs_idea', addTitle:'Save an idea', addLabel:'Save idea',
      fields:[{ k:'title', label:'Idea', req:true, max:200 }, { k:'platform', label:'Platform', type:'select', options:[['', 'Any'], ...PF] }, { k:'topic', label:'Topic', max:60 }, { k:'note', label:'Notes', type:'area', wide:true, max:2000 }],
      sort:(a, b) => !!a.data.used - !!b.data.used || String(b.created_at).localeCompare(String(a.created_at)),
      list:rows => card('Idea bank', plural(rows.filter(x => !x.data.used).length, 'unused idea'), (rows.length ? rows.map(x => { const d = x.data; return '<div class="l9-row"><div class="l9-main"><b>' + esc(d.title) + '</b> ' + (d.platform ? pill(d.platform, 'plain') : '') + (d.topic ? ' ' + pill(d.topic, 'plain') : '') + (d.note ? '<small>' + lineBreaks(d.note) + '</small>' : '') + '</div>' +
        (d.used ? pill('On the calendar', 'ok') : '<button type="button" class="p-btn is-ghost" data-plan="' + x.id + '">Put on calendar</button>') + acts(x.id) + '</div>'; }).join('') : empty('No ideas yet.')) + '<p class="p-empty" id="l9IdMsg" role="status"></p>'),
      click:async e => {
        const b = e.target.closest('[data-plan]'); if (!b) return; b.disabled = true;
        const x = (r.data || []).find(z => String(z.id) === b.dataset.plan);
        const s = await saveItem('cs_post', { title:x.data.title.slice(0, 160), platform:x.data.platform || 'TikTok', date:today(), status:'idea', note:x.data.note || '' });
        if (s.error) { b.disabled = false; return say('l9IdMsg', errText(s, 'Couldn’t save. Try again.')); }
        await saveItem('cs_idea', Object.assign({}, x.data, { used:true }), x.id); again();
      }
    }, r.data || [], again);
  }

  // ---------- short video scripts ----------
  const SCRIPT = [{ k:'title', label:'Video title', req:true, max:160 }, { k:'platform', label:'Platform', type:'select', options:PF }, { k:'target', label:'Target length (seconds)', type:'number', def:30 },
    { k:'hook', label:'Hook: the first 3 seconds', type:'area', wide:true, rows:2, max:500 }, { k:'problem', label:'Set up: the problem or the story', type:'area', wide:true, max:1500 },
    { k:'points', label:'Main points, one per line', type:'area', wide:true, max:2000 }, { k:'cta', label:'Ending: what to do next', type:'area', wide:true, rows:2, max:500 },
    { k:'screen', label:'On-screen text and shots', type:'area', wide:true, max:1500 }];
  const spoken = d => [d.hook, d.problem, d.points, d.cta].filter(Boolean).join('\n\n');
  const seconds = d => Math.round(words(spoken(d)) / 2.5);
  async function scripts(el, again){
    const r = await items('cs_script'); if (failedAny(el, r)) return;
    crud(el, {
      area:'cs_script', addTitle:'Write a script', addLabel:'Save script', fields:SCRIPT,
      sort:(a, b) => String(b.created_at).localeCompare(String(a.created_at)),
      list:rows => card('Scripts', plural(rows.length, 'script'), (rows.length ? rows.map(x => { const d = x.data, s = seconds(d), over = d.target && s > d.target * 1.15; return '<div class="l9-row l9-block"><div class="l9-main"><b>' + esc(d.title) + '</b> ' + pill(d.platform, 'plain') + ' ' + pill('About ' + s + ' seconds', over ? 'no' : 'plain') +
        '<details><summary>Read the script</summary><p dir="auto">' + lineBreaks(spoken(d)) + '</p>' + (d.screen ? '<h4>On screen</h4><p dir="auto">' + lineBreaks(d.screen) + '</p>' : '') + '</details></div><span class="l9-acts"><button type="button" class="p-btn is-ghost" data-copy="' + x.id + '">Copy</button></span>' + acts(x.id) + '</div>'; }).join('') : empty('No scripts yet.')) +
        '<p class="p-hint">The length is a guess at about 150 spoken words a minute.</p><p class="p-empty" id="l9ScMsg" role="status"></p>'),
      click:e => { const b = e.target.closest('[data-copy]'); if (!b) return; const x = (r.data || []).find(z => String(z.id) === b.dataset.copy); copy(spoken(x.data), 'l9ScMsg'); }
    }, r.data || [], again);
    // live length while typing
    const form = $('l9Form');
    if (form) {
      const p = document.createElement('p'); p.className = 'p-hint px-wide'; p.id = 'l9Len'; form.appendChild(p);
      const count = () => { const n = seconds({ hook:$('l9f_hook').value, problem:$('l9f_problem').value, points:$('l9f_points').value, cta:$('l9f_cta').value }); p.textContent = n ? 'About ' + n + ' seconds' : ''; };
      form.addEventListener('input', count);
    }
  }

  // ---------- animation: character bible and episodes ----------
  const EP_ST = [['idea', 'Idea'], ['script', 'Writing'], ['board', 'Storyboard'], ['animate', 'Animating'], ['posted', 'Posted']];
  let animView = 'episodes';
  async function animation(el, again){
    const r = await items(['cs_char', 'cs_episode']); if (failedAny(el, r)) return;
    const chars = (r.data || []).filter(x => x.area === 'cs_char'), eps = (r.data || []).filter(x => x.area === 'cs_episode');
    const seg = '<div class="p-seg l9-seg"><button type="button" class="p-seg-b" data-view="episodes" aria-pressed="' + (animView === 'episodes') + '">Episodes</button><button type="button" class="p-seg-b" data-view="bible" aria-pressed="' + (animView === 'bible') + '">Characters</button></div>';
    const swap = e => { const b = e.target.closest('[data-view]'); if (b) { animView = b.dataset.view; again(); } };
    if (animView === 'bible') crud(el, {
      area:'cs_char', addTitle:'Add a character', addLabel:'Add character', before:seg, click:swap,
      fields:[{ k:'name', label:'Character name', req:true, max:80 }, { k:'role', label:'Role in the story', max:120 }, { k:'look', label:'Look: shape, colors, clothes', type:'area', wide:true },
        { k:'traits', label:'Personality', type:'area', wide:true }, { k:'voice', label:'Voice and way of talking', type:'area', wide:true, rows:2 }, { k:'lines', label:'Catchphrases', type:'area', wide:true, rows:2 }, { k:'rules', label:'Never do (keep them consistent)', type:'area', wide:true, rows:2 }],
      list:rows => card('Character bible', plural(rows.length, 'character'), rows.length ? rows.map(x => { const d = x.data; return '<div class="l9-row l9-block"><div class="l9-main" dir="auto"><b>' + esc(d.name) + '</b>' + (d.role ? ' · ' + esc(d.role) : '') +
        [['Look', d.look], ['Personality', d.traits], ['Voice', d.voice], ['Catchphrases', d.lines], ['Never do', d.rules]].filter(z => z[1]).map(z => '<h4>' + z[0] + '</h4><p>' + lineBreaks(z[1]) + '</p>').join('') + '</div>' + acts(x.id) + '</div>'; }).join('') : empty('No characters yet.'))
    }, chars, again);
    else crud(el, {
      area:'cs_episode', addTitle:'Plan an episode', addLabel:'Add episode', before:seg, click:swap,
      fields:[{ k:'num', label:'Episode number', type:'number', def:eps.length + 1 }, { k:'title', label:'Episode title', req:true, max:160 }, { k:'status', label:'Stage', type:'select', options:EP_ST }, { k:'due', label:'Post date', type:'date' },
        { k:'cast', label:'Characters in it', max:200 }, { k:'idea', label:'One-line story', type:'area', wide:true, rows:2, max:500 }, { k:'beats', label:'Scenes, one per line', type:'area', wide:true, rows:6 }],
      sort:(a, b) => (+a.data.num || 0) - (+b.data.num || 0),
      list:rows => card('Episode planner', plural(rows.length, 'episode'), rows.length ? rows.map(x => { const d = x.data; return '<div class="l9-row l9-block"><span class="l9-day">' + esc('No. ' + (d.num ?? '')) + '</span><div class="l9-main" dir="auto"><b>' + esc(d.title) + '</b> ' + pill((EP_ST.find(z => z[0] === d.status) || EP_ST[0])[1], d.status === 'posted' ? 'ok' : 'plain') +
        '<div class="l9-facts">' + (d.cast ? '<span>' + esc(d.cast) + '</span>' : '') + (d.due ? '<span>' + esc(day(d.due)) + '</span>' : '') + '</div>' + (d.idea ? '<p>' + lineBreaks(d.idea) + '</p>' : '') + (d.beats ? '<details><summary>Scenes</summary><p>' + lineBreaks(d.beats) + '</p></details>' : '') + '</div>' + acts(x.id) + '</div>'; }).join('') : empty('No episodes yet.'))
    }, eps, again);
  }

  // ---------- captions and hashtags ----------
  let capFind = '';
  async function captions(el, again){
    const r = await items('cs_caption'); if (failedAny(el, r)) return;
    crud(el, {
      area:'cs_caption', addTitle:'Save a caption or hashtag set', addLabel:'Save',
      fields:[{ k:'title', label:'Name', req:true, max:100 }, { k:'kind', label:'Kind', type:'select', options:[['caption', 'Caption'], ['tags', 'Hashtag set']] }, { k:'platform', label:'Platform', type:'select', options:[['', 'Any'], ...PF] }, { k:'text', label:'Text', type:'area', wide:true, rows:4, max:3000 }],
      list:rows => card('Caption and hashtag library', plural(rows.length, 'saved item'), '<div class="px-form">' + f('Search', '<input type="search" id="l9CapQ" autocomplete="off">', 'px-wide') + '</div>' + (rows.length ? rows.map(x => { const d = x.data, tags = (String(d.text || '').match(/#[^\s#]+/g) || []).length; return '<div class="l9-row l9-block" data-find="' + esc((d.title + ' ' + d.text + ' ' + (d.platform || '')).toLowerCase()) + '"><div class="l9-main"><b>' + esc(d.title) + '</b> ' + pill(d.kind === 'tags' ? 'Hashtag set' : 'Caption', 'plain') + (d.platform ? ' ' + pill(d.platform, 'plain') : '') +
        '<p dir="auto">' + lineBreaks(d.text) + '</p><small>' + esc(plural(String(d.text || '').length, 'character') + (tags ? ' · ' + plural(tags, 'hashtag') : '')) + '</small></div><span class="l9-acts"><button type="button" class="p-btn is-ghost" data-copy="' + x.id + '">Copy</button></span>' + acts(x.id) + '</div>'; }).join('') : empty('Nothing saved yet.')) + '<p class="p-empty" id="l9CapMsg" role="status"></p>'),
      click:e => { const b = e.target.closest('[data-copy]'); if (!b) return; const x = (r.data || []).find(z => String(z.id) === b.dataset.copy); copy(x.data.text || '', 'l9CapMsg'); }
    }, r.data || [], again);
    const q = $('l9CapQ'), filter = () => el.querySelectorAll('[data-find]').forEach(row => { row.hidden = !!capFind && !row.dataset.find.includes(capFind); });
    q.value = capFind; filter(); q.oninput = () => { capFind = q.value.trim().toLowerCase(); filter(); };
  }

  // ---------- posting checklist per platform ----------
  const CHECKS = {
    TikTok:['Hook in the first 3 seconds', 'Vertical 9:16 video', 'Captions on screen', 'Caption and hashtags added', 'Cover picked', 'Reply to the first comments'],
    LinkedIn:['First two lines make people click more', 'Short paragraphs', 'One clear point', 'No private client details', 'A question at the end', 'Reply to the first comments'],
    YouTube:['Title says what the viewer gets', 'Thumbnail readable on a phone', 'Description with links', 'Captions checked', 'Playlist and end screen', 'Pinned comment'],
    Blog:['Clear headline', 'Headings every few paragraphs', 'Facts checked and sources linked', 'Page description written', 'Picture with alt text', 'Read once on a phone'],
    Instagram:['Vertical or square picture', 'Caption and hashtags added', 'Cover picked', 'Alt text added', 'Share to story', 'Reply to the first comments']
  };
  let checkFor = 'TikTok';
  async function checklists(el, again){
    const r = await items('cs_check'); if (failedAny(el, r)) return;
    const row = (r.data || []).find(x => x.data.platform === checkFor);
    const list = (row && row.data.items) || CHECKS[checkFor], ticked = (row && row.data.ticked) || [];
    el.innerHTML = card('Posting checklist', ticked.filter(t => list.includes(t)).length + ' of ' + list.length + ' done', '<div class="px-form">' + f('Platform', '<select id="l9CkP">' + PLATFORMS.map(p => opt(p, p, p === checkFor)).join('') + '</select>') + '</div>' +
      list.map((t, i) => '<div class="l9-row"><label class="l9-check"><input type="checkbox" data-ck="' + i + '"' + (ticked.includes(t) ? ' checked' : '') + '><span>' + esc(t) + '</span></label><button type="button" class="p-btn is-ghost" data-rmc="' + i + '">Remove</button></div>').join('') +
      '<form class="px-form" id="l9CkF" novalidate>' + f('New step', '<input type="text" id="l9CkT" maxlength="160">', 'px-wide') + '<button class="p-btn" type="submit">Add step</button><button type="button" class="p-btn is-ghost" id="l9CkReset">Clear the ticks</button></form><p class="p-empty" id="l9Msg" role="status"></p>');
    $('l9CkP').onchange = e => { checkFor = e.target.value; again(); };
    let now = { platform:checkFor, items:list.slice(), ticked:ticked.slice() }, id = row && row.id, chain = Promise.resolve();
    const save = redraw => { chain = chain.then(async () => { const s = await saveItem('cs_check', now, id); if (s.error) return say('l9Msg', errText(s, 'Couldn’t save. Try again.')); id = id || s.data.id; if (redraw) again(); }); };
    el.onchange = e => { const c = e.target.closest('[data-ck]'); if (!c) return; const t = now.items[+c.dataset.ck]; now = Object.assign({}, now, { ticked:c.checked ? now.ticked.concat(t) : now.ticked.filter(z => z !== t) }); save(true); };
    el.onclick = e => { const b = e.target.closest('[data-rmc]'); if (!b) return; now = Object.assign({}, now, { items:now.items.filter((_, i) => i !== +b.dataset.rmc) }); save(true); };
    $('l9CkF').addEventListener('submit', e => { e.preventDefault(); const t = $('l9CkT').value.trim(); if (!t || now.items.includes(t)) return say('l9Msg', 'Write a new step first.'); now = Object.assign({}, now, { items:now.items.concat(t) }); save(true); });
    $('l9CkReset').onclick = () => { now = Object.assign({}, now, { ticked:[] }); save(true); };
  }

  // ---------- performance log (kept on the posted calendar entry) ----------
  const NUMS = [['views', 'Views'], ['likes', 'Likes'], ['comments', 'Comments'], ['shares', 'Shares'], ['follows', 'New followers'], ['leads', 'Leads']];
  let logPost = '';
  async function results(el, again){
    const r = await items('cs_post'); if (failedAny(el, r)) return;
    const all = (r.data || []).slice().sort((a, b) => String(b.data.date).localeCompare(String(a.data.date)));
    const logged = all.filter(x => x.data.stats);
    const sum = (list, k) => list.reduce((t, x) => t + (+x.data.stats[k] || 0), 0);
    const best = logged.slice().sort((a, b) => (+b.data.stats.views || 0) - (+a.data.stats.views || 0))[0];
    const cur = all.find(x => String(x.id) === logPost);
    const fields = [...NUMS.map(([k, label]) => ({ k, label, type:'number' })), { k:'learned', label:'What you learned', type:'area', wide:true, max:1000 }];
    el.innerHTML = card('Log a post', '', all.length ? '<div class="px-form">' + f('Post', '<select id="l9LogP">' + opt('', 'Pick a post') + all.map(x => opt(x.id, fmtDay(x.data.date, { month:'short', day:'numeric' }) + ' · ' + x.data.platform + ' · ' + x.data.title, String(x.id) === logPost)).join('') + '</select>', 'px-wide') + '</div>' + (cur ? formHtml(fields, cur.data.stats, 'Save results') : '') : empty('Add posts to the calendar first.') + '<a class="p-btn" href="#studio/calendar">Open the calendar</a>') +
      (logged.length ? '<div class="p-tiles">' + NUMS.map(([k, label]) => tile(num(sum(logged, k)), label.toLowerCase())).join('') + '</div>' +
        card('By platform', '', table(['Platform', 'Posts', 'Average views', 'Leads'], PLATFORMS.map(p => [p, logged.filter(x => x.data.platform === p)]).filter(z => z[1].length).map(([p, list]) => tr([esc(p), num(list.length), num(Math.round(sum(list, 'views') / list.length)), num(sum(list, 'leads'))])))) +
        card('Logged posts', best ? 'Best: ' + best.data.title : '', table(['Post', ...NUMS.map(n => n[1])], logged.map(x => tr([esc(x.data.title) + '<br><small>' + esc(x.data.platform + ' · ' + day(x.data.date)) + '</small>' + (x.data.stats.learned ? '<br><small>' + lineBreaks(x.data.stats.learned) + '</small>' : ''), ...NUMS.map(([k]) => num(x.data.stats[k] || 0))])))) : '');
    if ($('l9LogP')) $('l9LogP').onchange = e => { logPost = e.target.value; again(); };
    if (cur && $('l9Form')) $('l9Form').addEventListener('submit', async e => {
      e.preventDefault(); say('l9Msg', 'Saving…');
      const s = await saveItem('cs_post', Object.assign({}, cur.data, { stats:readForm(fields), status:'posted' }), cur.id);
      if (s.error) return say('l9Msg', errText(s, 'Couldn’t save. Try again.'));
      logPost = ''; again();
    });
  }

  // ---------- brand kit ----------
  const HEX = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i;
  async function brand(el, again){
    const r = await items('cs_brand'); if (failedAny(el, r)) return;
    const row = (r.data || [])[0], d = Object.assign({ colors:[], fonts:'', voice:'', yes:'', no:'', logos:[] }, row && row.data);
    el.innerHTML = card('Colors', plural(d.colors.length, 'color'), '<div class="l9-swatches">' + d.colors.map((c, i) => '<figure><span class="l9-sw" data-c="' + esc(c.hex) + '"></span><figcaption><b>' + esc(c.name) + '</b><span dir="ltr">' + esc(c.hex) + '</span></figcaption><button type="button" class="p-btn is-ghost" data-rmc="' + i + '">Remove</button></figure>').join('') + '</div>' +
        '<form class="px-form" id="l9Col" novalidate>' + f('Color name', '<input type="text" id="l9CN" maxlength="40">') + f('Color', '<input type="color" id="l9CP" value="#e8703a">') + f('Hex code', '<input type="text" id="l9CH" maxlength="7" dir="ltr" value="#e8703a">') + '<button class="p-btn" type="submit">Add color</button></form>') +
      card('Logos', plural(d.logos.length, 'logo'), '<div class="l9-photos">' + d.logos.map((p, i) => '<figure><img data-path="' + esc(p.path) + '" alt="' + esc(p.name) + '"><figcaption>' + esc(p.name) + '</figcaption><button type="button" class="p-btn is-ghost" data-rml="' + i + '">Remove</button></figure>').join('') + '</div>' +
        '<div class="px-form">' + f('Add a logo picture', '<input type="file" id="l9Logo" accept="image/png,image/jpeg,image/webp">') + '</div>') +
      card('Fonts and voice', '', '<form class="px-form" id="l9Voice" novalidate>' + [['fonts', 'Fonts (headings, body, where to get them)', 3], ['voice', 'How we sound', 3], ['yes', 'Always do', 3], ['no', 'Never do', 3]].map(([k, label, n]) => f(label, '<textarea id="l9B_' + k + '" rows="' + n + '" maxlength="2000" dir="auto">' + esc(d[k]) + '</textarea>', 'px-wide')).join('') + '<button class="p-btn" type="submit">Save</button></form>') +
      '<p class="p-empty" id="l9Msg" role="status"></p>';
    el.querySelectorAll('.l9-sw').forEach(s => { s.style.background = s.dataset.c; });
    L.showPhotos(el);
    const save = async patch => { const s = await saveItem('cs_brand', Object.assign({}, d, patch), row && row.id); if (s.error) { say('l9Msg', errText(s, 'Couldn’t save. Try again.')); return false; } again(); return true; };
    $('l9CP').oninput = e => { $('l9CH').value = e.target.value; };
    $('l9CH').oninput = e => { const m = e.target.value.trim().match(HEX); if (m && m[1].length === 6) $('l9CP').value = '#' + m[1].toLowerCase(); };
    $('l9Col').addEventListener('submit', e => { e.preventDefault(); const m = $('l9CH').value.trim().match(HEX), name = $('l9CN').value.trim(); if (!m || !name) return say('l9Msg', 'Give the color a name and a hex code like #112233.'); save({ colors:d.colors.concat({ name, hex:'#' + m[1].toLowerCase() }) }); });
    $('l9Voice').addEventListener('submit', e => { e.preventDefault(); const patch = {}; ['fonts', 'voice', 'yes', 'no'].forEach(k => patch[k] = $('l9B_' + k).value.trim()); save(patch); });
    $('l9Logo').onchange = async e => { const file = e.target.files[0]; if (!file) return; say('l9Msg', 'Uploading…'); const up = await uploadLogo(file); if (up.error) return say('l9Msg', errText(up, 'Couldn’t upload. Try again.')); save({ logos:d.logos.concat({ path:up.path, name:file.name.slice(0, 80) }) }); };
    el.onclick = async e => {
      const c = e.target.closest('[data-rmc], [data-rml]'); if (!c) return;
      if (c.dataset.sure !== '1') { c.dataset.sure = '1'; c.textContent = 'Sure?'; return; }
      c.disabled = true;
      if (c.dataset.rmc != null) return save({ colors:d.colors.filter((_, i) => i !== +c.dataset.rmc) });
      const gone = d.logos[+c.dataset.rml];
      if (await save({ logos:d.logos.filter((_, i) => i !== +c.dataset.rml) })) await safe(db().storage.from('files').remove([gone.path]));
    };
  }
  // Logos keep their own file (and its see-through background), so they are not re-made as JPEG
  async function uploadLogo(file){
    if (file.size > 5 * 1048576 || !/^image\/(png|jpeg|webp)$/.test(file.type)) return { error:{ message:'Use a PNG, JPG or WebP picture under 5 MB.' } };
    const path = 'brand-kit/' + Date.now().toString(36) + '.' + file.type.split('/')[1];
    const x = await safe(db().storage.from('files').upload(path, file, { contentType:file.type, upsert:false }));
    return x.error ? x : { path };
  }

  const TABS = [['calendar', 'Calendar', calendar], ['ideas', 'Ideas', ideas], ['scripts', 'Scripts', scripts], ['animation', 'Animation', animation], ['captions', 'Captions', captions], ['checklists', 'Checklists', checklists], ['results', 'Results', results], ['brand', 'Brand kit', brand]];
  V.studio = { title:'Content studio', sec:'owner', async open(el, ok){
    await L.tabbed(el, ok, 'studio', TABS, 'Content studio', 'Plan, write and track your posts, your animation and your brand. Nothing is posted from here.', 'Content');
  }};
})();
