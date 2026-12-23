// Lane 2 batch 8, no database changes: a week plan for the team (#weekplan), postcard designs (#postcards), call openings
// by listing type on #fsbo, and owners with more than one property on #lists. Nothing here sends or saves anything.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner, isoDay, fmtDay, fmtTime, num, card, empty, failed, opt, f, table, zonedToUtc, ZONES } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const uid = () => (T().user || {}).id;
  const wrap = (name, after) => { const v = V[name]; if (!v) return; V[name] = Object.assign({}, v, { async open(el, ok){ await v.open.call(this, el, ok); if (!ok || ok()) await after(el, ok || (() => true)); } }); };
  const under = el => { const w = el.querySelector('.p-wrap'); if (!w) return null; const d = document.createElement('details'); d.className = 'p-card'; d.classList.add('l2z'); w.appendChild(d); return d; };
  function download(name, href){ const a = document.createElement('a'); a.href = href; a.download = name; document.body.appendChild(a); a.click(); a.remove(); }

  // ---------- week plan ----------
  const dayAdd = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return isoDay(x); };
  const monday = d => dayAdd(d, -((new Date(d + 'T12:00:00').getDay() + 6) % 7));
  V.weekplan = { title:'Week plan', sec:'everyone', async open(el, ok){
    const owner = isOwner();
    const body = PX.page(el, 'Work', 'Week plan', owner ? 'What is due for everyone this week, day by day, with the standing meetings.' : 'What you have due this week, day by day, with the team meetings.');
    const [t, m, p] = await Promise.all([safe(db().from('portal_tasks').select('id,title,due_on,status,assigned_to,done_at').order('due_on').limit(2000)),
      safe(db().from('portal_standing_meetings').select('title,at_time,weekdays,tz,minutes').order('at_time')), owner ? safe(db().from('members').select('user_id,name').eq('active', true).order('name')) : Promise.resolve({ data:[] })]);
    if (ok && !ok()) return;
    if (t.error) { body.innerHTML = failed(t.error); return; }
    const tasks = t.data || [], meets = m.data || [], people = p.data || [], names = new Map(people.map(x => [x.user_id, x.name]));
    let start = monday(isoDay(new Date())), who = '';
    const mine = x => !who || (who === 'me' ? !x.assigned_to || x.assigned_to === uid() : x.assigned_to === who);
    const item = x => '<a class="l2z-task" href="#tasks/' + x.id + '"><span dir="auto">' + (x.status === 'done' ? '<s>' + esc(x.title) + '</s>' : esc(x.title)) + '</span>' +
      (owner ? '<small dir="auto">' + (x.assigned_to && x.assigned_to !== uid() ? esc(names.get(x.assigned_to) || 'Someone') : 'You') + '</small>' : '') + '</a>';
    function draw(){
      const today = isoDay(new Date()), end = dayAdd(start, 6), list = tasks.filter(mine);
      const late = list.filter(x => x.status !== 'done' && x.due_on && x.due_on < today && x.due_on < start);
      const days = Array.from({ length:7 }, (_, i) => dayAdd(start, i));
      const week = list.filter(x => x.due_on && x.due_on >= start && x.due_on <= end);
      body.innerHTML = '<div class="px-tools"><button type="button" class="p-btn is-ghost" data-move="-7">Week before</button><button type="button" class="p-btn is-ghost" data-move="0">This week</button><button type="button" class="p-btn is-ghost" data-move="7">Week after</button>' +
        (owner && people.length ? '<select data-who aria-label="Person">' + opt('', 'Everyone', !who) + opt('me', 'You', who === 'me') + people.filter(x => x.user_id && x.user_id !== uid()).map(x => opt(x.user_id, x.name, who === x.user_id)).join('') + '</select>' : '') +
        '<a class="p-btn" href="#tasks">Add a task</a></div>' +
        '<p class="p-hint">' + esc(fmtDay(start, { month:'short', day:'numeric' }) + ' - ' + fmtDay(end, { month:'short', day:'numeric' })) + ' · ' + num(week.filter(x => x.status === 'done').length) + ' / ' + num(week.length) + ' <span>done</span></p>' +
        (late.length ? card('Late from earlier', num(late.length), late.slice(0, 50).map(item).join('')) : '') +
        '<div class="l2z-week">' + days.map(d => {
          const wd = new Date(d + 'T12:00:00').getDay();
          const ms = meets.filter(x => (x.weekdays || []).includes(wd)).map(x => { const zone = x.tz === 'Africa/Cairo' ? 'Cairo' : ((ZONES.find(z => z[0] === x.tz) || [, x.tz])[1]);
            return '<p class="l2z-meet"><b>' + esc(fmtTime(zonedToUtc(d, x.at_time.slice(0, 5), x.tz), x.tz)) + '</b> <small>' + esc(zone) + '</small><br><span dir="auto">' + esc(x.title) + '</span></p>'; });
          const ts = week.filter(x => x.due_on === d);
          return '<section class="l2z-day' + (d === today ? ' is-today' : '') + '"><h3>' + esc(fmtDay(d, { weekday:'short', month:'short', day:'numeric' })) + '</h3>' + ms.join('') + ts.map(item).join('') + (ms.length || ts.length ? '' : '<p class="p-hint">Nothing planned.</p>') + '</section>';
        }).join('') + '</div>';
    }
    draw();
    body.onclick = e => { const b = e.target.closest('[data-move]'); if (!b) return; start = +b.dataset.move ? dayAdd(start, +b.dataset.move) : monday(isoDay(new Date())); draw(); };
    body.onchange = e => { if (e.target.matches('[data-who]')) { who = e.target.value; draw(); } };
  } };

  // ---------- postcard designs (6 x 4 in at 300 dpi, drawn in the browser) ----------
  // the words go to US sellers, so they stay in English
  const CARDS = {
    land:{ name:'Vacant land', head:'Do you still want your land?', body:'I buy land in {town}. If you are tired of paying taxes on a lot you do not use, call or text me and I will tell you what I can pay. No agent fees and no cleanup.' },
    house:{ name:'House as it is', head:'Thinking of selling your house?', body:'I buy houses in {town} as they are. No repairs, no showings. Call or text me and we will talk about a price and a closing date that works for you.' },
    landlord:{ name:'Tired landlord', head:'Done being a landlord?', body:'I buy rentals in {town}, with or without tenants. If the repairs and late rent are wearing you out, call or text me for a straight answer.' },
    inherit:{ name:'Inherited property', head:'Inherited a property you did not plan on?', body:'I buy inherited homes and land in {town}. Take what you want and leave the rest. Call or text me when you are ready, with no pressure.' }
  };
  function paint(cv, c, v){
    const g = cv.getContext('2d'), W = cv.width;
    g.fillStyle = '#fbf8f2'; g.fillRect(0, 0, W, cv.height);
    g.fillStyle = '#1b1712'; g.fillRect(0, 0, W, 360);
    const lines = (text, size, weight, color, x, y, width, lh) => {
      g.font = weight + ' ' + size + 'px Arial, sans-serif'; g.fillStyle = color;
      let line = '';
      text.split(/\s+/).forEach(word => { const next = line ? line + ' ' + word : word; if (line && g.measureText(next).width > width) { g.fillText(line, x, y); y += lh; line = word; } else line = next; });
      g.fillText(line, x, y); return y + lh;
    };
    lines(c.head, 86, 'bold', '#ffffff', 100, c.head.length > 32 ? 155 : 215, W - 200, 106);
    lines(c.body.replace('{town}', v.town || 'your area'), 52, 'normal', '#1b1712', 100, 480, W - 200, 76);
    g.fillStyle = '#c2410c'; g.fillRect(100, 820, W - 200, 6);
    lines(v.phone || '(000) 000-0000', 110, 'bold', '#c2410c', 100, 950, W - 200, 120);
    lines([v.name, v.company].filter(Boolean).join(', ') || 'Your name', 48, 'bold', '#1b1712', 100, 1035, W - 200, 60);
    lines('To stop our mail, call or text the number above with your address.', 34, 'normal', '#5b544a', 100, 1140, W - 200, 44);
  }
  V.postcards = { title:'Postcard designs', sec:'owner', async open(el){
    const body = PX.page(el, 'Numbers', 'Postcard designs', 'Pick a design, add your name and number, and download a 6 by 4 inch picture for your print shop. Nothing is mailed from here.');
    let kept = {}; try { kept = JSON.parse(localStorage.getItem('l2PostcardMe') || '{}') || {}; } catch(e) {}
    body.innerHTML = '<div class="p-card l2z"><form class="px-form" novalidate>' + f('Design', '<select name="card">' + Object.keys(CARDS).map(k => opt(k, CARDS[k].name)).join('') + '</select>') +
      [['name', 'Your name'], ['company', 'Company (optional)'], ['phone', 'Phone'], ['town', 'Town or county']].map(x => f(x[1], '<input type="text" name="' + x[0] + '" maxlength="40" value="' + esc(kept[x[0]] || '') + '">')).join('') +
      '<div class="px-tools px-wide"><button type="submit" class="p-btn">Download picture</button><span class="p-hint" role="status"></span></div></form><canvas width="1800" height="1200" class="l2z-card" role="img" aria-label="Postcard preview"></canvas>' +
      '<p class="p-hint">Check your state’s rules and your printer’s bleed and address side before you order.</p></div>';
    const form = body.querySelector('form'), cv = body.querySelector('canvas');
    const vals = () => Object.fromEntries(['card', 'name', 'company', 'phone', 'town'].map(k => [k, form.elements[k].value.trim()]));
    const redraw = () => { const v = vals(); paint(cv, CARDS[v.card], v); try { localStorage.setItem('l2PostcardMe', JSON.stringify({ name:v.name, company:v.company, phone:v.phone, town:v.town })); } catch(e) {} };
    form.addEventListener('input', redraw); redraw();
    form.addEventListener('submit', e => { e.preventDefault(); redraw(); const v = vals(), msg = form.querySelector('[role=status]');
      if (!v.name || !v.phone) { msg.textContent = 'Add your name and phone first.'; return; }
      msg.textContent = ''; download('postcard-' + vals().card + '.png', cv.toDataURL('image/png')); });
  } };

  // ---------- FSBO call openings by listing type ----------
  const OPENINGS = [
    ['Just listed', 'Hi, is this the owner of the house on [street]? My name is [your name]. I saw you just put it up for sale yourself. I buy houses nearby, so I wanted to ask: what has you selling?'],
    ['Listed for a while', 'Hi, this is [your name]. I am calling about [street]. I noticed it has been up for a little while. How has it been going so far?'],
    ['Price just dropped', 'Hi, this is [your name]. I saw the new price on [street]. Is there a date you need it sold by?'],
    ['Yard sign', 'Hi, this is [your name]. I drove past your sign on [street]. Could you tell me a bit about the house and why you are selling?'],
    ['Empty or inherited house', 'Hi, this is [your name]. I am calling about the house on [street]. It looks like nobody is living there right now. Have you thought about what you would like to do with it?'],
    ['Land for sale', 'Hi, this is [your name]. I am calling about your land on [street]. I buy lots in that area. How long have you had it, and what has you selling now?']
  ];
  wrap('fsbo', async el => {
    const host = under(el); if (!host) return;
    host.innerHTML = '<summary>Call openings by listing type</summary><p class="p-hint">Say who you are and why you are calling, then listen. If they ask you to stop calling, log Do not call.</p>' +
      OPENINGS.map(o => '<h3>' + o[0] + '</h3><p class="l2z-say" lang="en" dir="ltr">' + esc(o[1]) + '</p>').join('');
  });

  // ---------- owners with more than one property ----------
  const ownerKey = n => String(n || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const cell = v => { v = v == null ? '' : String(v); if (/^[=@+\-\t\r]/.test(v)) v = "'" + v; return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  wrap('lists', async (el, ok) => {
    if (!isOwner()) return;
    const host = under(el); if (!host) return;
    host.innerHTML = '<summary>Owners with more than one property</summary><div data-out></div>';
    let done = false, found = [];
    host.addEventListener('toggle', async () => {
      if (!host.open || done) return; done = true;
      const out = host.querySelector('[data-out]'); out.innerHTML = '<p class="p-hint">Counting…</p>';
      let rows = [], bad = false;
      for (let from = 0; from < 30000; from += 1000) {
        const x = await safe(db().from('lead_records').select('owner_name,address,city,state,zip,dnc').order('id').range(from, from + 999));
        if (x.error) { bad = true; break; }
        rows = rows.concat(x.data || []);
        if (!x.data || x.data.length < 1000) break;
      }
      if (!ok()) return;
      if (bad) { done = false; out.innerHTML = empty('Couldn’t load the report.'); return; }
      const by = new Map();
      rows.forEach(x => {
        const k = ownerKey(x.owner_name), a = ownerKey(x.address + ' ' + String(x.zip || '').slice(0, 5));
        if (!k || !x.address || /^(unknown|owner|current owner|n a)$/.test(k)) return;
        const o = by.get(k) || { name:x.owner_name, homes:new Map() }; if (!o.homes.has(a)) o.homes.set(a, x); by.set(k, o);
      });
      found = [...by.values()].filter(o => o.homes.size > 1).sort((a, b) => b.homes.size - a.homes.size);
      out.innerHTML = found.length ? '<p class="p-hint">Matched by owner name, so check two people do not share it. Many properties often means a landlord or an investor.</p>' +
        table(['Owner', 'Properties'], found.slice(0, 100).map(o => '<tr><td dir="auto">' + esc(o.name) + '</td><td>' + num(o.homes.size) + '</td></tr>')) +
        '<div class="px-tools"><button type="button" class="p-btn is-ghost" data-own>Download all</button></div>' : empty('No owner appears with two properties.');
    });
    host.addEventListener('click', e => {
      if (!e.target.closest('[data-own]')) return;
      const lines = [['Owner name', 'Properties', 'Property address', 'City', 'State', 'ZIP', 'Do not call']];
      found.forEach(o => o.homes.forEach(x => lines.push([o.name, o.homes.size, x.address, x.city, x.state, x.zip, x.dnc ? 'yes' : ''])));
      const url = URL.createObjectURL(new Blob(['﻿' + lines.map(r => r.map(cell).join(',')).join('\r\n')], { type:'text/csv' }));
      download('owners-with-several-properties.csv', url); setTimeout(() => URL.revokeObjectURL(url), 5000);
    });
  });
})();
