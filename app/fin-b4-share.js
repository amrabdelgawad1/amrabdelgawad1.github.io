// Atlas: share ONE chat as a read-only link that expires. The "Share a read-only link" item in a chat's menu
// (app/assistant.js) opens this box. The public page is /shared/ (database: atlas_shares, atlas_share_create).
(function(){
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const db = () => window.PX && window.PX.T().db;
  const when = d => new Date(d).toLocaleString('en-US', { month:'short', day:'numeric', hour:'numeric', minute:'2-digit', hour12:true });
  async function run(q){ try { return await q; } catch (e) { return { error:e }; } }

  function open(chatId, title){
    const old = document.getElementById('fbShare'); if (old) old.remove();
    const d = document.createElement('dialog'); d.id = 'fbShare'; d.setAttribute('aria-labelledby', 'fbShareH');
    d.style.cssText = 'width:min(440px,calc(100vw - 24px));max-height:85vh;overflow:auto;border-radius:14px;border:1px solid rgba(127,127,127,.4);padding:18px;background:var(--bg,#111);color:var(--ink,#eee);font:14px/1.5 Inter,"IBM Plex Sans Arabic",sans-serif';
    d.innerHTML = '<h2 id="fbShareH" style="margin:0 0 6px;font-size:17px">Share a read-only link</h2><p style="margin:0 0 4px" translate="no"><b>' + esc(title) + '</b></p>' +
      '<p style="margin:0 0 12px;opacity:.8">Anyone with the link can read the questions and answers in this chat as they are now. Read it through for private details before you share it. Memories, files and sources are not included.</p>' +
      '<label for="fbDays">Link works for</label> <select id="fbDays" class="as-btn"><option value="1">1 day</option><option value="7" selected>7 days</option><option value="30">30 days</option></select> ' +
      '<button type="button" class="as-btn" id="fbMake">Make the link</button><div id="fbNew"></div><p id="fbSay" role="status" style="min-height:1.4em;margin:8px 0"></p><div id="fbList"></div>' +
      '<p style="margin:12px 0 0;text-align:end"><button type="button" class="as-btn" id="fbClose">Close</button></p>';
    document.body.appendChild(d);
    const $ = id => d.querySelector('#' + id), say = t => { $('fbSay').textContent = t; };
    d.addEventListener('close', () => d.remove());
    $('fbClose').addEventListener('click', () => d.close());
    const list = async () => {
      const r = await run(db().from('atlas_shares').select('id,created_at,expires_at,views').eq('chat_id', chatId).is('revoked_at', null).gt('expires_at', new Date().toISOString()).order('created_at', { ascending:false }));
      if (r.error) { say('Couldn’t load the links. The database update may not be in yet.'); return; }
      $('fbList').innerHTML = (r.data || []).length ? '<p style="margin:0 0 4px"><b>Links that work now</b></p>' + r.data.map(s =>
        '<div style="display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin:6px 0"><span><span>Made</span> ' + esc(when(s.created_at)) + ' · <span>ends</span> ' + esc(when(s.expires_at)) + ' · <span>views</span> ' + (+s.views || 0) + '</span>' +
        '<button type="button" class="as-btn" data-off="' + esc(s.id) + '">Turn off</button></div>').join('') : '';
    };
    $('fbList').addEventListener('click', async ev => {
      const b = ev.target.closest('[data-off]'); if (!b) return; b.disabled = true;
      const r = await run(db().from('atlas_shares').update({ revoked_at:new Date().toISOString() }).eq('id', b.dataset.off).select('id'));
      if (r.error || !(r.data || []).length) { b.disabled = false; return say('Couldn’t turn it off. Try again.'); }
      $('fbNew').innerHTML = ''; say('That link no longer works.'); list();
    });
    $('fbMake').addEventListener('click', async ev => {
      const b = ev.currentTarget; b.disabled = true; say('');
      const r = await run(db().rpc('atlas_share_create', { p_chat:chatId, p_days:+$('fbDays').value }));
      b.disabled = false;
      if (r.error || !r.data) return say('Couldn’t make the link. Try again.');
      const url = location.origin + '/shared/#t=' + r.data;
      $('fbNew').innerHTML = '<p style="margin:10px 0 4px">Copy it now. It is shown only once.</p><input readonly aria-label="Share link" dir="ltr" value="' + esc(url) + '" style="width:100%;box-sizing:border-box;padding:8px;font:inherit;background:transparent;color:inherit;border:1px solid rgba(127,127,127,.4);border-radius:8px"><p style="margin:6px 0 0"><button type="button" class="as-btn" id="fbCopy">Copy link</button></p>';
      $('fbCopy').addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(url); say('Copied.'); } catch (e) { const i = $('fbNew').querySelector('input'); i.focus(); i.select(); say('Select the link and copy it.'); }
      });
      list();
    });
    d.showModal(); list();
  }

  document.addEventListener('click', ev => {
    const b = ev.target.closest && ev.target.closest('[data-share]'); if (!b || !b.closest('.as-cmenu') || !db()) return;
    const row = b.closest('li'), t = row && row.querySelector('.as-open span');
    open(b.dataset.share, t ? t.textContent : '');
  });
  window.AtlasShare = { open };
})();
