/*
 * Opens the page without a connection. Two rules keep it from ever going stale:
 *
 *  1. The cache is written once, at install, with the files of one build. If any
 *     of them is missing the install fails and the previous worker stays.
 *  2. Nothing else is stored: no link data, no images from other origins, no
 *     errors. Links have their own copy, which knows how old it is.
 *
 * The build fills in the version and the file list.
 */
const PREFIX = 'links-shell-';
const CACHE = `${PREFIX}__VERSION__`;
const FILES = ['__FILES__'].flat();
const PAGES = { '/': '/index.html', '/lab': '/lab.html' };
const PATIENCE = 4000;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  // `linktree-v1` belongs to the first worker of this site, which kept everything.
  const isRetired = (name) => name === 'linktree-v1' || (name.startsWith(PREFIX) && name !== CACHE);
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter(isRetired).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    const page = PAGES[url.pathname.replace(/\/$/, '') || '/'];
    if (page) event.respondWith(openPage(request, page));
  } else if (FILES.includes(url.pathname)) {
    event.respondWith(fromCache(url.pathname).then((saved) => saved ?? fetch(request)));
  }
});

const fromCache = (path) => caches.open(CACHE).then((cache) => cache.match(path));

/** The network first, so a new release is seen at once. The saved page if that fails or drags. */
async function openPage(request, page) {
  const saved = await fromCache(page);
  if (!saved) return fetch(request);

  let timer;
  const tooSlow = new Promise((_, reject) => {
    timer = setTimeout(reject, PATIENCE);
  });
  try {
    const response = await Promise.race([fetch(request), tooSlow]);
    return response.status >= 500 ? saved : response;
  } catch {
    return saved;
  } finally {
    clearTimeout(timer);
  }
}
