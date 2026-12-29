// Keeps a complete copy of the app in the browser, so that it opens and plays without a network.
// The build puts the two constants in front of this file: see build/offline.ts.

/** Changes with every build that differs. */
declare const VERSION: string;
/** Every file of the build. The page itself is '/'. */
declare const FILES: readonly string[];

const worker = self as unknown as ServiceWorkerGlobalScope;

const PREFIX = 'app-';
const CACHE = PREFIX + VERSION;
/** With a network that is this slow, the copy is better than waiting. */
const PATIENCE_MS = 4000;

worker.addEventListener('install', (event) => {
  // The new copy waits until no page uses the old one, so a page never mixes two versions.
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES.map((path) => new Request(path, { cache: 'no-cache' })))),
  );
});

worker.addEventListener('activate', (event) => {
  const clean = async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(PREFIX) && name !== CACHE) await caches.delete(name);
    }
    await worker.clients.claim();
  };
  event.waitUntil(clean());
});

/** The newest page from the network. A file it needs that is not in the copy is fetched as well. */
async function openPage(request: Request): Promise<Response> {
  const saved = await caches.match('/', { cacheName: CACHE, ignoreVary: true });
  if (!saved) return fetch(request);
  const patience = new Promise<Response>((resolve) => {
    setTimeout(() => {
      resolve(saved);
    }, PATIENCE_MS);
  });
  const fresh = fetch(request).then(
    (response) => (response.ok ? response : saved),
    () => saved,
  );
  return Promise.race([fresh, patience]);
}

/** Some web servers add `Vary: Origin`, although the files are the same for everyone. */
const openFile = async (request: Request): Promise<Response> =>
  (await caches.match(request, { cacheName: CACHE, ignoreVary: true })) ?? fetch(request);

/** What the server sends. See `notificationSchema` in packages/protocol. */
interface Message {
  title: string;
  body: string;
  matchId: string;
}

worker.addEventListener('push', (event) => {
  const { title, body, matchId } = event.data?.json() as Message;
  event.waitUntil(
    worker.registration.showNotification(title, {
      body,
      icon: '/icon-192.png',
      tag: matchId,
      data: matchId,
    }),
  );
});

worker.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const path = `/match/${String(event.notification.data)}`;
  const open = async () => {
    const pages = await worker.clients.matchAll({ type: 'window' });
    const page = pages.find(({ url }) => new URL(url).pathname === path);
    // Another page is left alone, because someone may be playing there.
    await (page ? page.focus() : worker.clients.openWindow(path));
  };
  event.waitUntil(open());
});

worker.addEventListener('fetch', (event) => {
  const { request } = event;
  const { origin, pathname } = new URL(request.url);
  // Answers of the server are never kept: they are about people, and out of date at once.
  if (request.method !== 'GET' || origin !== location.origin || pathname.startsWith('/api/')) {
    return;
  }
  event.respondWith(request.mode === 'navigate' ? openPage(request) : openFile(request));
});
