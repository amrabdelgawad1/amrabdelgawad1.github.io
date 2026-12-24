// Lane 7 batch 28: price and access settings on the Course builder home (#builder/<course>). Settings only: nothing here takes money.
// Saves through course_catalog_save, which changes only the fields sent, so the rest of the course page stays as it is.
(function(){
  'use strict';
  const PX = window.PX, CB = window.CourseBuilder; if (!PX || !CB || !CB.api) return;
  const V = window.PortalViews, b = V && V.builder; if (!b || b.__l7b28) return;
  b.__l7b28 = true;
  const { T, esc, safe, isOwner, card, f, opt, errText } = PX;
  const KEY = { acq:'course', mkt:'mkt', psy:'psy' };
  let watch = null;
  const orig = b.open;
  b.open = async function(el){
    const r = await orig.apply(this, arguments);
    const body = CB.api.S.body;
    if (watch) watch.disconnect();
    if (body && isOwner()) { watch = new MutationObserver(() => add(body)); watch.observe(body, { childList:true }); add(body); }
    return r;
  };
  async function add(body){
    const S = CB.api.S, key = KEY[S.course];
    if (!key || S.mid || !body.querySelector('.cb-mods') || body.querySelector('[data-l7price]')) return;
    const box = document.createElement('div'); box.dataset.l7price = key; body.appendChild(box);
    const r = await safe(T().db.rpc('course_catalog_admin'));
    if (!box.isConnected) return;
    const c = (r.data || []).find(x => x.key === key);
    if (r.error || !c) { box.innerHTML = card('Price and access', '', '<p>' + esc(r.error ? errText(r, 'Couldn’t load it. Try again.') : 'This course is not on the Course selling page yet.') + '</p><p><a href="#courseselling">Open Course selling</a></p>'); return; }
    box.innerHTML = card('Price and access', '', '<form class="px-form" novalidate>' +
      f('Who can get it', '<select name="status">' + opt('open', 'Open to buy', c.status === 'open') + opt('waitlist', 'Waitlist only', c.status === 'waitlist') + opt('hidden', 'Hidden from the public page', c.status === 'hidden') + '</select>') +
      f('Price in Egyptian pounds', '<input name="egp_price" type="number" min="0" step="1" inputmode="numeric" value="' + esc(c.egp_price == null ? '' : c.egp_price) + '">') +
      f('Price note (optional)', '<input name="price_note" maxlength="300" value="' + esc(c.price_note || '') + '">', 'px-wide') +
      f('Price note in Arabic', '<input name="price_note_ar" maxlength="300" dir="rtl" value="' + esc(c.price_note_ar || '') + '">', 'px-wide') +
      '<div class="wk-row px-wide"><button type="submit" class="p-btn">Save price and access</button></div></form><p role="status" data-msg></p>' +
      '<p class="p-hint">Saving changes the public course page. It takes no payment. Each person’s access is still set in Team.</p>');
    const form = box.querySelector('form');
    form.onsubmit = async e => {
      e.preventDefault(); e.stopPropagation();
      const msg = box.querySelector('[data-msg]'), v = n => form.elements[n].value.trim(), price = v('egp_price');
      if (price && !/^\d{1,8}$/.test(price)) { msg.textContent = 'Enter the price as a whole number.'; return; }
      const w = await safe(T().db.rpc('course_catalog_save', { p:{ key, status:v('status'), egp_price:price, price_note:v('price_note'), price_note_ar:v('price_note_ar') } }));
      msg.textContent = w.error ? errText(w, 'Couldn’t save. Try again.') : 'Saved. The public page shows it now.';
    };
    // the builder listens for typing on its whole page; these fields are not lesson text
    ['click', 'input', 'change'].forEach(t => box.addEventListener(t, e => e.stopPropagation()));
  }
})();
