// Lane 5 batch 10, owner only: #mailpreview (how an email looks in light and dark mail apps) and #helpdrafts (a draft
// help article for every page that has none, hidden until Amr reviews and publishes it in the Help center).
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, safe, esc, card, opt, f, empty, failed, plural } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const toast = t => { if (T().toast) T().toast(t); };

  // ---------- remember what each page says about itself, for the drafts ----------
  const KEY = 'l5.pagesubs';
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch(e) { return {}; } };
  const pageNow = () => location.hash.slice(1).split('/')[0];
  function note(){
    if (T().role !== 'owner') return;
    const p = pageNow(), view = document.getElementById('pView');
    if (!p || p === 'help' || !view || view.hidden) return;
    const sub = view.querySelector('.p-hero p');
    if (!sub) return;
    const all = read();
    all[p] = { sub:sub.textContent.trim().slice(0, 390), cards:[...view.querySelectorAll('.p-card-head h2')].map(h => h.textContent.trim()).filter(Boolean).slice(0, 8), ar:!!(window.AppLang && window.AppLang.lang === 'ar') };
    try { localStorage.setItem(KEY, JSON.stringify(all)); } catch(e) {}
  }
  let timer = null;
  window.addEventListener('hashchange', () => { clearTimeout(timer); timer = setTimeout(note, 2500); });
  document.addEventListener('talents-signed-in', () => { clearTimeout(timer); timer = setTimeout(note, 3000); });

  function menuPages(){
    const out = new Map();
    document.querySelectorAll('#drawer a.mi[href^="#"]').forEach(a => {
      const p = a.getAttribute('href').slice(1).split('/')[0];
      if (/^[a-z0-9-]{2,50}$/.test(p) && p !== 'help' && !out.has(p)) out.set(p, { title:[...a.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim() || p, owner:a.dataset.sec === 'owner' });
    });
    return out;
  }
  function draft(p, m){
    const seen = read()[p], info = seen && !seen.ar ? seen : null;
    return { slug:'page-' + p, area:'Page guides', title:m.title.slice(0, 150).padEnd(2, ' '), summary:(info && info.sub) || '', pages:[p], owner_only:m.owner, published:false, sort:500,
      body:'## What it is for\n\n' + ((info && info.sub) || 'Write one or two lines about this page.') + '\n\n## On this page\n\n' + (info && info.cards.length ? info.cards.map(c => '- ' + c).join('\n') : '- List the main things here.') + '\n\n## How to use it\n\n1. Open [' + m.title.replace(/[\[\]()]/g, '') + '](#' + p + ').\n2. Write the steps.' };
  }

  V.helpdrafts = { title:'Help drafts', sec:'owner', async open(el, ok){
    const body = PX.page(el, 'Site', 'Help drafts', 'Pages that have no help article yet. A draft stays hidden from the team until you edit it and publish it in the Help center. Open a page once first and the draft picks up its description.');
    let missing = [], drafts = [];
    async function load(){
      const r = await safe(db().from('help_articles').select('slug,title,pages,published'));
      if (!ok()) return;
      if (r.error) { body.innerHTML = failed(r.error); return; }
      const covered = new Set((r.data || []).flatMap(a => a.pages || [])), slugs = new Set((r.data || []).map(a => a.slug));
      missing = [...menuPages()].filter(([p]) => !covered.has(p) && !slugs.has('page-' + p));
      drafts = (r.data || []).filter(a => !a.published);
      const seen = read();
      body.innerHTML =
        card('Waiting for your review', plural(drafts.length, 'draft'), drafts.length ? drafts.slice(0, 100).map(a => '<div class="p-row"><a href="#help/' + esc(a.slug) + '">' + esc(a.title) + '</a></div>').join('') : empty('No drafts waiting.')) +
        card('Pages without an article', plural(missing.length, 'page'), missing.length ? '<p><button type="button" class="p-btn" data-all>Draft the next 20</button></p>' +
          missing.map(([p, m]) => '<div class="p-row"><span style="min-width:0;overflow-wrap:anywhere"><b>' + esc(m.title) + '</b><br><small>' + (seen[p] && !seen[p].ar ? 'Has a description' : 'Not opened yet') + '</small></span><button type="button" class="p-btn is-ghost" data-one="' + esc(p) + '">Draft</button></div>').join('') : empty('Every page in the menu has an article.'));
    }
    body.addEventListener('click', async e => {
      const one = e.target.closest('[data-one]'), all = e.target.closest('[data-all]');
      if (!one && !all) return;
      (one || all).disabled = true;
      const list = (all ? missing.slice(0, 20) : missing.filter(([p]) => p === one.dataset.one)).map(([p, m]) => draft(p, m));
      const r = await safe(db().from('help_articles').insert(list));
      if (r.error) { (one || all).disabled = false; return toast('Couldn’t save the draft. Try again.'); }
      load();
    });
    await load();
  }};

  // ---------- email preview ----------
  const STOP = '\n\nIf you would rather not get these, reply "stop" and I will take you off the list.';
  const wrap = (subject, html, dark) => '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;padding:16px;font:15px/1.5 Arial,sans-serif;overflow-wrap:anywhere;background:' + (dark ? '#1f1f1f;color:#e8e8e8' : '#ffffff;color:#202124') + '"><p dir="auto" style="font-size:18px;font-weight:bold;margin:0 0 12px">' + esc(subject) + '</p><div dir="auto">' + html + '</div>';
  const textHtml = s => esc(s).replace(/\n/g, '<br>');
  const VIEWS = [['light', 'Light'], ['dark', 'Dark, colours kept'], ['flip', 'Dark, colours flipped']];

  V.mailpreview = { title:'Email preview', sec:'owner', async open(el, ok){
    const body = PX.page(el, 'Site', 'Email preview', 'See a template before you send it, on a phone or a computer. These are close copies: each mail app draws dark mode in its own way, and pictures from other websites are not loaded here.');
    const [c, t, o] = await Promise.all([safe(db().from('mail_campaigns').select('name,steps')), safe(db().from('team_mail_templates').select('name,subject,body')), safe(db().from('outreach_templates').select('title,subject,body,channel'))]);
    if (!ok()) return;
    const list = [];
    (c.data || []).forEach(x => (x.steps || []).forEach(s => list.push({ name:x.name + ' · day ' + s.day, subject:s.subject, body:s.body + STOP })));
    (t.data || []).forEach(x => list.push({ name:x.name, subject:x.subject, body:x.body }));
    (o.data || []).filter(x => !x.channel || /mail/i.test(x.channel)).forEach(x => list.push({ name:x.title, subject:x.subject, body:x.body }));
    body.innerHTML = card('What to show', '', '<div class="px-form">' +
      f('Template', '<select id="l5Tpl">' + opt('', 'Paste my own', true) + list.map((x, i) => opt(String(i), x.name || 'Untitled')).join('') + '</select>') +
      f('Width', '<select id="l5Wide">' + opt('360', 'Phone', true) + opt('640', 'Computer') + '</select>') +
      f('Subject', '<input type="text" id="l5Sub" maxlength="200">') + f('Email text or HTML', '<textarea id="l5Body" rows="6" maxlength="100000"></textarea>', 'px-wide') + '</div>') +
      VIEWS.map(([k, n]) => card(n, '', '<div style="overflow:auto"><iframe data-v="' + k + '" sandbox="" title="' + esc(n) + '" style="display:block;border:1px solid var(--p-line2,#ccc);height:380px;max-width:100%;' + (k === 'flip' ? 'filter:invert(1) hue-rotate(180deg);' : '') + '"></iframe></div>')).join('');
    const $ = id => body.querySelector('#' + id);
    function draw(){
      const raw = $('l5Body').value, html = /<[a-z!][\s\S]*>/i.test(raw) ? raw : textHtml(raw);
      body.querySelectorAll('iframe[data-v]').forEach(fr => { fr.style.width = $('l5Wide').value + 'px'; fr.srcdoc = wrap($('l5Sub').value, html, fr.dataset.v === 'dark'); });
    }
    let wait = null;
    body.addEventListener('input', () => { clearTimeout(wait); wait = setTimeout(draw, 300); });
    body.addEventListener('change', e => { if (e.target.id === 'l5Tpl') { const x = list[e.target.value]; $('l5Sub').value = (x && x.subject) || ''; $('l5Body').value = (x && x.body) || ''; } draw(); });
    draw();
  }};
})();
