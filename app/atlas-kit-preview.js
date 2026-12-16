// Preview only: runs the real Atlas page code on sample data. Nothing is read from or written to the portal.
(function(){
  const P = new URLSearchParams(location.search);
  if (P.get('frame')) { // phone-sized frame around the same page
    document.body.style.cssText = 'margin:0;background:#222;display:flex;gap:16px;padding:12px';
    document.body.innerHTML = '<iframe style="width:390px;height:844px;border:0;background:#000" src="?look=' + (P.get('look') || 'holo') + '&tab=' + (P.get('tab') || '') + '"></iframe>';
    return;
  }
  try { localStorage.setItem('as-look', P.get('look') === 'stealth' ? 'stealth' : 'holo'); } catch (_) {}
  const now = new Date().toISOString();
  const DATA = {
    assistant_templates:[{ id:'t1', title:'Morning plan', prompt:'Plan my day from my tasks and calendar', sort:0, uses:6, last_used:now }, { id:'t2', title:'Week review', prompt:'What did I finish this week and what slipped?', sort:1, uses:2, last_used:null }],
    portal_tasks:[{ id:5, title:'Write lesson 4 script', due_on:'2026-12-17', status:'open', done_at:null }, { id:6, title:'Call the title company', due_on:'2026-12-18', status:'open', done_at:null }],
    me_focus_log:[{ minutes:25, started_at:now, ended_at:now, label:'Calls' }, { minutes:50, started_at:now, ended_at:now, label:'Lesson 3 edit' }],
    me_contacts:[{ id:'c1', name:'Linda Moore', company:'Moore Land', role:'Seller', last_talked:'2026-12-01', next_step:'Call back about the price', next_due:'2026-12-10', notes:'Wants out fast', link:'' },
      { id:'c2', name:'Omar Saleh', company:'', role:'Investor', last_talked:'2026-12-14', notes:'' }],
    assistant_messages:[{ role:'user', content:'Remind me to call Linda Moore tomorrow and ask Sarah Jones about the deal', created_at:now }, { role:'user', content:'Linda Moore said yes', created_at:now }],
    assistant_knowledge_sources:[{ id:'k1', title:'Ideas for the land course', url:null, tags:['note'], status:'ready', created_at:now }, { id:'k2', title:'County records guide', url:'https://example.com/guide', tags:['capture'], status:'ready', created_at:now }],
    assistant_actions:[{ id:'a1', kind:'template', payload:{ op:'add', table:'assistant_templates', title:'Morning plan' }, status:'done', result:{ id:'t1' }, created_at:now },
      { id:'a2', kind:'goal', payload:{ title:'Save 10k' }, status:'done', result:{}, created_at:now },
      { id:'a3', kind:'task', payload:{ from:'meeting' }, status:'done', result:{ table:'portal_tasks', ids:[7, 8] }, created_at:now },
      { id:'a4', kind:'contact', payload:{ op:'edit', table:'me_contacts', name:'Linda Moore' }, status:'undone', result:{ id:'c1' }, created_at:now }],
  };
  function chain(tb){
    let op = 'select'; const c = {};
    const res = () => op === 'select' ? { data:(DATA[tb] || []).slice(), error:null } : { data:op === 'insert' ? { id:'new' } : null, error:null };
    c.then = (r, j) => Promise.resolve(res()).then(r, j);
    const p = new Proxy(c, { get(t, k){ if (k in t) return t[k];
      if (['insert', 'update', 'delete', 'upsert'].includes(k)) return () => { op = k; return p; };
      if (k === 'maybeSingle' || k === 'single') return () => Promise.resolve({ data:null, error:null });
      return () => p; } });
    return p;
  }
  const db = { from:chain, rpc(){ return Promise.resolve({ data:null, error:null }); },
    auth:{ getSession:() => Promise.resolve({ data:{ session:{ access_token:'preview' } } }) }, channel(){ return { on(){ return this; }, subscribe(){ return this; } }; }, removeChannel(){} };
  const realFetch = window.fetch.bind(window);
  window.fetch = async (url, opt) => {
    url = String(url); if (!/workers\.dev/.test(url)) return realFetch(url, opt);
    const body = opt && opt.body ? JSON.parse(opt.body) : {}; let j = {};
    if (/\/helper$/.test(url)) {
      const id = body.id;
      if (id === 'compare') j = { title:'Compare', body:'x', rows:[{ point:'Pay', a:'$20 an hour', b:'$25 an hour' }, { point:'Hours', a:'20 a week', b:'40 a week' }, { point:'Commute', a:'From home', b:'45 minutes' }], name_a:'Job A', name_b:'Job B', pick:'b', why:'More pay, and you said money matters most this year.' };
      else if (id === 'teach') j = { id:'d1', title:'Land comps', lesson:'A comp is a sold property near yours that is like it in size and use.\n\nPull three sold within a year, then adjust for size and road access.', quiz:[{ q:'What is a comp?', options:['A recently sold nearby property', 'A list price', 'A tax bill', 'A fee'], answer:0, why:'Comps are sold, not listed.' }, { q:'How many comps should you pull?', options:['One', 'Two', 'Three', 'Ten'], answer:2, why:'Three is the usual minimum.' }], used_notes:true };
      else if (id === 'translate') j = { title:'Translation', mode:'translate', from:'en', to:'ar', text:'شكرًا على الرد السريع، هنبعت العقد بكرة.', check:'' };
      else if (id === 'learncard') j = { quiet:true, title:'Learning card', body:'Always pull three comps sold within the last year before you make an offer on land.', from:'Land investing course, lesson 2', url:'https://amrabdelgawad.site/', day:'2026-12-16' };
      else return { ok:false, status:400, json:async () => ({ error:'bad: Which helper?' }) };
    } else if (/drafts/.test(url)) j = { drafts:[] }; else if (/settings/.test(url)) j = { settings:{} };
    return { ok:true, status:200, json:async () => j, text:async () => JSON.stringify(j) };
  };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  window.PX = { T:() => ({ db, user:{ id:'u1' } }), esc, safe:async p => { try { return await p; } catch (_) { return { data:null }; } }, isOwner:() => true,
    fmtDay:d => new Date(d).toLocaleDateString('en-US', { month:'short', day:'numeric' }), fmtTime:d => new Date(d).toLocaleTimeString('en-US', { hour:'numeric', minute:'2-digit' }), num:n => Number(n || 0).toLocaleString('en-US') };
  window.AppLang = window.AppLang || { AR:{} };
  const files = ['assistant-more.js?v=6', 'assistant-helpers2.js?v=2', 'assistant-helpers3.js?v=1', 'assistant-helpers4.js?v=1', 'assistant-helpers.js?v=4', 'assistant-plus.js?v=2', 'assistant.js?v=12'];
  (function next(i){
    if (i >= files.length) return start();
    const s = document.createElement('script'); s.src = files[i]; s.onload = s.onerror = () => next(i + 1); document.body.appendChild(s);
  })(0);
  async function start(){
    const el = document.getElementById('pView');
    await window.PortalViews.assistant.open(el, () => true);
    const tab = P.get('tab'); if (!tab) return;
    let n = 0; const go = () => { const box = document.getElementById('asSugs'), st = document.querySelector('.as-stage');
      if (box) { const b = document.createElement('button'); b.hidden = true; b.dataset.hopen = tab; box.appendChild(b); b.click(); b.remove(); }
      if ((!st || st.dataset.view !== 'helpers') && ++n < 20) setTimeout(go, 250); };
    setTimeout(go, 400);
  }
})();
