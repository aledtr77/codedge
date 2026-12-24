// Keeps the app's own files, so it opens without internet. The engine has its
// own cache ("document-engine"), filled by the page and never touched here.
// The build writes the version and the list of files.

const CACHE_PREFIX = 'document-cover-app-';
const CACHE_NAME = CACHE_PREFIX + '__VERSION__';
const FILES = JSON.parse('__FILES__');

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME)
    .then((cache) => cache.addAll(FILES.map((url) => new Request(url, { cache: 'reload' })))));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((names) => Promise.all(names
    .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
    .map((name) => caches.delete(name)))));
});

self.addEventListener('fetch', (event) => {
  const { origin, pathname } = new URL(event.request.url);
  if (event.request.method !== 'GET' || origin !== self.location.origin || !FILES.includes(pathname)) return;
  event.respondWith(caches.open(CACHE_NAME)
    .then((cache) => cache.match(pathname))
    .then((saved) => saved ?? fetch(event.request)));
});
