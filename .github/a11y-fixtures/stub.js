// Fake Supabase for local checks. window.__DB = { table: [rows] }, window.__RPC = { name: value|fn(args) }. Writes are kept in memory and logged in window.__WRITES.
(function(){
  const DB = window.__DB = window.__DB || {}; const RPC = window.__RPC = window.__RPC || {}; window.__WRITES = [];
  const user = { id:'00000000-0000-0000-0000-000000000001', email:'owner@example.com', user_metadata:{ name:'Amr Abdelgawad' }, app_metadata:{} };
  const session = { user, access_token:'x', expires_at: 9999999999 };
  const ok = data => Promise.resolve({ data, error:null, count: Array.isArray(data) ? data.length : null });
  function q(table){
    let rows = (DB[table] = DB[table] || []).slice(), single = false, op = null;
    const filters = [];
    const api = new Proxy({}, { get(_, k){
      if (k === 'then') return (a, b) => {
        let out = rows.filter(r => filters.every(f => f(r)));
        if (op) { const t = DB[table];
          if (op.type === 'insert' || op.type === 'upsert') { const add = [].concat(op.v).map((v, i) => Object.assign({ id: t.length + i + 1, created_at: new Date().toISOString(), user_id:user.id }, v)); t.push(...add); out = add; }
          if (op.type === 'update') out.forEach(r => Object.assign(r, op.v));
          if (op.type === 'delete') out.forEach(r => { const i = t.indexOf(r); if (i >= 0) t.splice(i, 1); });
          window.__WRITES.push({ table, ...op });
        }
        return Promise.resolve({ data: single ? (out[0] || null) : out, error:null, count: out.length }).then(a, b); };
      return (...a) => {
        if (['insert','update','upsert','delete'].includes(k)) op = { type:k, v:a[0] };
        else if (k === 'eq') filters.push(r => r[a[0]] === undefined || r[a[0]] == a[1]);
        else if (k === 'single' || k === 'maybeSingle') single = true;
        return api; };
    }});
    return api;
  }
  const chan = { on(){ return chan; }, subscribe(){ return chan; }, unsubscribe(){}, track(){ return ok(); }, send(){ return ok(); }, presenceState(){ return {}; } };
  const defaults = { is_tracker_admin:true, course_is_admin:true, learn_can_open:true };
  const client = {
    auth: { getSession: () => ok({ session }), getUser: () => ok({ user }), onAuthStateChange(cb){ setTimeout(() => cb('INITIAL_SESSION', session), 0); return { data:{ subscription:{ unsubscribe(){} } } }; },
      signOut: () => ok({}), refreshSession: () => ok({ session }), updateUser: () => ok({ user }), setSession: () => ok({ session }),
      mfa:{ getAuthenticatorAssuranceLevel: () => ok({ currentLevel:'aal2', nextLevel:'aal2' }), listFactors: () => ok({ totp:[], all:[] }) } },
    from: q, rpc(name, args){ const v = name in RPC ? RPC[name] : (name in defaults ? defaults[name] : null); return q('__rpc') && Object.assign(ok(typeof v === 'function' ? v(args) : v), { single(){ return this; }, maybeSingle(){ return this; } }); },
    storage: { from: () => ({ list: () => ok([]), upload: () => ok({ path:'x' }), download: path => fetch('/__files/' + String(path).split('?')[0]).then(r => r.ok ? r.blob().then(b => ({ data:b, error:null })) : ({ data:null, error:{ message:'not found' } })), createSignedUrl: () => ok({ signedUrl:'about:blank' }), createSignedUrls: () => ok([]), remove: () => ok([]), getPublicUrl: () => ({ data:{ publicUrl:'about:blank' } }) }) },
    functions: { invoke: () => ok({}) }, channel: () => chan, removeChannel(){}, getChannels: () => []
  };
  window.supabase = { createClient: () => client };
})();
