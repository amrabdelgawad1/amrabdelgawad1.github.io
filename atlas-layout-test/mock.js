// Test harness for the new Atlas layout: sample data only. Nothing here talks to the real portal or the Worker.
(function(){
  const qs = new URLSearchParams(location.search);
  try { localStorage.setItem('as-look', qs.get('look') === 'stealth' ? 'stealth' : 'holo'); } catch (_) {}
  const now = Date.now(), iso = m => new Date(now - m * 60000).toISOString();
  const chats = [
    { id:'c1', title:'Polk County 5 acre lead', updated_at:iso(20), pinned:true, folder_id:'f1' },
    { id:'c2', title:'Lesson 4 outline', updated_at:iso(90), pinned:false, folder_id:'f2' },
    { id:'c3', title:'Upwork proposal for a VA job', updated_at:iso(600), pinned:false, folder_id:null },
    { id:'c4', title:'Meal plan for the week in EGP', updated_at:iso(1500), pinned:false, folder_id:null },
    { id:'c5', title:'Cold call openers', updated_at:iso(3000), pinned:false, folder_id:'f1' },
  ];
  const tables = { assistant_chats:chats, assistant_folders:[{ id:'f1', name:'Deals', sort:1 }, { id:'f2', name:'Course', sort:2 }] };
  const chain = t => { const res = { data:tables[t] || [], error:null }, p = Promise.resolve(res);
    const h = { get(o, k){ if (k === 'then') return p.then.bind(p); if (k === 'single' || k === 'maybeSingle') return () => Promise.resolve({ data:null, error:null }); return () => new Proxy({}, h); } };
    return new Proxy({}, h); };
  const db = { from:t => chain(t), rpc:() => Promise.resolve({ data:3120, error:null }), auth:{ getSession:async () => ({ data:{ session:null } }) } };
  window.fetch = async () => ({ ok:false, status:500, json:async () => ({}) });
  const fmtTime = (d, tz) => new Intl.DateTimeFormat('en-US', { timeZone:tz || 'Africa/Cairo', hour:'numeric', minute:'2-digit' }).format(new Date(d));
  window.PX = { T:() => ({ db, user:{ id:'u' } }), esc:s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' })[c]),
    safe:async p => { try { return await p; } catch (e) { return { error:e }; } }, isOwner:() => true,
    fmtDay:d => new Date(d).toLocaleDateString('en-US', { month:'short', day:'numeric' }), fmtTime, num:n => Number(Math.round(n)).toLocaleString('en-US') };
  window.addEventListener('load', async () => {
    await window.PortalViews.assistant.open(document.getElementById('pView'), () => true);
    if (qs.get('open') === 'helpers') document.querySelector('.as-ni[data-act=helpers]').click();
  });
})();
