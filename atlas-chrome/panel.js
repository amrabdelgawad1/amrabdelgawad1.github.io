// Atlas side panel: reads the open tab, asks the Atlas Worker, and runs one step at a time only after Allow.
const API = 'https://amr-assistant.amrabdelgawad423.workers.dev';
const $ = id => document.getElementById(id);
const S = { code: '', name: '', allow: [], history: [], tab: null, busy: false, step: null };

const hostOf = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.hostname.toLowerCase() : ''; } catch (_) { return ''; } };
const onList = h => S.allow.some(a => h === a || h.endsWith('.' + a));
const originsFor = h => ['https://' + h + '/*'];

async function api(path, body) {
  const r = await fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-device': S.code }, body: JSON.stringify(body || {}) });
  let j = {}; try { j = await r.json(); } catch (_) {}
  if (!r.ok) { const e = new Error(j.error || j.message || ('Atlas answered ' + r.status)); e.status = r.status; throw e; }
  return j;
}
function add(cls, text) {
  const li = document.createElement('li'); li.className = cls; li.textContent = text;
  $('log').appendChild(li); li.scrollIntoView({ block: 'end' }); return li;
}
function show(which) { $('link').hidden = which !== 'link'; $('main').hidden = which !== 'main'; }

async function currentTab() {
  const [t] = await chrome.tabs.query({ active: true, currentWindow: true });
  S.tab = t || null;
  const h = t ? hostOf(t.url) : '';
  $('host').textContent = h || 'No page';
  await checkAccess();
  return t;
}
async function checkAccess() {
  const h = S.tab ? hostOf(S.tab.url) : '';
  const bar = $('grant');
  if (!h || AtlasPage.NEVER.test(h)) { bar.hidden = true; return; }
  const has = await chrome.permissions.contains({ origins: originsFor(h) });
  if (has) { bar.hidden = true; return; }
  $('grantText').textContent = 'Let Atlas read ' + h + (onList(h) ? ' and suggest steps there?' : '?');
  bar.hidden = false;
}

async function readTab() {
  const t = S.tab;
  const h = t ? hostOf(t.url) : '';
  if (!h) throw new Error('Open a normal web page first.');
  if (AtlasPage.NEVER.test(h)) throw new Error('I do not read bank, payment or password sites. Use this one yourself.');
  try {
    const [r] = await chrome.scripting.executeScript({ target: { tabId: t.id }, func: AtlasPage.readPage });
    return r.result;
  } catch (e) {
    throw new Error('I can not read this page yet. Press Allow above to let me read ' + h + '.');
  }
}

async function ask(q) {
  if (S.busy || !q.trim()) return;
  S.busy = true; $('send').disabled = true; clearStep();
  add('me', q);
  const wait = add('note', 'Reading the page…');
  try {
    await currentTab();
    const page = await readTab();
    wait.textContent = 'Thinking…';
    const r = await api('/ext/chat', { url: page.url, title: page.title, text: page.text, hasPassword: page.hasPassword, ask: q, history: S.history.slice(-6) });
    wait.remove();
    add('bot', r.answer || 'I have nothing to add.');
    S.history.push({ role: 'user', content: q }, { role: 'assistant', content: r.answer || '' });
    if (r.step) offerStep(r.step, hostOf(page.url));
    else if (r.canStep === false && /\b(click|press|open|fill|type|go to)\b/i.test(q)) add('note', onList(hostOf(page.url)) ? 'I can only advise on this page.' : 'This site is not on your allow list, so I only advise here. You can add it in the portal under Tools, Chrome.');
  } catch (e) {
    wait.remove();
    if (e.status === 403) { add('note', e.message); }
    else add('note', e.message || 'Something went wrong.');
  } finally { S.busy = false; $('send').disabled = false; }
}

// Keep the open page in the Atlas Library (Knowledge tab). Only when he presses the button.
async function savePage() {
  if (S.busy) return;
  S.busy = true; $('save').disabled = true;
  const wait = add('note', 'Reading the page…');
  try {
    await currentTab();
    const page = await readTab();
    const r = await api('/ext/save', { url: page.url, title: page.title, text: page.text, hasPassword: page.hasPassword });
    wait.textContent = 'Saved to your Library: ' + (r.title || page.title);
  } catch (e) { wait.textContent = e.message || 'Something went wrong.'; }
  finally { S.busy = false; $('save').disabled = false; }
}
$('save').addEventListener('click', savePage);

function clearStep() { S.step = null; $('step').hidden = true; $('step').textContent = ''; }
function describe(s) {
  if (s.do === 'click') return 'Click "' + s.target + '"';
  if (s.do === 'type') return 'Type "' + (s.text || '') + '" into "' + s.target + '"';
  if (s.do === 'scroll') return 'Scroll down';
  if (s.do === 'open') return 'Open ' + s.url;
  return s.do;
}
function offerStep(s, host) {
  S.step = { ...s, host };
  const box = $('step'); box.textContent = '';
  const p = document.createElement('p'); p.textContent = 'Suggested step: ' + describe(s) + (s.why ? '. ' + s.why : '');
  const allow = document.createElement('button'); allow.textContent = 'Allow'; allow.type = 'button';
  const skip = document.createElement('button'); skip.textContent = 'Skip'; skip.type = 'button'; skip.className = 'skip';
  allow.onclick = runStep; skip.onclick = () => { api('/ext/log', { url: S.tab && S.tab.url, step: describe(S.step), status: 'skipped' }).catch(() => {}); add('note', 'Skipped.'); clearStep(); };
  box.append(p, allow, ' ', skip); box.hidden = false; allow.focus();
}
async function runStep() {
  const s = S.step; if (!s) return;
  clearStep();
  const t = await currentTab();
  const h = t ? hostOf(t.url) : '';
  if (h !== s.host) { add('note', 'The page changed, so I did not do that step.'); return; }
  if (AtlasPage.NEVER.test(h) || !onList(h)) { add('note', 'I can not act on this site.'); return; }
  let res;
  try {
    const page = (await chrome.scripting.executeScript({ target: { tabId: t.id }, func: AtlasPage.readPage }))[0].result;
    if (page.hasPassword) res = { ok: false, why: 'This page has a password or card field, so I stopped. It is yours to use.' };
    else res = (await chrome.scripting.executeScript({ target: { tabId: t.id }, func: AtlasPage.doStep, args: [s] }))[0].result;
  } catch (e) { res = { ok: false, why: 'I could not reach the page.' }; }
  const status = res && res.ok ? 'done' : (res && /yours|password|card/.test(res.why || '') ? 'blocked' : 'failed');
  api('/ext/log', { url: t.url, step: describe(s) + (res && res.why ? ' (' + res.why + ')' : ''), status }).catch(() => {});
  add('note', res && res.ok ? 'Done: ' + describe(s) + '. Ask me what is next.' : (res && res.why) || 'That did not work.');
}

async function link(code) {
  S.code = code;
  const r = await api('/ext/hello');
  S.name = r.name || 'Chrome'; S.allow = r.allow || [];
  await chrome.storage.local.set({ code, name: S.name, allow: S.allow });
}
async function start() {
  const st = await chrome.storage.local.get(['code', 'name', 'allow']);
  if (!st.code) { show('link'); return; }
  S.code = st.code; S.name = st.name || ''; S.allow = st.allow || [];
  show('main');
  $('who').textContent = 'Linked as ' + (S.name || 'Chrome');
  try { const r = await api('/ext/hello'); S.allow = r.allow || []; S.name = r.name || S.name; chrome.storage.local.set({ allow: S.allow, name: S.name }); $('who').textContent = 'Linked as ' + S.name; }
  catch (e) { if (e.status === 403) { await chrome.storage.local.remove(['code', 'name', 'allow']); show('link'); $('linkMsg').textContent = e.message; return; } }
  await currentTab();
}

$('linkForm').addEventListener('submit', async ev => {
  ev.preventDefault();
  const code = $('code').value.trim();
  if (!/^ATL-[0-9a-f]{24}$/.test(code)) { $('linkMsg').textContent = 'That does not look like an Atlas code. It starts with ATL-.'; return; }
  $('linkMsg').textContent = 'Linking…';
  try { await link(code); $('code').value = ''; $('linkMsg').textContent = ''; start(); }
  catch (e) { S.code = ''; $('linkMsg').textContent = e.message; }
});
$('askForm').addEventListener('submit', ev => { ev.preventDefault(); const q = $('ask').value; $('ask').value = ''; ask(q); });
$('ask').addEventListener('keydown', ev => { if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); $('askForm').requestSubmit(); } });
document.querySelector('.quick').addEventListener('click', ev => { const b = ev.target.closest('button[data-q]'); if (b) ask(b.dataset.q); });
// chrome.permissions.request must run straight from the click, so no awaits before it.
$('grantBtn').addEventListener('click', () => {
  const h = S.tab ? hostOf(S.tab.url) : ''; if (!h) return;
  chrome.permissions.request({ origins: originsFor(h) }).then(ok => { if (ok) $('grant').hidden = true; else add('note', 'Okay, I will not read ' + h + '.'); });
});
$('unlink').addEventListener('click', async () => { await chrome.storage.local.remove(['code', 'name', 'allow']); S.code = ''; S.history = []; $('log').textContent = ''; show('link'); });
chrome.tabs.onActivated.addListener(() => { clearStep(); currentTab(); });
chrome.tabs.onUpdated.addListener((id, info) => { if (S.tab && id === S.tab.id && (info.url || info.status === 'complete')) currentTab(); });
start();

// Form helper (checklist 355): his own details, kept in this browser only, filled into empty fields on the open page.
const DKEYS = ['full', 'email', 'phone', 'company', 'title', 'city', 'country', 'website', 'linkedin'];
$('mine').addEventListener('click', async () => {
  const f = $('detailsForm'); f.hidden = !f.hidden; if (f.hidden) return;
  const { details } = await chrome.storage.local.get('details');
  DKEYS.forEach(k => { f.elements[k].value = (details && details[k]) || ''; });
});
$('detailsForm').addEventListener('submit', async ev => {
  ev.preventDefault();
  const f = ev.target, d = {};
  DKEYS.forEach(k => { d[k] = String(f.elements[k].value || '').trim().slice(0, 200); });
  await chrome.storage.local.set({ details: d }); f.hidden = true; add('note', 'Saved your details in this browser.');
});
$('fill').addEventListener('click', async () => {
  const { details } = await chrome.storage.local.get('details');
  if (!details || !DKEYS.some(k => details[k])) { add('note', 'Add your details first under My details.'); $('mine').click(); return; }
  try {
    await currentTab();
    const h = S.tab ? hostOf(S.tab.url) : '';
    if (!h) throw new Error('Open a normal web page first.');
    if (AtlasPage.NEVER.test(h)) throw new Error('I do not fill forms on bank, payment or password sites.');
    const [r] = await chrome.scripting.executeScript({ target: { tabId: S.tab.id }, func: AtlasPage.fillDetails, args: [details] });
    const o = r.result || { filled: 0, skipped: 0 };
    add('note', o.filled ? 'Filled ' + o.filled + ' field' + (o.filled === 1 ? '' : 's') + '. Check them, then send the form yourself.' + (o.skipped ? ' I left ' + o.skipped + ' private field' + (o.skipped === 1 ? '' : 's') + ' for you.' : '') : 'I found no empty field I could fill on this page.');
  } catch (e) {
    add('note', /Cannot access|permission/i.test(String(e.message)) ? 'Press Allow above first, so I can use this page.' : e.message);
  }
});
