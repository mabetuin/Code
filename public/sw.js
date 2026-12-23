/*
 * Service worker (F08). Plain JavaScript, served as is from /sw.js.
 *
 * - Pages: network first; without a network, the copy kept by a downloaded
 *   module (caches named "module:<country>-<locale>"), else /offline.html.
 * - /_next/static: immutable files, kept on first use.
 * - Scene videos: served from a module, byte ranges included.
 * - /api: never cached (accounts, progress, personal data).
 */
const VERSION = "2";
const STATIC = `static-v${VERSION}`;
const SHELL = `shell-v${VERSION}`;
const MODULE_PREFIX = "module:";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((cache) => cache.add("/offline.html"))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter(
              (n) =>
                n !== STATIC && n !== SHELL && !n.startsWith(MODULE_PREFIX),
            )
            .map((n) => caches.delete(n)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

async function moduleCaches() {
  const names = await caches.keys();
  return Promise.all(
    names.filter((n) => n.startsWith(MODULE_PREFIX)).map((n) => caches.open(n)),
  );
}

async function fromModules(request) {
  for (const cache of await moduleCaches()) {
    const hit = await cache.match(request);
    if (hit) return { cache, response: hit };
  }
  return null;
}

async function page(request) {
  try {
    const response = await fetch(request);
    // Keeps a downloaded module up to date while online.
    if (response.ok) {
      const kept = await fromModules(request);
      if (kept) await kept.cache.put(request, response.clone());
    }
    return response;
  } catch {
    const kept = await fromModules(request);
    if (kept) return kept.response;
    return (await caches.match("/offline.html")) ?? Response.error();
  }
}

async function immutable(request) {
  // Content-hashed names: the query (?dpl=<version>, added by Next.js since
  // the deployment identifier) does not change the file. Modules keep them
  // without it.
  const hit = await caches.match(request, { ignoreSearch: true });
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok) {
    const cache = await caches.open(STATIC);
    await cache.put(request, response.clone());
  }
  return response;
}

/** Media elements ask for byte ranges; the Cache API keeps whole files. */
async function ranged(request, response) {
  const range = request.headers.get("range");
  if (!range) return response;
  const body = await response.arrayBuffer();
  const size = body.byteLength;
  const m = /bytes=(\d*)-(\d*)/.exec(range);
  if (!m) return response;
  let start = m[1] ? Number(m[1]) : 0;
  let end = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  if (!m[1] && m[2]) {
    start = Math.max(0, size - Number(m[2]));
    end = size - 1;
  }
  if (start >= size || start > end)
    return new Response(null, {
      status: 416,
      headers: { "Content-Range": `bytes */${size}` },
    });
  const slice = body.slice(start, end + 1);
  return new Response(slice, {
    status: 206,
    headers: {
      "Content-Type":
        response.headers.get("Content-Type") ?? "application/octet-stream",
      "Content-Range": `bytes ${start}-${end}/${size}`,
      "Content-Length": String(slice.byteLength),
      "Accept-Ranges": "bytes",
    },
  });
}

async function file(request) {
  const kept = await fromModules(request);
  if (kept) return ranged(request, kept.response);
  try {
    return await fetch(request);
  } catch {
    return (await caches.match(request)) ?? Response.error();
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;
  // React Server Component requests: on failure, Next.js reloads the page,
  // which then comes from the module.
  if (request.headers.get("RSC") === "1" || url.searchParams.has("_rsc"))
    return;

  if (request.mode === "navigate") event.respondWith(page(request));
  else if (url.pathname.startsWith("/_next/static/"))
    event.respondWith(immutable(request));
  else event.respondWith(file(request));
});
