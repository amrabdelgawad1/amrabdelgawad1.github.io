// Lane 5 batch 4: small helpers shared by the batch 4 pages (window.L5M). Must load before the other l5b4 files (its name sorts first).
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, $, esc, safe, isOwner, failed, fmtDay, isoDay } = PX;
  const db = () => T().db;
  const toast = t => { if (window.PortalUI) window.PortalUI.toast(t); };
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo', year:'numeric', month:'2-digit', day:'2-digit' }).format(new Date());
  const M = window.L5M = {
    db, toast, today,
    ask: msg => window.PortalUI ? window.PortalUI.confirm({ msg }) : Promise.resolve(window.confirm(msg)),
    btn: (act, label, ghost, extra) => '<button type="button" class="p-btn' + (ghost ? ' is-ghost' : '') + '" data-l5="' + act + '"' + (extra || '') + '>' + label + '</button>',
    egp: n => (Math.round(n) < 0 ? '−' : '') + 'EGP ' + Math.abs(Math.round(n)).toLocaleString('en-US'),
    num: n => '<span class="l5-num">' + M.egp(n) + '</span>',
    money: (a, c) => (+a).toLocaleString('en-US', { maximumFractionDigits:2 }) + ' ' + c,
    cur: (name, v) => '<select name="' + name + '"><option value="EGP"' + (v === 'EGP' ? ' selected' : '') + '>EGP</option><option value="USD"' + (v === 'USD' ? ' selected' : '') + '>USD</option></select>',
    tile: (v, k) => '<div class="p-tile"><b>' + esc(v) + '</b><span>' + esc(k) + '</span></div>',
    day: d => fmtDay(d, { month:'short', day:'numeric', year:'numeric' }),
    monthName: k => fmtDay(k + '-15', { month:'short', year:'numeric' }),
    lastMonths(n){ const out = [], d = new Date(today().slice(0, 7) + '-15T12:00'); for (let i = 0; i < n; i++) { out.unshift(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0')); d.setMonth(d.getMonth() - 1); } return out; },
    addDays(d, n){ const x = new Date(d + 'T12:00'); x.setDate(x.getDate() + n); return isoDay(x); },
    async all(table, cols, order, build){
      const out = [];
      for (let from = 0; ; from += 1000) {
        let q = db().from(table).select(cols); if (build) q = build(q);
        const r = await safe(q.order(order).range(from, from + 999)); if (r.error) return r;
        out.push(...(r.data || [])); if (!r.data || r.data.length < 1000) return { data:out };
      }
    },
    // fx_rates → a function giving the rate on a day
    rates(list){ return d => { let r = 0; list.forEach(x => { if (x.from_date <= d) r = +x.rate; }); return r || (list[0] && +list[0].rate) || 0; }; },
    // The shared plan settings are read again before saving, so another page's keys are kept
    async plan(){ const r = await safe(db().from('money_settings').select('*').eq('key', 'plan')); return { error:r.error, data:((r.data || []).find(x => x.key === 'plan') || {}).data || {} }; },
    async savePlan(patch){
      const now = await M.plan(); if (now.error) { toast('Couldn’t save that. Try again.'); return false; }
      const r = await safe(db().from('money_settings').upsert({ key:'plan', data:Object.assign(now.data, patch), updated_at:new Date().toISOString() }, { onConflict:'key' }));
      toast(r.error ? 'Couldn’t save that. Try again.' : 'Saved'); return !r.error;
    },
    // One owner page with tabs. spec: { title, sub, tabs:[[key,label]], load(ctx), draw:{key:fn}, click(act, button, ctx), change(event, ctx) }
    page(spec){
      return { title:spec.title, sec:'owner', async open(el, ok){
        if (!isOwner()) { el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return; }
        const outer = PX.page(el, 'Money', spec.title, spec.sub);
        outer.innerHTML = '<div class="l5"><p class="p-loading">Loading…</p></div>'; const body = outer.firstChild;
        const hash = location.hash.split('/')[1];
        const ctx = { body, ok, tab:spec.tabs.some(t => t[0] === hash) ? hash : spec.tabs[0][0], d:{} };
        ctx.draw = () => { body.innerHTML = '<div class="px-tools l5-tabs">' + spec.tabs.map(([k, l]) => M.btn('tab', l, ctx.tab !== k, ' data-t="' + k + '" aria-pressed="' + (ctx.tab === k) + '"')).join('') + '</div>' + spec.draw[ctx.tab](ctx); };
        ctx.load = async () => { const err = await spec.load(ctx); if (!ok()) return; if (err) { body.innerHTML = failed(err); return; } ctx.draw(); };
        body.addEventListener('submit', e => e.preventDefault());
        body.addEventListener('change', e => { if (spec.change) spec.change(e, ctx); });
        body.addEventListener('click', e => { const b = e.target.closest('[data-l5]'); if (!b) return; if (b.dataset.l5 === 'tab') { ctx.tab = b.dataset.t; ctx.draw(); } else spec.click(b.dataset.l5, b, ctx); });
        await ctx.load();
      }};
    }
  };
})();
