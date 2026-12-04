// アプリの画面をキャッシュして、電波が弱いときも開けるようにする
var CACHE = 'schedule-book-v43';
var SHELL = ['./', 'index.html', 'css/app.css', 'js/lib/books.js', 'js/lib/cats.js', 'js/lib/date.js', 'js/lib/free.js', 'js/lib/koyanagi.js', 'js/lib/notesync.js', 'js/lib/outline.js', 'js/lib/plan.js', 'js/lib/records.js', 'js/lib/bulk.js', 'js/lib/autoactuals.js', 'js/lib/shopping.js', 'js/lib/health.js', 'js/lib/settings.js', 'js/lib/sleep.js', 'js/lib/suggest.js', 'js/lib/tasks.js', 'js/main.js', 'js/notes-github.js', 'js/sheets/ActualSheet.js', 'js/sheets/EventSheet.js', 'js/sheets/CommuteSheet.js', 'js/sheets/InboxSheet.js', 'js/sheets/KoyanagiSheet.js', 'js/sheets/RoutineDaySheet.js', 'js/sheets/SleepSheet.js', 'js/sheets/TaskSheet.js', 'js/sheets/WishSheet.js', 'js/sheets/RecordSheet.js', 'js/sheets/WorkSheet.js', 'js/store.js', 'js/ui/common.js', 'js/views/health.js', 'js/views/home.js', 'js/views/login.js', 'js/views/monthly.js', 'js/views/settings.js', 'js/views/shopping.js', 'js/views/sleeplog.js', 'js/views/thinking.js', 'js/views/timetable.js', 'js/views/todo.js', 'firebase-config.js', 'vendor/htm-preact.js', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-32.png', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('schedule-book-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // 新しい版を優先し、通信できないときはキャッシュを使う
  e.respondWith(fetch(e.request).then(function (res) {
    var copy = res.clone();
    caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
    return res;
  }).catch(function () { return caches.match(e.request).then(function (r) { return r || caches.match('index.html'); }); }));
});
