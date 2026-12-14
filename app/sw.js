// Talents app: keeps the app's own files on the phone so it opens quickly.
// Pages and data always come fresh from the network when there is one.
// Change VERSION on every release: open apps then show "A new version is ready".
const VERSION = 'talents-v391';
const SHELL = ['./', 'index.html', 'app.css?v=47', 'app.js?v=95', 'portal-home.js?v=42', 'r59-home.js?v=1', 'people.js?v=16', 'logs.js?v=10', 'l12-registry.js?v=2', 'calls.js?v=5', 'account.js?v=20', 'course/marketing/course.js?v=20', 'course/parts-strip.js?v=2', 'psychology/course.js?v=2', 'learn.js?v=16', 'learn.css?v=4', 'review.js?v=9', 'a3-suggest.js?v=1', 'scoring.js?v=4', 'onboarding.js?v=1', 'library.js?v=1', 'review.css?v=2', 'extras.css?v=13', 'r17.css?v=6', 'extras-core.js?v=5', 'extras-admin.js?v=6', '/media.js?v=6', '/course/md.js?v=6', 'voice-studio.js?v=24', 'voice-studio.css?v=15', 'i18n.js?v=13', 'nav.js?v=24', 'work.js?v=9', 'team-plus.js?v=15', 'r45-calc.js?v=3', 'r46-calc.js?v=1', 'c10-market.js?v=2', 'c10.css?v=1', 'r50-shifts.js?v=3', 'r40-team.js?v=1', 'r40.css?v=1', 'ar-more.js?v=117', 'ar-load.js?v=1', 'numbers-plus.js?v=5', 'learn-plus.js?v=11', 'r38.css?v=1', 'r38-auto.js?v=1', 'r39.css?v=1', 'r39-home.js?v=2', 'signin.css?v=1', 'r33-rtl.css?v=2', 'look2.css?v=22', 'look2-nav.js?v=4', 'look2-side.js?v=2', 'look2-side.css?v=1', 'look2-motion.js?v=2', 'look2-compare.js?v=3', 'look2.js?v=2', 'signin.js?v=1', '../ask.js?v=6', '../ask.css?v=3', '../hub.css?v=8', '/portal.css?v=17', '/portal-shell.js?v=21', 'manifest.webmanifest', 'icon-64.png?v=2', 'icon-180.png?v=2', 'icon-192.png?v=2', 'icon-512.png?v=2', '../tracker/config.js?v=4', 'tool-files.js?v=3', 'docx-fill.js?v=2', 'round5.js?v=5', 'es1-esign.js?v=2', 'es1.css?v=2', 'round6.js?v=4', 'r17-work.js?v=4', 'r17-hours.js?v=1', 'r17-lists.js?v=3', 'r17-learn.js?v=2', 'r66.css?v=4', 'r66-learn.js?v=5', 'learn-weekly.js?v=1', 't8-idle.js?v=1', 'r17-status.js?v=1', 'r62-platform.js?v=5', 'r62-pwned.js?v=1', 'r62-security.js?v=7', 'autosave.js?v=2', 'r62.css?v=5', 'r17-files.js?v=3', 'r63-stats.js?v=1', 'r20.css?v=2', 'r20-safety.js?v=1', 'r20-reps.js?v=6', 'r19-pay.js?v=4', 'r21-me.js?v=3', 'r21.css?v=2', 'assistant-more.js?v=3', 'assistant.js?v=8', 'assistant.css?v=8', 'r64-me.js?v=3', 'r56-transcripts.js?v=5', 'r56.css?v=5', 'r56-videos.js?v=2', 'r64.css?v=1', 'r23.css?v=1', 'r23-settings.js?v=1', 'r67-search.js?v=3', 'r68-export.js?v=1', 'r23-ar.js?v=2', '/portal-ui.js?v=2', '/portal-ui.css?v=1', 'r22-alerts.js?v=4', 'r22.css?v=1', 'p20-clients.js?v=6', 'p20.css?v=1', 'r29.css?v=1', 'r29-learn.js?v=1', 'r28.css?v=1', 'r47.css?v=1', 'r28-calls.js?v=5', 'r28-calc.js?v=2', 'r33.css?v=2', 'r33-help.js?v=1', 'r35.css?v=1', 'r35-site.js?v=1', 'r37-sales.js?v=1', 'rp1-roleplay.js?v=1', 'rp1-roleplay.css?v=1', 'cb6-arabic.js?v=2', 'cb6.css?v=1', 'r34.css?v=1', 'r36.css?v=1', 'r34-hire.js?v=3', 'r52-hire.js?v=3', 'r52.css?v=1', 'r51.css?v=1', 'r51-coaching.js?v=3', 'r36-client.js?v=1', 'r57-clients.js?v=1', 'r57.css?v=1', 'r58-cash.js?v=1', 'r58.css?v=1', 'r69-match.js?v=1', 'r60-alerts.js?v=1', 'au1-flags.js?v=1', 'r60.css?v=3', 'r61-polish.js?v=2', 'r69-kudos.js?v=1', 'r61.css?v=3', 'r69.css?v=1', 'r30.css?v=1', 'r30-builder.js?v=16', '/course-ix.js?v=1', '/reading-comfort.js?v=1', '/reading-comfort.css?v=1', '/lesson-fold.js?v=1', '/lesson-fold.css?v=1', 'r31.css?v=3', 'r31-course.js?v=2', 'r55.css?v=3', 'r55-builder.js?v=5', 'r69-schedule.js?v=2', 'r69-clips.js?v=2', 'r69-clips.css?v=1', '/course/narrate.js?v=6', 'psychology/narrate.js?v=3', '/course-narrate.js?v=2', '/course-narrate-ar.js?v=1'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL))); }); // waits until the person taps Update
self.addEventListener('message', e => { if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // Supabase and fonts go straight to the network
  e.respondWith(fetch(e.request).then(res => { const copy = res.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); return res; }).catch(() => caches.match(e.request)));
});
// Phone alerts (round 14): a bell from the portal shows as a notification; tapping it opens that page
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (er) { d = { title: e.data ? e.data.text() : 'Talents' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Talents', { body: d.body || '', tag: d.tag, icon: 'icon-192.png', badge: 'icon-64.png', data: { link: d.link || '/app/' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const link = new URL((e.notification.data && e.notification.data.link) || '/app/', self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const open = list.find(c => c.url.startsWith(self.location.origin + '/app/'));
    if (open) { open.focus(); return open.navigate(link).catch(() => {}); }
    return self.clients.openWindow(link);
  }));
});
