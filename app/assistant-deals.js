// Atlas deal helpers (Dec 18-19 2026). Amr only, plugged into assistant-helpers2.js after the other helper files.
//   Deal finder (new): today's FSBO hunt links he opens himself, then the listings he pastes go to the FSBO calls page (#fsbo) on Confirm.
//   Buyers, Offer letter, Call notes and Market get upgrades: a pasted deal, numbers pasted from the calculator, a call
//   recording, and a ZIP code snapshot. The Worker side is lib/helpers-deal.js in portal-backups.
//   Nothing here sends, posts or calls. Saving a call list or changing a deal waits for Confirm.
(function(){
  'use strict';
  const X = window.AtlasHelpers2; if (!X) return;
  let A = null, C = null, H = null;
  const S = { edits:{}, pick:null };
  const e = s => C.esc(s), t = s => C.tr(s);
  const out = id => H.out[id] || null;
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo' }).format(new Date());
  const STAGES = ['New', 'Talking', 'Offer sent', 'Under contract', 'Marketing', 'Dead'];
  const CL_MI = [['detroit', 'Detroit'], ['annarbor', 'Ann Arbor'], ['grandrapids', 'Grand Rapids'], ['lansing', 'Lansing'], ['flint', 'Flint'],
    ['saginaw', 'Saginaw, Midland, Bay City'], ['kalamazoo', 'Kalamazoo'], ['battlecreek', 'Battle Creek'], ['jxn', 'Jackson'], ['muskegon', 'Muskegon'],
    ['holland', 'Holland'], ['monroemi', 'Monroe'], ['porthuron', 'Port Huron'], ['centralmich', 'Central Michigan'], ['swmi', 'Southwest Michigan'],
    ['thumb', 'The Thumb'], ['nmi', 'Northern Michigan'], ['up', 'Upper Peninsula']];
  const HOSTS = /(^|\.)(craigslist\.org|zillow\.com|forsalebyowner\.com|fsbo\.com)$/;

  // ---------- plug in
  const g = X.GROUPS.find(x => x[0] === 're');
  if (g && !g[2].some(x => x[0] === 'fsbo')) g[2].splice(1, 0, ['fsbo', 'Find deals']);
  Object.assign(X.LAB, { fsbo:'Deal finder' });
  const base = { init:X.init, submit:X.submit, click:X.click, confirm:X.confirm, settingsHtml:X.settingsHtml, settingsBody:X.settingsBody, input:X.input, textFor:X.textFor || (() => '') };
  const prev = { buyersExtra:X.extra.buyers, offerView:X.views.offer, buyersView:X.views.buyers };
  X.init = function(api){ base.init(api); A = api; C = api.C; H = api.H; };
  X.input = function(el){ if (el.dataset.hxWkeep) { S.edits[el.dataset.hxWkeep] = el.value; return; } return base.input(el); };
  X.textFor = key => key === 'crm:callnotes' ? ((out('callnotes') || {}).crm_note || '') : base.textFor(key);

  // ---------- small pieces
  const btn = (k, v, label, cls) => A.b('data-hx-w' + k + '="' + e(v) + '"', label, cls || 'as-link');
  const kept = k => e(S.edits[k] || '');
  const area = (name, rows, max, id, ph, req) => '<textarea name="' + name + '" rows="' + rows + '" maxlength="' + max + '" data-hx-wkeep="' + id + '"' + (ph ? ' placeholder="' + e(t(ph)) + '"' : '') + (req ? ' required' : '') + '>' + kept(id) + '</textarea>';
  const inp = (name, type, extra) => '<input class="am-in" name="' + name + '" type="' + (type || 'text') + '" ' + (extra || '') + '>';
  const sel = (name, opts, cur) => '<select class="as-sel" name="' + name + '">' + opts.map(o => '<option value="' + e(o[0]) + '"' + (String(cur == null ? '' : cur) === String(o[0]) ? ' selected' : '') + '>' + e(t(o[1])) + '</option>').join('') + '</select>';
  const confirmHere = ref => H.confirm && H.confirm.kind === 'hdeal' && H.confirm.ref === ref ? A.confirmBox() : '';
  const money = n => '$' + Math.round(n).toLocaleString('en-US');
  const phone = d => d && d.length === 10 ? '(' + d.slice(0, 3) + ') ' + d.slice(3, 6) + '-' + d.slice(6) : '';
  const huntUrl = u => { try { const x = new URL(u); return x.protocol === 'https:' && HOSTS.test(x.hostname) ? x.href : ''; } catch (_) { return ''; } };
  const listUrl = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) && HOSTS.test(x.hostname) ? x.href : ''; } catch (_) { return ''; } };
  function boardDeals(){
    if (!out('board') && !S.boardAsked) { S.boardAsked = true; A.call('/helper', { id:'board', input:{} }).then(x => { H.out.board = x; A.redraw(); }).catch(() => {}); }
    return ((out('board') && out('board').columns) || []).flatMap(c => c.deals).filter(d => d.stage !== 'Closed' && d.stage !== 'Dead');
  }

  // ---------- Deal finder
  X.views.fsbo = () => A.hint('Craigslist, Zillow and the other big for-sale-by-owner sites don\'t allow automated reading, so Atlas gives you today\'s links and you open them. Paste or share the listings you like here: Atlas reads each one, checks your lists for repeats and your Do Not Call list, scores them, and adds the ones you tick to your FSBO calls page when you press Confirm. A fresh set of links comes every morning (Settings).') +
    '<div class="as-itm">' + btn('hunt', '1', 'Show today\'s links', 'as-btn') + '</div>' +
    '<form class="as-add as-iform" data-h-form="w:fsbo">' + A.field('Paste listings (one or many)', area('text', 9, 30000, 'w-fsbo-text', '3 bed ranch, must sell, $64,900, 1420 Maple St, Flint MI 48503, call 810…', true)) + A.go('Read the listings', 'fsbo') + '</form>' +
    A.resultBox('fsbo') + A.recent('fsbo', 3);
  X.extra.fsbo = r => {
    if (r.links) return '<div class="am-reph"><b translate="no">' + e(r.title) + '</b>' + A.copyBtn('out:fsbo') + '</div><ul class="am-list">' + r.links.map(l => huntUrl(l.url) ? '<li><a href="' + e(huntUrl(l.url)) + '" target="_blank" rel="noopener noreferrer" translate="no">' + e(l.label) + '</a></li>' : '').join('') + '</ul>' +
      '<p class="am-hint">' + e(t(r.note || '')) + '</p>';
    if (r.saved != null) return A.pre(r.body) + (r.saved ? '<p class="am-code"><a href="/app/#fsbo">' + e(t('Open FSBO calls')) + '</a></p>' : '');
    const rows = r.rows || [];
    if (!rows.length) return A.pre(r.body);
    return '<form class="as-add as-iform" data-h-form="w:fsbosave"><p class="am-hint"><b>' + e(t('Tick the ones to call.')) + '</b> ' + e(r.callable + ' ' + t('new numbers you can call.')) + '</p><ul class="am-list">' + rows.map((x, i) => {
      const can = !!x.phone && !x.dnc, u = listUrl(x.url);
      return '<li><label class="am-chk"><input type="checkbox" name="pick" value="' + i + '"' + (can && !x.dup ? ' checked' : '') + (can ? '' : ' disabled') + '> <b translate="no">' + e(x.title || x.address || [x.city, x.zip].filter(Boolean).join(' ') || t('Listing')) + '</b></label>' +
        '<p class="am-hint" translate="no">' + e([x.price ? money(x.price) : '', phone(x.phone), [x.address, x.city, x.zip].filter(Boolean).join(', '), t('score') + ' ' + x.score].filter(Boolean).join(' · ')) + (u ? ' · <a href="' + e(u) + '" target="_blank" rel="noopener noreferrer">' + e(t('Listing')) + '</a>' : '') + '</p>' +
        (x.notes && x.notes.length ? '<p class="' + (x.dnc ? 'am-need' : 'am-hint') + '">' + e(x.notes.join(' ')) + '</p>' : '') + '</li>';
    }).join('') + '</ul>' +
      '<p class="am-hint">' + e(t(r.rules || '')) + '</p>' + (r.zips_missing ? '<p class="am-hint">' + e(t('ZIP market numbers aren\'t loaded yet, so prices weren\'t compared.')) + '</p>' : '') +
      '<div class="as-addrow"><button type="submit" class="as-btn">' + e(t('Add to FSBO calls')) + '</button></div></form>' + confirmHere('fsbo');
  };

  // ---------- Buyers: also from a pasted deal
  X.views.buyers = () => prev.buyersView() + '<form class="as-add as-iform" data-h-form="w:buyerstext">' + A.field('Or paste the deal as you\'d say it', area('text', 3, 3000, 'w-buyers-text', '5 acres in Lapeer County, MI, $28,000', true)) + A.go('Find buyers', 'buyers') + '</form>' +
    '<p class="am-hint">' + e(t('Atlas also rings the bell when buyers fit a deal that is new or changed in your Deal CRM (Settings).')) + '</p>';
  X.extra.buyers = r => (r.read_from_text ? '<p class="am-hint">' + e(t('Read from your words') + ': ' + [r.read_from_text.kind, r.read_from_text.county && r.read_from_text.county + ' County', r.read_from_text.state, r.read_from_text.price ? money(r.read_from_text.price) : ''].filter(Boolean).join(', ')) + '</p>' : '') + prev.buyersExtra(r);

  // ---------- Offer: from the calculator's numbers
  X.views.offer = () => '<form class="as-add as-iform" data-h-form="w:offercalc"><b class="am-hint">' + e(t('Quick: paste from your calculator')) + '</b>' +
    '<p class="am-hint">' + e(t('Paste the result from your Land or House calculator (it needs the Max offer line). Atlas opens a little under your max, shows you where to aim and when to walk away (only to you), and writes the letter. You can add a second, monthly-payment option.')) + '</p>' +
    A.field('Calculator result', area('calc', 6, 6000, 'w-offer-calc', 'Value from comps: $52,000\nMax offer: $26,000', true)) +
    A.field('Property type', sel('type', [['land', 'Land'], ['house', 'House']])) + A.field('Seller name', inp('seller', 'text', 'maxlength="80"')) + A.field('Property (address or APN)', inp('property', 'text', 'maxlength="200" required')) +
    A.field('Offer price (blank: Atlas picks the opening)', inp('price', 'number', 'min="1" step="1"')) + A.field('Close in (days)', inp('close_days', 'number', 'min="0" max="365" value="30"')) +
    '<fieldset class="ah-terms"><legend>' + e(t('Second option on terms (optional)')) + '</legend>' + A.field('Price on terms', inp('terms_price', 'number', 'min="0" step="1"')) + A.field('Down payment', inp('terms_down', 'number', 'min="0" step="1"')) +
    A.field('Interest rate (%)', inp('terms_rate', 'number', 'min="0" max="30" step="0.01"')) + A.field('Months', inp('terms_months', 'number', 'min="1" max="600"')) + '</fieldset>' +
    A.go('Build the offer', 'offer') + '</form><details class="ah-more"><summary>' + e(t('Or type every number yourself')) + '</summary>' + prev.offerView() + '</details>';

  // ---------- Call notes: a recording, motivation and a note for the CRM
  X.views.callnotes = () => {
    const deals = boardDeals(), r = out('callnotes');
    let apply = '';
    if (r && r.proposed) {
      apply = '<form class="as-add as-iform" data-h-form="z:callapply"><b class="am-hint">' + e(t('Save to a deal')) + '</b>' +
        A.field('Deal', sel('deal_id', [['', 'Pick a deal']].concat(deals.map(d => [d.id, d.label + ' (' + d.stage + ')'])), r.deal_id || S.pick || '')) + A.field('Stage', sel('stage', STAGES.map(x => [x, x]), r.proposed.stage)) +
        A.field('Call back on', '<input class="am-in" type="date" name="follow_up" min="' + today() + '" value="' + e(r.proposed.follow_up) + '">') + '<div class="as-addrow"><button type="submit" class="as-btn">' + e(t('Save to the deal')) + '</button></div></form>' +
        (H.confirm && H.confirm.kind === 'h3' && H.confirm.ref === 'callnotes' ? A.confirmBox() : '');
    }
    return A.hint('Type or paste what happened on the call, or upload the recording. Atlas writes the summary, why they might sell, how motivated they sound, the next step and the call-back date, then saves the stage and date to the deal when you press Confirm.') +
      '<form class="as-add as-iform" data-h-form="w:callnotes">' + A.field('Deal (optional)', sel('deal_id', [['', 'No deal yet']].concat(deals.map(d => [d.id, d.label + ' (' + d.stage + ')'])), S.pick || '')) +
      A.field('What happened on the call', area('notes', 6, 6000, 'w-call-notes', 'Inherited it, lives in Ohio, wants it gone before winter, asked $30k…')) +
      A.field('Or the recording (optional)', '<input type="file" name="file" accept="audio/*,video/mp4,video/webm,.m4a,.mp3,.wav,.ogg,.webm,.mp4">') + A.go('Read the call', 'callnotes') + '</form>' +
      A.resultBox('callnotes') + apply + A.recent('callnotes', 3);
  };
  X.extra.callnotes = r => r.saved ? A.pre(r.body) : '<div class="am-reph"><b translate="no">' + e(r.title || '') + '</b>' + A.copyBtn('out:callnotes') + '</div>' + A.pre(r.body || '') +
    (r.crm_note ? '<div class="am-card"><div class="am-reph"><b>' + e(t('Note for the Deal CRM')) + '</b>' + A.b('data-h-copy="crm:callnotes"', 'Copy', 'as-link') + '</div>' + A.pre(r.crm_note) + '<p class="am-hint">' + e(t(r.crm_tip || '')) + '</p></div>' : '');

  // ---------- Market: a ZIP code snapshot, or the area watch
  X.views.market = () => A.hint('Type a ZIP code for its numbers from the free Realtor.com and Zillow research files (updated monthly, each with its month), or a market name for this week\'s news. The weekly watch also runs on its own (Settings).') +
    '<form class="as-add as-iform" data-h-form="w:marketzip">' + A.field('ZIP code', inp('zip', 'text', 'inputmode="numeric" pattern="\\d{5}" maxlength="5" required placeholder="48503"')) + A.go('Show the ZIP numbers', 'market') + '</form>' +
    '<form class="as-add as-iform" data-h-form="w:marketarea">' + A.field('Or a market', inp('area', 'text', 'maxlength="80" placeholder="Michigan"')) + A.go('Check the market', 'market') + '</form>' + A.resultBox('market') + A.recent('market', 3);
  const prevMarket = X.extra.market;
  X.extra.market = r => r.lines && r.lines.length ? '<div class="am-reph"><b translate="no">' + e(r.title) + '</b>' + A.copyBtn('out:market') + '</div><div class="am-tw"><table class="am-tb"><tbody>' +
    r.lines.map(l => '<tr><th>' + e(t(l.label)) + '</th><td translate="no">' + e(l.value) + '</td><td class="am-hint" translate="no">' + e(l.src) + '</td></tr>').join('') + '</tbody></table></div>' +
    ((r.read || []).length ? '<ul class="am-steps">' + r.read.map(x => '<li>' + e(t(x)) + '</li>').join('') + '</ul>' : '') + '<p class="am-hint">' + e(t('Sources: Realtor.com Economic Research and Zillow Research, both free public files.')) + '</p>'
    : (prevMarket ? prevMarket(r) : A.pre(r.body || ''));

  // ---------- forms
  X.submit = async function(id, fd, val){
    if (!/^w:/.test(id)) return base.submit(id, fd, val);
    switch (id.slice(2)) {
      case 'fsbo': return A.run('fsbo', { text:String(fd.get('text') || '') });
      case 'fsbosave': {
        const r = out('fsbo'), pick = fd.getAll('pick').map(Number), rows = pick.map(i => r && r.rows[i]).filter(x => x && x.phone && !x.dnc);
        if (!rows.length) { H.note = t('Tick at least one listing with a phone number.'); return A.redraw(); }
        H.confirm = { kind:'hdeal', ref:'fsbo', id:'fsbo', input:{ save:true, rows }, head:'Add these sellers to FSBO calls?', lines:[rows.length + ' ' + t(rows.length === 1 ? 'seller' : 'sellers') + ': ' + rows.map(x => x.address || x.city || phone(x.phone)).slice(0, 5).join('; ') + (rows.length > 5 ? '…' : ''), t('Numbers already there or on your Do Not Call list are left out again when it saves.')] };
        return A.redraw();
      }
      case 'buyerstext': return A.run('buyers', { text:val('text') });
      case 'offercalc': {
        const o = { calc:String(fd.get('calc') || ''), type:val('type'), seller:val('seller'), property:val('property'), close_days:val('close_days'), inspect_days:10, costs:true, as_is:true, financing:'cash' };
        for (const k of ['price', 'terms_price', 'terms_down', 'terms_rate', 'terms_months']) if (val(k)) o[k] = +val(k);
        return A.run('offer', o);
      }
      case 'callnotes': {
        S.pick = val('deal_id');
        const file = fd.get('file'); let notes = String(fd.get('notes') || '').trim();
        if (file && file.size) {
          if (file.size > 25e6) { H.err.callnotes = t('Recordings can be 25 MB at most. Type the notes instead, or send a shorter file.'); return A.redraw(); }
          H.busy.callnotes = true; H.err.callnotes = ''; H.note = t('Writing down the call…'); A.redraw();
          try { const tr = await A.call('/helpers/transcribe', file, true, { 'Content-Type':'application/octet-stream', 'x-file-name':encodeURIComponent(file.name || 'call.mp3'), 'x-file-type':file.type || 'audio/mpeg' }); notes = ((notes ? notes + '\n\n' : '') + (tr.text || '')).trim(); }
          catch (er) { H.busy.callnotes = false; H.note = ''; H.err.callnotes = er.message; return A.redraw(); }
          H.busy.callnotes = false; H.note = '';
        }
        if (notes.length < 15) { H.err.callnotes = t('Type or say what happened on the call.'); return A.redraw(); }
        return A.run('callnotes', { notes, deal_id:S.pick || undefined });
      }
      case 'marketzip': return A.run('market', { zip:val('zip') });
      case 'marketarea': return A.run('market', { area:val('area') });
    }
    return false;
  };

  // ---------- buttons
  X.click = async function(k, v, el){
    if (!/^hxW/.test(k)) return base.click(k, v, el);
    if (k === 'hxWhunt') return A.run('fsbo', {});
  };

  // ---------- Confirm
  X.confirm = async function(c){
    if (c.kind !== 'hdeal') return base.confirm(c);
    const r = await A.call('/helper', { id:c.id, input:Object.assign({}, c.input, { confirmed:true }) });
    H.out[c.id] = r;
    if (c.id === 'fsbo' && r.saved) S.edits['w-fsbo-text'] = '';
    A.loadDrafts();
  };

  // ---------- settings
  X.settingsHtml = s => {
    const chk = (n, v, label) => '<label class="am-chk"><input type="checkbox" name="' + n + '"' + (v ? ' checked' : '') + '> ' + e(t(label)) + '</label>';
    const on = Array.isArray(s.fsbo_areas) && s.fsbo_areas.length ? s.fsbo_areas : CL_MI.map(x => x[0]);
    return base.settingsHtml(s) + '<h3 class="am-hint"><b>' + e(t('Deal finder and buyers')) + '</b></h3>' +
      chk('fsbo_on', s.fsbo_on !== false, 'Morning FSBO hunt links') + A.field('Hunt time (Cairo)', '<input class="am-in" type="time" name="fsbo_time" value="' + e(s.fsbo_time || '15:20') + '">') +
      '<p class="am-hint">' + e(t('Michigan areas to cycle through')) + '</p><div class="as-itm">' + CL_MI.map(x => '<label class="am-chk"><input type="checkbox" name="fsbo_area" value="' + x[0] + '"' + (on.includes(x[0]) ? ' checked' : '') + '> ' + e(x[1]) + '</label>').join('') + '</div>' +
      chk('buyerflag_on', s.buyerflag_on !== false, 'Bell when buyers fit a new or changed deal');
  };
  X.settingsBody = (fd, val, body) => {
    base.settingsBody(fd, val, body);
    body.fsbo_on = !!fd.get('fsbo_on'); body.buyerflag_on = !!fd.get('buyerflag_on');
    if (val('fsbo_time')) body.fsbo_time = val('fsbo_time');
    const a = fd.getAll('fsbo_area'); if (a.length) body.fsbo_areas = a;
  };
})();
