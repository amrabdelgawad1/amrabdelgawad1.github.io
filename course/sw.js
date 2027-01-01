// Acquisitions Playbook: keeps the app's own files on the phone so it opens quickly and installs.
// Pages and files always come fresh from the network when there is one; the copy here is only for offline.
// Course content, progress and images come from Supabase and are never stored here.
// Change VERSION on every release.
const VERSION = 'course-v117';
const SHELL = ['./', '/course-fonts.js?v=1', 'index.html', 'course.css?v=14', 'hub.css?v=14', '/app/course/ink.css?v=4', 'read.css?v=3', 'theme.css?v=3', '/portal.css?v=17', '/portal-shell.js?v=23', 'md.js?v=7', '/app/course/ink.js?v=3', '/media.js?v=6', '/course-ix.js?v=5', '/course-ix.css?v=5', '/reading-comfort.js?v=4', '/app/look2.js?v=2', '/course-look2.css?v=10', '/course-read.css?v=4', '/course-look2.js?v=11', '/reading-comfort.css?v=3', 'narrate.js?v=6', 'app.js?v=53', 'arabic-view.js?v=2', '/course-find.js?v=2', '/lesson-qa.js?v=8', '/lesson-qa.css?v=3', '/lesson-rate.js?v=7', '/lesson-rate.css?v=1', '/lesson-fold.js?v=1', '/lesson-fold.css?v=2', 'practice.js?v=4', 'admin.js?v=11', 'extras.js?v=1', '/course-listen.js?v=1', '/course-listen.css?v=1', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-180.png', '/guard.js?v=2', '/tracker/config.js?v=4'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('course-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // Supabase and fonts go straight to the network
  e.respondWith(fetch(e.request).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(e.request, { ignoreSearch: url.pathname.endsWith('/') }).then(r => r || caches.match('index.html'))));
});
