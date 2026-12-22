// Extras for the Tasks page (#tasks): subtasks, waiting on another task, time estimate and time spent,
// labels and saved views, more repeat rules, templates, swimlanes, priority grid, timeline and workload.
// r22-alerts.js draws the page and calls into window.TaskPlus.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { $, esc, safe, isoDay, fmtDay, plural } = PX;
  const T = () => window.TalentsApp || {};
  const db = () => T().db;
  const uid = () => (T().user || {}).id;
  const today = () => isoDay(new Date());
  const addDays = (iso, n) => { const d = new Date(iso + 'T12:00'); d.setDate(d.getDate() + n); return isoDay(d); };
  const short = d => fmtDay(d, { month:'short', day:'numeric' });
  const opt = (v, l, sel) => '<option value="' + esc(v) + '"' + (sel ? ' selected' : '') + '>' + esc(l) + '</option>';
  const fld = (l, html, cls) => '<label class="px-f' + (cls ? ' ' + cls : '') + '"><span>' + esc(l) + '</span>' + html + '</label>';
  const say = t => { if (T().toast) T().toast(t); };
  const pill = (t, c) => '<span class="p-pill' + (c ? ' is-' + c : '') + '">' + esc(t) + '</span>';
  const mins = n => n >= 60 ? Math.floor(n / 60) + 'h' + (n % 60 ? ' ' + (n % 60) + 'm' : '') : n + 'm';

  const DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const NTH = [['1', 'First'], ['2', 'Second'], ['3', 'Third'], ['4', 'Fourth'], ['last', 'Last']];
  const BASE = { daily:'Every day', weekdays:'Weekdays', weekly:'Every week', biweekly:'Every 2 weeks', monthly:'Every month' };
  const nthName = (n, d) => (NTH.find(x => x[0] === n) || ['', n])[1] + ' ' + DOW[+d] + ' of the month';
  function repeatName(r){
    const m = /^nth:(\w+):(\d)$/.exec(r || '');
    return m ? nthName(m[1], m[2]) : BASE[r] || r;
  }
  function repeatOptions(cur){
    return opt('', 'No', !cur) + Object.entries(BASE).map(([k, l]) => opt(k, l, cur === k)).join('') +
      NTH.map(n => '<optgroup label="' + n[1] + ' weekday of the month">' + DOW.map((d, i) => opt('nth:' + n[0] + ':' + i, nthName(n[0], i), cur === 'nth:' + n[0] + ':' + i)).join('') + '</optgroup>').join('');
  }

  const labelsOf = t => Array.isArray(t.labels) ? t.labels : [];
  const splitLabels = s => [...new Set((s || '').split(',').map(x => x.trim().slice(0, 30)).filter(Boolean))].slice(0, 10);
  const blocker = (t, all) => t.waits_for ? all.find(x => x.id === t.waits_for) : null;
  const waiting = (t, all) => { const b = blocker(t, all); return t.status !== 'done' && b && b.status !== 'done' ? b : null; };

  // Templates and saved views live in the same per-person table; body.type tells them apart.
  let saved = [];
  async function load(){
    const r = await safe(db().from('portal_task_templates').select('id,name,body').order('name'));
    saved = r.data || [];
  }
  const templates = () => saved.filter(x => x.body && x.body.type !== 'view');
  const views = () => saved.filter(x => x.body && x.body.type === 'view');

  // ---- the task form ----
  function fields(v, all){
    const others = all.filter(x => x.id !== v.id && (x.status !== 'done' || x.id === v.waits_for));
    return (!v.id && templates().length ? fld('Start from a template', '<select data-tpuse>' + opt('', 'No template', true) + templates().map(x => opt(x.id, x.name)).join('') + '</select>', 'px-wide') : '') +
      fld('Labels (comma between them)', '<input type="text" name="labels" maxlength="300" value="' + esc(labelsOf(v).join(', ')) + '" placeholder="e.g. payroll, TEST Client">', 'px-wide') +
      fld('Waits for', '<select name="waits">' + opt('', 'Nothing', !v.waits_for) + others.map(x => opt(x.id, x.title.slice(0, 80), v.waits_for === x.id)).join('') + '</select>') +
      fld('Time estimate (minutes)', '<input type="number" name="est" min="0" max="100000" step="5" inputmode="numeric" value="' + (v.est_min == null ? '' : v.est_min) + '">') +
      (v.id ? fld('Time spent (minutes)', '<input type="number" name="spent" min="0" max="100000" step="5" inputmode="numeric" value="' + (v.spent_min == null ? '' : v.spent_min) + '">') : '');
  }
  function read(fm, row){
    const num = n => { const el = fm.elements[n]; if (!el) return undefined; const v = el.value.trim(); return v === '' ? null : Math.max(0, Math.min(100000, Math.round(+v) || 0)); };
    if (fm.elements.labels) row.labels = splitLabels(fm.elements.labels.value);
    if (fm.elements.waits) row.waits_for = +fm.elements.waits.value || null;
    const e = num('est'), s = num('spent');
    if (e !== undefined) row.est_min = e;
    if (s !== undefined) row.spent_min = s;
    return row;
  }
  // Fill a new-task form from a template or from a message.
  function fill(fm, b){
    const set = (n, v) => { if (fm.elements[n] && v != null) fm.elements[n].value = v; };
    set('title', b.title); set('notes', b.notes); set('priority', b.priority); set('repeat', b.repeat); set('link', b.link);
    set('est', b.est_min); set('labels', (b.labels || []).join(', '));
    fm.dataset.subs = JSON.stringify(b.subtasks || []);
    if (b.title && fm.elements.due && b.due_in != null) fm.elements.due.value = addDays(today(), b.due_in);
  }
  // After a task is added from a template, add its subtasks too.
  async function added(fm, id, row){
    let subs = []; try { subs = JSON.parse(fm.dataset.subs || '[]'); } catch(e) {}
    if (!id || !subs.length) return;
    await safe(db().from('portal_tasks').insert(subs.map(s => ({ title:s.title, status:'todo', priority:'normal', parent_id:id, assigned_to:row.assigned_to || null, created_by:uid(), due_on:s.due_in == null ? null : addDays(today(), s.due_in) }))));
  }

  function meta(t, all){
    const b = waiting(t, all), kids = all.filter(x => x.parent_id === t.id), up = t.parent_id && all.find(x => x.id === t.parent_id);
    return (b ? pill('Waiting', 'no') : '') + (up ? '<span>Part of: ' + esc(up.title.slice(0, 40)) + '</span>' : '') +
      (kids.length ? '<span>' + kids.filter(k => k.status === 'done').length + ' of ' + kids.length + ' subtasks done</span>' : '') +
      (t.est_min || t.spent_min ? '<span>' + (t.spent_min ? mins(t.spent_min) + ' spent' : '') + (t.spent_min && t.est_min ? ' of ' : '') + (t.est_min ? mins(t.est_min) + (t.spent_min ? '' : ' estimated') : '') + '</span>' : '') +
      labelsOf(t).map(l => '<span class="tp-label">' + esc(l) + '</span>').join('');
  }

  function detail(t, all, canEdit){
    const kids = all.filter(x => x.parent_id === t.id).sort((a, b) => (a.due_on || '9999').localeCompare(b.due_on || '9999'));
    const b = blocker(t, all);
    let h = '<div class="tp-box">';
    if (b) h += '<p class="p-hint">' + (b.status === 'done' ? 'Was waiting for: ' : 'Waits for: ') + '<button type="button" class="tp-link" data-r22open="' + b.id + '">' + esc(b.title) + '</button></p>';
    if (canEdit) h += '<div class="tp-row"><span class="p-hint">Add time spent:</span>' + [15, 30, 60].map(n => '<button type="button" class="p-btn is-ghost" data-tptime="' + n + '" data-id="' + t.id + '">+' + mins(n) + '</button>').join('') + '</div>';
    if (!t.parent_id) {
      h += '<h3 class="r22-h">Subtasks</h3>' + (kids.length ? '<ul class="tp-subs">' + kids.map(k => '<li class="' + (k.status === 'done' ? 'is-done' : '') + '"><label><input type="checkbox" data-r22done="' + k.id + '"' + (k.status === 'done' ? ' checked' : '') + '><span>' + esc(k.title) + '</span></label>' + (k.due_on ? '<small>' + esc(short(k.due_on)) + '</small>' : '') + '</li>').join('') + '</ul>' : '<p class="p-hint">No subtasks.</p>') +
        (canEdit ? '<form class="tp-row" data-tpsub="' + t.id + '" novalidate><input type="text" name="title" maxlength="300" placeholder="New subtask" aria-label="New subtask"><input type="date" name="due" aria-label="Due date"><button type="submit" class="p-btn is-ghost">Add subtask</button></form>' : '');
    }
    return h + '<div class="tp-row"><button type="button" class="p-btn is-ghost" data-tpsave="' + t.id + '">Save as template</button></div></div>';
  }

  // ---- filters and saved views ----
  const match = (t, S) => !S.label || labelsOf(t).includes(S.label);
  function tools(S, all){
    const labels = [...new Set(all.flatMap(labelsOf))].sort();
    return (labels.length ? fld('Label', '<select data-tpf="label">' + opt('', 'All', !S.label) + labels.map(l => opt(l, l, S.label === l)).join('') + '</select>') : '') +
      (S.view === 'board' ? fld('Lanes', '<select data-tpf="lane">' + [['', 'None'], ['who', 'By person'], ['label', 'By label or client']].map(([k, l]) => opt(k, l, (S.lane || '') === k)).join('') + '</select>') : '') +
      (views().length ? fld('Saved view', '<select data-tpview>' + opt('', 'Pick a view', true) + views().map(x => opt(x.id, x.name)).join('') + '</select>') : '') +
      '<button type="button" class="p-btn is-ghost" data-tpkeep>Save this view</button>' +
      (saved.length ? '<button type="button" class="p-btn is-ghost" data-tpmanage aria-expanded="' + !!S.manage + '">Templates and views</button>' : '');
  }
  function extra(S){
    if (S.naming) return '<form class="tp-row tp-name" data-tpname novalidate><input type="text" name="name" maxlength="120" value="' + esc(S.naming.name || '') + '" placeholder="Name" aria-label="Name"><button type="submit" class="p-btn">Save</button><button type="button" class="p-btn is-ghost" data-tpnx>Cancel</button></form>';
    if (S.manage && saved.length) return '<ul class="tp-saved">' + saved.map(x => '<li><span>' + esc(x.name) + ' <small>' + (x.body.type === 'view' ? 'view' : 'template') + '</small></span><button type="button" class="p-btn is-ghost" data-tpdel="' + x.id + '">Delete</button></li>').join('') + '</ul>';
    return '';
  }

  // ---- views ----
  const item = t => '<li><button type="button" class="r22-tt" data-r22open="' + t.id + '"><b>' + esc(t.title) + '</b>' + (t.due_on ? '<small>' + esc(short(t.due_on)) + '</small>' : '') + '</button></li>';
  function matrix(open){
    const urgent = t => t.due_on && t.due_on <= addDays(today(), 2), imp = t => t.priority === 'high';
    const box = (title, hint, list) => '<section class="tp-quad"><h3>' + title + ' <span>' + list.length + '</span></h3><p class="p-hint">' + hint + '</p><ul>' + (list.length ? list.map(item).join('') : '<li class="r22-none">Nothing here.</li>') + '</ul></section>';
    return '<div class="tp-matrix">' + box('Do now', 'High priority, due in 2 days or late', open.filter(t => imp(t) && urgent(t))) + box('Plan it', 'High priority, not due yet', open.filter(t => imp(t) && !urgent(t))) +
      box('Hand off or batch', 'Due soon, not high priority', open.filter(t => !imp(t) && urgent(t))) + box('Later', 'No rush', open.filter(t => !imp(t) && !urgent(t))) + '</div>';
  }
  function gantt(open){
    const list = open.filter(t => t.due_on).sort((a, b) => a.due_on.localeCompare(b.due_on)).slice(0, 80);
    if (!list.length) return '<p class="p-hint">Give tasks a due date to see them on the timeline.</p>';
    const start = addDays(today(), -7), days = 49;
    const pos = d => Math.max(0, Math.min(days, Math.round((new Date(d + 'T12:00') - new Date(start + 'T12:00')) / 864e5)));
    const ticks = Array.from({ length:7 }, (_, i) => '<span>' + esc(short(addDays(start, i * 7))) + '</span>').join('');
    return '<p class="p-hint">Each bar runs from the day the task was added to its due date. Seven weeks, starting a week ago.</p><div class="tp-gantt"><div class="tp-ghead"><span></span><div class="tp-ticks">' + ticks + '</div></div>' +
      list.map(t => { const a = pos((t.created_at || t.due_on).slice(0, 10) < t.due_on ? (t.created_at || t.due_on).slice(0, 10) : t.due_on), b = pos(t.due_on);
        return '<div class="tp-gline"><button type="button" class="tp-link" data-r22open="' + t.id + '">' + esc(t.title) + '</button><div class="tp-track" title="' + esc(short(t.due_on)) + '"><i class="' + (t.due_on < today() ? 'is-late' : '') + '" style="left:' + (a / (days + 1) * 100).toFixed(2) + '%;width:' + ((b - a + 1) / (days + 1) * 100).toFixed(2) + '%"></i><em style="left:' + (7 / (days + 1) * 100).toFixed(2) + '%"></em></div></div>'; }).join('') + '</div>';
  }
  function workload(open, who){
    const by = new Map();
    open.forEach(t => { const k = who(t); const r = by.get(k) || { n:0, late:0, week:0, est:0 }; r.n++; if (t.due_on && t.due_on < today()) r.late++; if (t.due_on && t.due_on >= today() && t.due_on <= addDays(today(), 7)) r.week++; r.est += Math.max(0, (t.est_min || 0) - (t.spent_min || 0)); by.set(k, r); });
    if (!by.size) return '<p class="p-hint">No open tasks.</p>';
    const max = Math.max(...[...by.values()].map(r => r.n));
    return '<div class="tp-load">' + [...by.entries()].sort((a, b) => b[1].n - a[1].n).map(([k, r]) => '<div class="tp-lrow"><b>' + esc(k) + '</b><div class="tp-bar"><i style="width:' + (r.n / max * 100) + '%"></i></div><span>' + plural(r.n, 'open task') + ' · ' + r.late + ' late · ' + r.week + ' due this week' + (r.est ? ' · ' + mins(r.est) + ' of estimated work left' : '') + '</span></div>').join('') + '</div>';
  }
  function lanes(S, list, who){
    const keys = t => S.lane === 'who' ? [who(t)] : (labelsOf(t).length ? labelsOf(t) : ['No label']);
    const m = new Map();
    list.forEach(t => keys(t).forEach(k => { if (!m.has(k)) m.set(k, []); m.get(k).push(t); }));
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }

  // ---- events ---- ctx: { S, all(), draw(), reload(), owner }
  function change(e, ctx){
    const f = e.target.closest('[data-tpf]');
    if (f) { ctx.S[f.dataset.tpf] = f.value; ctx.draw(); return true; }
    const v = e.target.closest('[data-tpview]');
    if (v) { const x = views().find(y => String(y.id) === v.value); if (x) { Object.assign(ctx.S, { view:x.body.view || 'list', who:x.body.who || '', label:x.body.label || '', lane:x.body.lane || '', showDone:!!x.body.showDone }); ctx.draw(); } return true; }
    const u = e.target.closest('[data-tpuse]');
    if (u) { const x = templates().find(y => String(y.id) === u.value); if (x) fill(u.closest('form'), x.body); return true; }
    return false;
  }
  function click(e, ctx){
    const tm = e.target.closest('[data-tptime]');
    if (tm) { const t = ctx.all().find(x => x.id === +tm.dataset.id); if (!t) return true; tm.disabled = true;
      const spent_min = Math.min(100000, (t.spent_min || 0) + +tm.dataset.tptime);
      safe(db().from('portal_tasks').update({ spent_min }).eq('id', t.id)).then(x => { if (x.error) { tm.disabled = false; say('Couldn’t save it. Try again.'); return; } t.spent_min = spent_min; ctx.draw(); });
      return true; }
    const s = e.target.closest('[data-tpsave]');
    if (s) { const t = ctx.all().find(x => x.id === +s.dataset.tpsave); if (!t) return true;
      const gap = d => d ? Math.max(0, Math.round((new Date(d + 'T12:00') - new Date(today() + 'T12:00')) / 864e5)) : null;
      ctx.S.naming = { name:t.title.slice(0, 120), body:{ type:'task', title:t.title, notes:t.notes, priority:t.priority, repeat:t.repeat, link:t.link, est_min:t.est_min, labels:labelsOf(t), due_in:gap(t.due_on), subtasks:ctx.all().filter(x => x.parent_id === t.id).map(k => ({ title:k.title, due_in:gap(k.due_on) })) } };
      ctx.draw(); focusName(); return true; }
    if (e.target.closest('[data-tpkeep]')) { const S = ctx.S; S.naming = { name:'', body:{ type:'view', view:S.view, who:S.who, label:S.label || '', lane:S.lane || '', showDone:S.showDone } }; ctx.draw(); focusName(); return true; }
    if (e.target.closest('[data-tpnx]')) { ctx.S.naming = null; ctx.draw(); return true; }
    if (e.target.closest('[data-tpmanage]')) { ctx.S.manage = !ctx.S.manage; ctx.draw(); return true; }
    const d = e.target.closest('[data-tpdel]');
    if (d) { if (d.dataset.sure !== '1') { d.dataset.sure = '1'; d.textContent = 'Sure? Delete'; return true; } d.disabled = true;
      safe(db().from('portal_task_templates').delete().eq('id', +d.dataset.tpdel)).then(async () => { await load(); ctx.draw(); }); return true; }
    return false;
  }
  function focusName(){ const i = document.querySelector('[data-tpname] input'); if (i) { i.focus(); i.scrollIntoView({ block:'center' }); } }
  function submit(e, ctx){
    const sub = e.target.closest('[data-tpsub]');
    if (sub) { e.preventDefault();
      const title = sub.elements.title.value.trim(); if (!title) return true;
      const up = ctx.all().find(x => x.id === +sub.dataset.tpsub); if (!up) return true;
      const row = { title, status:'todo', priority:'normal', parent_id:up.id, due_on:sub.elements.due.value || null, created_by:uid(), assigned_to:ctx.owner ? up.assigned_to : uid() };
      safe(db().from('portal_tasks').insert(row)).then(async x => { if (x.error) { say('Couldn’t save it. Try again.'); return; } await ctx.reload(); });
      return true; }
    const n = e.target.closest('[data-tpname]');
    if (n) { e.preventDefault();
      const name = n.elements.name.value.trim(); if (!name || !ctx.S.naming) return true;
      safe(db().from('portal_task_templates').insert({ name, body:ctx.S.naming.body })).then(async x => { if (x.error) { say('Couldn’t save it. Try again.'); return; } ctx.S.naming = null; await load(); ctx.draw(); say('Saved.'); });
      return true; }
    return false;
  }

  window.TaskPlus = { load, repeatName, repeatOptions, fields, read, fill, added, meta, detail, match, tools, extra, matrix, gantt, workload, lanes, waiting, change, click, submit };
})();
